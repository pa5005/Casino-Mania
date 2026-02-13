import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type GameState = "idle" | "spinning" | "success" | "failure" | "cashed_out" | "waiting";

const DEG_TO_RAD = Math.PI / 180;
const CX = 150;
const CY = 150;
const TRACK_OUTER = 115;
const TRACK_INNER = 100;
const TRACK_MID = 107.5;
const NEAR_MISS_DEG = 8;
const SEGMENT_COLORS = [
  "#e74c3c", "#e67e22", "#f1c40f", "#2ecc71",
  "#1abc9c", "#3498db", "#9b59b6", "#e91e63",
  "#ff5722", "#00bcd4", "#8bc34a", "#ffc107",
];

interface DisplayedProps {
  safeAngleDisplay: number;
  spinSpeedDisplay: number;
  safeZoneStart: number;
}

interface TapResult {
  outcome: "win" | "loss";
  payout: number;
  cumulativeMultiplier: number;
  stage: number;
  displayedProps?: DisplayedProps;
  nearMiss: boolean;
  animDirective: string;
}

function angleDiff(a: number, b: number): number {
  let diff = ((a - b) % 360 + 540) % 360 - 180;
  return Math.abs(diff);
}

function isInsideSafeZone(indicator: number, szStart: number, szAngle: number): boolean {
  const norm = ((indicator - szStart) % 360 + 360) % 360;
  return norm <= szAngle;
}

function polarToXY(angleDeg: number, r: number): [number, number] {
  const rad = (angleDeg - 90) * DEG_TO_RAD;
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
}

function arcPath(startDeg: number, endDeg: number, outerR: number, innerR: number): string {
  const s1 = polarToXY(startDeg, outerR);
  const e1 = polarToXY(endDeg, outerR);
  const s2 = polarToXY(endDeg, innerR);
  const e2 = polarToXY(startDeg, innerR);
  const sweep = endDeg - startDeg;
  const large = sweep > 180 ? 1 : 0;
  return `M ${s1[0]} ${s1[1]} A ${outerR} ${outerR} 0 ${large} 1 ${e1[0]} ${e1[1]} L ${s2[0]} ${s2[1]} A ${innerR} ${innerR} 0 ${large} 0 ${e2[0]} ${e2[1]} Z`;
}

