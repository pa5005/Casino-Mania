import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState, useCallback, useRef } from "react";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import "@fontsource/inter";
import SlotMachine3D from "./components/SlotMachine3D";
import GameUI from "./components/GameUI";
import SoundManager from "./components/SoundManager";
import Lobby from "./components/Lobby";
import SlotGame2D from "./components/SlotGame2D";
import JackpotBar from "./components/JackpotBar";

const ALL_IMAGES = [
  "/images/bigwin/BW-Background-Rays.png",
  "/images/bigwin/BW-Shockwave-Ring.png",
  "/images/bigwin/BW-Text-Big-Win.png",
  "/images/bigwin/BW-Coin-01.png",
  "/images/bigwin/BW-Golden-Flash.png",
  ...Array.from({ length: 10 }, (_, i) => `/images/bigwin/BW-Number-${i}.png`),
  "/images/game-fishing-treasure.jpg",
  "/images/game-lucky-goddess.jpg",
  "/images/game-neon-dragon.jpg",
  "/images/game-pig-king.jpg",
  "/images/game-sevens-deluxe.jpg",
  "/images/game-spin-fortune.jpg",
  "/images/lobby-bg.jpg",
  "/images/slots/frame.png",
  "/images/slots/spin_button.png",
  "/images/slots/sym_10.png",
  "/images/slots/sym_a.png",
  "/images/slots/sym_coin.png",
  "/images/slots/sym_dragon.png",
  "/images/slots/sym_frog.png",
  "/images/slots/sym_j.png",
  "/images/slots/sym_k.png",
  "/images/slots/sym_lion.png",
  "/images/slots/sym_q.png",
  "/images/slots/sym_wild.png",
];

const ALL_SOUNDS = [
  "/sounds/background.mp3",
  "/sounds/bet-change.mp3",
  "/sounds/big-win.mp3",
  "/sounds/coin-explosion.mp3",
  "/sounds/free-spins.mp3",
  "/sounds/hit.mp3",
  "/sounds/impact.mp3",
  "/sounds/lion-roar.mp3",
  "/sounds/reel-spin.mp3",
  "/sounds/reel-stop.mp3",
  "/sounds/success.mp3",
  "/sounds/whoosh.mp3",
  "/sounds/win.mp3",
  "/sounds/bw-gong.mp3",
  "/sounds/bw-sweep.mp3",
  "/sounds/bw-orchestral.mp3",
  "/sounds/bw-coins.mp3",
  "/sounds/bw-counter.mp3",
  "/sounds/bw-explosion.mp3",
  "/sounds/bw-sparkle.mp3",
  "/sounds/bw-whoosh.mp3",
  "/sounds/bw-resonance.mp3",
  "/sounds/bw-finish.mp3",
];

const TOTAL_ASSETS = ALL_IMAGES.length + ALL_SOUNDS.length;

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
    fetch(src)
      .then(r => r.arrayBuffer())
      .then(() => resolve())
      .catch(() => resolve());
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
      transition: "opacity 0.6s ease",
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
  "/images/slots/frame.png",
  "/images/slots/spin_button.png",
  "/images/bigwin/BW-Background-Rays.png",
  "/images/bigwin/BW-Shockwave-Ring.png",
  "/images/bigwin/BW-Text-Big-Win.png",
  "/images/bigwin/BW-Coin-01.png",
  "/images/bigwin/BW-Golden-Flash.png",
  ...Array.from({ length: 10 }, (_, i) => `/images/bigwin/BW-Number-${i}.png`),
  "/sounds/reel-spin.mp3",
  "/sounds/reel-stop.mp3",
  "/sounds/impact.mp3",
  "/sounds/win.mp3",
  "/sounds/big-win.mp3",
  "/sounds/lion-roar.mp3",
  "/sounds/free-spins.mp3",
  "/sounds/bet-change.mp3",
  "/sounds/whoosh.mp3",
  "/sounds/coin-explosion.mp3",
  "/sounds/bw-gong.mp3",
  "/sounds/bw-sweep.mp3",
  "/sounds/bw-orchestral.mp3",
  "/sounds/bw-coins.mp3",
  "/sounds/bw-counter.mp3",
  "/sounds/bw-explosion.mp3",
  "/sounds/bw-sparkle.mp3",
  "/sounds/bw-whoosh.mp3",
  "/sounds/bw-resonance.mp3",
  "/sounds/bw-finish.mp3",
];

