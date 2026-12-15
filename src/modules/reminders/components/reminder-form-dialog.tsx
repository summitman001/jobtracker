"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toIstanbulDayInput } from "@/lib/dates";
import { createReminderAction, updateReminderAction } from "../actions";
import { REMINDER_TYPE_LABEL } from "../labels";
import { MANUAL_REMINDER_TYPES, reminderSchema, type ReminderData, type ReminderFormValues } from "../schema";

export type EditableReminder = { id: string; applicationId: string; type: "INTERVIEW" | "CUSTOM"; title: string; note: string | null; dueAt: Date };

export function ReminderFormDialog({
  reminder,
  applications,
  trigger,
}: {
  reminder?: EditableReminder;
  applications: { id: string; label: string }[];
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const defaults: ReminderFormValues = reminder
    ? { applicationId: reminder.applicationId, type: reminder.type, title: reminder.title, note: reminder.note ?? "", date: toIstanbulDayInput(reminder.dueAt) }
    : { applicationId: "", type: "CUSTOM", title: "", note: "", date: "" };
  const form = useForm<ReminderFormValues, unknown, ReminderData>({ resolver: zodResolver(reminderSchema), defaultValues: defaults });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting } = formState;

  async function onSubmit() {
    const values = form.getValues();
    const result = reminder ? await updateReminderAction(reminder.id, values) : await createReminderAction(values);
    if (!result.ok) {
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) setError(field as keyof ReminderFormValues, { message });
      if (!result.fieldErrors) toast.error(result.error);
      return;
    }
    toast.success(reminder ? "Hatırlatma güncellendi." : "Hatırlatma eklendi.");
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
          <Button disabled={applications.length === 0} title={applications.length === 0 ? "Önce bir başvuru ekleyin." : undefined}>
            <Plus /> Yeni hatırlatma
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{reminder ? "Hatırlatmayı düzenle" : "Yeni hatırlatma"}</DialogTitle>
          <DialogDescription>Takip hatırlatmaları başvurudaki “Sonraki takip” tarihinden otomatik oluşur; burada görüşme ve özel hatırlatma ekleyebilirsiniz.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField label="Başvuru *" htmlFor="rm-app" error={errors.applicationId?.message}>
            <NativeSelect id="rm-app" aria-invalid={!!errors.applicationId} {...register("applicationId")}>
              <option value="">Başvuru seçin</option>
              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tür *" htmlFor="rm-type" error={errors.type?.message}>
              <NativeSelect id="rm-type" {...register("type")}>
                {MANUAL_REMINDER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {REMINDER_TYPE_LABEL[t]}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Tarih *" htmlFor="rm-date" error={errors.date?.message}>
              <Input id="rm-date" type="date" aria-invalid={!!errors.date} {...register("date")} />
            </FormField>
          </div>
          <FormField label="Başlık *" htmlFor="rm-title" error={errors.title?.message}>
            <Input id="rm-title" autoComplete="off" aria-invalid={!!errors.title} {...register("title")} />
          </FormField>
          <FormField label="Not" htmlFor="rm-note" error={errors.note?.message}>
            <Textarea id="rm-note" rows={3} {...register("note")} />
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
