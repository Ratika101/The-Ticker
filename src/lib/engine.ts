import {
  GameSettings,
  GameState,
  Player,
  RollAction,
  SpecialEvent,
  Stock,
  StockTickResult,
  TickLog,
} from "./types";
import { MAX_STOCK_HISTORY_TICKS } from "./constants";

export const DEFAULT_SETTINGS: GameSettings = {
  gameName: "THE TICKER // SEASON 1",
  status: "RUNNING",
  endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10),
  scheduleTimes: ["08:00", "12:30", "18:30"],
  scheduleLabels: ["Breakfast Bell", "Lunch Bell", "Dinner Bell"],
  timezone: "America/New_York",
  gameStartedAt: new Date().toISOString(),
  startingCash: 5000,
  parValue: 100,
  splitThreshold: 200,
  crashThreshold: 0,
  dividendAmounts: [5, 10, 20],
  volatilityDecay: 0.8,
  minMove: 5,
  maxMove: 100,
  moveStep: 5,
  upWeight: 1,
  downWeight: 1,
  dividendWeight: 1,
  loanAmount: 1000,
  loanFee: 500,
  tradeCooldownMinutes: 0,
};

export function createInitialStocks(parValue = 100): Stock[] {
  const defs = [
    { id: "gold", symbol: "GLD", name: "Gold", sector: "Classic", color: "#f59e0b" },
    { id: "silver", symbol: "SLV", name: "Silver", sector: "Classic", color: "#94a3b8" },
    { id: "oil", symbol: "OIL", name: "Oil", sector: "Classic", color: "#ef4444" },
    { id: "industrial", symbol: "IND", name: "Industrial", sector: "Classic", color: "#ec4899" },
    { id: "bonds", symbol: "BND", name: "Bonds", sector: "Classic", color: "#10b981" },
    { id: "grain", symbol: "GRN", name: "Grain", sector: "Classic", color: "#eab308" },
    { id: "stock7", symbol: "STK7", name: "Stock 7", sector: "Placeholder", color: "#3b82f6" },
    { id: "stock8", symbol: "STK8", name: "Stock 8", sector: "Placeholder", color: "#8b5cf6" },
    { id: "stock9", symbol: "STK9", name: "Stock 9", sector: "Placeholder", color: "#06b6d4" },
    { id: "stock10", symbol: "STK10", name: "Stock 10", sector: "Placeholder", color: "#f97316" },
  ];

  return defs.map((d) => ({
    ...d,
    price: parValue,
    previousPrice: parValue,
    lastAction: null,
    lastAmount: 0,
    lastSpecial: "NONE",
    history: [{ tick: 0, price: parValue, label: "Open" }],
    splits: 0,
    crashes: 0,
  }));
}

export function createInitialPlayers(startingCash = 5000): Player[] {
  return [
    {
      id: "player-admin",
      name: "You (Host)",
      isAdmin: true,
      cash: startingCash,
      holdings: {},
      hasBorrowed: false,
      loanOwed: 0,
      totalDividendsEarned: 0,
      lastTradeAt: null,
    },
    {
      id: "player-2",
      name: "Alex",
      isAdmin: false,
      cash: startingCash - 2000,
      holdings: { gold: 1000, oil: 1000 },
      hasBorrowed: false,
      loanOwed: 0,
      totalDividendsEarned: 0,
      lastTradeAt: null,
    },
    {
      id: "player-3",
      name: "Jordan",
      isAdmin: false,
      cash: startingCash - 3000,
      holdings: { bonds: 1500, stock7: 1500 },
      hasBorrowed: false,
      loanOwed: 0,
      totalDividendsEarned: 0,
      lastTradeAt: null,
    },
  ];
}

/**
 * Computes the weighted probability distribution for movement steps (e.g., 5, 10, ..., 100).
 * Higher point jumps have exponentially lower probability.
 */
