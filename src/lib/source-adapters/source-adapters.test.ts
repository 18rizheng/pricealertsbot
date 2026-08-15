import { describe, expect, it } from "vitest";

import { buildEbayBrowseRequest } from "@/lib/source-adapters/ebay";
import { mapPokemonCatalogCard } from "@/lib/source-adapters/pokemon-catalog";
import {
  createTcgplayerAdapter,
  parseTcgProviderResult,
} from "@/lib/source-adapters/tcgplayer";

describe("mapPokemonCatalogCard", () => {
  it("normalizes catalog cards into database-ready card fields", () => {
    expect(
      mapPokemonCatalogCard({
        id: "sv4pt5-091",
        name: "Charizard ex",
        number: "091",
        rarity: "Special Illustration Rare",
        set: {
          name: "Paldean Fates",
          series: "Scarlet & Violet",
          printedTotal: 91,
          ptcgoCode: "PAF",
        },
        images: {
          small: "https://images.pokemontcg.io/sv4pt5/091.png",
          large: "https://images.pokemontcg.io/sv4pt5/091_hires.png",
        },
        tcgplayer: {
          url: "https://tcgplayer.example/charizard",
        },
      }),
    ).toEqual({
      externalId: "sv4pt5-091",
      identityKey: "paf:091-091:standard",
      name: "Charizard ex",
      setName: "Paldean Fates",
      setCode: "PAF",
      collectorNumber: "091/091",
      rarity: "Special Illustration Rare",
      imageUrl: "https://images.pokemontcg.io/sv4pt5/091_hires.png",
      tcgplayerUrl: "https://tcgplayer.example/charizard",
    });
  });
});

describe("buildEbayBrowseRequest", () => {
  it("builds a compliant official Browse API search request", () => {
    const request = buildEbayBrowseRequest({
      name: "Charizard ex",
      setName: "Paldean Fates",
      collectorNumber: "091/091",
      condition: "near_mint",
      marketplaceId: "EBAY_US",
    });

    expect(request.url.toString()).toContain(
      "https://api.ebay.com/buy/browse/v1/item_summary/search",
    );
    expect(request.url.searchParams.get("q")).toBe(
      "Pokemon Charizard ex Paldean Fates 091/091 near mint",
    );
    expect(request.headers["X-EBAY-C-MARKETPLACE-ID"]).toBe("EBAY_US");
  });
});

describe("createTcgplayerAdapter", () => {
  it("is disabled until an approved provider is configured", async () => {
    const adapter = createTcgplayerAdapter({
      provider: "disabled",
      apiBaseUrl: "",
      apiKey: "",
    });

    await expect(adapter.fetchPriceSnapshots([])).resolves.toEqual({
      status: "disabled",
      snapshots: [],
      message: "TCGplayer provider is disabled until approved access is configured.",
    });
  });
});

describe("parseTcgProviderResult", () => {
  it("rejects snapshots for cards that were not requested", () => {
    expect(() =>
      parseTcgProviderResult(
        {
          snapshots: [
            {
              cardId: "unexpected",
              condition: "near_mint",
              currency: "USD",
              marketPrice: 12.5,
              lowPrice: 10,
              listingCount: 3,
              sourceUrl: "https://provider.example/card",
              fetchedAt: "2026-08-15T12:00:00Z",
            },
          ],
        },
        new Set(["card_1"]),
      ),
    ).toThrow("unrequested card");
  });
});
