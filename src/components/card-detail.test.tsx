import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CardDetail } from "@/components/card-detail";
import type { CardDetailData } from "@/lib/card-detail-contract";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

// ResponsiveContainer measures 0x0 in jsdom, so the chart never draws.
// Inject fixed dimensions so Recharts renders real SVG we can assert on.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  const { cloneElement } = await import("react");
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
    }: {
      children: React.ReactElement<{ width?: number; height?: number }>;
    }) => cloneElement(children, { width: 800, height: 320 }),
  };
});

function buildFixture(overrides: Partial<CardDetailData> = {}): CardDetailData {
  return {
    watchedCardId: "watched_1",
    condition: "NEAR_MINT" as CardDetailData["condition"],
    variant: "NORMAL" as CardDetailData["variant"],
    conditionLabel: "Near Mint",
    alertBelowCents: 9550,
    alertAboveCents: null,
    card: {
      name: "Charizard ex",
      setName: "Paldean Fates",
      setCode: "sv4pt5",
      collectorNumber: "091/091",
      rarity: "Special Illustration Rare",
      imageUrl: "https://images.pokemontcg.io/sv4pt5/091_hires.png",
      tcgplayerUrl: null,
    },
    sources: ["Pokémon TCG API", "eBay Browse API"],
    chartPoints: [
      {
        isoDate: "2026-08-14",
        dateLabel: "Aug 14",
        values: { "Pokémon TCG API": 109.99, "eBay Browse API": null },
      },
      {
        isoDate: "2026-08-15",
        dateLabel: "Aug 15",
        values: { "Pokémon TCG API": 112.35, "eBay Browse API": 108.5 },
      },
    ],
    snapshotRows: [
      {
        id: "snap_1",
        sourceName: "Pokémon TCG API",
        marketPriceLabel: "$112.35",
        lowPriceLabel: "$101.99",
        fetchedAtLabel: "Aug 15, 2026",
      },
      {
        id: "snap_2",
        sourceName: "eBay Browse API",
        marketPriceLabel: "$108.50",
        lowPriceLabel: "$99.00",
        fetchedAtLabel: "Aug 15, 2026",
      },
    ],
    latestPriceLabel: "$112.35",
    trendPercent: 12,
    ...overrides,
  };
}

