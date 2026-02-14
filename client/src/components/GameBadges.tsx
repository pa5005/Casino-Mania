import { useEffect, useRef, useState } from "react";
import { useSlots } from "../lib/stores/useSlots";

interface GameBadgesProps {
  icon?: string;
}

export function GameBadges({ icon = "🎮" }: GameBadgesProps) {
  const balance = useSlots(s => s.balance);
  const sessionTotalWin = useSlots(s => s.sessionTotalWin);
  const [glowing, setGlowing] = useState(false);
  const prevWinRef = useRef(sessionTotalWin);

  useEffect(() => {
    if (sessionTotalWin > prevWinRef.current) {
      setGlowing(true);
      const t = setTimeout(() => setGlowing(false), 800);
      prevWinRef.current = sessionTotalWin;
      return () => clearTimeout(t);
    }
    prevWinRef.current = sessionTotalWin;
  }, [sessionTotalWin]);

  return (
    <>
      <style>{`
        @keyframes gbWinGlow {
          0% { text-shadow: 0 0 6px rgba(46,204,113,0.5); }
          50% { text-shadow: 0 0 14px rgba(46,204,113,0.9), 0 0 25px rgba(46,204,113,0.4); }
          100% { text-shadow: 0 0 6px rgba(46,204,113,0.5); }
        }
      `}</style>

      <div style={{
        position: "fixed",
        top: 6,
        right: 6,
        zIndex: 500,
        pointerEvents: "none",
        display: "flex",
        alignItems: "center",
        background: "rgba(8,18,35,0.93)",
        border: "1px solid rgba(255,215,0,0.3)",
        borderRadius: 22,
        padding: "4px 6px",
        gap: 0,
        backdropFilter: "blur(12px)",
        boxShadow: "0 2px 14px rgba(0,0,0,0.5)",
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "2px 8px 2px 4px",
          borderRight: "1px solid rgba(255,255,255,0.1)",
        }}>
          <span style={{ fontSize: 13, lineHeight: 1 }}>{icon}</span>
          <span style={{
            color: "#ffd700",
            fontSize: 12,
            fontWeight: 700,
            fontFamily: "'Inter', sans-serif",
            letterSpacing: "0.3px",
          }}>
            ${balance.toFixed(2)}
          </span>
        </div>

        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "2px 4px 2px 8px",
        }}>
          <span style={{ fontSize: 13, lineHeight: 1 }}>🏆</span>
          <span style={{
            color: "#2ecc71",
            fontSize: 12,
            fontWeight: 700,
            fontFamily: "'Inter', sans-serif",
            letterSpacing: "0.3px",
            animation: glowing ? "gbWinGlow 0.4s ease-in-out 2" : "none",
          }}>
            ${sessionTotalWin.toFixed(2)}
          </span>
        </div>
      </div>
    </>
  );
}
