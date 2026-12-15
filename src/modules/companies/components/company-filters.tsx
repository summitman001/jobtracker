import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

/** Sunucu tarafı GET formu: JS olmadan çalışır, filtreler URL'de kalır (paylaşılabilir). */
export function CompanyFilters({
  q,
  industry,
  city,
  options,
}: {
  q?: string;
  industry?: string;
  city?: string;
  options: { industries: string[]; cities: string[] };
}) {
  const active = Boolean(q || industry || city);
  return (
    <form method="get" role="search" className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_12rem_auto]">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" defaultValue={q} placeholder="Ad, sektör, şehir veya web sitesi ara" aria-label="Şirket ara" className="pl-8" />
      </div>
      <select name="industry" defaultValue={industry ?? ""} aria-label="Sektör filtresi" className={selectClass}>
        <option value="">Tüm sektörler</option>
        {options.industries.map((i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
      </select>
      <select name="city" defaultValue={city ?? ""} aria-label="Şehir filtresi" className={selectClass}>
        <option value="">Tüm şehirler</option>
        {options.cities.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <Button type="submit">Filtrele</Button>
        {active ? (
          <Button asChild variant="ghost">
            <Link href="/companies">Temizle</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
