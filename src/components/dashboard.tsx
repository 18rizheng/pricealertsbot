"use client";

import type React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  BellRing,
  CircleDollarSign,
  Radar,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CardSearch } from "@/components/card-search";

export type DashboardCard = {
  id: string;
  name: string;
  setName: string;
  collectorNumber: string;
  rarity: string | null;
  imageUrl: string | null;
  condition: string;
  currentPriceLabel: string;
  lowPriceLabel: string;
  trendPercent: number;
  latestSource: string;
  snapshots: Array<{
    label: string;
    price: number;
  }>;
};

export type DashboardSummary = {
  trackedCount: number;
  snapshotCount: number;
  sourceHealthLabel: string;
  lastRefreshLabel: string;
};

export function Dashboard({
  cards,
  summary,
}: {
  cards: DashboardCard[];
  summary: DashboardSummary;
}) {
  const heroCard = cards[0];

  return (
    <main className="min-h-screen overflow-hidden bg-[#090b10] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(16,185,129,0.18),transparent_32%),radial-gradient(circle_at_84%_0%,rgba(245,158,11,0.16),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent_32%)]" />
      <section className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-10">
        <header className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-cyan-100">
              <Radar className="size-3.5" />
              Market Watch
            </div>
            <h1 className="max-w-3xl text-5xl font-black tracking-[-0.06em] text-white sm:text-7xl">
              Pokémon card prices with a daily pulse.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">
              Track selected cards, compare approved marketplace sources, and
              spot price movement without opening a dozen tabs every morning.
            </p>
          </div>

          <CardSearch />
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          <MetricCard
            icon={<Sparkles className="size-5" />}
            label="Tracked Cards"
            value={String(summary.trackedCount)}
          />
          <MetricCard
            icon={<Activity className="size-5" />}
            label="Snapshots"
            value={String(summary.snapshotCount)}
          />
          <MetricCard
            icon={<ShieldCheck className="size-5" />}
            label="Sources"
            value={summary.sourceHealthLabel}
          />
          <MetricCard
            icon={<BellRing className="size-5" />}
            label="Last Refresh"
            value={summary.lastRefreshLabel}
          />
        </section>

        {heroCard ? (
          <section className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <CardSpotlight card={heroCard} />
            <PricePanel card={heroCard} />
          </section>
        ) : (
          <EmptyState />
        )}

        <section className="grid gap-4 lg:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.id}
              href={`/cards/${card.id}`}
              className="block rounded-[1.75rem] outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/40"
              aria-label={`View ${card.name} price details`}
            >
              <WatchCard card={card} />
            </Link>
          ))}
        </section>
      </section>
    </main>
  );
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.055] p-4 backdrop-blur">
      <div className="flex items-center gap-3 text-cyan-100">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-[0.2em]">
          {label}
        </span>
      </div>
      <p className="mt-4 text-2xl font-black tracking-tight text-white">
        {value}
      </p>
    </div>
  );
}

function CardSpotlight({ card }: { card: DashboardCard }) {
  return (
    <article className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.07] p-5 shadow-2xl shadow-black/30">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-200 via-amber-200 to-rose-300" />
      <div className="grid gap-5 sm:grid-cols-[150px_1fr] lg:grid-cols-1">
        <div className="relative aspect-[0.72] w-full max-w-[210px] overflow-hidden rounded-[1.5rem] border border-white/10 bg-black/30">
          {card.imageUrl ? (
            <Image
              src={card.imageUrl}
              alt={`${card.name} card art`}
              fill
              sizes="210px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-zinc-500">
              No image
            </div>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-amber-200">
            Spotlight
          </p>
          <h2 className="mt-3 text-4xl font-black tracking-[-0.05em]">
            {card.name}
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            {card.setName} #{card.collectorNumber}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Pill>{card.condition}</Pill>
            {card.rarity ? <Pill>{card.rarity}</Pill> : null}
            <Pill>{card.latestSource}</Pill>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <PriceStat label="Market" value={card.currentPriceLabel} />
            <PriceStat label="Low" value={card.lowPriceLabel} />
          </div>
        </div>
      </div>
    </article>
  );
}

function PricePanel({ card }: { card: DashboardCard }) {
  return (
    <article className="rounded-[2rem] border border-white/10 bg-[#0f131d]/95 p-5 shadow-2xl shadow-cyan-950/20">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-100">
            Price History
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">
            {card.name}
          </h2>
        </div>
        <div className="rounded-2xl border border-emerald-300/30 bg-emerald-300/10 px-4 py-3 text-right">
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-100">
            Trend
          </p>
          <p className="text-2xl font-black text-emerald-100">
            {card.trendPercent >= 0 ? "+" : ""}
            {card.trendPercent}%
          </p>
        </div>
      </div>
      <div className="mt-6 h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={card.snapshots} margin={{ left: 0, right: 8 }}>
            <defs>
              <linearGradient id="priceFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#67e8f9" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#67e8f9" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
            <XAxis dataKey="label" stroke="#a1a1aa" tickLine={false} />
            <YAxis
              stroke="#a1a1aa"
              tickFormatter={(value) => `$${value}`}
              tickLine={false}
              width={56}
            />
            <Tooltip
              contentStyle={{
                background: "#0a0d14",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: "16px",
                color: "#fff",
              }}
              formatter={(value) => [`$${Number(value).toFixed(2)}`, "Price"]}
            />
            <Area
              type="monotone"
              dataKey="price"
              stroke="#67e8f9"
              strokeWidth={3}
              fill="url(#priceFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

function WatchCard({ card }: { card: DashboardCard }) {
  return (
    <article className="group rounded-[1.75rem] border border-white/10 bg-white/[0.055] p-4 transition hover:-translate-y-1 hover:border-cyan-200/40 hover:bg-white/[0.08]">
      <div className="flex gap-4">
        <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/30">
          {card.imageUrl ? (
            <Image
              src={card.imageUrl}
              alt={`${card.name} thumbnail`}
              fill
              sizes="64px"
              className="object-cover"
            />
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-black">{card.name}</p>
          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-zinc-500">
            {card.setName} #{card.collectorNumber}
          </p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-500">Market</p>
              <p className="text-xl font-black">{card.currentPriceLabel}</p>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-amber-200 px-3 py-1 text-xs font-black text-zinc-950">
              <CircleDollarSign className="size-3.5" />
              {card.lowPriceLabel}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function PriceStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-black text-white">{value}</p>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.08] px-3 py-1 text-xs font-semibold text-zinc-200">
      {children}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="rounded-[2rem] border border-dashed border-white/15 bg-white/[0.04] p-10 text-center">
      <p className="text-2xl font-black">No watched cards yet.</p>
      <p className="mt-2 text-zinc-400">
        Search for a Pokémon card to start building your daily price watchlist.
      </p>
    </div>
  );
}