const GAME_3D_ASSETS = [
  "/sounds/hit.mp3",
  "/sounds/success.mp3",
  "/sounds/background.mp3",
  "/fonts/inter.json",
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

function requestFullscreen(element?: HTMLElement | null) {
  const el = (element || document.getElementById('root') || document.documentElement) as any;
  
  const tryFullscreen = (target: any): Promise<void> | void => {
    if (target.requestFullscreen) return target.requestFullscreen();
    if (target.webkitRequestFullscreen) return target.webkitRequestFullscreen();
    if (target.webkitEnterFullscreen) return target.webkitEnterFullscreen();
    if (target.msRequestFullscreen) return target.msRequestFullscreen();
    return undefined;
  };

  const result = tryFullscreen(el);
  if (result && typeof result.catch === 'function') {
    result.catch(() => {
      if (el !== document.documentElement) {
        const fallback = tryFullscreen(document.documentElement as any);
        if (fallback && typeof fallback.catch === 'function') {
          fallback.catch(() => {
            window.scrollTo(0, 1);
          });
        }
      }
    });
  }
}

function exitFullscreen() {
  const doc = document as any;
  if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
  else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
  else if (doc.webkitCancelFullScreen) doc.webkitCancelFullScreen();
  else if (doc.msExitFullscreen) doc.msExitFullscreen();
}

function isInFullscreen(): boolean {
  const doc = document as any;
  return !!(doc.fullscreenElement || doc.webkitFullscreenElement || doc.webkitCurrentFullScreenElement || doc.msFullscreenElement);
}

function RotatePhoneOverlay({ onEnterFullscreen }: { onEnterFullscreen: () => void }) {
  const [isPortrait, setIsPortrait] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLandscapeEntry, setShowLandscapeEntry] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const mobile = window.innerWidth < 1024 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      const portrait = window.innerHeight > window.innerWidth;
      setIsMobile(mobile);
      setIsPortrait(portrait);

      const inFs = isInFullscreen();
      setIsFullscreen(inFs);

      if (mobile && !portrait && !inFs) {
        setShowLandscapeEntry(true);
      } else {
        setShowLandscapeEntry(false);
      }
    };
    checkOrientation();

    const onFsChange = () => {
      const inFs = isInFullscreen();
      setIsFullscreen(inFs);
      if (inFs) setShowLandscapeEntry(false);
    };

    window.addEventListener("resize", checkOrientation);
    window.addEventListener("orientationchange", () => setTimeout(checkOrientation, 200));
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("resize", checkOrientation);
      window.removeEventListener("orientationchange", checkOrientation);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  const handleTapFullscreen = () => {
    const gameWrapper = document.getElementById('game-fullscreen-wrapper') || document.getElementById('root');
    requestFullscreen(gameWrapper);
    onEnterFullscreen();
    setShowLandscapeEntry(false);

    setTimeout(() => {
      window.scrollTo(0, 1);
      setTimeout(() => window.scrollTo(0, 0), 50);
    }, 300);

    try {
      (screen.orientation as any)?.lock?.('landscape').catch(() => {});
    } catch {}
  };

  if (isMobile && isPortrait) {
    return (
      <div style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "linear-gradient(135deg, #050510 0%, #0a0a2e 40%, #120828 70%, #050510 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
        gap: "20px",
      }}>
        <div style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at 50% 40%, rgba(138,43,226,0.1) 0%, transparent 60%)",
          pointerEvents: "none",
        }} />

        <div style={{
          width: "60px",
          height: "100px",
          border: "3px solid rgba(255,215,0,0.6)",
          borderRadius: "12px",
          position: "relative",
          animation: "rotatePhoneAnim 2s ease-in-out infinite",
          boxShadow: "0 0 20px rgba(255,215,0,0.2)",
        }}>
          <div style={{
            position: "absolute",
            bottom: "8px",
            left: "50%",
            transform: "translateX(-50%)",
            width: "16px",
            height: "16px",
            borderRadius: "50%",
            border: "2px solid rgba(255,215,0,0.4)",
          }} />
        </div>

        <div style={{
          fontSize: "clamp(16px, 4vw, 22px)",
          fontWeight: 700,
          background: "linear-gradient(135deg, #FFD700, #FFA500)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          textAlign: "center",
          letterSpacing: "1px",
          filter: "drop-shadow(0 0 10px rgba(255,215,0,0.3))",
        }}>
          Rotate Your Phone
        </div>

        <div style={{
          fontSize: "clamp(12px, 2.5vw, 15px)",
          color: "rgba(255,255,255,0.45)",
          textAlign: "center",
          maxWidth: "260px",
          lineHeight: 1.5,
        }}>
          Turn your device sideways for fullscreen gameplay
        </div>

        <style>{`
          @keyframes rotatePhoneAnim {
            0%, 20% { transform: rotate(0deg); }
            50%, 70% { transform: rotate(-90deg); }
            100% { transform: rotate(0deg); }
          }
        `}</style>
      </div>
    );
  }

  if (isMobile && showLandscapeEntry && !isFullscreen) {
    return (
      <div
        onClick={handleTapFullscreen}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 10000,
          background: "linear-gradient(135deg, #050510 0%, #0a0a2e 40%, #120828 70%, #050510 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "'Inter', sans-serif",
          gap: "16px",
          cursor: "pointer",
        }}
      >
        <div style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at 50% 40%, rgba(138,43,226,0.12) 0%, transparent 60%)",
          pointerEvents: "none",
        }} />

        <div style={{
          fontSize: "clamp(22px, 5vw, 36px)",
          fontWeight: 900,
          background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "2px",
          filter: "drop-shadow(0 0 15px rgba(255,215,0,0.4))",
        }}>
          MEGA SLOTS
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            handleTapFullscreen();
          }}
          style={{
            marginTop: "10px",
            padding: "14px 48px",
            fontSize: "clamp(14px, 3vw, 18px)",
            fontWeight: 800,
            letterSpacing: "3px",
            color: "#050510",
            background: "linear-gradient(135deg, #FFD700, #FFA500, #FF8C00)",
            border: "none",
            borderRadius: "30px",
            cursor: "pointer",
            boxShadow: "0 0 30px rgba(255,215,0,0.5), 0 4px 15px rgba(0,0,0,0.4)",
            animation: "tapPulse 1.5s ease-in-out infinite",
          }}
        >
          TAP TO PLAY
        </button>

        <div style={{
          fontSize: "clamp(10px, 2vw, 13px)",
          color: "rgba(255,255,255,0.35)",
          marginTop: "4px",
        }}>
          Tap for fullscreen experience
        </div>

        <style>{`
          @keyframes tapPulse {
            0%, 100% { transform: scale(1); box-shadow: 0 0 30px rgba(255,215,0,0.5), 0 4px 15px rgba(0,0,0,0.4); }
            50% { transform: scale(1.05); box-shadow: 0 0 50px rgba(255,215,0,0.7), 0 4px 20px rgba(0,0,0,0.4); }
          }
        `}</style>
      </div>
    );
  }

  return null;
}

