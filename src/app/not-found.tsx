import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      <div className="w-full max-w-lg">
        <EmptyState icon={FileQuestion} title="Sayfa bulunamadı" description="Aradığınız sayfa yok ya da taşınmış olabilir." />
      </div>
      <Button asChild variant="outline">
        <Link href="/">Ana sayfaya dön</Link>
      </Button>
    </main>
  );
}
