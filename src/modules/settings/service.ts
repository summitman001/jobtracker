import "server-only";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createGmailClient, revokeRefreshToken } from "@/lib/gmail/google";
import { GMAIL_READ_SCOPE, GMAIL_SEND_SCOPE, type GmailClient } from "@/lib/gmail/types";
import type { ProfileData } from "./schema";

/** Gerçek Google çağrıları test için değiştirilebilir. */
export type GmailDeps = {
  createClient: (refreshToken: string) => GmailClient;
  revoke: (refreshToken: string) => Promise<void>;
};
export const defaultGmailDeps: GmailDeps = { createClient: createGmailClient, revoke: revokeRefreshToken };

const ID = "singleton";

/** Tekil ayar kaydı. Seed çalışmamış olsa da uygulama çalışsın diye yoksa oluşturur. */
export async function getSettings() {
  return getDb().userSettings.upsert({ where: { id: ID }, create: { id: ID }, update: {} });
}

export type GmailStatus = {
  connected: boolean;
  address: string | null;
  needsReauth: boolean;
  canReadReplies: boolean;
  connectedAt: Date | null;
};

export async function getGmailStatus(): Promise<GmailStatus> {
  const s = await getSettings();
  const scopes = (s.gmailScopes ?? "").split(" ");
  return {
    connected: Boolean(s.gmailRefreshTokenEnc && s.gmailAddress),
    address: s.gmailAddress,
    needsReauth: s.gmailNeedsReauth,
    canReadReplies: scopes.includes(GMAIL_READ_SCOPE),
    connectedAt: s.gmailConnectedAt,
  };
}

export async function updateProfile(data: ProfileData) {
  return getDb().userSettings.upsert({
    where: { id: ID },
    create: { id: ID, displayName: data.displayName, dailySendLimit: data.dailySendLimit },
    update: { displayName: data.displayName, dailySendLimit: data.dailySendLimit },
  });
}

/** OAuth sonrası: refresh token şifrelenerek saklanır; access token hiç saklanmaz. */
export async function connectGmail(input: { refreshToken: string; scopes: string[]; email: string }, now = new Date()) {
  if (!input.scopes.includes(GMAIL_SEND_SCOPE)) {
    throw new AppError("Gmail gönderme izni verilmedi. Bağlanırken “e-posta gönder” iznini işaretleyin.", "VALIDATION");
  }
  const enc = encryptSecret(input.refreshToken, getEnv().TOKEN_ENCRYPTION_KEY);
  const data = { gmailAddress: input.email, gmailRefreshTokenEnc: enc, gmailScopes: input.scopes.join(" "), gmailConnectedAt: now, gmailNeedsReauth: false };
  await getDb().userSettings.upsert({ where: { id: ID }, create: { id: ID, ...data }, update: data });
}

/**
 * Bağlantıyı keser: Google'da iptal (başarısız olsa bile yerel veri silinir) ve veritabanından temizleme.
 * `revoked` false ise kullanıcıya Google hesap izinlerinden elle kaldırması söylenir.
 */
export async function disconnectGmail(deps: Pick<GmailDeps, "revoke"> = defaultGmailDeps): Promise<{ revoked: boolean }> {
  const s = await getSettings();
  let revoked = false;
  if (s.gmailRefreshTokenEnc) {
    try {
      await deps.revoke(decryptSecret(s.gmailRefreshTokenEnc, getEnv().TOKEN_ENCRYPTION_KEY));
      revoked = true;
    } catch {
      revoked = false;
    }
  }
  await getDb().userSettings.update({
    where: { id: ID },
    data: { gmailAddress: null, gmailRefreshTokenEnc: null, gmailScopes: null, gmailConnectedAt: null, gmailNeedsReauth: false },
  });
  return { revoked };
}

export async function markGmailNeedsReauth() {
  await getDb().userSettings.updateMany({ where: { id: ID }, data: { gmailNeedsReauth: true } });
}

/** Bağlı hesap için Gmail istemcisi ve gönderen adresi. Bağlı değilse veya yeniden bağlanma gerekiyorsa net hata verir. */
export async function getConnectedGmail(deps: Pick<GmailDeps, "createClient"> = defaultGmailDeps) {
  const s = await getSettings();
  if (!s.gmailRefreshTokenEnc || !s.gmailAddress) throw new AppError("Gmail bağlı değil. Ayarlar sayfasından bağlayın.", "VALIDATION");
  if (s.gmailNeedsReauth) throw new AppError("Gmail yetkisi geçersiz. Ayarlar sayfasından yeniden bağlayın.", "VALIDATION");
  const token = decryptSecret(s.gmailRefreshTokenEnc, getEnv().TOKEN_ENCRYPTION_KEY);
  return { client: deps.createClient(token), address: s.gmailAddress, settings: s };
}
