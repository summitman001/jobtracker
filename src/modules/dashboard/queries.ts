import "server-only";
import type { ApplicationStatus } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { APPLICATION_STATUS_ORDER, AWAITING_STATUSES } from "@/modules/applications";
import { getReminderBuckets, type ReminderBuckets } from "@/modules/reminders";

export type RecentApplication = { id: string; position: string; companyName: string; status: ApplicationStatus; createdAt: Date };

export type DashboardData = {
  totals: { companies: number; applications: number; emailsSent: number; responded: number; interviewInvited: number; awaitingReply: number };
  statusCounts: { status: ApplicationStatus; count: number }[];
  recent: RecentApplication[];
  reminders: ReminderBuckets;
};

/**
 * Dashboard'un tüm verisi gerçek veritabanından gelir. Boş veritabanında sıfırlar ve boş listeler döner.
 * Takip, görüşme ve gecikme listeleri Reminder tablosundan (İstanbul gününe göre) gelir.
 */
export async function getDashboardData(now: Date = new Date()): Promise<DashboardData> {
  const db = getDb();
  const [companies, applications, emailsSent, responded, interviewInvited, awaitingReply, grouped, recent, reminders] =
    await Promise.all([
      db.company.count(),
      db.application.count(),
      db.emailLog.count({ where: { direction: "OUTBOUND", status: "SENT" } }),
      db.application.count({ where: { respondedAt: { not: null } } }),
      db.application.count({ where: { interviewInvitedAt: { not: null } } }),
      db.application.count({ where: { status: { in: AWAITING_STATUSES } } }),
      db.application.groupBy({ by: ["status"], _count: { _all: true } }),
      db.application.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, position: true, status: true, createdAt: true, company: { select: { name: true } } },
      }),
      getReminderBuckets(now),
    ]);

  const byStatus = new Map(grouped.map((g) => [g.status, g._count._all]));
  return {
    totals: { companies, applications, emailsSent, responded, interviewInvited, awaitingReply },
    statusCounts: APPLICATION_STATUS_ORDER.map((status) => ({ status, count: byStatus.get(status) ?? 0 })),
    recent: recent.map((a) => ({ id: a.id, position: a.position, companyName: a.company.name, status: a.status, createdAt: a.createdAt })),
    reminders,
  };
}
