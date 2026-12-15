import { formatDay } from "@/lib/dates";
import { REMINDER_TYPE_LABEL, type AwaitingItem, type ReminderItem } from "@/modules/reminders";

function More({ shown, total }: { shown: number; total: number }) {
  return total > shown ? <p className="mt-3 text-xs text-muted-foreground">Ve {total - shown} kayıt daha.</p> : null;
}

export function ReminderList({ items, total, emptyText }: { items: ReminderItem[]; total: number; emptyText: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{item.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {item.companyName} · {item.position} · {formatDay(item.dueOn)}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground">{REMINDER_TYPE_LABEL[item.type]}</span>
          </li>
        ))}
      </ul>
      <More shown={items.length} total={total} />
    </>
  );
}

export function AwaitingList({ items, total }: { items: AwaitingItem[]; total: number }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Yanıt bekleyen başvuru yok.</p>;
  return (
    <>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
            <p className="truncate text-sm font-medium">{item.position}</p>
            <p className="truncate text-xs text-muted-foreground">
              {item.companyName} · {item.since ? `Başvuru: ${formatDay(item.since)}` : "Başvuru tarihi yok"}
            </p>
          </li>
        ))}
      </ul>
      <More shown={items.length} total={total} />
    </>
  );
}
