import { describe, expect, it } from "vitest";

import { mapWatchedCardToDashboardCard } from "@/lib/dashboard-data";

describe("mapWatchedCardToDashboardCard", () => {
  it("uses only snapshots that match the watched card condition", () => {
    const dashboardCard = mapWatchedCardToDashboardCard({
      id: "watch_1",
      condition: "damaged",
      card: {
        name: "Charizard ex",
        setName: "Paldean Fates",
        collectorNumber: "091/091",
        rarity: "Special Illustration Rare",
        imageUrl: "https://images.pokemontcg.io/sv4pt5/091_hires.png",
        snapshots: [
          {
            condition: "near_mint",
            marketPriceCents: 12000,
            lowPriceCents: 11000,
            fetchedAt: new Date("2026-08-15T12:00:00Z"),
            source: { displayName: "eBay Browse API" },
          },
          {
            condition: "damaged",
            marketPriceCents: 4500,
            lowPriceCents: 3900,
            fetchedAt: new Date("2026-08-14T12:00:00Z"),
            source: { displayName: "eBay Browse API" },
          },
        ],
      },
    });

    expect(dashboardCard.currentPriceLabel).toBe("$45.00");
    expect(dashboardCard.lowPriceLabel).toBe("$39.00");
    expect(dashboardCard.condition).toBe("Damaged");
  });
});
