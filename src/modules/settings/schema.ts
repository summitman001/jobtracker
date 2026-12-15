import { z } from "zod";

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .max(100, "En fazla 100 karakter olabilir")
    .optional()
    .transform((v) => (v ? v : null)),
  dailySendLimit: z.coerce
    .number({ error: "Sayı girin" })
    .int("Tam sayı olmalı")
    .min(1, "En az 1 olmalı")
    .max(100, "En fazla 100 olabilir"),
});
export type ProfileValues = z.input<typeof profileSchema>;
export type ProfileData = z.output<typeof profileSchema>;
