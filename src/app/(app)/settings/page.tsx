import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/shared/panel";
import { googleConfigStatus } from "@/lib/gmail/google";
import { PrivacyTools } from "@/modules/privacy";
import { GmailCard, getGmailStatus, getSettings, ProfileForm } from "@/modules/settings";

export const metadata: Metadata = { title: "Ayarlar" };

const NOTICES: Record<string, { text: string; tone: "ok" | "error" }> = {
  connected: { text: "Gmail hesabı bağlandı.", tone: "ok" },
  denied: { text: "Google izni reddedildi; bağlantı kurulmadı.", tone: "error" },
  invalid_state: { text: "Bağlantı doğrulanamadı (oturum süresi dolmuş olabilir). Tekrar deneyin.", tone: "error" },
  no_send_scope: { text: "E-posta gönderme izni verilmedi. Bağlanırken ilgili kutuyu işaretleyin.", tone: "error" },
  not_configured: { text: "Gmail ayarları (.env) eksik.", tone: "error" },
  error: { text: "Gmail bağlantısı tamamlanamadı. Tekrar deneyin.", tone: "error" },
};

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const raw = await searchParams;
  const key = Array.isArray(raw.gmail) ? raw.gmail[0] : raw.gmail;
  const notice = key ? NOTICES[key] : undefined;
  const [settings, status] = await Promise.all([getSettings(), getGmailStatus()]);
  const config = googleConfigStatus();
  return (
    <>
      <PageHeader title="Ayarlar" description="Gönderen bilgileri ve Gmail bağlantısı" />
      {notice ? (
        <p role="status" className={`mb-4 rounded-lg border px-3 py-2 text-sm ${notice.tone === "ok" ? "border-emerald-500/40 bg-emerald-500/10" : "border-destructive/40 bg-destructive/10"}`}>
          {notice.text}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Gmail bağlantısı" description="OAuth 2.0; şifreniz saklanmaz">
          <GmailCard configured={config.configured} missing={config.missing} status={status} />
        </Panel>
        <Panel title="Gönderen ve sınırlar" description="E-posta şablonlarında kullanılır">
          <ProfileForm initial={{ displayName: settings.displayName, dailySendLimit: settings.dailySendLimit }} />
        </Panel>
      </div>
      <div className="mt-4">
        <Panel title="Kişisel veri araçları (KVKK)" description="İK kişilerinin verilerini dışa aktarın veya silin; eski e-posta kayıtlarını temizleyin">
          <PrivacyTools />
        </Panel>
      </div>
    </>
  );
}
