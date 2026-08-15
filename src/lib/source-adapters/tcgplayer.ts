import { z } from "zod";

import { CardCondition } from "@/generated/prisma/client";
import type {
  AdapterSnapshot,
  AdapterResult,
  TrackedCardForPricing,
} from "@/lib/source-adapters/types";

export type TcgplayerConfig = {
  provider: "disabled" | "permissioned";
  apiBaseUrl?: string;
  apiKey?: string;
  fetcher?: typeof fetch;
};

export function createTcgplayerAdapter(config: TcgplayerConfig) {
  return {
    async fetchPriceSnapshots(
      cards: TrackedCardForPricing[],
    ): Promise<AdapterResult> {
      if (
        config.provider !== "permissioned" ||
        !config.apiBaseUrl ||
        !config.apiKey
      ) {
        return {
          status: "disabled",
          snapshots: [],
          message:
            "TCGplayer provider is disabled until approved access is configured.",
        };
      }

      const fetcher = config.fetcher ?? fetch;
      const response = await fetcher(new URL("/prices", config.apiBaseUrl), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cards: cards.map((card) => ({
            cardId: card.cardId,
            name: card.name,
            setName: card.setName,
            collectorNumber: card.collectorNumber,
            condition: card.condition,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error(
          `Permissioned TCGplayer provider failed with ${response.status}`,
        );
      }

      const requestedCardIds = new Set(cards.map((card) => card.cardId));
      const payload = parseTcgProviderResult(
        await response.json(),
        requestedCardIds,
      );

      return {
        status: "success",
        snapshots: payload.snapshots,
      };
    },
  };
}

export function parseTcgProviderResult(
  payload: unknown,
  requestedCardIds: Set<string>,
): { snapshots: AdapterSnapshot[] } {
  const parsed = tcgProviderResultSchema.parse(payload);

  return {
    snapshots: parsed.snapshots.map((snapshot) => {
      if (!requestedCardIds.has(snapshot.cardId)) {
        throw new Error("TCG provider returned an unrequested card.");
      }

      return {
        ...snapshot,
        fetchedAt: new Date(snapshot.fetchedAt),
      };
    }),
  };
}

const tcgProviderResultSchema = z.object({
  snapshots: z.array(
    z.object({
      cardId: z.string().min(1),
      condition: z.enum(CardCondition),
      currency: z.string().regex(/^[A-Z]{3}$/),
      marketPrice: z.number().positive().finite().max(Number.MAX_SAFE_INTEGER),
      lowPrice: z
        .number()
        .positive()
        .finite()
        .max(Number.MAX_SAFE_INTEGER)
        .nullable()
        .optional(),
      listingCount: z.number().int().nonnegative().safe().nullable().optional(),
      sourceUrl: z
        .string()
        .url()
        .refine((url) => new URL(url).protocol === "https:")
        .nullable()
        .optional(),
      fetchedAt: z.string().datetime(),
    }),
  ),
});
