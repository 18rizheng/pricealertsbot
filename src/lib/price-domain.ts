export type CardIdentityInput = {
  setCode: string;
  collectorNumber: string;
  variant?: string | null;
};

export type PriceSnapshotInput<TCondition extends string = string> = {
  cardId: string;
  sourceId: string;
  condition: TCondition;
  currency: string;
  marketPrice: number;
  lowPrice?: number | null;
  listingCount?: number | null;
  sourceUrl?: string | null;
  fetchedAt?: Date;
};

export type PriceSnapshotCreateInput<TCondition extends string = string> = {
  cardId: string;
  sourceId: string;
  condition: TCondition;
  currency: string;
  marketPriceCents: number;
  lowPriceCents: number | null;
  listingCount: number | null;
  sourceUrl: string | null;
  fetchedAt: Date;
};

export function normalizeCardIdentity(input: CardIdentityInput): string {
  return [
    normalizeKeyPart(input.setCode),
    normalizeKeyPart(input.collectorNumber),
    normalizeKeyPart(input.variant || "standard"),
  ].join(":");
}

export function buildPriceSnapshotInput<TCondition extends string>(
  input: PriceSnapshotInput<TCondition>,
): PriceSnapshotCreateInput<TCondition> {
  return {
    cardId: input.cardId,
    sourceId: input.sourceId,
    condition: input.condition,
    currency: input.currency.trim().toUpperCase(),
    marketPriceCents: toCents(input.marketPrice),
    lowPriceCents:
      input.lowPrice === undefined || input.lowPrice === null
        ? null
        : toCents(input.lowPrice),
    listingCount: input.listingCount ?? null,
    sourceUrl: input.sourceUrl ?? null,
    fetchedAt: input.fetchedAt ?? new Date(),
  };
}

function normalizeKeyPart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\//g, "-")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toCents(price: number): number {
  return Math.round(price * 100);
}
