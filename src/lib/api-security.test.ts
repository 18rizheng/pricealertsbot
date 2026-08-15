import { describe, expect, it } from "vitest";

import { checkRateLimit, isAuthorizedAppRequest } from "@/lib/api-security";

describe("isAuthorizedAppRequest", () => {
  it("allows requests when no app token is configured", () => {
    expect(isAuthorizedAppRequest(new Headers(), undefined)).toBe(true);
  });

  it("requires the configured app token when present", () => {
    const headers = new Headers({ "x-pricebot-token": "secret" });

    expect(isAuthorizedAppRequest(headers, "secret")).toBe(true);
    expect(isAuthorizedAppRequest(headers, "other")).toBe(false);
  });
});

describe("checkRateLimit", () => {
  it("blocks requests over the configured window limit", () => {
    const store = new Map<string, number[]>();

    expect(checkRateLimit(store, "cards:127.0.0.1", 2, 1000, 1000).allowed).toBe(
      true,
    );
    expect(checkRateLimit(store, "cards:127.0.0.1", 2, 1000, 1100).allowed).toBe(
      true,
    );
    expect(checkRateLimit(store, "cards:127.0.0.1", 2, 1000, 1200)).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    });
  });
});
