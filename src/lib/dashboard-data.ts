import type { PriceSourceStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  buildSourceHealth,
  calculateTrendPercent,
  formatCents,
} from "@/lib/dashboard-view";
import type { DashboardCard, DashboardSummary } from "@/components/dashboard";

export async function getDashboardData(): Promise<{
  cards: DashboardCard[];
  summary: DashboardSummary;
}> {
  const [watchedCards, sources, snapshotCount, latestRun] = await Promise.all([
    prisma.watchedCard.findMany({
      include: {
        card: {
          include: {
            snapshots: {
              include: {
                source: true,
              },
              orderBy: {
                fetchedAt: "asc",
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),
    prisma.priceSource.findMany(),
    prisma.priceSnapshot.count(),
    prisma.refreshRun.findFirst({
      orderBy: {
        startedAt: "desc",
      },
    }),
  ]);

  const sourceHealth = buildSourceHealth(
    sources.map((source) => ({
      status: source.status as PriceSourceStatus,
    })),
  );

  return {
    cards: watchedCards.map(mapWatchedCardToDashboardCard),
    summary: {
      trackedCount: watchedCards.length,
      snapshotCount,
      sourceHealthLabel: `${sourceHealth.enabled} enabled / ${sourceHealth.missingCredentials} needs credentials`,
      lastRefreshLabel: latestRun?.finishedAt
        ? latestRun.finishedAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : "No refresh yet",
    },
  };
}

export type DashboardWatchedCardInput = {
  id: string;
  condition: string;
  card: {
    name: string;
    setName: string;
    collectorNumber: string;
    rarity: string | null;
    imageUrl: string | null;
    snapshots: Array<{
      condition: string;
      marketPriceCents: number;
      lowPriceCents: number | null;
      fetchedAt: Date;
      source: {
        displayName: string;
      };
    }>;
  };
};

export function mapWatchedCardToDashboardCard(
  watchedCard: DashboardWatchedCardInput,
): DashboardCard {
  const snapshots = watchedCard.card.snapshots.filter(
    (snapshot) => snapshot.condition === watchedCard.condition,
  );
  const latestSnapshot = snapshots.at(-1);
  const marketHistory = snapshots.map((snapshot) => snapshot.marketPriceCents);

  return {
    id: watchedCard.id,
    name: watchedCard.card.name,
    setName: watchedCard.card.setName,
    collectorNumber: watchedCard.card.collectorNumber,
    rarity: watchedCard.card.rarity,
    imageUrl: watchedCard.card.imageUrl,
    condition: labelize(watchedCard.condition),
    currentPriceLabel: latestSnapshot
      ? formatCents(latestSnapshot.marketPriceCents)
      : "No price",
    lowPriceLabel: latestSnapshot?.lowPriceCents
      ? formatCents(latestSnapshot.lowPriceCents)
      : "No low",
    trendPercent: calculateTrendPercent(marketHistory),
    latestSource: latestSnapshot?.source.displayName ?? "No source",
    snapshots: snapshots.map((snapshot) => ({
      label: snapshot.fetchedAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      price: snapshot.marketPriceCents / 100,
    })),
  };
}

function labelize(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
