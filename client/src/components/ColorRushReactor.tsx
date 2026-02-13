import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type GameState = "idle" | "spinning" | "waiting_hit" | "success" | "failure" | "cashed_out";

const DEG_TO_RAD = Math.PI / 180;
const INITIAL_SAFE_ZONE = 60;
const INITIAL_ROTATION_SPEED = 180;
const MULTIPLIER_GROWTH = 1.35;
const SAFE_ZONE_SHRINK = 0.85;
const SPEED_GROWTH = 1.11;
const NEAR_MISS_THRESHOLD = 5;

function angleDiff(a: number, b: number): number {
  let diff = ((a - b) % 360 + 540) % 360 - 180;
  return Math.abs(diff);
}

function isInsideSafeZone(indicator: number, szStart: number, szAngle: number): boolean {
  const norm = ((indicator - szStart) % 360 + 360) % 360;
  return norm <= szAngle;
}

function isNearMiss(indicator: number, szStart: number, szAngle: number): boolean {
  const szEnd = (szStart + szAngle) % 360;
  const distToStart = angleDiff(indicator, szStart);
  const distToEnd = angleDiff(indicator, szEnd);
  return !isInsideSafeZone(indicator, szStart, szAngle) && Math.min(distToStart, distToEnd) <= NEAR_MISS_THRESHOLD;
}

