"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toDayInput, toIstanbulDayInput } from "@/lib/dates";
import type { ApplicationMethod, ApplicationStatus } from "@/generated/prisma/enums";
import { createApplicationAction, updateApplicationAction } from "../actions";
import { applicationSchema, type ApplicationData, type ApplicationFormValues } from "../schema";
import { APPLICATION_METHODS, APPLICATION_METHOD_LABEL, APPLICATION_STATUSES, APPLICATION_STATUS_LABEL } from "../status";

export type EditableApplication = {
  id: string;
  companyId: string;
  cvFileId: string | null;
  position: string;
  jobUrl: string | null;
  appliedAt: Date | null;
  method: ApplicationMethod;
  status: ApplicationStatus;
  notes: string | null;
  lastContactAt: Date | null;
  nextFollowUpAt: Date | null;
};

type Option = { id: string; name: string };
type CvOption = { id: string; fileName: string };

function toDefaults(a: EditableApplication | undefined, defaultCompanyId: string | undefined): ApplicationFormValues {
  if (!a) {
    return { companyId: defaultCompanyId ?? "", position: "", jobUrl: "", appliedAt: "", cvFileId: "", method: "EMAIL", status: "PREPARING", notes: "", lastContactAt: "", nextFollowUpAt: "" };
  }
  return {
    companyId: a.companyId,
    position: a.position,
    jobUrl: a.jobUrl ?? "",
    appliedAt: toDayInput(a.appliedAt),
    cvFileId: a.cvFileId ?? "",
    method: a.method,
    status: a.status,
    notes: a.notes ?? "",
    lastContactAt: toIstanbulDayInput(a.lastContactAt),
    nextFollowUpAt: toDayInput(a.nextFollowUpAt),
  };
}

export function ApplicationFormDialog({
  application,
  companies,
  cvs,
  defaultCompanyId,
  trigger,
}: {
  application?: EditableApplication;
  companies: Option[];
  cvs: CvOption[];
  defaultCompanyId?: string;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const form = useForm<ApplicationFormValues, unknown, ApplicationData>({
    resolver: zodResolver(applicationSchema),
    defaultValues: toDefaults(application, defaultCompanyId),
  });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting } = formState;

  async function save(confirmDuplicate: boolean) {
    setDuplicateWarning(null);
    // Sunucuya ham form değerleri gider; sunucu aynı şemayla yeniden doğrular.
    const values = form.getValues();
    const options = confirmDuplicate ? { confirmDuplicate: true } : undefined;
    const result = application ? await updateApplicationAction(application.id, values, options) : await createApplicationAction(values, options);
    if (!result.ok) {
      if (result.code === "NEEDS_CONFIRMATION") {
        setDuplicateWarning(result.error);
        return;
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) setError(field as keyof ApplicationFormValues, { message });
      if (!result.fieldErrors) toast.error(result.error);
      return;
    }
    toast.success(application ? "Başvuru güncellendi." : "Başvuru eklendi.");
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setDuplicateWarning(null);
          reset(toDefaults(application, defaultCompanyId));
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{application ? "Başvuruyu düzenle" : "Yeni başvuru"}</DialogTitle>
          <DialogDescription>Yıldızlı alanlar zorunludur.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(() => save(false))} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Şirket *" htmlFor="app-company" error={errors.companyId?.message}>
              <NativeSelect id="app-company" aria-invalid={!!errors.companyId} {...register("companyId")}>
                <option value="">Şirket seçin</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Pozisyon *" htmlFor="app-position" error={errors.position?.message}>
              <Input id="app-position" autoComplete="off" aria-invalid={!!errors.position} {...register("position")} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Başvuru yöntemi *" htmlFor="app-method" error={errors.method?.message}>
              <NativeSelect id="app-method" {...register("method")}>
                {APPLICATION_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {APPLICATION_METHOD_LABEL[m]}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Durum *" htmlFor="app-status" error={errors.status?.message}>
              <NativeSelect id="app-status" {...register("status")}>
                {APPLICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {APPLICATION_STATUS_LABEL[s]}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Başvuru tarihi" htmlFor="app-applied" error={errors.appliedAt?.message}>
              <Input id="app-applied" type="date" aria-invalid={!!errors.appliedAt} {...register("appliedAt")} />
            </FormField>
            <FormField label="Son iletişim" htmlFor="app-last" error={errors.lastContactAt?.message}>
              <Input id="app-last" type="date" aria-invalid={!!errors.lastContactAt} {...register("lastContactAt")} />
            </FormField>
            <FormField label="Sonraki takip" htmlFor="app-follow" error={errors.nextFollowUpAt?.message}>
              <Input id="app-follow" type="date" aria-invalid={!!errors.nextFollowUpAt} {...register("nextFollowUpAt")} />
            </FormField>
          </div>
          <FormField
            label="Kullanılan CV"
            htmlFor="app-cv"
            error={errors.cvFileId?.message}
            hint={cvs.length === 0 ? "Henüz CV yüklenmedi; CV yükleme sonraki geliştirme aşamasında eklenecek." : undefined}
          >
            <NativeSelect id="app-cv" {...register("cvFileId")}>
              <option value="">CV seçilmedi</option>
              {cvs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fileName}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="İlan bağlantısı" htmlFor="app-url" error={errors.jobUrl?.message}>
            <Input id="app-url" inputMode="url" placeholder="site.com/ilan/123" aria-invalid={!!errors.jobUrl} {...register("jobUrl")} />
          </FormField>
          <FormField label="Notlar" htmlFor="app-notes" error={errors.notes?.message}>
            <Textarea id="app-notes" rows={3} {...register("notes")} />
          </FormField>

          {duplicateWarning ? (
            <div role="alert" className="flex gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
              <div className="space-y-2">
                <p>{duplicateWarning}</p>
                <Button type="button" size="sm" variant="outline" disabled={isSubmitting} onClick={() => handleSubmit(() => save(true))()}>
                  Yine de kaydet
                </Button>
              </div>
            </div>
          ) : null}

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
