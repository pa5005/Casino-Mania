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

export default function ChickenCrashGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const isMuted = useAudio(s => s.isMuted);
  const toggleMute = useAudio(s => s.toggleMute);
  const { playHit, playSuccess, playImpact, playWin, playBigWin, playCoinExplosion, playBetChange } = useAudio();

  const [gameState, setGameState] = useState<GameState>("IDLE");
  const [multiplier, setMultiplier] = useState(1.00);
  const [crashHistory, setCrashHistory] = useState<number[]>([]);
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

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);
  const drawFrameRef = useRef<number | null>(null);
  const crashPointRef = useRef(1.00);
  const startTimeRef = useRef(0);
  const bettingLockRef = useRef(false);
  const multiplierRef = useRef(1.00);
  const gameStateRef = useRef<GameState>("IDLE");
  const timeoutsRef = useRef<number[]>([]);
  const autoIntervalRef = useRef<number | null>(null);
  const autoRoundsLeftRef = useRef(0);
  const mountedRef = useRef(true);
  const pathPointsRef = useRef<{ time: number; mult: number }[]>([]);
  const elapsedRef = useRef(0);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);

  useEffect(() => {
    const handle = () => { setVw(window.innerWidth); };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isMobile = vw < 768;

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

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvasContainerRef.current;
    if (!canvas || !container) return;
    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    });
    ro.observe(container);
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    return () => ro.disconnect();
  }, []);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const pad = { top: 20, right: 20, bottom: 40, left: 55 };
    const gw = w - pad.left - pad.right;
    const gh = h - pad.top - pad.bottom;

    const points = pathPointsRef.current;
    const currentMult = multiplierRef.current;
    const elapsed = elapsedRef.current;

    const maxMult = Math.max(currentMult * 1.3, 1.8);
    const maxTime = Math.max(elapsed * 1.3, 8);

    const toX = (t: number) => pad.left + (t / maxTime) * gw;
    const toY = (m: number) => pad.top + gh - ((m - 1) / (maxMult - 1)) * gh;

    ctx.strokeStyle = "rgba(42, 74, 92, 0.4)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    const multStep = maxMult <= 2.5 ? 0.2 : maxMult <= 5 ? 0.5 : maxMult <= 15 ? 1 : maxMult <= 50 ? 5 : 10;
    for (let m = 1; m <= maxMult; m += multStep) {
      const y = toY(m);
      if (y < pad.top || y > pad.top + gh) continue;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + gw, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.fillStyle = "#5a7a8a";
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let m = 1; m <= maxMult; m += multStep) {
      const y = toY(m);
      if (y < pad.top - 5 || y > pad.top + gh + 5) continue;
      ctx.fillText(`${m.toFixed(1)}×`, pad.left - 8, y);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const timeStep = maxTime <= 10 ? 2 : maxTime <= 30 ? 5 : maxTime <= 60 ? 10 : 20;
    for (let t = timeStep; t <= maxTime; t += timeStep) {
      const x = toX(t);
      if (x > pad.left + gw) break;
      ctx.fillText(`${t}s`, x, pad.top + gh + 8);
    }

    if (points.length >= 2) {
      const grad = ctx.createLinearGradient(0, toY(currentMult), 0, toY(1));
      grad.addColorStop(0, "rgba(255, 152, 0, 0.7)");
      grad.addColorStop(1, "rgba(255, 167, 38, 0.15)");

      ctx.beginPath();
      ctx.moveTo(toX(points[0].time), toY(1));
      for (const p of points) {
        ctx.lineTo(toX(p.time), toY(p.mult));
      }
      const lastP = points[points.length - 1];
      ctx.lineTo(toX(lastP.time), toY(1));
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(toX(points[0].time), toY(points[0].mult));
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(toX(points[i].time), toY(points[i].mult));
      }
      ctx.strokeStyle = "#ff9800";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([]);
      ctx.stroke();

      const tipX = toX(lastP.time);
      const tipY = toY(lastP.mult);
      ctx.beginPath();
      ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#ff9800";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }, []);

  useEffect(() => {
    let running = true;
    const loop = () => {
      if (!running) return;
      drawCanvas();
      drawFrameRef.current = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      running = false;
      if (drawFrameRef.current) cancelAnimationFrame(drawFrameRef.current);
    };
  }, [drawCanvas]);

  const triggerCrash = useCallback((crashMult: number) => {
    gameStateRef.current = "CRASHED";
    setGameState("CRASHED");
    setShowPanic(true);
    playHit();

    addTimeout(() => {
      setShowPanic(false);
      setShowExplosion(true);
      setShaking(true);
      playImpact();
      addTimeout(() => setShaking(false), 400);
      addTimeout(() => setShowExplosion(false), 900);
    }, 150);

    setCrashHistory(prev => [crashMult, ...prev].slice(0, 20));

    if (crashMult >= 5 && crashMult < 10) {
      setNearMiss(true);
      addTimeout(() => setNearMiss(false), 2000);
    }

    bettingLockRef.current = false;
  }, [playHit, playImpact, addTimeout]);

  const doCashout = useCallback(() => {
    if (gameStateRef.current !== "RUNNING") return;
    gameStateRef.current = "CASHED_OUT";
    setGameState("CASHED_OUT");
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const currentBet = useSlots.getState().bet;
    const currentMult = multiplierRef.current;
    const payout = Math.round(currentBet * currentMult * 100) / 100;

    useSlots.setState(s => ({ balance: s.balance + payout, lastWin: payout }));
    setCashedOutAmount(payout);
    setChickenFlyOff(true);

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

    setCrashHistory(prev => [crashPointRef.current, ...prev].slice(0, 20));
    bettingLockRef.current = false;
  }, [playSuccess, playWin, playBigWin, playCoinExplosion]);

  const startGame = useCallback(() => {
    if (bettingLockRef.current) return;
    const currentBalance = useSlots.getState().balance;
    const currentBet = useSlots.getState().bet;
    if (currentBet > currentBalance || currentBet <= 0) return;

    if (useAudio.getState().isMuted) {
      useAudio.getState().toggleMute();
    }

    bettingLockRef.current = true;
    useSlots.setState(s => ({ balance: s.balance - currentBet }));

    const cp = generateCrashPoint();
    crashPointRef.current = cp;
    multiplierRef.current = 1.00;
    setMultiplier(1.00);
    setCashedOutAmount(0);
    setChickenFlyOff(false);
    setShowExplosion(false);
    setShowPanic(false);
    setNearMiss(false);
    pathPointsRef.current = [];
    elapsedRef.current = 0;

    gameStateRef.current = "RUNNING";
    setGameState("RUNNING");
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (gameStateRef.current !== "RUNNING") return;
      const elapsed = now - startTimeRef.current;
      const elapsedSec = elapsed / 1000;
      const speedFactor = 1 + Math.min(elapsed / 30000, 2);
      const newMult = Math.floor(Math.pow(Math.E, elapsed * 0.00006 * speedFactor) * 100) / 100;
      multiplierRef.current = newMult;
      elapsedRef.current = elapsedSec;
      setMultiplier(newMult);

      if (pathPointsRef.current.length === 0 || elapsedSec - pathPointsRef.current[pathPointsRef.current.length - 1].time > 0.03) {
        pathPointsRef.current.push({ time: elapsedSec, mult: newMult });
      }

      if (autoMode && autoRunning && newMult >= autoCashout) {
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
  }, [autoMode, autoRunning, autoCashout, triggerCrash, doCashout]);

  const resetToIdle = useCallback(() => {
    gameStateRef.current = "IDLE";
    setGameState("IDLE");
    setMultiplier(1.00);
    multiplierRef.current = 1.00;
    setShowExplosion(false);
    setShowPanic(false);
    setChickenFlyOff(false);
    setCashedOutAmount(0);
    setNearMiss(false);
    pathPointsRef.current = [];
    elapsedRef.current = 0;
  }, []);

  useEffect(() => {
    if ((gameState === "CRASHED" || gameState === "CASHED_OUT") && !autoRunning) {
      addTimeout(resetToIdle, 2000);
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

  const profitOnWin = useMemo(() => {
    return (bet * autoCashout - bet).toFixed(2);
  }, [bet, autoCashout]);

  const chickenTip = useMemo(() => {
    if (gameState === "IDLE" || pathPointsRef.current.length === 0) return null;
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const pad = { top: 20, right: 20, bottom: 40, left: 55 };
    const gw = w - pad.left - pad.right;
    const gh = h - pad.top - pad.bottom;
    const currentMult = multiplierRef.current;
    const elapsed = elapsedRef.current;
    const maxMult = Math.max(currentMult * 1.3, 1.8);
    const maxTime = Math.max(elapsed * 1.3, 8);
    const x = pad.left + (elapsed / maxTime) * gw;
    const y = pad.top + gh - ((currentMult - 1) / (maxMult - 1)) * gh;
    return { x, y };
  }, [gameState, multiplier]);

  const chickenSrc = useMemo(() => {
    if (showPanic) return "/images/chicken/panic.svg";
    if (showExplosion) return "/images/chicken/explosion.svg";
    if (gameState === "RUNNING" || chickenFlyOff) return "/images/chicken/fly.svg";
    return "/images/chicken/idle.svg";
  }, [gameState, showPanic, showExplosion, chickenFlyOff]);

  const multColor = gameState === "CASHED_OUT" ? "#4caf50" : gameState === "CRASHED" ? "#e74c3c" : "#ffffff";

  const btnLabel = useMemo(() => {
    if (gameState === "RUNNING") return `Cashout ${multiplier.toFixed(2)}×`;
    if (gameState === "CRASHED") return "CRASHED";
    if (gameState === "CASHED_OUT") return `Won $${cashedOutAmount.toFixed(2)}`;
    return "Bet";
  }, [gameState, multiplier, cashedOutAmount]);

  const btnBg = gameState === "RUNNING"
    ? "#e74c3c"
    : (gameState === "CRASHED" || gameState === "CASHED_OUT")
      ? "#2a4a5c"
      : "#00e701";

  const btnColor = gameState === "RUNNING" ? "#fff" : (gameState === "CRASHED" || gameState === "CASHED_OUT") ? "#8899a6" : "#000";

  return (
    <div style={{
      width: "100%",
      height: "100%",
      background: "#0f1923",
      fontFamily: "'Inter', -apple-system, sans-serif",
      display: "flex",
      flexDirection: isMobile ? "column" : "row",
      overflow: "hidden",
      position: "relative",
      animation: shaking ? "crashShake 0.4s ease-in-out" : "none",
    }}>
      <style>{`
        @keyframes crashShake {
          0%, 100% { transform: translate(0, 0); }
          15% { transform: translate(-4px, 2px); }
          30% { transform: translate(4px, -2px); }
          45% { transform: translate(-3px, 3px); }
          60% { transform: translate(3px, -1px); }
          75% { transform: translate(-2px, 1px); }
        }
        @keyframes chickenFlyUp {
          0% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(-200px); opacity: 0; }
        }
        @keyframes crashFadeIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes crashPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.02); }
        }
      `}</style>

      <div style={{
        width: isMobile ? "100%" : "280px",
        flexShrink: 0,
        background: "#213743",
        display: "flex",
        flexDirection: "column",
        padding: "16px",
        gap: "12px",
        overflowY: "auto",
        order: isMobile ? 2 : 0,
        borderRight: isMobile ? "none" : "1px solid #2a4a5c",
        borderTop: isMobile ? "1px solid #2a4a5c" : "none",
      }}>
        <button onClick={onBack} style={{
          background: "#0f1923",
          border: "1px solid #2a4a5c",
          borderRadius: "6px",
          color: "#b1bad3",
          padding: "8px 14px",
          fontSize: "0.85rem",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}>
          <span style={{ fontSize: "1rem" }}>←</span>
          <span style={{ fontWeight: 600 }}>Lobby</span>
        </button>

        <div style={{
          display: "flex",
          gap: "2px",
          borderRadius: "6px",
          overflow: "hidden",
          background: "#0f1923",
        }}>
          {(["Manual", "Auto"] as const).map(m => (
            <button key={m} onClick={() => {
              setAutoMode(m === "Auto");
              if (m === "Manual") stopAutoPlay();
              playBetChange();
            }} style={{
              flex: 1,
              padding: "10px",
              border: "none",
              cursor: "pointer",
              fontWeight: 600,
              fontSize: "0.85rem",
              background: (m === "Manual" && !autoMode) || (m === "Auto" && autoMode)
                ? "#213743" : "#0f1923",
              color: (m === "Manual" && !autoMode) || (m === "Auto" && autoMode)
                ? "#fff" : "#557086",
              transition: "all 0.2s",
            }}>
              {m}
            </button>
          ))}
        </div>

        <div>
          <div style={{ color: "#b1bad3", fontSize: "0.75rem", marginBottom: "6px", fontWeight: 600 }}>
            Bet Amount
          </div>
          <div style={{
            display: "flex",
            alignItems: "center",
            background: "#0f1923",
            borderRadius: "6px",
            border: "1px solid #2a4a5c",
            overflow: "hidden",
          }}>
            <div style={{
              flex: 1,
              padding: "10px 12px",
              color: "#fff",
              fontWeight: 700,
              fontSize: "0.95rem",
            }}>
              ${bet.toFixed(2)}
            </div>
            <button onClick={() => { decreaseBet(); playBetChange(); }}
              disabled={gameState === "RUNNING"}
              style={{
                background: "#2a4a5c",
                border: "none",
                borderLeft: "1px solid #1a3340",
                color: "#b1bad3",
                padding: "10px 14px",
                cursor: gameState === "RUNNING" ? "not-allowed" : "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
                opacity: gameState === "RUNNING" ? 0.5 : 1,
              }}>½</button>
            <button onClick={() => { increaseBet(); playBetChange(); }}
              disabled={gameState === "RUNNING"}
              style={{
                background: "#2a4a5c",
                border: "none",
                borderLeft: "1px solid #1a3340",
                color: "#b1bad3",
                padding: "10px 14px",
                cursor: gameState === "RUNNING" ? "not-allowed" : "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
                opacity: gameState === "RUNNING" ? 0.5 : 1,
              }}>2×</button>
          </div>
        </div>

        <div>
          <div style={{ color: "#b1bad3", fontSize: "0.75rem", marginBottom: "6px", fontWeight: 600 }}>
            Cashout At
          </div>
          <div style={{
            display: "flex",
            alignItems: "center",
            background: "#0f1923",
            borderRadius: "6px",
            border: "1px solid #2a4a5c",
            overflow: "hidden",
          }}>
            <div style={{
              flex: 1,
              padding: "10px 12px",
              color: "#fff",
              fontWeight: 700,
              fontSize: "0.95rem",
            }}>
              {autoCashout.toFixed(2)}×
            </div>
            <button onClick={() => setAutoCashout(v => Math.max(1.1, Math.round((v - 0.1) * 100) / 100))}
              style={{
                background: "#2a4a5c",
                border: "none",
                borderLeft: "1px solid #1a3340",
                color: "#b1bad3",
                padding: "10px 14px",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
              }}>−</button>
            <button onClick={() => setAutoCashout(v => Math.round((v + 0.1) * 100) / 100)}
              style={{
                background: "#2a4a5c",
                border: "none",
                borderLeft: "1px solid #1a3340",
                color: "#b1bad3",
                padding: "10px 14px",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
              }}>+</button>
          </div>
        </div>

        {autoMode && (
          <div>
            <div style={{ color: "#b1bad3", fontSize: "0.75rem", marginBottom: "6px", fontWeight: 600 }}>
              Number of Rounds
            </div>
            <div style={{
              display: "flex",
              alignItems: "center",
              background: "#0f1923",
              borderRadius: "6px",
              border: "1px solid #2a4a5c",
              overflow: "hidden",
            }}>
              <div style={{
                flex: 1,
                padding: "10px 12px",
                color: "#fff",
                fontWeight: 700,
                fontSize: "0.95rem",
              }}>
                {autoRounds}
              </div>
              <button onClick={() => setAutoRounds(v => Math.max(1, v - 5))}
                style={{
                  background: "#2a4a5c",
                  border: "none",
                  borderLeft: "1px solid #1a3340",
                  color: "#b1bad3",
                  padding: "10px 14px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}>−</button>
              <button onClick={() => setAutoRounds(v => v + 5)}
                style={{
                  background: "#2a4a5c",
                  border: "none",
                  borderLeft: "1px solid #1a3340",
                  color: "#b1bad3",
                  padding: "10px 14px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}>+</button>
            </div>
          </div>
        )}

        {!autoMode ? (
          <button onClick={handleBetOrCashout}
            disabled={gameState === "CRASHED" || gameState === "CASHED_OUT"}
            style={{
              background: btnBg,
              border: "none",
              borderRadius: "6px",
              color: btnColor,
              padding: "14px",
              cursor: (gameState === "CRASHED" || gameState === "CASHED_OUT") ? "not-allowed" : "pointer",
              fontSize: "1rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              opacity: (gameState === "CRASHED" || gameState === "CASHED_OUT") ? 0.6 : 1,
              transition: "all 0.15s",
              animation: gameState === "RUNNING" ? "crashPulse 1s ease-in-out infinite" : "none",
            }}>
            {btnLabel}
          </button>
        ) : (
          <button onClick={autoRunning ? stopAutoPlay : startAutoPlay}
            disabled={gameState === "RUNNING" && !autoRunning}
            style={{
              background: autoRunning ? "#e74c3c" : "#00e701",
              border: "none",
              borderRadius: "6px",
              color: autoRunning ? "#fff" : "#000",
              padding: "14px",
              cursor: "pointer",
              fontSize: "1rem",
              fontWeight: 800,
              textTransform: "uppercase",
              opacity: (gameState === "RUNNING" && !autoRunning) ? 0.6 : 1,
              transition: "all 0.15s",
            }}>
            {autoRunning ? "Stop Auto" : "Start Auto"}
          </button>
        )}

        <div style={{
          background: "#0f1923",
          borderRadius: "6px",
          border: "1px solid #2a4a5c",
          padding: "10px 12px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}>
          <span style={{ color: "#557086", fontSize: "0.8rem", fontWeight: 600 }}>Profit on Win</span>
          <span style={{ color: "#4caf50", fontWeight: 700, fontSize: "0.9rem" }}>
            ${profitOnWin}
          </span>
        </div>

        <div style={{
          background: "#0f1923",
          borderRadius: "6px",
          border: "1px solid #2a4a5c",
          padding: "10px 12px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}>
          <span style={{ color: "#557086", fontSize: "0.8rem", fontWeight: 600 }}>Balance</span>
          <span style={{ color: "#fff", fontWeight: 700, fontSize: "0.95rem" }}>
            ${balance.toFixed(2)}
          </span>
        </div>

        <button onClick={toggleMute} style={{
          background: "#0f1923",
          border: "1px solid #2a4a5c",
          borderRadius: "6px",
          color: "#b1bad3",
          padding: "8px",
          cursor: "pointer",
          fontSize: "1.1rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}>
          {isMuted ? "🔇" : "🔊"}
        </button>
      </div>

      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        order: isMobile ? 1 : 0,
      }}>
        {crashHistory.length > 0 && (
          <div style={{
            display: "flex",
            gap: "6px",
            padding: "10px 16px",
            overflowX: "auto",
            flexShrink: 0,
            scrollbarWidth: "none",
            background: "#0f1923",
            borderBottom: "1px solid #1a2c38",
          }}>
            {crashHistory.map((val, i) => (
              <div key={i} style={{
                padding: "4px 10px",
                borderRadius: "14px",
                fontSize: "0.75rem",
                fontWeight: 700,
                background: val >= 2 ? "rgba(76, 175, 80, 0.2)" : "rgba(255,255,255,0.08)",
                color: val >= 2 ? "#4caf50" : "#8899a6",
                border: `1px solid ${val >= 2 ? "rgba(76,175,80,0.3)" : "rgba(255,255,255,0.1)"}`,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}>
                {val.toFixed(2)}×
              </div>
            ))}
          </div>
        )}

        <div ref={canvasContainerRef} style={{
          flex: 1,
          position: "relative",
          minHeight: isMobile ? "45vh" : 0,
        }}>
          <canvas ref={canvasRef} style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
          }} />

          <div style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 10,
            textAlign: "center",
            pointerEvents: "none",
          }}>
            <div style={{
              fontSize: isMobile ? "3rem" : "4.5rem",
              fontWeight: 900,
              color: multColor,
              letterSpacing: "-2px",
              lineHeight: 1,
              textShadow: gameState === "CRASHED" ? "0 0 30px rgba(231,76,60,0.5)" :
                          gameState === "CASHED_OUT" ? "0 0 30px rgba(76,175,80,0.5)" : "none",
            }}>
              {multiplier.toFixed(2)}×
            </div>
            {gameState === "CRASHED" && (
              <div style={{
                color: "#e74c3c",
                fontSize: "1rem",
                fontWeight: 700,
                marginTop: "8px",
                animation: "crashFadeIn 0.3s ease-out",
              }}>
                BUSTED
              </div>
            )}
            {gameState === "CASHED_OUT" && (
              <div style={{
                color: "#4caf50",
                fontSize: "1rem",
                fontWeight: 700,
                marginTop: "8px",
                animation: "crashFadeIn 0.3s ease-out",
              }}>
                +${(cashedOutAmount - bet).toFixed(2)}
              </div>
            )}
          </div>

          {gameState !== "IDLE" && chickenTip && (
            <div style={{
              position: "absolute",
              left: `${chickenTip.x - 20}px`,
              top: `${chickenTip.y - 50}px`,
              width: "40px",
              height: "40px",
              zIndex: 15,
              pointerEvents: "none",
              transition: gameState === "RUNNING" ? "none" : "all 0.3s",
              animation: chickenFlyOff ? "chickenFlyUp 0.8s ease-out forwards" : "none",
            }}>
              <img src={chickenSrc} alt="" style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }} />
            </div>
          )}

          {gameState === "IDLE" && (
            <div style={{
              position: "absolute",
              left: "55px",
              bottom: "50px",
              width: "40px",
              height: "40px",
              zIndex: 15,
              pointerEvents: "none",
            }}>
              <img src="/images/chicken/idle.svg" alt="" style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }} />
            </div>
          )}

          {showExplosion && (
            <div style={{
              position: "absolute",
              left: chickenTip ? `${chickenTip.x - 30}px` : "50%",
              top: chickenTip ? `${chickenTip.y - 30}px` : "50%",
              width: "60px",
              height: "60px",
              zIndex: 20,
              pointerEvents: "none",
              animation: "crashFadeIn 0.2s ease-out",
            }}>
              <img src="/images/chicken/cloud.svg" alt="" style={{
                position: "absolute",
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }} />
              <img src="/images/chicken/boom.svg" alt="" style={{
                position: "absolute",
                width: "60%",
                height: "60%",
                top: "20%",
                left: "20%",
                objectFit: "contain",
              }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
