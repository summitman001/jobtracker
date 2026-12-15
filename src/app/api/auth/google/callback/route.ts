import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated } from "@/lib/auth/server";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { exchangeCode } from "@/lib/gmail/google";
import { GmailError } from "@/lib/gmail/types";
import { connectGmail } from "@/modules/settings";

export const dynamic = "force-dynamic";
const OAUTH_COOKIE = "jt_oauth";

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Google dönüşü: state'i doğrular, kodu token'a çevirir, refresh token'ı şifreli saklar. */
export async function GET(req: NextRequest) {
  const env = getEnv();
  const done = (q: string) => {
    const res = NextResponse.redirect(new URL(`/settings?gmail=${q}`, env.APP_URL));
    res.cookies.set(OAUTH_COOKIE, "", { path: "/api/auth/google", maxAge: 0 }); // tek kullanımlık
    return res;
  };
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  if (params.get("error")) return done("denied");

  const cookie = req.cookies.get(OAUTH_COOKIE)?.value ?? "";
  const dot = cookie.indexOf(".");
  const expectedState = dot > 0 ? cookie.slice(0, dot) : "";
  const verifier = dot > 0 ? cookie.slice(dot + 1) : "";
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!expectedState || !verifier || !code || !safeEqual(state, expectedState)) return done("invalid_state");

  try {
    const result = await exchangeCode(code, verifier);
    await connectGmail(result);
    return done("connected");
  } catch (err) {
    if (err instanceof AppError) return done("no_send_scope");
    console.error("Google OAuth tamamlanamadı", err instanceof GmailError ? err.message : "hata");
    return done("error");
  }
}
