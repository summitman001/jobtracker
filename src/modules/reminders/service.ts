import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { istanbulDayBounds, istanbulDayOf } from "@/lib/dates";
import { AppError, ConflictError, NotFoundError, prismaCode } from "@/lib/errors";
import { AWAITING_STATUSES, CLOSED_STATUSES } from "@/modules/applications";
import type { ReminderData } from "./schema";

const LIST_LIMIT = 8;
const FOLLOW_UP_HINT = "Takip hatırlatması başvurudaki “Sonraki takip” tarihinden yönetilir.";

/** Kapanmış (Olumsuz/Tamamlandı) başvurulara ait takip ve görüşme hatırlatmaları görünmez; özel (CUSTOM) hatırlatmalar görünür kalır. */
const visibleOpen: Prisma.ReminderWhereInput = {
  doneAt: null,
  OR: [{ type: "CUSTOM" }, { application: { status: { notIn: CLOSED_STATUSES } } }],
};

const include = { application: { select: { id: true, position: true, status: true, company: { select: { id: true, name: true } } } } } as const;

export async function createReminder(data: ReminderData) {
  const app = await getDb().application.findUnique({ where: { id: data.applicationId }, select: { id: true } });
  if (!app) throw new NotFoundError("Başvuru bulunamadı.");
  return getDb().reminder.create({ data: { applicationId: data.applicationId, type: data.type, title: data.title, note: data.note, dueAt: data.date } });
}

export async function updateReminder(id: string, data: ReminderData) {
  const db = getDb();
  const prev = await db.reminder.findUnique({ where: { id }, select: { type: true } });
  if (!prev) throw new NotFoundError("Hatırlatma bulunamadı.");
  if (prev.type === "FOLLOW_UP") throw new AppError(FOLLOW_UP_HINT, "VALIDATION");
  const app = await db.application.findUnique({ where: { id: data.applicationId }, select: { id: true } });
  if (!app) throw new NotFoundError("Başvuru bulunamadı.");
  return db.reminder.update({ where: { id }, data: { applicationId: data.applicationId, type: data.type, title: data.title, note: data.note, dueAt: data.date } });
}

/**
 * Tamamlar (idempotent: zaten tamamsa değişmez). Takip hatırlatması tamamlanınca başvurudaki
 * "Sonraki takip" tarihi temizlenir, böylece iki kaynak birbirinden ayrışmaz.
 */
export async function completeReminder(id: string, now = new Date()) {
  const db = getDb();
  return db.$transaction(async (tx) => {
    const r = await tx.reminder.findUnique({ where: { id } });
    if (!r) throw new NotFoundError("Hatırlatma bulunamadı.");
    if (r.doneAt) return r;
    const done = await tx.reminder.update({ where: { id }, data: { doneAt: now } });
    if (r.type === "FOLLOW_UP") await tx.application.update({ where: { id: r.applicationId }, data: { nextFollowUpAt: null } });
    return done;
  });
}

/** Tamamlananı yeniden açar. Takip hatırlatması açılamaz: yeni bir takip tarihi başvurudan belirlenir. */
export async function reopenReminder(id: string) {
  const r = await getDb().reminder.findUnique({ where: { id }, select: { type: true } });
  if (!r) throw new NotFoundError("Hatırlatma bulunamadı.");
  if (r.type === "FOLLOW_UP") throw new ConflictError("Tamamlanan takip yeniden açılamaz. Başvuruda yeni bir “Sonraki takip” tarihi belirleyin.");
  return getDb().reminder.update({ where: { id }, data: { doneAt: null } });
}

/** Açık takip hatırlatması silinirse başvurudaki takip tarihi de temizlenir (tutarlılık). */
export async function deleteReminder(id: string): Promise<void> {
  await getDb().$transaction(async (tx) => {
    const r = await tx.reminder.findUnique({ where: { id } });
    if (!r) throw new NotFoundError("Hatırlatma bulunamadı.");
    await tx.reminder.delete({ where: { id } }).catch((err) => {
      if (prismaCode(err) === "P2025") throw new NotFoundError("Hatırlatma bulunamadı.");
      throw err;
    });
    if (r.type === "FOLLOW_UP" && !r.doneAt) await tx.application.update({ where: { id: r.applicationId }, data: { nextFollowUpAt: null } });
  });
}

