export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

interface BucketEntry {
  timestamps: number[];
}

class InMemorySlidingWindowRateLimiter implements RateLimiter {
  private buckets = new Map<string, BucketEntry>();
  private lastCleanup = Date.now();

  async check(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (now - this.lastCleanup > 60_000) {
      for (const [k, entry] of this.buckets.entries()) {
        const recent = entry.timestamps.filter((t) => t > cutoff);
        if (recent.length === 0) this.buckets.delete(k);
        else entry.timestamps = recent;
      }
      this.lastCleanup = now;
    }

    const entry = this.buckets.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

    if (entry.timestamps.length >= limit) {
      const oldest = entry.timestamps[0] ?? now;
      return {
        allowed: false,
        remaining: 0,
        resetAt: oldest + windowMs,
      };
    }

    entry.timestamps.push(now);
    this.buckets.set(key, entry);

    return {
      allowed: true,
      remaining: Math.max(0, limit - entry.timestamps.length),
      resetAt: now + windowMs,
    };
  }
}

const defaultLimiter = new InMemorySlidingWindowRateLimiter();

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  return defaultLimiter.check(key, limit, windowMs);
}
