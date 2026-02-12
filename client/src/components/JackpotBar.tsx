import { useState, useEffect, useMemo } from "react";

interface JackpotTier {
  name: string;
  baseValue: number;
  color: string;
  glowColor: string;
  icon: string;
}

const JACKPOT_TIERS: JackpotTier[] = [
  { name: "MINI", baseValue: 10, color: "#c0c0c0", glowColor: "rgba(192,192,192,0.6)", icon: "🥉" },
  { name: "MINOR", baseValue: 50, color: "#4a9eff", glowColor: "rgba(74,158,255,0.6)", icon: "🥈" },
  { name: "MAJOR", baseValue: 500, color: "#ff8c00", glowColor: "rgba(255,140,0,0.6)", icon: "🥇" },
  { name: "GRAND", baseValue: 10000, color: "#ffd700", glowColor: "rgba(255,215,0,0.7)", icon: "👑" },
];

function formatJackpotValue(val: number): string {
  if (val >= 10000) return val.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  return val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function JackpotBar() {
  const [values, setValues] = useState(() =>
    JACKPOT_TIERS.map(t => t.baseValue + Math.random() * t.baseValue * 0.3)
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setValues(prev => prev.map((v, i) => {
        const increment = JACKPOT_TIERS[i].baseValue * 0.0001 * (1 + Math.random() * 2);
        return v + increment;
      }));
    }, 100);
    return () => clearInterval(interval);
  }, []);

  const containerStyle = useMemo(() => ({
    display: "flex",
    justifyContent: "center",
    gap: "8px",
    padding: "8px 12px",
    width: "100%",
    maxWidth: "800px",
    margin: "0 auto",
  }), []);

  return (
    <div style={containerStyle}>
      {JACKPOT_TIERS.map((tier, i) => (
        <div
          key={tier.name}
          style={{
            flex: 1,
            maxWidth: "180px",
            background: "linear-gradient(180deg, rgba(15,8,40,0.95), rgba(8,4,20,0.98))",
            border: `1px solid ${tier.color}40`,
            borderRadius: "10px",
            padding: "6px 8px",
            textAlign: "center",
            position: "relative",
            overflow: "hidden",
            boxShadow: `0 0 15px ${tier.glowColor}30, inset 0 1px 0 rgba(255,255,255,0.05)`,
          }}
        >
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            background: `linear-gradient(135deg, ${tier.color}08, transparent, ${tier.color}05)`,
            pointerEvents: "none",
          }} />

          <div style={{
            fontSize: "9px",
            fontWeight: "bold",
            letterSpacing: "2px",
            color: tier.color,
            textShadow: `0 0 8px ${tier.glowColor}`,
            marginBottom: "2px",
            position: "relative",
          }}>
            {tier.icon} {tier.name}
          </div>

          <div style={{
            fontSize: i === 3 ? "14px" : "12px",
            fontWeight: "900",
            color: tier.color,
            textShadow: `0 0 12px ${tier.glowColor}, 0 0 24px ${tier.glowColor}60`,
            fontFamily: "'Inter', monospace",
            letterSpacing: "0.5px",
            position: "relative",
            animation: i === 3 ? "jackpot-grand-pulse 2s ease-in-out infinite" : "none",
          }}>
            ${formatJackpotValue(values[i])}
          </div>
        </div>
      ))}

      <style>{`
        @keyframes jackpot-grand-pulse {
          0%, 100% { text-shadow: 0 0 12px rgba(255,215,0,0.7), 0 0 24px rgba(255,215,0,0.4); }
          50% { text-shadow: 0 0 20px rgba(255,215,0,0.9), 0 0 40px rgba(255,215,0,0.6), 0 0 60px rgba(255,140,0,0.3); }
        }
      `}</style>
    </div>
  );
}
