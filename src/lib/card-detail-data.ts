import type {
  CardDetailChartPoint,
  CardDetailData,
  CardDetailSnapshotRow,
} from "@/lib/card-detail-contract";
import { calculateTrendPercent, formatCents } from "@/lib/dashboard-view";
import { prisma } from "@/lib/db";

export type CardDetailSnapshotInput = {
  id: string;
  sourceName: string;
  marketPriceCents: number;
  lowPriceCents: number | null;
  fetchedAt: Date;
};

const chartDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const rowDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function humanizeCondition(condition: string): string {
  return condition
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function buildCardDetailSeries(snapshots: CardDetailSnapshotInput[]): {
  sources: string[];
  chartPoints: CardDetailChartPoint[];
  snapshotRows: CardDetailSnapshotRow[];
} {
  const sources: string[] = [];

  for (const snapshot of snapshots) {
    if (!sources.includes(snapshot.sourceName)) {
      sources.push(snapshot.sourceName);
    }
  }

  const latestPerDateAndSource = new Map<
    string,
    Map<string, CardDetailSnapshotInput>
  >();

  for (const snapshot of snapshots) {
    const isoDate = snapshot.fetchedAt.toISOString().slice(0, 10);
    const bySource = latestPerDateAndSource.get(isoDate) ?? new Map();
    const current = bySource.get(snapshot.sourceName);

    if (!current || snapshot.fetchedAt > current.fetchedAt) {
      bySource.set(snapshot.sourceName, snapshot);
    }

    latestPerDateAndSource.set(isoDate, bySource);
  }

  const chartPoints = [...latestPerDateAndSource.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([isoDate, bySource]) => ({
      isoDate,
      dateLabel: chartDateFormatter.format(new Date(`${isoDate}T00:00:00Z`)),
      values: Object.fromEntries(
        sources.map((sourceName) => [
          sourceName,
          bySource.has(sourceName)
            ? bySource.get(sourceName)!.marketPriceCents / 100
            : null,
        ]),
      ),
    }));

  const snapshotRows = [...snapshots]
    .sort((a, b) => b.fetchedAt.getTime() - a.fetchedAt.getTime())
    .slice(0, 50)
    .map((snapshot) => ({
      id: snapshot.id,
      sourceName: snapshot.sourceName,
      marketPriceLabel: formatCents(snapshot.marketPriceCents),
      lowPriceLabel:
        snapshot.lowPriceCents === null
          ? "No low"
          : formatCents(snapshot.lowPriceCents),
      fetchedAtLabel: rowDateFormatter.format(snapshot.fetchedAt),
    }));

  return { sources, chartPoints, snapshotRows };
}

export async function getCardDetailData(
  watchedCardId: string,
): Promise<CardDetailData | null> {
  const watchedCard = await prisma.watchedCard.findUnique({
    where: { id: watchedCardId },
    include: {
      card: {
        include: {
          snapshots: {
            include: { source: true },
            orderBy: { fetchedAt: "asc" },
          },
        },
      },
    },
  });

  if (!watchedCard) {
    return null;
  }

  const conditionSnapshots = watchedCard.card.snapshots
    .filter((snapshot) => snapshot.condition === watchedCard.condition)
    .map((snapshot) => ({
      id: snapshot.id,
      sourceName: snapshot.source.displayName,
      marketPriceCents: snapshot.marketPriceCents,
      lowPriceCents: snapshot.lowPriceCents,
      fetchedAt: snapshot.fetchedAt,
    }));

  const { sources, chartPoints, snapshotRows } =
    buildCardDetailSeries(conditionSnapshots);

  const latestSnapshot = conditionSnapshots[conditionSnapshots.length - 1];

  return {
    watchedCardId: watchedCard.id,
    condition: watchedCard.condition,
    variant: watchedCard.variant,
    conditionLabel: humanizeCondition(watchedCard.condition),
    alertBelowCents: watchedCard.alertBelowCents,
    alertAboveCents: watchedCard.alertAboveCents,
    card: {
      name: watchedCard.card.name,
      setName: watchedCard.card.setName,
      setCode: watchedCard.card.setCode,
      collectorNumber: watchedCard.card.collectorNumber,
      rarity: watchedCard.card.rarity,
      imageUrl: watchedCard.card.imageUrl,
      tcgplayerUrl: watchedCard.card.tcgplayerUrl,
    },
    sources,
    chartPoints,
    snapshotRows,
    latestPriceLabel: latestSnapshot
      ? formatCents(latestSnapshot.marketPriceCents)
      : "No price",
    trendPercent: latestSnapshot
      ? calculateTrendPercent(
          conditionSnapshots.map((snapshot) => snapshot.marketPriceCents),
        )
      : null,
  };
}
