import { z } from "zod";
import { extractVariables, TemplateError } from "./template-engine";

/** Yer tutucu sözdizimini ve bilinmeyen değişkenleri kayıt sırasında yakalar. */
function checkPlaceholders(text: string, path: "subject" | "body", ctx: z.RefinementCtx) {
  try {
    extractVariables(text);
  } catch (err) {
    if (err instanceof TemplateError) ctx.addIssue({ code: "custom", path: [path], message: err.message });
    else throw err;
  }
}

export const emailTemplateSchema = z
  .object({
    name: z.string().trim().min(1, "Şablon adı gerekli").max(100, "En fazla 100 karakter olabilir"),
    subject: z
      .string()
      .trim()
      .min(1, "Konu gerekli")
      .max(200, "En fazla 200 karakter olabilir")
      .refine((v) => !/[\r\n]/.test(v), "Konu tek satır olmalı"),
    body: z.string().trim().min(1, "İçerik gerekli").max(10_000, "En fazla 10.000 karakter olabilir"),
  })
  .superRefine((v, ctx) => {
    checkPlaceholders(v.subject, "subject", ctx);
    checkPlaceholders(v.body, "body", ctx);
  });

export type EmailTemplateValues = z.input<typeof emailTemplateSchema>;
export type EmailTemplateData = z.output<typeof emailTemplateSchema>;
