import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { navItems } from "@/components/layout/nav";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <ModulePlaceholder item={navItems[0]} />;
}
