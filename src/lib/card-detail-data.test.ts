import { beforeEach, describe, expect, it, vi } from "vitest";

const findUniqueMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: { watchedCard: { findUnique: findUniqueMock } },
}));

import {
  buildCardDetailSeries,
  getCardDetailData,
  humanizeCondition,
  type CardDetailSnapshotInput,
} from "@/lib/card-detail-data";

function snapshot(
  overrides: Partial<CardDetailSnapshotInput> & { id: string },
): CardDetailSnapshotInput {
  return {
    sourceName: "TCGplayer",
    marketPriceCents: 1000,
    lowPriceCents: null,
    fetchedAt: new Date(Date.UTC(2026, 7, 12)),
    ...overrides,
  };
}

describe("buildCardDetailSeries", () => {
  it("merges multiple sources by UTC date and fills gaps with null", () => {
    const series = buildCardDetailSeries([
      snapshot({
        id: "tcg-1",
        sourceName: "TCGplayer",
        marketPriceCents: 1000,
        fetchedAt: new Date(Date.UTC(2026, 7, 10, 15)),
      }),
      snapshot({
        id: "cm-1",
        sourceName: "Cardmarket",
        marketPriceCents: 1150,
        fetchedAt: new Date(Date.UTC(2026, 7, 11, 9)),
      }),
      snapshot({
        id: "tcg-2",
        sourceName: "TCGplayer",
        marketPriceCents: 1400,
        fetchedAt: new Date(Date.UTC(2026, 7, 12, 4)),
      }),
    ]);

    expect(series.sources).toEqual(["TCGplayer", "Cardmarket"]);
    expect(series.chartPoints).toEqual([
      {
        isoDate: "2026-08-10",
        dateLabel: "Aug 10",
        values: { TCGplayer: 10, Cardmarket: null },
      },
      {
        isoDate: "2026-08-11",
        dateLabel: "Aug 11",
        values: { TCGplayer: null, Cardmarket: 11.5 },
      },
      {
        isoDate: "2026-08-12",
        dateLabel: "Aug 12",
        values: { TCGplayer: 14, Cardmarket: null },
      },
    ]);
  });

  it("keeps the latest snapshot when a source has several on one date", () => {
    const series = buildCardDetailSeries([
      snapshot({
        id: "late",
        marketPriceCents: 1200,
        fetchedAt: new Date(Date.UTC(2026, 7, 12, 20)),
      }),
      snapshot({
        id: "early",
        marketPriceCents: 1000,
        fetchedAt: new Date(Date.UTC(2026, 7, 12, 3)),
      }),
    ]);

    expect(series.chartPoints).toEqual([
      {
        isoDate: "2026-08-12",
        dateLabel: "Aug 12",
        values: { TCGplayer: 12 },
      },
    ]);
  });

  it("formats snapshot rows with currency, low price, and date labels", () => {
    const series = buildCardDetailSeries([
      snapshot({
        id: "with-low",
        marketPriceCents: 1400,
        lowPriceCents: 999,
        fetchedAt: new Date(Date.UTC(2026, 7, 12)),
      }),
      snapshot({
        id: "no-low",
        marketPriceCents: 1000,
        lowPriceCents: null,
        fetchedAt: new Date(Date.UTC(2026, 7, 10)),
      }),
    ]);

    expect(series.snapshotRows).toEqual([
      {
        id: "with-low",
        sourceName: "TCGplayer",
        marketPriceLabel: "$14.00",
        lowPriceLabel: "$9.99",
        fetchedAtLabel: "Aug 12, 2026",
      },
      {
        id: "no-low",
        sourceName: "TCGplayer",
        marketPriceLabel: "$10.00",
        lowPriceLabel: "No low",
        fetchedAtLabel: "Aug 10, 2026",
      },
    ]);
  });

  it("orders snapshot rows most recent first and caps them at 50", () => {
    const snapshots = Array.from({ length: 55 }, (_, index) =>
      snapshot({
        id: `snap-${index}`,
        fetchedAt: new Date(Date.UTC(2026, 0, 1) + index * 86_400_000),
      }),
    );

    const series = buildCardDetailSeries(snapshots);

    expect(series.snapshotRows).toHaveLength(50);
    expect(series.snapshotRows[0].id).toBe("snap-54");
    expect(series.snapshotRows[49].id).toBe("snap-5");
  });

  it("returns empty series for no snapshots", () => {
    expect(buildCardDetailSeries([])).toEqual({
      sources: [],
      chartPoints: [],
      snapshotRows: [],
    });
  });
});

