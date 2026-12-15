"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateCvAction } from "../actions";
import { cvUpdateSchema, type CvUpdateData, type CvUpdateValues } from "../schema";

export function EditCvDialog({ cv }: { cv: { id: string; fileName: string; description: string | null } }) {
  const [open, setOpen] = useState(false);
  const defaults = { fileName: cv.fileName.replace(/\.pdf$/i, ""), description: cv.description ?? "" };
  const form = useForm<CvUpdateValues, unknown, CvUpdateData>({ resolver: zodResolver(cvUpdateSchema), defaultValues: defaults });
  const { register, handleSubmit, setError, reset, formState } = form;

  async function onSubmit() {
    const result = await updateCvAction(cv.id, form.getValues());
    if (!result.ok) {
      for (const [f, message] of Object.entries(result.fieldErrors ?? {})) setError(f as keyof CvUpdateValues, { message });
      if (!result.fieldErrors) toast.error(result.error);
      return;
    }
    toast.success("CV güncellendi.");
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset(defaults);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`${cv.fileName} bilgilerini düzenle`}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>CV bilgilerini düzenle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField label="Dosya adı *" htmlFor="cv-name" error={formState.errors.fileName?.message} hint="Yalnızca görünen ad değişir; .pdf uzantısı otomatik eklenir.">
            <Input id="cv-name" aria-invalid={!!formState.errors.fileName} {...register("fileName")} />
          </FormField>
          <FormField label="Açıklama" htmlFor="cv-edit-desc" error={formState.errors.description?.message}>
            <Textarea id="cv-edit-desc" rows={3} {...register("description")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={formState.isSubmitting}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
