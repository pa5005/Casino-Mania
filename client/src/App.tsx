import { Suspense, lazy, useEffect, useState, useCallback, useRef } from "react";
import "@fontsource/inter";
import SoundManager from "./components/SoundManager";
import Lobby from "./components/Lobby";
import JackpotBar from "./components/JackpotBar";
import { useAudio } from "./lib/stores/useAudio";
import { useSlots } from "./lib/stores/useSlots";
import PinLogin from "./components/PinLogin";

const SlotGame3DWrapper = lazy(() => import("./components/SlotGame3DWrapper"));
const SlotGame2D = lazy(() => import("./components/SlotGame2D"));
const SlotGame3 = lazy(() => import("./components/SlotGame3"));
const MinesGame = lazy(() => import("./components/MinesGame"));
const DiceGame = lazy(() => import("./components/DiceGame"));
const PlinkoGame = lazy(() => import("./components/PlinkoGame"));
const ColorRushReactor = lazy(() => import("./components/ColorRushReactor"));
const ChickenCrashGame = lazy(() => import("./components/ChickenCrashGame"));
const KenoGame = lazy(() => import("./components/KenoGame"));

const LOBBY_IMAGES = [
  "/images/game-fishing-treasure.jpg",
  "/images/game-lucky-goddess.jpg",
  "/images/game-neon-dragon.jpg",
  "/images/game-pig-king.jpg",
  "/images/game-sevens-deluxe.jpg",
  "/images/game-spin-fortune.jpg",
  "/images/lobby-bg.webp",
  "/images/slots3/game-thumbnail.webp",
  "/images/game-mines.webp",
  "/images/game-dice.webp",
  "/images/game-plinko.webp",
  "/images/game-color-rush.webp",
  "/images/game-chicken-crash.webp",
  "/images/game-keno.webp",
];

const TOTAL_ASSETS = LOBBY_IMAGES.length;

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

function preloadSound(src: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = "none";
    audio.src = src;
    resolve();
  });
}

function LoadingScreen({ progress, loaded }: { progress: number; loaded: boolean }) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots(d => d.length >= 3 ? "" : d + ".");
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      zIndex: 9999,
      background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Inter', sans-serif",
      opacity: loaded ? 0 : 1,
      transition: "opacity 0.3s ease",
      pointerEvents: loaded ? "none" : "auto",
    }}>
      <div style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.15) 0%, transparent 60%)",
        pointerEvents: "none",
      }} />

      <div style={{
        fontSize: "clamp(32px, 6vw, 56px)",
        fontWeight: 900,
        background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        letterSpacing: "4px",
        marginBottom: "8px",
        textShadow: "0 0 40px rgba(255,215,0,0.3)",
        filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
      }}>
        MEGA SLOTS
      </div>

      <div style={{
        fontSize: "clamp(11px, 2vw, 14px)",
        color: "rgba(255,215,0,0.6)",
        letterSpacing: "6px",
        textTransform: "uppercase",
        marginBottom: "clamp(30px, 6vh, 60px)",
      }}>
        CASINO
      </div>

      <div style={{
        width: "clamp(220px, 60vw, 360px)",
        height: "6px",
        background: "rgba(255,255,255,0.08)",
        borderRadius: "3px",
        overflow: "hidden",
        position: "relative",
        border: "1px solid rgba(138,43,226,0.2)",
      }}>
        <div style={{
          width: `${progress}%`,
          height: "100%",
          background: "linear-gradient(90deg, #8B5CF6, #A855F7, #D946EF)",
          borderRadius: "3px",
          transition: "width 0.15s ease-out",
          boxShadow: "0 0 12px rgba(168,85,247,0.5)",
        }} />
      </div>

      <div style={{
        marginTop: "16px",
        fontSize: "clamp(12px, 2vw, 14px)",
        color: "rgba(255,255,255,0.5)",
        letterSpacing: "2px",
      }}>
        {Math.round(progress)}%
      </div>

      <div style={{
        marginTop: "8px",
        fontSize: "clamp(11px, 1.8vw, 13px)",
        color: "rgba(255,255,255,0.35)",
        letterSpacing: "1px",
      }}>
        Loading{dots}
      </div>

      <style>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </div>
  );
}

