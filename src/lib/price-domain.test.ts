import { describe, expect, it } from "vitest";

import {
  buildPriceSnapshotInput,
  normalizeCardIdentity,
} from "@/lib/price-domain";

describe("normalizeCardIdentity", () => {
  it("creates a stable key from set code, collector number, and variant", () => {
    expect(
      normalizeCardIdentity({
        setCode: " SvI ",
        collectorNumber: " 001/198 ",
        variant: " Reverse Holo ",
      }),
    ).toBe("svi:001-198:reverse-holo");
  });

  it("uses standard as the default variant", () => {
    expect(
      normalizeCardIdentity({
        setCode: "PAF",
        collectorNumber: "091",
      }),
    ).toBe("paf:091:standard");
  });
});

describe("buildPriceSnapshotInput", () => {
  it("rounds prices to cents and preserves source context", () => {
    expect(
      buildPriceSnapshotInput({
        cardId: "card_123",
        sourceId: "source_ebay",
        condition: "near_mint",
        currency: "usd",
        marketPrice: 12.349,
        lowPrice: 10,
        listingCount: 8,
        sourceUrl: "https://example.com/listing",
        fetchedAt: new Date("2026-08-15T12:00:00Z"),
      }),
    ).toEqual({
      cardId: "card_123",
      sourceId: "source_ebay",
      condition: "near_mint",
      currency: "USD",
      marketPriceCents: 1235,
      lowPriceCents: 1000,
      listingCount: 8,
      sourceUrl: "https://example.com/listing",
      fetchedAt: new Date("2026-08-15T12:00:00Z"),
    });
  });
});
