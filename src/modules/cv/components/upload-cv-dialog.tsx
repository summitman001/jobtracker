"use client";

import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { uploadCvAction } from "../actions";
import { checkCvMeta, formatBytes } from "../validate";

export function UploadCvDialog({ maxBytes }: { maxBytes: number }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) return setFileError("Bir PDF dosyası seçin.");
    // Yalnızca hızlı geri bildirim; asıl doğrulama sunucuda yapılır.
    const problem = checkCvMeta({ name: file.name, type: file.type, size: file.size }, maxBytes);
    if (problem) return setFileError(problem);
    setFileError(null);
    setPending(true);
    try {
      const result = await uploadCvAction(data);
      if (!result.ok) {
        setFileError(result.error);
        return;
      }
      toast.success("CV yüklendi.");
      setOpen(false);
    } catch {
      setFileError("Yükleme başarısız oldu. Dosya çok büyük olabilir; tekrar deneyin.");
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
        if (next) setFileError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Upload /> CV yükle
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>CV yükle</DialogTitle>
          <DialogDescription>Yalnızca PDF, en fazla {formatBytes(maxBytes)}. Dosya özel olarak saklanır, herkese açık bir adresi olmaz.</DialogDescription>
        </DialogHeader>
        <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4">
          <FormField label="PDF dosyası *" htmlFor="cv-file" error={fileError ?? undefined}>
            <Input id="cv-file" name="file" type="file" accept="application/pdf,.pdf" aria-invalid={!!fileError} />
          </FormField>
          <FormField label="Açıklama" htmlFor="cv-desc" hint="İsteğe bağlı, örn. “Backend odaklı, İngilizce”.">
            <Textarea id="cv-desc" name="description" rows={3} maxLength={500} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Yükleniyor…" : "Yükle"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
