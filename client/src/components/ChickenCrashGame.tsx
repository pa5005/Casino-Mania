import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type GameState = "IDLE" | "RUNNING" | "CASHED_OUT" | "CRASHED";

function generateCrashPoint(): number {
  const houseEdge = 0.04;
  const e = 1 - houseEdge;
  const r = Math.random();
  if (r === 0) return 1.00;
  const crash = Math.floor((e / r) * 100) / 100;
  return Math.max(1.00, Math.min(crash, 1000));
}

function getMultiplierColor(mult: number): string {
  if (mult >= 10) return "#ff1744";
  if (mult >= 5) return "#ff9800";
  if (mult >= 2) return "#ffd700";
  return "#4caf50";
}

function getCrashBadgeColor(val: number): { bg: string; border: string; color: string } {
  if (val < 1.5) return { bg: "rgba(231,76,60,0.25)", border: "rgba(231,76,60,0.5)", color: "#e74c3c" };
  if (val < 2) return { bg: "rgba(255,152,0,0.25)", border: "rgba(255,152,0,0.5)", color: "#ff9800" };
  if (val < 5) return { bg: "rgba(255,215,0,0.25)", border: "rgba(255,215,0,0.5)", color: "#ffd700" };
  if (val < 10) return { bg: "rgba(76,175,80,0.25)", border: "rgba(76,175,80,0.5)", color: "#4caf50" };
  return { bg: "rgba(138,43,226,0.3)", border: "rgba(138,43,226,0.6)", color: "#bb86fc" };
}

interface WinToast {
  id: number;
  amount: number;
  startTime: number;
}

