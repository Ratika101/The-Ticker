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
  has_borrowed: boolean;
  loan_owed: number | string;
  total_dividends_earned: number | string;
  last_trade_at: number | null;
  last_seen_at?: number | null;
}

interface DbStockRow {
  id: string;
  game_state_id: string;
  symbol: string;
  name: string;
  sector: string;
  color: string;
  price: number;
  previous_price: number;
  last_action: Stock["lastAction"];
  last_amount: number;
  last_special: Stock["lastSpecial"];
  history: Stock["history"];
  splits: number;
  crashes: number;
}

interface DbHoldingRow {
  player_id: string;
  stock_id: string;
  shares: number | string;
}

interface DbBellPortfolioRow {
  player_id: string;
  cash: number | string;
  loan_owed: number | string;
  total_dividends_earned: number | string;
}

function mapDbStock(row: DbStockRow): Stock {
  return {
    id: row.id,
    symbol: row.symbol,
    name: row.name,
    sector: row.sector,
    color: row.color,
    price: row.price,
    previousPrice: row.previous_price,
    lastAction: row.last_action,
    lastAmount: row.last_amount,
    lastSpecial: row.last_special,
    history: row.history,
    splits: row.splits,
    crashes: row.crashes,
  };
}

function mapStockToDb(stock: Stock, gameStateId: string) {
  return {
    id: stock.id,
    game_state_id: gameStateId,
    symbol: stock.symbol,
    name: stock.name,
    sector: stock.sector,
    color: stock.color,
    price: stock.price,
    previous_price: stock.previousPrice,
    last_action: stock.lastAction,
    last_amount: stock.lastAmount,
    last_special: stock.lastSpecial,
    history: stock.history,
    splits: stock.splits,
    crashes: stock.crashes,
  };
}

export function mapDbPlayer(
  row: DbPlayerRow,
  holdings: Record<string, number> = {}
): Player {
  return {
    id: row.id,
    name: row.name,
    isAdmin: Boolean(row.is_admin),
    cash: Number(row.cash),
    holdings,
    hasBorrowed: Boolean(row.has_borrowed),
    loanOwed: Number(row.loan_owed),
    totalDividendsEarned: Number(row.total_dividends_earned),
    lastTradeAt: row.last_trade_at ? Number(row.last_trade_at) : null,
    lastSeenAt: row.last_seen_at ? Number(row.last_seen_at) : null,
  };
}

export async function loadPlayerHoldings(
  supabase: SupabaseClient,
  playerIds: string[]
): Promise<Record<string, Record<string, number>>> {
  if (playerIds.length === 0) return {};

  const { data, error } = await supabase
    .from("holdings")
    .select("player_id, stock_id, shares")
    .in("player_id", playerIds);
  if (error) throw error;

  const holdings: Record<string, Record<string, number>> = {};
  for (const row of data as DbHoldingRow[]) {
    holdings[row.player_id] ||= {};
    holdings[row.player_id][row.stock_id] = Number(row.shares);
  }
  return holdings;
}

export async function persistStocks(
  supabase: SupabaseClient,
  gameStateId: string,
  stocks: Stock[]
): Promise<void> {
  if (stocks.length === 0) return;
  const { error } = await supabase
    .from("stocks")
    .upsert(stocks.map((stock) => mapStockToDb(stock, gameStateId)), {
      onConflict: "id",
    });
  if (error) throw error;
}

export async function persistPlayerHoldings(
  supabase: SupabaseClient,
  playerId: string,
  holdings: Record<string, number>
): Promise<void> {
  const { error: deleteError } = await supabase
    .from("holdings")
    .delete()
    .eq("player_id", playerId);
  if (deleteError) throw deleteError;

  const rows = Object.entries(holdings)
    .filter(([, shares]) => shares > 0)
    .map(([stockId, shares]) => ({
      player_id: playerId,
      stock_id: stockId,
      shares,
    }));
  if (rows.length === 0) return;

  const { error: insertError } = await supabase.from("holdings").insert(rows);
  if (insertError) throw insertError;
}

export async function persistBellPortfolioSnapshot(
  supabase: SupabaseClient,
  tickNumber: number,
  force = false
): Promise<void> {
  const { error } = await supabase.rpc("refresh_bell_portfolio_snapshot", {
    p_tick_number: tickNumber,
    p_force: force,
  });
  if (error) throw error;
}

