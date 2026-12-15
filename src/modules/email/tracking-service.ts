import "server-only";
import { getDb } from "@/lib/db";
import { AppError, prismaCode } from "@/lib/errors";
import { GmailError } from "@/lib/gmail/types";
import { defaultGmailDeps, getConnectedGmail, getGmailStatus, markGmailNeedsReauth } from "@/modules/settings";
import type { SendDeps } from "./send-service";
import { selectInboundMessages } from "./tracking";

const LOOKBACK_DAYS = 60;
const MAX_THREADS = 50;

/**
 * Manuel tetiklenen yanıt denetimi: son gönderilen konuşmalara bakar, yeni gelen mesajları INBOUND kayıt olarak ekler.
 * Yalnızca gönderen, konu ve Gmail'in kısa özeti saklanır (tam gövde okunmaz). Başvuru durumu DEĞİŞTİRİLMEZ.
 */
export async function checkReplies(deps: SendDeps = defaultGmailDeps, now = new Date()) {
  const status = await getGmailStatus();
  if (!status.canReadReplies) throw new AppError("Yanıt takibi için Gmail’i okuma izniyle yeniden bağlayın (Ayarlar).", "VALIDATION");
  const { client, address } = await getConnectedGmail(deps);
  const db = getDb();

  const since = new Date(now.getTime() - LOOKBACK_DAYS * 24 * 3600 * 1000);
  const sent = await db.emailLog.findMany({
    where: { direction: "OUTBOUND", status: "SENT", gmailThreadId: { not: null }, sentAt: { gte: since } },
    orderBy: { sentAt: "desc" },
    take: MAX_THREADS * 2,
  });
  const byThread = new Map<string, (typeof sent)[number]>();
  for (const s of sent) if (s.gmailThreadId && !byThread.has(s.gmailThreadId)) byThread.set(s.gmailThreadId, s);

  let newReplies = 0;
  let errors = 0;
  for (const [threadId, outbound] of [...byThread].slice(0, MAX_THREADS)) {
    try {
      const messages = await client.listThreadMessages(threadId);
      const known = new Set((await db.emailLog.findMany({ where: { gmailThreadId: threadId, gmailMessageId: { not: null } }, select: { gmailMessageId: true } })).map((k) => k.gmailMessageId as string));
      for (const m of selectInboundMessages(messages, address, known)) {
        try {
          await db.emailLog.create({
            data: {
              direction: "INBOUND",
              status: "RECEIVED",
              applicationId: outbound.applicationId,
              companyId: outbound.companyId,
              contactId: outbound.contactId,
              toEmail: address,
              fromEmail: m.from,
              subject: m.subject,
              body: m.snippet,
              gmailMessageId: m.id,
              gmailThreadId: threadId,
              receivedAt: m.receivedAt,
              idempotencyKey: `inbound:${m.id}`,
            },
          });
          newReplies++;
        } catch (err) {
          if (prismaCode(err) !== "P2002") throw err; // aynı mesaj zaten kayıtlı: yut
        }
      }
    } catch (err) {
      errors++;
      if (err instanceof GmailError && err.needsReauth) {
        await markGmailNeedsReauth().catch(() => undefined);
        break;
      }
    }
  }
  return { checked: Math.min(byThread.size, MAX_THREADS), newReplies, errors };
}