type Screen = "lobby" | "game3d" | "game2d";

function PostEffects() {
  return (
    <EffectComposer>
      <Bloom
        intensity={0.8}
        luminanceThreshold={0.6}
        luminanceSmoothing={0.4}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.2} darkness={0.8} />
    </EffectComposer>
  );
}

function SlotGame3D({ onBack }: { onBack: () => void }) {
  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "linear-gradient(135deg, #0a0a1a, #16213e, #0a0a1a)",
    }}>
      <Canvas
        shadows
        camera={{
          position: [0, 0.5, 10],
          fov: 45,
          near: 0.1,
          far: 100,
        }}
        gl={{
          antialias: true,
          powerPreference: "default",
          toneMapping: 3,
          toneMappingExposure: 1.2,
        }}
      >
        <color attach="background" args={["#060612"]} />
        <fog attach="fog" args={["#060612", 18, 35]} />
        <Suspense fallback={null}>
          <SlotMachine3D />
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            enableRotate={true}
            minPolarAngle={Math.PI / 3}
            maxPolarAngle={Math.PI / 1.8}
            minAzimuthAngle={-Math.PI / 8}
            maxAzimuthAngle={Math.PI / 8}
          />
          <PostEffects />
        </Suspense>
      </Canvas>
      <GameUI />

      <button
        onClick={onBack}
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          background: "rgba(15,15,40,0.9)",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: "12px",
          padding: "10px 18px",
          color: "#fff",
          cursor: "pointer",
          fontSize: "14px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          backdropFilter: "blur(10px)",
          transition: "all 0.2s ease",
          zIndex: 50,
        }}
      >
        <span style={{ fontSize: "16px" }}>←</span>
        <span>Lobby</span>
      </button>
    </div>
  );
}

