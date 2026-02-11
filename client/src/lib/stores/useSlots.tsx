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

  spin: () => void;
  setBet: (bet: number) => void;
  increaseBet: () => void;
  decreaseBet: () => void;
  setMaxBet: () => void;
  toggleAutoSpin: () => void;
  stopAutoSpin: () => void;
  finishSpin: () => void;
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

const BET_VALUES = [1, 2, 5, 10, 25, 50, 100];

export const useSlots = create<SlotsState>((set, get) => ({
  balance: 1000,
  bet: 10,
  reels: [generateReelStrip(), generateReelStrip(), generateReelStrip()],
  visibleSymbols: [getRandomSymbol(), getRandomSymbol(), getRandomSymbol()],
  spinning: false,
  lastWin: 0,
  autoSpin: false,
  spinCount: 0,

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
      balance: state.balance + winAmount,
    });
  },

  setBet: (bet: number) => {
    if (!get().spinning) {
      set({ bet: Math.min(bet, get().balance) });
    }
  },

  increaseBet: () => {
    const state = get();
    if (state.spinning) return;
    const currentIndex = BET_VALUES.indexOf(state.bet);
    if (currentIndex < BET_VALUES.length - 1) {
      const newBet = BET_VALUES[currentIndex + 1];
      if (newBet <= state.balance) {
        set({ bet: newBet });
      }
    }
  },

  decreaseBet: () => {
    const state = get();
    if (state.spinning) return;
    const currentIndex = BET_VALUES.indexOf(state.bet);
    if (currentIndex > 0) {
      set({ bet: BET_VALUES[currentIndex - 1] });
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
}));
