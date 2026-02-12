import { useEffect, useRef, useCallback } from "react";
import { useSlots, SYMBOL_EMOJIS, PAYOUTS, type Symbol as SlotSymbol, SYMBOLS } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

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
  const autoSpin = useSlots(state => state.autoSpin);
  const visibleSymbols = useSlots(state => state.visibleSymbols);
  const spin = useSlots(state => state.spin);
  const increaseBet = useSlots(state => state.increaseBet);
  const decreaseBet = useSlots(state => state.decreaseBet);
  const setMaxBet = useSlots(state => state.setMaxBet);
  const toggleAutoSpin = useSlots(state => state.toggleAutoSpin);
  const stopAutoSpin = useSlots(state => state.stopAutoSpin);
  const isMuted = useAudio(state => state.isMuted);
  const toggleMute = useAudio(state => state.toggleMute);
  const playHit = useAudio(state => state.playHit);
  const playSuccess = useAudio(state => state.playSuccess);

  const autoSpinTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (lastWin > 0) {
      playSuccess();
    }
  }, [lastWin, playSuccess]);

  useEffect(() => {
    if (autoSpin && !spinning && balance >= bet) {
      autoSpinTimer.current = setTimeout(() => {
        spin();
        playHit();
      }, 1500);
    }
    return () => {
      if (autoSpinTimer.current) clearTimeout(autoSpinTimer.current);
    };
  }, [autoSpin, spinning, balance, bet, spin, playHit]);

  useEffect(() => {
    if (autoSpin && balance < bet) {
      stopAutoSpin();
    }
  }, [autoSpin, balance, bet, stopAutoSpin]);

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

  const isAllSame = visibleSymbols[0] === visibleSymbols[1] && visibleSymbols[1] === visibleSymbols[2];
  const hasTwoMatch = !isAllSame && (
    visibleSymbols[0] === visibleSymbols[1] ||
    visibleSymbols[1] === visibleSymbols[2] ||
    visibleSymbols[0] === visibleSymbols[2]
  );

  return (
    <>
      <PayTable />

      <div style={{
        position: "absolute",
        top: "12px",
        right: "170px",
        display: "flex",
        gap: "10px",
        alignItems: "center",
      }}>
        <button
          onClick={toggleMute}
          style={{
            background: "rgba(15,15,40,0.9)",
            border: "1px solid rgba(255,215,0,0.3)",
            borderRadius: "10px",
            padding: "8px 12px",
            color: "#fff",
            cursor: "pointer",
            fontSize: "18px",
            backdropFilter: "blur(10px)",
          }}
        >
          {isMuted ? "🔇" : "🔊"}
        </button>
      </div>

      <div style={{
        position: "absolute",
        bottom: "0",
        left: "0",
        right: "0",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
        padding: "20px",
        background: "linear-gradient(to top, rgba(10,10,30,0.98), rgba(10,10,30,0.7), transparent)",
      }}>
        {lastWin > 0 && !spinning && (
          <div style={{
            background: isAllSame
              ? "linear-gradient(135deg, #ffd700, #ff8c00)"
              : "linear-gradient(135deg, #4a9eff, #6c5ce7)",
            borderRadius: "12px",
            padding: "8px 24px",
            color: "#fff",
            fontWeight: "bold",
            fontSize: isAllSame ? "22px" : "16px",
            textAlign: "center",
            animation: "pulse 0.5s ease-in-out",
            boxShadow: isAllSame
              ? "0 0 30px rgba(255,215,0,0.5)"
              : "0 0 20px rgba(74,158,255,0.3)",
          }}>
            {isAllSame ? "🎉 JACKPOT! " : "✨ "} WIN: ${lastWin}
          </div>
        )}

        <div style={{
          display: "flex",
          gap: "15px",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          maxWidth: "600px",
        }}>
          <div style={{
            background: "linear-gradient(135deg, rgba(15,15,40,0.95), rgba(25,25,60,0.95))",
            borderRadius: "12px",
            padding: "10px 20px",
            border: "1px solid rgba(255,215,0,0.3)",
            textAlign: "center",
            flex: "1",
          }}>
            <div style={{ color: "#888", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px" }}>Balance</div>
            <div style={{ color: "#ffd700", fontSize: "22px", fontWeight: "bold" }}>${balance}</div>
          </div>

          <div style={{
            background: "linear-gradient(135deg, rgba(15,15,40,0.95), rgba(25,25,60,0.95))",
            borderRadius: "12px",
            padding: "10px 15px",
            border: "1px solid rgba(74,158,255,0.3)",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}>
            <button
              onClick={decreaseBet}
              disabled={spinning}
              style={{
                background: "rgba(255,255,255,0.1)",
                border: "none",
                borderRadius: "6px",
                color: "#fff",
                width: "32px",
                height: "32px",
                cursor: spinning ? "not-allowed" : "pointer",
                fontSize: "18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                opacity: spinning ? 0.5 : 1,
              }}
            >
              −
            </button>
            <div style={{ textAlign: "center", minWidth: "60px" }}>
              <div style={{ color: "#888", fontSize: "10px", textTransform: "uppercase", letterSpacing: "1px" }}>Bet</div>
              <div style={{ color: "#4a9eff", fontSize: "18px", fontWeight: "bold" }}>${bet}</div>
            </div>
            <button
              onClick={increaseBet}
              disabled={spinning}
              style={{
                background: "rgba(255,255,255,0.1)",
                border: "none",
                borderRadius: "6px",
                color: "#fff",
                width: "32px",
                height: "32px",
                cursor: spinning ? "not-allowed" : "pointer",
                fontSize: "18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                opacity: spinning ? 0.5 : 1,
              }}
            >
              +
            </button>
            <button
              onClick={setMaxBet}
              disabled={spinning}
              style={{
                background: "rgba(255,215,0,0.15)",
                border: "1px solid rgba(255,215,0,0.3)",
                borderRadius: "6px",
                color: "#ffd700",
                padding: "4px 8px",
                cursor: spinning ? "not-allowed" : "pointer",
                fontSize: "10px",
                fontWeight: "bold",
                opacity: spinning ? 0.5 : 1,
              }}
            >
              MAX
            </button>
          </div>
        </div>

        <div style={{
          display: "flex",
          gap: "10px",
          alignItems: "center",
        }}>
          <button
            onClick={handleSpin}
            disabled={spinning || balance < bet}
            style={{
              background: spinning || balance < bet
                ? "linear-gradient(135deg, #333, #555)"
                : "linear-gradient(135deg, #e74c3c, #c0392b)",
              border: "none",
              borderRadius: "50px",
              color: "#fff",
              padding: "14px 50px",
              fontSize: "18px",
              fontWeight: "bold",
              cursor: spinning || balance < bet ? "not-allowed" : "pointer",
              letterSpacing: "2px",
              boxShadow: spinning || balance < bet
                ? "none"
                : "0 4px 20px rgba(231,76,60,0.4)",
              transition: "all 0.2s ease",
              textTransform: "uppercase",
            }}
          >
            {spinning ? "⏳ SPINNING..." : balance < bet ? "NO FUNDS" : "🎰 SPIN"}
          </button>

          <button
            onClick={toggleAutoSpin}
            style={{
              background: autoSpin
                ? "linear-gradient(135deg, #e74c3c, #c0392b)"
                : "linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.05))",
              border: autoSpin ? "none" : "1px solid rgba(255,255,255,0.2)",
              borderRadius: "50px",
              color: "#fff",
              padding: "14px 20px",
              fontSize: "12px",
              fontWeight: "bold",
              cursor: "pointer",
              textTransform: "uppercase",
              letterSpacing: "1px",
            }}
          >
            {autoSpin ? "STOP" : "AUTO"}
          </button>
        </div>

        <div style={{ color: "#555", fontSize: "11px", textAlign: "center" }}>
          Press SPACE to spin
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
      `}</style>
    </>
  );
}
