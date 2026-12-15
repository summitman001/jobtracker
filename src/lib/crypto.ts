import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Gizli değerleri (Gmail refresh token) AES-256-GCM ile şifreler.
 * Saklanan biçim: `v1:<iv>:<tag>:<ciphertext>` (base64url). Sürüm öneki anahtar rotasyonuna yer bırakır.
 * Anahtar: TOKEN_ENCRYPTION_KEY, base64 kodlu 32 bayt. Anahtar ve düz metin hiçbir zaman loglanmaz.
 */

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";

export class CryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CryptoError";
  }
}

function keyBytes(base64Key: string | undefined): Buffer {
  const key = base64Key ? Buffer.from(base64Key, "base64") : undefined;
  if (!key || key.length !== 32) throw new CryptoError("Şifreleme anahtarı eksik veya geçersiz (base64 kodlu 32 bayt olmalı).");
  return key;
}

export function encryptSecret(plain: string, base64Key: string | undefined): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, keyBytes(base64Key), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(":");
}

/** Bozulmuş veri, yanlış anahtar veya bilinmeyen sürümde CryptoError fırlatır (içerik sızdırmaz). */
export function decryptSecret(stored: string, base64Key: string | undefined): string {
  const parts = stored.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) throw new CryptoError("Şifreli veri biçimi tanınmıyor.");
  try {
    const decipher = createDecipheriv(ALGORITHM, keyBytes(base64Key), Buffer.from(parts[1], "base64url"));
    decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8");
  } catch (err) {
    if (err instanceof CryptoError) throw err;
    throw new CryptoError("Şifre çözülemedi (anahtar yanlış veya veri bozulmuş).");
  }
}
