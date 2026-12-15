import type { ApplicationStatus } from "@/generated/prisma/client";
import { APPLICATION_STATUS_LABEL } from "@/modules/applications";

/** Durum her zaman metinle gösterilir; renk tek başına anlam taşımaz. */
export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className="inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground">
      {APPLICATION_STATUS_LABEL[status]}
    </span>
  );
}
