export type SourceStatus =
  | "enabled"
  | "disabled"
  | "missing_credentials"
  | "error";

export function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function calculateTrendPercent(priceHistoryCents: number[]): number {
  if (priceHistoryCents.length < 2) {
    return 0;
  }

  const first = priceHistoryCents[0];
  const latest = priceHistoryCents[priceHistoryCents.length - 1];

  if (!first) {
    return 0;
  }

  return Math.round(((latest - first) / first) * 100);
}

export function buildSourceHealth(
  sources: Array<{ status: SourceStatus }>,
): {
  enabled: number;
  disabled: number;
  missingCredentials: number;
  failing: number;
} {
  return sources.reduce(
    (health, source) => {
      switch (source.status) {
        case "enabled":
          health.enabled += 1;
          break;
        case "disabled":
          health.disabled += 1;
          break;
        case "missing_credentials":
          health.missingCredentials += 1;
          break;
        case "error":
          health.failing += 1;
          break;
      }

      return health;
    },
    {
      enabled: 0,
      disabled: 0,
      missingCredentials: 0,
      failing: 0,
    },
  );
}
