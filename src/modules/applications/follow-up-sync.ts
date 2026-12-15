import type { Prisma } from "@/generated/prisma/client";
import { parseIstanbulDayStart, toDayInput } from "@/lib/dates";

/**
 * `Application.nextFollowUpAt` ile açık FOLLOW_UP hatırlatması arasındaki senkron.
 * Kural: bir başvurunun en fazla BİR açık (doneAt boş) FOLLOW_UP hatırlatması olur ve tarihi nextFollowUpAt'i yansıtır.
 *  - takip tarihi boşsa açık hatırlatma silinir,
 *  - doluysa açık hatırlatma güncellenir veya yoksa oluşturulur (gün, İstanbul gün başı olarak saklanır).
 * Tamamlanmış hatırlatmalar geçmiş olarak kalır, dokunulmaz. Çağıran, başvuru yazımıyla aynı işlemde (transaction) çağırmalıdır.
 */
export async function syncFollowUpReminder(
  tx: Prisma.TransactionClient,
  app: { id: string; position: string; nextFollowUpAt: Date | null },
): Promise<void> {
  const where = { applicationId: app.id, type: "FOLLOW_UP" as const, doneAt: null };
  if (!app.nextFollowUpAt) {
    await tx.reminder.deleteMany({ where });
    return;
  }
  const dueAt = parseIstanbulDayStart(toDayInput(app.nextFollowUpAt));
  const title = `Takip: ${app.position}`;
  const open = await tx.reminder.findFirst({ where, select: { id: true } });
  if (open) await tx.reminder.update({ where: { id: open.id }, data: { dueAt, title } });
  else await tx.reminder.create({ data: { applicationId: app.id, type: "FOLLOW_UP", title, dueAt } });
}
