import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useSlots } from "../lib/stores/useSlots";

type CategoryType = "ALL" | "SLOTS" | "CRASH" | "TABLE" | "INSTANT";

interface GameCard {
  id: string;
  title: string;
  image: string;
  tag?: string;
  category: CategoryType[];
  playable: boolean;
}

const GAMES: GameCard[] = [
  { id: "spin-fortune", title: "3D Mega Slots", image: "/images/game-spin-fortune.png", tag: "TOP", category: ["SLOTS"], playable: true },
  { id: "neon-dragon", title: "Neon Dragon Hyper Spin", image: "/images/game-neon-dragon.png", category: ["SLOTS"], playable: true },
  { id: "sevens-deluxe", title: "Classic Gems", image: "/images/slots3/game-thumbnail.webp", category: ["SLOTS"], playable: true },
  { id: "chicken-crash", title: "Chicken Crash", image: "/images/game-chicken-crash.webp", category: ["CRASH"], playable: true },
  { id: "dice", title: "Dice", image: "/images/game-dice.webp", category: ["TABLE"], playable: true },
  { id: "keno", title: "Keno", image: "/images/game-keno.webp", category: ["TABLE"], playable: true },
  { id: "mines", title: "Mines", image: "/images/game-mines.webp", category: ["INSTANT"], playable: true },
  { id: "plinko", title: "Plinko", image: "/images/game-plinko.webp", category: ["INSTANT"], playable: true },
  { id: "color-rush", title: "Color Rush Reactor", image: "/images/game-color-rush.webp", category: ["INSTANT"], playable: true },
  { id: "fishing-treasure", title: "Fishing Treasure", image: "/images/game-fishing-treasure.png", category: ["SLOTS"], playable: false },
  { id: "pig-king", title: "Pig King", image: "/images/game-pig-king.png", category: ["SLOTS"], playable: false },
  { id: "lucky-goddess", title: "Lucky Goddess", image: "/images/game-lucky-goddess.png", category: ["SLOTS"], playable: false },
];

const CATEGORIES: { id: CategoryType; label: string; icon: string }[] = [
  { id: "ALL", label: "ALL", icon: "⊞" },
  { id: "SLOTS", label: "SLOTS", icon: "🎰" },
  { id: "CRASH", label: "CRASH", icon: "🚀" },
  { id: "TABLE", label: "TABLE", icon: "🃏" },
  { id: "INSTANT", label: "INSTANT", icon: "⚡" },
];

const BOTTOM_FEATURES = [
  { icon: "🎩", label: "HIGH ROLLER", gradient: "linear-gradient(135deg, #6a1fb2, #9b30ff)", glow: "rgba(155,48,255,0.5)", accent: "#c77dff" },
  { icon: "🎡", label: "DAILY WHEEL", gradient: "linear-gradient(135deg, #ff6b00, #ffd700)", glow: "rgba(255,215,0,0.5)", accent: "#ffd700", hasTimer: true },
  { icon: "🧨", label: "SPECIAL OFFER", gradient: "linear-gradient(135deg, #e63946, #ff6b6b)", glow: "rgba(230,57,70,0.5)", accent: "#ff6b6b" },
  { icon: "👑", label: "VIP CLUB", gradient: "linear-gradient(135deg, #b8860b, #ffd700)", glow: "rgba(255,215,0,0.5)", accent: "#ffd700" },
  { icon: "🎰", label: "LUCKY STREAK", gradient: "linear-gradient(135deg, #00b4d8, #00ff88)", glow: "rgba(0,180,216,0.5)", accent: "#00ff88" },
];

