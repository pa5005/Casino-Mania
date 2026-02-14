import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

type GameState = "IDLE" | "RUNNING" | "CASHED_OUT" | "CRASHED";

function generateCrashPoint(): number {
  const houseEdge = 0.04;
  const e = 1 - houseEdge;
  const r = Math.random();
  if (r === 0) return 1.00;
  const crash = Math.floor((e / r) * 100) / 100;
  return Math.max(1.00, Math.min(crash, 1000));
}

function getMultiplierColor(mult: number): string {
  if (mult >= 10) return "#ff1744";
  if (mult >= 5) return "#ff9800";
  if (mult >= 2) return "#ffd700";
  return "#4caf50";
}

function getCrashBadgeColor(val: number): { bg: string; border: string; color: string } {
  if (val < 1.5) return { bg: "rgba(231,76,60,0.25)", border: "rgba(231,76,60,0.5)", color: "#e74c3c" };
  if (val < 2) return { bg: "rgba(255,152,0,0.25)", border: "rgba(255,152,0,0.5)", color: "#ff9800" };
  if (val < 5) return { bg: "rgba(255,215,0,0.25)", border: "rgba(255,215,0,0.5)", color: "#ffd700" };
  if (val < 10) return { bg: "rgba(76,175,80,0.25)", border: "rgba(76,175,80,0.5)", color: "#4caf50" };
  return { bg: "rgba(138,43,226,0.3)", border: "rgba(138,43,226,0.6)", color: "#bb86fc" };
}

interface WinToast {
  id: number;
  amount: number;
  startTime: number;
}

