"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { verifyPassword } from "./password";
import { loginLimiter } from "./rate-limit";
import { endSession, startSession } from "./server";

export type LoginState = { error?: string };

const loginSchema = z.object({
  password: z.string().min(1, "Parola gerekli").max(256, "Parola çok uzun"),
});

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz giriş" };

  const retryAfter = loginLimiter.retryAfterMs();
  if (retryAfter > 0) {
    const minutes = Math.ceil(retryAfter / 60_000);
    return { error: `Çok fazla hatalı deneme. ${minutes} dakika sonra tekrar deneyin.` };
  }

  const ok = await verifyPassword(parsed.data.password, getEnv().AUTH_PASSWORD_HASH);
  if (!ok) {
    loginLimiter.recordFailure();
    return { error: "Parola hatalı." };
  }

  loginLimiter.reset();
  await startSession();
  redirect("/");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
