import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

const SYMBOL_IMAGES = [
  { id: "10", src: "/images/slots/sym_10.png", name: "10", payout: 2 },
  { id: "j", src: "/images/slots/sym_j.png", name: "J", payout: 3 },
  { id: "q", src: "/images/slots/sym_q.png", name: "Q", payout: 4 },
  { id: "k", src: "/images/slots/sym_k.png", name: "K", payout: 5 },
  { id: "a", src: "/images/slots/sym_a.png", name: "A", payout: 8 },
  { id: "frog", src: "/images/slots/sym_frog.png", name: "Frog", payout: 12 },
  { id: "coin", src: "/images/slots/sym_coin.png", name: "Coin", payout: 15 },
  { id: "lion", src: "/images/slots/sym_lion.png", name: "Lion", payout: 20 },
  { id: "dragon", src: "/images/slots/sym_dragon.png", name: "Dragon", payout: 50 },
];

const LION_INDEX = 7;
const REEL_COUNT = 5;
const ROW_COUNT = 3;
const SYMBOL_HEIGHT = 140;
const SYMBOL_WIDTH = 140;
const REEL_GAP = 8;
const VISIBLE_BUFFER = 2;
const TOTAL_VISIBLE = ROW_COUNT + VISIBLE_BUFFER * 2;

function getRandomSymbolIndex(): number {
  return Math.floor(Math.random() * SYMBOL_IMAGES.length);
}

function generateSymbols(count: number): number[] {
  return Array.from({ length: count }, () => getRandomSymbolIndex());
}

interface WinLine {
  row: number;
  count: number;
  symbolId: string;
  positions: [number, number][];
  payout: number;
}

function calculateWins(grid: number[][], bet: number): { wins: WinLine[]; totalWin: number } {
  const wins: WinLine[] = [];
  let totalWin = 0;

  for (let row = 0; row < ROW_COUNT; row++) {
    const firstSymbol = grid[0][row];
    let count = 1;
    const positions: [number, number][] = [[0, row]];

    for (let reel = 1; reel < REEL_COUNT; reel++) {
      if (grid[reel][row] === firstSymbol) {
        count++;
        positions.push([reel, row]);
      } else {
        break;
      }
    }

    if (count >= 3) {
      const sym = SYMBOL_IMAGES[firstSymbol];
      const multiplier = count === 3 ? 1 : count === 4 ? 3 : 8;
      const payout = bet * sym.payout * multiplier;
      totalWin += payout;
      wins.push({ row, count, symbolId: sym.id, positions, payout });
    }
  }

  return { wins, totalWin };
}

function countLionsInGrid(grid: number[][]): { count: number; positions: [number, number][] } {
  let count = 0;
  const positions: [number, number][] = [];
  for (let reel = 0; reel < REEL_COUNT; reel++) {
    for (let row = 0; row < ROW_COUNT; row++) {
      if (grid[reel][row] === LION_INDEX) {
        count++;
        positions.push([reel, row]);
      }
    }
  }
  return { count, positions };
}

function getFreeSpinsCount(lionCount: number): number {
  if (lionCount >= 5) return 15;
  if (lionCount >= 4) return 10;
  if (lionCount >= 3) return 5;
  return 0;
}

enum ReelPhase {
  IDLE = 0,
  ACCELERATING = 1,
  FULL_SPEED = 2,
  DECELERATING = 3,
}

interface ReelData {
  phase: ReelPhase;
  offset: number;
  speed: number;
  stripSymbols: number[];
  finalSymbols: number[];
  phaseStartTime: number;
  targetStopOffset: number;
  decelStartOffset: number;
  finalStartIndex: number;
}

