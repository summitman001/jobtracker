"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="space-y-4">
      <EmptyState
        icon={TriangleAlert}
        title="Bir şeyler ters gitti"
        description="Sayfa yüklenirken beklenmeyen bir hata oluştu. Tekrar deneyebilirsiniz; sorun sürerse sunucu günlüklerine bakın."
      />
      <div className="flex justify-center">
        <Button variant="outline" onClick={reset}>
          Tekrar dene
        </Button>
      </div>
    </div>
  );
}
