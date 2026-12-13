"use client";

import React, { useState, useEffect, useCallback } from "react";
import { GameSettings, GameState, Player, Stock } from "@/lib/types";
import {
  createInitialGameState,
  formatCurrency,
  getNetWorth,
  getPortfolioValue,
  runMarketTick,
} from "@/lib/engine";
import { TickerTape } from "@/components/TickerTape";
import { QuotationBoard } from "@/components/QuotationBoard";
import { PortfolioCertificates } from "@/components/PortfolioCertificates";
import { TradeTicket } from "@/components/TradeTicket";
import { MarketLog } from "@/components/MarketLog";
import { Leaderboard } from "@/components/Leaderboard";
import { AdminPanel } from "@/components/AdminPanel";
import { AuthModal } from "@/components/AuthModal";
import { CountdownClock } from "@/components/CountdownClock";
import { OddsView } from "@/components/OddsView";
import {
  Bell,
  Trophy,
  ScrollText,
  Sliders,
  Wallet,
  TrendingUp,
  Coins,
  LifeBuoy,
  Landmark,
  LogOut,
  Shield,
  LogIn,
  BarChart3,
} from "lucide-react";

const STORAGE_KEY = "the-ticker-game-state-v1";

type TabKey = "market" | "tape" | "leaderboard" | "odds" | "admin";

const GUEST_PLAYER: Player = {
  id: "guest",
  name: "Guest",
  isAdmin: false,
  cash: 0,
  holdings: {},
  hasBorrowed: false,
  loanOwed: 0,
  totalDividends: 0,
  lastTradeAt: null,
};

