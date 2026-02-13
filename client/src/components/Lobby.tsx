import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useSlots } from "../lib/stores/useSlots";

interface GameCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  tag?: string;
  tagColor?: string;
}

const GAMES: GameCard[] = [
  {
    id: "neon-dragon",
    title: "Neon Dragon",
    subtitle: "Hyper Spin",
    image: "/images/game-neon-dragon.jpg",
    tag: "NEW",
    tagColor: "#9b59b6",
  },
  {
    id: "fishing-treasure",
    title: "Fishing",
    subtitle: "Treasure",
    image: "/images/game-fishing-treasure.jpg",
  },
  {
    id: "pig-king",
    title: "Prosperous",
    subtitle: "Pig King",
    image: "/images/game-pig-king.jpg",
    tag: "HOT",
    tagColor: "#e74c3c",
  },
  {
    id: "lucky-goddess",
    title: "Lucky",
    subtitle: "Goddess",
    image: "/images/game-lucky-goddess.jpg",
  },
  {
    id: "sevens-deluxe",
    title: "Classic",
    subtitle: "Gems",
    image: "/images/slots3/game-thumbnail.png",
    tag: "NEW",
    tagColor: "#27ae60",
  },
  {
    id: "mines",
    title: "Mines",
    subtitle: "Gold Rush",
    image: "/images/game-mines.png",
    tag: "NEW",
    tagColor: "#e74c3c",
  },
  {
    id: "dice",
    title: "Dice",
    subtitle: "Roll & Win",
    image: "/images/game-dice.png",
    tag: "NEW",
    tagColor: "#ff69b4",
  },
  {
    id: "plinko",
    title: "Plinko",
    subtitle: "Drop & Win",
    image: "/images/game-plinko.png",
    tag: "NEW",
    tagColor: "#e91e63",
  },
  {
    id: "color-rush",
    title: "Color Rush",
    subtitle: "Reactor",
    image: "/images/game-color-rush.png",
    tag: "NEW",
    tagColor: "#ff6b35",
  },
  {
    id: "chicken-crash",
    title: "Chicken",
    subtitle: "Crash",
    image: "/images/game-chicken-crash.png",
    tag: "NEW",
    tagColor: "#ff6347",
  },
  {
    id: "keno",
    title: "Keno",
    subtitle: "Lucky Numbers",
    image: "/images/game-keno.png",
    tag: "NEW",
    tagColor: "#00bcd4",
  },
  {
    id: "spin-fortune",
    title: "Spin",
    subtitle: "Fortune",
    image: "/images/game-spin-fortune.jpg",
    tag: "TOP",
    tagColor: "#f39c12",
  },
];

type TabType = "all" | "new" | "hot" | "lucky" | "lastPlayed";

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  color: string;
  drift: number;
}

