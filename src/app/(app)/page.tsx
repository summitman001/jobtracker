import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DashboardView, getDashboardData } from "@/modules/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const data = await getDashboardData();
  return (
    <>
      <PageHeader title="Dashboard" description="Başvuru ve takip özeti" />
      <DashboardView data={data} />
    </>
  );
}
