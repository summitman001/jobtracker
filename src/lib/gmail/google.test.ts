import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ GOOGLE_CLIENT_ID: "cid.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "SECRET-VALUE", GOOGLE_REDIRECT_URI: "http://localhost:3000/api/auth/google/callback", TOKEN_ENCRYPTION_KEY: "k" }),
}));

const { mapGoogleError, createAuthRequest, googleConfigStatus } = await import("./google");
const { BASE_SCOPES, READ_SCOPES } = await import("./types");

describe("mapGoogleError", () => {
  it("invalid_grant ve 401 yeniden bağlanma gerektirir ve kesin başarısızdır", () => {
    for (const err of [{ response: { data: { error: "invalid_grant" } } }, { message: "invalid_grant: Token has been expired" }, { response: { status: 401 } }]) {
      const m = mapGoogleError(err);
      expect(m).toMatchObject({ definite: true, needsReauth: true });
    }
  });
  it("diğer 4xx kesin başarısızdır, yeniden bağlanma istemez", () => {
    for (const status of [400, 403, 404, 429]) expect(mapGoogleError({ response: { status } })).toMatchObject({ definite: true, needsReauth: false });
    expect(mapGoogleError({ code: 403 })).toMatchObject({ definite: true });
  });
  it("5xx, ağ hatası ve bilinmeyenler belirsizdir (gönderilmiş olabilir)", () => {
    for (const err of [{ response: { status: 500 } }, { response: { status: 503 } }, new Error("ETIMEDOUT"), { code: "ECONNRESET" }, null, undefined]) {
      expect(mapGoogleError(err)).toMatchObject({ definite: false, needsReauth: false });
    }
  });
  it("hata mesajı ham Google yanıtını/token'ı içermez", () => {
    const m = mapGoogleError({ response: { status: 400, data: { error: "x" } }, message: "ya29.SECRET-TOKEN" });
    expect(m.message).not.toContain("SECRET");
  });
});

describe("createAuthRequest", () => {
  it("state, PKCE (S256), çevrimdışı erişim ve yalnızca istenen kapsamları içerir; gizli anahtarı sızdırmaz", async () => {
    const { url, codeVerifier } = await createAuthRequest(BASE_SCOPES, "state-123");
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("state")).toBe("state-123");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("code_challenge")).toBeTruthy();
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("prompt")).toBe("consent");
    expect(u.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/auth/google/callback");
    expect(u.searchParams.get("scope")?.split(" ").sort()).toEqual([...BASE_SCOPES].sort());
    expect(url).not.toContain("SECRET-VALUE");
    expect(codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(u.searchParams.get("code_challenge")).not.toBe(codeVerifier);
  });
  it("okuma kapsamı yalnızca istenince eklenir", async () => {
    const base = new URL((await createAuthRequest(BASE_SCOPES, "s")).url).searchParams.get("scope") ?? "";
    const read = new URL((await createAuthRequest(READ_SCOPES, "s")).url).searchParams.get("scope") ?? "";
    expect(base).not.toContain("gmail.readonly");
    expect(read).toContain("gmail.readonly");
  });
  it("yapılandırma durumu eksikleri söyler", () => {
    expect(googleConfigStatus()).toEqual({ configured: true, missing: [] });
  });
});
