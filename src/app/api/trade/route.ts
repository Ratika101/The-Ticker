import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  loadFullGameState,
  persistPlayerHoldings,
} from "@/lib/supabaseAdmin";

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  try {
    const session = await getSession();
    if (!session.playerId) {
      return NextResponse.json({ error: "Please sign in to trade." }, { status: 401 });
    }

    const { stockId, side, shares } = (await req.json()) as {
      stockId?: string;
      side?: "BUY" | "SELL";
      shares?: number;
    };

    const qty = Math.floor(Number(shares) || 0);
    if (!stockId || (side !== "BUY" && side !== "SELL") || qty <= 0) {
      return NextResponse.json({ error: "Invalid order parameters." }, { status: 400 });
    }

    const { state } = await loadFullGameState();
    if (state.settings.status !== "RUNNING") {
      return NextResponse.json(
        { error: "Market is currently paused by the Host." },
        { status: 403 }
      );
    }

    const stock = state.stocks.find((s) => s.id === stockId);
    const player = state.players.find((p) => p.id === session.playerId);
    if (!stock || !player) {
      return NextResponse.json({ error: "Stock or trader not found." }, { status: 404 });
    }

    if (state.settings.tradeCooldownMinutes > 0 && player.lastTradeAt) {
      const reqMs = state.settings.tradeCooldownMinutes * 60 * 1000;
      const elapsed = Date.now() - player.lastTradeAt;
      if (elapsed < reqMs) {
        const secs = Math.ceil((reqMs - elapsed) / 1000);
        return NextResponse.json(
          { error: `Trade cooldown active (${secs}s remaining).` },
          { status: 429 }
        );
      }
    }

    const total = Number(((qty * stock.price) / 100).toFixed(2));
    const owned = player.holdings[stockId] || 0;
    let newCash = player.cash;
    const newHoldings = { ...player.holdings };

    if (side === "BUY") {
      if (total > player.cash + 0.001) {
        return NextResponse.json({ error: "Not enough cash on hand." }, { status: 400 });
      }
      newCash = Number((player.cash - total).toFixed(2));
      newHoldings[stockId] = owned + qty;
    } else {
      if (qty > owned) {
        return NextResponse.json({ error: "Not enough shares owned." }, { status: 400 });
      }
      newCash = Number((player.cash + total).toFixed(2));
      newHoldings[stockId] = owned - qty;
    }

    const nowMs = Date.now();
    const supabase = getSupabaseAdmin();
    const { error: updateErr } = await supabase
      .from("players")
      .update({
        cash: newCash,
        last_trade_at: nowMs,
      })
      .eq("id", player.id);

    if (updateErr) throw updateErr;
    await persistPlayerHoldings(supabase, player.id, newHoldings);

    // Best-effort heartbeat update (never blocks trading)
    try {
      await supabase
        .from("players")
        .update({ last_seen_at: nowMs })
        .eq("id", player.id);
    } catch {
      // Ignore if column hasn't been added yet
    }

    return NextResponse.json({ ok: true, cash: newCash, holdings: newHoldings });
  } catch (err) {
    console.error("POST /api/trade failed:", err);
    return NextResponse.json({ error: "Trade execution failed." }, { status: 500 });
  }
}
