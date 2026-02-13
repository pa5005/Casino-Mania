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
  { id: "sevens-deluxe", title: "Classic Gems", image: "/images/slots3/game-thumbnail.png", category: ["SLOTS"], playable: true },
  { id: "chicken-crash", title: "Chicken Crash", image: "/images/game-chicken-crash.png", category: ["CRASH"], playable: true },
  { id: "dice", title: "Dice", image: "/images/game-dice.png", category: ["TABLE"], playable: true },
  { id: "keno", title: "Keno", image: "/images/game-keno.png", category: ["TABLE"], playable: true },
  { id: "mines", title: "Mines", image: "/images/game-mines.png", category: ["INSTANT"], playable: true },
  { id: "plinko", title: "Plinko", image: "/images/game-plinko.png", category: ["INSTANT"], playable: true },
  { id: "color-rush", title: "Color Rush Reactor", image: "/images/game-color-rush.png", category: ["INSTANT"], playable: true },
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
  { icon: "💎", label: "HIGH ROLLER" },
  { icon: "🎡", label: "DAILY WHEEL" },
  { icon: "🎁", label: "SPECIAL OFFER" },
  { icon: "👑", label: "VIP CLUB" },
  { icon: "🍀", label: "LUCKY STREAK" },
];

function GameCardItem({ game, onPlay, index, playerCount }: { game: GameCard; onPlay: () => void; index: number; playerCount: number }) {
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
    const timer = setTimeout(() => setVisible(true), 100 + index * 80);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <div
      style={{
        position: "relative",
        width: "clamp(180px, 22vw, 260px)",
        minWidth: "clamp(180px, 22vw, 260px)",
        aspectRatio: "3/4",
        borderRadius: "16px",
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
            top: "8px",
            right: "8px",
            background: game.tag === "TOP"
              ? "linear-gradient(135deg, #FFD700, #FF8C00)"
              : "linear-gradient(135deg, #8a2be2, #6a1fb2)",
            color: "#fff",
            fontSize: "9px",
            fontWeight: "bold",
            padding: "3px 8px",
            borderRadius: "10px",
            letterSpacing: "1px",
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
          padding: "30px 10px 10px",
          textAlign: "center",
        }}>
          <div style={{
            color: "#fff",
            fontSize: "clamp(11px, 1.5vw, 14px)",
            fontWeight: "bold",
            textShadow: "0 0 10px rgba(0,191,255,0.4), 0 2px 6px rgba(0,0,0,0.8)",
            lineHeight: "1.2",
          }}>
            {game.title}
          </div>
        </div>

        <div style={{
          position: "absolute",
          bottom: "6px",
          left: "6px",
          display: "flex",
          alignItems: "center",
          gap: "3px",
          background: "rgba(0,0,0,0.6)",
          backdropFilter: "blur(4px)",
          borderRadius: "10px",
          padding: "2px 7px",
          border: "1px solid rgba(255,140,0,0.2)",
          zIndex: 3,
        }}>
          <span style={{ fontSize: "8px" }}>🔥</span>
          <span style={{ color: "#FFD700", fontSize: "8px", fontWeight: "bold" }}>{playerCount}</span>
          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "7px" }}>playing</span>
        </div>
      </div>
    </div>
  );
}

