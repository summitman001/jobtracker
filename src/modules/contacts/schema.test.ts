import { describe, expect, it } from "vitest";
import { contactSchema } from "./schema";

const base = { name: "Ayşe", email: "HR@Acme.com ", doNotContact: false };

describe("contactSchema", () => {
  it("e-postayı kırpar ve küçük harfe çevirir", () => {
    expect(contactSchema.parse(base).email).toBe("hr@acme.com");
  });
  it("isteğe bağlı alanları null yapar", () => {
    expect(contactSchema.parse({ ...base, department: "", phone: "", emailSource: " " })).toMatchObject({ department: null, phone: null, emailSource: null });
  });
  it("geçersiz e-postayı ve boş ismi reddeder", () => {
    for (const email of ["", "yok", "a@", "@b.com", "a b@c.com"]) {
      expect(contactSchema.safeParse({ ...base, email }).success, email).toBe(false);
    }
    expect(contactSchema.safeParse({ ...base, name: " " }).success).toBe(false);
  });
  it("telefon biçimini doğrular", () => {
    expect(contactSchema.parse({ ...base, phone: "+90 (212) 555-12.34" }).phone).toBe("+90 (212) 555-12.34");
    expect(contactSchema.safeParse({ ...base, phone: "abc" }).success).toBe(false);
  });
  it("doNotContact boolean olmalı", () => {
    expect(contactSchema.safeParse({ ...base, doNotContact: undefined }).success).toBe(false);
    expect(contactSchema.parse({ ...base, doNotContact: true }).doNotContact).toBe(true);
  });
});
