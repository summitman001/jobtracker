import { ArrowLeft, Paperclip } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { DraftActions, EmailStatusBadge, getEmailLog } from "@/modules/email";

export const metadata: Metadata = { title: "E-posta" };

export default async function EmailDetailPage({ params }: PageProps<"/email/[id]">) {
  const { id } = await params;
  const log = await getEmailLog(id);
  if (!log) notFound();
  const outbound = log.direction === "OUTBOUND";
  return (
    <>
      <PageHeader title={log.subject || "(konusuz)"} description={outbound ? "Giden e-posta" : "Gelen yanıt (özet)"} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/email">
            <ArrowLeft /> E-posta
          </Link>
        </Button>
        <EmailStatusBadge status={log.status} />
      </div>
      {log.status === "DRAFT" ? <p className="mb-4 text-sm text-muted-foreground">Bu bir taslaktır; henüz gönderilmedi. Aşağıdaki içerik tam olarak gönderilecek olandır.</p> : null}
      {log.errorMessage ? (
        <p role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {log.errorMessage}
        </p>
      ) : null}
      <div className="mb-4 rounded-xl border">
        <dl className="grid gap-x-6 gap-y-2 border-b px-4 py-3 text-sm sm:grid-cols-[6rem_1fr]">
          <dt className="text-muted-foreground">Kimden</dt>
          <dd>{log.fromEmail}</dd>
          <dt className="text-muted-foreground">Kime</dt>
          <dd>{log.toEmail}</dd>
          <dt className="text-muted-foreground">Konu</dt>
          <dd className="font-medium">{log.subject}</dd>
          {log.attachmentName ? (
            <>
              <dt className="text-muted-foreground">Ek</dt>
              <dd className="flex items-center gap-1.5">
                <Paperclip className="size-3.5" aria-hidden /> {log.attachmentName}
              </dd>
            </>
          ) : null}
          {log.company ? (
            <>
              <dt className="text-muted-foreground">Şirket</dt>
              <dd>
                <Link href={`/companies/${log.company.id}`} className="underline-offset-4 hover:underline">
                  {log.company.name}
                </Link>
                {log.application ? ` · ${log.application.position}` : ""}
              </dd>
            </>
          ) : null}
          {log.sentAt ?? log.receivedAt ? (
            <>
              <dt className="text-muted-foreground">Tarih</dt>
              <dd>{formatDateTime((log.sentAt ?? log.receivedAt) as Date)}</dd>
            </>
          ) : null}
        </dl>
        <pre className="max-h-[28rem] overflow-auto px-4 py-4 font-sans text-sm leading-relaxed whitespace-pre-wrap">{log.body}</pre>
      </div>
      {outbound ? <DraftActions id={log.id} status={log.status} toEmail={log.toEmail} /> : null}
    </>
  );
}