export function getMovementDistribution(settings: GameSettings): {
  amount: number;
  probability: number;
}[] {
  const steps: number[] = [];
  for (let v = settings.minMove; v <= settings.maxMove; v += settings.moveStep) {
    steps.push(v);
  }
  const decay = Math.min(0.98, Math.max(0.5, settings.volatilityDecay));
  const rawWeights = steps.map((_, idx) => Math.pow(decay, idx));
  const sum = rawWeights.reduce((acc, w) => acc + w, 0);

  return steps.map((amount, idx) => ({
    amount,
    probability: rawWeights[idx] / sum,
  }));
}

/**
 * Summarizes the movement distribution into 4 human-readable buckets for the Admin Panel.
 */
export function getMovementBuckets(settings: GameSettings) {
  const dist = getMovementDistribution(settings);
  const buckets = [
    { label: "5 – 20 pts", min: 5, max: 20, prob: 0 },
    { label: "25 – 45 pts", min: 25, max: 45, prob: 0 },
    { label: "50 – 75 pts", min: 50, max: 75, prob: 0 },
    { label: "80 – 100 pts", min: 80, max: 100, prob: 0 },
  ];

  for (const item of dist) {
    const b = buckets.find((x) => item.amount >= x.min && item.amount <= x.max);
    if (b) b.prob += item.probability;
  }

  return buckets;
}

/** Rolls a weighted movement amount from minMove..maxMove */
export function rollWeightedMove(settings: GameSettings): number {
  const dist = getMovementDistribution(settings);
  const r = Math.random();
  let cumulative = 0;
  for (const item of dist) {
    cumulative += item.probability;
    if (r <= cumulative) return item.amount;
  }
  return dist[dist.length - 1].amount;
}

