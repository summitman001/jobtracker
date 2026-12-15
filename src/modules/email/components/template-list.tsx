import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { DeleteTemplateButton } from "./delete-template-button";
import { TemplateFormDialog } from "./template-form-dialog";
import { TemplatePreviewDialog, type PreviewSource } from "./template-preview-dialog";

type Row = { id: string; name: string; subject: string; body: string; updatedAt: Date };

export function TemplateList({ items, sources }: { items: Row[]; sources: PreviewSource[] }) {
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ad</TableHead>
            <TableHead className="hidden md:table-cell">Konu</TableHead>
            <TableHead className="hidden lg:table-cell">Güncellenme</TableHead>
            <TableHead className="w-32 text-right">
              <span className="sr-only">İşlemler</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((t) => (
            <TableRow key={t.id}>
              <TableCell className="font-medium">{t.name}</TableCell>
              <TableCell className="hidden max-w-80 truncate text-muted-foreground md:table-cell">{t.subject}</TableCell>
              <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDateTime(t.updatedAt)}</TableCell>
              <TableCell>
                <div className="flex justify-end gap-0.5">
                  <TemplatePreviewDialog template={t} sources={sources} />
                  <TemplateFormDialog
                    template={t}
                    trigger={
                      <Button variant="ghost" size="icon-sm" aria-label={`${t.name} şablonunu düzenle`}>
                        <Pencil />
                      </Button>
                    }
                  />
                  <DeleteTemplateButton id={t.id} name={t.name} />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
