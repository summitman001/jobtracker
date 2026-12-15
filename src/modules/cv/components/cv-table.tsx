import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { formatBytes } from "../validate";
import { CvRowActions } from "./cv-row-actions";

type Row = { id: string; fileName: string; description: string | null; sizeBytes: number; createdAt: Date; archivedAt: Date | null; _count: { applications: number } };

export function CvTable({ items }: { items: Row[] }) {
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Dosya</TableHead>
            <TableHead className="hidden md:table-cell">Açıklama</TableHead>
            <TableHead className="hidden sm:table-cell">Boyut</TableHead>
            <TableHead className="hidden lg:table-cell">Yüklenme</TableHead>
            <TableHead>Kullanım</TableHead>
            <TableHead className="w-44 text-right">
              <span className="sr-only">İşlemler</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((c) => (
            <TableRow key={c.id} className={c.archivedAt ? "opacity-60" : undefined}>
              <TableCell className="font-medium">
                {c.fileName}
                {c.archivedAt ? <span className="ml-2 text-xs font-normal text-muted-foreground">(arşivde)</span> : null}
              </TableCell>
              <TableCell className="hidden max-w-60 truncate text-muted-foreground md:table-cell">{c.description ?? "—"}</TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{formatBytes(c.sizeBytes)}</TableCell>
              <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDateTime(c.createdAt)}</TableCell>
              <TableCell className="text-muted-foreground">{c._count.applications} başvuru</TableCell>
              <TableCell>
                <CvRowActions cv={{ id: c.id, fileName: c.fileName, description: c.description, archived: c.archivedAt !== null }} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
