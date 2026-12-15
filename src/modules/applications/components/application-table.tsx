import { Pencil } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay, todayInIstanbul } from "@/lib/dates";
import { APPLICATION_METHOD_LABEL, CLOSED_STATUSES } from "../status";
import { ApplicationFormDialog, type EditableApplication } from "./application-form-dialog";
import { DeleteApplicationButton } from "./delete-application-button";

type Row = EditableApplication & { company: { id: string; name: string }; cvFile: { id: string; fileName: string } | null };

export function ApplicationTable({ items, companies, cvs }: { items: Row[]; companies: { id: string; name: string }[]; cvs: { id: string; fileName: string }[] }) {
  const today = todayInIstanbul();
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Pozisyon</TableHead>
            <TableHead>Şirket</TableHead>
            <TableHead>Durum</TableHead>
            <TableHead className="hidden lg:table-cell">Yöntem</TableHead>
            <TableHead className="hidden md:table-cell">Başvuru</TableHead>
            <TableHead className="hidden xl:table-cell">CV</TableHead>
            <TableHead className="hidden sm:table-cell">Takip</TableHead>
            <TableHead className="w-24 text-right">
              <span className="sr-only">İşlemler</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((a) => {
            const overdue = a.nextFollowUpAt !== null && a.nextFollowUpAt < today && !CLOSED_STATUSES.includes(a.status);
            return (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.position}</TableCell>
                <TableCell>
                  <Link href={`/companies/${a.company.id}`} className="underline-offset-4 hover:underline focus-visible:underline">
                    {a.company.name}
                  </Link>
                </TableCell>
                <TableCell>
                  <StatusBadge status={a.status} />
                </TableCell>
                <TableCell className="hidden text-muted-foreground lg:table-cell">{APPLICATION_METHOD_LABEL[a.method]}</TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{a.appliedAt ? formatDay(a.appliedAt) : "—"}</TableCell>
                <TableCell className="hidden max-w-40 truncate text-muted-foreground xl:table-cell">{a.cvFile?.fileName ?? "—"}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  {a.nextFollowUpAt ? (
                    <span className={overdue ? "font-medium text-destructive" : "text-muted-foreground"}>
                      {formatDay(a.nextFollowUpAt)}
                      {overdue ? " (gecikmiş)" : ""}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <ApplicationFormDialog
                    application={a}
                    companies={companies}
                    cvs={cvs}
                    trigger={
                      <Button variant="ghost" size="icon-sm" aria-label={`${a.position} başvurusunu düzenle`}>
                        <Pencil />
                      </Button>
                    }
                  />
                  <DeleteApplicationButton id={a.id} label={`${a.company.name} · ${a.position}`} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
