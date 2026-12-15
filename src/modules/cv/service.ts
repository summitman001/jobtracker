import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { AppError, ConflictError, NotFoundError, prismaCode } from "@/lib/errors";
import { getStorage, StorageNotFoundError } from "@/lib/storage";
import type { CvUpdateData } from "./schema";
import { checkCvMeta, checkPdfSignature, PDF_MIME, sanitizeFileName } from "./validate";

export type UploadInput = { name: string; type: string; bytes: Uint8Array; description: string | null };

/** Dosyayı doğrular (uzantı, MIME, boyut, PDF imzası), aynı içerik varsa reddeder, özel depolamaya yazar. */
export async function uploadCv(input: UploadInput, opts: { maxBytes?: number } = {}) {
  const maxBytes = opts.maxBytes ?? getEnv().CV_MAX_BYTES;
  const problem = checkCvMeta({ name: input.name, type: input.type, size: input.bytes.byteLength }, maxBytes);
  if (problem) throw new AppError(problem, "VALIDATION");
  if (!checkPdfSignature(input.bytes)) throw new AppError("Dosya geçerli bir PDF değil.", "VALIDATION");

  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const db = getDb();
  const dup = await db.cvFile.findUnique({ where: { sha256 }, select: { fileName: true } });
  if (dup) throw new ConflictError(`Bu dosya zaten yüklü ("${dup.fileName}").`);

  // Diskteki ad kullanıcıdan gelmez: rastgele anahtar (yol enjeksiyonu ve çakışma olmaz).
  const storageKey = `cv/${randomUUID()}.pdf`;
  const storage = getStorage();
  await storage.save(storageKey, input.bytes);
  try {
    return await db.cvFile.create({
      data: { fileName: sanitizeFileName(input.name), description: input.description, storageKey, mimeType: PDF_MIME, sizeBytes: input.bytes.byteLength, sha256 },
    });
  } catch (err) {
    await storage.delete(storageKey).catch(() => undefined); // yetim dosya bırakma
    if (prismaCode(err) === "P2002") throw new ConflictError("Bu dosya zaten yüklü.");
    throw err;
  }
}

export async function listCvs() {
  return getDb().cvFile.findMany({
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
    include: { _count: { select: { applications: true } } },
  });
}

/** Başvuru formundaki seçim kutusu için arşivlenmemiş CV'ler. */
export async function listCvOptions() {
  return getDb().cvFile.findMany({ where: { archivedAt: null }, orderBy: { fileName: "asc" }, select: { id: true, fileName: true } });
}

export async function updateCv(id: string, data: CvUpdateData) {
  try {
    return await getDb().cvFile.update({ where: { id }, data: { fileName: sanitizeFileName(data.fileName), description: data.description } });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("CV bulunamadı.");
    throw err;
  }
}

export async function setCvArchived(id: string, archived: boolean, now = new Date()) {
  try {
    return await getDb().cvFile.update({ where: { id }, data: { archivedAt: archived ? now : null } });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("CV bulunamadı.");
    throw err;
  }
}

/** Başvuruda kullanılan CV silinemez (arşivlenir); kullanılmayan CV hem kayıttan hem diskten silinir. */
export async function deleteCv(id: string): Promise<void> {
  const db = getDb();
  const cv = await db.cvFile.findUnique({ where: { id }, select: { storageKey: true, _count: { select: { applications: true } } } });
  if (!cv) throw new NotFoundError("CV bulunamadı.");
  if (cv._count.applications > 0) throw new ConflictError("Bu CV başvurularda kullanılıyor; silmek yerine arşivleyin.");
  try {
    await db.cvFile.delete({ where: { id } });
  } catch (err) {
    if (prismaCode(err) === "P2003") throw new ConflictError("Bu CV başvurularda kullanılıyor; silmek yerine arşivleyin.");
    if (prismaCode(err) === "P2025") throw new NotFoundError("CV bulunamadı.");
    throw err;
  }
  await getStorage().delete(cv.storageKey);
}

/** İndirme için kayıt ve içerik. Depolamada dosya yoksa NotFoundError. */
export async function readCv(id: string) {
  const cv = await getDb().cvFile.findUnique({ where: { id } });
  if (!cv) throw new NotFoundError("CV bulunamadı.");
  try {
    return { cv, data: await getStorage().read(cv.storageKey) };
  } catch (err) {
    if (err instanceof StorageNotFoundError) throw new NotFoundError("CV dosyası depolamada bulunamadı.");
    throw err;
  }
}
