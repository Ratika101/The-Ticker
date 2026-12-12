"use client";

import React from "react";
import { GameSettings } from "@/lib/types";
import {
  formatCurrency,
  getMovementBuckets,
  getMovementDistribution,
} from "@/lib/engine";
import {
  BarChart3,
  Clock,
  TrendingUp,
  TrendingDown,
  Coins,
  Zap,
  Skull,
  Info,
} from "lucide-react";

interface OddsViewProps {
  settings: GameSettings;
}

function formatExactPct(prob: number): string {
  const pct = prob * 100;
  if (pct <= 0) return "0%";
  if (pct >= 1) return `${pct.toFixed(1)}%`;
  if (pct >= 0.01) return `${pct.toFixed(2)}%`;
  if (pct >= 0.0001) return `${pct.toFixed(4)}%`;
  return `${pct.toPrecision(2)}%`;
}

export function OddsView({ settings }: OddsViewProps) {
  const buckets = getMovementBuckets(settings);
  const fullDist = getMovementDistribution(settings);

  // Action odds above par (>100)
  const upW = Math.max(0, settings.upWeight);
  const downW = Math.max(0, settings.downWeight);
  const divW = Math.max(0, settings.dividendWeight);
  const totalAbove = upW + downW + divW || 1;

  const upAbovePct = (upW / totalAbove) * 100;
  const downAbovePct = (downW / totalAbove) * 100;
  const divAbovePct = (divW / totalAbove) * 100;

  // Action odds at or below par (<=100) — never rolls dividend
  const totalBelow = upW + downW || 1;
  const upBelowPct = (upW / totalBelow) * 100;
  const downBelowPct = (downW / totalBelow) * 100;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="retro-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-black text-[#1c1917] uppercase">
            <BarChart3 className="h-5 w-5 text-[#1973b8]" />
            Exchange Odds &amp; House Rules
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Live probabilities for every Breakfast, Lunch, and Dinner bell. All 10 stocks roll independently on each bell.
          </p>
        </div>
        <span className="rounded border border-[#1c1917] bg-[#e4d6b8] px-3 py-1 font-mono text-[11px] font-bold text-stone-700">
          READ-ONLY • SET BY HOST
        </span>
      </div>

      {/* Action Roll Odds: Above Par vs At/Below Par */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="retro-card rounded-xl p-5">
          <div className="mb-3 flex items-center justify-between border-b-2 border-dashed border-stone-300 pb-2">
            <h3 className="font-display text-base font-black text-[#1c1917] uppercase">
              Above Par (&gt; {settings.parValue} pts)
            </h3>
            <span className="rounded border border-[#1c1917] bg-[#c6e2c4] px-2 py-0.5 font-mono text-[10px] font-black text-emerald-950">
              DIVIDEND ZONE
            </span>
          </div>
          <p className="mb-4 text-xs text-stone-600">
            When a stock is strictly above {settings.parValue} pts ($1.00), it can move Up, move Down, or pay a Dividend and hold its price.
          </p>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-lg border-2 border-[#1c1917] bg-[#d5e8cf] p-3">
              <div className="flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-emerald-900">
                <TrendingUp className="h-3.5 w-3.5" /> UP
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
                {upAbovePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border-2 border-[#1c1917] bg-rose-100 p-3">
              <div className="flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-rose-900">
                <TrendingDown className="h-3.5 w-3.5" /> DOWN
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
                {downAbovePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border-2 border-[#1c1917] bg-[#f8e7b5] p-3">
              <div className="flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-amber-900">
                <Coins className="h-3.5 w-3.5" /> DIV
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
                {divAbovePct.toFixed(1)}%
              </div>
            </div>
          </div>

          <p className="mt-3 font-mono text-[11px] text-stone-600">
            Dividend payouts (equal odds):{" "}
            <strong className="text-[#1c1917]">
              {settings.dividendAmounts.map((d) => `${d}¢`).join(" / ")}
            </strong>{" "}
            per share.
          </p>
        </div>

        <div className="retro-card rounded-xl p-5">
          <div className="mb-3 flex items-center justify-between border-b-2 border-dashed border-stone-300 pb-2">
            <h3 className="font-display text-base font-black text-[#1c1917] uppercase">
              At or Below Par (≤ {settings.parValue} pts)
            </h3>
            <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-2 py-0.5 font-mono text-[10px] font-black text-[#1c1917]">
              ALWAYS MOVES
            </span>
          </div>
          <p className="mb-4 text-xs text-stone-600">
            Stocks at or below {settings.parValue} pts never pay dividends — instead they always roll Up or Down so no turn is wasted.
          </p>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg border-2 border-[#1c1917] bg-[#d5e8cf] p-3">
              <div className="flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-emerald-900">
                <TrendingUp className="h-3.5 w-3.5" /> UP
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
                {upBelowPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border-2 border-[#1c1917] bg-rose-100 p-3">
              <div className="flex items-center justify-center gap-1 font-mono text-[11px] font-bold text-rose-900">
                <TrendingDown className="h-3.5 w-3.5" /> DOWN
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
                {downBelowPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <p className="mt-3 font-mono text-[11px] text-stone-600">
            Dividend chance at or below {settings.parValue} pts:{" "}
            <strong className="text-[#1c1917]">0%</strong>.
          </p>
        </div>
      </div>

      {/* Weighted Movement Curve */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="retro-card rounded-xl p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-black text-[#1c1917] uppercase">
              Price Movement Odds ({settings.minMove} – {settings.maxMove} pts)
            </h3>
            <span className="font-mono text-xs font-bold text-stone-600">
              Higher jumps = rarer
            </span>
          </div>

          {/* 4 Summary Buckets */}
          <div className="mb-5 space-y-2.5 rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-3.5">
            {buckets.map((b) => {
              const pct = b.prob * 100;
              return (
                <div key={b.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-xs">
                    <span className="font-bold text-stone-700">{b.label}</span>
                    <span className="font-black tabular-nums text-[#1c1917]">
                      {formatExactPct(b.prob)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#1c1917] bg-white">
                    <div
                      className="h-full bg-[#1973b8]"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Exact Per-Step Breakdown */}
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-600 mb-2">
            Exact Odds Per Point Jump
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
            {fullDist.map((item) => (
              <div
                key={item.amount}
                className="rounded border border-[#1c1917]/40 bg-[#f4ebd9] px-2 py-1.5 text-center font-mono"
              >
                <div className="text-xs font-black text-[#1c1917]">
                  ±{item.amount}
                </div>
                <div className="text-[10px] font-bold tabular-nums text-[#1973b8]">
                  {formatExactPct(item.probability)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bell Schedule & Special Rules */}
        <div className="retro-card rounded-xl p-5 space-y-4 lg:col-span-5">
          <h3 className="flex items-center gap-2 font-display text-base font-black text-[#1c1917] uppercase">
            <Clock className="h-4 w-4 text-[#1973b8]" />
            Daily Bell Schedule
          </h3>

          <div className="space-y-2">
            {([0, 1, 2] as const).map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] px-3 py-2 font-mono text-xs"
              >
                <span className="font-bold text-[#1c1917]">
                  {settings.scheduleLabels[idx]}
                </span>
                <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-2 py-0.5 font-black text-[#1c1917]">
                  {settings.scheduleTimes[idx]}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t-2 border-dashed border-stone-300 pt-4 text-xs text-stone-700">
            <h4 className="flex items-center gap-1.5 font-display text-sm font-black text-[#1c1917] uppercase">
              <Info className="h-4 w-4 text-[#1973b8]" />
              Special Board Rules
            </h4>

            <div className="flex items-start gap-2 rounded-lg border border-[#1c1917]/30 bg-sky-50 p-2.5">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#1973b8]" />
              <div>
                <strong className="text-[#1c1917]">
                  Split at {settings.splitThreshold} pts:
                </strong>{" "}
                Your shares double (2-for-1) and the stock resets to{" "}
                {settings.parValue} pts.
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-[#1c1917]/30 bg-rose-50 p-2.5">
              <Skull className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <div>
                <strong className="text-[#1c1917]">
                  Off Market at {settings.crashThreshold} pts:
                </strong>{" "}
                All shares of that stock are wiped out and it relists at{" "}
                {settings.parValue} pts.
              </div>
            </div>

            <div className="rounded-lg border border-[#1c1917]/30 bg-[#f4ebd9] p-2.5">
              <strong className="text-[#1c1917]">Emergency Loan:</strong> If you
              lose everything, you may borrow{" "}
              <span className="font-mono font-bold">
                {formatCurrency(settings.loanAmount)}
              </span>{" "}
              once (repay{" "}
              <span className="font-mono font-bold">
                {formatCurrency(settings.loanAmount + settings.loanFee)}
              </span>{" "}
              at game end).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
