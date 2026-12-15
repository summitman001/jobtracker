"use client";

import { Archive, ArchiveRestore, Download, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteCvAction, setCvArchivedAction } from "../actions";
import { EditCvDialog } from "./edit-cv-dialog";

export function CvRowActions({ cv }: { cv: { id: string; fileName: string; description: string | null; archived: boolean } }) {
  const [pending, startTransition] = useTransition();
  function toggleArchive() {
    startTransition(async () => {
      const result = await setCvArchivedAction(cv.id, !cv.archived);
      if (result.ok) toast.success(cv.archived ? "CV arşivden çıkarıldı." : "CV arşivlendi.");
      else toast.error(result.error);
    });
  }
  return (
    <div className="flex justify-end gap-0.5">
      <Button asChild variant="ghost" size="icon-sm">
        <a href={`/api/cv/${cv.id}`} aria-label={`${cv.fileName} dosyasını indir`}>
          <Download />
        </a>
      </Button>
      <EditCvDialog cv={cv} />
      <Button variant="ghost" size="icon-sm" disabled={pending} onClick={toggleArchive} aria-label={`${cv.fileName} ${cv.archived ? "arşivden çıkar" : "arşivle"}`}>
        {cv.archived ? <ArchiveRestore /> : <Archive />}
      </Button>
      <ConfirmDialog
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`${cv.fileName} dosyasını sil`}>
            <Trash2 />
          </Button>
        }
        title="CV silinsin mi?"
        description={`"${cv.fileName}" dosyası kalıcı olarak silinir. Başvurularda kullanılan CV silinemez; onu arşivleyebilirsiniz.`}
        onConfirm={async () => {
          const result = await deleteCvAction(cv.id);
          if (!result.ok) {
            toast.error(result.error);
            return false;
          }
          toast.success("CV silindi.");
          return true;
        }}
      />
    </div>
  );
}
