import { Briefcase } from "lucide-react";
import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Briefcase className="size-4" aria-hidden />
      </span>
      JobTracker
    </Link>
  );
}
