import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { getEnv } from "@/lib/env";
import { CvTable, listCvs, UploadCvDialog } from "@/modules/cv";

export const metadata: Metadata = { title: "CV'ler" };

export default async function CvPage() {
  const items = await listCvs();
  return (
    <>
      <PageHeader title="CV'ler" description="PDF CV dosyaları" />
      <div className="mb-4 flex justify-end">
        <UploadCvDialog maxBytes={getEnv().CV_MAX_BYTES} />
      </div>
      {items.length === 0 ? (
        <EmptyState icon={FileText} title="Henüz CV yüklenmedi" description="Başvurularda kullanmak için PDF formatındaki CV'nizi yükleyin." />
      ) : (
        <CvTable items={items} />
      )}
    </>
  );
}