function preloadGameAssets(
  assets: string[],
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve) => {
    let loaded = 0;
    const total = assets.length;
    if (total === 0) { onProgress(100); resolve(); return; }

    const onDone = () => {
      loaded++;
      onProgress(Math.min((loaded / total) * 100, 100));
      if (loaded >= total) resolve();
    };

    assets.forEach(src => {
      if (src.match(/\.(png|jpg|jpeg|webp|gif)$/i)) {
        preloadImage(src).then(onDone);
      } else {
        preloadSound(src).then(onDone);
      }
    });

    setTimeout(() => { if (loaded < total) resolve(); }, 12000);
  });
}

function App() {
  const [screen, setScreen] = useState<Screen>("lobby");
  const [fadeOut, setFadeOut] = useState(false);
  const [fadeIn, setFadeIn] = useState(false);
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadingDone, setLoadingDone] = useState(false);
  const loadedCountRef = useRef(0);

  const [gameLoading, setGameLoading] = useState(false);
  const [gameLoadProgress, setGameLoadProgress] = useState(0);
  const [gameLoadName, setGameLoadName] = useState("");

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

    ALL_IMAGES.forEach(src => preloadImage(src).then(onAssetLoaded));
    ALL_SOUNDS.forEach(src => preloadSound(src).then(onAssetLoaded));

    const safetyTimer = setTimeout(() => {
      if (!cancelled && loadedCountRef.current < TOTAL_ASSETS) {
        setAssetsLoaded(true);
        setTimeout(() => setLoadingDone(true), 700);
      }
    }, 15000);

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
    };
  }, []);

  const handleNavigate = useCallback((target: Screen, gameId?: string) => {
    if (target === "lobby") {
      setFadeOut(true);
      if (isInFullscreen()) {
        exitFullscreen();
      }
      setTimeout(() => {
        setScreen("lobby");
        setFadeOut(false);
        setFadeIn(true);
        setTimeout(() => setFadeIn(false), 400);
      }, 400);
      return;
    }

    const assets = target === "game2d" ? GAME_2D_ASSETS : GAME_3D_ASSETS;
    const name = target === "game2d" ? "Neon Dragon Hyper Spin" : "Mega Slots 3D";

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
        }, 400);
      });
    }, 400);
  }, []);

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
    }}>
      {!loadingDone && (
        <LoadingScreen progress={loadProgress} loaded={assetsLoaded} />
      )}

      <SoundManager />

      <div style={{
        position: "relative",
        zIndex: 100,
        background: "linear-gradient(180deg, #0a0520 0%, #110830 100%)",
        borderBottom: "1px solid rgba(138,43,226,0.3)",
        boxShadow: "0 4px 20px rgba(0,0,0,0.5), 0 0 30px rgba(138,43,226,0.15)",
        flexShrink: 0,
      }}>
        <JackpotBar />
      </div>

      <div id="game-fullscreen-wrapper" style={{ flex: 1, position: "relative", overflow: "hidden" }}>

      {screen === "lobby" && (
        <Lobby
          onStartGame={(gameId?: string) => {
            if (gameId === "neon-dragon") {
              handleNavigate("game2d", gameId);
            } else {
              handleNavigate("game3d", gameId);
            }
          }}
        />
      )}

      {screen === "game3d" && (
        <SlotGame3D onBack={() => handleNavigate("lobby")} />
      )}

      {screen === "game2d" && (
        <SlotGame2D onBack={() => handleNavigate("lobby")} />
      )}

      {gameLoading && (
        <GameLoadingScreen progress={gameLoadProgress} gameName={gameLoadName} />
      )}

      {(screen === "game2d" || screen === "game3d") && !gameLoading && (
        <RotatePhoneOverlay onEnterFullscreen={() => {}} />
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
          transition: "opacity 0.4s ease",
          animation: fadeIn ? "fadeOutAnim 0.4s ease forwards" : undefined,
        }} />
      )}

      <style>{`
        @keyframes fadeOutAnim {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}

export default App;
