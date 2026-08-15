import { describe, expect, it } from "vitest";

import {
  buildSourceHealth,
  calculateTrendPercent,
  formatCents,
} from "@/lib/dashboard-view";

describe("formatCents", () => {
  it("formats cent amounts as USD", () => {
    expect(formatCents(12345)).toBe("$123.45");
  });
});

describe("calculateTrendPercent", () => {
  it("compares the oldest and newest price points", () => {
    expect(calculateTrendPercent([1000, 1100, 1250])).toBe(25);
  });

  it("returns zero when history is empty or starts at zero", () => {
    expect(calculateTrendPercent([])).toBe(0);
    expect(calculateTrendPercent([0, 1200])).toBe(0);
  });
});

describe("buildSourceHealth", () => {
  it("counts enabled, disabled, and failing sources", () => {
    expect(
      buildSourceHealth([
        { status: "enabled" },
        { status: "disabled" },
        { status: "missing_credentials" },
        { status: "error" },
      ]),
    ).toEqual({
      enabled: 1,
      disabled: 1,
      missingCredentials: 1,
      failing: 1,
    });
  });
});
