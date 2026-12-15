import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLocalStorage } from "./local";
import { StorageConflictError, StorageInvalidKeyError, StorageNotFoundError, type StorageProvider } from "./types";

let base: string;
let root: string;
let storage: StorageProvider;

beforeEach(async () => {
  base = await mkdtemp(path.join(os.tmpdir(), "jt-storage-"));
  root = path.join(base, "root");
  await mkdir(root);
  storage = createLocalStorage(root);
});

afterEach(async () => {
  await rm(base, { recursive: true, force: true });
});

const data = new TextEncoder().encode("%PDF-1.7 test");

describe("yerel depolama: temel işlemler", () => {
  it("kaydeder, okur, siler", async () => {
    await storage.save("cv/abc-123.pdf", data);
    expect((await storage.read("cv/abc-123.pdf")).equals(Buffer.from(data))).toBe(true);
    await storage.delete("cv/abc-123.pdf");
    await expect(storage.read("cv/abc-123.pdf")).rejects.toBeInstanceOf(StorageNotFoundError);
  });

  it("olmayan dosyayı silmek hata değildir (idempotent)", async () => {
    await expect(storage.delete("cv/yok.pdf")).resolves.toBeUndefined();
  });

  it("var olan anahtarın üzerine yazmaz", async () => {
    await storage.save("cv/a.pdf", data);
    await expect(storage.save("cv/a.pdf", data)).rejects.toBeInstanceOf(StorageConflictError);
  });
});

describe("yerel depolama: path traversal koruması", () => {
  const evil = [
    "../outside.pdf",
    "cv/../../outside.pdf",
    "..",
    ".",
    "/etc/passwd",
    "/abs/path.pdf",
    "C:/Windows/win.ini",
    "C:\\Windows\\win.ini",
    "cv\\..\\..\\outside.pdf",
    "cv/..\\outside.pdf",
    "%2e%2e/outside.pdf",
    "..%2foutside.pdf",
    "cv//double.pdf",
    "cv/.hidden",
    ".env",
    "cv/file.pdf:stream",
    "cv/file.pdf.",
    "cv/bo sluk.pdf",
    "cv/null\u0000.pdf",
    "CON",
    "cv/nul.pdf",
    "",
    "a".repeat(300),
  ];

  it.each(evil)("save reddeder: %j", async (key) => {
    await expect(storage.save(key, data)).rejects.toBeInstanceOf(StorageInvalidKeyError);
  });

  it.each(evil)("read reddeder: %j", async (key) => {
    await expect(storage.read(key)).rejects.toBeInstanceOf(StorageInvalidKeyError);
  });

  it.each(evil)("delete reddeder: %j", async (key) => {
    await expect(storage.delete(key)).rejects.toBeInstanceOf(StorageInvalidKeyError);
  });

  it("kökün dışındaki bir dosyayı okutmaz ve silmez", async () => {
    const outside = path.join(base, "outside.pdf");
    await writeFile(outside, "gizli");
    await expect(storage.read("../outside.pdf")).rejects.toBeInstanceOf(StorageInvalidKeyError);
    await expect(storage.delete("../outside.pdf")).rejects.toBeInstanceOf(StorageInvalidKeyError);
    expect(await readFile(outside, "utf8")).toBe("gizli");
  });

  it("kötü anahtarla kök dışına dosya yazılmaz", async () => {
    await expect(storage.save("../written.pdf", data)).rejects.toBeInstanceOf(StorageInvalidKeyError);
    await expect(readFile(path.join(base, "written.pdf"))).rejects.toThrow();
  });

  it("geçerli anahtar biçimlerini kabul eder", async () => {
    for (const key of ["cv/3f2a9c1e-7b1d-4c55-9c3e-0a1b2c3d4e5f.pdf", "tek", "x/b/c_d-e.PDF"]) {
      await expect(storage.save(key, data)).resolves.toBeUndefined();
    }
  });
});
