import { NextResponse } from "next/server";

import {
  checkRateLimit,
  getClientIp,
  isAuthorizedAppRequest,
} from "@/lib/api-security";
import { searchPokemonCatalog } from "@/lib/source-adapters/pokemon-catalog";

const rateLimitStore = new Map<string, number[]>();
const searchQuerySchema = /^[\p{L}\p{N}\s:'&.,/#-]+$/u;

export async function GET(request: Request) {
  if (!isAuthorizedAppRequest(request.headers, process.env.PRICEBOT_APP_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rateLimit = checkRateLimit(
    rateLimitStore,
    `cards:${getClientIp(request)}`,
    30,
    60_000,
  );

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many card searches." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";

  if (!query.trim()) {
    return NextResponse.json({ cards: [] });
  }

  if (query.length > 80 || !searchQuerySchema.test(query)) {
    return NextResponse.json(
      { error: "Search query is too long or contains unsupported characters." },
      { status: 400 },
    );
  }

  const catalogCards = await searchPokemonCatalog(query, {
    apiKey: process.env.POKEMON_TCG_API_KEY,
  });

  return NextResponse.json({ cards: catalogCards });
}