/** Rolls one of the original dividend amounts (5, 10, or 20 cents) */
export function rollDividendAmount(settings: GameSettings): number {
  const arr = settings.dividendAmounts;
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Rolls the action for a single stock:
 * - If price > parValue (105+): Up, Down, or Dividend (weighted)
 * - If price <= parValue (100 or below): ONLY Up or Down (never dividend!)
 */
export function rollActionForStock(
  price: number,
  settings: GameSettings
): RollAction {
  const up = Math.max(0, settings.upWeight);
  const down = Math.max(0, settings.downWeight);
  const div = price > settings.parValue ? Math.max(0, settings.dividendWeight) : 0;

  const total = up + down + div;
  if (total <= 0) return Math.random() < 0.5 ? "UP" : "DOWN";

  const r = Math.random() * total;
  if (r < up) return "UP";
  if (r < up + down) return "DOWN";
  return "DIVIDEND";
}

/**
 * Executes a full market tick (Breakfast / Lunch / Dinner) across ALL stocks.
 */
export function runMarketTick(
  state: GameState,
  customSessionLabel?: string
): GameState {
  const { settings } = state;
  const nextTick = state.tickNumber + 1;
  const sessionLabel =
    customSessionLabel ??
    settings.scheduleLabels[state.nextSessionIndex] ??
    `Tick #${nextTick}`;

  // Clone players so we can update cash/holdings cleanly
  const players: Player[] = state.players.map((p) => ({
    ...p,
    holdings: { ...p.holdings },
  }));

  const results: StockTickResult[] = [];

  const updatedStocks: Stock[] = state.stocks.map((stock) => {
    const oldPrice = stock.price;
    const wasBelowPar = oldPrice <= settings.parValue;
    const action = rollActionForStock(oldPrice, settings);

    let amount = 0;
    let rawNewPrice = oldPrice;
    let newPrice = oldPrice;
    let special: SpecialEvent = "NONE";
    let dividendPaidTotal = 0;
    let splits = stock.splits;
    let crashes = stock.crashes;

    if (action === "DIVIDEND") {
      // Price stays put, pays original 5/10/20 cents per share
      amount = rollDividendAmount(settings);
      const payoutPerShare = amount / 100;
      for (const player of players) {
        const shares = player.holdings[stock.id] || 0;
        if (shares > 0) {
          const payout = Number((shares * payoutPerShare).toFixed(2));
          player.cash = Number((player.cash + payout).toFixed(2));
          player.totalDividendsEarned = Number(
            (player.totalDividendsEarned + payout).toFixed(2)
          );
          dividendPaidTotal = Number((dividendPaidTotal + payout).toFixed(2));
        }
      }
    } else {
      // UP or DOWN weighted 5..100
      amount = rollWeightedMove(settings);
      rawNewPrice = action === "UP" ? oldPrice + amount : oldPrice - amount;

      if (rawNewPrice >= settings.splitThreshold) {
        special = "SPLIT";
        newPrice = settings.parValue;
        splits += 1;
        // Double shares for all holders
        for (const player of players) {
          const shares = player.holdings[stock.id] || 0;
          if (shares > 0) {
            player.holdings[stock.id] = shares * 2;
          }
        }
      } else if (rawNewPrice <= settings.crashThreshold) {
        special = "CRASH";
        newPrice = settings.parValue;
        crashes += 1;
        // Wipe out shares for all holders
        for (const player of players) {
          if (player.holdings[stock.id]) {
            player.holdings[stock.id] = 0;
          }
        }
      } else {
        newPrice = rawNewPrice;
      }
    }

    results.push({
      stockId: stock.id,
      symbol: stock.symbol,
      stockName: stock.name,
      action,
      amount,
      oldPrice,
      newPrice,
      rawNewPrice,
      special,
      dividendPaidTotal,
      wasBelowPar,
    });

    const historyPoints =
      special === "SPLIT"
        ? [
            {
              tick: nextTick,
              price: settings.splitThreshold,
              label: sessionLabel,
              special,
            },
            {
              tick: nextTick,
              price: newPrice,
              label: sessionLabel,
              special: "NONE" as const,
              breakBefore: true,
            },
          ]
        : special === "CRASH"
          ? [
              {
                tick: nextTick,
                price: Math.max(0, settings.crashThreshold),
                label: sessionLabel,
                special,
              },
              {
                tick: nextTick,
                price: newPrice,
                label: sessionLabel,
                special: "NONE" as const,
                breakBefore: true,
              },
            ]
          : [{ tick: nextTick, price: newPrice, label: sessionLabel, special }];

    const allHistory = [...stock.history, ...historyPoints];
    const retainedTicks = new Set(
      [...new Set(allHistory.map((point) => point.tick))].slice(
        -MAX_STOCK_HISTORY_TICKS
      )
    );
    const history = allHistory.filter((point) => retainedTicks.has(point.tick));

    return {
      ...stock,
      previousPrice: oldPrice,
      price: newPrice,
      lastAction: action,
      lastAmount: amount,
      lastSpecial: special,
      history,
      splits,
      crashes,
    };
  });

  const newLog: TickLog = {
    tickNumber: nextTick,
    sessionLabel,
    timestamp: new Date().toISOString(),
    results,
  };

  return {
    ...state,
    tickNumber: nextTick,
    nextSessionIndex: (state.nextSessionIndex + 1) % 3,
    stocks: updatedStocks,
    players,
    logs: [newLog, ...state.logs.slice(0, 29)],
  };
}

/** Calculate a player's portfolio value (holdings only, in dollars) */
export function getPortfolioValue(player: Player, stocks: Stock[]): number {
  let total = 0;
  for (const stock of stocks) {
    const shares = player.holdings[stock.id] || 0;
    total += shares * (stock.price / 100);
  }
  return Number(total.toFixed(2));
}

/** Calculate net worth: cash + holdings - loanOwed */
export function getNetWorth(player: Player, stocks: Stock[]): number {
  const portfolio = getPortfolioValue(player, stocks);
  return Number((player.cash + portfolio - player.loanOwed).toFixed(2));
}

/** Format points as dollars (e.g., 125 -> "$1.25") */
export function formatPointsAsDollars(points: number): string {
  return `$${(points / 100).toFixed(2)}`;
}

/** Format dollar currency cleanly */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
