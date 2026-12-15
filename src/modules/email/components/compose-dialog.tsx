"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createDraftAction } from "../email-actions";

type Options = {
  templates: { id: string; name: string }[];
  applications: { id: string; label: string; cvFileId: string | null; contacts: { id: string; name: string; email: string }[] }[];
};

/** Adım 1: taslak hazırla. Hiçbir şey gönderilmez; kullanıcı önizleme sayfasında ayrıca onaylar. */
export function ComposeDialog({ options, disabledReason }: { options: Options; disabledReason?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [contactId, setContactId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const app = options.applications.find((a) => a.id === applicationId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!templateId || !applicationId || !contactId) return setError("Şablon, başvuru ve alıcıyı seçin.");
    setError(null);
    setPending(true);
    try {
      const result = await createDraftAction({ templateId, applicationId, contactId });
      if (!result.ok) return setError(result.error);
      toast.success("Taslak hazırlandı. Göndermeden önce önizleyin.");
      setOpen(false);
      router.push(`/email/${result.data.id}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={Boolean(disabledReason)} title={disabledReason}>
          <Send /> E-posta hazırla
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>E-posta hazırla</DialogTitle>
          <DialogDescription>Taslak oluşturulur, gönderilmez. Göndermeden önce içeriği görüp onaylarsınız.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormField label="Şablon *" htmlFor="c-tpl">
            <NativeSelect id="c-tpl" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">Şablon seçin</option>
              {options.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Başvuru *" htmlFor="c-app">
            <NativeSelect
              id="c-app"
              value={applicationId}
              onChange={(e) => {
                setApplicationId(e.target.value);
                setContactId("");
              }}
            >
              <option value="">Başvuru seçin</option>
              {options.applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField
            label="Alıcı (İK kişisi) *"
            htmlFor="c-contact"
            hint={app && app.contacts.length === 0 ? "Bu şirkette e-posta gönderilebilir kişi yok. Şirket sayfasından kişi ekleyin." : "Başvuruda seçili CV otomatik eklenir."}
          >
            <NativeSelect id="c-contact" value={contactId} onChange={(e) => setContactId(e.target.value)} disabled={!app}>
              <option value="">{app ? "Kişi seçin" : "Önce başvuru seçin"}</option>
              {app?.contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.email}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Hazırlanıyor…" : "Taslak oluştur"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
