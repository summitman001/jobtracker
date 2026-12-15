"use client";

import { RefreshCw } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkRepliesAction } from "../email-actions";

export function CheckRepliesButton({ disabledReason }: { disabledReason?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending || Boolean(disabledReason)}
      title={disabledReason}
      onClick={() =>
        start(async () => {
          const r = await checkRepliesAction();
          if (!r.ok) return void toast.error(r.error);
          const { checked, newReplies, errors } = r.data;
          toast[errors > 0 ? "warning" : "success"](`${checked} konuşma denetlendi: ${newReplies} yeni yanıt${errors > 0 ? `, ${errors} konuşmada hata` : ""}. Başvuru durumunu elle güncelleyin.`);
        })
      }
    >
      <RefreshCw className={pending ? "animate-spin" : undefined} /> Yanıtları denetle
    </Button>
  );
}
