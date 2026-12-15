import { Pencil, Plus } from "lucide-react";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listContacts } from "../service";
import { ContactFormDialog } from "./contact-form-dialog";
import { DeleteContactButton } from "./delete-contact-button";

export async function ContactsPanel({ companyId }: { companyId: string }) {
  const contacts = await listContacts(companyId);
  return (
    <Panel title={`İletişim kişileri (${contacts.length})`} description="Başvuru e-postalarının gönderileceği kişiler">
      <div className="mb-4 flex justify-end">
        <ContactFormDialog
          companyId={companyId}
          trigger={
            <Button variant="outline">
              <Plus /> Kişi ekle
            </Button>
          }
        />
      </div>
      {contacts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Bu şirket için henüz iletişim kişisi eklenmedi.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>İsim</TableHead>
              <TableHead>E-posta</TableHead>
              <TableHead className="hidden md:table-cell">Departman</TableHead>
              <TableHead className="hidden md:table-cell">Telefon</TableHead>
              <TableHead className="w-24 text-right">
                <span className="sr-only">İşlemler</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contacts.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  {c.name}
                  {c.doNotContact ? (
                    <span className="ml-2 inline-flex rounded-md border border-destructive/40 px-1.5 py-0.5 text-xs font-normal text-destructive">Gönderme</span>
                  ) : null}
                </TableCell>
                <TableCell className="break-all">{c.email}</TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{c.department ?? "—"}</TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{c.phone ?? "—"}</TableCell>
                <TableCell className="text-right">
                  <ContactFormDialog
                    companyId={companyId}
                    contact={c}
                    trigger={
                      <Button variant="ghost" size="icon-sm" aria-label={`${c.name} kişisini düzenle`}>
                        <Pencil />
                      </Button>
                    }
                  />
                  <DeleteContactButton id={c.id} name={c.name} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
