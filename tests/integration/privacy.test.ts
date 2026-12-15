import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

try {
  process.loadEnvFile(".env");
} catch {
  /* .env yok */
}
const url = process.env.TEST_DATABASE_URL;
if (url && !/\/[^/?]*_test(\?|$)/.test(url)) throw new Error("TEST_DATABASE_URL bir '_test' veritabanını göstermeli.");

const holder = vi.hoisted(() => ({ client: undefined as unknown }));
vi.mock("@/lib/db", async () => {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@/generated/prisma/client");
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://unused" }) });
  holder.client = client;
  return { getDb: () => client };
});

describe.skipIf(!url)("KVKK araçları (gerçek PostgreSQL)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  const NOW = new Date("2026-12-15T12:00:00Z");
  const svc = () => import("@/modules/privacy/service");
  let n = 0;

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.reminder.deleteMany();
    await prisma.application.deleteMany();
    await prisma.company.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
  });

  const log = (toEmail: string, extra: Record<string, unknown> = {}) =>
    prisma.emailLog.create({
      data: { direction: "OUTBOUND", status: "SENT", toEmail, fromEmail: "ben@x.com", subject: "Konu", body: "Gövde", idempotencyKey: `k${++n}`, ...extra },
    });

  async function seed() {
    const acme = await prisma.company.create({ data: { name: "Acme", nameKey: "acme" } });
    const beta = await prisma.company.create({ data: { name: "Beta", nameKey: "beta" } });
    await prisma.contact.create({ data: { companyId: acme.id, name: "Ayşe", email: "ik@acme.com", phone: "555", emailSource: "kariyer sayfası" } });
    await prisma.contact.create({ data: { companyId: beta.id, name: "Ayşe B", email: "ik@acme.com" } }); // aynı adres, başka şirket
    await prisma.contact.create({ data: { companyId: acme.id, name: "Mehmet", email: "mehmet@acme.com" } });
    await log("ik@acme.com");
    await log("IK@ACME.COM"); // büyük harf varyantı
    await log("mehmet@acme.com");
    await prisma.emailLog.create({ data: { direction: "INBOUND", status: "RECEIVED", toEmail: "ben@x.com", fromEmail: "Ik@Acme.com", subject: "Yanıt", body: "Merhaba", idempotencyKey: `k${++n}` } });
    return { acme, beta };
  }

  it("özet kişi ve e-posta sayısını büyük/küçük harf ayırmadan verir", async () => {
    await seed();
    expect(await (await svc()).summarizeSubject("ik@acme.com")).toEqual({ contacts: 2, emailLogs: 3 });
    expect(await (await svc()).summarizeSubject("yok@acme.com")).toEqual({ contacts: 0, emailLogs: 0 });
  });

  it("dışa aktarma yalnızca o adresin verisini içerir; token/ayar alanı yoktur", async () => {
    await seed();
    const out = await (await svc()).exportSubject("ik@acme.com", NOW);
    expect(out.exportedAt).toBe(NOW.toISOString());
    expect(out.contacts).toHaveLength(2);
    expect(out.contacts.map((c) => c.company.name).sort()).toEqual(["Acme", "Beta"]);
    expect(out.emailLogs).toHaveLength(3);
    expect(JSON.stringify(out)).not.toContain("mehmet");
    const text = JSON.stringify(out).toLowerCase();
    for (const k of ["refreshtoken", "gmailrefresh", "idempotency", "storagekey"]) expect(text).not.toContain(k);
    expect(out.contacts.find((c) => c.company.name === "Acme")).toMatchObject({ phone: "555", emailSource: "kariyer sayfası" });
  });

  it("silme yalnızca o adresin kişi ve e-posta kayıtlarını kaldırır; şirket, başvuru ve diğer kişiler kalır", async () => {
    const { acme } = await seed();
    const app = await prisma.application.create({ data: { companyId: acme.id, position: "Dev", method: "EMAIL" } });
    const res = await (await svc()).eraseSubject("IK@acme.com".toLowerCase());
    expect(res).toEqual({ contacts: 2, emailLogs: 3 });
    expect(await prisma.contact.count()).toBe(1);
    expect((await prisma.contact.findFirstOrThrow()).email).toBe("mehmet@acme.com");
    expect(await prisma.emailLog.count()).toBe(1);
    expect(await prisma.company.count()).toBe(2);
    expect(await prisma.application.findUnique({ where: { id: app.id } })).not.toBeNull();
    expect(await (await svc()).summarizeSubject("ik@acme.com")).toEqual({ contacts: 0, emailLogs: 0 });
  });

  it("gönderimi süren kayıt varsa silme reddedilir ve hiçbir şey silinmez", async () => {
    await seed();
    await log("ik@acme.com", { status: "SENDING" });
    await expect((await svc()).eraseSubject("ik@acme.com")).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await prisma.contact.count()).toBe(3);
    expect(await prisma.emailLog.count()).toBe(5);
  });

  it("saklama temizliği: yalnızca N aydan eski ve sonuçlanmış kayıtları siler; taslak ve SENDING korunur", async () => {
    const old = new Date("2025-06-01T00:00:00Z"); // NOW'dan 18 ay önce
    const recent = new Date("2026-11-01T00:00:00Z");
    await log("a@x.com", { createdAt: old, status: "SENT" });
    await log("b@x.com", { createdAt: old, status: "FAILED" });
    await log("c@x.com", { createdAt: old, status: "DRAFT" });
    await log("d@x.com", { createdAt: old, status: "SENDING" });
    await log("e@x.com", { createdAt: recent, status: "SENT" });
    const s = await svc();
    expect(await s.countStaleEmailLogs(12, NOW)).toBe(2);
    expect(await s.countStaleEmailLogs(24, NOW)).toBe(0);
    expect(await s.purgeStaleEmailLogs(12, NOW)).toBe(2);
    expect((await prisma.emailLog.findMany({ orderBy: { toEmail: "asc" } })).map((l) => l.toEmail)).toEqual(["c@x.com", "d@x.com", "e@x.com"]);
  });

  it("saklama sınırı: tam N ay önceki an silinmez (kesinlikle eski olmalı)", async () => {
    const s = await svc();
    const cutoff = s.retentionCutoff(12, NOW);
    expect(cutoff.toISOString()).toBe("2025-12-15T12:00:00.000Z");
    await log("edge@x.com", { createdAt: cutoff });
    expect(await s.countStaleEmailLogs(12, NOW)).toBe(0);
  });
});
