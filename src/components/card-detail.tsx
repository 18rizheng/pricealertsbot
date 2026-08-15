"use client";

import type React from "react";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BellRing, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CardDetailData } from "@/lib/card-detail-contract";

const SOURCE_COLORS = ["#67e8f9", "#fde68a", "#fda4af", "#6ee7b7", "#c4b5fd"];

export function CardDetail({ data }: { data: CardDetailData }) {
  return (
    <main className="min-h-screen overflow-hidden bg-[#090b10] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(16,185,129,0.18),transparent_32%),radial-gradient(circle_at_84%_0%,rgba(245,158,11,0.16),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent_32%)]" />
      <section className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-10">
        <DetailHeader data={data} />
        <PriceHistoryChart data={data} />
        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <SnapshotTable rows={data.snapshotRows} />
          <div className="flex flex-col gap-6">
            <AlertThresholdEditor data={data} />
            <RemoveCardPanel watchedCardId={data.watchedCardId} />
          </div>
        </section>
      </section>
    </main>
  );
}

function DetailHeader({ data }: { data: CardDetailData }) {
  const trend = data.trendPercent;

  return (
    <header>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-100 transition hover:border-cyan-200/50 hover:bg-cyan-200/10"
      >
        <ArrowLeft className="size-3.5" />
        Back to dashboard
      </Link>

      <article className="relative mt-6 overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.07] p-5 shadow-2xl shadow-black/30">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-200 via-amber-200 to-rose-300" />
        <div className="grid gap-6 sm:grid-cols-[170px_1fr]">
          <div className="relative aspect-[0.72] w-full max-w-[210px] overflow-hidden rounded-[1.5rem] border border-white/10 bg-black/30">
            {data.card.imageUrl ? (
              <Image
                src={data.card.imageUrl}
                alt={`${data.card.name} card art`}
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
              Watched card
            </p>
            <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] text-white sm:text-5xl">
              {data.card.name}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {data.card.setName} #{data.card.collectorNumber}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Pill>{data.conditionLabel}</Pill>
              {data.card.rarity ? <Pill>{data.card.rarity}</Pill> : null}
              <Pill>{data.card.setCode.toUpperCase()}</Pill>
            </div>

            <div className="mt-7 flex flex-wrap items-stretch gap-3">
              <div className="rounded-2xl border border-white/10 bg-black/25 px-5 py-4">
                <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
                  Latest price
                </p>
                <p className="mt-2 text-3xl font-black text-white">
                  {data.latestPriceLabel}
                </p>
              </div>
              {trend !== null ? (
                <div
                  className={
                    trend >= 0
                      ? "rounded-2xl border border-emerald-300/30 bg-emerald-300/10 px-5 py-4"
                      : "rounded-2xl border border-rose-300/30 bg-rose-300/10 px-5 py-4"
                  }
                >
                  <p
                    className={
                      trend >= 0
                        ? "text-xs uppercase tracking-[0.2em] text-emerald-100"
                        : "text-xs uppercase tracking-[0.2em] text-rose-100"
                    }
                  >
                    Trend
                  </p>
                  <p
                    className={
                      trend >= 0
                        ? "mt-2 text-3xl font-black text-emerald-100"
                        : "mt-2 text-3xl font-black text-rose-100"
                    }
                  >
                    {trend >= 0 ? "+" : ""}
                    {trend}%
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </article>
    </header>
  );
}

function PriceHistoryChart({ data }: { data: CardDetailData }) {
  const hasChart = data.sources.length > 0 && data.chartPoints.length > 0;

  return (
    <article className="rounded-[2rem] border border-white/10 bg-[#0f131d]/95 p-5 shadow-2xl shadow-cyan-950/20">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-100">
        Price history by source
      </p>
      {hasChart ? (
        <div className="mt-6 h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.chartPoints} margin={{ left: 0, right: 8 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
              <XAxis dataKey="dateLabel" stroke="#a1a1aa" tickLine={false} />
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
                formatter={(value, name) => [
                  `$${Number(value).toFixed(2)}`,
                  String(name),
                ]}
              />
              <Legend wrapperStyle={{ color: "#e4e4e7" }} />
              {data.sources.map((source, index) => {
                const color = SOURCE_COLORS[index % SOURCE_COLORS.length];
                return (
                  <Line
                    key={source}
                    type="monotone"
                    dataKey={`values.${source}`}
                    name={source}
                    stroke={color}
                    strokeWidth={3}
                    // Small per-point dots keep single or isolated readings
                    // visible; a dotless line renders nothing for them.
                    dot={{ r: 3, fill: color, strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: color, strokeWidth: 0 }}
                    connectNulls
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 bg-white/[0.04] p-8 text-center text-zinc-400">
          No price history yet. Snapshots appear after the next daily refresh.
        </p>
      )}
    </article>
  );
}

function SnapshotTable({ rows }: { rows: CardDetailData["snapshotRows"] }) {
  return (
    <article className="rounded-[2rem] border border-white/10 bg-white/[0.055] p-5 backdrop-blur">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-200">
        Recent snapshots
      </p>
      {rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-[0.16em] text-zinc-500">
                <th className="py-3 pr-4 font-semibold">Source</th>
                <th className="py-3 pr-4 font-semibold">Market</th>
                <th className="py-3 pr-4 font-semibold">Low</th>
                <th className="py-3 font-semibold">Fetched</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-white/5 last:border-0">
                  <td className="py-3 pr-4 font-semibold text-zinc-200">
                    {row.sourceName}
                  </td>
                  <td className="py-3 pr-4 font-black text-white">
                    {row.marketPriceLabel}
                  </td>
                  <td className="py-3 pr-4 text-zinc-300">{row.lowPriceLabel}</td>
                  <td className="py-3 text-zinc-400">{row.fetchedAtLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.04] p-6 text-center text-zinc-400">
          No snapshots recorded for this card yet.
        </p>
      )}
    </article>
  );
}

function AlertThresholdEditor({ data }: { data: CardDetailData }) {
  const [belowInput, setBelowInput] = useState(() =>
    centsToDollarInput(data.alertBelowCents),
  );
  const [aboveInput, setAboveInput] = useState(() =>
    centsToDollarInput(data.alertAboveCents),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  async function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const alertBelowCents = parseDollarsToCents(belowInput);
    const alertAboveCents = parseDollarsToCents(aboveInput);

    if (alertBelowCents === undefined || alertAboveCents === undefined) {
      setStatus({
        tone: "error",
        text: "Enter valid dollar amounts, or leave a field empty to clear it.",
      });
      return;
    }

    setIsSaving(true);
    setStatus(null);

    try {
      const response = await fetch(`/api/watchlist/${data.watchedCardId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...buildAppTokenHeaders(readAppToken()),
        },
        body: JSON.stringify({ alertBelowCents, alertAboveCents }),
      });

      if (!response.ok) {
        throw new Error("Could not save alert thresholds.");
      }

      setStatus({ tone: "ok", text: "Alert thresholds saved." });
    } catch (error) {
      setStatus({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not save alert thresholds.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <article className="rounded-[2rem] border border-white/10 bg-white/[0.055] p-5 backdrop-blur">
      <div className="flex items-center gap-2 text-amber-200">
        <BellRing className="size-4" />
        <p className="text-xs font-semibold uppercase tracking-[0.24em]">
          Price alerts
        </p>
      </div>
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        Get flagged when the market price crosses a threshold. Leave a field
        empty to clear that alert.
      </p>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={onSave}>
        <label className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          Alert below ($)
          <input
            value={belowInput}
            onChange={(event) => setBelowInput(event.target.value)}
            inputMode="decimal"
            placeholder="e.g. 95.50"
            className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-cyan-200"
          />
        </label>
        <label className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          Alert above ($)
          <input
            value={aboveInput}
            onChange={(event) => setAboveInput(event.target.value)}
            inputMode="decimal"
            placeholder="e.g. 150.00"
            className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-cyan-200"
          />
        </label>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex h-11 items-center justify-center rounded-2xl bg-cyan-200 px-5 text-sm font-black text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
        >
          {isSaving ? "Saving..." : "Save alerts"}
        </button>
      </form>
      {status ? (
        <p
          role="status"
          className={
            status.tone === "ok"
              ? "mt-3 text-sm text-emerald-200"
              : "mt-3 text-sm text-rose-300"
          }
        >
          {status.text}
        </p>
      ) : null}
    </article>
  );
}

function RemoveCardPanel({ watchedCardId }: { watchedCardId: string }) {
  const router = useRouter();
  const [isArmed, setIsArmed] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onRemoveClick() {
    if (!isArmed) {
      setIsArmed(true);
      setError(null);
      return;
    }

    setIsRemoving(true);
    setError(null);

    try {
      const response = await fetch(`/api/watchlist/${watchedCardId}`, {
        method: "DELETE",
        headers: buildAppTokenHeaders(readAppToken()),
      });

      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? "This card is no longer on the watchlist."
            : "Could not remove this card.",
        );
      }

      router.push("/");
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Could not remove this card.",
      );
      setIsRemoving(false);
      setIsArmed(false);
    }
  }

  return (
    <article className="rounded-[2rem] border border-rose-300/20 bg-rose-300/[0.04] p-5">
      <div className="flex items-center gap-2 text-rose-200">
        <Trash2 className="size-4" />
        <p className="text-xs font-semibold uppercase tracking-[0.24em]">
          Remove from watchlist
        </p>
      </div>
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        Stops daily tracking and deletes stored alerts for this card.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void onRemoveClick()}
          disabled={isRemoving}
          className={
            isArmed
              ? "inline-flex h-11 items-center justify-center rounded-2xl bg-rose-300 px-5 text-sm font-black text-zinc-950 transition hover:bg-rose-200 disabled:cursor-not-allowed disabled:opacity-60"
              : "inline-flex h-11 items-center justify-center rounded-2xl border border-rose-300/40 bg-rose-300/10 px-5 text-sm font-black text-rose-100 transition hover:bg-rose-300/20"
          }
        >
          {isRemoving
            ? "Removing..."
            : isArmed
              ? "Confirm remove"
              : "Remove card"}
        </button>
        {isArmed && !isRemoving ? (
          <button
            type="button"
            onClick={() => setIsArmed(false)}
            className="inline-flex h-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] px-5 text-sm font-semibold text-zinc-300 transition hover:bg-white/[0.1]"
          >
            Cancel
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="status" className="mt-3 text-sm text-rose-300">
          {error}
        </p>
      ) : null}
    </article>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.08] px-3 py-1 text-xs font-semibold text-zinc-200">
      {children}
    </span>
  );
}

function centsToDollarInput(cents: number | null): string {
  return cents === null ? "" : (cents / 100).toFixed(2);
}

/** Returns integer cents, null for an empty input, or undefined when invalid. */
function parseDollarsToCents(input: string): number | null | undefined {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const dollars = Number(trimmed);
  if (!Number.isFinite(dollars) || dollars < 0) {
    return undefined;
  }

  return Math.round(dollars * 100);
}

function readAppToken(): string {
  return typeof window === "undefined"
    ? ""
    : (window.localStorage.getItem("pricebot-app-token") ?? "");
}

function buildAppTokenHeaders(appToken: string): Record<string, string> {
  return appToken.trim() ? { "X-Pricebot-Token": appToken.trim() } : {};
}
