import { Mail } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { listEmailTemplates, listPreviewSources, TemplateFormDialog, TemplateList } from "@/modules/email";

export const metadata: Metadata = { title: "E-posta" };

export default async function EmailPage() {
  const [templates, sources] = await Promise.all([listEmailTemplates(), listPreviewSources()]);
  return (
    <>
      <PageHeader title="E-posta" description="E-posta şablonları" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Gmail bağlantısı, gönderim ve gönderim geçmişi sonraki aşamada (Aşama 8) eklenecek. Şu an e-posta gönderilmez.</p>
        <TemplateFormDialog />
      </div>
      {templates.length === 0 ? (
        <EmptyState icon={Mail} title="Henüz şablon yok" description="Başvuru e-postalarınız için bir şablon oluşturun. {{company}}, {{position}} gibi yer tutucular gönderimde otomatik doldurulur." />
      ) : (
        <TemplateList items={templates} sources={sources} />
      )}
    </>
  );
}
