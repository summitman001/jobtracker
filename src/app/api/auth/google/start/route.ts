import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated } from "@/lib/auth/server";
import { getEnv } from "@/lib/env";
import { createAuthRequest, googleConfigStatus } from "@/lib/gmail/google";
import { BASE_SCOPES, READ_SCOPES } from "@/lib/gmail/types";

export const dynamic = "force-dynamic";
export const OAUTH_COOKIE = "jt_oauth";

/** Google izin ekranına yönlendirir. state + PKCE doğrulayıcısı kısa ömürlü httpOnly çerezde tutulur. */
export async function GET(req: NextRequest) {
  const env = getEnv();
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const settingsUrl = (q: string) => new URL(`/settings?gmail=${q}`, env.APP_URL);
  if (!googleConfigStatus().configured) return NextResponse.redirect(settingsUrl("not_configured"));

  try {
    const state = randomBytes(24).toString("base64url");
    const scopes = req.nextUrl.searchParams.get("read") === "1" ? READ_SCOPES : BASE_SCOPES;
    const { url, codeVerifier } = await createAuthRequest(scopes, state);
    const res = NextResponse.redirect(url);
    res.cookies.set(OAUTH_COOKIE, `${state}.${codeVerifier}`, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.APP_URL.startsWith("https://"),
      path: "/api/auth/google",
      maxAge: 600,
    });
    return res;
  } catch (err) {
    console.error("Google OAuth başlatılamadı", err instanceof Error ? err.name : "hata");
    return NextResponse.redirect(settingsUrl("error"));
  }
}
