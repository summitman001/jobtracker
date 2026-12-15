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

describe.skipIf(!url)("başvuru servisi (gerçek PostgreSQL)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  const NOW = new Date("2026-12-15T12:00:00Z"); // İstanbul: 15 Aralık

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.reminder.deleteMany();
    await prisma.application.deleteMany();
    await prisma.cvFile.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.company.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
  });

  const svc = () => import("@/modules/applications/service");
  const parse = async (companyId: string, extra: Record<string, unknown> = {}) => {
    const { applicationSchema } = await import("@/modules/applications/schema");
    return applicationSchema.parse({ companyId, position: "Backend Developer", method: "EMAIL", status: "PREPARING", ...extra });
  };
  const company = (n = "Acme") => prisma.company.create({ data: { name: n, nameKey: n.toLowerCase() } });
  const cv = (n = "a", archived = false) =>
    prisma.cvFile.create({ data: { fileName: `${n}.pdf`, storageKey: `cv/${n}.pdf`, mimeType: "application/pdf", sizeBytes: 5, sha256: `sha-${n}`, archivedAt: archived ? NOW : null } });

  describe("oluşturma ve durum kuralları", () => {
    it("varsayılan durum Hazırlanıyor; sayaç alanları boş", async () => {
      const c = await company();
      const a = await (await svc()).createApplication(await parse(c.id), { now: NOW });
      expect(a).toMatchObject({ status: "PREPARING", respondedAt: null, interviewInvitedAt: null, appliedAt: null });
    });
    it("Gönderildi olarak oluşturulursa başvuru tarihi bugün (İstanbul) olur", async () => {
      const c = await company();
      const a = await (await svc()).createApplication(await parse(c.id, { status: "SENT" }), { now: new Date("2026-12-15T21:30:00Z") });
      expect(a.appliedAt?.toISOString().slice(0, 10)).toBe("2026-12-16"); // İstanbul'da ertesi gün
    });
    it("açıkça verilen başvuru tarihi korunur", async () => {
      const c = await company();
      const a = await (await svc()).createApplication(await parse(c.id, { status: "SENT", appliedAt: "2026-12-01" }), { now: NOW });
      expect(a.appliedAt?.toISOString().slice(0, 10)).toBe("2026-12-01");
    });
    it("durum geçişleri respondedAt ve interviewInvitedAt'ı bir kez set eder ve geri alınınca silmez", async () => {
      const s = await svc();
      const c = await company();
      const a = await s.createApplication(await parse(c.id), { now: NOW });
      const t1 = new Date("2026-12-16T09:00:00Z");
      const t2 = new Date("2026-12-17T09:00:00Z");
      const sent = await s.updateApplication(a.id, await parse(c.id, { status: "SENT" }), { now: t1 });
      expect(sent).toMatchObject({ respondedAt: null, interviewInvitedAt: null });
      expect(sent.appliedAt?.toISOString().slice(0, 10)).toBe("2026-12-16");
      const replied = await s.updateApplication(a.id, await parse(c.id, { status: "REPLIED", appliedAt: "2026-12-16" }), { now: t1 });
      expect(replied.respondedAt).toEqual(t1);
      const interview = await s.updateApplication(a.id, await parse(c.id, { status: "INTERVIEW", appliedAt: "2026-12-16" }), { now: t2 });
      expect(interview.respondedAt).toEqual(t1); // üzerine yazılmadı
      expect(interview.interviewInvitedAt).toEqual(t2);
      const back = await s.updateApplication(a.id, await parse(c.id, { status: "AWAITING_REPLY", appliedAt: "2026-12-16" }), { now: new Date("2026-12-18T09:00:00Z") });
      expect(back.respondedAt).toEqual(t1);
      expect(back.interviewInvitedAt).toEqual(t2);
    });
    it("tüm alanları kaydeder ve olmayan başvuruyu güncellemek NOT_FOUND verir", async () => {
      const s = await svc();
      const c = await company();
      const f = await cv();
      const a = await s.createApplication(
        await parse(c.id, { cvFileId: f.id, jobUrl: "site.com/1", notes: "not", appliedAt: "2026-12-10", lastContactAt: "2026-12-11", nextFollowUpAt: "2026-12-20", status: "SENT" }),
        { now: NOW },
      );
      expect(a).toMatchObject({ cvFileId: f.id, jobUrl: "https://site.com/1", notes: "not", nextFollowUpAt: new Date("2026-12-20T00:00:00Z") });
      expect(a.lastContactAt?.toISOString()).toBe("2026-12-10T21:00:00.000Z");
      await expect(s.updateApplication("yok", await parse(c.id))).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("referans kontrolleri", () => {
    it("olmayan şirket ve olmayan CV NOT_FOUND verir", async () => {
      const s = await svc();
      const c = await company();
      await expect(s.createApplication(await parse("yok"))).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(s.createApplication(await parse(c.id, { cvFileId: "yok" }))).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    it("arşivlenmiş CV yeni seçilemez ama zaten bağlıysa korunur", async () => {
      const s = await svc();
      const c = await company();
      const live = await cv("live");
      const a = await s.createApplication(await parse(c.id, { cvFileId: live.id }), { now: NOW });
      await prisma.cvFile.update({ where: { id: live.id }, data: { archivedAt: NOW } });
      await expect(s.updateApplication(a.id, await parse(c.id, { cvFileId: live.id, notes: "x" }), { now: NOW })).resolves.toMatchObject({ notes: "x" });
      const archived = await cv("old", true);
      const b = await s.createApplication(await parse(c.id, { position: "Başka" }), { now: NOW });
      await expect(s.updateApplication(b.id, await parse(c.id, { position: "Başka", cvFileId: archived.id }), { now: NOW })).rejects.toMatchObject({ code: "CONFLICT" });
    });
    it("listCvOptions arşivlenmişleri göstermez", async () => {
      await cv("a");
      await cv("b", true);
      expect((await (await svc()).listCvOptions()).map((x) => x.fileName)).toEqual(["a.pdf"]);
    });
  });

  describe("olası tekrar uyarısı", () => {
    it("aynı şirket + aynı pozisyon (harf duyarsız) kapanmamış başvuruda onay ister; onayla kaydeder", async () => {
      const s = await svc();
      const c = await company();
      await s.createApplication(await parse(c.id, { position: "Backend Developer" }), { now: NOW });
      await expect(s.createApplication(await parse(c.id, { position: "backend DEVELOPER" }), { now: NOW })).rejects.toMatchObject({ code: "NEEDS_CONFIRMATION" });
      expect(await prisma.application.count()).toBe(1);
      await expect(s.createApplication(await parse(c.id, { position: "backend DEVELOPER" }), { now: NOW, confirmDuplicate: true })).resolves.toBeTruthy();
      expect(await prisma.application.count()).toBe(2);
    });
    it("kapanmış (Olumsuz/Tamamlandı) başvuru tekrar sayılmaz; farklı şirket/pozisyon da sayılmaz", async () => {
      const s = await svc();
      const c = await company("A");
      const d = await company("B");
      await s.createApplication(await parse(c.id, { status: "REJECTED" }), { now: NOW });
      await expect(s.createApplication(await parse(c.id), { now: NOW })).resolves.toBeTruthy();
      await expect(s.createApplication(await parse(d.id), { now: NOW })).resolves.toBeTruthy();
      await expect(s.createApplication(await parse(c.id, { position: "Frontend" }), { now: NOW })).resolves.toBeTruthy();
    });
    it("kapanmış durumda kaydedilen yeni başvuru uyarı vermez", async () => {
      const s = await svc();
      const c = await company();
      await s.createApplication(await parse(c.id), { now: NOW });
      await expect(s.createApplication(await parse(c.id, { status: "COMPLETED" }), { now: NOW })).resolves.toBeTruthy();
    });
    it("güncellemede kayıt kendisiyle çakışmaz, başkasıyla çakışırsa onay ister", async () => {
      const s = await svc();
      const c = await company();
      const a = await s.createApplication(await parse(c.id, { position: "A pozisyonu" }), { now: NOW });
      await s.createApplication(await parse(c.id, { position: "B pozisyonu" }), { now: NOW });
      await expect(s.updateApplication(a.id, await parse(c.id, { position: "A pozisyonu", notes: "n" }), { now: NOW })).resolves.toBeTruthy();
      await expect(s.updateApplication(a.id, await parse(c.id, { position: "b pozisyonu" }), { now: NOW })).rejects.toMatchObject({ code: "NEEDS_CONFIRMATION" });
    });
  });

  describe("silme", () => {
    it("hatırlatmalar silinir, e-posta kaydı korunur", async () => {
      const s = await svc();
      const c = await company();
      const a = await s.createApplication(await parse(c.id), { now: NOW });
      await prisma.reminder.create({ data: { applicationId: a.id, type: "FOLLOW_UP", title: "t", dueAt: NOW } });
      await prisma.emailLog.create({ data: { direction: "OUTBOUND", status: "SENT", applicationId: a.id, toEmail: "a@x.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: "k" } });
      await s.deleteApplication(a.id);
      expect(await prisma.reminder.count()).toBe(0);
      expect((await prisma.emailLog.findFirstOrThrow()).applicationId).toBeNull();
      await expect(s.deleteApplication(a.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("liste ve filtreler", () => {
    async function seed() {
      const s = await svc();
      const a = await company("Alfa");
      const b = await company("Beta");
      const items = [
        [a.id, "Backend Developer", { status: "SENT", appliedAt: "2026-12-01" }],
        [a.id, "Frontend Developer", { status: "REJECTED", appliedAt: "2026-12-10" }],
        [b.id, "Data Engineer", { status: "SENT", appliedAt: "2026-12-12" }],
        [b.id, "100% Remote Role", { status: "PREPARING" }],
      ] as const;
      for (const [cid, position, extra] of items) await s.createApplication(await parse(cid, { position, ...extra }), { now: NOW, confirmDuplicate: true });
      return { s, a, b };
    }
    it("durum, şirket ve metin filtreleri", async () => {
      const { s, a, b } = await seed();
      expect((await s.listApplications({ status: "SENT" })).total).toBe(2);
      expect((await s.listApplications({ companyId: a.id })).total).toBe(2);
      expect((await s.listApplications({ companyId: b.id, status: "SENT" })).items.map((x) => x.position)).toEqual(["Data Engineer"]);
      expect((await s.listApplications({ q: "developer" })).total).toBe(2);
      expect((await s.listApplications({ q: "beta" })).total).toBe(2); // şirket adıyla arama
      expect((await s.listApplications({ q: "_" })).total).toBe(0); // joker değil, düz metin
      expect((await s.listApplications({ q: "100%" })).total).toBe(1);
    });
    it("başvuru tarihi aralığı uçları dahil filtreler; tarihsiz kayıtlar aralığa girmez", async () => {
      const { s } = await seed();
      expect((await s.listApplications({ appliedFrom: "2026-12-10", appliedTo: "2026-12-12" })).total).toBe(2);
      expect((await s.listApplications({ appliedFrom: "2026-12-11" })).total).toBe(1);
      expect((await s.listApplications({ appliedTo: "2026-12-01" })).total).toBe(1);
    });
    it("birleşik filtre, şirket adı ve CV bilgisini döndürür; sonuç yoksa boş liste", async () => {
      const { s } = await seed();
      const r = await s.listApplications({ status: "SENT", appliedFrom: "2026-12-05" });
      expect(r.items).toHaveLength(1);
      expect(r.items[0]).toMatchObject({ company: { name: "Beta" }, cvFile: null });
      expect(await s.listApplications({ q: "yok" })).toEqual({ items: [], total: 0, truncated: false });
    });
    it("şirket detayı için başvuruları listeler", async () => {
      const { s, a } = await seed();
      expect(await s.listApplicationsForCompany(a.id)).toHaveLength(2);
    });
  });
});
