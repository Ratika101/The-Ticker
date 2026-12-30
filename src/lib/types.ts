export type RollAction = "UP" | "DOWN" | "DIVIDEND";
export type SpecialEvent = "NONE" | "SPLIT" | "CRASH";

export interface Stock {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  color: string;
  /** Price in points (100 = $1.00, 200 = Split, 0 = Off Market) */
  price: number;
  previousPrice: number;
  lastAction: RollAction | null;
  lastAmount: number;
  lastSpecial: SpecialEvent;
  /** Recent price points for sparklines & charts */
  history: {
    tick: number;
    price: number;
    label: string;
    special?: SpecialEvent;
    breakBefore?: boolean;
  }[];
  splits: number;
  crashes: number;
}

export interface Player {
  id: string;
  name: string;
  isAdmin: boolean;
  /** Cash in dollars */
  cash: number;
  /** Map of stockId -> number of shares owned */
  holdings: Record<string, number>;
  /** Whether the player has used their one-time emergency loan */
  hasBorrowed: boolean;
  /** Total loan owed at game end (loan + borrowing charge) */
  loanOwed: number;
  /** Total dividends earned over the game */
  totalDividendsEarned: number;
  /** Timestamp of last trade (ms) for optional cooldown */
  lastTradeAt: number | null;
  /** Hidden server heartbeat timestamp (ms) used only for green/red online dot */
  lastSeenAt?: number | null;
}

export interface StockTickResult {
  stockId: string;
  symbol: string;
  stockName: string;
  action: RollAction;
  amount: number;
  oldPrice: number;
  newPrice: number;
  rawNewPrice: number;
  special: SpecialEvent;
  dividendPaidTotal: number;
  wasBelowPar: boolean;
}

export interface TickLog {
  tickNumber: number;
  sessionLabel: string;
  timestamp: string;
  results: StockTickResult[];
}

export interface GameSettings {
  gameName: string;
  status: "RUNNING" | "PAUSED";
  /** ISO date string for game end */
  endDate: string;
  /** 3 daily tick times in HH:MM (24h) format */
  scheduleTimes: [string, string, string];
  scheduleLabels: [string, string, string];
  /** IANA timezone for automated bells (e.g. America/New_York) */
  timezone?: string;
  /** ISO timestamp of when the current game clock started */
  gameStartedAt?: string;
  startingCash: number;
  parValue: number;
  splitThreshold: number;
  crashThreshold: number;
  /** Original dividend amounts in points (cents per share) */
  dividendAmounts: [number, number, number];
  /** Exponential decay factor (0.65 = very conservative, 0.80 = balanced, 0.92 = wild) */
  volatilityDecay: number;
  /** Step size for movement (default 5 pts, max 100 pts) */
  minMove: number;
  maxMove: number;
  moveStep: number;
  /** Relative weights when price >= parValue */
  upWeight: number;
  downWeight: number;
  dividendWeight: number;
  /** Borrowing rules */
  loanAmount: number;
  loanFee: number;
  /** Optional trade cooldown in minutes (0 = disabled) */
  tradeCooldownMinutes: number;
}

export interface GameState {
  tickNumber: number;
  nextSessionIndex: number; // 0 = Breakfast, 1 = Lunch, 2 = Dinner
  stocks: Stock[];
  players: Player[];
  activePlayerId: string;
  logs: TickLog[];
  settings: GameSettings;
}
