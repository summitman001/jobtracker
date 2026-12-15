"use client";

import { CircleAlert, CircleCheck, Unplug } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { disconnectGmailAction } from "../actions";

type Props = {
  configured: boolean;
  missing: string[];
  status: { connected: boolean; address: string | null; needsReauth: boolean; canReadReplies: boolean; connectedAt: Date | null };
};

export function GmailCard({ configured, missing, status }: Props) {
  if (!configured) {
    return (
      <div className="space-y-2 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <CircleAlert className="size-4 text-amber-600 dark:text-amber-400" aria-hidden /> Gmail henüz yapılandırılmadı
        </p>
        <p className="text-muted-foreground">
          <code>.env</code> dosyasında şu değerler eksik: <code>{missing.join(", ")}</code>. Kurulum adımları PLAN.md (§15) dosyasında. Değerleri girip sunucuyu yeniden başlatın.
        </p>
      </div>
    );
  }
  if (!status.connected) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-muted-foreground">Gmail hesabınızı bağlayın. Yalnızca e-posta gönderme izni istenir; uygulama gelen kutunuzu okumaz.</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            {/* API route + dış yönlendirme: Next Link (istemci geçişi/prefetch) kullanılmamalı */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/auth/google/start">Gmail’i bağla</a>
          </Button>
          <Button asChild variant="outline">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/auth/google/start?read=1">Gmail’i bağla (yanıt takibi için okuma izniyle)</a>
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <p className="flex items-center gap-2 font-medium">
        {status.needsReauth ? (
          <>
            <CircleAlert className="size-4 text-destructive" aria-hidden /> Yeniden bağlanmalı
          </>
        ) : (
          <>
            <CircleCheck className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden /> Bağlı
          </>
        )}
        <span className="font-normal text-muted-foreground">{status.address}</span>
      </p>
      {status.needsReauth ? <p className="text-muted-foreground">Gmail yetkisi geçersiz veya süresi dolmuş; gönderim yapılamaz. Yeniden bağlayın.</p> : null}
      <p className="text-muted-foreground">
        {status.connectedAt ? `Bağlanma: ${formatDateTime(status.connectedAt)}. ` : ""}
        Yanıt takibi (okuma izni): {status.canReadReplies ? "açık" : "kapalı"}.
      </p>
      <div className="flex flex-wrap gap-2">
        {status.needsReauth || !status.canReadReplies ? (
          <Button asChild variant="outline">
            <a href={`/api/auth/google/start${status.canReadReplies ? "" : "?read=1"}`}>{status.needsReauth ? "Yeniden bağla" : "Yanıt takibi iznini ekle"}</a>
          </Button>
        ) : null}
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <Unplug /> Bağlantıyı kes
            </Button>
          }
          title="Gmail bağlantısı kesilsin mi?"
          description="Google’daki erişim iptal edilir ve saklanan anahtar silinir. Gönderim geçmişiniz korunur."
          confirmLabel="Bağlantıyı kes"
          onConfirm={async () => {
            const result = await disconnectGmailAction();
            if (!result.ok) {
              toast.error(result.error);
              return false;
            }
            if (result.data.revoked) toast.success("Gmail bağlantısı kesildi ve Google’daki erişim iptal edildi.");
            else toast.warning("Yerel bağlantı silindi, ancak Google’da iptal edilemedi. Erişimi Google Hesabı > Güvenlik > Üçüncü taraf erişimi bölümünden kaldırın.");
            return true;
          }}
        />
      </div>
    </div>
  );
}
