"use client";

import type React from "react";
import { useState } from "react";
import { Plus, Search } from "lucide-react";

type SearchResult = {
  externalId: string;
  identityKey: string;
  name: string;
  setName: string;
  setCode: string;
  collectorNumber: string;
  rarity: string | null;
  imageUrl: string | null;
  tcgplayerUrl: string | null;
};

export function CardSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [appToken, setAppToken] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (window.localStorage.getItem("pricebot-app-token") ?? ""),
  );

  async function onSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSearching(true);
    setStatus(null);

    try {
      const response = await fetch(`/api/cards?q=${encodeURIComponent(query)}`, {
        headers: buildAppTokenHeaders(appToken),
      });

      if (!response.ok) {
        throw new Error("Card search failed.");
      }

      const payload = (await response.json()) as { cards: SearchResult[] };
      setResults(payload.cards);
      setStatus(payload.cards.length ? null : "No cards found.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Card search failed.");
    } finally {
      setIsSearching(false);
    }
  }

  async function addToWatchlist(card: SearchResult) {
    setStatus("Adding card...");

    const response = await fetch("/api/watchlist", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...buildAppTokenHeaders(appToken),
      },
      body: JSON.stringify({ card }),
    });

    if (!response.ok) {
      setStatus("Could not add that card.");
      return;
    }

    setStatus("Card added. Refreshing dashboard...");
    window.location.reload();
  }

  return (
    <div className="rounded-[2rem] border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-cyan-950/30 backdrop-blur">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-200">
        Add a card
      </p>
      <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]" onSubmit={onSearch}>
        <label className="sr-only" htmlFor="card-search">
          Search Pokémon cards
        </label>
        <input
          id="card-search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search Charizard ex, Mew 151, set number..."
          className="h-12 rounded-2xl border border-white/10 bg-black/30 px-4 text-sm text-white outline-none ring-cyan-300/40 transition placeholder:text-zinc-500 focus:border-cyan-200 focus:ring-4"
        />
        <button
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-cyan-200 px-5 text-sm font-black text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          disabled={isSearching || !query.trim()}
        >
          <Search className="size-4" />
          {isSearching ? "Searching" : "Search"}
        </button>
      </form>
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        Search results are saved locally, then selected cards join the daily
        watchlist.
      </p>
      <label className="mt-4 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
        App token
        <input
          value={appToken}
          onChange={(event) => {
            setAppToken(event.target.value);
            window.localStorage.setItem("pricebot-app-token", event.target.value);
          }}
          type="password"
          placeholder="Only needed when PRICEBOT_APP_TOKEN is set"
          className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-cyan-200"
        />
      </label>

      {status ? <p className="mt-4 text-sm text-cyan-100">{status}</p> : null}

      {results.length ? (
        <div className="mt-4 grid max-h-72 gap-2 overflow-auto pr-1">
          {results.map((card) => (
            <button
              key={card.identityKey}
              type="button"
              onClick={() => void addToWatchlist(card)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3 text-left transition hover:border-cyan-200/50 hover:bg-cyan-200/10"
            >
              <span>
                <span className="block font-bold text-white">{card.name}</span>
                <span className="mt-1 block text-xs uppercase tracking-[0.14em] text-zinc-500">
                  {card.setName} #{card.collectorNumber}
                </span>
                {card.rarity ? (
                  <span className="mt-1 block text-xs text-amber-100">
                    {card.rarity}
                  </span>
                ) : null}
              </span>
              <span className="rounded-full bg-cyan-200 p-2 text-zinc-950 transition group-hover:bg-white">
                <Plus className="size-4" />
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function buildAppTokenHeaders(appToken: string): Record<string, string> {
  return appToken.trim() ? { "X-Pricebot-Token": appToken.trim() } : {};
}
