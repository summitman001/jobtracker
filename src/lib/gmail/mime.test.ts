import { describe, expect, it } from "vitest";
import { buildRawMessage } from "./mime";

const base = { from: "ben@gmail.com", to: "ik@sirket.com", subject: "Backend Geliştirici başvurusu", body: "Merhaba,\nşirketiniz çok güzel. Şükrü" };

describe("buildRawMessage", () => {
  it("UTF-8 konuyu kodlar, düz metin gövde taşır, HTML içermez", async () => {
    const raw = (await buildRawMessage(base)).toString("utf8");
    expect(raw).toMatch(/^From: ben@gmail\.com/m);
    expect(raw).toMatch(/^To: ik@sirket\.com/m);
    expect(raw).toMatch(/^Subject: =\?UTF-8\?/m);
    expect(raw).toMatch(/Content-Type: text\/plain; charset=utf-8/i);
    expect(raw).not.toMatch(/text\/html/i);
    expect(raw).not.toContain("Şükrü"); // base64 kodlu gövde
  });
  it("PDF eki ekler ve içeriği bozulmadan taşır", async () => {
    const pdf = new TextEncoder().encode("%PDF-1.4 test");
    const raw = (await buildRawMessage({ ...base, attachment: { filename: "Şükrü CV.pdf", content: pdf, contentType: "application/pdf" } })).toString("utf8");
    expect(raw).toMatch(/multipart\/mixed/i);
    expect(raw).toMatch(/Content-Type: application\/pdf/i);
    expect(raw).toContain(Buffer.from(pdf).toString("base64"));
  });
  it("başlıklarda satır sonu varsa reddeder (Bcc enjeksiyonu)", async () => {
    await expect(buildRawMessage({ ...base, subject: "A\r\nBcc: x@y.com" })).rejects.toThrow();
    await expect(buildRawMessage({ ...base, to: "a@b.com\nBcc: x@y.com" })).rejects.toThrow();
    await expect(buildRawMessage({ ...base, from: "a@b.com\r\nX: y" })).rejects.toThrow();
  });
  it("birden fazla alıcıyı reddeder (toplu gönderim yok)", async () => {
    await expect(buildRawMessage({ ...base, to: "a@b.com, c@d.com" })).rejects.toThrow(/tek/i);
  });
});
