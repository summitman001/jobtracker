import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CryptoError, decryptSecret, encryptSecret } from "./crypto";

const key = randomBytes(32).toString("base64");
const otherKey = randomBytes(32).toString("base64");

describe("crypto", () => {
  it("şifreleyip çözer (Türkçe ve uzun metin dahil)", () => {
    for (const s of ["1//0gRefreshToken-abc", "şifreli ÇĞİÖŞÜ değer", "x".repeat(5000), ""]) {
      expect(decryptSecret(encryptSecret(s, key), key)).toBe(s);
    }
  });
  it("biçim v1:iv:tag:ct ve düz metin içermez", () => {
    const enc = encryptSecret("gizli-token-degeri", key);
    expect(enc.split(":")).toHaveLength(4);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(enc).not.toContain("gizli-token-degeri");
  });
  it("her şifreleme farklı IV üretir", () => {
    expect(encryptSecret("a", key)).not.toBe(encryptSecret("a", key));
  });
  it("yanlış anahtarla çözülmez", () => {
    expect(() => decryptSecret(encryptSecret("a", key), otherKey)).toThrow(CryptoError);
  });
  it("bozulmuş veya kurcalanmış veriyi reddeder", () => {
    const parts = encryptSecret("abc", key).split(":");
    const flip = (s: string) => (s[0] === "A" ? "B" : "A") + s.slice(1);
    expect(() => decryptSecret([parts[0], parts[1], parts[2], flip(parts[3])].join(":"), key)).toThrow(CryptoError);
    expect(() => decryptSecret([parts[0], parts[1], flip(parts[2]), parts[3]].join(":"), key)).toThrow(CryptoError);
    expect(() => decryptSecret("v1:a:b", key)).toThrow(CryptoError);
    expect(() => decryptSecret("v2:a:b:c", key)).toThrow(CryptoError);
    expect(() => decryptSecret("düz metin", key)).toThrow(CryptoError);
  });
  it("eksik veya yanlış uzunlukta anahtarı reddeder; hata mesajı değer içermez", () => {
    for (const bad of [undefined, "", "kisa", Buffer.alloc(16).toString("base64")]) {
      expect(() => encryptSecret("a", bad)).toThrow(CryptoError);
    }
    try {
      decryptSecret(encryptSecret("cok-gizli", key), otherKey);
    } catch (e) {
      expect(String(e)).not.toContain("cok-gizli");
    }
  });
});
