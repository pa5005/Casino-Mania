import { useEffect, useRef, useState } from "react";
import { useSlots } from "../lib/stores/useSlots";

export function TotalWinBadge() {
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
        @keyframes totalWinPulse {
          0% { box-shadow: 0 0 8px rgba(46,204,113,0.6), 0 0 20px rgba(46,204,113,0.3); }
          50% { box-shadow: 0 0 16px rgba(46,204,113,0.9), 0 0 35px rgba(46,204,113,0.5); }
          100% { box-shadow: 0 0 8px rgba(46,204,113,0.6), 0 0 20px rgba(46,204,113,0.3); }
        }
      `}</style>
      <div style={{
        position: "absolute",
        top: 10,
        right: 10,
        zIndex: 500,
        background: "rgba(10,22,40,0.9)",
        border: glowing ? "1px solid rgba(46,204,113,0.7)" : "1px solid rgba(255,215,0,0.3)",
        borderRadius: 20,
        padding: "6px 14px 6px 10px",
        display: "flex",
        alignItems: "center",
        gap: 6,
        pointerEvents: "none",
        animation: glowing ? "totalWinPulse 0.4s ease-in-out 2" : "none",
        transition: "border-color 0.3s ease",
      }}>
        <span style={{ fontSize: 14, lineHeight: 1 }}>💰</span>
        <span style={{
          color: "#ffd700",
          fontSize: 13,
          fontWeight: 700,
          fontFamily: "'Inter', sans-serif",
          letterSpacing: "0.5px",
        }}>
          ${sessionTotalWin.toFixed(2)}
        </span>
      </div>
    </>
  );
}
