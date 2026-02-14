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
        @keyframes gbPulse {
          0% { box-shadow: 0 0 8px rgba(46,204,113,0.6), 0 0 20px rgba(46,204,113,0.3); }
          50% { box-shadow: 0 0 16px rgba(46,204,113,0.9), 0 0 35px rgba(46,204,113,0.5); }
          100% { box-shadow: 0 0 8px rgba(46,204,113,0.6), 0 0 20px rgba(46,204,113,0.3); }
        }
      `}</style>

      <div style={{
        position: "fixed",
        top: 8,
        right: 8,
        zIndex: 500,
        display: "flex",
        flexDirection: "column",
        gap: 6,
        pointerEvents: "none",
      }}>
        <div style={{
          background: "rgba(10,22,40,0.92)",
          border: "1px solid rgba(255,215,0,0.4)",
          borderRadius: 18,
          padding: "5px 12px 5px 8px",
          display: "flex",
          alignItems: "center",
          gap: 5,
          backdropFilter: "blur(10px)",
          boxShadow: "0 2px 12px rgba(0,0,0,0.4)",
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

        {sessionTotalWin > 0 && (
          <div style={{
            background: "rgba(10,22,40,0.92)",
            border: glowing ? "1px solid rgba(46,204,113,0.7)" : "1px solid rgba(46,204,113,0.3)",
            borderRadius: 18,
            padding: "5px 12px 5px 8px",
            display: "flex",
            alignItems: "center",
            gap: 5,
            backdropFilter: "blur(10px)",
            boxShadow: "0 2px 12px rgba(0,0,0,0.4)",
            animation: glowing ? "gbPulse 0.4s ease-in-out 2" : "none",
            transition: "border-color 0.3s ease",
          }}>
            <span style={{ fontSize: 13, lineHeight: 1 }}>🏆</span>
            <span style={{
              color: "#2ecc71",
              fontSize: 12,
              fontWeight: 700,
              fontFamily: "'Inter', sans-serif",
              letterSpacing: "0.3px",
            }}>
              ${sessionTotalWin.toFixed(2)}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