const ACCEL_DURATION = 300;
const MAX_SPEED = 40;
const DECEL_DURATION = 600;
const DECEL_DURATION_SLOW = 1800;
const STOP_STAGGER = 250;
const STOP_STAGGER_SLOW = 600;
const STRIP_LENGTH = 40;

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export default function SlotGame2D({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const { playHit, playSuccess } = useAudio();

  const [spinning, setSpinning] = useState(false);
  const [wins, setWins] = useState<WinLine[]>([]);
  const [totalWin, setTotalWin] = useState(0);
  const [showWin, setShowWin] = useState(false);
  const [winPositions, setWinPositions] = useState<Set<string>>(new Set());
  const [reelOffsets, setReelOffsets] = useState<number[]>(() => Array(REEL_COUNT).fill(0));
  const [reelStrips, setReelStrips] = useState<number[][]>(() =>
    Array.from({ length: REEL_COUNT }, () => generateSymbols(STRIP_LENGTH))
  );
  const [reelsStopped, setReelsStopped] = useState<boolean[]>(() => Array(REEL_COUNT).fill(true));

  const [freeSpins, setFreeSpins] = useState(0);
  const [freeSpinTotal, setFreeSpinTotal] = useState(0);
  const [freeSpinWinnings, setFreeSpinWinnings] = useState(0);
  const [showFreeSpinTrigger, setShowFreeSpinTrigger] = useState(false);
  const [freeSpinAwardCount, setFreeSpinAwardCount] = useState(0);
  const [showFreeSpinEnd, setShowFreeSpinEnd] = useState(false);
  const [lionPositions, setLionPositions] = useState<Set<string>>(new Set());
  const [slowMotionActive, setSlowMotionActive] = useState(false);
  const [lionCount, setLionCount] = useState(0);

  const reelDataRef = useRef<ReelData[]>([]);
  const animRef = useRef<number>(0);
  const spinActiveRef = useRef(false);
  const slowMoRef = useRef(false);
  const currentDecelDuration = useRef(DECEL_DURATION);
  const pendingFreeSpinsRef = useRef(0);

  useEffect(() => {
    SYMBOL_IMAGES.forEach(sym => {
      const img = new Image();
      img.src = sym.src;
    });
  }, []);

  const processSpinResult = useCallback((grid: number[][], isFreeSpinMode: boolean) => {
    const { wins: w, totalWin: tw } = calculateWins(grid, bet);
    const { count: lCount, positions: lPositions } = countLionsInGrid(grid);
    const awardedFreeSpins = getFreeSpinsCount(lCount);

    const lp = new Set<string>();
    lPositions.forEach(([rx, ry]) => lp.add(`${rx}-${ry}`));
    setLionPositions(lp);

    setTimeout(() => {
      setSpinning(false);
      setSlowMotionActive(false);
      slowMoRef.current = false;

      if (tw > 0) {
        setWins(w);
        setTotalWin(tw);
        setShowWin(true);
        const wp = new Set<string>();
        w.forEach(win => win.positions.forEach(([rx, ry]) => wp.add(`${rx}-${ry}`)));
        setWinPositions(wp);
        playSuccess();
        useSlots.setState(s => ({ balance: s.balance + tw, lastWin: tw }));
        if (isFreeSpinMode) {
          setFreeSpinWinnings(prev => prev + tw);
        }
      } else {
        useSlots.setState({ lastWin: 0 });
      }

      if (isFreeSpinMode) {
        setFreeSpins(prev => {
          const remaining = prev - 1;
          if (awardedFreeSpins > 0) {
            setTimeout(() => {
              setFreeSpinAwardCount(awardedFreeSpins);
              setShowFreeSpinTrigger(true);
              pendingFreeSpinsRef.current = awardedFreeSpins;
            }, tw > 0 ? 1500 : 300);
          } else if (remaining <= 0) {
            setTimeout(() => setShowFreeSpinEnd(true), 800);
          }
          return remaining;
        });
      } else if (awardedFreeSpins > 0) {
        setTimeout(() => {
          setFreeSpinAwardCount(awardedFreeSpins);
          setShowFreeSpinTrigger(true);
          pendingFreeSpinsRef.current = awardedFreeSpins;
        }, tw > 0 ? 1500 : 300);
      }
    }, 150);
  }, [bet, playSuccess]);

  const startSpin = useCallback(() => {
    if (spinning) return;
    if (showFreeSpinTrigger || showFreeSpinEnd) return;

    const isFreeSpinMode = freeSpins > 0;
    if (!isFreeSpinMode && balance < bet) return;

    if (!isFreeSpinMode) {
      useSlots.setState(s => ({ balance: s.balance - bet, lastWin: 0 }));
    }

    setShowWin(false);
    setWins([]);
    setTotalWin(0);
    setWinPositions(new Set());
    setLionPositions(new Set());
    setLionCount(0);
    setSlowMotionActive(false);
    slowMoRef.current = false;
    setSpinning(true);
    setReelsStopped(Array(REEL_COUNT).fill(false));
    playHit();

    const finalGrid: number[][] = [];
    for (let r = 0; r < REEL_COUNT; r++) {
      finalGrid.push(generateSymbols(ROW_COUNT));
    }

    const totalLions = countLionsInGrid(finalGrid);
    const willSlowMo = totalLions.count >= 2;

    const now = performance.now();
    const newReelData: ReelData[] = [];
    const newStrips: number[][] = [];

    for (let r = 0; r < REEL_COUNT; r++) {
      const strip: number[] = [];
      const finalStartIndex = STRIP_LENGTH - ROW_COUNT - VISIBLE_BUFFER;
      for (let i = 0; i < finalStartIndex; i++) {
        strip.push(getRandomSymbolIndex());
      }
      strip.push(...finalGrid[r]);
      while (strip.length < STRIP_LENGTH) {
        strip.push(getRandomSymbolIndex());
      }
      newStrips.push(strip);

      const targetStopOffset = finalStartIndex * SYMBOL_HEIGHT;

      newReelData.push({
        phase: ReelPhase.ACCELERATING,
        offset: 0,
        speed: 0,
        stripSymbols: strip,
        finalSymbols: finalGrid[r],
        phaseStartTime: now,
        targetStopOffset,
        decelStartOffset: 0,
        finalStartIndex,
      });
    }

    reelDataRef.current = newReelData;
    spinActiveRef.current = true;
    setReelStrips(newStrips);
    setReelOffsets(Array(REEL_COUNT).fill(0));

    const stagger = willSlowMo ? STOP_STAGGER_SLOW : STOP_STAGGER;
    const decelDur = willSlowMo ? DECEL_DURATION_SLOW : DECEL_DURATION;
    currentDecelDuration.current = decelDur;

    const stopTimes = Array.from({ length: REEL_COUNT }, (_, i) =>
      now + ACCEL_DURATION + 500 + i * stagger
    );

    let slowMoTriggered = false;
    let lionsRevealed = 0;

    const animate = (timestamp: number) => {
      if (!spinActiveRef.current) return;

      const data = reelDataRef.current;
      const newOffsets: number[] = [];
      const stoppedArr: boolean[] = [];

      for (let r = 0; r < REEL_COUNT; r++) {
        const rd = data[r];

        if (rd.phase === ReelPhase.IDLE) {
          newOffsets.push(rd.targetStopOffset);
          stoppedArr.push(true);

          if (willSlowMo && !slowMoTriggered) {
            const hasLion = rd.finalSymbols.includes(LION_INDEX);
            if (hasLion) lionsRevealed++;
            if (lionsRevealed >= 2 && !slowMoTriggered) {
              slowMoTriggered = true;
              slowMoRef.current = true;
              setSlowMotionActive(true);
              setLionCount(lionsRevealed);
            }
          }
          continue;
        }

        if (rd.phase === ReelPhase.ACCELERATING) {
          const elapsed = timestamp - rd.phaseStartTime;
          const t = Math.min(elapsed / ACCEL_DURATION, 1);
          rd.speed = MAX_SPEED * t;
          rd.offset += rd.speed;

          if (t >= 1) {
            rd.phase = ReelPhase.FULL_SPEED;
            rd.phaseStartTime = timestamp;
          }
        } else if (rd.phase === ReelPhase.FULL_SPEED) {
          const speed = slowMoRef.current ? MAX_SPEED * 0.35 : MAX_SPEED;
          rd.speed = speed;
          rd.offset += rd.speed;

          if (timestamp >= stopTimes[r]) {
            rd.phase = ReelPhase.DECELERATING;
            rd.phaseStartTime = timestamp;
            if (rd.offset > rd.targetStopOffset) {
              rd.offset = rd.targetStopOffset - SYMBOL_HEIGHT * 4;
            }
            rd.decelStartOffset = rd.offset;
          }
        } else if (rd.phase === ReelPhase.DECELERATING) {
          const elapsed = timestamp - rd.phaseStartTime;
          const dur = slowMoRef.current ? DECEL_DURATION_SLOW : currentDecelDuration.current;
          const t = Math.min(elapsed / dur, 1);
          const totalDist = rd.targetStopOffset - rd.decelStartOffset;

          const eased = easeOutBack(t);
          rd.offset = rd.decelStartOffset + totalDist * eased;

          if (t >= 1) {
            rd.offset = rd.targetStopOffset;
            rd.phase = ReelPhase.IDLE;
            rd.speed = 0;
          }
        }

        newOffsets.push(rd.offset);
        stoppedArr.push(rd.phase === ReelPhase.IDLE);
      }

      setReelOffsets([...newOffsets]);
      setReelsStopped([...stoppedArr]);

      lionsRevealed = 0;
      for (let r = 0; r < REEL_COUNT; r++) {
        if (data[r].phase === ReelPhase.IDLE && data[r].finalSymbols.includes(LION_INDEX)) {
          lionsRevealed++;
        }
      }
      if (lionsRevealed >= 2 && !slowMoTriggered && willSlowMo) {
        slowMoTriggered = true;
        slowMoRef.current = true;
        setSlowMotionActive(true);
        setLionCount(lionsRevealed);
      }
      if (lionsRevealed > 0) {
        setLionCount(lionsRevealed);
      }

      const allDone = stoppedArr.every(s => s);
      if (allDone) {
        spinActiveRef.current = false;
        const grid = data.map(rd => rd.finalSymbols);
        processSpinResult(grid, isFreeSpinMode);
      } else {
        animRef.current = requestAnimationFrame(animate);
      }
    };

    animRef.current = requestAnimationFrame(animate);
  }, [spinning, balance, bet, freeSpins, showFreeSpinTrigger, showFreeSpinEnd, playHit, processSpinResult]);

  const acceptFreeSpins = useCallback(() => {
    const awarded = pendingFreeSpinsRef.current;
    setShowFreeSpinTrigger(false);
    setFreeSpins(prev => prev + awarded);
    setFreeSpinTotal(prev => prev + awarded);
    if (freeSpinWinnings === 0 && freeSpins === 0) {
      setFreeSpinWinnings(0);
    }
  }, [freeSpins, freeSpinWinnings]);

  const closeFreeSpinEnd = useCallback(() => {
    setShowFreeSpinEnd(false);
    setFreeSpinTotal(0);
    setFreeSpinWinnings(0);
  }, []);

  useEffect(() => {
    if (freeSpins > 0 && !spinning && !showFreeSpinTrigger && !showFreeSpinEnd) {
      const timer = setTimeout(() => startSpin(), 800);
      return () => clearTimeout(timer);
    }
  }, [freeSpins, spinning, showFreeSpinTrigger, showFreeSpinEnd, startSpin]);

  useEffect(() => {
    return () => {
      spinActiveRef.current = false;
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const sparkleData = useMemo(() =>
    Array.from({ length: 30 }, () => ({
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: 3 + Math.random() * 4,
      duration: 1.5 + Math.random(),
      delay: Math.random() * 0.5,
    })), []);

  const gridWidth = REEL_COUNT * SYMBOL_WIDTH + (REEL_COUNT - 1) * REEL_GAP;
  const gridHeight = ROW_COUNT * SYMBOL_HEIGHT;
  const isFreeSpinMode = freeSpins > 0 || freeSpinTotal > 0;

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      position: "relative",
      overflow: "hidden",
      background: "#050510",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
    }}>
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: isFreeSpinMode
          ? "radial-gradient(ellipse at 50% 30%, rgba(218,165,32,0.15), transparent 60%), radial-gradient(ellipse at 50% 80%, rgba(255,100,0,0.1), transparent 50%)"
          : "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.15), transparent 60%), radial-gradient(ellipse at 50% 80%, rgba(255,140,0,0.08), transparent 50%)",
        transition: "background 1s ease",
      }} />

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: 1,
      }}>
        {useMemo(() => Array.from({ length: 20 }).map((_, i) => (
          <div key={i} style={{
            position: "absolute",
            left: `${(i * 17 + 5) % 100}%`,
            bottom: "-5%",
            width: `${2 + (i % 3) * 1.5}px`,
            height: `${2 + (i % 3) * 1.5}px`,
            borderRadius: "50%",
            background: i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#8a2be2" : "#ff8c00",
            boxShadow: `0 0 ${4 + i % 4}px currentColor`,
            animation: `slot2d-particle ${10 + i * 0.7}s ${-i * 1.2}s linear infinite`,
            opacity: 0,
          }} />
        )), [])}
      </div>

      {slowMotionActive && (
        <div style={{
          position: "absolute",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "radial-gradient(ellipse at 50% 50%, rgba(255,215,0,0.08), rgba(218,165,32,0.04), transparent 70%)",
          zIndex: 2,
          pointerEvents: "none",
          animation: "slot2d-slowmo-pulse 1.5s ease-in-out infinite",
        }} />
      )}

      <button
        onClick={onBack}
        style={{
          position: "absolute",
          top: "12px", left: "12px",
          background: "rgba(15,8,40,0.9)",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: "12px",
          padding: "10px 18px",
          color: "#fff", cursor: "pointer", fontSize: "14px",
          display: "flex", alignItems: "center", gap: "6px",
          backdropFilter: "blur(10px)",
          transition: "all 0.2s ease",
          zIndex: 50,
        }}
      >
        <span style={{ fontSize: "16px" }}>←</span>
        <span>Lobby</span>
      </button>

      <div style={{
        position: "relative",
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          width: `${gridWidth}px`,
          maxWidth: "95vw",
          padding: "10px 0 12px",
        }}>
          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
            border: "1px solid rgba(255,215,0,0.4)",
            borderRadius: "20px",
            padding: "8px 20px",
            display: "flex", alignItems: "center", gap: "8px",
          }}>
            <span style={{ fontSize: "16px" }}>💰</span>
            <span style={{ color: "#ffd700", fontSize: "18px", fontWeight: "bold" }}>
              ${balance.toFixed(2)}
            </span>
          </div>

          {isFreeSpinMode && (
            <div style={{
              background: "linear-gradient(135deg, rgba(218,165,32,0.3), rgba(255,140,0,0.3))",
              border: "2px solid #ffd700",
              borderRadius: "20px",
              padding: "6px 16px",
              display: "flex", alignItems: "center", gap: "8px",
              animation: "slot2d-free-badge 2s ease-in-out infinite",
              boxShadow: "0 0 20px rgba(255,215,0,0.3)",
            }}>
              <span style={{ fontSize: "16px" }}>🦁</span>
              <span style={{ color: "#ffd700", fontSize: "15px", fontWeight: "bold" }}>
                FREE SPINS: {freeSpins}
              </span>
            </div>
          )}

          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
            border: "1px solid rgba(138,43,226,0.4)",
            borderRadius: "20px",
            padding: "6px 8px",
            display: "flex", alignItems: "center", gap: "8px",
          }}>
            <button onClick={decreaseBet} disabled={spinning || isFreeSpinMode} style={{
              width: "32px", height: "32px",
              borderRadius: "50%",
              background: "rgba(138,43,226,0.3)",
              border: "1px solid rgba(138,43,226,0.5)",
              color: "#fff", fontSize: "18px",
              cursor: spinning || isFreeSpinMode ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: spinning || isFreeSpinMode ? 0.5 : 1,
            }}>−</button>
            <div style={{ textAlign: "center", minWidth: "70px" }}>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "9px", letterSpacing: "1px", textTransform: "uppercase" }}>BET</div>
              <div style={{ color: "#fff", fontSize: "16px", fontWeight: "bold" }}>${bet}</div>
            </div>
            <button onClick={increaseBet} disabled={spinning || isFreeSpinMode} style={{
              width: "32px", height: "32px",
              borderRadius: "50%",
              background: "rgba(138,43,226,0.3)",
              border: "1px solid rgba(138,43,226,0.5)",
              color: "#fff", fontSize: "18px",
              cursor: spinning || isFreeSpinMode ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: spinning || isFreeSpinMode ? 0.5 : 1,
            }}>+</button>
          </div>
        </div>

        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div className="slot2d-reel-frame" style={{
            position: "relative",
            padding: "6px",
            borderRadius: "12px",
            background: isFreeSpinMode
              ? "linear-gradient(135deg, #b8860b, #daa520, #ffd700, #ff8c00, #ffd700, #daa520, #b8860b)"
              : "linear-gradient(135deg, #b8860b, #daa520, #ffd700, #daa520, #b8860b)",
            boxShadow: isFreeSpinMode
              ? "0 0 40px rgba(255,215,0,0.4), 0 0 80px rgba(255,140,0,0.2), inset 0 2px 4px rgba(255,255,255,0.3)"
              : "0 0 30px rgba(218,165,32,0.3), 0 0 60px rgba(138,43,226,0.15), inset 0 2px 4px rgba(255,255,255,0.3)",
            transition: "box-shadow 0.5s ease",
          }}>
            <div style={{
              padding: "4px",
              borderRadius: "8px",
              background: "linear-gradient(135deg, #8b6914, #a0792c, #8b6914)",
              boxShadow: "inset 0 2px 6px rgba(0,0,0,0.5)",
            }}>
              <div style={{
                display: "flex",
                gap: `${REEL_GAP}px`,
                justifyContent: "center",
                overflow: "hidden",
                borderRadius: "6px",
                width: `${gridWidth}px`,
                height: `${gridHeight}px`,
                position: "relative",
                background: "linear-gradient(180deg, rgba(8,4,20,0.95), rgba(15,8,35,0.9), rgba(8,4,20,0.95))",
              }}>
                {reelStrips.map((strip, reelIndex) => {
                  const offset = reelOffsets[reelIndex];
                  const isStopped = reelsStopped[reelIndex];

                  const startIdx = Math.max(0, Math.floor(offset / SYMBOL_HEIGHT) - VISIBLE_BUFFER);
                  const endIdx = Math.min(strip.length, startIdx + TOTAL_VISIBLE + 2);
                  const visibleSlice = strip.slice(startIdx, endIdx);

                  return (
                    <div
                      key={reelIndex}
                      style={{
                        width: `${SYMBOL_WIDTH}px`,
                        height: `${gridHeight}px`,
                        overflow: "hidden",
                        position: "relative",
                      }}
                    >
                      <div style={{
                        position: "absolute",
                        top: 0, left: 0, width: "100%",
                        transform: `translateY(${-(offset - startIdx * SYMBOL_HEIGHT)}px)`,
                        willChange: "transform",
                      }}>
                        {visibleSlice.map((symIdx, sIdx) => {
                          const globalIdx = startIdx + sIdx;
                          const sym = SYMBOL_IMAGES[symIdx];

                          let isWinSymbol = false;
                          let isLionSymbol = false;
                          if (isStopped && !spinning) {
                            const rd = reelDataRef.current[reelIndex];
                            if (rd) {
                              const rowInGrid = globalIdx - rd.finalStartIndex;
                              if (rowInGrid >= 0 && rowInGrid < ROW_COUNT) {
                                isWinSymbol = winPositions.has(`${reelIndex}-${rowInGrid}`);
                                isLionSymbol = lionPositions.has(`${reelIndex}-${rowInGrid}`);
                              }
                            }
                          }

                          const isHighlighted = isWinSymbol || isLionSymbol;

                          return (
                            <div
                              key={`${reelIndex}-${globalIdx}`}
                              style={{
                                width: SYMBOL_WIDTH,
                                height: SYMBOL_HEIGHT,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                padding: "6px",
                                boxSizing: "border-box",
                                position: "relative",
                              }}
                            >
                              {isWinSymbol && (
                                <div style={{
                                  position: "absolute",
                                  top: 4, left: 4, right: 4, bottom: 4,
                                  borderRadius: "10px",
                                  border: "2px solid #ffd700",
                                  boxShadow: "0 0 15px rgba(255,215,0,0.6), inset 0 0 15px rgba(255,215,0,0.15)",
                                  animation: "slot2d-win-glow 1s ease-in-out infinite",
                                  zIndex: 5,
                                }} />
                              )}
                              {isLionSymbol && !isWinSymbol && (
                                <div style={{
                                  position: "absolute",
                                  top: 2, left: 2, right: 2, bottom: 2,
                                  borderRadius: "12px",
                                  border: "3px solid #ff8c00",
                                  boxShadow: "0 0 20px rgba(255,140,0,0.7), 0 0 40px rgba(255,215,0,0.3), inset 0 0 20px rgba(255,140,0,0.2)",
                                  animation: "slot2d-lion-glow 0.8s ease-in-out infinite",
                                  zIndex: 5,
                                }} />
                              )}
                              <img
                                src={sym.src}
                                alt={sym.name}
                                style={{
                                  width: "88%",
                                  height: "88%",
                                  objectFit: "contain",
                                  filter: isHighlighted ? "brightness(1.3) drop-shadow(0 0 10px rgba(255,215,0,0.6))" : "none",
                                  animation: isLionSymbol ? "slot2d-lion-bounce 0.8s ease-in-out infinite" : isWinSymbol ? "slot2d-sym-bounce 0.6s ease-in-out infinite" : "none",
                                }}
                                draggable={false}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <div style={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, height: "25px",
                  background: "linear-gradient(to bottom, rgba(5,3,15,0.9), transparent)",
                  zIndex: 10, pointerEvents: "none",
                }} />
                <div style={{
                  position: "absolute",
                  bottom: 0, left: 0, right: 0, height: "25px",
                  background: "linear-gradient(to top, rgba(5,3,15,0.9), transparent)",
                  zIndex: 10, pointerEvents: "none",
                }} />
              </div>
            </div>
          </div>
        </div>

        {slowMotionActive && spinning && (
          <div style={{
            position: "absolute",
            top: "-40px", left: "50%",
            transform: "translateX(-50%)",
            zIndex: 35,
            textAlign: "center",
            animation: "slot2d-slowmo-text 1s ease-out",
            pointerEvents: "none",
          }}>
            <div style={{
              background: "linear-gradient(135deg, rgba(255,215,0,0.2), rgba(255,140,0,0.2))",
              border: "1px solid rgba(255,215,0,0.5)",
              borderRadius: "20px",
              padding: "6px 20px",
              boxShadow: "0 0 20px rgba(255,215,0,0.3)",
            }}>
              <span style={{
                color: "#ffd700",
                fontSize: "14px",
                fontWeight: "bold",
                letterSpacing: "3px",
                animation: "slot2d-text-pulse 1s ease-in-out infinite",
              }}>
                🦁 {lionCount} LIONS...
              </span>
            </div>
          </div>
        )}

        {showWin && totalWin > 0 && (
          <div style={{
            position: "absolute",
            top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 30,
            textAlign: "center",
            animation: "slot2d-win-popup 0.5s ease-out",
            pointerEvents: "none",
          }}>
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.95), rgba(25,12,55,0.95))",
              border: "2px solid #ffd700",
              borderRadius: "20px",
              padding: "20px 40px",
              boxShadow: "0 0 40px rgba(255,215,0,0.4), 0 0 80px rgba(138,43,226,0.3)",
            }}>
              <div style={{
                color: "#ffd700", fontSize: "14px",
                letterSpacing: "4px", textTransform: "uppercase", marginBottom: "4px",
              }}>YOU WIN</div>
              <div style={{
                fontSize: "36px", fontWeight: "900",
                background: "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 2px 8px rgba(255,215,0,0.5))",
              }}>${totalWin.toFixed(2)}</div>
              {wins.map((w, i) => (
                <div key={i} style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px", marginTop: "4px" }}>
                  {w.count}x {SYMBOL_IMAGES.find(s => s.id === w.symbolId)?.name} — Row {w.row + 1}
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "16px",
          marginTop: "16px",
        }}>
          <div style={{
            textAlign: "center",
            background: "rgba(15,8,40,0.8)",
            borderRadius: "12px",
            padding: "6px 16px",
            border: "1px solid rgba(138,43,226,0.3)",
          }}>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: "9px", letterSpacing: "1px" }}>LAST WIN</div>
            <div style={{ color: totalWin > 0 ? "#ffd700" : "rgba(255,255,255,0.5)", fontSize: "14px", fontWeight: "bold" }}>
              ${totalWin > 0 ? totalWin.toFixed(2) : "0.00"}
            </div>
          </div>

          <button
            onClick={startSpin}
            disabled={spinning || (!isFreeSpinMode && balance < bet) || showFreeSpinTrigger || showFreeSpinEnd}
            style={{
              width: "90px", height: "90px",
              borderRadius: "50%",
              border: "3px solid",
              borderColor: spinning ? "rgba(100,100,100,0.5)" : isFreeSpinMode ? "#ff8c00" : "#ffd700",
              background: spinning
                ? "linear-gradient(135deg, rgba(60,60,60,0.8), rgba(40,40,40,0.8))"
                : isFreeSpinMode
                  ? "linear-gradient(135deg, rgba(218,165,32,0.8), rgba(200,140,0,0.8))"
                  : "linear-gradient(135deg, rgba(138,43,226,0.8), rgba(100,30,180,0.8))",
              cursor: spinning ? "not-allowed" : "pointer",
              padding: 0, overflow: "hidden",
              boxShadow: spinning ? "none" : isFreeSpinMode
                ? "0 0 30px rgba(255,215,0,0.5), 0 0 60px rgba(255,140,0,0.3)"
                : "0 0 25px rgba(138,43,226,0.5), 0 0 50px rgba(255,215,0,0.2)",
              transition: "all 0.3s ease",
              display: "flex", alignItems: "center", justifyContent: "center",
              animation: !spinning && !showFreeSpinTrigger && !showFreeSpinEnd
                ? isFreeSpinMode ? "slot2d-free-spin-pulse 1s ease-in-out infinite" : "slot2d-spin-pulse 2s ease-in-out infinite"
                : "none",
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
                animation: spinning ? "slot2d-spin-rotate 1s linear infinite" : "none",
              }}
            />
          </button>

          <div style={{
            textAlign: "center",
            background: "rgba(15,8,40,0.8)",
            borderRadius: "12px",
            padding: "6px 16px",
            border: "1px solid rgba(138,43,226,0.3)",
          }}>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: "9px", letterSpacing: "1px" }}>LINES</div>
            <div style={{ color: "#fff", fontSize: "14px", fontWeight: "bold" }}>3</div>
          </div>
        </div>
      </div>

      {showFreeSpinTrigger && (
        <div style={{
          position: "fixed",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(0,0,0,0.75)",
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          animation: "slot2d-overlay-in 0.4s ease-out",
        }}>
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            overflow: "hidden",
            pointerEvents: "none",
          }}>
            {sparkleData.map((sp, i) => (
              <div key={i} style={{
                position: "absolute",
                left: `${sp.left}%`,
                top: `${sp.top}%`,
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                borderRadius: "50%",
                background: i % 2 === 0 ? "#ffd700" : "#ff8c00",
                boxShadow: `0 0 ${8 + i % 5}px ${i % 2 === 0 ? "#ffd700" : "#ff8c00"}`,
                animation: `slot2d-trigger-sparkle ${sp.duration}s ${sp.delay}s ease-in-out infinite`,
              }} />
            ))}
          </div>

          <div style={{
            textAlign: "center",
            animation: "slot2d-trigger-popup 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
            zIndex: 101,
          }}>
            <div style={{
              fontSize: "60px",
              marginBottom: "10px",
              animation: "slot2d-lion-bounce 1s ease-in-out infinite",
              filter: "drop-shadow(0 0 20px rgba(255,215,0,0.6))",
            }}>🦁</div>
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.95), rgba(30,15,60,0.95))",
              border: "3px solid #ffd700",
              borderRadius: "24px",
              padding: "30px 50px",
              boxShadow: "0 0 60px rgba(255,215,0,0.5), 0 0 120px rgba(138,43,226,0.3), inset 0 0 30px rgba(255,215,0,0.05)",
            }}>
              <div style={{
                color: "#ffd700",
                fontSize: "16px",
                letterSpacing: "5px",
                textTransform: "uppercase",
                marginBottom: "8px",
                animation: "slot2d-text-pulse 1.5s ease-in-out infinite",
              }}>FREE SPINS</div>
              <div style={{
                fontSize: "56px",
                fontWeight: "900",
                background: "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                backgroundSize: "200% 100%",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 4px 12px rgba(255,215,0,0.5))",
                animation: "slot2d-number-glow 2s linear infinite",
                lineHeight: 1.1,
              }}>{freeSpinAwardCount}</div>
              <div style={{
                color: "rgba(255,255,255,0.7)",
                fontSize: "13px",
                marginTop: "6px",
                letterSpacing: "2px",
              }}>FREE GAMES AWARDED!</div>

              <button
                onClick={acceptFreeSpins}
                style={{
                  marginTop: "20px",
                  padding: "12px 40px",
                  background: "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                  backgroundSize: "200% 100%",
                  border: "2px solid rgba(255,255,255,0.3)",
                  borderRadius: "30px",
                  color: "#000",
                  fontSize: "16px",
                  fontWeight: "bold",
                  letterSpacing: "3px",
                  cursor: "pointer",
                  boxShadow: "0 4px 20px rgba(255,215,0,0.4)",
                  animation: "slot2d-btn-shimmer 2s linear infinite",
                  transition: "transform 0.2s ease",
                }}
              >
                START
              </button>
            </div>
          </div>
        </div>
      )}

      {showFreeSpinEnd && (
        <div style={{
          position: "fixed",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(0,0,0,0.8)",
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          animation: "slot2d-overlay-in 0.4s ease-out",
        }}>
          <div style={{
            textAlign: "center",
            animation: "slot2d-trigger-popup 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}>
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.95), rgba(30,15,60,0.95))",
              border: "3px solid #ffd700",
              borderRadius: "24px",
              padding: "30px 50px",
              boxShadow: "0 0 60px rgba(255,215,0,0.5), 0 0 120px rgba(138,43,226,0.3)",
            }}>
              <div style={{
                color: "#ffd700",
                fontSize: "16px",
                letterSpacing: "5px",
                textTransform: "uppercase",
                marginBottom: "4px",
              }}>FREE SPINS COMPLETE</div>
              <div style={{
                color: "rgba(255,255,255,0.6)",
                fontSize: "12px",
                marginBottom: "12px",
              }}>{freeSpinTotal} Free Games Played</div>
              <div style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: "12px",
                letterSpacing: "2px",
                marginBottom: "4px",
              }}>TOTAL WON</div>
              <div style={{
                fontSize: "48px",
                fontWeight: "900",
                background: "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 4px 12px rgba(255,215,0,0.5))",
                lineHeight: 1.1,
              }}>${freeSpinWinnings.toFixed(2)}</div>

              <button
                onClick={closeFreeSpinEnd}
                style={{
                  marginTop: "20px",
                  padding: "12px 40px",
                  background: "linear-gradient(135deg, #8a2be2, #6a1b9a)",
                  border: "2px solid rgba(255,255,255,0.2)",
                  borderRadius: "30px",
                  color: "#fff",
                  fontSize: "14px",
                  fontWeight: "bold",
                  letterSpacing: "3px",
                  cursor: "pointer",
                  boxShadow: "0 4px 20px rgba(138,43,226,0.4)",
                  transition: "transform 0.2s ease",
                }}
              >
                CONTINUE
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slot2d-particle {
          0% { transform: translateY(0); opacity: 0; }
          10% { opacity: 0.6; }
          90% { opacity: 0.4; }
          100% { transform: translateY(-110vh); opacity: 0; }
        }
        @keyframes slot2d-win-glow {
          0%, 100% { box-shadow: 0 0 10px rgba(255,215,0,0.4), inset 0 0 10px rgba(255,215,0,0.1); }
          50% { box-shadow: 0 0 25px rgba(255,215,0,0.8), inset 0 0 25px rgba(255,215,0,0.2); }
        }
        @keyframes slot2d-lion-glow {
          0%, 100% { box-shadow: 0 0 15px rgba(255,140,0,0.5), 0 0 30px rgba(255,215,0,0.2), inset 0 0 15px rgba(255,140,0,0.1); border-color: #ff8c00; }
          50% { box-shadow: 0 0 30px rgba(255,140,0,0.8), 0 0 60px rgba(255,215,0,0.4), inset 0 0 30px rgba(255,140,0,0.2); border-color: #ffd700; }
        }
        @keyframes slot2d-sym-bounce {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        @keyframes slot2d-lion-bounce {
          0%, 100% { transform: scale(1) rotate(-2deg); }
          50% { transform: scale(1.12) rotate(2deg); }
        }
        @keyframes slot2d-win-popup {
          0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; }
          60% { transform: translate(-50%, -50%) scale(1.1); }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
        @keyframes slot2d-spin-pulse {
          0%, 100% { box-shadow: 0 0 25px rgba(138,43,226,0.5), 0 0 50px rgba(255,215,0,0.2); }
          50% { box-shadow: 0 0 35px rgba(138,43,226,0.7), 0 0 70px rgba(255,215,0,0.35); transform: scale(1.05); }
        }
        @keyframes slot2d-free-spin-pulse {
          0%, 100% { box-shadow: 0 0 30px rgba(255,215,0,0.5), 0 0 60px rgba(255,140,0,0.3); }
          50% { box-shadow: 0 0 50px rgba(255,215,0,0.8), 0 0 90px rgba(255,140,0,0.5); transform: scale(1.08); }
        }
        @keyframes slot2d-spin-rotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes slot2d-free-badge {
          0%, 100% { box-shadow: 0 0 15px rgba(255,215,0,0.2); }
          50% { box-shadow: 0 0 30px rgba(255,215,0,0.5); }
        }
        @keyframes slot2d-slowmo-pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.7; }
        }
        @keyframes slot2d-slowmo-text {
          0% { transform: translateX(-50%) translateY(10px); opacity: 0; }
          100% { transform: translateX(-50%) translateY(0); opacity: 1; }
        }
        @keyframes slot2d-text-pulse {
          0%, 100% { opacity: 0.8; }
          50% { opacity: 1; text-shadow: 0 0 20px rgba(255,215,0,0.6); }
        }
        @keyframes slot2d-overlay-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes slot2d-trigger-popup {
          0% { transform: scale(0.3); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes slot2d-trigger-sparkle {
          0%, 100% { opacity: 0; transform: scale(0.5); }
          50% { opacity: 1; transform: scale(1.2); }
        }
        @keyframes slot2d-number-glow {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes slot2d-btn-shimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
      `}</style>
    </div>
  );
}