export default function ColorRushReactor({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const {
    playHit, playSuccess, playWin, playBigWin,
    playImpact, playWhoosh, playBetChange,
    playCoinExplosion, playReelSpin,
  } = useAudio();
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);

  const [betAmount, setBetAmount] = useState(10);
  const [gameState, setGameState] = useState<GameState>("idle");
  const [indicatorAngle, setIndicatorAngle] = useState(0);
  const [safeZoneStart, setSafeZoneStart] = useState(0);
  const [safeZoneAngle, setSafeZoneAngle] = useState(INITIAL_SAFE_ZONE);
  const [rotationSpeed, setRotationSpeed] = useState(INITIAL_ROTATION_SPEED);
  const [currentMultiplier, setCurrentMultiplier] = useState(1.0);
  const [streak, setStreak] = useState(0);
  const [showNearMiss, setShowNearMiss] = useState(false);
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [showFailFlash, setShowFailFlash] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [multiplierHistory, setMultiplierHistory] = useState<number[]>([]);
  const [lastWinAmount, setLastWinAmount] = useState(0);
  const [balancePulse, setBalancePulse] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [successRound, setSuccessRound] = useState(0);
  const [goldenParticles, setGoldenParticles] = useState<{id:number;x:number;y:number;vx:number;vy:number;size:number;color:string}[]>([]);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const indicatorRef = useRef(0);
  const speedRef = useRef(INITIAL_ROTATION_SPEED);
  const safeZoneStartRef = useRef(0);
  const safeZoneAngleRef = useRef(INITIAL_SAFE_ZONE);
  const gameStateRef = useRef<GameState>("idle");
  const betLockedRef = useRef(0);
  const multiplierRef = useRef(1.0);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const mountedRef = useRef(true);
  const streakRef = useRef(0);
  const autoPlayRef = useRef(false);
  const whooshPlayedRef = useRef(false);
  const particleIdRef = useRef(0);

  const addTimeout = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timeoutsRef.current.push(t);
    return t;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      timeoutsRef.current.forEach(clearTimeout);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { autoPlayRef.current = autoPlay; }, [autoPlay]);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isRotatedMobile = useMemo(() => Math.min(vw, vh) < 500, [vw, vh]);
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

  const autoUnmute = useCallback(() => {
    if (useAudio.getState().isMuted) {
      useAudio.getState().toggleMute();
    }
  }, []);

  const spawnGoldenParticles = useCallback(() => {
    const count = 25;
    const ps = Array.from({ length: count }).map(() => ({
      id: ++particleIdRef.current,
      x: 50 + (Math.random() - 0.5) * 20,
      y: 40 + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 4,
      vy: -(1 + Math.random() * 3),
      size: 3 + Math.random() * 5,
      color: Math.random() > 0.5 ? "#ffd700" : Math.random() > 0.5 ? "#ff8c00" : "#fff",
    }));
    setGoldenParticles(ps);
    addTimeout(() => setGoldenParticles([]), 2000);
  }, [addTimeout]);

  const startRound = useCallback(() => {
    if (betAmount > balance || betAmount <= 0) return;
    autoUnmute();
    useSlots.setState(s => ({ balance: s.balance - betAmount }));
    betLockedRef.current = betAmount;

    const szStart = Math.random() * 360;
    safeZoneStartRef.current = szStart;
    safeZoneAngleRef.current = INITIAL_SAFE_ZONE;
    speedRef.current = INITIAL_ROTATION_SPEED;
    multiplierRef.current = 1.0;
    indicatorRef.current = (szStart + 180) % 360;

    setSafeZoneStart(szStart);
    setSafeZoneAngle(INITIAL_SAFE_ZONE);
    setRotationSpeed(INITIAL_ROTATION_SPEED);
    setCurrentMultiplier(1.0);
    setIndicatorAngle(indicatorRef.current);
    setSuccessRound(0);
    setShowNearMiss(false);
    setShowWinFlash(false);
    setShowFailFlash(false);
    setLastWinAmount(0);
    setGoldenParticles([]);

    setGameState("spinning");
    playReelSpin();

    lastTimeRef.current = 0;
    whooshPlayedRef.current = false;

    const animate = (timestamp: number) => {
      if (!mountedRef.current) return;
      const gs = gameStateRef.current;
      if (gs !== "spinning" && gs !== "waiting_hit") return;

      if (lastTimeRef.current === 0) lastTimeRef.current = timestamp;
      const dt = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      const newAngle = (indicatorRef.current + speedRef.current * dt) % 360;
      indicatorRef.current = newAngle;
      setIndicatorAngle(newAngle);

      const insideSZ = isInsideSafeZone(newAngle, safeZoneStartRef.current, safeZoneAngleRef.current);
      if (insideSZ && !whooshPlayedRef.current) {
        playWhoosh();
        whooshPlayedRef.current = true;
      } else if (!insideSZ) {
        whooshPlayedRef.current = false;
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
  }, [betAmount, balance, autoUnmute, playReelSpin, playWhoosh]);

  const handleHit = useCallback(() => {
    const gs = gameStateRef.current;
    if (gs !== "spinning" && gs !== "waiting_hit") return;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const angle = indicatorRef.current;
    const szStart = safeZoneStartRef.current;
    const szAngle = safeZoneAngleRef.current;
    const inside = isInsideSafeZone(angle, szStart, szAngle);

    if (inside) {
      playHit();
      const newMult = multiplierRef.current * MULTIPLIER_GROWTH;
      multiplierRef.current = newMult;
      setCurrentMultiplier(newMult);
      setSuccessRound(p => p + 1);

      const newSzAngle = szAngle * SAFE_ZONE_SHRINK;
      const newSpeed = speedRef.current * SPEED_GROWTH;
      const newSzStart = Math.random() * 360;

      safeZoneAngleRef.current = newSzAngle;
      speedRef.current = newSpeed;
      safeZoneStartRef.current = newSzStart;

      setSafeZoneAngle(newSzAngle);
      setRotationSpeed(newSpeed);
      setSafeZoneStart(newSzStart);

      streakRef.current += 1;
      setStreak(streakRef.current);

      setGameState("success");
      setShowWinFlash(true);
      setShaking(true);
      addTimeout(() => setShowWinFlash(false), 600);
      addTimeout(() => setShaking(false), 300);

      if (streakRef.current >= 3) {
        playCoinExplosion();
      }

      addTimeout(() => {
        if (!mountedRef.current) return;
        if (gameStateRef.current !== "success") return;
        setGameState("spinning");
        lastTimeRef.current = 0;
        whooshPlayedRef.current = false;

        indicatorRef.current = (newSzStart + 180) % 360;
        setIndicatorAngle(indicatorRef.current);

        const animate2 = (timestamp: number) => {
          if (!mountedRef.current) return;
          const gs2 = gameStateRef.current;
          if (gs2 !== "spinning" && gs2 !== "waiting_hit") return;

          if (lastTimeRef.current === 0) lastTimeRef.current = timestamp;
          const dt = (timestamp - lastTimeRef.current) / 1000;
          lastTimeRef.current = timestamp;

          const na = (indicatorRef.current + speedRef.current * dt) % 360;
          indicatorRef.current = na;
          setIndicatorAngle(na);

          const insideSZ = isInsideSafeZone(na, safeZoneStartRef.current, safeZoneAngleRef.current);
          if (insideSZ && !whooshPlayedRef.current) {
            playWhoosh();
            whooshPlayedRef.current = true;
          } else if (!insideSZ) {
            whooshPlayedRef.current = false;
          }

          rafRef.current = requestAnimationFrame(animate2);
        };
        rafRef.current = requestAnimationFrame(animate2);
      }, 800);
    } else {
      playImpact();
      setGameState("failure");
      setShowFailFlash(true);
      setShaking(true);

      streakRef.current = 0;
      setStreak(0);

      const nm = isNearMiss(angle, szStart, szAngle);
      if (nm) {
        setShowNearMiss(true);
        addTimeout(() => setShowNearMiss(false), 1500);
      }

      addTimeout(() => setShowFailFlash(false), 1000);
      addTimeout(() => setShaking(false), 400);
      addTimeout(() => {
        if (!mountedRef.current) return;
        setGameState("idle");
        if (autoPlayRef.current) {
          addTimeout(() => {
            if (!mountedRef.current) return;
            const bal = useSlots.getState().balance;
            if (bal >= betLockedRef.current && betLockedRef.current > 0) {
              startRound();
            }
          }, 1000);
        }
      }, 1500);
    }
  }, [playHit, playImpact, playWhoosh, playCoinExplosion, addTimeout, startRound]);

  const handleCashOut = useCallback(() => {
    const gs = gameStateRef.current;
    if (gs !== "spinning" && gs !== "waiting_hit" && gs !== "success") return;
    if (multiplierRef.current < 1.0) return;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const winAmount = betLockedRef.current * multiplierRef.current;
    useSlots.setState(s => ({ balance: s.balance + winAmount, lastWin: winAmount }));
    setLastWinAmount(winAmount);
    setMultiplierHistory(prev => [multiplierRef.current, ...prev].slice(0, 10));

    if (multiplierRef.current >= 5) {
      playBigWin();
      playCoinExplosion();
    } else {
      playSuccess();
      playWin();
    }

    setGameState("cashed_out");
    setBalancePulse(true);
    spawnGoldenParticles();
    addTimeout(() => setBalancePulse(false), 800);
    addTimeout(() => {
      if (!mountedRef.current) return;
      setGameState("idle");
      if (autoPlayRef.current) {
        addTimeout(() => {
          if (!mountedRef.current) return;
          const bal = useSlots.getState().balance;
          if (bal >= betLockedRef.current && betLockedRef.current > 0) {
            startRound();
          }
        }, 1500);
      }
    }, 2500);
  }, [playSuccess, playWin, playBigWin, playCoinExplosion, addTimeout, spawnGoldenParticles, startRound]);

  const handleBetChange = useCallback((newBet: number) => {
    const clamped = Math.max(1, Math.min(500, Math.min(newBet, balance)));
    setBetAmount(clamped);
    playBetChange();
  }, [balance, playBetChange]);

  const isActive = gameState === "spinning" || gameState === "waiting_hit";
  const canStart = gameState === "idle" || gameState === "cashed_out" || gameState === "failure";
  const canHit = isActive;
  const canCashOut = (isActive || gameState === "success") && currentMultiplier >= 1.0;
  const riskLevel = Math.min(1, successRound / 10);
  const intensityColor = `rgba(${Math.floor(100 + riskLevel * 155)}, ${Math.floor(40 - riskLevel * 30)}, ${Math.floor(180 - riskLevel * 100)}, ${0.15 + riskLevel * 0.15})`;

  const reactorSize = isRotatedMobile
    ? `min(50vw, 45vh)`
    : `min(70vw, 70vh, 400px)`;

  const szStartRad = safeZoneStart * DEG_TO_RAD;
  const szEndRad = (safeZoneStart + safeZoneAngle) * DEG_TO_RAD;

  const safeZonePath = useMemo(() => {
    const r = 46;
    const cx = 50, cy = 50;
    const x1 = cx + r * Math.cos(szStartRad - Math.PI / 2);
    const y1 = cy + r * Math.sin(szStartRad - Math.PI / 2);
    const x2 = cx + r * Math.cos(szEndRad - Math.PI / 2);
    const y2 = cy + r * Math.sin(szEndRad - Math.PI / 2);
    const largeArc = safeZoneAngle > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  }, [szStartRad, szEndRad, safeZoneAngle]);

  const streakText = streak >= 5 ? "🔥🔥 ON FIRE!" : streak >= 3 ? "🔥 HOT STREAK!" : streak >= 2 ? `🔥 x${streak}` : null;

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "linear-gradient(135deg, #050520, #0a0a35, #15082e)",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
      transform: shaking ? `translate(${(Math.random()-0.5)*6}px, ${(Math.random()-0.5)*6}px) translateZ(0)` : "translateZ(0)",
      willChange: "transform",
    }}>
      <style>{`
        @keyframes crPulseCore {
          0%, 100% { transform: scale(1); opacity: 0.7; }
          50% { transform: scale(1.08); opacity: 1; }
        }
        @keyframes crFloat {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: var(--p-opacity, 0.4); }
          90% { opacity: var(--p-opacity, 0.4); }
          100% { transform: translateY(-100vh) translateX(var(--drift, 0px)); opacity: 0; }
        }
        @keyframes crMultPop {
          0% { transform: scale(0.5); opacity: 0; }
          50% { transform: scale(1.3); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes crGlowBurst {
          0% { box-shadow: 0 0 20px rgba(255,215,0,0.8), 0 0 40px rgba(255,215,0,0.4); }
          100% { box-shadow: 0 0 5px rgba(255,215,0,0.2), 0 0 10px rgba(255,215,0,0.1); }
        }
        @keyframes crStreakPulse {
          0%, 100% { text-shadow: 0 0 8px rgba(255,69,0,0.6); }
          50% { text-shadow: 0 0 16px rgba(255,69,0,1), 0 0 30px rgba(255,165,0,0.6); }
        }
        @keyframes crBalancePulse {
          0% { transform: scale(1); }
          30% { transform: scale(1.12); }
          100% { transform: scale(1); }
        }
        @keyframes crNearMiss {
          0% { opacity: 0; transform: scale(0.5) translateX(-50%); }
          20% { opacity: 1; transform: scale(1.2) translateX(-50%); }
          80% { opacity: 1; transform: scale(1) translateX(-50%); }
          100% { opacity: 0; transform: scale(0.8) translateX(-50%); }
        }
        @keyframes crGoldenFloat {
          0% { opacity: 1; }
          100% { opacity: 0; transform: translate(calc(var(--vx) * 60px), calc(var(--vy) * 60px)); }
        }
        @keyframes crRingRotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes crHeartbeat {
          0%, 100% { transform: scale(1); }
          15% { transform: scale(1.03); }
          30% { transform: scale(1); }
          45% { transform: scale(1.02); }
          60% { transform: scale(1); }
        }
        @keyframes crButtonPulse {
          0%, 100% { box-shadow: 0 0 15px rgba(255,215,0,0.4); }
          50% { box-shadow: 0 0 30px rgba(255,215,0,0.8), 0 0 60px rgba(255,215,0,0.3); }
        }
      `}</style>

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
          animation: `crFloat ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none",
          zIndex: 1,
          ["--drift" as any]: `${p.driftX}px`,
          ["--p-opacity" as any]: p.opacity,
        }} />
      ))}

      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(ellipse at 50% 30%, ${intensityColor} 0%, transparent 60%)`,
        pointerEvents: "none", zIndex: 1,
        transition: "background 0.5s ease",
      }} />

      {showWinFlash && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 50, pointerEvents: "none",
          background: "radial-gradient(circle, rgba(255,215,0,0.3) 0%, transparent 70%)",
          animation: "crGlowBurst 0.6s ease-out forwards",
        }} />
      )}

      {showFailFlash && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 50, pointerEvents: "none",
          background: "radial-gradient(circle, rgba(231,76,60,0.35) 0%, rgba(231,76,60,0.1) 50%, transparent 70%)",
        }} />
      )}

      {showNearMiss && (
        <div style={{
          position: "absolute", top: "30%", left: "50%", zIndex: 55, pointerEvents: "none",
          color: "#ff6b6b", fontSize: isRotatedMobile ? "1.2rem" : "1.8rem",
          fontWeight: 900, letterSpacing: "2px",
          textShadow: "0 0 20px rgba(255,107,107,0.8), 0 0 40px rgba(255,107,107,0.4)",
          animation: "crNearMiss 1.5s ease-out forwards",
        }}>
          ALMOST!
        </div>
      )}

      {goldenParticles.map(p => (
        <div key={p.id} style={{
          position: "absolute",
          left: `${p.x}%`, top: `${p.y}%`,
          width: `${p.size}px`, height: `${p.size}px`,
          borderRadius: "50%",
          background: p.color,
          boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
          pointerEvents: "none", zIndex: 60,
          ["--vx" as any]: p.vx, ["--vy" as any]: p.vy,
          animation: "crGoldenFloat 2s ease-out forwards",
        }} />
      ))}

      <div style={{
        position: "relative", zIndex: 10, height: "100%",
        display: "flex", flexDirection: "column",
        padding: isRotatedMobile ? "6px 10px" : isMobile ? "10px 14px" : "16px 24px",
      }}>
        {/* Top Bar */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          marginBottom: isRotatedMobile ? "4px" : "10px", flexShrink: 0, gap: "8px",
        }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: "10px", color: "#fff",
            padding: isMobile ? "10px 18px" : "8px 16px",
            fontSize: isMobile ? "1rem" : "0.875rem",
            cursor: "pointer", display: "flex", alignItems: "center", gap: "8px",
            minHeight: "44px", minWidth: "44px", transition: "box-shadow 0.2s",
          }}>
            <span style={{ fontSize: isMobile ? "1.375rem" : "1.125rem", lineHeight: 1 }}>&#8592;</span>
            <span style={{ fontWeight: 600 }}>Lobby</span>
          </button>

          <div style={{
            fontSize: isRotatedMobile ? "0.75rem" : isMobile ? "0.9rem" : "1.1rem",
            fontWeight: 900, color: "#ffd700",
            textShadow: "0 0 10px rgba(255,215,0,0.4)",
            letterSpacing: "1px", textAlign: "center", flex: 1,
          }}>
            COLOR RUSH REACTOR
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {streakText && (
              <div style={{
                background: streak >= 5
                  ? "linear-gradient(135deg, rgba(255,69,0,0.4), rgba(255,165,0,0.3))"
                  : "linear-gradient(135deg, rgba(255,165,0,0.3), rgba(255,215,0,0.2))",
                border: `1px solid ${streak >= 5 ? "rgba(255,69,0,0.6)" : "rgba(255,165,0,0.5)"}`,
                borderRadius: "16px", padding: "4px 12px",
                fontSize: isRotatedMobile ? "0.7rem" : "0.8rem",
                fontWeight: 900,
                color: streak >= 5 ? "#ff4500" : "#ffa500",
                animation: streak >= 3 ? "crStreakPulse 0.8s ease-in-out infinite alternate" : "none",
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
              display: "flex", alignItems: "center", gap: "6px",
              animation: balancePulse ? "crBalancePulse 0.6s ease-out" : "none",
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
            </div>
            <button onClick={toggleMute} style={{
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "10px", color: "#fff", padding: "8px",
              cursor: "pointer", fontSize: "1.2rem",
              minHeight: "44px", minWidth: "44px",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {isMuted ? "🔇" : "🔊"}
            </button>
          </div>
        </div>

        {/* Multiplier History */}
        {multiplierHistory.length > 0 && (
          <div style={{
            display: "flex", gap: "6px", flexWrap: "nowrap", overflowX: "auto",
            marginBottom: isRotatedMobile ? "4px" : "8px", flexShrink: 0,
            scrollbarWidth: "none", padding: "2px 0",
          }}>
            {multiplierHistory.slice(0, isRotatedMobile ? 6 : 10).map((m, i) => (
              <div key={i} style={{
                padding: isRotatedMobile ? "4px 10px" : "5px 12px",
                borderRadius: "14px",
                fontSize: isRotatedMobile ? "0.7rem" : "0.75rem",
                fontWeight: "bold",
                background: m >= 3
                  ? "linear-gradient(135deg, rgba(255,215,0,0.3), rgba(255,165,0,0.15))"
                  : "linear-gradient(135deg, rgba(46,204,113,0.3), rgba(46,204,113,0.15))",
                color: m >= 3 ? "#ffd700" : "#2ecc71",
                border: `1px solid ${m >= 3 ? "rgba(255,215,0,0.4)" : "rgba(46,204,113,0.4)"}`,
                whiteSpace: "nowrap", flexShrink: 0,
              }}>
                {m.toFixed(2)}x
              </div>
            ))}
          </div>
        )}

        {/* Main Content */}
        <div style={{
          flex: 1, display: "flex",
          flexDirection: isRotatedMobile ? "row" : "column",
          alignItems: "center", justifyContent: "center",
          gap: isRotatedMobile ? "10px" : "14px",
          minHeight: 0,
          contain: "layout style paint",
        }}>
          {/* Reactor */}
          <div style={{
            position: "relative",
            width: reactorSize, height: reactorSize,
            flexShrink: 0,
            animation: isActive ? "crHeartbeat 1.5s ease-in-out infinite" : "none",
          }}>
            {/* Outer ring with conic gradient */}
            <div style={{
              position: "absolute", inset: 0, borderRadius: "50%",
              background: "conic-gradient(from 0deg, #ff0080, #ff8c00, #ffd700, #00ff88, #00bfff, #8a2be2, #ff0080)",
              opacity: isActive ? 0.8 : 0.4,
              animation: isActive ? "crRingRotate 3s linear infinite" : "none",
              transition: "opacity 0.3s",
              willChange: "transform",
            }} />

            {/* Inner dark circle */}
            <div style={{
              position: "absolute", inset: "6%", borderRadius: "50%",
              background: "linear-gradient(135deg, #0a0a25, #15082e, #0a0a25)",
              border: "2px solid rgba(138,43,226,0.3)",
              boxShadow: "inset 0 0 30px rgba(0,0,0,0.5), 0 0 20px rgba(138,43,226,0.2)",
            }} />

            {/* Safe Zone Arc */}
            <svg viewBox="0 0 100 100" style={{
              position: "absolute", inset: "3%", width: "94%", height: "94%",
              pointerEvents: "none",
            }}>
              <path
                d={safeZonePath}
                fill={isActive ? "rgba(46,204,113,0.3)" : "rgba(46,204,113,0.15)"}
                stroke={isActive ? "rgba(46,204,113,0.8)" : "rgba(46,204,113,0.3)"}
                strokeWidth="0.5"
              />
            </svg>

            {/* Indicator line */}
            <div style={{
              position: "absolute",
              top: "50%", left: "50%",
              width: "2px", height: "44%",
              transformOrigin: "bottom center",
              transform: `translate(-50%, -100%) rotate(${indicatorAngle}deg)`,
              background: "linear-gradient(to top, transparent 0%, #ffd700 30%, #fff 80%, #fff 100%)",
              boxShadow: "0 0 8px rgba(255,215,0,0.8), 0 0 20px rgba(255,215,0,0.4)",
              borderRadius: "2px",
              willChange: "transform",
              zIndex: 5,
            }}>
              <div style={{
                position: "absolute", top: "-4px", left: "-4px",
                width: "10px", height: "10px", borderRadius: "50%",
                background: "#ffd700",
                boxShadow: "0 0 12px #ffd700, 0 0 24px rgba(255,215,0,0.5)",
              }} />
            </div>

            {/* Core glow */}
            <div style={{
              position: "absolute",
              top: "50%", left: "50%",
              width: "30%", height: "30%",
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(138,43,226,0.6) 0%, rgba(100,0,200,0.3) 40%, transparent 70%)",
              animation: "crPulseCore 2s ease-in-out infinite",
              boxShadow: isActive
                ? "0 0 30px rgba(138,43,226,0.6), 0 0 60px rgba(138,43,226,0.3)"
                : "0 0 15px rgba(138,43,226,0.3)",
              transition: "box-shadow 0.3s",
            }} />

            {/* Center multiplier display */}
            <div style={{
              position: "absolute",
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              textAlign: "center", zIndex: 10,
            }}>
              <div key={currentMultiplier} style={{
                fontSize: isRotatedMobile ? "clamp(1rem, 4vw, 1.5rem)" : "clamp(1.5rem, 5vw, 2.5rem)",
                fontWeight: 900,
                color: currentMultiplier >= 5 ? "#ff4500" : currentMultiplier >= 3 ? "#ffd700" : "#fff",
                textShadow: currentMultiplier >= 3
                  ? "0 0 20px rgba(255,215,0,0.8), 0 0 40px rgba(255,215,0,0.4)"
                  : "0 0 10px rgba(255,255,255,0.3)",
                animation: currentMultiplier > 1 ? "crMultPop 0.4s ease-out" : "none",
              }}>
                {currentMultiplier.toFixed(2)}x
              </div>
              <div style={{
                fontSize: isRotatedMobile ? "0.5rem" : "0.65rem",
                color: "rgba(255,255,255,0.5)",
                marginTop: "2px",
                letterSpacing: "1px",
              }}>
                {gameState === "idle" ? "PLACE BET" :
                 gameState === "spinning" || gameState === "waiting_hit" ? "TAP HIT!" :
                 gameState === "success" ? "HIT!" :
                 gameState === "failure" ? "MISS!" :
                 gameState === "cashed_out" ? `+$${lastWinAmount.toFixed(2)}` : ""}
              </div>
            </div>

            {/* Safe zone angle labels */}
            {isActive && (
              <div style={{
                position: "absolute", bottom: "-20px", left: "50%",
                transform: "translateX(-50%)",
                fontSize: isRotatedMobile ? "0.55rem" : "0.65rem",
                color: "rgba(255,255,255,0.4)",
                whiteSpace: "nowrap",
              }}>
                Zone: {safeZoneAngle.toFixed(1)}°
              </div>
            )}
          </div>

          {/* Controls Panel */}
          <div style={{
            ...(isRotatedMobile ? {
              width: "40%", minWidth: "180px",
              display: "flex", flexDirection: "column" as const, gap: "6px",
            } : {
              width: "100%", maxWidth: "500px",
              display: "flex", flexDirection: "column" as const, gap: isMobile ? "8px" : "10px",
            }),
            flexShrink: 0,
          }}>
            {/* Risk Meter */}
            <div style={{
              background: "rgba(0,0,0,0.25)",
              borderRadius: "8px", padding: isRotatedMobile ? "6px" : "8px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                marginBottom: "4px",
              }}>
                <span style={{ fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", color: "rgba(255,255,255,0.5)" }}>
                  RISK LEVEL
                </span>
                <span style={{
                  fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", fontWeight: 700,
                  color: riskLevel > 0.7 ? "#ff4500" : riskLevel > 0.4 ? "#ffd700" : "#2ecc71",
                }}>
                  {riskLevel > 0.7 ? "EXTREME" : riskLevel > 0.4 ? "HIGH" : riskLevel > 0.1 ? "MEDIUM" : "LOW"}
                </span>
              </div>
              <div style={{
                height: "6px", borderRadius: "3px",
                background: "rgba(255,255,255,0.1)",
                overflow: "hidden",
              }}>
                <div style={{
                  height: "100%", borderRadius: "3px",
                  width: `${riskLevel * 100}%`,
                  background: riskLevel > 0.7
                    ? "linear-gradient(90deg, #ff4500, #ff0000)"
                    : riskLevel > 0.4
                    ? "linear-gradient(90deg, #ffd700, #ff8c00)"
                    : "linear-gradient(90deg, #2ecc71, #27ae60)",
                  transition: "width 0.3s ease, background 0.3s ease",
                }} />
              </div>
            </div>

            {/* Bet Controls */}
            <div style={{
              background: "rgba(0,0,0,0.25)",
              borderRadius: "8px", padding: isRotatedMobile ? "8px" : "12px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <div style={{
                fontSize: isRotatedMobile ? "0.6rem" : "0.7rem",
                color: "rgba(255,255,255,0.5)", marginBottom: "6px",
                textTransform: "uppercase", letterSpacing: "1px",
              }}>
                Bet Amount
              </div>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                <button onClick={() => handleBetChange(Math.max(1, betAmount / 2))}
                  disabled={isActive || gameState === "success"}
                  style={{
                    flex: "0 0 auto", padding: isRotatedMobile ? "6px 10px" : "8px 14px",
                    borderRadius: "8px", border: "1px solid rgba(138,43,226,0.3)",
                    background: "rgba(138,43,226,0.2)", color: "#fff",
                    cursor: isActive ? "not-allowed" : "pointer",
                    fontWeight: 700, fontSize: isRotatedMobile ? "0.7rem" : "0.85rem",
                    minHeight: "44px", minWidth: "44px",
                    opacity: isActive ? 0.5 : 1,
                }}>½</button>
                <div style={{
                  flex: 1, textAlign: "center",
                  fontSize: isRotatedMobile ? "1rem" : "1.2rem",
                  fontWeight: 800, color: "#ffd700",
                }}>
                  ${betAmount.toFixed(0)}
                </div>
                <button onClick={() => handleBetChange(Math.min(500, betAmount * 2))}
                  disabled={isActive || gameState === "success"}
                  style={{
                    flex: "0 0 auto", padding: isRotatedMobile ? "6px 10px" : "8px 14px",
                    borderRadius: "8px", border: "1px solid rgba(138,43,226,0.3)",
                    background: "rgba(138,43,226,0.2)", color: "#fff",
                    cursor: isActive ? "not-allowed" : "pointer",
                    fontWeight: 700, fontSize: isRotatedMobile ? "0.7rem" : "0.85rem",
                    minHeight: "44px", minWidth: "44px",
                    opacity: isActive ? 0.5 : 1,
                }}>2x</button>
              </div>
              <div style={{ display: "flex", gap: "4px", marginTop: "6px", flexWrap: "wrap" }}>
                {[1, 5, 10, 25, 50, 100].map(val => (
                  <button key={val} onClick={() => handleBetChange(val)}
                    disabled={isActive || gameState === "success"}
                    style={{
                      flex: 1, padding: isRotatedMobile ? "4px 2px" : "6px 4px",
                      borderRadius: "6px",
                      border: betAmount === val ? "1px solid rgba(255,215,0,0.6)" : "1px solid rgba(138,43,226,0.2)",
                      background: betAmount === val ? "rgba(255,215,0,0.2)" : "rgba(138,43,226,0.1)",
                      color: betAmount === val ? "#ffd700" : "rgba(255,255,255,0.6)",
                      cursor: isActive ? "not-allowed" : "pointer",
                      fontWeight: 700, fontSize: isRotatedMobile ? "0.55rem" : "0.7rem",
                      minHeight: "32px",
                      opacity: isActive ? 0.5 : 1,
                      transition: "all 0.15s",
                    }}>
                    ${val}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: "8px" }}>
              {!isActive && gameState !== "success" ? (
                <button onClick={startRound}
                  disabled={betAmount > balance || betAmount <= 0 || (gameState !== "idle" && gameState !== "cashed_out" && gameState !== "failure")}
                  style={{
                    flex: 1, padding: isRotatedMobile ? "12px" : "16px",
                    borderRadius: "12px", border: "none",
                    background: betAmount > balance
                      ? "rgba(100,100,100,0.3)"
                      : "linear-gradient(135deg, #ffd700, #ff8c00)",
                    color: betAmount > balance ? "rgba(255,255,255,0.3)" : "#000",
                    cursor: betAmount > balance ? "not-allowed" : "pointer",
                    fontWeight: 900, fontSize: isRotatedMobile ? "0.9rem" : "1.1rem",
                    minHeight: "50px",
                    boxShadow: betAmount <= balance ? "0 4px 20px rgba(255,215,0,0.4)" : "none",
                    transition: "all 0.15s",
                    letterSpacing: "1px",
                  }}>
                  START
                </button>
              ) : (
                <>
                  <button onClick={handleHit}
                    disabled={!canHit}
                    style={{
                      flex: 1, padding: isRotatedMobile ? "12px" : "16px",
                      borderRadius: "12px", border: "none",
                      background: canHit
                        ? "linear-gradient(135deg, #2ecc71, #27ae60)"
                        : "rgba(100,100,100,0.3)",
                      color: canHit ? "#fff" : "rgba(255,255,255,0.3)",
                      cursor: canHit ? "pointer" : "not-allowed",
                      fontWeight: 900, fontSize: isRotatedMobile ? "0.9rem" : "1.1rem",
                      minHeight: "50px",
                      boxShadow: canHit ? "0 4px 20px rgba(46,204,113,0.4)" : "none",
                      animation: canHit ? "crButtonPulse 1s ease-in-out infinite" : "none",
                      transition: "all 0.15s",
                      letterSpacing: "1px",
                    }}>
                    HIT!
                  </button>
                  <button onClick={handleCashOut}
                    disabled={!canCashOut}
                    style={{
                      flex: 1, padding: isRotatedMobile ? "12px" : "16px",
                      borderRadius: "12px", border: "none",
                      background: canCashOut
                        ? "linear-gradient(135deg, #ffd700, #ff8c00)"
                        : "rgba(100,100,100,0.3)",
                      color: canCashOut ? "#000" : "rgba(255,255,255,0.3)",
                      cursor: canCashOut ? "pointer" : "not-allowed",
                      fontWeight: 900, fontSize: isRotatedMobile ? "0.75rem" : "0.9rem",
                      minHeight: "50px",
                      boxShadow: canCashOut ? "0 4px 20px rgba(255,215,0,0.4)" : "none",
                      transition: "all 0.15s",
                    }}>
                    CASH OUT
                    {canCashOut && (
                      <div style={{ fontSize: isRotatedMobile ? "0.55rem" : "0.7rem", marginTop: "2px", fontWeight: 700 }}>
                        ${(betLockedRef.current * currentMultiplier).toFixed(2)}
                      </div>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Auto-play toggle */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              background: "rgba(0,0,0,0.2)", borderRadius: "8px",
              padding: isRotatedMobile ? "6px 10px" : "8px 12px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <span style={{
                fontSize: isRotatedMobile ? "0.6rem" : "0.75rem",
                color: "rgba(255,255,255,0.5)",
              }}>Auto-Play</span>
              <button onClick={() => { setAutoPlay(!autoPlay); playBetChange(); }}
                style={{
                  width: "44px", height: "24px", borderRadius: "12px",
                  border: "none", cursor: "pointer",
                  background: autoPlay
                    ? "linear-gradient(90deg, #8a2be2, #6a1b9a)"
                    : "rgba(255,255,255,0.15)",
                  position: "relative", transition: "background 0.2s",
                }}>
                <div style={{
                  width: "18px", height: "18px", borderRadius: "50%",
                  background: "#fff", position: "absolute",
                  top: "3px", left: autoPlay ? "23px" : "3px",
                  transition: "left 0.2s",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                }} />
              </button>
            </div>

            {/* Potential Win Display */}
            {gameState === "cashed_out" && lastWinAmount > 0 && (
              <div style={{
                textAlign: "center",
                background: "linear-gradient(135deg, rgba(255,215,0,0.15), rgba(255,165,0,0.1))",
                border: "1px solid rgba(255,215,0,0.3)",
                borderRadius: "12px", padding: isRotatedMobile ? "8px" : "12px",
              }}>
                <div style={{
                  fontSize: isRotatedMobile ? "0.6rem" : "0.7rem",
                  color: "rgba(255,255,255,0.5)", marginBottom: "4px",
                }}>
                  YOU WON
                </div>
                <div style={{
                  fontSize: isRotatedMobile ? "1.2rem" : "1.6rem",
                  fontWeight: 900, color: "#ffd700",
                  textShadow: "0 0 15px rgba(255,215,0,0.6)",
                }}>
                  ${lastWinAmount.toFixed(2)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}