const GAME_2D_ASSETS = [
  "/images/slots/sym_10.png",
  "/images/slots/sym_j.png",
  "/images/slots/sym_q.png",
  "/images/slots/sym_k.png",
  "/images/slots/sym_a.png",
  "/images/slots/sym_frog.png",
  "/images/slots/sym_coin.png",
  "/images/slots/sym_lion.png",
  "/images/slots/sym_dragon.png",
  "/images/slots/sym_wild.png",
  "/images/slots/frame.webp",
  "/images/slots/spin_button.png",
];

const GAME_3D_ASSETS = [
  "/images/slots/spin_button.png",
];

const GAME_3_CLASSIC_ASSETS = [
  "/images/slots3/frame.webp",
  "/images/slots3/7lucky.png",
  "/images/slots3/brilliant-diamond.png",
  "/images/slots3/classic-1bar.png",
  "/images/slots3/classic-2bar.png",
  "/images/slots3/classic-3bar.png",
  "/images/slots3/emerald.png",
  "/images/slots3/wild-star.png",
  "/images/slots3/amethyst.png",
  "/images/slots3/ruby.png",
  "/images/slots3/sapphire.png",
  "/images/slots/spin_button.png",
];

const MINES_GAME_ASSETS = [
  "/images/mines/closed.png",
  "/images/mines/safe.png",
  "/images/mines/mine.png",
  "/images/mines/sparkle.png",
  "/images/mines/explosion.png",
  "/images/mines/bg.jpg",
];

const DICE_GAME_ASSETS = [
  "/images/game-dice.webp",
];

const PLINKO_GAME_ASSETS = [
  "/images/game-plinko.webp",
];

const COLORRUSH_GAME_ASSETS = [
  "/images/game-color-rush.webp",
];

const KENO_GAME_ASSETS = [
  "/images/keno-bg.webp",
  "/images/game-keno.webp",
];

const CHICKEN_CRASH_ASSETS = [
  "/images/chicken/idle.svg",
  "/images/chicken/fly.svg",
  "/images/chicken/panic.svg",
  "/images/chicken/explosion.svg",
  "/images/chicken/cloud.svg",
  "/images/chicken/boom.svg",
  "/images/chicken-crash-bg.webp",
];

function GameLoadingScreen({ progress, gameName }: { progress: number; gameName: string }) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots(d => d.length >= 3 ? "" : d + ".");
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      position: "absolute",
      inset: 0,
      zIndex: 9998,
      background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Inter', sans-serif",
    }}>
      <div style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, rgba(138,43,226,0.12) 0%, transparent 60%)",
        pointerEvents: "none",
      }} />

      <div style={{
        fontSize: "clamp(20px, 4vw, 32px)",
        fontWeight: 800,
        background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        letterSpacing: "2px",
        marginBottom: "6px",
        filter: "drop-shadow(0 0 15px rgba(255,215,0,0.3))",
      }}>
        {gameName}
      </div>

      <div style={{
        fontSize: "clamp(10px, 1.8vw, 13px)",
        color: "rgba(255,255,255,0.4)",
        letterSpacing: "4px",
        textTransform: "uppercase",
        marginBottom: "clamp(24px, 5vh, 50px)",
      }}>
        LOADING GAME
      </div>

      <div style={{
        width: "clamp(200px, 50vw, 300px)",
        height: "5px",
        background: "rgba(255,255,255,0.06)",
        borderRadius: "3px",
        overflow: "hidden",
        border: "1px solid rgba(255,215,0,0.15)",
      }}>
        <div style={{
          width: `${progress}%`,
          height: "100%",
          background: "linear-gradient(90deg, #FFD700, #FFA500, #FF8C00)",
          borderRadius: "3px",
          transition: "width 0.12s ease-out",
          boxShadow: "0 0 10px rgba(255,215,0,0.5)",
        }} />
      </div>

      <div style={{
        marginTop: "14px",
        fontSize: "clamp(11px, 1.8vw, 13px)",
        color: "rgba(255,255,255,0.45)",
        letterSpacing: "1px",
      }}>
        {Math.round(progress)}%
      </div>

      <div style={{
        marginTop: "6px",
        fontSize: "clamp(10px, 1.5vw, 12px)",
        color: "rgba(255,255,255,0.3)",
      }}>
        Loading{dots}
      </div>
    </div>
  );
}

