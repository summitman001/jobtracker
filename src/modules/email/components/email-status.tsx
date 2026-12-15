import type { EmailStatus } from "@/generated/prisma/enums";

const LABEL: Record<EmailStatus, string> = {
  DRAFT: "Taslak",
  SENDING: "Belirsiz / gönderiliyor",
  SENT: "Gönderildi",
  FAILED: "Başarısız",
  RECEIVED: "Yanıt alındı",
};
const TONE: Record<EmailStatus, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  SENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  SENT: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  FAILED: "bg-destructive/15 text-destructive",
  RECEIVED: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
};

export function emailStatusLabel(status: EmailStatus) {
  return LABEL[status];
}

export function EmailStatusBadge({ status }: { status: EmailStatus }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONE[status]}`}>{LABEL[status]}</span>;
}
