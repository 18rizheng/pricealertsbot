import { NextResponse } from "next/server";
import { z } from "zod";

import {
  checkRateLimit,
  getClientIp,
  isAuthorizedAppRequest,
} from "@/lib/api-security";
import { prisma } from "@/lib/db";

const rateLimitStore = new Map<string, number[]>();

const watchedCardIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+$/i);

const MAX_ALERT_CENTS = 100_000_000;

const alertPatchSchema = z
  .object({
    alertBelowCents: z
      .number()
      .int()
      .min(0)
      .max(MAX_ALERT_CENTS)
      .nullable()
      .optional(),
    alertAboveCents: z
      .number()
      .int()
      .min(0)
      .max(MAX_ALERT_CENTS)
      .nullable()
      .optional(),
  })
  .refine(
    (body) => "alertBelowCents" in body || "alertAboveCents" in body,
    "At least one alert threshold must be provided.",
  );

type RouteContext = { params: Promise<{ id: string }> };

function guardRequest(request: Request): NextResponse | null {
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

  return null;
}

export async function DELETE(request: Request, context: RouteContext) {
  const guardResponse = guardRequest(request);

  if (guardResponse) {
    return guardResponse;
  }

  const parsedId = watchedCardIdSchema.safeParse((await context.params).id);

  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid watched card id." },
      { status: 400 },
    );
  }

  // Delete only the WatchedCard row so Card and PriceSnapshot history survives.
  const { count } = await prisma.watchedCard.deleteMany({
    where: { id: parsedId.data },
  });

  if (count === 0) {
    return NextResponse.json(
      { error: "Watched card not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, context: RouteContext) {
  const guardResponse = guardRequest(request);

  if (guardResponse) {
    return guardResponse;
  }

  const parsedId = watchedCardIdSchema.safeParse((await context.params).id);

  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid watched card id." },
      { status: 400 },
    );
  }

  const parsedBody = alertPatchSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid alert update request." },
      { status: 400 },
    );
  }

  const { count } = await prisma.watchedCard.updateMany({
    where: { id: parsedId.data },
    data: parsedBody.data,
  });

  if (count === 0) {
    return NextResponse.json(
      { error: "Watched card not found." },
      { status: 404 },
    );
  }

  const watchedCard = await prisma.watchedCard.findUnique({
    where: { id: parsedId.data },
    select: { id: true, alertBelowCents: true, alertAboveCents: true },
  });

  if (!watchedCard) {
    return NextResponse.json(
      { error: "Watched card not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ watchedCard });
}