export async function persistMarketPlayerChanges(
  supabase: SupabaseClient,
  players: Player[]
): Promise<void> {
  for (const player of players) {
    const { error } = await supabase
      .from("players")
      .update({
        cash: player.cash,
        total_dividends_earned: player.totalDividendsEarned,
      })
      .eq("id", player.id);
    if (error) throw error;
    await persistPlayerHoldings(supabase, player.id, player.holdings);
  }
}

/**
 * Loads the shared game state from Supabase, automatically initializing row 'main' on first run.
 */
export async function loadFullGameState(): Promise<{
  state: GameState;
  publicPlayers: Player[];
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
        settings: initialSettings,
        logs: [],
      })
      .select("*")
      .single<DbGameRow>();

    if (insertErr) throw insertErr;
    gameRow = inserted;
  }

  const [{ data: stockData, error: stocksErr }, { data: playerData, error: playersErr }] =
    await Promise.all([
      supabase.from("stocks").select("*").eq("game_state_id", "main"),
      supabase.from("players").select("*").order("created_at", { ascending: true }),
    ]);
  if (stocksErr) throw stocksErr;
  if (playersErr) throw playersErr;

  let stocks = (stockData as DbStockRow[]).map(mapDbStock);
  if (stocks.length === 0) {
    stocks = createInitialStocks(
      { ...DEFAULT_SETTINGS, ...gameRow.settings }.parValue
    );
    await persistStocks(supabase, gameRow.id, stocks);
  }

  const logs = Array.isArray(gameRow.logs) ? gameRow.logs : [];
  const playerRows = playerData as DbPlayerRow[];
  const playerHoldings = await loadPlayerHoldings(
    supabase,
    playerRows.map((player) => player.id)
  );
  const players = playerRows.map((player) =>
    mapDbPlayer(player, playerHoldings[player.id] || {})
  );
  const playerIds = playerRows.map((player) => player.id);
  let snapshotRows: DbBellPortfolioRow[] = [];
  let snapshotHoldingRows: DbHoldingRow[] = [];
  if (playerIds.length > 0) {
    const { data: snapshotData, error: snapshotsErr } = await supabase
      .from("bell_portfolios")
      .select("player_id, cash, loan_owed, total_dividends_earned")
      .in("player_id", playerIds);
    if (snapshotsErr) throw snapshotsErr;
    snapshotRows = snapshotData as DbBellPortfolioRow[];

    const { data: snapshotHoldings, error: snapshotHoldingsErr } = await supabase
      .from("bell_holdings")
      .select("player_id, stock_id, shares")
      .in("player_id", playerIds);
    if (snapshotHoldingsErr) throw snapshotHoldingsErr;
    snapshotHoldingRows = snapshotHoldings as DbHoldingRow[];
  }

  const publicHoldings: Record<string, Record<string, number>> = {};
  for (const holding of snapshotHoldingRows) {
    publicHoldings[holding.player_id] ||= {};
    publicHoldings[holding.player_id][holding.stock_id] = Number(holding.shares);
  }
  const snapshotsByPlayer = new Map(
    snapshotRows.map((snapshot) => [snapshot.player_id, snapshot])
  );
  const publicPlayers = playerRows.map((row) => {
    const snapshot = snapshotsByPlayer.get(row.id);
    const player = mapDbPlayer(row, publicHoldings[row.id] || {});
    return {
      ...player,
      cash: snapshot
        ? Number(snapshot.cash)
        : { ...DEFAULT_SETTINGS, ...gameRow.settings }.startingCash,
      loanOwed: snapshot ? Number(snapshot.loan_owed) : 0,
      totalDividendsEarned: snapshot
        ? Number(snapshot.total_dividends_earned)
        : 0,
      lastTradeAt: null,
    };
  });

  return {
    lastAutoTickKey: gameRow.last_auto_tick_key || "",
    publicPlayers,
    state: {
      tickNumber: gameRow.tick_number,
      nextSessionIndex: gameRow.next_session_index,
      stocks,
      settings: { ...DEFAULT_SETTINGS, ...gameRow.settings },
      logs,
      players,
      activePlayerId: players[0]?.id || "",
    },
  };
}
