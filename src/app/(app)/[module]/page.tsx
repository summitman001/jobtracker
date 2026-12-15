import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { navItems } from "@/components/layout/nav";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

// Modüller geliştirildikçe kendi klasörleri (örn. companies/) bu yer tutucunun önüne geçer.
const placeholders = navItems.filter((item) => item.href !== "/");

export const dynamicParams = false;

export function generateStaticParams() {
  return placeholders.map((item) => ({ module: item.href.slice(1) }));
}

function find(module: string) {
  return placeholders.find((item) => item.href === `/${module}`);
}

export async function generateMetadata({ params }: PageProps<"/[module]">): Promise<Metadata> {
  const { module } = await params;
  return { title: find(module)?.title };
}

export default async function ModulePage({ params }: PageProps<"/[module]">) {
  const { module } = await params;
  const item = find(module);
  if (!item) notFound();
  return <ModulePlaceholder item={item} />;
}
