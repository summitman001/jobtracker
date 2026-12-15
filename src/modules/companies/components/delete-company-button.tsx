"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteCompanyAction } from "../actions";

export function DeleteCompanyButton({ id, name, contactCount }: { id: string; name: string; contactCount: number }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          <Trash2 /> Sil
        </Button>
      }
      title={`"${name}" silinsin mi?`}
      description={
        contactCount > 0
          ? `Şirket ve ona bağlı ${contactCount} iletişim kişisi kalıcı olarak silinecek. Bu işlem geri alınamaz.`
          : "Şirket kalıcı olarak silinecek. Bu işlem geri alınamaz."
      }
      onConfirm={async () => {
        const result = await deleteCompanyAction(id);
        if (!result.ok) {
          toast.error(result.error);
          return false;
        }
        toast.success("Şirket silindi.");
        router.push("/companies");
        return true;
      }}
    />
  );
}
