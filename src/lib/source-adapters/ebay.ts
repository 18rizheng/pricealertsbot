import type { CardCondition } from "@/generated/prisma/client";
import type {
  AdapterSnapshot,
  AdapterResult,
  TrackedCardForPricing,
} from "@/lib/source-adapters/types";

export type EbayConfig = {
  clientId?: string;
  clientSecret?: string;
  marketplaceId?: string;
  fetcher?: typeof fetch;
};

export function buildEbayBrowseRequest(input: {
  name: string;
  setName: string;
  collectorNumber: string;
  condition: CardCondition | string;
  marketplaceId?: string;
  accessToken?: string;
}): {
  url: URL;
  headers: Record<string, string>;
} {
  const url = new URL("https://api.ebay.com/buy/browse/v1/item_summary/search");
  const queryTerms = [
    "Pokemon",
    input.name,
    input.setName,
    input.collectorNumber,
    labelize(input.condition),
  ];

  url.searchParams.set("q", queryTerms.join(" "));
  url.searchParams.set("limit", "20");
  url.searchParams.set("filter", "buyingOptions:{FIXED_PRICE|AUCTION}");

  return {
    url,
    headers: {
      "X-EBAY-C-MARKETPLACE-ID": input.marketplaceId ?? "EBAY_US",
      ...(input.accessToken
        ? { Authorization: `Bearer ${input.accessToken}` }
        : {}),
    },
  };
}

export function createEbayAdapter(config: EbayConfig) {
  return {
    async fetchPriceSnapshots(
      cards: TrackedCardForPricing[],
    ): Promise<AdapterResult> {
      if (!config.clientId || !config.clientSecret) {
        return {
          status: "disabled",
          snapshots: [],
          message: "eBay source needs EBAY_CLIENT_ID and EBAY_CLIENT_SECRET.",
        };
      }

      const fetcher = config.fetcher ?? fetch;
      const accessToken = await fetchEbayAccessToken(
        {
          clientId: config.clientId,
          clientSecret: config.clientSecret,
        },
        fetcher,
      );
      const fetchedAt = new Date();
      const snapshots: AdapterSnapshot[] = [];

      for (const card of cards) {
        const request = buildEbayBrowseRequest({
          name: card.name,
          setName: card.setName,
          collectorNumber: card.collectorNumber,
          condition: card.condition,
          marketplaceId: config.marketplaceId,
          accessToken,
        });

        const response = await fetcher(request.url, {
          headers: request.headers,
        });

        if (!response.ok) {
          throw new Error(`eBay Browse API failed with ${response.status}`);
        }

        const payload = (await response.json()) as EbaySearchResponse;
        const itemSummaries = payload.itemSummaries ?? [];
        const prices = itemSummaries
          .map((item) => Number(item.price?.value))
          .filter((price) => Number.isFinite(price) && price > 0);

        if (!prices.length) {
          continue;
        }

        snapshots.push({
          cardId: card.cardId,
          condition: card.condition,
          currency: itemSummaries[0]?.price?.currency ?? "USD",
          marketPrice: average(prices),
          lowPrice: Math.min(...prices),
          listingCount: prices.length,
          sourceUrl: itemSummaries[0]?.itemWebUrl ?? null,
          fetchedAt,
        });
      }

      return {
        status: "success",
        snapshots,
      };
    },
  };
}

type EbaySearchResponse = {
  itemSummaries?: Array<{
    itemWebUrl?: string;
    price?: {
      value?: string;
      currency?: string;
    };
  }>;
};

async function fetchEbayAccessToken(
  config: Required<Pick<EbayConfig, "clientId" | "clientSecret">>,
  fetcher: typeof fetch,
): Promise<string> {
  const response = await fetcher("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(
        `${config.clientId}:${config.clientSecret}`,
      ).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope",
    }),
  });

  if (!response.ok) {
    throw new Error(`eBay OAuth failed with ${response.status}`);
  }

  const payload = (await response.json()) as { access_token?: string };

  if (!payload.access_token) {
    throw new Error("eBay OAuth response did not include an access token.");
  }

  return payload.access_token;
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function labelize(value: string): string {
  return value.replace(/_/g, " ");
}
