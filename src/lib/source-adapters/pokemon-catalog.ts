import { normalizeCardIdentity } from "@/lib/price-domain";
import type { CatalogCardInput } from "@/lib/source-adapters/types";

export type PokemonApiCard = {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  set: {
    name: string;
    series?: string;
    printedTotal?: number;
    total?: number;
    ptcgoCode?: string;
    id?: string;
  };
  images?: {
    small?: string;
    large?: string;
  };
  tcgplayer?: {
    url?: string;
  };
};

export function mapPokemonCatalogCard(card: PokemonApiCard): CatalogCardInput {
  const setCode = card.set.ptcgoCode || card.set.id || card.set.name;
  const printedTotal = card.set.printedTotal || card.set.total;
  const collectorNumber = printedTotal
    ? `${card.number}/${String(printedTotal).padStart(card.number.length, "0")}`
    : card.number;

  return {
    externalId: card.id,
    identityKey: normalizeCardIdentity({
      setCode,
      collectorNumber,
    }),
    name: card.name,
    setName: card.set.name,
    setCode,
    collectorNumber,
    rarity: card.rarity ?? null,
    imageUrl: card.images?.large ?? card.images?.small ?? null,
    tcgplayerUrl: card.tcgplayer?.url ?? null,
  };
}

export async function searchPokemonCatalog(
  query: string,
  options: {
    apiKey?: string;
    fetcher?: typeof fetch;
  } = {},
): Promise<CatalogCardInput[]> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return [];
  }

  const url = new URL("https://api.pokemontcg.io/v2/cards");
  url.searchParams.set("q", `name:"${escapeCatalogQuery(trimmedQuery)}*"`);
  url.searchParams.set("pageSize", "12");
  url.searchParams.set(
    "select",
    "id,name,number,rarity,set,images,tcgplayer",
  );

  const response = await (options.fetcher ?? fetch)(url, {
    headers: options.apiKey ? { "X-Api-Key": options.apiKey } : undefined,
  });

  if (!response.ok) {
    throw new Error(`Pokemon catalog search failed with ${response.status}`);
  }

  const payload = (await response.json()) as { data?: PokemonApiCard[] };

  return (payload.data ?? []).map(mapPokemonCatalogCard);
}

function escapeCatalogQuery(query: string): string {
  return query.replace(/"/g, '\\"');
}
