import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type Difficulty = "classic" | "medium" | "hard";
type AutoSpeed = "normal" | "fast" | "turbo";

const AUTO_SPEEDS: Record<AutoSpeed, number> = { normal: 2000, fast: 1000, turbo: 500 };
const TOTAL_NUMBERS = 40;
const DRAW_COUNT = 10;
const MAX_PICKS = 10;
const GRID_COLS = 8;
const GRID_ROWS = 5;

const CLASSIC_PAYOUTS: number[][] = [
  [],
  [0, 3.75],
  [0, 1.5, 8.5],
  [0, 0, 2.8, 26],
  [0, 0, 1.5, 5, 80],
  [0, 0, 1, 3, 15, 300],
  [0, 0, 0.5, 2.5, 8, 50, 1000],
  [0, 0, 0, 1.5, 5, 20, 150, 3000],
  [0, 0, 0, 1, 3, 12, 75, 500, 10000],
  [0, 0, 0, 0.5, 2, 6, 30, 200, 2000, 20000],
  [0, 0, 0, 0, 1.5, 4, 15, 100, 800, 5000, 50000],
];

function getPayoutTable(difficulty: Difficulty): number[][] {
  return CLASSIC_PAYOUTS.map((pickRow, pickCount) => {
    if (pickCount === 0) return [];
    return pickRow.map((mult, hits) => {
      if (mult === 0) return 0;
      const halfPoint = Math.ceil(pickCount / 2);
      if (difficulty === "medium") {
        return hits <= halfPoint ? parseFloat((mult * 0.85).toFixed(2)) : parseFloat((mult * 1.5).toFixed(2));
      }
      if (difficulty === "hard") {
        return hits <= halfPoint ? parseFloat((mult * 0.5).toFixed(2)) : parseFloat((mult * 3).toFixed(2));
      }
      return mult;
    });
  });
}

function getMultiplier(difficulty: Difficulty, picks: number, hits: number): number {
  const table = getPayoutTable(difficulty);
  if (picks < 1 || picks > 10 || hits < 0 || hits > picks) return 0;
  return table[picks][hits] || 0;
}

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

interface HistoryEntry {
  hits: number;
  picks: number;
  won: boolean;
  multiplier: number;
}

type CellState = "default" | "selected" | "hit" | "miss" | "drawn";

