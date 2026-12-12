"use client";

import React, { useState } from "react";
import { GameSettings, GameState, Stock } from "@/lib/types";
import { getMovementBuckets } from "@/lib/engine";
import {
  Sliders,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Bell,
  Users,
  Plus,
  Trash2,
  BarChart3,
} from "lucide-react";

interface AdminPanelProps {
  state: GameState;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdateStock: (stockId: string, patch: Partial<Stock>) => void;
  onRingBell: () => void;
  onResetGame: () => void;
  onAddPlayer: (name: string) => void;
  onRemovePlayer: (playerId: string) => void;
}

export function AdminPanel({
  state,
  onUpdateSettings,
  onUpdateStock,
  onRingBell,
  onResetGame,
  onAddPlayer,
  onRemovePlayer,
}: AdminPanelProps) {
  const { settings, stocks, players } = state;
  const [newPlayerName, setNewPlayerName] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const buckets = getMovementBuckets(settings);

  const handleScheduleTimeChange = (idx: 0 | 1 | 2, val: string) => {
    const next: [string, string, string] = [...settings.scheduleTimes];
    next[idx] = val;
    onUpdateSettings({ scheduleTimes: next });
  };

  const handleScheduleLabelChange = (idx: 0 | 1 | 2, val: string) => {
    const next: [string, string, string] = [...settings.scheduleLabels];
    next[idx] = val;
    onUpdateSettings({ scheduleLabels: next });
  };

  const handleAddPlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;
    onAddPlayer(trimmed);
    setNewPlayerName("");
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="retro-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-black text-[#1c1917] uppercase">
            <Sliders className="h-5 w-5 text-[#1973b8]" />
            Broker&apos;s Admin Panel
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Changes apply immediately. Tune the daily bells, weighted curve, stocks, and rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() =>
              onUpdateSettings({
                status: settings.status === "RUNNING" ? "PAUSED" : "RUNNING",
              })
            }
            className={`retro-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-black uppercase tracking-wider ${
              settings.status === "RUNNING"
                ? "bg-[#f5e38c] text-[#1c1917]"
                : "bg-emerald-700 text-[#fbf6ea]"
            }`}
          >
            {settings.status === "RUNNING" ? (
              <>
                <Pause className="h-4 w-4" /> Pause Market
              </>
            ) : (
              <>
                <Play className="h-4 w-4" /> Resume Market
              </>
            )}
          </button>

          <button
            onClick={onRingBell}
            className="retro-btn inline-flex items-center gap-2 rounded-lg bg-[#1973b8] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#fbf6ea]"
          >
            <Bell className="h-4 w-4" /> Ring Bell Now
          </button>

          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="retro-btn inline-flex items-center gap-2 rounded-lg bg-rose-100 px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-rose-800"
            >
              <RotateCcw className="h-4 w-4" /> Reset Game
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border-2 border-rose-800 bg-rose-100 px-3 py-1.5">
              <span className="text-xs font-bold text-rose-900">Reset all?</span>
              <button
                onClick={() => {
                  onResetGame();
                  setConfirmReset(false);
                }}
                className="rounded border border-[#1c1917] bg-rose-700 px-2.5 py-1 text-xs font-bold text-white"
              >
                Yes
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="rounded border border-[#1c1917] bg-[#fbf6ea] px-2.5 py-1 text-xs font-bold text-stone-800"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Grid: Schedule + Weighted Curve */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Market Schedule & General */}
        <div className="retro-card rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-display text-base font-black text-[#1c1917] uppercase">
            <Clock className="h-4 w-4 text-[#1973b8]" />
            Game Info & 3 Daily Bells
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Game Title
              </label>
              <input
                type="text"
                value={settings.gameName}
                onChange={(e) => onUpdateSettings({ gameName: e.target.value })}
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] outline-none focus:border-[#1973b8]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Game End Date
              </label>
              <input
                type="date"
                value={settings.endDate}
                onChange={(e) => onUpdateSettings({ endDate: e.target.value })}
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] outline-none focus:border-[#1973b8]"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-stone-600">
              Daily Market Ticks (Breakfast / Lunch / Dinner)
            </div>
            {([0, 1, 2] as const).map((idx) => (
              <div key={idx} className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={settings.scheduleLabels[idx]}
                  onChange={(e) => handleScheduleLabelChange(idx, e.target.value)}
                  className="col-span-2 rounded-lg border-2 border-[#1c1917] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c1917] outline-none focus:border-[#1973b8]"
                />
                <input
                  type="time"
                  value={settings.scheduleTimes[idx]}
                  onChange={(e) => handleScheduleTimeChange(idx, e.target.value)}
                  className="rounded-lg border-2 border-[#1c1917] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#1c1917] outline-none focus:border-[#1973b8]"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t-2 border-dashed border-stone-300 pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-stone-700">
                Starting Cash ($)
              </label>
              <input
                type="number"
                value={settings.startingCash}
                onChange={(e) =>
                  onUpdateSettings({
                    startingCash: Math.max(100, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1c1917]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-stone-700">
                Split Price (pts)
              </label>
              <input
                type="number"
                value={settings.splitThreshold}
                onChange={(e) =>
                  onUpdateSettings({
                    splitThreshold: Math.max(110, Number(e.target.value) || 200),
                  })
                }
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1c1917]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-stone-700">
                Cooldown (min)
              </label>
              <input
                type="number"
                min={0}
                value={settings.tradeCooldownMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    tradeCooldownMinutes: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1c1917]"
              />
            </div>
          </div>
        </div>

        {/* Weighted Probability Lab */}
        <div className="retro-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-base font-black text-[#1c1917] uppercase">
              <BarChart3 className="h-4 w-4 text-[#1973b8]" />
              Weighted Movement Curve
            </div>
            <span className="rounded border border-[#1c1917] bg-[#f5e38c] px-2 py-0.5 font-mono text-xs font-black text-[#1c1917]">
              {settings.volatilityDecay.toFixed(2)}
            </span>
          </div>

          <p className="text-xs text-stone-600">
            Higher point jumps have lower probability. Slide left for calmer days or right for wilder 50–100 pt swings.
          </p>

          <div>
            <input
              type="range"
              min={0.6}
              max={0.95}
              step={0.01}
              value={settings.volatilityDecay}
              onChange={(e) =>
                onUpdateSettings({ volatilityDecay: Number(e.target.value) })
              }
              className="w-full accent-[#1973b8]"
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] font-bold text-stone-600">
              <span>Calm (0.60)</span>
              <span>Balanced (0.80)</span>
              <span>Wild (0.95)</span>
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-3.5">
            {buckets.map((b) => {
              const pct = b.prob * 100;
              return (
                <div key={b.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-xs">
                    <span className="font-bold text-stone-700">{b.label}</span>
                    <span className="font-black text-[#1c1917]">
                      {pct >= 1
                        ? `${pct.toFixed(1)}%`
                        : pct >= 0.01
                          ? `${pct.toFixed(2)}%`
                          : `${pct.toFixed(4)}%`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#1c1917] bg-white">
                    <div
                      className="h-full bg-[#1973b8] transition-all duration-200"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-emerald-800">
                Up Weight
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={settings.upWeight}
                onChange={(e) =>
                  onUpdateSettings({ upWeight: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1c1917]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-rose-800">
                Down Weight
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={settings.downWeight}
                onChange={(e) =>
                  onUpdateSettings({
                    downWeight: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1c1917]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-amber-800">
                Div Weight (&gt;100)
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={settings.dividendWeight}
                onChange={(e) =>
                  onUpdateSettings({
                    dividendWeight: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-lg border-2 border-[#1c1917] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1c1917]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 10 Stocks Editor */}
      <div className="retro-card rounded-xl p-5">
        <div className="mb-4">
          <h3 className="font-display text-base font-black text-[#1c1917] uppercase">
            Manage the 10 Stocks
          </h3>
          <p className="text-xs text-stone-600">
            Rename placeholder stocks, change ticker symbols, or adjust prices directly.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {stocks.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-2 rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] p-2.5"
            >
              <input
                type="color"
                value={s.color}
                onChange={(e) => onUpdateStock(s.id, { color: e.target.value })}
                className="h-8 w-8 cursor-pointer rounded border border-[#1c1917] bg-white"
                title="Stock Peg Color"
              />
              <input
                type="text"
                maxLength={6}
                value={s.symbol}
                onChange={(e) =>
                  onUpdateStock(s.id, { symbol: e.target.value.toUpperCase() })
                }
                className="w-20 rounded border-2 border-[#1c1917] bg-white px-2 py-1.5 font-mono text-xs font-black text-[#1c1917] uppercase"
                placeholder="SYM"
              />
              <input
                type="text"
                value={s.name}
                onChange={(e) => onUpdateStock(s.id, { name: e.target.value })}
                className="min-w-0 flex-1 rounded border-2 border-[#1c1917] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c1917]"
                placeholder="Stock Name"
              />
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step={5}
                  min={5}
                  max={settings.splitThreshold - 5}
                  value={s.price}
                  onChange={(e) =>
                    onUpdateStock(s.id, {
                      price: Math.max(5, Number(e.target.value) || 100),
                    })
                  }
                  className="w-16 rounded border-2 border-[#1c1917] bg-white px-2 py-1.5 text-right font-mono text-xs font-black text-emerald-800"
                  title="Current Price (pts)"
                />
                <span className="font-mono text-[10px] font-bold text-stone-600">pts</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Players Manager */}
      <div className="retro-card rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-base font-black text-[#1c1917] uppercase">
            <Users className="h-4 w-4 text-[#1973b8]" />
            Traders ({players.length})
          </div>
          <form onSubmit={handleAddPlayerSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Add friend's name..."
              className="rounded-lg border-2 border-[#1c1917] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c1917] outline-none focus:border-[#1973b8]"
            />
            <button
              type="submit"
              className="retro-btn inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-mono text-xs font-black text-[#fbf6ea]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] px-3 py-2.5 text-xs"
            >
              <div>
                <div className="font-bold text-[#1c1917]">{p.name}</div>
                <div className="font-mono text-[11px] font-bold text-emerald-800">
                  Cash: ${p.cash.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
              {!p.isAdmin && (
                <button
                  onClick={() => onRemovePlayer(p.id)}
                  className="rounded p-1.5 text-stone-500 transition hover:bg-rose-200 hover:text-rose-800"
                  title="Remove player"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
