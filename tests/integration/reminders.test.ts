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

const holder = vi.hoisted(() => ({ client: undefined as unknown }));
vi.mock("@/lib/db", async () => {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@/generated/prisma/client");
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://unused" }) });
  holder.client = client;
  return { getDb: () => client };
});

describe.skipIf(!url)("hatırlatmalar ve takip senkronu (gerçek PostgreSQL)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  const NOW = new Date("2026-12-15T12:00:00Z"); // İstanbul: 15 Aralık
  const at = (day: string) => new Date(`${day}T00:00:00+03:00`);

  const apps = () => import("@/modules/applications/service");
  const rem = () => import("@/modules/reminders/service");
  const parseApp = async (companyId: string, extra: Record<string, unknown> = {}) => {
    const { applicationSchema } = await import("@/modules/applications/schema");
    return applicationSchema.parse({ companyId, position: "Backend", method: "EMAIL", status: "SENT", appliedAt: "2026-12-01", ...extra });
  };
  const parseRem = async (applicationId: string, extra: Record<string, unknown> = {}) => {
    const { reminderSchema } = await import("@/modules/reminders/schema");
    return reminderSchema.parse({ applicationId, type: "CUSTOM", title: "Ara", date: "2026-12-20", ...extra });
  };
  const openFollowUps = (applicationId: string) => prisma.reminder.findMany({ where: { applicationId, type: "FOLLOW_UP", doneAt: null } });

  beforeEach(async () => {
    await prisma.emailLog.deleteMany();
    await prisma.reminder.deleteMany();
    await prisma.application.deleteMany();
    await prisma.company.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
  });
  const company = () => prisma.company.create({ data: { name: "Acme", nameKey: "acme" } });

  describe("nextFollowUpAt ↔ FOLLOW_UP senkronu", () => {
    it("takip tarihiyle oluşturulan başvuru bir açık takip hatırlatması üretir (İstanbul gün başı)", async () => {
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-22" }), { now: NOW });
      const r = await openFollowUps(a.id);
      expect(r).toHaveLength(1);
      expect(r[0].dueAt.toISOString()).toBe("2026-12-21T21:00:00.000Z");
      expect(r[0].title).toBe("Takip: Backend");
    });
    it("takip tarihi olmayan başvuru hatırlatma üretmez", async () => {
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id), { now: NOW });
      expect(await openFollowUps(a.id)).toHaveLength(0);
    });
    it("tarih değişince aynı hatırlatma güncellenir (çoğalmaz), temizlenince silinir", async () => {
      const s = await apps();
      const c = await company();
      const a = await s.createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-22" }), { now: NOW });
      const [first] = await openFollowUps(a.id);
      await s.updateApplication(a.id, await parseApp(c.id, { nextFollowUpAt: "2026-12-25", position: "Backend" }), { now: NOW });
      const after = await openFollowUps(a.id);
      expect(after).toHaveLength(1);
      expect(after[0].id).toBe(first.id);
      expect(after[0].dueAt.toISOString()).toBe("2026-12-24T21:00:00.000Z");
      await s.updateApplication(a.id, await parseApp(c.id), { now: NOW });
      expect(await openFollowUps(a.id)).toHaveLength(0);
    });
    it("pozisyon adı değişince hatırlatma başlığı güncellenir", async () => {
      const s = await apps();
      const c = await company();
      const a = await s.createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-22" }), { now: NOW });
      await s.updateApplication(a.id, await parseApp(c.id, { nextFollowUpAt: "2026-12-22", position: "Frontend" }), { now: NOW });
      expect((await openFollowUps(a.id))[0].title).toBe("Takip: Frontend");
    });
    it("başvuru silinince hatırlatmaları da silinir", async () => {
      const s = await apps();
      const c = await company();
      const a = await s.createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-22" }), { now: NOW });
      await s.deleteApplication(a.id);
      expect(await prisma.reminder.count()).toBe(0);
    });
    it("kayıt hatasında (olmayan şirket) hatırlatma da oluşmaz (işlem bütünlüğü)", async () => {
      await expect((await apps()).createApplication(await parseApp("yok", { nextFollowUpAt: "2026-12-22" }), { now: NOW })).rejects.toBeTruthy();
      expect(await prisma.reminder.count()).toBe(0);
    });
  });

  describe("tamamlama, silme, yeniden açma", () => {
    it("takip hatırlatması tamamlanınca listeden düşer ve başvurudaki takip tarihi temizlenir; geçmiş kalır", async () => {
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-15" }), { now: NOW });
      const [r] = await openFollowUps(a.id);
      const s = await rem();
      expect((await s.getReminderBuckets(NOW)).todayCount).toBe(1);
      const done = await s.completeReminder(r.id, NOW);
      expect(done.doneAt).toEqual(NOW);
      expect((await prisma.application.findUniqueOrThrow({ where: { id: a.id } })).nextFollowUpAt).toBeNull();
      expect((await s.getReminderBuckets(NOW)).todayCount).toBe(0);
      expect(await prisma.reminder.count({ where: { doneAt: { not: null } } })).toBe(1); // geçmiş durur
      // tekrar tamamlamak idempotent
      expect((await s.completeReminder(r.id, new Date("2026-12-16T12:00:00Z"))).doneAt).toEqual(NOW);
    });
    it("tamamlanan takip yeniden açılamaz; yeni tarih verilince YENİ hatırlatma oluşur", async () => {
      const s = await rem();
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-15" }), { now: NOW });
      const [r] = await openFollowUps(a.id);
      await s.completeReminder(r.id, NOW);
      await expect(s.reopenReminder(r.id)).rejects.toMatchObject({ code: "CONFLICT" });
      await (await apps()).updateApplication(a.id, await parseApp(c.id, { nextFollowUpAt: "2026-12-30" }), { now: NOW });
      const open = await openFollowUps(a.id);
      expect(open).toHaveLength(1);
      expect(open[0].id).not.toBe(r.id);
    });
    it("açık takip hatırlatması silinince başvurudaki takip tarihi de temizlenir", async () => {
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-22" }), { now: NOW });
      const [r] = await openFollowUps(a.id);
      await (await rem()).deleteReminder(r.id);
      expect((await prisma.application.findUniqueOrThrow({ where: { id: a.id } })).nextFollowUpAt).toBeNull();
      await expect((await rem()).deleteReminder(r.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    it("özel hatırlatma oluşturulur, düzenlenir, tamamlanır, yeniden açılır ve silinir", async () => {
      const s = await rem();
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id), { now: NOW });
      const r = await s.createReminder(await parseRem(a.id, { note: "not" }));
      expect(r).toMatchObject({ type: "CUSTOM", title: "Ara", note: "not" });
      expect(r.dueAt.toISOString()).toBe("2026-12-19T21:00:00.000Z");
      const u = await s.updateReminder(r.id, await parseRem(a.id, { title: "Yeni", type: "INTERVIEW", date: "2026-12-21" }));
      expect(u).toMatchObject({ title: "Yeni", type: "INTERVIEW" });
      await s.completeReminder(r.id, NOW);
      expect((await s.reopenReminder(r.id)).doneAt).toBeNull();
      await s.deleteReminder(r.id);
      expect(await prisma.reminder.count()).toBe(0);
    });
    it("olmayan başvuruya hatırlatma eklenemez; takip hatırlatması elle düzenlenemez", async () => {
      const s = await rem();
      await expect(s.createReminder(await parseRem("yok"))).rejects.toMatchObject({ code: "NOT_FOUND" });
      const c = await company();
      const a = await (await apps()).createApplication(await parseApp(c.id, { nextFollowUpAt: "2026-12-22" }), { now: NOW });
      const [fu] = await openFollowUps(a.id);
      await expect(s.updateReminder(fu.id, await parseRem(a.id))).rejects.toMatchObject({ code: "VALIDATION" });
      await expect(s.completeReminder("yok")).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    it("şema FOLLOW_UP türünü elle oluşturmaya izin vermez ve geçersiz tarihi reddeder", async () => {
      const { reminderSchema } = await import("@/modules/reminders/schema");
      expect(reminderSchema.safeParse({ applicationId: "a", type: "FOLLOW_UP", title: "t", date: "2026-12-20" }).success).toBe(false);
      expect(reminderSchema.safeParse({ applicationId: "a", type: "CUSTOM", title: "t", date: "2026-02-30" }).success).toBe(false);
      expect(reminderSchema.safeParse({ applicationId: "a", type: "CUSTOM", title: " ", date: "2026-12-20" }).success).toBe(false);
    });
  });

  describe("dashboard listeleri (İstanbul günü)", () => {
    async function seed() {
      const c = await company();
      const mk = (position: string, status: "SENT" | "AWAITING_REPLY" | "INTERVIEW" | "REJECTED" | "PREPARING") =>
        prisma.application.create({ data: { companyId: c.id, position, method: "EMAIL", status, appliedAt: new Date("2026-12-01") } });
      const sent = await mk("A-sent", "SENT");
      const wait = await mk("B-wait", "AWAITING_REPLY");
      const itv = await mk("C-itv", "INTERVIEW");
      const rej = await mk("D-rej", "REJECTED");
      await mk("E-prep", "PREPARING");
      const r = (applicationId: string, type: "FOLLOW_UP" | "INTERVIEW" | "CUSTOM", day: string, extra: Record<string, unknown> = {}) =>
        prisma.reminder.create({ data: { applicationId, type, title: `${type}-${day}`, dueAt: at(day), ...extra } });
      return { sent, wait, itv, rej, r };
    }
    it("bugün / gecikmiş / yaklaşan görüşme / yanıt bekleyen doğru ayrılır; tamamlananlar ve kapalı başvurular dışarıda kalır", async () => {
      const { sent, wait, itv, rej, r } = await seed();
      await r(sent.id, "FOLLOW_UP", "2026-12-15"); // bugün
      await r(wait.id, "FOLLOW_UP", "2026-12-14"); // gecikmiş (dün)
      await r(wait.id, "CUSTOM", "2026-12-01"); // gecikmiş özel
      await r(itv.id, "INTERVIEW", "2026-12-15"); // bugün + yaklaşan görüşme
      await r(itv.id, "INTERVIEW", "2026-12-20"); // yaklaşan görüşme
      await r(itv.id, "INTERVIEW", "2026-12-10"); // geçmiş görüşme: gecikmiş, yaklaşana girmez
      await r(sent.id, "FOLLOW_UP", "2026-12-16", { doneAt: NOW }); // tamamlanmış
      await r(sent.id, "CUSTOM", "2026-12-10", { doneAt: NOW }); // tamamlanmış gecikmiş: görünmez
      await r(rej.id, "FOLLOW_UP", "2026-12-10"); // kapalı başvuru: görünmez
      await r(rej.id, "CUSTOM", "2026-12-10"); // kapalı başvuru ama özel: görünür (gecikmiş)
      const b = await (await rem()).getReminderBuckets(NOW);
      expect(b.today.map((x) => x.title).sort()).toEqual(["FOLLOW_UP-2026-12-15", "INTERVIEW-2026-12-15"]);
      expect(b.overdue.map((x) => x.title).sort()).toEqual(["CUSTOM-2026-12-01", "CUSTOM-2026-12-10", "FOLLOW_UP-2026-12-14", "INTERVIEW-2026-12-10"]);
      expect(b.interviews.map((x) => x.title)).toEqual(["INTERVIEW-2026-12-15", "INTERVIEW-2026-12-20"]);
      expect(b.awaiting.map((x) => x.position).sort()).toEqual(["A-sent", "B-wait"]);
      expect([b.todayCount, b.overdueCount, b.interviewCount, b.awaitingCount]).toEqual([2, 4, 2, 2]);
    });
    it("gün sınırı İstanbul'a göre: 20:59Z'de 15'i, 21:00Z'de 16'sı bugündür", async () => {
      const { sent, r } = await seed();
      await r(sent.id, "FOLLOW_UP", "2026-12-15");
      await r(sent.id, "CUSTOM", "2026-12-16");
      const s = await rem();
      const before = await s.getReminderBuckets(new Date("2026-12-15T20:59:59Z"));
      expect(before.today.map((x) => x.title)).toEqual(["FOLLOW_UP-2026-12-15"]);
      expect(before.overdueCount).toBe(0);
      const after = await s.getReminderBuckets(new Date("2026-12-15T21:00:00Z"));
      expect(after.today.map((x) => x.title)).toEqual(["CUSTOM-2026-12-16"]);
      expect(after.overdue.map((x) => x.title)).toEqual(["FOLLOW_UP-2026-12-15"]);
    });
    it("liste sınırı 8'dir ama sayaç gerçek toplamı verir", async () => {
      const { sent, r } = await seed();
      for (let i = 0; i < 10; i++) await r(sent.id, "CUSTOM", "2026-12-15");
      const b = await (await rem()).getReminderBuckets(NOW);
      expect(b.today).toHaveLength(8);
      expect(b.todayCount).toBe(10);
    });
    it("listReminders görünümleri: açık / tamamlanan / tümü", async () => {
      const { sent, r } = await seed();
      await r(sent.id, "CUSTOM", "2026-12-20");
      await r(sent.id, "CUSTOM", "2026-12-21", { doneAt: NOW });
      const s = await rem();
      expect((await s.listReminders("open")).length).toBe(1);
      expect((await s.listReminders("done")).length).toBe(1);
      expect((await s.listReminders("all")).length).toBe(2);
    });
  });
});

