import MailComposer from "nodemailer/lib/mail-composer";
import type { OutgoingMessage } from "./types";

const MAX_HEADER_LEN = 998;

/** Başlık değerlerinde satır sonu olamaz (başlık enjeksiyonu). */
function assertSingleLine(name: string, value: string) {
  if (/[\r\n]/.test(value) || value.length > MAX_HEADER_LEN) throw new Error(`${name} geçersiz.`);
}

/** RFC 5322 MIME iletisini oluşturur: text/plain UTF-8, isteğe bağlı tek ek. Elle MIME yazılmaz. */
export async function buildRawMessage(message: OutgoingMessage): Promise<Buffer> {
  assertSingleLine("Gönderen", message.from);
  assertSingleLine("Alıcı", message.to);
  assertSingleLine("Konu", message.subject);
  if (message.to.includes(",") || message.to.includes(";")) throw new Error("Tek bir alıcı adresi olmalı.");
  const composer = new MailComposer({
    from: message.from,
    to: message.to,
    subject: message.subject,
    text: message.body,
    textEncoding: "base64",
    attachments: message.attachment
      ? [{ filename: message.attachment.filename, content: Buffer.from(message.attachment.content), contentType: message.attachment.contentType }]
      : [],
  });
  return new Promise<Buffer>((resolve, reject) => {
    composer.compile().build((err, buf) => (err ? reject(err) : resolve(buf)));
  });
}

export function toBase64Url(buf: Buffer): string {
  return buf.toString("base64url");
}