export default function ChickenCrashGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);
  const { playHit, playSuccess, playImpact, playWin, playBigWin, playCoinExplosion, playBetChange } = useAudio();

  const [gameState, setGameState] = useState<GameState>("IDLE");
  const [multiplier, setMultiplier] = useState(1.00);
  const [crashHistory, setCrashHistory] = useState<number[]>([]);
  const [winToasts, setWinToasts] = useState<WinToast[]>([]);
  const [balancePulse, setBalancePulse] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [showExplosion, setShowExplosion] = useState(false);
  const [showPanic, setShowPanic] = useState(false);
  const [cashedOutAmount, setCashedOutAmount] = useState(0);
  const [chickenFlyOff, setChickenFlyOff] = useState(false);
  const [nearMiss, setNearMiss] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoCashout, setAutoCashout] = useState(2.00);
  const [autoRounds, setAutoRounds] = useState(10);

  const animFrameRef = useRef<number | null>(null);
  const crashPointRef = useRef(1.00);
  const startTimeRef = useRef(0);
  const bettingLockRef = useRef(false);
  const multiplierRef = useRef(1.00);
  const gameStateRef = useRef<GameState>("IDLE");
  const timeoutsRef = useRef<number[]>([]);
  const toastIdRef = useRef(0);
  const autoIntervalRef = useRef<number | null>(null);
  const autoRoundsLeftRef = useRef(0);
  const mountedRef = useRef(true);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isMobile = vw < 768;
  const isRotatedMobile = useMemo(() => vw < 768 && vh < vw, [vw, vh]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      timeoutsRef.current.forEach(t => clearTimeout(t));
      timeoutsRef.current = [];
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
    };
  }, []);

  const addTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { if (mountedRef.current) fn(); }, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const addToast = useCallback((amount: number) => {
    const id = ++toastIdRef.current;
    setWinToasts(prev => [...prev.slice(-4), { id, amount, startTime: Date.now() }]);
    addTimeout(() => setWinToasts(prev => prev.filter(t => t.id !== id)), 2500);
  }, [addTimeout]);

  const triggerCrash = useCallback((crashMult: number) => {
    gameStateRef.current = "CRASHED";
    setGameState("CRASHED");
    setShowPanic(true);
    playHit();

    addTimeout(() => {
      setShowPanic(false);
      setShowExplosion(true);
      setShaking(true);
      playImpact();

      addTimeout(() => setShaking(false), 400);
      addTimeout(() => setShowExplosion(false), 900);
    }, 150);

    setCrashHistory(prev => [crashMult, ...prev].slice(0, 20));

    if (crashMult >= 5 && crashMult < 10) {
      setNearMiss(true);
      addTimeout(() => setNearMiss(false), 2000);
    }

    bettingLockRef.current = false;
  }, [playHit, playImpact, addTimeout]);

  const startGame = useCallback(() => {
    if (bettingLockRef.current) return;
    const currentBalance = useSlots.getState().balance;
    const currentBet = useSlots.getState().bet;
    if (currentBet > currentBalance || currentBet <= 0) return;

    if (useAudio.getState().isMuted) {
      useAudio.getState().toggleMute();
    }

    bettingLockRef.current = true;
    useSlots.setState(s => ({ balance: s.balance - currentBet }));

    const cp = generateCrashPoint();
    crashPointRef.current = cp;
    multiplierRef.current = 1.00;
    setMultiplier(1.00);
    setCashedOutAmount(0);
    setChickenFlyOff(false);
    setShowExplosion(false);
    setShowPanic(false);
    setNearMiss(false);

    gameStateRef.current = "RUNNING";
    setGameState("RUNNING");
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (gameStateRef.current !== "RUNNING") return;
      const elapsed = now - startTimeRef.current;
      const speedFactor = 1 + Math.min(elapsed / 30000, 2);
      const newMult = Math.floor(Math.pow(Math.E, elapsed * 0.00006 * speedFactor) * 100) / 100;
      multiplierRef.current = newMult;
      setMultiplier(newMult);

      if (autoMode && autoRunning && newMult >= autoCashout) {
        doCashout();
        return;
      }

      if (newMult >= crashPointRef.current) {
        triggerCrash(crashPointRef.current);
        return;
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
  }, [autoMode, autoRunning, autoCashout, triggerCrash]);

  const doCashout = useCallback(() => {
    if (gameStateRef.current !== "RUNNING") return;
    gameStateRef.current = "CASHED_OUT";
    setGameState("CASHED_OUT");
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const currentBet = useSlots.getState().bet;
    const currentMult = multiplierRef.current;
    const payout = Math.round(currentBet * currentMult * 100) / 100;

    useSlots.setState(s => ({ balance: s.balance + payout, lastWin: payout }));
    setCashedOutAmount(payout);
    setChickenFlyOff(true);

    const profit = payout - currentBet;

    if (currentMult >= 10) {
      playBigWin();
      playCoinExplosion();
    } else if (currentMult >= 5) {
      playWin();
      playCoinExplosion();
    } else if (currentMult >= 2) {
      playWin();
    } else {
      playSuccess();
    }

    addToast(profit);
    setBalancePulse(true);
    addTimeout(() => setBalancePulse(false), 800);

    setCrashHistory(prev => [crashPointRef.current, ...prev].slice(0, 20));
    bettingLockRef.current = false;
  }, [playSuccess, playWin, playBigWin, playCoinExplosion, addToast, addTimeout]);

  const resetToIdle = useCallback(() => {
    gameStateRef.current = "IDLE";
    setGameState("IDLE");
    setMultiplier(1.00);
    multiplierRef.current = 1.00;
    setShowExplosion(false);
    setShowPanic(false);
    setChickenFlyOff(false);
    setCashedOutAmount(0);
    setNearMiss(false);
  }, []);

  useEffect(() => {
    if ((gameState === "CRASHED" || gameState === "CASHED_OUT") && !autoRunning) {
      addTimeout(resetToIdle, 2000);
    }
  }, [gameState, autoRunning, resetToIdle, addTimeout]);

  useEffect(() => {
    if (autoMode && autoRunning) {
      const runAutoRound = () => {
        if (!mountedRef.current) return;
        if (autoRoundsLeftRef.current <= 0) {
          setAutoRunning(false);
          return;
        }
        const bal = useSlots.getState().balance;
        const b = useSlots.getState().bet;
        if (b > bal || b <= 0) {
          setAutoRunning(false);
          return;
        }
        if (gameStateRef.current === "IDLE") {
          autoRoundsLeftRef.current--;
          startGame();
        }
      };

      const checkAndRun = () => {
        if (gameStateRef.current === "CRASHED" || gameStateRef.current === "CASHED_OUT") {
          addTimeout(() => {
            resetToIdle();
            addTimeout(runAutoRound, 500);
          }, 1500);
        } else if (gameStateRef.current === "IDLE") {
          runAutoRound();
        }
      };

      checkAndRun();

      autoIntervalRef.current = window.setInterval(() => {
        if (!mountedRef.current || !autoRunning) return;
        if (gameStateRef.current === "IDLE" && autoRoundsLeftRef.current > 0) {
          runAutoRound();
        }
        if (autoRoundsLeftRef.current <= 0) {
          setAutoRunning(false);
        }
      }, 3000);

      return () => {
        if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
      };
    }
  }, [autoMode, autoRunning, startGame, resetToIdle, addTimeout]);

  const handleBetOrCashout = useCallback(() => {
    if (gameState === "RUNNING") {
      doCashout();
    } else if (gameState === "IDLE") {
      startGame();
    }
  }, [gameState, doCashout, startGame]);

  const startAutoPlay = useCallback(() => {
    autoRoundsLeftRef.current = autoRounds;
    setAutoRunning(true);
  }, [autoRounds]);

  const stopAutoPlay = useCallback(() => {
    setAutoRunning(false);
    autoRoundsLeftRef.current = 0;
    if (autoIntervalRef.current) {
      clearInterval(autoIntervalRef.current);
      autoIntervalRef.current = null;
    }
  }, []);

  const chickenY = useMemo(() => {
    if (gameState === "IDLE") return 0;
    if (gameState === "CASHED_OUT" && chickenFlyOff) return -120;
    const progress = Math.min((multiplier - 1) / 4, 1);
    return progress * 60;
  }, [gameState, multiplier, chickenFlyOff]);

  const chickenRotation = useMemo(() => {
    if (gameState !== "RUNNING") return 0;
    return Math.sin(Date.now() / 300) * 5;
  }, [gameState, multiplier]);

  const panelWidth = isRotatedMobile ? 220 : isMobile ? "100%" : 260;

  const bgParticles = useMemo(() => Array.from({ length: 8 }).map(() => ({
    left: Math.random() * 100,
    size: 2 + Math.random() * 4,
    duration: 12 + Math.random() * 18,
    delay: Math.random() * 10,
    opacity: 0.2 + Math.random() * 0.4,
  })), []);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "#0a0520",
      backgroundImage: "url('/images/chicken-crash-bg.webp')",
      backgroundSize: "cover",
      backgroundPosition: "center 40%",
      backgroundRepeat: "no-repeat",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: isMobile && !isRotatedMobile ? "column" : "row",
      animation: shaking ? "chickenShake 0.4s ease-in-out" : "none",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, rgba(10,5,30,0.4) 0%, rgba(10,5,30,0.65) 60%, rgba(5,2,15,0.8) 100%)",
        backdropFilter: "brightness(0.4) saturate(1.2)",
        WebkitBackdropFilter: "brightness(0.4) saturate(1.2)",
        zIndex: 0,
      }} />

      {bgParticles.map((p, i) => (
        <div key={i} style={{
          position: "absolute",
          left: `${p.left}%`,
          bottom: "-5%",
          width: `${p.size}px`,
          height: `${p.size}px`,
          borderRadius: "50%",
          background: "#ffd700",
          opacity: 0,
          animation: `chickenStar ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none",
          zIndex: 1,
        }} />
      ))}

      <div style={{
        position: "relative",
        zIndex: 10,
        width: typeof panelWidth === "number" ? `${panelWidth}px` : panelWidth,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        padding: isRotatedMobile ? "8px" : isMobile ? "12px" : "16px",
        gap: isRotatedMobile ? "6px" : "10px",
        ...(isMobile && !isRotatedMobile ? { order: 2 } : {}),
      }}>
        <button onClick={onBack} style={{
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: "10px",
          color: "#fff",
          padding: "8px 16px",
          fontSize: "0.875rem",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          minHeight: "44px",
          transition: "box-shadow 0.2s",
        }}>
          <span style={{ fontSize: "1.125rem", lineHeight: 1 }}>&#8592;</span>
          <span style={{ fontWeight: 600 }}>Lobby</span>
        </button>

        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
          border: "1px solid rgba(255,215,0,0.4)",
          borderRadius: "14px",
          padding: "8px 14px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          animation: balancePulse ? "chickenBalancePulse 0.6s ease-out" : "none",
        }}>
          <span style={{ fontSize: "0.95rem" }}>💰</span>
          <span style={{ color: "#ffd700", fontSize: "0.95rem", fontWeight: "bold" }}>
            ${balance.toFixed(2)}
          </span>
        </div>

        <div style={{
          display: "flex", gap: "2px", borderRadius: "8px", overflow: "hidden",
          background: "rgba(0,0,0,0.3)", border: "1px solid rgba(138,43,226,0.3)",
        }}>
          {(["Manual", "Auto"] as const).map(m => (
            <button key={m} onClick={() => {
              setAutoMode(m === "Auto");
              if (m === "Manual") stopAutoPlay();
              playBetChange();
            }} style={{
              flex: 1, padding: "8px", border: "none", cursor: "pointer",
              fontWeight: "bold", fontSize: "0.8rem", minHeight: "40px",
              background: (m === "Manual" && !autoMode) || (m === "Auto" && autoMode)
                ? "linear-gradient(135deg, #8a2be2, #6a1b9a)" : "transparent",
              color: (m === "Manual" && !autoMode) || (m === "Auto" && autoMode)
                ? "#fff" : "rgba(255,255,255,0.5)",
              transition: "all 0.3s ease",
            }}>
              {m}
            </button>
          ))}
        </div>

        {autoMode && (
          <div style={{
            display: "flex", flexDirection: "column", gap: "6px",
            background: "rgba(0,0,0,0.2)", borderRadius: "8px",
            border: "1px solid rgba(138,43,226,0.2)", padding: "8px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.75rem" }}>Auto Cashout</span>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <button onClick={() => setAutoCashout(v => Math.max(1.1, Math.round((v - 0.5) * 100) / 100))}
                  style={{ background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px", color: "#fff", padding: "2px 8px", cursor: "pointer", fontSize: "0.8rem" }}>-</button>
                <span style={{ color: "#ffd700", fontWeight: "bold", fontSize: "0.85rem", minWidth: "45px", textAlign: "center" }}>{autoCashout.toFixed(2)}x</span>
                <button onClick={() => setAutoCashout(v => Math.round((v + 0.5) * 100) / 100)}
                  style={{ background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px", color: "#fff", padding: "2px 8px", cursor: "pointer", fontSize: "0.8rem" }}>+</button>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.75rem" }}>Rounds</span>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <button onClick={() => setAutoRounds(v => Math.max(1, v - 5))}
                  style={{ background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px", color: "#fff", padding: "2px 8px", cursor: "pointer", fontSize: "0.8rem" }}>-</button>
                <span style={{ color: "#ffd700", fontWeight: "bold", fontSize: "0.85rem", minWidth: "30px", textAlign: "center" }}>{autoRounds}</span>
                <button onClick={() => setAutoRounds(v => v + 5)}
                  style={{ background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px", color: "#fff", padding: "2px 8px", cursor: "pointer", fontSize: "0.8rem" }}>+</button>
              </div>
            </div>
          </div>
        )}

        <div style={{
          background: "rgba(0,0,0,0.3)", borderRadius: "10px",
          border: "1px solid rgba(138,43,226,0.3)", padding: "10px",
        }}>
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.75rem", marginBottom: "6px" }}>Bet Amount</div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button onClick={() => { decreaseBet(); playBetChange(); }}
              disabled={gameState === "RUNNING"}
              style={{
                background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)",
                borderRadius: "8px", color: "#fff", padding: "6px 12px", cursor: "pointer",
                fontSize: "1rem", fontWeight: "bold", minHeight: "40px", minWidth: "40px",
                opacity: gameState === "RUNNING" ? 0.5 : 1,
              }}>-</button>
            <div style={{
              flex: 1, textAlign: "center", background: "rgba(0,0,0,0.3)",
              borderRadius: "8px", padding: "8px", border: "1px solid rgba(255,215,0,0.3)",
            }}>
              <span style={{ color: "#ffd700", fontWeight: "bold", fontSize: "1rem" }}>${bet.toFixed(2)}</span>
            </div>
            <button onClick={() => { increaseBet(); playBetChange(); }}
              disabled={gameState === "RUNNING"}
              style={{
                background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)",
                borderRadius: "8px", color: "#fff", padding: "6px 12px", cursor: "pointer",
                fontSize: "1rem", fontWeight: "bold", minHeight: "40px", minWidth: "40px",
                opacity: gameState === "RUNNING" ? 0.5 : 1,
              }}>+</button>
          </div>
        </div>

        {!autoMode ? (
          <button onClick={handleBetOrCashout}
            disabled={gameState === "CRASHED" || gameState === "CASHED_OUT"}
            style={{
              background: gameState === "RUNNING"
                ? "linear-gradient(135deg, #ff6b00, #ff9800)"
                : "linear-gradient(135deg, #4caf50, #2e7d32)",
              border: "none", borderRadius: "12px", color: "#fff",
              padding: "14px", cursor: "pointer", fontSize: "1rem",
              fontWeight: "bold", minHeight: "50px",
              boxShadow: gameState === "RUNNING"
                ? "0 4px 20px rgba(255,107,0,0.4)"
                : "0 4px 20px rgba(76,175,80,0.4)",
              opacity: (gameState === "CRASHED" || gameState === "CASHED_OUT") ? 0.5 : 1,
              transition: "all 0.2s",
              animation: gameState === "RUNNING" ? "chickenCashoutPulse 1s ease-in-out infinite" : "none",
            }}>
            {gameState === "RUNNING" ? `CASHOUT ${multiplier.toFixed(2)}x` :
             gameState === "CRASHED" ? "CRASHED" :
             gameState === "CASHED_OUT" ? `WON $${cashedOutAmount.toFixed(2)}` :
             "PLACE BET"}
          </button>
        ) : (
          <button onClick={autoRunning ? stopAutoPlay : startAutoPlay}
            disabled={gameState === "RUNNING" && !autoRunning}
            style={{
              background: autoRunning
                ? "linear-gradient(135deg, #e74c3c, #c0392b)"
                : "linear-gradient(135deg, #8a2be2, #6a1b9a)",
              border: "none", borderRadius: "12px", color: "#fff",
              padding: "14px", cursor: "pointer", fontSize: "1rem",
              fontWeight: "bold", minHeight: "50px",
              boxShadow: autoRunning
                ? "0 4px 20px rgba(231,76,60,0.4)"
                : "0 4px 20px rgba(138,43,226,0.4)",
              transition: "all 0.2s",
            }}>
            {autoRunning ? "STOP AUTO" : "START AUTO"}
          </button>
        )}

        <button onClick={toggleMute} style={{
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: "10px", color: "#fff", padding: "8px",
          cursor: "pointer", fontSize: "1.2rem", minHeight: "44px",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          {isMuted ? "🔇" : "🔊"}
        </button>
      </div>

      <div style={{
        flex: 1, position: "relative", zIndex: 5,
        display: "flex", flexDirection: "column",
        justifyContent: "center", alignItems: "center",
        minHeight: isMobile && !isRotatedMobile ? "50vh" : "100%",
        ...(isMobile && !isRotatedMobile ? { order: 1 } : {}),
      }}>
        <div style={{
          position: "absolute", top: isRotatedMobile ? "8px" : "16px",
          left: "50%", transform: "translateX(-50%)",
          zIndex: 20,
        }}>
          <div style={{
            fontSize: isRotatedMobile ? "2.5rem" : isMobile ? "3rem" : "4rem",
            fontWeight: 900,
            color: getMultiplierColor(multiplier),
            textShadow: `0 0 30px ${getMultiplierColor(multiplier)}80, 0 0 60px ${getMultiplierColor(multiplier)}40`,
            animation: gameState === "RUNNING" ? "chickenMultPulse 0.5s ease-in-out infinite alternate" : "none",
            transition: "color 0.3s",
            willChange: "transform",
            textAlign: "center",
            letterSpacing: "-2px",
          }}>
            {multiplier.toFixed(2)}x
          </div>
          {gameState === "CRASHED" && (
            <div style={{
              textAlign: "center", color: "#e74c3c",
              fontSize: isRotatedMobile ? "0.9rem" : "1.1rem",
              fontWeight: 700, marginTop: "4px",
              animation: "chickenFadeIn 0.3s ease-out",
            }}>
              CRASHED @ {crashPointRef.current.toFixed(2)}x
            </div>
          )}
          {gameState === "CASHED_OUT" && (
            <div style={{
              textAlign: "center", color: "#4caf50",
              fontSize: isRotatedMobile ? "0.9rem" : "1.1rem",
              fontWeight: 700, marginTop: "4px",
              animation: "chickenFadeIn 0.3s ease-out",
            }}>
              CASHED OUT +${(cashedOutAmount - bet).toFixed(2)}
            </div>
          )}
          {nearMiss && (
            <div style={{
              textAlign: "center", color: "#ff9800",
              fontSize: "0.85rem", fontWeight: 700, marginTop: "4px",
              animation: "chickenFadeIn 0.3s ease-out",
            }}>
              SO CLOSE! 😱
            </div>
          )}
        </div>

        <div style={{
          position: "relative",
          width: isRotatedMobile ? "120px" : isMobile ? "140px" : "180px",
          height: isRotatedMobile ? "120px" : isMobile ? "140px" : "180px",
          willChange: "transform",
          transform: `translateY(-${chickenY}%) rotate(${chickenRotation}deg)`,
          transition: gameState === "IDLE" ? "transform 0.5s ease-out" :
                      chickenFlyOff ? "transform 0.8s ease-in" : "none",
        }}>
          {gameState === "RUNNING" && !showPanic && (
            <div style={{
              position: "absolute",
              bottom: "-30px", left: "50%", transform: "translateX(-50%)",
              width: "40px", height: "60px",
              background: "linear-gradient(to top, transparent, rgba(255,100,0,0.6), rgba(255,200,0,0.3))",
              borderRadius: "50%",
              filter: "blur(8px)",
              animation: "chickenFlame 0.3s ease-in-out infinite alternate",
              pointerEvents: "none",
            }} />
          )}

          {showPanic && !showExplosion && (
            <img src="/images/chicken/panic.svg" alt="panic"
              style={{
                width: "100%", height: "100%", objectFit: "contain",
                animation: "chickenPanicShake 0.1s linear infinite",
              }} />
          )}
          {showExplosion && (
            <div style={{ position: "relative", width: "100%", height: "100%" }}>
              <img src="/images/chicken/cloud.svg" alt="cloud"
                style={{
                  position: "absolute", width: "200%", height: "200%",
                  top: "-50%", left: "-50%", objectFit: "contain",
                  animation: "chickenCloudExpand 0.8s ease-out forwards",
                  opacity: 0.7,
                }} />
              <img src="/images/chicken/explosion.svg" alt="explosion"
                style={{
                  position: "absolute", width: "150%", height: "150%",
                  top: "-25%", left: "-25%", objectFit: "contain",
                  animation: "chickenExplosionScale 0.8s ease-out forwards",
                }} />
              <img src="/images/chicken/boom.svg" alt="boom"
                style={{
                  position: "absolute", width: "120%", height: "60%",
                  top: "-40%", left: "-10%", objectFit: "contain",
                  animation: "chickenBoomPop 0.6s ease-out forwards",
                }} />
            </div>
          )}
          {!showPanic && !showExplosion && gameState === "RUNNING" && (
            <img src="/images/chicken/fly.svg" alt="flying chicken"
              style={{
                width: "100%", height: "100%", objectFit: "contain",
                animation: "chickenFly 0.6s ease-in-out infinite alternate",
              }} />
          )}
          {!showPanic && !showExplosion && (gameState === "IDLE" || gameState === "CASHED_OUT") && !chickenFlyOff && (
            <img src="/images/chicken/idle.svg" alt="idle chicken"
              style={{
                width: "100%", height: "100%", objectFit: "contain",
                animation: "chickenIdle 2s ease-in-out infinite alternate",
              }} />
          )}
        </div>

        {gameState === "CASHED_OUT" && (
          <div style={{
            position: "absolute",
            top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            pointerEvents: "none", zIndex: 30,
          }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} style={{
                position: "absolute",
                width: "8px", height: "8px",
                borderRadius: "50%",
                background: ["#ffd700", "#4caf50", "#ff9800", "#e040fb"][i % 4],
                animation: `chickenParticle 1.2s ease-out ${i * 0.05}s forwards`,
                ["--angle" as any]: `${(360 / 12) * i}deg`,
                opacity: 0,
              }} />
            ))}
          </div>
        )}

        {winToasts.map(toast => (
          <div key={toast.id} style={{
            position: "absolute",
            top: "20%", right: "16px",
            zIndex: 50,
            background: toast.amount >= 0
              ? "linear-gradient(135deg, rgba(76,175,80,0.9), rgba(46,125,50,0.9))"
              : "linear-gradient(135deg, rgba(231,76,60,0.9), rgba(192,57,43,0.9))",
            borderRadius: "12px",
            padding: "10px 18px",
            color: "#fff",
            fontWeight: "bold",
            fontSize: "0.95rem",
            boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
            animation: "chickenToastSlide 0.4s ease-out",
          }}>
            {toast.amount >= 0 ? "+" : ""}${toast.amount.toFixed(2)}
          </div>
        ))}

        <div style={{
          position: "absolute",
          bottom: isRotatedMobile ? "6px" : "12px",
          left: "12px", right: "12px",
          display: "flex", gap: "4px",
          flexWrap: "nowrap", overflowX: "auto",
          scrollbarWidth: "none",
          padding: "4px 0",
          zIndex: 20,
        }}>
          {crashHistory.map((val, i) => {
            const colors = getCrashBadgeColor(val);
            return (
              <div key={i} style={{
                padding: "3px 8px",
                borderRadius: "10px",
                fontSize: "0.7rem",
                fontWeight: "bold",
                background: colors.bg,
                color: colors.color,
                border: `1px solid ${colors.border}`,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}>
                {val.toFixed(2)}x
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes chickenShake {
          0%, 100% { transform: translateX(0); }
          10% { transform: translateX(-8px) rotate(-1deg); }
          20% { transform: translateX(8px) rotate(1deg); }
          30% { transform: translateX(-6px) rotate(-0.5deg); }
          40% { transform: translateX(6px) rotate(0.5deg); }
          50% { transform: translateX(-4px); }
          60% { transform: translateX(4px); }
          70% { transform: translateX(-2px); }
          80% { transform: translateX(2px); }
        }
        @keyframes chickenMultPulse {
          0% { transform: scale(1); }
          100% { transform: scale(1.05); }
        }
        @keyframes chickenFly {
          0% { transform: translateY(0px) rotate(-2deg); }
          100% { transform: translateY(-8px) rotate(2deg); }
        }
        @keyframes chickenIdle {
          0% { transform: translateY(0px); }
          100% { transform: translateY(-4px); }
        }
        @keyframes chickenFlame {
          0% { opacity: 0.6; height: 50px; }
          100% { opacity: 0.9; height: 70px; }
        }
        @keyframes chickenPanicShake {
          0% { transform: translateX(-3px) rotate(-3deg); }
          25% { transform: translateX(3px) rotate(3deg); }
          50% { transform: translateX(-3px) rotate(-3deg); }
          75% { transform: translateX(3px) rotate(3deg); }
          100% { transform: translateX(-3px) rotate(-3deg); }
        }
        @keyframes chickenExplosionScale {
          0% { transform: scale(0.6); opacity: 1; }
          60% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1.3); opacity: 0; }
        }
        @keyframes chickenCloudExpand {
          0% { transform: scale(0.5); opacity: 0.7; }
          100% { transform: scale(1.5); opacity: 0.2; }
        }
        @keyframes chickenBoomPop {
          0% { transform: scale(0) translateY(0); opacity: 0; }
          30% { transform: scale(1.2) translateY(-10px); opacity: 1; }
          100% { transform: scale(1) translateY(-20px); opacity: 0; }
        }
        @keyframes chickenCashoutPulse {
          0%, 100% { box-shadow: 0 4px 20px rgba(255,107,0,0.4); }
          50% { box-shadow: 0 4px 30px rgba(255,107,0,0.7); }
        }
        @keyframes chickenBalancePulse {
          0% { transform: scale(1); box-shadow: 0 0 0 rgba(255,215,0,0); }
          50% { transform: scale(1.05); box-shadow: 0 0 20px rgba(255,215,0,0.3); }
          100% { transform: scale(1); box-shadow: 0 0 0 rgba(255,215,0,0); }
        }
        @keyframes chickenFadeIn {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes chickenToastSlide {
          0% { opacity: 0; transform: translateX(40px); }
          100% { opacity: 1; transform: translateX(0); }
        }
        @keyframes chickenStar {
          0% { opacity: 0; transform: translateY(0); }
          10% { opacity: var(--opacity, 0.3); }
          90% { opacity: var(--opacity, 0.3); }
          100% { opacity: 0; transform: translateY(-100vh); }
        }
        @keyframes chickenParticle {
          0% { opacity: 1; transform: rotate(var(--angle, 0deg)) translateX(0); }
          100% { opacity: 0; transform: rotate(var(--angle, 0deg)) translateX(100px); }
        }
      `}</style>
    </div>
  );
}
