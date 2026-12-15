import { describe, expect, it } from "vitest";
import { formatDay, todayInIstanbul } from "./dates";

describe("todayInIstanbul", () => {
  it("UTC 21:00 İstanbul'da ertesi gündür (UTC+3)", () => {
    expect(todayInIstanbul(new Date("2026-12-15T21:00:00Z")).toISOString()).toBe("2026-12-16T00:00:00.000Z");
  });
  it("UTC 20:59 hâlâ aynı gündür", () => {
    expect(todayInIstanbul(new Date("2026-12-15T20:59:59Z")).toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });
  it("gün sınırını yaz saatinden bağımsız (sabit UTC+3) hesaplar", () => {
    expect(todayInIstanbul(new Date("2026-07-01T21:30:00Z")).toISOString()).toBe("2026-07-02T00:00:00.000Z");
  });
});

describe("formatDay", () => {
  it("UTC gece yarısı değerini gün kaymadan gösterir", () => {
    expect(formatDay(new Date("2026-12-15T00:00:00Z"))).toContain("15");
  });
});
