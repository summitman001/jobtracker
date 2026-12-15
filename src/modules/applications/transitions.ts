import type { ApplicationStatus } from "@/generated/prisma/enums";

/** Bu durumlardan birine geçmek, işverenden bir yanıt gelmiş demektir. */
const RESPONSE_STATUSES: ApplicationStatus[] = ["REPLIED", "INTERVIEW", "OFFER", "REJECTED"];

export type StatusSnapshot = {
  status: ApplicationStatus;
  appliedAt: Date | null;
  respondedAt: Date | null;
  interviewInvitedAt: Date | null;
};

export type StatusEffects = Partial<Pick<StatusSnapshot, "appliedAt" | "respondedAt" | "interviewInvitedAt">>;

/**
 * Durum değişiminin yan etkilerini hesaplar (PLAN.md §4 kuralları):
 *  - Yanıt durumlarına (Yanıt Geldi, Görüşme, Teklif, Olumsuz) ilk geçişte respondedAt set edilir.
 *  - Görüşme'ye ilk geçişte interviewInvitedAt set edilir.
 *  - Hazırlanıyor → Gönderildi geçişinde başvuru tarihi boşsa bugüne ayarlanır.
 *  - Bu alanlar bir kez set edildikten sonra durum geri alınsa bile SİLİNMEZ (sayaçlar geçmişi korur).
 * `today` İstanbul gününün UTC gece yarısıdır (@db.Date biçimi).
 */
export function computeStatusEffects(prev: StatusSnapshot, next: ApplicationStatus, now: Date, today: Date): StatusEffects {
  const effects: StatusEffects = {};
  if (RESPONSE_STATUSES.includes(next) && !prev.respondedAt) effects.respondedAt = now;
  if (next === "INTERVIEW" && !prev.interviewInvitedAt) effects.interviewInvitedAt = now;
  if (prev.status === "PREPARING" && next === "SENT" && !prev.appliedAt) effects.appliedAt = today;
  return effects;
}
