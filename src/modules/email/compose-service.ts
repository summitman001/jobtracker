import "server-only";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { getSettings } from "@/modules/settings";
import { renderTemplate, TemplateError } from "./template-engine";

export type DraftInput = { templateId: string; applicationId: string; contactId: string; cvFileId?: string | null };

/**
 * Taslak oluşturur: şablonu gerçek verilerle doldurur ve alıcı/konu/gövde/ek adını EmailLog'a ANLIK GÖRÜNTÜ olarak yazar.
 * Hiçbir şey gönderilmez. Eksik değişken sessizce boş bırakılmaz; hata verir.
 */
export async function createDraft(input: DraftInput) {
  const db = getDb();
  const [template, application, contact, settings] = await Promise.all([
    db.emailTemplate.findUnique({ where: { id: input.templateId } }),
    db.application.findUnique({ where: { id: input.applicationId }, include: { company: { select: { id: true, name: true } } } }),
    db.contact.findUnique({ where: { id: input.contactId } }),
    getSettings(),
  ]);
  if (!template) throw new NotFoundError("Şablon bulunamadı.");
  if (!application) throw new NotFoundError("Başvuru bulunamadı.");
  if (!contact) throw new NotFoundError("İletişim kişisi bulunamadı.");
  if (contact.companyId !== application.companyId) throw new AppError("Seçilen kişi bu başvurunun şirketine ait değil.", "VALIDATION");
  if (contact.doNotContact) throw new ConflictError("Bu kişi “iletişim kurma” olarak işaretli; e-posta hazırlanamaz.");
  if (!settings.gmailAddress) throw new AppError("Gmail bağlı değil. Ayarlar sayfasından bağlayın.", "VALIDATION");
  if (!settings.displayName) throw new AppError("Gönderen adınız boş. Ayarlar sayfasında adınızı girin.", "VALIDATION");

  const cvId = input.cvFileId === undefined ? application.cvFileId : input.cvFileId;
  let attachmentName: string | null = null;
  if (cvId) {
    const cv = await db.cvFile.findUnique({ where: { id: cvId }, select: { id: true, fileName: true, archivedAt: true } });
    if (!cv) throw new NotFoundError("Seçilen CV bulunamadı.");
    if (cv.archivedAt && cv.id !== application.cvFileId) throw new ConflictError("Arşivlenmiş bir CV eklenemez.");
    attachmentName = cv.fileName;
  }

  let rendered: { subject: string; body: string };
  try {
    rendered = renderTemplate(template, { company: application.company.name, position: application.position, contactName: contact.name, senderName: settings.displayName });
  } catch (err) {
    if (err instanceof TemplateError) throw new AppError(err.message, "VALIDATION");
    throw err;
  }

  return db.emailLog.create({
    data: {
      direction: "OUTBOUND",
      status: "DRAFT",
      applicationId: application.id,
      companyId: application.companyId,
      contactId: contact.id,
      templateId: template.id,
      cvFileId: cvId ?? null,
      toEmail: contact.email,
      fromEmail: settings.gmailAddress,
      subject: rendered.subject,
      body: rendered.body,
      attachmentName,
      idempotencyKey: randomUUID(),
    },
  });
}

/** Taslağı veya başarısız kaydı siler. Gönderilmiş/gönderiliyor kayıtlar silinemez (geçmiş korunur). */
export async function discardDraft(id: string): Promise<void> {
  const { count } = await getDb().emailLog.deleteMany({ where: { id, direction: "OUTBOUND", status: { in: ["DRAFT", "FAILED"] } } });
  if (count === 0) {
    const exists = await getDb().emailLog.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundError("E-posta kaydı bulunamadı.");
    throw new ConflictError("Gönderilmiş veya gönderilmekte olan kayıt silinemez.");
  }
}

export async function getEmailLog(id: string) {
  return getDb().emailLog.findUnique({
    where: { id },
    include: { application: { select: { id: true, position: true } }, company: { select: { id: true, name: true } } },
  });
}

export async function listEmailLogs(limit = 100) {
  return getDb().emailLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { company: { select: { id: true, name: true } }, application: { select: { id: true, position: true } } },
  });
}

/** Taslak hazırlama formundaki seçimler: gerçek başvurular, şirket kişileri ve CV'ler. */
export async function listComposeOptions() {
  const db = getDb();
  const [templates, apps] = await Promise.all([
    db.emailTemplate.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.application.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        position: true,
        cvFileId: true,
        company: { select: { name: true, contacts: { where: { doNotContact: false }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true } } } },
      },
    }),
  ]);
  return {
    templates,
    applications: apps.map((a) => ({ id: a.id, label: `${a.company.name} · ${a.position}`, cvFileId: a.cvFileId, contacts: a.company.contacts })),
  };
}
