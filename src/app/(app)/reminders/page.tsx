import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { listApplicationOptions, listReminders, ReminderFormDialog, ReminderTable, reminderFilterSchema } from "@/modules/reminders";

export const metadata: Metadata = { title: "Hatırlatmalar" };

const VIEWS = [
  { key: "open", label: "Açık" },
  { key: "done", label: "Tamamlanan" },
  { key: "all", label: "Tümü" },
] as const;

export default async function RemindersPage({ searchParams }: PageProps<"/reminders">) {
  const raw = await searchParams;
  const { view = "open" } = reminderFilterSchema.parse({ view: Array.isArray(raw.view) ? raw.view[0] : raw.view });
  const [items, applications] = await Promise.all([listReminders(view), listApplicationOptions()]);
  return (
    <>
      <PageHeader title="Hatırlatmalar" description="Takip, görüşme ve özel hatırlatmalar" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Hatırlatma görünümü" className="flex gap-1">
          {VIEWS.map((v) => (
            <Button key={v.key} asChild variant={view === v.key ? "secondary" : "ghost"} size="sm">
              <Link href={v.key === "open" ? "/reminders" : `/reminders?view=${v.key}`} aria-current={view === v.key ? "page" : undefined}>
                {v.label}
              </Link>
            </Button>
          ))}
        </nav>
        <ReminderFormDialog applications={applications} />
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={view === "done" ? "Tamamlanan hatırlatma yok" : "Açık hatırlatma yok"}
          description="Başvuruya “Sonraki takip” tarihi girdiğinizde takip hatırlatması otomatik oluşur. Görüşme ve özel hatırlatmaları buradan ekleyebilirsiniz."
        />
      ) : (
        <>
          <ReminderTable items={items} applications={applications} />
          <p className="mt-3 text-xs text-muted-foreground">{items.length} hatırlatma</p>
        </>
      )}
    </>
  );
}
