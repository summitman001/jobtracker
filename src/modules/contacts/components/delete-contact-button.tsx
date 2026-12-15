"use client";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteContactAction } from "../actions";

export function DeleteContactButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon-sm" aria-label={`${name} kişisini sil`}>
          <Trash2 />
        </Button>
      }
      title={`"${name}" silinsin mi?`}
      description="Kişi kalıcı olarak silinecek. Geçmiş e-posta kayıtları korunur, ancak bu kişiyle bağlantıları kalkar."
      onConfirm={async () => {
        const result = await deleteContactAction(id);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        toast.success("Kişi silindi.");
        return true;
      }}
    />
  );
}
