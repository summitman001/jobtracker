import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Gerçek PostgreSQL'e karşı şema testleri. Yalnızca TEST_DATABASE_URL tanımlıysa çalışır
 * ve veritabanı adı "_test" ile bitmiyorsa durur (geliştirme verisini silmemek için).
 */
try {
  process.loadEnvFile(".env");
} catch {
  /* .env yok */
}
const url = process.env.TEST_DATABASE_URL;
if (url && !/\/[^/?]*_test(\?|$)/.test(url)) {
  throw new Error("TEST_DATABASE_URL bir '_test' veritabanını göstermeli; testler tabloları temizler.");
}

describe.skipIf(!url)("veritabanı şeması (gerçek PostgreSQL)", () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });

  beforeEach(async () => {
    await db.emailLog.deleteMany();
    await db.reminder.deleteMany();
    await db.userSettings.deleteMany();
    await db.application.deleteMany();
    await db.cvFile.deleteMany();
    await db.contact.deleteMany();
    await db.company.deleteMany();
    await db.emailTemplate.deleteMany();
  });
  afterAll(() => db.$disconnect());

  const company = (n = "acme") => db.company.create({ data: { name: n, nameKey: n.toLowerCase() } });
  const cv = (n = "a") => db.cvFile.create({ data: { fileName: `${n}.pdf`, storageKey: `cv/${n}.pdf`, mimeType: "application/pdf", sizeBytes: 10, sha256: `sha-${n}` } });
  const app = (companyId: string, cvFileId?: string) =>
    db.application.create({ data: { companyId, cvFileId, position: "Dev", method: "EMAIL" } });
  const log = (key: string, extra: Record<string, unknown> = {}) =>
    db.emailLog.create({
      data: { direction: "OUTBOUND", status: "DRAFT", toEmail: "hr@acme.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: key, ...extra },
    });

  describe("tekrar kontrolü (unique)", () => {
    it("aynı şirket adı (nameKey) ikinci kez eklenemez", async () => {
      await company("acme");
      await expect(company("acme")).rejects.toMatchObject({ code: "P2002" });
    });
    it("aynı şirkette aynı e-posta ikinci kez eklenemez, başka şirkette eklenebilir", async () => {
      const a = await company("a");
      const b = await company("b");
      await db.contact.create({ data: { companyId: a.id, name: "K", email: "hr@x.com" } });
      await expect(db.contact.create({ data: { companyId: a.id, name: "K2", email: "hr@x.com" } })).rejects.toMatchObject({ code: "P2002" });
      await expect(db.contact.create({ data: { companyId: b.id, name: "K", email: "hr@x.com" } })).resolves.toBeTruthy();
    });
    it("CV için storageKey ve sha256 tekil", async () => {
      await cv("a");
      await expect(db.cvFile.create({ data: { fileName: "x.pdf", storageKey: "cv/other.pdf", mimeType: "application/pdf", sizeBytes: 1, sha256: "sha-a" } })).rejects.toMatchObject({ code: "P2002" });
      await expect(db.cvFile.create({ data: { fileName: "x.pdf", storageKey: "cv/a.pdf", mimeType: "application/pdf", sizeBytes: 1, sha256: "sha-z" } })).rejects.toMatchObject({ code: "P2002" });
    });
    it("şablon adı tekil", async () => {
      await db.emailTemplate.create({ data: { name: "t", subject: "s", body: "b" } });
      await expect(db.emailTemplate.create({ data: { name: "t", subject: "s", body: "b" } })).rejects.toMatchObject({ code: "P2002" });
    });
    it("idempotencyKey tekil; gmailMessageId null olanlar çakışmaz, dolu olanlar tekil", async () => {
      await log("k1");
      await expect(log("k1")).rejects.toMatchObject({ code: "P2002" });
      await expect(log("k2")).resolves.toBeTruthy(); // ikinci null gmailMessageId
      await log("k3", { gmailMessageId: "m1" });
      await expect(log("k4", { gmailMessageId: "m1" })).rejects.toMatchObject({ code: "P2002" });
    });
  });

  describe("silme davranışları (onDelete)", () => {
    it("Company → Contact: Cascade", async () => {
      const c = await company();
      await db.contact.create({ data: { companyId: c.id, name: "K", email: "a@x.com" } });
      await db.company.delete({ where: { id: c.id } });
      expect(await db.contact.count()).toBe(0);
    });
    it("Company → Application: Restrict (başvurusu olan şirket silinemez)", async () => {
      const c = await company();
      await app(c.id);
      await expect(db.company.delete({ where: { id: c.id } })).rejects.toMatchObject({ code: "P2003" });
      expect(await db.company.count()).toBe(1);
    });
    it("CvFile → Application: Restrict (kullanılan CV silinemez)", async () => {
      const c = await company();
      const f = await cv();
      await app(c.id, f.id);
      await expect(db.cvFile.delete({ where: { id: f.id } })).rejects.toMatchObject({ code: "P2003" });
    });
    it("Application → Reminder: Cascade", async () => {
      const c = await company();
      const a = await app(c.id);
      await db.reminder.create({ data: { applicationId: a.id, type: "FOLLOW_UP", title: "t", dueAt: new Date() } });
      await db.application.delete({ where: { id: a.id } });
      expect(await db.reminder.count()).toBe(0);
    });
    it("EmailLog: ilişkiler silinince SetNull, anlık görüntü alanları korunur", async () => {
      const c = await company();
      const contact = await db.contact.create({ data: { companyId: c.id, name: "K", email: "hr@acme.com" } });
      const tpl = await db.emailTemplate.create({ data: { name: "t", subject: "s", body: "b" } });
      const f = await cv();
      const a = await app(c.id);
      const l = await log("k1", { applicationId: a.id, companyId: c.id, contactId: contact.id, templateId: tpl.id, cvFileId: f.id, attachmentName: "a.pdf" });
      await db.application.delete({ where: { id: a.id } });
      await db.contact.delete({ where: { id: contact.id } });
      await db.emailTemplate.delete({ where: { id: tpl.id } });
      await db.cvFile.delete({ where: { id: f.id } });
      await db.company.delete({ where: { id: c.id } });
      const after = await db.emailLog.findUniqueOrThrow({ where: { id: l.id } });
      expect([after.applicationId, after.companyId, after.contactId, after.templateId, after.cvFileId]).toEqual([null, null, null, null, null]);
      expect(after).toMatchObject({ toEmail: "hr@acme.com", subject: "s", body: "b", attachmentName: "a.pdf" });
    });
    it("UserSettings → CvFile: CV silinince varsayılan CV SetNull", async () => {
      const f = await cv();
      await db.userSettings.create({ data: { id: "singleton", defaultCvFileId: f.id } });
      await db.cvFile.delete({ where: { id: f.id } });
      expect((await db.userSettings.findUniqueOrThrow({ where: { id: "singleton" } })).defaultCvFileId).toBeNull();
    });
  });

  describe("yabancı anahtar ve CHECK kısıtları", () => {
    it("var olmayan şirkete başvuru eklenemez", async () => {
      await expect(app("yok")).rejects.toMatchObject({ code: "P2003" });
    });
    it("normalize edilmemiş nameKey ve büyük harfli e-posta reddedilir", async () => {
      await expect(db.company.create({ data: { name: "A", nameKey: "A" } })).rejects.toThrow();
      await expect(db.company.create({ data: { name: "A", nameKey: " a" } })).rejects.toThrow();
      const c = await company();
      await expect(db.contact.create({ data: { companyId: c.id, name: "K", email: "HR@X.com" } })).rejects.toThrow();
    });
    it("UserSettings yalnızca 'singleton' id'sini kabul eder ve sınırları doğrular", async () => {
      await expect(db.userSettings.create({ data: { id: "baska" } })).rejects.toThrow();
      await expect(db.userSettings.create({ data: { id: "singleton", dailySendLimit: 0 } })).rejects.toThrow();
      await expect(db.userSettings.create({ data: { id: "singleton" } })).resolves.toMatchObject({ defaultFollowUpDays: 7, dailySendLimit: 20, gmailNeedsReauth: false });
      await expect(db.userSettings.create({ data: { id: "singleton" } })).rejects.toMatchObject({ code: "P2002" });
    });
    it("sıfır baytlık CV reddedilir", async () => {
      await expect(db.cvFile.create({ data: { fileName: "x.pdf", storageKey: "cv/z.pdf", mimeType: "application/pdf", sizeBytes: 0, sha256: "z" } })).rejects.toThrow();
    });
  });

  describe("varsayılanlar ve tipler", () => {
    it("başvuru varsayılanı PREPARING; takvim günü saat kaymadan saklanır", async () => {
      const c = await company();
      const a = await db.application.create({ data: { companyId: c.id, position: "Dev", method: "WEBSITE", appliedAt: new Date("2026-12-15"), nextFollowUpAt: new Date("2026-12-22") } });
      expect(a.status).toBe("PREPARING");
      expect(a.appliedAt?.toISOString().slice(0, 10)).toBe("2026-12-15");
      expect(a.nextFollowUpAt?.toISOString().slice(0, 10)).toBe("2026-12-22");
      expect(a.createdAt).toBeInstanceOf(Date);
      expect(a.updatedAt).toBeInstanceOf(Date);
    });
    it("Contact.doNotContact varsayılanı false", async () => {
      const c = await company();
      const k = await db.contact.create({ data: { companyId: c.id, name: "K", email: "a@x.com" } });
      expect(k.doNotContact).toBe(false);
    });
  });
});
