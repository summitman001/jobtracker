import { describe, expect, it } from "vitest";
import type { ThreadMessage } from "@/lib/gmail/types";
import { selectInboundMessages } from "./tracking";

const msg = (id: string, from: string): ThreadMessage => ({ id, threadId: "t1", from, subject: "Re: x", snippet: "s", receivedAt: new Date("2026-12-15T10:00:00Z") });

describe("selectInboundMessages", () => {
  it("kendi gönderdiklerimizi ve bilinenleri ayıklar", () => {
    const r = selectInboundMessages([msg("1", "ben@gmail.com"), msg("2", "ik@sirket.com"), msg("3", "ik@sirket.com")], "ben@gmail.com", new Set(["3"]));
    expect(r.map((m) => m.id)).toEqual(["2"]);
  });
  it("adres karşılaştırması büyük/küçük harf ve boşluk duyarsızdır", () => {
    expect(selectInboundMessages([msg("1", "Ben@Gmail.com ")], " ben@gmail.com", new Set())).toEqual([]);
  });
  it("boş konuşmada boş döner", () => {
    expect(selectInboundMessages([], "ben@gmail.com", new Set())).toEqual([]);
  });
});
