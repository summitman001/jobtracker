import type { ApplicationMethod, ApplicationStatus } from "@/generated/prisma/enums";

/** Gösterim sırası ve Türkçe etiketler (CLAUDE.md §3.C). */
export const APPLICATION_STATUSES = [
  "PREPARING",
  "SENT",
  "AWAITING_REPLY",
  "REPLIED",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "COMPLETED",
] as const satisfies readonly ApplicationStatus[];

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [...APPLICATION_STATUSES];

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

export const APPLICATION_METHODS = ["EMAIL", "WEBSITE", "LINKEDIN", "REFERRAL", "OTHER"] as const satisfies readonly ApplicationMethod[];

export const APPLICATION_METHOD_LABEL: Record<ApplicationMethod, string> = {
  EMAIL: "E-posta",
  WEBSITE: "Web sitesi",
  LINKEDIN: "LinkedIn",
  REFERRAL: "Referans",
  OTHER: "Diğer",
};

/** Takip gerektirmeyen (kapanmış) durumlar. */
export const CLOSED_STATUSES: ApplicationStatus[] = ["REJECTED", "COMPLETED"];

/** Yanıt bekleyen sayılan durumlar. */
export const AWAITING_STATUSES: ApplicationStatus[] = ["SENT", "AWAITING_REPLY"];
