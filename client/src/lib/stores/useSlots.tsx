import { create } from "zustand";

export type Symbol = "cherry" | "lemon" | "orange" | "grape" | "bell" | "seven" | "diamond" | "bar";

export const SYMBOLS: Symbol[] = ["cherry", "lemon", "orange", "grape", "bell", "seven", "diamond", "bar"];

export const SYMBOL_COLORS: Record<Symbol, string> = {
  cherry: "#e74c3c",
  lemon: "#f1c40f",
  orange: "#e67e22",
  grape: "#9b59b6",
  bell: "#f39c12",
  seven: "#e74c3c",
  diamond: "#3498db",
  bar: "#2c3e50",
};

export const SYMBOL_EMOJIS: Record<Symbol, string> = {
  cherry: "🍒",
  lemon: "🍋",
  orange: "🍊",
  grape: "🍇",
  bell: "🔔",
  seven: "7️⃣",
  diamond: "💎",
  bar: "🎰",
};

export const PAYOUTS: Record<Symbol, number> = {
  cherry: 2,
  lemon: 3,
  orange: 4,
  grape: 5,
  bell: 8,
  seven: 15,
  diamond: 25,
  bar: 50,
};

interface SlotsState {
  balance: number;
  bet: number;
  reels: Symbol[][];
  visibleSymbols: [Symbol, Symbol, Symbol];
  spinning: boolean;
  lastWin: number;
  autoSpin: boolean;
  spinCount: number;
  accountNumber: string | null;
  sessionTotalWin: number;
  totalWin: number;

  spin: () => void;
  setBet: (bet: number) => void;
  increaseBet: () => void;
  decreaseBet: () => void;
  setMaxBet: () => void;
  toggleAutoSpin: () => void;
  stopAutoSpin: () => void;
  finishSpin: () => void;
  setAccountNumber: (num: string) => void;
  setBalance: (balance: number) => void;
  setTotalWin: (totalWin: number) => void;
  syncBalance: (amount: number, game: string, type: "bet" | "win") => Promise<boolean>;
  addSessionWin: (amount: number) => void;
  resetSessionWin: () => void;
}

function getRandomSymbol(): Symbol {
  return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
}

function generateReelStrip(): Symbol[] {
  const strip: Symbol[] = [];
  for (let i = 0; i < 20; i++) {
    strip.push(getRandomSymbol());
  }
  return strip;
}

export const BET_VALUES = [0.10, 0.20, 0.50, 1.00, 2.00, 3.00, 4.00, 5.00, 6.00];

export const useSlots = create<SlotsState>((set, get) => ({
  balance: 0,
  bet: 0.10,
  reels: [generateReelStrip(), generateReelStrip(), generateReelStrip()],
  visibleSymbols: [getRandomSymbol(), getRandomSymbol(), getRandomSymbol()],
  spinning: false,
  lastWin: 0,
  autoSpin: false,
  spinCount: 0,
  accountNumber: null,
  sessionTotalWin: 0,
  totalWin: 0,

  spin: () => {
    const state = get();
    if (state.spinning) return;
    if (state.balance < state.bet) return;

    set({
      spinning: true,
      balance: state.balance - state.bet,
      lastWin: 0,
      spinCount: state.spinCount + 1,
    });
  },

  finishSpin: () => {
    const state = get();
    const result: [Symbol, Symbol, Symbol] = [
      getRandomSymbol(),
      getRandomSymbol(),
      getRandomSymbol(),
    ];

    let winAmount = 0;
    if (result[0] === result[1] && result[1] === result[2]) {
      winAmount = state.bet * PAYOUTS[result[0]];
    } else if (result[0] === result[1] || result[1] === result[2] || result[0] === result[2]) {
      const matchedSymbol = result[0] === result[1] ? result[0] : result[0] === result[2] ? result[0] : result[1];
      winAmount = Math.floor(state.bet * PAYOUTS[matchedSymbol] * 0.25);
    }

    set({
      spinning: false,
      visibleSymbols: result,
      lastWin: winAmount,
    });
  },

  setBet: (bet: number) => {
    if (!get().spinning) {
      const clamped = Math.max(BET_VALUES[0], Math.min(bet, BET_VALUES[BET_VALUES.length - 1], get().balance));
      const closest = BET_VALUES.reduce((prev, curr) => Math.abs(curr - clamped) < Math.abs(prev - clamped) ? curr : prev);
      set({ bet: closest });
    }
  },

  increaseBet: () => {
    const state = get();
    if (state.spinning) return;
    const currentIndex = BET_VALUES.findIndex(v => Math.abs(v - state.bet) < 0.001);
    const idx = currentIndex === -1 ? 0 : currentIndex;
    if (idx < BET_VALUES.length - 1) {
      const newBet = BET_VALUES[idx + 1];
      if (newBet <= state.balance) {
        set({ bet: newBet });
      }
    }
  },

  decreaseBet: () => {
    const state = get();
    if (state.spinning) return;
    const currentIndex = BET_VALUES.findIndex(v => Math.abs(v - state.bet) < 0.001);
    const idx = currentIndex === -1 ? BET_VALUES.length - 1 : currentIndex;
    if (idx > 0) {
      set({ bet: BET_VALUES[idx - 1] });
    }
  },

  setMaxBet: () => {
    const state = get();
    if (state.spinning) return;
    const maxAffordable = BET_VALUES.filter(b => b <= state.balance);
    if (maxAffordable.length > 0) {
      set({ bet: maxAffordable[maxAffordable.length - 1] });
    }
  },

  toggleAutoSpin: () => set({ autoSpin: !get().autoSpin }),
  stopAutoSpin: () => set({ autoSpin: false }),

  setAccountNumber: (num: string) => set({ accountNumber: num }),
  setBalance: (balance: number) => set({ balance }),
  setTotalWin: (totalWin: number) => set({ totalWin }),
  addSessionWin: (amount: number) => set((s) => ({ sessionTotalWin: s.sessionTotalWin + amount, totalWin: s.totalWin + amount })),
  resetSessionWin: () => set({ sessionTotalWin: 0 }),
  syncBalance: async (amount: number, game: string, type: "bet" | "win") => {
    const state = get();
    if (!state.accountNumber) return false;
    try {
      const res = await fetch("/api/casino/update-balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountNumber: state.accountNumber,
          amount,
          game,
          type,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (type === "bet") {
          set({ balance: data.balance });
        }
        return true;
      }
      console.error("syncBalance error:", data.error);
      return false;
    } catch (err) {
      console.error("syncBalance fetch error:", err);
      return false;
    }
  },
}));
