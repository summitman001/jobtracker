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

describe.skipIf(!url)("şirket ve kişi servisleri (gerçek PostgreSQL)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.application.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.company.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
  });

  const companies = () => import("@/modules/companies/service");
  const contacts = () => import("@/modules/contacts/service");
  const data = async (name: string, extra: Record<string, string> = {}) => {
    const { companySchema } = await import("@/modules/companies/schema");
    return companySchema.parse({ name, ...extra });
  };
  const contactData = async (email: string, extra: Record<string, unknown> = {}) => {
    const { contactSchema } = await import("@/modules/contacts/schema");
    return contactSchema.parse({ name: "Kişi", email, doNotContact: false, ...extra });
  };

  describe("tekrar kontrolü", () => {
    it("büyük/küçük harf, fazladan boşluk ve Unicode farkına rağmen aynı şirketi tekrar eklemez", async () => {
      const s = await companies();
      await s.createCompany(await data("Acme Yazılım"));
      for (const dup of ["acme yazılım", "  ACME   yazılım ", "Acme Yazılım"]) {
        await expect(s.createCompany(await data(dup))).rejects.toMatchObject({ code: "CONFLICT" });
      }
      expect(await prisma.company.count()).toBe(1);
    });
    it("Türkçe karakterli adı kaydeder (CHECK kısıtına takılmaz)", async () => {
      const s = await companies();
      await expect(s.createCompany(await data("İş Bankası Şişecam Ğ"))).resolves.toBeTruthy();
      await expect(s.createCompany(await data("IŞIK Ölçüm"))).resolves.toBeTruthy();
    });
    it("güncellemede başka şirketin adına çevirmeyi reddeder, kendi adını korumaya izin verir", async () => {
      const s = await companies();
      const a = await s.createCompany(await data("A Şirketi"));
      await s.createCompany(await data("B Şirketi"));
      await expect(s.updateCompany(a.id, await data("b şirketi"))).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(s.updateCompany(a.id, await data("A ŞİRKETİ", { city: "Ankara" }))).resolves.toMatchObject({ city: "Ankara" });
    });
    it("olmayan şirketi güncellemek NOT_FOUND verir", async () => {
      const s = await companies();
      await expect(s.updateCompany("yok", await data("X"))).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    it("aynı şirkette aynı e-posta (harf farkıyla) eklenmez; başka şirkette eklenir", async () => {
      const s = await companies();
      const c = await contacts();
      const a = await s.createCompany(await data("A"));
      const b = await s.createCompany(await data("B"));
      await c.createContact(a.id, await contactData("hr@x.com"));
      await expect(c.createContact(a.id, await contactData("HR@X.COM"))).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(c.createContact(b.id, await contactData("hr@x.com"))).resolves.toBeTruthy();
    });
    it("olmayan şirkete kişi eklemek NOT_FOUND verir", async () => {
      const c = await contacts();
      await expect(c.createContact("yok", await contactData("a@x.com"))).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("silme", () => {
    it("başvurusu olan şirket silinemez ve sayıyı mesajda söyler", async () => {
      const s = await companies();
      const a = await s.createCompany(await data("A"));
      await prisma.application.createMany({ data: [1, 2].map((n) => ({ companyId: a.id, position: `P${n}`, method: "EMAIL" as const })) });
      await expect(s.deleteCompany(a.id)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("2 başvuru") });
      expect(await prisma.company.count()).toBe(1);
    });
    it("başvurusuz şirket kişileriyle birlikte silinir", async () => {
      const s = await companies();
      const c = await contacts();
      const a = await s.createCompany(await data("A"));
      await c.createContact(a.id, await contactData("a@x.com"));
      await s.deleteCompany(a.id);
      expect(await prisma.company.count()).toBe(0);
      expect(await prisma.contact.count()).toBe(0);
    });
    it("olmayan şirket/kişi silmek NOT_FOUND verir", async () => {
      const s = await companies();
      const c = await contacts();
      await expect(s.deleteCompany("yok")).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(c.deleteContact("yok")).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    it("kişi silinince e-posta kaydı korunur", async () => {
      const s = await companies();
      const c = await contacts();
      const a = await s.createCompany(await data("A"));
      const k = await c.createContact(a.id, await contactData("a@x.com"));
      await prisma.emailLog.create({ data: { direction: "OUTBOUND", status: "SENT", contactId: k.id, toEmail: "a@x.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: "k" } });
      await c.deleteContact(k.id);
      const log = await prisma.emailLog.findFirstOrThrow();
      expect(log.contactId).toBeNull();
      expect(log.toEmail).toBe("a@x.com");
    });
  });

  describe("arama ve filtre", () => {
    async function seed() {
      const s = await companies();
      await s.createCompany(await data("Alfa Yazılım", { industry: "Yazılım", city: "İstanbul", website: "alfa.com" }));
      await s.createCompany(await data("Beta Bank", { industry: "Finans", city: "Ankara" }));
      await s.createCompany(await data("Gama Teknoloji", { industry: "Yazılım", city: "Ankara" }));
      return s;
    }
    it("ada, sektöre, şehre ve web sitesine göre büyük/küçük harf duyarsız arar", async () => {
      const s = await seed();
      expect((await s.listCompanies({ q: "alfa" })).items.map((c) => c.name)).toEqual(["Alfa Yazılım"]);
      expect((await s.listCompanies({ q: "ALFA" })).total).toBe(1);
      expect((await s.listCompanies({ q: "finans" })).items.map((c) => c.name)).toEqual(["Beta Bank"]);
      expect((await s.listCompanies({ q: "alfa.com" })).total).toBe(1);
    });
    it("sektör ve şehir filtreleri birlikte çalışır", async () => {
      const s = await seed();
      expect((await s.listCompanies({ industry: "Yazılım" })).total).toBe(2);
      expect((await s.listCompanies({ city: "Ankara" })).total).toBe(2);
      expect((await s.listCompanies({ industry: "Yazılım", city: "Ankara" })).items.map((c) => c.name)).toEqual(["Gama Teknoloji"]);
      expect((await s.listCompanies({ q: "bank", city: "İstanbul" })).total).toBe(0);
    });
    it("LIKE joker karakterleri düz metin sayılır", async () => {
      const s = await seed();
      for (const q of ["%", "_", "\\"]) expect((await s.listCompanies({ q })).total, q).toBe(0);
      await s.createCompany(await data("100% Yazılım"));
      expect((await s.listCompanies({ q: "100%" })).items.map((c) => c.name)).toEqual(["100% Yazılım"]);
    });
    it("kişi ve başvuru sayılarını döndürür; filtre seçenekleri gerçek değerlerdir", async () => {
      const s = await seed();
      const c = await contacts();
      const alfa = (await s.listCompanies({ q: "alfa" })).items[0];
      await c.createContact(alfa.id, await contactData("a@x.com"));
      await prisma.application.create({ data: { companyId: alfa.id, position: "P", method: "EMAIL" } });
      const row = (await s.listCompanies({ q: "alfa" })).items[0];
      expect(row._count).toEqual({ contacts: 1, applications: 1 });
      expect(await s.listFilterOptions()).toEqual({ industries: ["Finans", "Yazılım"], cities: ["Ankara", "İstanbul"] });
    });
    it("sonuç yoksa boş liste döner", async () => {
      const s = await companies();
      expect(await s.listCompanies({ q: "hiçbiri" })).toEqual({ items: [], total: 0, truncated: false });
    });
  });
});
