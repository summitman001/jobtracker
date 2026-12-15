/** Sunucu başlarken ortam değişkenlerini doğrular; eksik/hatalıysa açıklayıcı hata ile durur. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("@/lib/env");
    getEnv();
  }
}
