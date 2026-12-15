import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `En fazla ${max} karakter olabilir`)
    .optional()
    .transform((v) => (v ? v : null));

const website = z
  .string()
  .trim()
  .max(300, "En fazla 300 karakter olabilir")
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) throw new Error("geçersiz");
      return url.toString();
    } catch {
      ctx.addIssue({ code: "custom", message: "Geçerli bir web sitesi adresi girin (örn. firma.com)" });
      return z.NEVER;
    }
  });

export const companySchema = z.object({
  name: z.string().trim().min(1, "Şirket adı gerekli").max(200, "En fazla 200 karakter olabilir"),
  website,
  industry: optionalText(100),
  city: optionalText(100),
  description: optionalText(2000),
  notes: optionalText(5000),
});

/** Form alanlarının girdi tipi (hepsi string) ve doğrulanmış çıktı tipi. */
export type CompanyFormValues = z.input<typeof companySchema>;
export type CompanyData = z.output<typeof companySchema>;

export const companyListFilterSchema = z.object({
  q: z.string().trim().max(100).optional(),
  industry: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
});
export type CompanyListFilter = z.output<typeof companyListFilterSchema>;
