import { describe, expect, it } from "vitest";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { computeStatusEffects, type StatusSnapshot } from "./transitions";

const NOW = new Date("2026-12-15T10:00:00Z");
const TODAY = new Date("2026-12-15T00:00:00Z");
const snap = (over: Partial<StatusSnapshot> = {}): StatusSnapshot => ({ status: "PREPARING", appliedAt: null, respondedAt: null, interviewInvitedAt: null, ...over });

describe("computeStatusEffects", () => {
  it.each(["REPLIED", "INTERVIEW", "OFFER", "REJECTED"] as ApplicationStatus[])("%s ilk kez respondedAt set eder", (next) => {
    expect(computeStatusEffects(snap({ status: "SENT" }), next, NOW, TODAY).respondedAt).toEqual(NOW);
  });
  it.each(["PREPARING", "SENT", "AWAITING_REPLY", "COMPLETED"] as ApplicationStatus[])("%s respondedAt set etmez", (next) => {
    expect(computeStatusEffects(snap({ status: "REPLIED" }), next, NOW, TODAY).respondedAt).toBeUndefined();
    expect(computeStatusEffects(snap({ status: "SENT" }), next, NOW, TODAY).respondedAt).toBeUndefined();
  });
  it("respondedAt bir kez set edilmişse üzerine yazılmaz", () => {
    const earlier = new Date("2026-12-01T00:00:00Z");
    expect(computeStatusEffects(snap({ status: "REPLIED", respondedAt: earlier }), "INTERVIEW", NOW, TODAY).respondedAt).toBeUndefined();
  });
  it("Görüşme'ye ilk geçişte interviewInvitedAt set eder, tekrarında etmez", () => {
    expect(computeStatusEffects(snap({ status: "REPLIED" }), "INTERVIEW", NOW, TODAY).interviewInvitedAt).toEqual(NOW);
    expect(computeStatusEffects(snap({ status: "OFFER", interviewInvitedAt: NOW }), "INTERVIEW", NOW, TODAY).interviewInvitedAt).toBeUndefined();
  });
  it("Teklif veya Yanıt Geldi interviewInvitedAt set etmez", () => {
    expect(computeStatusEffects(snap({ status: "SENT" }), "OFFER", NOW, TODAY).interviewInvitedAt).toBeUndefined();
  });
  it("Hazırlanıyor → Gönderildi başvuru tarihi boşsa bugünü yazar, doluysa dokunmaz", () => {
    expect(computeStatusEffects(snap(), "SENT", NOW, TODAY).appliedAt).toEqual(TODAY);
    expect(computeStatusEffects(snap({ appliedAt: new Date("2026-12-01T00:00:00Z") }), "SENT", NOW, TODAY).appliedAt).toBeUndefined();
    expect(computeStatusEffects(snap({ status: "AWAITING_REPLY" }), "SENT", NOW, TODAY).appliedAt).toBeUndefined();
  });
  it("hiçbir geçiş alanları temizlemez (efektlerde null yok)", () => {
    for (const next of ["PREPARING", "SENT", "AWAITING_REPLY", "REPLIED", "INTERVIEW", "OFFER", "REJECTED", "COMPLETED"] as ApplicationStatus[]) {
      const e = computeStatusEffects(snap({ status: "INTERVIEW", appliedAt: TODAY, respondedAt: NOW, interviewInvitedAt: NOW }), next, NOW, TODAY);
      expect(Object.values(e).every((v) => v !== null)).toBe(true);
    }
  });
});
