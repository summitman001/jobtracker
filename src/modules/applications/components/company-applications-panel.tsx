import { Panel } from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDay } from "@/lib/dates";
import { listApplicationsForCompany } from "../service";

/** Şirket detay sayfasında o şirkete yapılan başvuruların kısa listesi. */
export async function CompanyApplicationsPanel({ companyId }: { companyId: string }) {
  const items = await listApplicationsForCompany(companyId);
  return (
    <Panel title={`Başvurular (${items.length})`} description="Bu şirkete yapılan başvurular">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Bu şirkete henüz başvuru yapılmadı.</p>
      ) : (
        <ul className="divide-y">
          {items.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{a.position}</p>
                <p className="text-xs text-muted-foreground">{a.appliedAt ? formatDay(a.appliedAt) : "Başvuru tarihi yok"}</p>
              </div>
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
