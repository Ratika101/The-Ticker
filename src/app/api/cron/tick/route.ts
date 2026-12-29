import { NextRequest, NextResponse } from "next/server";
import { runMarketTick } from "@/lib/engine";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  loadFullGameState,
} from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function getNowInTimezone(tz: string): { dateKey: string; hhmm: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value || "00";
  const dateKey = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = get("hour") === "24" ? "00" : get("hour");
  const hhmm = `${hour}:${get("minute")}`;
  return { dateKey, hhmm };
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Automated Breakfast / Lunch / Dinner bell runner.
 * Trigger this URL every 10-15 minutes via free cron-job.org (or Supabase pg_cron):
 *   GET /api/cron/tick?secret=YOUR_CRON_SECRET
 */
export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ skipped: true, reason: "Database not configured" });
  }

  const expectedSecret = process.env.CRON_SECRET || "";
  const providedSecret =
    req.nextUrl.searchParams.get("secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  if (expectedSecret && providedSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { state, lastAutoTickKey } = await loadFullGameState();

    if (state.settings.status !== "RUNNING") {
      return NextResponse.json({ skipped: true, reason: "Market is paused" });
    }

    const tz = state.settings.timezone || "America/New_York";
    const { dateKey, hhmm } = getNowInTimezone(tz);

    // Stop auto-ticks after game endDate
    if (state.settings.endDate && dateKey > state.settings.endDate) {
      return NextResponse.json({ skipped: true, reason: "Game has ended" });
    }

    const nowMins = toMinutes(hhmm);

    // Find the latest scheduled bell today that is within a 45-minute window after its scheduled time
    let dueIdx: number | null = null;
    for (let i = 0; i < 3; i++) {
      const schedMins = toMinutes(state.settings.scheduleTimes[i] || "08:00");
      const diff = nowMins - schedMins;
      if (diff >= 0 && diff <= 45) {
        dueIdx = i;
      }
    }

    if (dueIdx === null) {
      return NextResponse.json({
        skipped: true,
        reason: `No bell due right now (${hhmm} ${tz})`,
      });
    }

    const tickKey = `${dateKey}-${dueIdx}`;
    if (lastAutoTickKey === tickKey) {
      return NextResponse.json({
        skipped: true,
        reason: `Bell ${tickKey} already rang`,
      });
    }

    const sessionLabel =
      state.settings.scheduleLabels[dueIdx] || `Bell ${dueIdx + 1}`;
    const next = runMarketTick(state, sessionLabel);
    const nextSessionIndex = (dueIdx + 1) % 3;

    const supabase = getSupabaseAdmin();
    const { error: gsErr } = await supabase
      .from("game_state")
      .update({
        tick_number: next.tickNumber,
        next_session_index: nextSessionIndex,
        last_auto_tick_key: tickKey,
        stocks: next.stocks,
        logs: next.logs,
        updated_at: new Date().toISOString(),
      })
      .eq("id", "main");

    if (gsErr) throw gsErr;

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

    return NextResponse.json({
      ok: true,
      rang: sessionLabel,
      tickNumber: next.tickNumber,
      tickKey,
    });
  } catch (err) {
    console.error("GET /api/cron/tick failed:", err);
    return NextResponse.json({ error: "Cron tick failed" }, { status: 500 });
  }
}