function RotatePhoneOverlay() {
  const [isMobile] = useState(() => {
    return window.innerWidth < 1024 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  });
  const [isPortrait, setIsPortrait] = useState(() => window.innerHeight > window.innerWidth);

  useEffect(() => {
    const check = () => setIsPortrait(window.innerHeight > window.innerWidth);
    const onOrient = () => setTimeout(check, 300);
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", onOrient);
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", onOrient);
    };
  }, []);

  if (!isMobile || !isPortrait) return null;

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      zIndex: 99999,
      background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Inter', sans-serif",
      gap: "24px",
    }}>
      <div style={{
        animation: "rotatePhoneAnim 2.5s ease-in-out infinite",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}>
        <svg width="80" height="120" viewBox="0 0 80 120" fill="none">
          <rect x="10" y="10" width="60" height="100" rx="10" stroke="white" strokeWidth="3" fill="none" opacity="0.9"/>
          <rect x="30" y="100" width="20" height="3" rx="1.5" fill="white" opacity="0.5"/>
          <circle cx="40" cy="16" r="2" fill="white" opacity="0.4"/>
        </svg>
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" style={{ marginLeft: "8px" }}>
          <path d="M5 20C5 10 15 5 25 5" stroke="#FFD700" strokeWidth="3" fill="none" strokeLinecap="round"/>
          <path d="M20 2L26 5L20 8" fill="#FFD700"/>
          <path d="M35 20C35 30 25 35 15 35" stroke="#FFD700" strokeWidth="3" fill="none" strokeLinecap="round"/>
          <path d="M20 38L14 35L20 32" fill="#FFD700"/>
        </svg>
      </div>

      <div style={{
        fontSize: "clamp(22px, 6vw, 32px)",
        fontWeight: 900,
        background: "linear-gradient(135deg, #FFD700, #FFA500)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        textAlign: "center",
        letterSpacing: "3px",
        textShadow: "none",
        filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
      }}>
        ROTATE YOUR PHONE
      </div>

      <div style={{
        fontSize: "clamp(14px, 3.5vw, 18px)",
        color: "rgba(255,255,255,0.7)",
        textAlign: "center",
        padding: "0 40px",
        lineHeight: 1.5,
      }}>
        Please turn your device sideways for the best gaming experience
      </div>

      <style>{`
        @keyframes rotatePhoneAnim {
          0%, 100% { transform: rotate(0deg); }
          30%, 70% { transform: rotate(-90deg); }
        }
      `}</style>
    </div>
  );
}

