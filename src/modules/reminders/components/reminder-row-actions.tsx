"use client";

import { Check, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { completeReminderAction, deleteReminderAction, reopenReminderAction } from "../actions";
import { ReminderFormDialog, type EditableReminder } from "./reminder-form-dialog";

type Props = {
  reminder: { id: string; applicationId: string; type: "FOLLOW_UP" | "INTERVIEW" | "CUSTOM"; title: string; note: string | null; dueAt: Date; done: boolean };
  applications: { id: string; label: string }[];
};

export function ReminderRowActions({ reminder, applications }: Props) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(ok);
      else toast.error(r.error ?? "İşlem başarısız.");
    });

  return (
    <div className="flex justify-end gap-0.5">
      {reminder.done ? (
        reminder.type !== "FOLLOW_UP" ? (
          <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={`${reminder.title} yeniden aç`} onClick={() => run(() => reopenReminderAction(reminder.id), "Hatırlatma yeniden açıldı.")}>
            <RotateCcw />
          </Button>
        ) : null
      ) : (
        <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={`${reminder.title} tamamlandı olarak işaretle`} onClick={() => run(() => completeReminderAction(reminder.id), "Tamamlandı.")}>
          <Check />
        </Button>
      )}
      {reminder.type !== "FOLLOW_UP" ? (
        <ReminderFormDialog
          reminder={reminder as EditableReminder}
          applications={applications}
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={`${reminder.title} düzenle`}>
              <Pencil />
            </Button>
          }
        />
      ) : null}
      <ConfirmDialog
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`${reminder.title} sil`}>
            <Trash2 />
          </Button>
        }
        title="Hatırlatma silinsin mi?"
        description={
          reminder.type === "FOLLOW_UP" && !reminder.done
            ? `"${reminder.title}" silinecek ve başvurudaki “Sonraki takip” tarihi de temizlenecek.`
            : `"${reminder.title}" kalıcı olarak silinecek.`
        }
        onConfirm={async () => {
          const r = await deleteReminderAction(reminder.id);
          if (!r.ok) {
            toast.error(r.error);
            return false;
          }
          toast.success("Hatırlatma silindi.");
          return true;
        }}
      />
    </div>
  );
}
