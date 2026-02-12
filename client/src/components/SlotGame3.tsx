import { useState, useEffect, useRef, useCallback, useMemo, useLayoutEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";
import BigWinAnimation from "./BigWinAnimation";
import gsap from "gsap";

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

const SYMBOLS = [
  { id: "7lucky", src: "/images/slots3/7lucky.png", name: "Lucky 7", pay3: 30, pay4: 100, pay5: 500, weight: 3 },
  { id: "diamond", src: "/images/slots3/brilliant-diamond.png", name: "Diamond", pay3: 25, pay4: 80, pay5: 400, weight: 4 },
  { id: "ruby", src: "/images/slots3/ruby.png", name: "Ruby", pay3: 20, pay4: 60, pay5: 300, weight: 5 },
  { id: "sapphire", src: "/images/slots3/sapphire.png", name: "Sapphire", pay3: 15, pay4: 50, pay5: 200, weight: 7 },
  { id: "emerald", src: "/images/slots3/emerald.png", name: "Emerald", pay3: 12, pay4: 40, pay5: 150, weight: 8 },
  { id: "amethyst", src: "/images/slots3/amethyst.png", name: "Amethyst", pay3: 10, pay4: 30, pay5: 100, weight: 10 },
  { id: "3bar", src: "/images/slots3/classic-3bar.png", name: "Triple BAR", pay3: 8, pay4: 20, pay5: 80, weight: 14 },
  { id: "2bar", src: "/images/slots3/classic-2bar.png", name: "Double BAR", pay3: 5, pay4: 15, pay5: 60, weight: 18 },
  { id: "1bar", src: "/images/slots3/classic-1bar.png", name: "BAR", pay3: 3, pay4: 10, pay5: 40, weight: 22 },
  { id: "wild", src: "/images/slots3/wild-star.png", name: "WILD", pay3: 50, pay4: 200, pay5: 1000, weight: 3 },
];

const WILD_INDEX = 9;
const REEL_COUNT = 5;
const ROW_COUNT = 3;
const SYMBOL_SIZE = 140;
const REEL_GAP = 8;
const VISIBLE_BUFFER = 2;
const TOTAL_VISIBLE = ROW_COUNT + VISIBLE_BUFFER * 2;
const STRIP_LENGTH = 40;
const PAYLINE_COUNT = 25;

const COIN_VALUES = [0.01, 0.02, 0.05, 0.10, 0.25, 0.50, 1.00];
const MAX_BET_LEVEL = 10;

const TOTAL_WEIGHT = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);

const PAYLINES: number[][] = [
  [1,1,1,1,1], [0,0,0,0,0], [2,2,2,2,2],
  [0,1,2,1,0], [2,1,0,1,2],
  [0,0,1,0,0], [2,2,1,2,2],
  [1,0,0,0,1], [1,2,2,2,1],
  [0,1,1,1,0], [2,1,1,1,2],
  [1,0,1,0,1], [1,2,1,2,1],
  [0,1,0,1,0], [2,1,2,1,2],
  [0,0,2,0,0], [2,2,0,2,2],
  [1,1,0,1,1], [1,1,2,1,1],
  [0,2,0,2,0], [2,0,2,0,2],
  [0,2,2,2,0], [2,0,0,0,2],
  [0,0,1,2,2], [2,2,1,0,0],
];

function getRandomSymbolIndex(): number {
  let rand = Math.random() * TOTAL_WEIGHT;
  for (let i = 0; i < SYMBOLS.length; i++) {
    rand -= SYMBOLS[i].weight;
    if (rand <= 0) return i;
  }
  return 0;
}

function generateSymbols(count: number): number[] {
  return Array.from({ length: count }, () => getRandomSymbolIndex());
}

interface WinLine {
  lineIndex: number;
  count: number;
  symbolId: string;
  positions: [number, number][];
  payout: number;
}

function getSymbolPayout(symIdx: number, count: number): number {
  const sym = SYMBOLS[symIdx];
  if (count === 3) return sym.pay3;
  if (count === 4) return sym.pay4;
  if (count >= 5) return sym.pay5;
  return 0;
}

