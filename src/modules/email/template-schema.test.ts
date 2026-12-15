import { describe, expect, it } from "vitest";
import { emailTemplateSchema } from "./template-schema";

const ok = { name: " Genel başvuru ", subject: " {{position}} başvurusu ", body: "Merhaba {{contactName}},\n{{company}} için başvuruyorum.\n{{senderName}}" };

describe("emailTemplateSchema", () => {
  it("geçerli şablonu kırpar ve kabul eder", () => {
    expect(emailTemplateSchema.parse(ok)).toEqual({ name: "Genel başvuru", subject: "{{position}} başvurusu", body: ok.body });
  });
  it("ad, konu ve içerik zorunlu", () => {
    for (const k of ["name", "subject", "body"] as const) expect(emailTemplateSchema.safeParse({ ...ok, [k]: "  " }).success, k).toBe(false);
  });
  it("bilinmeyen yer tutucuyu doğru alanda reddeder", () => {
    const r = emailTemplateSchema.safeParse({ ...ok, body: "Merhaba {{firstName}}" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ path: ["body"] });
    expect(r.error?.issues[0].message).toMatch(/firstName/);
    expect(emailTemplateSchema.safeParse({ ...ok, subject: "{{x}}" }).error?.issues[0].path).toEqual(["subject"]);
  });
  it("bozuk sözdizimini reddeder", () => {
    expect(emailTemplateSchema.safeParse({ ...ok, body: "Merhaba {{company" }).success).toBe(false);
  });
  it("çok satırlı konuyu reddeder (başlık enjeksiyonu)", () => {
    expect(emailTemplateSchema.safeParse({ ...ok, subject: "A\nBcc: x@y.com" }).success).toBe(false);
  });
  it("uzunluk sınırlarını uygular", () => {
    expect(emailTemplateSchema.safeParse({ ...ok, name: "a".repeat(101) }).success).toBe(false);
    expect(emailTemplateSchema.safeParse({ ...ok, subject: "a".repeat(201) }).success).toBe(false);
    expect(emailTemplateSchema.safeParse({ ...ok, body: "a".repeat(10_001) }).success).toBe(false);
  });
});