export default function Home() {
  const [mode, setMode] = useState<"loading" | "local" | "supabase">("loading");
  const [state, setState] = useState<GameState>(() => createInitialGameState());
  const [isAdmin, setIsAdmin] = useState(false);
  const [sessionPlayerId, setSessionPlayerId] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<"trader" | "admin" | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>("market");
  const [selectedStockId, setSelectedStockId] = useState<string>("gold");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Fetch live state from /api/state (falls back cleanly to localStorage if Supabase not configured yet)
  const syncFromServer = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();

      if (data.mode === "supabase" && data.state) {
        setMode("supabase");
        setState(data.state);
        setSessionPlayerId(data.session?.playerId || null);
        setIsAdmin(Boolean(data.session?.isAdmin));
        if (data.bellsRang > 0) {
          showToast(
            `${data.bellsRang === 1 ? "A scheduled bell just rang!" : `${data.bellsRang} scheduled bells rang!`} Board updated.`
          );
        }
        return;
      }

      // Local preview fallback
      setMode((prev) => {
        if (prev === "loading") {
          try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
              const parsed = JSON.parse(saved) as GameState;
              if (parsed && Array.isArray(parsed.stocks) && Array.isArray(parsed.players)) {
                setState(parsed);
              }
            }
          } catch {
            // ignore
          }
          setIsAdmin(true);
        }
        return "local";
      });
    } catch {
      setMode("local");
      setIsAdmin(true);
    }
  }, []);

  // Initial load + 10-second live multiplayer refresh when connected to Supabase
  useEffect(() => {
    syncFromServer();
  }, [syncFromServer]);

  useEffect(() => {
    if (mode !== "supabase") return;
    const interval = setInterval(() => {
      syncFromServer();
    }, 10000);
    return () => clearInterval(interval);
  }, [mode, syncFromServer]);

  // Persist to localStorage only in local mode
  useEffect(() => {
    if (mode !== "local") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state, mode]);

  const activePlayer: Player =
    mode === "supabase"
      ? state.players.find((p) => p.id === sessionPlayerId) || GUEST_PLAYER
      : state.players.find((p) => p.id === state.activePlayerId) ||
        state.players[0] ||
        GUEST_PLAYER;

  const isSignedIn = mode === "local" || Boolean(sessionPlayerId);
  const selectedStock =
    state.stocks.find((s) => s.id === selectedStockId) || state.stocks[0];

  const portfolioVal = getPortfolioValue(activePlayer, state.stocks);
  const netWorth = getNetWorth(activePlayer, state.stocks);
  const totalReturnPct =
    state.settings.startingCash > 0
      ? ((netWorth - state.settings.startingCash) / state.settings.startingCash) * 100
      : 0;

  const canBorrow =
    isSignedIn &&
    !activePlayer.hasBorrowed &&
    activePlayer.cash < 5 &&
    portfolioVal === 0;

  const nextBellLabel = state.settings.scheduleLabels[state.nextSessionIndex];

  // --- Actions ---
  const handleRingBell = async () => {
    if (mode === "supabase") {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ring_bell" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not ring bell.");
        return;
      }
      await syncFromServer();
      showToast(`${data.latestLog?.sessionLabel || "Bell"} rang! All 10 stocks updated.`);
      return;
    }

    setState((prev) => {
      const next = runMarketTick(prev);
      const latest = next.logs[0];
      const splits = latest.results.filter((r) => r.special === "SPLIT").length;
      const crashes = latest.results.filter((r) => r.special === "CRASH").length;
      let summary = `${latest.sessionLabel} rang! All 10 stocks updated.`;
      if (splits > 0 || crashes > 0) {
        summary += ` (${splits} split${splits === 1 ? "" : "s"}, ${crashes} crash${crashes === 1 ? "" : "es"}!)`;
      }
      showToast(summary);
      return next;
    });
  };

  const handleTrade = async (
    stockId: string,
    side: "BUY" | "SELL",
    shares: number
  ) => {
    const stock = state.stocks.find((s) => s.id === stockId);
    if (!stock) return;
    const total = Number(((shares * stock.price) / 100).toFixed(2));

    if (mode === "supabase") {
      if (!sessionPlayerId) {
        setAuthModal("trader");
        return;
      }
      const res = await fetch("/api/trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockId, side, shares }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Order failed.");
        return;
      }
      await syncFromServer();
      showToast(
        `${side === "BUY" ? "Bought" : "Sold"} ${shares.toLocaleString()} ${stock.symbol} for ${formatCurrency(total)}`
      );
      return;
    }

    setState((prev) => {
      const players = prev.players.map((p) => {
        if (p.id !== prev.activePlayerId) return p;
        const currentShares = p.holdings[stockId] || 0;
        if (side === "BUY") {
          if (total > p.cash + 0.001) return p;
          return {
            ...p,
            cash: Number((p.cash - total).toFixed(2)),
            holdings: { ...p.holdings, [stockId]: currentShares + shares },
            lastTradeAt: Date.now(),
          };
        } else {
          if (shares > currentShares) return p;
          return {
            ...p,
            cash: Number((p.cash + total).toFixed(2)),
            holdings: { ...p.holdings, [stockId]: currentShares - shares },
            lastTradeAt: Date.now(),
          };
        }
      });
      return { ...prev, players };
    });

    showToast(
      `${side === "BUY" ? "Bought" : "Sold"} ${shares.toLocaleString()} ${stock.symbol} for ${formatCurrency(total)}`
    );
  };

  const handleEmergencyLoan = async () => {
    if (!canBorrow) return;
    if (mode === "supabase") {
      const res = await fetch("/api/loan", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Loan request failed.");
        return;
      }
      await syncFromServer();
      showToast(`Emergency loan granted!`);
      return;
    }

    const { loanAmount, loanFee } = state.settings;
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === prev.activePlayerId
          ? {
              ...p,
              cash: Number((p.cash + loanAmount).toFixed(2)),
              hasBorrowed: true,
              loanOwed: loanAmount + loanFee,
            }
          : p
      ),
    }));
    showToast(
      `Borrowed ${formatCurrency(loanAmount)} (${formatCurrency(loanAmount + loanFee)} due at game end).`
    );
  };

  const handleUpdateSettings = async (patch: Partial<GameSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    if (mode === "supabase") {
      await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_settings", patch }),
      });
    }
  };

  const handleUpdateStock = async (stockId: string, patch: Partial<Stock>) => {
    setState((prev) => ({
      ...prev,
      stocks: prev.stocks.map((s) => (s.id === stockId ? { ...s, ...patch } : s)),
    }));
    if (mode === "supabase") {
      await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_stock", stockId, patch }),
      });
    }
  };

  const handleResetGame = async () => {
    if (mode === "supabase") {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_game" }),
      });
      if (res.ok) {
        await syncFromServer();
        showToast("Game reset to Day 1 — all stocks back to 100 PAR!");
      }
      return;
    }
    const fresh = createInitialGameState(state.settings);
    setState(fresh);
    showToast("Game reset to Day 1 — all stocks back to 100 PAR!");
  };

  const handleAddPlayer = (name: string) => {
    if (mode === "supabase") {
      showToast("In live mode, friends join directly with their Name + 4-digit PIN!");
      return;
    }
    const id = `player-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      players: [
        ...prev.players,
        {
          id,
          name,
          isAdmin: false,
          cash: prev.settings.startingCash,
          holdings: {},
          hasBorrowed: false,
          loanOwed: 0,
          totalDividends: 0,
          lastTradeAt: null,
        },
      ],
    }));
    showToast(`Added ${name} with ${formatCurrency(state.settings.startingCash)}`);
  };

  const handleRemovePlayer = async (playerId: string) => {
    if (mode === "supabase") {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_player", playerId }),
      });
      if (res.ok) {
        await syncFromServer();
        showToast("Trader removed.");
      }
      return;
    }
    setState((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== playerId),
      activePlayerId:
        prev.activePlayerId === playerId ? prev.players[0].id : prev.activePlayerId,
    }));
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setSessionPlayerId(null);
    setIsAdmin(false);
    setActiveTab("market");
    showToast("Signed out.");
  };

  return (
    <div className="min-h-screen">
      {/* Live Scrolling Stock Ticker Tape */}
      <TickerTape
        stocks={state.stocks}
        onSelectStock={(id) => {
          setSelectedStockId(id);
          setActiveTab("market");
        }}
      />

      {/* Vintage 1937 Exchange Masthead */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#1c1917] bg-[#fbf6ea]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#1c1917] bg-[#1973b8] text-[#f5e38c] shadow-[2px_2px_0px_#1c1917]">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-xl font-black tracking-wide text-[#1c1917] uppercase">
                  STOCK TICKER
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded border border-[#1c1917] px-2 py-0.5 font-mono text-[10px] font-black uppercase ${
                    state.settings.status === "RUNNING"
                      ? "bg-[#c6e2c4] text-emerald-950"
                      : "bg-[#f5e38c] text-amber-950"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      state.settings.status === "RUNNING"
                        ? "animate-pulse bg-emerald-700"
                        : "bg-amber-700"
                    }`}
                  />
                  {state.settings.status === "RUNNING" ? "Exchange Open" : "Paused"}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] font-bold text-stone-600">
                <span>Bell #{state.tickNumber}</span>
                <span>•</span>
                <CountdownClock
                  settings={state.settings}
                  onBellDue={syncFromServer}
                />
                <span>•</span>
                <span>Ends {state.settings.endDate}</span>
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {mode === "local" ? (
              <select
                value={state.activePlayerId}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, activePlayerId: e.target.value }))
                }
                className="rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] px-3 py-2 font-mono text-xs font-bold text-[#1c1917] outline-none focus:border-[#1973b8]"
                title="Switch active player (local preview)"
              >
                {state.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    Trader: {p.name}
                  </option>
                ))}
              </select>
            ) : isSignedIn ? (
              <div className="flex items-center gap-2">
                <span className="rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] px-3 py-1.5 font-mono text-xs font-black text-[#1c1917]">
                  {activePlayer.name}
                </span>
                {!isAdmin && (
                  <button
                    onClick={() => setAuthModal("admin")}
                    className="retro-btn inline-flex items-center gap-1 rounded-lg bg-[#e4d6b8] px-2.5 py-1.5 font-mono text-[11px] font-bold text-stone-800"
                    title="Host Admin Login"
                  >
                    <Shield className="h-3.5 w-3.5" /> Host
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="retro-btn inline-flex items-center gap-1 rounded-lg bg-[#fbf6ea] px-2.5 py-1.5 font-mono text-[11px] font-bold text-stone-700"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModal("trader")}
                className="retro-btn inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 font-mono text-xs font-black uppercase text-[#fbf6ea]"
              >
                <LogIn className="h-3.5 w-3.5" /> Join / Sign In
              </button>
            )}

            {isAdmin && (
              <button
                onClick={handleRingBell}
                disabled={state.settings.status !== "RUNNING"}
                className="retro-btn inline-flex items-center gap-2 rounded-lg bg-[#1973b8] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#fbf6ea] disabled:opacity-40"
              >
                <Bell className="h-3.5 w-3.5 text-[#f5e38c]" />
                Ring {nextBellLabel.split(" ")[0]} Bell
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto border-t border-stone-300 bg-[#efe6d2] px-4 sm:px-6">
          {[
            { key: "market", label: "Quotation Board", icon: Landmark, show: true },
            {
              key: "tape",
              label: `Market Tape (${state.logs.length})`,
              icon: ScrollText,
              show: true,
            },
            { key: "leaderboard", label: "Standings", icon: Trophy, show: true },
            { key: "admin", label: "Admin Panel", icon: Sliders, show: isAdmin },
          ]
            .filter((t) => t.show)
            .map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveTab(key as TabKey)}
                  className={`flex items-center gap-2 whitespace-nowrap border-b-[3px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider transition ${
                    active
                      ? "border-[#1973b8] bg-[#fbf6ea] text-[#1973b8]"
                      : "border-transparent text-stone-600 hover:text-[#1c1917]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}

          {/* Tucked off to the right: read-only Odds & Rules tab */}
          <button
            onClick={() => setActiveTab("odds")}
            className={`ml-auto flex items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider transition ${
              activeTab === "odds"
                ? "border-[#1973b8] bg-[#fbf6ea] text-[#1973b8]"
                : "border-transparent text-stone-500 hover:text-[#1c1917]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Odds &amp; Rules
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Live Sign-in Prompt Banner if browsing as Guest */}
        {mode === "supabase" && !isSignedIn && (
          <div className="retro-card flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#f8e7b5] p-4">
            <div>
              <h2 className="font-display text-base font-black text-[#1c1917] uppercase">
                Welcome to Stock Ticker!
              </h2>
              <p className="text-xs text-stone-700">
                Pick a Display Name and 4-digit PIN to claim your{" "}
                <strong>{formatCurrency(state.settings.startingCash)}</strong> starting cash and begin trading.
              </p>
            </div>
            <button
              onClick={() => setAuthModal("trader")}
              className="retro-btn rounded-lg bg-emerald-700 px-4 py-2 font-mono text-xs font-black uppercase text-[#fbf6ea]"
            >
              Join / Sign In
            </button>
          </div>
        )}

        {/* Vintage Bankroll Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="retro-card-sm rounded-xl bg-[#d5e8cf] p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-950/75">
              <Wallet className="h-3.5 w-3.5" />
              Cash on Hand
            </div>
            <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
              {isSignedIn ? formatCurrency(activePlayer.cash) : "—"}
            </div>
          </div>

          <div className="retro-card-sm rounded-xl bg-[#f8e7b5] p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-950/75">
              <TrendingUp className="h-3.5 w-3.5" />
              Stock Certificates
            </div>
            <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
              {isSignedIn ? formatCurrency(portfolioVal) : "—"}
            </div>
          </div>

          <div className="retro-card-sm rounded-xl bg-[#fbf6ea] p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-stone-600">
              <Landmark className="h-3.5 w-3.5 text-[#1973b8]" />
              Total Net Worth
            </div>
            <div className="mt-1">
              <div className="font-mono text-lg font-black tabular-nums text-[#1c1917] sm:text-xl">
                {isSignedIn ? formatCurrency(netWorth) : "—"}
              </div>
              {isSignedIn && (
                <div
                  className={`mt-0.5 font-mono text-xs font-black tabular-nums ${
                    totalReturnPct >= 0 ? "text-emerald-800" : "text-rose-700"
                  }`}
                >
                  {totalReturnPct >= 0 ? "+" : ""}
                  {totalReturnPct.toFixed(1)}% return
                </div>
              )}
            </div>
          </div>

          <div className="retro-card-sm rounded-xl bg-[#f6d5b2] p-3.5">
            <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-wider text-amber-950/75">
              <span className="flex items-center gap-1.5">
                <Coins className="h-3.5 w-3.5" />
                Dividends Paid
              </span>
              {canBorrow && (
                <button
                  onClick={handleEmergencyLoan}
                  className="inline-flex items-center gap-1 rounded border border-[#1c1917] bg-rose-700 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-rose-800"
                >
                  <LifeBuoy className="h-3 w-3" /> Borrow $1k
                </button>
              )}
            </div>
            <div className="mt-1 font-mono text-xl font-black tabular-nums text-[#1c1917]">
              {isSignedIn ? formatCurrency(activePlayer.totalDividends) : "—"}
            </div>
          </div>
        </div>

        {/* Active Tab View */}
        {activeTab === "market" && (
          <div className="space-y-6">
            <PortfolioCertificates
              player={activePlayer}
              stocks={state.stocks}
              selectedStockId={selectedStock.id}
              onSelectStock={setSelectedStockId}
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-8">
                <QuotationBoard
                  stocks={state.stocks}
                  player={activePlayer}
                  settings={state.settings}
                  selectedStockId={selectedStock.id}
                  onSelectStock={setSelectedStockId}
                />
              </div>

              <div className="xl:col-span-4">
                <div className="sticky top-32">
                  <TradeTicket
                    stock={selectedStock}
                    player={activePlayer}
                    settings={state.settings}
                    logs={state.logs}
                    onTrade={handleTrade}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "tape" && <MarketLog logs={state.logs} />}

        {activeTab === "leaderboard" && (
          <Leaderboard
            players={state.players}
            stocks={state.stocks}
            activePlayerId={activePlayer.id}
            startingCash={state.settings.startingCash}
          />
        )}

        {activeTab === "odds" && <OddsView settings={state.settings} />}

        {activeTab === "admin" && isAdmin && (
          <AdminPanel
            state={state}
            onUpdateSettings={handleUpdateSettings}
            onUpdateStock={handleUpdateStock}
            onRingBell={handleRingBell}
            onResetGame={handleResetGame}
            onAddPlayer={handleAddPlayer}
            onRemovePlayer={handleRemovePlayer}
          />
        )}
      </main>

      {/* Sign-In / Admin Unlock Modal */}
      {authModal && (
        <AuthModal
          mode={authModal}
          canClose
          onClose={() => setAuthModal(null)}
          onSuccess={async () => {
            setAuthModal(null);
            await syncFromServer();
            showToast(
              authModal === "admin"
                ? "Host Admin Panel unlocked!"
                : "Welcome to the Exchange!"
            );
          }}
        />
      )}

      {/* Vintage Toast Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border-2 border-[#1c1917] bg-[#1973b8] px-4 py-3 font-mono text-xs font-bold text-[#fbf6ea] shadow-[4px_4px_0px_#1c1917]">
          {toast}
        </div>
      )}
    </div>
  );
}
