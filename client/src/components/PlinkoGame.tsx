import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type Difficulty = "low" | "medium" | "high";

const MULTIPLIER_TABLES: Record<Difficulty, Record<number, number[]>> = {
  low: {
    8:  [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    10: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    14: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
  },
  medium: {
    8:  [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    10: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    12: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    14: [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.3, 0.4, 0.7, 1.3, 3, 6, 13, 43],
    16: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
  },
  high: {
    8:  [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    10: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    12: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    14: [420, 56, 18, 4, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 4, 18, 56, 420],
    16: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
  },
};

function getMultiplierColor(mult: number): string {
  if (mult >= 100) return "#ff1744";
  if (mult >= 40) return "#ff5722";
  if (mult >= 10) return "#ff9800";
  if (mult >= 5) return "#ffc107";
  if (mult >= 3) return "#ffeb3b";
  if (mult >= 1.5) return "#8bc34a";
  if (mult >= 1) return "#4caf50";
  if (mult >= 0.5) return "#26a69a";
  return "#78909c";
}

interface Ball {
  id: number;
  path: number[];
  finalSlot: number;
  startTime: number;
  rows: number;
  landingX: number;
  landingY: number;
}

interface PegHit {
  row: number;
  col: number;
  time: number;
}

interface SlotFlash {
  slot: number;
  time: number;
}

interface FloatingWin {
  id: number;
  mult: number;
  color: string;
  startTime: number;
}

interface WinToast {
  id: number;
  amount: number;
  isWin: boolean;
  startTime: number;
}

const ROW_DURATION = 150;
const SETTLE_DURATION = 250;
const PEG_GLOW_DURATION = 300;
const SLOT_FLASH_DURATION = 1000;
const TRAIL_LENGTH = 5;

type AutoSpeed = "normal" | "fast" | "turbo";
const AUTO_SPEEDS: Record<AutoSpeed, number> = { normal: 1000, fast: 500, turbo: 250 };

export default function PlinkoGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const totalWin = useSlots(s => s.totalWin);
  const isMuted = useAudio(s => s.isMuted);
  const { playHit, playSuccess, playImpact, playWin, playBigWin, playCoinExplosion, playBetChange, playPegTick } = useAudio();
  const playWhooshVariant = useAudio(s => s.playWhooshVariant);

  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);

  const [rows, setRows] = useState(16);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [lastMult, setLastMult] = useState<number | null>(null);
  const [history, setHistory] = useState<{ mult: number; won: boolean }[]>([]);
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [floatingWins, setFloatingWins] = useState<FloatingWin[]>([]);
  const [winToasts, setWinToasts] = useState<WinToast[]>([]);
  const [nearMiss, setNearMiss] = useState(false);
  const [streakDisplay, setStreakDisplay] = useState(0);
  const [balancePulse, setBalancePulse] = useState(false);
  const [mode, setMode] = useState<"Manual" | "Auto">("Manual");
  const [autoSpeed, setAutoSpeed] = useState<AutoSpeed>("normal");
  const [autoRunning, setAutoRunning] = useState(false);

  const ballIdRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 500, h: 500 });
  const ballsRef = useRef<Ball[]>([]);
  const timeoutsRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const pegHitsRef = useRef<PegHit[]>([]);
  const slotFlashesRef = useRef<SlotFlash[]>([]);
  const trailsRef = useRef<Map<number, { x: number; y: number }[]>>(new Map());
  const wobbleRef = useRef<Map<number, number[]>>(new Map());
  const pegSoundsPlayedRef = useRef<Set<string>>(new Set());
  const lastTickTimeRef = useRef(0);
  const particlesRef = useRef<Array<{x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number}>>([]);
  const streakRef = useRef(0);
  const floatingIdRef = useRef(0);
  const toastIdRef = useRef(0);
  const autoIntervalRef = useRef<number | null>(null);
  const multipliers = useMemo(() => {
    return MULTIPLIER_TABLES[difficulty][rows] || MULTIPLIER_TABLES[difficulty][16];
  }, [difficulty, rows]);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setCanvasSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  const getPegPositions = useCallback((w: number, h: number) => {
    const pegs: { x: number; y: number; row: number; col: number }[] = [];
    const topPadding = h * 0.05;
    const bottomPadding = h * 0.13;
    const availH = h - topPadding - bottomPadding;
    const rowSpacing = availH / rows;
    const pegAreaWidth = w * 0.92;

    for (let r = 0; r < rows; r++) {
      const numPegs = r + 3;
      const y = topPadding + r * rowSpacing;
      const spacing = pegAreaWidth / (numPegs + 1);
      const startX = (w - pegAreaWidth) / 2 + spacing;
      for (let c = 0; c < numPegs; c++) {
        pegs.push({ x: startX + c * spacing, y, row: r, col: c });
      }
    }
    return { pegs, rowSpacing, topPadding, bottomPadding, pegAreaWidth };
  }, [rows]);

  const generatePath = useCallback(() => {
    const path: number[] = [];
    let pos = 0;
    for (let r = 0; r < rows; r++) {
      const dir = Math.random() < 0.5 ? 0 : 1;
      pos += dir;
      path.push(dir);
    }
    return { path, finalSlot: pos };
  }, [rows]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      timeoutsRef.current.forEach(t => clearTimeout(t));
      timeoutsRef.current = [];
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
    };
  }, []);

  const checkNearMiss = useCallback((finalSlot: number, mults: number[]) => {
    const neighbors = [finalSlot - 1, finalSlot + 1];
    for (const n of neighbors) {
      if (n >= 0 && n < mults.length && mults[n] >= 10 && mults[finalSlot] < 10) {
        return true;
      }
    }
    return false;
  }, []);

  const dropBall = useCallback(async () => {
    const currentBalance = useSlots.getState().balance;
    if (bet > currentBalance || bet <= 0) return;

    const success = await useSlots.getState().syncBalance(bet, "Plinko", "bet");
    if (!success) return;
    playWhooshVariant();

    const { path, finalSlot } = generatePath();
    const w = canvasSize.w;
    const h = canvasSize.h;
    const pegAreaWidth = w * 0.92;
    const lastRowNumPegs = rows + 2;
    const lastRowSpacing = pegAreaWidth / (lastRowNumPegs + 1);
    const lastRowStartX = (w - pegAreaWidth) / 2 + lastRowSpacing;
    const slotH = Math.min(28, h * 0.045);
    const landX = lastRowStartX + finalSlot * lastRowSpacing + lastRowSpacing / 2;
    const landY = h - h * 0.13 + slotH * 0.5 + 4;

    const newBall: Ball = {
      id: ballIdRef.current++,
      path,
      finalSlot,
      startTime: performance.now(),
      rows,
      landingX: landX,
      landingY: landY,
    };

    const wobbles: number[] = [];
    for (let i = 0; i < rows; i++) {
      wobbles.push((Math.random() - 0.5) * 0.3);
    }
    wobbleRef.current.set(newBall.id, wobbles);

    ballsRef.current = [...ballsRef.current, newBall];
    trailsRef.current.set(newBall.id, []);

    const mult = multipliers[finalSlot] || 1;
    const winAmount = bet * mult;

    const totalDelay = rows * ROW_DURATION + SETTLE_DURATION + 100;
    const tid = window.setTimeout(() => {
      if (!mountedRef.current) return;
      useSlots.getState().syncBalance(winAmount, "Plinko", "win");
      useSlots.getState().addSessionWin(winAmount);
      useSlots.setState({ lastWin: winAmount });
      playImpact();

      if (mult >= 1) {
        streakRef.current += 1;
      } else {
        streakRef.current = 0;
      }
      setStreakDisplay(streakRef.current);

      const isNearMiss = checkNearMiss(finalSlot, multipliers);
      if (isNearMiss) {
        setNearMiss(true);
        const nmTid = window.setTimeout(() => { if (mountedRef.current) setNearMiss(false); }, 1500);
        timeoutsRef.current.push(nmTid);
      }

      const fId = floatingIdRef.current++;
      setFloatingWins(prev => [...prev, { id: fId, mult, color: getMultiplierColor(mult), startTime: Date.now() }]);
      const fTid = window.setTimeout(() => {
        if (mountedRef.current) setFloatingWins(prev => prev.filter(f => f.id !== fId));
      }, 1800);
      timeoutsRef.current.push(fTid);

      const tId = toastIdRef.current++;
      const profit = winAmount - bet;
      setWinToasts(prev => [...prev, { id: tId, amount: profit, isWin: profit >= 0, startTime: Date.now() }]);
      const tTid = window.setTimeout(() => {
        if (mountedRef.current) setWinToasts(prev => prev.filter(t => t.id !== tId));
      }, 2000);
      timeoutsRef.current.push(tTid);

      if (profit >= 0) {
        setBalancePulse(true);
        const bTid = window.setTimeout(() => { if (mountedRef.current) setBalancePulse(false); }, 600);
        timeoutsRef.current.push(bTid);
      }

      if (mult >= 10) {
        const t1 = window.setTimeout(() => { if (mountedRef.current) { playCoinExplosion(); } }, 200);
        const t2 = window.setTimeout(() => { if (mountedRef.current) { playBigWin(); } }, 400);
        timeoutsRef.current.push(t1, t2);
        setShowWinFlash(true);
        setShaking(true);
        const tid2 = window.setTimeout(() => { if (mountedRef.current) setShowWinFlash(false); }, 1500);
        const tid3 = window.setTimeout(() => { if (mountedRef.current) setShaking(false); }, 300);
        timeoutsRef.current.push(tid2, tid3);
        for (let p = 0; p < 30; p++) {
          const angle = (Math.PI * 2 * p) / 30;
          const speed = 2 + Math.random() * 4;
          particlesRef.current.push({
            x: newBall.landingX, y: newBall.landingY,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 3,
            life: 60 + Math.random() * 30, maxLife: 60 + Math.random() * 30,
            color: ["#ffd700", "#ff6b35", "#ff1744", "#e040fb", "#00e676"][Math.floor(Math.random() * 5)],
            size: 2 + Math.random() * 3,
          });
        }
      } else if (mult >= 3) {
        playSuccess();
        const t1 = window.setTimeout(() => { if (mountedRef.current) playWin(); }, 300);
        timeoutsRef.current.push(t1);
        setShowWinFlash(true);
        const tid2 = window.setTimeout(() => { if (mountedRef.current) setShowWinFlash(false); }, 1000);
        timeoutsRef.current.push(tid2);
        for (let p = 0; p < 15; p++) {
          const angle = (Math.PI * 2 * p) / 15;
          const speed = 1.5 + Math.random() * 3;
          particlesRef.current.push({
            x: newBall.landingX, y: newBall.landingY,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
            life: 40 + Math.random() * 20, maxLife: 40 + Math.random() * 20,
            color: ["#ffd700", "#4caf50", "#8bc34a"][Math.floor(Math.random() * 3)],
            size: 2 + Math.random() * 2,
          });
        }
      } else if (mult >= 1) {
        playSuccess();
        for (let p = 0; p < 5; p++) {
          const angle = (Math.PI * 2 * p) / 5;
          const speed = 1 + Math.random() * 2;
          particlesRef.current.push({
            x: newBall.landingX, y: newBall.landingY,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.5,
            life: 30 + Math.random() * 15, maxLife: 30 + Math.random() * 15,
            color: ["#ffd700", "#4caf50"][Math.floor(Math.random() * 2)],
            size: 1.5 + Math.random() * 1.5,
          });
        }
      } else {
        playHit();
      }
      setLastWin(winAmount);
      setLastMult(mult);
      setHistory(prev => [{ mult, won: mult >= 1 }, ...prev].slice(0, 15));

      slotFlashesRef.current.push({ slot: finalSlot, time: performance.now() });

      ballsRef.current = ballsRef.current.filter(b => b.id !== newBall.id);
      trailsRef.current.delete(newBall.id);
      wobbleRef.current.delete(newBall.id);
      const keysToRemove: string[] = [];
      pegSoundsPlayedRef.current.forEach(key => {
        if (key.startsWith(`${newBall.id}_`)) keysToRemove.push(key);
      });
      keysToRemove.forEach(k => pegSoundsPlayedRef.current.delete(k));
    }, totalDelay);
    timeoutsRef.current.push(tid);
  }, [bet, rows, multipliers, generatePath, playHit, playSuccess, playWhooshVariant, playImpact, playWin, playBigWin, playCoinExplosion, canvasSize, checkNearMiss]);

  useEffect(() => {
    if (mode === "Auto" && autoRunning) {
      const interval = AUTO_SPEEDS[autoSpeed];
      autoIntervalRef.current = window.setInterval(() => {
        const currentBalance = useSlots.getState().balance;
        if (bet > currentBalance || bet <= 0) {
          setAutoRunning(false);
          return;
        }
        dropBall();
      }, interval);
      return () => {
        if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
      };
    } else {
      if (autoIntervalRef.current) {
        clearInterval(autoIntervalRef.current);
        autoIntervalRef.current = null;
      }
    }
  }, [mode, autoRunning, autoSpeed, bet, dropBall]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasSize.w * dpr;
    canvas.height = canvasSize.h * dpr;
    ctx.scale(dpr, dpr);

    const draw = (timestamp: number) => {
      const w = canvasSize.w;
      const h = canvasSize.h;

      ctx.clearRect(0, 0, w, h);

      const { pegs, rowSpacing, topPadding, pegAreaWidth } = getPegPositions(w, h);

      const gradient = ctx.createLinearGradient(w / 2 - pegAreaWidth / 2, 0, w / 2 + pegAreaWidth / 2, h);
      gradient.addColorStop(0, "rgba(75, 0, 130, 0.15)");
      gradient.addColorStop(0.5, "rgba(128, 0, 128, 0.1)");
      gradient.addColorStop(1, "rgba(75, 0, 130, 0.15)");

      ctx.beginPath();
      const triTopX = w / 2;
      const triTopY = topPadding - 15;
      const triBottomY = h - h * 0.02;
      const triBotWidth = pegAreaWidth * 0.52 + (rows + 2) * (pegAreaWidth / (rows + 4));
      ctx.moveTo(triTopX, triTopY);
      ctx.lineTo(triTopX - triBotWidth / 2, triBottomY);
      ctx.lineTo(triTopX + triBotWidth / 2, triBottomY);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = "rgba(138, 43, 226, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      pegHitsRef.current = pegHitsRef.current.filter(ph => timestamp - ph.time < PEG_GLOW_DURATION);
      slotFlashesRef.current = slotFlashesRef.current.filter(sf => timestamp - sf.time < SLOT_FLASH_DURATION);

      if (streakRef.current >= 5) {
        if (Math.random() < 0.3) {
          particlesRef.current.push({
            x: Math.random() * w, y: -5,
            vx: (Math.random() - 0.5) * 0.5, vy: 1 + Math.random() * 2,
            life: 80 + Math.random() * 40, maxLife: 80 + Math.random() * 40,
            color: ["#ffd700", "#ff6b35", "#e040fb", "#00e676"][Math.floor(Math.random() * 4)],
            size: 1.5 + Math.random() * 2,
          });
        }
      }

      const pegRadius = Math.max(3, Math.min(5, w / 120));
      const hitMap = new Map<string, number>();
      pegHitsRef.current.forEach(ph => {
        const key = `${ph.row}_${ph.col}`;
        const existing = hitMap.get(key);
        if (!existing || ph.time > existing) {
          hitMap.set(key, ph.time);
        }
      });

      pegs.forEach(peg => {
        const key = `${peg.row}_${peg.col}`;
        const hitTime = hitMap.get(key);
        const isHit = hitTime !== undefined;
        const hitFade = isHit ? 1 - (timestamp - hitTime) / PEG_GLOW_DURATION : 0;

        if (isHit && hitFade > 0) {
          ctx.save();
          ctx.shadowColor = `rgba(255, 215, 0, ${hitFade * 0.8})`;
          ctx.shadowBlur = 15 * hitFade;
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, pegRadius + 3 * hitFade, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 215, 0, ${hitFade * 0.4})`;
          ctx.fill();
          ctx.restore();
        }

        ctx.beginPath();
        ctx.arc(peg.x, peg.y, pegRadius, 0, Math.PI * 2);
        const grd = ctx.createRadialGradient(peg.x, peg.y, 0, peg.x, peg.y, pegRadius);
        if (isHit && hitFade > 0) {
          grd.addColorStop(0, `rgba(255, 245, 200, ${0.95 + hitFade * 0.05})`);
          grd.addColorStop(1, `rgba(255, 215, 0, ${0.6 + hitFade * 0.4})`);
        } else {
          grd.addColorStop(0, "rgba(255, 255, 255, 0.95)");
          grd.addColorStop(1, "rgba(200, 180, 255, 0.6)");
        }
        ctx.fillStyle = grd;
        ctx.fill();
      });

      const getPegXForRowCol = (row: number, col: number) => {
        const numPegs = row + 3;
        const spacing = pegAreaWidth / (numPegs + 1);
        const startX = (w - pegAreaWidth) / 2 + spacing;
        return startX + col * spacing;
      };

      const getPegY = (row: number) => {
        return topPadding + row * rowSpacing;
      };

      const ballRadius = Math.max(6, Math.min(11, w / 60));
      const currentBalls = ballsRef.current;

      currentBalls.forEach(ball => {
        const elapsed = timestamp - ball.startTime;
        const ballRows = ball.rows;
        const wobbles = wobbleRef.current.get(ball.id) || [];

        let cumCol = 0;
        const positions: { x: number; y: number }[] = [];
        const startX = w / 2;
        const startY = topPadding - 25;
        positions.push({ x: startX, y: startY });

        for (let r = 0; r < ballRows; r++) {
          cumCol += ball.path[r];
          const px = getPegXForRowCol(r, cumCol);
          const py = getPegY(r);
          positions.push({ x: px, y: py });
        }

        const lastRowNumPegs = ballRows + 2;
        const lastRowSpacing = pegAreaWidth / (lastRowNumPegs + 1);
        const lastRowStartX = (w - pegAreaWidth) / 2 + lastRowSpacing;
        const slotH = Math.min(28, h * 0.045);
        const slotY = h - h * 0.13 + slotH * 0.5 + 4;
        const finalX = lastRowStartX + ball.finalSlot * lastRowSpacing + lastRowSpacing / 2;
        const finalY = slotY;
        positions.push({ x: finalX, y: finalY });

        const totalRows = ballRows + 1;
        const totalAnimTime = ballRows * ROW_DURATION + SETTLE_DURATION;
        const clampedElapsed = Math.min(elapsed, totalAnimTime);

        let bx = startX;
        let by = startY;

        let rowElapsed = clampedElapsed;

        for (let r = 0; r < totalRows; r++) {
          const thisDur = r < ballRows ? ROW_DURATION : SETTLE_DURATION;
          if (rowElapsed <= thisDur) {
            const t = rowElapsed / thisDur;

            const fromPos = positions[r];
            const toPos = positions[r + 1];

            const easeT = t;
            bx = fromPos.x + (toPos.x - fromPos.x) * easeT;

            const wobble = r < wobbles.length ? wobbles[r] : 0;
            bx += Math.sin(t * Math.PI * 2) * wobble * 3;

            const linearY = fromPos.y + (toPos.y - fromPos.y) * t;
            const gravityAccel = 0.6;
            by = linearY + gravityAccel * (t * t - t) * (toPos.y - fromPos.y) * 0.3;

            if (t > 0.85 && r < ballRows) {
              const bounceT = (t - 0.85) / 0.15;
              const bounceAmount = Math.sin(bounceT * Math.PI) * 4;
              by -= bounceAmount;
              bx += Math.sin(bounceT * Math.PI * 2) * 1.5 * (ball.path[r] === 0 ? -1 : 1);
            }

            break;
          }
          rowElapsed -= thisDur;
        }

        if (clampedElapsed >= totalAnimTime) {
          bx = positions[totalRows].x;
          by = positions[totalRows].y;
        }

        const completedRow = Math.floor(clampedElapsed / ROW_DURATION);
        if (completedRow > 0 && completedRow <= ballRows) {
          const rowTime = completedRow * ROW_DURATION;
          const timeSinceHit = clampedElapsed - rowTime;
          if (timeSinceHit < 30) {
            let hitCol = 0;
            for (let s = 0; s < completedRow; s++) {
              hitCol += ball.path[s];
            }
            const alreadyExists = pegHitsRef.current.some(
              ph => ph.row === completedRow - 1 && ph.col === hitCol && timestamp - ph.time < PEG_GLOW_DURATION
            );
            if (!alreadyExists) {
              pegHitsRef.current.push({ row: completedRow - 1, col: hitCol, time: timestamp });
            }
            const soundKey = `${ball.id}_${completedRow - 1}`;
            if (!pegSoundsPlayedRef.current.has(soundKey) && timestamp - lastTickTimeRef.current > 40) {
              pegSoundsPlayedRef.current.add(soundKey);
              lastTickTimeRef.current = timestamp;
              playPegTick(completedRow - 1, ballRows, streakRef.current);
            }
          }
        }

        const trail = trailsRef.current.get(ball.id);
        if (trail) {
          trail.push({ x: bx, y: by });
          if (trail.length > TRAIL_LENGTH) {
            trail.splice(0, trail.length - TRAIL_LENGTH);
          }

          for (let t = 0; t < trail.length - 1; t++) {
            const alpha = ((t + 1) / trail.length) * 0.3;
            const trailRadius = ballRadius * ((t + 1) / trail.length) * 0.7;
            ctx.beginPath();
            ctx.arc(trail[t].x, trail[t].y, trailRadius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 215, 0, ${alpha})`;
            ctx.fill();
          }
        }

        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 4;
        ctx.beginPath();
        ctx.arc(bx, by + 2, ballRadius * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
        ctx.fill();
        ctx.restore();

        const glowGrd = ctx.createRadialGradient(bx, by, 0, bx, by, ballRadius * 4);
        glowGrd.addColorStop(0, "rgba(255, 215, 0, 0.4)");
        glowGrd.addColorStop(0.5, "rgba(255, 215, 0, 0.15)");
        glowGrd.addColorStop(1, "rgba(255, 215, 0, 0)");
        ctx.fillStyle = glowGrd;
        ctx.beginPath();
        ctx.arc(bx, by, ballRadius * 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.shadowColor = "rgba(255, 215, 0, 0.7)";
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(bx, by, ballRadius, 0, Math.PI * 2);
        const ballGrd = ctx.createRadialGradient(bx - ballRadius * 0.3, by - ballRadius * 0.3, 0, bx, by, ballRadius);
        ballGrd.addColorStop(0, "#FFF8DC");
        ballGrd.addColorStop(0.3, "#FFE44D");
        ballGrd.addColorStop(0.7, "#FFD700");
        ballGrd.addColorStop(1, "#B8860B");
        ctx.fillStyle = ballGrd;
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(bx - ballRadius * 0.25, by - ballRadius * 0.25, ballRadius * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
        ctx.fill();
      });

      const mults = MULTIPLIER_TABLES[difficulty][rows] || MULTIPLIER_TABLES[difficulty][16];
      const numSlots = mults.length;
      const lastRowNumPegs = rows + 2;
      const lastRowSpacing = pegAreaWidth / (lastRowNumPegs + 1);
      const lastRowStartX = (w - pegAreaWidth) / 2 + lastRowSpacing;
      const slotH = Math.min(28, h * 0.045);
      const slotY = h - h * 0.13 + slotH * 0.5 + 4;

      const flashMap = new Map<number, number>();
      slotFlashesRef.current.forEach(sf => {
        const existing = flashMap.get(sf.slot);
        if (!existing || sf.time > existing) {
          flashMap.set(sf.slot, sf.time);
        }
      });

      for (let i = 0; i < numSlots; i++) {
        const centerX = lastRowStartX + i * lastRowSpacing + lastRowSpacing / 2;
        const slotW = lastRowSpacing * 0.9;
        const sx = centerX - slotW / 2;
        const color = getMultiplierColor(mults[i]);

        const flashTime = flashMap.get(i);
        const isFlashing = flashTime !== undefined;
        const flashFade = isFlashing ? 1 - (timestamp - flashTime) / SLOT_FLASH_DURATION : 0;

        ctx.save();
        if (isFlashing && flashFade > 0) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 25 * flashFade;

          const pulseScale = 1 + Math.sin(flashFade * Math.PI * 3) * 0.15 * flashFade;
          const outerGlow = ctx.createRadialGradient(centerX, slotY + slotH / 2, 0, centerX, slotY + slotH / 2, slotW);
          outerGlow.addColorStop(0, `${color}${Math.floor(flashFade * 60).toString(16).padStart(2, '0')}`);
          outerGlow.addColorStop(1, "transparent");
          ctx.fillStyle = outerGlow;
          ctx.fillRect(sx - 10, slotY - 10, slotW + 20, slotH + 20);
          void pulseScale;
        }

        const radius = 3;
        const x = sx + 1;
        const y2 = slotY;
        const sw = slotW - 2;

        ctx.beginPath();
        ctx.moveTo(x + radius, y2);
        ctx.lineTo(x + sw - radius, y2);
        ctx.quadraticCurveTo(x + sw, y2, x + sw, y2 + radius);
        ctx.lineTo(x + sw, y2 + slotH - radius);
        ctx.quadraticCurveTo(x + sw, y2 + slotH, x + sw - radius, y2 + slotH);
        ctx.lineTo(x + radius, y2 + slotH);
        ctx.quadraticCurveTo(x, y2 + slotH, x, y2 + slotH - radius);
        ctx.lineTo(x, y2 + radius);
        ctx.quadraticCurveTo(x, y2, x + radius, y2);
        ctx.closePath();

        let fillColor = color;
        if (isFlashing && flashFade > 0) {
          const r2 = parseInt(color.slice(1, 3), 16);
          const g = parseInt(color.slice(3, 5), 16);
          const b = parseInt(color.slice(5, 7), 16);
          const brighten = Math.floor(flashFade * 120);
          fillColor = `rgb(${Math.min(255, r2 + brighten)}, ${Math.min(255, g + brighten)}, ${Math.min(255, b + brighten)})`;
        }
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.restore();

        const multText = mults[i] >= 100 ? `${mults[i]}` : `${mults[i]}×`;
        const fontSize = Math.max(7, Math.min(11, sw * 0.45));
        ctx.font = `900 ${fontSize}px 'Inter', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = mults[i] >= 5 ? "#000" : "#fff";
        ctx.fillText(multText, x + sw / 2, y2 + slotH / 2);
      }

      particlesRef.current = particlesRef.current.filter(p => p.life > 0);
      particlesRef.current.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.life--;
        const alpha = p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, p.size * alpha), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.restore();
      });

      animFrameRef.current = requestAnimationFrame(draw);
    };

    animFrameRef.current = requestAnimationFrame(draw);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [canvasSize, rows, difficulty, getPegPositions, playPegTick]);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isMobileView = vw < 768;
  const isRotatedMobile = isMobileView && vw > vh;

  const bgParticles = useMemo(() => Array.from({ length: 9 }).map(() => ({
    left: Math.random() * 100,
    size: 2 + Math.random() * 5,
    duration: 12 + Math.random() * 15,
    delay: Math.random() * 10,
    driftX: -20 + Math.random() * 40,
    color: ["#ffd700", "#ff69b4", "#8a2be2", "#4a9eff"][Math.floor(Math.random() * 4)],
  })), []);

  const toggleSound = useCallback(() => {
    useAudio.getState().toggleMute();
  }, []);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "linear-gradient(135deg, #1a0533 0%, #2d1150 30%, #1e0a3a 60%, #0d0520 100%)",
      backgroundImage: "url('/images/plinko-bg.webp')",
      backgroundSize: "cover",
      backgroundPosition: "center 40%",
      backgroundRepeat: "no-repeat",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
      animation: shaking ? "plinkoShake 0.3s ease-out" : "none",
      transform: shaking ? undefined : "translateZ(0)",
    }}>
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
          animation: `plinkoParticle ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none",
          zIndex: 1,
          ["--drift" as any]: `${p.driftX}px`,
        }} />
      ))}

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 50% 40%, rgba(10,3,25,0.45) 0%, rgba(10,3,25,0.7) 60%, rgba(5,1,15,0.85) 100%)",
        pointerEvents: "none",
        zIndex: 0,
        backdropFilter: "brightness(0.38) saturate(1.25)",
        WebkitBackdropFilter: "brightness(0.38) saturate(1.25)",
      }} />

      {streakDisplay >= 3 && (
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 30,
          pointerEvents: "none",
          animation: "plinkoStreakPulse 1s ease-in-out infinite",
          textAlign: "center",
        }}>
          <div style={{
            fontSize: streakDisplay >= 5 ? "32px" : "24px",
            fontWeight: 900,
            color: streakDisplay >= 5 ? "#ff4444" : "#ff8800",
            textShadow: streakDisplay >= 5
              ? "0 0 30px #ff4444, 0 0 60px #ff0000, 0 0 90px #ff4444"
              : "0 0 20px #ff8800, 0 0 40px #ff6600",
            letterSpacing: "2px",
          }}>
            {streakDisplay >= 5 ? "🔥🔥 ON FIRE!" : "🔥 HOT STREAK!"}
          </div>
          <div style={{
            fontSize: "16px",
            fontWeight: 700,
            color: "#ffd700",
            marginTop: "4px",
            textShadow: "0 0 10px rgba(255,215,0,0.5)",
          }}>
            {streakDisplay}× Streak
          </div>
        </div>
      )}

      {nearMiss && (
        <div style={{
          position: "absolute",
          top: "40%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 30,
          pointerEvents: "none",
          animation: "plinkoNearMiss 1.5s ease-out forwards",
        }}>
          <div style={{
            fontSize: "28px",
            fontWeight: 900,
            color: "#ff9800",
            textShadow: "0 0 20px rgba(255,152,0,0.8), 0 0 40px rgba(255,152,0,0.4)",
            letterSpacing: "3px",
          }}>
            SO CLOSE!
          </div>
        </div>
      )}

      {floatingWins.map(fw => (
        <div key={fw.id} style={{
          position: "absolute",
          top: "45%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 25,
          pointerEvents: "none",
          animation: fw.mult >= 10 ? "plinkoFloatBig 1.8s ease-out forwards" : "plinkoFloat 1.8s ease-out forwards",
        }}>
          <div style={{
            fontSize: fw.mult >= 10 ? "56px" : "36px",
            fontWeight: 900,
            color: fw.color,
            textShadow: fw.mult >= 10
              ? `0 0 30px ${fw.color}, 0 0 60px ${fw.color}, 0 0 90px ${fw.color}`
              : `0 0 15px ${fw.color}`,
          }}>
            {fw.mult}×!
          </div>
        </div>
      ))}

      <div style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        zIndex: 50,
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        pointerEvents: "none",
      }}>
        {winToasts.map(toast => (
          <div key={toast.id} style={{
            animation: "plinkoToastSlide 2s ease-out forwards",
            padding: toast.isWin ? "8px 16px" : "6px 12px",
            borderRadius: "10px",
            background: toast.isWin ? "rgba(46,204,113,0.9)" : "rgba(231,76,60,0.5)",
            color: "#fff",
            fontWeight: 800,
            fontSize: toast.isWin ? "16px" : "12px",
            boxShadow: toast.isWin ? "0 4px 20px rgba(46,204,113,0.4)" : "none",
            whiteSpace: "nowrap",
          }}>
            {toast.amount >= 0 ? "+" : "-"}${Math.abs(toast.amount).toFixed(2)}
          </div>
        ))}
      </div>

      <div style={{
        position: "relative",
        zIndex: 10,
        flex: 1,
        display: "flex",
        flexDirection: isRotatedMobile ? "row" : isMobileView ? "column" : "row",
        padding: isRotatedMobile ? "6px" : isMobileView ? "8px" : "16px",
        gap: isRotatedMobile ? "6px" : isMobileView ? "8px" : "16px",
        minHeight: 0,
      }}>
        <div style={{
          width: isRotatedMobile ? "220px" : isMobileView ? "100%" : "260px",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          gap: isRotatedMobile ? "6px" : "10px",
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}>
            <button onClick={onBack} style={{
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "10px",
              color: "#fff",
              padding: isMobileView ? "10px 18px" : "8px 16px",
              fontSize: isMobileView ? "16px" : "14px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              minHeight: isMobileView ? "44px" : "auto",
            }}>
              <span style={{ fontSize: isMobileView ? "22px" : "18px", lineHeight: 1 }}>&#8592;</span>
              <span style={{ fontWeight: 600 }}>Lobby</span>
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button onClick={toggleSound} style={{
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "10px",
                color: "#fff",
                padding: "6px 10px",
                fontSize: "18px",
                cursor: "pointer",
                lineHeight: 1,
              }}>
                {isMuted ? "🔇" : "🔊"}
              </button>

              {streakDisplay >= 2 && (
                <div style={{
                  background: streakDisplay >= 5 ? "rgba(255,68,68,0.3)" : "rgba(255,136,0,0.2)",
                  border: streakDisplay >= 5 ? "1px solid rgba(255,68,68,0.6)" : "1px solid rgba(255,136,0,0.4)",
                  borderRadius: "12px",
                  padding: "4px 10px",
                  fontSize: "12px",
                  fontWeight: 800,
                  color: streakDisplay >= 5 ? "#ff4444" : "#ff8800",
                  animation: streakDisplay >= 3 ? "plinkoStreakBadge 0.5s ease-in-out infinite alternate" : "none",
                }}>
                  🔥 {streakDisplay}
                </div>
              )}

              <div style={{
                background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
                border: "1px solid rgba(255,215,0,0.4)",
                borderRadius: "20px",
                padding: "5px 11px",
                display: "flex",
                alignItems: "center",
                gap: "5px",
                animation: balancePulse ? "plinkoBalancePulse 0.6s ease-out" : "none",
              }}>
                <span style={{ fontSize: "12px" }}>💰</span>
                <span style={{
                  color: "#ffd700",
                  fontWeight: 700,
                  fontSize: isRotatedMobile ? "10px" : "12px",
                }}>
                  ${balance.toFixed(2)}
                </span>
                <span style={{ width: "1px", height: "13px", background: "rgba(255,255,255,0.2)", margin: "0 2px" }}></span>
                <span style={{ fontSize: "12px" }}>🏆</span>
                <span style={{
                  color: "#2ecc71",
                  fontWeight: 700,
                  fontSize: isRotatedMobile ? "10px" : "12px",
                }}>
                  ${totalWin.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div style={{
            background: "rgba(0,0,0,0.3)",
            borderRadius: "12px",
            padding: isRotatedMobile ? "10px" : "14px",
            border: "1px solid rgba(138,43,226,0.25)",
            display: "flex",
            flexDirection: "column",
            gap: isRotatedMobile ? "8px" : "12px",
            flex: isRotatedMobile ? 1 : "auto",
            overflow: isRotatedMobile ? "auto" : "visible",
          }}>
            <div style={{
              display: "flex",
              background: "rgba(0,0,0,0.3)",
              borderRadius: "8px",
              padding: "3px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              {(["Manual", "Auto"] as const).map(m => (
                <button key={m} onClick={() => { setMode(m); if (m === "Manual") setAutoRunning(false); }} style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: "6px",
                  border: "none",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  color: mode === m ? "#fff" : "rgba(255,255,255,0.5)",
                  background: mode === m ? "linear-gradient(135deg, #8a2be2, #6c3ce7)" : "transparent",
                  transition: "all 0.2s ease",
                }}>
                  {m}
                </button>
              ))}
            </div>

            {mode === "Auto" && (
              <div>
                <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginBottom: "4px", fontWeight: 600 }}>
                  Speed
                </div>
                <div style={{ display: "flex", gap: "4px" }}>
                  {(["normal", "fast", "turbo"] as AutoSpeed[]).map(sp => (
                    <button key={sp} onClick={() => setAutoSpeed(sp)} style={{
                      flex: 1,
                      padding: "6px",
                      borderRadius: "6px",
                      border: autoSpeed === sp ? "1px solid rgba(255,215,0,0.5)" : "1px solid rgba(138,43,226,0.2)",
                      background: autoSpeed === sp ? "rgba(255,215,0,0.15)" : "rgba(0,0,0,0.3)",
                      color: autoSpeed === sp ? "#ffd700" : "rgba(255,255,255,0.6)",
                      fontSize: "10px",
                      fontWeight: 700,
                      cursor: "pointer",
                      textTransform: "capitalize",
                    }}>
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginBottom: "4px", fontWeight: 600 }}>
                Bet Amount
              </div>
              <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={autoRunning} style={{
                  background: "rgba(138,43,226,0.3)",
                  border: "none",
                  borderRadius: "8px",
                  color: "#fff",
                  padding: "10px 14px",
                  fontWeight: 700,
                  fontSize: "16px",
                  cursor: autoRunning ? "not-allowed" : "pointer",
                  opacity: autoRunning ? 0.5 : 1,
                }}>−</button>
                <div style={{
                  flex: 1,
                  background: "rgba(0,0,0,0.4)",
                  border: "1px solid rgba(138,43,226,0.3)",
                  borderRadius: "8px",
                  color: "#fff",
                  padding: "10px",
                  fontSize: "14px",
                  fontWeight: 700,
                  textAlign: "center",
                }}>
                  ${bet.toFixed(2)}
                </div>
                <button onClick={() => { increaseBet(); playBetChange(); }} disabled={autoRunning} style={{
                  background: "rgba(138,43,226,0.3)",
                  border: "none",
                  borderRadius: "8px",
                  color: "#fff",
                  padding: "10px 14px",
                  fontWeight: 700,
                  fontSize: "16px",
                  cursor: autoRunning ? "not-allowed" : "pointer",
                  opacity: autoRunning ? 0.5 : 1,
                }}>+</button>
              </div>
            </div>

            <div>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginBottom: "4px", fontWeight: 600 }}>
                Difficulty
              </div>
              <div style={{ display: "flex", gap: "4px" }}>
                {(["low", "medium", "high"] as Difficulty[]).map(d => (
                  <button key={d} onClick={() => { setDifficulty(d); playBetChange(); }} style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "8px",
                    border: difficulty === d ? "1px solid rgba(255,215,0,0.5)" : "1px solid rgba(138,43,226,0.2)",
                    background: difficulty === d ? "rgba(255,215,0,0.15)" : "rgba(0,0,0,0.3)",
                    color: difficulty === d ? "#ffd700" : "rgba(255,255,255,0.6)",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    textTransform: "capitalize",
                    transition: "all 0.2s ease",
                  }}>
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginBottom: "4px", fontWeight: 600 }}>
                Rows: {rows}
              </div>
              <input
                type="range"
                min="8"
                max="16"
                step="2"
                value={rows}
                onChange={e => { setRows(Number(e.target.value)); playBetChange(); }}
                style={{
                  width: "100%",
                  accentColor: "#8a2be2",
                }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "rgba(255,255,255,0.3)" }}>
                <span>8</span><span>10</span><span>12</span><span>14</span><span>16</span>
              </div>
            </div>

            {mode === "Manual" ? (
              <button onClick={dropBall} disabled={bet > balance || bet <= 0} className="plinko-drop-btn" style={{
                width: "100%",
                padding: isRotatedMobile ? "12px" : "14px",
                borderRadius: "10px",
                border: "none",
                backgroundImage: bet > balance
                  ? "none"
                  : "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                backgroundColor: bet > balance ? "rgba(100,100,100,0.3)" : undefined,
                backgroundSize: "200% 100%",
                animation: bet <= balance ? "plinkoBtnShimmer 3s linear infinite" : "none",
                color: bet > balance ? "rgba(255,255,255,0.4)" : "#1a0533",
                fontSize: "16px",
                fontWeight: 900,
                cursor: bet > balance ? "not-allowed" : "pointer",
                letterSpacing: "1px",
                textTransform: "uppercase",
                boxShadow: bet <= balance ? "0 4px 20px rgba(255,215,0,0.3)" : "none",
                transition: "transform 0.1s ease, box-shadow 0.1s ease",
              }}>
                🎱 Drop Ball
              </button>
            ) : (
              <button onClick={() => setAutoRunning(!autoRunning)} className="plinko-drop-btn" style={{
                width: "100%",
                padding: isRotatedMobile ? "12px" : "14px",
                borderRadius: "10px",
                border: "none",
                backgroundImage: autoRunning
                  ? "linear-gradient(135deg, #e74c3c, #c0392b, #e74c3c)"
                  : bet > balance
                    ? "none"
                    : "linear-gradient(135deg, #2ecc71, #27ae60, #2ecc71)",
                backgroundColor: (!autoRunning && bet > balance) ? "rgba(100,100,100,0.3)" : undefined,
                backgroundSize: "200% 100%",
                animation: !autoRunning && bet <= balance ? "plinkoBtnShimmer 3s linear infinite" : "none",
                color: autoRunning ? "#fff" : (bet > balance ? "rgba(255,255,255,0.4)" : "#1a0533"),
                fontSize: "16px",
                fontWeight: 900,
                cursor: (!autoRunning && bet > balance) ? "not-allowed" : "pointer",
                letterSpacing: "1px",
                textTransform: "uppercase",
                boxShadow: autoRunning ? "0 4px 20px rgba(231,76,60,0.3)" : "0 4px 20px rgba(46,204,113,0.3)",
                transition: "transform 0.1s ease, box-shadow 0.1s ease",
              }}>
                {autoRunning ? "⏹ STOP" : "▶ START AUTO"}
              </button>
            )}

            {lastMult !== null && (
              <div style={{
                textAlign: "center",
                padding: "8px",
                background: "rgba(0,0,0,0.25)",
                borderRadius: "8px",
                border: `1px solid ${getMultiplierColor(lastMult)}30`,
              }}>
                <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.5)" }}>Last Result</div>
                <div style={{
                  fontSize: "20px",
                  fontWeight: 900,
                  color: getMultiplierColor(lastMult),
                  textShadow: `0 0 15px ${getMultiplierColor(lastMult)}60`,
                }}>
                  {lastMult}×
                </div>
                <div style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: (lastWin || 0) >= bet ? "#2ecc71" : "#e74c3c",
                }}>
                  {(lastWin || 0) >= bet ? "+" : ""}${((lastWin || 0) - bet).toFixed(2)}
                </div>
              </div>
            )}

            {history.length > 0 && (
              <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "3px",
                maxHeight: "60px",
                overflow: "hidden",
              }}>
                {history.map((h, i) => (
                  <div key={i} style={{
                    padding: "2px 6px",
                    borderRadius: "4px",
                    fontSize: "9px",
                    fontWeight: 700,
                    background: `${getMultiplierColor(h.mult)}20`,
                    color: getMultiplierColor(h.mult),
                    border: `1px solid ${getMultiplierColor(h.mult)}30`,
                  }}>
                    {h.mult}×
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          minWidth: 0,
        }}>
          {showWinFlash && (
            <div style={{
              position: "absolute",
              top: 0, left: 0, right: 0, bottom: 0,
              background: "rgba(46,204,113,0.08)",
              animation: "plinkoFlash 0.8s ease-out",
              pointerEvents: "none",
              zIndex: 20,
              borderRadius: "12px",
            }} />
          )}

          <div ref={containerRef} style={{
            flex: 1,
            position: "relative",
            minHeight: 0,
            contain: "layout style paint",
          }}>
            <canvas
              ref={canvasRef}
              style={{
                width: "100%",
                height: "100%",
                display: "block",
              }}
            />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes plinkoParticle {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: 0.5; }
          90% { opacity: 0.2; }
          100% { transform: translateY(-110vh) translateX(var(--drift)); opacity: 0; }
        }
        .plinko-particle { will-change: transform, opacity; }
        @keyframes plinkoFlash {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes plinkoBtnShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes plinkoShake {
          0% { transform: translate(0, 0); }
          15% { transform: translate(-6px, 3px); }
          30% { transform: translate(5px, -4px); }
          45% { transform: translate(-4px, 2px); }
          60% { transform: translate(3px, -2px); }
          75% { transform: translate(-2px, 1px); }
          100% { transform: translate(0, 0); }
        }
        @keyframes plinkoStreakPulse {
          0%, 100% { opacity: 0.7; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); }
        }
        @keyframes plinkoStreakBadge {
          0% { transform: scale(1); }
          100% { transform: scale(1.1); }
        }
        @keyframes plinkoNearMiss {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.5); }
          20% { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
          40% { transform: translate(-50%, -50%) scale(1); }
          80% { opacity: 1; }
          100% { opacity: 0; transform: translate(-50%, -60%) scale(0.8); }
        }
        @keyframes plinkoFloat {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0); }
          15% { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
          30% { transform: translate(-50%, -50%) scale(1); }
          70% { opacity: 1; }
          100% { opacity: 0; transform: translate(-50%, -120%) scale(0.6); }
        }
        @keyframes plinkoFloatBig {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0); }
          10% { opacity: 1; transform: translate(-50%, -50%) scale(1.4); }
          25% { transform: translate(-50%, -50%) scale(1); }
          60% { opacity: 1; }
          100% { opacity: 0; transform: translate(-50%, -150%) scale(0.5); }
        }
        @keyframes plinkoToastSlide {
          0% { opacity: 0; transform: translateY(20px); }
          15% { opacity: 1; transform: translateY(0); }
          80% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-10px); }
        }
        @keyframes plinkoBalancePulse {
          0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,215,0,0.4); }
          50% { transform: scale(1.08); box-shadow: 0 0 15px 3px rgba(255,215,0,0.3); }
          100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,215,0,0); }
        }
        .plinko-drop-btn:active {
          transform: scale(0.95) !important;
        }
      `}</style>
    </div>
  );
}
