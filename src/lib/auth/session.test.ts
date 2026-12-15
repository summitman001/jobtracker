import { describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken } from "./session";

const secret = "s".repeat(40);

describe("oturum belirteci", () => {
  it("üretilen belirteci doğrular", async () => {
    const token = await createSessionToken(secret);
    expect(await verifySessionToken(token, secret)).toBe(true);
  });

  it("yanlış anahtarla doğrulamaz", async () => {
    const token = await createSessionToken(secret);
    expect(await verifySessionToken(token, "d".repeat(40))).toBe(false);
  });

  it("gövdesi değiştirilmiş belirteci reddeder", async () => {
    const token = await createSessionToken(secret, Date.now(), 60);
    const [body, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    payload.exp += 10_000_000;
    const forged = `${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${sig}`;
    expect(await verifySessionToken(forged, secret)).toBe(false);
  });

  it("imzası değiştirilmiş belirteci reddeder", async () => {
    const token = await createSessionToken(secret);
    const flipped = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    expect(await verifySessionToken(flipped, secret)).toBe(false);
  });

  it("süresi dolmuş belirteci reddeder", async () => {
    const now = 1_700_000_000_000;
    const token = await createSessionToken(secret, now, 60);
    expect(await verifySessionToken(token, secret, now + 59_000)).toBe(true);
    expect(await verifySessionToken(token, secret, now + 61_000)).toBe(false);
  });

  it("geleceğe tarihlenmiş belirteci reddeder", async () => {
    const now = 1_700_000_000_000;
    const token = await createSessionToken(secret, now + 3_600_000, 60);
    expect(await verifySessionToken(token, secret, now)).toBe(false);
  });

  it.each([undefined, "", "abc", "a.b.c", "....", "a.b", "x".repeat(5000)])("bozuk girdiyi (%s) hatasız reddeder", async (bad) => {
    expect(await verifySessionToken(bad as string | undefined, secret)).toBe(false);
  });
});
