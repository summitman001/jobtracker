import { describe, expect, it } from "vitest";
import { toNameKey } from "./normalize";
import { companySchema } from "./schema";

describe("toNameKey", () => {
  it("boşlukları sadeleştirir ve küçük harfe çevirir", () => {
    expect(toNameKey("  Acme   Yazılım  ")).toBe("acme yazılım");
    expect(toNameKey("IBM")).toBe(toNameKey("ibm"));
  });
  it("Unicode eşdeğerlerini aynı anahtara indirir", () => {
    expect(toNameKey("Ｔｅｓｔ")).toBe("test"); // tam genişlikli harfler
    expect(toNameKey("Café")).toBe(toNameKey("Café"));
  });
  it("Türkçe karakterli adı bozmaz", () => {
    expect(toNameKey("Şişecam Ğ")).toContain("şişecam");
  });
});

describe("companySchema", () => {
  it("boş isteğe bağlı alanları null yapar ve metni kırpar", () => {
    const r = companySchema.parse({ name: "  Acme ", website: "", industry: " ", city: undefined, description: "", notes: "" });
    expect(r).toEqual({ name: "Acme", website: null, industry: null, city: null, description: null, notes: null });
  });
  it("şirket adı zorunlu", () => {
    expect(companySchema.safeParse({ name: "   " }).success).toBe(false);
  });
  it("web sitesine şema ekler, geçersizi reddeder", () => {
    expect(companySchema.parse({ name: "A", website: "firma.com" }).website).toBe("https://firma.com/");
    expect(companySchema.parse({ name: "A", website: "http://firma.com/yol" }).website).toBe("http://firma.com/yol");
    for (const bad of ["javascript:alert(1)", "not a url", "localhost", "ftp://x.com"]) {
      expect(companySchema.safeParse({ name: "A", website: bad }).success, bad).toBe(false);
    }
  });
  it("uzun alanları reddeder", () => {
    expect(companySchema.safeParse({ name: "a".repeat(201) }).success).toBe(false);
    expect(companySchema.safeParse({ name: "A", notes: "x".repeat(5001) }).success).toBe(false);
  });
});
