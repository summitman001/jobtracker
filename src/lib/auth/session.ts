/**
 * İmzalı oturum belirteci. Yalnızca Web Crypto kullanır; hem proxy hem Node tarafında çalışır.
 * Biçim: base64url(JSON payload) + "." + base64url(HMAC-SHA256)
 */

export const SESSION_COOKIE = "jt_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 gün (VARSAYIM)

type SessionPayload = { v: 1; iat: number; exp: number };

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  try {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function importKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

export async function createSessionToken(
  secret: string,
  now: number = Date.now(),
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS,
): Promise<string> {
  const payload: SessionPayload = { v: 1, iat: now, exp: now + maxAgeSeconds * 1000 };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importKey(secret, "sign");
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(body)));
  return `${body}.${toBase64Url(sig)}`;
}

/** Geçerliyse true. İmza, biçim veya süre hatalıysa false; asla hata fırlatmaz. */
export async function verifySessionToken(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [body, sig] = parts;
  const sigBytes = fromBase64Url(sig);
  if (!sigBytes) return false;
  try {
    const key = await importKey(secret, "verify");
    // subtle.verify imzayı sabit zamanlı karşılaştırır.
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(body));
    if (!ok) return false;
    const bodyBytes = fromBase64Url(body);
    if (!bodyBytes) return false;
    const payload = JSON.parse(new TextDecoder().decode(bodyBytes)) as Partial<SessionPayload>;
    return payload.v === 1 && typeof payload.exp === "number" && typeof payload.iat === "number" && payload.exp > now && payload.iat <= now + 60_000;
  } catch {
    return false;
  }
}
