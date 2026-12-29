import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createInitialStocks, DEFAULT_SETTINGS } from "./engine";
import { GameSettings, GameState, Player, Stock, TickLog } from "./types";

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("YOUR_PROJECT_ID")
  );
}

export function getSupabaseAdmin(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return cachedClient;
}

export interface DbGameRow {
  id: string;
  tick_number: number;
  next_session_index: number;
  last_auto_tick_key: string;
  stocks: Stock[];
  settings: GameSettings;
  logs: TickLog[];
  updated_at: string;
}

export interface DbPlayerRow {
  id: string;
  name: string;
  pin_hash: string;
  is_admin: boolean;
  cash: number | string;
  holdings: Record<string, number>;
  has_borrowed: boolean;
  loan_owed: number | string;
  total_dividends_earned: number | string;
  last_trade_at: number | null;
  last_seen_at?: number | null;
}

export function mapDbPlayer(row: DbPlayerRow): Player {
  return {
    id: row.id,
    name: row.name,
    isAdmin: Boolean(row.is_admin),
    cash: Number(row.cash),
    holdings: row.holdings || {},
    hasBorrowed: Boolean(row.has_borrowed),
    loanOwed: Number(row.loan_owed),
    totalDividendsEarned: Number(row.total_dividends_earned),
    lastTradeAt: row.last_trade_at ? Number(row.last_trade_at) : null,
    lastSeenAt: row.last_seen_at ? Number(row.last_seen_at) : null,
  };
}

/**
 * Loads the shared game state from Supabase, automatically initializing row 'main' on first run.
 */
export async function loadFullGameState(): Promise<{
  state: GameState;
  lastAutoTickKey: string;
}> {
  const supabase = getSupabaseAdmin();

  const { data: existingGame, error: gameErr } = await supabase
    .from("game_state")
    .select("*")
    .eq("id", "main")
    .maybeSingle<DbGameRow>();

  if (gameErr) throw gameErr;

  let gameRow = existingGame;

  if (!gameRow) {
    const initialSettings = { ...DEFAULT_SETTINGS };
    const initialStocks = createInitialStocks(initialSettings.parValue);
    const { data: inserted, error: insertErr } = await supabase
      .from("game_state")
      .insert({
        id: "main",
        tick_number: 0,
        next_session_index: 0,
        last_auto_tick_key: "",
        stocks: initialStocks,
        settings: initialSettings,
        logs: [],
      })
      .select("*")
      .single<DbGameRow>();

    if (insertErr) throw insertErr;
    gameRow = inserted;
  }

  const { data: playerRows, error: playersErr } = await supabase
    .from("players")
    .select("*")
    .order("created_at", { ascending: true });

  if (playersErr) throw playersErr;

  const players = (playerRows as DbPlayerRow[]).map(mapDbPlayer);

  return {
    lastAutoTickKey: gameRow.last_auto_tick_key || "",
    state: {
      tickNumber: gameRow.tick_number,
      nextSessionIndex: gameRow.next_session_index,
      stocks: gameRow.stocks,
      settings: { ...DEFAULT_SETTINGS, ...gameRow.settings },
      logs: gameRow.logs || [],
      players,
      activePlayerId: players[0]?.id || "",
    },
  };
}
