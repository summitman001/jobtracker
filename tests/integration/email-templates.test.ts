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

describe.skipIf(!url)("e-posta şablon servisi (gerçek PostgreSQL)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  const svc = () => import("@/modules/email/template-service");
  const data = (over: Record<string, string> = {}) => ({ name: "Genel", subject: "{{position}} başvurusu", body: "Merhaba {{contactName}}", ...over });

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.emailTemplate.deleteMany();
    await prisma.application.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.company.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
  });

  it("oluşturur, günceller, listeler (ada göre) ve getirir", async () => {
    const s = await svc();
    const b = await s.createEmailTemplate(data({ name: "B şablonu" }));
    await s.createEmailTemplate(data({ name: "A şablonu" }));
    expect((await s.listEmailTemplates()).map((t) => t.name)).toEqual(["A şablonu", "B şablonu"]);
    const u = await s.updateEmailTemplate(b.id, data({ name: "B şablonu", body: "Yeni {{company}}" }));
    expect(u.body).toBe("Yeni {{company}}");
    expect((await s.getEmailTemplate(b.id))?.body).toBe("Yeni {{company}}");
    expect(await s.getEmailTemplate("yok")).toBeNull();
  });
  it("aynı adı harf duyarsız reddeder; kendi adıyla güncelleme çakışmaz", async () => {
    const s = await svc();
    const a = await s.createEmailTemplate(data({ name: "Genel" }));
    await expect(s.createEmailTemplate(data({ name: "GENEL" }))).rejects.toMatchObject({ code: "CONFLICT" });
    const other = await s.createEmailTemplate(data({ name: "Diğer" }));
    await expect(s.updateEmailTemplate(other.id, data({ name: "genel" }))).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(s.updateEmailTemplate(a.id, data({ name: "Genel", body: "x" }))).resolves.toBeTruthy();
    expect(await prisma.emailTemplate.count()).toBe(2);
  });
  it("olmayan şablon güncellenemez/silinemez (NOT_FOUND)", async () => {
    const s = await svc();
    await expect(s.updateEmailTemplate("yok", data())).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(s.deleteEmailTemplate("yok")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("şablon silinince e-posta kaydı korunur, templateId boşalır", async () => {
    const s = await svc();
    const t = await s.createEmailTemplate(data());
    await prisma.emailLog.create({
      data: { direction: "OUTBOUND", status: "DRAFT", templateId: t.id, toEmail: "a@x.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: "k1" },
    });
    await s.deleteEmailTemplate(t.id);
    const log = await prisma.emailLog.findFirstOrThrow();
    expect(log.templateId).toBeNull();
    expect(log.subject).toBe("s");
  });
  it("önizleme kaynakları gerçek başvuru ve kişilerden gelir; veri yoksa boş", async () => {
    const s = await svc();
    expect(await s.listPreviewSources()).toEqual([]);
    const c = await prisma.company.create({ data: { name: "Acme", nameKey: "acme" } });
    await prisma.contact.create({ data: { companyId: c.id, name: "Zeynep", email: "z@acme.com" } });
    await prisma.contact.create({ data: { companyId: c.id, name: "Ahmet", email: "a@acme.com" } });
    await prisma.application.create({ data: { companyId: c.id, position: "Dev", method: "EMAIL", status: "PREPARING" } });
    const [src] = await s.listPreviewSources();
    expect(src).toMatchObject({ company: "Acme", position: "Dev" });
    expect(src.contacts.map((x) => x.name)).toEqual(["Ahmet", "Zeynep"]);
  });
});
