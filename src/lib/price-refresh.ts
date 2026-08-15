import {
  PriceSourceKind,
  PriceSourceStatus,
  RefreshRunStatus,
  type CardCondition,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { buildPriceSnapshotInput } from "@/lib/price-domain";
import { createEbayAdapter } from "@/lib/source-adapters/ebay";
import { createTcgplayerAdapter } from "@/lib/source-adapters/tcgplayer";
import type {
  AdapterResult,
  TrackedCardForPricing,
} from "@/lib/source-adapters/types";

export type RefreshRunSummary = {
  status: "success" | "partial" | "failed";
  snapshotsSaved: number;
  failures: number;
  message: string;
};

type SourceRefreshSummary = Pick<
  RefreshRunSummary,
  "status" | "snapshotsSaved" | "failures"
>;

export const DEFAULT_PRICE_SOURCES = [
  {
    name: "ebay",
    displayName: "eBay Browse API",
    kind: PriceSourceKind.marketplace,
    status: PriceSourceStatus.missing_credentials,
    configHint: "Set EBAY_CLIENT_ID and EBAY_CLIENT_SECRET for official API access.",
  },
  {
    name: "tcgplayer",
    displayName: "TCGplayer-Compatible Provider",
    kind: PriceSourceKind.marketplace,
    status: PriceSourceStatus.disabled,
    configHint: "Enable only with approved API access or a permissioned provider.",
  },
] as const;

export type RefreshSource = {
  name: string;
  status: string;
};

export function selectRunnableSources<TSource extends RefreshSource>(
  sources: TSource[],
): TSource[] {
  return sources.filter((source) => source.status !== PriceSourceStatus.disabled);
}

export function summarizeRefreshRuns(
  runs: SourceRefreshSummary[],
): RefreshRunSummary {
  const snapshotsSaved = runs.reduce(
    (total, run) => total + run.snapshotsSaved,
    0,
  );
  const failures = runs.reduce((total, run) => total + run.failures, 0);
  const status = getRefreshStatus(runs);
  const issueLabel = failures === 1 ? "source issue" : "source issues";

  return {
    status,
    snapshotsSaved,
    failures,
    message:
      failures > 0
        ? `Saved ${snapshotsSaved} price snapshots with ${failures} ${issueLabel}.`
        : `Saved ${snapshotsSaved} price snapshots.`,
  };
}

function getRefreshStatus(
  runs: SourceRefreshSummary[],
): RefreshRunSummary["status"] {
  if (runs.length === 0 || runs.every((run) => run.status === "failed")) {
    return "failed";
  }

  if (runs.some((run) => run.status !== "success")) {
    return "partial";
  }

  return "success";
}

export async function runDailyPriceRefresh(): Promise<RefreshRunSummary> {
  await ensureDefaultPriceSources();

  const [watchedCards, sources] = await Promise.all([
    prisma.watchedCard.findMany({
      include: {
        card: true,
      },
    }),
    prisma.priceSource.findMany({
      where: {
        name: {
          in: ["ebay", "tcgplayer"],
        },
      },
    }),
  ]);

  const trackedCards: TrackedCardForPricing[] = watchedCards.map(
    (watchedCard) => ({
      cardId: watchedCard.cardId,
      name: watchedCard.card.name,
      setName: watchedCard.card.setName,
      collectorNumber: watchedCard.card.collectorNumber,
      condition: watchedCard.condition as CardCondition,
      sourceUrl: watchedCard.card.tcgplayerUrl,
    }),
  );

  const runSummaries: SourceRefreshSummary[] = [];

  for (const source of selectRunnableSources(sources)) {
    const refreshRun = await prisma.refreshRun.create({
      data: {
        sourceId: source.id,
      },
    });

    try {
      const adapterResult = await fetchSourceSnapshots(source.name, trackedCards);

      if (adapterResult.status === "disabled") {
        await prisma.refreshRun.update({
          where: {
            id: refreshRun.id,
          },
          data: {
            status: RefreshRunStatus.partial,
            finishedAt: new Date(),
            failures: 1,
            message: adapterResult.message,
          },
        });

        runSummaries.push({
          status: "partial" as const,
          snapshotsSaved: 0,
          failures: 1,
        });
        continue;
      }

      for (const snapshot of adapterResult.snapshots) {
        await prisma.priceSnapshot.create({
          data: buildPriceSnapshotInput({
            ...snapshot,
            sourceId: source.id,
          }),
        });
      }

      await prisma.priceSource.update({
        where: {
          id: source.id,
        },
        data: {
          status: PriceSourceStatus.enabled,
          lastSuccessAt: new Date(),
          lastFailure: null,
          lastFailureAt: null,
        },
      });

      await prisma.refreshRun.update({
        where: {
          id: refreshRun.id,
        },
        data: {
          status: RefreshRunStatus.success,
          finishedAt: new Date(),
          cardsChecked: trackedCards.length,
          snapshotsSaved: adapterResult.snapshots.length,
        },
      });

      runSummaries.push({
        status: "success" as const,
        snapshotsSaved: adapterResult.snapshots.length,
        failures: 0,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown refresh failure.";

      await Promise.all([
        prisma.priceSource.update({
          where: {
            id: source.id,
          },
          data: {
            status: PriceSourceStatus.error,
            lastFailure: message,
            lastFailureAt: new Date(),
          },
        }),
        prisma.refreshRun.update({
          where: {
            id: refreshRun.id,
          },
          data: {
            status: RefreshRunStatus.failed,
            finishedAt: new Date(),
            cardsChecked: trackedCards.length,
            failures: 1,
            message,
          },
        }),
      ]);

      runSummaries.push({
        status: "failed" as const,
        snapshotsSaved: 0,
        failures: 1,
      });
    }
  }

  return summarizeRefreshRuns(runSummaries);
}

async function ensureDefaultPriceSources() {
  await Promise.all(
    DEFAULT_PRICE_SOURCES.map((source) =>
      prisma.priceSource.upsert({
        where: {
          name: source.name,
        },
        update: {
          displayName: source.displayName,
          kind: source.kind,
          configHint: source.configHint,
        },
        create: source,
      }),
    ),
  );
}

async function fetchSourceSnapshots(
  sourceName: string,
  trackedCards: TrackedCardForPricing[],
): Promise<AdapterResult> {
  switch (sourceName) {
    case "ebay":
      return createEbayAdapter({
        clientId: process.env.EBAY_CLIENT_ID,
        clientSecret: process.env.EBAY_CLIENT_SECRET,
        marketplaceId: process.env.EBAY_MARKETPLACE_ID,
      }).fetchPriceSnapshots(trackedCards);
    case "tcgplayer":
      return createTcgplayerAdapter({
        provider:
          process.env.TCGPLAYER_PROVIDER === "permissioned"
            ? "permissioned"
            : "disabled",
        apiBaseUrl: process.env.TCGPLAYER_API_BASE_URL,
        apiKey: process.env.TCGPLAYER_API_KEY,
      }).fetchPriceSnapshots(trackedCards);
    default:
      return {
        status: "disabled",
        snapshots: [],
        message: `${sourceName} does not have a configured adapter.`,
      };
  }
}
