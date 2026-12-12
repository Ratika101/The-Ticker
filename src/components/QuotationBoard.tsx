"use client";

import React from "react";
import { GameSettings, Player, Stock } from "@/lib/types";
import { formatCurrency, formatPointsAsDollars } from "@/lib/engine";
import { Zap, Skull } from "lucide-react";

interface QuotationBoardProps {
  stocks: Stock[];
  player: Player;
  settings: GameSettings;
  selectedStockId: string;
  onSelectStock: (stockId: string) => void;
}

/**
 * Vintage pastel column tints inspired by the 1937 Copp Clark board.
 */
const COLUMN_TINTS = [
  "#f4c44e", // Gold - warm ochre
  "#d8dde0", // Silver - vintage dove gray
  "#f5c2a3", // Oil - warm peach
  "#f3b7be", // Industrial - dusty rose
  "#b7d8b5", // Bonds - sage green
  "#f5e38c", // Grain - butter yellow
  "#b6d6ec", // Stock 7 - powder blue
  "#d2c2e8", // Stock 8 - vintage lavender
  "#b5e0dc", // Stock 9 - seafoam
  "#f2c9a0", // Stock 10 - apricot
];

/**
 * 200 (top) down to 0 (bottom) scale rows in 10-point increments.
 */
const SCALE_MARKS = [
  200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100, 90, 80, 70, 60, 50,
  40, 30, 20, 10, 0,
];

