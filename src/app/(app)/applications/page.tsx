import { Briefcase, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { ApplicationFilters, ApplicationFormDialog, ApplicationTable, applicationListFilterSchema, listApplications } from "@/modules/applications";
import { listCvOptions } from "@/modules/cv";
import { listCompanyOptions } from "@/modules/companies";

export const metadata: Metadata = { title: "Başvurular" };

export default async function ApplicationsPage({ searchParams }: PageProps<"/applications">) {
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter = applicationListFilterSchema.parse({
    q: first(raw.q),
    status: first(raw.status),
    companyId: first(raw.companyId),
    appliedFrom: first(raw.appliedFrom),
    appliedTo: first(raw.appliedTo),
  });
  const [{ items, total, truncated }, companies, cvs] = await Promise.all([listApplications(filter), listCompanyOptions(), listCvOptions()]);
  const filtered = Boolean(filter.q || filter.status || filter.companyId || filter.appliedFrom || filter.appliedTo);

  return (
    <>
      <PageHeader title="Başvurular" description="Başvuru listesi ve durumları" />
      <div className="mb-4 flex justify-end">
        {companies.length > 0 ? (
          <ApplicationFormDialog
            companies={companies}
            cvs={cvs}
            trigger={
              <Button>
                <Plus /> Yeni başvuru
              </Button>
            }
          />
        ) : null}
      </div>
      {companies.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="Önce bir şirket ekleyin"
          description="Her başvuru bir şirketle ilişkilidir. Başvuru eklemek için önce Şirketler sayfasından şirketi kaydedin."
        />
      ) : (
        <>
          <ApplicationFilters filter={filter} companies={companies} />
          {items.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title={filtered ? "Filtrelerle eşleşen başvuru yok" : "Henüz başvuru eklenmedi"}
              description={filtered ? "Filtreleri değiştirin veya temizleyin." : "İlk başvuruyu “Yeni başvuru” ile ekleyin."}
            />
          ) : (
            <>
              <ApplicationTable items={items} companies={companies} cvs={cvs} />
              <p className="mt-3 text-xs text-muted-foreground">
                {truncated ? `İlk ${items.length} başvuru gösteriliyor (toplam ${total}). Filtreleri daraltın.` : `${total} başvuru`}
              </p>
            </>
          )}
        </>
      )}
      {companies.length === 0 ? (
        <div className="mt-4 flex justify-center">
          <Button asChild variant="outline">
            <Link href="/companies">Şirketlere git</Link>
          </Button>
        </div>
      ) : null}
    </>
  );
}
