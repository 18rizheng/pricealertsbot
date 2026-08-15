import { NextResponse } from "next/server";
import { z } from "zod";

import { CardCondition, CardVariant } from "@/generated/prisma/client";
import {
  checkRateLimit,
  getClientIp,
  isAuthorizedAppRequest,
} from "@/lib/api-security";
import { prisma } from "@/lib/db";

const rateLimitStore = new Map<string, number[]>();

const watchlistRequestSchema = z.object({
  card: z.object({
    externalId: z.string().min(1),
    identityKey: z.string().min(1),
    name: z.string().min(1).max(120),
    setName: z.string().min(1).max(120),
    setCode: z.string().min(1).max(40),
    collectorNumber: z.string().min(1).max(40),
    rarity: z.string().max(120).nullable(),
    imageUrl: z.string().url().nullable(),
    tcgplayerUrl: z.string().url().nullable(),
  }),
  condition: z.enum(CardCondition).optional(),
  variant: z.enum(CardVariant).optional(),
});

export async function POST(request: Request) {
  if (!isAuthorizedAppRequest(request.headers, process.env.PRICEBOT_APP_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rateLimit = checkRateLimit(
    rateLimitStore,
    `watchlist:${getClientIp(request)}`,
    20,
    60_000,
  );

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many watchlist updates." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const parsedBody = watchlistRequestSchema.safeParse(await request.json());

  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid watchlist request." },
      { status: 400 },
    );
  }

  const condition = parsedBody.data.condition ?? CardCondition.near_mint;
  const variant = parsedBody.data.variant ?? CardVariant.standard;
  const card = await prisma.card.upsert({
    where: {
      identityKey: parsedBody.data.card.identityKey,
    },
    update: parsedBody.data.card,
    create: parsedBody.data.card,
  });

  const watchedCard = await prisma.watchedCard.upsert({
    where: {
      cardId_variant_condition: {
        cardId: card.id,
        condition,
        variant,
      },
    },
    update: {},
    create: {
      cardId: card.id,
      condition,
      variant,
    },
  });

  return NextResponse.json({ watchedCard }, { status: 201 });
}
