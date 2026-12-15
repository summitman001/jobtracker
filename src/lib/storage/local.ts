import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  StorageConflictError,
  StorageInvalidKeyError,
  StorageNotFoundError,
  type StorageProvider,
} from "./types";

/**
 * Anahtar kuralı: "/" ile ayrılmış bölümler; her bölüm harf/rakamla başlar, yalnızca harf, rakam, "_" ve "-" içerir;
 * son bölüm isteğe bağlı tek bir uzantı alabilir. ".." , "\", ":", mutlak yol, boşluk ve gizli dosya adı bu yüzden reddedilir.
 */
const SEGMENT = "[A-Za-z0-9][A-Za-z0-9_-]{0,127}";
const KEY_PATTERN = new RegExp(`^${SEGMENT}(?:/${SEGMENT})*(?:\\.[A-Za-z0-9]{1,10})?$`);
const MAX_KEY_LENGTH = 256;
/** Windows'ta aygıt adı olan bölümler (CON, NUL, COM1 ...) dosya olarak açılamaz. */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function assertValidKey(key: string): void {
  if (typeof key !== "string" || key.length === 0 || key.length > MAX_KEY_LENGTH || !KEY_PATTERN.test(key)) {
    throw new StorageInvalidKeyError("Geçersiz depolama anahtarı");
  }
  const segments = key.split("/");
  const last = segments.length - 1;
  segments.forEach((segment, i) => {
    const name = i === last ? segment.replace(/\.[A-Za-z0-9]+$/, "") : segment;
    if (WINDOWS_RESERVED.test(name)) throw new StorageInvalidKeyError("Geçersiz depolama anahtarı");
  });
}

export function createLocalStorage(rootDir: string): StorageProvider {
  const root = path.resolve(rootDir);

  /** Anahtarı doğrular, kökün dışına çıkmadığını yol çözümlemesiyle ikinci kez kontrol eder. */
  function resolveKey(key: string): string {
    assertValidKey(key);
    const target = path.resolve(root, ...key.split("/"));
    const relative = path.relative(root, target);
    if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new StorageInvalidKeyError("Geçersiz depolama anahtarı");
    }
    return target;
  }

  return {
    async save(key, data) {
      const target = resolveKey(key);
      await mkdir(path.dirname(target), { recursive: true });
      try {
        await writeFile(target, data, { flag: "wx" });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "EEXIST") {
          throw new StorageConflictError("Bu anahtarla bir dosya zaten var");
        }
        throw err;
      }
    },

    async read(key) {
      const target = resolveKey(key);
      try {
        return await readFile(target);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") throw new StorageNotFoundError("Dosya bulunamadı");
        throw err;
      }
    },

    async delete(key) {
      const target = resolveKey(key);
      try {
        await unlink(target);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      }
    },
  };
}
