"use client";

import { Send, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { discardDraftAction, resolveUncertainAction, returnToDraftAction, sendEmailAction } from "../email-actions";

/** Önizleme sayfasındaki eylemler. Gönderim açık bir onay penceresinden geçer; çift tıklama sunucuda da engellenir. */
export function DraftActions({ id, status, toEmail }: { id: string; status: "DRAFT" | "SENDING" | "SENT" | "FAILED" | "RECEIVED"; toEmail: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [needsResend, setNeedsResend] = useState<string | null>(null);

  async function send(confirmResend: boolean): Promise<boolean> {
    const r = await sendEmailAction(id, confirmResend ? { confirmResend: true } : undefined);
    if (!r.ok) {
      if (r.code === "NEEDS_CONFIRMATION") setNeedsResend(r.error);
      else toast.error(r.error);
      router.refresh();
      return r.code === "NEEDS_CONFIRMATION" ? true : false;
    }
    toast.success("E-posta gönderildi.");
    router.refresh();
    return true;
  }

  if (status === "DRAFT") {
    return (
      <div className="space-y-3">
        {needsResend ? (
          <div role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            <p className="mb-2">{needsResend}</p>
            <ConfirmDialog
              trigger={<Button variant="outline" size="sm">Yine de gönder</Button>}
              title="Tekrar gönderilsin mi?"
              description={`${toEmail} adresine bu başvuru için daha önce e-posta gönderildi. Bir kez daha gönderilecek.`}
              confirmLabel="Evet, gönder"
              onConfirm={() => send(true)}
            />
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <ConfirmDialog
            trigger={
              <Button>
                <Send /> Gönder
              </Button>
            }
            title="E-posta gönderilsin mi?"
            description={`Bu e-posta ${toEmail} adresine gönderilecek. Gönderildikten sonra geri alınamaz.`}
            confirmLabel="Gönder"
            onConfirm={() => send(false)}
          />
          <ConfirmDialog
            trigger={
              <Button variant="outline">
                <Trash2 /> Taslağı sil
              </Button>
            }
            title="Taslak silinsin mi?"
            description="Bu taslak silinir. E-posta gönderilmez."
            onConfirm={async () => {
              const r = await discardDraftAction(id);
              if (!r.ok) {
                toast.error(r.error);
                return false;
              }
              toast.success("Taslak silindi.");
              router.push("/email");
              return true;
            }}
          />
        </div>
      </div>
    );
  }

  if (status === "FAILED") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await returnToDraftAction(id);
              if (!r.ok) toast.error(r.error);
              else toast.success("Taslağa alındı. Yeniden önizleyip gönderebilirsiniz.");
              router.refresh();
            })
          }
        >
          <Undo2 /> Taslağa geri al
        </Button>
      </div>
    );
  }

  if (status === "SENDING") {
    return (
      <div role="alert" className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
        <p>Gönderim sonucu belirsiz. Gmail’de “Gönderilmiş” klasörünü kontrol edin ve sonucu işaretleyin. Otomatik yeniden deneme yapılmaz.</p>
        <div className="flex flex-wrap gap-2">
          {(["SENT", "FAILED"] as const).map((outcome) => (
            <Button
              key={outcome}
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await resolveUncertainAction(id, outcome);
                  if (!r.ok) toast.error(r.error);
                  router.refresh();
                })
              }
            >
              {outcome === "SENT" ? "Gönderilmiş" : "Gönderilmemiş"}
            </Button>
          ))}
        </div>
      </div>
    );
  }
  return null;
}
