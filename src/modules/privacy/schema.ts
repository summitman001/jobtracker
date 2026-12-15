import { z } from "zod";

/** Aranan kişinin e-posta adresi; kayıtlar küçük harfle tutulduğu için burada da normalize edilir. */
export const privacyEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "E-posta adresi gerekli")
    .max(254, "E-posta adresi çok uzun")
    .email("Geçerli bir e-posta adresi girin")
    .transform((v) => v.toLowerCase()),
});

export const retentionSchema = z.object({
  months: z.coerce
    .number({ error: "Ay sayısı girin" })
    .int("Tam sayı girin")
    .min(1, "En az 1 ay")
    .max(120, "En fazla 120 ay"),
});
