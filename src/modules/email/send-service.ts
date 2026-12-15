import "server-only";
import { getDb } from "@/lib/db";
import { parseIstanbulDayStart, toDayInput, todayInIstanbul } from "@/lib/dates";
import { AppError, ConflictError, NeedsConfirmationError, NotFoundError } from "@/lib/errors";
import { GmailError, type GmailClient } from "@/lib/gmail/types";
import { recordEmailSent } from "@/modules/applications";
import { readCv } from "@/modules/cv";
import { defaultGmailDeps, getConnectedGmail, getSettings, markGmailNeedsReauth } from "@/modules/settings";

export type SendDeps = { createClient: (refreshToken: string) => GmailClient };

const ALREADY = "Bu e-posta zaten gönderildi veya gönderiliyor.";

/**
 * Onaylı gönderim. İçerik istemciden alınmaz: yalnızca kayıt kimliği gelir ve kayıttaki anlık görüntü gönderilir.
 * Sıra: kontroller (doNotContact, günlük sınır, tekrar) → ek ve token hazırlığı → atomik DRAFT→SENDING geçişi → Gmail.
 * Atomik geçiş başarısızsa HİÇBİR ŞEY gönderilmez (çift tıklama, yenileme, ikinci sekme güvenli).
 */
export async function sendDraft(id: string, options: { confirmResend?: boolean } = {}, deps: SendDeps = defaultGmailDeps, now = new Date()) {
  const db = getDb();
  const log = await db.emailLog.findUnique({ where: { id } });
  if (!log) throw new NotFoundError("E-posta kaydı bulunamadı.");
  if (log.direction !== "OUTBOUND" || log.status !== "DRAFT") throw new ConflictError(ALREADY);

  // 1) İletişim engeli: kişi silinmiş olsa bile aynı adresli işaretli kişi varsa engellenir.
  const blocked = await db.contact.findFirst({ where: { email: log.toEmail.toLowerCase(), doNotContact: true }, select: { id: true } });
  if (blocked) throw new ConflictError("Bu adres “iletişim kurma” olarak işaretli; e-posta gönderilemez.");

  // 2) Günlük sınır (İstanbul gününe göre). VARSAYIM: tek kullanıcı olduğundan sayım-gönderim arası yarış kabul edilir.
  const settings = await getSettings();
  const dayStart = parseIstanbulDayStart(toDayInput(todayInIstanbul(now)));
  const sentToday = await db.emailLog.count({
    where: { direction: "OUTBOUND", OR: [{ status: "SENT", sentAt: { gte: dayStart } }, { status: "SENDING", updatedAt: { gte: dayStart } }] },
  });
  if (sentToday >= settings.dailySendLimit) throw new ConflictError(`Günlük gönderim sınırına ulaşıldı (${settings.dailySendLimit}). Sınırı Ayarlar’dan değiştirebilirsiniz.`);

  // 3) Aynı başvuru + aynı adrese daha önce gönderim varsa ek onay.
  if (!options.confirmResend && log.applicationId) {
    const prev = await db.emailLog.findFirst({
      where: { direction: "OUTBOUND", status: "SENT", applicationId: log.applicationId, toEmail: log.toEmail, id: { not: id } },
      select: { id: true },
    });
    if (prev) throw new NeedsConfirmationError("Bu başvuru için bu adrese daha önce e-posta gönderilmiş. Yine de göndermek istiyor musunuz?");
  }

  // 4) Hazırlık (ağ yok, durum değişmez): hata olursa taslak olduğu gibi kalır.
  const { client, address } = await getConnectedGmail(deps);
  let attachment: { filename: string; content: Uint8Array; contentType: string } | undefined;
  if (log.attachmentName) {
    if (!log.cvFileId) throw new AppError("Ekteki CV artık yok. Taslağı silip yeniden hazırlayın.", "VALIDATION");
    try {
      const { data } = await readCv(log.cvFileId);
      attachment = { filename: log.attachmentName, content: data, contentType: "application/pdf" };
    } catch (err) {
      if (err instanceof NotFoundError) throw new AppError("Ekteki CV dosyası bulunamadı. Taslağı silip yeniden hazırlayın.", "VALIDATION");
      throw err;
    }
  }

  // 5) Atomik geçiş.
  const claimed = await db.emailLog.updateMany({ where: { id, status: "DRAFT" }, data: { status: "SENDING", fromEmail: address, errorMessage: null } });
  if (claimed.count !== 1) throw new ConflictError(ALREADY);

  // 6) Gmail.
  let sent;
  try {
    sent = await client.send({ from: address, to: log.toEmail, subject: log.subject, body: log.body, attachment });
  } catch (err) {
    const g = err instanceof GmailError ? err : new GmailError("Beklenmeyen gönderim hatası.", false);
    if (g.needsReauth) await markGmailNeedsReauth().catch(() => undefined);
    if (g.definite) {
      await db.emailLog.update({ where: { id }, data: { status: "FAILED", errorMessage: g.message } });
      throw new AppError(`Gönderilemedi: ${g.message}`, "VALIDATION");
    }
    // Belirsiz: Gmail göndermiş olabilir. Otomatik yeniden deneme YOK; SENDING'de kalır, kullanıcı karar verir.
    await db.emailLog.update({ where: { id }, data: { errorMessage: g.message } });
    throw new AppError("Gönderim sonucu belirsiz. Gmail’de Gönderilmiş klasörünü kontrol edip kaydı elle “gönderildi” veya “başarısız” olarak işaretleyin.", "CONFLICT");
  }

  const updated = await db.emailLog.update({ where: { id }, data: { status: "SENT", gmailMessageId: sent.id, gmailThreadId: sent.threadId, sentAt: now, errorMessage: null } });
  // Gönderim başarılı: başvuru bilgisi yan etkidir, başarısız olsa bile gönderim sonucu bozulmaz.
  if (log.applicationId) await recordEmailSent(log.applicationId, now).catch((e) => console.error("Başvuru güncellenemedi", e instanceof Error ? e.name : "hata"));
  return updated;
}

/** Belirsiz (SENDING) kaydı kullanıcı Gmail'den kontrol ettikten sonra elle sonuçlandırır. */
export async function resolveUncertain(id: string, outcome: "SENT" | "FAILED", now = new Date()) {
  const db = getDb();
  const data =
    outcome === "SENT" ? { status: "SENT" as const, sentAt: now, errorMessage: null } : { status: "FAILED" as const, errorMessage: "Kullanıcı gönderilmediğini işaretledi." };
  const { count } = await db.emailLog.updateMany({ where: { id, direction: "OUTBOUND", status: "SENDING" }, data });
  if (count !== 1) throw new ConflictError("Yalnızca belirsiz (gönderiliyor) kayıtlar işaretlenebilir.");
  const log = await db.emailLog.findUniqueOrThrow({ where: { id } });
  if (outcome === "SENT" && log.applicationId) await recordEmailSent(log.applicationId, now).catch(() => undefined);
  return log;
}

/** Başarısız kaydı yeniden taslağa alır (kullanıcı tekrar önizleyip onaylamalı). */
export async function returnToDraft(id: string) {
  const { count } = await getDb().emailLog.updateMany({ where: { id, direction: "OUTBOUND", status: "FAILED" }, data: { status: "DRAFT", errorMessage: null } });
  if (count !== 1) throw new ConflictError("Yalnızca başarısız kayıtlar taslağa alınabilir.");
}
