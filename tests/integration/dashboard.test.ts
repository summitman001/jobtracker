import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

try {
  process.loadEnvFile(".env");
} catch {
  /* .env yok */
}
const url = process.env.TEST_DATABASE_URL;
if (url && !/\/[^/?]*_test(\?|$)/.test(url)) throw new Error("TEST_DATABASE_URL bir '_test' veritabanını göstermeli.");

const db = vi.hoisted(() => ({ client: undefined as unknown }));
vi.mock("@/lib/db", async () => {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@/generated/prisma/client");
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://unused" }) });
  db.client = client;
  return { getDb: () => client };
});

describe.skipIf(!url)("dashboard sorguları (gerçek PostgreSQL)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  // 2026-12-15 12:00 UTC = İstanbul'da 15 Aralık
  const NOW = new Date("2026-12-15T12:00:00Z");

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.reminder.deleteMany();
    await prisma.application.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.company.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (db.client as PrismaClient | undefined)?.$disconnect();
  });

  async function load() {
    const { getDashboardData } = await import("@/modules/dashboard/queries");
    return getDashboardData(NOW);
  }

  it("boş veritabanında sıfırlar ve boş listeler döner (sahte veri yok)", async () => {
    const d = await load();
    expect(d.totals).toEqual({ companies: 0, applications: 0, emailsSent: 0, responded: 0, interviewInvited: 0, awaitingReply: 0 });
    expect(d.recent).toEqual([]);
    expect(d.reminders).toEqual({ today: [], todayCount: 0, overdue: [], overdueCount: 0, interviews: [], interviewCount: 0, awaiting: [], awaitingCount: 0 });
    expect(d.statusCounts).toHaveLength(8);
    expect(d.statusCounts.every((s) => s.count === 0)).toBe(true);
  });

  it("sayaçları, durum dağılımını, son başvuruları ve takipleri doğru hesaplar", async () => {
    const acme = await prisma.company.create({ data: { name: "Acme", nameKey: "acme" } });
    await prisma.company.create({ data: { name: "Beta", nameKey: "beta" } });
    const mk = (position: string, extra: Record<string, unknown> = {}) =>
      prisma.application.create({ data: { companyId: acme.id, position, method: "EMAIL", ...extra } });

    await mk("A-hazir"); // PREPARING
    const b = await mk("B-bekliyor", { status: "SENT" });
    const c = await mk("C-gecikmis", { status: "AWAITING_REPLY" });
    await mk("D-yanit", { status: "REPLIED", respondedAt: NOW });
    const e = await mk("E-gorusme", { status: "INTERVIEW", respondedAt: NOW, interviewInvitedAt: NOW });
    const f = await mk("F-olumsuz", { status: "REJECTED", respondedAt: NOW });
    const g = await mk("G-yarin", { status: "SENT" });
    const at = (day: string) => new Date(`${day}T00:00:00+03:00`); // İstanbul gün başı
    const rem = (applicationId: string, type: "FOLLOW_UP" | "INTERVIEW" | "CUSTOM", day: string, extra: Record<string, unknown> = {}) =>
      prisma.reminder.create({ data: { applicationId, type, title: `${type} ${day}`, dueAt: at(day), ...extra } });
    await rem(b.id, "FOLLOW_UP", "2026-12-15"); // bugün
    await rem(c.id, "FOLLOW_UP", "2026-12-10"); // gecikmiş
    await rem(e.id, "FOLLOW_UP", "2026-12-15"); // bugün
    await rem(f.id, "FOLLOW_UP", "2026-12-01"); // kapalı başvuru: gecikmişe girmez
    await rem(g.id, "FOLLOW_UP", "2026-12-16"); // gelecek

    await prisma.emailLog.createMany({
      data: [
        { direction: "OUTBOUND", status: "SENT", toEmail: "a@x.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: "k1" },
        { direction: "OUTBOUND", status: "DRAFT", toEmail: "a@x.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: "k2" },
        { direction: "OUTBOUND", status: "FAILED", toEmail: "a@x.com", fromEmail: "me@x.com", subject: "s", body: "b", idempotencyKey: "k3" },
        { direction: "INBOUND", status: "RECEIVED", toEmail: "me@x.com", fromEmail: "a@x.com", subject: "s", body: "b", idempotencyKey: "k4" },
      ],
    });

    const d = await load();
    expect(d.totals).toEqual({ companies: 2, applications: 7, emailsSent: 1, responded: 3, interviewInvited: 1, awaitingReply: 3 });
    const count = (s: string) => d.statusCounts.find((x) => x.status === s)?.count;
    expect([count("PREPARING"), count("SENT"), count("AWAITING_REPLY"), count("REPLIED"), count("INTERVIEW"), count("REJECTED"), count("OFFER")]).toEqual([1, 2, 1, 1, 1, 1, 0]);
    expect(d.reminders.todayCount).toBe(2);
    expect(d.reminders.today.map((i) => i.position).sort()).toEqual(["B-bekliyor", "E-gorusme"]);
    expect(d.reminders.overdueCount).toBe(1);
    expect(d.reminders.overdue[0]).toMatchObject({ position: "C-gecikmis", companyName: "Acme", type: "FOLLOW_UP" });
    expect(d.reminders.awaitingCount).toBe(3); // B, C, G
    expect(d.reminders.awaiting.map((a) => a.position).sort()).toEqual(["B-bekliyor", "C-gecikmis", "G-yarin"]);
    expect(d.recent).toHaveLength(5);
    expect(d.recent[0].position).toBe("G-yarin"); // en son eklenen
  });

  it("'bugün' İstanbul gününe göre hesaplanır (UTC 21:30 → ertesi gün)", async () => {
    const c = await prisma.company.create({ data: { name: "Acme", nameKey: "acme" } });
    const a = await prisma.application.create({ data: { companyId: c.id, position: "P", method: "EMAIL", status: "SENT" } });
    await prisma.reminder.create({ data: { applicationId: a.id, type: "FOLLOW_UP", title: "t", dueAt: new Date("2026-12-16T00:00:00+03:00") } });
    const { getDashboardData } = await import("@/modules/dashboard/queries");
    const lateUtc = new Date("2026-12-15T21:30:00Z"); // İstanbul: 16 Aralık 00:30
    expect((await getDashboardData(lateUtc)).reminders.todayCount).toBe(1);
    expect((await getDashboardData(NOW)).reminders.todayCount).toBe(0);
  });
});
