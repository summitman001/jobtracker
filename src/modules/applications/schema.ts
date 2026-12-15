import { z } from "zod";
import { isValidDayString, parseDay, parseIstanbulDayStart } from "@/lib/dates";
import { APPLICATION_METHODS, APPLICATION_STATUSES } from "./status";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `En fazla ${max} karakter olabilir`)
    .optional()
    .transform((v) => (v ? v : null));

/** Boş → null; "yyyy-mm-dd" → verilen dönüştürücüyle Date. */
const optionalDay = <T>(convert: (v: string) => T) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value, ctx): T | null => {
      if (!value) return null;
      if (!isValidDayString(value)) {
        ctx.addIssue({ code: "custom", message: "Geçerli bir tarih girin" });
        return z.NEVER;
      }
      return convert(value);
    });

export const applicationSchema = z
  .object({
    companyId: z.string().trim().min(1, "Şirket seçin").max(64),
    position: z.string().trim().min(1, "Pozisyon gerekli").max(200, "En fazla 200 karakter olabilir"),
    jobUrl: z
      .string()
      .trim()
      .max(500, "En fazla 500 karakter olabilir")
      .optional()
      .transform((value, ctx) => {
        if (!value) return null;
        try {
          const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
          if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) throw new Error("geçersiz");
          return url.toString();
        } catch {
          ctx.addIssue({ code: "custom", message: "Geçerli bir ilan adresi girin" });
          return z.NEVER;
        }
      }),
    appliedAt: optionalDay(parseDay),
    cvFileId: z
      .string()
      .trim()
      .max(64)
      .optional()
      .transform((v) => (v ? v : null)),
    method: z.enum(APPLICATION_METHODS, { error: "Başvuru yöntemini seçin" }),
    status: z.enum(APPLICATION_STATUSES, { error: "Durumu seçin" }),
    notes: optionalText(5000),
    lastContactAt: optionalDay(parseIstanbulDayStart),
    nextFollowUpAt: optionalDay(parseDay),
  })
  .superRefine((v, ctx) => {
    if (v.appliedAt && v.nextFollowUpAt && v.nextFollowUpAt < v.appliedAt) {
      ctx.addIssue({ code: "custom", path: ["nextFollowUpAt"], message: "Takip tarihi başvuru tarihinden önce olamaz" });
    }
  });

export type ApplicationFormValues = z.input<typeof applicationSchema>;
export type ApplicationData = z.output<typeof applicationSchema>;

export const saveOptionsSchema = z.object({ confirmDuplicate: z.boolean().optional() }).optional();

export const applicationListFilterSchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(APPLICATION_STATUSES).optional().catch(undefined),
  companyId: z.string().trim().max(64).optional(),
  appliedFrom: z.string().trim().optional().transform((v) => (v && isValidDayString(v) ? v : undefined)),
  appliedTo: z.string().trim().optional().transform((v) => (v && isValidDayString(v) ? v : undefined)),
});
export type ApplicationListFilter = z.output<typeof applicationListFilterSchema>;
