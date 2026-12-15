"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createContactAction, updateContactAction } from "../actions";
import { contactSchema, type ContactData, type ContactFormValues } from "../schema";

export type EditableContact = {
  id: string;
  name: string;
  email: string;
  department: string | null;
  phone: string | null;
  emailSource: string | null;
  doNotContact: boolean;
};

const empty: ContactFormValues = { name: "", email: "", department: "", phone: "", emailSource: "", doNotContact: false };

function toDefaults(c?: EditableContact): ContactFormValues {
  if (!c) return empty;
  return {
    name: c.name,
    email: c.email,
    department: c.department ?? "",
    phone: c.phone ?? "",
    emailSource: c.emailSource ?? "",
    doNotContact: c.doNotContact,
  };
}

/** companyId yeni kişi eklerken, contact düzenlerken verilir. */
export function ContactFormDialog({ companyId, contact, trigger }: { companyId: string; contact?: EditableContact; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const form = useForm<ContactFormValues, unknown, ContactData>({
    resolver: zodResolver(contactSchema),
    defaultValues: toDefaults(contact),
  });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting } = formState;

  async function submit() {
    const values = form.getValues();
    const result = contact ? await updateContactAction(contact.id, values) : await createContactAction(companyId, values);
    if (!result.ok) {
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) setError(field as keyof ContactFormValues, { message });
      if (!result.fieldErrors) {
        if (/zaten kayıtlı/.test(result.error)) setError("email", { message: result.error });
        else toast.error(result.error);
      }
      return;
    }
    toast.success(contact ? "Kişi güncellendi." : "Kişi eklendi.");
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset(toDefaults(contact));
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{contact ? "Kişiyi düzenle" : "Yeni iletişim kişisi"}</DialogTitle>
          <DialogDescription>Yalnızca başvuru için gerekli iş iletişim bilgilerini girin.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
          <FormField label="İsim *" htmlFor="contact-name" error={errors.name?.message}>
            <Input id="contact-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} />
          </FormField>
          <FormField label="E-posta *" htmlFor="contact-email" error={errors.email?.message}>
            <Input id="contact-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...register("email")} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Departman" htmlFor="contact-department" error={errors.department?.message}>
              <Input id="contact-department" placeholder="İnsan Kaynakları" {...register("department")} />
            </FormField>
            <FormField label="Telefon (opsiyonel)" htmlFor="contact-phone" error={errors.phone?.message}>
              <Input id="contact-phone" type="tel" {...register("phone")} />
            </FormField>
          </div>
          <FormField
            label="E-posta kaynağı"
            htmlFor="contact-source"
            error={errors.emailSource?.message}
            hint="Adresi nereden aldığınızı not edin (örn. şirketin kariyer sayfası). KVKK şeffaflığı için tutulur."
          >
            <Input id="contact-source" {...register("emailSource")} />
          </FormField>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" {...register("doNotContact")} />
            <span>
              <span className="font-medium">Bu kişiye e-posta gönderme</span>
              <span className="block text-xs text-muted-foreground">İşaretliyse uygulama bu kişiye gönderimi engeller.</span>
            </span>
          </label>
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
