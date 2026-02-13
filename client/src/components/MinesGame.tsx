import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

interface TileState {
  revealed: boolean;
  isMine: boolean;
  animating: boolean;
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

export default function MinesGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const storeLastWin = useSlots(s => s.lastWin);
  const { playHit, playSuccess } = useAudio();

  const [betAmount, setBetAmount] = useState(10);
  const [mineCount, setMineCount] = useState(3);
  const [gameActive, setGameActive] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [tiles, setTiles] = useState<TileState[]>(() =>
    Array(TOTAL_TILES).fill(null).map(() => ({ revealed: false, isMine: false, animating: false }))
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
  const minePositionsRef = useRef<Set<number>>(new Set());
  const betLockedRef = useRef(0);

  const bgParticles = useMemo(() => Array.from({ length: 25 }).map((_, i) => ({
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

  const bgRays = useMemo(() => Array.from({ length: 5 }).map((_, i) => ({
    angle: i * 72 + Math.random() * 30,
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

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 1024 : false);
  const [isRotatedMobile, setIsRotatedMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 500;
    return touch && smallScreen;
  });
  const clickLockRef = useRef(false);

  useEffect(() => {
    const update = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 500;
      setIsRotatedMobile(touch && smallScreen);
    };
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", () => setTimeout(update, 200));
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  const startGame = useCallback(() => {
    if (betAmount > balance || betAmount <= 0) return;
    useSlots.setState({ balance: balance - betAmount });
    betLockedRef.current = betAmount;
    const mines = new Set<number>();
    while (mines.size < mineCount) {
      mines.add(Math.floor(Math.random() * TOTAL_TILES));
    }
    minePositionsRef.current = mines;
    setTiles(Array(TOTAL_TILES).fill(null).map((_, i) => ({
      revealed: false, isMine: mines.has(i), animating: false,
    })));
    setSafeRevealed(0);
    setCurrentMultiplier(1);
    setProfit(0);
    setGameActive(true);
    setGameOver(false);
    setRevealAll(false);
    setLastWin(0);
    playHit();
  }, [betAmount, balance, mineCount, playHit]);

  const handleTileClick = useCallback((index: number) => {
    if (!gameActive || gameOver || tiles[index].revealed || clickLockRef.current) return;
    clickLockRef.current = true;
    setTimeout(() => { clickLockRef.current = false; }, 200);
    const newTiles = [...tiles];
    newTiles[index] = { ...newTiles[index], revealed: true, animating: true };
    setTiles(newTiles);
    setTimeout(() => {
      setTiles(prev => { const t = [...prev]; t[index] = { ...t[index], animating: false }; return t; });
    }, 500);
    if (newTiles[index].isMine) {
      playHit();
      setGameOver(true);
      setGameActive(false);
      setProfit(-betLockedRef.current);
      setLossDisplayAmount(betLockedRef.current);
      setShowLossOverlay(true);
      setTimeout(() => setShowLossOverlay(false), 2500);
      setTimeout(() => setRevealAll(true), 600);
    } else {
      playSuccess();
      const newSafe = safeRevealed + 1;
      setSafeRevealed(newSafe);
      const mult = getMultiplier(mineCount, newSafe);
      setCurrentMultiplier(mult);
      setProfit(betLockedRef.current * mult - betLockedRef.current);
      const safeTiles = TOTAL_TILES - mineCount;
      if (newSafe >= safeTiles) {
        const winAmount = betLockedRef.current * mult;
        useSlots.setState(s => ({ balance: s.balance + winAmount, lastWin: winAmount }));
        setLastWin(winAmount);
        setGameActive(false);
        setGameOver(true);
        setShowCashoutFlash(true);
        setWinDisplayAmount(winAmount);
        setShowWinOverlay(true);
        setTimeout(() => setShowCashoutFlash(false), 1500);
        setTimeout(() => setShowWinOverlay(false), 3000);
      }
    }
  }, [gameActive, gameOver, tiles, safeRevealed, mineCount, playHit, playSuccess]);

  const handleCashout = useCallback(() => {
    if (!gameActive || safeRevealed === 0) return;
    const winAmount = betLockedRef.current * currentMultiplier;
    useSlots.setState(s => ({ balance: s.balance + winAmount, lastWin: winAmount }));
    setLastWin(winAmount);
    setGameActive(false);
    setGameOver(true);
    setRevealAll(true);
    setProfit(winAmount - betLockedRef.current);
    playSuccess();
    setShowCashoutFlash(true);
    setWinDisplayAmount(winAmount);
    setShowWinOverlay(true);
    setTimeout(() => setShowCashoutFlash(false), 1500);
    setTimeout(() => setShowWinOverlay(false), 3000);
  }, [gameActive, safeRevealed, currentMultiplier, playSuccess]);

  const handleRandomPick = useCallback(() => {
    if (!gameActive || gameOver) return;
    const unrevealed = tiles.map((t, i) => (!t.revealed ? i : -1)).filter(i => i >= 0 && !minePositionsRef.current.has(i));
    if (unrevealed.length === 0) return;
    handleTileClick(unrevealed[Math.floor(Math.random() * unrevealed.length)]);
  }, [gameActive, gameOver, tiles, handleTileClick]);

  const gemsCount = useMemo(() => TOTAL_TILES - mineCount - safeRevealed, [mineCount, safeRevealed]);

  const rm = isRotatedMobile;
  const mob = isMobile && !isRotatedMobile;
  const betDisabled = betAmount > balance || betAmount <= 0;
  const cashoutDisabled = gameOver || safeRevealed === 0;

  const renderTile = (tile: TileState, index: number) => {
    const isRevealed = tile.revealed || (revealAll && !tile.revealed);
    const showMine = isRevealed && tile.isMine;
    const showSafe = isRevealed && !tile.isMine && tile.revealed;
    const showUnrevealed = revealAll && !tile.revealed && !tile.isMine;
    return (
      <div
        key={index}
        onClick={() => handleTileClick(index)}
        style={{
          position: "relative",
          borderRadius: rm ? "4px" : mob ? "6px" : "10px",
          cursor: gameActive && !tile.revealed && !gameOver ? "pointer" : "default",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "transform 0.15s ease",
          transform: tile.animating ? "scale(0.9)" : "scale(1)",
          background: isRevealed
            ? showMine ? "rgba(231,76,60,0.15)" : "rgba(39,174,96,0.1)"
            : "rgba(30,20,60,0.8)",
          border: `1px solid ${showMine ? "rgba(231,76,60,0.4)" : showSafe ? "rgba(255,215,0,0.3)" : "rgba(255,215,0,0.1)"}`,
          boxShadow: showSafe
            ? "0 0 12px rgba(255,215,0,0.2), inset 0 0 8px rgba(255,215,0,0.05)"
            : showMine ? "0 0 12px rgba(231,76,60,0.3)" : "0 2px 6px rgba(0,0,0,0.3)",
        }}
      >
        <img
          src={showMine ? "/images/mines/mine.png" : showSafe ? "/images/mines/safe.png" : showUnrevealed ? "/images/mines/safe.png" : "/images/mines/closed.png"}
          alt=""
          style={{
            position: "absolute",
            inset: "10%",
            width: "80%",
            height: "80%",
            objectFit: "contain",
            opacity: showUnrevealed ? 0.3 : 1,
            transition: "opacity 0.3s ease, transform 0.3s ease",
            transform: (showSafe || showMine) ? "scale(1.1)" : "scale(1)",
            filter: showMine ? "drop-shadow(0 0 8px rgba(231,76,60,0.8))" : showSafe ? "drop-shadow(0 0 8px rgba(255,215,0,0.5))" : "drop-shadow(0 0 3px rgba(255,215,0,0.15))",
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
    );
  };

  const renderBgEffects = () => (
    <div style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none", overflow: "hidden" }}>
      {bgRays.map((ray, i) => (
        <div key={`ray-${i}`} style={{
          position: "absolute",
          top: "50%", left: "50%",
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
          position: "absolute",
          left: `${p.left}%`,
          bottom: `-${p.size}px`,
          width: `${p.size}px`, height: `${p.size}px`,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${p.color} 0%, transparent 70%)`,
          boxShadow: `0 0 ${p.size * 3}px ${p.color}, 0 0 ${p.size * 6}px ${p.color}40`,
          animation: `bgFloat-${i} ${p.duration}s ease-in-out ${p.delay}s infinite`,
          filter: `blur(${p.blur}px)`,
        }} />
      ))}

      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 20% 30%, rgba(138,43,226,0.15) 0%, transparent 55%)",
        animation: "bgPulseA 6s ease-in-out infinite",
      }} />
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 80% 70%, rgba(255,215,0,0.12) 0%, transparent 55%)",
        animation: "bgPulseB 8s ease-in-out 2s infinite",
      }} />
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 50% 100%, rgba(0,206,209,0.1) 0%, transparent 50%)",
        animation: "bgPulseA 10s ease-in-out 4s infinite",
      }} />

      <div style={{
        position: "absolute",
        bottom: 0, left: "10%", right: "10%",
        height: "40%",
        background: "linear-gradient(0deg, rgba(255,215,0,0.04) 0%, transparent 100%)",
        animation: "bgPulseB 5s ease-in-out infinite",
      }} />
    </div>
  );

  const renderOverlays = () => (
    <>
      {showWinOverlay && (
        <div style={{ position: "absolute", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", animation: "winOverlayIn 0.5s ease-out forwards" }}>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(39,174,96,0.25) 0%, rgba(0,0,0,0.4) 70%)" }} />
          <div style={{ position: "relative", textAlign: "center", animation: "winTextPop 0.6s ease-out forwards" }}>
            <div style={{ fontSize: rm ? "24px" : mob ? "36px" : "56px", fontWeight: 900, background: "linear-gradient(135deg, #FFD700, #27ae60, #FFD700)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "3px", filter: "drop-shadow(0 0 30px rgba(39,174,96,0.6))" }}>YOU WIN!</div>
            <div style={{ fontSize: rm ? "18px" : mob ? "28px" : "42px", fontWeight: 800, color: "#FFD700", marginTop: "6px", filter: "drop-shadow(0 0 20px rgba(255,215,0,0.5))", animation: "winAmountCount 1s ease-out forwards" }}>+{winDisplayAmount.toFixed(2)}</div>
            <div style={{ fontSize: rm ? "8px" : mob ? "12px" : "16px", color: "rgba(255,255,255,0.6)", marginTop: "4px", letterSpacing: "2px" }}>CREDITED TO BALANCE</div>
          </div>
          {particleData.map((p, i) => (
            <div key={i} style={{ position: "absolute", width: rm ? "3px" : "6px", height: rm ? "3px" : "6px", borderRadius: "50%", background: p.color, left: `${p.left}%`, top: `${p.top}%`, animation: `winParticle-${i} ${p.duration}s ease-out ${p.delay}s forwards`, boxShadow: `0 0 8px ${p.glowColor}` }} />
          ))}
        </div>
      )}
      {showLossOverlay && (
        <div style={{ position: "absolute", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", animation: "lossOverlayIn 0.3s ease-out forwards" }}>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(231,76,60,0.3) 0%, rgba(0,0,0,0.5) 70%)", animation: "lossRedFlash 0.6s ease-out" }} />
          <div style={{ position: "relative", textAlign: "center", animation: "lossShake 0.5s ease-out" }}>
            <div style={{ fontSize: rm ? "22px" : mob ? "32px" : "52px", fontWeight: 900, color: "#e74c3c", letterSpacing: "3px", filter: "drop-shadow(0 0 25px rgba(231,76,60,0.7))", textShadow: "0 0 30px rgba(231,76,60,0.5)" }}>MINE HIT!</div>
            <div style={{ fontSize: rm ? "16px" : mob ? "22px" : "34px", fontWeight: 800, color: "#ff6b6b", marginTop: "6px", filter: "drop-shadow(0 0 15px rgba(231,76,60,0.5))" }}>-{lossDisplayAmount.toFixed(2)}</div>
            <div style={{ fontSize: rm ? "8px" : mob ? "12px" : "16px", color: "rgba(255,255,255,0.5)", marginTop: "4px", letterSpacing: "2px" }}>BETTER LUCK NEXT TIME</div>
          </div>
        </div>
      )}
    </>
  );

  const renderStyles = () => (
    <style>{`
      @keyframes sparkleAnim { 0% { transform: scale(0.3) rotate(0deg); opacity: 0; } 50% { transform: scale(1.2) rotate(180deg); opacity: 0.8; } 100% { transform: scale(0.8) rotate(360deg); opacity: 0; } }
      @keyframes explosionAnim { 0% { transform: scale(0.2); opacity: 0; } 30% { transform: scale(1.3); opacity: 1; } 100% { transform: scale(1.5); opacity: 0; } }
      @keyframes cashoutFlash { 0% { opacity: 0.8; } 100% { opacity: 0; } }
      @keyframes winOverlayIn { 0% { opacity: 0; } 100% { opacity: 1; } }
      @keyframes winTextPop { 0% { transform: scale(0.3); opacity: 0; } 60% { transform: scale(1.15); } 100% { transform: scale(1); opacity: 1; } }
      @keyframes winAmountCount { 0% { transform: translateY(20px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
      ${particleData.map((p, i) => `@keyframes winParticle-${i} { 0% { transform: translate(0, 0) scale(1); opacity: 1; } 100% { transform: translate(${p.dirX}px, ${p.dirY}px) scale(0); opacity: 0; } }`).join('\n      ')}
      @keyframes lossOverlayIn { 0% { opacity: 0; } 100% { opacity: 1; } }
      @keyframes lossRedFlash { 0% { background: radial-gradient(circle, rgba(231,76,60,0.6) 0%, rgba(0,0,0,0.7) 70%); } 50% { background: radial-gradient(circle, rgba(231,76,60,0.15) 0%, rgba(0,0,0,0.3) 70%); } 100% { background: radial-gradient(circle, rgba(231,76,60,0.3) 0%, rgba(0,0,0,0.5) 70%); } }
      @keyframes lossShake { 0%, 100% { transform: translateX(0); } 10% { transform: translateX(-8px); } 20% { transform: translateX(8px); } 30% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 50% { transform: translateX(-4px); } 60% { transform: translateX(4px); } 70% { transform: translateX(-2px); } 80% { transform: translateX(2px); } }
      ${bgRays.map((r, i) => `@keyframes bgRay-${i} { 0% { transform: translate(-50%, -50%) rotate(${r.angle}deg); opacity: 0.5; } 50% { opacity: 1; } 100% { transform: translate(-50%, -50%) rotate(${r.angle + 360}deg); opacity: 0.5; } }`).join('\n      ')}
      @keyframes bgPulseA { 0%, 100% { opacity: 0.4; transform: scale(1); } 50% { opacity: 1; transform: scale(1.15); } }
      @keyframes bgPulseB { 0%, 100% { opacity: 0.3; transform: scale(1.1); } 50% { opacity: 1; transform: scale(0.95); } }
      ${bgParticles.map((p, i) => `@keyframes bgFloat-${i} { 0% { transform: translate(0, 0) scale(0); opacity: 0; } 10% { transform: translate(${p.driftX * 0.1}px, -${p.startY * 0.1}px) scale(1); opacity: ${p.opacity}; } 50% { transform: translate(${p.driftX * 0.5}px, -${p.startY * 0.5}px) scale(1.2); opacity: ${p.opacity * 0.8}; } 80% { transform: translate(${p.driftX * 0.8}px, -${p.startY * 0.85}px) scale(0.8); opacity: ${p.opacity * 0.4}; } 100% { transform: translate(${p.driftX}px, -${p.startY}px) scale(0.3); opacity: 0; } }`).join('\n      ')}
    `}</style>
  );

  if (rm) {
    return (
      <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", fontFamily: "'Inter', sans-serif" }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "url(/images/mines/bg.jpg)", backgroundSize: "cover", backgroundPosition: "center", filter: "brightness(0.5)" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, rgba(0,0,0,0.2) 0%, rgba(10,5,30,0.3) 50%, rgba(0,0,0,0.2) 100%)" }} />

        {renderBgEffects()}

        {showCashoutFlash && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,215,0,0.3) 0%, transparent 70%)", zIndex: 40, pointerEvents: "none", animation: "cashoutFlash 1.5s ease-out forwards" }} />}

        <div style={{
          position: "relative", zIndex: 10,
          width: "100%", height: "100%",
          display: "flex", flexDirection: "row",
          padding: "4px",
          gap: "4px",
        }}>
          <div style={{
            width: "42%",
            minWidth: "160px",
            maxWidth: "46%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            gap: "3px",
            flexShrink: 0,
            overflow: "hidden",
          }}>
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "2px 4px",
              flexShrink: 0,
            }}>
              <button onClick={onBack} style={{
                background: "rgba(15,8,40,0.9)", border: "1px solid rgba(255,215,0,0.3)",
                borderRadius: "14px", padding: "2px 8px", color: "#fff", cursor: "pointer",
                fontSize: "10px", display: "flex", alignItems: "center", gap: "3px",
              }}>
                <span>←</span>
              </button>
              <div style={{
                background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
                border: "1px solid rgba(255,215,0,0.4)", borderRadius: "14px",
                padding: "2px 8px", display: "flex", alignItems: "center", gap: "4px",
              }}>
                <span style={{ fontSize: "10px" }}>💰</span>
                <span style={{ color: "#ffd700", fontSize: "11px", fontWeight: "bold" }}>${balance.toFixed(2)}</span>
              </div>
              {(storeLastWin || 0) > 0 && (
                <div style={{ background: "rgba(39,174,96,0.2)", border: "1px solid rgba(39,174,96,0.4)", borderRadius: "14px", padding: "2px 6px", display: "flex", alignItems: "center", gap: "3px" }}>
                  <span style={{ color: "#27ae60", fontWeight: 700, fontSize: "10px" }}>+{(storeLastWin || 0).toFixed(2)}</span>
                </div>
              )}
            </div>

            <div style={{
              background: "linear-gradient(180deg, rgba(20,12,50,0.95) 0%, rgba(10,6,30,0.98) 100%)",
              border: "1px solid rgba(255,215,0,0.2)", borderRadius: "8px",
              padding: "5px 6px", display: "flex", flexDirection: "column", gap: "4px",
              boxShadow: "0 4px 20px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
              flex: 1, minHeight: 0, justifyContent: "space-between",
            }}>
              <div style={{ display: "flex", gap: "4px", alignItems: "stretch" }}>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px" }}>
                  <label style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Bet Amount</label>
                  <div style={{ display: "flex", gap: "3px", flex: 1 }}>
                    <input type="number" value={betAmount} onChange={e => setBetAmount(Math.max(0, Number(e.target.value)))} disabled={gameActive}
                      style={{ flex: 1, background: "rgba(0,0,0,0.5)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "5px", padding: "4px 5px", color: "#FFD700", fontSize: "12px", fontWeight: 700, outline: "none", minWidth: 0 }} />
                    <button onClick={() => setBetAmount(b => Math.max(1, Math.floor(b / 2)))} disabled={gameActive}
                      style={{ background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "5px", color: "#FFD700", padding: "3px 6px", cursor: gameActive ? "not-allowed" : "pointer", fontSize: "10px", fontWeight: 700, opacity: gameActive ? 0.4 : 1 }}>½</button>
                    <button onClick={() => setBetAmount(b => Math.min(balance, b * 2))} disabled={gameActive}
                      style={{ background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "5px", color: "#FFD700", padding: "3px 6px", cursor: gameActive ? "not-allowed" : "pointer", fontSize: "10px", fontWeight: 700, opacity: gameActive ? 0.4 : 1 }}>2×</button>
                  </div>
                </div>
                <div style={{ width: "55px", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <label style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Mines</label>
                  <select value={mineCount} onChange={e => setMineCount(Number(e.target.value))} disabled={gameActive}
                    style={{ width: "100%", background: "rgba(0,0,0,0.5)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "5px", padding: "4px 3px", color: "#FFD700", fontSize: "12px", fontWeight: 700, outline: "none", cursor: gameActive ? "not-allowed" : "pointer", flex: 1 }}>
                    {MINE_OPTIONS.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              {gameActive && (
                <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                  <div style={{
                    flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "4px 6px", background: profit > 0 ? "rgba(39,174,96,0.1)" : profit < 0 ? "rgba(231,76,60,0.1)" : "rgba(255,255,255,0.03)",
                    borderRadius: "5px", border: `1px solid ${profit > 0 ? "rgba(39,174,96,0.3)" : profit < 0 ? "rgba(231,76,60,0.3)" : "rgba(255,255,255,0.1)"}`,
                  }}>
                    <div>
                      <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "7px" }}>Multiplier</div>
                      <div style={{ color: "#FFD700", fontWeight: 700, fontSize: "13px" }}>{currentMultiplier.toFixed(2)}×</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "7px" }}>Profit</div>
                      <div style={{ color: profit > 0 ? "#27ae60" : profit < 0 ? "#e74c3c" : "#FFD700", fontWeight: 700, fontSize: "12px" }}>
                        {profit > 0 ? "+" : ""}{profit.toFixed(2)}
                      </div>
                    </div>
                  </div>
                  <div style={{ padding: "4px 6px", background: "rgba(255,215,0,0.05)", borderRadius: "5px", border: "1px solid rgba(255,215,0,0.1)", textAlign: "center" }}>
                    <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "7px" }}>Gems</div>
                    <div style={{ color: "#FFD700", fontWeight: 700, fontSize: "12px" }}>{gemsCount}</div>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", gap: "4px" }}>
                {!gameActive ? (
                  <button onClick={startGame} disabled={betDisabled} style={{
                    flex: 1, padding: "8px",
                    background: betDisabled ? "rgba(100,100,100,0.3)" : "linear-gradient(180deg, #FFD700 0%, #FF8C00 100%)",
                    border: "none", borderRadius: "6px",
                    color: betDisabled ? "rgba(255,255,255,0.3)" : "#000",
                    fontSize: "13px", fontWeight: 800, cursor: betDisabled ? "not-allowed" : "pointer",
                    letterSpacing: "2px", boxShadow: betDisabled ? "none" : "0 4px 15px rgba(255,215,0,0.3)",
                  }}>BET</button>
                ) : (
                  <>
                    <button onClick={handleRandomPick} disabled={gameOver} style={{
                      flex: 1, padding: "6px",
                      background: gameOver ? "rgba(100,100,100,0.2)" : "rgba(138,43,226,0.3)",
                      border: "1px solid rgba(138,43,226,0.4)", borderRadius: "6px",
                      color: gameOver ? "rgba(255,255,255,0.3)" : "#fff",
                      fontSize: "10px", fontWeight: 700, cursor: gameOver ? "not-allowed" : "pointer",
                    }}>🎲 Random</button>
                    <button onClick={handleCashout} disabled={cashoutDisabled} style={{
                      flex: 2, padding: "6px",
                      background: cashoutDisabled ? "rgba(100,100,100,0.2)" : "linear-gradient(180deg, #27ae60 0%, #1e8449 100%)",
                      border: "none", borderRadius: "6px",
                      color: cashoutDisabled ? "rgba(255,255,255,0.3)" : "#fff",
                      fontSize: "11px", fontWeight: 800, cursor: cashoutDisabled ? "not-allowed" : "pointer",
                      boxShadow: cashoutDisabled ? "none" : "0 4px 15px rgba(39,174,96,0.3)",
                    }}>CASHOUT {safeRevealed > 0 && !gameOver ? `$${(betLockedRef.current * currentMultiplier).toFixed(2)}` : ""}</button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div style={{
            flex: 1, height: "100%",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <div style={{
              height: "100%",
              aspectRatio: "1",
              maxWidth: "100%",
              display: "grid",
              gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
              gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
              gap: "3px",
              padding: "3px",
              background: "rgba(10,5,30,0.5)",
              borderRadius: "8px",
              border: "1px solid rgba(255,215,0,0.15)",
              boxShadow: "0 8px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
            }}>
              {tiles.map((tile, i) => renderTile(tile, i))}
            </div>
          </div>
        </div>

        {renderOverlays()}
        {renderStyles()}
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "url(/images/mines/bg.jpg)", backgroundSize: "cover", backgroundPosition: "center", filter: "brightness(0.5)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, rgba(0,0,0,0.2) 0%, rgba(10,5,30,0.3) 50%, rgba(0,0,0,0.2) 100%)" }} />

      {renderBgEffects()}

      {showCashoutFlash && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,215,0,0.3) 0%, transparent 70%)", zIndex: 40, pointerEvents: "none", animation: "cashoutFlash 1.5s ease-out forwards" }} />}

      <div style={{
        position: "relative", zIndex: 50, display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: mob ? "8px 12px" : "10px 16px",
        background: "linear-gradient(180deg, rgba(5,2,15,0.95) 0%, rgba(5,2,15,0.7) 100%)",
        borderBottom: "1px solid rgba(255,215,0,0.15)", flexShrink: 0,
      }}>
        <button onClick={onBack} style={{ background: "rgba(15,8,40,0.9)", border: "1px solid rgba(255,215,0,0.3)", borderRadius: "20px", padding: mob ? "6px 12px" : "6px 14px", color: "#fff", cursor: "pointer", fontSize: "13px", display: "flex", alignItems: "center", gap: "4px", backdropFilter: "blur(10px)" }}>
          <span>←</span><span style={{ fontSize: "11px", fontWeight: 600 }}>Lobby</span>
        </button>
        <div style={{ background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))", border: "1px solid rgba(255,215,0,0.4)", borderRadius: "25px", padding: mob ? "5px 14px" : "6px 18px", display: "flex", alignItems: "center", gap: "8px", backdropFilter: "blur(15px)", boxShadow: "0 4px 20px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)" }}>
          <span style={{ fontSize: mob ? "14px" : "16px" }}>💰</span>
          <span style={{ color: "#ffd700", fontSize: mob ? "14px" : "16px", fontWeight: "bold", textShadow: "0 0 10px rgba(255,215,0,0.4)" }}>${balance.toFixed(2)}</span>
        </div>
        {(storeLastWin || 0) > 0 && (
          <div style={{ background: "rgba(39,174,96,0.2)", border: "1px solid rgba(39,174,96,0.4)", borderRadius: "20px", padding: mob ? "4px 10px" : "5px 14px", display: "flex", alignItems: "center", gap: "4px" }}>
            <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.5)" }}>Win</span>
            <span style={{ color: "#27ae60", fontWeight: 700, fontSize: mob ? "13px" : "14px" }}>+{(storeLastWin || 0).toFixed(2)}</span>
          </div>
        )}
      </div>

      <div style={{
        position: "relative", zIndex: 10, flex: 1,
        display: "flex", flexDirection: mob ? "column" : "row",
        alignItems: "center", justifyContent: "center",
        gap: mob ? "8px" : "20px", padding: mob ? "6px 10px" : "16px",
        overflow: "hidden", minHeight: 0,
      }}>
        <div style={{
          width: mob ? "min(85vw, 85vh)" : "500px",
          aspectRatio: "1",
          maxWidth: mob ? "500px" : "500px",
          maxHeight: mob ? "500px" : "500px",
          display: "grid",
          gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
          gap: mob ? "4px" : "8px",
          padding: mob ? "4px" : "12px",
          background: "rgba(10,5,30,0.5)",
          borderRadius: mob ? "12px" : "16px",
          border: "1px solid rgba(255,215,0,0.15)",
          boxShadow: "0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
          flexShrink: 0,
        }}>
          {tiles.map((tile, i) => renderTile(tile, i))}
        </div>

        <div style={{
          background: "linear-gradient(180deg, rgba(20,12,50,0.95) 0%, rgba(10,6,30,0.98) 100%)",
          border: "1px solid rgba(255,215,0,0.2)", borderRadius: "12px",
          padding: mob ? "10px 12px" : "16px",
          display: "flex", flexDirection: "column", gap: mob ? "8px" : "10px",
          boxShadow: "0 4px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
          width: mob ? "100%" : "280px",
          maxWidth: mob ? "420px" : "280px",
          flexShrink: 0,
        }}>
          <div style={{ display: "flex", gap: "6px", alignItems: "stretch" }}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px" }}>
              <label style={{ color: "rgba(255,255,255,0.5)", fontSize: mob ? "10px" : "11px" }}>Bet</label>
              <div style={{ display: "flex", gap: "4px", flex: 1 }}>
                <input type="number" value={betAmount} onChange={e => setBetAmount(Math.max(0, Number(e.target.value)))} disabled={gameActive}
                  style={{ flex: 1, background: "rgba(0,0,0,0.5)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "6px", padding: "6px 8px", color: "#FFD700", fontSize: "14px", fontWeight: 700, outline: "none", minWidth: 0 }} />
                <button onClick={() => setBetAmount(b => Math.max(1, Math.floor(b / 2)))} disabled={gameActive}
                  style={{ background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "6px", color: "#FFD700", padding: "4px 8px", cursor: gameActive ? "not-allowed" : "pointer", fontSize: "12px", fontWeight: 700, opacity: gameActive ? 0.4 : 1 }}>½</button>
                <button onClick={() => setBetAmount(b => Math.min(balance, b * 2))} disabled={gameActive}
                  style={{ background: "rgba(255,215,0,0.1)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "6px", color: "#FFD700", padding: "4px 8px", cursor: gameActive ? "not-allowed" : "pointer", fontSize: "12px", fontWeight: 700, opacity: gameActive ? 0.4 : 1 }}>2×</button>
              </div>
            </div>
            <div style={{ width: "70px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <label style={{ color: "rgba(255,255,255,0.5)", fontSize: mob ? "10px" : "11px" }}>Mines</label>
              <select value={mineCount} onChange={e => setMineCount(Number(e.target.value))} disabled={gameActive}
                style={{ width: "100%", background: "rgba(0,0,0,0.5)", border: "1px solid rgba(255,215,0,0.2)", borderRadius: "6px", padding: "6px 4px", color: "#FFD700", fontSize: "14px", fontWeight: 700, outline: "none", cursor: gameActive ? "not-allowed" : "pointer", flex: 1 }}>
                {MINE_OPTIONS.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>

          {gameActive && (
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <div style={{
                flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "6px 10px", background: profit > 0 ? "rgba(39,174,96,0.1)" : profit < 0 ? "rgba(231,76,60,0.1)" : "rgba(255,255,255,0.03)",
                borderRadius: "6px", border: `1px solid ${profit > 0 ? "rgba(39,174,96,0.3)" : profit < 0 ? "rgba(231,76,60,0.3)" : "rgba(255,255,255,0.1)"}`,
              }}>
                <div>
                  <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Multiplier</div>
                  <div style={{ color: "#FFD700", fontWeight: 700, fontSize: mob ? "14px" : "18px" }}>{currentMultiplier.toFixed(2)}×</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Profit</div>
                  <div style={{ color: profit > 0 ? "#27ae60" : profit < 0 ? "#e74c3c" : "#FFD700", fontWeight: 700, fontSize: mob ? "13px" : "16px" }}>
                    {profit > 0 ? "+" : ""}{profit.toFixed(2)}
                  </div>
                </div>
              </div>
              <div style={{ padding: "6px 10px", background: "rgba(255,215,0,0.05)", borderRadius: "6px", border: "1px solid rgba(255,215,0,0.1)", textAlign: "center" }}>
                <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Gems</div>
                <div style={{ color: "#FFD700", fontWeight: 700, fontSize: "13px" }}>{gemsCount}</div>
              </div>
            </div>
          )}

          <div style={{ display: "flex", gap: "8px" }}>
            {!gameActive ? (
              <button onClick={startGame} disabled={betDisabled} style={{
                flex: 1, padding: "12px",
                background: betDisabled ? "rgba(100,100,100,0.3)" : "linear-gradient(180deg, #FFD700 0%, #FF8C00 100%)",
                border: "none", borderRadius: "10px",
                color: betDisabled ? "rgba(255,255,255,0.3)" : "#000",
                fontSize: "16px", fontWeight: 800, cursor: betDisabled ? "not-allowed" : "pointer",
                letterSpacing: "2px", boxShadow: betDisabled ? "none" : "0 4px 15px rgba(255,215,0,0.3)",
              }}>BET</button>
            ) : (
              <>
                <button onClick={handleRandomPick} disabled={gameOver} style={{
                  flex: 1, padding: "10px",
                  background: gameOver ? "rgba(100,100,100,0.2)" : "rgba(138,43,226,0.3)",
                  border: "1px solid rgba(138,43,226,0.4)", borderRadius: "8px",
                  color: gameOver ? "rgba(255,255,255,0.3)" : "#fff",
                  fontSize: "13px", fontWeight: 700, cursor: gameOver ? "not-allowed" : "pointer",
                }}>Random</button>
                <button onClick={handleCashout} disabled={cashoutDisabled} style={{
                  flex: 2, padding: "10px",
                  background: cashoutDisabled ? "rgba(100,100,100,0.2)" : "linear-gradient(180deg, #27ae60 0%, #1e8449 100%)",
                  border: "none", borderRadius: "8px",
                  color: cashoutDisabled ? "rgba(255,255,255,0.3)" : "#fff",
                  fontSize: "14px", fontWeight: 800, cursor: cashoutDisabled ? "not-allowed" : "pointer",
                  letterSpacing: "1px", boxShadow: cashoutDisabled ? "none" : "0 4px 15px rgba(39,174,96,0.3)",
                }}>CASHOUT {safeRevealed > 0 && !gameOver ? `$${(betLockedRef.current * currentMultiplier).toFixed(2)}` : ""}</button>
              </>
            )}
          </div>
        </div>
      </div>

      {renderOverlays()}
      {renderStyles()}
    </div>
  );
}
