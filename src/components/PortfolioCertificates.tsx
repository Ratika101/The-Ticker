"use client";

import React from "react";
import { Player, Stock } from "@/lib/types";
import { formatCurrency, formatPointsAsDollars } from "@/lib/engine";
import { Award } from "lucide-react";

interface PortfolioCertificatesProps {
  player: Player;
  stocks: Stock[];
  selectedStockId: string;
  onSelectStock: (stockId: string) => void;
}

const CERT_TINTS = [
  "#f8d77a", // Gold
  "#e2e6e8", // Silver
  "#f7cfb5", // Oil
  "#f6c4ca", // Industrial
  "#c6e2c4", // Bonds
  "#f9eb9f", // Grain
  "#c4e0f2", // Stock 7
  "#dcd0ee", // Stock 8
  "#c4e8e5", // Stock 9
  "#f6d5b2", // Stock 10
];

export function PortfolioCertificates({
  player,
  stocks,
  selectedStockId,
  onSelectStock,
}: PortfolioCertificatesProps) {
  const heldEntries = stocks
    .map((stock, idx) => {
      const shares = player.holdings[stock.id] || 0;
      const value = Number(((shares * stock.price) / 100).toFixed(2));
      return { stock, shares, value, tint: CERT_TINTS[idx % CERT_TINTS.length] };
    })
    .filter((entry) => entry.shares > 0)
    .sort((a, b) => b.value - a.value);

  const totalHoldingsVal = heldEntries.reduce((sum, e) => sum + e.value, 0);

  return (
    <div className="retro-card rounded-xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-[#292524]/30 pb-2.5">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[#1973b8]" />
          <h2 className="font-display text-base font-black tracking-wide text-[#1c1917] uppercase">
            Your Stock Certificates
          </h2>
          <span className="rounded-full border border-[#1c1917] bg-[#1973b8] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#fbf6ea]">
            {heldEntries.length} {heldEntries.length === 1 ? "Stock" : "Stocks"} Held
          </span>
        </div>
        <div className="font-mono text-xs font-bold text-stone-700">
          Total Certificate Value:{" "}
          <span className="text-sm text-emerald-800">
            {formatCurrency(totalHoldingsVal)}
          </span>
        </div>
      </div>

      {heldEntries.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-stone-400 bg-[#f4ebd9] px-4 py-6 text-center">
          <p className="font-display text-sm font-bold text-stone-700">
            Your Vault is Empty — You Don&apos;t Hold Any Stock Certificates Yet
          </p>
          <p className="mt-1 text-xs text-stone-600">
            Click any stock column on the Quotation Board below and use the Broker&apos;s
            Order Ticket to buy your first shares!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {heldEntries.map(({ stock, shares, value, tint }) => {
            const isSelected = stock.id === selectedStockId;
            const shareOfPortfolio =
              totalHoldingsVal > 0 ? (value / totalHoldingsVal) * 100 : 0;

            return (
              <button
                key={stock.id}
                onClick={() => onSelectStock(stock.id)}
                style={{ backgroundColor: tint }}
                className={`group relative rounded-lg border-2 border-[#1c1917] p-3 text-left transition ${
                  isSelected
                    ? "ring-2 ring-[#1973b8] ring-offset-2 ring-offset-[#fbf6ea] shadow-[3px_3px_0px_#1c1917]"
                    : "shadow-[2px_2px_0px_#1c1917] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#1c1917]"
                }`}
              >
                {/* Ornate inner certificate frame */}
                <div className="rounded border border-[#1c1917]/40 bg-white/35 p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] font-bold tracking-widest text-stone-700 uppercase">
                        Stock Certificate
                      </div>
                      <div className="font-display text-base font-black leading-tight text-[#1c1917]">
                        {stock.name}{" "}
                        <span className="font-mono text-xs font-bold text-stone-700">
                          ({stock.symbol})
                        </span>
                      </div>
                    </div>
                    <span className="rounded border border-[#1c1917] bg-[#fbf6ea] px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums text-[#1c1917]">
                      {formatPointsAsDollars(stock.price)}
                    </span>
                  </div>

                  {/* Big Share Count & Dollar Value */}
                  <div className="mt-2.5 flex items-baseline justify-between border-t border-dashed border-[#1c1917]/35 pt-2">
                    <div>
                      <div className="font-mono text-lg font-black leading-none tabular-nums text-[#1c1917]">
                        {shares.toLocaleString()}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] font-bold tracking-wider text-stone-700 uppercase">
                        Shares Held
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-base font-black leading-none tabular-nums text-emerald-900">
                        {formatCurrency(value)}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] font-bold text-stone-700">
                        {shareOfPortfolio.toFixed(0)}% of holdings
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
