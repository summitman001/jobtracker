import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { parseDay, todayInIstanbul } from "@/lib/dates";
import { ConflictError, NeedsConfirmationError, NotFoundError, prismaCode } from "@/lib/errors";
import type { ApplicationData, ApplicationListFilter } from "./schema";
import { CLOSED_STATUSES } from "./status";
import { syncFollowUpReminder } from "./follow-up-sync";
import { computeStatusEffects } from "./transitions";

const LIST_LIMIT = 200;

type SaveOptions = { confirmDuplicate?: boolean; now?: Date };

/** Şirket ve (varsa) CV'nin var olduğunu, CV'nin arşivlenmemiş olduğunu doğrular. */
async function assertReferences(data: ApplicationData, currentCvFileId: string | null) {
  const db = getDb();
  const company = await db.company.findUnique({ where: { id: data.companyId }, select: { id: true } });
  if (!company) throw new NotFoundError("Şirket bulunamadı.");
  if (data.cvFileId) {
    const cv = await db.cvFile.findUnique({ where: { id: data.cvFileId }, select: { id: true, archivedAt: true } });
    if (!cv) throw new NotFoundError("Seçilen CV bulunamadı.");
    if (cv.archivedAt && cv.id !== currentCvFileId) throw new ConflictError("Arşivlenmiş bir CV seçilemez.");
  }
}

/** Aynı şirket + aynı pozisyon (harf duyarsız) için kapanmamış başka başvuru varsa onay ister. */
async function assertNoActiveDuplicate(data: ApplicationData, excludeId: string | null, confirmed: boolean) {
  if (confirmed || CLOSED_STATUSES.includes(data.status)) return;
  const existing = await getDb().application.findFirst({
    where: {
      companyId: data.companyId,
      position: { equals: data.position, mode: "insensitive" },
      status: { notIn: CLOSED_STATUSES },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new NeedsConfirmationError("Bu şirkette aynı pozisyon için kapanmamış bir başvurunuz zaten var. Yine de kaydetmek istiyor musunuz?");
  }
}

export async function createApplication(data: ApplicationData, options: SaveOptions = {}) {
  const now = options.now ?? new Date();
  await assertReferences(data, null);
  await assertNoActiveDuplicate(data, null, options.confirmDuplicate ?? false);
  const effects = computeStatusEffects(
    { status: "PREPARING", appliedAt: data.appliedAt, respondedAt: null, interviewInvitedAt: null },
    data.status,
    now,
    todayInIstanbul(now),
  );
  // Yeni kayıtta başlangıç durumu PREPARING sayılır; SENT ile oluşturulursa appliedAt boşsa bugüne ayarlanır.
  return getDb().$transaction(async (tx) => {
    const created = await tx.application.create({ data: { ...data, ...effects } });
    await syncFollowUpReminder(tx, created);
    return created;
  });
}

export async function updateApplication(id: string, data: ApplicationData, options: SaveOptions = {}) {
  const now = options.now ?? new Date();
  const db = getDb();
  const prev = await db.application.findUnique({ where: { id } });
  if (!prev) throw new NotFoundError("Başvuru bulunamadı.");
  await assertReferences(data, prev.cvFileId);
  await assertNoActiveDuplicate(data, id, options.confirmDuplicate ?? false);
  const effects = computeStatusEffects(
    { status: prev.status, appliedAt: data.appliedAt, respondedAt: prev.respondedAt, interviewInvitedAt: prev.interviewInvitedAt },
    data.status,
    now,
    todayInIstanbul(now),
  );
  try {
    return await db.$transaction(async (tx) => {
      const updated = await tx.application.update({ where: { id }, data: { ...data, ...effects } });
      await syncFollowUpReminder(tx, updated);
      return updated;
    });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("Başvuru bulunamadı.");
    throw err;
  }
}

/** Başvuru silinince hatırlatmaları da silinir; e-posta kayıtları korunur (bağlantısı kalkar). */
export async function deleteApplication(id: string): Promise<void> {
  try {
    await getDb().application.delete({ where: { id } });
  } catch (err) {
    if (prismaCode(err) === "P2025") throw new NotFoundError("Başvuru bulunamadı.");
    throw err;
  }
}

/** ILIKE jokerlerini (% _ \) kaçırır. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function listApplications(filter: Partial<ApplicationListFilter> = {}) {
  const where: Prisma.ApplicationWhereInput = {};
  if (filter.q) {
    const q = escapeLike(filter.q);
    where.OR = [{ position: { contains: q, mode: "insensitive" } }, { company: { name: { contains: q, mode: "insensitive" } } }];
  }
  if (filter.status) where.status = filter.status;
  if (filter.companyId) where.companyId = filter.companyId;
  if (filter.appliedFrom || filter.appliedTo) {
    where.appliedAt = {
      ...(filter.appliedFrom ? { gte: parseDay(filter.appliedFrom) } : {}),
      ...(filter.appliedTo ? { lte: parseDay(filter.appliedTo) } : {}),
    };
  }
  const db = getDb();
  const [items, total] = await Promise.all([
    db.application.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: LIST_LIMIT,
      include: { company: { select: { id: true, name: true } }, cvFile: { select: { id: true, fileName: true } } },
    }),
    db.application.count({ where }),
  ]);
  return { items, total, truncated: total > items.length };
}

export async function listApplicationsForCompany(companyId: string) {
  return getDb().application.findMany({
    where: { companyId },
    orderBy: { createdAt: "desc" },
    select: { id: true, position: true, status: true, appliedAt: true, createdAt: true },
  });
}

/**
 * E-posta başarıyla gönderilince çağrılır: son iletişim tarihi güncellenir; "Hazırlanıyor" ise "Gönderildi" olur
 * (başvuru tarihi boşsa bugüne ayarlanır). Diğer durumlar (örn. Görüşme) değiştirilmez.
 */
export async function recordEmailSent(applicationId: string, now = new Date()): Promise<void> {
  const db = getDb();
  const app = await db.application.findUnique({ where: { id: applicationId } });
  if (!app) return;
  const effects = app.status === "PREPARING" ? computeStatusEffects(app, "SENT", now, todayInIstanbul(now)) : {};
  await db.application.update({
    where: { id: applicationId },
    data: { lastContactAt: now, ...(app.status === "PREPARING" ? { status: "SENT" as const, ...effects } : {}) },
  });
}
