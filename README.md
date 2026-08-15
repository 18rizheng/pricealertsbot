# Price Alerts Bot

A greenfield Next.js app for tracking Pokémon card prices from approved marketplace data sources, refreshing prices daily, and displaying trends in a graph-focused collector dashboard.

## Getting Started

Install dependencies, create the local database, and run the development server:

```bash
npm install
npm run db:push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Environment

Copy `.env.example` to `.env.local` and fill in the credentials you actually have permission to use.

Required for local storage:

```bash
DATABASE_URL="file:./dev.db"
```

Required before exposing the daily refresh endpoint:

```bash
PRICE_REFRESH_SECRET="replace-with-a-long-random-secret"
```

## Marketplace Access

- eBay integration uses official API access only.
- TCGplayer is disabled by default. Enable it only with approved TCGplayer API access or a permissioned data provider.
- The app displays prices and trends. It does not automate purchases, checkout, or stealth scraping.

## Dependency Vetting

Before adding a package:

1. Check package identity: `npm view <package> version license repository.url maintainers time dist.integrity`.
2. Inspect install risk: `npm view <package> scripts dependencies optionalDependencies peerDependencies`.
3. Prefer mature packages with active maintainers, clear licenses, and small dependency trees.
4. Install with a committed lockfile, then run `npm audit`.
5. For deeper checks, run OSV-Scanner, Trivy, and SBOM generation before release.

See `docs/security-and-data-sources.md` for marketplace rules, secret handling, and optional OSV/Trivy commands.

## Scripts

```bash
npm run dev          # Start the Next.js dev server
npm run build        # Build for production
npm run lint         # Run ESLint
npm run test         # Run unit tests
npm run db:push      # Apply Prisma schema to the local database
npm run db:seed      # Seed sample Pokémon card data
npm run refresh:prices # Run the daily price refresh locally
```