function calculateWins(grid: number[][], lineBet: number): { wins: WinLine[]; totalWin: number } {
  const wins: WinLine[] = [];
  let totalWin = 0;

  for (let lineIdx = 0; lineIdx < PAYLINES.length; lineIdx++) {
    const line = PAYLINES[lineIdx];
    let baseSymbol = grid[0][line[0]];
    if (baseSymbol === WILD_INDEX) {
      for (let reel = 1; reel < REEL_COUNT; reel++) {
        const s = grid[reel][line[reel]];
        if (s !== WILD_INDEX) {
          baseSymbol = s;
          break;
        }
      }
    }

    let count = 0;
    const positions: [number, number][] = [];
    let hasWild = false;

    for (let reel = 0; reel < REEL_COUNT; reel++) {
      const sym = grid[reel][line[reel]];
      if (sym === baseSymbol || sym === WILD_INDEX) {
        count++;
        positions.push([reel, line[reel]]);
        if (sym === WILD_INDEX) hasWild = true;
      } else {
        break;
      }
    }

    if (count >= 3) {
      const basePay = getSymbolPayout(baseSymbol, count);
      const wildMultiplier = hasWild ? 2 : 1;
      const payout = lineBet * basePay * wildMultiplier;
      totalWin += payout;
      wins.push({ lineIndex: lineIdx, count, symbolId: SYMBOLS[baseSymbol].id, positions, payout });
    }
  }

  return { wins, totalWin };
}

enum ReelPhase { IDLE, ACCELERATING, FULL_SPEED, DECELERATING }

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

const ACCEL_DURATION = 350;
const MAX_SPEED = 45;
const DECEL_DURATION = 700;
const STOP_STAGGER = 280;

