import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { ConflictError, NotFoundError, prismaCode } from "@/lib/errors";
import { toNameKey } from "./normalize";
import type { CompanyData, CompanyListFilter } from "./schema";

const LIST_LIMIT = 200;

/** ILIKE jokerlerini (% _ \) kaçırır; kullanıcı girdisi düz metin olarak aranır. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function createCompany(data: CompanyData) {
  try {
    return await getDb().company.create({ data: { ...data, nameKey: toNameKey(data.name) } });
  } catch (err) {
    if (prismaCode(err) === "P2002") throw new ConflictError("Bu adla kayıtlı bir şirket zaten var.");
    throw err;
  }
}

export async function updateCompany(id: string, data: CompanyData) {
  try {
    return await getDb().company.update({ where: { id }, data: { ...data, nameKey: toNameKey(data.name) } });
  } catch (err) {
    if (prismaCode(err) === "P2002") throw new ConflictError("Bu adla kayıtlı başka bir şirket zaten var.");
    if (prismaCode(err) === "P2025") throw new NotFoundError("Şirket bulunamadı.");
    throw err;
  }
}

/** Başvurusu olan şirket silinmez (onDelete: Restrict); kişileri şirketle birlikte silinir. */
export async function deleteCompany(id: string): Promise<void> {
  const db = getDb();
  const applications = await db.application.count({ where: { companyId: id } });
  if (applications > 0) {
    throw new ConflictError(`Bu şirkete bağlı ${applications} başvuru var. Şirketi silmek için önce başvuruları silin.`);
  }
  try {
    await db.company.delete({ where: { id } });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("Şirket bulunamadı.");
    if (prismaCode(err) === "P2003") throw new ConflictError("Bu şirkete bağlı kayıtlar var; silinemiyor.");
    throw err;
  }
}

export async function getCompany(id: string) {
  return getDb().company.findUnique({
    where: { id },
    include: { _count: { select: { applications: true, contacts: true } } },
  });
}

export async function listCompanies(filter: CompanyListFilter = {}) {
  const where: Prisma.CompanyWhereInput = {};
  if (filter.q) {
    where.OR = [
      { name: { contains: escapeLike(filter.q), mode: "insensitive" } },
      { industry: { contains: escapeLike(filter.q), mode: "insensitive" } },
      { city: { contains: escapeLike(filter.q), mode: "insensitive" } },
      { website: { contains: escapeLike(filter.q), mode: "insensitive" } },
    ];
  }
  if (filter.industry) where.industry = filter.industry;
  if (filter.city) where.city = filter.city;

  const [items, total] = await Promise.all([
    getDb().company.findMany({
      where,
      orderBy: { name: "asc" },
      take: LIST_LIMIT,
      include: { _count: { select: { applications: true, contacts: true } } },
    }),
    getDb().company.count({ where }),
  ]);
  return { items, total, truncated: total > items.length };
}

/** Filtre açılır listeleri için veritabanındaki gerçek sektör ve şehir değerleri. */
export async function listFilterOptions() {
  const db = getDb();
  const [industries, cities] = await Promise.all([
    db.company.findMany({ where: { industry: { not: null } }, distinct: ["industry"], select: { industry: true }, orderBy: { industry: "asc" } }),
    db.company.findMany({ where: { city: { not: null } }, distinct: ["city"], select: { city: true }, orderBy: { city: "asc" } }),
  ]);
  return {
    industries: industries.flatMap((i) => (i.industry ? [i.industry] : [])),
    cities: cities.flatMap((c) => (c.city ? [c.city] : [])),
  };
}

/** Başka modüllerdeki seçim kutuları için (örn. başvuru formu) şirket adı listesi. */
export async function listCompanyOptions() {
  return getDb().company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
}
