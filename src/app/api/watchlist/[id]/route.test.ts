import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  watchedCard: {
    deleteMany: vi.fn(),
    updateMany: vi.fn(),
    findUnique: vi.fn(),
  },
  card: {
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
  priceSnapshot: {
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

vi.mock("@/lib/db", () => ({ prisma: prismaMock }));

import { DELETE, PATCH } from "@/app/api/watchlist/[id]/route";

const APP_TOKEN = "test-app-token";

// Unique IP per request so tests never trip the shared 20/60s rate limiter,
// except in the dedicated rate-limit test which reuses one IP on purpose.
let ipCounter = 0;

function appRequest(options: {
  method: "DELETE" | "PATCH";
  token?: string | null;
  ip?: string;
  body?: string;
}): Request {
  ipCounter += 1;

  const headers = new Headers({
    "x-forwarded-for":
      options.ip ?? `10.${Math.floor(ipCounter / 200)}.0.${ipCounter % 200}`,
  });

  if (options.token !== null) {
    headers.set("x-pricebot-token", options.token ?? APP_TOKEN);
  }

  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }

  return new Request("http://localhost/api/watchlist/watch1", {
    method: options.method,
    headers,
    body: options.body,
  });
}

function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.stubEnv("PRICEBOT_APP_TOKEN", APP_TOKEN);
  prismaMock.watchedCard.deleteMany.mockReset();
  prismaMock.watchedCard.updateMany.mockReset();
  prismaMock.watchedCard.findUnique.mockReset();
  prismaMock.card.delete.mockReset();
  prismaMock.card.deleteMany.mockReset();
  prismaMock.priceSnapshot.delete.mockReset();
  prismaMock.priceSnapshot.deleteMany.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("DELETE /api/watchlist/[id]", () => {
  it("returns 401 when the app token header is missing", async () => {
    const response = await DELETE(
      appRequest({ method: "DELETE", token: null }),
      routeContext("watch1"),
    );

    expect(response.status).toBe(401);
    expect(prismaMock.watchedCard.deleteMany).not.toHaveBeenCalled();
  });

  it("returns 401 when the app token header is wrong", async () => {
    const response = await DELETE(
      appRequest({ method: "DELETE", token: "wrong-token" }),
      routeContext("watch1"),
    );

    expect(response.status).toBe(401);
    expect(prismaMock.watchedCard.deleteMany).not.toHaveBeenCalled();
  });

  it("returns 400 for a malformed watched card id", async () => {
    const response = await DELETE(
      appRequest({ method: "DELETE" }),
      routeContext("not a valid id!"),
    );

    expect(response.status).toBe(400);
    expect(prismaMock.watchedCard.deleteMany).not.toHaveBeenCalled();
  });

  it("returns 404 when no watched card matches the id", async () => {
    prismaMock.watchedCard.deleteMany.mockResolvedValue({ count: 0 });

    const response = await DELETE(
      appRequest({ method: "DELETE" }),
      routeContext("missing1"),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Watched card not found." });
  });

  it("deletes only the WatchedCard leaf and returns ok", async () => {
    prismaMock.watchedCard.deleteMany.mockResolvedValue({ count: 1 });

    const response = await DELETE(
      appRequest({ method: "DELETE" }),
      routeContext("watch1"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(prismaMock.watchedCard.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: "watch1" },
    });

    // Card and PriceSnapshot history must survive the unwatch.
    expect(prismaMock.card.delete).not.toHaveBeenCalled();
    expect(prismaMock.card.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.priceSnapshot.delete).not.toHaveBeenCalled();
    expect(prismaMock.priceSnapshot.deleteMany).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After once an IP exceeds 20 requests", async () => {
    prismaMock.watchedCard.deleteMany.mockResolvedValue({ count: 1 });

    let lastResponse: Response | null = null;

    for (let attempt = 0; attempt < 21; attempt += 1) {
      lastResponse = await DELETE(
        appRequest({ method: "DELETE", ip: "192.168.77.77" }),
        routeContext("watch1"),
      );
    }

    expect(lastResponse?.status).toBe(429);
    expect(Number(lastResponse?.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("PATCH /api/watchlist/[id]", () => {
  function patchRequest(body: string, token?: string | null) {
    return appRequest({ method: "PATCH", body, token });
  }

  it("returns 401 when the app token header is missing", async () => {
    const response = await PATCH(
      patchRequest(JSON.stringify({ alertBelowCents: 100 }), null),
      routeContext("watch1"),
    );

    expect(response.status).toBe(401);
    expect(prismaMock.watchedCard.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ["non-integer threshold", { alertBelowCents: 10.5 }],
    ["negative threshold", { alertBelowCents: -1 }],
    ["threshold above 100_000_000", { alertAboveCents: 100_000_001 }],
    ["string threshold", { alertAboveCents: "1000" }],
    ["empty body object", {}],
  ])("returns 400 for %s", async (_label, body) => {
    const response = await PATCH(
      patchRequest(JSON.stringify(body)),
      routeContext("watch1"),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid alert update request.",
    });
    expect(prismaMock.watchedCard.updateMany).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await PATCH(
      patchRequest("{not valid json"),
      routeContext("watch1"),
    );

    expect(response.status).toBe(400);
    expect(prismaMock.watchedCard.updateMany).not.toHaveBeenCalled();
  });

  it("returns 404 when no watched card matches the id", async () => {
    prismaMock.watchedCard.updateMany.mockResolvedValue({ count: 0 });

    const response = await PATCH(
      patchRequest(JSON.stringify({ alertBelowCents: 1000 })),
      routeContext("missing1"),
    );

    expect(response.status).toBe(404);
    expect(prismaMock.watchedCard.findUnique).not.toHaveBeenCalled();
  });

  it("updates a threshold and returns the refreshed watched card", async () => {
    prismaMock.watchedCard.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.watchedCard.findUnique.mockResolvedValue({
      id: "watch1",
      alertBelowCents: 5000,
      alertAboveCents: null,
    });

    const response = await PATCH(
      patchRequest(JSON.stringify({ alertBelowCents: 5000 })),
      routeContext("watch1"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      watchedCard: { id: "watch1", alertBelowCents: 5000, alertAboveCents: null },
    });
    // Only the provided key is written; the other threshold is untouched.
    expect(prismaMock.watchedCard.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: "watch1" },
      data: { alertBelowCents: 5000 },
    });
  });

  it("clears a threshold when null is provided", async () => {
    prismaMock.watchedCard.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.watchedCard.findUnique.mockResolvedValue({
      id: "watch1",
      alertBelowCents: null,
      alertAboveCents: 20000,
    });

    const response = await PATCH(
      patchRequest(JSON.stringify({ alertBelowCents: null })),
      routeContext("watch1"),
    );

    expect(response.status).toBe(200);
    expect(prismaMock.watchedCard.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: "watch1" },
      data: { alertBelowCents: null },
    });
  });

  it("accepts boundary values 0 and 100_000_000", async () => {
    prismaMock.watchedCard.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.watchedCard.findUnique.mockResolvedValue({
      id: "watch1",
      alertBelowCents: 0,
      alertAboveCents: 100_000_000,
    });

    const response = await PATCH(
      patchRequest(
        JSON.stringify({ alertBelowCents: 0, alertAboveCents: 100_000_000 }),
      ),
      routeContext("watch1"),
    );

    expect(response.status).toBe(200);
    expect(prismaMock.watchedCard.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: "watch1" },
      data: { alertBelowCents: 0, alertAboveCents: 100_000_000 },
    });
  });
});
