import { useEffect, useCallback, useLayoutEffect, useState } from "react";
import { useSlots, SYMBOL_EMOJIS, PAYOUTS, type Symbol as SlotSymbol, SYMBOLS } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

function useResponsiveSize() {
  const getSize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobilePortrait = w < 1024 && h > w && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (isMobilePortrait) return { w: h, h: w };
    return { w, h };
  };
  const [size, setSize] = useState(getSize);
  useLayoutEffect(() => {
    const onResize = () => setSize(getSize());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

function PayTable() {
  return (
    <div style={{
      position: "absolute",
      top: "10px",
      right: "10px",
      background: "linear-gradient(135deg, rgba(15,15,40,0.95), rgba(25,25,60,0.95))",
      borderRadius: "12px",
      padding: "12px 16px",
      border: "1px solid rgba(255,215,0,0.3)",
      color: "#fff",
      fontSize: "12px",
      minWidth: "140px",
      backdropFilter: "blur(10px)",
      zIndex: 50,
    }}>
      <div style={{ color: "#ffd700", fontWeight: "bold", marginBottom: "8px", textAlign: "center", fontSize: "13px" }}>
        PAYOUTS
      </div>
      {SYMBOLS.map(sym => (
        <div key={sym} style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "2px 0",
          borderBottom: "1px solid rgba(255,255,255,0.05)",
        }}>
          <span>{SYMBOL_EMOJIS[sym]} {sym}</span>
          <span style={{ color: "#ffd700" }}>x{PAYOUTS[sym]}</span>
        </div>
      ))}
      <div style={{ marginTop: "8px", fontSize: "10px", color: "#888", textAlign: "center" }}>
        3 match = full payout
        <br />
        2 match = 25% payout
      </div>
    </div>
  );
}