export default function ChickenCrashGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const totalWin = useSlots(s => s.totalWin);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);
  const { playHit, playSuccess, playImpact, playWin, playBigWin, playCoinExplosion, playBetChange, playCrashTakeoff, playCrashRising, playCrashTick, playCrashPanic, playCrashBoom, playCrashCashout } = useAudio();

  const [gameState, setGameState] = useState<GameState>("IDLE");
  const [multiplier, setMultiplier] = useState(1.00);
  const [crashHistory, setCrashHistory] = useState<number[]>([]);
  const [winToasts, setWinToasts] = useState<WinToast[]>([]);
  const [balancePulse, setBalancePulse] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [showExplosion, setShowExplosion] = useState(false);
  const [showPanic, setShowPanic] = useState(false);
  const [cashedOutAmount, setCashedOutAmount] = useState(0);
  const [chickenFlyOff, setChickenFlyOff] = useState(false);
  const [nearMiss, setNearMiss] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoCashout, setAutoCashout] = useState(2.00);
  const [autoRounds, setAutoRounds] = useState(10);
  const [elapsedTime, setElapsedTime] = useState(0);

  const animFrameRef = useRef<number | null>(null);
  const crashPointRef = useRef(1.00);
  const startTimeRef = useRef(0);
  const bettingLockRef = useRef(false);
  const multiplierRef = useRef(1.00);
  const gameStateRef = useRef<GameState>("IDLE");
  const timeoutsRef = useRef<number[]>([]);
  const toastIdRef = useRef(0);
  const autoIntervalRef = useRef<number | null>(null);
  const autoRoundsLeftRef = useRef(0);
  const mountedRef = useRef(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const curvePointsRef = useRef<{time: number, mult: number}[]>([]);
  const crashPositionRef = useRef<{x: number, y: number}>({x: 0, y: 0});
  const explosionStartRef = useRef(0);
  const cashedOutAtRef = useRef<{x: number, y: number}>({x: 0, y: 0});
  const drawFrameRef = useRef<number | null>(null);
  const showPanicRef = useRef(false);
  const showExplosionRef = useRef(false);
  const panicStartRef = useRef(0);
  const lastTickMultRef = useRef(0);
  const lastRisingMultRef = useRef(0);

  const chickenIdleImg = useRef(new Image());
  const chickenFlyImg = useRef(new Image());
  const chickenPanicImg = useRef(new Image());
  const explosionImg = useRef(new Image());
  const cloudImg = useRef(new Image());
  const boomImg = useRef(new Image());

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isMobile = vw < 768;
  const isRotatedMobile = useMemo(() => vw < 768 && vh < vw, [vw, vh]);

  useEffect(() => {
    chickenIdleImg.current.src = "/images/chicken/idle.svg";
    chickenFlyImg.current.src = "/images/chicken/fly.svg";
    chickenPanicImg.current.src = "/images/chicken/panic.svg";
    explosionImg.current.src = "/images/chicken/explosion.svg";
    cloudImg.current.src = "/images/chicken/cloud.svg";
    boomImg.current.src = "/images/chicken/boom.svg";
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (drawFrameRef.current) cancelAnimationFrame(drawFrameRef.current);
      timeoutsRef.current.forEach(t => clearTimeout(t));
      timeoutsRef.current = [];
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
    };
  }, []);

  const addTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { if (mountedRef.current) fn(); }, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const addToast = useCallback((amount: number) => {
    const id = ++toastIdRef.current;
    setWinToasts(prev => [...prev.slice(-4), { id, amount, startTime: Date.now() }]);
    addTimeout(() => setWinToasts(prev => prev.filter(t => t.id !== id)), 2500);
  }, [addTimeout]);

  const triggerCrash = useCallback((crashMult: number) => {
    gameStateRef.current = "CRASHED";
    setGameState("CRASHED");
    setShowPanic(true);
    showPanicRef.current = true;
    panicStartRef.current = performance.now();
    playCrashPanic();

    const pts = curvePointsRef.current;
    if (pts.length > 0) {
      const last = pts[pts.length - 1];
      crashPositionRef.current = { x: last.time, y: last.mult };
    }

    addTimeout(() => {
      setShowPanic(false);
      showPanicRef.current = false;
      setShowExplosion(true);
      showExplosionRef.current = true;
      explosionStartRef.current = performance.now();
      setShaking(true);
      playCrashBoom();

      addTimeout(() => setShaking(false), 500);
      addTimeout(() => { setShowExplosion(false); showExplosionRef.current = false; }, 1200);
    }, 1800);

    setCrashHistory(prev => [crashMult, ...prev].slice(0, 20));

    if (crashMult >= 5 && crashMult < 10) {
      setNearMiss(true);
      addTimeout(() => setNearMiss(false), 2000);
    }

    bettingLockRef.current = false;
  }, [playCrashPanic, playCrashBoom, addTimeout]);

  const startGame = useCallback(async () => {
    if (bettingLockRef.current) return;
    const currentBalance = useSlots.getState().balance;
    const currentBet = useSlots.getState().bet;
    if (currentBet > currentBalance || currentBet <= 0) return;

    bettingLockRef.current = true;
    const betSuccess = await useSlots.getState().syncBalance(currentBet, "Chicken Crash", "bet");
    if (!betSuccess) { bettingLockRef.current = false; return; }

    const cp = generateCrashPoint();
    crashPointRef.current = cp;
    multiplierRef.current = 1.00;
    setMultiplier(1.00);
    setCashedOutAmount(0);
    setChickenFlyOff(false);
    setShowExplosion(false);
    showExplosionRef.current = false;
    setShowPanic(false);
    showPanicRef.current = false;
    setNearMiss(false);
    setElapsedTime(0);
    curvePointsRef.current = [];

    gameStateRef.current = "RUNNING";
    setGameState("RUNNING");
    startTimeRef.current = performance.now();
    lastTickMultRef.current = 0;
    lastRisingMultRef.current = 0;
    playCrashTakeoff();

    const tick = (now: number) => {
      if (gameStateRef.current !== "RUNNING") return;
      const elapsed = now - startTimeRef.current;
      const speedFactor = 1 + Math.min(elapsed / 30000, 2);
      const newMult = Math.floor(Math.pow(Math.E, elapsed * 0.00006 * speedFactor) * 100) / 100;
      multiplierRef.current = newMult;
      setMultiplier(newMult);
      setElapsedTime(elapsed / 1000);

      curvePointsRef.current.push({ time: elapsed / 1000, mult: newMult });

      const tickInterval = newMult >= 5 ? 0.5 : newMult >= 3 ? 1 : 2;
      if (newMult - lastTickMultRef.current >= tickInterval) {
        lastTickMultRef.current = newMult;
        playCrashTick();
      }

      if (newMult - lastRisingMultRef.current >= 0.3) {
        lastRisingMultRef.current = newMult;
        playCrashRising(newMult);
      }

      if (autoMode && autoRunning && newMult >= autoCashout && autoCashout > 1) {
        doCashout();
        return;
      }

      if (newMult >= crashPointRef.current) {
        triggerCrash(crashPointRef.current);
        return;
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
  }, [autoCashout, triggerCrash]);

  const doCashout = useCallback(() => {
    if (gameStateRef.current !== "RUNNING") return;
    gameStateRef.current = "CASHED_OUT";
    setGameState("CASHED_OUT");
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const currentBet = useSlots.getState().bet;
    const currentMult = multiplierRef.current;
    const payout = Math.round(currentBet * currentMult * 100) / 100;

    useSlots.getState().syncBalance(payout, "Chicken Crash", "win");
    useSlots.getState().addSessionWin(payout);
    useSlots.setState({ lastWin: payout });
    setCashedOutAmount(payout);
    setChickenFlyOff(true);

    const pts = curvePointsRef.current;
    if (pts.length > 0) {
      const last = pts[pts.length - 1];
      cashedOutAtRef.current = { x: last.time, y: last.mult };
    }

    const profit = payout - currentBet;

    playCrashCashout();
    if (currentMult >= 10) {
      playBigWin();
      playCoinExplosion();
    } else if (currentMult >= 5) {
      playWin();
      playCoinExplosion();
    } else if (currentMult >= 2) {
      playWin();
    } else {
      playSuccess();
    }

    addToast(profit);
    setBalancePulse(true);
    addTimeout(() => setBalancePulse(false), 800);

    setCrashHistory(prev => [crashPointRef.current, ...prev].slice(0, 20));
    bettingLockRef.current = false;
  }, [playSuccess, playWin, playBigWin, playCoinExplosion, playCrashCashout, addToast, addTimeout]);

  const resetToIdle = useCallback(() => {
    gameStateRef.current = "IDLE";
    setGameState("IDLE");
    setMultiplier(1.00);
    multiplierRef.current = 1.00;
    setShowExplosion(false);
    showExplosionRef.current = false;
    setShowPanic(false);
    showPanicRef.current = false;
    setChickenFlyOff(false);
    setCashedOutAmount(0);
    setNearMiss(false);
    setElapsedTime(0);
    curvePointsRef.current = [];
  }, []);

  useEffect(() => {
    if ((gameState === "CRASHED" || gameState === "CASHED_OUT") && !autoRunning) {
      addTimeout(resetToIdle, gameState === "CRASHED" ? 3500 : 2000);
    }
  }, [gameState, autoRunning, resetToIdle, addTimeout]);

  useEffect(() => {
    if (autoMode && autoRunning) {
      const runAutoRound = () => {
        if (!mountedRef.current) return;
        if (autoRoundsLeftRef.current <= 0) {
          setAutoRunning(false);
          return;
        }
        const bal = useSlots.getState().balance;
        const b = useSlots.getState().bet;
        if (b > bal || b <= 0) {
          setAutoRunning(false);
          return;
        }
        if (gameStateRef.current === "IDLE") {
          autoRoundsLeftRef.current--;
          startGame();
        }
      };

      const checkAndRun = () => {
        if (gameStateRef.current === "CRASHED" || gameStateRef.current === "CASHED_OUT") {
          addTimeout(() => {
            resetToIdle();
            addTimeout(runAutoRound, 500);
          }, 1500);
        } else if (gameStateRef.current === "IDLE") {
          runAutoRound();
        }
      };

      checkAndRun();

      autoIntervalRef.current = window.setInterval(() => {
        if (!mountedRef.current || !autoRunning) return;
        if (gameStateRef.current === "IDLE" && autoRoundsLeftRef.current > 0) {
          runAutoRound();
        }
        if (autoRoundsLeftRef.current <= 0) {
          setAutoRunning(false);
        }
      }, 3000);

      return () => {
        if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
      };
    }
  }, [autoMode, autoRunning, startGame, resetToIdle, addTimeout]);

  const handleBetOrCashout = useCallback(() => {
    if (gameState === "RUNNING") {
      doCashout();
    } else if (gameState === "IDLE") {
      startGame();
    }
  }, [gameState, doCashout, startGame]);

  const startAutoPlay = useCallback(() => {
    autoRoundsLeftRef.current = autoRounds;
    setAutoRunning(true);
  }, [autoRounds]);

  const stopAutoPlay = useCallback(() => {
    setAutoRunning(false);
    autoRoundsLeftRef.current = 0;
    if (autoIntervalRef.current) {
      clearInterval(autoIntervalRef.current);
      autoIntervalRef.current = null;
    }
  }, []);

  const halfBet = useCallback(() => {
    const currentBet = useSlots.getState().bet;
    const newBet = Math.max(0.10, Math.round(currentBet / 2 * 100) / 100);
    useSlots.getState().setBet(newBet);
    playBetChange();
  }, [playBetChange]);

  const doubleBet = useCallback(() => {
    const currentBet = useSlots.getState().bet;
    const currentBalance = useSlots.getState().balance;
    const newBet = Math.min(currentBalance, currentBet * 2);
    useSlots.getState().setBet(newBet);
    playBetChange();
  }, [playBetChange]);

  const profitOnWin = useMemo(() => {
    return Math.round((bet * autoCashout - bet) * 100) / 100;
  }, [bet, autoCashout]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const drawCanvas = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = rect.width;
      const h = rect.height;

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = w + "px";
        canvas.style.height = h + "px";
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) { drawFrameRef.current = requestAnimationFrame(drawCanvas); return; }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padding = { top: 20, right: 20, bottom: 40, left: 55 };
      const graphW = w - padding.left - padding.right;
      const graphH = h - padding.top - padding.bottom;
      const gx = padding.left;
      const gy = padding.top;

      const state = gameStateRef.current;
      const points = curvePointsRef.current;
      const currentMult = multiplierRef.current;

      let maxTime = 10;
      let maxMult = 2.0;

      if (points.length > 0) {
        const lastPt = points[points.length - 1];
        maxTime = Math.max(10, Math.ceil(lastPt.time / 5) * 5 + 2);
        maxMult = Math.max(2.0, lastPt.mult * 1.3);
      }

      if (state === "CRASHED" || state === "CASHED_OUT") {
        if (points.length > 0) {
          const lastPt = points[points.length - 1];
          maxTime = Math.max(10, Math.ceil(lastPt.time / 5) * 5 + 2);
          maxMult = Math.max(2.0, lastPt.mult * 1.3);
        }
      }

      const timeToX = (t: number) => gx + (t / maxTime) * graphW;
      const multToY = (m: number) => gy + graphH - ((m - 1) / (maxMult - 1)) * graphH;

      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);

      const multStep = maxMult <= 3 ? 0.2 : maxMult <= 10 ? 0.5 : maxMult <= 50 ? 5 : 10;
      for (let m = 1; m <= maxMult; m += multStep) {
        const y = multToY(m);
        if (y < gy || y > gy + graphH) continue;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + graphW, y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.font = "11px Inter, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(m.toFixed(1) + "x", gx - 8, y);
        ctx.setLineDash([4, 4]);
      }

      const timeStep = maxTime <= 15 ? 2 : maxTime <= 30 ? 5 : 10;
      for (let t = timeStep; t <= maxTime; t += timeStep) {
        const x = timeToX(t);
        if (x < gx || x > gx + graphW) continue;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x, gy + graphH);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.font = "11px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(t + "s", x, gy + graphH + 6);
        ctx.setLineDash([]);
      }
      ctx.setLineDash([]);

      if (state === "IDLE") {
        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.font = "bold 28px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("WAITING...", w / 2, h / 2 - 20);

        const idleImg = chickenIdleImg.current;
        if (idleImg.complete && idleImg.naturalWidth > 0) {
          const sz = 100;
          ctx.drawImage(idleImg, w / 2 - sz / 2, h / 2 + 10, sz, sz);
        }
      }

      if ((state === "RUNNING" || state === "CRASHED" || state === "CASHED_OUT") && points.length > 1) {
        const sampled: {time: number, mult: number}[] = [];
        const step = Math.max(1, Math.floor(points.length / 300));
        for (let i = 0; i < points.length; i += step) {
          sampled.push(points[i]);
        }
        if (sampled[sampled.length - 1] !== points[points.length - 1]) {
          sampled.push(points[points.length - 1]);
        }

        ctx.beginPath();
        ctx.moveTo(timeToX(sampled[0].time), multToY(sampled[0].mult));
        for (let i = 1; i < sampled.length; i++) {
          ctx.lineTo(timeToX(sampled[i].time), multToY(sampled[i].mult));
        }

        const lastPt = sampled[sampled.length - 1];
        const tipX = timeToX(lastPt.time);
        const tipY = multToY(lastPt.mult);

        ctx.lineTo(tipX, gy + graphH);
        ctx.lineTo(timeToX(sampled[0].time), gy + graphH);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, tipY, 0, gy + graphH);
        grad.addColorStop(0, "rgba(255,165,0,0.5)");
        grad.addColorStop(0.5, "rgba(255,140,0,0.3)");
        grad.addColorStop(1, "rgba(255,100,0,0.05)");
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(timeToX(sampled[0].time), multToY(sampled[0].mult));
        for (let i = 1; i < sampled.length; i++) {
          ctx.lineTo(timeToX(sampled[i].time), multToY(sampled[i].mult));
        }
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "rgba(255,165,0,0.6)";
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (state === "RUNNING" && !showPanicRef.current && !showExplosionRef.current) {
          const flyImg = chickenFlyImg.current;
          if (flyImg.complete && flyImg.naturalWidth > 0) {
            const sz = 80;
            let angle = 0;
            if (sampled.length >= 2) {
              const prev = sampled[sampled.length - 2];
              const dx = timeToX(lastPt.time) - timeToX(prev.time);
              const dy = multToY(lastPt.mult) - multToY(prev.mult);
              angle = Math.atan2(dy, dx);
            }
            ctx.save();
            ctx.translate(tipX, tipY);
            ctx.rotate(angle);
            ctx.drawImage(flyImg, -sz / 2, -sz / 2, sz, sz);
            ctx.restore();
          }
        }

        if (showPanicRef.current && !showExplosionRef.current) {
          const panicImg = chickenPanicImg.current;
          if (panicImg.complete && panicImg.naturalWidth > 0) {
            const panicElapsed = performance.now() - panicStartRef.current;
            const scaleUp = Math.min(1, panicElapsed / 400);
            const easedScale = 1 - Math.pow(1 - scaleUp, 3);
            const baseSz = Math.min(w * 0.45, h * 0.45, 220);
            const sz = baseSz * easedScale;

            const centerX = w / 2;
            const centerY = h / 2 + 20;
            const shakeIntensity = 4 + Math.sin(panicElapsed * 0.03) * 3;
            const shakeX = (Math.random() - 0.5) * shakeIntensity;
            const shakeY = (Math.random() - 0.5) * shakeIntensity;

            ctx.save();
            ctx.shadowColor = "rgba(255,0,0,0.8)";
            ctx.shadowBlur = 35 + Math.sin(panicElapsed * 0.01) * 15;

            const pulseGlow = 0.15 + Math.sin(panicElapsed * 0.008) * 0.1;
            ctx.beginPath();
            ctx.arc(centerX, centerY, sz * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,0,0,${pulseGlow})`;
            ctx.fill();

            ctx.drawImage(panicImg, centerX - sz / 2 + shakeX, centerY - sz / 2 + shakeY, sz, sz);
            ctx.restore();
          }
        }

        if (showExplosionRef.current) {
          const explX = w / 2;
          const explY = h / 2 + 20;
          const elapsed = performance.now() - explosionStartRef.current;
          const alpha = Math.max(0, 1 - elapsed / 1100);
          const expandScale = 1 + elapsed * 0.0005;
          ctx.save();
          ctx.globalAlpha = alpha;

          const cld = cloudImg.current;
          if (cld.complete && cld.naturalWidth > 0) {
            const sz = Math.min(280, w * 0.55) * expandScale;
            ctx.drawImage(cld, explX - sz / 2, explY - sz / 2, sz, sz);
          }

          const expl = explosionImg.current;
          if (expl.complete && expl.naturalWidth > 0) {
            const sz = Math.min(220, w * 0.45) * expandScale;
            ctx.drawImage(expl, explX - sz / 2, explY - sz / 2, sz, sz);
          }

          const bm = boomImg.current;
          if (bm.complete && bm.naturalWidth > 0) {
            const sz = Math.min(160, w * 0.35) * expandScale;
            ctx.drawImage(bm, explX - sz / 2, explY - sz / 2 - sz * 0.6, sz, sz * 0.5);
          }

          ctx.restore();
        }

        if (state === "CASHED_OUT") {
          const cashPos = cashedOutAtRef.current;
          const cashX = timeToX(cashPos.x);
          const cashY = multToY(cashPos.y);
          ctx.save();
          ctx.beginPath();
          const checkSize = 40;
          ctx.arc(cashX, cashY - 50, checkSize, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(76,175,80,0.9)";
          ctx.fill();

          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(cashX - 15, cashY - 52);
          ctx.lineTo(cashX - 3, cashY - 40);
          ctx.lineTo(cashX + 18, cashY - 65);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (state === "RUNNING" || state === "CRASHED" || state === "CASHED_OUT") {
        const elapsed = state === "RUNNING"
          ? (performance.now() - startTimeRef.current) / 1000
          : points.length > 0 ? points[points.length - 1].time : 0;
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.font = "12px Inter, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText("Total " + elapsed.toFixed(1) + "s", w - 12, h - 8);
      }

      drawFrameRef.current = requestAnimationFrame(drawCanvas);
    };

    drawFrameRef.current = requestAnimationFrame(drawCanvas);
    return () => {
      if (drawFrameRef.current) cancelAnimationFrame(drawFrameRef.current);
    };
  }, []);

  const panelWidth = isRotatedMobile ? 200 : isMobile ? "100%" : 280;

  const bgParticles = useMemo(() => Array.from({ length: 8 }).map(() => ({
    left: Math.random() * 100,
    size: 2 + Math.random() * 4,
    duration: 12 + Math.random() * 18,
    delay: Math.random() * 10,
    opacity: 0.2 + Math.random() * 0.4,
  })), []);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "#0a0520",
      backgroundImage: "url('/images/chicken-crash-bg.webp')",
      backgroundSize: "cover",
      backgroundPosition: "center 40%",
      backgroundRepeat: "no-repeat",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: isMobile && !isRotatedMobile ? "column" : "row",
      animation: shaking ? "chickenShake 0.4s ease-in-out" : "none",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, rgba(10,5,30,0.4) 0%, rgba(10,5,30,0.65) 60%, rgba(5,2,15,0.8) 100%)",
        backdropFilter: "brightness(0.4) saturate(1.2)",
        WebkitBackdropFilter: "brightness(0.4) saturate(1.2)",
        zIndex: 0,
      }} />

      {bgParticles.map((p, i) => (
        <div key={i} style={{
          position: "absolute",
          left: `${p.left}%`,
          bottom: "-5%",
          width: `${p.size}px`,
          height: `${p.size}px`,
          borderRadius: "50%",
          background: "#ffd700",
          opacity: 0,
          animation: `chickenStar ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none",
          zIndex: 1,
        }} />
      ))}

      <div style={{
        position: "relative",
        zIndex: 10,
        width: typeof panelWidth === "number" ? `${panelWidth}px` : panelWidth,
        flexShrink: 0,
        display: "flex",
        flexDirection: isMobile && !isRotatedMobile ? "column" : "column",
        padding: isRotatedMobile ? "6px" : isMobile ? "8px 10px" : "16px",
        gap: isRotatedMobile ? "4px" : isMobile ? "6px" : "10px",
        ...(isMobile && !isRotatedMobile ? { order: 2, maxHeight: "48vh", overflowY: "auto" } : {}),
        ...(!isMobile ? { overflowY: "auto" } : {}),
      }}>
        <div style={{ display: "flex", gap: isMobile ? "6px" : "10px", alignItems: "center" }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: isMobile ? "8px" : "10px",
            color: "#fff",
            padding: isMobile ? "6px 10px" : "8px 16px",
            fontSize: isMobile ? "0.8rem" : "0.875rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            minHeight: isMobile ? "36px" : "44px",
            transition: "box-shadow 0.2s",
            flexShrink: 0,
          }}>
            <span style={{ fontSize: "1rem", lineHeight: 1 }}>&#8592;</span>
            <span style={{ fontWeight: 600 }}>Lobby</span>
          </button>

          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
            border: "1px solid rgba(255,215,0,0.4)",
            borderRadius: isMobile ? "10px" : "14px",
            padding: isMobile ? "6px 10px" : "8px 14px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            flex: 1,
            animation: balancePulse ? "chickenBalancePulse 0.6s ease-out" : "none",
          }}>
            <span style={{ fontSize: "0.9rem" }}>💰</span>
            <span style={{ color: "#ffd700", fontSize: isMobile ? "0.85rem" : "0.95rem", fontWeight: "bold" }}>
              ${balance.toFixed(2)}
            </span>
            <span style={{ width: "1px", height: "16px", background: "rgba(255,255,255,0.2)", margin: "0 2px" }}></span>
            <span style={{ fontSize: "0.9rem" }}>🏆</span>
            <span style={{ color: "#2ecc71", fontSize: isMobile ? "0.85rem" : "0.95rem", fontWeight: "bold" }}>
              ${totalWin.toFixed(2)}
            </span>
          </div>
        </div>

        <div style={{
          display: "flex", gap: "2px", borderRadius: "8px", overflow: "hidden",
          background: "rgba(0,0,0,0.3)", border: "1px solid rgba(138,43,226,0.3)",
        }}>
          {(["Manual", "Auto"] as const).map(m => (
            <button key={m} onClick={() => {
              setAutoMode(m === "Auto");
              if (m === "Manual") stopAutoPlay();
              playBetChange();
            }} style={{
              flex: 1, padding: isMobile ? "6px" : "8px", border: "none", cursor: "pointer",
              fontWeight: "bold", fontSize: "0.8rem", minHeight: isMobile ? "34px" : "40px",
              background: (m === "Manual" && !autoMode) || (m === "Auto" && autoMode)
                ? "linear-gradient(135deg, #8a2be2, #6a1b9a)" : "transparent",
              color: (m === "Manual" && !autoMode) || (m === "Auto" && autoMode)
                ? "#fff" : "rgba(255,255,255,0.5)",
              transition: "all 0.3s ease",
            }}>
              {m}
            </button>
          ))}
        </div>

        <div style={{
          background: "rgba(0,0,0,0.3)", borderRadius: isMobile ? "8px" : "10px",
          border: "1px solid rgba(138,43,226,0.3)", padding: isMobile ? "8px" : "10px",
        }}>
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.7rem", marginBottom: "4px" }}>Bet Amount</div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <button onClick={() => { decreaseBet(); playBetChange(); }}
              disabled={gameState === "RUNNING"}
              style={{
                background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)",
                borderRadius: "8px", color: "#fff", padding: isMobile ? "4px 10px" : "6px 12px", cursor: "pointer",
                fontSize: "1rem", fontWeight: "bold", minHeight: isMobile ? "34px" : "40px", minWidth: isMobile ? "34px" : "40px",
                opacity: gameState === "RUNNING" ? 0.5 : 1,
              }}>-</button>
            <div style={{
              flex: 1, textAlign: "center", background: "rgba(0,0,0,0.3)",
              borderRadius: "8px", padding: isMobile ? "6px" : "8px", border: "1px solid rgba(255,215,0,0.3)",
            }}>
              <span style={{ color: "#ffd700", fontWeight: "bold", fontSize: isMobile ? "0.9rem" : "1rem" }}>${bet.toFixed(2)}</span>
            </div>
            <button onClick={() => { increaseBet(); playBetChange(); }}
              disabled={gameState === "RUNNING"}
              style={{
                background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)",
                borderRadius: "8px", color: "#fff", padding: isMobile ? "4px 10px" : "6px 12px", cursor: "pointer",
                fontSize: "1rem", fontWeight: "bold", minHeight: isMobile ? "34px" : "40px", minWidth: isMobile ? "34px" : "40px",
                opacity: gameState === "RUNNING" ? 0.5 : 1,
              }}>+</button>
          </div>
          <div style={{ display: "flex", gap: "4px", marginTop: "4px" }}>
            <button onClick={halfBet} disabled={gameState === "RUNNING"} style={{
              flex: 1, background: "rgba(138,43,226,0.2)", border: "1px solid rgba(138,43,226,0.3)",
              borderRadius: "6px", color: "#fff", padding: "3px 0", cursor: "pointer",
              fontSize: "0.7rem", fontWeight: "bold", opacity: gameState === "RUNNING" ? 0.5 : 1,
            }}>½</button>
            <button onClick={doubleBet} disabled={gameState === "RUNNING"} style={{
              flex: 1, background: "rgba(138,43,226,0.2)", border: "1px solid rgba(138,43,226,0.3)",
              borderRadius: "6px", color: "#fff", padding: "3px 0", cursor: "pointer",
              fontSize: "0.7rem", fontWeight: "bold", opacity: gameState === "RUNNING" ? 0.5 : 1,
            }}>2×</button>
          </div>
        </div>

        <div style={{
          background: "rgba(0,0,0,0.3)", borderRadius: isMobile ? "8px" : "10px",
          border: "1px solid rgba(138,43,226,0.3)", padding: isMobile ? "8px" : "10px",
        }}>
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.7rem", marginBottom: "4px" }}>Cashout At</div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <button onClick={() => setAutoCashout(v => Math.max(1.1, Math.round((v - 0.1) * 100) / 100))}
              style={{
                background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)",
                borderRadius: "8px", color: "#fff", padding: isMobile ? "4px 8px" : "6px 10px", cursor: "pointer",
                fontSize: "0.8rem", fontWeight: "bold", minHeight: isMobile ? "32px" : "36px", minWidth: isMobile ? "32px" : "36px",
              }}>▼</button>
            <div style={{
              flex: 1, textAlign: "center", background: "rgba(0,0,0,0.3)",
              borderRadius: "8px", padding: isMobile ? "6px" : "8px", border: "1px solid rgba(255,215,0,0.3)",
            }}>
              <span style={{ color: "#ffd700", fontWeight: "bold", fontSize: isMobile ? "0.9rem" : "1rem" }}>{autoCashout.toFixed(2)}x</span>
            </div>
            <button onClick={() => setAutoCashout(v => Math.round((v + 0.1) * 100) / 100)}
              style={{
                background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)",
                borderRadius: "8px", color: "#fff", padding: isMobile ? "4px 8px" : "6px 10px", cursor: "pointer",
                fontSize: "0.8rem", fontWeight: "bold", minHeight: isMobile ? "32px" : "36px", minWidth: isMobile ? "32px" : "36px",
              }}>▲</button>
          </div>
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            marginTop: "6px", padding: isMobile ? "4px 6px" : "6px 8px",
            background: "rgba(76,175,80,0.1)", borderRadius: "6px",
            border: "1px solid rgba(76,175,80,0.2)",
          }}>
            <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.7rem" }}>Profit on Win</span>
            <span style={{ color: "#4caf50", fontWeight: "bold", fontSize: "0.8rem" }}>
              ${profitOnWin.toFixed(2)}
            </span>
          </div>
        </div>

        {autoMode && (
          <div style={{
            display: "flex", flexDirection: "column", gap: "6px",
            background: "rgba(0,0,0,0.2)", borderRadius: "8px",
            border: "1px solid rgba(138,43,226,0.2)", padding: "8px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.75rem" }}>Rounds</span>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <button onClick={() => setAutoRounds(v => Math.max(1, v - 5))}
                  style={{ background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px", color: "#fff", padding: "2px 8px", cursor: "pointer", fontSize: "0.8rem" }}>-</button>
                <span style={{ color: "#ffd700", fontWeight: "bold", fontSize: "0.85rem", minWidth: "30px", textAlign: "center" }}>{autoRounds}</span>
                <button onClick={() => setAutoRounds(v => v + 5)}
                  style={{ background: "rgba(138,43,226,0.3)", border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px", color: "#fff", padding: "2px 8px", cursor: "pointer", fontSize: "0.8rem" }}>+</button>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: "6px", alignItems: "stretch" }}>
          {!autoMode ? (
            <button onClick={handleBetOrCashout}
              disabled={gameState === "CRASHED" || gameState === "CASHED_OUT"}
              style={{
                flex: 1,
                background: gameState === "RUNNING"
                  ? "linear-gradient(135deg, #ff6b00, #ff9800)"
                  : "linear-gradient(135deg, #4caf50, #2e7d32)",
                border: "none", borderRadius: isMobile ? "10px" : "12px", color: "#fff",
                padding: isMobile ? "10px" : "14px", cursor: "pointer", fontSize: isMobile ? "0.9rem" : "1rem",
                fontWeight: "bold", minHeight: isMobile ? "42px" : "50px",
                boxShadow: gameState === "RUNNING"
                  ? "0 4px 20px rgba(255,107,0,0.4)"
                  : "0 4px 20px rgba(76,175,80,0.4)",
                opacity: (gameState === "CRASHED" || gameState === "CASHED_OUT") ? 0.5 : 1,
                transition: "all 0.2s",
                animation: gameState === "RUNNING" ? "chickenCashoutPulse 1s ease-in-out infinite" : "none",
              }}>
              {gameState === "RUNNING" ? `CASHOUT ${multiplier.toFixed(2)}x` :
               gameState === "CRASHED" ? "CRASHED" :
               gameState === "CASHED_OUT" ? `WON $${cashedOutAmount.toFixed(2)}` :
               "PLACE BET"}
            </button>
          ) : (
            <button onClick={autoRunning ? stopAutoPlay : startAutoPlay}
              disabled={gameState === "RUNNING" && !autoRunning}
              style={{
                flex: 1,
                background: autoRunning
                  ? "linear-gradient(135deg, #e74c3c, #c0392b)"
                  : "linear-gradient(135deg, #8a2be2, #6a1b9a)",
                border: "none", borderRadius: isMobile ? "10px" : "12px", color: "#fff",
                padding: isMobile ? "10px" : "14px", cursor: "pointer", fontSize: isMobile ? "0.9rem" : "1rem",
                fontWeight: "bold", minHeight: isMobile ? "42px" : "50px",
                boxShadow: autoRunning
                  ? "0 4px 20px rgba(231,76,60,0.4)"
                  : "0 4px 20px rgba(138,43,226,0.4)",
                transition: "all 0.2s",
              }}>
              {autoRunning ? "STOP AUTO" : "START AUTO"}
            </button>
          )}

          <button onClick={toggleMute} style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: isMobile ? "10px" : "10px", color: "#fff", padding: "8px",
            cursor: "pointer", fontSize: "1.1rem", minHeight: isMobile ? "42px" : "44px",
            minWidth: isMobile ? "42px" : "44px",
            display: "flex", alignItems: "center", justifyContent: "center",
            flexShrink: 0,
          }}>
            {isMuted ? "🔇" : "🔊"}
          </button>
        </div>
      </div>

      <div style={{
        flex: 1, position: "relative", zIndex: 5,
        display: "flex", flexDirection: "column",
        minHeight: isMobile && !isRotatedMobile ? "52vh" : "100%",
        ...(isMobile && !isRotatedMobile ? { order: 1 } : {}),
      }}>
        <div style={{
          display: "flex", gap: "4px",
          flexWrap: "nowrap", overflowX: "auto",
          scrollbarWidth: "none",
          padding: "8px 12px",
          zIndex: 20,
          flexShrink: 0,
        }}>
          {crashHistory.map((val, i) => {
            const colors = getCrashBadgeColor(val);
            return (
              <div key={i} style={{
                padding: "4px 10px",
                borderRadius: "12px",
                fontSize: "0.75rem",
                fontWeight: "bold",
                background: colors.bg,
                color: colors.color,
                border: `1px solid ${colors.border}`,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}>
                {val.toFixed(2)}x
              </div>
            );
          })}
        </div>

        <div style={{
          position: "absolute", top: isRotatedMobile ? "40px" : "50px",
          left: "50%", transform: "translateX(-50%)",
          zIndex: 20, pointerEvents: "none",
        }}>
          <div style={{
            fontSize: isRotatedMobile ? "2.5rem" : isMobile ? "3rem" : "4rem",
            fontWeight: 900,
            color: gameState === "CRASHED" ? "#e74c3c" : getMultiplierColor(multiplier),
            textShadow: `0 0 30px ${gameState === "CRASHED" ? "rgba(231,76,60,0.5)" : getMultiplierColor(multiplier) + "80"}, 0 0 60px ${gameState === "CRASHED" ? "rgba(231,76,60,0.3)" : getMultiplierColor(multiplier) + "40"}`,
            animation: gameState === "RUNNING" ? "chickenMultPulse 0.5s ease-in-out infinite alternate" : "none",
            transition: "color 0.3s",
            willChange: "transform",
            textAlign: "center",
            letterSpacing: "-2px",
          }}>
            {gameState === "IDLE" ? "" : multiplier.toFixed(2) + "x"}
          </div>
          {gameState === "CRASHED" && (
            <div style={{
              textAlign: "center", color: "#e74c3c",
              fontSize: isRotatedMobile ? "0.9rem" : "1.1rem",
              fontWeight: 700, marginTop: "4px",
              animation: "chickenFadeIn 0.3s ease-out",
            }}>
              CRASHED @ {crashPointRef.current.toFixed(2)}x
            </div>
          )}
          {gameState === "CASHED_OUT" && (
            <div style={{
              textAlign: "center", color: "#4caf50",
              fontSize: isRotatedMobile ? "0.9rem" : "1.1rem",
              fontWeight: 700, marginTop: "4px",
              animation: "chickenFadeIn 0.3s ease-out",
            }}>
              CASHED OUT +${(cashedOutAmount - bet).toFixed(2)}
            </div>
          )}
          {nearMiss && (
            <div style={{
              textAlign: "center", color: "#ff9800",
              fontSize: "0.85rem", fontWeight: 700, marginTop: "4px",
              animation: "chickenFadeIn 0.3s ease-out",
            }}>
              SO CLOSE! 😱
            </div>
          )}
        </div>

        <div ref={containerRef} style={{
          flex: 1,
          position: "relative",
          margin: "4px 12px 12px 12px",
          borderRadius: "12px",
          background: "rgba(0,0,0,0.3)",
          border: "1px solid rgba(138,43,226,0.2)",
          overflow: "hidden",
        }}>
          <canvas ref={canvasRef} style={{
            display: "block",
            width: "100%",
            height: "100%",
          }} />
        </div>

        {winToasts.map(toast => (
          <div key={toast.id} style={{
            position: "absolute",
            top: "20%", right: "16px",
            zIndex: 50,
            background: toast.amount >= 0
              ? "linear-gradient(135deg, rgba(76,175,80,0.9), rgba(46,125,50,0.9))"
              : "linear-gradient(135deg, rgba(231,76,60,0.9), rgba(192,57,43,0.9))",
            borderRadius: "12px",
            padding: "10px 18px",
            color: "#fff",
            fontWeight: "bold",
            fontSize: "0.95rem",
            boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
            animation: "chickenToastSlide 0.4s ease-out",
          }}>
            {toast.amount >= 0 ? "+" : ""}${toast.amount.toFixed(2)}
          </div>
        ))}
      </div>

      <style>{`
        @keyframes chickenShake {
          0%, 100% { transform: translateX(0); }
          10% { transform: translateX(-8px) rotate(-1deg); }
          20% { transform: translateX(8px) rotate(1deg); }
          30% { transform: translateX(-6px) rotate(-0.5deg); }
          40% { transform: translateX(6px) rotate(0.5deg); }
          50% { transform: translateX(-4px); }
          60% { transform: translateX(4px); }
          70% { transform: translateX(-2px); }
          80% { transform: translateX(2px); }
        }
        @keyframes chickenMultPulse {
          0% { transform: scale(1); }
          100% { transform: scale(1.05); }
        }
        @keyframes chickenCashoutPulse {
          0%, 100% { box-shadow: 0 4px 20px rgba(255,107,0,0.4); }
          50% { box-shadow: 0 4px 30px rgba(255,107,0,0.7); }
        }
        @keyframes chickenBalancePulse {
          0% { transform: scale(1); box-shadow: 0 0 0 rgba(255,215,0,0); }
          50% { transform: scale(1.05); box-shadow: 0 0 20px rgba(255,215,0,0.3); }
          100% { transform: scale(1); box-shadow: 0 0 0 rgba(255,215,0,0); }
        }
        @keyframes chickenFadeIn {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes chickenToastSlide {
          0% { opacity: 0; transform: translateX(40px); }
          100% { opacity: 1; transform: translateX(0); }
        }
        @keyframes chickenStar {
          0% { opacity: 0; transform: translateY(0); }
          10% { opacity: var(--opacity, 0.3); }
          90% { opacity: var(--opacity, 0.3); }
          100% { opacity: 0; transform: translateY(-100vh); }
        }
      `}</style>
    </div>
  );
}
