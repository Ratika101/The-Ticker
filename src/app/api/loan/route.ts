import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPortfolioValue } from "@/lib/engine";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  loadFullGameState,
} from "@/lib/supabaseAdmin";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  try {
    const session = await getSession();
    if (!session.playerId) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const { state } = await loadFullGameState();
    const player = state.players.find((p) => p.id === session.playerId);
    if (!player) {
      return NextResponse.json({ error: "Trader not found." }, { status: 404 });
    }

    const portfolioVal = getPortfolioValue(player, state.stocks);
    if (player.hasBorrowed || player.cash >= 5 || portfolioVal > 0) {
      return NextResponse.json(
        { error: "Emergency loan is only available once when you have no stocks and under $5." },
        { status: 400 }
      );
    }

    const { loanAmount, loanFee } = state.settings;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("players")
      .update({
        cash: Number((player.cash + loanAmount).toFixed(2)),
        has_borrowed: true,
        loan_owed: loanAmount + loanFee,
      })
      .eq("id", player.id);

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/loan failed:", err);
    return NextResponse.json({ error: "Loan request failed." }, { status: 500 });
  }
}