export default function GameUI() {
  const balance = useSlots(state => state.balance);
  const bet = useSlots(state => state.bet);
  const spinning = useSlots(state => state.spinning);
  const lastWin = useSlots(state => state.lastWin);
  const visibleSymbols = useSlots(state => state.visibleSymbols);
  const spin = useSlots(state => state.spin);
  const increaseBet = useSlots(state => state.increaseBet);
  const decreaseBet = useSlots(state => state.decreaseBet);
  const isMuted = useAudio(state => state.isMuted);
  const toggleMute = useAudio(state => state.toggleMute);
  const playHit = useAudio(state => state.playHit);
  const playSuccess = useAudio(state => state.playSuccess);

  const { w: vw, h: vh } = useResponsiveSize();
  const isRotatedMobile = window.innerWidth < 1024 && window.innerHeight > window.innerWidth && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const isMobile = vw < 800 || isRotatedMobile;

  useEffect(() => {
    if (lastWin > 0) {
      playSuccess();
    }
  }, [lastWin, playSuccess]);


  const handleSpin = useCallback(() => {
    if (!spinning && balance >= bet) {
      spin();
      playHit();
    }
  }, [spinning, balance, bet, spin, playHit]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        handleSpin();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSpin]);

  return (
    <>
      <PayTable />

      <div style={{
        position: "absolute",
        top: isMobile ? "6px" : "12px",
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        gap: isMobile ? "8px" : "16px",
        alignItems: "center",
        zIndex: 50,
      }}>
        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
          border: "1px solid rgba(255,215,0,0.4)",
          borderRadius: isMobile ? "10px" : "20px",
          padding: isRotatedMobile ? "2px 8px" : isMobile ? "4px 10px" : "8px 20px",
          display: "flex", alignItems: "center", gap: isMobile ? "4px" : "8px",
          backdropFilter: "blur(10px)",
        }}>
          <span style={{ fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "16px" }}>💰</span>
          <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "11px" : isMobile ? "13px" : "18px", fontWeight: "bold" }}>
            ${balance}
          </span>
        </div>

        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: isMobile ? "10px" : "20px",
          padding: isRotatedMobile ? "2px 4px" : isMobile ? "3px 5px" : "6px 8px",
          display: "flex", alignItems: "center", gap: isMobile ? "3px" : "8px",
          backdropFilter: "blur(10px)",
        }}>
          <button onClick={decreaseBet} disabled={spinning} style={{
            width: isRotatedMobile ? "20px" : isMobile ? "24px" : "32px", height: isRotatedMobile ? "20px" : isMobile ? "24px" : "32px",
            borderRadius: "50%",
            background: "rgba(138,43,226,0.3)",
            border: "1px solid rgba(138,43,226,0.5)",
            color: "#fff", fontSize: isRotatedMobile ? "12px" : isMobile ? "14px" : "18px",
            cursor: spinning ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: spinning ? 0.5 : 1,
            padding: 0,
          }}>−</button>
          <div style={{ textAlign: "center", minWidth: isRotatedMobile ? "45px" : isMobile ? "55px" : "90px" }}>
            <div style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "6px" : isMobile ? "7px" : "8px", letterSpacing: "1px", textTransform: "uppercase" }}>BET</div>
            <div style={{ color: "#fff", fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "15px", fontWeight: "bold" }}>${bet}</div>
          </div>
          <button onClick={increaseBet} disabled={spinning} style={{
            width: isRotatedMobile ? "20px" : isMobile ? "24px" : "32px", height: isRotatedMobile ? "20px" : isMobile ? "24px" : "32px",
            borderRadius: "50%",
            background: "rgba(138,43,226,0.3)",
            border: "1px solid rgba(138,43,226,0.5)",
            color: "#fff", fontSize: isRotatedMobile ? "12px" : isMobile ? "14px" : "18px",
            cursor: spinning ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: spinning ? 0.5 : 1,
            padding: 0,
          }}>+</button>
        </div>
      </div>

      <button
        onClick={toggleMute}
        style={{
          position: "absolute",
          top: isMobile ? "6px" : "12px", left: isMobile ? "48px" : "120px",
          background: isMuted ? "rgba(15,8,40,0.9)" : "rgba(138,43,226,0.3)",
          border: `1px solid ${isMuted ? "rgba(138,43,226,0.4)" : "rgba(255,215,0,0.6)"}`,
          borderRadius: isMobile ? "8px" : "12px",
          padding: isMobile ? "6px 10px" : "10px 18px",
          color: "#fff", cursor: "pointer", fontSize: isMobile ? "11px" : "14px",
          display: "flex", alignItems: "center", gap: "4px",
          backdropFilter: "blur(10px)",
          transition: "all 0.2s ease",
          zIndex: 50,
        }}
      >
        <span style={{ fontSize: isMobile ? "16px" : "20px" }}>{isMuted ? "🔇" : "🔊"}</span>
      </button>

      <div style={{
        position: "absolute",
        bottom: "0",
        left: "0",
        right: "0",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: isMobile ? "6px" : "10px",
        padding: isMobile ? "10px" : "20px",
        background: "linear-gradient(to top, rgba(10,10,30,0.98), rgba(10,10,30,0.7), transparent)",
        zIndex: 50,
      }}>
        {lastWin > 0 && !spinning && (
          <div style={{
            background: "linear-gradient(135deg, rgba(50,10,80,0.95), rgba(30,5,60,0.95))",
            border: "2px solid rgba(255,215,0,0.6)",
            borderRadius: "12px",
            padding: isMobile ? "4px 16px" : "8px 24px",
            color: "#ffd700",
            fontWeight: "bold",
            fontSize: isMobile ? "14px" : "18px",
            textAlign: "center",
            animation: "g3d-pulse 0.5s ease-in-out",
            boxShadow: "0 0 20px rgba(255,215,0,0.3)",
          }}>
            WIN: ${lastWin}
          </div>
        )}

        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: isRotatedMobile ? "6px" : isMobile ? "8px" : "16px",
        }}>
          <div style={{
            textAlign: "center",
            background: "rgba(15,8,40,0.8)",
            borderRadius: isMobile ? "8px" : "12px",
            padding: isRotatedMobile ? "2px 8px" : isMobile ? "4px 10px" : "6px 16px",
            border: "1px solid rgba(138,43,226,0.3)",
          }}>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "6px" : isMobile ? "7px" : "9px", letterSpacing: "1px" }}>LAST WIN</div>
            <div style={{ color: lastWin > 0 ? "#ffd700" : "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "14px", fontWeight: "bold" }}>
              ${lastWin > 0 ? lastWin : "0"}
            </div>
          </div>

          <button
            onClick={handleSpin}
            disabled={spinning || balance < bet}
            style={{
              width: isRotatedMobile ? "48px" : isMobile ? "64px" : "90px",
              height: isRotatedMobile ? "48px" : isMobile ? "64px" : "90px",
              borderRadius: "50%",
              border: isMobile ? "2px solid" : "3px solid",
              borderColor: spinning ? "rgba(100,100,100,0.5)" : "#ffd700",
              background: spinning
                ? "linear-gradient(135deg, rgba(60,60,60,0.8), rgba(40,40,40,0.8))"
                : "linear-gradient(135deg, rgba(138,43,226,0.8), rgba(100,30,180,0.8))",
              cursor: spinning ? "not-allowed" : "pointer",
              padding: 0, overflow: "hidden",
              boxShadow: spinning ? "none" : "0 0 25px rgba(138,43,226,0.5), 0 0 50px rgba(255,215,0,0.2)",
              transition: "all 0.3s ease",
              display: "flex", alignItems: "center", justifyContent: "center",
              animation: !spinning ? "g3d-spin-pulse 2s ease-in-out infinite" : "none",
            }}
          >
            <img
              src="/images/slots/spin_button.png"
              alt="SPIN"
              style={{
                width: "100%", height: "100%",
                objectFit: "cover",
                borderRadius: "50%",
                opacity: spinning ? 0.5 : 1,
                animation: spinning ? "g3d-spin-rotate 1s linear infinite" : "none",
              }}
            />
          </button>

          <div style={{
            textAlign: "center",
            background: "rgba(15,8,40,0.8)",
            borderRadius: isMobile ? "8px" : "12px",
            padding: isRotatedMobile ? "2px 8px" : isMobile ? "4px 10px" : "6px 16px",
            border: "1px solid rgba(138,43,226,0.3)",
          }}>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "6px" : isMobile ? "7px" : "9px", letterSpacing: "1px" }}>REELS</div>
            <div style={{ color: "#fff", fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "14px", fontWeight: "bold" }}>3</div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes g3d-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes g3d-spin-pulse {
          0%, 100% { box-shadow: 0 0 25px rgba(138,43,226,0.5), 0 0 50px rgba(255,215,0,0.2); }
          50% { box-shadow: 0 0 40px rgba(138,43,226,0.8), 0 0 80px rgba(255,215,0,0.4); transform: scale(1.06); }
        }
        @keyframes g3d-spin-rotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}
