import { useState, useRef, useEffect } from "react";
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
    image: "/images/game-neon-dragon.png",
    tag: "NEW",
    tagColor: "#9b59b6",
  },
  {
    id: "fishing-treasure",
    title: "Fishing",
    subtitle: "Treasure",
    image: "/images/game-fishing-treasure.png",
  },
  {
    id: "pig-king",
    title: "Prosperous",
    subtitle: "Pig King",
    image: "/images/game-pig-king.png",
    tag: "HOT",
    tagColor: "#e74c3c",
  },
  {
    id: "lucky-goddess",
    title: "Lucky",
    subtitle: "Goddess",
    image: "/images/game-lucky-goddess.png",
  },
  {
    id: "sevens-deluxe",
    title: "Sevens",
    subtitle: "Deluxe",
    image: "/images/game-sevens-deluxe.png",
  },
  {
    id: "spin-fortune",
    title: "Spin",
    subtitle: "Fortune",
    image: "/images/game-spin-fortune.png",
    tag: "TOP",
    tagColor: "#f39c12",
  },
];

type TabType = "all" | "new" | "hot" | "lucky" | "lastPlayed";

function GameCardItem({ game, onPlay }: { game: GameCard; onPlay: () => void }) {
  const [hover, setHover] = useState(false);

  return (
    <div
      style={{
        position: "relative",
        width: "180px",
        minWidth: "180px",
        borderRadius: "16px",
        overflow: "hidden",
        cursor: "pointer",
        transition: "all 0.3s ease",
        transform: hover ? "translateY(-8px) scale(1.03)" : "translateY(0) scale(1)",
        boxShadow: hover
          ? "0 12px 40px rgba(138, 43, 226, 0.5), 0 0 20px rgba(255, 215, 0, 0.3)"
          : "0 4px 20px rgba(0, 0, 0, 0.4)",
        border: "2px solid",
        borderColor: hover ? "rgba(255, 215, 0, 0.6)" : "rgba(138, 43, 226, 0.4)",
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onPlay}
    >
      <div style={{
        width: "100%",
        height: "220px",
        backgroundImage: `url(${game.image})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        position: "relative",
      }}>
        {game.tag && (
          <div style={{
            position: "absolute",
            top: "8px",
            right: "8px",
            background: game.tagColor || "#e74c3c",
            color: "#fff",
            fontSize: "10px",
            fontWeight: "bold",
            padding: "3px 8px",
            borderRadius: "10px",
            letterSpacing: "1px",
            boxShadow: `0 2px 8px ${game.tagColor || "#e74c3c"}80`,
          }}>
            {game.tag}
          </div>
        )}

        <div style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          background: "linear-gradient(to top, rgba(10,5,30,0.95) 0%, rgba(10,5,30,0.7) 50%, transparent 100%)",
          padding: "30px 12px 10px",
          textAlign: "center",
        }}>
          <div style={{
            color: "#ffd700",
            fontSize: "16px",
            fontWeight: "bold",
            textShadow: "0 2px 8px rgba(0,0,0,0.8)",
            lineHeight: "1.1",
          }}>
            {game.title}
          </div>
          <div style={{
            color: "#fff",
            fontSize: "14px",
            fontWeight: "bold",
            textShadow: "0 2px 8px rgba(0,0,0,0.8)",
          }}>
            {game.subtitle}
          </div>
        </div>
      </div>

      <div style={{
        background: "linear-gradient(135deg, rgba(20,10,50,0.95), rgba(30,15,60,0.95))",
        padding: "8px",
        textAlign: "center",
      }}>
        <button
          style={{
            width: "100%",
            padding: "8px 16px",
            background: hover
              ? "linear-gradient(135deg, #ffd700, #ff8c00)"
              : "linear-gradient(135deg, rgba(138,43,226,0.4), rgba(100,30,180,0.4))",
            border: "1px solid",
            borderColor: hover ? "rgba(255,215,0,0.8)" : "rgba(138,43,226,0.5)",
            borderRadius: "20px",
            color: hover ? "#000" : "#fff",
            fontSize: "13px",
            fontWeight: "bold",
            letterSpacing: "2px",
            cursor: "pointer",
            transition: "all 0.3s ease",
            textTransform: "uppercase",
          }}
        >
          PLAY
        </button>
      </div>
    </div>
  );
}

export default function Lobby({ onStartGame }: { onStartGame: () => void }) {
  const balance = useSlots(state => state.balance);
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollPos, setScrollPos] = useState(0);

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "all", label: "ALL", icon: "🎮" },
    { id: "new", label: "NEW", icon: "✨" },
    { id: "hot", label: "HOT", icon: "🔥" },
    { id: "lucky", label: "LUCKY", icon: "🍀" },
    { id: "lastPlayed", label: "LAST PLAYED", icon: "🕐" },
  ];

  const filteredGames = activeTab === "all" ? GAMES :
    activeTab === "new" ? GAMES.filter(g => g.tag === "NEW") :
    activeTab === "hot" ? GAMES.filter(g => g.tag === "HOT") :
    activeTab === "lucky" ? GAMES.slice(2, 5) :
    GAMES.slice(0, 3);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handleScroll = () => setScrollPos(el.scrollLeft);
    el.addEventListener("scroll", handleScroll);
    return () => el.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      position: "relative",
      overflow: "hidden",
      background: "#050510",
      fontFamily: "'Inter', sans-serif",
    }}>
      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundImage: "url(/images/lobby-bg.png)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        opacity: 0.5,
      }} />

      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "linear-gradient(to bottom, rgba(5,5,16,0.3) 0%, rgba(5,5,16,0.5) 40%, rgba(5,5,16,0.85) 70%, rgba(5,5,16,0.98) 100%)",
      }} />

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
          padding: "16px 20px",
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}>
            <div style={{
              background: "linear-gradient(135deg, rgba(20,10,50,0.9), rgba(30,15,60,0.9))",
              border: "1px solid rgba(255,215,0,0.4)",
              borderRadius: "25px",
              padding: "8px 18px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              backdropFilter: "blur(10px)",
            }}>
              <span style={{ fontSize: "16px" }}>💰</span>
              <span style={{
                color: "#ffd700",
                fontSize: "16px",
                fontWeight: "bold",
              }}>
                ${balance.toFixed(2)}
              </span>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}>
            <button style={{
              background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "50%",
              width: "38px",
              height: "38px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "16px",
              backdropFilter: "blur(10px)",
            }}>
              🔍
            </button>
            <button style={{
              background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "50%",
              width: "38px",
              height: "38px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#fff",
              fontSize: "16px",
              backdropFilter: "blur(10px)",
            }}>
              ⚙️
            </button>
          </div>
        </div>

        <div style={{
          textAlign: "center",
          padding: "10px 20px 20px",
        }}>
          <h1 style={{
            color: "#ffd700",
            fontSize: "clamp(28px, 5vw, 42px)",
            fontWeight: "900",
            margin: 0,
            textShadow: "0 0 20px rgba(255,215,0,0.5), 0 4px 12px rgba(0,0,0,0.8)",
            letterSpacing: "3px",
            background: "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}>
            MEGA SLOTS
          </h1>
          <p style={{
            color: "rgba(255,255,255,0.6)",
            fontSize: "13px",
            margin: "4px 0 0",
            letterSpacing: "4px",
            textTransform: "uppercase",
          }}>
            Choose Your Fortune
          </p>
        </div>

        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          overflow: "hidden",
        }}>
          <div
            ref={scrollRef}
            style={{
              display: "flex",
              gap: "16px",
              padding: "20px 24px",
              overflowX: "auto",
              scrollSnapType: "x mandatory",
              scrollbarWidth: "none",
              msOverflowStyle: "none",
            }}
          >
            <style>{`
              div::-webkit-scrollbar { display: none; }
            `}</style>
            {filteredGames.map((game) => (
              <div key={game.id} style={{ scrollSnapAlign: "center" }}>
                <GameCardItem game={game} onPlay={onStartGame} />
              </div>
            ))}
          </div>
        </div>

        <div style={{
          padding: "16px 20px 24px",
          display: "flex",
          justifyContent: "center",
        }}>
          <div style={{
            display: "flex",
            gap: "8px",
            background: "rgba(10,5,30,0.8)",
            borderRadius: "30px",
            padding: "6px",
            border: "1px solid rgba(138,43,226,0.3)",
            backdropFilter: "blur(15px)",
          }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "10px 16px",
                  borderRadius: "24px",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "bold",
                  letterSpacing: "1px",
                  transition: "all 0.3s ease",
                  background: activeTab === tab.id
                    ? "linear-gradient(135deg, #8a2be2, #6a1b9a)"
                    : "transparent",
                  color: activeTab === tab.id ? "#fff" : "rgba(255,255,255,0.5)",
                  boxShadow: activeTab === tab.id
                    ? "0 4px 15px rgba(138,43,226,0.4)"
                    : "none",
                }}
              >
                <span style={{ fontSize: "14px" }}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{
          position: "absolute",
          bottom: "90px",
          left: "20px",
          display: "flex",
          alignItems: "flex-end",
          gap: "6px",
          opacity: 0.7,
        }}>
          {[8, 12, 16, 12, 8].map((h, i) => (
            <div key={i} style={{
              width: "8px",
              height: `${h}px`,
              background: "#ffd700",
              borderRadius: "4px",
            }} />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </div>
  );
}
