import { NextResponse } from "next/server";

import { checkRateLimit, getClientIp } from "@/lib/api-security";
import { runDailyPriceRefresh } from "@/lib/price-refresh";

const rateLimitStore = new Map<string, number[]>();
let refreshInFlight = false;
let lastRefreshStartedAt = 0;
const minimumRefreshIntervalMs = 60 * 60 * 1000;

export async function POST(request: Request) {
  const configuredSecret = process.env.PRICE_REFRESH_SECRET;
  const providedSecret = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!configuredSecret) {
    return NextResponse.json(
      { error: "PRICE_REFRESH_SECRET is not configured." },
      { status: 503 },
    );
  }

  if (providedSecret !== configuredSecret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rateLimit = checkRateLimit(
    rateLimitStore,
    `refresh:${getClientIp(request)}`,
    5,
    60_000,
  );

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many refresh attempts." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  if (refreshInFlight) {
    return NextResponse.json(
      { error: "A price refresh is already running." },
      { status: 409 },
    );
  }

  const now = Date.now();
  const retryAfterMs = lastRefreshStartedAt + minimumRefreshIntervalMs - now;

  if (retryAfterMs > 0) {
    return NextResponse.json(
      { error: "A price refresh ran recently." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(retryAfterMs / 1000)),
        },
      },
    );
  }

  refreshInFlight = true;
  lastRefreshStartedAt = now;

  try {
    const summary = await runDailyPriceRefresh();

    return NextResponse.json(summary);
  } finally {
    refreshInFlight = false;
  }
}
