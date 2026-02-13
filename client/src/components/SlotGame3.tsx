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
const SYMBOL_SIZE = 110;
const REEL_GAP = 8;
const VISIBLE_BUFFER = 2;
const TOTAL_VISIBLE = ROW_COUNT + VISIBLE_BUFFER * 2;
const STRIP_LENGTH = 40;
const PAYLINE_COUNT = 25;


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

const ACCEL_DURATION = 280;
const MAX_SPEED = 55;
const DECEL_DURATION = 900;
const STOP_STAGGER = 350;

const GAME_IMAGES = [
  ...SYMBOLS.map(s => s.src),
  "/images/slots/spin_button.png",
  "/images/classic-gems-bg.webp",
];

export default function SlotGame3({ onBack }: { onBack: () => void }) {
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);

  useEffect(() => {
    let loaded = 0;
    const total = GAME_IMAGES.length;
    let cancelled = false;
    GAME_IMAGES.forEach(src => {
      const img = new Image();
      img.onload = img.onerror = () => {
        if (cancelled) return;
        loaded++;
        setLoadProgress(Math.round((loaded / total) * 100));
        if (loaded >= total) setImagesLoaded(true);
      };
      img.src = src;
    });
    const safety = setTimeout(() => {
      if (!cancelled) { setImagesLoaded(true); setLoadProgress(100); }
    }, 3000);
    return () => { cancelled = true; clearTimeout(safety); };
  }, []);

  const balance = useSlots(s => s.balance);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const { playReelSpin, playReelStop, playImpact, playWin, playBigWin, playBetChange, playWhoosh, playCoinExplosion, isMuted, toggleMute } = useAudio();

  const { w, h } = useResponsiveSize();
  const isRotatedMobile = window.innerWidth < 1024 && window.innerHeight > window.innerWidth && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const isMobile = w < 800 || isRotatedMobile;

  const lineBet = bet / PAYLINE_COUNT;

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
  }, []);

  const reelGap = isMobile ? 2 : REEL_GAP;
  const topBarHeight = isRotatedMobile ? 16 : isMobile ? 18 : 50;
  const bottomControlsHeight = isRotatedMobile ? 30 : isMobile ? 34 : 90;
  const frameBorderSpace = isRotatedMobile ? 10 : isMobile ? 12 : 24;
  const framePadding = isRotatedMobile ? 24 : isMobile ? 30 : 40;
  const availableHeight = h - topBarHeight - bottomControlsHeight - framePadding - frameBorderSpace;
  const maxSymFromHeight = Math.floor(availableHeight / ROW_COUNT);
  const maxGridWidth = Math.min(w - (isMobile ? 20 : 24), 740);
  const maxSymFromWidth = Math.floor((maxGridWidth - (REEL_COUNT - 1) * reelGap - frameBorderSpace) / REEL_COUNT);
  const maxSymCap = isRotatedMobile ? 55 : isMobile ? 60 : SYMBOL_SIZE;
  const actualSymSize = Math.max(40, Math.min(maxSymFromWidth, maxSymFromHeight, maxSymCap));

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

          const winMultiple = tw2 / bet;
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

      const winMultiple = tw / bet;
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
  }, [lineBet, bet, playWin, playBigWin, playImpact]);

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
      const cascadeDelay = r * (STOP_STAGGER / 1000) * 0.35;
      const spinDuration = 0.6 + r * 0.25;

      tl.to(proxy, {
        offset: MAX_SPEED * (ACCEL_DURATION / 16),
        duration: ACCEL_DURATION / 1000,
        ease: "power4.in",
        delay: cascadeDelay,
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
        duration: 0.1,
        ease: "power1.in",
        onUpdate: () => {
          blurState[r] = proxy.blur;
          setReelBlurIntensity([...blurState]);
        },
      }, "<0.05");

      const fullSpeedTarget = rd.targetStopOffset - SYMBOL_SIZE * 3;
      tl.to(proxy, {
        offset: fullSpeedTarget,
        duration: spinDuration,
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
        offset: rd.targetStopOffset + SYMBOL_SIZE * 0.15,
        duration: finalDur * 0.6,
        ease: "expo.out",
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
        duration: 0.15,
        ease: "power2.out",
        onUpdate: () => {
          blurState[r] = proxy.blur;
          setReelBlurIntensity([...blurState]);
        },
      }, "<0.05");

      tl.to(proxy, {
        offset: rd.targetStopOffset - SYMBOL_SIZE * 0.04,
        duration: finalDur * 0.2,
        ease: "power2.inOut",
        onUpdate: () => {
          rd.offset = proxy.offset;
          const s = scaleRef.current;
          el.style.transform = `translateY(${-proxy.offset * s}px)`;
          reelOffsetsRef.current[r] = proxy.offset;
        },
      });

      tl.to(proxy, {
        offset: rd.targetStopOffset,
        duration: finalDur * 0.12,
        ease: "elastic.out(1.2, 0.4)",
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
    if (balance < bet) return;

    useSlots.setState(s => ({ balance: s.balance - bet, lastWin: 0 }));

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
  }, [spinning, balance, bet, playReelSpin, playWhoosh, doSpin]);

  useEffect(() => {
    return () => {
      spinActiveRef.current = false;
      gsapTimelinesRef.current.forEach(tl => tl.kill());
      gsapTimelinesRef.current = [];
    };
  }, []);

  if (!imagesLoaded) {
    return (
      <div style={{
        width: "100%", height: "100%",
        background: "#050510",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
      }}>
        <div style={{ color: "#00e5ff", fontSize: "18px", fontWeight: "bold", marginBottom: "16px" }}>
          Classic Gems
        </div>
        <div style={{
          width: "200px", height: "6px",
          background: "rgba(255,255,255,0.1)",
          borderRadius: "3px",
          overflow: "hidden",
        }}>
          <div style={{
            width: `${loadProgress}%`,
            height: "100%",
            background: "linear-gradient(90deg, #00e5ff, #00bcd4)",
            borderRadius: "3px",
            transition: "width 0.2s ease",
          }} />
        </div>
        <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "12px", marginTop: "8px" }}>
          {loadProgress}%
        </div>
      </div>
    );
  }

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
          background: "linear-gradient(135deg, rgba(0,150,200,0.9), rgba(0,80,160,0.9))",
          border: "2px solid #00e5ff",
          color: "#fff",
          fontWeight: 800,
          fontSize: isMobile ? "14px" : "18px",
          letterSpacing: "2px",
          boxShadow: "0 0 25px rgba(0,200,255,0.6), 0 0 50px rgba(0,255,255,0.2)",
          animation: "s3-pulse 0.8s ease-in-out infinite alternate",
        }}>
          RE-SPIN!
        </div>
      )}

      <div style={{
        flexShrink: 0,
        zIndex: 10,
        display: "flex",
        flexDirection: isMobile ? "row" : "column",
        alignItems: "center",
        justifyContent: "center",
        gap: isRotatedMobile ? "6px" : isMobile ? "8px" : "6px",
        padding: isRotatedMobile ? "1px 6px" : isMobile ? "1px 8px" : "10px 16px",
      }}>
          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
            border: "1px solid rgba(255,215,0,0.4)",
            borderRadius: isRotatedMobile ? "8px" : isMobile ? "10px" : "20px",
            padding: isRotatedMobile ? "1px 8px" : isMobile ? "2px 10px" : "8px 24px",
            display: "flex", alignItems: "center", gap: isMobile ? "3px" : "8px",
          }}>
            <span style={{ fontSize: isRotatedMobile ? "8px" : isMobile ? "10px" : "16px" }}>💰</span>
            <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "18px", fontWeight: "bold" }}>
              ${balance.toFixed(2)}
            </span>
          </div>

          {isMobile && (
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
              border: "1px solid rgba(138,43,226,0.3)",
              borderRadius: isRotatedMobile ? "6px" : "8px",
              padding: isRotatedMobile ? "1px 6px" : "2px 8px",
            }}>
              <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "5px" : "6px", letterSpacing: "1px", textAlign: "center" }}>LAST WIN</div>
              <div style={{ color: totalWin > 0 ? "#ffd700" : "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "9px" : "10px", fontWeight: "bold", textAlign: "center" }}>
                ${totalWin > 0 ? totalWin.toFixed(2) : "0.00"}
              </div>
            </div>
          )}
      </div>

      <div style={{
        flex: 1,
        overflow: "visible",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        zIndex: 10,
      }}>
        {(() => {
          const FRAME_W_RATIO = 0.30;
          const FRAME_H_RATIO = 0.32;
          const bgW = gridWidth / FRAME_W_RATIO;
          const bgH = gridHeight / FRAME_H_RATIO;
          const bgAspect = 1920 / 1048;
          const finalW = Math.max(bgW, bgH * bgAspect);
          const finalH = finalW / bgAspect;
          return (
            <img
              src="/images/classic-gems-bg.webp"
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                width: `${finalW}px`,
                height: `${finalH}px`,
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none",
                zIndex: 0,
                objectFit: "fill",
                minWidth: "100%",
                minHeight: "100%",
              }}
            />
          );
        })()}

      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        zIndex: 1,
      }}>
        <div style={{
          position: "relative",
        }}>
          {(() => {
            const bw = isRotatedMobile ? 3 : isMobile ? 4 : 5;
            const glowSize = isRotatedMobile ? 6 : isMobile ? 10 : 16;
            return (
              <div style={{
                position: "absolute",
                top: `-${bw}px`, left: `-${bw}px`,
                width: `calc(100% + ${bw * 2}px)`,
                height: `calc(100% + ${bw * 2}px)`,
                pointerEvents: "none", zIndex: 13,
                borderRadius: isMobile ? "6px" : "8px",
                border: `${bw}px solid`,
                borderImage: "linear-gradient(180deg, #00e5ff 0%, #006080 25%, #00bcd4 50%, #004060 75%, #00e5ff 100%) 1",
                boxShadow: `0 0 ${glowSize}px rgba(0,229,255,0.4), inset 0 0 ${glowSize}px rgba(0,229,255,0.15)`,
              }} />
            );
          })()}
          <div style={{
            position: "relative",
            width: `${gridWidth}px`,
            height: `${gridHeight}px`,
            display: "flex",
            gap: `${reelGap}px`,
            zIndex: 3,
            overflow: "hidden",
            borderRadius: "4px",
            background: "linear-gradient(180deg, rgba(0,8,20,0.95), rgba(0,15,35,0.9), rgba(0,8,20,0.95))",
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
                      background: "linear-gradient(180deg, rgba(0,255,255,0.5), rgba(255,255,255,0.3), rgba(100,200,255,0.5))",
                      zIndex: 15,
                      pointerEvents: "none",
                      animation: "s3-crystal-flash 0.35s ease-out forwards",
                    }} />
                  )}

                  {blurAmount > 0 && (
                    <div style={{
                      position: "absolute",
                      top: 0, left: 0, right: 0, bottom: 0,
                      zIndex: 14,
                      pointerEvents: "none",
                      background: `linear-gradient(180deg, rgba(0,200,255,${0.08 * blurAmount}), rgba(80,0,180,${0.04 * blurAmount}), rgba(0,200,255,${0.08 * blurAmount}))`,
                      backdropFilter: `blur(${blurAmount * 4}px)`,
                      WebkitBackdropFilter: `blur(${blurAmount * 4}px)`,
                      opacity: blurAmount,
                    }} />
                  )}

                  {isExpandedWild && expandAnimating && (
                    <div style={{
                      position: "absolute",
                      top: 0, left: 0, right: 0, bottom: 0,
                      zIndex: 20,
                      pointerEvents: "none",
                      background: "radial-gradient(ellipse at center, rgba(0,255,200,0.5), rgba(0,200,255,0.3), transparent)",
                      boxShadow: "inset 0 0 40px rgba(0,255,255,0.6), inset 0 0 15px rgba(255,255,255,0.3)",
                      animation: "s3-wild-expand 0.6s ease-out",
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
                                ? "brightness(1.5) drop-shadow(0 0 14px rgba(0,255,255,0.9)) drop-shadow(0 0 6px rgba(255,255,255,0.5))"
                                : showGlow
                                  ? "brightness(1.6) drop-shadow(0 0 22px rgba(0,255,200,1)) drop-shadow(0 0 40px rgba(0,200,255,0.7))"
                                  : isExpWild
                                    ? "brightness(1.4) drop-shadow(0 0 18px rgba(0,255,255,0.7))"
                                    : "none",
                              transition: "filter 0.3s ease",
                              animation: isWinPos ? "s3-gem-shimmer 0.8s ease-in-out infinite alternate" : "none",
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
          background: "linear-gradient(135deg, rgba(0,30,60,0.95), rgba(0,15,40,0.95))",
          border: "2px solid rgba(0,255,255,0.6)",
          boxShadow: "0 0 30px rgba(0,255,255,0.3), 0 0 60px rgba(0,200,255,0.15), 0 8px 32px rgba(0,0,0,0.5)",
          animation: "s3-win-appear 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}>
          <div style={{
            fontSize: isMobile ? "10px" : "12px",
            color: "rgba(0,255,255,0.7)",
            letterSpacing: "2px",
            textAlign: "center",
            marginBottom: "2px",
          }}>TOTAL WIN</div>
          <div style={{
            fontSize: isMobile ? "20px" : "32px",
            fontWeight: 900,
            color: "#00ffff",
            textShadow: "0 0 20px rgba(0,255,255,0.8), 0 0 40px rgba(0,200,255,0.4)",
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
        gap: isRotatedMobile ? "4px" : isMobile ? "5px" : "16px",
        padding: isRotatedMobile ? "1px 3px" : isMobile ? "1px 4px" : "10px 16px",
      }}>
        {isMobile && (
        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: isRotatedMobile ? "6px" : "8px",
          padding: isRotatedMobile ? "1px 2px" : "1px 3px",
          display: "flex", alignItems: "center", gap: "2px",
        }}>
          <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={spinning} style={{
            width: isRotatedMobile ? "16px" : "18px", height: isRotatedMobile ? "16px" : "18px",
            borderRadius: "50%",
            background: "rgba(138,43,226,0.3)",
            border: "1px solid rgba(138,43,226,0.5)",
            color: "#fff", fontSize: isRotatedMobile ? "10px" : "11px",
            cursor: spinning ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: spinning ? 0.5 : 1,
            padding: 0,
          }}>−</button>
          <div style={{ textAlign: "center", minWidth: isRotatedMobile ? "30px" : "36px" }}>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "5px" : "5px", letterSpacing: "1px" }}>BET</div>
            <div style={{ color: "#fff", fontSize: isRotatedMobile ? "8px" : "9px", fontWeight: "bold" }}>${bet.toFixed(2)}</div>
          </div>
          <button onClick={() => { increaseBet(); playBetChange(); }} disabled={spinning} style={{
            width: isRotatedMobile ? "16px" : "18px", height: isRotatedMobile ? "16px" : "18px",
            borderRadius: "50%",
            background: "rgba(138,43,226,0.3)",
            border: "1px solid rgba(138,43,226,0.5)",
            color: "#fff", fontSize: isRotatedMobile ? "10px" : "11px",
            cursor: spinning ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: spinning ? 0.5 : 1,
            padding: 0,
          }}>+</button>
        </div>
        )}

        {!isMobile && (
        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.9), rgba(25,12,55,0.9))",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: "12px",
          padding: "4px 6px",
          display: "flex", alignItems: "center", gap: "6px",
        }}>
          <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={spinning} style={{
            width: "28px", height: "28px",
            borderRadius: "50%",
            background: "rgba(138,43,226,0.3)",
            border: "1px solid rgba(138,43,226,0.5)",
            color: "#fff", fontSize: "16px",
            cursor: spinning ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: spinning ? 0.5 : 1,
            padding: 0,
          }}>−</button>
          <div style={{ textAlign: "center", minWidth: "70px" }}>
            <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px", letterSpacing: "1px", textTransform: "uppercase" }}>BET</div>
            <div style={{ color: "#fff", fontSize: "14px", fontWeight: "bold" }}>${bet.toFixed(2)}</div>
          </div>
          <button onClick={() => { increaseBet(); playBetChange(); }} disabled={spinning} style={{
            width: "28px", height: "28px",
            borderRadius: "50%",
            background: "rgba(138,43,226,0.3)",
            border: "1px solid rgba(138,43,226,0.5)",
            color: "#fff", fontSize: "16px",
            cursor: spinning ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: spinning ? 0.5 : 1,
            padding: 0,
          }}>+</button>
        </div>
        )}

        {!isMobile && (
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
        )}

        <button
          onClick={startSpin}
          disabled={spinning || balance < bet}
          style={{
            width: isRotatedMobile ? "28px" : isMobile ? "34px" : "90px",
            height: isRotatedMobile ? "28px" : isMobile ? "34px" : "90px",
            borderRadius: "50%",
            border: isMobile ? "2px solid" : "3px solid",
            borderColor: spinning ? "rgba(100,100,100,0.5)" : "#00e5ff",
            background: spinning
              ? "linear-gradient(135deg, rgba(60,60,60,0.8), rgba(40,40,40,0.8))"
              : "linear-gradient(135deg, rgba(0,120,180,0.85), rgba(0,80,140,0.85))",
            cursor: spinning ? "not-allowed" : "pointer",
            padding: 0, overflow: "hidden",
            boxShadow: spinning ? "none" : "0 0 25px rgba(0,200,255,0.5), 0 0 50px rgba(0,255,255,0.2)",
            transition: "all 0.3s ease",
            display: "flex", alignItems: "center", justifyContent: "center",
            animation: !spinning ? "s3-gem-btn-pulse 2.5s ease-in-out infinite" : "none",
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
              animation: spinning ? "s3-spin-anim 1.2s linear infinite" : "none",
            }}
          />
        </button>

        <div style={{
          textAlign: "center",
          background: "rgba(15,8,40,0.8)",
          borderRadius: isRotatedMobile ? "6px" : isMobile ? "8px" : "12px",
          padding: isRotatedMobile ? "1px 6px" : isMobile ? "2px 8px" : "6px 16px",
          border: "1px solid rgba(138,43,226,0.3)",
        }}>
          <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "5px" : isMobile ? "6px" : "9px", letterSpacing: "1px" }}>LINES</div>
          <div style={{ color: "#fff", fontSize: isRotatedMobile ? "9px" : isMobile ? "10px" : "14px", fontWeight: "bold" }}>25</div>
        </div>
      </div>

      <style>{`
        @keyframes s3-crystal-flash {
          0% { opacity: 1; transform: scaleX(1.2); }
          40% { opacity: 0.8; transform: scaleX(1); }
          100% { opacity: 0; transform: scaleX(0.95); }
        }
        @keyframes s3-gem-shimmer {
          0% { transform: scale(1) rotate(0deg); }
          50% { transform: scale(1.06) rotate(1deg); filter: brightness(1.7) drop-shadow(0 0 18px rgba(0,255,255,1)); }
          100% { transform: scale(1.1) rotate(-1deg); filter: brightness(1.8) drop-shadow(0 0 22px rgba(0,255,200,1)) drop-shadow(0 0 8px rgba(255,255,255,0.6)); }
        }
        @keyframes s3-win-appear {
          0% { transform: translateX(-50%) scale(0.3) rotateX(40deg); opacity: 0; }
          60% { transform: translateX(-50%) scale(1.08) rotateX(-5deg); opacity: 1; }
          100% { transform: translateX(-50%) scale(1) rotateX(0deg); opacity: 1; }
        }
        @keyframes s3-wild-expand {
          0% { transform: scaleY(0.1) scaleX(0.5); opacity: 0; }
          40% { transform: scaleY(1.15) scaleX(1.05); opacity: 1; }
          70% { transform: scaleY(0.95) scaleX(1); opacity: 1; }
          100% { transform: scaleY(1) scaleX(1); opacity: 1; }
        }
        @keyframes s3-pulse {
          0% { transform: translateX(-50%) scale(1); box-shadow: 0 0 20px rgba(0,200,255,0.6); }
          100% { transform: translateX(-50%) scale(1.05); box-shadow: 0 0 35px rgba(0,255,255,0.9); }
        }
        @keyframes s3-spin-anim {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes s3-gem-btn-pulse {
          0%, 100% { box-shadow: 0 0 20px rgba(0,200,255,0.4), 0 0 40px rgba(0,255,255,0.15); }
          33% { box-shadow: 0 0 35px rgba(0,200,255,0.7), 0 0 70px rgba(0,255,255,0.3); transform: scale(1.04); }
          66% { box-shadow: 0 0 25px rgba(0,180,255,0.5), 0 0 50px rgba(0,255,200,0.2); transform: scale(1.02); }
        }
      `}</style>
    </div>
  );
}