export function QuotationBoard({
  stocks,
  player,
  settings,
  selectedStockId,
  onSelectStock,
}: QuotationBoardProps) {
  const splitMax = settings.splitThreshold || 200;

  /**
   * Maps a price (0..splitMax) to a vertical percentage inside the padded track:
   * splitMax (200) -> 0% (top), 0 -> 100% (bottom).
   */
  const topPctFor = (val: number) => {
    const clamped = Math.max(0, Math.min(splitMax, val));
    return ((splitMax - clamped) / splitMax) * 100;
  };

  return (
    <div className="rounded-xl border-[3px] border-[#1c1917] bg-[#1973b8] p-2.5 shadow-[5px_5px_0px_#1c1917] sm:p-3.5">
      {/* Board Top Header */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[#fbf6ea]">
        <div>
          <h2 className="font-display text-lg font-black tracking-wide uppercase">
            Stock Quotation Board
          </h2>
          <p className="text-[11px] text-sky-100">
            Click any stock column to trade • Your holdings are highlighted with a star badge
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-sky-200/40 bg-[#115387] px-2 py-0.5 font-bold">
            {splitMax} = SPLIT
          </span>
          <span className="rounded border border-sky-200/40 bg-[#115387] px-2 py-0.5 font-bold">
            100 = PAR
          </span>
          <span className="rounded border border-sky-200/40 bg-[#115387] px-2 py-0.5 font-bold">
            0 = OFF MARKET
          </span>
        </div>
      </div>

      {/* Scrollable Inner Grid */}
      <div className="overflow-x-auto rounded-lg border-2 border-[#1c1917] bg-[#fbf6ea]">
        <div className="min-w-[740px]">
          {/* Column Headers (Stock Names + Owned Indicator) */}
          <div className="grid grid-cols-[48px_1fr_48px] border-b-2 border-[#1c1917] bg-[#fbf6ea]">
            <div className="flex items-center justify-center border-r border-[#1c1917] font-mono text-[10px] font-bold text-stone-600">
              PTS
            </div>
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${stocks.length}, minmax(0, 1fr))`,
              }}
            >
              {stocks.map((stock, idx) => {
                const owned = player.holdings[stock.id] || 0;
                const isSelected = stock.id === selectedStockId;
                const bg = COLUMN_TINTS[idx % COLUMN_TINTS.length];
                return (
                  <button
                    key={stock.id}
                    onClick={() => onSelectStock(stock.id)}
                    style={{ backgroundColor: bg }}
                    className={`relative flex flex-col items-center justify-center border-r border-[#1c1917]/50 px-1 py-2 text-center transition last:border-r-0 ${
                      isSelected
                        ? "ring-inset ring-[3px] ring-[#1c1917]"
                        : "hover:brightness-95"
                    }`}
                  >
                    <span className="font-mono text-xs font-black tracking-tight text-[#1c1917]">
                      {stock.symbol}
                    </span>
                    <span className="max-w-full truncate text-[10px] font-semibold text-stone-800">
                      {stock.name}
                    </span>
                    {owned > 0 ? (
                      <span className="mt-1 rounded bg-[#1c1917] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#f5e38c]">
                        ★ {owned >= 1000 ? `${(owned / 1000).toFixed(1)}k` : owned}
                      </span>
                    ) : (
                      <span className="mt-1 font-mono text-[9px] text-stone-700/60">
                        —
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-center border-l border-[#1c1917] font-mono text-[10px] font-bold text-stone-600">
              PTS
            </div>
          </div>

          {/* Main 200 (Top) -> 0 (Bottom) Vertical Board Track */}
          <div className="relative grid grid-cols-[48px_1fr_48px]">
            {/* Left Scale Numbers */}
            <div className="border-r-2 border-[#1c1917] bg-[#f7efde] py-5">
              <div className="relative h-[480px]">
                {SCALE_MARKS.map((mark) => {
                  const topPct = topPctFor(mark);
                  const isPar = mark === settings.parValue;
                  const isSplit = mark === splitMax;
                  const isOff = mark === 0;
                  return (
                    <div
                      key={`l-${mark}`}
                      style={{ top: `${topPct}%` }}
                      className={`absolute inset-x-0 -translate-y-1/2 text-center font-mono text-[10px] leading-none tabular-nums ${
                        isSplit
                          ? "bg-[#1973b8] py-1 font-black text-[#f5e38c]"
                          : isPar
                            ? "bg-[#1973b8] py-1 font-black text-white"
                            : isOff
                              ? "bg-rose-700 py-1 font-black text-white"
                              : "font-bold text-stone-700"
                      }`}
                    >
                      {mark}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 10 Vertical Stock Columns */}
            <div className="relative">
              {/* Full-height column pastel backgrounds */}
              <div
                className="absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${stocks.length}, minmax(0, 1fr))`,
                }}
              >
                {stocks.map((stock, idx) => {
                  const bg = COLUMN_TINTS[idx % COLUMN_TINTS.length];
                  const isSelected = stock.id === selectedStockId;
                  const owned = player.holdings[stock.id] || 0;
                  return (
                    <button
                      key={`col-bg-${stock.id}`}
                      type="button"
                      onClick={() => onSelectStock(stock.id)}
                      style={{ backgroundColor: bg }}
                      className={`relative h-full border-r border-[#1c1917]/40 transition last:border-r-0 ${
                        isSelected
                          ? "brightness-105 ring-inset ring-[3px] ring-[#1c1917]"
                          : "hover:brightness-95"
                      }`}
                      title={`${stock.name} (${stock.symbol}): ${formatPointsAsDollars(stock.price)}`}
                    >
                      {owned > 0 && (
                        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-[#1c1917]/15" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Padded Inner Coordinate Frame (matches Left & Right scales pixel-for-pixel) */}
              <div className="pointer-events-none relative py-5">
                <div className="relative h-[480px]">
                  {/* Horizontal Grid Lines (inside columns only, never cutting side numbers) */}
                  {SCALE_MARKS.map((mark) => {
                    const topPct = topPctFor(mark);
                    const isPar = mark === settings.parValue;
                    const isSplit = mark === splitMax;
                    const isOff = mark === 0;
                    return (
                      <div
                        key={`grid-${mark}`}
                        style={{ top: `${topPct}%` }}
                        className={`absolute left-0 right-0 z-10 ${
                          isSplit
                            ? "border-t-[3px] border-[#1973b8]"
                            : isPar
                              ? "border-t-[3px] border-[#1973b8]"
                              : isOff
                                ? "border-t-[3px] border-rose-700"
                                : "border-t border-[#1c1917]/20"
                        }`}
                      />
                    );
                  })}

                  {/* SPLIT Banner right on the 200 line */}
                  <div
                    style={{ top: `${topPctFor(splitMax)}%` }}
                    className="absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded border-2 border-[#1c1917] bg-[#1973b8] px-3 py-0.5 font-mono text-[10px] font-black tracking-[0.2em] text-[#f5e38c] uppercase shadow-sm"
                  >
                    ★ SPLIT 2-FOR-1 ({splitMax}) ★
                  </div>

                  {/* Vintage Watermarks (Top = Dividend Paying >100, Bottom = Not Payable <=100) */}
                  <div className="absolute inset-x-0 top-[25%] z-10 flex justify-center">
                    <span className="select-none font-display text-lg font-black tracking-[0.22em] text-[#1c1917]/[0.11] uppercase sm:text-2xl">
                      Dividend Paying Stocks
                    </span>
                  </div>
                  <div className="absolute inset-x-0 top-[75%] z-10 flex justify-center">
                    <span className="select-none font-display text-lg font-black tracking-[0.22em] text-[#1c1917]/[0.11] uppercase sm:text-2xl">
                      Dividends Not Payable
                    </span>
                  </div>

                  {/* PAR Band right on the 100 line */}
                  <div
                    style={{ top: `${topPctFor(settings.parValue)}%` }}
                    className="absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded border border-[#1c1917] bg-[#1973b8] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-widest text-[#fbf6ea] uppercase shadow-sm"
                  >
                    PAR {settings.parValue} ($1.00)
                  </div>

                  {/* OFF MARKET Banner right on the 0 line */}
                  <div
                    style={{ top: `${topPctFor(0)}%` }}
                    className="absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded border-2 border-[#1c1917] bg-rose-700 px-3 py-0.5 font-mono text-[10px] font-black tracking-[0.2em] text-[#fbf6ea] uppercase shadow-sm"
                  >
                    ★ OFF MARKET — WIPEOUT (0) ★
                  </div>

                  {/* Individual Stock Pawns */}
                  <div
                    className="relative grid h-full"
                    style={{
                      gridTemplateColumns: `repeat(${stocks.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {stocks.map((stock) => {
                      const isSelected = stock.id === selectedStockId;
                      const owned = player.holdings[stock.id] || 0;
                      const topPct = topPctFor(stock.price);

                      return (
                        <div key={`peg-col-${stock.id}`} className="relative h-full">
                          <button
                            type="button"
                            onClick={() => onSelectStock(stock.id)}
                            style={{ top: `${topPct}%` }}
                            className="pointer-events-auto absolute left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out"
                            title={`${stock.name} (${stock.symbol}): ${formatPointsAsDollars(stock.price)}`}
                          >
                            <div
                              className={`flex flex-col items-center rounded-full border-2 border-[#1c1917] px-2 py-1 shadow-[2px_2px_0px_#1c1917] ${
                                isSelected
                                  ? "scale-110 bg-[#1c1917] text-[#fbf6ea]"
                                  : owned > 0
                                    ? "bg-[#fbf6ea] text-[#1c1917] ring-2 ring-[#1973b8]"
                                    : "bg-[#fbf6ea] text-[#1c1917]"
                              }`}
                            >
                              <div className="flex items-center gap-1">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#1c1917]"
                                  style={{ backgroundColor: stock.color }}
                                />
                                <span className="font-mono text-[11px] font-black leading-none tabular-nums">
                                  {stock.price}
                                </span>
                              </div>
                            </div>

                            {stock.lastAction && (
                              <div
                                className={`mt-0.5 whitespace-nowrap rounded border border-[#1c1917] px-1 py-0.2 text-center font-mono text-[9px] font-bold leading-tight shadow-sm ${
                                  stock.lastSpecial === "SPLIT"
                                    ? "bg-[#1973b8] text-white"
                                    : stock.lastSpecial === "CRASH"
                                      ? "bg-rose-700 text-white"
                                      : stock.lastAction === "UP"
                                        ? "bg-emerald-700 text-white"
                                        : stock.lastAction === "DOWN"
                                          ? "bg-rose-700 text-white"
                                          : "bg-amber-400 text-[#1c1917]"
                                }`}
                              >
                                {stock.lastSpecial === "SPLIT" ? (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Zap className="h-2.5 w-2.5" /> SPLIT
                                  </span>
                                ) : stock.lastSpecial === "CRASH" ? (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Skull className="h-2.5 w-2.5" /> CRASH
                                  </span>
                                ) : stock.lastAction === "UP" ? (
                                  `+${stock.lastAmount}`
                                ) : stock.lastAction === "DOWN" ? (
                                  `-${stock.lastAmount}`
                                ) : (
                                  `DIV ${stock.lastAmount}¢`
                                )}
                              </div>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Scale Numbers */}
            <div className="border-l-2 border-[#1c1917] bg-[#f7efde] py-5">
              <div className="relative h-[480px]">
                {SCALE_MARKS.map((mark) => {
                  const topPct = topPctFor(mark);
                  const isPar = mark === settings.parValue;
                  const isSplit = mark === splitMax;
                  const isOff = mark === 0;
                  return (
                    <div
                      key={`r-${mark}`}
                      style={{ top: `${topPct}%` }}
                      className={`absolute inset-x-0 -translate-y-1/2 text-center font-mono text-[10px] leading-none tabular-nums ${
                        isSplit
                          ? "bg-[#1973b8] py-1 font-black text-[#f5e38c]"
                          : isPar
                            ? "bg-[#1973b8] py-1 font-black text-white"
                            : isOff
                              ? "bg-rose-700 py-1 font-black text-white"
                              : "font-bold text-stone-700"
                      }`}
                    >
                      {mark}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Owned Value Footer Row */}
          <div className="grid grid-cols-[48px_1fr_48px] border-t-2 border-[#1c1917] bg-[#f7efde]">
            <div className="flex items-center justify-center border-r border-[#1c1917] font-mono text-[9px] font-bold text-stone-600">
              VAL
            </div>
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${stocks.length}, minmax(0, 1fr))`,
              }}
            >
              {stocks.map((stock) => {
                const owned = player.holdings[stock.id] || 0;
                const val = (owned * stock.price) / 100;
                return (
                  <button
                    key={`foot-${stock.id}`}
                    onClick={() => onSelectStock(stock.id)}
                    className="border-r border-[#1c1917]/30 px-1 py-1.5 text-center font-mono text-[10px] last:border-r-0 hover:bg-[#e8dcc2]"
                  >
                    <div className="font-bold text-[#1c1917]">
                      {formatPointsAsDollars(stock.price)}
                    </div>
                    <div
                      className={`text-[9px] ${
                        owned > 0 ? "font-bold text-emerald-800" : "text-stone-400"
                      }`}
                    >
                      {owned > 0 ? formatCurrency(val) : "—"}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-center border-l border-[#1c1917] font-mono text-[9px] font-bold text-stone-600">
              VAL
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
