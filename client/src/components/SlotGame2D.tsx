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
    if (isMobilePortrait) {
      return { w: h, h: w };
    }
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


const SYMBOL_IMAGES = [
  { id: "10", src: "/images/slots/sym_10.png", name: "10", pay3: 5, pay4: 15, pay5: 50, weight: 28 },
  { id: "j", src: "/images/slots/sym_j.png", name: "J", pay3: 5, pay4: 15, pay5: 50, weight: 24 },
  { id: "q", src: "/images/slots/sym_q.png", name: "Q", pay3: 5, pay4: 15, pay5: 50, weight: 18 },
  { id: "k", src: "/images/slots/sym_k.png", name: "K", pay3: 10, pay4: 25, pay5: 100, weight: 13 },
  { id: "a", src: "/images/slots/sym_a.png", name: "A", pay3: 10, pay4: 25, pay5: 100, weight: 7 },
  { id: "frog", src: "/images/slots/sym_frog.png", name: "Frog", pay3: 15, pay4: 50, pay5: 200, weight: 4 },
  { id: "coin", src: "/images/slots/sym_coin.png", name: "Coin", pay3: 20, pay4: 75, pay5: 300, weight: 2 },
  { id: "lion", src: "/images/slots/sym_lion.png", name: "Lion", pay3: 0, pay4: 0, pay5: 0, weight: 2 },
  { id: "dragon", src: "/images/slots/sym_dragon.png", name: "Dragon", pay3: 50, pay4: 200, pay5: 1000, weight: 1 },
  { id: "wild", src: "/images/slots/sym_wild.png", name: "WILD", pay3: 50, pay4: 200, pay5: 1000, weight: 3 },
];

const TOTAL_WEIGHT = SYMBOL_IMAGES.reduce((sum, s) => sum + s.weight, 0);

const LION_INDEX = 7;
const WILD_INDEX = 9;
const REEL_COUNT = 5;
const ROW_COUNT = 3;
const SYMBOL_HEIGHT = 110;
const SYMBOL_WIDTH = 110;
const REEL_GAP = 8;
const VISIBLE_BUFFER = 2;
const TOTAL_VISIBLE = ROW_COUNT + VISIBLE_BUFFER * 2;
const PAYLINE_COUNT = 25;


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
  for (let i = 0; i < SYMBOL_IMAGES.length; i++) {
    rand -= SYMBOL_IMAGES[i].weight;
    if (rand <= 0) return i;
  }
  return 0;
}

function generateSymbols(count: number): number[] {
  return Array.from({ length: count }, () => getRandomSymbolIndex());
}

interface WinLine {
  lineIndex: number;
  row: number;
  count: number;
  symbolId: string;
  positions: [number, number][];
  payout: number;
}

function getSymbolPayout(symIdx: number, count: number): number {
  const sym = SYMBOL_IMAGES[symIdx];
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
        if (s !== WILD_INDEX && s !== LION_INDEX) {
          baseSymbol = s;
          break;
        }
      }
    }
    if (baseSymbol === LION_INDEX) continue;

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
      wins.push({ lineIndex: lineIdx, row: line[0], count, symbolId: SYMBOL_IMAGES[baseSymbol].id, positions, payout });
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
  if (lionCount >= 5) return 20;
  if (lionCount >= 4) return 15;
  if (lionCount >= 3) return 10;
  return 0;
}

const FREE_SPIN_MULTIPLIER = 2;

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

const ACCEL_DURATION = 350;
const MAX_SPEED = 45;
const DECEL_DURATION = 700;
const DECEL_DURATION_SLOW = 2000;
const STOP_STAGGER = 280;
const STOP_STAGGER_SLOW = 650;
const STRIP_LENGTH = 40;

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const GAME_IMAGES = [
  ...SYMBOL_IMAGES.map(s => s.src),
  "/images/slots/frame.png",
  "/images/slots/spin_button.png",
  "/images/neon-dragon-bg.webp",
];

