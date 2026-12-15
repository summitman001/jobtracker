import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, istanbulDayBounds, istanbulDayOf } from "@/lib/dates";
import { REMINDER_TYPE_LABEL } from "../labels";
import { ReminderRowActions } from "./reminder-row-actions";

type Row = {
  id: string;
  applicationId: string;
  type: "FOLLOW_UP" | "INTERVIEW" | "CUSTOM";
  title: string;
  note: string | null;
  dueAt: Date;
  doneAt: Date | null;
  application: { id: string; position: string; company: { id: string; name: string } };
};

export function ReminderTable({ items, applications }: { items: Row[]; applications: { id: string; label: string }[] }) {
  const todayStart = istanbulDayBounds().start;
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Başlık</TableHead>
            <TableHead className="hidden sm:table-cell">Tür</TableHead>
            <TableHead className="hidden md:table-cell">Başvuru</TableHead>
            <TableHead>Tarih</TableHead>
            <TableHead className="w-32 text-right">
              <span className="sr-only">İşlemler</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((r) => {
            const overdue = !r.doneAt && r.dueAt < todayStart;
            return (
              <TableRow key={r.id} className={r.doneAt ? "opacity-60" : undefined}>
                <TableCell className="max-w-64">
                  <p className={`truncate font-medium ${r.doneAt ? "line-through" : ""}`}>{r.title}</p>
                  {r.note ? <p className="truncate text-xs text-muted-foreground">{r.note}</p> : null}
                </TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">{REMINDER_TYPE_LABEL[r.type]}</TableCell>
                <TableCell className="hidden md:table-cell">
                  <Link href={`/companies/${r.application.company.id}`} className="underline-offset-4 hover:underline">
                    {r.application.company.name}
                  </Link>
                  <span className="text-muted-foreground"> · {r.application.position}</span>
                </TableCell>
                <TableCell>
                  <span className={overdue ? "font-medium text-destructive" : "text-muted-foreground"}>
                    {formatDay(istanbulDayOf(r.dueAt))}
                    {overdue ? " (gecikmiş)" : r.doneAt ? " (tamamlandı)" : ""}
                  </span>
                </TableCell>
                <TableCell>
                  <ReminderRowActions
                    reminder={{ id: r.id, applicationId: r.applicationId, type: r.type, title: r.title, note: r.note, dueAt: r.dueAt, done: Boolean(r.doneAt) }}
                    applications={applications}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
