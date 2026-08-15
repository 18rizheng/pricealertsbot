import type { CardCondition, CardVariant } from "@/generated/prisma/client";

/**
 * Shared contract between the backend data layer (`src/lib/card-detail-data.ts`)
 * and the frontend card detail view (`src/components/card-detail.tsx`).
 * Defined by the orchestrator; do not change shapes without updating both sides.
 */

export type CardDetailChartPoint = {
  /** ISO date (YYYY-MM-DD), ascending order. */
  isoDate: string;
  /** Short display label, e.g. "Aug 12". */
  dateLabel: string;
  /** Source display name -> market price in dollars, null when that source has no snapshot for the date. */
  values: Record<string, number | null>;
};

export type CardDetailSnapshotRow = {
  id: string;
  sourceName: string;
  marketPriceLabel: string;
  lowPriceLabel: string;
  fetchedAtLabel: string;
};

export type CardDetailData = {
  watchedCardId: string;
  condition: CardCondition;
  variant: CardVariant;
  conditionLabel: string;
  alertBelowCents: number | null;
  alertAboveCents: number | null;
  card: {
    name: string;
    setName: string;
    setCode: string;
    collectorNumber: string;
    rarity: string | null;
    imageUrl: string | null;
    tcgplayerUrl: string | null;
  };
  /** Source display names present in the chart, in stable render order. */
  sources: string[];
  /** Merged multi-source series, ascending by isoDate. */
  chartPoints: CardDetailChartPoint[];
  /** Most recent first, capped at 50 rows. */
  snapshotRows: CardDetailSnapshotRow[];
  latestPriceLabel: string;
  trendPercent: number | null;
};
