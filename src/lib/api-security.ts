export type RateLimitResult =
  | {
      allowed: true;
    }
  | {
      allowed: false;
      retryAfterSeconds: number;
    };

export function isAuthorizedAppRequest(
  headers: Headers,
  configuredToken?: string,
): boolean {
  if (!configuredToken) {
    return true;
  }

  return headers.get("x-pricebot-token") === configuredToken;
}

export function checkRateLimit(
  store: Map<string, number[]>,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const windowStart = now - windowMs;
  const hits = (store.get(key) ?? []).filter((hit) => hit > windowStart);

  if (hits.length >= limit) {
    const oldestHit = hits[0] ?? now;

    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldestHit + windowMs - now) / 1000)),
    };
  }

  store.set(key, [...hits, now]);

  return { allowed: true };
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
