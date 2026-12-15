/** Uygulamanın takvim günü hesapları Europe/Istanbul'a göre yapılır (PLAN.md varsayımı). */
export const APP_TIME_ZONE = "Europe/Istanbul";

/**
 * Verilen anın İstanbul'daki takvim gününü, o günün UTC gece yarısı olarak döndürür.
 * Prisma `@db.Date` alanları bu biçimde okunur/yazılır, bu yüzden doğrudan karşılaştırılabilir.
 */
export function todayInIstanbul(now: Date = new Date()): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** `@db.Date` değerini (UTC gece yarısı) saat kayması olmadan "15 Ara 2026" biçiminde gösterir. */
export function formatDay(day: Date): string {
  return day.toLocaleDateString("tr-TR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
}

/** Gerçek bir zaman damgasını İstanbul gününe göre gösterir. */
export function formatDateTime(at: Date): string {
  return at.toLocaleDateString("tr-TR", { timeZone: APP_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-15" biçimini doğrular (gerçek bir takvim günü olmalı). */
export function isValidDayString(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Gün metnini `@db.Date` biçimine (UTC gece yarısı) çevirir. */
export function parseDay(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Gün metnini İstanbul gününün başlangıcı olarak gerçek bir zaman damgasına çevirir (Türkiye sabit UTC+3). */
export function parseIstanbulDayStart(value: string): Date {
  return new Date(`${value}T00:00:00.000+03:00`);
}

/** `@db.Date` değerini <input type="date"> için "yyyy-mm-dd" yapar. */
export function toDayInput(day: Date | null | undefined): string {
  return day ? day.toISOString().slice(0, 10) : "";
}

/** Zaman damgasının İstanbul gününü <input type="date"> için "yyyy-mm-dd" yapar. */
export function toIstanbulDayInput(at: Date | null | undefined): string {
  if (!at) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Bir anın İstanbul gününün sınırları: [start, end). Türkiye sabit UTC+3 olduğundan gün her zaman 24 saattir.
 * Hatırlatma sorguları "bugün", "gecikmiş" ve "yaklaşan" ayrımını bu sınırlarla yapar.
 */
export function istanbulDayBounds(at: Date = new Date()): { start: Date; end: Date } {
  const start = parseIstanbulDayStart(toDayInput(todayInIstanbul(at)));
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

/** Bir zaman damgasının İstanbul gününü `@db.Date` biçiminde (UTC gece yarısı) verir. */
export function istanbulDayOf(at: Date): Date {
  return parseDay(toIstanbulDayInput(at));
}

/** İstanbul gün başlangıcına n gün ekler (n negatif olabilir). */
export function addIstanbulDays(start: Date, n: number): Date {
  return new Date(start.getTime() + n * DAY_MS);
}
