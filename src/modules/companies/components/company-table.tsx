import Link from "next/link";
import { formatDateTime } from "@/lib/dates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Row = {
  id: string;
  name: string;
  industry: string | null;
  city: string | null;
  createdAt: Date;
  _count: { applications: number; contacts: number };
};

export function CompanyTable({ items }: { items: Row[] }) {
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Şirket</TableHead>
            <TableHead className="hidden md:table-cell">Sektör</TableHead>
            <TableHead className="hidden sm:table-cell">Şehir</TableHead>
            <TableHead className="text-right">Kişi</TableHead>
            <TableHead className="text-right">Başvuru</TableHead>
            <TableHead className="hidden lg:table-cell">Eklenme</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">
                <Link href={`/companies/${c.id}`} className="underline-offset-4 hover:underline focus-visible:underline">
                  {c.name}
                </Link>
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{c.industry ?? "—"}</TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{c.city ?? "—"}</TableCell>
              <TableCell className="text-right tabular-nums">{c._count.contacts}</TableCell>
              <TableCell className="text-right tabular-nums">{c._count.applications}</TableCell>
              <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDateTime(c.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
