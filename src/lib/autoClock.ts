import { runMarketTick } from "./engine";
import {
  getSupabaseAdmin,
  loadFullGameState,
  persistBellPortfolioSnapshot,
  persistMarketPlayerChanges,
  persistStocks,
} from "./supabaseAdmin";
import { GameState } from "./types";

interface ZonedParts {
  dateKey: string; // YYYY-MM-DD
  hhmm: string; // HH:MM (24h)
  minutes: number;
}

function getZonedParts(date: Date, tz: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  const dateKey = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = get("hour") === "24" ? "00" : get("hour");
  const minute = get("minute");
  const hhmm = `${hour}:${minute}`;
  const minutes = Number(hour) * 60 + Number(minute);
  return { dateKey, hhmm, minutes };
}

function toMinutes(hhmm: string): number {
  const [h, m] = (hhmm || "00:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Checks if any scheduled Breakfast / Lunch / Dinner bells are due right now
 * (or were missed while nobody had the site open) and runs them automatically.
 * Uses an optimistic lock on `last_auto_tick_key` so two simultaneous visitors
 * can never trigger the same bell twice.
 */
export async function runDueScheduledBellsIfNeeded(): Promise<{
  state: GameState;
  publicPlayers: GameState["players"];
  bellsRang: number;
}> {
  let { state, publicPlayers, lastAutoTickKey } = await loadFullGameState();

  if (state.settings.status !== "RUNNING") {
    return { state, publicPlayers, bellsRang: 0 };
  }

  const tz = state.settings.timezone || "America/New_York";
  const now = new Date();
  const nowZoned = getZonedParts(now, tz);

  // Determine the earliest baseline key: never fire bells from before gameStartedAt
  const startedDate = state.settings.gameStartedAt
    ? new Date(state.settings.gameStartedAt)
    : now;
  const startedZoned = getZonedParts(startedDate, tz);

  // Build candidate bells across the last 3 days up through today
  const dueBells: { key: string; label: string; idx: number }[] = [];

  for (let dayOffset = -3; dayOffset <= 0; dayOffset++) {
    const d = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
    const dZoned = getZonedParts(d, tz);

    // Respect game endDate
    if (state.settings.endDate && dZoned.dateKey > state.settings.endDate) {
      continue;
    }
    // Never before gameStartedAt's date
    if (dZoned.dateKey < startedZoned.dateKey) {
      continue;
    }

    // Sort the 3 bells chronologically by time
    const ordered = [0, 1, 2]
      .map((idx) => ({
        idx,
        time: state.settings.scheduleTimes[idx] || "08:00",
        mins: toMinutes(state.settings.scheduleTimes[idx] || "08:00"),
        label: state.settings.scheduleLabels[idx] || `Bell ${idx + 1}`,
      }))
      .sort((a, b) => a.mins - b.mins);

    for (const bell of ordered) {
      // If on start day, skip bells scheduled before the game started
      if (dZoned.dateKey === startedZoned.dateKey && bell.mins < startedZoned.minutes) {
        continue;
      }
      // If today, skip bells that haven't happened yet
      if (dZoned.dateKey === nowZoned.dateKey && bell.mins > nowZoned.minutes) {
        continue;
      }

      const key = `${dZoned.dateKey}-${bell.idx}`;
      if (!lastAutoTickKey || key > lastAutoTickKey) {
        dueBells.push({ key, label: bell.label, idx: bell.idx });
      }
    }
  }

  if (dueBells.length === 0) {
    return { state, publicPlayers, bellsRang: 0 };
  }

  // Run all due bells sequentially in memory
  let nextState = state;
  let finalKey = lastAutoTickKey;
  let lastIdx = state.nextSessionIndex;

  for (const bell of dueBells) {
    nextState = runMarketTick(nextState, bell.label);
    finalKey = bell.key;
    lastIdx = bell.idx;
  }

  const nextSessionIndex = (lastIdx + 1) % 3;
  const supabase = getSupabaseAdmin();

  // Optimistic lock: only update if `last_auto_tick_key` hasn't changed since we read it
  const { data: updatedRows, error: gsErr } = await supabase
    .from("game_state")
    .update({
      tick_number: nextState.tickNumber,
      next_session_index: nextSessionIndex,
      last_auto_tick_key: finalKey,
      logs: nextState.logs,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "main")
    .eq("last_auto_tick_key", lastAutoTickKey)
    .select("id");

  if (gsErr) throw gsErr;

  // If another request already processed this bell, reload fresh state and return
  if (!updatedRows || updatedRows.length === 0) {
    const reloaded = await loadFullGameState();
    return {
      state: reloaded.state,
      publicPlayers: reloaded.publicPlayers,
      bellsRang: 0,
    };
  }

  await persistStocks(supabase, "main", nextState.stocks);
  await persistMarketPlayerChanges(supabase, nextState.players);
  await persistBellPortfolioSnapshot(supabase, nextState.tickNumber);

  return {
    state: { ...nextState, nextSessionIndex },
    publicPlayers: nextState.players.map((player) => ({
      ...player,
      lastTradeAt: null,
    })),
    bellsRang: dueBells.length,
  };
}
