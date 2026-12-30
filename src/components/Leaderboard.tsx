"use client";

import React, { useState } from "react";
import { Player, Stock } from "@/lib/types";
import {
  formatCurrency,
  formatPointsAsDollars,
  getNetWorth,
  getPortfolioValue,
} from "@/lib/engine";
import { Trophy, Shield, X, Award, Eye } from "lucide-react";

interface LeaderboardProps {
  players: Player[];
  stocks: Stock[];
  activePlayerId: string;
  startingCash: number;
}

const CERT_TINTS = [
  "#f8d77a",
  "#e2e6e8",
  "#f7cfb5",
  "#f6c4ca",
  "#c6e2c4",
  "#f9eb9f",
  "#c4e0f2",
  "#dcd0ee",
  "#c4e8e5",
  "#f6d5b2",
];

export function Leaderboard({
  players,
  stocks,
  activePlayerId,
  startingCash,
}: LeaderboardProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const ranked = [...players]
    .map((p) => {
      const holdingsVal = getPortfolioValue(p, stocks);
      const netWorth = getNetWorth(p, stocks);
      const roi =
        startingCash > 0 ? ((netWorth - startingCash) / startingCash) * 100 : 0;
      const allHoldings = stocks
        .map((s, idx) => {
          const shares = p.holdings[s.id] || 0;
          const value = Number(((shares * s.price) / 100).toFixed(2));
          return {
            stock: s,
            shares,
            value,
            tint: CERT_TINTS[idx % CERT_TINTS.length],
          };
        })
        .filter((h) => h.shares > 0)
        .sort((a, b) => b.value - a.value);

      return {
        player: p,
        holdingsVal,
        netWorth,
        roi,
        allHoldings,
        topHoldings: allHoldings.slice(0, 3),
      };
    })
    .sort((a, b) => b.netWorth - a.netWorth);

  const selectedEntry = selectedPlayerId
    ? ranked.find((r) => r.player.id === selectedPlayerId) || null
    : null;
  const selectedRank = selectedEntry
    ? ranked.findIndex((r) => r.player.id === selectedEntry.player.id) + 1
    : 0;
  const viewingOwnPortfolio =
    selectedEntry?.player.id === activePlayerId;

  return (
    <>
      <div className="retro-card overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1c1917] bg-[#1973b8] px-5 py-3.5 text-[#fbf6ea]">
          <div>
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 text-[#f5e38c]" />
              <h2 className="font-display text-lg font-black tracking-wide uppercase">
                Exchange Standings
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-sky-100">
              Tap any trader to inspect their full portfolio &amp; stock certificates
            </p>
            <p className="mt-0.5 text-[11px] text-sky-100">
              Other players&apos; portfolios update after each bell
            </p>
          </div>
          <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-2.5 py-0.5 font-mono text-xs font-black text-[#1c1917]">
            {players.length} Traders
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#1c1917] bg-[#e4d6b8] font-mono text-[11px] font-bold uppercase tracking-wider text-stone-700">
                <th className="px-4 py-3 text-center">Online</th>
                <th className="px-4 py-3">Rank</th>
                <th className="px-5 py-3">Trader</th>
                <th className="px-5 py-3 text-right">Cash</th>
                <th className="px-5 py-3 text-right">Certificates</th>
                <th className="px-5 py-3 text-right">Dividends Earned</th>
                <th className="px-5 py-3 text-right">Net Worth</th>
                <th className="px-5 py-3 text-right">Return</th>
                <th className="px-5 py-3">Top Positions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-300">
              {ranked.map(
                ({ player, holdingsVal, netWorth, roi, topHoldings }, idx) => {
                  const isMe = player.id === activePlayerId;
                  const isOnline =
                    isMe ||
                    (typeof player.lastSeenAt === "number" &&
                      Date.now() - player.lastSeenAt < 35000);
                  return (
                    <tr
                      key={player.id}
                      onClick={() => setSelectedPlayerId(player.id)}
                      className={`cursor-pointer transition ${
                        isMe
                          ? "bg-[#f5e38c]/40 hover:bg-[#f5e38c]/65"
                          : "bg-[#fbf6ea] hover:bg-[#f4ebd9]"
                      }`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <span
                          title={isOnline ? "Online" : "Offline"}
                          className={`inline-block h-3 w-3 rounded-full border border-[#1c1917] ${
                            isOnline
                              ? "animate-pulse bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]"
                              : "bg-rose-500"
                          }`}
                        />
                      </td>
                      <td className="px-4 py-3.5 font-mono font-black">
                        {idx === 0 ? (
                          <span className="rounded border border-[#1c1917] bg-[#f4c44e] px-2 py-0.5 text-xs text-[#1c1917]">
                            #1
                          </span>
                        ) : (
                          <span className="text-stone-600">#{idx + 1}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-[#1c1917]">
                        <div className="flex items-center gap-2">
                          <span className="underline decoration-[#1973b8]/40 decoration-2 underline-offset-2">
                            {player.name}
                          </span>
                          <Eye className="h-3.5 w-3.5 text-[#1973b8]" />
                          {player.isAdmin && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#1c1917] bg-[#f5e38c] px-1.5 py-0.5 text-[10px] font-bold text-stone-800">
                              <Shield className="h-3 w-3" /> Host
                            </span>
                          )}
                          {player.loanOwed > 0 && (
                            <span className="rounded border border-rose-800 bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                              Loan: -{formatCurrency(player.loanOwed)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-stone-700">
                        {formatCurrency(player.cash)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-stone-700">
                        {formatCurrency(holdingsVal)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold tabular-nums text-amber-800">
                        {formatCurrency(player.totalDividendsEarned)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-black tabular-nums text-[#1c1917]">
                        {formatCurrency(netWorth)}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-mono font-black tabular-nums ${
                          roi >= 0 ? "text-emerald-800" : "text-rose-700"
                        }`}
                      >
                        {roi >= 0 ? "+" : ""}
                        {roi.toFixed(1)}%
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {topHoldings.length === 0 ? (
                            <span className="text-xs text-stone-500">All cash</span>
                          ) : (
                            topHoldings.map(({ stock, shares }) => (
                              <span
                                key={stock.id}
                                className="rounded border border-[#1c1917] bg-[#e4d6b8] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1c1917]"
                              >
                                {stock.symbol} {shares.toLocaleString()}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Trader Portfolio Pop-Up Modal */}
      {selectedEntry && (
        <div
          onClick={() => setSelectedPlayerId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1917]/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="retro-card relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl p-5 sm:p-6"
          >
            {/* Header */}
            <div className="mb-4 flex items-start justify-between gap-3 border-b-2 border-[#1c1917] pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-[#1c1917] bg-[#f4c44e] px-2 py-0.5 font-mono text-xs font-black text-[#1c1917]">
                    RANK #{selectedRank}
                  </span>
                  <h3 className="font-display text-2xl font-black text-[#1c1917]">
                    {selectedEntry.player.name}
                  </h3>
                  {selectedEntry.player.isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#1c1917] bg-[#f5e38c] px-1.5 py-0.5 text-[10px] font-bold text-stone-800">
                      <Shield className="h-3 w-3" /> Host
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-xs text-stone-600">
                  Public Exchange Portfolio Ledger
                </p>
              </div>
              <button
                onClick={() => setSelectedPlayerId(null)}
                className="rounded-lg border-2 border-[#1c1917] bg-[#e4d6b8] p-1.5 text-[#1c1917] transition hover:bg-[#f5e38c]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 4-Stat Summary */}
            <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border-2 border-[#1c1917] bg-[#d5e8cf] p-2.5">
                <div className="font-mono text-[10px] font-bold text-emerald-950/75 uppercase">
                  Cash
                </div>
                <div className="mt-0.5 font-mono text-sm font-black tabular-nums text-[#1c1917]">
                  {formatCurrency(selectedEntry.player.cash)}
                </div>
              </div>
              <div className="rounded-lg border-2 border-[#1c1917] bg-[#f8e7b5] p-2.5">
                <div className="font-mono text-[10px] font-bold text-amber-950/75 uppercase">
                  Stocks
                </div>
                <div className="mt-0.5 font-mono text-sm font-black tabular-nums text-[#1c1917]">
                  {formatCurrency(selectedEntry.holdingsVal)}
                </div>
              </div>
              <div className="rounded-lg border-2 border-[#1c1917] bg-[#fbf6ea] p-2.5">
                <div className="font-mono text-[10px] font-bold text-stone-600 uppercase">
                  Net Worth
                </div>
                <div className="mt-0.5 font-mono text-sm font-black tabular-nums text-[#1c1917]">
                  {formatCurrency(selectedEntry.netWorth)}
                </div>
                <div
                  className={`font-mono text-[10px] font-black tabular-nums ${
                    selectedEntry.roi >= 0 ? "text-emerald-800" : "text-rose-700"
                  }`}
                >
                  {selectedEntry.roi >= 0 ? "+" : ""}
                  {selectedEntry.roi.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg border-2 border-[#1c1917] bg-[#f6d5b2] p-2.5">
                <div className="font-mono text-[10px] font-bold text-amber-950/75 uppercase">
                  Dividends Earned
                </div>
                <div className="mt-0.5 font-mono text-sm font-black tabular-nums text-[#1c1917]">
                  {formatCurrency(selectedEntry.player.totalDividendsEarned)}
                </div>
              </div>
            </div>

            {/* Holdings List */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display text-sm font-black text-[#1c1917] uppercase">
                  <Award className="h-4 w-4 shrink-0 text-[#1973b8]" />
                  <span className="leading-none">
                    Current Stock Certificates ({selectedEntry.allHoldings.length})
                  </span>
                  <span className="relative bottom-px inline-flex self-end whitespace-nowrap font-mono text-[10px] font-bold leading-none normal-case tracking-normal text-stone-600">
                    — {viewingOwnPortfolio ? "Up to date" : "Updates after each bell"}
                  </span>
                </span>
                {selectedEntry.player.loanOwed > 0 && (
                  <span className="rounded border border-rose-800 bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-800">
                    Loan Owed: {formatCurrency(selectedEntry.player.loanOwed)}
                  </span>
                )}
              </div>

              {selectedEntry.allHoldings.length === 0 ? (
                <div className="rounded-lg border-2 border-dashed border-stone-400 bg-[#f4ebd9] p-6 text-center text-xs font-semibold text-stone-600">
                  {selectedEntry.player.name} is currently holding 100% cash (no stock
                  certificates).
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {selectedEntry.allHoldings.map(
                    ({ stock, shares, value, tint }) => {
                      const pct =
                        selectedEntry.holdingsVal > 0
                          ? (value / selectedEntry.holdingsVal) * 100
                          : 0;
                      return (
                        <div
                          key={stock.id}
                          style={{ backgroundColor: tint }}
                          className="rounded-lg border-2 border-[#1c1917] p-2.5 shadow-[2px_2px_0px_#1c1917]"
                        >
                          <div className="rounded border border-[#1c1917]/40 bg-white/40 p-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-display text-sm font-black text-[#1c1917]">
                                {stock.name}{" "}
                                <span className="font-mono text-[11px] font-bold text-stone-700">
                                  ({stock.symbol})
                                </span>
                              </div>
                              <span className="rounded border border-[#1c1917] bg-[#fbf6ea] px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums text-[#1c1917]">
                                {formatPointsAsDollars(stock.price)}
                              </span>
                            </div>

                            <div className="mt-2 flex items-baseline justify-between border-t border-dashed border-[#1c1917]/35 pt-1.5">
                              <div>
                                <div className="font-mono text-base font-black leading-none tabular-nums text-[#1c1917]">
                                  {shares.toLocaleString()}
                                </div>
                                <div className="mt-0.5 font-mono text-[9px] font-bold text-stone-700 uppercase">
                                  {shares === 1 ? "Share" : "Shares"}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-mono text-sm font-black leading-none tabular-nums text-emerald-900">
                                  {formatCurrency(value)}
                                </div>
                                <div className="mt-0.5 font-mono text-[10px] font-bold text-stone-700">
                                  {pct.toFixed(0)}% of stocks
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