describe("CardDetail", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal("fetch", fetchMock);
    pushMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("renders card name, latest price, and snapshot rows", () => {
    render(<CardDetail data={buildFixture()} />);

    expect(screen.getByText("Charizard ex")).toBeInTheDocument();
    // Latest price shows in the header and again in the snapshot table.
    expect(screen.getAllByText("$112.35").length).toBeGreaterThan(0);
    expect(screen.getByText("+12%")).toBeInTheDocument();

    const rows = screen.getAllByRole("row");
    // Header row plus two snapshot rows.
    expect(rows).toHaveLength(3);
    expect(screen.getByText("$101.99")).toBeInTheDocument();
    expect(screen.getByText("$108.50")).toBeInTheDocument();
  });

  it("renders card identity details and the price history chart section", () => {
    render(<CardDetail data={buildFixture()} />);

    expect(screen.getByText("Paldean Fates #091/091")).toBeInTheDocument();
    expect(screen.getByText("Near Mint")).toBeInTheDocument();
    expect(screen.getByText("Special Illustration Rare")).toBeInTheDocument();
    expect(screen.getByText("SV4PT5")).toBeInTheDocument();
    expect(screen.getByText("Price history by source")).toBeInTheDocument();
    // Chart is present, so the empty state must not render.
    expect(
      screen.queryByText(
        "No price history yet. Snapshots appear after the next daily refresh.",
      ),
    ).not.toBeInTheDocument();
  });

  it("renders a negative trend with its sign and hides trend when null", () => {
    const { rerender } = render(
      <CardDetail data={buildFixture({ trendPercent: -8 })} />,
    );

    expect(screen.getByText("-8%")).toBeInTheDocument();

    rerender(<CardDetail data={buildFixture({ trendPercent: null })} />);

    expect(screen.queryByText("Trend")).not.toBeInTheDocument();
  });

  it("renders a visible dot for a source with a single isolated data point", () => {
    const { container } = render(
      <CardDetail
        data={buildFixture({
          sources: ["eBay Browse API"],
          chartPoints: [
            {
              isoDate: "2026-08-13",
              dateLabel: "Aug 13",
              values: { "eBay Browse API": null },
            },
            {
              isoDate: "2026-08-14",
              dateLabel: "Aug 14",
              values: { "eBay Browse API": 108.5 },
            },
            {
              isoDate: "2026-08-15",
              dateLabel: "Aug 15",
              values: { "eBay Browse API": null },
            },
          ],
        })}
      />,
    );

    const dots = container.querySelectorAll("circle.recharts-line-dot");
    expect(dots).toHaveLength(1);
  });

  it("shows an empty state when there are no snapshots", () => {
    render(
      <CardDetail
        data={buildFixture({ snapshotRows: [], chartPoints: [], sources: [] })}
      />,
    );

    expect(
      screen.getByText("No snapshots recorded for this card yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "No price history yet. Snapshots appear after the next daily refresh.",
      ),
    ).toBeInTheDocument();
  });

  it("only sends DELETE after the two-step confirm, then navigates home", async () => {
    render(<CardDetail data={buildFixture()} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove card" }));

    expect(fetchMock).not.toHaveBeenCalled();

    const confirmButton = await screen.findByRole("button", {
      name: "Confirm remove",
    });
    fireEvent.click(confirmButton);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/watchlist/watched_1",
      expect.objectContaining({ method: "DELETE" }),
    );

    await vi.waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("shows the no-longer-watched message when the DELETE returns 404", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    render(<CardDetail data={buildFixture()} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove card" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm remove" }));

    await screen.findByText("This card is no longer on the watchlist.");

    expect(pushMock).not.toHaveBeenCalled();
    // The confirm resets so the user can retry from the disarmed state.
    expect(
      screen.getByRole("button", { name: "Remove card" }),
    ).toBeInTheDocument();
  });

  it("disarms the remove confirm when cancel is clicked", () => {
    render(<CardDetail data={buildFixture()} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove card" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      screen.getByRole("button", { name: "Remove card" }),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves alert thresholds as integer cents, clearing empty inputs", async () => {
    render(<CardDetail data={buildFixture()} />);

    const belowInput = screen.getByLabelText("Alert below ($)");
    // Prefilled from alertBelowCents (9550 -> "95.50").
    expect(belowInput).toHaveValue("95.50");

    fireEvent.change(belowInput, { target: { value: "120.25" } });
    fireEvent.change(screen.getByLabelText("Alert above ($)"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save alerts" }));

    await screen.findByText("Alert thresholds saved.");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/watchlist/watched_1");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({
      alertBelowCents: 12025,
      alertAboveCents: null,
    });
  });

  it("rejects invalid threshold input client-side without a network call", async () => {
    render(<CardDetail data={buildFixture()} />);

    fireEvent.change(screen.getByLabelText("Alert below ($)"), {
      target: { value: "not-a-number" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save alerts" }));

    await screen.findByText(
      "Enter valid dollar amounts, or leave a field empty to clear it.",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    // Negative amounts are also rejected before any request is made.
    fireEvent.change(screen.getByLabelText("Alert below ($)"), {
      target: { value: "-5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save alerts" }));

    await screen.findByText(
      "Enter valid dollar amounts, or leave a field empty to clear it.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the X-Pricebot-Token header from localStorage when present", async () => {
    window.localStorage.setItem("pricebot-app-token", "secret-token");
    render(<CardDetail data={buildFixture()} />);

    fireEvent.click(screen.getByRole("button", { name: "Save alerts" }));

    await screen.findByText("Alert thresholds saved.");

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({
      "X-Pricebot-Token": "secret-token",
    });
  });

  it("omits the X-Pricebot-Token header when no token is stored", async () => {
    render(<CardDetail data={buildFixture()} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove card" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm remove" }));

    await vi.waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toEqual({});
  });

  it("shows an error message when saving thresholds fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    render(<CardDetail data={buildFixture()} />);

    fireEvent.click(screen.getByRole("button", { name: "Save alerts" }));

    await screen.findByText("Could not save alert thresholds.");
  });
});
