/**
 * Şablon motoru: saf, bağımlılıksız (tarayıcıda önizleme, sunucuda gönderim aynı kodu kullanır).
 * Yalnızca düz metin üretir; HTML yorumlanmaz. Tek geçişte çalışır: değişken değerlerinin içindeki
 * `{{...}}` yeniden işlenmez. Bilinmeyen veya değeri boş değişken sessizce boş bırakılmaz, hata verir.
 */

export const TEMPLATE_VARIABLES = {
  company: "Şirket adı",
  position: "Pozisyon",
  contactName: "İletişim kişisi adı",
  senderName: "Gönderen adı (sizin adınız)",
} as const;

export type TemplateVariable = keyof typeof TEMPLATE_VARIABLES;
export const TEMPLATE_VARIABLE_NAMES = Object.keys(TEMPLATE_VARIABLES) as TemplateVariable[];
export type TemplateValues = Partial<Record<TemplateVariable, string | null | undefined>>;

const PLACEHOLDER = /\{\{([^{}]*)\}\}/g;

export class TemplateError extends Error {
  constructor(
    message: string,
    readonly kind: "syntax" | "unknown" | "missing",
    readonly names: string[] = [],
  ) {
    super(message);
    this.name = "TemplateError";
  }
}

function isVariable(name: string): name is TemplateVariable {
  return Object.hasOwn(TEMPLATE_VARIABLES, name);
}

/** Metindeki yer tutucuları döndürür (tekrarsız, sırayla). Sözdizimi bozuksa TemplateError fırlatır. */
export function extractVariables(text: string): TemplateVariable[] {
  const used: TemplateVariable[] = [];
  const unknown: string[] = [];
  for (const match of text.matchAll(PLACEHOLDER)) {
    const name = match[1].trim();
    if (isVariable(name)) {
      if (!used.includes(name)) used.push(name);
    } else if (!unknown.includes(name)) {
      unknown.push(name);
    }
  }
  if (unknown.length > 0) {
    const list = unknown.map((n) => `{{${n}}}`).join(", ");
    throw new TemplateError(`Bilinmeyen yer tutucu: ${list}. Kullanılabilir: ${TEMPLATE_VARIABLE_NAMES.map((n) => `{{${n}}}`).join(", ")}`, "unknown", unknown);
  }
  if (/\{\{\{|\}\}\}/.test(text) || /\{\{|\}\}/.test(text.replace(PLACEHOLDER, ""))) {
    throw new TemplateError("Yer tutucu sözdizimi bozuk: kapanmamış veya fazla {{ }} var.", "syntax");
  }
  return used;
}

/** Şablonu doldurur. Kullanılan değişkenlerden biri eksik/boşsa TemplateError("missing") fırlatır. */
export function renderText(text: string, values: TemplateValues): string {
  const used = extractVariables(text);
  const missing = used.filter((n) => !values[n]?.trim());
  if (missing.length > 0) {
    throw new TemplateError(`Şu değişkenlerin değeri eksik: ${missing.map((n) => TEMPLATE_VARIABLES[n]).join(", ")}`, "missing", missing);
  }
  return text.replace(PLACEHOLDER, (_all, raw: string) => (values[raw.trim() as TemplateVariable] as string).trim());
}

/** Konu tek satır olmalı: değerlerdeki satır sonları boşluğa çevrilir (e-posta başlığı enjeksiyonunu önler). */
export function renderSubject(subject: string, values: TemplateValues): string {
  const safe: TemplateValues = {};
  for (const n of TEMPLATE_VARIABLE_NAMES) safe[n] = values[n]?.replace(/[\r\n\u2028\u2029]+/g, " ");
  return renderText(subject, safe).replace(/\s+/g, " ").trim();
}

/** Konu ve gövdeyi birlikte doldurur. Eksik değişkenler iki metin için birlikte raporlanır; hata varsa hiçbir şey döndürülmez. */
export function renderTemplate(template: { subject: string; body: string }, values: TemplateValues) {
  const used = [...new Set([...extractVariables(template.subject), ...extractVariables(template.body)])];
  const missing = used.filter((n) => !values[n]?.trim());
  if (missing.length > 0) {
    throw new TemplateError(`Şu değişkenlerin değeri eksik: ${missing.map((n) => TEMPLATE_VARIABLES[n]).join(", ")}`, "missing", missing);
  }
  return { subject: renderSubject(template.subject, values), body: renderText(template.body, values) };
}
