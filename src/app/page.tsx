"use client";

import React, { useState, useEffect, useCallback } from "react";
import { GameSettings, GameState, Player, Stock } from "@/lib/types";
import {
  formatCurrency,
  getNetWorth,
  getPortfolioValue,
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
  UserRound,
} from "lucide-react";

type TabKey = "market" | "tape" | "leaderboard" | "odds" | "admin";

const GUEST_PLAYER: Player = {
  id: "guest",
  name: "Guest",
  isAdmin: false,
  cash: 0,
  holdings: {},
  hasBorrowed: false,
  loanOwed: 0,
  totalDividendsEarned: 0,
  lastTradeAt: null,
};

export default function Home() {
  const [state, setState] = useState<GameState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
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

  // Load the shared game state from Supabase through the server API.
  const syncFromServer = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load game state from Supabase.");
      }
      if (data.mode !== "supabase" || !data.state) {
        throw new Error("Supabase is not configured or returned no game state.");
      }

      setState(data.state);
      setLoadError(null);
      setSessionPlayerId(data.session?.playerId || null);
      setIsAdmin(Boolean(data.session?.isAdmin));
      if (data.bellsRang > 0) {
        showToast(
          `${data.bellsRang === 1 ? "A scheduled bell just rang!" : `${data.bellsRang} scheduled bells rang!`} Board updated.`
        );
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Could not connect to Supabase."
      );
    } finally {
      setIsSyncing(false);
    }
  }, [showToast]);

  // Initial load.
  useEffect(() => {
    syncFromServer();
  }, [syncFromServer]);

  // Keep the shared state fresh while the page is open.
  useEffect(() => {
    if (!state) return;
    const interval = setInterval(() => {
      syncFromServer();
    }, 10000);
    return () => clearInterval(interval);
  }, [state, syncFromServer]);

  if (!state) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#fbf6ea] p-6 text-center text-[#1c1917]">
        <p className="font-mono text-sm" role={loadError ? "alert" : "status"}>
          {loadError || "Loading Ticker ..."}
        </p>
        {loadError && (
          <button
            onClick={syncFromServer}
            disabled={isSyncing}
            className="retro-btn cursor-pointer rounded-lg bg-[#1973b8] px-4 py-2 font-mono text-xs font-black uppercase text-[#fbf6ea] enabled:hover:bg-[#125d98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1917] disabled:cursor-default disabled:opacity-70"
          >
            {isSyncing ? "Retrying..." : "Retry connection"}
          </button>
        )}
      </main>
    );
  }

  const activePlayer: Player =
    state.players.find((p) => p.id === sessionPlayerId) || GUEST_PLAYER;

  const isSignedIn = Boolean(sessionPlayerId);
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
  };

  const handleTrade = async (
    stockId: string,
    side: "BUY" | "SELL",
    shares: number
  ) => {
    if (!sessionPlayerId) {
      setAuthModal("trader");
      return;
    }

    const stock = state.stocks.find((s) => s.id === stockId);
    if (!stock) return;
    const total = Number(((shares * stock.price) / 100).toFixed(2));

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
  };

  const handleEmergencyLoan = async () => {
    if (!canBorrow) return;
    const res = await fetch("/api/loan", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Loan request failed.");
      return;
    }
    await syncFromServer();
    showToast("Emergency loan granted!");
  };

  const handleUpdateSettings = async (patch: Partial<GameSettings>) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_settings", patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not update settings.");
      return;
    }
    await syncFromServer();
  };

  const handleUpdateStock = async (stockId: string, patch: Partial<Stock>) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_stock", stockId, patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not update stock.");
      return;
    }
    await syncFromServer();
  };

  const handleResetGame = async () => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_game" }),
    });
    if (!res.ok) {
      const data = await res.json();
      showToast(data.error || "Could not reset game.");
      return;
    }
    await syncFromServer();
    showToast("Game reset to Day 1 — all stocks back to 100 PAR!");
  };

  const handleRemovePlayer = async (playerId: string) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_player", playerId }),
    });
    if (!res.ok) {
      const data = await res.json();
      showToast(data.error || "Could not remove trader.");
      return;
    }
    await syncFromServer();
    showToast("Trader removed.");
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
      {/* Vintage 1937 Exchange Masthead */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#1c1917] bg-[#fbf6ea]/95 backdrop-blur">
        {/* Live Scrolling Stock Ticker Tape */}
        <TickerTape
          stocks={state.stocks}
          onSelectStock={(id) => {
            setSelectedStockId(id);
            setActiveTab("market");
          }}
        />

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
              <div className="mt-0.5 flex flex-col items-start gap-1 font-mono text-[11px] font-bold text-stone-600 lg:flex-row lg:items-center lg:gap-x-2.5 lg:gap-y-1">
                <span>Bell #{state.tickNumber}</span>
                <span className="hidden lg:inline">•</span>
                <CountdownClock
                  settings={state.settings}
                  onBellDue={syncFromServer}
                />
                <span className="hidden lg:inline">•</span>
                <span>Game Ends {state.settings.endDate} (end of day)</span>
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {isSignedIn ? (
              <div className="flex items-center gap-2">
                <span className="rounded-lg border-2 border-[#1c1917] bg-[#f4ebd9] px-3 py-1.5 font-mono text-xs font-black text-[#1c1917]">
                  {activePlayer.name}
                </span>
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#1c1917] bg-[#f5e38c] px-2.5 py-1.5 font-mono text-[11px] font-bold text-stone-800">
                    <Shield className="h-3.5 w-3.5" /> Host
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#1c1917] bg-[#b5d7ee] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase text-[#1c1917]">
                      <UserRound className="h-3.5 w-3.5" /> Player
                    </span>
                    <button
                      onClick={() => setAuthModal("admin")}
                      className="retro-btn inline-flex items-center gap-1 rounded-lg bg-[#e4d6b8] px-2.5 py-1.5 font-mono text-[11px] font-bold text-stone-800"
                      title="Host Admin Login"
                    >
                      <Shield className="h-3.5 w-3.5" /> Host Login
                    </button>
                  </>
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
        {loadError && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-rose-800 bg-rose-100 p-3 font-mono text-xs text-rose-950"
            role="alert"
          >
            <span>Could not sync state from Supabase: {loadError}</span>
            <span className="font-bold" role="status">
              {isSyncing ? "Retrying..." : "Waiting for next retry..."}
            </span>
          </div>
        )}

        {/* Live Sign-in Prompt Banner if browsing as Guest */}
        {!isSignedIn && (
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
              Net Worth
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
                Dividends Earned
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
              {isSignedIn ? formatCurrency(activePlayer.totalDividendsEarned) : "—"}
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
