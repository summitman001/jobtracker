import { z } from "zod";

/** Boş string'i "tanımsız" sayar; .env'de `KEY=` bırakılan değişkenler için. */
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());

const envSchema = z
  .object({
    DATABASE_URL: z
      .string({ error: "zorunlu" })
      .regex(/^postgres(ql)?:\/\//, "postgresql:// ile başlayan bir bağlantı adresi olmalı"),
    APP_URL: z.preprocess(
      emptyToUndefined,
      z.url({ error: "geçerli bir URL olmalı (örn. http://localhost:3000)" }).default("http://localhost:3000"),
    ),
    AUTH_PASSWORD_HASH: z
      .string({ error: "zorunlu" })
      .regex(
        /^scrypt:\d+:\d+:\d+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/,
        "geçersiz biçim; `npm run auth:hash` ile üretilmiş değeri olduğu gibi yapıştırın",
      ),
    SESSION_SECRET: z
      .string({ error: "zorunlu" })
      .min(32, "en az 32 karakter olmalı (örn. `openssl rand -base64 48`)"),
    STORAGE_DRIVER: z.preprocess(emptyToUndefined, z.enum(["local"]).default("local")),
    STORAGE_LOCAL_DIR: z.preprocess(emptyToUndefined, z.string().min(1).default("./storage")),
    CV_MAX_BYTES: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ error: "sayı olmalı" })
        .int()
        .min(1024, "en az 1024 bayt olmalı")
        .max(25 * 1024 * 1024, "en fazla 25 MB olabilir")
        .default(5 * 1024 * 1024),
    ),
    // Aşama 8'de (Gmail) zorunlu hale gelecek; şimdilik yalnızca verilmişse doğrulanır.
    TOKEN_ENCRYPTION_KEY: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => Buffer.from(v, "base64").length === 32, "base64 kodlu 32 bayt olmalı")
        .optional(),
    ),
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    GOOGLE_REDIRECT_URI: z.preprocess(emptyToUndefined, z.url().optional()),
  })
  .refine(
    (v) => {
      const set = [v.GOOGLE_CLIENT_ID, v.GOOGLE_CLIENT_SECRET, v.GOOGLE_REDIRECT_URI].filter(Boolean).length;
      return set === 0 || set === 3;
    },
    {
      path: ["GOOGLE_CLIENT_ID"],
      error: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET ve GOOGLE_REDIRECT_URI birlikte verilmeli",
    },
  );

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  constructor(public readonly issues: string[]) {
    super(
      [
        "Ortam değişkenleri geçersiz veya eksik:",
        ...issues.map((i) => `  - ${i}`),
        "",
        "Çözüm: .env.example dosyasını .env olarak kopyalayıp değerleri doldurun.",
      ].join("\n"),
    );
    this.name = "EnvError";
  }
}

/** Saf doğrulama; test edilebilir. Hata mesajları değer içermez (gizli bilgi sızmaz). */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const issues = result.error.issues.map((issue) => {
    const key = issue.path.join(".") || "(genel)";
    return `${key}: ${issue.message}`;
  });
  throw new EnvError(issues);
}

let cached: Env | undefined;

/** Doğrulanmış ortam değişkenleri. İlk çağrıda doğrular, sonra önbellekten döner. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