describe("getCardDetailData", () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
  });

  function dbSnapshot(overrides: {
    id: string;
    condition: string;
    marketPriceCents: number;
    fetchedAt: Date;
  }) {
    return {
      lowPriceCents: null,
      source: { displayName: "TCGplayer" },
      ...overrides,
    };
  }

  function dbWatchedCard(snapshots: ReturnType<typeof dbSnapshot>[]) {
    return {
      id: "watch1",
      condition: "near_mint",
      variant: "normal",
      alertBelowCents: 5000,
      alertAboveCents: null,
      card: {
        name: "Charizard ex",
        setName: "Paldean Fates",
        setCode: "PAF",
        collectorNumber: "091/091",
        rarity: "Special Illustration Rare",
        imageUrl: null,
        tcgplayerUrl: null,
        snapshots,
      },
    };
  }

  it("returns null when the watched card does not exist", async () => {
    findUniqueMock.mockResolvedValue(null);

    expect(await getCardDetailData("missing1")).toBeNull();
    expect(findUniqueMock).toHaveBeenCalledOnce();
    expect(findUniqueMock.mock.calls[0][0].where).toEqual({ id: "missing1" });
  });

  it("only uses snapshots matching the watched condition", async () => {
    findUniqueMock.mockResolvedValue(
      dbWatchedCard([
        dbSnapshot({
          id: "nm-old",
          condition: "near_mint",
          marketPriceCents: 1000,
          fetchedAt: new Date(Date.UTC(2026, 7, 10)),
        }),
        dbSnapshot({
          id: "damaged-1",
          condition: "damaged",
          marketPriceCents: 100,
          fetchedAt: new Date(Date.UTC(2026, 7, 11)),
        }),
        dbSnapshot({
          id: "nm-new",
          condition: "near_mint",
          marketPriceCents: 2000,
          fetchedAt: new Date(Date.UTC(2026, 7, 12)),
        }),
      ]),
    );

    const data = await getCardDetailData("watch1");

    expect(data).not.toBeNull();
    expect(data!.snapshotRows.map((row) => row.id)).toEqual([
      "nm-new",
      "nm-old",
    ]);
    expect(data!.chartPoints.map((point) => point.isoDate)).toEqual([
      "2026-08-10",
      "2026-08-12",
    ]);
    expect(data!.latestPriceLabel).toBe("$20.00");
    expect(data!.trendPercent).toBe(100);
    expect(data!.conditionLabel).toBe("Near Mint");
  });

  it("reports no price and null trend when no snapshots match", async () => {
    findUniqueMock.mockResolvedValue(
      dbWatchedCard([
        dbSnapshot({
          id: "damaged-1",
          condition: "damaged",
          marketPriceCents: 100,
          fetchedAt: new Date(Date.UTC(2026, 7, 11)),
        }),
      ]),
    );

    const data = await getCardDetailData("watch1");

    expect(data).not.toBeNull();
    expect(data!.snapshotRows).toEqual([]);
    expect(data!.chartPoints).toEqual([]);
    expect(data!.latestPriceLabel).toBe("No price");
    expect(data!.trendPercent).toBeNull();
  });
});

describe("humanizeCondition", () => {
  it("turns enum values into title-cased labels", () => {
    expect(humanizeCondition("near_mint")).toBe("Near Mint");
    expect(humanizeCondition("lightly_played")).toBe("Lightly Played");
    expect(humanizeCondition("damaged")).toBe("Damaged");
  });
});
