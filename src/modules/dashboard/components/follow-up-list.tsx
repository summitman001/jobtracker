import { formatDay } from "@/lib/dates";
import { StatusBadge } from "@/components/shared/status-badge";
import type { FollowUpItem } from "../queries";

export function FollowUpList({ items, total, emptyText }: { items: FollowUpItem[]; total: number; emptyText: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{item.position}</p>
              <p className="truncate text-xs text-muted-foreground">
                {item.companyName} · {formatDay(item.dueOn)}
              </p>
            </div>
            <StatusBadge status={item.status} />
          </li>
        ))}
      </ul>
      {total > items.length ? <p className="mt-3 text-xs text-muted-foreground">Ve {total - items.length} kayıt daha.</p> : null}
    </>
  );
}
