"use client";

import React, { useState, useMemo } from "react";
import { GameSettings, Player, SpecialEvent, Stock, TickLog } from "@/lib/types";
import { formatCurrency, formatPointsAsDollars } from "@/lib/engine";
import { Sparkline } from "./Sparkline";
import { ArrowUpRight, ArrowDownRight, Coins, AlertTriangle } from "lucide-react";

interface TradeTicketProps {
  stock: Stock;
  player: Player;
  settings: GameSettings;
  logs?: TickLog[];
  onTrade: (stockId: string, side: "BUY" | "SELL", shares: number) => void;
}

const QUICK_BLOCKS = [500, 1000, 2000, 5000];

export function TradeTicket({
  stock,
  player,
  settings,
  logs = [],
  onTrade,
}: TradeTicketProps) {
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [sharesInput, setSharesInput] = useState<string>("500");

  const ownedShares = player.holdings[stock.id] || 0;
  const pricePerShare = stock.price / 100;
  const maxBuyShares =
    pricePerShare > 0 ? Math.floor(player.cash / pricePerShare) : 0;

  const shares = Math.max(0, Math.floor(Number(sharesInput) || 0));
  const orderTotal = Number((shares * pricePerShare).toFixed(2));

  const cooldownRemainingSec = useMemo(() => {
    if (!settings.tradeCooldownMinutes || !player.lastTradeAt) return 0;
    const elapsedMs = Date.now() - player.lastTradeAt;
    const reqMs = settings.tradeCooldownMinutes * 60 * 1000;
    return Math.max(0, Math.ceil((reqMs - elapsedMs) / 1000));
  }, [settings.tradeCooldownMinutes, player.lastTradeAt]);

  const canExecute =
    settings.status === "RUNNING" &&
    cooldownRemainingSec === 0 &&
    shares > 0 &&
    (side === "BUY" ? orderTotal <= player.cash + 0.001 : shares <= ownedShares);

  // Backfill split/crash event markers from Market Tape logs for older history points
  const enrichedHistory = useMemo(() => {
    if (!logs.length) return stock.history;
    const specialByTick = new Map<number, "SPLIT" | "CRASH">();
    for (const log of logs) {
      const r = log.results.find((res) => res.stockId === stock.id);
      if (r && (r.special === "SPLIT" || r.special === "CRASH")) {
        specialByTick.set(log.tickNumber, r.special);
      }
    }
    return stock.history.map((pt) => {
      const resolvedSpecial: SpecialEvent =
        pt.special && pt.special !== "NONE"
          ? pt.special
          : specialByTick.get(pt.tick) || "NONE";
      return {
        ...pt,
        special: resolvedSpecial,
      };
    });
  }, [stock.history, stock.id, logs]);

  const isAbovePar = stock.price > settings.parValue;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canExecute) return;
    onTrade(stock.id, side, shares);
  };

  return (
    <div className="retro-card rounded-xl p-5">
      {/* Vintage Broker Slip Banner */}
      <div className="mb-3 flex items-center justify-between border-b-2 border-[#1c1917] pb-2">
        <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-stone-600 uppercase">
          Broker&apos;s Order Ticket
        </span>
        <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1c1917]">
          PAR {settings.parValue}
        </span>
      </div>

      {/* Stock Header */}
      <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#292524]/30 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-3.5 w-3.5 rounded-full border-2 border-[#1c1917]"
              style={{ backgroundColor: stock.color }}
            />
            <h2 className="font-display text-xl font-black tracking-tight text-[#1c1917]">
              {stock.name}
            </h2>
            <span className="rounded border border-[#1c1917] bg-[#e4d6b8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1c1917]">
              {stock.symbol}
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold">
            {isAbovePar ? (
              <span className="text-emerald-800">
                ● Dividend Paying Zone (&gt; {settings.parValue} pts)
              </span>
            ) : (
              <span className="text-amber-800">
                ● At or Below Par — Always Moves (No Dividends)
              </span>
            )}
          </p>
        </div>

        <div className="text-right">
          <div className="font-mono text-2xl font-black tabular-nums text-[#1c1917]">
            {formatPointsAsDollars(stock.price)}
          </div>
          <div className="font-mono text-xs font-bold tabular-nums text-stone-600">
            {stock.price} pts
          </div>
        </div>
      </div>

      {/* Vintage Paper Chart */}
      <div className="my-3.5 rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-3">
        <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-stone-600">
          <span>Quotation History</span>
          <span className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#1973b8]">
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#1c1917] bg-[#1973b8] text-[8px] font-black text-white">
                S
              </span>
              {stock.splits}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700">
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#1c1917] bg-rose-700 text-[8px] font-black text-white">
                ✕
              </span>
              {stock.crashes}
            </span>
          </span>
        </div>
        <Sparkline
          data={enrichedHistory}
          color={stock.color}
          parValue={settings.parValue}
          splitThreshold={settings.splitThreshold}
          height={120}
          showAxes
        />
      </div>

      {/* Your Position Box */}
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg border-2 border-[#1c1917] bg-[#c6e2c4]/60 p-3 text-xs">
        <div>
          <div className="font-mono text-[10px] font-bold tracking-wider text-stone-700 uppercase">
            You Hold
          </div>
          <div className="mt-0.5 font-mono text-base font-black tabular-nums text-[#1c1917]">
            {ownedShares.toLocaleString()} {ownedShares === 1 ? "share" : "shares"}
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono text-[10px] font-bold tracking-wider text-stone-700 uppercase">
            Market Value
          </div>
          <div className="mt-0.5 font-mono text-base font-black tabular-nums text-emerald-900">
            {formatCurrency(ownedShares * pricePerShare)}
          </div>
        </div>
      </div>

      {/* Buy / Sell Tabs */}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSide("BUY")}
          className={`retro-btn flex items-center justify-center gap-1.5 rounded-lg py-2 font-mono text-xs font-black uppercase tracking-wider ${
            side === "BUY"
              ? "bg-emerald-700 text-[#fbf6ea]"
              : "bg-[#e4d6b8] text-stone-700"
          }`}
        >
          <ArrowUpRight className="h-4 w-4" />
          Buy {stock.symbol}
        </button>
        <button
          type="button"
          onClick={() => setSide("SELL")}
          className={`retro-btn flex items-center justify-center gap-1.5 rounded-lg py-2 font-mono text-xs font-black uppercase tracking-wider ${
            side === "SELL"
              ? "bg-rose-700 text-[#fbf6ea]"
              : "bg-[#e4d6b8] text-stone-700"
          }`}
        >
          <ArrowDownRight className="h-4 w-4" />
          Sell {stock.symbol}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <label className="text-stone-700">Number of Shares</label>
            <span className="font-mono text-stone-600">
              {side === "BUY"
                ? `Max: ${maxBuyShares.toLocaleString()}`
                : `Owned: ${ownedShares.toLocaleString()}`}
            </span>
          </div>
          <input
            type="number"
            min={0}
            step={1}
            value={sharesInput}
            onChange={(e) => setSharesInput(e.target.value)}
            className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-3 py-2 font-mono text-base font-bold text-[#1c1917] outline-none focus:border-[#1973b8]"
          />

          {/* Classic Certificate Share Blocks */}
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {QUICK_BLOCKS.map((amt) => {
              const active = shares === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSharesInput(String(amt))}
                  className={`rounded border-2 border-[#1c1917] py-1 font-mono text-[11px] transition ${
                    active
                      ? "bg-[#1973b8] font-black text-[#fbf6ea]"
                      : "bg-[#f4ebd9] font-bold text-[#1c1917] hover:bg-[#f5e38c]"
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}k` : amt}
                </button>
              );
            })}
            {(() => {
              const maxForSide = side === "BUY" ? maxBuyShares : ownedShares;
              const isMaxActive = maxForSide > 0 && shares === maxForSide;
              return (
                <button
                  type="button"
                  onClick={() => setSharesInput(String(maxForSide))}
                  className={`rounded border-2 border-[#1c1917] py-1 font-mono text-[11px] transition ${
                    isMaxActive
                      ? "bg-[#1973b8] font-black text-[#fbf6ea]"
                      : "bg-[#f4ebd9] font-bold text-[#1c1917] hover:bg-[#f5e38c]"
                  }`}
                >
                  MAX
                </button>
              );
            })()}
          </div>
        </div>

        {/* Order Summary */}
        <div className="space-y-1.5 rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-3 text-xs">
          <div className="flex justify-between text-stone-700">
            <span>Market Price</span>
            <span className="font-mono font-bold tabular-nums text-[#1c1917]">
              {formatPointsAsDollars(stock.price)} / share
            </span>
          </div>
          <div className="flex justify-between text-stone-700">
            <span>Total {side === "BUY" ? "Cost" : "Proceeds"}</span>
            <span className="font-mono text-sm font-black tabular-nums text-[#1c1917]">
              {formatCurrency(orderTotal)}
            </span>
          </div>
          <div className="flex justify-between border-t border-dashed border-stone-400 pt-1.5 text-stone-700">
            <span>Cash on Hand</span>
            <span className="font-mono font-bold tabular-nums text-emerald-800">
              {formatCurrency(player.cash)}
            </span>
          </div>
        </div>

        {settings.status === "PAUSED" && (
          <div className="flex items-center gap-2 rounded-lg border-2 border-amber-700 bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Market is currently paused by Admin.
          </div>
        )}

        {cooldownRemainingSec > 0 && (
          <div className="flex items-center gap-2 rounded-lg border-2 border-amber-700 bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Trade cooldown active ({cooldownRemainingSec}s left).
          </div>
        )}

        <button
          type="submit"
          disabled={!canExecute}
          className={`retro-btn flex w-full items-center justify-center gap-2 rounded-lg py-3 font-mono text-sm font-black uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40 ${
            side === "BUY"
              ? "bg-emerald-700 text-[#fbf6ea]"
              : "bg-rose-700 text-[#fbf6ea]"
          }`}
        >
          <Coins className="h-4 w-4" />
          {side === "BUY"
            ? `Buy ${shares.toLocaleString()} ${stock.symbol}`
            : `Sell ${shares.toLocaleString()} ${stock.symbol}`}
        </button>
      </form>
    </div>
  );
}
