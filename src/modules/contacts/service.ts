import "server-only";
import { getDb } from "@/lib/db";
import { ConflictError, NotFoundError, prismaCode } from "@/lib/errors";
import type { ContactData } from "./schema";

export async function listContacts(companyId: string) {
  return getDb().contact.findMany({ where: { companyId }, orderBy: [{ name: "asc" }] });
}

export async function createContact(companyId: string, data: ContactData) {
  try {
    return await getDb().contact.create({ data: { ...data, companyId } });
  } catch (err) {
    if (prismaCode(err) === "P2002") throw new ConflictError("Bu e-posta adresi bu şirkette zaten kayıtlı.");
    if (prismaCode(err) === "P2003") throw new NotFoundError("Şirket bulunamadı.");
    throw err;
  }
}

export async function updateContact(id: string, data: ContactData) {
  try {
    return await getDb().contact.update({ where: { id }, data });
  } catch (err) {
    if (prismaCode(err) === "P2002") throw new ConflictError("Bu e-posta adresi bu şirkette zaten kayıtlı.");
    if (prismaCode(err) === "P2025") throw new NotFoundError("Kişi bulunamadı.");
    throw err;
  }
}

export async function deleteContact(id: string): Promise<void> {
  try {
    await getDb().contact.delete({ where: { id } });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("Kişi bulunamadı.");
    throw err;
  }
}