export default function Lobby({ onStartGame }: { onStartGame: (gameId?: string) => void }) {
  const balance = useSlots(state => state.balance);
  const [activeCategory, setActiveCategory] = useState<CategoryType>("ALL");
  const scrollRef = useRef<HTMLDivElement>(null);
  const lobbyMusicRef = useRef<HTMLAudioElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [musicMuted, setMusicMuted] = useState(false);
  const [topBarReady, setTopBarReady] = useState(false);

  const [onlinePlayers, setOnlinePlayers] = useState(() => Math.floor(2500 + Math.random() * 1000));
  const [toastWin, setToastWin] = useState<{ player: string; amount: string; game: string; visible: boolean } | null>(null);

  const particles = useMemo(() => {
    const colors = ["#FFD700", "#8a2be2", "#00bfff", "#ff00ff", "#FFD700", "#00bfff"];
    return Array.from({ length: 28 }, () => ({
      left: Math.random() * 100,
      size: 2 + Math.random() * 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      duration: 8 + Math.random() * 12,
      delay: Math.random() * 10,
      drift: -20 + Math.random() * 40,
      opacity: 0.3 + Math.random() * 0.5,
    }));
  }, []);

  const lightRays = useMemo(() => [
    { left: "15%", width: "1.5%", color: "rgba(138,43,226,0.06)", skew: -8, duration: 6, delay: 0 },
    { left: "35%", width: "2%", color: "rgba(0,191,255,0.05)", skew: 5, duration: 8, delay: 1.5 },
    { left: "55%", width: "1%", color: "rgba(255,215,0,0.04)", skew: -3, duration: 7, delay: 3 },
    { left: "75%", width: "2.5%", color: "rgba(255,105,180,0.05)", skew: 6, duration: 9, delay: 2 },
    { left: "90%", width: "1.5%", color: "rgba(138,43,226,0.04)", skew: -5, duration: 10, delay: 4 },
  ], []);

  const glowOrbs = useMemo(() => [
    { size: 350, color: "rgba(138,43,226,0.06)", x: 20, y: 30, duration: 20 },
    { size: 280, color: "rgba(0,191,255,0.04)", x: 70, y: 60, duration: 25 },
    { size: 220, color: "rgba(255,0,255,0.03)", x: 50, y: 20, duration: 18 },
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
      background: "#050510",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "linear-gradient(135deg, #050510 0%, #0a0a2e 50%, #0d0520 100%)",
        animation: "bgShift 12s ease-in-out infinite alternate",
        backgroundSize: "400% 400%",
        pointerEvents: "none",
        zIndex: 0,
      }} />

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 30% 20%, rgba(138,43,226,0.08) 0%, transparent 50%), radial-gradient(ellipse at 70% 80%, rgba(0,191,255,0.05) 0%, transparent 50%)",
        pointerEvents: "none",
        zIndex: 1,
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
          boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
          animation: `particleFloat ${p.duration}s linear ${p.delay}s infinite`,
          zIndex: 2,
          pointerEvents: "none",
          ["--drift" as string]: `${p.drift}px`,
        }} />
      ))}

      {lightRays.map((ray, i) => (
        <div key={`ray-${i}`} style={{
          position: "absolute",
          top: 0,
          left: ray.left,
          width: ray.width,
          height: "100%",
          background: `linear-gradient(180deg, transparent 0%, ${ray.color} 30%, ${ray.color} 70%, transparent 100%)`,
          transform: `skewX(${ray.skew}deg)`,
          animation: `lightRayPulse ${ray.duration}s ease-in-out ${ray.delay}s infinite`,
          zIndex: 2,
          pointerEvents: "none",
        }} />
      ))}

      {glowOrbs.map((orb, i) => (
        <div key={`orb-${i}`} style={{
          position: "absolute",
          left: `${orb.x}%`,
          top: `${orb.y}%`,
          width: `${orb.size}px`,
          height: `${orb.size}px`,
          borderRadius: "50%",
          background: orb.color,
          filter: `blur(${orb.size / 3}px)`,
          animation: `orbFloat${i} ${orb.duration}s ease-in-out infinite alternate`,
          zIndex: 2,
          pointerEvents: "none",
          transform: "translate(-50%, -50%)",
        }} />
      ))}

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
          padding: "6px 12px",
          background: "linear-gradient(180deg, rgba(15,10,35,0.95) 0%, rgba(10,8,25,0.9) 100%)",
          borderBottom: "1px solid rgba(138,43,226,0.2)",
          backdropFilter: "blur(15px)",
          gap: "8px",
          transform: topBarReady ? "translateY(0)" : "translateY(-30px)",
          opacity: topBarReady ? 1 : 0,
          transition: "all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
          flexShrink: 0,
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flex: "0 0 auto",
          }}>
            <div style={{
              width: "28px",
              height: "28px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #8a2be2, #6a1fb2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "14px",
              border: "1px solid rgba(138,43,226,0.5)",
            }}>
              👤
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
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
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,215,0,0.15)",
            borderRadius: "16px",
            padding: "4px 12px",
            marginLeft: "auto",
          }}>
            <span style={{ fontSize: "12px" }}>🪙</span>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "7px", fontWeight: "bold", letterSpacing: "1px" }}>ENTRIES</span>
              <span style={{ color: "#FFD700", fontSize: "12px", fontWeight: "bold" }}>1,000</span>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "5px",
            background: "rgba(46,204,113,0.08)",
            border: "1px solid rgba(46,204,113,0.2)",
            borderRadius: "16px",
            padding: "4px 10px",
          }}>
            <div style={{
              width: "7px",
              height: "7px",
              borderRadius: "50%",
              background: "#2ecc71",
              boxShadow: "0 0 6px #2ecc71, 0 0 12px rgba(46,204,113,0.4)",
              animation: "onlinePulse 2s ease-in-out infinite",
            }} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "6px", fontWeight: "bold", letterSpacing: "1px" }}>ONLINE</span>
              <span style={{ color: "#2ecc71", fontSize: "11px", fontWeight: "bold" }}>
                {onlinePlayers.toLocaleString()}
              </span>
            </div>
          </div>

          <div style={{
            flex: "1 1 auto",
            textAlign: "center",
          }}>
            <div style={{
              fontSize: "clamp(14px, 2.5vh, 22px)",
              fontWeight: "900",
              letterSpacing: "3px",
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
            gap: "6px",
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(0,191,255,0.15)",
            borderRadius: "16px",
            padding: "4px 12px",
            marginRight: "auto",
          }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "7px", fontWeight: "bold", letterSpacing: "1px" }}>TOTAL WIN</span>
              <span style={{ color: "#FFD700", fontSize: "12px", fontWeight: "bold", textShadow: "0 0 8px rgba(255,215,0,0.3)" }}>
                ${balance.toFixed(2)}
              </span>
            </div>
            <span style={{ fontSize: "12px" }}>💰</span>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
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
              width: "28px",
              height: "28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "12px",
              padding: 0,
              transition: "all 0.3s ease",
            }}>
              {musicMuted ? "🔇" : "🔊"}
            </button>
            <button style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "50%",
              width: "28px",
              height: "28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "12px",
              padding: 0,
              transition: "all 0.3s ease",
            }}>
              ⚙️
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
            width: "54px",
            minWidth: "54px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            paddingTop: "12px",
            gap: "4px",
            background: "linear-gradient(180deg, rgba(10,8,25,0.8) 0%, rgba(5,5,16,0.6) 100%)",
            borderRight: "1px solid rgba(138,43,226,0.15)",
            flexShrink: 0,
          }}>
            {CATEGORIES.map(cat => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  style={{
                    width: "42px",
                    height: "42px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "2px",
                    background: isActive
                      ? "linear-gradient(135deg, rgba(138,43,226,0.3), rgba(0,191,255,0.15))"
                      : "transparent",
                    border: isActive
                      ? "1px solid rgba(138,43,226,0.5)"
                      : "1px solid transparent",
                    borderRadius: "10px",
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
                  <span style={{ fontSize: "16px", lineHeight: "1" }}>{cat.icon}</span>
                  <span style={{ fontSize: "6px", fontWeight: "bold", letterSpacing: "0.5px" }}>{cat.label}</span>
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
              background: "rgba(0,0,0,0.4)",
              borderBottom: "1px solid rgba(255,215,0,0.1)",
              padding: "4px 0",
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
              padding: "10px 16px 6px",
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
                background: "linear-gradient(to right, rgba(5,5,16,0.95), transparent)",
                zIndex: 20,
                pointerEvents: "none",
              }} />
              <div style={{
                position: "absolute",
                right: 0, top: 0, bottom: 0,
                width: "30px",
                background: "linear-gradient(to left, rgba(5,5,16,0.95), transparent)",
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
                  gap: "14px",
                  overflowX: "auto",
                  overflowY: "hidden",
                  padding: "8px 20px",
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
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: "clamp(8px, 3vw, 24px)",
          padding: "6px 12px",
          background: "linear-gradient(180deg, rgba(10,8,25,0.9) 0%, rgba(5,5,16,0.95) 100%)",
          borderTop: "1px solid rgba(138,43,226,0.15)",
          flexShrink: 0,
        }}>
          {BOTTOM_FEATURES.map((feat, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "2px",
                cursor: "pointer",
                opacity: 0.6,
                transition: "opacity 0.2s ease",
              }}
              onMouseEnter={e => (e.currentTarget.style.opacity = "1")}
              onMouseLeave={e => (e.currentTarget.style.opacity = "0.6")}
            >
              <div style={{
                width: "30px",
                height: "30px",
                borderRadius: "8px",
                background: "rgba(138,43,226,0.12)",
                border: "1px solid rgba(138,43,226,0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                animation: "iconGlow 3s ease-in-out infinite",
                animationDelay: `${i * 0.4}s`,
              }}>
                {feat.icon}
              </div>
              <span style={{
                color: "rgba(255,255,255,0.45)",
                fontSize: "7px",
                fontWeight: "bold",
                letterSpacing: "0.5px",
                textAlign: "center",
                whiteSpace: "nowrap",
              }}>
                {feat.label}
              </span>
            </div>
          ))}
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
        @keyframes bgShift {
          0% { background-position: 0% 0%; }
          50% { background-position: 100% 100%; }
          100% { background-position: 0% 100%; }
        }
        @keyframes particleFloat {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { transform: translateY(-100vh) translateX(var(--drift, 0px)); opacity: 0; }
        }
        @keyframes lightRayPulse {
          0%, 100% { opacity: 0; }
          50% { opacity: 1; }
        }
        @keyframes orbFloat0 {
          0% { transform: translate(-50%, -50%) translate(0px, 0px); }
          100% { transform: translate(-50%, -50%) translate(60px, -40px); }
        }
        @keyframes orbFloat1 {
          0% { transform: translate(-50%, -50%) translate(0px, 0px); }
          100% { transform: translate(-50%, -50%) translate(-50px, 30px); }
        }
        @keyframes orbFloat2 {
          0% { transform: translate(-50%, -50%) translate(0px, 0px); }
          100% { transform: translate(-50%, -50%) translate(40px, 50px); }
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
      `}</style>
    </div>
  );
}
