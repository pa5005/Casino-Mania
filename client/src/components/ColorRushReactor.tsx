import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type GameState = "idle" | "spinning" | "success" | "failure" | "cashed_out";

const DEG_TO_RAD = Math.PI / 180;
const INITIAL_SAFE_ZONE = 72;
const MIN_SAFE_ZONE = 10;
const INITIAL_SPEED = 420;
const MULTIPLIER_GROWTH = 1.45;
const SAFE_ZONE_SHRINK = 0.78;
const SPEED_GROWTH = 1.18;
const NEAR_MISS_DEG = 12;
const CX = 150;
const CY = 150;
const TRACK_OUTER = 115;
const TRACK_INNER = 100;
const TRACK_MID = 107.5;
const SEGMENT_COLORS = [
  "#e74c3c", "#e67e22", "#f1c40f", "#2ecc71",
  "#1abc9c", "#3498db", "#9b59b6", "#e91e63",
  "#ff5722", "#00bcd4", "#8bc34a", "#ffc107",
];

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

export default function ColorRushReactor({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const totalWin = useSlots(s => s.totalWin);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const {
    playHit, playSuccess, playWin, playBigWin,
    playImpact, playWhoosh, playBetChange,
    playCoinExplosion, playReelSpin,
  } = useAudio();
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);

  const [gameState, setGameState] = useState<GameState>("idle");
  const [indicatorAngle, setIndicatorAngle] = useState(0);
  const [safeZoneStart, setSafeZoneStart] = useState(0);
  const [safeZoneAngle, setSafeZoneAngle] = useState(INITIAL_SAFE_ZONE);
  const [currentMultiplier, setCurrentMultiplier] = useState(1.0);
  const [streak, setStreak] = useState(0);
  const [showNearMiss, setShowNearMiss] = useState(false);
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [showFailFlash, setShowFailFlash] = useState(false);
  const [nearMiss, setNearMiss] = useState(false);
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
  const [shakeOffset, setShakeOffset] = useState({ x: 0, y: 0 });

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const indicatorRef = useRef(0);
  const speedRef = useRef(INITIAL_SPEED);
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
  const roundRef = useRef(0);
  const trailRef = useRef<number[]>([]);
  const phantomShrinkRef = useRef(0);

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

  const generateSafeZoneStart = useCallback((round: number, currentAngle: number) => {
    if (round > 0 && Math.random() < 0.45) {
      const offset = 120 + Math.random() * 100;
      return (currentAngle + offset) % 360;
    }
    return Math.random() * 360;
  }, []);

  const startRound = useCallback(async () => {
    if (gameStateRef.current !== "idle" && gameStateRef.current !== "cashed_out" && gameStateRef.current !== "failure") return;
    const { balance: currentBal, bet: currentBet } = useSlots.getState();
    if (currentBet > currentBal || currentBet <= 0) return;
    const betSuccess = await useSlots.getState().syncBalance(currentBet, "Color Rush Reactor", "bet");
    if (!betSuccess) return;

    gameStateRef.current = "spinning";
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    betLockedRef.current = currentBet;
    streakRef.current = 0;
    setStreak(0);
    hitProcessingRef.current = false;

    const szStart = Math.random() * 360;
    safeZoneStartRef.current = szStart;
    safeZoneAngleRef.current = INITIAL_SAFE_ZONE;
    speedRef.current = INITIAL_SPEED;
    multiplierRef.current = 1.0;
    roundRef.current = 0;
    indicatorRef.current = (szStart + 180) % 360;
    trailRef.current = [];
    phantomShrinkRef.current = Math.random() < 0.15 ? (3 + Math.random() * 2) : 0;

    setSafeZoneStart(szStart);
    setSafeZoneAngle(INITIAL_SAFE_ZONE);
    setCurrentMultiplier(1.0);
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
    lastTimeRef.current = 0;
    whooshPlayedRef.current = false;

    const animate = (timestamp: number) => {
      if (!mountedRef.current) return;
      const gs = gameStateRef.current;
      if (gs !== "spinning") return;

      if (lastTimeRef.current === 0) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;

      const r = roundRef.current;
      const jitter = r > 2 ? 0.18 : r > 0 ? 0.1 : 0;
      const speedVariance = 1 + (Math.random() - 0.5) * jitter;
      const newAngle = (indicatorRef.current + speedRef.current * speedVariance * dt) % 360;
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
  }, [playReelSpin, playWhoosh]);

  const hitProcessingRef = useRef(false);

  const handleHit = useCallback(() => {
    const gs = gameStateRef.current;
    if (gs !== "spinning") return;
    if (hitProcessingRef.current) return;
    hitProcessingRef.current = true;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const angle = indicatorRef.current;
    const szStart = safeZoneStartRef.current;
    const szAngle = safeZoneAngleRef.current;
    const phantom = phantomShrinkRef.current;
    const effectiveSzAngle = Math.max(MIN_SAFE_ZONE, szAngle - phantom);
    const effectiveSzStart = szStart + phantom / 2;
    let inside = isInsideSafeZone(angle, effectiveSzStart, effectiveSzAngle);

    const round = roundRef.current;
    const baseChance = szAngle / 360;
    const rtpTarget = 0.45;
    const roundPenalty = Math.max(0.2, 1 - round * 0.06);
    const effectiveWinRate = Math.max(0.05, baseChance * rtpTarget * roundPenalty);
    if (inside && Math.random() > (effectiveWinRate / baseChance)) {
      inside = false;
    }

    if (!inside && angleDiff(angle, effectiveSzStart + effectiveSzAngle / 2) < NEAR_MISS_DEG * 1.5) {
      setNearMiss(true);
      addTimeout(() => setNearMiss(false), 600);
    }

    if (inside) {
      playHit();
      const nextRound = roundRef.current + 1;
      roundRef.current = nextRound;
      const newMult = multiplierRef.current * MULTIPLIER_GROWTH;
      multiplierRef.current = newMult;
      setCurrentMultiplier(newMult);
      setSuccessRound(nextRound);

      const newSzAngle = Math.max(MIN_SAFE_ZONE, szAngle * SAFE_ZONE_SHRINK);
      const newSpeed = speedRef.current * SPEED_GROWTH;
      const newSzStart = generateSafeZoneStart(nextRound, angle);
      phantomShrinkRef.current = Math.random() < 0.25 ? (4 + Math.random() * 4) : 0;

      safeZoneAngleRef.current = newSzAngle;
      speedRef.current = newSpeed;
      safeZoneStartRef.current = newSzStart;

      setSafeZoneAngle(newSzAngle);
      setSafeZoneStart(newSzStart);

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
        hitProcessingRef.current = false;
        setGameState("spinning");
        lastTimeRef.current = 0;
        whooshPlayedRef.current = false;
        trailRef.current = [];

        indicatorRef.current = (newSzStart + 180) % 360;
        setIndicatorAngle(indicatorRef.current);
        setTrailPositions([]);

        const animate2 = (timestamp: number) => {
          if (!mountedRef.current) return;
          const gs2 = gameStateRef.current;
          if (gs2 !== "spinning") return;

          if (lastTimeRef.current === 0) lastTimeRef.current = timestamp;
          const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
          lastTimeRef.current = timestamp;

          const rr = roundRef.current;
          const jj = rr > 2 ? 0.18 : rr > 0 ? 0.1 : 0;
          const sv = 1 + (Math.random() - 0.5) * jj;
          const na = (indicatorRef.current + speedRef.current * sv * dt) % 360;
          indicatorRef.current = na;
          trailRef.current = [na, ...trailRef.current.slice(0, 4)];
          setTrailPositions([...trailRef.current]);
          setIndicatorAngle(na);

          const inSafe = isInsideSafeZone(na, safeZoneStartRef.current, safeZoneAngleRef.current);
          setIndicatorInSafe(inSafe);
          if (inSafe && !whooshPlayedRef.current) { playWhoosh(); whooshPlayedRef.current = true; }
          else if (!inSafe) { whooshPlayedRef.current = false; }

          rafRef.current = requestAnimationFrame(animate2);
        };
        rafRef.current = requestAnimationFrame(animate2);
      }, 800);
    } else {
      playImpact();
      setGameState("failure");
      setShowFailFlash(true);
      setShaking(true);
      setShakeOffset({ x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 8 });

      const wouldHaveWon = betLockedRef.current * multiplierRef.current;
      if (multiplierRef.current > 1) {
        setLostAmount(wouldHaveWon);
        setShowLost(true);
        addTimeout(() => setShowLost(false), 2500);
      }

      streakRef.current = 0;
      setStreak(0);

      const szEnd = (szStart + szAngle) % 360;
      const distToStart = angleDiff(angle, szStart);
      const distToEnd = angleDiff(angle, szEnd);
      if (Math.min(distToStart, distToEnd) <= NEAR_MISS_DEG) {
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
            const { balance: bal, bet: currentBet } = useSlots.getState();
            if (bal >= currentBet && currentBet > 0) {
              startRound();
            } else {
              setAutoPlay(false);
              autoPlayRef.current = false;
            }
          }, 1000);
        }
      }, 1500);
    }
  }, [playHit, playImpact, playWhoosh, playCoinExplosion, addTimeout, startRound, generateSafeZoneStart]);

  const handleCashOut = useCallback(() => {
    const gs = gameStateRef.current;
    if (gs !== "spinning" && gs !== "success") return;
    if (multiplierRef.current < 1.0) return;
    gameStateRef.current = "cashed_out";

    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }

    const winAmount = Math.round(betLockedRef.current * multiplierRef.current * 100) / 100;
    useSlots.getState().syncBalance(winAmount, "Color Rush Reactor", "win");
    useSlots.getState().addSessionWin(winAmount);
    useSlots.setState({ lastWin: winAmount });
    setLastWinAmount(winAmount);
    setMultiplierHistory(prev => [multiplierRef.current, ...prev].slice(0, 10));

    if (multiplierRef.current >= 5) { playBigWin(); playCoinExplosion(); }
    else { playSuccess(); playWin(); }

    setGameState("cashed_out");
    setBalancePulse(true);
    addTimeout(() => setBalancePulse(false), 800);
    addTimeout(() => {
      if (!mountedRef.current) return;
      setGameState("idle");
      if (autoPlayRef.current) {
        addTimeout(() => {
          if (!mountedRef.current) return;
          const { balance: bal, bet: currentBet } = useSlots.getState();
          if (bal >= currentBet && currentBet > 0) {
            startRound();
          } else {
            setAutoPlay(false);
            autoPlayRef.current = false;
          }
        }, 1500);
      }
    }, 2500);
  }, [playSuccess, playWin, playBigWin, playCoinExplosion, addTimeout, startRound]);



  const isActive = gameState === "spinning";
  const canStart = gameState === "idle" || gameState === "cashed_out" || gameState === "failure";
  const canHit = isActive;
  const canCashOut = (isActive || gameState === "success") && currentMultiplier >= 1.0;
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
      background: "url('/images/color-rush-bg.webp') center 25%/cover no-repeat, linear-gradient(135deg, #050520 0%, #0a0a35 40%, #15082e 70%, #080825 100%)",
      fontFamily: "'Inter', sans-serif",
      display: "flex", flexDirection: "column",
      transform: shaking ? `translate(${shakeOffset.x}px, ${shakeOffset.y}px) translateZ(0)` : "translateZ(0)",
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
      `}</style>

      <div style={{
        position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none",
        background: "radial-gradient(ellipse at 50% 40%, rgba(5,3,20,0.25) 0%, rgba(5,3,20,0.45) 18%, rgba(5,3,20,0.7) 45%, rgba(3,1,15,0.88) 100%)",
      }} />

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

      {(showNearMiss || nearMiss) && <div style={{
        position: "absolute", top: "28%", left: "50%", zIndex: 55, pointerEvents: "none",
        color: "#ff6b6b", fontSize: isRotatedMobile ? "1.2rem" : "2rem",
        fontWeight: 900, letterSpacing: "3px",
        textShadow: "0 0 20px rgba(255,107,107,0.8), 0 0 40px rgba(255,107,107,0.4)",
        animation: "crNearMiss 1.5s ease-out forwards",
      }}>SO CLOSE!</div>}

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
              <span style={{ width: "1px", height: "14px", background: "rgba(255,255,255,0.2)", margin: "0 2px" }}></span>
              <span style={{ fontSize: isRotatedMobile ? "0.75rem" : "0.9rem" }}>🏆</span>
              <span style={{ color: "#2ecc71", fontSize: isRotatedMobile ? "0.75rem" : "0.9rem", fontWeight: "bold" }}>
                ${totalWin.toFixed(2)}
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
            animation: isActive ? "crHeartbeat 1.2s ease-in-out infinite" : "none",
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
                opacity: isActive ? 0.7 : 0.35,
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
                  fill={isActive ? "url(#coreGradActive)" : "url(#coreGrad)"}
                  style={{
                    animation: isActive ? "crPulseCoreFast 0.8s ease-in-out infinite" : "crPulseCore 2s ease-in-out infinite",
                    transformOrigin: "150px 150px",
                  }}
                />

                {/* Center text */}
                <text x={CX} y={CY - 4} textAnchor="middle" dominantBaseline="central"
                  fill={gameState === "failure" ? "#e74c3c" : gameState === "cashed_out" ? "#ffd700" : "#fff"}
                  fontSize={currentMultiplier >= 10 ? "28" : "32"} fontWeight="900"
                  style={{
                    textShadow: "0 0 10px rgba(255,215,0,0.5)",
                    animation: multBounce ? "crMultBounce 0.5s ease-out" : "none",
                    transformOrigin: "150px 146px",
                  }}
                >{currentMultiplier.toFixed(2)}x</text>
                <text x={CX} y={CY + 22} textAnchor="middle" dominantBaseline="central"
                  fill="rgba(255,255,255,0.6)" fontSize="11" fontWeight="600">
                  {gameState === "idle" ? "PLACE BET" : gameState === "spinning" ? "HIT NOW!" :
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

            {/* Bet Controls */}
            <div style={panelStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button onClick={() => { decreaseBet(); playBetChange(); }}
                  disabled={isActive || gameState === "success"} style={{
                  background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "8px", color: "#fff", padding: "6px 14px", cursor: (isActive || gameState === "success") ? "not-allowed" : "pointer",
                  fontSize: isRotatedMobile ? "0.9rem" : "1.1rem", fontWeight: 700,
                  opacity: (isActive || gameState === "success") ? 0.4 : 1, minHeight: "36px",
                }}>−</button>
                <div style={{
                  flex: 1, textAlign: "center", color: "#ffd700",
                  fontSize: isRotatedMobile ? "0.9rem" : "1.1rem", fontWeight: 900,
                  textShadow: "0 0 8px rgba(255,215,0,0.3)",
                }}>${bet.toFixed(2)}</div>
                <button onClick={() => { increaseBet(); playBetChange(); }}
                  disabled={isActive || gameState === "success"} style={{
                  background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "8px", color: "#fff", padding: "6px 14px", cursor: (isActive || gameState === "success") ? "not-allowed" : "pointer",
                  fontSize: isRotatedMobile ? "0.9rem" : "1.1rem", fontWeight: 700,
                  opacity: (isActive || gameState === "success") ? 0.4 : 1, minHeight: "36px",
                }}>+</button>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: "6px" }}>
              {canStart && !isActive && (
                <button onClick={startRound}
                  disabled={bet > balance || bet <= 0}
                  style={{
                    flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                    borderRadius: "10px", border: "none", cursor: "pointer",
                    background: bet > balance ? "rgba(100,100,100,0.3)" : "linear-gradient(135deg, #ffd700, #ff8c00)",
                    color: bet > balance ? "rgba(255,255,255,0.4)" : "#1a0533",
                    fontSize: isRotatedMobile ? "0.85rem" : "1rem", fontWeight: 900,
                    letterSpacing: "1px",
                    boxShadow: bet > balance ? "none" : "0 4px 20px rgba(255,215,0,0.4)",
                    animation: bet <= balance ? "crBtnPulse 2s ease-in-out infinite" : "none",
                    minHeight: "48px", transition: "all 0.15s",
                  }}>START ROUND</button>
              )}
              {isActive && (
                <>
                  <button onClick={handleHit} style={{
                    flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                    borderRadius: "10px", border: "none", cursor: "pointer",
                    background: "linear-gradient(135deg, #2ecc71, #27ae60)",
                    color: "#fff", fontSize: isRotatedMobile ? "0.85rem" : "1rem",
                    fontWeight: 900, letterSpacing: "1px",
                    boxShadow: "0 4px 20px rgba(46,204,113,0.4)",
                    minHeight: "48px",
                  }}>HIT!</button>
                  {canCashOut && (
                    <button onClick={handleCashOut} style={{
                      flex: 1, padding: isRotatedMobile ? "10px" : "14px",
                      borderRadius: "10px", border: "none", cursor: "pointer",
                      background: "linear-gradient(135deg, #ffd700, #ff8c00)",
                      color: "#1a0533", fontSize: isRotatedMobile ? "0.75rem" : "0.85rem",
                      fontWeight: 900, letterSpacing: "0.5px",
                      boxShadow: "0 4px 20px rgba(255,215,0,0.4)",
                      minHeight: "48px", display: "flex", flexDirection: "column",
                      alignItems: "center", justifyContent: "center", lineHeight: 1.2,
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