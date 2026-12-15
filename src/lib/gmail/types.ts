/** Gmail sözleşmesi. Uygulama yalnızca bu arayüzü bilir; testler sahte bir uygulama takar. */

export type OutgoingMessage = {
  from: string;
  to: string;
  subject: string;
  /** Düz metin (text/plain). HTML gönderilmez. */
  body: string;
  attachment?: { filename: string; content: Uint8Array; contentType: string };
};

export type SentMessage = { id: string; threadId: string };

export type ThreadMessage = {
  id: string;
  threadId: string;
  /** Gönderen adresi (küçük harf) */
  from: string;
  subject: string;
  /** Gmail'in kısa özeti; tam gövde okunmaz (veri minimizasyonu) */
  snippet: string;
  receivedAt: Date;
};

export interface GmailClient {
  /** Gönderir. Hata durumunda GmailError fırlatır; `definite` kesin başarısızlığı belirtir. */
  send(message: OutgoingMessage): Promise<SentMessage>;
  /** Bir konuşmadaki mesajları (özet bilgiyle) döndürür. gmail.readonly kapsamı gerekir. */
  listThreadMessages(threadId: string): Promise<ThreadMessage[]>;
}

/** Gmail/OAuth hatası. `definite` true ise mesajın GÖNDERİLMEDİĞİ kesindir (örn. 4xx, geçersiz token). */
export class GmailError extends Error {
  constructor(
    message: string,
    readonly definite: boolean,
    /** Yetkilendirme geçersiz: kullanıcı Gmail'i yeniden bağlamalı */
    readonly needsReauth = false,
  ) {
    super(message);
    this.name = "GmailError";
  }
}

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
export const GMAIL_READ_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const BASE_SCOPES = ["openid", "email", GMAIL_SEND_SCOPE] as const;
export const READ_SCOPES = [...BASE_SCOPES, GMAIL_READ_SCOPE] as const;
