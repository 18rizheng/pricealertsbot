import {
  CardCondition,
  CardVariant,
  PriceSourceKind,
  PriceSourceStatus,
  PrismaClient,
} from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import {
  buildPriceSnapshotInput,
  normalizeCardIdentity,
} from "../src/lib/price-domain";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});

const prisma = new PrismaClient({ adapter });

const seedCards = [
  {
    externalId: "sv4pt5-234",
    name: "Charizard ex",
    setName: "Paldean Fates",
    setCode: "PAF",
    collectorNumber: "234/091",
    rarity: "Special Illustration Rare",
    imageUrl: "https://images.pokemontcg.io/sv4pt5/234_hires.png",
    tcgplayerUrl: "https://www.tcgplayer.com/search/pokemon/product?productLineName=pokemon&q=Charizard%20ex%20234",
  },
  {
    externalId: "sv3pt5-199",
    name: "Mew ex",
    setName: "Scarlet & Violet 151",
    setCode: "MEW",
    collectorNumber: "199/165",
    rarity: "Special Illustration Rare",
    imageUrl: "https://images.pokemontcg.io/sv3pt5/199_hires.png",
    tcgplayerUrl: "https://www.tcgplayer.com/search/pokemon/product?productLineName=pokemon&q=Mew%20ex%20199",
  },
  {
    externalId: "sv3pt5-205",
    name: "Mew ex",
    setName: "Scarlet & Violet 151",
    setCode: "MEW",
    collectorNumber: "205/165",
    rarity: "Hyper Rare",
    imageUrl: "https://images.pokemontcg.io/sv3pt5/205_hires.png",
    tcgplayerUrl: "https://www.tcgplayer.com/search/pokemon/product?productLineName=pokemon&q=Mew%20ex%20205",
  },
];

type SeedCard = (typeof seedCards)[number];

async function main() {
  const catalogSource = await prisma.priceSource.upsert({
    where: { name: "pokemon-tcg-api" },
    update: {
      displayName: "Pokemon TCG Catalog",
      kind: PriceSourceKind.catalog,
      status: PriceSourceStatus.enabled,
    },
    create: {
      name: "pokemon-tcg-api",
      displayName: "Pokemon TCG Catalog",
      kind: PriceSourceKind.catalog,
      status: PriceSourceStatus.enabled,
      configHint: "Optional POKEMON_TCG_API_KEY can raise API limits.",
    },
  });

  const ebaySource = await prisma.priceSource.upsert({
    where: { name: "ebay" },
    update: {
      displayName: "eBay Browse API",
      kind: PriceSourceKind.marketplace,
      status: PriceSourceStatus.missing_credentials,
    },
    create: {
      name: "ebay",
      displayName: "eBay Browse API",
      kind: PriceSourceKind.marketplace,
      status: PriceSourceStatus.missing_credentials,
      configHint: "Set EBAY_CLIENT_ID and EBAY_CLIENT_SECRET for official API access.",
    },
  });

  await prisma.priceSource.upsert({
    where: { name: "tcgplayer" },
    update: {
      displayName: "TCGplayer-Compatible Provider",
      kind: PriceSourceKind.marketplace,
      status: PriceSourceStatus.disabled,
    },
    create: {
      name: "tcgplayer",
      displayName: "TCGplayer-Compatible Provider",
      kind: PriceSourceKind.marketplace,
      status: PriceSourceStatus.disabled,
      configHint: "Enable only with approved API access or a permissioned provider.",
    },
  });

  // Earlier seeds stored the Charizard ex SIR under the wrong collector number
  // (091/091, externalId sv4pt5-091) with a 404 image. Its identityKey differs
  // from the corrected 234/091 entry, so remove the stale row (cascades clean
  // up its watched card and snapshots) before upserting the fixed data.
  await prisma.card.deleteMany({
    where: { externalId: "sv4pt5-091" },
  });

  for (const card of seedCards) {
    const identityKey = getSeedCardIdentityKey(card);

    const savedCard = await prisma.card.upsert({
      where: {
        identityKey,
      },
      update: card,
      create: {
        ...card,
        identityKey,
      },
    });

    await prisma.watchedCard.upsert({
      where: {
        cardId_variant_condition: {
          cardId: savedCard.id,
          variant: CardVariant.standard,
          condition: CardCondition.near_mint,
        },
      },
      update: {},
      create: {
        cardId: savedCard.id,
        variant: CardVariant.standard,
        condition: CardCondition.near_mint,
        alertBelowCents: 5000,
      },
    });

    const ebayFetchedAt = new Date("2026-08-15T12:00:00Z");
    const catalogFetchedAt = new Date("2026-08-14T12:00:00Z");

    await prisma.priceSnapshot.upsert({
      where: {
        cardId_sourceId_condition_fetchedAt: {
          cardId: savedCard.id,
          sourceId: ebaySource.id,
          condition: CardCondition.near_mint,
          fetchedAt: ebayFetchedAt,
        },
      },
      update: {},
      create: buildPriceSnapshotInput({
        cardId: savedCard.id,
        sourceId: ebaySource.id,
        condition: CardCondition.near_mint,
        currency: "USD",
        marketPrice: savedCard.name === "Charizard ex" ? 112.35 : 58.2,
        lowPrice: savedCard.name === "Charizard ex" ? 101.99 : 51.75,
        listingCount: savedCard.name === "Charizard ex" ? 18 : 11,
        sourceUrl: savedCard.tcgplayerUrl,
        fetchedAt: ebayFetchedAt,
      }),
    });

    await prisma.priceSnapshot.upsert({
      where: {
        cardId_sourceId_condition_fetchedAt: {
          cardId: savedCard.id,
          sourceId: catalogSource.id,
          condition: CardCondition.near_mint,
          fetchedAt: catalogFetchedAt,
        },
      },
      update: {},
      create: buildPriceSnapshotInput({
        cardId: savedCard.id,
        sourceId: catalogSource.id,
        condition: CardCondition.near_mint,
        currency: "USD",
        marketPrice: savedCard.name === "Charizard ex" ? 109.99 : 55.45,
        lowPrice: savedCard.name === "Charizard ex" ? 98.5 : 49.25,
        listingCount: null,
        sourceUrl: savedCard.tcgplayerUrl,
        fetchedAt: catalogFetchedAt,
      }),
    });
  }
}

function getSeedCardIdentityKey(card: SeedCard): string {
  return normalizeCardIdentity({
    setCode: card.setCode,
    collectorNumber: card.collectorNumber,
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
