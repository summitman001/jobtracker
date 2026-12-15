import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  AUTH_PASSWORD_HASH: "scrypt:16384:8:1:c2FsdHNhbHRzYWx0:aGFzaGhhc2hoYXNo",
  SESSION_SECRET: "x".repeat(32),
};

function issuesOf(source: Record<string, string | undefined>): string[] {
  try {
    parseEnv(source);
  } catch (err) {
    expect(err).toBeInstanceOf(EnvError);
    return (err as EnvError).issues;
  }
  throw new Error("Hata bekleniyordu");
}

describe("parseEnv", () => {
  it("geçerli girdiyi kabul eder ve varsayılanları doldurur", () => {
    const env = parseEnv(valid);
    expect(env.APP_URL).toBe("http://localhost:3000");
    expect(env.STORAGE_DRIVER).toBe("local");
    expect(env.STORAGE_LOCAL_DIR).toBe("./storage");
    expect(env.CV_MAX_BYTES).toBe(5 * 1024 * 1024);
    expect(env.TOKEN_ENCRYPTION_KEY).toBeUndefined();
  });

  it("boş string'i tanımsız sayar (.env'de KEY= bırakılan satırlar)", () => {
    const env = parseEnv({ ...valid, APP_URL: "", CV_MAX_BYTES: "", TOKEN_ENCRYPTION_KEY: "" });
    expect(env.APP_URL).toBe("http://localhost:3000");
    expect(env.CV_MAX_BYTES).toBe(5 * 1024 * 1024);
  });

  it("eksik zorunlu değişkenleri ada göre bildirir", () => {
    const issues = issuesOf({});
    expect(issues.some((i) => i.startsWith("DATABASE_URL"))).toBe(true);
    expect(issues.some((i) => i.startsWith("AUTH_PASSWORD_HASH"))).toBe(true);
    expect(issues.some((i) => i.startsWith("SESSION_SECRET"))).toBe(true);
  });

  it("kısa SESSION_SECRET'ı reddeder", () => {
    expect(issuesOf({ ...valid, SESSION_SECRET: "kisa" })[0]).toMatch(/^SESSION_SECRET/);
  });

  it("postgres olmayan DATABASE_URL'i reddeder", () => {
    expect(issuesOf({ ...valid, DATABASE_URL: "mysql://x" })[0]).toMatch(/^DATABASE_URL/);
  });

  it("biçimi bozuk parola özetini reddeder", () => {
    expect(issuesOf({ ...valid, AUTH_PASSWORD_HASH: "duz-metin-parola" })[0]).toMatch(/^AUTH_PASSWORD_HASH/);
  });

  it("geçersiz CV_MAX_BYTES değerlerini reddeder", () => {
    expect(issuesOf({ ...valid, CV_MAX_BYTES: "abc" })[0]).toMatch(/^CV_MAX_BYTES/);
    expect(issuesOf({ ...valid, CV_MAX_BYTES: "10" })[0]).toMatch(/^CV_MAX_BYTES/);
  });

  it("TOKEN_ENCRYPTION_KEY verilmişse 32 bayt olmalı", () => {
    const key = Buffer.alloc(32, 1).toString("base64");
    expect(parseEnv({ ...valid, TOKEN_ENCRYPTION_KEY: key }).TOKEN_ENCRYPTION_KEY).toBe(key);
    expect(issuesOf({ ...valid, TOKEN_ENCRYPTION_KEY: "kisa" })[0]).toMatch(/^TOKEN_ENCRYPTION_KEY/);
  });

  it("Google değişkenleri ya hep birlikte ya hiç verilir", () => {
    expect(issuesOf({ ...valid, GOOGLE_CLIENT_ID: "id" })[0]).toMatch(/GOOGLE_CLIENT_ID/);
    const all = {
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
      GOOGLE_REDIRECT_URI: "http://localhost:3000/api/auth/google/callback",
    };
    expect(parseEnv({ ...valid, ...all }).GOOGLE_CLIENT_ID).toBe("id");
  });

  it("hata mesajı gizli değerleri içermez", () => {
    const secret = "cok-gizli-ama-gecersiz";
    try {
      parseEnv({ ...valid, AUTH_PASSWORD_HASH: secret });
    } catch (err) {
      expect((err as Error).message).not.toContain(secret);
    }
  });
});
