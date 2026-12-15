import { z } from "zod";
import { isValidDayString, parseIstanbulDayStart } from "@/lib/dates";

/** Elle oluşturulabilen türler. FOLLOW_UP başvurudaki "Sonraki takip" tarihinden otomatik üretilir. */
export const MANUAL_REMINDER_TYPES = ["INTERVIEW", "CUSTOM"] as const;

export const reminderSchema = z.object({
  applicationId: z.string().trim().min(1, "Başvuru seçin").max(64),
  type: z.enum(MANUAL_REMINDER_TYPES, { error: "Türü seçin" }),
  title: z.string().trim().min(1, "Başlık gerekli").max(200, "En fazla 200 karakter olabilir"),
  note: z
    .string()
    .trim()
    .max(2000, "En fazla 2000 karakter olabilir")
    .optional()
    .transform((v) => (v ? v : null)),
  date: z
    .string()
    .trim()
    .min(1, "Tarih gerekli")
    .refine(isValidDayString, "Geçerli bir tarih girin")
    .transform((v) => parseIstanbulDayStart(v)),
});
export type ReminderFormValues = z.input<typeof reminderSchema>;
export type ReminderData = z.output<typeof reminderSchema>;

export const reminderFilterSchema = z.object({
  view: z.enum(["open", "done", "all"]).optional().catch(undefined),
});
export type ReminderFilter = z.output<typeof reminderFilterSchema>;
