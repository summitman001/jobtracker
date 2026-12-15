"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createEmailTemplateAction, updateEmailTemplateAction } from "../template-actions";
import { TEMPLATE_VARIABLES } from "../template-engine";
import { emailTemplateSchema, type EmailTemplateData, type EmailTemplateValues } from "../template-schema";

export type EditableTemplate = { id: string; name: string; subject: string; body: string };

export function TemplateFormDialog({ template, trigger }: { template?: EditableTemplate; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const defaults: EmailTemplateValues = template ? { name: template.name, subject: template.subject, body: template.body } : { name: "", subject: "", body: "" };
  const form = useForm<EmailTemplateValues, unknown, EmailTemplateData>({ resolver: zodResolver(emailTemplateSchema), defaultValues: defaults });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting } = formState;

  async function onSubmit() {
    const values = form.getValues();
    const result = template ? await updateEmailTemplateAction(template.id, values) : await createEmailTemplateAction(values);
    if (!result.ok) {
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) setError(field as keyof EmailTemplateValues, { message });
      if (!result.fieldErrors) {
        // Ad çakışması gibi alan düzeyinde anlamlı hatalar ilgili alanda gösterilir.
        if (result.code === "CONFLICT") setError("name", { message: result.error });
        else toast.error(result.error);
      }
      return;
    }
    toast.success(template ? "Şablon güncellendi." : "Şablon eklendi.");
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
        {trigger ?? (
          <Button>
            <Plus /> Yeni şablon
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{template ? "Şablonu düzenle" : "Yeni şablon"}</DialogTitle>
          <DialogDescription>Düz metin. Yer tutucular gönderim anında gerçek değerlerle doldurulur.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField label="Şablon adı *" htmlFor="tpl-name" error={errors.name?.message}>
            <Input id="tpl-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} />
          </FormField>
          <FormField label="Konu *" htmlFor="tpl-subject" error={errors.subject?.message}>
            <Input id="tpl-subject" autoComplete="off" aria-invalid={!!errors.subject} {...register("subject")} />
          </FormField>
          <FormField label="İçerik *" htmlFor="tpl-body" error={errors.body?.message}>
            <Textarea id="tpl-body" rows={10} className="font-mono text-[13px]" aria-invalid={!!errors.body} {...register("body")} />
          </FormField>
          <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="mb-1.5 font-medium text-foreground">Kullanılabilir yer tutucular</p>
            <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {Object.entries(TEMPLATE_VARIABLES).map(([name, label]) => (
                <li key={name}>
                  <code className="rounded bg-muted px-1 py-0.5 text-foreground">{`{{${name}}}`}</code> {label}
                </li>
              ))}
            </ul>
            <p className="mt-2">Bilinmeyen bir yer tutucu kaydedilmez. Değeri bulunamayan yer tutucu gönderimde boş geçilmez, hata verir.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
