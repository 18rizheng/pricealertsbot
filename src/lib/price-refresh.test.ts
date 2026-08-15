import { describe, expect, it } from "vitest";

import {
  DEFAULT_PRICE_SOURCES,
  selectRunnableSources,
  summarizeRefreshRuns,
} from "@/lib/price-refresh";

describe("summarizeRefreshRuns", () => {
  it("reports success when every source succeeds", () => {
    expect(
      summarizeRefreshRuns([
        { status: "success", snapshotsSaved: 3, failures: 0 },
        { status: "success", snapshotsSaved: 2, failures: 0 },
      ]),
    ).toEqual({
      status: "success",
      snapshotsSaved: 5,
      failures: 0,
      message: "Saved 5 price snapshots.",
    });
  });

  it("reports partial when a source is disabled or fails", () => {
    expect(
      summarizeRefreshRuns([
        { status: "success", snapshotsSaved: 3, failures: 0 },
        { status: "partial", snapshotsSaved: 0, failures: 1 },
      ]),
    ).toEqual({
      status: "partial",
      snapshotsSaved: 3,
      failures: 1,
      message: "Saved 3 price snapshots with 1 source issue.",
    });
  });
});

describe("selectRunnableSources", () => {
  it("skips explicitly disabled sources without counting them as failures", () => {
    expect(
      selectRunnableSources([
        { name: "ebay", status: "missing_credentials" },
        { name: "tcgplayer", status: "disabled" },
      ]),
    ).toEqual([{ name: "ebay", status: "missing_credentials" }]);
  });
});

describe("DEFAULT_PRICE_SOURCES", () => {
  it("defines bootstrap rows for marketplace refreshes", () => {
    expect(DEFAULT_PRICE_SOURCES.map((source) => source.name)).toEqual([
      "ebay",
      "tcgplayer",
    ]);
  });
});
