import "server-only";
import { google } from "googleapis";
import { getEnv } from "@/lib/env";
import { buildRawMessage, toBase64Url } from "./mime";
import { GmailError, type GmailClient, type OutgoingMessage, type SentMessage, type ThreadMessage } from "./types";

const REQUEST_TIMEOUT_MS = 30_000;

/** Gerçek Google bağlantısı için gerekli ayarlar tam mı? (Ayarlar sayfası bunu dürüstçe gösterir.) */
export function googleConfigStatus(): { configured: boolean; missing: string[] } {
  const env = getEnv();
  const missing = (["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "TOKEN_ENCRYPTION_KEY"] as const).filter((k) => !env[k]);
  return { configured: missing.length === 0, missing };
}

function oauthClient() {
  const env = getEnv();
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_REDIRECT_URI) {
    throw new GmailError("Google OAuth ayarları (.env) eksik.", true);
  }
  return new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_REDIRECT_URI);
}

type GoogleErrorLike = { code?: number | string; status?: number; response?: { status?: number; data?: { error?: string } }; message?: string };

/** Google hatasını GmailError'a çevirir. 4xx/geçersiz token = kesin başarısız; ağ/5xx/zaman aşımı = belirsiz. */
export function mapGoogleError(err: unknown): GmailError {
  if (err instanceof GmailError) return err;
  const e = (err ?? {}) as GoogleErrorLike;
  const status = e.response?.status ?? e.status ?? (typeof e.code === "number" ? e.code : undefined);
  const text = `${e.response?.data?.error ?? ""} ${e.message ?? ""}`;
  if (/invalid_grant/i.test(text) || status === 401) return new GmailError("Gmail yetkisi geçersiz veya süresi dolmuş. Gmail'i yeniden bağlayın.", true, true);
  if (typeof status === "number" && status >= 400 && status < 500) return new GmailError(`Gmail isteği reddetti (HTTP ${status}).`, true);
  return new GmailError("Gmail'e ulaşılamadı veya yanıt alınamadı.", false);
}

export async function createAuthRequest(scopes: readonly string[], state: string) {
  const client = oauthClient();
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [...scopes],
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256" as never,
    include_granted_scopes: false,
  });
  return { url, codeVerifier };
}

/** Yetkilendirme kodunu token'a çevirir; hesabın doğrulanmış e-postasını id_token'dan okur. */
export async function exchangeCode(code: string, codeVerifier: string) {
  const client = oauthClient();
  try {
    const { tokens } = await client.getToken({ code, codeVerifier });
    if (!tokens.refresh_token) throw new GmailError("Google yenileme anahtarı vermedi. Erişimi kaldırıp yeniden bağlayın.", true);
    if (!tokens.id_token) throw new GmailError("Hesap kimliği alınamadı.", true);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: getEnv().GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload?.email || payload.email_verified !== true) throw new GmailError("Hesabın e-posta adresi doğrulanamadı.", true);
    return { refreshToken: tokens.refresh_token, scopes: (tokens.scope ?? "").split(" ").filter(Boolean), email: payload.email.toLowerCase() };
  } catch (err) {
    throw mapGoogleError(err);
  }
}

/** Google tarafında erişimi iptal eder. Başarısızlık bağlantıyı kesmeyi engellemez (çağıran karar verir). */
export async function revokeRefreshToken(refreshToken: string): Promise<void> {
  await oauthClient().revokeToken(refreshToken);
}

function headerValue(headers: { name?: string | null; value?: string | null }[] | undefined, name: string): string {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function addressOf(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

export function createGmailClient(refreshToken: string): GmailClient {
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: refreshToken });
  const gmail = google.gmail({ version: "v1", auth });
  return {
    async send(message: OutgoingMessage): Promise<SentMessage> {
      // MIME oluşturma hatası ağdan önce olur: kesin gönderilmedi.
      let raw: string;
      try {
        raw = toBase64Url(await buildRawMessage(message));
      } catch (err) {
        throw new GmailError(err instanceof Error ? err.message : "İleti oluşturulamadı.", true);
      }
      try {
        const res = await gmail.users.messages.send({ userId: "me", requestBody: { raw } }, { timeout: REQUEST_TIMEOUT_MS });
        if (!res.data.id || !res.data.threadId) throw new GmailError("Gmail beklenmeyen yanıt verdi.", false);
        return { id: res.data.id, threadId: res.data.threadId };
      } catch (err) {
        throw mapGoogleError(err);
      }
    },
    async listThreadMessages(threadId: string): Promise<ThreadMessage[]> {
      try {
        const res = await gmail.users.threads.get(
          { userId: "me", id: threadId, format: "metadata", metadataHeaders: ["From", "Subject"] },
          { timeout: REQUEST_TIMEOUT_MS },
        );
        return (res.data.messages ?? []).flatMap((m) =>
          m.id
            ? [
                {
                  id: m.id,
                  threadId,
                  from: addressOf(headerValue(m.payload?.headers, "From")),
                  subject: headerValue(m.payload?.headers, "Subject"),
                  snippet: m.snippet ?? "",
                  receivedAt: new Date(Number(m.internalDate ?? Date.now())),
                },
              ]
            : [],
        );
      } catch (err) {
        throw mapGoogleError(err);
      }
    },
  };
}