function GameCardItem({ game, onPlay, index, playerCount, compact }: { game: GameCard; onPlay: () => void; index: number; playerCount: number; compact?: boolean }) {
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);

  const sparkles = useMemo(() => {
    return Array.from({ length: 4 }, (_, i) => ({
      top: `${10 + Math.random() * 80}%`,
      left: `${10 + Math.random() * 80}%`,
      size: 3 + Math.random() * 3,
      delay: i * 0.3,
      duration: 0.8 + Math.random() * 0.6,
    }));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 30 + index * 30);
    return () => clearTimeout(timer);
  }, [index]);

  const cardW = compact ? "clamp(110px, 18vw, 140px)" : "clamp(180px, 22vw, 260px)";

  return (
    <div
      style={{
        position: "relative",
        width: cardW,
        minWidth: cardW,
        aspectRatio: "3/4",
        borderRadius: compact ? "10px" : "16px",
        overflow: "hidden",
        cursor: game.playable ? "pointer" : "default",
        transition: "all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)",
        transform: visible
          ? hover && game.playable ? "scale(1.06)" : "scale(1)"
          : "translateY(30px) scale(0.92)",
        opacity: visible ? (game.playable ? 1 : 0.6) : 0,
        boxShadow: hover && game.playable
          ? "0 0 24px rgba(0,191,255,0.5), 0 0 48px rgba(138,43,226,0.3), inset 0 0 20px rgba(0,191,255,0.08)"
          : "0 4px 20px rgba(0,0,0,0.5), 0 0 12px rgba(138,43,226,0.15)",
        border: hover && game.playable
          ? "2px solid rgba(0,191,255,0.7)"
          : "2px solid rgba(138,43,226,0.3)",
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => game.playable && onPlay()}
    >
      <div style={{
        width: "100%",
        height: "100%",
        backgroundImage: `url(${game.image})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        position: "relative",
      }}>
        {hover && game.playable && (
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            background: "linear-gradient(135deg, rgba(0,191,255,0.08), transparent, rgba(138,43,226,0.08))",
            animation: "shimmerOverlay 2s linear infinite",
            backgroundSize: "200% 200%",
          }} />
        )}

        {hover && game.playable && sparkles.map((sp, i) => (
          <div key={i} style={{
            position: "absolute",
            top: sp.top,
            left: sp.left,
            width: `${sp.size}px`,
            height: `${sp.size}px`,
            background: "radial-gradient(circle, #fff, #FFD700)",
            borderRadius: "50%",
            boxShadow: "0 0 6px #FFD700, 0 0 12px rgba(255,215,0,0.5)",
            animation: `cardSparkle ${sp.duration}s ease-in-out ${sp.delay}s infinite`,
            pointerEvents: "none",
            zIndex: 5,
          }} />
        ))}

        {game.tag && (
          <div style={{
            position: "absolute",
            top: compact ? "4px" : "8px",
            right: compact ? "4px" : "8px",
            background: game.tag === "TOP"
              ? "linear-gradient(135deg, #FFD700, #FF8C00)"
              : "linear-gradient(135deg, #8a2be2, #6a1fb2)",
            color: "#fff",
            fontSize: compact ? "7px" : "9px",
            fontWeight: "bold",
            padding: compact ? "2px 5px" : "3px 8px",
            borderRadius: compact ? "7px" : "10px",
            letterSpacing: compact ? "0.5px" : "1px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
          }}>
            {game.tag}
          </div>
        )}

        {!game.playable && (
          <div style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            background: "rgba(0,0,0,0.7)",
            color: "rgba(255,255,255,0.7)",
            fontSize: "10px",
            fontWeight: "bold",
            padding: "4px 10px",
            borderRadius: "12px",
            letterSpacing: "1px",
            border: "1px solid rgba(255,255,255,0.2)",
          }}>
            COMING SOON
          </div>
        )}

        <div style={{
          position: "absolute",
          bottom: 0, left: 0, right: 0,
          background: "linear-gradient(to top, rgba(5,5,16,0.95) 0%, rgba(5,5,16,0.6) 50%, transparent 100%)",
          padding: compact ? "16px 6px 6px" : "30px 10px 10px",
          textAlign: "center",
        }}>
          <div style={{
            color: "#fff",
            fontSize: compact ? "9px" : "clamp(11px, 1.5vw, 14px)",
            fontWeight: "bold",
            textShadow: "0 0 10px rgba(0,191,255,0.4), 0 2px 6px rgba(0,0,0,0.8)",
            lineHeight: "1.2",
          }}>
            {game.title}
          </div>
        </div>

        <div style={{
          position: "absolute",
          bottom: compact ? "3px" : "6px",
          left: compact ? "3px" : "6px",
          display: "flex",
          alignItems: "center",
          gap: "2px",
          background: "rgba(0,0,0,0.6)",
          backdropFilter: "blur(4px)",
          borderRadius: compact ? "8px" : "10px",
          padding: compact ? "1px 4px" : "2px 7px",
          border: "1px solid rgba(255,140,0,0.2)",
          zIndex: 3,
        }}>
          <span style={{ fontSize: compact ? "6px" : "8px" }}>🔥</span>
          <span style={{ color: "#FFD700", fontSize: compact ? "6px" : "8px", fontWeight: "bold" }}>{playerCount}</span>
          {!compact && <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "7px" }}>playing</span>}
        </div>
      </div>
    </div>
  );
}

export default function Lobby({ onStartGame, onLogout }: { onStartGame: (gameId?: string) => void; onLogout?: () => void }) {
  const balance = useSlots(state => state.balance);
  const sessionTotalWin = useSlots(state => state.sessionTotalWin);
  const [isMobileLandscape, setIsMobileLandscape] = useState(() => {
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return touch && window.innerWidth > window.innerHeight && window.innerHeight <= 550;
  });

  useEffect(() => {
    const check = () => {
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsMobileLandscape(touch && window.innerWidth > window.innerHeight && window.innerHeight <= 550);
    };
    const onOrient = () => setTimeout(check, 300);
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", onOrient);
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", onOrient);
    };
  }, []);

  const ml = isMobileLandscape;
  const [activeCategory, setActiveCategory] = useState<CategoryType>("ALL");
  const scrollRef = useRef<HTMLDivElement>(null);
  const lobbyMusicRef = useRef<HTMLAudioElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [musicMuted, setMusicMuted] = useState(false);
  const [topBarReady, setTopBarReady] = useState(false);

  const [onlinePlayers, setOnlinePlayers] = useState(() => Math.floor(2500 + Math.random() * 1000));
  const [toastWin, setToastWin] = useState<{ player: string; amount: string; game: string; visible: boolean } | null>(null);
  const wheelTimerRef = useRef((() => {
    const h = Math.floor(Math.random() * 6) + 1;
    return h * 3600 + Math.floor(Math.random() * 3600);
  })());
  const wheelElRef = useRef<HTMLSpanElement>(null);

  const particles = useMemo(() => {
    const colors = ["#FFD700", "#00bfff"];
    return Array.from({ length: 14 }, (_, i) => ({
      left: 5 + Math.random() * 90,
      size: 3 + Math.random() * 5,
      color: colors[i % 2],
      duration: 15 + Math.random() * 10,
      delay: Math.random() * 12,
      drift: -30 + Math.random() * 60,
      opacity: 0.4 + Math.random() * 0.4,
      pulseDuration: 3 + Math.random() * 2,
      pulseDelay: Math.random() * 3,
    }));
  }, []);

  const auroraWaves = useMemo(() => [
    { width: "55%", height: "28%", x: "15%", y: "20%", color: "rgba(138,43,226,0.15)", blur: 100, duration: 20, index: 0 },
    { width: "50%", height: "25%", x: "55%", y: "55%", color: "rgba(0,191,255,0.10)", blur: 110, duration: 18, index: 1 },
    { width: "45%", height: "22%", x: "35%", y: "70%", color: "rgba(255,0,255,0.08)", blur: 90, duration: 22, index: 2 },
    { width: "40%", height: "20%", x: "70%", y: "15%", color: "rgba(255,215,0,0.06)", blur: 80, duration: 25, index: 3 },
  ], []);

  const gameNames = useMemo(() => GAMES.map(g => g.title), []);

  const winTickerEntries = useMemo(() => {
    return Array.from({ length: 18 }, () => {
      const playerNum = String(Math.floor(1000 + Math.random() * 9000));
      const amount = (1.5 + Math.random() * 498.5).toFixed(2);
      const gameName = gameNames[Math.floor(Math.random() * gameNames.length)];
      return `🎉 Player_${playerNum} won $${amount} on ${gameName}`;
    });
  }, [gameNames]);

  const playerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    GAMES.forEach(g => {
      counts[g.id] = g.playable
        ? Math.floor(50 + Math.random() * 150)
        : Math.floor(15 + Math.random() * 25);
    });
    return counts;
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setOnlinePlayers(prev => {
        const change = Math.floor(-5 + Math.random() * 11);
        return Math.max(2400, Math.min(3600, prev + change));
      });
    }, 3000 + Math.random() * 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const formatTimer = (s: number) => {
      const hh = String(Math.floor(s / 3600)).padStart(2, "0");
      const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
      const ss = String(s % 60).padStart(2, "0");
      return `${hh}:${mm}:${ss}`;
    };
    if (wheelElRef.current) wheelElRef.current.textContent = formatTimer(wheelTimerRef.current);
    const interval = setInterval(() => {
      wheelTimerRef.current = wheelTimerRef.current <= 0 ? 21600 : wheelTimerRef.current - 1;
      if (wheelElRef.current) wheelElRef.current.textContent = formatTimer(wheelTimerRef.current);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const scheduleToast = () => {
      const delay = 8000 + Math.random() * 7000;
      return setTimeout(() => {
        const playerNum = String(Math.floor(1000 + Math.random() * 9000));
        const amount = (10 + Math.random() * 490).toFixed(2);
        const gameName = gameNames[Math.floor(Math.random() * gameNames.length)];
        setToastWin({ player: `Player_${playerNum}`, amount, game: gameName, visible: true });
        setTimeout(() => {
          setToastWin(prev => prev ? { ...prev, visible: false } : null);
          setTimeout(() => setToastWin(null), 500);
        }, 4000);
        const next = scheduleToast();
        timerRef = next;
      }, delay);
    };
    let timerRef = scheduleToast();
    return () => clearTimeout(timerRef);
  }, [gameNames]);

  useEffect(() => {
    const audio = new Audio("/sounds/lobby-music.mp3");
    audio.loop = true;
    audio.volume = 0.35;
    lobbyMusicRef.current = audio;

    const playOnInteraction = () => {
      audio.play().catch(() => {});
      document.removeEventListener("click", playOnInteraction);
      document.removeEventListener("touchstart", playOnInteraction);
    };

    audio.play().catch(() => {
      document.addEventListener("click", playOnInteraction);
      document.addEventListener("touchstart", playOnInteraction);
    });

    return () => {
      audio.pause();
      audio.src = "";
      lobbyMusicRef.current = null;
      document.removeEventListener("click", playOnInteraction);
      document.removeEventListener("touchstart", playOnInteraction);
    };
  }, []);

  useEffect(() => {
    setTimeout(() => setTopBarReady(true), 200);
  }, []);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateScrollState, { passive: true });
    updateScrollState();
    return () => el.removeEventListener("scroll", updateScrollState);
  }, [updateScrollState]);

  const scrollBy = useCallback((dir: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const cardWidth = 240;
    el.scrollBy({ left: dir * (cardWidth + 16), behavior: "smooth" });
  }, []);

  useEffect(() => {
    setTimeout(updateScrollState, 100);
  }, [activeCategory, updateScrollState]);

  const filteredGames = useMemo(() => {
    if (activeCategory === "ALL") return GAMES;
    return GAMES.filter(g => g.category.includes(activeCategory));
  }, [activeCategory]);

  const sectionTitle = useMemo(() => {
    if (activeCategory === "ALL") return "ALL GAMES";
    return `${activeCategory} GAMES`;
  }, [activeCategory]);

  const tickerText = useMemo(() => {
    return winTickerEntries.join("   ✦   ");
  }, [winTickerEntries]);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "#080420",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: "url(/images/lobby-bg.webp)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        animation: "bgSlow 30s ease-in-out infinite alternate",
        pointerEvents: "none",
        zIndex: 0,
      }} />

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: "radial-gradient(ellipse at 20% 20%, rgba(26,40,112,0.4) 0%, transparent 50%), radial-gradient(ellipse at 80% 30%, rgba(42,21,96,0.35) 0%, transparent 50%), radial-gradient(ellipse at 50% 80%, rgba(53,16,69,0.3) 0%, transparent 50%)",
        backgroundSize: "200% 200%",
        animation: "bgMorph 24s ease-in-out infinite alternate",
        pointerEvents: "none",
        zIndex: 1,
      }} />

      {auroraWaves.map((wave) => (
        <div key={`aurora-${wave.index}`} style={{
          position: "absolute",
          left: wave.x,
          top: wave.y,
          width: wave.width,
          height: wave.height,
          borderRadius: "50%",
          background: wave.color,
          filter: `blur(${wave.blur}px)`,
          animation: `auroraFloat${wave.index} ${wave.duration}s ease-in-out infinite alternate`,
          zIndex: 2,
          pointerEvents: "none",
          willChange: "transform",
        }} />
      ))}

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 50% 0%, rgba(138,43,226,0.18) 0%, transparent 55%), radial-gradient(ellipse at 15% 100%, rgba(0,191,255,0.12) 0%, transparent 50%), radial-gradient(ellipse at 85% 100%, rgba(255,0,255,0.08) 0%, transparent 50%)",
        pointerEvents: "none",
        zIndex: 3,
      }} />

      {particles.map((p, i) => (
        <div key={`particle-${i}`} style={{
          position: "absolute",
          bottom: "-10px",
          left: `${p.left}%`,
          width: `${p.size}px`,
          height: `${p.size}px`,
          borderRadius: "50%",
          background: p.color,
          opacity: p.opacity,
          boxShadow: `0 0 ${p.size * 3}px ${p.color}, 0 0 ${p.size * 1.5}px ${p.color}`,
          animation: `particleDrift ${p.duration}s cubic-bezier(0.45, 0.05, 0.55, 0.95) ${p.delay}s infinite, particlePulse ${p.pulseDuration}s ease-in-out ${p.pulseDelay}s infinite`,
          zIndex: 4,
          pointerEvents: "none",
          willChange: "transform",
          ["--drift" as string]: `${p.drift}px`,
        }} />
      ))}

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: "repeating-linear-gradient(0deg, transparent 0px, transparent 1px, rgba(0,0,0,0.03) 1px, rgba(0,0,0,0.03) 2px)",
        animation: "scanScroll 4s linear infinite",
        pointerEvents: "none",
        zIndex: 5,
      }} />

      <div style={{
        position: "absolute",
        top: 0, left: 0, width: "2px", height: "100%",
        background: "linear-gradient(180deg, transparent 0%, rgba(138,43,226,0.2) 20%, rgba(138,43,226,0.15) 80%, transparent 100%)",
        boxShadow: "0 0 15px rgba(138,43,226,0.15)",
        pointerEvents: "none",
        zIndex: 6,
      }} />
      <div style={{
        position: "absolute",
        top: 0, right: 0, width: "2px", height: "100%",
        background: "linear-gradient(180deg, transparent 0%, rgba(0,191,255,0.15) 20%, rgba(0,191,255,0.12) 80%, transparent 100%)",
        boxShadow: "0 0 15px rgba(0,191,255,0.1)",
        pointerEvents: "none",
        zIndex: 6,
      }} />
      <div style={{
        position: "absolute",
        bottom: 0, left: 0, right: 0, height: "2px",
        background: "linear-gradient(90deg, transparent, rgba(120,30,180,0.06), rgba(120,30,180,0.06), transparent)",
        pointerEvents: "none",
        zIndex: 6,
      }} />

      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: "2px",
        background: "linear-gradient(90deg, transparent, #ff00ff, #8a2be2, #ff00ff, transparent)",
        boxShadow: "0 0 10px #ff00ff, 0 0 20px rgba(255,0,255,0.4)",
        zIndex: 50,
        overflow: "hidden",
      }}>
        <div style={{
          position: "absolute",
          top: 0,
          left: "-20%",
          width: "20%",
          height: "100%",
          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.9), transparent)",
          animation: "neonShimmer 3s linear infinite",
        }} />
      </div>

      <div style={{
        position: "relative",
        zIndex: 10,
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          padding: ml ? "3px 8px" : "6px 12px",
          background: "linear-gradient(180deg, rgba(8,4,32,0.75) 0%, rgba(6,4,20,0.7) 100%)",
          borderBottom: "1px solid rgba(138,43,226,0.3)",
          backdropFilter: "blur(20px)",
          gap: ml ? "4px" : "8px",
          transform: topBarReady ? "translateY(0)" : "translateY(-30px)",
          opacity: topBarReady ? 1 : 0,
          transition: "all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
          flexShrink: 0,
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: ml ? "4px" : "8px",
            flex: "0 0 auto",
          }}>
            <div style={{
              width: ml ? "22px" : "28px",
              height: ml ? "22px" : "28px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #8a2be2, #6a1fb2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: ml ? "11px" : "14px",
              border: "1px solid rgba(138,43,226,0.5)",
            }}>
              👤
            </div>
            {!ml && <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ color: "#fff", fontSize: "10px", fontWeight: "bold", letterSpacing: "0.5px" }}>Guest</span>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <div style={{
                  width: "50px",
                  height: "4px",
                  background: "rgba(255,255,255,0.1)",
                  borderRadius: "2px",
                  overflow: "hidden",
                }}>
                  <div style={{
                    width: "35%",
                    height: "100%",
                    background: "linear-gradient(90deg, #8a2be2, #00bfff)",
                    borderRadius: "2px",
                  }} />
                </div>
                <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "8px", fontWeight: "bold" }}>LV 1</span>
              </div>
            </div>}
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: ml ? "3px" : "6px",
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,215,0,0.15)",
            borderRadius: ml ? "12px" : "16px",
            padding: ml ? "2px 8px" : "4px 12px",
            marginLeft: "auto",
          }}>
            <span style={{ fontSize: ml ? "10px" : "12px" }}>🪙</span>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: ml ? "5px" : "7px", fontWeight: "bold", letterSpacing: "1px" }}>ENTRIES</span>
              <span style={{ color: "#FFD700", fontSize: ml ? "10px" : "12px", fontWeight: "bold" }}>
                ${balance.toFixed(2)}
              </span>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: ml ? "3px" : "5px",
            background: "rgba(46,204,113,0.08)",
            border: "1px solid rgba(46,204,113,0.2)",
            borderRadius: ml ? "12px" : "16px",
            padding: ml ? "2px 6px" : "4px 10px",
          }}>
            <div style={{
              width: ml ? "5px" : "7px",
              height: ml ? "5px" : "7px",
              borderRadius: "50%",
              background: "#2ecc71",
              boxShadow: "0 0 6px #2ecc71, 0 0 12px rgba(46,204,113,0.4)",
              animation: "onlinePulse 2s ease-in-out infinite",
            }} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: ml ? "5px" : "6px", fontWeight: "bold", letterSpacing: "1px" }}>ONLINE</span>
              <span style={{ color: "#2ecc71", fontSize: ml ? "9px" : "11px", fontWeight: "bold" }}>
                {onlinePlayers.toLocaleString()}
              </span>
            </div>
          </div>

          <div style={{
            flex: "1 1 auto",
            textAlign: "center",
          }}>
            <div style={{
              fontSize: ml ? "12px" : "clamp(14px, 2.5vh, 22px)",
              fontWeight: "900",
              letterSpacing: ml ? "2px" : "3px",
              background: "linear-gradient(135deg, #FFD700 0%, #FF8C00 25%, #FFD700 50%, #fff 60%, #FFD700 75%, #FF8C00 100%)",
              backgroundSize: "300% 100%",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: "titleShimmer 4s linear infinite",
              filter: "drop-shadow(0 0 10px rgba(255,215,0,0.3))",
            }}>
              MEGA SLOTS
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: ml ? "3px" : "6px",
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(0,191,255,0.15)",
            borderRadius: ml ? "12px" : "16px",
            padding: ml ? "2px 8px" : "4px 12px",
            marginRight: "auto",
          }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: ml ? "5px" : "7px", fontWeight: "bold", letterSpacing: "1px" }}>TOTAL WIN</span>
              <span style={{ color: "#FFD700", fontSize: ml ? "10px" : "12px", fontWeight: "bold", textShadow: "0 0 8px rgba(255,215,0,0.3)" }}>
                ${sessionTotalWin.toFixed(2)}
              </span>
            </div>
            <span style={{ fontSize: ml ? "10px" : "12px" }}>💰</span>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: ml ? "3px" : "6px",
            flex: "0 0 auto",
          }}>
            <button onClick={() => {
              const audio = lobbyMusicRef.current;
              if (audio) {
                if (musicMuted) {
                  audio.muted = false;
                  audio.volume = 0.35;
                  audio.play().catch(() => {});
                } else {
                  audio.muted = true;
                }
              }
              setMusicMuted(!musicMuted);
            }} style={{
              background: musicMuted ? "rgba(231,76,60,0.12)" : "rgba(46,204,113,0.12)",
              border: musicMuted ? "1px solid rgba(231,76,60,0.25)" : "1px solid rgba(46,204,113,0.25)",
              borderRadius: "50%",
              width: ml ? "22px" : "28px",
              height: ml ? "22px" : "28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: ml ? "10px" : "12px",
              padding: 0,
              transition: "all 0.3s ease",
            }}>
              {musicMuted ? "🔇" : "🔊"}
            </button>
            <button onClick={() => onLogout && onLogout()} style={{
              background: "rgba(231,76,60,0.12)",
              border: "1px solid rgba(231,76,60,0.25)",
              borderRadius: "50%",
              width: ml ? "22px" : "28px",
              height: ml ? "22px" : "28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: ml ? "10px" : "12px",
              padding: 0,
              transition: "all 0.3s ease",
            }}>
              🚪
            </button>
          </div>
        </div>

        <div style={{
          flex: 1,
          display: "flex",
          overflow: "hidden",
          position: "relative",
        }}>
          <div style={{
            width: ml ? "38px" : "54px",
            minWidth: ml ? "38px" : "54px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            paddingTop: ml ? "4px" : "12px",
            gap: ml ? "2px" : "4px",
            background: "linear-gradient(180deg, rgba(8,4,32,0.6) 0%, rgba(5,3,16,0.4) 100%)",
            borderRight: "1px solid rgba(138,43,226,0.25)",
            flexShrink: 0,
          }}>
            {CATEGORIES.map(cat => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  style={{
                    width: ml ? "30px" : "42px",
                    height: ml ? "30px" : "42px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "1px",
                    background: isActive
                      ? "linear-gradient(135deg, rgba(138,43,226,0.3), rgba(0,191,255,0.15))"
                      : "transparent",
                    border: isActive
                      ? "1px solid rgba(138,43,226,0.5)"
                      : "1px solid transparent",
                    borderRadius: ml ? "8px" : "10px",
                    cursor: "pointer",
                    transition: "all 0.25s ease",
                    position: "relative",
                    padding: 0,
                    color: isActive ? "#fff" : "rgba(255,255,255,0.4)",
                    boxShadow: isActive ? "0 0 12px rgba(138,43,226,0.3), inset 0 0 8px rgba(138,43,226,0.1)" : "none",
                  }}
                >
                  {isActive && (
                    <div style={{
                      position: "absolute",
                      left: "-1px",
                      top: "25%",
                      bottom: "25%",
                      width: "3px",
                      borderRadius: "0 2px 2px 0",
                      background: "linear-gradient(180deg, #8a2be2, #00bfff)",
                      boxShadow: "0 0 6px #8a2be2",
                    }} />
                  )}
                  <span style={{ fontSize: ml ? "12px" : "16px", lineHeight: "1" }}>{cat.icon}</span>
                  <span style={{ fontSize: ml ? "5px" : "6px", fontWeight: "bold", letterSpacing: "0.5px" }}>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <div style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            position: "relative",
          }}>
            <div style={{
              overflow: "hidden",
              background: "rgba(0,0,0,0.3)",
              borderBottom: "1px solid rgba(255,215,0,0.15)",
              padding: ml ? "2px 0" : "4px 0",
              flexShrink: 0,
            }}>
              <div style={{
                display: "flex",
                whiteSpace: "nowrap",
                animation: "tickerScroll 40s linear infinite",
                color: "#FFD700",
                fontSize: "10px",
                fontWeight: "bold",
                letterSpacing: "0.5px",
                textShadow: "0 0 6px rgba(255,215,0,0.3)",
              }}>
                <span style={{ paddingRight: "40px" }}>{tickerText}</span>
                <span style={{ paddingRight: "40px" }}>{tickerText}</span>
              </div>
            </div>

            <div style={{
              padding: ml ? "4px 10px 2px" : "10px 16px 6px",
              flexShrink: 0,
            }}>
              <div style={{
                fontSize: "clamp(12px, 1.8vh, 16px)",
                fontWeight: "900",
                letterSpacing: "2px",
                background: "linear-gradient(90deg, #FFD700, #00bfff, #8a2be2)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 0 6px rgba(0,191,255,0.3))",
              }}>
                {sectionTitle}
              </div>
              <div style={{
                width: "60px",
                height: "2px",
                background: "linear-gradient(90deg, #8a2be2, #00bfff, transparent)",
                marginTop: "4px",
                borderRadius: "1px",
              }} />
            </div>

            <div style={{
              flex: 1,
              position: "relative",
              display: "flex",
              alignItems: "center",
            }}>
              <div style={{
                position: "absolute",
                left: 0, top: 0, bottom: 0,
                width: "30px",
                background: "linear-gradient(to right, rgba(8,4,32,0.95), transparent)",
                zIndex: 20,
                pointerEvents: "none",
              }} />
              <div style={{
                position: "absolute",
                right: 0, top: 0, bottom: 0,
                width: "30px",
                background: "linear-gradient(to left, rgba(8,4,32,0.95), transparent)",
                zIndex: 20,
                pointerEvents: "none",
              }} />

              {canScrollLeft && (
                <button
                  onClick={() => scrollBy(-1)}
                  style={{
                    position: "absolute",
                    left: "4px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    zIndex: 25,
                    width: "28px",
                    height: "28px",
                    borderRadius: "50%",
                    background: "rgba(138,43,226,0.4)",
                    border: "1px solid rgba(138,43,226,0.5)",
                    color: "#fff",
                    fontSize: "14px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backdropFilter: "blur(8px)",
                    transition: "all 0.2s ease",
                    padding: 0,
                  }}
                >
                  ‹
                </button>
              )}

              {canScrollRight && (
                <button
                  onClick={() => scrollBy(1)}
                  style={{
                    position: "absolute",
                    right: "4px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    zIndex: 25,
                    width: "28px",
                    height: "28px",
                    borderRadius: "50%",
                    background: "rgba(138,43,226,0.4)",
                    border: "1px solid rgba(138,43,226,0.5)",
                    color: "#fff",
                    fontSize: "14px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backdropFilter: "blur(8px)",
                    transition: "all 0.2s ease",
                    padding: 0,
                  }}
                >
                  ›
                </button>
              )}

              <div
                ref={scrollRef}
                data-allow-scroll
                className="scrollable-content"
                style={{
                  display: "flex",
                  gap: ml ? "8px" : "14px",
                  overflowX: "auto",
                  overflowY: "hidden",
                  padding: ml ? "4px 12px" : "8px 20px",
                  scrollBehavior: "smooth",
                  width: "100%",
                  alignItems: "center",
                  msOverflowStyle: "none",
                  scrollbarWidth: "none",
                }}
              >
                {filteredGames.map((game, i) => (
                  <GameCardItem
                    key={game.id}
                    game={game}
                    index={i}
                    onPlay={() => onStartGame(game.id)}
                    playerCount={playerCounts[game.id]}
                    compact={ml}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{
          position: "relative",
          flexShrink: 0,
          overflow: "hidden",
        }}>
          <div style={{
            position: "absolute",
            top: 0, left: "5%", right: "5%", height: "2px",
            background: "linear-gradient(90deg, transparent, #00bfff, #8a2be2, #00bfff, transparent)",
            boxShadow: "0 0 12px rgba(0,191,255,0.6), 0 0 30px rgba(0,191,255,0.3)",
            borderRadius: "1px",
            zIndex: 2,
          }} />

          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, height: "1px",
            background: "linear-gradient(90deg, transparent 3%, rgba(0,191,255,0.15) 15%, rgba(138,43,226,0.2) 50%, rgba(0,191,255,0.15) 85%, transparent 97%)",
            zIndex: 1,
          }} />

          <div style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-end",
            gap: ml ? "clamp(6px, 2vw, 16px)" : "clamp(12px, 4vw, 40px)",
            padding: ml ? "6px 10px 4px" : "14px 20px 10px",
            background: "linear-gradient(180deg, rgba(4,2,20,0.85) 0%, rgba(8,4,32,0.9) 40%, rgba(3,1,15,0.95) 100%)",
            backdropFilter: "blur(20px)",
          }}>
            {BOTTOM_FEATURES.map((feat, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: ml ? "2px" : "6px",
                  cursor: "pointer",
                  transition: "all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  position: "relative",
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = "translateY(-4px) scale(1.08)";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = "translateY(0) scale(1)";
                }}
              >
                <div style={{
                  position: "relative",
                  width: ml ? "clamp(32px, 5vw, 42px)" : "clamp(52px, 7vw, 72px)",
                  height: ml ? "clamp(32px, 5vw, 42px)" : "clamp(52px, 7vw, 72px)",
                  borderRadius: ml ? "10px" : "16px",
                  background: feat.gradient,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: ml ? "clamp(16px, 2.5vw, 22px)" : "clamp(24px, 3.5vw, 34px)",
                  boxShadow: `0 4px 20px ${feat.glow}, 0 0 40px ${feat.glow.replace("0.5", "0.15")}, inset 0 1px 0 rgba(255,255,255,0.2)`,
                  border: "1px solid rgba(255,255,255,0.15)",
                  animation: "featureFloat 3s ease-in-out infinite",
                  animationDelay: `${i * 0.3}s`,
                  overflow: "hidden",
                }}>
                  <div style={{
                    position: "absolute",
                    top: 0, left: 0, right: 0, height: "50%",
                    background: "linear-gradient(180deg, rgba(255,255,255,0.15), transparent)",
                    borderRadius: "16px 16px 0 0",
                    pointerEvents: "none",
                  }} />
                  {feat.icon}

                  {"hasTimer" in feat && feat.hasTimer && (
                    <div style={{
                      position: "absolute",
                      bottom: "-2px",
                      left: "50%",
                      transform: "translateX(-50%)",
                      background: "rgba(0,0,0,0.85)",
                      border: "1px solid rgba(255,215,0,0.4)",
                      borderRadius: "8px",
                      padding: "1px 6px",
                      fontSize: "8px",
                      fontWeight: "bold",
                      color: "#ffd700",
                      whiteSpace: "nowrap",
                      letterSpacing: "0.5px",
                      zIndex: 3,
                      textShadow: "0 0 4px rgba(255,215,0,0.4)",
                    }}>
                      <span ref={wheelElRef} />
                    </div>
                  )}
                </div>

                <div style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "1px",
                }}>
                  <span style={{
                    color: feat.accent,
                    fontSize: ml ? "clamp(6px, 1vw, 8px)" : "clamp(8px, 1.2vw, 11px)",
                    fontWeight: "900",
                    letterSpacing: ml ? "0.5px" : "1px",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                    textShadow: `0 0 8px ${feat.glow.replace("0.5", "0.3")}`,
                  }}>
                    {feat.label}
                  </span>
                </div>

                <div style={{
                  position: "absolute",
                  top: "-3px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: "4px",
                  height: "4px",
                  borderRadius: "50%",
                  background: feat.accent,
                  boxShadow: `0 0 6px ${feat.accent}, 0 0 12px ${feat.glow}`,
                  animation: "dotPulse 2s ease-in-out infinite",
                  animationDelay: `${i * 0.5}s`,
                }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {toastWin && (
        <div style={{
          position: "absolute",
          right: toastWin.visible ? "12px" : "-350px",
          top: "60%",
          zIndex: 100,
          background: "rgba(30,10,60,0.85)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: "12px",
          padding: "10px 16px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          boxShadow: "0 4px 24px rgba(138,43,226,0.3), 0 0 40px rgba(0,0,0,0.5)",
          transition: "right 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)",
          maxWidth: "300px",
        }}>
          <span style={{ fontSize: "24px" }}>🏆</span>
          <div>
            <div style={{ color: "#fff", fontSize: "11px", fontWeight: "bold" }}>
              {toastWin.player} just won
            </div>
            <div style={{ fontSize: "14px", fontWeight: "900" }}>
              <span style={{ color: "#FFD700", textShadow: "0 0 8px rgba(255,215,0,0.4)" }}>${toastWin.amount}</span>
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "11px", fontWeight: "normal" }}> on {toastWin.game}!</span>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes titleShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes shimmerOverlay {
          0% { background-position: 0% 0%; }
          100% { background-position: 200% 200%; }
        }
        .scrollable-content::-webkit-scrollbar {
          display: none;
        }
        @keyframes bgSlow {
          0% { transform: scale(1) translate(0, 0); }
          33% { transform: scale(1.05) translate(-1%, -1%); }
          66% { transform: scale(1.03) translate(1%, 0.5%); }
          100% { transform: scale(1.07) translate(-0.5%, 1%); }
        }
        @keyframes bgMorph {
          0% { background-position: 0% 0%; }
          25% { background-position: 50% 30%; }
          50% { background-position: 100% 50%; }
          75% { background-position: 60% 80%; }
          100% { background-position: 20% 100%; }
        }
        @keyframes auroraFloat0 {
          0% { transform: translate(0px, 0px) scale(1); }
          50% { transform: translate(60px, -30px) scale(1.1); }
          100% { transform: translate(-40px, 20px) scale(0.95); }
        }
        @keyframes auroraFloat1 {
          0% { transform: translate(0px, 0px) scale(1); }
          50% { transform: translate(-50px, 25px) scale(1.05); }
          100% { transform: translate(30px, -15px) scale(0.9); }
        }
        @keyframes auroraFloat2 {
          0% { transform: translate(0px, 0px) scale(0.95); }
          50% { transform: translate(40px, 30px) scale(1.1); }
          100% { transform: translate(-30px, -20px) scale(1); }
        }
        @keyframes auroraFloat3 {
          0% { transform: translate(0px, 0px) scale(1.05); }
          50% { transform: translate(-35px, -25px) scale(0.9); }
          100% { transform: translate(45px, 15px) scale(1); }
        }
        @keyframes particleDrift {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          8% { opacity: 1; }
          92% { opacity: 1; }
          100% { transform: translateY(-100vh) translateX(var(--drift, 0px)); opacity: 0; }
        }
        @keyframes particlePulse {
          0%, 100% { transform: scale(0.8); }
          50% { transform: scale(1.2); }
        }
        @keyframes scanScroll {
          0% { transform: translateY(0); }
          100% { transform: translateY(4px); }
        }
        @keyframes neonShimmer {
          0% { left: -20%; }
          100% { left: 120%; }
        }
        @keyframes tickerScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes onlinePulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }
        @keyframes cardSparkle {
          0%, 100% { opacity: 0; transform: scale(0); }
          50% { opacity: 1; transform: scale(1); }
        }
        @keyframes iconGlow {
          0%, 100% { box-shadow: 0 0 0px rgba(138,43,226,0); }
          50% { box-shadow: 0 0 12px rgba(138,43,226,0.3), 0 0 4px rgba(0,191,255,0.2); }
        }
        @keyframes featureFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes dotPulse {
          0%, 100% { opacity: 1; transform: translateX(-50%) scale(1); }
          50% { opacity: 0.4; transform: translateX(-50%) scale(0.5); }
        }
      `}</style>
    </div>
  );
}
