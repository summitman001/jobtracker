import { formatDateTime } from "@/lib/dates";
import { StatusBadge } from "@/components/shared/status-badge";
import type { RecentApplication } from "../queries";

export function RecentApplications({ items }: { items: RecentApplication[] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Henüz başvuru kaydı yok.</p>;
  return (
    <ul className="divide-y">
      {items.map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{a.position}</p>
            <p className="truncate text-xs text-muted-foreground">
              {a.companyName} · {formatDateTime(a.createdAt)}
            </p>
          </div>
          <StatusBadge status={a.status} />
        </li>
      ))}
    </ul>
  );
}
