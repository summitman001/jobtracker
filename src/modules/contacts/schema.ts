import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `En fazla ${max} karakter olabilir`)
    .optional()
    .transform((v) => (v ? v : null));

export const contactSchema = z.object({
  name: z.string().trim().min(1, "İsim gerekli").max(200, "En fazla 200 karakter olabilir"),
  // Önce kırp ve küçük harfe çevir, sonra biçimi doğrula (veritabanı CHECK kısıtı küçük harf ister).
  email: z.string().trim().toLowerCase().max(254, "En fazla 254 karakter olabilir").pipe(z.email("Geçerli bir e-posta adresi girin")),
  department: optionalText(100),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      if (!/^[+\d\s()\-.]{5,25}$/.test(v)) {
        ctx.addIssue({ code: "custom", message: "Geçerli bir telefon numarası girin" });
        return z.NEVER;
      }
      return v;
    }),
  emailSource: optionalText(300),
  doNotContact: z.boolean(),
});

export type ContactFormValues = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;
