import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("parola özeti", () => {
  it("doğru parolayı kabul, yanlışı reddeder", async () => {
    const stored = await hashPassword("dogru-parola-123");
    expect(await verifyPassword("dogru-parola-123", stored)).toBe(true);
    expect(await verifyPassword("yanlis-parola-123", stored)).toBe(false);
  });

  it("parolayı düz metin saklamaz, tuzlama nedeniyle her seferinde farklı üretir", async () => {
    const a = await hashPassword("ayni-parola-123");
    const b = await hashPassword("ayni-parola-123");
    expect(a).not.toContain("ayni-parola-123");
    expect(a).not.toBe(b);
    expect(a).not.toContain("$"); // .env'de dotenv-expand ile bozulmasın
  });

  it("bozuk özet biçimlerinde hata fırlatmaz, false döner", async () => {
    for (const bad of ["", "duz", "scrypt:1:2", "scrypt:x:8:1:aa:bb", "bcrypt:16384:8:1:aa:bb", "scrypt:16384:8:1:aa:bb"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });
});
