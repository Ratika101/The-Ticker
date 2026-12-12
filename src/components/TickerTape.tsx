"use client";

import React from "react";
import { Stock } from "@/lib/types";
import { formatPointsAsDollars } from "@/lib/engine";

interface TickerTapeProps {
  stocks: Stock[];
  onSelectStock: (stockId: string) => void;
}

export function TickerTape({ stocks, onSelectStock }: TickerTapeProps) {
  const items = [...stocks, ...stocks];

  return (
    <div className="w-full overflow-hidden border-b-[3px] border-[#1c1917] bg-[#1c1917] py-2 select-none">
      <div className="animate-ticker flex items-center gap-6 px-4">
        {items.map((stock, idx) => {
          const isUp = stock.lastAction === "UP";
          const isDown = stock.lastAction === "DOWN";
          const isDiv = stock.lastAction === "DIVIDEND";

          let badgeColor = "text-stone-400";
          let badgeText = "PAR";
          if (stock.lastSpecial === "SPLIT") {
            badgeColor = "text-sky-300 font-bold";
            badgeText = "⚡ 2:1 SPLIT";
          } else if (stock.lastSpecial === "CRASH") {
            badgeColor = "text-rose-400 font-bold";
            badgeText = "✕ OFF MKT";
          } else if (isUp) {
            badgeColor = "text-emerald-400";
            badgeText = `▲ +${stock.lastAmount}`;
          } else if (isDown) {
            badgeColor = "text-rose-400";
            badgeText = `▼ -${stock.lastAmount}`;
          } else if (isDiv) {
            badgeColor = "text-amber-300";
            badgeText = `◆ DIV ${stock.lastAmount}¢`;
          }

          return (
            <button
              key={`${stock.id}-${idx}`}
              onClick={() => onSelectStock(stock.id)}
              className="flex items-center gap-2 whitespace-nowrap rounded px-2 py-0.5 font-mono text-xs transition hover:bg-stone-800"
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/40"
                style={{ backgroundColor: stock.color }}
              />
              <span className="font-bold tracking-wider text-[#fbf6ea]">
                {stock.symbol}
              </span>
              <span className="tabular-nums text-[#f5e38c]">
                {formatPointsAsDollars(stock.price)}
              </span>
              <span className={`tabular-nums ${badgeColor}`}>{badgeText}</span>
              <span className="ml-2 text-stone-600">•</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
