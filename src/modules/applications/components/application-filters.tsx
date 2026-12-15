import Link from "next/link";
import { Search } from "lucide-react";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApplicationListFilter } from "../schema";
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABEL } from "../status";

/** Sunucu tarafı GET formu: JS olmadan çalışır, filtreler URL'de kalır. */
export function ApplicationFilters({ filter, companies }: { filter: Partial<ApplicationListFilter>; companies: { id: string; name: string }[] }) {
  const active = Boolean(filter.q || filter.status || filter.companyId || filter.appliedFrom || filter.appliedTo);
  return (
    <form method="get" role="search" className="mb-4 flex flex-wrap items-end gap-3">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" defaultValue={filter.q} placeholder="Pozisyon veya şirket ara" aria-label="Başvuru ara" className="pl-8" />
      </div>
      <NativeSelect className="w-44" name="status" defaultValue={filter.status ?? ""} aria-label="Durum filtresi">
        <option value="">Tüm durumlar</option>
        {APPLICATION_STATUSES.map((s) => (
          <option key={s} value={s}>
            {APPLICATION_STATUS_LABEL[s]}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect className="w-48" name="companyId" defaultValue={filter.companyId ?? ""} aria-label="Şirket filtresi">
        <option value="">Tüm şirketler</option>
        {companies.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </NativeSelect>
      <div className="w-40 space-y-1">
        <Label htmlFor="f-from" className="text-xs text-muted-foreground">
          Başvuru (başlangıç)
        </Label>
        <Input id="f-from" type="date" name="appliedFrom" defaultValue={filter.appliedFrom} />
      </div>
      <div className="w-40 space-y-1">
        <Label htmlFor="f-to" className="text-xs text-muted-foreground">
          Başvuru (bitiş)
        </Label>
        <Input id="f-to" type="date" name="appliedTo" defaultValue={filter.appliedTo} />
      </div>
      <div className="flex gap-2">
        <Button type="submit">Filtrele</Button>
        {active ? (
          <Button asChild variant="ghost">
            <Link href="/applications">Temizle</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
