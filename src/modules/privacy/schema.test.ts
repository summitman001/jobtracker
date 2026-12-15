import { describe, expect, it } from "vitest";
import { privacyEmailSchema, retentionSchema } from "./schema";

describe("privacyEmailSchema", () => {
  it("boşlukları kırpar ve küçük harfe çevirir", () => {
    expect(privacyEmailSchema.parse({ email: "  IK@Sirket.COM " }).email).toBe("ik@sirket.com");
  });
  it.each(["", "   ", "ik", "ik@", "a b@x.com", `${"a".repeat(250)}@x.com`])("geçersizi reddeder: %j", (email) => {
    expect(privacyEmailSchema.safeParse({ email }).success).toBe(false);
  });
});

describe("retentionSchema", () => {
  it("metin sayıyı tamsayıya çevirir", () => {
    expect(retentionSchema.parse({ months: "12" }).months).toBe(12);
  });
  it.each(["0", "-1", "121", "1.5", "abc", ""])("geçersizi reddeder: %j", (months) => {
    expect(retentionSchema.safeParse({ months }).success).toBe(false);
  });
});
