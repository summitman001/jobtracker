/**
 * Giriş denemesi sınırı. Tek kullanıcılı uygulama olduğu için anahtar tektir (genel kilit).
 * Bellek içidir: sunucu yeniden başlayınca sıfırlanır ve çok süreçli dağıtımda paylaşılmaz.
 */

export type LimiterOptions = { maxFailures: number; windowMs: number; lockMs: number };

export const LOGIN_LIMIT: LimiterOptions = { maxFailures: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 };

type State = { failures: number[]; lockedUntil: number };

export class LoginRateLimiter {
  private state: State = { failures: [], lockedUntil: 0 };

  constructor(private readonly options: LimiterOptions = LOGIN_LIMIT) {}

  /** Kilitliyse kalan süreyi (ms), değilse 0 döndürür. */
  retryAfterMs(now: number = Date.now()): number {
    return Math.max(0, this.state.lockedUntil - now);
  }

  recordFailure(now: number = Date.now()): void {
    const { maxFailures, windowMs, lockMs } = this.options;
    this.state.failures = this.state.failures.filter((t) => now - t < windowMs);
    this.state.failures.push(now);
    if (this.state.failures.length >= maxFailures) {
      this.state.lockedUntil = now + lockMs;
      this.state.failures = [];
    }
  }

  reset(): void {
    this.state = { failures: [], lockedUntil: 0 };
  }
}

const globalForLimiter = globalThis as unknown as { __loginLimiter?: LoginRateLimiter };
export const loginLimiter = (globalForLimiter.__loginLimiter ??= new LoginRateLimiter());
