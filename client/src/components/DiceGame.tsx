import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

const HOUSE_EDGE = 0.04;

function calculateWinChance(rollOver: number): number {
  return Math.max(0.01, Math.min(99.99, 100 - rollOver));
}

function calculateMultiplier(winChance: number): number {
  if (winChance <= 0) return 0;
  return parseFloat(((100 / winChance) * (1 - HOUSE_EDGE)).toFixed(4));
}

function calculateRollOverFromMultiplier(multiplier: number): number {
  if (multiplier <= 1) return 98;
  const winChance = (100 * (1 - HOUSE_EDGE)) / multiplier;
  return parseFloat((100 - winChance).toFixed(2));
}

function calculateRollOverFromWinChance(winChance: number): number {
  return parseFloat((100 - winChance).toFixed(2));
}

type AutoSpeed = "normal" | "fast" | "turbo";
const AUTO_SPEEDS: Record<AutoSpeed, number> = { normal: 1200, fast: 700, turbo: 350 };

interface Toast {
  id: number;
  text: string;
  color: string;
  big: boolean;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  angle: number;
  distance: number;
  size: number;
  color: string;
}

export default function DiceGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const totalWin = useSlots(s => s.totalWin);
  const {
    playHit, playSuccess, playWin, playBigWin,
    playImpact, playWhoosh, playBetChange,
    playCoinExplosion, playPegTick,
  } = useAudio();
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);

  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const [rollOver, setRollOver] = useState(50.50);
  const [winChance, setWinChance] = useState(calculateWinChance(50.50));
  const [multiplier, setMultiplier] = useState(calculateMultiplier(calculateWinChance(50.50)));
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [won, setWon] = useState<boolean | null>(null);
  const [profit, setProfit] = useState(0);
  const [autoMode, setAutoMode] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState<AutoSpeed>("normal");
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [showLoseFlash, setShowLoseFlash] = useState(false);
  const [animatedResult, setAnimatedResult] = useState<number | null>(null);
  const [history, setHistory] = useState<{ value: number; won: boolean }[]>([]);
  const [shakeIntensity, setShakeIntensity] = useState(0);
  const [bigShake, setBigShake] = useState(false);
  const [balancePulse, setBalancePulse] = useState(false);
  const [nearMiss, setNearMiss] = useState(false);
  const [streak, setStreak] = useState(0);
  const [floatingText, setFloatingText] = useState<{ text: string; color: string; big: boolean } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);

  const animIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streakRef = useRef(0);
  const toastIdRef = useRef(0);
  const particleIdRef = useRef(0);
  const lastTickRef = useRef(0);
  const rollingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (animIntervalRef.current) clearTimeout(animIntervalRef.current);
      if (autoIntervalRef.current) clearTimeout(autoIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    rollingRef.current = rolling;
  }, [rolling]);

  const addToast = useCallback((text: string, color: string, big: boolean) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev.slice(-4), { id, text, color, big }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 2200);
  }, []);

  const spawnParticles = useCallback(() => {
    const count = 15 + Math.floor(Math.random() * 11);
    const newParticles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      newParticles.push({
        id: ++particleIdRef.current,
        x: 0,
        y: 0,
        angle: Math.random() * 360,
        distance: 60 + Math.random() * 120,
        size: 4 + Math.random() * 8,
        color: ["#ffd700", "#2ecc71", "#ff8c00", "#ffeb3b", "#4caf50"][Math.floor(Math.random() * 5)],
      });
    }
    setParticles(newParticles);
    setTimeout(() => setParticles([]), 1200);
  }, []);

  const updateRollOver = useCallback((val: number) => {
    const clamped = Math.max(2, Math.min(98, val));
    setRollOver(parseFloat(clamped.toFixed(2)));
    const wc = calculateWinChance(clamped);
    setWinChance(parseFloat(wc.toFixed(4)));
    setMultiplier(calculateMultiplier(wc));
    playBetChange();
  }, [playBetChange]);

  const updateMultiplier = useCallback((val: number) => {
    const clamped = Math.max(1.0102, Math.min(990, val));
    setMultiplier(parseFloat(clamped.toFixed(4)));
    const ro = calculateRollOverFromMultiplier(clamped);
    setRollOver(ro);
    setWinChance(calculateWinChance(ro));
    playBetChange();
  }, [playBetChange]);

  const updateWinChance = useCallback((val: number) => {
    const clamped = Math.max(2, Math.min(98, val));
    setWinChance(parseFloat(clamped.toFixed(4)));
    const ro = calculateRollOverFromWinChance(clamped);
    setRollOver(ro);
    setMultiplier(calculateMultiplier(clamped));
    playBetChange();
  }, [playBetChange]);

  const doRoll = useCallback(async () => {
    if (rollingRef.current) return;
    const currentBalance = useSlots.getState().balance;
    if (bet > currentBalance || bet <= 0) return;

    const success = await useSlots.getState().syncBalance(bet, "Dice", "bet");
    if (!success) return;
    setRolling(true);
    rollingRef.current = true;
    setResult(null);
    setWon(null);
    setAnimatedResult(null);
    setShakeIntensity(0);
    setNearMiss(false);
    setFloatingText(null);

    playWhoosh();

    const localRollOver = rollOver;
    const localMultiplier = multiplier;
    const localBet = bet;
    const finalResult = parseFloat((Math.random() * 99.99).toFixed(2));

    const totalSteps = 16;
    let step = 0;
    lastTickRef.current = 0;

    const delays = Array.from({ length: totalSteps }, (_, i) => {
      if (i < 6) return 50;
      if (i < 10) return 70 + (i - 6) * 20;
      if (i >= totalSteps - 3) return 200 + (i - (totalSteps - 3)) * 80;
      return 150 + (i - 10) * 50;
    });
    delays[totalSteps - 1] += 200;

    const runStep = () => {
      step++;
      const progress = step / totalSteps;

      const now = Date.now();
      if (now - lastTickRef.current >= 50) {
        playPegTick(step, totalSteps);
        lastTickRef.current = now;
      }

      if (step < totalSteps) {
        const nearFinal = progress > 0.7;
        let randVal: number;
        if (nearFinal) {
          const jitter = (1 - progress) * 40;
          randVal = finalResult + (Math.random() - 0.5) * jitter;
          randVal = Math.max(0, Math.min(99.99, randVal));
        } else {
          randVal = Math.random() * 99.99;
        }
        setAnimatedResult(parseFloat(randVal.toFixed(2)));

        if (progress > 0.5) {
          setShakeIntensity(Math.min(6, (progress - 0.5) * 12));
        }

        animIntervalRef.current = setTimeout(runStep, delays[step]);
      } else {
        setShakeIntensity(0);
        playImpact();

        const isWin = finalResult > localRollOver;
        const winAmount = isWin ? localBet * localMultiplier : 0;

        const isNearMiss = !isWin && Math.abs(finalResult - localRollOver) <= 2;

        if (isWin) {
          useSlots.getState().syncBalance(winAmount, "Dice", "win");
          useSlots.getState().addSessionWin(winAmount);
          useSlots.setState({ lastWin: winAmount });
          setProfit(winAmount - localBet);
          setShowWinFlash(true);
          setTimeout(() => setShowWinFlash(false), 1200);
          setBalancePulse(true);
          setTimeout(() => setBalancePulse(false), 800);

          streakRef.current += 1;
          setStreak(streakRef.current);

          const profitAmt = winAmount - localBet;
          const isBigWin = localMultiplier >= 5;
          setFloatingText({
            text: `+$${profitAmt.toFixed(2)}`,
            color: "#2ecc71",
            big: isBigWin,
          });
          setTimeout(() => setFloatingText(null), 2200);
          addToast(`+$${profitAmt.toFixed(2)}`, "#2ecc71", isBigWin);

          if (localMultiplier >= 10) {
            playBigWin();
            playCoinExplosion();
            spawnParticles();
            setBigShake(true);
            setTimeout(() => setBigShake(false), 400);
          } else if (localMultiplier >= 5) {
            playWin();
            spawnParticles();
            setBigShake(true);
            setTimeout(() => setBigShake(false), 400);
          } else if (localMultiplier >= 3) {
            playWin();
          } else if (localMultiplier >= 1.5) {
            playSuccess();
          } else {
            playSuccess();
          }
        } else {
          setProfit(-localBet);
          setShowLoseFlash(true);
          setTimeout(() => setShowLoseFlash(false), 1200);
          playHit();

          streakRef.current = 0;
          setStreak(0);

          setFloatingText({
            text: `-$${localBet.toFixed(2)}`,
            color: "#e74c3c",
            big: false,
          });
          setTimeout(() => setFloatingText(null), 2200);
          addToast(`-$${localBet.toFixed(2)}`, "rgba(231,76,60,0.6)", false);

          if (isNearMiss) {
            setNearMiss(true);
            setTimeout(() => setNearMiss(false), 1500);
          }
        }

        setResult(finalResult);
        setAnimatedResult(finalResult);
        setWon(isWin);
        setRolling(false);
        rollingRef.current = false;
        setHistory(prev => [{ value: finalResult, won: isWin }, ...prev].slice(0, 20));
      }
    };

    animIntervalRef.current = setTimeout(runStep, delays[0]);
  }, [bet, rollOver, multiplier, playHit, playSuccess, playWin, playBigWin, playImpact, playWhoosh, playBetChange, playCoinExplosion, playPegTick, addToast, spawnParticles]);

  useEffect(() => {
    if (autoRunning && autoMode) {
      const scheduleNext = () => {
        autoIntervalRef.current = setTimeout(() => {
          const bal = useSlots.getState().balance;
          if (bal < bet || bet <= 0) {
            setAutoRunning(false);
            return;
          }
          if (!rollingRef.current) {
            doRoll();
          }
          scheduleNext();
        }, AUTO_SPEEDS[autoSpeed]);
      };
      scheduleNext();
      return () => {
        if (autoIntervalRef.current) clearTimeout(autoIntervalRef.current);
      };
    }
  }, [autoRunning, autoMode, autoSpeed, bet, doRoll]);

  const stopAuto = useCallback(() => {
    setAutoRunning(false);
    if (autoIntervalRef.current) {
      clearTimeout(autoIntervalRef.current);
      autoIntervalRef.current = null;
    }
  }, []);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
    };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isRotatedMobile = useMemo(() => {
    const minDim = Math.min(vw, vh);
    return minDim < 500;
  }, [vw, vh]);

  const isMobile = vw < 768;

  const bgParticles = useMemo(() => Array.from({ length: 12 }).map((_, i) => ({
    left: Math.random() * 100,
    size: 3 + Math.random() * 6,
    duration: 10 + Math.random() * 15,
    delay: Math.random() * 12,
    driftX: -30 + Math.random() * 60,
    color: ["#ffd700", "#ff69b4", "#8a2be2", "#4a9eff", "#ff6b6b"][Math.floor(Math.random() * 5)],
    opacity: 0.3 + Math.random() * 0.5,
  })), []);

  const displayResult = animatedResult ?? result;
  const sliderPercent = displayResult !== null ? displayResult : 50;
  const rollOverPercent = rollOver;
  const profitOnWin = bet * multiplier - bet;

  const streakText = streak >= 5 ? "🔥🔥 ON FIRE!" : streak >= 3 ? "🔥 HOT STREAK!" : streak >= 2 ? `🔥 x${streak}` : null;

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "#0d0520",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
      animation: bigShake ? "diceShake 0.4s ease-in-out" : "none",
      transform: bigShake ? undefined : "translateZ(0)",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "url(/images/dice-bg.webp)",
        backgroundSize: "cover",
        backgroundPosition: "center 45%",
        filter: "brightness(0.4) saturate(1.3)",
      }} />
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, rgba(10,5,30,0.2) 0%, rgba(0,0,0,0.45) 50%, rgba(0,0,0,0.7) 100%)",
        pointerEvents: "none",
      }} />

      {bgParticles.map((p, i) => (
        <div key={i} style={{
          position: "absolute",
          left: `${p.left}%`,
          bottom: "-5%",
          width: `${p.size}px`,
          height: `${p.size}px`,
          borderRadius: "50%",
          background: p.color,
          boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
          opacity: 0,
          animation: `diceParticle ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none",
          zIndex: 1,
          ["--drift" as any]: `${p.driftX}px`,
        }} />
      ))}

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.12) 0%, transparent 60%)",
        pointerEvents: "none",
        zIndex: 1,
      }} />

      <div style={{
        position: "relative",
        zIndex: 10,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: isRotatedMobile ? "6px 10px" : isMobile ? "10px 14px" : "16px 24px",
      }}>
        {/* Top Bar */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: isRotatedMobile ? "6px" : "10px",
          flexShrink: 0,
          gap: "8px",
        }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: "10px",
            color: "#fff",
            padding: isMobile ? "10px 18px" : "8px 16px",
            fontSize: isMobile ? "1rem" : "0.875rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            minHeight: "44px",
            minWidth: "44px",
            transition: "box-shadow 0.2s",
          }}>
            <span style={{ fontSize: isMobile ? "1.375rem" : "1.125rem", lineHeight: 1 }}>&#8592;</span>
            <span style={{ fontWeight: 600 }}>Lobby</span>
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {streakText && (
              <div style={{
                background: streak >= 5
                  ? "linear-gradient(135deg, rgba(255,69,0,0.4), rgba(255,165,0,0.3))"
                  : "linear-gradient(135deg, rgba(255,165,0,0.3), rgba(255,215,0,0.2))",
                border: `1px solid ${streak >= 5 ? "rgba(255,69,0,0.6)" : "rgba(255,165,0,0.5)"}`,
                borderRadius: "16px",
                padding: "4px 12px",
                fontSize: isRotatedMobile ? "0.7rem" : "0.8rem",
                fontWeight: "900",
                color: streak >= 5 ? "#ff4500" : "#ffa500",
                animation: streak >= 3 ? "diceStreakPulse 0.8s ease-in-out infinite alternate" : "none",
                textShadow: streak >= 5 ? "0 0 10px rgba(255,69,0,0.8)" : "none",
                whiteSpace: "nowrap",
              }}>
                {streakText}
              </div>
            )}

            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
              border: "1px solid rgba(255,215,0,0.4)",
              borderRadius: "20px",
              padding: isRotatedMobile ? "4px 12px" : "6px 16px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              animation: balancePulse ? "diceBalancePulse 0.6s ease-out" : "none",
              minHeight: "44px",
            }}>
              <span style={{ fontSize: isRotatedMobile ? "0.8rem" : "0.95rem" }}>💰</span>
              <span style={{
                color: "#ffd700",
                fontSize: isRotatedMobile ? "0.8rem" : "0.95rem",
                fontWeight: "bold",
              }}>
                ${balance.toFixed(2)}
              </span>
              <span style={{ width: "1px", height: "16px", background: "rgba(255,255,255,0.2)", margin: "0 2px" }}></span>
              <span style={{ fontSize: isRotatedMobile ? "0.8rem" : "0.95rem" }}>🏆</span>
              <span style={{
                color: "#2ecc71",
                fontSize: isRotatedMobile ? "0.8rem" : "0.95rem",
                fontWeight: "bold",
              }}>
                ${totalWin.toFixed(2)}
              </span>
            </div>

            <button onClick={toggleMute} style={{
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "10px",
              color: "#fff",
              padding: "8px",
              cursor: "pointer",
              fontSize: "1.2rem",
              minHeight: "44px",
              minWidth: "44px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "box-shadow 0.2s",
            }}>
              {isMuted ? "🔇" : "🔊"}
            </button>
          </div>
        </div>

        {/* History */}
        {history.length > 0 && (
          <div style={{
            display: "flex",
            gap: "6px",
            flexWrap: "nowrap",
            overflowX: "auto",
            marginBottom: isRotatedMobile ? "4px" : "8px",
            flexShrink: 0,
            scrollbarWidth: "none",
            WebkitOverflowScrolling: "touch",
            padding: "2px 0",
          }}>
            {history.slice(0, isRotatedMobile ? 8 : 12).map((h, i) => (
              <div key={i} style={{
                padding: isRotatedMobile ? "4px 10px" : "5px 12px",
                borderRadius: "14px",
                fontSize: isRotatedMobile ? "0.7rem" : "0.75rem",
                fontWeight: "bold",
                background: h.won
                  ? "linear-gradient(135deg, rgba(46,204,113,0.3), rgba(46,204,113,0.15))"
                  : "linear-gradient(135deg, rgba(231,76,60,0.3), rgba(231,76,60,0.15))",
                color: h.won ? "#2ecc71" : "#e74c3c",
                border: `1px solid ${h.won ? "rgba(46,204,113,0.4)" : "rgba(231,76,60,0.4)"}`,
                whiteSpace: "nowrap",
                flexShrink: 0,
                minHeight: "28px",
                display: "flex",
                alignItems: "center",
              }}>
                {h.value.toFixed(2)}
              </div>
            ))}
          </div>
        )}

        {/* Main Content */}
        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: isRotatedMobile ? "row" : "column",
          gap: isRotatedMobile ? "10px" : "14px",
          minHeight: 0,
          contain: "layout style paint",
        }}>
          {/* Controls Panel */}
          <div style={{
            ...(isRotatedMobile ? {
              width: "35%",
              minWidth: "160px",
              display: "flex",
              flexDirection: "column" as const,
              gap: "6px",
            } : {
              display: "flex",
              flexDirection: "column" as const,
              gap: isMobile ? "8px" : "12px",
            }),
            flexShrink: 0,
          }}>
            {/* Manual / Auto Tabs */}
            <div style={{
              display: "flex",
              gap: "2px",
              borderRadius: "8px",
              overflow: "hidden",
              background: "rgba(0,0,0,0.3)",
              border: "1px solid rgba(138,43,226,0.3)",
            }}>
              {["Manual", "Auto"].map(mode => (
                <button key={mode} onClick={() => {
                  const isAuto = mode === "Auto";
                  setAutoMode(isAuto);
                  if (!isAuto) stopAuto();
                  playBetChange();
                }} style={{
                  flex: 1,
                  padding: isRotatedMobile ? "8px" : "10px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: "bold",
                  fontSize: isRotatedMobile ? "0.7rem" : "0.85rem",
                  background: (mode === "Manual" && !autoMode) || (mode === "Auto" && autoMode)
                    ? "linear-gradient(135deg, #8a2be2, #6a1b9a)"
                    : "transparent",
                  color: (mode === "Manual" && !autoMode) || (mode === "Auto" && autoMode) ? "#fff" : "rgba(255,255,255,0.5)",
                  transition: "all 0.3s ease",
                  minHeight: "44px",
                }}>
                  {mode}
                </button>
              ))}
            </div>

            {/* Auto Speed Selector */}
            {autoMode && (
              <div style={{
                display: "flex",
                gap: "4px",
                borderRadius: "8px",
                overflow: "hidden",
                background: "rgba(0,0,0,0.2)",
                border: "1px solid rgba(138,43,226,0.2)",
              }}>
                {(["normal", "fast", "turbo"] as AutoSpeed[]).map(speed => (
                  <button key={speed} onClick={() => { setAutoSpeed(speed); playBetChange(); }} style={{
                    flex: 1,
                    padding: "6px 4px",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: "bold",
                    fontSize: isRotatedMobile ? "0.6rem" : "0.7rem",
                    background: autoSpeed === speed ? "rgba(138,43,226,0.5)" : "transparent",
                    color: autoSpeed === speed ? "#fff" : "rgba(255,255,255,0.4)",
                    transition: "all 0.2s",
                    textTransform: "capitalize",
                    minHeight: "36px",
                  }}>
                    {speed}
                  </button>
                ))}
              </div>
            )}

            {/* Bet Amount */}
            <div style={{
              background: "rgba(0,0,0,0.25)",
              borderRadius: "8px",
              padding: isRotatedMobile ? "8px" : "12px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "6px",
              }}>
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "0.65rem" : "0.75rem" }}>
                  Bet Amount
                </span>
              </div>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                <button
                  onClick={() => decreaseBet()}
                  disabled={rolling}
                  style={{
                    background: "rgba(138,43,226,0.3)",
                    border: "1px solid rgba(138,43,226,0.4)",
                    borderRadius: "6px",
                    color: "#fff",
                    padding: isRotatedMobile ? "8px 10px" : "10px 14px",
                    cursor: rolling ? "not-allowed" : "pointer",
                    fontSize: isRotatedMobile ? "1rem" : "1.2rem",
                    fontWeight: "bold",
                    minHeight: "44px",
                    minWidth: "44px",
                    transition: "box-shadow 0.2s",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>−</button>
                <div style={{
                  flex: 1,
                  background: "rgba(0,0,0,0.3)",
                  borderRadius: "6px",
                  padding: isRotatedMobile ? "8px 10px" : "10px 12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "1px solid rgba(255,255,255,0.1)",
                  minHeight: "44px",
                }}>
                  <span style={{
                    color: "#fff",
                    fontSize: isRotatedMobile ? "0.85rem" : "1rem",
                    fontWeight: "bold",
                  }}>
                    ${bet.toFixed(2)}
                  </span>
                </div>
                <button
                  onClick={() => increaseBet()}
                  disabled={rolling}
                  style={{
                    background: "rgba(138,43,226,0.3)",
                    border: "1px solid rgba(138,43,226,0.4)",
                    borderRadius: "6px",
                    color: "#fff",
                    padding: isRotatedMobile ? "8px 10px" : "10px 14px",
                    cursor: rolling ? "not-allowed" : "pointer",
                    fontSize: isRotatedMobile ? "1rem" : "1.2rem",
                    fontWeight: "bold",
                    minHeight: "44px",
                    minWidth: "44px",
                    transition: "box-shadow 0.2s",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>+</button>
              </div>
            </div>

            {/* Roll / Stop Button */}
            <button
              onClick={() => {
                if (autoMode && autoRunning) {
                  stopAuto();
                } else if (autoMode) {
                  setAutoRunning(true);
                  doRoll();
                } else {
                  doRoll();
                }
              }}
              disabled={!autoRunning && (rolling || bet > balance || bet <= 0)}
              style={{
                width: "100%",
                padding: isRotatedMobile ? "10px" : "16px",
                borderRadius: "8px",
                border: "none",
                cursor: (rolling || bet > balance) && !autoRunning ? "not-allowed" : "pointer",
                fontWeight: "900",
                fontSize: isRotatedMobile ? "0.9rem" : "1.15rem",
                letterSpacing: "2px",
                textTransform: "uppercase",
                backgroundImage: autoRunning
                  ? "linear-gradient(135deg, #e74c3c, #c0392b)"
                  : rolling
                    ? "none"
                    : "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                backgroundColor: rolling && !autoRunning ? "rgba(100,100,100,0.4)" : undefined,
                backgroundSize: (!rolling && !autoRunning) ? "200% 100%" : undefined,
                color: autoRunning ? "#fff" : rolling ? "rgba(255,255,255,0.5)" : "#000",
                boxShadow: rolling && !autoRunning ? "none" : autoRunning ? "0 4px 20px rgba(231,76,60,0.4)" : "0 4px 20px rgba(255,215,0,0.4)",
                transition: "all 0.15s ease",
                animation: !rolling && !autoRunning ? "diceBtnShimmer 2s linear infinite" : "none",
                minHeight: isMobile ? "52px" : "48px",
              }}
            >
              {autoRunning ? "STOP" : rolling ? "Rolling..." : "Bet"}
            </button>

            {/* Profit on Win */}
            <div style={{
              background: "rgba(0,0,0,0.25)",
              borderRadius: "8px",
              padding: isRotatedMobile ? "8px" : "12px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "0.65rem" : "0.75rem" }}>
                Profit on Win
              </span>
              <div style={{
                color: "#2ecc71",
                fontSize: isRotatedMobile ? "0.9rem" : "1rem",
                fontWeight: "bold",
                marginTop: "4px",
              }}>
                ${profitOnWin.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Roll Area */}
          <div style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: isRotatedMobile ? "10px" : "16px",
            minHeight: 0,
          }}>
            {/* Result Display */}
            <div style={{
              background: "rgba(0,0,0,0.3)",
              borderRadius: isRotatedMobile ? "12px" : "16px",
              padding: isRotatedMobile ? "14px 12px" : isMobile ? "22px 18px" : "30px 24px",
              border: rolling ? "1px solid rgba(255,215,0,0.4)" : "1px solid rgba(138,43,226,0.25)",
              position: "relative",
              overflow: "hidden",
              transform: shakeIntensity > 0
                ? `translate(${(Math.random() - 0.5) * shakeIntensity}px, ${(Math.random() - 0.5) * shakeIntensity}px)`
                : "none",
              transition: shakeIntensity > 0 ? "none" : "border-color 0.3s ease",
              boxShadow: rolling
                ? `0 0 ${20 + shakeIntensity * 3}px rgba(138,43,226,${0.2 + shakeIntensity * 0.05}), inset 0 0 30px rgba(138,43,226,0.1)`
                : "none",
            }}>
              {showWinFlash && (
                <div style={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: "rgba(46,204,113,0.15)",
                  animation: "diceFlash 0.8s ease-out",
                  pointerEvents: "none",
                  zIndex: 5,
                }} />
              )}
              {showLoseFlash && (
                <div style={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: "rgba(231,76,60,0.15)",
                  animation: "diceFlash 0.8s ease-out",
                  pointerEvents: "none",
                  zIndex: 5,
                }} />
              )}

              {/* Floating Win/Loss Text */}
              {floatingText && (
                <div style={{
                  position: "absolute",
                  top: "20%",
                  left: "50%",
                  transform: "translateX(-50%)",
                  zIndex: 20,
                  pointerEvents: "none",
                  animation: floatingText.big ? "diceFloatUpBig 2s ease-out forwards" : "diceFloatUp 2s ease-out forwards",
                  fontSize: floatingText.big
                    ? (isRotatedMobile ? "2rem" : isMobile ? "2.5rem" : "3rem")
                    : (isRotatedMobile ? "1.3rem" : isMobile ? "1.6rem" : "2rem"),
                  fontWeight: "900",
                  color: floatingText.color,
                  textShadow: floatingText.big
                    ? `0 0 20px ${floatingText.color}, 0 0 40px ${floatingText.color}`
                    : `0 0 10px ${floatingText.color}`,
                }}>
                  {floatingText.text}
                </div>
              )}

              {/* Near Miss */}
              {nearMiss && (
                <div style={{
                  position: "absolute",
                  top: "10%",
                  left: "50%",
                  transform: "translateX(-50%)",
                  zIndex: 25,
                  pointerEvents: "none",
                  animation: "diceNearMiss 1.5s ease-out forwards",
                  fontSize: isRotatedMobile ? "1.2rem" : "1.5rem",
                  fontWeight: "900",
                  color: "#ffd700",
                  textShadow: "0 0 15px rgba(255,215,0,0.8), 0 0 30px rgba(255,140,0,0.5)",
                  letterSpacing: "3px",
                }}>
                  SO CLOSE!
                </div>
              )}

              {/* Celebration Particles */}
              {particles.length > 0 && (
                <div style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  zIndex: 30,
                  pointerEvents: "none",
                }}>
                  {particles.map(p => (
                    <div key={p.id} style={{
                      position: "absolute",
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      borderRadius: "50%",
                      background: p.color,
                      boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
                      animation: "diceSparkle 1s ease-out forwards",
                      ["--sparkle-x" as any]: `${Math.cos(p.angle * Math.PI / 180) * p.distance}px`,
                      ["--sparkle-y" as any]: `${Math.sin(p.angle * Math.PI / 180) * p.distance}px`,
                    }} />
                  ))}
                </div>
              )}

              {/* Rolling Number */}
              {rolling && animatedResult !== null && (
                <div style={{
                  textAlign: "center",
                  marginBottom: isRotatedMobile ? "8px" : "12px",
                }}>
                  <div style={{
                    fontSize: isRotatedMobile ? "2.2rem" : isMobile ? "2.8rem" : "3.5rem",
                    fontWeight: "900",
                    color: "#ffd700",
                    textShadow: `0 0 ${15 + shakeIntensity * 4}px rgba(255,215,0,${0.4 + shakeIntensity * 0.08}), 0 0 ${30 + shakeIntensity * 6}px rgba(138,43,226,0.3)`,
                    letterSpacing: "3px",
                    animation: "dicePulseGlow 0.3s ease-in-out infinite alternate",
                    transform: `scale(${1 + shakeIntensity * 0.02})`,
                  }}>
                    {animatedResult.toFixed(2)}
                  </div>
                </div>
              )}

              {/* Final Result */}
              {!rolling && result !== null && won !== null && (
                <div style={{
                  textAlign: "center",
                  marginBottom: isRotatedMobile ? "8px" : "12px",
                }}>
                  <div style={{
                    fontSize: isRotatedMobile ? "2.2rem" : isMobile ? "2.8rem" : "3.5rem",
                    fontWeight: "900",
                    color: won ? "#2ecc71" : "#e74c3c",
                    textShadow: won
                      ? "0 0 25px rgba(46,204,113,0.7), 0 0 50px rgba(46,204,113,0.3)"
                      : "0 0 25px rgba(231,76,60,0.7), 0 0 50px rgba(231,76,60,0.3)",
                    animation: "diceResultPop 0.5s cubic-bezier(0.34,1.56,0.64,1)",
                  }}>
                    {result.toFixed(2)}
                  </div>
                  <div style={{
                    fontSize: isRotatedMobile ? "0.85rem" : "1rem",
                    color: won ? "#2ecc71" : "#e74c3c",
                    fontWeight: "bold",
                    marginTop: "4px",
                    animation: "diceResultPop 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.1s both",
                  }}>
                    {won ? `+$${(bet * multiplier - bet).toFixed(2)}` : `-$${bet.toFixed(2)}`}
                  </div>
                </div>
              )}

              {/* Slider Area */}
              <div style={{ position: "relative" }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: isRotatedMobile ? "6px" : "8px",
                  fontSize: isRotatedMobile ? "0.6rem" : "0.7rem",
                  color: "rgba(255,255,255,0.4)",
                  fontWeight: "bold",
                }}>
                  {[0, 25, 50, 75, 100].map(n => (
                    <span key={n}>{n}</span>
                  ))}
                </div>

                <div style={{
                  position: "relative",
                  height: isRotatedMobile ? "32px" : isMobile ? "40px" : "44px",
                  borderRadius: "22px",
                  overflow: "hidden",
                  background: "rgba(0,0,0,0.4)",
                  border: "2px solid rgba(138,43,226,0.3)",
                  boxShadow: "inset 0 2px 8px rgba(0,0,0,0.5)",
                }}>
                  <div style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    height: "100%",
                    width: `${rollOverPercent}%`,
                    background: "linear-gradient(90deg, #e74c3c, #c0392b)",
                    transition: "width 0.3s ease",
                    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.3)",
                  }} />
                  <div style={{
                    position: "absolute",
                    top: 0,
                    left: `${rollOverPercent}%`,
                    right: 0,
                    height: "100%",
                    background: "linear-gradient(90deg, #27ae60, #2ecc71)",
                    transition: "left 0.3s ease",
                    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.3)",
                  }} />

                  {displayResult !== null && (
                    <div style={{
                      position: "absolute",
                      top: "50%",
                      left: `${sliderPercent}%`,
                      transform: `translate(-50%, -50%) scale(${rolling ? 1.2 + shakeIntensity * 0.05 : 1})`,
                      width: isRotatedMobile ? "28px" : isMobile ? "34px" : "38px",
                      height: isRotatedMobile ? "28px" : isMobile ? "34px" : "38px",
                      borderRadius: "8px",
                      background: rolling ? "linear-gradient(135deg, #ffd700, #ff8c00)"
                        : won === null ? "linear-gradient(135deg, #6c5ce7, #a29bfe)"
                        : won ? "linear-gradient(135deg, #2ecc71, #27ae60)"
                        : "linear-gradient(135deg, #e74c3c, #c0392b)",
                      border: rolling ? "2px solid rgba(255,215,0,0.9)" : "2px solid rgba(255,255,255,0.8)",
                      boxShadow: rolling
                        ? `0 0 ${15 + shakeIntensity * 5}px rgba(255,215,0,0.7), 0 0 ${30 + shakeIntensity * 8}px rgba(255,140,0,0.4)`
                        : `0 2px 10px rgba(0,0,0,0.5), 0 0 15px ${won ? "rgba(46,204,113,0.5)" : "rgba(231,76,60,0.5)"}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 10,
                      transition: rolling ? "none" : "left 0.3s ease, transform 0.3s ease",
                    }}>
                      <span style={{
                        color: "#fff",
                        fontSize: isRotatedMobile ? "0.5rem" : "0.6rem",
                        fontWeight: "900",
                      }}>
                        {displayResult.toFixed(1)}
                      </span>
                    </div>
                  )}

                  <div style={{
                    position: "absolute",
                    top: "-4px",
                    left: `${rollOverPercent}%`,
                    transform: "translateX(-50%)",
                    width: "3px",
                    height: "calc(100% + 8px)",
                    background: "#fff",
                    boxShadow: "0 0 8px rgba(255,255,255,0.6)",
                    zIndex: 5,
                    transition: "left 0.3s ease",
                  }} />
                </div>

                <input
                  type="range"
                  min="1"
                  max="98"
                  step="0.5"
                  value={rollOver}
                  onChange={e => updateRollOver(parseFloat(e.target.value))}
                  disabled={rolling || autoRunning}
                  style={{
                    position: "absolute",
                    top: isRotatedMobile ? "16px" : isMobile ? "20px" : "22px",
                    left: 0,
                    width: "100%",
                    height: "60px",
                    opacity: 0,
                    cursor: rolling || autoRunning ? "not-allowed" : "pointer",
                    zIndex: 20,
                    margin: 0,
                    touchAction: "none",
                  }}
                />
              </div>
            </div>

            {/* Stats Row */}
            <div style={{
              display: "flex",
              gap: isRotatedMobile ? "6px" : "10px",
            }}>
              {[
                { label: "Multiplier", value: multiplier.toFixed(4), onChange: (v: string) => updateMultiplier(parseFloat(v) || 1.0102), suffix: "x" },
                { label: "Roll Over", value: rollOver.toFixed(2), onChange: (v: string) => updateRollOver(parseFloat(v) || 50), suffix: "" },
                { label: "Win Chance", value: winChance.toFixed(4), onChange: (v: string) => updateWinChance(parseFloat(v) || 50), suffix: "%" },
              ].map((field, idx) => (
                <div key={idx} style={{
                  flex: 1,
                  background: "rgba(0,0,0,0.25)",
                  borderRadius: "8px",
                  padding: isRotatedMobile ? "8px" : "10px 12px",
                  border: "1px solid rgba(138,43,226,0.2)",
                  textAlign: "center",
                }}>
                  <div style={{
                    color: "rgba(255,255,255,0.45)",
                    fontSize: isRotatedMobile ? "0.55rem" : "0.65rem",
                    fontWeight: "bold",
                    marginBottom: "4px",
                    letterSpacing: "0.5px",
                  }}>
                    {field.label}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "2px" }}>
                    <input
                      type="number"
                      step="any"
                      value={field.value}
                      onChange={e => field.onChange(e.target.value)}
                      disabled={rolling || autoRunning}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#fff",
                        fontSize: isRotatedMobile ? "0.75rem" : "0.9rem",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "100%",
                        outline: "none",
                        padding: "4px 0",
                        minHeight: "32px",
                      }}
                    />
                    {field.suffix && (
                      <span style={{
                        color: "rgba(255,255,255,0.4)",
                        fontSize: isRotatedMobile ? "0.6rem" : "0.75rem",
                        fontWeight: "bold",
                      }}>
                        {field.suffix}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Toast Container */}
      <div style={{
        position: "absolute",
        bottom: "16px",
        right: "16px",
        zIndex: 100,
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        pointerEvents: "none",
      }}>
        {toasts.map(t => (
          <div key={t.id} style={{
            padding: t.big ? "10px 20px" : "8px 16px",
            borderRadius: "10px",
            background: "rgba(0,0,0,0.7)",
            border: `1px solid ${t.color}`,
            color: t.color,
            fontSize: t.big ? "1.1rem" : "0.85rem",
            fontWeight: "bold",
            animation: "diceToastSlideUp 2s ease-out forwards",
            backdropFilter: "blur(8px)",
            textShadow: t.big ? `0 0 8px ${t.color}` : "none",
          }}>
            {t.text}
          </div>
        ))}
      </div>

      <style>{`
        @keyframes diceParticle {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: 0.6; }
          90% { opacity: 0.3; }
          100% { transform: translateY(-110vh) translateX(var(--drift)); opacity: 0; }
        }
        .dice-particle { will-change: transform, opacity; }
        @keyframes diceFlash {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes dicePulseGlow {
          0% { opacity: 0.85; filter: brightness(1); }
          100% { opacity: 1; filter: brightness(1.3); }
        }
        @keyframes diceResultPop {
          0% { transform: scale(0.3) rotate(-5deg); opacity: 0; }
          50% { transform: scale(1.25) rotate(2deg); }
          70% { transform: scale(0.95) rotate(-1deg); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes diceBtnShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes diceShake {
          0%, 100% { transform: translate(0, 0) rotate(0deg); }
          10% { transform: translate(-4px, -2px) rotate(-1deg); }
          20% { transform: translate(4px, 2px) rotate(1deg); }
          30% { transform: translate(-3px, 3px) rotate(-0.5deg); }
          40% { transform: translate(3px, -3px) rotate(0.5deg); }
          50% { transform: translate(-2px, 2px) rotate(-0.3deg); }
          60% { transform: translate(2px, -1px) rotate(0.3deg); }
          70% { transform: translate(-1px, 1px) rotate(0deg); }
          80% { transform: translate(1px, -1px) rotate(0deg); }
          90% { transform: translate(0, 0) rotate(0deg); }
        }
        @keyframes diceFloatUp {
          0% { transform: translateX(-50%) scale(0) translateY(0); opacity: 1; }
          20% { transform: translateX(-50%) scale(1.1) translateY(-10px); opacity: 1; }
          100% { transform: translateX(-50%) scale(0.8) translateY(-80px); opacity: 0; }
        }
        @keyframes diceFloatUpBig {
          0% { transform: translateX(-50%) scale(0) translateY(0); opacity: 1; }
          15% { transform: translateX(-50%) scale(1.3) translateY(-10px); opacity: 1; }
          100% { transform: translateX(-50%) scale(0.9) translateY(-120px); opacity: 0; }
        }
        @keyframes diceStreakPulse {
          0% { box-shadow: 0 0 5px rgba(255,165,0,0.3); }
          100% { box-shadow: 0 0 20px rgba(255,165,0,0.7), 0 0 40px rgba(255,69,0,0.3); }
        }
        @keyframes diceBalancePulse {
          0% { box-shadow: 0 0 0 rgba(255,215,0,0); }
          30% { box-shadow: 0 0 20px rgba(255,215,0,0.6), 0 0 40px rgba(255,215,0,0.3); border-color: rgba(255,215,0,0.8); }
          100% { box-shadow: 0 0 0 rgba(255,215,0,0); }
        }
        @keyframes diceSparkle {
          0% { transform: translate(0, 0) scale(1); opacity: 1; }
          100% { transform: translate(var(--sparkle-x), var(--sparkle-y)) scale(0); opacity: 0; }
        }
        @keyframes diceNearMiss {
          0% { transform: translateX(-50%) scale(0); opacity: 0; }
          15% { transform: translateX(-50%) scale(1.2); opacity: 1; }
          70% { transform: translateX(-50%) scale(1); opacity: 1; }
          100% { transform: translateX(-50%) scale(0.8); opacity: 0; }
        }
        @keyframes diceToastSlideUp {
          0% { transform: translateY(20px); opacity: 0; }
          15% { transform: translateY(0); opacity: 1; }
          75% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(-10px); opacity: 0; }
        }
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type="number"] {
          -moz-appearance: textfield;
        }
        button:active {
          transform: scale(0.95) !important;
        }
        button:hover:not(:disabled) {
          box-shadow: 0 0 12px rgba(138,43,226,0.3);
        }
      `}</style>
    </div>
  );
}
