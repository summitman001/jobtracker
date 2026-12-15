import { z } from "zod";

export const cvMetaSchema = z.object({
  description: z
    .string()
    .trim()
    .max(500, "En fazla 500 karakter olabilir")
    .optional()
    .transform((v) => (v ? v : null)),
});

export const cvUpdateSchema = cvMetaSchema.extend({
  fileName: z.string().trim().min(1, "Dosya adı gerekli").max(120, "En fazla 120 karakter olabilir"),
});
export type CvUpdateValues = z.input<typeof cvUpdateSchema>;
export type CvUpdateData = z.output<typeof cvUpdateSchema>;
