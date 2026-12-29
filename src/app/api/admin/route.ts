import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createInitialStocks, runMarketTick } from "@/lib/engine";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  loadFullGameState,
} from "@/lib/supabaseAdmin";
import { GameSettings, Stock } from "@/lib/types";

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const session = await getSession();
  if (!session.isAdmin) {
    return NextResponse.json(
      { error: "Admin password required." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { action } = body as { action?: string };
    const supabase = getSupabaseAdmin();
    const { state } = await loadFullGameState();

    if (action === "ring_bell") {
      const next = runMarketTick(state);

      // Persist updated game_state
      const { error: gsErr } = await supabase
        .from("game_state")
        .update({
          tick_number: next.tickNumber,
          next_session_index: next.nextSessionIndex,
          stocks: next.stocks,
          logs: next.logs,
          updated_at: new Date().toISOString(),
        })
        .eq("id", "main");

      if (gsErr) throw gsErr;

      // Persist all players' updated cash, holdings (splits/crashes), and dividends
      for (const p of next.players) {
        const { error: pErr } = await supabase
          .from("players")
          .update({
            cash: p.cash,
            holdings: p.holdings,
            total_dividends_earned: p.totalDividendsEarned,
          })
          .eq("id", p.id);
        if (pErr) throw pErr;
      }

      return NextResponse.json({ ok: true, latestLog: next.logs[0] });
    }

    if (action === "update_settings") {
      const patch = (body.patch || {}) as Partial<GameSettings>;
      const resuming =
        state.settings.status === "PAUSED" && patch.status === "RUNNING";
      const merged: GameSettings = {
        ...state.settings,
        ...patch,
        ...(resuming ? { gameStartedAt: new Date().toISOString() } : {}),
      };
      const { error } = await supabase
        .from("game_state")
        .update({
          settings: merged,
          updated_at: new Date().toISOString(),
        })
        .eq("id", "main");
      if (error) throw error;
      return NextResponse.json({ ok: true, settings: merged });
    }

    if (action === "update_stock") {
      const { stockId, patch } = body as {
        stockId?: string;
        patch?: Partial<Stock>;
      };
      if (!stockId || !patch) {
        return NextResponse.json({ error: "Missing stock update." }, { status: 400 });
      }
      const updatedStocks = state.stocks.map((s) =>
        s.id === stockId ? { ...s, ...patch } : s
      );
      const { error } = await supabase
        .from("game_state")
        .update({
          stocks: updatedStocks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", "main");
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (action === "reset_game") {
      const freshStocks = createInitialStocks(state.settings.parValue);
      const refreshedSettings: GameSettings = {
        ...state.settings,
        gameStartedAt: new Date().toISOString(),
      };
      const { error: gsErr } = await supabase
        .from("game_state")
        .update({
          tick_number: 0,
          next_session_index: 0,
          last_auto_tick_key: "",
          stocks: freshStocks,
          settings: refreshedSettings,
          logs: [],
          updated_at: new Date().toISOString(),
        })
        .eq("id", "main");
      if (gsErr) throw gsErr;

      // Reset all existing players back to startingCash with empty holdings
      for (const p of state.players) {
        const { error: pErr } = await supabase
          .from("players")
          .update({
            cash: state.settings.startingCash,
            holdings: {},
            has_borrowed: false,
            loan_owed: 0,
            total_dividends_earned: 0,
            last_trade_at: null,
          })
          .eq("id", p.id);
        if (pErr) throw pErr;
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "remove_player") {
      const { playerId } = body as { playerId?: string };
      if (!playerId) {
        return NextResponse.json({ error: "Missing playerId." }, { status: 400 });
      }
      const { error } = await supabase
        .from("players")
        .delete()
        .eq("id", playerId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin failed:", err);
    return NextResponse.json({ error: "Admin action failed." }, { status: 500 });
  }
}
