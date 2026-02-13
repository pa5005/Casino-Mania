import { create } from "zustand";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

const bufferCache = new Map<string, AudioBuffer>();

async function loadBuffer(src: string): Promise<AudioBuffer | null> {
  if (bufferCache.has(src)) return bufferCache.get(src)!;
  try {
    const ctx = getAudioContext();
    const response = await fetch(src);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    bufferCache.set(src, audioBuffer);
    return audioBuffer;
  } catch {
    return null;
  }
}

function playBuffer(src: string, volume: number, isMuted: boolean) {
  if (isMuted) return;
  const buf = bufferCache.get(src);
  if (!buf) {
    loadBuffer(src).then(loaded => {
      if (loaded) playBufferDirect(loaded, volume);
    });
    return;
  }
  playBufferDirect(buf, volume);
}

function playBufferDirect(buf: AudioBuffer, volume: number) {
  const ctx = getAudioContext();
  const source = ctx.createBufferSource();
  source.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(0);
}

const SOUNDS = {
  reelSpin: "/sounds/reel-spin.mp3",
  reelStop: "/sounds/reel-stop.mp3",
  impact: "/sounds/impact.mp3",
  win: "/sounds/win.mp3",
  bigWin: "/sounds/big-win.mp3",
  lionRoar: "/sounds/lion-roar.mp3",
  freeSpins: "/sounds/free-spins.mp3",
  betChange: "/sounds/bet-change.mp3",
  whoosh: "/sounds/whoosh.mp3",
  coinExplosion: "/sounds/coin-explosion.mp3",
  hit: "/sounds/hit.mp3",
  success: "/sounds/success.mp3",
};

interface AudioState {
  backgroundMusic: HTMLAudioElement | null;
  hitSound: HTMLAudioElement | null;
  successSound: HTMLAudioElement | null;
  isMuted: boolean;
  soundsReady: boolean;

  reelSpinSound: HTMLAudioElement | null;
  reelStopSound: HTMLAudioElement | null;
  impactSound: HTMLAudioElement | null;
  winSound: HTMLAudioElement | null;
  bigWinSound: HTMLAudioElement | null;
  lionRoarSound: HTMLAudioElement | null;
  freeSpinsSound: HTMLAudioElement | null;
  betChangeSound: HTMLAudioElement | null;
  whooshSound: HTMLAudioElement | null;
  coinExplosionSound: HTMLAudioElement | null;

  setBackgroundMusic: (music: HTMLAudioElement) => void;
  setHitSound: (sound: HTMLAudioElement) => void;
  setSuccessSound: (sound: HTMLAudioElement) => void;

  toggleMute: () => void;
  playHit: () => void;
  playSuccess: () => void;

  initSlotSounds: () => void;
  playReelSpin: () => void;
  playReelStop: () => void;
  playImpact: () => void;
  playWin: () => void;
  playBigWin: () => void;
  playLionRoar: () => void;
  playFreeSpins: () => void;
  playBetChange: () => void;
  playWhoosh: () => void;
  playCoinExplosion: () => void;
  playPegTick: (row: number, totalRows: number) => void;
}

export const useAudio = create<AudioState>((set, get) => ({
  backgroundMusic: null,
  hitSound: null,
  successSound: null,
  isMuted: true,
  soundsReady: false,

  reelSpinSound: null,
  reelStopSound: null,
  impactSound: null,
  winSound: null,
  bigWinSound: null,
  lionRoarSound: null,
  freeSpinsSound: null,
  betChangeSound: null,
  whooshSound: null,
  coinExplosionSound: null,

  setBackgroundMusic: (music) => set({ backgroundMusic: music }),
  setHitSound: (sound) => set({ hitSound: sound }),
  setSuccessSound: (sound) => set({ successSound: sound }),

  toggleMute: () => {
    const { isMuted } = get();
    set({ isMuted: !isMuted });
    if (isMuted) {
      const ctx = getAudioContext();
      if (ctx.state === "suspended") ctx.resume();
      if (!get().soundsReady) {
        Promise.all(Object.values(SOUNDS).map(src => loadBuffer(src))).then(() => {
          set({ soundsReady: true });
        });
      }
    }
  },

  playHit: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.hit, 0.3, isMuted);
  },

  playSuccess: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.success, 0.5, isMuted);
  },

  initSlotSounds: () => {
    getAudioContext();
    Promise.all(Object.values(SOUNDS).map(src => loadBuffer(src))).then(() => {
      set({ soundsReady: true });
    });
  },

  playReelSpin: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.reelSpin, 0.4, isMuted);
  },

  playReelStop: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.reelStop, 0.5, isMuted);
  },

  playImpact: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.impact, 0.6, isMuted);
  },

  playWin: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.win, 0.6, isMuted);
  },

  playBigWin: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.bigWin, 0.7, isMuted);
  },

  playLionRoar: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.lionRoar, 0.7, isMuted);
  },

  playFreeSpins: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.freeSpins, 0.7, isMuted);
  },

  playBetChange: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.betChange, 0.4, isMuted);
  },

  playWhoosh: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.whoosh, 0.5, isMuted);
  },

  playCoinExplosion: () => {
    const { isMuted } = get();
    playBuffer(SOUNDS.coinExplosion, 0.6, isMuted);
  },

  playPegTick: (row: number, totalRows: number) => {
    const { isMuted } = get();
    if (isMuted) return;
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = 800 + (row / totalRows) * 1200;
      osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, ctx.currentTime + 0.03);
      osc.type = "sine";
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.06);
    } catch {}
  },
}));
