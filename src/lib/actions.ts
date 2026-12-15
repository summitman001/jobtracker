import "server-only";
import { ZodError } from "zod";
import { AppError } from "@/lib/errors";
import { isAuthenticated } from "@/lib/auth/server";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

/**
 * Her Server Action bunun içinde çalışır: oturum denetimi → iş mantığı → standart sonuç.
 * Server Action'lar herkese açık POST uç noktası gibi davrandığından oturum denetimi atlanamaz.
 * Beklenmeyen hatalar günlüğe yazılır, kullanıcıya genel mesaj döner (iç ayrıntı sızmaz).
 */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  if (!(await isAuthenticated())) return { ok: false, error: "Oturum süresi doldu. Lütfen yeniden giriş yapın." };
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of err.issues) {
        const key = issue.path.join(".");
        if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
      }
      return { ok: false, error: "Girdiğiniz bilgileri kontrol edin.", fieldErrors };
    }
    if (err instanceof AppError) return { ok: false, error: err.message, code: err.code };
    console.error("Beklenmeyen action hatası:", err instanceof Error ? err.name : "bilinmiyor");
    return { ok: false, error: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin." };
  }
}
