import { create } from "zustand";

let audioCtx: AudioContext | null = null;
let mobileUnlocked = false;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function ensureResumed() {
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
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
  ensureResumed();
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
  try {
    const ctx = getAudioContext();
    const source = ctx.createBufferSource();
    source.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(0);
  } catch {}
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
  playPegTick: (row: number, totalRows: number, streakCount?: number) => void;
  playWhooshVariant: () => void;
  playCrashTakeoff: () => void;
  playCrashRising: (multiplier: number) => void;
  playCrashTick: () => void;
  playCrashPanic: () => void;
  playCrashBoom: () => void;
  playCrashCashout: () => void;
  unlockAudioForMobile: () => void;
}

export const useAudio = create<AudioState>((set, get) => ({
  backgroundMusic: null,
  hitSound: null,
  successSound: null,
  isMuted: false,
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
      ctx.resume().catch(() => {});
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

  playPegTick: (row: number, totalRows: number, streakCount?: number) => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      const streakBonus = (streakCount && streakCount >= 3) ? (streakCount - 2) * 50 : 0;
      const baseFreq = 800 + (row / totalRows) * 1200 + streakBonus;
      const variation = 1 + (Math.random() - 0.5) * 0.08;
      const freq = baseFreq * variation;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(freq * 0.7, ctx.currentTime + 0.12);

      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 4, ctx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(freq * 2, ctx.currentTime + 0.04);

      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0.03, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc1.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.12);
      osc2.start(ctx.currentTime);
      osc2.stop(ctx.currentTime + 0.04);
    } catch {}
  },

  playWhooshVariant: () => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    const rate = 0.9 + Math.random() * 0.2;
    const buf = bufferCache.get(SOUNDS.whoosh);
    if (!buf) {
      loadBuffer(SOUNDS.whoosh).then(loaded => {
        if (loaded) {
          const ctx = getAudioContext();
          const source = ctx.createBufferSource();
          source.buffer = loaded;
          source.playbackRate.value = rate;
          const g = ctx.createGain();
          g.gain.value = 0.5;
          source.connect(g);
          g.connect(ctx.destination);
          source.start(0);
        }
      });
      return;
    }
    const ctx = getAudioContext();
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    source.connect(g);
    g.connect(ctx.destination);
    source.start(0);
  },

  playCrashTakeoff: () => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);

      const noise = ctx.createOscillator();
      const nGain = ctx.createGain();
      noise.type = "sine";
      noise.frequency.setValueAtTime(150, ctx.currentTime);
      noise.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.3);
      nGain.gain.setValueAtTime(0.1, ctx.currentTime);
      nGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      noise.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(ctx.currentTime);
      noise.stop(ctx.currentTime + 0.4);
    } catch {}
  },

  playCrashRising: (multiplier: number) => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      const freq = 300 + Math.min(multiplier * 80, 1200);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.05, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  },

  playCrashTick: () => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.06);
    } catch {}
  },

  playCrashPanic: () => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        const t = ctx.currentTime + i * 0.12;
        osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 660, t);
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.1);
      }

      const alarm = ctx.createOscillator();
      const alarmGain = ctx.createGain();
      alarm.type = "sawtooth";
      alarm.frequency.setValueAtTime(600, ctx.currentTime + 0.5);
      alarm.frequency.linearRampToValueAtTime(900, ctx.currentTime + 0.8);
      alarm.frequency.linearRampToValueAtTime(600, ctx.currentTime + 1.1);
      alarm.frequency.linearRampToValueAtTime(900, ctx.currentTime + 1.4);
      alarmGain.gain.setValueAtTime(0.08, ctx.currentTime + 0.5);
      alarmGain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.9);
      alarmGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
      alarm.connect(alarmGain);
      alarmGain.connect(ctx.destination);
      alarm.start(ctx.currentTime + 0.5);
      alarm.stop(ctx.currentTime + 1.5);
    } catch {}
  },

  playCrashBoom: () => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      const bufSize = ctx.sampleRate * 0.5;
      const noiseBuffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.08));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(800, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.3);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(ctx.currentTime);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(80, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(20, ctx.currentTime + 0.3);
      oscGain.gain.setValueAtTime(0.4, ctx.currentTime);
      oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);
    } catch {}
  },

  playCrashCashout: () => {
    const { isMuted } = get();
    if (isMuted) return;
    ensureResumed();
    try {
      const ctx = getAudioContext();
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const t = ctx.currentTime + i * 0.08;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    } catch {}
  },

  unlockAudioForMobile: () => {
    try {
      const ctx = getAudioContext();
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      if (!mobileUnlocked) {
        mobileUnlocked = true;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(0);
        osc.stop(ctx.currentTime + 0.01);
      }

      if (get().isMuted) {
        set({ isMuted: false });
      }

      if (!get().soundsReady) {
        Promise.all(Object.values(SOUNDS).map(src => loadBuffer(src))).then(() => {
          set({ soundsReady: true });
        });
      }
    } catch {}
  },
}));
