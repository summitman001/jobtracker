import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { ConflictError } from "@/lib/errors";

/** E-posta adresi büyük/küçük harf ayırmaksızın hem kişi kaydında hem e-posta geçmişinde aranır. */
const insensitive = (email: string) => ({ equals: email, mode: "insensitive" as const });
const contactWhere = (email: string): Prisma.ContactWhereInput => ({ email: insensitive(email) });
const logWhere = (email: string): Prisma.EmailLogWhereInput => ({ OR: [{ toEmail: insensitive(email) }, { fromEmail: insensitive(email) }] });

export type PrivacySummary = { contacts: number; emailLogs: number };

export async function summarizeSubject(email: string): Promise<PrivacySummary> {
  const db = getDb();
  const [contacts, emailLogs] = await Promise.all([db.contact.count({ where: contactWhere(email) }), db.emailLog.count({ where: logWhere(email) })]);
  return { contacts, emailLogs };
}

/**
 * KVKK erişim/taşınabilirlik: bir e-posta adresiyle ilişkili tüm kişi kayıtları ve e-posta geçmişi.
 * Token, CV içeriği veya ayarlar dışa aktarılmaz.
 */
export async function exportSubject(email: string, now = new Date()) {
  const db = getDb();
  const [contacts, emailLogs] = await Promise.all([
    db.contact.findMany({
      where: contactWhere(email),
      orderBy: { createdAt: "asc" },
      include: { company: { select: { id: true, name: true } } },
    }),
    db.emailLog.findMany({ where: logWhere(email), orderBy: { createdAt: "asc" } }),
  ]);
  return {
    exportedAt: now.toISOString(),
    email,
    contacts: contacts.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      department: c.department,
      phone: c.phone,
      emailSource: c.emailSource,
      doNotContact: c.doNotContact,
      company: c.company,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    emailLogs: emailLogs.map((l) => ({
      id: l.id,
      direction: l.direction,
      status: l.status,
      from: l.fromEmail,
      to: l.toEmail,
      subject: l.subject,
      body: l.body,
      attachmentName: l.attachmentName,
      errorMessage: l.errorMessage,
      sentAt: l.sentAt?.toISOString() ?? null,
      receivedAt: l.receivedAt?.toISOString() ?? null,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

/**
 * KVKK silme: kişi kayıtları ve bu adresle yapılmış tüm e-posta kayıtları silinir. Başvurular, şirketler ve CV'ler
 * kullanıcının kendi verisi olduğu için korunur. Gönderimi süren (SENDING) kayıt varsa işlem reddedilir.
 */
export async function eraseSubject(email: string): Promise<PrivacySummary> {
  return getDb().$transaction(async (tx) => {
    const sending = await tx.emailLog.count({ where: { AND: [logWhere(email), { status: "SENDING" }] } });
    if (sending > 0) throw new ConflictError("Bu adresle gönderimi süren bir e-posta var. Önce sonucu netleştirin, sonra silin.");
    const emailLogs = (await tx.emailLog.deleteMany({ where: logWhere(email) })).count;
    const contacts = (await tx.contact.deleteMany({ where: contactWhere(email) })).count;
    return { contacts, emailLogs };
  });
}

/** Saklama süresi: kesin sonuçlanmış (gönderilmiş/başarısız/alınmış) ve N aydan eski e-posta kayıtları. Taslak ve gönderimi süren kayıtlar korunur. */
const staleWhere = (cutoff: Date): Prisma.EmailLogWhereInput => ({
  status: { in: ["SENT", "FAILED", "RECEIVED"] },
  createdAt: { lt: cutoff },
});
export function retentionCutoff(months: number, now = new Date()): Date {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}
export async function countStaleEmailLogs(months: number, now = new Date()): Promise<number> {
  return getDb().emailLog.count({ where: staleWhere(retentionCutoff(months, now)) });
}
export async function purgeStaleEmailLogs(months: number, now = new Date()): Promise<number> {
  return (await getDb().emailLog.deleteMany({ where: staleWhere(retentionCutoff(months, now)) })).count;
}