export async function listReminders(view: "open" | "done" | "all" = "open") {
  const where: Prisma.ReminderWhereInput = view === "open" ? { doneAt: null } : view === "done" ? { doneAt: { not: null } } : {};
  return getDb().reminder.findMany({
    where,
    include,
    orderBy: view === "done" ? { doneAt: "desc" } : { dueAt: "asc" },
    take: 200,
  });
}

export type ReminderItem = {
  id: string;
  applicationId: string;
  type: "FOLLOW_UP" | "INTERVIEW" | "CUSTOM";
  title: string;
  position: string;
  companyName: string;
  dueOn: Date;
};
export type AwaitingItem = { id: string; position: string; companyName: string; since: Date | null };

export type ReminderBuckets = {
  today: ReminderItem[];
  todayCount: number;
  overdue: ReminderItem[];
  overdueCount: number;
  interviews: ReminderItem[];
  interviewCount: number;
  awaiting: AwaitingItem[];
  awaitingCount: number;
};

type Row = Awaited<ReturnType<typeof fetchRows>>[number];
function fetchRows(where: Prisma.ReminderWhereInput, orderBy: Prisma.ReminderOrderByWithRelationInput) {
  return getDb().reminder.findMany({ where, orderBy, take: LIST_LIMIT, include });
}
const toItem = (r: Row): ReminderItem => ({
  id: r.id,
  applicationId: r.applicationId,
  type: r.type,
  title: r.title,
  position: r.application.position,
  companyName: r.application.company.name,
  dueOn: istanbulDayOf(r.dueAt),
});

/**
 * Dashboard için dört liste (gün sınırları İstanbul'a göre):
 *  - bugün: açık, vadesi bugün,   - gecikmiş: açık, vadesi bugünden önce,
 *  - yaklaşan görüşmeler: açık INTERVIEW, bugün ve sonrası,   - yanıt bekleyen: Gönderildi / Yanıt Bekleniyor başvuruları.
 * Tamamlanan hatırlatmalar hiçbir listede görünmez.
 */
export async function getReminderBuckets(now = new Date()): Promise<ReminderBuckets> {
  const db = getDb();
  const { start, end } = istanbulDayBounds(now);
  const todayWhere: Prisma.ReminderWhereInput = { ...visibleOpen, dueAt: { gte: start, lt: end } };
  const overdueWhere: Prisma.ReminderWhereInput = { ...visibleOpen, dueAt: { lt: start } };
  const interviewWhere: Prisma.ReminderWhereInput = { ...visibleOpen, type: "INTERVIEW", dueAt: { gte: start } };
  const awaitingWhere: Prisma.ApplicationWhereInput = { status: { in: AWAITING_STATUSES } };

  const [today, todayCount, overdue, overdueCount, interviews, interviewCount, awaiting, awaitingCount] = await Promise.all([
    fetchRows(todayWhere, { createdAt: "asc" }),
    db.reminder.count({ where: todayWhere }),
    fetchRows(overdueWhere, { dueAt: "asc" }),
    db.reminder.count({ where: overdueWhere }),
    fetchRows(interviewWhere, { dueAt: "asc" }),
    db.reminder.count({ where: interviewWhere }),
    db.application.findMany({
      where: awaitingWhere,
      orderBy: [{ appliedAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: LIST_LIMIT,
      select: { id: true, position: true, appliedAt: true, company: { select: { name: true } } },
    }),
    db.application.count({ where: awaitingWhere }),
  ]);
  return {
    today: today.map(toItem),
    todayCount,
    overdue: overdue.map(toItem),
    overdueCount,
    interviews: interviews.map(toItem),
    interviewCount,
    awaiting: awaiting.map((a) => ({ id: a.id, position: a.position, companyName: a.company.name, since: a.appliedAt })),
    awaitingCount,
  };
}

/** Hatırlatma formundaki başvuru seçimi için gerçek başvurular. */
export async function listApplicationOptions() {
  const apps = await getDb().application.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, position: true, company: { select: { name: true } } },
  });
  return apps.map((a) => ({ id: a.id, label: `${a.company.name} · ${a.position}` }));
}

