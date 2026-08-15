import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Dashboard } from "@/components/dashboard";

describe("Dashboard", () => {
  it("renders tracked card pricing and source health", () => {
    render(
      <Dashboard
        cards={[
          {
            id: "card_1",
            name: "Charizard ex",
            setName: "Paldean Fates",
            collectorNumber: "091/091",
            rarity: "Special Illustration Rare",
            imageUrl: "https://images.pokemontcg.io/sv4pt5/091_hires.png",
            condition: "Near Mint",
            currentPriceLabel: "$112.35",
            lowPriceLabel: "$101.99",
            trendPercent: 12,
            latestSource: "eBay Browse API",
            snapshots: [
              { label: "Aug 14", price: 109.99 },
              { label: "Aug 15", price: 112.35 },
            ],
          },
        ]}
        summary={{
          trackedCount: 1,
          snapshotCount: 2,
          sourceHealthLabel: "1 enabled / 1 needs credentials",
          lastRefreshLabel: "Aug 15, 2026",
        }}
      />,
    );

    expect(screen.getByText("Market Watch")).toBeInTheDocument();
    expect(screen.getAllByText("Charizard ex").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$112.35").length).toBeGreaterThan(0);
    expect(screen.getByText("1 enabled / 1 needs credentials")).toBeInTheDocument();
  });

  it("wraps each watch card in a keyboard-focusable link to its detail page", () => {
    render(
      <Dashboard
        cards={[
          {
            id: "card_1",
            name: "Charizard ex",
            setName: "Paldean Fates",
            collectorNumber: "091/091",
            rarity: "Special Illustration Rare",
            imageUrl: null,
            condition: "Near Mint",
            currentPriceLabel: "$112.35",
            lowPriceLabel: "$101.99",
            trendPercent: 12,
            latestSource: "eBay Browse API",
            snapshots: [{ label: "Aug 15", price: 112.35 }],
          },
        ]}
        summary={{
          trackedCount: 1,
          snapshotCount: 1,
          sourceHealthLabel: "1 enabled",
          lastRefreshLabel: "Aug 15, 2026",
        }}
      />,
    );

    const detailLink = screen.getByRole("link", {
      name: "View Charizard ex price details",
    });
    expect(detailLink).toHaveAttribute("href", "/cards/card_1");

    // Links are natively keyboard-focusable; verify focus lands on it.
    detailLink.focus();
    expect(detailLink).toHaveFocus();
  });
});
