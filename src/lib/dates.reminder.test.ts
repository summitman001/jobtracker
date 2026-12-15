import { describe, expect, it } from "vitest";
import { addIstanbulDays, istanbulDayBounds, istanbulDayOf } from "./dates";

describe("istanbulDayBounds", () => {
  it("öğle saatinde gün 21:00Z'den 21:00Z'ye uzanır", () => {
    const { start, end } = istanbulDayBounds(new Date("2026-12-15T12:00:00Z"));
    expect(start.toISOString()).toBe("2026-12-14T21:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-15T21:00:00.000Z");
  });
  it("gece yarısı sınırı: 20:59:59Z hâlâ 15 Aralık, 21:00:00Z artık 16 Aralık", () => {
    expect(istanbulDayBounds(new Date("2026-12-15T20:59:59.999Z")).start.toISOString()).toBe("2026-12-14T21:00:00.000Z");
    expect(istanbulDayBounds(new Date("2026-12-15T21:00:00.000Z")).start.toISOString()).toBe("2026-12-15T21:00:00.000Z");
  });
  it("ay ve yıl geçişinde doğru gün başlangıcı verir", () => {
    expect(istanbulDayBounds(new Date("2026-12-31T22:00:00Z")).start.toISOString()).toBe("2026-12-31T21:00:00.000Z"); // 1 Ocak 2027 01:00 İstanbul
    expect(istanbulDayBounds(new Date("2027-03-01T00:00:00Z")).start.toISOString()).toBe("2027-02-28T21:00:00.000Z");
  });
});

describe("istanbulDayOf", () => {
  it("zaman damgasını İstanbul takvim gününe çevirir", () => {
    expect(istanbulDayOf(new Date("2026-12-15T21:00:00Z")).toISOString()).toBe("2026-12-16T00:00:00.000Z");
    expect(istanbulDayOf(new Date("2026-12-15T20:59:00Z")).toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });
  it("gün başlangıcıyla gidiş-dönüş tutarlıdır", () => {
    const { start } = istanbulDayBounds(new Date("2026-12-15T12:00:00Z"));
    expect(istanbulDayOf(start).toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });
});

describe("addIstanbulDays", () => {
  it("gün ekler ve çıkarır", () => {
    const { start } = istanbulDayBounds(new Date("2026-12-15T12:00:00Z"));
    expect(addIstanbulDays(start, 1).toISOString()).toBe("2026-12-15T21:00:00.000Z");
    expect(addIstanbulDays(start, -7).toISOString()).toBe("2026-12-07T21:00:00.000Z");
  });
});
