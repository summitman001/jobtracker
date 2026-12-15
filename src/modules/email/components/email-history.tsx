import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { EmailDirection, EmailStatus } from "@/generated/prisma/enums";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { EmailStatusBadge } from "./email-status";

type Row = {
  id: string;
  direction: EmailDirection;
  status: EmailStatus;
  toEmail: string;
  fromEmail: string;
  subject: string;
  createdAt: Date;
  sentAt: Date | null;
  receivedAt: Date | null;
  company: { id: string; name: string } | null;
};

export function EmailHistory({ items }: { items: Row[] }) {
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">
              <span className="sr-only">Yön</span>
            </TableHead>
            <TableHead>Konu</TableHead>
            <TableHead className="hidden md:table-cell">Şirket</TableHead>
            <TableHead className="hidden lg:table-cell">Alıcı / gönderen</TableHead>
            <TableHead>Durum</TableHead>
            <TableHead className="hidden sm:table-cell">Tarih</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((m) => (
            <TableRow key={m.id}>
              <TableCell>
                {m.direction === "OUTBOUND" ? (
                  <ArrowUpRight className="size-4 text-muted-foreground" aria-label="Giden" />
                ) : (
                  <ArrowDownLeft className="size-4 text-muted-foreground" aria-label="Gelen" />
                )}
              </TableCell>
              <TableCell className="max-w-64 truncate font-medium">
                <Link href={`/email/${m.id}`} className="underline-offset-4 hover:underline focus-visible:underline">
                  {m.subject || "(konusuz)"}
                </Link>
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{m.company?.name ?? "—"}</TableCell>
              <TableCell className="hidden max-w-48 truncate text-muted-foreground lg:table-cell">{m.direction === "OUTBOUND" ? m.toEmail : m.fromEmail}</TableCell>
              <TableCell>
                <EmailStatusBadge status={m.status} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDateTime(m.sentAt ?? m.receivedAt ?? m.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
