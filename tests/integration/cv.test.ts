import { readdirSync, rmSync } from "node:fs";
import path from "node:path";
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

const holder = vi.hoisted(() => ({ client: undefined as unknown, dir: "" }));
vi.mock("@/lib/db", async () => {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@/generated/prisma/client");
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://unused" }) });
  holder.client = client;
  return { getDb: () => client };
});
vi.mock("@/lib/storage", async () => {
  const { mkdtempSync } = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { createLocalStorage } = await import("@/lib/storage/local");
  const types = await import("@/lib/storage/types");
  holder.dir = mkdtempSync(path.join(os.tmpdir(), "jt-cv-"));
  const storage = createLocalStorage(holder.dir);
  return { ...types, getStorage: () => storage };
});

const pdf = (body = "x") => new TextEncoder().encode(`%PDF-1.7\n${body}\n%%EOF`);

describe.skipIf(!url)("CV servisi (gerçek PostgreSQL + gerçek disk)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  const svc = () => import("@/modules/cv/service");
  const files = () => {
    try {
      return readdirSync(path.join(holder.dir, "cv"));
    } catch {
      return [];
    }
  };

  beforeEach(async () => {
    await prisma.application.deleteMany();
    await prisma.cvFile.deleteMany();
    await prisma.company.deleteMany();
    rmSync(path.join(holder.dir, "cv"), { recursive: true, force: true });
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
    if (holder.dir) rmSync(holder.dir, { recursive: true, force: true });
  });

  const up = (over: Partial<{ name: string; type: string; bytes: Uint8Array; description: string | null }> = {}) =>
    svc().then((s) => s.uploadCv({ name: "Ahmet CV.pdf", type: "application/pdf", bytes: pdf(), description: null, ...over }, { maxBytes: 1024 * 1024 }));

  it("geçerli PDF'i rastgele anahtarla diske ve veritabanına yazar", async () => {
    const cv = await up({ description: "Backend" });
    expect(cv).toMatchObject({ fileName: "Ahmet CV.pdf", description: "Backend", mimeType: "application/pdf" });
    expect(cv.storageKey).toMatch(/^cv\/[0-9a-f-]{36}\.pdf$/);
    expect(cv.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(files()).toHaveLength(1);
    const { data } = await (await svc()).readCv(cv.id);
    expect(Buffer.from(data).equals(Buffer.from(pdf()))).toBe(true);
  });
  it("kullanıcı adı diske yansımaz (yol enjeksiyonu denemesi)", async () => {
    const cv = await up({ name: "../../etc/passwd.pdf" });
    expect(cv.fileName).toBe("passwd.pdf");
    expect(cv.storageKey.startsWith("cv/")).toBe(true);
  });
  it("PDF olmayan içeriği (imza), yanlış MIME'ı, yanlış uzantıyı ve büyük dosyayı reddeder; diskte iz bırakmaz", async () => {
    const s = await svc();
    await expect(up({ bytes: new TextEncoder().encode("<html>sahte</html>") })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(up({ type: "text/html" })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(up({ name: "cv.exe" })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(s.uploadCv({ name: "b.pdf", type: "application/pdf", bytes: pdf("y".repeat(2000)), description: null }, { maxBytes: 1024 })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(files()).toHaveLength(0);
    expect(await prisma.cvFile.count()).toBe(0);
  });
  it("aynı içeriği ikinci kez yüklemeyi reddeder (ad farklı olsa da)", async () => {
    await up();
    await expect(up({ name: "baska.pdf" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(files()).toHaveLength(1);
  });
  it("kullanılmayan CV silinince hem kayıt hem dosya gider; olmayan CV NOT_FOUND", async () => {
    const s = await svc();
    const cv = await up();
    await s.deleteCv(cv.id);
    expect(files()).toHaveLength(0);
    expect(await prisma.cvFile.count()).toBe(0);
    await expect(s.deleteCv(cv.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("başvuruda kullanılan CV silinemez, arşivlenebilir; arşivli CV seçeneklerde görünmez", async () => {
    const s = await svc();
    const cv = await up();
    const c = await prisma.company.create({ data: { name: "A", nameKey: "a" } });
    await prisma.application.create({ data: { companyId: c.id, position: "P", method: "EMAIL", status: "PREPARING", cvFileId: cv.id } });
    await expect(s.deleteCv(cv.id)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(files()).toHaveLength(1);
    expect((await s.listCvOptions()).map((x) => x.id)).toEqual([cv.id]);
    await s.setCvArchived(cv.id, true);
    expect(await s.listCvOptions()).toEqual([]);
    expect((await s.listCvs())[0]).toMatchObject({ id: cv.id, _count: { applications: 1 } });
    await s.setCvArchived(cv.id, false);
    expect(await s.listCvOptions()).toHaveLength(1);
  });
  it("düzenleme görünen adı temizler; dosya içeriği değişmez", async () => {
    const s = await svc();
    const cv = await up();
    const r = await s.updateCv(cv.id, { fileName: "Yeni <ad>", description: "açıklama" });
    expect(r).toMatchObject({ fileName: "Yeni ad.pdf", description: "açıklama", storageKey: cv.storageKey });
    await expect(s.updateCv("yok", { fileName: "x", description: null })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("diskten silinmiş dosya için readCv NOT_FOUND verir", async () => {
    const s = await svc();
    const cv = await up();
    rmSync(path.join(holder.dir, cv.storageKey));
    await expect(s.readCv(cv.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
