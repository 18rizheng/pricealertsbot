# Security And Data Sources

## Dependency Vetting

Before adding packages, check:

```bash
npm view <package> version license repository.url maintainers time dist.integrity
npm view <package> scripts dependencies optionalDependencies peerDependencies
```

Prefer packages with clear licenses, active maintainers, known repositories, and small dependency trees. Be extra cautious with lifecycle scripts such as `preinstall`, `install`, `postinstall`, and `prepare`.

After install:

```bash
npm audit --audit-level=moderate
npm run lint
npm run typecheck
npm run test
```

Optional deeper scans before release:

```bash
osv-scanner scan .
trivy fs --scanners vuln,secret,misconfig .
```

## Marketplace Rules

- eBay price collection must use official API access. Do not add HTML scraping, anti-bot bypasses, checkout automation, or purchase automation.
- TCGplayer is disabled by default. Enable it only with approved TCGplayer API access or a permissioned provider.
- Store the source URL, source name, listing count, condition, currency, and fetch timestamp with every price snapshot so graph data remains explainable.

## Secrets

Never commit `.env`, `.env.local`, API keys, access tokens, or marketplace credentials. Use `.env.example` to document required names without values.

The daily refresh endpoint requires:

```bash
PRICE_REFRESH_SECRET="long-random-secret"
```

For internet-exposed deployments, also set:

```bash
PRICEBOT_APP_TOKEN="another-long-random-secret"
```

The UI stores this token in browser local storage and sends it as
`X-Pricebot-Token` for card searches and watchlist changes. Leave it unset only
for local-only development.

Call it with:

```bash
curl -X POST http://localhost:3000/api/jobs/daily-price-refresh \
  -H "Authorization: Bearer $PRICE_REFRESH_SECRET"
```

Catalog search does not write to the database. A card is persisted only after the
user explicitly selects it for the watchlist.
