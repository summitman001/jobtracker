import { describe, expect, it } from "vitest";
import { LoginRateLimiter } from "./rate-limit";

const options = { maxFailures: 3, windowMs: 1000, lockMs: 5000 };

describe("LoginRateLimiter", () => {
  it("sınıra ulaşınca kilitler ve süre dolunca açar", () => {
    const l = new LoginRateLimiter(options);
    l.recordFailure(0);
    l.recordFailure(10);
    expect(l.retryAfterMs(20)).toBe(0);
    l.recordFailure(20);
    expect(l.retryAfterMs(100)).toBe(4920);
    expect(l.retryAfterMs(5021)).toBe(0);
  });

  it("pencere dışındaki eski hataları saymaz", () => {
    const l = new LoginRateLimiter(options);
    l.recordFailure(0);
    l.recordFailure(10);
    l.recordFailure(2000);
    expect(l.retryAfterMs(2001)).toBe(0);
  });

  it("başarılı girişte sıfırlanır", () => {
    const l = new LoginRateLimiter(options);
    l.recordFailure(0);
    l.recordFailure(1);
    l.reset();
    l.recordFailure(2);
    expect(l.retryAfterMs(3)).toBe(0);
  });
});
