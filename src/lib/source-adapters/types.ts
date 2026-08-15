import type { CardCondition } from "@/generated/prisma/client";

export type CatalogCardInput = {
  externalId: string;
  identityKey: string;
  name: string;
  setName: string;
  setCode: string;
  collectorNumber: string;
  rarity: string | null;
  imageUrl: string | null;
  tcgplayerUrl: string | null;
};

export type TrackedCardForPricing = {
  cardId: string;
  name: string;
  setName: string;
  collectorNumber: string;
  condition: CardCondition;
  sourceUrl?: string | null;
};

export type AdapterSnapshot = {
  cardId: string;
  condition: CardCondition;
  currency: string;
  marketPrice: number;
  lowPrice?: number | null;
  listingCount?: number | null;
  sourceUrl?: string | null;
  fetchedAt: Date;
};

export type AdapterResult = {
  status: "success" | "disabled" | "error";
  snapshots: AdapterSnapshot[];
  message?: string;
};
