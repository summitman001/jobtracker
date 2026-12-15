import { Building2, Plus } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { CompanyFilters, CompanyFormDialog, CompanyTable, companyListFilterSchema, listCompanies, listFilterOptions } from "@/modules/companies";

export const metadata: Metadata = { title: "Şirketler" };

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter = companyListFilterSchema.parse({ q: first(raw.q), industry: first(raw.industry), city: first(raw.city) });
  const [{ items, total, truncated }, options] = await Promise.all([listCompanies(filter), listFilterOptions()]);
  const filtered = Boolean(filter.q || filter.industry || filter.city);

  return (
    <>
      <PageHeader title="Şirketler" description="Şirketler ve iletişim kişileri" />
      <div className="mb-4 flex justify-end">
        <CompanyFormDialog
          trigger={
            <Button>
              <Plus /> Yeni şirket
            </Button>
          }
        />
      </div>
      {options.industries.length > 0 || options.cities.length > 0 || filtered || total > 0 ? (
        <CompanyFilters q={filter.q} industry={filter.industry} city={filter.city} options={options} />
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={filtered ? "Aramanızla eşleşen şirket yok" : "Henüz şirket eklenmedi"}
          description={filtered ? "Filtreleri değiştirin veya temizleyin." : "İlk şirketi “Yeni şirket” ile ekleyin."}
        />
      ) : (
        <>
          <CompanyTable items={items} />
          <p className="mt-3 text-xs text-muted-foreground">
            {truncated ? `İlk ${items.length} şirket gösteriliyor (toplam ${total}). Aramayı daraltın.` : `${total} şirket`}
          </p>
        </>
      )}
    </>
  );
}
