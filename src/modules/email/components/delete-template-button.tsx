"use client";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteEmailTemplateAction } from "../template-actions";

export function DeleteTemplateButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon-sm" aria-label={`${name} şablonunu sil`}>
          <Trash2 />
        </Button>
      }
      title="Şablon silinsin mi?"
      description={`"${name}" şablonu silinecek. Bu şablonla daha önce hazırlanmış e-posta kayıtları korunur.`}
      onConfirm={async () => {
        const result = await deleteEmailTemplateAction(id);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        toast.success("Şablon silindi.");
        return true;
      }}
    />
  );
}
