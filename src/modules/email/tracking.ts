import type { ThreadMessage } from "@/lib/gmail/types";

/**
 * Yanıt eşleştirme kuralı (saf): bir konuşmadaki mesajlardan, gönderen kendimiz olmayan ve daha önce
 * kaydedilmemiş olanlar "gelen yanıt" sayılır. Eşleşme Gmail thread kimliğiyle yapılır; konu/gönderen adresi
 * yalnızca kayıtta saklanır. Başvuru DURUMU otomatik değiştirilmez (manuel güncellenir).
 */
export function selectInboundMessages(messages: ThreadMessage[], ownAddress: string, knownMessageIds: ReadonlySet<string>): ThreadMessage[] {
  const own = ownAddress.trim().toLowerCase();
  return messages.filter((m) => m.from.trim().toLowerCase() !== own && !knownMessageIds.has(m.id));
}