function MobileSwipeOverlay({ onBarHidden }: { onBarHidden?: (hidden: boolean) => void }) {
  const [isMobile] = useState(() => {
    return window.innerWidth < 1024 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  });
  const [showOverlay, setShowOverlay] = useState(false);
  const onBarHiddenRef = useRef(onBarHidden);
  onBarHiddenRef.current = onBarHidden;
  const doneRef = useRef(false);
  const lastHiddenHeightRef = useRef(0);

  const checkBarVisible = () => {
    const outerH = window.outerHeight || window.screen.availHeight || window.screen.height;
    const innerH = window.innerHeight;
    return (outerH - innerH) > 40;
  };

  useEffect(() => {
    if (!isMobile) {
      onBarHiddenRef.current?.(true);
      return;
    }

    const body = document.body;
    const spacer = document.getElementById('scroll-spacer');

    const showPrompt = () => {
      doneRef.current = false;
      setShowOverlay(true);
      onBarHiddenRef.current?.(false);
      body.classList.remove('locked');
      body.classList.add('scrollable');
      if (spacer) spacer.style.display = 'block';
      window.scrollTo(0, 0);
    };

    const finishSwipe = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      lastHiddenHeightRef.current = window.innerHeight;
      body.classList.remove('scrollable');
      body.classList.add('locked');
      if (spacer) spacer.style.display = 'none';
      window.scrollTo(0, 0);
      setShowOverlay(false);
      onBarHiddenRef.current?.(true);
    };

    if (!checkBarVisible()) {
      doneRef.current = true;
      lastHiddenHeightRef.current = window.innerHeight;
      onBarHiddenRef.current?.(true);
    } else {
      showPrompt();
    }

    const onScroll = () => {
      if (window.scrollY > 5 && !doneRef.current) {
        setTimeout(finishSwipe, 350);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    const autoHideRef = { id: 0 as any };
    if (!doneRef.current) {
      autoHideRef.id = setTimeout(() => {
        if (!doneRef.current) finishSwipe();
      }, 8000);
    }

    const onResize = () => {
      if (doneRef.current && checkBarVisible()) {
        const diff = Math.abs(window.innerHeight - lastHiddenHeightRef.current);
        if (diff > 30) {
          clearTimeout(autoHideRef.id);
          showPrompt();
          autoHideRef.id = setTimeout(() => {
            if (!doneRef.current) finishSwipe();
          }, 8000);
        }
      } else if (!doneRef.current && !checkBarVisible()) {
        finishSwipe();
      }
    };

    window.addEventListener('resize', onResize);

    const recheck = setInterval(() => {
      if (doneRef.current && checkBarVisible()) {
        const diff = Math.abs(window.innerHeight - lastHiddenHeightRef.current);
        if (diff > 30) {
          clearTimeout(autoHideRef.id);
          showPrompt();
          autoHideRef.id = setTimeout(() => {
            if (!doneRef.current) finishSwipe();
          }, 8000);
        }
      } else if (!doneRef.current && !checkBarVisible()) {
        finishSwipe();
      }
    }, 2000);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      clearTimeout(autoHideRef.id);
      clearInterval(recheck);
      body.classList.remove('scrollable');
      body.classList.add('locked');
      if (spacer) spacer.style.display = 'none';
    };
  }, [isMobile]);

  if (!isMobile || !showOverlay) return null;

  return (
    <div
      onClick={() => {
        if (!doneRef.current) {
          window.scrollTo({ top: 1, behavior: "smooth" });
        }
      }}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        zIndex: 10000,
        background: "rgba(0, 0, 0, 0.85)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
        gap: "10px",
      }}
    >
      <div style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        animation: "swipeHandAnim 1.8s ease-in-out infinite",
      }}>
        <svg width="36" height="60" viewBox="0 0 44 80" fill="none" style={{ filter: "drop-shadow(0 0 12px rgba(255,255,255,0.4))" }}>
          <path d="M22 0L14 10H20V30H24V10H30L22 0Z" fill="white" fillOpacity="0.9"/>
          <path d="M22 76C22 76 17 71 17 66V48C17 46.6 18.1 45.5 19.5 45.5H24.5C25.9 45.5 27 46.6 27 48V66C27 71 22 76 22 76Z" fill="white" fillOpacity="0.85"/>
        </svg>
      </div>

      <div style={{
        fontSize: "clamp(14px, 4vw, 20px)",
        fontWeight: 800,
        color: "white",
        textAlign: "center",
        letterSpacing: "2px",
        textShadow: "0 0 25px rgba(255,255,255,0.4)",
      }}>
        SLIDE UP TO HIDE BAR
      </div>

      <div style={{
        fontSize: "11px",
        color: "rgba(255,255,255,0.4)",
        marginTop: "4px",
      }}>
        Tap anywhere or slide up
      </div>

      <style>{`
        @keyframes swipeHandAnim {
          0%, 100% { transform: translateY(12px); opacity: 0.6; }
          50% { transform: translateY(-18px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

type Screen = "lobby" | "game3d" | "game2d" | "game3_classic" | "mines" | "dice" | "plinko" | "colorrush" | "chickencrash" | "keno";

function preloadGameAssets(
  assets: string[],
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve) => {
    const imageAssets = assets.filter(src => src.match(/\.(png|jpg|jpeg|webp|gif)$/i));
    let loaded = 0;
    const total = imageAssets.length;
    if (total === 0) { onProgress(100); resolve(); return; }

    const onDone = () => {
      loaded++;
      onProgress(Math.min((loaded / total) * 100, 100));
      if (loaded >= total) resolve();
    };

    imageAssets.forEach(src => preloadImage(src).then(onDone));

    setTimeout(() => { if (loaded < total) resolve(); }, 2000);
  });
}

function App() {
  const [casinoAccount, setCasinoAccount] = useState<{id: number; accountNumber: string; balance: number; username: string | null} | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const authCheckRef = useRef(false);

  useEffect(() => {
    if (authCheckRef.current) return;
    authCheckRef.current = true;
    const stored = localStorage.getItem("casino_account_number");
    if (!stored) {
      setAuthChecked(true);
      return;
    }
    fetch("/api/casino/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: stored }),
    })
      .then(r => r.json().then(d => ({ ok: r.ok, data: d })))
      .then(({ ok, data }) => {
        if (ok) {
          setCasinoAccount(data);
          useSlots.getState().setAccountNumber(data.accountNumber);
          useSlots.getState().setBalance(data.balance);
        } else {
          localStorage.removeItem("casino_account_number");
        }
        setAuthChecked(true);
      })
      .catch(() => {
        localStorage.removeItem("casino_account_number");
        setAuthChecked(true);
      });
  }, []);

  const [screen, setScreen] = useState<Screen>("lobby");
  const [fadeOut, setFadeOut] = useState(false);
  const [fadeIn, setFadeIn] = useState(false);
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadingDone, setLoadingDone] = useState(false);
  const loadedCountRef = useRef(0);
  const audioUnlockedRef = useRef(false);

  useEffect(() => {
    const unlockAudio = () => {
      useAudio.getState().unlockAudioForMobile();
      if (!audioUnlockedRef.current) {
        audioUnlockedRef.current = true;
      }
    };
    document.addEventListener("touchstart", unlockAudio, { passive: true });
    document.addEventListener("touchend", unlockAudio, { passive: true });
    document.addEventListener("click", unlockAudio);
    return () => {
      document.removeEventListener("touchstart", unlockAudio);
      document.removeEventListener("touchend", unlockAudio);
      document.removeEventListener("click", unlockAudio);
    };
  }, []);

  const [gameLoading, setGameLoading] = useState(false);
  const [gameLoadProgress, setGameLoadProgress] = useState(0);
  const [gameLoadName, setGameLoadName] = useState("");
  const [mobileBarHidden, setMobileBarHidden] = useState(() => {
    const mobile = window.innerWidth < 1024 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    return !mobile;
  });
  const [isMobileDevice] = useState(() => {
    return window.innerWidth < 1024 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  });
  const [isPortraitMode, setIsPortraitMode] = useState(() => window.innerHeight > window.innerWidth);

  useEffect(() => {
    const check = () => setIsPortraitMode(window.innerHeight > window.innerWidth);
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", () => setTimeout(check, 200));
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const onAssetLoaded = () => {
      loadedCountRef.current += 1;
      const pct = Math.min((loadedCountRef.current / TOTAL_ASSETS) * 100, 100);
      if (!cancelled) setLoadProgress(pct);
      if (loadedCountRef.current >= TOTAL_ASSETS && !cancelled) {
        setTimeout(() => {
          setAssetsLoaded(true);
          setTimeout(() => setLoadingDone(true), 700);
        }, 300);
      }
    };

    LOBBY_IMAGES.forEach(src => preloadImage(src).then(onAssetLoaded));

    const safetyTimer = setTimeout(() => {
      if (!cancelled && loadedCountRef.current < TOTAL_ASSETS) {
        setAssetsLoaded(true);
        setTimeout(() => setLoadingDone(true), 200);
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
    };
  }, []);

  const handleNavigate = useCallback((target: Screen, gameId?: string) => {
    if (target === "lobby") {
      setFadeOut(true);
      setTimeout(() => {
        setScreen("lobby");
        setFadeOut(false);
        setFadeIn(true);
        setTimeout(() => setFadeIn(false), 180);
      }, 180);
      return;
    }

    const assets = target === "game2d" ? GAME_2D_ASSETS : target === "game3_classic" ? GAME_3_CLASSIC_ASSETS : target === "mines" ? MINES_GAME_ASSETS : target === "dice" ? DICE_GAME_ASSETS : target === "plinko" ? PLINKO_GAME_ASSETS : target === "colorrush" ? COLORRUSH_GAME_ASSETS : target === "chickencrash" ? CHICKEN_CRASH_ASSETS : target === "keno" ? KENO_GAME_ASSETS : GAME_3D_ASSETS;
    const name = target === "game2d" ? "Neon Dragon Hyper Spin" : target === "game3_classic" ? "Classic Gems" : target === "mines" ? "Mines" : target === "dice" ? "Dice" : target === "plinko" ? "Plinko" : target === "colorrush" ? "Color Rush Reactor" : target === "chickencrash" ? "Chicken Crash" : target === "keno" ? "Keno" : "Mega Slots 3D";

    setFadeOut(true);
    setTimeout(() => {
      setScreen(target);
      setFadeOut(false);
      setGameLoading(true);
      setGameLoadProgress(0);
      setGameLoadName(name);

      preloadGameAssets(assets, (pct) => {
        setGameLoadProgress(pct);
      }).then(() => {
        setTimeout(() => {
          setGameLoading(false);
          setGameLoadProgress(0);
        }, 150);
      });
    }, 180);
  }, []);

  const needsRotation = isMobileDevice && isPortraitMode;

  if (!authChecked) {
    return (
      <div style={{
        position: "fixed",
        inset: 0,
        background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
      }}>
        <div style={{
          fontSize: "clamp(28px, 5vw, 42px)",
          fontWeight: 900,
          background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "4px",
          filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
        }}>
          MEGA SLOTS
        </div>
      </div>
    );
  }

  if (!casinoAccount) {
    return <PinLogin onLogin={(data) => {
      setCasinoAccount(data);
      useSlots.getState().setAccountNumber(data.accountNumber);
      useSlots.getState().setBalance(data.balance);
    }} />;
  }

  return (
    <>
    <RotatePhoneOverlay />
    {!needsRotation && <MobileSwipeOverlay onBarHidden={(hidden) => setMobileBarHidden(hidden)} />}
    <div
      className={needsRotation ? "app-safe-rotated" : "app-safe-normal"}
      style={{
      width: needsRotation ? "100vh" : "100vw",
      height: needsRotation ? "100vw" : "100dvh",
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      ...(needsRotation ? {
        transform: "rotate(90deg)",
        transformOrigin: "top left",
        position: "absolute" as const,
        top: 0,
        left: "100vw",
      } : {}),
    }}>

      {!loadingDone && (
        <LoadingScreen progress={loadProgress} loaded={assetsLoaded} />
      )}

      <SoundManager />

      {screen === "lobby" && (
      <div style={{
        position: "relative",
        zIndex: 100,
        background: "linear-gradient(180deg, #0a0520 0%, #110830 100%)",
        borderBottom: "1px solid rgba(138,43,226,0.3)",
        boxShadow: "0 2px 10px rgba(0,0,0,0.5), 0 0 15px rgba(138,43,226,0.1)",
        flexShrink: 0,
      }}>
        <JackpotBar />
      </div>
      )}

      <div id="game-fullscreen-wrapper" style={{ flex: 1, position: "relative", overflow: "hidden" }}>

      {!mobileBarHidden && (
        <div style={{
          position: "absolute",
          inset: 0,
          zIndex: 9999,
          pointerEvents: "all",
        }} />
      )}

      {screen === "lobby" && (
        <Lobby
          onStartGame={(gameId?: string) => {
            if (gameId === "neon-dragon") {
              handleNavigate("game2d", gameId);
            } else if (gameId === "sevens-deluxe") {
              handleNavigate("game3_classic", gameId);
            } else if (gameId === "mines") {
              handleNavigate("mines", gameId);
            } else if (gameId === "dice") {
              handleNavigate("dice", gameId);
            } else if (gameId === "plinko") {
              handleNavigate("plinko", gameId);
            } else if (gameId === "color-rush") {
              handleNavigate("colorrush", gameId);
            } else if (gameId === "chicken-crash") {
              handleNavigate("chickencrash", gameId);
            } else if (gameId === "keno") {
              handleNavigate("keno", gameId);
            } else {
              handleNavigate("game3d", gameId);
            }
          }}
          onLogout={() => {
            localStorage.removeItem("casino_account_number");
            setCasinoAccount(null);
            useSlots.getState().setBalance(0);
            useSlots.getState().setAccountNumber("");
            useSlots.getState().resetSessionWin();
          }}
        />
      )}

      {screen === "game3d" && (
        <Suspense fallback={null}>
          <SlotGame3DWrapper onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "game2d" && (
        <Suspense fallback={null}>
          <SlotGame2D onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "game3_classic" && (
        <Suspense fallback={null}>
          <SlotGame3 onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "mines" && (
        <Suspense fallback={null}>
          <MinesGame onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "dice" && (
        <Suspense fallback={null}>
          <DiceGame onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "plinko" && (
        <Suspense fallback={null}>
          <PlinkoGame onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "colorrush" && (
        <Suspense fallback={null}>
          <ColorRushReactor onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "chickencrash" && (
        <Suspense fallback={null}>
          <ChickenCrashGame onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {screen === "keno" && (
        <Suspense fallback={null}>
          <KenoGame onBack={() => handleNavigate("lobby")} />
        </Suspense>
      )}

      {gameLoading && (
        <GameLoadingScreen progress={gameLoadProgress} gameName={gameLoadName} />
      )}

      

      </div>

      {(fadeOut || fadeIn) && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "#050510",
          zIndex: 1000,
          pointerEvents: "none",
          opacity: fadeOut ? 1 : 0,
          transition: "opacity 0.18s ease",
          animation: fadeIn ? "fadeOutAnim 0.18s ease forwards" : undefined,
        }} />
      )}

      <style>{`
        @keyframes fadeOutAnim {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
    </>
  );
}

export default App;
