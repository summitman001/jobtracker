import type { LucideIcon } from "lucide-react";

export function StatCard({ title, value, hint, icon: Icon }: { title: string; value: number; hint?: string; icon: LucideIcon }) {
  return (
    <div className="rounded-xl border bg-card p-5 text-card-foreground">
      <div className="flex items-center justify-between text-muted-foreground">
        <h3 className="text-sm font-medium">{title}</h3>
        <Icon className="size-4" aria-hidden />
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value.toLocaleString("tr-TR")}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