export default function SlotGame2D({ onBack }: { onBack: () => void }) {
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
  const { playReelSpin, playReelStop, playImpact, playWin, playBigWin, playLionRoar, playFreeSpins, playBetChange, playWhoosh, playCoinExplosion, isMuted, toggleMute } = useAudio();

  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const lineBet = bet / PAYLINE_COUNT;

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

  const [screenShake, setScreenShake] = useState(false);
  const [flashEffect, setFlashEffect] = useState(false);
  const [zoomState, setZoomState] = useState<"idle" | "spin-in" | "slow-zoom" | "win-zoom" | "big-win">("idle");
  const [winExplosion, setWinExplosion] = useState(false);
  const [reelStopFlash, setReelStopFlash] = useState<number>(-1);
  const [bigWinCounter, setBigWinCounter] = useState(0);
  const [showBigWinAnim, setShowBigWinAnim] = useState(false);
  const [bigWinAmount, setBigWinAmount] = useState(0);

  const reelDataRef = useRef<ReelData[]>([]);
  const animRef = useRef<number>(0);
  const spinActiveRef = useRef(false);
  const slowMoRef = useRef(false);
  const currentDecelDuration = useRef(DECEL_DURATION);
  const pendingFreeSpinsRef = useRef(0);
  const bigWinIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reelContainerRefs = useRef<(HTMLDivElement | null)[]>(Array(REEL_COUNT).fill(null));
  const reelOffsetsRef = useRef<number[]>(Array(REEL_COUNT).fill(0));
  const scaleRef = useRef(1);
  const gsapTimelinesRef = useRef<gsap.core.Timeline[]>([]);
  const reelBlurRefs = useRef<(HTMLDivElement | null)[]>(Array(REEL_COUNT).fill(null));
  const [reelBlurIntensity, setReelBlurIntensity] = useState<number[]>(Array(REEL_COUNT).fill(0));

  useEffect(() => {
    SYMBOL_IMAGES.forEach(sym => {
      const img = new Image();
      img.src = sym.src;
    });
    useAudio.getState().initSlotSounds();
    if (useAudio.getState().isMuted) {
      useAudio.getState().toggleMute();
    }
  }, []);

  const triggerReelStopEffect = useCallback((reelIdx: number) => {
    setReelStopFlash(reelIdx);
    setScreenShake(true);
    playReelStop();
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    shakeTimerRef.current = setTimeout(() => setScreenShake(false), 150);
    flashTimerRef.current = setTimeout(() => setReelStopFlash(-1), 200);
  }, [playReelStop]);


  const processSpinResult = useCallback((grid: number[][], isFreeSpinMode: boolean) => {
    const { wins: w, totalWin: baseTw } = calculateWins(grid, lineBet);
    const { count: lCount, positions: lPositions } = countLionsInGrid(grid);
    const awardedFreeSpins = getFreeSpinsCount(lCount);

    const scatterPay = lCount >= 3 ? bet * 2 : 0;
    const tw = (isFreeSpinMode ? baseTw * FREE_SPIN_MULTIPLIER : baseTw) + scatterPay;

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
        useSlots.setState(s => ({ balance: s.balance + tw, lastWin: tw }));
        if (isFreeSpinMode) {
          setFreeSpinWinnings(prev => prev + tw);
        }

        setFlashEffect(true);
        setTimeout(() => setFlashEffect(false), 300);
        setScreenShake(true);
        setTimeout(() => setScreenShake(false), 400);
        setWinExplosion(true);
        playCoinExplosion();
        setTimeout(() => setWinExplosion(false), 2000);

        const winMultiple = tw / bet;
        const isEpicWin = winMultiple >= 50;
        const isMegaWin = winMultiple >= 30;
        const isBigWin = winMultiple >= 15;
        if (isBigWin) {
          playBigWin();
          playImpact();
          setZoomState("big-win");
          setBigWinAmount(tw);
          setShowBigWinAnim(true);
          setBigWinCounter(0);
          const counterProxy = { val: 0 };
          gsap.to(counterProxy, {
            val: tw,
            duration: 1.6,
            ease: "power2.out",
            onUpdate: () => {
              setBigWinCounter(Math.floor(counterProxy.val * 100) / 100);
            },
            onComplete: () => {
              setBigWinCounter(tw);
            },
          });
        } else {
          playWin();
          setZoomState("win-zoom");
          setTimeout(() => setZoomState("idle"), 1500);
        }
      } else {
        useSlots.setState({ lastWin: 0 });
        setZoomState("idle");
      }

      if (isFreeSpinMode) {
        setFreeSpins(prev => {
          const remaining = prev - 1;
          if (awardedFreeSpins > 0) {
            setTimeout(() => {
              playFreeSpins();
              playLionRoar();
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
          playFreeSpins();
          playLionRoar();
          setFreeSpinAwardCount(awardedFreeSpins);
          setShowFreeSpinTrigger(true);
          pendingFreeSpinsRef.current = awardedFreeSpins;
        }, tw > 0 ? 1500 : 300);
      }
    }, 150);
  }, [lineBet, bet, playWin, playBigWin, playImpact, playFreeSpins, playLionRoar, playCoinExplosion]);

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
    setWinExplosion(false);
    setBigWinCounter(0);
    playReelSpin();
    playWhoosh();

    setZoomState("spin-in");
    setTimeout(() => {
      if (spinActiveRef.current) setZoomState("idle");
    }, 400);

    const finalGrid: number[][] = [];
    for (let r = 0; r < REEL_COUNT; r++) {
      finalGrid.push(generateSymbols(ROW_COUNT));
    }

    const totalLions = countLionsInGrid(finalGrid);
    const willSlowMo = totalLions.count >= 2;

    let nearMissReel = -1;
    for (let row = 0; row < ROW_COUNT; row++) {
      let sym = finalGrid[0][row];
      if (sym === WILD_INDEX) {
        for (let r = 1; r < REEL_COUNT; r++) {
          if (finalGrid[r][row] !== WILD_INDEX && finalGrid[r][row] !== LION_INDEX) {
            sym = finalGrid[r][row];
            break;
          }
        }
      }
      if (sym === WILD_INDEX || sym === LION_INDEX) continue;
      if (SYMBOL_IMAGES[sym].pay3 >= 10) {
        let matchCount = 0;
        for (let r = 0; r < REEL_COUNT - 1; r++) {
          if (finalGrid[r][row] === sym || finalGrid[r][row] === WILD_INDEX) matchCount++;
          else break;
        }
        if (matchCount >= 2 && finalGrid[REEL_COUNT - 1][row] !== sym && finalGrid[REEL_COUNT - 1][row] !== WILD_INDEX) {
          nearMissReel = REEL_COUNT - 1;
          break;
        }
      }
    }

    const newStrips: number[][] = [];
    const newReelData: ReelData[] = [];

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
        phaseStartTime: 0,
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

    const NEAR_MISS_EXTRA_DELAY = 800;

    gsapTimelinesRef.current.forEach(tl => tl.kill());
    gsapTimelinesRef.current = [];

    let slowMoTriggered = false;
    let lionsRevealed = 0;
    const reelStoppedFlags = Array(REEL_COUNT).fill(false);
    let completedReels = 0;

    const blurState = Array(REEL_COUNT).fill(0);

    for (let r = 0; r < REEL_COUNT; r++) {
      const rd = newReelData[r];
      const el = reelContainerRefs.current[r];
      if (!el) continue;

      const tl = gsap.timeline();
      const proxy = { offset: 0, blur: 0 };

      const baseDelay = r * (stagger / 1000);
      const extraDelay = (r === nearMissReel) ? NEAR_MISS_EXTRA_DELAY / 1000 : 0;
      const totalFullSpeedDur = 0.5 + extraDelay;

      tl.to(proxy, {
        offset: MAX_SPEED * (ACCEL_DURATION / 16),
        duration: ACCEL_DURATION / 1000,
        ease: "power2.in",
        delay: baseDelay * 0.1,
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

      const fullSpeedTarget = rd.targetStopOffset - SYMBOL_HEIGHT * 3;
      tl.to(proxy, {
        offset: fullSpeedTarget,
        duration: totalFullSpeedDur,
        ease: "none",
        onUpdate: () => {
          rd.offset = proxy.offset;
          rd.phase = ReelPhase.FULL_SPEED;
          const speed = slowMoRef.current ? 0.35 : 1;
          const s = scaleRef.current;
          el.style.transform = `translateY(${-proxy.offset * s}px)`;
          reelOffsetsRef.current[r] = proxy.offset;

          lionsRevealed = 0;
          for (let rr = 0; rr < REEL_COUNT; rr++) {
            if (reelStoppedFlags[rr] && newReelData[rr].finalSymbols.includes(LION_INDEX)) {
              lionsRevealed++;
            }
          }
          if (lionsRevealed >= 2 && !slowMoTriggered && willSlowMo) {
            slowMoTriggered = true;
            slowMoRef.current = true;
            setSlowMotionActive(true);
            setLionCount(lionsRevealed);
            setZoomState("slow-zoom");
            playLionRoar();
            playImpact();
            tl.timeScale(0.35);
          }
        },
      });

      const finalDur = (slowMoRef.current ? decelDur : DECEL_DURATION) / 1000;
      tl.to(proxy, {
        offset: rd.targetStopOffset + SYMBOL_HEIGHT * 0.08,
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

          if (rd.finalSymbols.includes(LION_INDEX)) {
            lionsRevealed = 0;
            for (let rr = 0; rr < REEL_COUNT; rr++) {
              if (reelStoppedFlags[rr] && newReelData[rr].finalSymbols.includes(LION_INDEX)) lionsRevealed++;
            }
            setLionCount(lionsRevealed);
            if (lionsRevealed >= 2 && !slowMoTriggered && willSlowMo) {
              slowMoTriggered = true;
              slowMoRef.current = true;
              setSlowMotionActive(true);
              setZoomState("slow-zoom");
              playLionRoar();
              playImpact();
              gsapTimelinesRef.current.forEach(t => t.timeScale(0.35));
            }
          }

          if (completedReels >= REEL_COUNT) {
            spinActiveRef.current = false;
            setReelOffsets([...reelOffsetsRef.current]);
            setReelsStopped(Array(REEL_COUNT).fill(true));
            const grid = newReelData.map(rd2 => rd2.finalSymbols);
            processSpinResult(grid, isFreeSpinMode);
          }
        },
      });

      gsapTimelinesRef.current.push(tl);
    }
  }, [spinning, balance, bet, lineBet, freeSpins, showFreeSpinTrigger, showFreeSpinEnd, playReelSpin, playWhoosh, playLionRoar, playImpact, processSpinResult]);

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
    if (freeSpins > 0 && !spinning && !showFreeSpinTrigger && !showFreeSpinEnd && !showBigWinAnim) {
      const timer = setTimeout(() => startSpin(), 800);
      return () => clearTimeout(timer);
    }
  }, [freeSpins, spinning, showFreeSpinTrigger, showFreeSpinEnd, showBigWinAnim, startSpin]);

  useEffect(() => {
    return () => {
      spinActiveRef.current = false;
      if (animRef.current) cancelAnimationFrame(animRef.current);
      gsapTimelinesRef.current.forEach(tl => tl.kill());
      gsapTimelinesRef.current = [];
      if (bigWinIntervalRef.current) clearInterval(bigWinIntervalRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const sparkleData = useMemo(() =>
    Array.from({ length: 40 }, (_, i) => ({
      left: (i * 2.7 + 3) % 100,
      top: (i * 3.3 + 7) % 100,
      size: 3 + (i * 1.7) % 5,
      duration: 1.2 + (i * 0.3) % 1.5,
      delay: (i * 0.08) % 0.6,
    })), []);

  const explosionParticles = useMemo(() =>
    Array.from({ length: 50 }, (_, i) => {
      const angle = (i / 50) * 360;
      const distance = 60 + (i * 3.7) % 200;
      return {
        angle,
        distance,
        size: 3 + (i * 1.3) % 8,
        delay: (i * 0.02) % 0.3,
        color: i % 4 === 0 ? "#ffd700" : i % 4 === 1 ? "#ff8c00" : i % 4 === 2 ? "#ff4444" : "#8a2be2",
      };
    }), []);

  const bgParticles = useMemo(() =>
    Array.from({ length: 25 }, (_, i) => ({
      left: (i * 13 + 5) % 100,
      width: 2 + (i % 3) * 2,
      color: i % 4 === 0 ? "#ffd700" : i % 4 === 1 ? "#8a2be2" : i % 4 === 2 ? "#ff8c00" : "#ff4444",
      shadowSize: 6 + i % 5,
      duration: 8 + i * 0.5,
      delay: -i * 1.0,
    })), []);

  const { w: vw, h: vh } = useResponsiveSize();
  const isRotatedMobile = window.innerWidth < 1024 && window.innerHeight > window.innerWidth && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const isMobile = vw < 800 || isRotatedMobile;
  const reelGap = isMobile ? 3 : REEL_GAP;

  const topBarHeight = isRotatedMobile ? 16 : isMobile ? 18 : 50;
  const bottomControlsHeight = isRotatedMobile ? 30 : isMobile ? 34 : 90;
  const frameBorderSpace = isRotatedMobile ? 6 : isMobile ? 8 : 14;
  const framePadding = isRotatedMobile ? 16 : isMobile ? 20 : 30;
  const availableHeight = vh - topBarHeight - bottomControlsHeight - framePadding - frameBorderSpace;
  const maxSymFromHeight = Math.floor(availableHeight / ROW_COUNT);

  const maxGridWidth = Math.min(vw - (isMobile ? 50 : 60), 680);
  const maxSymFromWidth = Math.floor((maxGridWidth - (REEL_COUNT - 1) * reelGap) / REEL_COUNT);
  const maxSymCap = isRotatedMobile ? 55 : isMobile ? 60 : SYMBOL_HEIGHT;
  const actualSymSize = Math.max(40, Math.min(maxSymFromWidth, maxSymFromHeight, maxSymCap));
  const gridWidth = REEL_COUNT * actualSymSize + (REEL_COUNT - 1) * reelGap;
  const gridHeight = ROW_COUNT * actualSymSize;
  const scale = actualSymSize / SYMBOL_HEIGHT;
  scaleRef.current = scale;
  const isFreeSpinMode = freeSpins > 0 || freeSpinTotal > 0;

  const getZoomTransform = () => {
    switch (zoomState) {
      case "spin-in": return "scale(1.03)";
      case "slow-zoom": return "scale(1.06)";
      case "win-zoom": return "scale(1.05)";
      case "big-win": return "scale(1.08)";
      default: return "scale(1)";
    }
  };

  const getZoomTransition = () => {
    switch (zoomState) {
      case "spin-in": return "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)";
      case "slow-zoom": return "transform 1.5s cubic-bezier(0.25, 0.46, 0.45, 0.94)";
      case "win-zoom": return "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)";
      case "big-win": return "transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)";
      default: return "transform 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)";
    }
  };

  if (!imagesLoaded) {
    return (
      <div style={{
        width: "100%", height: "100%",
        background: "#050510",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
      }}>
        <div style={{ color: "#ffd700", fontSize: "18px", fontWeight: "bold", marginBottom: "16px" }}>
          Neon Dragon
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
            background: "linear-gradient(90deg, #8a2be2, #ffd700)",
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
      backgroundImage: "url('/images/neon-dragon-bg.webp')",
      backgroundSize: "cover",
      backgroundPosition: "center",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: isFreeSpinMode
          ? "radial-gradient(ellipse at 50% 30%, rgba(218,165,32,0.2), transparent 60%), radial-gradient(ellipse at 50% 80%, rgba(255,100,0,0.12), transparent 50%)"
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
        {bgParticles.map((p, i) => (
          <div key={i} style={{
            position: "absolute",
            left: `${p.left}%`,
            bottom: "-5%",
            width: `${p.width}px`,
            height: `${p.width}px`,
            borderRadius: "50%",
            background: p.color,
            boxShadow: `0 0 ${p.shadowSize}px currentColor`,
            animation: `slot2d-particle ${p.duration}s ${p.delay}s linear infinite`,
            opacity: 0,
          }} />
        ))}
      </div>

      {flashEffect && (
        <div style={{
          position: "fixed",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.6), rgba(255,215,0,0.3), transparent 70%)",
          zIndex: 90,
          pointerEvents: "none",
          animation: "slot2d-flash 0.3s ease-out forwards",
        }} />
      )}

      {slowMotionActive && (
        <>
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            background: "radial-gradient(ellipse at 50% 50%, rgba(255,215,0,0.1), rgba(218,165,32,0.05), transparent 70%)",
            zIndex: 2,
            pointerEvents: "none",
            animation: "slot2d-slowmo-pulse 1s ease-in-out infinite",
          }} />
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            border: "3px solid rgba(255,215,0,0.15)",
            boxShadow: "inset 0 0 80px rgba(255,215,0,0.08), inset 0 0 150px rgba(218,165,32,0.05)",
            zIndex: 2,
            pointerEvents: "none",
            animation: "slot2d-vignette-pulse 2s ease-in-out infinite",
          }} />
        </>
      )}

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
        <span style={{ fontSize: isMobile ? "16px" : "20px" }}>{isMuted ? "\uD83D\uDD07" : "\uD83D\uDD0A"}</span>
      </button>

      {/* Top Bar - Balance only on mobile, Balance+Bet on desktop */}
      <div style={{
        flexShrink: 0,
        position: "relative",
        zIndex: 10,
        display: "flex",
        flexDirection: isMobile ? "row" : "column",
        alignItems: "center",
        justifyContent: "center",
        gap: isRotatedMobile ? "6px" : isMobile ? "8px" : "6px",
        padding: isRotatedMobile ? "1px 6px" : isMobile ? "1px 8px" : "10px 16px",
      }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: isMobile ? "6px" : "12px",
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

            {isFreeSpinMode && (
              <div style={{
                background: "linear-gradient(135deg, rgba(218,165,32,0.3), rgba(255,140,0,0.3))",
                border: "2px solid #ffd700",
                borderRadius: isRotatedMobile ? "10px" : isMobile ? "14px" : "20px",
                padding: isRotatedMobile ? "1px 6px" : isMobile ? "2px 6px" : "6px 16px",
                display: "flex", alignItems: "center", gap: isMobile ? "3px" : "8px",
                animation: "slot2d-free-badge 2s ease-in-out infinite",
                boxShadow: "0 0 20px rgba(255,215,0,0.3)",
              }}>
                <span style={{ fontSize: isRotatedMobile ? "9px" : isMobile ? "10px" : "16px" }}>🦁</span>
                <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "9px" : isMobile ? "10px" : "15px", fontWeight: "bold" }}>
                  FREE: {freeSpins}
                </span>
              </div>
            )}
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

      {/* Middle Section - Reels */}
      <div style={{
        flex: 1,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        zIndex: 10,
      }}>
        <div style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: getZoomTransform(),
          transition: getZoomTransition(),
          animation: screenShake ? "slot2d-shake 0.15s ease-in-out" : "none",
        }}>
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div className="slot2d-reel-frame" style={{
            position: "relative",
          }}>
            {(() => {
              const bw = isRotatedMobile ? 5 : isMobile ? 7 : 10;
              const outerBw = isRotatedMobile ? 3 : isMobile ? 4 : 6;
              const cornerSize = isRotatedMobile ? 22 : isMobile ? 32 : 48;
              const gemSize = isRotatedMobile ? 14 : isMobile ? 18 : 26;
              const glowSize = isRotatedMobile ? 8 : isMobile ? 12 : 18;
              const cornerPositions = [
                { top: `-${outerBw + 2}px`, left: `-${outerBw + 2}px`, transform: "rotate(0deg)" },
                { top: `-${outerBw + 2}px`, right: `-${outerBw + 2}px`, transform: "rotate(90deg)" },
                { bottom: `-${outerBw + 2}px`, right: `-${outerBw + 2}px`, transform: "rotate(180deg)" },
                { bottom: `-${outerBw + 2}px`, left: `-${outerBw + 2}px`, transform: "rotate(270deg)" },
              ];
              const gemPositions = [
                { top: "50%", left: `-${outerBw + gemSize / 2 + 2}px`, transform: "translateY(-50%)" },
                { top: "50%", right: `-${outerBw + gemSize / 2 + 2}px`, transform: "translateY(-50%)" },
                { top: `-${outerBw + gemSize / 2 + 2}px`, left: "50%", transform: "translateX(-50%)" },
                { bottom: `-${outerBw + gemSize / 2 + 2}px`, left: "50%", transform: "translateX(-50%)" },
              ];
              return (
                <>
                  <div style={{
                    position: "absolute",
                    top: `-${outerBw + 1}px`, left: `-${outerBw + 1}px`,
                    width: `calc(100% + ${(outerBw + 1) * 2}px)`,
                    height: `calc(100% + ${(outerBw + 1) * 2}px)`,
                    pointerEvents: "none", zIndex: 14,
                    borderRadius: isMobile ? "6px" : "10px",
                    border: `${outerBw}px solid`,
                    borderImage: "linear-gradient(180deg, #daa520 0%, #8b6914 15%, #ffd700 30%, #b8860b 50%, #ffd700 70%, #8b6914 85%, #daa520 100%) 1",
                    boxShadow: `0 0 ${glowSize}px rgba(255,215,0,0.5), 0 0 ${glowSize * 2}px rgba(255,215,0,0.15)`,
                  }} />
                  <div style={{
                    position: "absolute",
                    top: 0, left: 0, width: "100%", height: "100%",
                    pointerEvents: "none", zIndex: 13,
                    borderRadius: isMobile ? "3px" : "5px",
                    border: `${bw}px solid`,
                    borderImage: "linear-gradient(180deg, #8b0000 0%, #b22222 20%, #a01010 40%, #8b0000 60%, #b22222 80%, #8b0000 100%) 1",
                    boxShadow: `inset 0 0 ${glowSize}px rgba(139,0,0,0.3), inset 0 0 ${glowSize * 2}px rgba(139,0,0,0.1)`,
                  }} />
                  <div style={{
                    position: "absolute",
                    top: `${bw}px`, left: `${bw}px`,
                    width: `calc(100% - ${bw * 2}px)`, height: `calc(100% - ${bw * 2}px)`,
                    pointerEvents: "none", zIndex: 14,
                    borderRadius: isMobile ? "2px" : "3px",
                    border: `2px solid`,
                    borderImage: "linear-gradient(180deg, #ffd700 0%, #b8860b 50%, #ffd700 100%) 1",
                  }} />
                  {cornerPositions.map((pos, i) => (
                    <div key={`corner-${i}`} style={{
                      position: "absolute", ...pos,
                      width: `${cornerSize}px`, height: `${cornerSize}px`,
                      pointerEvents: "none", zIndex: 16,
                    }}>
                      <svg viewBox="0 0 50 50" width="100%" height="100%">
                        <defs>
                          <linearGradient id={`drg${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#ffd700" />
                            <stop offset="30%" stopColor="#ff8c00" />
                            <stop offset="60%" stopColor="#ffd700" />
                            <stop offset="100%" stopColor="#daa520" />
                          </linearGradient>
                          <radialGradient id={`gem${i}`} cx="50%" cy="40%" r="45%">
                            <stop offset="0%" stopColor="#ff4444" />
                            <stop offset="40%" stopColor="#cc0000" />
                            <stop offset="100%" stopColor="#660000" />
                          </radialGradient>
                        </defs>
                        <path d="M0,0 L22,0 Q14,4 8,8 Q4,14 0,22 Z" fill={`url(#drg${i})`} />
                        <path d="M2,0 L18,0 Q12,3 7,7 Q3,12 0,18 Z" fill={`url(#drg${i})`} opacity="0.4" />
                        <circle cx="5" cy="5" r="4" fill={`url(#gem${i})`} stroke="#ffd700" strokeWidth="1" />
                        <ellipse cx="4" cy="3.5" rx="1.5" ry="1" fill="rgba(255,255,255,0.5)" />
                        <circle cx="5" cy="5" r="4" fill="none" stroke="rgba(255,215,0,0.6)" strokeWidth="0.5">
                          <animate attributeName="opacity" values="0.3;0.8;0.3" dur="2.5s" begin={`${i * 0.6}s`} repeatCount="indefinite" />
                        </circle>
                      </svg>
                    </div>
                  ))}
                  {gemPositions.map((pos, i) => (
                    <div key={`gem-${i}`} style={{
                      position: "absolute", ...pos,
                      width: `${gemSize}px`, height: `${gemSize}px`,
                      pointerEvents: "none", zIndex: 16,
                    }}>
                      <svg viewBox="0 0 30 30" width="100%" height="100%">
                        <defs>
                          <radialGradient id={`mg${i}`} cx="50%" cy="40%" r="45%">
                            <stop offset="0%" stopColor="#ff4444" />
                            <stop offset="50%" stopColor="#cc0000" />
                            <stop offset="100%" stopColor="#660000" />
                          </radialGradient>
                        </defs>
                        <circle cx="15" cy="15" r="11" fill="#8b6914" />
                        <circle cx="15" cy="15" r="10" fill={`url(#mg${i})`} stroke="#ffd700" strokeWidth="1.5" />
                        <ellipse cx="13" cy="12" rx="4" ry="3" fill="rgba(255,255,255,0.35)" />
                        <circle cx="15" cy="15" r="11" fill="none" stroke="rgba(255,215,0,0.5)" strokeWidth="0.8">
                          <animate attributeName="opacity" values="0.2;0.7;0.2" dur="3s" begin={`${i * 0.7}s`} repeatCount="indefinite" />
                        </circle>
                      </svg>
                    </div>
                  ))}
                  <div style={{
                    position: "absolute", top: `-${outerBw}px`, left: "15%", width: "70%", height: `${outerBw}px`,
                    background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), rgba(255,215,0,0.7), rgba(255,255,255,0.3), transparent)",
                    pointerEvents: "none", zIndex: 15,
                    animation: "slot2d-frame-shimmer 3s ease-in-out infinite",
                  }} />
                  <div style={{
                    position: "absolute", bottom: `-${outerBw}px`, left: "15%", width: "70%", height: `${outerBw}px`,
                    background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), rgba(255,215,0,0.7), rgba(255,255,255,0.3), transparent)",
                    pointerEvents: "none", zIndex: 15,
                    animation: "slot2d-frame-shimmer 3s ease-in-out infinite 1.5s",
                  }} />
                </>
              );
            })()}
            <div style={{
              position: "relative",
              zIndex: 1,
            }}>
              <div style={{
                display: "flex",
                gap: `${reelGap}px`,
                justifyContent: "center",
                overflow: "hidden",
                borderRadius: isMobile ? "4px" : "6px",
                width: `${gridWidth}px`,
                height: `${gridHeight}px`,
                position: "relative",
                backgroundImage: "url(/images/slots/reel-bg.png)",
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}>
                {Array.from({ length: ROW_COUNT - 1 }, (_, ri) => (
                  <div key={`hline-${ri}`} style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: `${(ri + 1) * actualSymSize - 1}px`,
                    height: "2px",
                    background: "linear-gradient(90deg, rgba(139,105,20,0.3) 0%, rgba(218,165,32,0.8) 10%, rgba(255,223,100,1) 30%, rgba(255,215,0,1) 50%, rgba(255,223,100,1) 70%, rgba(218,165,32,0.8) 90%, rgba(139,105,20,0.3) 100%)",
                    boxShadow: "0 0 6px rgba(255,215,0,0.6), 0 0 12px rgba(255,215,0,0.2)",
                    zIndex: 12,
                    pointerEvents: "none",
                  }} />
                ))}
                {Array.from({ length: REEL_COUNT - 1 }, (_, ci) => (
                  <div key={`vline-${ci}`} style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${(ci + 1) * actualSymSize + ci * reelGap + Math.floor(reelGap / 2)}px`,
                    width: "2px",
                    background: "linear-gradient(180deg, rgba(139,105,20,0.3) 0%, rgba(218,165,32,0.8) 10%, rgba(255,223,100,1) 30%, rgba(255,215,0,1) 50%, rgba(255,223,100,1) 70%, rgba(218,165,32,0.8) 90%, rgba(139,105,20,0.3) 100%)",
                    boxShadow: "0 0 6px rgba(255,215,0,0.6), 0 0 12px rgba(255,215,0,0.2)",
                    zIndex: 12,
                    pointerEvents: "none",
                  }} />
                ))}
                {reelStrips.map((strip, reelIndex) => {
                  const offset = reelOffsets[reelIndex];
                  const isStopped = reelsStopped[reelIndex];
                  const justStopped = reelStopFlash === reelIndex;
                  const blurAmount = reelBlurIntensity[reelIndex] || 0;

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
                          animation: "slot2d-reel-flash 0.25s ease-out forwards",
                        }} />
                      )}

                      {blurAmount > 0 && (
                        <div
                          ref={el => { reelBlurRefs.current[reelIndex] = el; }}
                          style={{
                            position: "absolute",
                            top: 0, left: 0, right: 0, bottom: 0,
                            zIndex: 14,
                            pointerEvents: "none",
                            background: `linear-gradient(180deg, 
                              rgba(138,43,226,${0.08 * blurAmount}), 
                              rgba(255,215,0,${0.03 * blurAmount}), 
                              rgba(138,43,226,${0.08 * blurAmount}))`,
                            backdropFilter: `blur(${blurAmount * 3}px)`,
                            WebkitBackdropFilter: `blur(${blurAmount * 3}px)`,
                            opacity: blurAmount,
                            transition: "opacity 0.1s ease",
                          }}
                        />
                      )}
                      <div
                        ref={el => { reelContainerRefs.current[reelIndex] = el; }}
                        style={{
                        position: "absolute",
                        top: 0, left: 0, width: "100%",
                        transform: spinning ? undefined : `translateY(${-offset * scale}px)`,
                        willChange: "transform",
                      }}>
                        {strip.map((symIdx, globalIdx) => {
                          const sym = SYMBOL_IMAGES[symIdx];

                          let isWinSymbol = false;
                          let isLionSymbol = false;
                          let isWildSymbol = false;
                          if (isStopped && !spinning) {
                            const rd = reelDataRef.current[reelIndex];
                            if (rd) {
                              const rowInGrid = globalIdx - rd.finalStartIndex;
                              if (rowInGrid >= 0 && rowInGrid < ROW_COUNT) {
                                isWinSymbol = winPositions.has(`${reelIndex}-${rowInGrid}`);
                                isLionSymbol = lionPositions.has(`${reelIndex}-${rowInGrid}`);
                                isWildSymbol = symIdx === WILD_INDEX && isWinSymbol;
                              }
                            }
                          }

                          const isHighlighted = isWinSymbol || isLionSymbol;

                          return (
                            <div
                              key={`${reelIndex}-${globalIdx}`}
                              style={{
                                width: actualSymSize,
                                height: actualSymSize,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                padding: isMobile ? "3px" : "6px",
                                boxSizing: "border-box",
                                position: "relative",
                              }}
                            >
                              {isWinSymbol && (
                                <div style={{
                                  position: "absolute",
                                  top: 2, left: 2, right: 2, bottom: 2,
                                  borderRadius: "10px",
                                  border: "2px solid #ffd700",
                                  boxShadow: "0 0 20px rgba(255,215,0,0.7), 0 0 40px rgba(255,215,0,0.3), inset 0 0 20px rgba(255,215,0,0.2)",
                                  animation: "slot2d-win-glow 0.8s ease-in-out infinite",
                                  zIndex: 5,
                                }} />
                              )}
                              {isLionSymbol && !isWinSymbol && (
                                <div style={{
                                  position: "absolute",
                                  top: 0, left: 0, right: 0, bottom: 0,
                                  borderRadius: "12px",
                                  border: "3px solid #ff8c00",
                                  boxShadow: "0 0 25px rgba(255,140,0,0.8), 0 0 50px rgba(255,215,0,0.4), inset 0 0 25px rgba(255,140,0,0.3)",
                                  animation: "slot2d-lion-glow 0.6s ease-in-out infinite",
                                  zIndex: 5,
                                }} />
                              )}
                              {isWildSymbol && (
                                <div style={{
                                  position: "absolute",
                                  top: 0, left: 0, right: 0, bottom: 0,
                                  borderRadius: "12px",
                                  border: "3px solid #00ff88",
                                  boxShadow: "0 0 25px rgba(0,255,136,0.8), 0 0 50px rgba(0,255,200,0.4), inset 0 0 25px rgba(0,255,136,0.3)",
                                  animation: "slot2d-win-glow 0.6s ease-in-out infinite",
                                  zIndex: 6,
                                }} />
                              )}
                              <img
                                src={sym.src}
                                alt={sym.name}
                                loading="eager"
                                style={{
                                  width: "88%",
                                  height: "88%",
                                  objectFit: "contain",
                                  filter: isHighlighted
                                    ? "brightness(1.4) drop-shadow(0 0 15px rgba(255,215,0,0.8)) drop-shadow(0 0 30px rgba(255,140,0,0.4))"
                                    : "none",
                                  animation: isLionSymbol
                                    ? "slot2d-lion-bounce 0.6s ease-in-out infinite"
                                    : isWinSymbol
                                      ? "slot2d-sym-bounce 0.5s ease-in-out infinite"
                                      : "none",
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

                {spinning && (
                  <>
                    <div style={{
                      position: "absolute",
                      top: "50%", left: 0, right: 0, height: "2px",
                      transform: "translateY(-50%)",
                      background: "linear-gradient(90deg, transparent, rgba(138,43,226,0.6), rgba(255,215,0,0.4), rgba(138,43,226,0.6), transparent)",
                      zIndex: 12, pointerEvents: "none",
                      animation: "slot2d-scanline 0.8s ease-in-out infinite",
                      boxShadow: "0 0 10px rgba(138,43,226,0.4)",
                    }} />
                    <div style={{
                      position: "absolute",
                      top: 0, left: 0, right: 0, bottom: 0,
                      background: "linear-gradient(0deg, transparent 0%, rgba(138,43,226,0.03) 50%, transparent 100%)",
                      backgroundSize: "100% 4px",
                      zIndex: 11, pointerEvents: "none",
                      opacity: 0.5,
                    }} />
                  </>
                )}

                <div style={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, height: "30px",
                  background: "linear-gradient(to bottom, rgba(5,3,15,0.95), transparent)",
                  zIndex: 13, pointerEvents: "none",
                }} />
                <div style={{
                  position: "absolute",
                  bottom: 0, left: 0, right: 0, height: "30px",
                  background: "linear-gradient(to top, rgba(5,3,15,0.95), transparent)",
                  zIndex: 13, pointerEvents: "none",
                }} />
              </div>
            </div>
          </div>

          {winExplosion && (
            <div style={{
              position: "absolute",
              top: "50%", left: "50%",
              width: 0, height: 0,
              zIndex: 25,
              pointerEvents: "none",
            }}>
              {explosionParticles.map((p, i) => (
                <div key={i} style={{
                  position: "absolute",
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  borderRadius: "50%",
                  background: p.color,
                  boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
                  animation: `slot2d-explode 1.5s ${p.delay}s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards`,
                  transform: `rotate(${p.angle}deg) translateX(0)`,
                  opacity: 0,
                  ["--explode-dist" as string]: `${p.distance}px`,
                  ["--explode-angle" as string]: `${p.angle}deg`,
                }} />
              ))}
            </div>
          )}
        </div>

        {slowMotionActive && spinning && (
          <div style={{
            position: "absolute",
            top: "-45px", left: "50%",
            transform: "translateX(-50%)",
            zIndex: 35,
            textAlign: "center",
            animation: "slot2d-slowmo-text 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
            pointerEvents: "none",
          }}>
            <div style={{
              background: "linear-gradient(135deg, rgba(255,215,0,0.25), rgba(255,140,0,0.25))",
              border: "2px solid rgba(255,215,0,0.6)",
              borderRadius: "25px",
              padding: "8px 24px",
              boxShadow: "0 0 30px rgba(255,215,0,0.4), 0 0 60px rgba(255,140,0,0.2)",
              backdropFilter: "blur(10px)",
            }}>
              <span style={{
                color: "#ffd700",
                fontSize: "clamp(12px, 3vw, 16px)",
                fontWeight: "bold",
                letterSpacing: "clamp(2px, 0.8vw, 4px)",
                animation: "slot2d-text-pulse 0.8s ease-in-out infinite",
                textShadow: "0 0 10px rgba(255,215,0,0.5), 0 0 20px rgba(255,215,0,0.3)",
              }}>
                🦁 {lionCount} LIONS...
              </span>
            </div>
          </div>
        )}

        {showWin && totalWin > 0 && zoomState !== "big-win" && (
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
              background: "linear-gradient(135deg, rgba(15,8,40,0.97), rgba(25,12,55,0.97))",
              border: "2px solid #ffd700",
              borderRadius: "24px",
              padding: isMobile ? "14px 24px" : "20px 40px",
              boxShadow: "0 0 40px rgba(255,215,0,0.4), 0 0 80px rgba(138,43,226,0.3)",
            }}>
              <div style={{
                color: "#ffd700", fontSize: isMobile ? "11px" : "14px",
                letterSpacing: isMobile ? "3px" : "5px",
                textTransform: "uppercase", marginBottom: "6px",
                animation: "slot2d-text-pulse 0.6s ease-in-out infinite",
                textShadow: "0 0 15px rgba(255,215,0,0.5)",
                fontWeight: "bold",
              }}>YOU WIN</div>
              <div style={{
                fontSize: isMobile ? "24px" : "36px",
                fontWeight: "900",
                background: "linear-gradient(135deg, #ffd700, #ff8c00, #ff4444, #ffd700)",
                backgroundSize: "300% 100%",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 4px 12px rgba(255,215,0,0.6))",
              }}>${totalWin.toFixed(2)}</div>
              {wins.map((w, i) => (
                <div key={i} style={{ color: "rgba(255,255,255,0.7)", fontSize: "11px", marginTop: "4px" }}>
                  {w.count}x {SYMBOL_IMAGES.find(s => s.id === w.symbolId)?.name} — Line {w.lineIndex + 1} — ${w.payout.toFixed(2)}
                </div>
              ))}
              {isFreeSpinMode && (
                <div style={{
                  color: "#00ff88", fontSize: "11px", marginTop: "8px",
                  textShadow: "0 0 10px rgba(0,255,136,0.5)",
                }}>x{FREE_SPIN_MULTIPLIER} FREE SPIN MULTIPLIER</div>
              )}
            </div>
          </div>
        )}

        <BigWinAnimation
          visible={showBigWinAnim}
          winAmount={bigWinAmount}
          onComplete={() => {
            setShowBigWinAnim(false);
            setZoomState("idle");
          }}
        />

        <button
          onClick={() => {
            setBigWinAmount(bet * 25);
            setShowBigWinAnim(true);
            setZoomState("big-win");
          }}
          style={{
            position: "absolute",
            top: isMobile ? "6px" : "10px",
            right: isMobile ? "6px" : "10px",
            zIndex: 50,
            background: "linear-gradient(135deg, #ff4444, #cc0000)",
            border: "2px solid #ffd700",
            borderRadius: "8px",
            color: "#ffd700",
            fontSize: isMobile ? "9px" : "11px",
            fontWeight: "bold",
            padding: isMobile ? "4px 8px" : "6px 12px",
            cursor: "pointer",
            letterSpacing: "1px",
            boxShadow: "0 2px 10px rgba(255,0,0,0.4)",
          }}
        >
          TEST BIG WIN
        </button>
        </div>
      </div>

      {/* Bottom Controls */}
      <div style={{
        flexShrink: 0,
        position: "relative",
        zIndex: 10,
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
            <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={spinning || isFreeSpinMode} style={{
              width: isRotatedMobile ? "16px" : "18px", height: isRotatedMobile ? "16px" : "18px",
              borderRadius: "50%",
              background: "rgba(138,43,226,0.3)",
              border: "1px solid rgba(138,43,226,0.5)",
              color: "#fff", fontSize: isRotatedMobile ? "10px" : "11px",
              cursor: spinning || isFreeSpinMode ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: spinning || isFreeSpinMode ? 0.5 : 1,
              padding: 0,
            }}>−</button>
            <div style={{ textAlign: "center", minWidth: isRotatedMobile ? "30px" : "36px" }}>
              <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "5px" : "5px", letterSpacing: "1px" }}>BET</div>
              <div style={{ color: "#fff", fontSize: isRotatedMobile ? "8px" : "9px", fontWeight: "bold" }}>${bet.toFixed(2)}</div>
            </div>
            <button onClick={() => { increaseBet(); playBetChange(); }} disabled={spinning || isFreeSpinMode} style={{
              width: isRotatedMobile ? "16px" : "18px", height: isRotatedMobile ? "16px" : "18px",
              borderRadius: "50%",
              background: "rgba(138,43,226,0.3)",
              border: "1px solid rgba(138,43,226,0.5)",
              color: "#fff", fontSize: isRotatedMobile ? "10px" : "11px",
              cursor: spinning || isFreeSpinMode ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: spinning || isFreeSpinMode ? 0.5 : 1,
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
            <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={spinning || isFreeSpinMode} style={{
              width: "28px", height: "28px",
              borderRadius: "50%",
              background: "rgba(138,43,226,0.3)",
              border: "1px solid rgba(138,43,226,0.5)",
              color: "#fff", fontSize: "16px",
              cursor: spinning || isFreeSpinMode ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: spinning || isFreeSpinMode ? 0.5 : 1,
              padding: 0,
            }}>−</button>
            <div style={{ textAlign: "center", minWidth: "70px" }}>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px", letterSpacing: "1px", textTransform: "uppercase" }}>BET</div>
              <div style={{ color: "#fff", fontSize: "14px", fontWeight: "bold" }}>${bet.toFixed(2)}</div>
            </div>
            <button onClick={() => { increaseBet(); playBetChange(); }} disabled={spinning || isFreeSpinMode} style={{
              width: "28px", height: "28px",
              borderRadius: "50%",
              background: "rgba(138,43,226,0.3)",
              border: "1px solid rgba(138,43,226,0.5)",
              color: "#fff", fontSize: "16px",
              cursor: spinning || isFreeSpinMode ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: spinning || isFreeSpinMode ? 0.5 : 1,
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
            disabled={spinning || (!isFreeSpinMode && balance < bet) || showFreeSpinTrigger || showFreeSpinEnd || showBigWinAnim}
            style={{
              width: isRotatedMobile ? "28px" : isMobile ? "34px" : "90px", height: isRotatedMobile ? "28px" : isMobile ? "34px" : "90px",
              borderRadius: "50%",
              border: isMobile ? "2px solid" : "3px solid",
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
            borderRadius: isRotatedMobile ? "6px" : isMobile ? "8px" : "12px",
            padding: isRotatedMobile ? "1px 6px" : isMobile ? "2px 8px" : "6px 16px",
            border: "1px solid rgba(138,43,226,0.3)",
          }}>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "5px" : isMobile ? "6px" : "9px", letterSpacing: "1px" }}>LINES</div>
            <div style={{ color: "#fff", fontSize: isRotatedMobile ? "9px" : isMobile ? "10px" : "14px", fontWeight: "bold" }}>25</div>
          </div>
      </div>

      {showFreeSpinTrigger && (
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
                background: i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#ff8c00" : "#ff4444",
                boxShadow: `0 0 ${10 + i % 6}px ${i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#ff8c00" : "#ff4444"}`,
                animation: `slot2d-trigger-sparkle ${sp.duration}s ${sp.delay}s ease-in-out infinite`,
              }} />
            ))}
          </div>

          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            background: "radial-gradient(circle at 50% 50%, rgba(255,215,0,0.1), transparent 60%)",
            pointerEvents: "none",
            animation: "slot2d-radial-burst 2s ease-in-out infinite",
          }} />

          <div style={{
            textAlign: "center",
            animation: "slot2d-trigger-popup 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
            zIndex: 101,
          }}>
            <div style={{
              fontSize: isMobile ? "45px" : "70px",
              marginBottom: isMobile ? "6px" : "10px",
              animation: "slot2d-lion-mega-bounce 1s ease-in-out infinite",
              filter: "drop-shadow(0 0 30px rgba(255,215,0,0.7)) drop-shadow(0 0 60px rgba(255,140,0,0.4))",
            }}>🦁</div>
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.95), rgba(30,15,60,0.95))",
              border: "3px solid #ffd700",
              borderRadius: isMobile ? "16px" : "24px",
              padding: isMobile ? "18px 28px" : "30px 50px",
              boxShadow: "0 0 80px rgba(255,215,0,0.5), 0 0 150px rgba(138,43,226,0.3), inset 0 0 40px rgba(255,215,0,0.08)",
              animation: "slot2d-card-breathe 2s ease-in-out infinite",
            }}>
              <div style={{
                color: "#ffd700",
                fontSize: isMobile ? "14px" : "18px",
                letterSpacing: isMobile ? "4px" : "6px",
                textTransform: "uppercase",
                marginBottom: isMobile ? "6px" : "10px",
                animation: "slot2d-text-pulse 1s ease-in-out infinite",
                textShadow: "0 0 15px rgba(255,215,0,0.5), 0 0 30px rgba(255,215,0,0.3)",
              }}>FREE SPINS</div>
              <div style={{
                fontSize: isMobile ? "44px" : "64px",
                fontWeight: "900",
                background: "linear-gradient(135deg, #ffd700, #ff8c00, #ff4444, #ffd700)",
                backgroundSize: "300% 100%",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 6px 16px rgba(255,215,0,0.6))",
                animation: "slot2d-big-number 2s linear infinite",
                lineHeight: 1.1,
              }}>{freeSpinAwardCount}</div>
              <div style={{
                color: "rgba(255,255,255,0.8)",
                fontSize: isMobile ? "11px" : "14px",
                marginTop: isMobile ? "5px" : "8px",
                letterSpacing: isMobile ? "2px" : "3px",
                textShadow: "0 0 10px rgba(255,255,255,0.3)",
              }}>FREE GAMES AWARDED!</div>

              <button
                onClick={acceptFreeSpins}
                style={{
                  marginTop: isMobile ? "14px" : "22px",
                  padding: isMobile ? "10px 30px" : "14px 45px",
                  background: "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                  backgroundSize: "200% 100%",
                  border: "2px solid rgba(255,255,255,0.4)",
                  borderRadius: "30px",
                  color: "#000",
                  fontSize: isMobile ? "14px" : "18px",
                  fontWeight: "bold",
                  letterSpacing: isMobile ? "2px" : "4px",
                  cursor: "pointer",
                  boxShadow: "0 6px 25px rgba(255,215,0,0.5), 0 0 50px rgba(255,140,0,0.2)",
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
          background: "rgba(0,0,0,0.85)",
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
            {sparkleData.slice(0, 25).map((sp, i) => (
              <div key={i} style={{
                position: "absolute",
                left: `${sp.left}%`,
                top: `${sp.top}%`,
                width: `${sp.size + 2}px`,
                height: `${sp.size + 2}px`,
                borderRadius: "50%",
                background: i % 2 === 0 ? "#ffd700" : "#8a2be2",
                boxShadow: `0 0 ${12 + i % 5}px ${i % 2 === 0 ? "#ffd700" : "#8a2be2"}`,
                animation: `slot2d-trigger-sparkle ${sp.duration}s ${sp.delay}s ease-in-out infinite`,
              }} />
            ))}
          </div>

          <div style={{
            textAlign: "center",
            animation: "slot2d-trigger-popup 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}>
            <div style={{
              background: "linear-gradient(135deg, rgba(15,8,40,0.97), rgba(30,15,60,0.97))",
              border: "3px solid #ffd700",
              borderRadius: isMobile ? "16px" : "24px",
              padding: isMobile ? "20px 30px" : "35px 55px",
              boxShadow: "0 0 80px rgba(255,215,0,0.5), 0 0 150px rgba(138,43,226,0.3)",
              animation: "slot2d-card-breathe 2s ease-in-out infinite",
            }}>
              <div style={{
                color: "#ffd700",
                fontSize: isMobile ? "13px" : "18px",
                letterSpacing: isMobile ? "3px" : "6px",
                textTransform: "uppercase",
                marginBottom: "6px",
                textShadow: "0 0 15px rgba(255,215,0,0.5)",
              }}>FREE SPINS COMPLETE</div>
              <div style={{
                color: "rgba(255,255,255,0.6)",
                fontSize: isMobile ? "11px" : "13px",
                marginBottom: isMobile ? "8px" : "14px",
              }}>{freeSpinTotal} Free Games Played</div>
              <div style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: isMobile ? "11px" : "13px",
                letterSpacing: "3px",
                marginBottom: "6px",
              }}>TOTAL WON</div>
              <div style={{
                fontSize: isMobile ? "36px" : "54px",
                fontWeight: "900",
                background: "linear-gradient(135deg, #ffd700, #ff8c00, #ff4444, #ffd700)",
                backgroundSize: "300% 100%",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 6px 16px rgba(255,215,0,0.6))",
                animation: "slot2d-big-number 2s linear infinite",
                lineHeight: 1.1,
              }}>${freeSpinWinnings.toFixed(2)}</div>

              <button
                onClick={closeFreeSpinEnd}
                style={{
                  marginTop: isMobile ? "14px" : "22px",
                  padding: isMobile ? "10px 30px" : "14px 45px",
                  background: "linear-gradient(135deg, #8a2be2, #6a1b9a, #8a2be2)",
                  backgroundSize: "200% 100%",
                  border: "2px solid rgba(255,255,255,0.2)",
                  borderRadius: "30px",
                  color: "#fff",
                  fontSize: isMobile ? "13px" : "16px",
                  fontWeight: "bold",
                  letterSpacing: isMobile ? "2px" : "4px",
                  cursor: "pointer",
                  boxShadow: "0 6px 25px rgba(138,43,226,0.5)",
                  animation: "slot2d-btn-shimmer 2s linear infinite",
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
          0% { transform: translateY(0) rotate(0deg); opacity: 0; }
          10% { opacity: 0.7; }
          50% { opacity: 0.5; }
          90% { opacity: 0.3; }
          100% { transform: translateY(-110vh) rotate(360deg); opacity: 0; }
        }
        @keyframes slot2d-frame-shimmer {
          0%, 100% { opacity: 0.3; transform: scaleX(0.6); }
          50% { opacity: 1; transform: scaleX(1); }
        }
        @keyframes slot2d-shake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-3px, 2px); }
          40% { transform: translate(3px, -2px); }
          60% { transform: translate(-2px, -3px); }
          80% { transform: translate(2px, 3px); }
        }
        @keyframes slot2d-flash {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes slot2d-reel-flash {
          0% { opacity: 0.8; }
          100% { opacity: 0; }
        }
        @keyframes slot2d-win-glow {
          0%, 100% { box-shadow: 0 0 15px rgba(255,215,0,0.5), 0 0 30px rgba(255,215,0,0.2), inset 0 0 15px rgba(255,215,0,0.15); }
          50% { box-shadow: 0 0 35px rgba(255,215,0,0.9), 0 0 60px rgba(255,215,0,0.4), inset 0 0 30px rgba(255,215,0,0.3); }
        }
        @keyframes slot2d-lion-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(255,140,0,0.6), 0 0 40px rgba(255,215,0,0.3), inset 0 0 20px rgba(255,140,0,0.2); border-color: #ff8c00; }
          50% { box-shadow: 0 0 40px rgba(255,140,0,0.9), 0 0 80px rgba(255,215,0,0.5), inset 0 0 35px rgba(255,140,0,0.3); border-color: #ffd700; }
        }
        @keyframes slot2d-sym-bounce {
          0%, 100% { transform: scale(1); }
          25% { transform: scale(1.12) rotate(-2deg); }
          75% { transform: scale(1.08) rotate(2deg); }
        }
        @keyframes slot2d-lion-bounce {
          0%, 100% { transform: scale(1) rotate(-3deg); }
          50% { transform: scale(1.15) rotate(3deg); }
        }
        @keyframes slot2d-lion-mega-bounce {
          0%, 100% { transform: scale(1) rotate(-5deg); }
          25% { transform: scale(1.2) rotate(5deg); }
          50% { transform: scale(0.95) rotate(-3deg); }
          75% { transform: scale(1.15) rotate(3deg); }
        }
        @keyframes slot2d-win-popup {
          0% { transform: translate(-50%, -50%) scale(0.3); opacity: 0; }
          50% { transform: translate(-50%, -50%) scale(1.15); }
          70% { transform: translate(-50%, -50%) scale(0.95); }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
        @keyframes slot2d-darken-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes slot2d-big-win-popup {
          0% { transform: translate(-50%, -50%) scale(0.1) rotate(-10deg); opacity: 0; }
          40% { transform: translate(-50%, -50%) scale(1.2) rotate(3deg); }
          60% { transform: translate(-50%, -50%) scale(0.9) rotate(-2deg); }
          80% { transform: translate(-50%, -50%) scale(1.05) rotate(1deg); }
          100% { transform: translate(-50%, -50%) scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes slot2d-spin-pulse {
          0%, 100% { box-shadow: 0 0 25px rgba(138,43,226,0.5), 0 0 50px rgba(255,215,0,0.2); }
          50% { box-shadow: 0 0 40px rgba(138,43,226,0.8), 0 0 80px rgba(255,215,0,0.4); transform: scale(1.06); }
        }
        @keyframes slot2d-free-spin-pulse {
          0%, 100% { box-shadow: 0 0 30px rgba(255,215,0,0.5), 0 0 60px rgba(255,140,0,0.3); }
          50% { box-shadow: 0 0 55px rgba(255,215,0,0.9), 0 0 100px rgba(255,140,0,0.5); transform: scale(1.1); }
        }
        @keyframes slot2d-spin-rotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes slot2d-free-badge {
          0%, 100% { box-shadow: 0 0 15px rgba(255,215,0,0.2); transform: scale(1); }
          50% { box-shadow: 0 0 35px rgba(255,215,0,0.5); transform: scale(1.03); }
        }
        @keyframes slot2d-slowmo-pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.8; }
        }
        @keyframes slot2d-vignette-pulse {
          0%, 100% { box-shadow: inset 0 0 80px rgba(255,215,0,0.05); }
          50% { box-shadow: inset 0 0 120px rgba(255,215,0,0.12); }
        }
        @keyframes slot2d-slowmo-text {
          0% { transform: translateX(-50%) translateY(15px) scale(0.8); opacity: 0; }
          100% { transform: translateX(-50%) translateY(0) scale(1); opacity: 1; }
        }
        @keyframes slot2d-text-pulse {
          0%, 100% { opacity: 0.8; }
          50% { opacity: 1; text-shadow: 0 0 25px rgba(255,215,0,0.7), 0 0 50px rgba(255,215,0,0.3); }
        }
        @keyframes slot2d-overlay-in {
          0% { opacity: 0; backdrop-filter: blur(0px); }
          100% { opacity: 1; backdrop-filter: blur(5px); }
        }
        @keyframes slot2d-trigger-popup {
          0% { transform: scale(0.1) rotate(-15deg); opacity: 0; }
          50% { transform: scale(1.1) rotate(3deg); }
          70% { transform: scale(0.95) rotate(-1deg); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes slot2d-trigger-sparkle {
          0%, 100% { opacity: 0; transform: scale(0.3) rotate(0deg); }
          30% { opacity: 1; transform: scale(1.3) rotate(180deg); }
          70% { opacity: 0.8; transform: scale(0.8) rotate(360deg); }
        }
        @keyframes slot2d-big-number {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes slot2d-btn-shimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes slot2d-scanline {
          0%, 100% { opacity: 0.3; transform: translateY(-50%) scaleX(0.8); }
          50% { opacity: 0.7; transform: translateY(-50%) scaleX(1); }
        }
        @keyframes slot2d-explode {
          0% { opacity: 1; transform: rotate(var(--explode-angle)) translateX(0) scale(1); }
          50% { opacity: 0.8; }
          100% { opacity: 0; transform: rotate(var(--explode-angle)) translateX(var(--explode-dist)) scale(0.2); }
        }
        @keyframes slot2d-card-breathe {
          0%, 100% { transform: scale(1); box-shadow: 0 0 80px rgba(255,215,0,0.5), 0 0 150px rgba(138,43,226,0.3); }
          50% { transform: scale(1.02); box-shadow: 0 0 100px rgba(255,215,0,0.6), 0 0 180px rgba(138,43,226,0.4); }
        }
        @keyframes slot2d-radial-burst {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.2); }
        }
      `}</style>
    </div>
  );
}
