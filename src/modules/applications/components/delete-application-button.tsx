"use client";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteApplicationAction } from "../actions";

export function DeleteApplicationButton({ id, label }: { id: string; label: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon-sm" aria-label={`${label} başvurusunu sil`}>
          <Trash2 />
        </Button>
      }
      title="Başvuru silinsin mi?"
      description={`"${label}" başvurusu ve hatırlatmaları kalıcı olarak silinecek. Gönderilmiş e-posta kayıtları korunur ancak bu başvuruyla bağlantıları kalkar.`}
      onConfirm={async () => {
        const result = await deleteApplicationAction(id);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        toast.success("Başvuru silindi.");
        return true;
      }}
    />
  );
}