export default function SlotGame3({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const { playReelSpin, playReelStop, playImpact, playWin, playBigWin, playBetChange, playWhoosh, playCoinExplosion, isMuted, toggleMute } = useAudio();

  const { w, h } = useResponsiveSize();
  const isRotatedMobile = window.innerWidth < 1024 && window.innerHeight > window.innerWidth && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const isMobile = w < 800 || isRotatedMobile;

  const [coinValueIdx, setCoinValueIdx] = useState(2);
  const [betLevel, setBetLevel] = useState(1);
  const coinValue = COIN_VALUES[coinValueIdx];
  const lineBet = coinValue * betLevel;
  const totalBet = lineBet * PAYLINE_COUNT;

  const [spinning, setSpinning] = useState(false);
  const [reelStrips, setReelStrips] = useState<number[][]>(() =>
    Array.from({ length: REEL_COUNT }, () => generateSymbols(STRIP_LENGTH))
  );
  const [reelOffsets, setReelOffsets] = useState<number[]>(Array(REEL_COUNT).fill(0));
  const [reelsStopped, setReelsStopped] = useState<boolean[]>(() => Array(REEL_COUNT).fill(true));

  const [wins, setWins] = useState<WinLine[]>([]);
  const [totalWin, setTotalWin] = useState(0);
  const [showWin, setShowWin] = useState(false);
  const [winPositions, setWinPositions] = useState<Set<string>>(new Set());
  const [reelStopFlash, setReelStopFlash] = useState<number>(-1);

  const [expandingWildReels, setExpandingWildReels] = useState<number[]>([]);
  const [expandAnimating, setExpandAnimating] = useState(false);
  const [isReSpin, setIsReSpin] = useState(false);
  const [reSpinPending, setReSpinPending] = useState(false);

  const [showBigWinAnim, setShowBigWinAnim] = useState(false);
  const [bigWinAmount, setBigWinAmount] = useState(0);

  const reelDataRef = useRef<ReelData[]>([]);
  const spinActiveRef = useRef(false);
  const reelContainerRefs = useRef<(HTMLDivElement | null)[]>(Array(REEL_COUNT).fill(null));
  const reelOffsetsRef = useRef<number[]>(Array(REEL_COUNT).fill(0));
  const scaleRef = useRef(1);
  const gsapTimelinesRef = useRef<gsap.core.Timeline[]>([]);
  const [reelBlurIntensity, setReelBlurIntensity] = useState<number[]>(Array(REEL_COUNT).fill(0));
  const pendingGridRef = useRef<number[][] | null>(null);

  useEffect(() => {
    SYMBOLS.forEach(sym => {
      const img = new Image();
      img.src = sym.src;
    });
    const frameImg = new Image();
    frameImg.src = "/images/slots3/frame.png";
  }, []);

  const reelGap = isMobile ? 3 : REEL_GAP;
  const topBarHeight = isMobile ? 32 : 50;
  const bottomControlsHeight = isMobile ? 58 : 90;
  const framePadding = isMobile ? 10 : 28;
  const availableHeight = h - topBarHeight - bottomControlsHeight - framePadding;
  const maxSymFromHeight = Math.floor(availableHeight / ROW_COUNT);
  const maxGridWidth = Math.min(w - (isMobile ? 12 : 24), 740);
  const maxSymFromWidth = Math.floor((maxGridWidth - (REEL_COUNT - 1) * reelGap) / REEL_COUNT);
  const actualSymSize = Math.max(40, Math.min(maxSymFromWidth, maxSymFromHeight, SYMBOL_SIZE));

  useEffect(() => {
    scaleRef.current = actualSymSize / SYMBOL_SIZE;
  }, [actualSymSize]);

  const gridWidth = actualSymSize * REEL_COUNT + (REEL_COUNT - 1) * reelGap;
  const gridHeight = actualSymSize * ROW_COUNT;

  const triggerReelStopEffect = useCallback((reelIdx: number) => {
    playReelStop();
    setReelStopFlash(reelIdx);
    setTimeout(() => setReelStopFlash(-1), 200);
  }, [playReelStop]);

  const processSpinResult = useCallback((grid: number[][], isRespin: boolean) => {
    const { wins: w, totalWin: tw } = calculateWins(grid, lineBet);

    const wildReels: number[] = [];
    for (let r = 0; r < REEL_COUNT; r++) {
      for (let row = 0; row < ROW_COUNT; row++) {
        if (grid[r][row] === WILD_INDEX) {
          if (!wildReels.includes(r)) wildReels.push(r);
        }
      }
    }

    if (wildReels.length > 0 && !isRespin) {
      for (const r of wildReels) {
        for (let row = 0; row < ROW_COUNT; row++) {
          grid[r][row] = WILD_INDEX;
        }
      }
      setExpandingWildReels(wildReels);
      setExpandAnimating(true);

      setTimeout(() => {
        setExpandAnimating(false);
        const { wins: w2, totalWin: tw2 } = calculateWins(grid, lineBet);

        if (tw2 > 0) {
          const posSet = new Set<string>();
          w2.forEach(win => win.positions.forEach(([r, row]) => posSet.add(`${r},${row}`)));
          setWins(w2);
          setTotalWin(tw2);
          setWinPositions(posSet);
          setShowWin(true);

          useSlots.setState(s => ({
            balance: s.balance + tw2,
            lastWin: tw2,
          }));

          const winMultiple = tw2 / totalBet;
          if (winMultiple >= 15) {
            playBigWin();
            playImpact();
            setBigWinAmount(tw2);
            setShowBigWinAnim(true);
          } else {
            playWin();
          }
        }

        setReSpinPending(true);
      }, 800);
      return;
    }

    if (tw > 0) {
      const posSet = new Set<string>();
      w.forEach(win => win.positions.forEach(([r, row]) => posSet.add(`${r},${row}`)));
      setWins(w);
      setTotalWin(tw);
      setWinPositions(posSet);
      setShowWin(true);

      useSlots.setState(s => ({
        balance: s.balance + tw,
        lastWin: tw,
      }));

      const winMultiple = tw / totalBet;
      if (winMultiple >= 15) {
        playBigWin();
        playImpact();
        setBigWinAmount(tw);
        setShowBigWinAnim(true);
      } else {
        playWin();
      }
    }

    setSpinning(false);
    setExpandingWildReels([]);
    setIsReSpin(false);
  }, [lineBet, totalBet, playWin, playBigWin, playImpact]);

  useEffect(() => {
    if (reSpinPending) {
      setReSpinPending(false);
      setTimeout(() => {
        setIsReSpin(true);
        doSpin(true);
      }, 600);
    }
  }, [reSpinPending]);

  const doSpin = useCallback((isRespin = false) => {
    const finalGrid: number[][] = [];
    for (let r = 0; r < REEL_COUNT; r++) {
      if (isRespin && expandingWildReels.includes(r)) {
        finalGrid.push(Array(ROW_COUNT).fill(WILD_INDEX));
      } else {
        finalGrid.push(generateSymbols(ROW_COUNT));
      }
    }

    pendingGridRef.current = finalGrid;

    const newStrips: number[][] = [];
    const newReelData: ReelData[] = [];

    for (let r = 0; r < REEL_COUNT; r++) {
      const strip: number[] = [];
      const finalVisibleIndex = STRIP_LENGTH - ROW_COUNT - VISIBLE_BUFFER;
      for (let i = 0; i < finalVisibleIndex; i++) {
        strip.push(getRandomSymbolIndex());
      }
      for (let i = 0; i < VISIBLE_BUFFER; i++) {
        strip.push(getRandomSymbolIndex());
      }
      strip.push(...finalGrid[r]);
      while (strip.length < STRIP_LENGTH + VISIBLE_BUFFER) {
        strip.push(getRandomSymbolIndex());
      }
      newStrips.push(strip);

      const targetStopOffset = finalVisibleIndex * SYMBOL_SIZE;

      newReelData.push({
        phase: ReelPhase.ACCELERATING,
        offset: 0,
        speed: 0,
        stripSymbols: strip,
        finalSymbols: finalGrid[r],
        phaseStartTime: 0,
        targetStopOffset,
        decelStartOffset: 0,
        finalStartIndex: finalVisibleIndex,
      });
    }

    reelDataRef.current = newReelData;
    spinActiveRef.current = true;
    setReelStrips(newStrips);
    setReelOffsets(Array(REEL_COUNT).fill(0));
    setReelsStopped(Array(REEL_COUNT).fill(false));

    gsapTimelinesRef.current.forEach(tl => tl.kill());
    gsapTimelinesRef.current = [];

    const reelStoppedFlags = Array(REEL_COUNT).fill(false);
    let completedReels = 0;
    const blurState = Array(REEL_COUNT).fill(0);

    for (let r = 0; r < REEL_COUNT; r++) {
      const rd = newReelData[r];
      const el = reelContainerRefs.current[r];
      if (!el) continue;

      const tl = gsap.timeline();
      const proxy = { offset: 0, blur: 0 };
      const baseDelay = r * (STOP_STAGGER / 1000) * 0.1;
      const totalFullSpeedDur = 0.5;

      tl.to(proxy, {
        offset: MAX_SPEED * (ACCEL_DURATION / 16),
        duration: ACCEL_DURATION / 1000,
        ease: "power2.in",
        delay: baseDelay,
        onUpdate: () => {
          rd.offset = proxy.offset;
          rd.phase = ReelPhase.ACCELERATING;
          const s = scaleRef.current;
          el.style.transform = `translateY(${-proxy.offset * s}px)`;
          reelOffsetsRef.current[r] = proxy.offset;
        },
      });

      tl.to(proxy, {
        blur: 1,
        duration: 0.15,
        ease: "power1.in",
        onUpdate: () => {
          blurState[r] = proxy.blur;
          setReelBlurIntensity([...blurState]);
        },
      }, "<0.1");

      const fullSpeedTarget = rd.targetStopOffset - SYMBOL_SIZE * 3;
      tl.to(proxy, {
        offset: fullSpeedTarget,
        duration: totalFullSpeedDur + r * 0.18,
        ease: "none",
        onUpdate: () => {
          rd.offset = proxy.offset;
          rd.phase = ReelPhase.FULL_SPEED;
          const s = scaleRef.current;
          el.style.transform = `translateY(${-proxy.offset * s}px)`;
          reelOffsetsRef.current[r] = proxy.offset;
        },
      });

      const finalDur = DECEL_DURATION / 1000;
      tl.to(proxy, {
        offset: rd.targetStopOffset + SYMBOL_SIZE * 0.08,
        duration: finalDur * 0.85,
        ease: "power3.out",
        onUpdate: () => {
          rd.offset = proxy.offset;
          rd.phase = ReelPhase.DECELERATING;
          const s = scaleRef.current;
          el.style.transform = `translateY(${-proxy.offset * s}px)`;
          reelOffsetsRef.current[r] = proxy.offset;
        },
      });

      tl.to(proxy, {
        blur: 0,
        duration: 0.2,
        ease: "power2.out",
        onUpdate: () => {
          blurState[r] = proxy.blur;
          setReelBlurIntensity([...blurState]);
        },
      }, "<0.1");

      tl.to(proxy, {
        offset: rd.targetStopOffset,
        duration: finalDur * 0.15,
        ease: "back.out(3)",
        onUpdate: () => {
          rd.offset = proxy.offset;
          const s = scaleRef.current;
          el.style.transform = `translateY(${-proxy.offset * s}px)`;
          reelOffsetsRef.current[r] = proxy.offset;
        },
        onComplete: () => {
          rd.offset = rd.targetStopOffset;
          rd.phase = ReelPhase.IDLE;
          rd.speed = 0;
          reelStoppedFlags[r] = true;
          completedReels++;

          triggerReelStopEffect(r);

          if (completedReels >= REEL_COUNT) {
            spinActiveRef.current = false;
            setReelOffsets([...reelOffsetsRef.current]);
            setReelsStopped(Array(REEL_COUNT).fill(true));
            const grid = newReelData.map(rd2 => rd2.finalSymbols);
            processSpinResult(grid, isRespin);
          }
        },
      });

      gsapTimelinesRef.current.push(tl);
    }
  }, [expandingWildReels, triggerReelStopEffect, processSpinResult]);

  const startSpin = useCallback(() => {
    if (spinning) return;
    if (balance < totalBet) return;

    useSlots.setState(s => ({ balance: s.balance - totalBet, lastWin: 0 }));

    setShowWin(false);
    setWins([]);
    setTotalWin(0);
    setWinPositions(new Set());
    setExpandingWildReels([]);
    setExpandAnimating(false);
    setIsReSpin(false);
    setSpinning(true);
    playReelSpin();
    playWhoosh();

    doSpin(false);
  }, [spinning, balance, totalBet, playReelSpin, playWhoosh, doSpin]);

  useEffect(() => {
    return () => {
      spinActiveRef.current = false;
      gsapTimelinesRef.current.forEach(tl => tl.kill());
      gsapTimelinesRef.current = [];
    };
  }, []);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "#050510",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      <BigWinAnimation
        visible={showBigWinAnim}
        winAmount={bigWinAmount}
        onComplete={() => {
          setShowBigWinAnim(false);
          setBigWinAmount(0);
        }}
      />

      <button
        onClick={onBack}
        style={{
          position: "absolute",
          top: isMobile ? "6px" : "12px", left: isMobile ? "6px" : "12px",
          background: "rgba(15,8,40,0.9)",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: isMobile ? "8px" : "12px",
          padding: isMobile ? "6px 10px" : "10px 18px",
          color: "#fff", cursor: "pointer", fontSize: isMobile ? "11px" : "14px",
          display: "flex", alignItems: "center", gap: "4px",
          backdropFilter: "blur(10px)",
          transition: "all 0.2s ease",
          zIndex: 50,
        }}
      >
        <span style={{ fontSize: isMobile ? "12px" : "16px" }}>←</span>
        {!isMobile && <span>Lobby</span>}
      </button>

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

      {isReSpin && (
        <div style={{
          position: "absolute",
          top: isMobile ? "50px" : "60px",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 50,
          padding: "6px 20px",
          borderRadius: "20px",
          background: "linear-gradient(135deg, rgba(255,140,0,0.9), rgba(255,69,0,0.9))",
          border: "2px solid #ffd700",
          color: "#fff",
          fontWeight: 800,
          fontSize: isMobile ? "14px" : "18px",
          letterSpacing: "2px",
          boxShadow: "0 0 20px rgba(255,140,0,0.6)",
          animation: "s3-pulse 0.8s ease-in-out infinite alternate",
        }}>
          RE-SPIN!
        </div>
      )}

      <div style={{
        flexShrink: 0,
        zIndex: 10,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        width: "100%",
        maxWidth: "95vw",
        margin: "0 auto",
        padding: isRotatedMobile ? "4px 8px" : isMobile ? "6px 10px" : "10px 16px",
        boxSizing: "border-box",
      }}>
          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
            border: "1px solid rgba(255,215,0,0.4)",
            borderRadius: isMobile ? "10px" : "20px",
            padding: isRotatedMobile ? "2px 8px" : isMobile ? "4px 10px" : "8px 20px",
            display: "flex", alignItems: "center", gap: isMobile ? "4px" : "8px",
          }}>
            <span style={{ fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "16px" }}>💰</span>
            <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "11px" : isMobile ? "13px" : "18px", fontWeight: "bold" }}>
              ${balance.toFixed(2)}
            </span>
          </div>

          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
            border: "1px solid rgba(138,43,226,0.4)",
            borderRadius: isMobile ? "10px" : "20px",
            padding: isRotatedMobile ? "2px 4px" : isMobile ? "3px 5px" : "6px 8px",
            display: "flex", alignItems: "center", gap: isMobile ? "3px" : "8px",
          }}>
            <button onClick={() => {
              if (coinValueIdx > 0) { setCoinValueIdx(i => i - 1); playBetChange(); }
              else if (betLevel > 1) { setBetLevel(l => l - 1); setCoinValueIdx(COIN_VALUES.length - 1); playBetChange(); }
            }} disabled={spinning} style={{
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
              <div style={{ color: "#fff", fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "15px", fontWeight: "bold" }}>{totalBet.toFixed(2)}</div>
              <div style={{ color: "rgba(255,255,255,0.35)", fontSize: isRotatedMobile ? "5px" : isMobile ? "6px" : "7px" }}>LV{betLevel} · {coinValue.toFixed(2)}</div>
            </div>
            <button onClick={() => {
              if (coinValueIdx < COIN_VALUES.length - 1) { setCoinValueIdx(i => i + 1); playBetChange(); }
              else if (betLevel < MAX_BET_LEVEL) { setBetLevel(l => l + 1); setCoinValueIdx(0); playBetChange(); }
            }} disabled={spinning} style={{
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

      <div style={{
        flex: 1,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}>

      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}>
        <div style={{
          position: "relative",
          width: `${gridWidth + (isMobile ? 30 : 60)}px`,
          height: `${gridHeight + (isMobile ? 30 : 60)}px`,
        }}>
          <img
            src="/images/slots3/frame.png"
            alt="Slot Frame"
            style={{
              position: "absolute",
              inset: "-10px",
              width: "calc(100% + 20px)",
              height: "calc(100% + 20px)",
              objectFit: "fill",
              zIndex: 2,
              pointerEvents: "none",
              filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
            }}
          />

          <div style={{
            position: "relative",
            width: `${gridWidth}px`,
            height: `${gridHeight}px`,
            margin: "auto",
            marginTop: isMobile ? "15px" : "30px",
            marginLeft: isMobile ? "15px" : "30px",
            display: "flex",
            gap: `${reelGap}px`,
            zIndex: 3,
            overflow: "hidden",
            borderRadius: "4px",
            background: "linear-gradient(180deg, rgba(5,2,15,0.95), rgba(10,5,25,0.9), rgba(5,2,15,0.95))",
          }}>
            {reelStrips.map((strip, reelIndex) => {
              const isStopped = reelsStopped[reelIndex];
              const justStopped = reelStopFlash === reelIndex;
              const blurAmount = reelBlurIntensity[reelIndex] || 0;
              const isExpandedWild = expandingWildReels.includes(reelIndex);

              return (
                <div
                  key={reelIndex}
                  style={{
                    width: `${actualSymSize}px`,
                    height: `${gridHeight}px`,
                    overflow: "hidden",
                    position: "relative",
                  }}
                >
                  {justStopped && (
                    <div style={{
                      position: "absolute",
                      top: 0, left: 0, right: 0, bottom: 0,
                      background: "linear-gradient(180deg, rgba(255,215,0,0.4), rgba(255,255,255,0.15), rgba(255,215,0,0.4))",
                      zIndex: 15,
                      pointerEvents: "none",
                      animation: "s3-reel-flash 0.25s ease-out forwards",
                    }} />
                  )}

                  {blurAmount > 0 && (
                    <div style={{
                      position: "absolute",
                      top: 0, left: 0, right: 0, bottom: 0,
                      zIndex: 14,
                      pointerEvents: "none",
                      background: `linear-gradient(180deg, rgba(255,215,0,${0.06 * blurAmount}), rgba(138,43,226,${0.03 * blurAmount}), rgba(255,215,0,${0.06 * blurAmount}))`,
                      backdropFilter: `blur(${blurAmount * 3}px)`,
                      WebkitBackdropFilter: `blur(${blurAmount * 3}px)`,
                      opacity: blurAmount,
                    }} />
                  )}

                  {isExpandedWild && expandAnimating && (
                    <div style={{
                      position: "absolute",
                      top: 0, left: 0, right: 0, bottom: 0,
                      zIndex: 20,
                      pointerEvents: "none",
                      background: "radial-gradient(ellipse at center, rgba(255,215,0,0.4), rgba(255,140,0,0.2), transparent)",
                      boxShadow: "inset 0 0 30px rgba(255,215,0,0.5)",
                      animation: "s3-wild-expand 0.5s ease-out",
                    }} />
                  )}

                  <div
                    ref={el => { reelContainerRefs.current[reelIndex] = el; }}
                    style={{
                      position: "absolute",
                      top: `${-VISIBLE_BUFFER * actualSymSize}px`,
                      left: 0,
                      width: `${actualSymSize}px`,
                    }}
                  >
                    {strip.map((symIdx, symI) => {
                      const sym = SYMBOLS[symIdx];
                      const finalSymStartIdx = strip.length - ROW_COUNT - VISIBLE_BUFFER;
                      const rowInGrid = symI - finalSymStartIdx;
                      const isWinPos = isStopped && rowInGrid >= 0 && rowInGrid < ROW_COUNT && winPositions.has(`${reelIndex},${rowInGrid}`);
                      const isWild = symIdx === WILD_INDEX;
                      const isVisibleRow = rowInGrid >= 0 && rowInGrid < ROW_COUNT;
                      const showGlow = isStopped && isWild && isVisibleRow;
                      const isExpWild = isExpandedWild && isStopped && isVisibleRow;

                      return (
                        <div
                          key={symI}
                          style={{
                            width: `${actualSymSize}px`,
                            height: `${actualSymSize}px`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            position: "relative",
                          }}
                        >
                          <img
                            src={sym.src}
                            alt={sym.name}
                            style={{
                              width: `${actualSymSize * 0.85}px`,
                              height: `${actualSymSize * 0.85}px`,
                              objectFit: "contain",
                              filter: isWinPos
                                ? "brightness(1.4) drop-shadow(0 0 12px rgba(255,215,0,0.8))"
                                : showGlow
                                  ? "brightness(1.5) drop-shadow(0 0 20px rgba(255,215,0,1)) drop-shadow(0 0 40px rgba(255,140,0,0.6))"
                                  : isExpWild
                                    ? "brightness(1.3) drop-shadow(0 0 15px rgba(255,215,0,0.6))"
                                    : "none",
                              transition: "filter 0.3s ease",
                              animation: isWinPos ? "s3-win-pulse 0.6s ease-in-out infinite alternate" : "none",
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {showWin && totalWin > 0 && !showBigWinAnim && (
        <div style={{
          position: "absolute",
          bottom: isMobile ? "120px" : "160px",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 40,
          padding: isMobile ? "6px 16px" : "10px 30px",
          borderRadius: "16px",
          background: "linear-gradient(135deg, rgba(50,10,80,0.95), rgba(30,5,60,0.95))",
          border: "2px solid rgba(255,215,0,0.6)",
          boxShadow: "0 0 30px rgba(255,215,0,0.3), 0 8px 32px rgba(0,0,0,0.5)",
          animation: "s3-win-appear 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}>
          <div style={{
            fontSize: isMobile ? "10px" : "12px",
            color: "rgba(255,215,0,0.7)",
            letterSpacing: "2px",
            textAlign: "center",
            marginBottom: "2px",
          }}>TOTAL WIN</div>
          <div style={{
            fontSize: isMobile ? "20px" : "32px",
            fontWeight: 900,
            color: "#ffd700",
            textShadow: "0 0 20px rgba(255,215,0,0.8)",
            textAlign: "center",
          }}>
            ${totalWin.toFixed(2)}
          </div>
        </div>
      )}
      </div>

      <div style={{
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: isRotatedMobile ? "6px" : isMobile ? "8px" : "16px",
        padding: isRotatedMobile ? "4px 8px" : isMobile ? "6px 10px" : "10px 16px",
      }}>
        <div style={{
          textAlign: "center",
          background: "rgba(15,8,40,0.8)",
          borderRadius: isMobile ? "8px" : "12px",
          padding: isRotatedMobile ? "2px 8px" : isMobile ? "4px 10px" : "6px 16px",
          border: "1px solid rgba(138,43,226,0.3)",
        }}>
          <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "6px" : isMobile ? "7px" : "9px", letterSpacing: "1px" }}>LAST WIN</div>
          <div style={{ color: totalWin > 0 ? "#ffd700" : "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "14px", fontWeight: "bold" }}>
            ${totalWin > 0 ? totalWin.toFixed(2) : "0.00"}
          </div>
        </div>

        <button
          onClick={startSpin}
          disabled={spinning || balance < totalBet}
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
            animation: !spinning ? "s3-spin-pulse 2s ease-in-out infinite" : "none",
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
              animation: spinning ? "s3-spin-anim 1s linear infinite" : "none",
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
          <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "6px" : isMobile ? "7px" : "9px", letterSpacing: "1px" }}>LINES</div>
          <div style={{ color: "#fff", fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "14px", fontWeight: "bold" }}>25</div>
        </div>
      </div>

      <style>{`
        @keyframes s3-reel-flash {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes s3-win-pulse {
          0% { transform: scale(1); }
          100% { transform: scale(1.08); filter: brightness(1.6) drop-shadow(0 0 16px rgba(255,215,0,1)); }
        }
        @keyframes s3-win-appear {
          0% { transform: translateX(-50%) scale(0.5); opacity: 0; }
          100% { transform: translateX(-50%) scale(1); opacity: 1; }
        }
        @keyframes s3-wild-expand {
          0% { transform: scaleY(0.3); opacity: 0; }
          50% { transform: scaleY(1.1); opacity: 1; }
          100% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes s3-pulse {
          0% { transform: translateX(-50%) scale(1); box-shadow: 0 0 20px rgba(255,140,0,0.6); }
          100% { transform: translateX(-50%) scale(1.05); box-shadow: 0 0 35px rgba(255,140,0,0.9); }
        }
        @keyframes s3-spin-anim {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes s3-spin-pulse {
          0%, 100% { box-shadow: 0 0 25px rgba(138,43,226,0.5), 0 0 50px rgba(255,215,0,0.2); }
          50% { box-shadow: 0 0 40px rgba(138,43,226,0.8), 0 0 80px rgba(255,215,0,0.4); transform: scale(1.06); }
        }
      `}</style>
    </div>
  );
}
