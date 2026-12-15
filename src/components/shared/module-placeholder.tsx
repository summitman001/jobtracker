import { PageHeader } from "@/components/layout/page-header";
import type { NavItem } from "@/components/layout/nav";
import { EmptyState } from "./empty-state";

/** Henüz geliştirilmemiş modüller için dürüst boş durum. Hiçbir sahte veri göstermez. */
export function ModulePlaceholder({ item }: { item: NavItem }) {
  return (
    <>
      <PageHeader title={item.title} description={item.description} />
      <EmptyState
        icon={item.icon}
        title="Bu modül henüz geliştirilmedi"
        description={`${item.title} modülü geliştirme planında ${item.stage} kapsamında yer alıyor. Şu an bu sayfada çalışan bir özellik yok.`}
      />
    </>
  );
}
