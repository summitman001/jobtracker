import { cn } from "@/lib/utils";

/** Erişilebilir, yerel <select>; Input ile aynı görünümde. React Hook Form `register` ile doğrudan çalışır. */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:opacity-50 dark:bg-input/30 dark:[&>option]:bg-popover",
        className,
      )}
      {...props}
    />
  );
}
