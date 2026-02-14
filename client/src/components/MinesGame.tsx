import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

interface TileState {
  revealed: boolean;
  isMine: boolean;
  animating: boolean;
  flipping: boolean;
}

const GRID_SIZE = 5;
const TOTAL_TILES = GRID_SIZE * GRID_SIZE;
const MINE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20, 22, 24];

function getMultiplier(mineCount: number, safeRevealed: number): number {
  if (safeRevealed === 0) return 1;
  const safeTiles = TOTAL_TILES - mineCount;
  const clamped = Math.min(safeRevealed, safeTiles - 1);
  let multiplier = 1;
  for (let i = 0; i < clamped; i++) {
    const denom = safeTiles - i;
    if (denom <= 0) break;
    multiplier *= (TOTAL_TILES - i) / denom;
  }
  return Math.max(1, multiplier * 0.97);
}

interface ParticleBurst {
  id: number;
  x: number;
  y: number;
  particles: { dx: number; dy: number; color: string; size: number; delay: number }[];
}

interface ShockwaveState {
  id: number;
  x: number;
  y: number;
}

export default function MinesGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const totalWin = useSlots(s => s.totalWin);
  const bet = useSlots(s => s.bet);
  const increaseBet = useSlots(s => s.increaseBet);
  const decreaseBet = useSlots(s => s.decreaseBet);
  const storeLastWin = useSlots(s => s.lastWin);
  const { playHit, playSuccess, playWin, playBigWin, playImpact, playWhoosh, playBetChange, playCoinExplosion, playPegTick, isMuted, toggleMute } = useAudio();
  const [mineCount, setMineCount] = useState(3);
  const [gameActive, setGameActive] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [tiles, setTiles] = useState<TileState[]>(() =>
    Array(TOTAL_TILES).fill(null).map(() => ({ revealed: false, isMine: false, animating: false, flipping: false }))
  );
  const [safeRevealed, setSafeRevealed] = useState(0);
  const [currentMultiplier, setCurrentMultiplier] = useState(1);
  const [profit, setProfit] = useState(0);
  const [revealAll, setRevealAll] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [showCashoutFlash, setShowCashoutFlash] = useState(false);
  const [showWinOverlay, setShowWinOverlay] = useState(false);
  const [showLossOverlay, setShowLossOverlay] = useState(false);
  const [winDisplayAmount, setWinDisplayAmount] = useState(0);
  const [lossDisplayAmount, setLossDisplayAmount] = useState(0);
  const [multiplierKey, setMultiplierKey] = useState(0);
  const [showNearMiss, setShowNearMiss] = useState(false);
  const [goldenRainParticles, setGoldenRainParticles] = useState<{ id: number; left: number; size: number; delay: number; swayAmp: number; duration: number }[]>([]);
  const [particleBursts, setParticleBursts] = useState<ParticleBurst[]>([]);
  const [shockwaves, setShockwaves] = useState<ShockwaveState[]>([]);
  const [tensionRainActive, setTensionRainActive] = useState(false);
  const [cashoutFlashText, setCashoutFlashText] = useState(false);

  const minePositionsRef = useRef<Set<number>>(new Set());
  const betLockedRef = useRef(0);
  const clickLockRef = useRef(false);
  const sessionStatsRef = useRef({ wins: 0, losses: 0, streak: 0, totalGems: 0 });
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const intervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);
  const burstIdRef = useRef(0);
  const gridRef = useRef<HTMLDivElement>(null);

  const addTimeout = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timeoutsRef.current.push(t);
    return t;
  }, []);

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach(clearTimeout);
      intervalsRef.current.forEach(clearInterval);
    };
  }, []);

  const safeTilesCount = TOTAL_TILES - mineCount;
  const safeRatio = safeRevealed / safeTilesCount;
  const isHighRisk = safeRatio >= 0.6;
  const isHeartbeat = gameActive && isHighRisk && !gameOver;

  const gridGlowColor = useMemo(() => {
    if (!gameActive) return "rgba(138,43,226,0.3)";
    if (safeRevealed < 3) return "rgba(0,100,255,0.4)";
    if (safeRevealed < 7) return "rgba(255,215,0,0.5)";
    return "rgba(255,100,0,0.6)";
  }, [gameActive, safeRevealed]);

  useEffect(() => {
    setTensionRainActive(gameActive && safeRevealed >= 10 && !gameOver);
  }, [gameActive, safeRevealed, gameOver]);

  useEffect(() => {
    if (!gameActive || gameOver || currentMultiplier < 3) {
      setCashoutFlashText(false);
      return;
    }
    const iv = setInterval(() => {
      setCashoutFlashText(true);
      const t = setTimeout(() => setCashoutFlashText(false), 1200);
      timeoutsRef.current.push(t);
    }, 3000);
    intervalsRef.current.push(iv);
    return () => clearInterval(iv);
  }, [gameActive, gameOver, currentMultiplier]);

  const bgParticles = useMemo(() => Array.from({ length: 15 }).map((_, i) => ({
    left: Math.random() * 100,
    startY: 100 + Math.random() * 20,
    size: i < 8 ? 6 + Math.random() * 8 : 3 + Math.random() * 5,
    duration: 10 + Math.random() * 15,
    delay: Math.random() * 12,
    driftX: -30 + Math.random() * 60,
    opacity: 0.4 + Math.random() * 0.5,
    color: i % 5 === 0 ? "#FFD700" : i % 5 === 1 ? "#9B59B6" : i % 5 === 2 ? "#00CED1" : i % 5 === 3 ? "#FF8C00" : "#E8E8E8",
    blur: i < 8 ? 3 : 1,
  })), []);

  const bgRays = useMemo(() => Array.from({ length: 3 }).map((_, i) => ({
    angle: i * 120 + Math.random() * 30,
    width: 150 + Math.random() * 200,
    opacity: 0.08 + Math.random() * 0.07,
    duration: 20 + Math.random() * 15,
    delay: Math.random() * 8,
  })), []);

  const particleData = useMemo(() => Array.from({ length: 20 }).map((_, i) => ({
    left: 10 + Math.random() * 80,
    top: 10 + Math.random() * 80,
    duration: 1 + Math.random() * 2,
    delay: Math.random() * 0.5,
    dirX: (Math.random() > 0.5 ? 1 : -1) * (30 + Math.random() * 60),
    dirY: -(50 + Math.random() * 100),
    color: i % 3 === 0 ? "#FFD700" : i % 3 === 1 ? "#27ae60" : "#FFA500",
    glowColor: i % 3 === 0 ? "#FFD700" : "#27ae60",
  })), []);

  const tensionRainData = useMemo(() => Array.from({ length: 30 }).map(() => ({
    left: Math.random() * 100,
    size: 2 + Math.random() * 4,
    delay: Math.random() * 2,
    duration: 1.5 + Math.random() * 1.5,
    swayAmp: 10 + Math.random() * 20,
  })), []);

  const [isMobileState, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 1024 : false);
  const [isRotatedMobile, setIsRotatedMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 500;
    return touch && smallScreen;
  });

  useEffect(() => {
    const update = () => {
      setIsMobile(window.innerWidth < 1024);
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 500;
      setIsRotatedMobile(touch && smallScreen);
    };
    window.addEventListener("resize", update);
    const orientHandler = () => addTimeout(update, 200);
    window.addEventListener("orientationchange", orientHandler);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", orientHandler);
    };
  }, [addTimeout]);

  const spawnParticleBurst = useCallback((tileIndex: number) => {
    if (!gridRef.current) return;
    const gridRect = gridRef.current.getBoundingClientRect();
    const col = tileIndex % GRID_SIZE;
    const row = Math.floor(tileIndex / GRID_SIZE);
    const cellW = gridRect.width / GRID_SIZE;
    const cellH = gridRect.height / GRID_SIZE;
    const x = col * cellW + cellW / 2;
    const y = row * cellH + cellH / 2;
    const id = ++burstIdRef.current;
    const particles = Array.from({ length: 10 }).map(() => ({
      dx: (Math.random() - 0.5) * 120,
      dy: (Math.random() - 0.5) * 120,
      color: Math.random() > 0.5 ? "#FFD700" : "#27ae60",
      size: 3 + Math.random() * 5,
      delay: Math.random() * 0.1,
    }));
    setParticleBursts(prev => [...prev, { id, x, y, particles }]);
    addTimeout(() => {
      setParticleBursts(prev => prev.filter(b => b.id !== id));
    }, 800);
  }, [addTimeout]);

  const spawnShockwave = useCallback((tileIndex: number) => {
    if (!gridRef.current) return;
    const gridRect = gridRef.current.getBoundingClientRect();
    const col = tileIndex % GRID_SIZE;
    const row = Math.floor(tileIndex / GRID_SIZE);
    const cellW = gridRect.width / GRID_SIZE;
    const cellH = gridRect.height / GRID_SIZE;
    const x = col * cellW + cellW / 2;
    const y = row * cellH + cellH / 2;
    const id = ++burstIdRef.current;
    setShockwaves(prev => [...prev, { id, x, y }]);
    addTimeout(() => {
      setShockwaves(prev => prev.filter(s => s.id !== id));
    }, 700);
  }, [addTimeout]);

  const spawnGoldenRain = useCallback(() => {
    const count = 40 + Math.floor(Math.random() * 20);
    const particles = Array.from({ length: count }).map((_, i) => ({
      id: Date.now() + i,
      left: Math.random() * 100,
      size: 4 + Math.random() * 6,
      delay: Math.random() * 0.8,
      swayAmp: 15 + Math.random() * 30,
      duration: 2 + Math.random() * 1,
    }));
    setGoldenRainParticles(particles);
    addTimeout(() => setGoldenRainParticles([]), 3500);
  }, [addTimeout]);

  const startGame = useCallback(async () => {
    if (bet > balance || bet <= 0) return;
    const success = await useSlots.getState().syncBalance(bet, "Mines", "bet");
    if (!success) return;
    betLockedRef.current = bet;
    const mines = new Set<number>();
    while (mines.size < mineCount) {
      mines.add(Math.floor(Math.random() * TOTAL_TILES));
    }
    minePositionsRef.current = mines;
    setTiles(Array(TOTAL_TILES).fill(null).map((_, i) => ({
      revealed: false, isMine: mines.has(i), animating: false, flipping: false,
    })));
    setSafeRevealed(0);
    setCurrentMultiplier(1);
    setProfit(0);
    setGameActive(true);
    setGameOver(false);
    setRevealAll(false);
    setLastWin(0);
    setMultiplierKey(0);
    setShowNearMiss(false);
    setGoldenRainParticles([]);
    setParticleBursts([]);
    setShockwaves([]);
    playWhoosh();
  }, [bet, balance, mineCount, playWhoosh]);

  const handleTileClick = useCallback((index: number) => {
    if (!gameActive || gameOver || tiles[index].revealed || clickLockRef.current) return;
    clickLockRef.current = true;
    addTimeout(() => { clickLockRef.current = false; }, 250);

    const newTiles = [...tiles];
    newTiles[index] = { ...newTiles[index], revealed: true, flipping: true, animating: true };
    setTiles(newTiles);
    addTimeout(() => {
      setTiles(prev => { const t = [...prev]; t[index] = { ...t[index], animating: false, flipping: false }; return t; });
    }, 500);

    if (newTiles[index].isMine) {
      playImpact();
      addTimeout(() => playHit(), 150);
      spawnShockwave(index);
      setGameOver(true);
      setGameActive(false);
      setProfit(-betLockedRef.current);
      setLossDisplayAmount(betLockedRef.current);
      setShowLossOverlay(true);
      sessionStatsRef.current.losses++;
      sessionStatsRef.current.streak = 0;
      addTimeout(() => setShowLossOverlay(false), 2500);
      addTimeout(() => setRevealAll(true), 600);

      const nearMissThreshold = safeRevealed / (TOTAL_TILES - mineCount);
      if (nearMissThreshold >= 0.7) {
        setShowNearMiss(true);
        addTimeout(() => setShowNearMiss(false), 2000);
      }
    } else {
      playSuccess();
      const newSafe = safeRevealed + 1;
      playPegTick(newSafe, TOTAL_TILES - mineCount);
      setSafeRevealed(newSafe);
      const mult = getMultiplier(mineCount, newSafe);
      setCurrentMultiplier(mult);
      setMultiplierKey(prev => prev + 1);
      setProfit(betLockedRef.current * mult - betLockedRef.current);
      sessionStatsRef.current.totalGems++;
      spawnParticleBurst(index);
      const stCount = TOTAL_TILES - mineCount;
      if (newSafe >= stCount) {
        const winAmount = betLockedRef.current * mult;
        useSlots.getState().syncBalance(winAmount, "Mines", "win");
        useSlots.getState().addSessionWin(winAmount);
        useSlots.setState({ lastWin: winAmount });
        setLastWin(winAmount);
        setGameActive(false);
        setGameOver(true);
        setShowCashoutFlash(true);
        setWinDisplayAmount(winAmount);
        setShowWinOverlay(true);
        sessionStatsRef.current.wins++;
        sessionStatsRef.current.streak++;
        if (mult >= 5) { playBigWin(); playCoinExplosion(); } else { playWin(); }
        spawnGoldenRain();
        addTimeout(() => setShowCashoutFlash(false), 1500);
        addTimeout(() => setShowWinOverlay(false), 3000);
      }
    }
  }, [gameActive, gameOver, tiles, safeRevealed, mineCount, playHit, playSuccess, playImpact, playPegTick, playWin, playBigWin, playCoinExplosion, addTimeout, spawnParticleBurst, spawnShockwave, spawnGoldenRain]);

  const handleCashout = useCallback(async () => {
    if (!gameActive || safeRevealed === 0) return;
    const winAmount = betLockedRef.current * currentMultiplier;
    useSlots.getState().syncBalance(winAmount, "Mines", "win");
    useSlots.getState().addSessionWin(winAmount);
    useSlots.setState({ lastWin: winAmount });
    setLastWin(winAmount);
    setGameActive(false);
    setGameOver(true);
    setRevealAll(true);
    setProfit(winAmount - betLockedRef.current);
    sessionStatsRef.current.wins++;
    sessionStatsRef.current.streak++;
    if (currentMultiplier >= 5) { playBigWin(); playCoinExplosion(); } else { playWin(); }
    setShowCashoutFlash(true);
    setWinDisplayAmount(winAmount);
    setShowWinOverlay(true);
    spawnGoldenRain();
    addTimeout(() => setShowCashoutFlash(false), 1500);
    addTimeout(() => setShowWinOverlay(false), 3000);
  }, [gameActive, safeRevealed, currentMultiplier, playWin, playBigWin, playCoinExplosion, addTimeout, spawnGoldenRain]);

  const handleRandomPick = useCallback(() => {
    if (!gameActive || gameOver) return;
    const unrevealed = tiles.map((t, i) => (!t.revealed ? i : -1)).filter(i => i >= 0 && !minePositionsRef.current.has(i));
    if (unrevealed.length === 0) return;
    handleTileClick(unrevealed[Math.floor(Math.random() * unrevealed.length)]);
  }, [gameActive, gameOver, tiles, handleTileClick]);


  const handleMineCountChange = useCallback((newCount: number) => {
    setMineCount(newCount);
    playBetChange();
  }, [playBetChange]);

  const gemsCount = useMemo(() => TOTAL_TILES - mineCount - safeRevealed, [mineCount, safeRevealed]);
  const streak = sessionStatsRef.current.streak;
  const totalGems = sessionStatsRef.current.totalGems;

  const rm = isRotatedMobile;
  const mob = isMobileState && !isRotatedMobile;
  const betDisabled = bet > balance || bet <= 0;
  const cashoutDisabled = gameOver || safeRevealed === 0;

  const renderSoundToggle = (size: string) => (
    <button onClick={toggleMute} style={{
      background: "rgba(15,8,40,0.85)", border: "1px solid rgba(138,43,226,0.4)",
      backdropFilter: "blur(10px)",
      borderRadius: "50%", width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center",
      cursor: "pointer", fontSize: rm ? "12px" : "16px", color: "#FFD700", flexShrink: 0,
      boxShadow: "0 2px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.08)",
      transition: "all 0.2s ease",
    }}>
      {isMuted ? "🔇" : "🔊"}
    </button>
  );

  const renderTile = (tile: TileState, index: number) => {
    const isRevealed = tile.revealed || (revealAll && !tile.revealed);
    const showMine = isRevealed && tile.isMine;
    const showSafe = isRevealed && !tile.isMine && tile.revealed;
    const showUnrevealed = revealAll && !tile.revealed && !tile.isMine;
    const canClick = gameActive && !tile.revealed && !gameOver;
    const tensionPulse = gameActive && !gameOver && !tile.revealed && safeRevealed >= 3;
    const shimmer = gameActive && !gameOver && !tile.revealed;

    return (
      <div
        key={index}
        onClick={() => handleTileClick(index)}
        className={`mines-tile ${canClick ? "mines-tile-hoverable" : ""} ${tensionPulse ? "mines-tension-pulse" : ""} ${shimmer ? "mines-shimmer" : ""}`}
        style={{
          position: "relative",
          borderRadius: rm ? "5px" : mob ? "8px" : "12px",
          cursor: canClick ? "pointer" : "default",
          overflow: "visible",
          perspective: "600px",
          minWidth: rm ? "28px" : "44px",
          minHeight: rm ? "28px" : "44px",
        }}
      >
        <div className={`tile-flip-inner ${tile.flipping || isRevealed ? "tile-flipped" : ""}`}
          style={{
            position: "relative",
            width: "100%", height: "100%",
            transformStyle: "preserve-3d",
            transition: tile.flipping ? "transform 0.4s ease-in-out" : "none",
          }}
        >
          <div className="tile-flip-front" style={{
            position: "absolute", inset: 0,
            backfaceVisibility: "hidden",
            borderRadius: rm ? "5px" : mob ? "8px" : "12px",
            background: "linear-gradient(135deg, rgba(40,20,80,0.9) 0%, rgba(25,12,55,0.95) 50%, rgba(40,20,80,0.9) 100%)",
            border: "1px solid rgba(138,43,226,0.3)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.4), inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -1px 2px rgba(0,0,0,0.3)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <img src="/images/mines/closed.png" alt="" style={{
              position: "absolute", inset: "10%", width: "80%", height: "80%",
              objectFit: "contain",
              filter: "drop-shadow(0 0 4px rgba(138,43,226,0.25))",
            }} draggable={false} />
          </div>

          <div className="tile-flip-back" style={{
            position: "absolute", inset: 0,
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            borderRadius: rm ? "5px" : mob ? "8px" : "12px",
            background: showMine
              ? "linear-gradient(135deg, rgba(231,76,60,0.2) 0%, rgba(192,57,43,0.15) 100%)"
              : "linear-gradient(135deg, rgba(39,174,96,0.2) 0%, rgba(46,204,113,0.15) 100%)",
            border: `1px solid ${showMine ? "rgba(231,76,60,0.5)" : "rgba(46,204,113,0.5)"}`,
            boxShadow: showMine
              ? "0 0 15px rgba(231,76,60,0.4), inset 0 0 10px rgba(231,76,60,0.1)"
              : "0 0 15px rgba(39,174,96,0.3), inset 0 0 10px rgba(39,174,96,0.1)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <img
              src={showMine ? "/images/mines/mine.png" : "/images/mines/safe.png"}
              alt=""
              style={{
                position: "absolute", inset: "10%", width: "80%", height: "80%",
                objectFit: "contain",
                opacity: showUnrevealed ? 0.3 : 1,
                filter: showMine ? "drop-shadow(0 0 8px rgba(231,76,60,0.8))" : "drop-shadow(0 0 8px rgba(46,204,113,0.6))",
              }}
              draggable={false}
            />
            {showSafe && tile.animating && (
              <img src="/images/mines/sparkle.png" alt="" style={{ position: "absolute", inset: "-20%", width: "140%", height: "140%", objectFit: "contain", pointerEvents: "none", opacity: 0.7, animation: "sparkleAnim 0.6s ease-out forwards" }} />
            )}
            {showMine && tile.animating && (
              <img src="/images/mines/explosion.png" alt="" style={{ position: "absolute", inset: "-30%", width: "160%", height: "160%", objectFit: "contain", pointerEvents: "none", animation: "explosionAnim 0.8s ease-out forwards" }} />
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderStreakBadge = (fontSize: string) => {
    const s = sessionStatsRef.current;
    if (s.streak < 1) return null;
    const label = s.streak >= 5 ? "ON FIRE!" : s.streak >= 3 ? "HOT STREAK!" : null;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
        <span className={s.streak >= 3 ? "streak-badge" : ""} style={{
          fontSize, fontWeight: 800,
          color: s.streak >= 5 ? "#FF4500" : s.streak >= 3 ? "#FF8C00" : "#FFD700",
          textShadow: s.streak >= 3 ? `0 0 10px ${s.streak >= 5 ? "#FF4500" : "#FF8C00"}` : "none",
        }}>
          🔥 x{s.streak}
        </span>
        {label && <span className="streak-badge" style={{ fontSize: rm ? "7px" : "9px", fontWeight: 900, color: "#fff", background: s.streak >= 5 ? "linear-gradient(90deg,#FF4500,#FFD700)" : "linear-gradient(90deg,#FF8C00,#FFD700)", padding: "1px 5px", borderRadius: "8px" }}>{label}</span>}
      </div>
    );
  };

  const renderGemCounter = (fontSize: string) => (
    <div style={{
      display: "flex", alignItems: "center", gap: "4px",
      background: "rgba(0,206,209,0.08)", border: "1px solid rgba(0,206,209,0.2)",
      borderRadius: "14px", padding: rm ? "2px 6px" : "3px 8px",
    }}>
      <span style={{ fontSize }}>💎</span>
      <span key={totalGems} className="gem-count-anim" style={{ color: "#00CED1", fontWeight: 800, fontSize }}>{totalGems}</span>
    </div>
  );

  const renderBgEffects = () => (
    <div style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none", overflow: "hidden" }}>
      {bgRays.map((ray, i) => (
        <div key={`ray-${i}`} style={{
          position: "absolute", top: "50%", left: "50%",
          width: `${ray.width}px`, height: "300%",
          background: `linear-gradient(180deg, transparent 0%, rgba(255,215,0,${ray.opacity}) 40%, rgba(138,43,226,${ray.opacity * 0.6}) 60%, transparent 100%)`,
          transformOrigin: "center top",
          transform: `translate(-50%, -50%) rotate(${ray.angle}deg)`,
          animation: `bgRay-${i} ${ray.duration}s linear ${ray.delay}s infinite`,
          filter: "blur(30px)",
        }} />
      ))}
      {bgParticles.map((p, i) => (
        <div key={`bp-${i}`} style={{
          position: "absolute", left: `${p.left}%`, bottom: `-${p.size}px`,
          width: `${p.size}px`, height: `${p.size}px`, borderRadius: "50%",
          background: `radial-gradient(circle, ${p.color} 0%, transparent 70%)`,
          boxShadow: `0 0 ${p.size * 3}px ${p.color}, 0 0 ${p.size * 6}px ${p.color}40`,
          animation: `bgFloat-${i} ${p.duration}s ease-in-out ${p.delay}s infinite`,
          filter: `blur(${p.blur}px)`,
        }} />
      ))}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 20% 30%, rgba(138,43,226,0.15) 0%, transparent 55%)", animation: "bgPulseA 6s ease-in-out infinite" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 80% 70%, rgba(255,215,0,0.12) 0%, transparent 55%)", animation: "bgPulseB 8s ease-in-out 2s infinite" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 100%, rgba(0,206,209,0.1) 0%, transparent 50%)", animation: "bgPulseA 10s ease-in-out 4s infinite" }} />
      <div style={{ position: "absolute", bottom: 0, left: "10%", right: "10%", height: "40%", background: "linear-gradient(0deg, rgba(255,215,0,0.04) 0%, transparent 100%)", animation: "bgPulseB 5s ease-in-out infinite" }} />

      {gameActive && safeRevealed >= 8 && !gameOver && (
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.4) 100%)", pointerEvents: "none", animation: "vignetteIn 1s ease-out forwards" }} />
      )}
    </div>
  );

  const renderGridOverlays = () => (
    <>
      {particleBursts.map(burst => (
        <div key={burst.id} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 20 }}>
          {burst.particles.map((p, i) => (
            <div key={i} style={{
              position: "absolute",
              left: burst.x, top: burst.y,
              width: p.size, height: p.size,
              borderRadius: "50%",
              background: p.color,
              boxShadow: `0 0 6px ${p.color}`,
              animation: `particleBurstAnim 0.7s ease-out ${p.delay}s forwards`,
              "--dx": `${p.dx}px`, "--dy": `${p.dy}px`,
            } as React.CSSProperties} />
          ))}
        </div>
      ))}
      {shockwaves.map(sw => (
        <div key={sw.id} style={{
          position: "absolute",
          left: sw.x, top: sw.y,
          width: 40, height: 40,
          marginLeft: -20, marginTop: -20,
          borderRadius: "50%",
          border: "3px solid rgba(231,76,60,0.8)",
          boxShadow: "0 0 20px rgba(231,76,60,0.5), inset 0 0 10px rgba(231,76,60,0.3)",
          animation: "shockwave 0.6s ease-out forwards",
          pointerEvents: "none",
          zIndex: 25,
        }} />
      ))}
      {tensionRainActive && tensionRainData.map((p, i) => (
        <div key={`tr-${i}`} style={{
          position: "absolute",
          left: `${p.left}%`, top: -10,
          width: p.size, height: p.size,
          borderRadius: "50%",
          background: "#FFD700",
          opacity: 0.6,
          animation: `tensionRain ${p.duration}s linear ${p.delay}s infinite`,
          "--sway": `${p.swayAmp}px`,
          pointerEvents: "none",
          zIndex: 15,
        } as React.CSSProperties} />
      ))}
    </>
  );

  const renderOverlays = () => (
    <>
      {showWinOverlay && (
        <div style={{ position: "absolute", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", animation: "winOverlayIn 0.5s ease-out forwards" }}>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,215,0,0.15) 0%, rgba(39,174,96,0.2) 30%, rgba(0,0,0,0.5) 70%)" }} />
          <div style={{ position: "relative", textAlign: "center", animation: "winTextPop 0.6s ease-out forwards" }}>
            <div style={{
              fontSize: rm ? "26px" : mob ? "40px" : "60px", fontWeight: 900,
              background: "linear-gradient(135deg, #FFD700, #27ae60, #FFD700)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              letterSpacing: "4px",
              filter: "drop-shadow(0 0 40px rgba(39,174,96,0.7))",
            }}>YOU WIN!</div>
            <div style={{
              fontSize: rm ? "20px" : mob ? "30px" : "44px", fontWeight: 800,
              color: "#FFD700", marginTop: "8px",
              filter: "drop-shadow(0 0 25px rgba(255,215,0,0.6))",
              textShadow: "0 0 30px rgba(255,215,0,0.5), 0 0 60px rgba(255,215,0,0.2)",
              animation: "winAmountCount 1s ease-out forwards",
            }}>+{winDisplayAmount.toFixed(2)}</div>
            <div style={{ fontSize: rm ? "9px" : mob ? "12px" : "16px", color: "rgba(255,255,255,0.6)", marginTop: "6px", letterSpacing: "2px", fontWeight: 600 }}>CREDITED TO BALANCE</div>
          </div>
          {particleData.map((p, i) => (
            <div key={i} style={{ position: "absolute", width: rm ? "3px" : "6px", height: rm ? "3px" : "6px", borderRadius: "50%", background: p.color, left: `${p.left}%`, top: `${p.top}%`, animation: `winParticle-${i} ${p.duration}s ease-out ${p.delay}s forwards`, boxShadow: `0 0 8px ${p.glowColor}` }} />
          ))}
        </div>
      )}
      {showLossOverlay && (
        <div style={{ position: "absolute", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", animation: "lossOverlayIn 0.3s ease-out forwards" }}>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(231,76,60,0.35) 0%, rgba(120,30,20,0.2) 40%, rgba(0,0,0,0.6) 70%)", animation: "lossRedFlash 0.6s ease-out" }} />
          <div style={{ position: "relative", textAlign: "center", animation: "lossShake 0.5s ease-out" }}>
            <div style={{
              fontSize: rm ? "24px" : mob ? "36px" : "56px", fontWeight: 900,
              color: "#e74c3c", letterSpacing: "3px",
              filter: "drop-shadow(0 0 30px rgba(231,76,60,0.8))",
              textShadow: "0 0 30px rgba(231,76,60,0.5), 0 2px 0 rgba(0,0,0,0.3)",
            }}>MINE HIT!</div>
            <div style={{
              fontSize: rm ? "18px" : mob ? "26px" : "38px", fontWeight: 800,
              color: "#ff6b6b", marginTop: "8px",
              filter: "drop-shadow(0 0 20px rgba(231,76,60,0.5))",
              textShadow: "0 0 20px rgba(231,76,60,0.4)",
            }}>-{lossDisplayAmount.toFixed(2)}</div>
            <div style={{ fontSize: rm ? "9px" : mob ? "12px" : "16px", color: "rgba(255,255,255,0.5)", marginTop: "6px", letterSpacing: "2px", fontWeight: 600 }}>BETTER LUCK NEXT TIME</div>
          </div>
        </div>
      )}
      {showNearMiss && (
        <div style={{ position: "absolute", inset: 0, zIndex: 65, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <div className="near-miss-text" style={{
            fontSize: rm ? "28px" : mob ? "40px" : "64px", fontWeight: 900,
            color: "#FF4500",
            textShadow: "0 0 40px rgba(255,69,0,0.8), 0 0 80px rgba(255,69,0,0.4), 3px 3px 0 rgba(0,0,0,0.5), -2px -2px 0 rgba(255,200,0,0.3)",
            letterSpacing: "4px",
          }}>SO CLOSE!</div>
        </div>
      )}
      {goldenRainParticles.length > 0 && (
        <div style={{ position: "absolute", inset: 0, zIndex: 55, pointerEvents: "none", overflow: "hidden" }}>
          {goldenRainParticles.map(p => (
            <div key={p.id} style={{
              position: "absolute",
              left: `${p.left}%`, top: -10,
              width: p.size, height: p.size,
              borderRadius: "50%",
              background: `radial-gradient(circle, #FFD700, #FF8C00)`,
              boxShadow: "0 0 6px #FFD700",
              animation: `goldenRain ${p.duration}s ease-in ${p.delay}s forwards`,
              "--sway": `${p.swayAmp}px`,
            } as React.CSSProperties} />
          ))}
        </div>
      )}
    </>
  );

  const renderMultiplier = (fontSize: string) => (
    <div key={multiplierKey} className="multiplier-bounce" style={{
      color: "#FFD700", fontWeight: 800, fontSize,
      textShadow: currentMultiplier > 2 ? "0 0 20px rgba(255,215,0,0.7), 0 0 40px rgba(255,215,0,0.3)" : "0 0 8px rgba(255,215,0,0.3)",
    }}>
      {currentMultiplier.toFixed(2)}×
    </div>
  );

  const renderCashoutButton = (padding: string, fontSize: string) => {
    const isUrgent = currentMultiplier >= 3 && !cashoutDisabled;
    return (
      <button onClick={handleCashout} disabled={cashoutDisabled}
        className={isUrgent ? "cashout-urgent" : ""}
        style={{
          flex: 2, padding,
          background: cashoutDisabled ? "rgba(100,100,100,0.15)" : "linear-gradient(180deg, #2ecc71 0%, #27ae60 40%, #1e8449 100%)",
          border: "none", borderRadius: rm ? "10px" : "14px",
          color: cashoutDisabled ? "rgba(255,255,255,0.3)" : "#fff",
          fontSize, fontWeight: 800, cursor: cashoutDisabled ? "not-allowed" : "pointer",
          letterSpacing: "1px",
          boxShadow: cashoutDisabled ? "none" : "0 6px 20px rgba(39,174,96,0.35), inset 0 2px 0 rgba(255,255,255,0.2)",
          position: "relative", overflow: "hidden",
          transition: "all 0.2s ease",
          minHeight: rm ? "40px" : mob ? "50px" : "52px",
        }}>
        {cashoutFlashText && isUrgent && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: rm ? "8px" : "10px", fontWeight: 900, color: "#FFD700", animation: "cashoutFlashText 1.2s ease-in-out", letterSpacing: "1px" }}>TAKE THE MONEY!</div>}
        <span style={{ opacity: cashoutFlashText && isUrgent ? 0 : 1, transition: "opacity 0.2s" }}>
          CASHOUT {safeRevealed > 0 && !gameOver ? `$${(betLockedRef.current * currentMultiplier).toFixed(2)}` : ""}
        </span>
      </button>
    );
  };

  const renderControls = (compact: boolean) => {
    const sz = compact
      ? { label: "9px", input: "13px", btn: "11px", pad: "5px 7px", gap: "4px" }
      : { label: mob ? "11px" : "12px", input: mob ? "15px" : "14px", btn: mob ? "13px" : "12px", pad: mob ? "8px 10px" : "8px 10px", gap: mob ? "6px" : "6px" };
    return (
      <div style={{
        background: "linear-gradient(180deg, rgba(20,12,50,0.85) 0%, rgba(12,6,35,0.9) 100%)",
        backdropFilter: "blur(20px) saturate(180%)",
        WebkitBackdropFilter: "blur(20px) saturate(180%)",
        border: "1px solid rgba(138,43,226,0.25)",
        borderRadius: compact ? "10px" : mob ? "14px" : "16px",
        padding: compact ? "6px 7px" : mob ? "12px 14px" : "18px",
        display: "flex", flexDirection: "column", gap: compact ? "5px" : mob ? "10px" : "12px",
        boxShadow: "0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)",
        width: compact ? undefined : mob ? "100%" : "300px",
        maxWidth: compact ? undefined : mob ? "440px" : "300px",
        flex: compact ? 1 : undefined, minHeight: compact ? 0 : undefined,
        justifyContent: compact ? "space-between" : undefined, flexShrink: 0, overflow: compact ? "hidden" : undefined,
      }}>
        <div style={{ display: "flex", gap: sz.gap, alignItems: "stretch" }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "3px" }}>
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: sz.label, fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "1px" }}>Bet Amount</label>
            <div style={{ display: "flex", gap: sz.gap, flex: 1, alignItems: "center" }}>
              <button onClick={() => { decreaseBet(); playBetChange(); }} disabled={gameActive}
                style={{
                  background: "rgba(138,43,226,0.15)", border: "1px solid rgba(138,43,226,0.3)",
                  borderRadius: compact ? "7px" : "10px", color: "#FFD700",
                  padding: `3px ${compact ? "7px" : "10px"}`, cursor: gameActive ? "not-allowed" : "pointer",
                  fontSize: sz.btn, fontWeight: 700, opacity: gameActive ? 0.4 : 1, minWidth: "32px",
                  transition: "all 0.2s ease",
                  height: compact ? undefined : mob ? "44px" : undefined,
                }}>−</button>
              <div style={{
                flex: 1, background: "rgba(0,0,0,0.4)", border: "1px solid rgba(138,43,226,0.2)",
                borderRadius: compact ? "7px" : "10px", padding: sz.pad, color: "#FFD700",
                fontSize: sz.input, fontWeight: 700, textAlign: "center",
                height: compact ? undefined : mob ? "44px" : undefined,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>${bet.toFixed(2)}</div>
              <button onClick={() => { increaseBet(); playBetChange(); }} disabled={gameActive}
                style={{
                  background: "rgba(138,43,226,0.15)", border: "1px solid rgba(138,43,226,0.3)",
                  borderRadius: compact ? "7px" : "10px", color: "#FFD700",
                  padding: `3px ${compact ? "7px" : "10px"}`, cursor: gameActive ? "not-allowed" : "pointer",
                  fontSize: sz.btn, fontWeight: 700, opacity: gameActive ? 0.4 : 1, minWidth: "32px",
                  transition: "all 0.2s ease",
                  height: compact ? undefined : mob ? "44px" : undefined,
                }}>+</button>
            </div>
          </div>
          <div style={{ width: compact ? "58px" : mob ? "80px" : "80px", display: "flex", flexDirection: "column", gap: "3px" }}>
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: sz.label, fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "1px" }}>Mines</label>
            <select value={mineCount} onChange={e => handleMineCountChange(Number(e.target.value))} disabled={gameActive}
              style={{
                width: "100%", background: "rgba(0,0,0,0.4)", border: "1px solid rgba(138,43,226,0.2)",
                borderRadius: compact ? "7px" : "10px", padding: sz.pad, color: "#FFD700",
                fontSize: sz.input, fontWeight: 700, outline: "none",
                cursor: gameActive ? "not-allowed" : "pointer", flex: 1,
                transition: "border-color 0.2s ease",
                height: compact ? undefined : mob ? "44px" : undefined,
              }}>
              {MINE_OPTIONS.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {gameActive && (
          <div style={{ display: "flex", gap: sz.gap, alignItems: "stretch" }}>
            <div style={{
              flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: compact ? "6px 8px" : "10px 12px",
              background: profit > 0 ? "rgba(39,174,96,0.08)" : profit < 0 ? "rgba(231,76,60,0.08)" : "rgba(255,255,255,0.03)",
              backdropFilter: "blur(8px)",
              borderRadius: compact ? "8px" : "12px",
              border: `1px solid ${profit > 0 ? "rgba(39,174,96,0.3)" : profit < 0 ? "rgba(231,76,60,0.3)" : "rgba(255,255,255,0.08)"}`,
            }}>
              <div>
                <div style={{ color: "rgba(255,255,255,0.6)", fontSize: compact ? "8px" : "9px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>Multiplier</div>
                {renderMultiplier(compact ? "15px" : mob ? "16px" : "20px")}
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ color: "rgba(255,255,255,0.6)", fontSize: compact ? "8px" : "9px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>Profit</div>
                <div style={{
                  color: profit > 0 ? "#2ecc71" : profit < 0 ? "#e74c3c" : "#FFD700",
                  fontWeight: 800, fontSize: compact ? "14px" : mob ? "15px" : "18px",
                  textShadow: profit > 0 ? "0 0 10px rgba(46,204,113,0.4)" : profit < 0 ? "0 0 10px rgba(231,76,60,0.4)" : "none",
                }}>
                  {profit > 0 ? "+" : ""}{profit.toFixed(2)}
                </div>
              </div>
            </div>
            <div style={{
              padding: compact ? "6px 8px" : "10px 12px",
              background: "rgba(255,215,0,0.04)",
              backdropFilter: "blur(8px)",
              borderRadius: compact ? "8px" : "12px",
              border: "1px solid rgba(255,215,0,0.12)",
              textAlign: "center",
              display: "flex", flexDirection: "column", justifyContent: "center",
            }}>
              <div style={{ color: "rgba(255,255,255,0.6)", fontSize: compact ? "8px" : "9px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.5px" }}>Gems</div>
              <div style={{ color: "#FFD700", fontWeight: 800, fontSize: compact ? "14px" : "15px" }}>{gemsCount}</div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: sz.gap }}>
          {!gameActive ? (
            <button onClick={startGame} disabled={betDisabled} style={{
              flex: 1, padding: compact ? "10px" : mob ? "14px" : "14px",
              background: betDisabled ? "rgba(100,100,100,0.2)" : "linear-gradient(180deg, #FFD700 0%, #F5A623 40%, #FF8C00 100%)",
              border: "none", borderRadius: compact ? "10px" : "14px",
              color: betDisabled ? "rgba(255,255,255,0.3)" : "#000",
              fontSize: compact ? "14px" : mob ? "15px" : "16px", fontWeight: 900,
              cursor: betDisabled ? "not-allowed" : "pointer",
              letterSpacing: "3px",
              boxShadow: betDisabled ? "none" : "0 6px 20px rgba(255,215,0,0.35), inset 0 2px 0 rgba(255,255,255,0.3), inset 0 -2px 0 rgba(0,0,0,0.15)",
              minHeight: compact ? "40px" : mob ? "48px" : "52px",
              transition: "all 0.2s ease",
            }}>BET</button>
          ) : (
            <>
              <button onClick={handleRandomPick} disabled={gameOver} style={{
                flex: 1, padding: compact ? "8px" : mob ? "12px" : "12px",
                background: gameOver ? "rgba(100,100,100,0.1)" : "rgba(138,43,226,0.2)",
                border: "1px solid rgba(138,43,226,0.4)", borderRadius: compact ? "10px" : "14px",
                color: gameOver ? "rgba(255,255,255,0.3)" : "#fff",
                fontSize: compact ? "11px" : mob ? "14px" : "14px", fontWeight: 700,
                cursor: gameOver ? "not-allowed" : "pointer",
                minHeight: compact ? "40px" : mob ? "50px" : "52px",
                transition: "all 0.2s ease",
                backdropFilter: "blur(8px)",
              }}>🎲 Random</button>
              {renderCashoutButton(compact ? "8px" : mob ? "12px" : "12px", compact ? "12px" : mob ? "14px" : "15px")}
            </>
          )}
        </div>
      </div>
    );
  };

  const renderTopBar = (compact: boolean) => {
    const pad = compact ? "3px 5px" : mob ? "8px 12px" : "10px 16px";
    const fs = compact ? "10px" : mob ? "13px" : "14px";
    const bfs = compact ? "12px" : mob ? "15px" : "18px";
    return (
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: pad,
        background: compact ? "transparent" : "linear-gradient(180deg, rgba(5,2,15,0.9) 0%, rgba(5,2,15,0.6) 100%)",
        backdropFilter: compact ? undefined : "blur(20px)",
        WebkitBackdropFilter: compact ? undefined : "blur(20px)",
        borderBottom: compact ? "none" : "1px solid rgba(138,43,226,0.2)",
        flexShrink: 0, position: "relative", zIndex: 50,
        gap: "6px", flexWrap: "wrap",
      }}>
        <button onClick={onBack} style={{
          background: "rgba(15,8,40,0.85)", border: "1px solid rgba(138,43,226,0.3)",
          backdropFilter: "blur(10px)",
          borderRadius: compact ? "14px" : "20px", padding: compact ? "3px 10px" : mob ? "6px 14px" : "6px 16px",
          color: "#fff", cursor: "pointer", fontSize: fs, display: "flex", alignItems: "center", gap: compact ? "3px" : "5px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)",
          transition: "all 0.2s ease",
        }}>
          <span>←</span>{!compact && <span style={{ fontSize: "11px", fontWeight: 600 }}>Lobby</span>}
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: compact ? "5px" : "8px" }}>
          <div style={{
            background: "linear-gradient(135deg, rgba(20,12,50,0.9), rgba(30,16,65,0.9))",
            border: "1px solid rgba(255,215,0,0.5)", borderRadius: "30px",
            padding: compact ? "3px 10px" : mob ? "6px 14px" : "8px 20px",
            display: "flex", alignItems: "center", gap: compact ? "5px" : "8px",
            boxShadow: "0 4px 16px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,215,0,0.1)",
            backdropFilter: "blur(12px)",
          }}>
            <span style={{ fontSize: compact ? "11px" : mob ? "14px" : "16px" }}>💰</span>
            <span style={{ color: "#ffd700", fontSize: bfs, fontWeight: 800, textShadow: "0 0 12px rgba(255,215,0,0.5)" }}>${balance.toFixed(2)}</span>
            <span style={{ width: "1px", height: compact ? "14px" : "18px", background: "rgba(255,255,255,0.2)", margin: "0 2px" }}></span>
            <span style={{ fontSize: compact ? "11px" : mob ? "14px" : "16px" }}>🏆</span>
            <span style={{ color: "#2ecc71", fontSize: bfs, fontWeight: 800, textShadow: "0 0 12px rgba(46,204,113,0.5)" }}>${totalWin.toFixed(2)}</span>
          </div>
          {renderSoundToggle(compact ? "26px" : mob ? "34px" : "36px")}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: compact ? "5px" : "8px" }}>
          {renderGemCounter(compact ? "10px" : "12px")}
          {renderStreakBadge(compact ? "9px" : "11px")}
          {(storeLastWin || 0) > 0 && (
            <div style={{
              background: "rgba(39,174,96,0.15)", border: "1px solid rgba(39,174,96,0.4)",
              borderRadius: compact ? "14px" : "20px", padding: compact ? "2px 8px" : mob ? "4px 12px" : "5px 14px",
              display: "flex", alignItems: "center", gap: "4px",
              backdropFilter: "blur(8px)",
            }}>
              <span style={{ color: "#2ecc71", fontWeight: 700, fontSize: compact ? "10px" : mob ? "13px" : "14px", textShadow: "0 0 8px rgba(46,204,113,0.4)" }}>+{(storeLastWin || 0).toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderGrid = (compact: boolean) => (
    <div ref={gridRef} className={`${isHeartbeat ? "heartbeat-border" : ""}`} style={{
      width: compact ? undefined : mob ? "min(90vw, calc(90vh - 200px))" : "520px",
      height: compact ? "100%" : undefined,
      aspectRatio: "1",
      maxWidth: compact ? "100%" : mob ? "520px" : "520px",
      maxHeight: compact ? undefined : mob ? "520px" : "520px",
      display: "grid",
      gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
      gridTemplateRows: compact ? `repeat(${GRID_SIZE}, 1fr)` : undefined,
      gap: compact ? "4px" : mob ? "6px" : "10px",
      padding: compact ? "5px" : mob ? "8px" : "14px",
      background: "linear-gradient(145deg, rgba(8,4,25,0.6) 0%, rgba(15,8,40,0.5) 100%)",
      backdropFilter: "blur(10px)",
      WebkitBackdropFilter: "blur(10px)",
      borderRadius: compact ? "10px" : mob ? "14px" : "20px",
      border: "none",
      boxShadow: `0 0 0 1px rgba(138,43,226,0.3), 0 0 0 3px rgba(138,43,226,0.1), 0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06), 0 0 20px ${gridGlowColor}, 0 0 40px ${gridGlowColor}40`,
      flexShrink: 0,
      position: "relative",
      transition: "box-shadow 0.5s ease",
      animation: safeRevealed >= 7 && gameActive && !gameOver ? "gridGlow 2s ease-in-out infinite" : undefined,
      contain: "layout style paint",
    }}>
      {tiles.map((tile, i) => renderTile(tile, i))}
      {renderGridOverlays()}
    </div>
  );

  const renderStyles = () => (
    <style>{`
      @keyframes sparkleAnim { 0% { transform: scale(0.3) rotate(0deg); opacity: 0; } 50% { transform: scale(1.2) rotate(180deg); opacity: 0.8; } 100% { transform: scale(0.8) rotate(360deg); opacity: 0; } }
      @keyframes explosionAnim { 0% { transform: scale(0.2); opacity: 0; } 30% { transform: scale(1.3); opacity: 1; } 100% { transform: scale(1.5); opacity: 0; } }
      @keyframes cashoutFlash { 0% { opacity: 0.8; } 100% { opacity: 0; } }
      @keyframes winOverlayIn { 0% { opacity: 0; } 100% { opacity: 1; } }
      @keyframes winTextPop { 0% { transform: scale(0.3); opacity: 0; } 60% { transform: scale(1.15); } 100% { transform: scale(1); opacity: 1; } }
      @keyframes winAmountCount { 0% { transform: translateY(20px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
      ${particleData.map((p, i) => `@keyframes winParticle-${i} { 0% { transform: translate(0, 0) scale(1); opacity: 1; } 100% { transform: translate(${p.dirX}px, ${p.dirY}px) scale(0); opacity: 0; } }`).join('\n')}
      @keyframes lossOverlayIn { 0% { opacity: 0; } 100% { opacity: 1; } }
      @keyframes lossRedFlash { 0% { background: radial-gradient(circle, rgba(231,76,60,0.6) 0%, rgba(0,0,0,0.7) 70%); } 50% { background: radial-gradient(circle, rgba(231,76,60,0.15) 0%, rgba(0,0,0,0.3) 70%); } 100% { background: radial-gradient(circle, rgba(231,76,60,0.3) 0%, rgba(0,0,0,0.5) 70%); } }
      @keyframes lossShake { 0%, 100% { transform: translateX(0); } 10% { transform: translateX(-8px); } 20% { transform: translateX(8px); } 30% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 50% { transform: translateX(-4px); } 60% { transform: translateX(4px); } 70% { transform: translateX(-2px); } 80% { transform: translateX(2px); } }
      ${bgRays.map((r, i) => `@keyframes bgRay-${i} { 0% { transform: translate(-50%, -50%) rotate(${r.angle}deg); opacity: 0.5; } 50% { opacity: 1; } 100% { transform: translate(-50%, -50%) rotate(${r.angle + 360}deg); opacity: 0.5; } }`).join('\n')}
      @keyframes bgPulseA { 0%, 100% { opacity: 0.4; transform: scale(1); } 50% { opacity: 1; transform: scale(1.15); } }
      @keyframes bgPulseB { 0%, 100% { opacity: 0.3; transform: scale(1.1); } 50% { opacity: 1; transform: scale(0.95); } }
      ${bgParticles.map((p, i) => `@keyframes bgFloat-${i} { 0% { transform: translate(0, 0) scale(0); opacity: 0; } 10% { transform: translate(${p.driftX * 0.1}px, -${p.startY * 0.1}px) scale(1); opacity: ${p.opacity}; } 50% { transform: translate(${p.driftX * 0.5}px, -${p.startY * 0.5}px) scale(1.2); opacity: ${p.opacity * 0.8}; } 80% { transform: translate(${p.driftX * 0.8}px, -${p.startY * 0.85}px) scale(0.8); opacity: ${p.opacity * 0.4}; } 100% { transform: translate(${p.driftX}px, -${p.startY}px) scale(0.3); opacity: 0; } }`).join('\n')}

      .tile-flip-inner { transform: rotateY(0deg); }
      .tile-flipped .tile-flip-inner, .tile-flipped { transform: rotateY(180deg); }

      .mines-tile-hoverable:hover {
        transform: scale(1.06) !important;
        z-index: 5;
      }
      .mines-tile-hoverable:hover .tile-flip-front {
        border-color: rgba(138,43,226,0.6) !important;
        box-shadow: 0 0 18px rgba(138,43,226,0.35), 0 0 35px rgba(138,43,226,0.15), 0 4px 12px rgba(0,0,0,0.4), inset 0 1px 2px rgba(255,255,255,0.15) !important;
      }
      .mines-tile-hoverable:active {
        transform: scale(0.96) !important;
      }
      .mines-tile {
        transition: transform 0.15s ease;
        will-change: transform;
      }
      .tile-flip-inner {
        will-change: transform;
      }

      @keyframes shimmerTile {
        0%, 100% { background-position: -200% center; }
        50% { background-position: 200% center; }
      }
      .mines-shimmer .tile-flip-front::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: linear-gradient(90deg, transparent 0%, rgba(138,43,226,0.06) 40%, rgba(255,215,0,0.1) 50%, rgba(138,43,226,0.06) 60%, transparent 100%);
        background-size: 200% 100%;
        animation: shimmerTile 3s ease-in-out infinite;
        pointer-events: none;
      }

      @keyframes tensionPulse {
        0%, 100% { box-shadow: 0 4px 12px rgba(0,0,0,0.4), inset 0 1px 2px rgba(255,255,255,0.1); }
        50% { box-shadow: 0 4px 12px rgba(0,0,0,0.4), inset 0 1px 2px rgba(255,255,255,0.1), 0 0 12px rgba(138,43,226,0.25); }
      }
      .mines-tension-pulse .tile-flip-front {
        animation: tensionPulse 1.5s ease-in-out infinite;
      }

      @keyframes tileRevealPulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.08); }
        100% { transform: scale(1); }
      }

      @keyframes shockwave {
        0% { transform: scale(0); opacity: 1; }
        100% { transform: scale(8); opacity: 0; }
      }

      @keyframes goldenRain {
        0% { transform: translateY(0) translateX(0); opacity: 1; }
        25% { transform: translateY(25vh) translateX(var(--sway)); opacity: 0.9; }
        50% { transform: translateY(50vh) translateX(calc(var(--sway) * -0.5)); opacity: 0.7; }
        75% { transform: translateY(75vh) translateX(var(--sway)); opacity: 0.4; }
        100% { transform: translateY(105vh) translateX(0); opacity: 0; }
      }

      @keyframes tensionRain {
        0% { transform: translateY(0) translateX(0); opacity: 0.6; }
        25% { transform: translateY(25%) translateX(var(--sway)); }
        50% { transform: translateY(50%) translateX(calc(var(--sway) * -1)); }
        75% { transform: translateY(75%) translateX(var(--sway)); }
        100% { transform: translateY(110%) translateX(0); opacity: 0; }
      }

      @keyframes multiplierBounce {
        0% { transform: scale(1); }
        30% { transform: scale(1.3); color: #FFD700; text-shadow: 0 0 20px rgba(255,215,0,0.8); }
        60% { transform: scale(0.95); }
        100% { transform: scale(1); }
      }
      .multiplier-bounce {
        animation: multiplierBounce 0.5s ease-out;
      }

      @keyframes heartbeat {
        0%, 100% { box-shadow: 0 0 0 1px rgba(138,43,226,0.3), 0 0 0 3px rgba(138,43,226,0.1), 0 8px 40px rgba(0,0,0,0.5), 0 0 20px rgba(255,100,0,0.2); }
        14% { box-shadow: 0 0 0 1px rgba(255,50,0,0.5), 0 0 0 3px rgba(255,50,0,0.2), 0 8px 40px rgba(0,0,0,0.5), 0 0 30px rgba(255,50,0,0.5); }
        28% { box-shadow: 0 0 0 1px rgba(138,43,226,0.3), 0 0 0 3px rgba(138,43,226,0.1), 0 8px 40px rgba(0,0,0,0.5), 0 0 20px rgba(255,100,0,0.2); }
        42% { box-shadow: 0 0 0 1px rgba(255,50,0,0.4), 0 0 0 3px rgba(255,50,0,0.15), 0 8px 40px rgba(0,0,0,0.5), 0 0 25px rgba(255,50,0,0.4); }
        56% { box-shadow: 0 0 0 1px rgba(138,43,226,0.3), 0 0 0 3px rgba(138,43,226,0.1), 0 8px 40px rgba(0,0,0,0.5), 0 0 20px rgba(255,100,0,0.2); }
      }
      .heartbeat-border {
        animation: heartbeat 1.2s ease-in-out infinite !important;
      }

      @keyframes gemCountUp {
        0% { transform: translateY(5px); opacity: 0.5; }
        50% { transform: translateY(-3px); opacity: 1; }
        100% { transform: translateY(0); opacity: 1; }
      }
      .gem-count-anim {
        animation: gemCountUp 0.3s ease-out;
      }

      @keyframes cashoutUrgent {
        0%, 100% { box-shadow: 0 6px 20px rgba(39,174,96,0.35), inset 0 2px 0 rgba(255,255,255,0.2); }
        50% { box-shadow: 0 6px 30px rgba(39,174,96,0.6), 0 0 35px rgba(39,174,96,0.3), inset 0 2px 0 rgba(255,255,255,0.2); transform: scale(1.02); }
      }
      .cashout-urgent {
        animation: cashoutUrgent 1s ease-in-out infinite;
      }

      @keyframes cashoutFlashText {
        0% { opacity: 0; }
        20% { opacity: 1; }
        80% { opacity: 1; }
        100% { opacity: 0; }
      }

      @keyframes particleBurstAnim {
        0% { transform: translate(0, 0) scale(1); opacity: 1; }
        100% { transform: translate(var(--dx), var(--dy)) scale(0); opacity: 0; }
      }

      @keyframes nearMissFlash {
        0%, 100% { opacity: 0.6; transform: scale(0.95); }
        50% { opacity: 1; transform: scale(1.05); text-shadow: 0 0 60px rgba(255,69,0,1), 0 0 120px rgba(255,69,0,0.6), 3px 3px 0 rgba(0,0,0,0.5); }
      }
      .near-miss-text {
        animation: nearMissFlash 0.5s ease-in-out infinite;
      }

      @keyframes streakPulse {
        0%, 100% { opacity: 0.8; }
        50% { opacity: 1; transform: scale(1.05); }
      }
      .streak-badge {
        animation: streakPulse 1.5s ease-in-out infinite;
      }

      @keyframes gridGlow {
        0%, 100% { box-shadow: 0 0 0 1px rgba(138,43,226,0.3), 0 0 0 3px rgba(138,43,226,0.1), 0 8px 40px rgba(0,0,0,0.5), 0 0 20px rgba(255,100,0,0.4); }
        50% { box-shadow: 0 0 0 1px rgba(255,100,0,0.4), 0 0 0 3px rgba(255,100,0,0.15), 0 8px 40px rgba(0,0,0,0.5), 0 0 40px rgba(255,100,0,0.7), 0 0 60px rgba(255,50,0,0.3); }
      }

      @keyframes vignetteIn {
        0% { opacity: 0; }
        100% { opacity: 1; }
      }

      @keyframes tileHoverGlow {
        0%, 100% { box-shadow: 0 0 10px rgba(138,43,226,0.2); }
        50% { box-shadow: 0 0 20px rgba(138,43,226,0.4); }
      }

      button:not(:disabled):hover {
        filter: brightness(1.1);
      }
      button:not(:disabled):active {
        transform: scale(0.98);
      }
      input:focus, select:focus {
        border-color: rgba(255,215,0,0.5) !important;
        box-shadow: 0 0 8px rgba(255,215,0,0.15);
      }
      button:focus-visible {
        outline: 2px solid rgba(255,215,0,0.5);
        outline-offset: 2px;
      }
    `}</style>
  );

  if (rm) {
    return (
      <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", fontFamily: "'Inter', sans-serif", transform: "translateZ(0)" }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "url(/images/mines/bg.webp)", backgroundSize: "cover", backgroundPosition: "center 40%", filter: "brightness(0.35) saturate(1.2)" }} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 60% 50%, rgba(10,5,30,0.3) 0%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0.7) 100%)" }} />
        {renderBgEffects()}
        {showCashoutFlash && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,215,0,0.3) 0%, transparent 70%)", zIndex: 40, pointerEvents: "none", animation: "cashoutFlash 1.5s ease-out forwards" }} />}
        <div style={{ position: "relative", zIndex: 10, width: "100%", height: "100%", display: "flex", flexDirection: "row", padding: "6px", gap: "6px" }}>
          <div style={{ width: "44%", minWidth: "165px", maxWidth: "48%", height: "100%", display: "flex", flexDirection: "column", gap: "4px", flexShrink: 0, overflow: "hidden" }}>
            {renderTopBar(true)}
            {renderControls(true)}
          </div>
          <div style={{ flex: 1, height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {renderGrid(true)}
          </div>
        </div>
        {renderOverlays()}
        {renderStyles()}
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", fontFamily: "'Inter', sans-serif", transform: "translateZ(0)" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "url(/images/mines/bg.webp)", backgroundSize: "cover", backgroundPosition: "center 40%", filter: "brightness(0.35) saturate(1.2)" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 45%, rgba(10,5,30,0.25) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.7) 100%)" }} />
      {renderBgEffects()}
      {showCashoutFlash && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,215,0,0.3) 0%, transparent 70%)", zIndex: 40, pointerEvents: "none", animation: "cashoutFlash 1.5s ease-out forwards" }} />}
      {renderTopBar(false)}
      <div style={{
        position: "relative", zIndex: 10, flex: 1,
        display: "flex", flexDirection: mob ? "column" : "row",
        alignItems: "center", justifyContent: "center",
        gap: mob ? "12px" : "24px", padding: mob ? "8px 10px" : "20px",
        overflow: "hidden", minHeight: 0,
      }}>
        {renderGrid(false)}
        {renderControls(false)}
      </div>
      {renderOverlays()}
      {renderStyles()}
    </div>
  );
}
