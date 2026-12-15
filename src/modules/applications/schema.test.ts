import { describe, expect, it } from "vitest";
import { applicationListFilterSchema, applicationSchema } from "./schema";

const base = { companyId: "c1", position: " Dev ", method: "EMAIL", status: "PREPARING" } as const;

describe("applicationSchema", () => {
  it("zorunlu alanlarla geçer, isteğe bağlıları null yapar", () => {
    expect(applicationSchema.parse(base)).toEqual({
      companyId: "c1", position: "Dev", jobUrl: null, appliedAt: null, cvFileId: null, method: "EMAIL", status: "PREPARING",
      notes: null, lastContactAt: null, nextFollowUpAt: null,
    });
  });
  it("şirket, pozisyon, yöntem ve durum zorunlu", () => {
    expect(applicationSchema.safeParse({ ...base, companyId: "" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, position: "  " }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, method: "" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, status: "YOK" }).success).toBe(false);
  });
  it("tarihleri doğru çevirir: takvim günü UTC gece yarısı, son iletişim İstanbul gün başı", () => {
    const r = applicationSchema.parse({ ...base, appliedAt: "2026-12-15", nextFollowUpAt: "2026-12-22", lastContactAt: "2026-12-15" });
    expect(r.appliedAt?.toISOString()).toBe("2026-12-15T00:00:00.000Z");
    expect(r.nextFollowUpAt?.toISOString()).toBe("2026-12-22T00:00:00.000Z");
    expect(r.lastContactAt?.toISOString()).toBe("2026-12-14T21:00:00.000Z");
  });
  it("geçersiz takvim günlerini reddeder", () => {
    for (const bad of ["2026-02-30", "2026-13-01", "15.12.2026", "abc", "2026-1-1"]) {
      expect(applicationSchema.safeParse({ ...base, appliedAt: bad }).success, bad).toBe(false);
    }
  });
  it("takip tarihi başvuru tarihinden önce olamaz", () => {
    const r = applicationSchema.safeParse({ ...base, appliedAt: "2026-12-15", nextFollowUpAt: "2026-12-14" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["nextFollowUpAt"]);
    expect(applicationSchema.safeParse({ ...base, appliedAt: "2026-12-15", nextFollowUpAt: "2026-12-15" }).success).toBe(true);
    expect(applicationSchema.safeParse({ ...base, nextFollowUpAt: "2026-12-14" }).success).toBe(true); // başvuru tarihi yoksa karşılaştırılmaz
  });
  it("ilan adresini doğrular", () => {
    expect(applicationSchema.parse({ ...base, jobUrl: "site.com/ilan/1" }).jobUrl).toBe("https://site.com/ilan/1");
    expect(applicationSchema.safeParse({ ...base, jobUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("applicationListFilterSchema", () => {
  it("geçersiz durum ve tarihleri sessizce yok sayar (URL elle bozulsa da sayfa çalışır)", () => {
    expect(applicationListFilterSchema.parse({ status: "YOK", appliedFrom: "bozuk", appliedTo: "2026-12-01" })).toEqual({ appliedTo: "2026-12-01" });
  });
});
