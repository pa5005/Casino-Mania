import { create } from "zustand";

interface AudioState {
  backgroundMusic: HTMLAudioElement | null;
  hitSound: HTMLAudioElement | null;
  successSound: HTMLAudioElement | null;
  isMuted: boolean;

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
}

function playCloned(sound: HTMLAudioElement | null, volume: number, isMuted: boolean) {
  if (!sound || isMuted) return;
  const clone = sound.cloneNode() as HTMLAudioElement;
  clone.volume = volume;
  clone.play().catch(() => {});
}

export const useAudio = create<AudioState>((set, get) => ({
  backgroundMusic: null,
  hitSound: null,
  successSound: null,
  isMuted: true,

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
  },

  playHit: () => {
    const { hitSound, isMuted } = get();
    playCloned(hitSound, 0.3, isMuted);
  },

  playSuccess: () => {
    const { successSound, isMuted } = get();
    if (successSound && !isMuted) {
      successSound.currentTime = 0;
      successSound.play().catch(() => {});
    }
  },

  initSlotSounds: () => {
    const load = (src: string) => {
      const audio = new Audio(src);
      audio.preload = "auto";
      return audio;
    };
    set({
      reelSpinSound: load("/sounds/reel-spin.wav"),
      reelStopSound: load("/sounds/reel-stop.wav"),
      impactSound: load("/sounds/impact.wav"),
      winSound: load("/sounds/win.wav"),
      bigWinSound: load("/sounds/big-win.wav"),
      lionRoarSound: load("/sounds/lion-roar.wav"),
      freeSpinsSound: load("/sounds/free-spins.wav"),
      betChangeSound: load("/sounds/bet-change.mp3"),
      whooshSound: load("/sounds/whoosh.mp3"),
      coinExplosionSound: load("/sounds/coin-explosion.mp3"),
    });
  },

  playReelSpin: () => {
    const { reelSpinSound, isMuted } = get();
    playCloned(reelSpinSound, 0.5, isMuted);
  },

  playReelStop: () => {
    const { reelStopSound, isMuted } = get();
    playCloned(reelStopSound, 0.6, isMuted);
  },

  playImpact: () => {
    const { impactSound, isMuted } = get();
    playCloned(impactSound, 0.7, isMuted);
  },

  playWin: () => {
    const { winSound, isMuted } = get();
    playCloned(winSound, 0.7, isMuted);
  },

  playBigWin: () => {
    const { bigWinSound, isMuted } = get();
    playCloned(bigWinSound, 0.8, isMuted);
  },

  playLionRoar: () => {
    const { lionRoarSound, isMuted } = get();
    playCloned(lionRoarSound, 0.8, isMuted);
  },

  playFreeSpins: () => {
    const { freeSpinsSound, isMuted } = get();
    playCloned(freeSpinsSound, 0.8, isMuted);
  },

  playBetChange: () => {
    const { betChangeSound, isMuted } = get();
    playCloned(betChangeSound, 0.5, isMuted);
  },

  playWhoosh: () => {
    const { whooshSound, isMuted } = get();
    playCloned(whooshSound, 0.6, isMuted);
  },

  playCoinExplosion: () => {
    const { coinExplosionSound, isMuted } = get();
    playCloned(coinExplosionSound, 0.7, isMuted);
  },
}));