async function apiCall<T>(url: string, body: object): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: "Server error" }));
    throw new Error(data.message || `HTTP ${res.status}`);
  }
  return res.json();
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
  const [safeZoneAngle, setSafeZoneAngle] = useState(65);
  const [currentMultiplier, setCurrentMultiplier] = useState(1.0);
  const [streak, setStreak] = useState(0);
  const [showNearMiss, setShowNearMiss] = useState(false);
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [showFailFlash, setShowFailFlash] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [multiplierHistory, setMultiplierHistory] = useState<number[]>([]);
  const [lastWinAmount, setLastWinAmount] = useState(0);
  const [lostAmount, setLostAmount] = useState(0);
  const [showLost, setShowLost] = useState(false);
  const [balancePulse, setBalancePulse] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [successRound, setSuccessRound] = useState(0);
  const [trailPositions, setTrailPositions] = useState<number[]>([]);
  const [indicatorInSafe, setIndicatorInSafe] = useState(false);
  const [multBounce, setMultBounce] = useState(false);
  const [currentStage, setCurrentStage] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const indicatorRef = useRef(0);
  const speedRef = useRef(200);
  const safeZoneStartRef = useRef(0);
  const safeZoneAngleRef = useRef(65);
  const gameStateRef = useRef<GameState>("idle");
  const betLockedRef = useRef(0);
  const multiplierRef = useRef(1.0);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const mountedRef = useRef(true);
  const streakRef = useRef(0);
  const autoPlayRef = useRef(false);
  const whooshPlayedRef = useRef(false);
  const trailRef = useRef<number[]>([]);
  const roundIdRef = useRef<string | null>(null);
  const tappingRef = useRef(false);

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

  const bgParticles = useMemo(() => Array.from({ length: 15 }).map((_, i) => ({
    left: Math.random() * 100,
    size: 3 + Math.random() * 5,
    duration: 12 + Math.random() * 14,
    delay: Math.random() * 10,
    driftX: -25 + Math.random() * 50,
    color: ["#ffd700", "#ff69b4", "#8a2be2", "#4a9eff", "#ff6b6b"][i % 5],
    opacity: 0.25 + Math.random() * 0.4,
  })), []);

  const segmentPaths = useMemo(() => {
    return Array.from({ length: 12 }).map((_, i) => {
      const start = i * 30;
      const end = start + 30;
      return arcPath(start, end, 135, 120);
    });
  }, []);

  const trackPath = useMemo(() => {
    return arcPath(0, 359.99, TRACK_OUTER, TRACK_INNER);
  }, []);

  const autoUnmute = useCallback(() => {
    if (useAudio.getState().isMuted) {
      useAudio.getState().toggleMute();
    }
  }, []);

  const startAnimation = useCallback((speed: number) => {
    lastTimeRef.current = 0;
    whooshPlayedRef.current = false;
    trailRef.current = [];

    const animate = (timestamp: number) => {
      if (!mountedRef.current) return;
      const gs = gameStateRef.current;
      if (gs !== "spinning") return;

      if (lastTimeRef.current === 0) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;

      const speedVariance = 1 + (Math.random() - 0.5) * 0.05;
      const newAngle = (indicatorRef.current + speed * speedVariance * dt) % 360;
      indicatorRef.current = newAngle;

      trailRef.current = [newAngle, ...trailRef.current.slice(0, 4)];
      setTrailPositions([...trailRef.current]);
      setIndicatorAngle(newAngle);

      const inSafe = isInsideSafeZone(newAngle, safeZoneStartRef.current, safeZoneAngleRef.current);
      setIndicatorInSafe(inSafe);

      if (inSafe && !whooshPlayedRef.current) {
        playWhoosh();
        whooshPlayedRef.current = true;
      } else if (!inSafe) {
        whooshPlayedRef.current = false;
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
  }, [playWhoosh]);

  const startRound = useCallback(async () => {
    if (betAmount > balance || betAmount <= 0) return;
    autoUnmute();

    useSlots.setState(s => ({ balance: s.balance - betAmount }));
    betLockedRef.current = betAmount;

    try {
      const result = await apiCall<{
        roundId: string;
        displayedProps: DisplayedProps;
      }>("/api/reactor/start", { bet: betAmount });

      if (!mountedRef.current) return;

      roundIdRef.current = result.roundId;
      const dp = result.displayedProps;

      safeZoneStartRef.current = dp.safeZoneStart;
      safeZoneAngleRef.current = dp.safeAngleDisplay;
      speedRef.current = dp.spinSpeedDisplay;
      multiplierRef.current = 1.0;
      indicatorRef.current = (dp.safeZoneStart + 180) % 360;
      trailRef.current = [];
      tappingRef.current = false;

      setSafeZoneStart(dp.safeZoneStart);
      setSafeZoneAngle(dp.safeAngleDisplay);
      setCurrentMultiplier(1.0);
      setCurrentStage(0);
      setIndicatorAngle(indicatorRef.current);
      setSuccessRound(0);
      setShowNearMiss(false);
      setShowWinFlash(false);
      setShowFailFlash(false);
      setLastWinAmount(0);
      setLostAmount(0);
      setShowLost(false);
      setTrailPositions([]);
      setIndicatorInSafe(false);
      setMultBounce(false);

      setGameState("spinning");
      playReelSpin();

      startAnimation(dp.spinSpeedDisplay);
    } catch {
      useSlots.setState(s => ({ balance: s.balance + betAmount }));
    }
  }, [betAmount, balance, autoUnmute, playReelSpin, startAnimation]);

  const handleHit = useCallback(async () => {
    const gs = gameStateRef.current;
    if (gs !== "spinning") return;
    if (tappingRef.current) return;
    if (!roundIdRef.current) return;

    tappingRef.current = true;
    const clientAngle = indicatorRef.current;

    setGameState("waiting");
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    try {
      const fakeDelay = 100 + Math.random() * 250;
      const [result] = await Promise.all([
        apiCall<TapResult>("/api/reactor/tap", {
          roundId: roundIdRef.current,
          clientAngle,
        }),
        new Promise(resolve => setTimeout(resolve, fakeDelay)),
      ]);

      if (!mountedRef.current) return;

      if (result.outcome === "win") {
        playHit();
        multiplierRef.current = result.cumulativeMultiplier;
        setCurrentMultiplier(result.cumulativeMultiplier);
        setCurrentStage(result.stage);
        setSuccessRound(result.stage);

        if (result.displayedProps) {
          const dp = result.displayedProps;
          safeZoneStartRef.current = dp.safeZoneStart;
          safeZoneAngleRef.current = dp.safeAngleDisplay;
          speedRef.current = dp.spinSpeedDisplay;
          setSafeZoneStart(dp.safeZoneStart);
          setSafeZoneAngle(dp.safeAngleDisplay);
        }

        streakRef.current += 1;
        setStreak(streakRef.current);

        setGameState("success");
        setShowWinFlash(true);
        setMultBounce(true);
        addTimeout(() => setShowWinFlash(false), 600);
        addTimeout(() => setMultBounce(false), 500);

        if (streakRef.current >= 3) playCoinExplosion();

        addTimeout(() => {
          if (!mountedRef.current) return;
          if (gameStateRef.current !== "success") return;
          tappingRef.current = false;
          setGameState("spinning");

          const szStart = safeZoneStartRef.current;
          indicatorRef.current = (szStart + 180) % 360;
          setIndicatorAngle(indicatorRef.current);
          setTrailPositions([]);

          startAnimation(speedRef.current);
        }, 800);
      } else {
        playImpact();
        setGameState("failure");
        setShowFailFlash(true);
        setShaking(true);

        if (multiplierRef.current > 1) {
          const wouldHaveWon = betLockedRef.current * multiplierRef.current;
          setLostAmount(wouldHaveWon);
          setShowLost(true);
          addTimeout(() => setShowLost(false), 2500);
        }

        streakRef.current = 0;
        setStreak(0);

        if (result.nearMiss) {
          setShowNearMiss(true);
          addTimeout(() => setShowNearMiss(false), 1500);
        }

        addTimeout(() => setShowFailFlash(false), 1000);
        addTimeout(() => setShaking(false), 400);
        addTimeout(() => {
          if (!mountedRef.current) return;
          tappingRef.current = false;
          roundIdRef.current = null;
          setGameState("idle");
          if (autoPlayRef.current) {
            addTimeout(() => {
              if (!mountedRef.current) return;
              const bal = useSlots.getState().balance;
              if (bal >= betLockedRef.current && betLockedRef.current > 0) startRound();
            }, 1000);
          }
        }, 1500);
      }
    } catch {
      tappingRef.current = false;
      setGameState("spinning");
      startAnimation(speedRef.current);
    }
  }, [playHit, playImpact, playCoinExplosion, addTimeout, startRound, startAnimation]);

  const handleCashOut = useCallback(async () => {
    const gs = gameStateRef.current;
    if (gs !== "spinning" && gs !== "success") return;
    if (!roundIdRef.current) return;
    if (currentStage === 0) return;

    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }

    try {
      const result = await apiCall<{ payout: number; multiplier: number }>(
        "/api/reactor/cashout",
        { roundId: roundIdRef.current }
      );

      if (!mountedRef.current) return;

      const winAmount = result.payout;
      useSlots.setState(s => ({ balance: s.balance + winAmount, lastWin: winAmount }));
      setLastWinAmount(winAmount);
      setMultiplierHistory(prev => [result.multiplier, ...prev].slice(0, 10));

      if (result.multiplier >= 5) { playBigWin(); playCoinExplosion(); }
      else { playSuccess(); playWin(); }

      setGameState("cashed_out");
      setBalancePulse(true);
      roundIdRef.current = null;
      tappingRef.current = false;
      addTimeout(() => setBalancePulse(false), 800);
      addTimeout(() => {
        if (!mountedRef.current) return;
        setGameState("idle");
        if (autoPlayRef.current) {
          addTimeout(() => {
            if (!mountedRef.current) return;
            const bal = useSlots.getState().balance;
            if (bal >= betLockedRef.current && betLockedRef.current > 0) startRound();
          }, 1500);
        }
      }, 2500);
    } catch {
      setGameState("spinning");
      startAnimation(speedRef.current);
    }
  }, [playSuccess, playWin, playBigWin, playCoinExplosion, addTimeout, startRound, startAnimation, currentStage]);

  const handleBetChange = useCallback((newBet: number) => {
    const clamped = Math.max(1, Math.min(500, Math.min(newBet, balance)));
    setBetAmount(clamped);
    playBetChange();
  }, [balance, playBetChange]);

  const isActive = gameState === "spinning";
  const isWaiting = gameState === "waiting";
  const canStart = gameState === "idle" || gameState === "cashed_out" || gameState === "failure";
  const canHit = isActive && !tappingRef.current;
  const canCashOut = (isActive || gameState === "success") && currentStage > 0;
  const riskLevel = Math.min(1, successRound / 8);
  const streakText = streak >= 5 ? "🔥🔥 ON FIRE!" : streak >= 3 ? "🔥 HOT STREAK!" : streak >= 2 ? `🔥 x${streak}` : null;
  const cashOutAmount = betLockedRef.current * currentMultiplier;

  const safeZoneSvgPath = useMemo(() => {
    return arcPath(safeZoneStart, safeZoneStart + safeZoneAngle, TRACK_OUTER, TRACK_INNER);
  }, [safeZoneStart, safeZoneAngle]);

  const riskColor = riskLevel < 0.25 ? "#2ecc71" : riskLevel < 0.5 ? "#f1c40f" : riskLevel < 0.75 ? "#ff8c00" : "#e74c3c";

  const reactorSize = isRotatedMobile ? "min(42vw, 42vh)" : isMobile ? "min(65vw, 50vh)" : "min(55vw, 55vh, 400px)";

  const panelStyle: React.CSSProperties = {
    background: "rgba(10, 5, 30, 0.6)",
    backdropFilter: "blur(16px)",
    border: "1px solid rgba(138,43,226,0.25)",
    borderRadius: "14px",
    padding: isRotatedMobile ? "6px 8px" : "10px 14px",
  };

  return (
    <div style={{
      width: "100%", height: "100%", position: "relative", overflow: "hidden",
      background: "linear-gradient(135deg, #050520 0%, #0a0a35 40%, #15082e 70%, #080825 100%)",
      fontFamily: "'Inter', sans-serif",
      display: "flex", flexDirection: "column",
      transform: shaking ? `translate(${(Math.random()-0.5)*8}px, ${(Math.random()-0.5)*8}px) translateZ(0)` : "translateZ(0)",
      willChange: shaking ? "transform" : "auto",
      contain: "layout style paint",
    }}>
      <style>{`
        @keyframes crPulseCore { 0%,100%{transform:scale(0.92);opacity:0.7} 50%{transform:scale(1.08);opacity:1} }
        @keyframes crPulseCoreFast { 0%,100%{transform:scale(0.88);opacity:0.8} 50%{transform:scale(1.12);opacity:1} }
        @keyframes crFloat { 0%{transform:translateY(0) translateX(0);opacity:0} 10%{opacity:var(--po,0.3)} 90%{opacity:var(--po,0.3)} 100%{transform:translateY(-100vh) translateX(var(--dx,0px));opacity:0} }
        @keyframes crRingRotate { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes crHeartbeat { 0%,100%{transform:scale(1)} 15%{transform:scale(1.025)} 30%{transform:scale(1)} 45%{transform:scale(1.015)} 60%{transform:scale(1)} }
        @keyframes crGlowPulse { 0%,100%{filter:drop-shadow(0 0 6px rgba(46,204,113,0.5))} 50%{filter:drop-shadow(0 0 16px rgba(46,204,113,1))} }
        @keyframes crMultBounce { 0%{transform:scale(0.7)} 50%{transform:scale(1.3)} 70%{transform:scale(0.95)} 100%{transform:scale(1)} }
        @keyframes crNearMiss { 0%{opacity:0;transform:scale(0.5) translateX(-50%)} 20%{opacity:1;transform:scale(1.2) translateX(-50%)} 80%{opacity:1;transform:scale(1) translateX(-50%)} 100%{opacity:0;transform:scale(0.8) translateX(-50%)} }
        @keyframes crBalPulse { 0%{transform:scale(1)} 30%{transform:scale(1.12)} 100%{transform:scale(1)} }
        @keyframes crStreakPulse { 0%,100%{text-shadow:0 0 8px rgba(255,69,0,0.6)} 50%{text-shadow:0 0 16px rgba(255,69,0,1),0 0 30px rgba(255,165,0,0.6)} }
        @keyframes crBtnPulse { 0%,100%{box-shadow:0 0 15px rgba(255,215,0,0.4)} 50%{box-shadow:0 0 30px rgba(255,215,0,0.8),0 0 60px rgba(255,215,0,0.3)} }
        @keyframes crWinFlash { 0%{box-shadow:0 0 30px rgba(255,215,0,0.8),0 0 60px rgba(255,215,0,0.4)} 100%{box-shadow:0 0 5px rgba(255,215,0,0.1)} }
        @keyframes crCashCelebrate { 0%{stroke:#ffd700;stroke-width:4} 50%{stroke:#fff;stroke-width:6} 100%{stroke:#ffd700;stroke-width:4} }
        @keyframes crLostFade { 0%{opacity:0;transform:translateY(0)} 20%{opacity:1} 80%{opacity:1} 100%{opacity:0;transform:translateY(-20px)} }
        @keyframes crWaitPulse { 0%,100%{opacity:0.6} 50%{opacity:1} }
      `}</style>

      {bgParticles.map((p, i) => (
        <div key={i} style={{
          position: "absolute", left: `${p.left}%`, bottom: "-5%",
          width: `${p.size}px`, height: `${p.size}px`, borderRadius: "50%",
          background: p.color, boxShadow: `0 0 ${p.size*2}px ${p.color}`,
          opacity: 0, animation: `crFloat ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none", zIndex: 1,
          ["--dx" as any]: `${p.driftX}px`, ["--po" as any]: p.opacity,
        }} />
      ))}

      {showWinFlash && <div style={{
        position: "absolute", inset: 0, zIndex: 50, pointerEvents: "none",
        background: "radial-gradient(circle, rgba(255,215,0,0.35) 0%, transparent 70%)",
        animation: "crWinFlash 0.6s ease-out forwards",
      }} />}

      {showFailFlash && <div style={{
        position: "absolute", inset: 0, zIndex: 50, pointerEvents: "none",
        background: "radial-gradient(circle, rgba(231,76,60,0.35) 0%, rgba(231,76,60,0.1) 50%, transparent 70%)",
      }} />}

      {showNearMiss && <div style={{
        position: "absolute", top: "28%", left: "50%", zIndex: 55, pointerEvents: "none",
        color: "#ff6b6b", fontSize: isRotatedMobile ? "1.2rem" : "2rem",
        fontWeight: 900, letterSpacing: "3px",
        textShadow: "0 0 20px rgba(255,107,107,0.8), 0 0 40px rgba(255,107,107,0.4)",
        animation: "crNearMiss 1.5s ease-out forwards",
      }}>ALMOST!</div>}

      {showLost && <div style={{
        position: "absolute", top: "35%", left: "50%", transform: "translateX(-50%)", zIndex: 55,
        pointerEvents: "none", color: "#e74c3c", fontSize: isRotatedMobile ? "0.9rem" : "1.3rem",
        fontWeight: 800, textShadow: "0 0 12px rgba(231,76,60,0.6)",
        animation: "crLostFade 2.5s ease-out forwards",
      }}>Lost ${lostAmount.toFixed(2)}</div>}

      <div style={{
        position: "relative", zIndex: 10, height: "100%",
        display: "flex", flexDirection: "column",
        padding: isRotatedMobile ? "4px 8px" : isMobile ? "8px 12px" : "12px 20px",
      }}>
        {/* Top Bar */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          marginBottom: isRotatedMobile ? "2px" : "8px", flexShrink: 0, gap: "6px",
        }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: "10px", color: "#fff",
            padding: isMobile ? "8px 14px" : "8px 16px",
            fontSize: isMobile ? "0.9rem" : "0.875rem",
            cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
            minHeight: "40px", minWidth: "40px",
          }}>
            <span style={{ fontSize: "1.1rem", lineHeight: 1 }}>&#8592;</span>
            {!isRotatedMobile && <span style={{ fontWeight: 600 }}>Lobby</span>}
          </button>

          <div style={{
            fontSize: isRotatedMobile ? "0.7rem" : isMobile ? "0.85rem" : "1.05rem",
            fontWeight: 900, color: "#ffd700",
            textShadow: "0 0 10px rgba(255,215,0,0.4)", letterSpacing: "1px",
            textAlign: "center", flex: 1,
          }}>COLOR RUSH REACTOR</div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {streakText && <div style={{
              background: streak >= 5 ? "linear-gradient(135deg, rgba(255,69,0,0.4), rgba(255,165,0,0.3))" : "linear-gradient(135deg, rgba(255,165,0,0.3), rgba(255,215,0,0.2))",
              border: `1px solid ${streak >= 5 ? "rgba(255,69,0,0.6)" : "rgba(255,165,0,0.5)"}`,
              borderRadius: "16px", padding: "3px 10px",
              fontSize: isRotatedMobile ? "0.65rem" : "0.75rem", fontWeight: 900,
              color: streak >= 5 ? "#ff4500" : "#ffa500",
              animation: streak >= 3 ? "crStreakPulse 0.8s ease-in-out infinite alternate" : "none",
              whiteSpace: "nowrap",
            }}>{streakText}</div>}
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
              border: "1px solid rgba(255,215,0,0.4)", borderRadius: "20px",
              padding: isRotatedMobile ? "3px 10px" : "5px 14px",
              display: "flex", alignItems: "center", gap: "5px",
              animation: balancePulse ? "crBalPulse 0.6s ease-out" : "none",
              minHeight: "40px",
            }}>
              <span style={{ fontSize: isRotatedMobile ? "0.75rem" : "0.9rem" }}>💰</span>
              <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "0.75rem" : "0.9rem", fontWeight: "bold" }}>
                ${balance.toFixed(2)}
              </span>
            </div>
            <button onClick={toggleMute} style={{
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "10px", color: "#fff", padding: "6px", cursor: "pointer",
              fontSize: "1.1rem", minHeight: "40px", minWidth: "40px",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>{isMuted ? "🔇" : "🔊"}</button>
          </div>
        </div>

        {/* Multiplier History */}
        {multiplierHistory.length > 0 && (
          <div style={{
            display: "flex", gap: "4px", flexWrap: "nowrap", overflowX: "auto",
            marginBottom: isRotatedMobile ? "2px" : "6px", flexShrink: 0,
            scrollbarWidth: "none", padding: "2px 0", justifyContent: "center",
          }}>
            {multiplierHistory.slice(0, isRotatedMobile ? 6 : 10).map((m, i) => (
              <div key={i} style={{
                padding: "3px 8px", borderRadius: "12px",
                fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", fontWeight: "bold",
                background: m >= 5 ? "linear-gradient(135deg, rgba(255,215,0,0.4), rgba(255,140,0,0.25))"
                  : m >= 2 ? "linear-gradient(135deg, rgba(46,204,113,0.35), rgba(46,204,113,0.15))"
                  : "linear-gradient(135deg, rgba(138,43,226,0.3), rgba(138,43,226,0.15))",
                color: m >= 5 ? "#ffd700" : m >= 2 ? "#2ecc71" : "#b39ddb",
                border: `1px solid ${m >= 5 ? "rgba(255,215,0,0.5)" : m >= 2 ? "rgba(46,204,113,0.4)" : "rgba(138,43,226,0.3)"}`,
                whiteSpace: "nowrap", flexShrink: 0,
              }}>{m.toFixed(2)}x</div>
            ))}
          </div>
        )}

        {/* Main Content */}
        <div style={{
          flex: 1, display: "flex",
          flexDirection: isRotatedMobile ? "row" : "column",
          gap: isRotatedMobile ? "8px" : "8px",
          minHeight: 0, alignItems: "center", justifyContent: "center",
        }}>
          {/* REACTOR */}
          <div style={{
            width: isRotatedMobile ? "45%" : "100%",
            display: "flex", justifyContent: "center", alignItems: "center",
            flexShrink: 0,
            animation: (isActive || isWaiting) ? "crHeartbeat 1.2s ease-in-out infinite" : "none",
          }}>
            <div style={{
              width: reactorSize, height: reactorSize,
              position: "relative", maxWidth: "400px", maxHeight: "400px",
            }}>
              {/* Layer 1: Outer glow ring */}
              <div style={{
                position: "absolute", inset: "-4%",
                borderRadius: "50%",
                background: "conic-gradient(from 0deg, #e74c3c, #e67e22, #f1c40f, #2ecc71, #3498db, #9b59b6, #e91e63, #e74c3c)",
                filter: "blur(8px)",
                opacity: (isActive || isWaiting) ? 0.7 : 0.35,
                animation: "crRingRotate 4s linear infinite",
                transition: "opacity 0.5s",
              }} />

              {/* SVG Reactor */}
              <svg viewBox="0 0 300 300" style={{
                width: "100%", height: "100%", position: "relative", zIndex: 2,
              }}>
                <defs>
                  <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#9b59b6" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#6a1b9a" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#1a0533" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="coreGradActive" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ce93d8" stopOpacity="1" />
                    <stop offset="40%" stopColor="#9b59b6" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#4a148c" stopOpacity="0" />
                  </radialGradient>
                  <filter id="safeGlow">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                  <filter id="indicatorGlow">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                </defs>

                {/* Layer 2: Segment ring */}
                {segmentPaths.map((d, i) => (
                  <path key={i} d={d} fill={SEGMENT_COLORS[i]} fillOpacity={0.3}
                    stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
                ))}

                {/* Layer 3: Track ring */}
                <path d={trackPath} fill="rgba(10,5,25,0.8)"
                  stroke="rgba(138,43,226,0.3)" strokeWidth="1" />

                {/* Layer 4: Safe zone */}
                <path d={safeZoneSvgPath}
                  fill={indicatorInSafe ? "rgba(46,204,113,0.6)" : showFailFlash ? "rgba(231,76,60,0.4)" : "rgba(46,204,113,0.3)"}
                  stroke={indicatorInSafe ? "#2ecc71" : "#27ae60"}
                  strokeWidth={indicatorInSafe ? "2" : "1"}
                  filter={indicatorInSafe ? "url(#safeGlow)" : undefined}
                  style={{
                    transition: "fill 0.15s, stroke-width 0.15s",
                    animation: gameState === "cashed_out" ? "crCashCelebrate 0.5s ease-in-out 3" : undefined,
                  }}
                />

                {/* Layer 5: Indicator trail */}
                {trailPositions.slice(1).map((a, i) => {
                  const pos = polarToXY(a, TRACK_MID);
                  const opacities = [0.5, 0.25, 0.12, 0.05];
                  const sizes = [5, 4, 3, 2];
                  return (
                    <circle key={`trail-${i}`} cx={pos[0]} cy={pos[1]}
                      r={sizes[i] || 2} fill="#ffd700"
                      fillOpacity={opacities[i] || 0.05} />
                  );
                })}

                {/* Layer 5: Indicator orb */}
                {(() => {
                  const pos = polarToXY(indicatorAngle, TRACK_MID);
                  return (
                    <circle cx={pos[0]} cy={pos[1]} r={6}
                      fill="#fff" stroke="#ffd700" strokeWidth="2"
                      filter="url(#indicatorGlow)"
                      style={{ willChange: "transform" }}
                    />
                  );
                })()}

                {/* Layer 6: Inner ornamental ring */}
                <circle cx={CX} cy={CY} r={95} fill="none"
                  stroke="rgba(138,43,226,0.25)" strokeWidth="1" />
                {Array.from({ length: 12 }).map((_, i) => {
                  const a = i * 30;
                  const p1 = polarToXY(a, 92);
                  const p2 = polarToXY(a, 98);
                  return <line key={`tick-${i}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]}
                    stroke="rgba(255,255,255,0.2)" strokeWidth="1" />;
                })}
                {[0, 90, 180, 270].map(a => {
                  const p = polarToXY(a, 95);
                  return <polygon key={`dia-${a}`}
                    points={`${p[0]},${p[1]-3} ${p[0]+2},${p[1]} ${p[0]},${p[1]+3} ${p[0]-2},${p[1]}`}
                    fill="rgba(255,215,0,0.4)" />;
                })}

                {/* Layer 7: Core */}
                <circle cx={CX} cy={CY} r={70}
                  fill={(isActive || isWaiting) ? "url(#coreGradActive)" : "url(#coreGrad)"}
                  style={{
                    animation: (isActive || isWaiting) ? "crPulseCoreFast 0.8s ease-in-out infinite" : "crPulseCore 2s ease-in-out infinite",
                    transformOrigin: "150px 150px",
                  }}
                />

                {/* Center text */}
                <text x={CX} y={CY - 4} textAnchor="middle" dominantBaseline="central"
                  fill={gameState === "failure" ? "#e74c3c" : gameState === "cashed_out" ? "#ffd700" : "#fff"}
                  fontSize={currentMultiplier >= 10 ? "28" : "32"} fontWeight="900"
                  style={{
                    textShadow: "0 0 10px rgba(255,215,0,0.5)",
                    animation: multBounce ? "crMultBounce 0.5s ease-out" : isWaiting ? "crWaitPulse 0.6s ease-in-out infinite" : "none",
                    transformOrigin: "150px 146px",
                  }}
                >{currentMultiplier.toFixed(2)}x</text>
                <text x={CX} y={CY + 22} textAnchor="middle" dominantBaseline="central"
                  fill="rgba(255,255,255,0.6)" fontSize="11" fontWeight="600">
                  {gameState === "idle" ? "PLACE BET" : gameState === "spinning" ? "HIT NOW!" :
                   gameState === "waiting" ? "..." :
                   gameState === "success" ? "NEXT ROUND..." : gameState === "failure" ? "MISSED" :
                   gameState === "cashed_out" ? `WON $${lastWinAmount.toFixed(2)}` : ""}
                </text>
              </svg>
            </div>
          </div>

          {/* Controls */}
          <div style={{
            width: isRotatedMobile ? "55%" : "100%",
            display: "flex", flexDirection: "column", gap: isRotatedMobile ? "5px" : "8px",
            maxWidth: isRotatedMobile ? undefined : "500px",
            alignSelf: isRotatedMobile ? "stretch" : "center",
          }}>
            {/* Risk Meter */}
            <div style={{ ...panelStyle, padding: isRotatedMobile ? "4px 8px" : "8px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", fontWeight: 600 }}>RISK LEVEL</span>
                <span style={{ color: riskColor, fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", fontWeight: 800 }}>
                  {riskLevel < 0.25 ? "LOW" : riskLevel < 0.5 ? "MEDIUM" : riskLevel < 0.75 ? "HIGH" : "EXTREME"}
                </span>
              </div>
              <div style={{
                height: isRotatedMobile ? "6px" : "8px", borderRadius: "4px",
                background: "rgba(255,255,255,0.08)", overflow: "hidden",
              }}>
                <div style={{
                  height: "100%", borderRadius: "4px",
                  width: `${riskLevel * 100}%`,
                  background: `linear-gradient(90deg, #2ecc71, ${riskColor})`,
                  boxShadow: `0 0 8px ${riskColor}60`,
                  transition: "width 0.5s ease, background 0.5s ease",
                }} />
              </div>
            </div>

            {/* Stage Indicator */}
            {(isActive || isWaiting || gameState === "success") && currentStage > 0 && (
              <div style={{ ...panelStyle, padding: isRotatedMobile ? "4px 8px" : "6px 14px", textAlign: "center" }}>
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", fontWeight: 600 }}>STAGE </span>
                <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "0.75rem" : "0.85rem", fontWeight: 900 }}>{currentStage}</span>
                <span style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "0.55rem" : "0.65rem", marginLeft: "8px" }}>
                  Next: {currentMultiplier.toFixed(2)}x
                </span>
              </div>
            )}

            {/* Bet Controls */}
            <div style={panelStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
                <button onClick={() => handleBetChange(Math.max(1, Math.floor(betAmount / 2)))}
                  disabled={isActive || isWaiting} style={{
                  background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "8px", color: "#fff", padding: "6px 10px", cursor: (isActive || isWaiting) ? "not-allowed" : "pointer",
                  fontSize: isRotatedMobile ? "0.65rem" : "0.75rem", fontWeight: 700,
                  opacity: (isActive || isWaiting) ? 0.4 : 1, minHeight: "36px",
                }}>½</button>
                <div style={{
                  flex: 1, textAlign: "center", color: "#ffd700",
                  fontSize: isRotatedMobile ? "0.9rem" : "1.1rem", fontWeight: 900,
                  textShadow: "0 0 8px rgba(255,215,0,0.3)",
                }}>${betAmount.toFixed(2)}</div>
                <button onClick={() => handleBetChange(Math.min(500, betAmount * 2))}
                  disabled={isActive || isWaiting} style={{
                  background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "8px", color: "#fff", padding: "6px 10px", cursor: (isActive || isWaiting) ? "not-allowed" : "pointer",
                  fontSize: isRotatedMobile ? "0.65rem" : "0.75rem", fontWeight: 700,
                  opacity: (isActive || isWaiting) ? 0.4 : 1, minHeight: "36px",
                }}>2x</button>
              </div>
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", justifyContent: "center" }}>
                {[1, 5, 10, 25, 50, 100].map(v => (
                  <button key={v} onClick={() => handleBetChange(v)} disabled={isActive || isWaiting || v > balance}
                    style={{
                      background: betAmount === v ? "linear-gradient(135deg, #8a2be2, #6a1b9a)" : "rgba(255,255,255,0.06)",
                      border: `1px solid ${betAmount === v ? "rgba(138,43,226,0.6)" : "rgba(255,255,255,0.1)"}`,
                      borderRadius: "8px", color: betAmount === v ? "#fff" : "rgba(255,255,255,0.6)",
                      padding: isRotatedMobile ? "4px 8px" : "5px 10px",
                      cursor: (isActive || isWaiting || v > balance) ? "not-allowed" : "pointer",
                      fontSize: isRotatedMobile ? "0.6rem" : "0.7rem", fontWeight: 700,
                      opacity: (isActive || isWaiting || v > balance) ? 0.35 : 1,
                      minHeight: "30px", transition: "all 0.15s",
                    }}>${v}</button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: "6px" }}>
              {canStart && !isActive && !isWaiting && (
                <button onClick={startRound}
                  disabled={betAmount > balance || betAmount <= 0}
                  style={{
                    flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                    borderRadius: "10px", border: "none", cursor: "pointer",
                    background: betAmount > balance ? "rgba(100,100,100,0.3)" : "linear-gradient(135deg, #ffd700, #ff8c00)",
                    color: betAmount > balance ? "rgba(255,255,255,0.4)" : "#1a0533",
                    fontSize: isRotatedMobile ? "0.85rem" : "1rem", fontWeight: 900,
                    letterSpacing: "1px",
                    boxShadow: betAmount > balance ? "none" : "0 4px 20px rgba(255,215,0,0.4)",
                    animation: betAmount <= balance ? "crBtnPulse 2s ease-in-out infinite" : "none",
                    minHeight: "48px", transition: "all 0.15s",
                  }}>START ROUND</button>
              )}
              {(isActive || isWaiting) && (
                <>
                  <button onClick={handleHit} disabled={isWaiting} style={{
                    flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                    borderRadius: "10px", border: "none", cursor: isWaiting ? "wait" : "pointer",
                    background: isWaiting ? "linear-gradient(135deg, #1a6b3a, #155d30)" : "linear-gradient(135deg, #2ecc71, #27ae60)",
                    color: "#fff", fontSize: isRotatedMobile ? "0.85rem" : "1rem",
                    fontWeight: 900, letterSpacing: "1px",
                    boxShadow: "0 4px 20px rgba(46,204,113,0.4)",
                    minHeight: "48px", opacity: isWaiting ? 0.7 : 1,
                  }}>{isWaiting ? "..." : "HIT!"}</button>
                  {canCashOut && (
                    <button onClick={handleCashOut} disabled={isWaiting} style={{
                      flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                      borderRadius: "10px", border: "none", cursor: isWaiting ? "wait" : "pointer",
                      background: "linear-gradient(135deg, #ffd700, #ff8c00)",
                      color: "#1a0533", fontSize: isRotatedMobile ? "0.75rem" : "0.85rem",
                      fontWeight: 900, letterSpacing: "0.5px",
                      boxShadow: "0 4px 20px rgba(255,215,0,0.4)",
                      minHeight: "48px", display: "flex", flexDirection: "column",
                      alignItems: "center", justifyContent: "center", lineHeight: 1.2,
                      opacity: isWaiting ? 0.7 : 1,
                    }}>
                      <span>CASH OUT</span>
                      <span style={{ fontSize: isRotatedMobile ? "0.65rem" : "0.75rem" }}>${cashOutAmount.toFixed(2)}</span>
                    </button>
                  )}
                </>
              )}
              {gameState === "success" && (
                <>
                  <button onClick={handleCashOut} style={{
                    flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                    borderRadius: "10px", border: "none", cursor: "pointer",
                    background: "linear-gradient(135deg, #ffd700, #ff8c00)",
                    color: "#1a0533", fontSize: isRotatedMobile ? "0.75rem" : "0.85rem",
                    fontWeight: 900, minHeight: "48px",
                    boxShadow: "0 4px 20px rgba(255,215,0,0.4)",
                    display: "flex", flexDirection: "column", alignItems: "center",
                    justifyContent: "center", lineHeight: 1.2,
                    animation: "crBtnPulse 1s ease-in-out infinite",
                  }}>
                    <span>CASH OUT</span>
                    <span style={{ fontSize: isRotatedMobile ? "0.65rem" : "0.75rem" }}>${cashOutAmount.toFixed(2)}</span>
                  </button>
                </>
              )}
              {gameState === "cashed_out" && (
                <div style={{
                  flex: 1, padding: "14px", borderRadius: "10px",
                  background: "linear-gradient(135deg, rgba(255,215,0,0.15), rgba(255,140,0,0.1))",
                  border: "1px solid rgba(255,215,0,0.4)",
                  color: "#ffd700", fontSize: isRotatedMobile ? "0.85rem" : "1rem",
                  fontWeight: 900, textAlign: "center",
                  textShadow: "0 0 12px rgba(255,215,0,0.5)",
                  minHeight: "48px", display: "flex", alignItems: "center", justifyContent: "center",
                }}>WON ${lastWinAmount.toFixed(2)}!</div>
              )}
              {gameState === "failure" && (
                <div style={{
                  flex: 1, padding: "14px", borderRadius: "10px",
                  background: "linear-gradient(135deg, rgba(231,76,60,0.15), rgba(192,57,43,0.1))",
                  border: "1px solid rgba(231,76,60,0.3)",
                  color: "#e74c3c", fontSize: isRotatedMobile ? "0.85rem" : "1rem",
                  fontWeight: 900, textAlign: "center", minHeight: "48px",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>MISSED!</div>
              )}
            </div>

            {/* Auto-play toggle */}
            <div style={{
              ...panelStyle, display: "flex", justifyContent: "space-between",
              alignItems: "center", padding: isRotatedMobile ? "4px 8px" : "8px 14px",
            }}>
              <span style={{ color: "rgba(255,255,255,0.7)", fontSize: isRotatedMobile ? "0.65rem" : "0.75rem", fontWeight: 600 }}>AUTO-PLAY</span>
              <div onClick={() => setAutoPlay(!autoPlay)} style={{
                width: isRotatedMobile ? "36px" : "44px", height: isRotatedMobile ? "20px" : "24px",
                borderRadius: "12px", cursor: "pointer", position: "relative",
                background: autoPlay ? "linear-gradient(135deg, #8a2be2, #6a1b9a)" : "rgba(255,255,255,0.1)",
                border: `1px solid ${autoPlay ? "rgba(138,43,226,0.5)" : "rgba(255,255,255,0.15)"}`,
                transition: "all 0.3s ease",
              }}>
                <div style={{
                  position: "absolute", top: "2px",
                  left: autoPlay ? (isRotatedMobile ? "18px" : "22px") : "2px",
                  width: isRotatedMobile ? "14px" : "18px",
                  height: isRotatedMobile ? "14px" : "18px",
                  borderRadius: "50%",
                  background: autoPlay ? "#ffd700" : "rgba(255,255,255,0.4)",
                  transition: "all 0.3s ease",
                  boxShadow: autoPlay ? "0 0 8px rgba(255,215,0,0.5)" : "none",
                }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
