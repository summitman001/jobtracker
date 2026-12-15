import "server-only";
import { getDb } from "@/lib/db";
import { ConflictError, NotFoundError, prismaCode } from "@/lib/errors";
import type { EmailTemplateData } from "./template-schema";

const DUPLICATE_NAME = "Bu adla bir şablon zaten var.";

/** Ad büyük/küçük harf duyarsız benzersiz olmalı (DB unique yalnızca birebir eşleşmeyi yakalar). */
async function assertNameFree(name: string, excludeId: string | null) {
  const clash = await getDb().emailTemplate.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true },
  });
  if (clash) throw new ConflictError(DUPLICATE_NAME);
}

export async function createEmailTemplate(data: EmailTemplateData) {
  await assertNameFree(data.name, null);
  try {
    return await getDb().emailTemplate.create({ data });
  } catch (err) {
    if (prismaCode(err) === "P2002") throw new ConflictError(DUPLICATE_NAME);
    throw err;
  }
}

export async function updateEmailTemplate(id: string, data: EmailTemplateData) {
  await assertNameFree(data.name, id);
  try {
    return await getDb().emailTemplate.update({ where: { id }, data });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("Şablon bulunamadı.");
    if (prismaCode(err) === "P2002") throw new ConflictError(DUPLICATE_NAME);
    throw err;
  }
}

/** Şablon silinince gönderim kayıtları korunur (templateId boşalır; konu ve gövde anlık görüntü olarak kalır). */
export async function deleteEmailTemplate(id: string): Promise<void> {
  try {
    await getDb().emailTemplate.delete({ where: { id } });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("Şablon bulunamadı.");
    throw err;
  }
}

export async function getEmailTemplate(id: string) {
  return getDb().emailTemplate.findUnique({ where: { id } });
}

export async function listEmailTemplates() {
  return getDb().emailTemplate.findMany({ orderBy: { name: "asc" } });
}

/** Önizleme formundaki "başvurudan doldur" seçimi için gerçek başvuru ve kişi verileri. */
export async function listPreviewSources() {
  const apps = await getDb().application.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, position: true, company: { select: { name: true, contacts: { orderBy: { name: "asc" }, select: { id: true, name: true } } } } },
  });
  return apps.map((a) => ({ id: a.id, position: a.position, company: a.company.name, contacts: a.company.contacts }));
}
