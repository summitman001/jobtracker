import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel } from "@/components/shared/panel";
import { CheckRepliesButton, ComposeDialog, EmailHistory, listComposeOptions, listEmailLogs, listEmailTemplates, listPreviewSources, TemplateFormDialog, TemplateList } from "@/modules/email";
import { getGmailStatus, getSettings } from "@/modules/settings";

export const metadata: Metadata = { title: "E-posta" };

export default async function EmailPage() {
  const [templates, sources, logs, compose, gmail, settings] = await Promise.all([
    listEmailTemplates(),
    listPreviewSources(),
    listEmailLogs(),
    listComposeOptions(),
    getGmailStatus(),
    getSettings(),
  ]);
  const gmailReason = !gmail.connected ? "Önce Gmail’i bağlayın (Ayarlar)." : gmail.needsReauth ? "Gmail’i yeniden bağlayın (Ayarlar)." : !settings.displayName ? "Ayarlar’da adınızı girin." : undefined;
  const composeReason = gmailReason ?? (compose.templates.length === 0 ? "Önce bir şablon oluşturun." : compose.applications.length === 0 ? "Önce bir başvuru ekleyin." : undefined);

  return (
    <>
      <PageHeader title="E-posta" description="Şablonlar, gönderim ve geçmiş" />
      {gmailReason ? (
        <p role="status" className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
          {gmailReason.replace(/\.$/, "")}. <Link href="/settings" className="underline underline-offset-4">Ayarlar’a git</Link>. Bu durumda e-posta gönderilemez.
        </p>
      ) : null}
      <div className="space-y-6">
        <Panel title="Gönderim geçmişi" description="Gönderilen, bekleyen ve gelen yanıt kayıtları">
          <div className="mb-4 flex flex-wrap gap-2">
            <ComposeDialog options={compose} disabledReason={composeReason} />
            <CheckRepliesButton
              disabledReason={!gmail.connected ? "Gmail bağlı değil." : !gmail.canReadReplies ? "Yanıt takibi için Gmail’i okuma izniyle bağlayın (Ayarlar)." : undefined}
            />
          </div>
          {logs.length === 0 ? <p className="text-sm text-muted-foreground">Henüz e-posta kaydı yok.</p> : <EmailHistory items={logs} />}
        </Panel>
        <Panel title="Şablonlar" description="Yer tutucular gönderim anında gerçek değerlerle doldurulur">
          <div className="mb-4 flex justify-end">
            <TemplateFormDialog />
          </div>
          {templates.length === 0 ? (
            <EmptyState icon={Mail} title="Henüz şablon yok" description="Başvuru e-postalarınız için bir şablon oluşturun." />
          ) : (
            <TemplateList items={templates} sources={sources} />
          )}
        </Panel>
      </div>
    </>
  );
}