export default function KenoGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const totalWin = useSlots(s => s.totalWin);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const {
    playHit, playSuccess, playWin, playBigWin,
    playImpact, playWhoosh, playBetChange,
    playCoinExplosion, playPegTick,
  } = useAudio();
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);

  const [selectedNumbers, setSelectedNumbers] = useState<Set<number>>(new Set());
  const [drawnNumbers, setDrawnNumbers] = useState<Set<number>>(new Set());
  const [difficulty, setDifficulty] = useState<Difficulty>("classic");
  const [pickCount, setPickCount] = useState(5);
  const [drawing, setDrawing] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [lastHits, setLastHits] = useState(0);
  const [lastMultiplier, setLastMultiplier] = useState(0);
  const [lastPayout, setLastPayout] = useState(0);
  const [autoMode, setAutoMode] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState<AutoSpeed>("normal");
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [showLoseFlash, setShowLoseFlash] = useState(false);
  const [balancePulse, setBalancePulse] = useState(false);
  const [bigShake, setBigShake] = useState(false);
  const [nearMiss, setNearMiss] = useState(false);
  const [floatingText, setFloatingText] = useState<{ text: string; color: string; big: boolean } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showResultOverlay, setShowResultOverlay] = useState(false);
  const [animatingNumber, setAnimatingNumber] = useState<number | null>(null);

  const drawTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const autoIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastIdRef = useRef(0);
  const particleIdRef = useRef(0);
  const drawingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      drawTimeoutsRef.current.forEach(clearTimeout);
      if (autoIntervalRef.current) clearTimeout(autoIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    drawingRef.current = drawing;
  }, [drawing]);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isRotatedMobile = useMemo(() => Math.min(vw, vh) < 500, [vw, vh]);
  const isMobile = vw < 768;

  const addToast = useCallback((text: string, color: string, big: boolean) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev.slice(-4), { id, text, color, big }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 2200);
  }, []);

  const spawnParticles = useCallback(() => {
    const count = 15 + Math.floor(Math.random() * 11);
    const newP: Particle[] = [];
    for (let i = 0; i < count; i++) {
      newP.push({
        id: ++particleIdRef.current,
        x: 0, y: 0,
        angle: Math.random() * 360,
        distance: 60 + Math.random() * 120,
        size: 4 + Math.random() * 8,
        color: ["#ffd700", "#2ecc71", "#ff8c00", "#ffeb3b", "#4caf50"][Math.floor(Math.random() * 5)],
      });
    }
    setParticles(newP);
    setTimeout(() => setParticles([]), 1200);
  }, []);

  const toggleNumber = useCallback((num: number) => {
    if (drawing || gameOver) return;
    setSelectedNumbers(prev => {
      const next = new Set(prev);
      if (next.has(num)) {
        next.delete(num);
      } else if (next.size < pickCount) {
        next.add(num);
      }
      return next;
    });
    playBetChange();
  }, [drawing, gameOver, pickCount, playBetChange]);

  const randomPick = useCallback(() => {
    if (drawing) return;
    const available = Array.from({ length: TOTAL_NUMBERS }, (_, i) => i + 1);
    const shuffled = available.sort(() => Math.random() - 0.5);
    setSelectedNumbers(new Set(shuffled.slice(0, pickCount)));
    setDrawnNumbers(new Set());
    setGameOver(false);
    setShowResultOverlay(false);
    playBetChange();
  }, [drawing, pickCount, playBetChange]);

  const clearTable = useCallback(() => {
    if (drawing) return;
    setSelectedNumbers(new Set());
    setDrawnNumbers(new Set());
    setGameOver(false);
    setShowResultOverlay(false);
  }, [drawing]);

  const doGame = useCallback(async () => {
    if (drawingRef.current) return;
    const currentBalance = useSlots.getState().balance;
    const currentBet = useSlots.getState().bet;
    if (currentBet > currentBalance || currentBet <= 0) return;

    let picks = selectedNumbers;
    if (picks.size === 0) {
      const available = Array.from({ length: TOTAL_NUMBERS }, (_, i) => i + 1);
      const shuffled = available.sort(() => Math.random() - 0.5);
      picks = new Set(shuffled.slice(0, pickCount));
      setSelectedNumbers(picks);
    }

    if (picks.size === 0) return;

    const betSuccess = await useSlots.getState().syncBalance(currentBet, "Keno", "bet");
    if (!betSuccess) return;
    setDrawing(true);
    drawingRef.current = true;
    setDrawnNumbers(new Set());
    setGameOver(false);
    setShowResultOverlay(false);
    setLastHits(0);
    setLastMultiplier(0);
    setLastPayout(0);
    setFloatingText(null);
    setNearMiss(false);
    playWhoosh();

    const available = Array.from({ length: TOTAL_NUMBERS }, (_, i) => i + 1);
    const shuffled = available.sort(() => Math.random() - 0.5);
    const drawn = shuffled.slice(0, DRAW_COUNT);

    const actualPicks = picks;
    const picksCount = actualPicks.size;
    let hitCount = 0;

    drawn.forEach((num, idx) => {
      const t = setTimeout(() => {
        if (!mountedRef.current) return;
        const isHit = actualPicks.has(num);
        if (isHit) hitCount++;

        setDrawnNumbers(prev => { const next = new Set(Array.from(prev)); next.add(num); return next; });
        setAnimatingNumber(num);
        setTimeout(() => setAnimatingNumber(null), 300);

        playPegTick(idx, DRAW_COUNT);
        if (isHit) {
          playSuccess();
        }

        if (idx === drawn.length - 1) {
          const finalHits = hitCount;
          const mult = getMultiplier(difficulty, picksCount, finalHits);
          const payout = currentBet * mult;
          const isWin = mult > 0;

          setTimeout(() => {
            if (!mountedRef.current) return;
            setLastHits(finalHits);
            setLastMultiplier(mult);
            setLastPayout(payout);
            setDrawing(false);
            drawingRef.current = false;
            setGameOver(true);
            setShowResultOverlay(true);

            if (isWin) {
              useSlots.getState().syncBalance(payout, "Keno", "win");
              useSlots.getState().addSessionWin(payout);
              useSlots.setState({ lastWin: payout });
              setShowWinFlash(true);
              setTimeout(() => setShowWinFlash(false), 1200);
              setBalancePulse(true);
              setTimeout(() => setBalancePulse(false), 800);

              const profit = payout - currentBet;
              setFloatingText({ text: `+$${profit.toFixed(2)}`, color: "#2ecc71", big: mult >= 5 });
              setTimeout(() => setFloatingText(null), 2200);
              addToast(`+$${profit.toFixed(2)}`, "#2ecc71", mult >= 5);

              if (mult >= 10) {
                playBigWin();
                playCoinExplosion();
                spawnParticles();
                setBigShake(true);
                setTimeout(() => setBigShake(false), 400);
              } else if (mult >= 3) {
                playWin();
                spawnParticles();
              } else {
                playSuccess();
              }
            } else {
              setShowLoseFlash(true);
              setTimeout(() => setShowLoseFlash(false), 1200);
              playHit();
              setFloatingText({ text: `-$${currentBet.toFixed(2)}`, color: "#e74c3c", big: false });
              setTimeout(() => setFloatingText(null), 2200);
              addToast(`-$${currentBet.toFixed(2)}`, "rgba(231,76,60,0.6)", false);

              const nextHitMult = getMultiplier(difficulty, picksCount, finalHits + 1);
              if (nextHitMult >= 5 && finalHits > 0) {
                setNearMiss(true);
                setTimeout(() => setNearMiss(false), 1500);
              }
            }

            setHistory(prev => [{ hits: finalHits, picks: picksCount, won: isWin, multiplier: mult }, ...prev].slice(0, 15));
          }, 400);
        }
      }, (idx + 1) * 200);
      drawTimeoutsRef.current.push(t);
    });
  }, [selectedNumbers, pickCount, difficulty, playHit, playSuccess, playWin, playBigWin, playImpact, playWhoosh, playBetChange, playCoinExplosion, playPegTick, addToast, spawnParticles]);

  useEffect(() => {
    if (autoRunning && autoMode && !drawingRef.current) {
      const scheduleNext = () => {
        autoIntervalRef.current = setTimeout(() => {
          if (!mountedRef.current) return;
          const bal = useSlots.getState().balance;
          const b = useSlots.getState().bet;
          if (bal < b || b <= 0) {
            setAutoRunning(false);
            return;
          }
          if (!drawingRef.current) {
            setGameOver(false);
            setShowResultOverlay(false);
            setDrawnNumbers(new Set());
            doGame();
          }
          scheduleNext();
        }, AUTO_SPEEDS[autoSpeed] + DRAW_COUNT * 200 + 600);
      };
      scheduleNext();
      return () => {
        if (autoIntervalRef.current) clearTimeout(autoIntervalRef.current);
      };
    }
  }, [autoRunning, autoMode, autoSpeed, doGame]);

  const stopAuto = useCallback(() => {
    setAutoRunning(false);
    if (autoIntervalRef.current) {
      clearTimeout(autoIntervalRef.current);
      autoIntervalRef.current = null;
    }
  }, []);

  const handleBet = useCallback(() => {
    if (autoMode) {
      if (autoRunning) {
        stopAuto();
      } else {
        setAutoRunning(true);
        if (!drawingRef.current) {
          setGameOver(false);
          setShowResultOverlay(false);
          setDrawnNumbers(new Set());
          doGame();
        }
      }
    } else {
      if (!drawing && !gameOver) {
        doGame();
      } else if (gameOver) {
        setGameOver(false);
        setShowResultOverlay(false);
        setDrawnNumbers(new Set());
      }
    }
  }, [autoMode, autoRunning, drawing, gameOver, doGame, stopAuto]);

  const currentPayoutTable = useMemo(() => {
    const table = getPayoutTable(difficulty);
    const pc = selectedNumbers.size > 0 ? selectedNumbers.size : pickCount;
    if (pc < 1 || pc > 10) return [];
    return table[pc];
  }, [difficulty, selectedNumbers.size, pickCount]);

  const getCellState = useCallback((num: number): CellState => {
    const isSelected = selectedNumbers.has(num);
    const isDrawn = drawnNumbers.has(num);
    if (isSelected && isDrawn) return "hit";
    if (!isSelected && isDrawn) return "miss";
    if (isSelected) return "selected";
    return "default";
  }, [selectedNumbers, drawnNumbers]);

  const bgParticles = useMemo(() => Array.from({ length: 12 }).map(() => ({
    left: Math.random() * 100,
    size: 3 + Math.random() * 6,
    duration: 10 + Math.random() * 15,
    delay: Math.random() * 12,
    driftX: -30 + Math.random() * 60,
    color: ["#ffd700", "#ff69b4", "#8a2be2", "#4a9eff", "#ff6b6b"][Math.floor(Math.random() * 5)],
    opacity: 0.3 + Math.random() * 0.5,
  })), []);

  const rm = isRotatedMobile;
  const mob = isMobile;
  const actualPickCount = selectedNumbers.size > 0 ? selectedNumbers.size : pickCount;

  return (
    <div style={{
      width: "100%", height: "100%", position: "relative", overflow: "hidden",
      background: "#0d0520", fontFamily: "'Inter', sans-serif",
      display: "flex", flexDirection: "column",
      animation: bigShake ? "kenoShake 0.4s ease-in-out" : "none",
    }}>
      <style>{`
        @keyframes kenoNumberPop {
          0% { transform: scale(1); }
          50% { transform: scale(1.25); }
          100% { transform: scale(1); }
        }
        @keyframes kenoHitGlow {
          0% { box-shadow: 0 0 8px rgba(46,204,113,0.6), inset 0 0 6px rgba(46,204,113,0.3); }
          50% { box-shadow: 0 0 18px rgba(46,204,113,0.9), inset 0 0 12px rgba(46,204,113,0.5); }
          100% { box-shadow: 0 0 8px rgba(46,204,113,0.6), inset 0 0 6px rgba(46,204,113,0.3); }
        }
        @keyframes kenoBalancePulse {
          0% { transform: scale(1); filter: brightness(1); }
          50% { transform: scale(1.08); filter: brightness(1.4); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes kenoShake {
          0%, 100% { transform: translateX(0); }
          10% { transform: translateX(-4px) rotate(-0.5deg); }
          20% { transform: translateX(4px) rotate(0.5deg); }
          30% { transform: translateX(-3px); }
          40% { transform: translateX(3px); }
          50% { transform: translateX(-2px); }
          60% { transform: translateX(2px); }
          70% { transform: translateX(-1px); }
          80% { transform: translateX(1px); }
        }
        @keyframes kenoParticle {
          0% { opacity: 1; transform: translate(0, 0) scale(1); }
          100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(0.3); }
        }
        @keyframes kenoToast {
          0% { opacity: 0; transform: translateY(20px) scale(0.8); }
          20% { opacity: 1; transform: translateY(0) scale(1); }
          80% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-30px) scale(0.9); }
        }
        @keyframes kenoFloat {
          0% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-60px) scale(1.3); }
        }
        @keyframes kenoBgParticle {
          0% { opacity: 0; transform: translateY(0) translateX(0); }
          10% { opacity: var(--op); }
          90% { opacity: var(--op); }
          100% { opacity: 0; transform: translateY(-100vh) translateX(var(--drift)); }
        }
        @keyframes kenoMissFlash {
          0% { background: rgba(231,76,60,0.3); }
          100% { background: rgba(231,76,60,0.08); }
        }
        @keyframes kenoOverlayIn {
          0% { opacity: 0; transform: scale(0.7); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes kenoSelectedPulse {
          0% { box-shadow: 0 0 6px rgba(138,43,226,0.4), inset 0 0 4px rgba(138,43,226,0.2); }
          50% { box-shadow: 0 0 14px rgba(138,43,226,0.7), inset 0 0 8px rgba(138,43,226,0.4); }
          100% { box-shadow: 0 0 6px rgba(138,43,226,0.4), inset 0 0 4px rgba(138,43,226,0.2); }
        }
      `}</style>

      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "url(/images/keno-bg.webp)",
        backgroundSize: "cover", backgroundPosition: "center 45%",
        filter: "brightness(0.4) saturate(1.3)",
      }} />
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, rgba(10,5,30,0.2) 0%, rgba(0,0,0,0.45) 50%, rgba(0,0,0,0.7) 100%)",
        pointerEvents: "none",
      }} />

      {bgParticles.map((p, i) => (
        <div key={i} style={{
          position: "absolute", left: `${p.left}%`, bottom: "-5%",
          width: `${p.size}px`, height: `${p.size}px`, borderRadius: "50%",
          background: p.color, boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
          opacity: 0,
          animation: `kenoBgParticle ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none", zIndex: 1,
          ["--drift" as any]: `${p.driftX}px`,
          ["--op" as any]: p.opacity,
        }} />
      ))}

      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.12) 0%, transparent 60%)",
        pointerEvents: "none", zIndex: 1,
      }} />

      {showWinFlash && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 50,
          background: "radial-gradient(ellipse at 50% 50%, rgba(46,204,113,0.25) 0%, transparent 70%)",
          pointerEvents: "none",
          animation: "kenoOverlayIn 0.3s ease-out",
        }} />
      )}
      {showLoseFlash && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 50,
          background: "radial-gradient(ellipse at 50% 50%, rgba(231,76,60,0.2) 0%, transparent 70%)",
          pointerEvents: "none",
          animation: "kenoOverlayIn 0.3s ease-out",
        }} />
      )}

      {toasts.map((t, i) => (
        <div key={t.id} style={{
          position: "absolute", top: `${60 + i * 45}px`, right: "20px", zIndex: 100,
          background: t.color, borderRadius: "12px", padding: "8px 16px",
          color: "#fff", fontWeight: "bold", fontSize: t.big ? "1.1rem" : "0.9rem",
          animation: "kenoToast 2.2s ease-out forwards",
          pointerEvents: "none",
          boxShadow: "0 4px 15px rgba(0,0,0,0.4)",
        }}>
          {t.text}
        </div>
      ))}

      {floatingText && (
        <div style={{
          position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
          zIndex: 100, color: floatingText.color, fontWeight: "900",
          fontSize: floatingText.big ? "2.5rem" : "1.8rem",
          textShadow: `0 0 20px ${floatingText.color}`,
          animation: "kenoFloat 2.2s ease-out forwards",
          pointerEvents: "none",
        }}>
          {floatingText.text}
        </div>
      )}

      {particles.length > 0 && (
        <div style={{ position: "absolute", top: "50%", left: "50%", zIndex: 100, pointerEvents: "none" }}>
          {particles.map(p => (
            <div key={p.id} style={{
              position: "absolute", width: `${p.size}px`, height: `${p.size}px`,
              borderRadius: "50%", background: p.color,
              boxShadow: `0 0 ${p.size}px ${p.color}`,
              ["--dx" as any]: `${Math.cos(p.angle * Math.PI / 180) * p.distance}px`,
              ["--dy" as any]: `${Math.sin(p.angle * Math.PI / 180) * p.distance}px`,
              animation: "kenoParticle 1.2s ease-out forwards",
            }} />
          ))}
        </div>
      )}

      <div style={{
        position: "relative", zIndex: 10, height: "100%",
        display: "flex", flexDirection: "column",
        padding: rm ? "4px 6px" : mob ? "8px 10px" : "16px 24px",
      }}>
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          marginBottom: rm ? "4px" : "6px", flexShrink: 0, gap: "8px",
        }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: "10px", color: "#fff", padding: rm ? "6px 10px" : mob ? "8px 14px" : "8px 16px",
            fontSize: mob ? "1rem" : "0.875rem", cursor: "pointer",
            display: "flex", alignItems: "center", gap: "8px",
            minHeight: rm ? "34px" : "44px", minWidth: "44px", transition: "box-shadow 0.2s",
          }}>
            <span style={{ fontSize: mob ? "1.375rem" : "1.125rem", lineHeight: 1 }}>&#8592;</span>
            <span style={{ fontWeight: 600 }}>Lobby</span>
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {nearMiss && (
              <div style={{
                background: "linear-gradient(135deg, rgba(255,165,0,0.3), rgba(255,215,0,0.2))",
                border: "1px solid rgba(255,165,0,0.5)", borderRadius: "16px",
                padding: "4px 12px", fontSize: rm ? "0.7rem" : "0.8rem",
                fontWeight: "900", color: "#ffa500", whiteSpace: "nowrap",
              }}>
                SO CLOSE!
              </div>
            )}

            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
              border: "1px solid rgba(255,215,0,0.4)", borderRadius: "20px",
              padding: rm ? "3px 9px" : "5px 12px",
              display: "flex", alignItems: "center", gap: "5px",
              animation: balancePulse ? "kenoBalancePulse 0.6s ease-out" : "none",
              minHeight: "44px",
            }}>
              <span style={{ fontSize: rm ? "0.65rem" : "0.8rem" }}>💰</span>
              <span style={{ color: "#ffd700", fontSize: rm ? "0.65rem" : "0.8rem", fontWeight: "bold" }}>
                ${balance.toFixed(2)}
              </span>
              <span style={{ width: "1px", height: "13px", background: "rgba(255,255,255,0.2)", margin: "0 2px" }}></span>
              <span style={{ fontSize: rm ? "0.65rem" : "0.8rem" }}>🏆</span>
              <span style={{ color: "#2ecc71", fontSize: rm ? "0.65rem" : "0.8rem", fontWeight: "bold" }}>
                ${totalWin.toFixed(2)}
              </span>
            </div>

            <button onClick={toggleMute} style={{
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "10px", color: "#fff", padding: rm ? "4px" : "8px", cursor: "pointer",
              fontSize: rm ? "0.9rem" : "1.2rem", minHeight: rm ? "34px" : "44px", minWidth: rm ? "34px" : "44px",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {isMuted ? "🔇" : "🔊"}
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div style={{
            display: "flex", gap: "6px", flexWrap: "nowrap", overflowX: "auto",
            marginBottom: rm ? "3px" : "6px", flexShrink: 0,
            scrollbarWidth: "none", WebkitOverflowScrolling: "touch", padding: "2px 0",
          }}>
            {history.slice(0, rm ? 8 : 12).map((h, i) => (
              <div key={i} style={{
                padding: rm ? "4px 10px" : "5px 12px", borderRadius: "14px",
                fontSize: rm ? "0.7rem" : "0.75rem", fontWeight: "bold",
                background: h.won
                  ? "linear-gradient(135deg, rgba(46,204,113,0.3), rgba(46,204,113,0.15))"
                  : "linear-gradient(135deg, rgba(231,76,60,0.3), rgba(231,76,60,0.15))",
                color: h.won ? "#2ecc71" : "#e74c3c",
                border: `1px solid ${h.won ? "rgba(46,204,113,0.4)" : "rgba(231,76,60,0.4)"}`,
                whiteSpace: "nowrap", flexShrink: 0, minHeight: "28px",
                display: "flex", alignItems: "center",
              }}>
                {h.hits}/{h.picks} {h.won ? `${h.multiplier}x` : ""}
              </div>
            ))}
          </div>
        )}

        <div style={{
          flex: 1, display: "flex",
          flexDirection: mob ? "column-reverse" : "row",
          gap: rm ? "6px" : mob ? "8px" : "16px",
          minHeight: 0,
        }}>
          <div style={{
            ...(mob ? { flexShrink: 0 } : { width: "280px", minWidth: "240px", flexShrink: 0 }),
            display: "flex", flexDirection: "column", gap: rm ? "6px" : "10px",
          }}>
            <div style={{
              display: "flex", gap: "2px", borderRadius: "8px", overflow: "hidden",
              background: "rgba(0,0,0,0.3)", border: "1px solid rgba(138,43,226,0.3)",
            }}>
              {["Manual", "Auto"].map(mode => (
                <button key={mode} onClick={() => {
                  const isAuto = mode === "Auto";
                  setAutoMode(isAuto);
                  if (!isAuto) stopAuto();
                  playBetChange();
                }} style={{
                  flex: 1, padding: rm ? "6px" : "10px", border: "none", cursor: "pointer",
                  fontWeight: "bold", fontSize: rm ? "0.7rem" : "0.85rem",
                  background: (mode === "Manual" && !autoMode) || (mode === "Auto" && autoMode)
                    ? "linear-gradient(135deg, #8a2be2, #6a1b9a)" : "transparent",
                  color: (mode === "Manual" && !autoMode) || (mode === "Auto" && autoMode) ? "#fff" : "rgba(255,255,255,0.5)",
                  transition: "all 0.3s ease", minHeight: rm ? "34px" : mob ? "38px" : "44px",
                }}>
                  {mode}
                </button>
              ))}
            </div>

            {autoMode && (
              <div style={{
                display: "flex", gap: "4px", borderRadius: "8px", overflow: "hidden",
                background: "rgba(0,0,0,0.2)", border: "1px solid rgba(138,43,226,0.2)",
              }}>
                {(["normal", "fast", "turbo"] as AutoSpeed[]).map(speed => (
                  <button key={speed} onClick={() => { setAutoSpeed(speed); playBetChange(); }} style={{
                    flex: 1, padding: "6px 4px", border: "none", cursor: "pointer",
                    fontWeight: "bold", fontSize: rm ? "0.6rem" : "0.7rem",
                    background: autoSpeed === speed ? "rgba(138,43,226,0.5)" : "transparent",
                    color: autoSpeed === speed ? "#fff" : "rgba(255,255,255,0.4)",
                    textTransform: "capitalize", minHeight: "36px",
                  }}>
                    {speed}
                  </button>
                ))}
              </div>
            )}

            <div style={{
              background: "rgba(15,10,35,0.85)", borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.1)", padding: rm ? "6px" : "8px",
            }}>
              <div style={{ fontSize: rm ? "0.65rem" : "0.75rem", color: "rgba(255,255,255,0.5)", marginBottom: "6px", fontWeight: 600 }}>
                BET AMOUNT
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={drawing}
                  style={{
                    background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "8px", color: "#fff", padding: "6px 10px", cursor: drawing ? "not-allowed" : "pointer",
                    fontWeight: "bold", fontSize: "0.8rem", minHeight: rm ? "34px" : mob ? "38px" : "44px", minWidth: rm ? "34px" : mob ? "38px" : "44px",
                    opacity: drawing ? 0.5 : 1,
                  }}>
                  ½
                </button>
                <div style={{
                  flex: 1, textAlign: "center", color: "#ffd700", fontWeight: "bold",
                  fontSize: rm ? "1rem" : "1.2rem",
                }}>
                  ${bet.toFixed(2)}
                </div>
                <button onClick={() => { increaseBet(); playBetChange(); }} disabled={drawing}
                  style={{
                    background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "8px", color: "#fff", padding: "6px 10px", cursor: drawing ? "not-allowed" : "pointer",
                    fontWeight: "bold", fontSize: "0.8rem", minHeight: rm ? "34px" : mob ? "38px" : "44px", minWidth: rm ? "34px" : mob ? "38px" : "44px",
                    opacity: drawing ? 0.5 : 1,
                  }}>
                  2×
                </button>
              </div>
            </div>

            <div style={{
              background: "rgba(15,10,35,0.85)", borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.1)", padding: rm ? "6px" : "8px",
            }}>
              <div style={{ fontSize: rm ? "0.65rem" : "0.75rem", color: "rgba(255,255,255,0.5)", marginBottom: "6px", fontWeight: 600 }}>
                DIFFICULTY
              </div>
              <div style={{ display: "flex", gap: "4px" }}>
                {(["classic", "medium", "hard"] as Difficulty[]).map(d => (
                  <button key={d} onClick={() => { setDifficulty(d); playBetChange(); }} disabled={drawing}
                    style={{
                      flex: 1, padding: "8px 4px", border: "none", cursor: drawing ? "not-allowed" : "pointer",
                      fontWeight: "bold", fontSize: rm ? "0.65rem" : "0.75rem",
                      borderRadius: "6px",
                      background: difficulty === d
                        ? d === "classic" ? "linear-gradient(135deg, #2ecc71, #27ae60)"
                          : d === "medium" ? "linear-gradient(135deg, #f39c12, #e67e22)"
                          : "linear-gradient(135deg, #e74c3c, #c0392b)"
                        : "rgba(255,255,255,0.06)",
                      color: difficulty === d ? "#fff" : "rgba(255,255,255,0.5)",
                      textTransform: "capitalize", minHeight: "38px",
                      opacity: drawing ? 0.5 : 1,
                    }}>
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div style={{
              background: "rgba(15,10,35,0.85)", borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.1)", padding: rm ? "6px" : "8px",
            }}>
              <div style={{ fontSize: rm ? "0.65rem" : "0.75rem", color: "rgba(255,255,255,0.5)", marginBottom: "6px", fontWeight: 600 }}>
                PICK COUNT: {pickCount}
              </div>
              <div style={{ display: "flex", gap: "3px", flexWrap: "wrap" }}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                  <button key={n} onClick={() => {
                    setPickCount(n);
                    if (selectedNumbers.size > n) {
                      setSelectedNumbers(prev => new Set(Array.from(prev).slice(0, n)));
                    }
                    playBetChange();
                  }} disabled={drawing}
                    style={{
                      width: rm ? "24px" : "32px", height: rm ? "24px" : "32px",
                      border: "none", borderRadius: "6px", cursor: drawing ? "not-allowed" : "pointer",
                      fontWeight: "bold", fontSize: rm ? "0.65rem" : "0.75rem",
                      background: pickCount === n ? "linear-gradient(135deg, #8a2be2, #6a1b9a)" : "rgba(255,255,255,0.06)",
                      color: pickCount === n ? "#fff" : "rgba(255,255,255,0.5)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      opacity: drawing ? 0.5 : 1,
                    }}>
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: "6px" }}>
              <button onClick={randomPick} disabled={drawing}
                style={{
                  flex: 1, padding: rm ? "6px" : "10px", border: "1px solid rgba(138,43,226,0.4)",
                  borderRadius: "8px", cursor: drawing ? "not-allowed" : "pointer",
                  fontWeight: "bold", fontSize: rm ? "0.7rem" : "0.8rem",
                  background: "rgba(138,43,226,0.2)", color: "#bb86fc",
                  minHeight: rm ? "34px" : mob ? "38px" : "44px", opacity: drawing ? 0.5 : 1,
                }}>
                🎲 Random
              </button>
              <button onClick={clearTable} disabled={drawing}
                style={{
                  flex: 1, padding: rm ? "6px" : "10px", border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "8px", cursor: drawing ? "not-allowed" : "pointer",
                  fontWeight: "bold", fontSize: rm ? "0.7rem" : "0.8rem",
                  background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)",
                  minHeight: rm ? "34px" : mob ? "38px" : "44px", opacity: drawing ? 0.5 : 1,
                }}>
                ✕ Clear
              </button>
            </div>

            <button onClick={handleBet}
              disabled={drawing && !autoMode}
              style={{
                width: "100%", padding: rm ? "8px" : "14px",
                border: "none", borderRadius: "10px", cursor: (drawing && !autoMode) ? "not-allowed" : "pointer",
                fontWeight: "900", fontSize: rm ? "0.9rem" : "1.1rem",
                background: autoMode && autoRunning
                  ? "linear-gradient(135deg, #e74c3c, #c0392b)"
                  : (drawing && !autoMode)
                    ? "rgba(255,255,255,0.1)"
                    : "linear-gradient(135deg, #2ecc71, #27ae60)",
                color: "#fff", minHeight: rm ? "40px" : "48px",
                boxShadow: (drawing && !autoMode) ? "none" : "0 4px 15px rgba(46,204,113,0.3)",
                textTransform: "uppercase", letterSpacing: "1px",
                opacity: (drawing && !autoMode) ? 0.5 : 1,
              }}>
              {autoMode
                ? (autoRunning ? "STOP AUTO" : "START AUTO")
                : (drawing ? "DRAWING..." : gameOver ? "NEW GAME" : "BET")}
            </button>
          </div>

          <div style={{
            flex: 1, display: "flex", flexDirection: "column", gap: rm ? "6px" : "10px",
            minHeight: 0,
          }}>
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: rm ? "4px 8px" : "6px 12px",
              background: "rgba(15,10,35,0.7)", borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.08)",
            }}>
              <span style={{ fontSize: rm ? "0.7rem" : "0.8rem", color: "rgba(255,255,255,0.5)" }}>
                Selected: <span style={{ color: "#bb86fc", fontWeight: "bold" }}>{selectedNumbers.size}/{pickCount}</span>
              </span>
              {drawing && (
                <span style={{ fontSize: rm ? "0.7rem" : "0.8rem", color: "#ffd700", fontWeight: "bold" }}>
                  Drawing... {drawnNumbers.size}/{DRAW_COUNT}
                </span>
              )}
              {gameOver && (
                <span style={{
                  fontSize: rm ? "0.7rem" : "0.8rem",
                  color: lastMultiplier > 0 ? "#2ecc71" : "#e74c3c",
                  fontWeight: "bold",
                }}>
                  {lastHits} hits • {lastMultiplier > 0 ? `${lastMultiplier}x` : "No win"}
                </span>
              )}
            </div>

            <div style={{
              flex: 1, display: "grid",
              gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`,
              gridTemplateRows: `repeat(${GRID_ROWS}, 1fr)`,
              gap: rm ? "3px" : mob ? "4px" : "6px",
              padding: rm ? "4px" : mob ? "6px" : "12px",
              background: "rgba(15,10,35,0.6)", borderRadius: "12px",
              border: "1px solid rgba(255,255,255,0.08)",
              minHeight: rm ? "180px" : mob ? "200px" : "0",
            }}>
              {Array.from({ length: TOTAL_NUMBERS }, (_, i) => {
                const num = i + 1;
                const state = getCellState(num);
                const isAnimating = animatingNumber === num;

                let bg = "rgba(15,10,35,0.85)";
                let borderColor = "rgba(255,255,255,0.08)";
                let textColor = "#fff";
                let extraStyle: React.CSSProperties = {};

                if (state === "selected") {
                  bg = "linear-gradient(135deg, rgba(138,43,226,0.5), rgba(106,27,154,0.5))";
                  borderColor = "rgba(138,43,226,0.6)";
                  extraStyle.animation = "kenoSelectedPulse 2s ease-in-out infinite";
                } else if (state === "hit") {
                  bg = "linear-gradient(135deg, rgba(46,204,113,0.5), rgba(39,174,96,0.5))";
                  borderColor = "rgba(46,204,113,0.7)";
                  textColor = "#2ecc71";
                  extraStyle.animation = "kenoHitGlow 1.5s ease-in-out infinite";
                } else if (state === "miss") {
                  bg = "rgba(231,76,60,0.15)";
                  borderColor = "rgba(231,76,60,0.3)";
                  textColor = "rgba(231,76,60,0.7)";
                }

                return (
                  <button key={num} onClick={() => toggleNumber(num)}
                    style={{
                      background: bg, border: `1px solid ${borderColor}`,
                      borderRadius: rm ? "6px" : "8px",
                      color: textColor, fontWeight: "bold",
                      fontSize: rm ? "0.6rem" : mob ? "0.7rem" : "0.9rem",
                      cursor: drawing || gameOver ? "default" : "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      position: "relative", overflow: "hidden",
                      transition: "all 0.15s ease",
                      minHeight: rm ? "24px" : mob ? "30px" : "36px",
                      animation: isAnimating ? "kenoNumberPop 0.3s ease-out" : (extraStyle.animation || "none"),
                      ...(!isAnimating ? {} : {}),
                    }}>
                    {state === "hit" && (
                      <span style={{
                        position: "absolute", top: "2px", right: "2px",
                        fontSize: rm ? "0.5rem" : "0.6rem",
                      }}>
                        💎
                      </span>
                    )}
                    {num}
                  </button>
                );
              })}
            </div>

            {actualPickCount > 0 && (
              <div style={{
                display: "flex", gap: "4px", flexWrap: "wrap",
                padding: rm ? "3px 4px" : "6px 10px",
                background: "rgba(15,10,35,0.7)", borderRadius: "8px",
                border: "1px solid rgba(255,255,255,0.08)",
              }}>
                <span style={{ fontSize: rm ? "0.6rem" : "0.7rem", color: "rgba(255,255,255,0.4)", marginRight: "4px", alignSelf: "center" }}>
                  Payouts:
                </span>
                {currentPayoutTable.map((mult, hits) => (
                  mult > 0 ? (
                    <div key={hits} style={{
                      padding: rm ? "2px 6px" : "3px 8px", borderRadius: "6px",
                      fontSize: rm ? "0.55rem" : "0.65rem", fontWeight: "bold",
                      background: mult >= 100 ? "rgba(255,215,0,0.15)" : mult >= 10 ? "rgba(46,204,113,0.1)" : "rgba(255,255,255,0.05)",
                      color: mult >= 100 ? "#ffd700" : mult >= 10 ? "#2ecc71" : "rgba(255,255,255,0.6)",
                      border: `1px solid ${mult >= 100 ? "rgba(255,215,0,0.3)" : mult >= 10 ? "rgba(46,204,113,0.2)" : "rgba(255,255,255,0.08)"}`,
                    }}>
                      {hits}hit={mult}x
                    </div>
                  ) : null
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showResultOverlay && gameOver && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 80, pointerEvents: "none",
          animation: "kenoOverlayIn 0.4s ease-out",
        }}>
          <div style={{
            background: lastMultiplier > 0
              ? "linear-gradient(135deg, rgba(46,204,113,0.2), rgba(39,174,96,0.15))"
              : "linear-gradient(135deg, rgba(231,76,60,0.2), rgba(192,57,43,0.15))",
            border: `2px solid ${lastMultiplier > 0 ? "rgba(46,204,113,0.5)" : "rgba(231,76,60,0.5)"}`,
            borderRadius: "20px", padding: rm ? "16px 24px" : "24px 40px",
            textAlign: "center",
            backdropFilter: "blur(10px)",
            boxShadow: `0 8px 40px ${lastMultiplier > 0 ? "rgba(46,204,113,0.3)" : "rgba(231,76,60,0.3)"}`,
            pointerEvents: "auto",
          }}>
            <div style={{
              fontSize: rm ? "2rem" : "3rem", fontWeight: "900",
              color: lastMultiplier > 0 ? "#2ecc71" : "#e74c3c",
              textShadow: `0 0 20px ${lastMultiplier > 0 ? "rgba(46,204,113,0.6)" : "rgba(231,76,60,0.6)"}`,
            }}>
              {lastHits} / {selectedNumbers.size}
            </div>
            <div style={{
              fontSize: rm ? "0.8rem" : "1rem", color: "rgba(255,255,255,0.7)",
              marginTop: "4px",
            }}>
              {lastMultiplier > 0 ? `${lastMultiplier}x multiplier` : "No matches"}
            </div>
            {lastPayout > 0 && (
              <div style={{
                fontSize: rm ? "1.3rem" : "1.8rem", fontWeight: "900",
                color: "#ffd700", marginTop: "8px",
                textShadow: "0 0 15px rgba(255,215,0,0.5)",
              }}>
                +${lastPayout.toFixed(2)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}