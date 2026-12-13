"use client";

import React from "react";
import { TickLog } from "@/lib/types";
import { formatCurrency, formatPointsAsDollars } from "@/lib/engine";
import { Zap, Skull, Coins, TrendingUp, TrendingDown } from "lucide-react";

interface MarketLogProps {
  logs: TickLog[];
}

function formatLogTimestamp(raw: string): string {
  // Handle ISO timestamps by formatting in the viewer's local timezone
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime()) && raw.includes("T")) {
    return parsed.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  return raw;
}

export function MarketLog({ logs }: MarketLogProps) {
  if (logs.length === 0) {
    return (
      <div className="retro-card rounded-xl p-12 text-center">
        <p className="font-display text-lg font-black text-[#1c1917]">
          No Market Bells Have Rung Yet
        </p>
        <p className="mt-1 text-xs text-stone-600">
          Click <span className="font-bold text-[#1973b8]">Ring Bell</span> in the top
          bar to roll all 10 stocks for Breakfast, Lunch, or Dinner!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {logs.map((log) => (
        <div key={log.tickNumber} className="retro-card overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b-2 border-[#1c1917] bg-[#1973b8] px-4 py-2.5 text-[#fbf6ea]">
            <div className="flex items-center gap-3">
              <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-2 py-0.5 font-mono text-xs font-black text-[#1c1917]">
                BELL #{log.tickNumber}
              </span>
              <span className="font-display text-base font-black tracking-wide uppercase">
                {log.sessionLabel}
              </span>
            </div>
            <span className="font-mono text-xs text-sky-100">
              {formatLogTimestamp(log.timestamp)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#1c1917] bg-[#e4d6b8] font-mono text-[10px] font-bold uppercase tracking-wider text-stone-700">
                  <th className="px-4 py-2">Stock</th>
                  <th className="px-4 py-2">Roll Result</th>
                  <th className="px-4 py-2 text-right">Old</th>
                  <th className="px-4 py-2 text-right">New</th>
                  <th className="px-4 py-2">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-300 font-mono">
                {log.results.map((r) => {
                  const isBigMove = r.action !== "DIVIDEND" && r.amount >= 50;
                  return (
                    <tr
                      key={r.stockId}
                      className={
                        r.special === "SPLIT"
                          ? "bg-sky-100"
                          : r.special === "CRASH"
                            ? "bg-rose-100"
                            : isBigMove
                              ? "bg-amber-100/70"
                              : "bg-[#fbf6ea]"
                      }
                    >
                      <td className="px-4 py-2 font-sans">
                        <span className="font-mono font-black text-[#1c1917]">
                          {r.symbol}
                        </span>
                        <span className="ml-2 font-medium text-stone-700">
                          {r.stockName}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        {r.action === "UP" && (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                            <TrendingUp className="h-3.5 w-3.5" />
                            UP +{r.amount} pts
                          </span>
                        )}
                        {r.action === "DOWN" && (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                            <TrendingDown className="h-3.5 w-3.5" />
                            DOWN -{r.amount} pts
                          </span>
                        )}
                        {r.action === "DIVIDEND" && (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                            <Coins className="h-3.5 w-3.5" />
                            DIVIDEND {r.amount}¢
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-stone-600">
                        {formatPointsAsDollars(r.oldPrice)}
                      </td>
                      <td className="px-4 py-2 text-right font-black tabular-nums text-[#1c1917]">
                        {formatPointsAsDollars(r.newPrice)}
                      </td>
                      <td className="px-4 py-2 font-sans">
                        {r.special === "SPLIT" && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#1c1917] bg-[#1973b8] px-2 py-0.5 text-[11px] font-bold text-white">
                            <Zap className="h-3 w-3" /> 2:1 SPLIT (Hit {r.rawNewPrice} → Reset 100)
                          </span>
                        )}
                        {r.special === "CRASH" && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#1c1917] bg-rose-700 px-2 py-0.5 text-[11px] font-bold text-white">
                            <Skull className="h-3 w-3" /> OFF MARKET (Hit {r.rawNewPrice} → Reset 100)
                          </span>
                        )}
                        {r.action === "DIVIDEND" && r.dividendPaidTotal > 0 && (
                          <span className="font-bold text-emerald-800">
                            Paid {formatCurrency(r.dividendPaidTotal)} total
                          </span>
                        )}
                        {r.action === "DIVIDEND" && r.dividendPaidTotal === 0 && (
                          <span className="text-stone-500">No holders</span>
                        )}
                        {r.special === "NONE" && isBigMove && (
                          <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-1.5 py-0.5 text-[10px] font-black text-[#1c1917]">
                            BIG SWING
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
