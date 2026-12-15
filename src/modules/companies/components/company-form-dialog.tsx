"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createCompanyAction, updateCompanyAction } from "../actions";
import { companySchema, type CompanyData, type CompanyFormValues } from "../schema";

export type EditableCompany = {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  city: string | null;
  description: string | null;
  notes: string | null;
};

const empty: CompanyFormValues = { name: "", website: "", industry: "", city: "", description: "", notes: "" };

function toDefaults(c?: EditableCompany): CompanyFormValues {
  if (!c) return empty;
  return {
    name: c.name,
    website: c.website ?? "",
    industry: c.industry ?? "",
    city: c.city ?? "",
    description: c.description ?? "",
    notes: c.notes ?? "",
  };
}

export function CompanyFormDialog({ company, trigger }: { company?: EditableCompany; trigger: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<CompanyFormValues, unknown, CompanyData>({
    resolver: zodResolver(companySchema),
    defaultValues: toDefaults(company),
  });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting } = formState;

  async function submit() {
    // Sunucuya doğrulanmamış ham değerler gider; sunucu aynı şemayla yeniden doğrular.
    const values = form.getValues();
    const result = company ? await updateCompanyAction(company.id, values) : await createCompanyAction(values);
    if (!result.ok) {
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) setError(field as keyof CompanyFormValues, { message });
      if (!result.fieldErrors) {
        if (/zaten var/.test(result.error)) setError("name", { message: result.error });
        else toast.error(result.error);
      }
      return;
    }
    toast.success(company ? "Şirket güncellendi." : "Şirket eklendi.");
    setOpen(false);
    if (!company) router.push(`/companies/${(result.data as { id: string }).id}`);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset(toDefaults(company));
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{company ? "Şirketi düzenle" : "Yeni şirket"}</DialogTitle>
          <DialogDescription>Şirket bilgilerini girin. Yıldızlı alan zorunludur.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
          <FormField label="Şirket adı *" htmlFor="company-name" error={errors.name?.message}>
            <Input id="company-name" autoComplete="off" aria-invalid={!!errors.name} aria-describedby={errors.name ? "company-name-error" : undefined} {...register("name")} />
          </FormField>
          <FormField label="Web sitesi" htmlFor="company-website" error={errors.website?.message}>
            <Input id="company-website" placeholder="firma.com" inputMode="url" aria-invalid={!!errors.website} {...register("website")} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Sektör" htmlFor="company-industry" error={errors.industry?.message}>
              <Input id="company-industry" {...register("industry")} />
            </FormField>
            <FormField label="Şehir" htmlFor="company-city" error={errors.city?.message}>
              <Input id="company-city" {...register("city")} />
            </FormField>
          </div>
          <FormField label="Açıklama" htmlFor="company-description" error={errors.description?.message}>
            <Textarea id="company-description" rows={3} {...register("description")} />
          </FormField>
          <FormField label="Notlar" htmlFor="company-notes" error={errors.notes?.message}>
            <Textarea id="company-notes" rows={3} {...register("notes")} />
          </FormField>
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
