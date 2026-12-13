import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { runDueScheduledBellsIfNeeded } from "@/lib/autoClock";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured. Configure the server environment and try again." },
      { status: 503 }
    );
  }

  try {
    const [{ state, bellsRang }, session] = await Promise.all([
      runDueScheduledBellsIfNeeded(),
      getSession(),
    ]);

    const currentPlayer =
      session.playerId &&
      state.players.some((p) => p.id === session.playerId)
        ? session.playerId
        : null;

    // Quietly stamp heartbeat for signed-in player so the green/red online dot stays live
    const nowMs = Date.now();
    if (currentPlayer) {
      try {
        await getSupabaseAdmin()
          .from("players")
          .update({ last_seen_at: nowMs })
          .eq("id", currentPlayer);
      } catch {
        // Ignore if column hasn't been added yet
      }
    }

    const playersWithLiveSelf = currentPlayer
      ? state.players.map((p) =>
          p.id === currentPlayer ? { ...p, lastSeenAt: nowMs } : p
        )
      : state.players;

    return NextResponse.json({
      mode: "supabase",
      bellsRang,
      state: {
        ...state,
        players: playersWithLiveSelf,
        activePlayerId: currentPlayer || "",
      },
      session: {
        playerId: currentPlayer,
        isAdmin: session.isAdmin,
      },
    });
  } catch (err) {
    console.error("GET /api/state failed:", err);
    return NextResponse.json(
      { error: "Failed to load game state from database." },
      { status: 500 }
    );
  }
}
