import { AppShell } from "@/components/layout/app-shell";
import { requireSession } from "@/lib/auth/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // proxy.ts ilk savunma hattı; burada ikinci kez doğrulanır.
  await requireSession();
  return <AppShell>{children}</AppShell>;
}