function FloatingParticles() {
  const particles = useMemo<Particle[]>(() => {
    const colors = ["#ffd700", "#ff8c00", "#8a2be2", "#4a9eff", "#e74c3c", "#ffd700"];
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 2 + Math.random() * 4,
      duration: 8 + Math.random() * 12,
      delay: Math.random() * -20,
      color: colors[Math.floor(Math.random() * colors.length)],
      drift: (Math.random() - 0.5) * 60,
    }));
  }, []);

  return (
    <div style={{
      position: "absolute",
      top: 0, left: 0, right: 0, bottom: 0,
      overflow: "hidden",
      pointerEvents: "none",
      zIndex: 5,
    }}>
      {particles.map(p => (
        <div
          key={p.id}
          className="lobby-particle"
          style={{
            position: "absolute",
            left: `${p.x}%`,
            bottom: `-5%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            borderRadius: "50%",
            background: p.color,
            boxShadow: `0 0 ${p.size * 2}px ${p.color}, 0 0 ${p.size * 4}px ${p.color}40`,
            animation: `particleFloat ${p.duration}s ${p.delay}s linear infinite`,
            opacity: 0,
            ["--drift" as any]: `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

interface LightRay {
  id: number;
  x: number;
  width: number;
  delay: number;
  duration: number;
  color: string;
}

function NeonRays() {
  const rays = useMemo<LightRay[]>(() => {
    const colors = ["rgba(138,43,226,0.08)", "rgba(255,215,0,0.06)", "rgba(74,158,255,0.06)", "rgba(231,76,60,0.05)"];
    return Array.from({ length: 4 }, (_, i) => ({
      id: i,
      x: 10 + i * 16,
      width: 2 + Math.random() * 3,
      delay: i * 1.2,
      duration: 4 + Math.random() * 3,
      color: colors[i % colors.length],
    }));
  }, []);

  return (
    <div style={{
      position: "absolute",
      top: 0, left: 0, right: 0, bottom: 0,
      overflow: "hidden",
      pointerEvents: "none",
      zIndex: 3,
    }}>
      {rays.map(r => (
        <div
          key={r.id}
          style={{
            position: "absolute",
            left: `${r.x}%`,
            top: 0,
            width: `${r.width}%`,
            height: "100%",
            background: `linear-gradient(to bottom, transparent, ${r.color}, transparent)`,
            animation: `rayPulse ${r.duration}s ${r.delay}s ease-in-out infinite`,
            transform: "skewX(-5deg)",
          }}
        />
      ))}
    </div>
  );
}

function GameCardItem({ game, onPlay, index }: { game: GameCard; onPlay: () => void; index: number }) {
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 150 + index * 120);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <div
      style={{
        position: "relative",
        width: "clamp(150px, 30vh, 240px)",
        minWidth: "clamp(150px, 30vh, 240px)",
        borderRadius: "12px",
        overflow: "visible",
        cursor: "pointer",
        transition: "all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
        transform: visible
          ? hover ? "translateY(-12px) scale(1.05)" : "translateY(0) scale(1)"
          : "translateY(40px) scale(0.9)",
        opacity: visible ? 1 : 0,
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onPlay}
    >
      <div className={hover ? "card-glow-active" : "card-glow-idle"} style={{
        position: "absolute",
        top: -2, left: -2, right: -2, bottom: -2,
        borderRadius: "18px",
        zIndex: -1,
        transition: "all 0.4s ease",
      }} />

      <div style={{
        borderRadius: "12px",
        overflow: "hidden",
        border: "2px solid transparent",
        borderImage: hover
          ? "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700, #ff8c00) 1"
          : undefined,
        borderColor: hover ? undefined : "rgba(138, 43, 226, 0.4)",
        boxShadow: hover
          ? "0 15px 50px rgba(138, 43, 226, 0.5), 0 0 30px rgba(255, 215, 0, 0.25), inset 0 0 30px rgba(255,215,0,0.05)"
          : "0 5px 25px rgba(0, 0, 0, 0.5), 0 0 15px rgba(138,43,226,0.15)",
        transition: "all 0.4s ease",
      }}>
        <div style={{
          width: "100%",
          height: "clamp(140px, 36vh, 300px)",
          backgroundImage: `url(${game.image})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          position: "relative",
        }}>
          {hover && (
            <div style={{
              position: "absolute",
              top: 0, left: 0, right: 0, bottom: 0,
              background: "linear-gradient(135deg, rgba(255,215,0,0.1), transparent, rgba(138,43,226,0.1))",
              animation: "shimmerOverlay 2s linear infinite",
              backgroundSize: "200% 200%",
            }} />
          )}

          {game.tag && (
            <div style={{
              position: "absolute",
              top: "8px",
              right: "8px",
              background: `linear-gradient(135deg, ${game.tagColor || "#e74c3c"}, ${game.tagColor || "#e74c3c"}dd)`,
              color: "#fff",
              fontSize: "clamp(7px, 1.3vh, 10px)",
              fontWeight: "bold",
              padding: "clamp(2px, 0.4vh, 4px) clamp(4px, 1vh, 10px)",
              borderRadius: "12px",
              letterSpacing: "1px",
              boxShadow: `0 2px 12px ${game.tagColor || "#e74c3c"}80`,
              animation: "tagPulse 2s ease-in-out infinite",
            }}>
              {game.tag}
            </div>
          )}

          <div style={{
            position: "absolute",
            bottom: 0, left: 0, right: 0,
            background: "linear-gradient(to top, rgba(10,5,30,0.98) 0%, rgba(10,5,30,0.7) 50%, transparent 100%)",
            padding: "clamp(12px, 4vh, 35px) clamp(6px, 1.5vw, 12px) clamp(3px, 0.8vh, 10px)",
            textAlign: "center",
          }}>
            <div style={{
              color: "#ffd700",
              fontSize: "clamp(13px, 2.5vh, 20px)",
              fontWeight: "bold",
              textShadow: "0 0 15px rgba(255,215,0,0.5), 0 2px 8px rgba(0,0,0,0.8)",
              lineHeight: "1.1",
            }}>
              {game.title}
            </div>
            <div style={{
              color: "#fff",
              fontSize: "clamp(11px, 2vh, 17px)",
              fontWeight: "bold",
              textShadow: "0 2px 8px rgba(0,0,0,0.8)",
            }}>
              {game.subtitle}
            </div>
          </div>
        </div>

        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.98), rgba(25,12,55,0.98))",
          padding: "clamp(3px, 0.8vh, 8px)",
          textAlign: "center",
        }}>
          <button
            className={hover ? "play-btn-hover" : "play-btn-idle"}
            style={{
              width: "100%",
              padding: "clamp(5px, 1vh, 11px) clamp(10px, 3vw, 16px)",
              background: hover
                ? "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)"
                : "linear-gradient(135deg, rgba(138,43,226,0.5), rgba(100,30,180,0.5))",
              backgroundSize: hover ? "200% 100%" : "100% 100%",
              border: "1px solid",
              borderColor: hover ? "rgba(255,215,0,0.9)" : "rgba(138,43,226,0.5)",
              borderRadius: "20px",
              color: hover ? "#000" : "#fff",
              fontSize: "clamp(10px, 1.7vh, 14px)",
              fontWeight: "bold",
              letterSpacing: "clamp(1px, 0.5vw, 3px)",
              cursor: "pointer",
              transition: "all 0.3s ease",
              textTransform: "uppercase",
              boxShadow: hover ? "0 0 20px rgba(255,215,0,0.4)" : "none",
              animation: hover ? "btnShimmer 1.5s linear infinite" : "none",
            }}
          >
            PLAY
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Lobby({ onStartGame }: { onStartGame: (gameId?: string) => void }) {
  const balance = useSlots(state => state.balance);
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const scrollRef = useRef<HTMLDivElement>(null);
  const lobbyMusicRef = useRef<HTMLAudioElement | null>(null);
  const [balanceAnim, setBalanceAnim] = useState(false);
  const [titleReady, setTitleReady] = useState(false);
  const [topBarReady, setTopBarReady] = useState(false);
  const [tabsReady, setTabsReady] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [musicMuted, setMusicMuted] = useState(false);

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
    setTimeout(() => setTitleReady(true), 500);
    setTimeout(() => setTabsReady(true), 900);
  }, []);

  useEffect(() => {
    setBalanceAnim(true);
    const timer = setTimeout(() => setBalanceAnim(false), 600);
    return () => clearTimeout(timer);
  }, [balance]);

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
    const cardWidth = el.querySelector("div")?.offsetWidth || 180;
    el.scrollBy({ left: dir * (cardWidth + 16), behavior: "smooth" });
  }, []);

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "all", label: "ALL", icon: "🎮" },
    { id: "new", label: "NEW", icon: "✨" },
    { id: "hot", label: "HOT", icon: "🔥" },
    { id: "lucky", label: "LUCKY", icon: "🍀" },
    { id: "lastPlayed", label: "LAST PLAYED", icon: "🕐" },
  ];

  useEffect(() => {
    setTimeout(updateScrollState, 100);
  }, [activeTab, updateScrollState]);

  const filteredGames = activeTab === "all" ? GAMES :
    activeTab === "new" ? GAMES.filter(g => g.tag === "NEW") :
    activeTab === "hot" ? GAMES.filter(g => g.tag === "HOT") :
    activeTab === "lucky" ? GAMES.slice(2, 5) :
    GAMES.slice(0, 3);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "#030308",
      fontFamily: "'Inter', sans-serif",
    }}>
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: "url(/images/lobby-bg.jpg)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        opacity: 0.45,
        animation: "bgZoom 30s ease-in-out infinite alternate",
      }} />

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "linear-gradient(to bottom, rgba(3,3,8,0.2) 0%, rgba(3,3,8,0.45) 35%, rgba(3,3,8,0.82) 65%, rgba(3,3,8,0.97) 100%)",
      }} />

      <NeonRays />
      <FloatingParticles />

      <div style={{
        position: "relative",
        zIndex: 10,
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "clamp(4px, 1vh, 16px) clamp(10px, 3vw, 20px)",
          transform: topBarReady ? "translateY(0)" : "translateY(-30px)",
          opacity: topBarReady ? 1 : 0,
          transition: "all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}>
            <div className="balance-container" style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
              border: "1px solid rgba(255,215,0,0.4)",
              borderRadius: "25px",
              padding: "clamp(3px, 0.8vh, 8px) clamp(8px, 2vw, 20px)",
              display: "flex",
              alignItems: "center",
              gap: "clamp(4px, 1vw, 8px)",
              backdropFilter: "blur(15px)",
              boxShadow: "0 4px 20px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)",
              animation: balanceAnim ? "balancePop 0.5s ease" : "none",
            }}>
              <span style={{ fontSize: "clamp(12px, 2vh, 18px)", animation: "coinSpin 3s linear infinite" }}>💰</span>
              <span style={{
                color: "#ffd700",
                fontSize: "clamp(11px, 2vh, 17px)",
                fontWeight: "bold",
                textShadow: "0 0 10px rgba(255,215,0,0.4)",
              }}>
                ${balance.toFixed(2)}
              </span>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}>
            <button className="icon-btn" onClick={() => {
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
              background: musicMuted ? "rgba(231,76,60,0.15)" : "rgba(46,204,113,0.15)",
              border: musicMuted ? "1px solid rgba(231,76,60,0.3)" : "1px solid rgba(46,204,113,0.3)",
              borderRadius: "50%",
              width: "clamp(28px, 4.5vh, 40px)",
              height: "clamp(28px, 4.5vh, 40px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "clamp(10px, 2vh, 16px)",
              backdropFilter: "blur(10px)",
              transition: "all 0.3s ease",
              padding: 0,
            }}>
              {musicMuted ? "🔇" : "🔊"}
            </button>
            <button className="icon-btn" style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "50%",
              width: "clamp(28px, 4.5vh, 40px)",
              height: "clamp(28px, 4.5vh, 40px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "clamp(10px, 2vh, 16px)",
              backdropFilter: "blur(10px)",
              transition: "all 0.3s ease",
              padding: 0,
            }}>
              🔍
            </button>
            <button className="icon-btn" style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "50%",
              width: "clamp(28px, 4.5vh, 40px)",
              height: "clamp(28px, 4.5vh, 40px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "clamp(10px, 2vh, 16px)",
              backdropFilter: "blur(10px)",
              transition: "all 0.3s ease",
              padding: 0,
            }}>
              ⚙️
            </button>
            <div className="avatar-ring" style={{
              width: "clamp(34px, 5.5vh, 48px)",
              height: "clamp(34px, 5.5vh, 48px)",
              borderRadius: "50%",
              overflow: "hidden",
              border: "2px solid rgba(255,215,0,0.6)",
              boxShadow: "0 0 12px rgba(255,215,0,0.3), 0 4px 12px rgba(0,0,0,0.4)",
              cursor: "pointer",
              transition: "all 0.3s ease",
              flexShrink: 0,
            }}>
              <img
                src="/images/avatar.png"
                alt="Profile"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            </div>
          </div>
        </div>

        <div style={{
          textAlign: "center",
          padding: "clamp(0px, 0.5vh, 5px) 20px clamp(2px, 1vh, 15px)",
          transform: titleReady ? "translateY(0) scale(1)" : "translateY(20px) scale(0.9)",
          opacity: titleReady ? 1 : 0,
          transition: "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}>
          <h1 className="lobby-title" style={{
            fontSize: "clamp(22px, 5vh, 48px)",
            fontWeight: "900",
            margin: 0,
            letterSpacing: "4px",
            background: "linear-gradient(135deg, #ffd700 0%, #ff8c00 25%, #ffd700 50%, #fff 60%, #ffd700 75%, #ff8c00 100%)",
            backgroundSize: "300% 100%",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            animation: "titleShimmer 4s linear infinite",
            filter: "drop-shadow(0 0 20px rgba(255,215,0,0.4))",
          }}>
            MEGA SLOTS
          </h1>
          <p style={{
            color: "rgba(255,255,255,0.5)",
            fontSize: "clamp(8px, 1.5vh, 12px)",
            margin: "clamp(2px, 0.5vh, 6px) 0 0",
            letterSpacing: "6px",
            textTransform: "uppercase",
            animation: "subtitleGlow 3s ease-in-out infinite",
          }}>
            Choose Your Fortune
          </p>
          <div style={{
            width: "120px",
            height: "2px",
            background: "linear-gradient(90deg, transparent, #ffd700, transparent)",
            margin: "clamp(3px, 0.8vh, 10px) auto 0",
            animation: "lineExpand 2s ease-in-out infinite",
          }} />
        </div>

        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          overflow: "hidden",
          position: "relative",
        }}>
          <div style={{
            position: "absolute",
            left: 0, top: 0, bottom: 0,
            width: "40px",
            background: "linear-gradient(to right, rgba(3,3,8,0.9), transparent)",
            zIndex: 20,
            pointerEvents: "none",
          }} />
          <div style={{
            position: "absolute",
            right: 0, top: 0, bottom: 0,
            width: "40px",
            background: "linear-gradient(to left, rgba(3,3,8,0.9), transparent)",
            zIndex: 20,
            pointerEvents: "none",
          }} />

          {canScrollLeft && (
            <button
              onClick={() => scrollBy(-1)}
              style={{
                position: "absolute",
                left: "6px",
                top: "50%",
                transform: "translateY(-50%)",
                zIndex: 25,
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, rgba(138,43,226,0.85), rgba(100,30,180,0.85))",
                border: "1px solid rgba(255,215,0,0.4)",
                color: "#FFD700",
                fontSize: "18px",
                fontWeight: 900,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backdropFilter: "blur(10px)",
                boxShadow: "0 4px 20px rgba(138,43,226,0.5), 0 0 15px rgba(255,215,0,0.15)",
                padding: 0,
                lineHeight: 1,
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
                right: "6px",
                top: "50%",
                transform: "translateY(-50%)",
                zIndex: 25,
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, rgba(138,43,226,0.85), rgba(100,30,180,0.85))",
                border: "1px solid rgba(255,215,0,0.4)",
                color: "#FFD700",
                fontSize: "18px",
                fontWeight: 900,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backdropFilter: "blur(10px)",
                boxShadow: "0 4px 20px rgba(138,43,226,0.5), 0 0 15px rgba(255,215,0,0.15)",
                padding: 0,
                lineHeight: 1,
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
              gap: "clamp(12px, 2vh, 24px)",
              padding: "clamp(4px, 1.5vh, 25px) clamp(40px, 6vw, 50px)",
              overflowX: "scroll",
              scrollSnapType: "x mandatory",
              scrollbarWidth: "none",
              WebkitOverflowScrolling: "touch",
              touchAction: "pan-x",
              cursor: "grab",
            }}
          >
            {filteredGames.map((game, i) => (
              <div key={game.id} data-allow-scroll style={{ scrollSnapAlign: "center", touchAction: "pan-x", pointerEvents: "auto" }}>
                <GameCardItem game={game} onPlay={() => onStartGame(game.id)} index={i} />
              </div>
            ))}
          </div>
        </div>

        <div style={{
          padding: "clamp(3px, 0.8vh, 12px) 20px clamp(4px, 1.2vh, 22px)",
          display: "flex",
          justifyContent: "center",
          transform: tabsReady ? "translateY(0)" : "translateY(30px)",
          opacity: tabsReady ? 1 : 0,
          transition: "all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}>
          <div style={{
            display: "flex",
            gap: "6px",
            background: "rgba(8,4,25,0.85)",
            borderRadius: "30px",
            padding: "5px",
            border: "1px solid rgba(138,43,226,0.25)",
            backdropFilter: "blur(20px)",
            boxShadow: "0 8px 30px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.03)",
          }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "clamp(4px, 0.8vh, 10px) clamp(8px, 2vw, 16px)",
                  borderRadius: "24px",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "11px",
                  fontWeight: "bold",
                  letterSpacing: "1px",
                  transition: "all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  background: activeTab === tab.id
                    ? "linear-gradient(135deg, #8a2be2, #6a1b9a, #8a2be2)"
                    : "transparent",
                  backgroundSize: activeTab === tab.id ? "200% 100%" : "100%",
                  animation: activeTab === tab.id ? "tabActive 3s linear infinite" : "none",
                  color: activeTab === tab.id ? "#fff" : "rgba(255,255,255,0.4)",
                  boxShadow: activeTab === tab.id
                    ? "0 4px 18px rgba(138,43,226,0.45), inset 0 1px 0 rgba(255,255,255,0.15)"
                    : "none",
                  transform: activeTab === tab.id ? "scale(1.05)" : "scale(1)",
                }}
              >
                <span style={{ fontSize: "14px" }}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes particleFloat {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: 0.8; }
          90% { opacity: 0.6; }
          100% { transform: translateY(-110vh) translateX(var(--drift)); opacity: 0; }
        }
        @keyframes rayPulse {
          0%, 100% { opacity: 0; }
          50% { opacity: 1; }
        }
        @keyframes bgZoom {
          0% { transform: scale(1); }
          100% { transform: scale(1.08); }
        }
        @keyframes titleShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes subtitleGlow {
          0%, 100% { opacity: 0.5; letter-spacing: 6px; }
          50% { opacity: 0.8; letter-spacing: 8px; }
        }
        @keyframes lineExpand {
          0%, 100% { width: 80px; opacity: 0.4; }
          50% { width: 160px; opacity: 1; }
        }
        @keyframes shimmerOverlay {
          0% { background-position: -100% -100%; }
          100% { background-position: 200% 200%; }
        }
        @keyframes tagPulse {
          0%, 100% { transform: scale(1); box-shadow: 0 2px 8px currentColor; }
          50% { transform: scale(1.08); box-shadow: 0 2px 16px currentColor; }
        }
        @keyframes btnShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes balancePop {
          0% { transform: scale(1); }
          50% { transform: scale(1.1); }
          100% { transform: scale(1); }
        }
        @keyframes coinSpin {
          0%, 100% { transform: rotateY(0deg); }
          50% { transform: rotateY(180deg); }
        }
        @keyframes tabActive {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        .card-glow-active {
          background: conic-gradient(from 0deg, #ffd700, #ff8c00, #e74c3c, #8a2be2, #4a9eff, #ffd700);
          animation: borderRotate 3s linear infinite;
          filter: blur(8px);
          opacity: 0.6;
        }
        .card-glow-idle {
          background: conic-gradient(from 0deg, rgba(138,43,226,0.3), transparent, rgba(138,43,226,0.3), transparent);
          animation: borderRotate 8s linear infinite;
          filter: blur(6px);
          opacity: 0.3;
        }
        @keyframes borderRotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .icon-btn:hover {
          background: rgba(138,43,226,0.3) !important;
          border-color: rgba(138,43,226,0.6) !important;
          transform: scale(1.1);
          box-shadow: 0 0 15px rgba(138,43,226,0.3);
        }
        .avatar-ring:hover {
          border-color: rgba(255,215,0,1) !important;
          box-shadow: 0 0 20px rgba(255,215,0,0.5), 0 4px 15px rgba(0,0,0,0.5) !important;
          transform: scale(1.1);
        }
        div::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}
