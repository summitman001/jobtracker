import type { ApplicationStatus } from "@/generated/prisma/client";

/** Gösterim sırası ve Türkçe etiketler (CLAUDE.md §3.C). */
export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  "PREPARING",
  "SENT",
  "AWAITING_REPLY",
  "REPLIED",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "COMPLETED",
];

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  PREPARING: "Hazırlanıyor",
  SENT: "Gönderildi",
  AWAITING_REPLY: "Yanıt Bekleniyor",
  REPLIED: "Yanıt Geldi",
  INTERVIEW: "Görüşme",
  REJECTED: "Olumsuz",
  OFFER: "Teklif",
  COMPLETED: "Tamamlandı",
};

/** Takip gerektirmeyen (kapanmış) durumlar. */
export const CLOSED_STATUSES: ApplicationStatus[] = ["REJECTED", "COMPLETED"];

/** Yanıt bekleyen sayılan durumlar. */
export const AWAITING_STATUSES: ApplicationStatus[] = ["SENT", "AWAITING_REPLY"];
