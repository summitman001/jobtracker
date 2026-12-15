import "server-only";
import type { ApplicationStatus } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { todayInIstanbul } from "@/lib/dates";
import { APPLICATION_STATUS_ORDER, AWAITING_STATUSES, CLOSED_STATUSES } from "@/modules/applications";

export type FollowUpItem = { id: string; position: string; companyName: string; dueOn: Date; status: ApplicationStatus };
export type RecentApplication = { id: string; position: string; companyName: string; status: ApplicationStatus; createdAt: Date };

export type DashboardData = {
  totals: { companies: number; applications: number; emailsSent: number; responded: number; interviewInvited: number; awaitingReply: number };
  statusCounts: { status: ApplicationStatus; count: number }[];
  recent: RecentApplication[];
  followUps: { today: FollowUpItem[]; todayCount: number; overdue: FollowUpItem[]; overdueCount: number };
};

const LIST_LIMIT = 8;

/**
 * Dashboard'un tüm verisi gerçek veritabanından gelir. Boş veritabanında sıfırlar ve boş listeler döner.
 * Takip tarihleri bu aşamada Application.nextFollowUpAt'ten okunur; Aşama 9'da Reminder'a bağlanacak.
 */
export async function getDashboardData(now: Date = new Date()): Promise<DashboardData> {
  const db = getDb();
  const today = todayInIstanbul(now);
  const open = { status: { notIn: CLOSED_STATUSES } };
  const followUpSelect = { id: true, position: true, status: true, nextFollowUpAt: true, company: { select: { name: true } } } as const;
  const toItem = (a: { id: string; position: string; status: ApplicationStatus; nextFollowUpAt: Date | null; company: { name: string } }): FollowUpItem => ({
    id: a.id,
    position: a.position,
    companyName: a.company.name,
    dueOn: a.nextFollowUpAt as Date,
    status: a.status,
  });

  const [companies, applications, emailsSent, responded, interviewInvited, awaitingReply, grouped, recent, todayWhere, overdueWhere] =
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
      Promise.all([
        db.application.count({ where: { ...open, nextFollowUpAt: today } }),
        db.application.findMany({ where: { ...open, nextFollowUpAt: today }, orderBy: { createdAt: "asc" }, take: LIST_LIMIT, select: followUpSelect }),
      ]),
      Promise.all([
        db.application.count({ where: { ...open, nextFollowUpAt: { lt: today } } }),
        db.application.findMany({ where: { ...open, nextFollowUpAt: { lt: today } }, orderBy: { nextFollowUpAt: "asc" }, take: LIST_LIMIT, select: followUpSelect }),
      ]),
    ]);

  const byStatus = new Map(grouped.map((g) => [g.status, g._count._all]));
  return {
    totals: { companies, applications, emailsSent, responded, interviewInvited, awaitingReply },
    statusCounts: APPLICATION_STATUS_ORDER.map((status) => ({ status, count: byStatus.get(status) ?? 0 })),
    recent: recent.map((a) => ({ id: a.id, position: a.position, companyName: a.company.name, status: a.status, createdAt: a.createdAt })),
    followUps: {
      todayCount: todayWhere[0],
      today: todayWhere[1].map(toItem),
      overdueCount: overdueWhere[0],
      overdue: overdueWhere[1].map(toItem),
    },
  };
}
