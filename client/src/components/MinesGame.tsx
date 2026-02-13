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

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 1024 : false);
  const [isRotatedMobile, setIsRotatedMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    const mobile = window.innerWidth < 1024 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    return mobile && window.innerHeight > window.innerWidth;
  });
  const clickLockRef = useRef(false);

  useEffect(() => {
    const update = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsRotatedMobile(mobile && touch && window.innerHeight > window.innerWidth);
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
      revealed: false,
      isMine: mines.has(i),
      animating: false,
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
      setTiles(prev => {
        const t = [...prev];
        t[index] = { ...t[index], animating: false };
        return t;
      });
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
    const unrevealed = tiles
      .map((t, i) => (!t.revealed ? i : -1))
      .filter(i => i >= 0 && !minePositionsRef.current.has(i));
    if (unrevealed.length === 0) return;
    const pick = unrevealed[Math.floor(Math.random() * unrevealed.length)];
    handleTileClick(pick);
  }, [gameActive, gameOver, tiles, handleTileClick]);

  const gemsCount = useMemo(() => {
    return TOTAL_TILES - mineCount - safeRevealed;
  }, [mineCount, safeRevealed]);

  const mobileLayout = isMobile;

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      fontFamily: "'Inter', sans-serif",
    }}>
      <div style={{
        position: "absolute",
        inset: 0,
        backgroundImage: "url(/images/mines/bg.jpg)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        filter: "brightness(0.4)",
      }} />
      <div style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(135deg, rgba(0,0,0,0.7) 0%, rgba(10,5,30,0.8) 50%, rgba(0,0,0,0.7) 100%)",
      }} />

      {showCashoutFlash && (
        <div style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(circle, rgba(255,215,0,0.3) 0%, transparent 70%)",
          zIndex: 40,
          pointerEvents: "none",
          animation: "cashoutFlash 1.5s ease-out forwards",
        }} />
      )}

      <div style={{
        position: "relative",
        zIndex: 50,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: mobileLayout ? "8px 12px" : isRotatedMobile ? "4px 8px" : "10px 16px",
        background: "linear-gradient(180deg, rgba(5,2,15,0.95) 0%, rgba(5,2,15,0.7) 100%)",
        borderBottom: "1px solid rgba(255,215,0,0.15)",
      }}>
        <button
          onClick={onBack}
          style={{
            background: "rgba(15,8,40,0.9)",
            border: "1px solid rgba(255,215,0,0.3)",
            borderRadius: "20px",
            padding: mobileLayout ? "6px 12px" : isRotatedMobile ? "4px 8px" : "6px 14px",
            color: "#fff",
            cursor: "pointer",
            fontSize: mobileLayout ? "13px" : isRotatedMobile ? "10px" : "13px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            backdropFilter: "blur(10px)",
          }}
        >
          <span>←</span>
          <span style={{ fontSize: mobileLayout ? "11px" : isRotatedMobile ? "9px" : "11px", fontWeight: 600 }}>Lobby</span>
        </button>

        <div style={{
          background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
          border: "1px solid rgba(255,215,0,0.4)",
          borderRadius: "25px",
          padding: mobileLayout ? "5px 14px" : isRotatedMobile ? "3px 10px" : "6px 18px",
          display: "flex",
          alignItems: "center",
          gap: mobileLayout ? "6px" : "8px",
          backdropFilter: "blur(15px)",
          boxShadow: "0 4px 20px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)",
        }}>
          <span style={{ fontSize: mobileLayout ? "14px" : isRotatedMobile ? "12px" : "16px" }}>💰</span>
          <span style={{
            color: "#ffd700",
            fontSize: mobileLayout ? "14px" : isRotatedMobile ? "12px" : "16px",
            fontWeight: "bold",
            textShadow: "0 0 10px rgba(255,215,0,0.4)",
          }}>
            ${balance.toFixed(2)}
          </span>
        </div>

        {(storeLastWin || 0) > 0 && (
          <div style={{
            background: "rgba(39,174,96,0.2)",
            border: "1px solid rgba(39,174,96,0.4)",
            borderRadius: "20px",
            padding: mobileLayout ? "4px 10px" : isRotatedMobile ? "3px 8px" : "5px 14px",
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}>
            <span style={{ fontSize: mobileLayout ? "10px" : isRotatedMobile ? "8px" : "10px", color: "rgba(255,255,255,0.5)" }}>Win</span>
            <span style={{ color: "#27ae60", fontWeight: 700, fontSize: mobileLayout ? "13px" : isRotatedMobile ? "11px" : "14px" }}>
              +{(storeLastWin || 0).toFixed(2)}
            </span>
          </div>
        )}
      </div>

      <div style={{
        position: "relative",
        zIndex: 10,
        flex: 1,
        display: "flex",
        flexDirection: mobileLayout ? "column" : "row",
        alignItems: "center",
        justifyContent: "center",
        gap: mobileLayout ? "8px" : isRotatedMobile ? "8px" : "20px",
        padding: mobileLayout ? "6px 10px" : isRotatedMobile ? "4px" : "16px",
        overflow: "auto",
      }}>

        {!mobileLayout && (
          <div style={{
            width: isRotatedMobile ? "28vw" : "280px",
            minWidth: isRotatedMobile ? "140px" : "260px",
            maxWidth: isRotatedMobile ? "200px" : "280px",
            background: "linear-gradient(180deg, rgba(20,12,50,0.95) 0%, rgba(10,6,30,0.98) 100%)",
            border: "1px solid rgba(255,215,0,0.2)",
            borderRadius: isRotatedMobile ? "8px" : "12px",
            padding: isRotatedMobile ? "8px" : "16px",
            display: "flex",
            flexDirection: "column",
            gap: isRotatedMobile ? "5px" : "10px",
            boxShadow: "0 4px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
          }}>
            <div style={{
              display: "flex",
              borderRadius: "6px",
              overflow: "hidden",
              border: "1px solid rgba(255,215,0,0.15)",
            }}>
              <button style={{
                flex: 1,
                padding: isRotatedMobile ? "4px" : "6px",
                background: "linear-gradient(180deg, rgba(255,215,0,0.2), rgba(255,180,0,0.1))",
                border: "none",
                color: "#FFD700",
                fontSize: isRotatedMobile ? "9px" : "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}>Manual</button>
              <button style={{
                flex: 1,
                padding: isRotatedMobile ? "4px" : "6px",
                background: "rgba(255,255,255,0.03)",
                border: "none",
                borderLeft: "1px solid rgba(255,215,0,0.15)",
                color: "rgba(255,255,255,0.4)",
                fontSize: isRotatedMobile ? "9px" : "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}>Auto</button>
            </div>

            <div>
              <label style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "8px" : "11px", marginBottom: "3px", display: "block" }}>
                Bet Amount
              </label>
              <div style={{ display: "flex", gap: "4px" }}>
                <input
                  type="number"
                  value={betAmount}
                  onChange={e => setBetAmount(Math.max(0, Number(e.target.value)))}
                  disabled={gameActive}
                  style={{
                    flex: 1,
                    background: "rgba(0,0,0,0.5)",
                    border: "1px solid rgba(255,215,0,0.2)",
                    borderRadius: "6px",
                    padding: isRotatedMobile ? "4px 6px" : "6px 8px",
                    color: "#FFD700",
                    fontSize: isRotatedMobile ? "11px" : "14px",
                    fontWeight: 700,
                    outline: "none",
                    width: "100%",
                    minWidth: 0,
                  }}
                />
                <button onClick={() => setBetAmount(b => Math.max(1, Math.floor(b / 2)))} disabled={gameActive}
                  style={{
                    background: "rgba(255,215,0,0.1)",
                    border: "1px solid rgba(255,215,0,0.2)",
                    borderRadius: "6px",
                    color: "#FFD700",
                    padding: isRotatedMobile ? "2px 5px" : "4px 8px",
                    cursor: gameActive ? "not-allowed" : "pointer",
                    fontSize: isRotatedMobile ? "9px" : "11px",
                    fontWeight: 700,
                    opacity: gameActive ? 0.4 : 1,
                  }}>½</button>
                <button onClick={() => setBetAmount(b => Math.min(balance, b * 2))} disabled={gameActive}
                  style={{
                    background: "rgba(255,215,0,0.1)",
                    border: "1px solid rgba(255,215,0,0.2)",
                    borderRadius: "6px",
                    color: "#FFD700",
                    padding: isRotatedMobile ? "2px 5px" : "4px 8px",
                    cursor: gameActive ? "not-allowed" : "pointer",
                    fontSize: isRotatedMobile ? "9px" : "11px",
                    fontWeight: 700,
                    opacity: gameActive ? 0.4 : 1,
                  }}>2×</button>
              </div>
            </div>

            <div>
              <label style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "8px" : "11px", marginBottom: "3px", display: "block" }}>
                Mines
              </label>
              <select
                value={mineCount}
                onChange={e => setMineCount(Number(e.target.value))}
                disabled={gameActive}
                style={{
                  width: "100%",
                  background: "rgba(0,0,0,0.5)",
                  border: "1px solid rgba(255,215,0,0.2)",
                  borderRadius: "6px",
                  padding: isRotatedMobile ? "4px 6px" : "6px 8px",
                  color: "#FFD700",
                  fontSize: isRotatedMobile ? "11px" : "14px",
                  fontWeight: 700,
                  outline: "none",
                  cursor: gameActive ? "not-allowed" : "pointer",
                }}
              >
                {MINE_OPTIONS.map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div style={{
              display: "flex",
              justifyContent: "space-between",
              padding: isRotatedMobile ? "4px 6px" : "6px 10px",
              background: "rgba(255,215,0,0.05)",
              borderRadius: "6px",
              border: "1px solid rgba(255,215,0,0.1)",
            }}>
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "8px" : "11px" }}>Gems</span>
              <span style={{ color: "#FFD700", fontWeight: 700, fontSize: isRotatedMobile ? "10px" : "13px" }}>{gemsCount}</span>
            </div>

            {!gameActive ? (
              <button
                onClick={startGame}
                disabled={betAmount > balance || betAmount <= 0}
                style={{
                  width: "100%",
                  padding: isRotatedMobile ? "8px" : "12px",
                  background: betAmount > balance || betAmount <= 0
                    ? "rgba(100,100,100,0.3)"
                    : "linear-gradient(180deg, #FFD700 0%, #FF8C00 100%)",
                  border: "none",
                  borderRadius: "8px",
                  color: betAmount > balance || betAmount <= 0 ? "rgba(255,255,255,0.3)" : "#000",
                  fontSize: isRotatedMobile ? "12px" : "16px",
                  fontWeight: 800,
                  cursor: betAmount > balance || betAmount <= 0 ? "not-allowed" : "pointer",
                  letterSpacing: "1px",
                  boxShadow: betAmount > balance || betAmount <= 0 ? "none" : "0 4px 15px rgba(255,215,0,0.3)",
                  transition: "all 0.2s ease",
                }}
              >
                BET
              </button>
            ) : (
              <>
                <button
                  onClick={handleRandomPick}
                  disabled={gameOver}
                  style={{
                    width: "100%",
                    padding: isRotatedMobile ? "6px" : "8px",
                    background: gameOver ? "rgba(100,100,100,0.2)" : "rgba(138,43,226,0.3)",
                    border: "1px solid rgba(138,43,226,0.4)",
                    borderRadius: "6px",
                    color: gameOver ? "rgba(255,255,255,0.3)" : "#fff",
                    fontSize: isRotatedMobile ? "10px" : "13px",
                    fontWeight: 700,
                    cursor: gameOver ? "not-allowed" : "pointer",
                    transition: "all 0.2s ease",
                  }}
                >
                  Random Pick
                </button>

                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: isRotatedMobile ? "6px 8px" : "8px 12px",
                  background: profit > 0 ? "rgba(39,174,96,0.1)" : profit < 0 ? "rgba(231,76,60,0.1)" : "rgba(255,255,255,0.03)",
                  borderRadius: "6px",
                  border: `1px solid ${profit > 0 ? "rgba(39,174,96,0.3)" : profit < 0 ? "rgba(231,76,60,0.3)" : "rgba(255,255,255,0.1)"}`,
                }}>
                  <div>
                    <div style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "7px" : "10px" }}>Multiplier</div>
                    <div style={{ color: "#FFD700", fontWeight: 700, fontSize: isRotatedMobile ? "12px" : "18px" }}>
                      {currentMultiplier.toFixed(2)}×
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "7px" : "10px" }}>Profit</div>
                    <div style={{
                      color: profit > 0 ? "#27ae60" : profit < 0 ? "#e74c3c" : "#FFD700",
                      fontWeight: 700,
                      fontSize: isRotatedMobile ? "11px" : "16px",
                    }}>
                      {profit > 0 ? "+" : ""}{profit.toFixed(2)}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleCashout}
                  disabled={gameOver || safeRevealed === 0}
                  style={{
                    width: "100%",
                    padding: isRotatedMobile ? "8px" : "12px",
                    background: gameOver || safeRevealed === 0
                      ? "rgba(100,100,100,0.2)"
                      : "linear-gradient(180deg, #27ae60 0%, #1e8449 100%)",
                    border: "none",
                    borderRadius: "8px",
                    color: gameOver || safeRevealed === 0 ? "rgba(255,255,255,0.3)" : "#fff",
                    fontSize: isRotatedMobile ? "11px" : "14px",
                    fontWeight: 800,
                    cursor: gameOver || safeRevealed === 0 ? "not-allowed" : "pointer",
                    letterSpacing: "1px",
                    boxShadow: gameOver || safeRevealed === 0 ? "none" : "0 4px 15px rgba(39,174,96,0.3)",
                    transition: "all 0.2s ease",
                  }}
                >
                  CASHOUT {safeRevealed > 0 && !gameOver ? `${(betLockedRef.current * currentMultiplier).toFixed(2)}` : ""}
                </button>
              </>
            )}
          </div>
        )}

        <div style={{
          width: mobileLayout ? "min(85vw, 85vh)" : isRotatedMobile ? "55vh" : "500px",
          height: mobileLayout ? "min(85vw, 85vh)" : isRotatedMobile ? "55vh" : "500px",
          maxWidth: mobileLayout ? "400px" : isRotatedMobile ? "55vh" : "500px",
          maxHeight: mobileLayout ? "400px" : isRotatedMobile ? "55vh" : "500px",
          display: "grid",
          gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
          gap: mobileLayout ? "5px" : isRotatedMobile ? "4px" : "8px",
          padding: mobileLayout ? "8px" : isRotatedMobile ? "6px" : "12px",
          background: "rgba(10,5,30,0.6)",
          borderRadius: mobileLayout ? "14px" : isRotatedMobile ? "10px" : "16px",
          border: "1px solid rgba(255,215,0,0.15)",
          boxShadow: "0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
          flexShrink: 0,
        }}>
          {tiles.map((tile, index) => {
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
                  borderRadius: mobileLayout ? "8px" : isRotatedMobile ? "6px" : "10px",
                  cursor: gameActive && !tile.revealed && !gameOver ? "pointer" : "default",
                  overflow: "hidden",
                  aspectRatio: "1",
                  transition: "transform 0.15s ease",
                  transform: tile.animating ? "scale(0.9)" : "scale(1)",
                  background: isRevealed
                    ? showMine
                      ? "rgba(231,76,60,0.15)"
                      : "rgba(39,174,96,0.1)"
                    : "rgba(30,20,60,0.8)",
                  border: `1px solid ${
                    showMine ? "rgba(231,76,60,0.4)"
                    : showSafe ? "rgba(255,215,0,0.3)"
                    : "rgba(255,215,0,0.1)"
                  }`,
                  boxShadow: showSafe
                    ? "0 0 15px rgba(255,215,0,0.2), inset 0 0 10px rgba(255,215,0,0.05)"
                    : showMine
                    ? "0 0 15px rgba(231,76,60,0.3)"
                    : "0 2px 8px rgba(0,0,0,0.3)",
                }}
              >
                <img
                  src={
                    showMine ? "/images/mines/mine.png"
                    : showSafe ? "/images/mines/safe.png"
                    : showUnrevealed ? "/images/mines/safe.png"
                    : "/images/mines/closed.png"
                  }
                  alt=""
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    padding: mobileLayout ? "2px" : isRotatedMobile ? "2px" : "4px",
                    opacity: showUnrevealed ? 0.3 : 1,
                    transition: "opacity 0.3s ease, transform 0.3s ease",
                    transform: (showSafe || showMine) ? "scale(1.05)" : "scale(1)",
                    filter: showMine ? "drop-shadow(0 0 12px rgba(231,76,60,0.8))" : showSafe ? "drop-shadow(0 0 10px rgba(255,215,0,0.5))" : "drop-shadow(0 0 4px rgba(255,215,0,0.15))",
                  }}
                  draggable={false}
                />

                {showSafe && tile.animating && (
                  <img
                    src="/images/mines/sparkle.png"
                    alt=""
                    style={{
                      position: "absolute",
                      inset: "-20%",
                      width: "140%",
                      height: "140%",
                      objectFit: "contain",
                      pointerEvents: "none",
                      opacity: 0.7,
                      animation: "sparkleAnim 0.6s ease-out forwards",
                    }}
                  />
                )}

                {showMine && tile.animating && (
                  <img
                    src="/images/mines/explosion.png"
                    alt=""
                    style={{
                      position: "absolute",
                      inset: "-30%",
                      width: "160%",
                      height: "160%",
                      objectFit: "contain",
                      pointerEvents: "none",
                      animation: "explosionAnim 0.8s ease-out forwards",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {mobileLayout && (
          <div style={{
            width: "100%",
            maxWidth: "400px",
            background: "linear-gradient(180deg, rgba(20,12,50,0.95) 0%, rgba(10,6,30,0.98) 100%)",
            border: "1px solid rgba(255,215,0,0.2)",
            borderRadius: "12px",
            padding: "10px 12px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            boxShadow: "0 4px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
            flexShrink: 0,
          }}>
            <div style={{ display: "flex", gap: "6px", alignItems: "stretch" }}>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "3px" }}>
                <label style={{ color: "rgba(255,255,255,0.5)", fontSize: "10px" }}>Bet</label>
                <div style={{ display: "flex", gap: "4px", flex: 1 }}>
                  <input
                    type="number"
                    value={betAmount}
                    onChange={e => setBetAmount(Math.max(0, Number(e.target.value)))}
                    disabled={gameActive}
                    style={{
                      flex: 1,
                      background: "rgba(0,0,0,0.5)",
                      border: "1px solid rgba(255,215,0,0.2)",
                      borderRadius: "6px",
                      padding: "6px 8px",
                      color: "#FFD700",
                      fontSize: "14px",
                      fontWeight: 700,
                      outline: "none",
                      minWidth: 0,
                    }}
                  />
                  <button onClick={() => setBetAmount(b => Math.max(1, Math.floor(b / 2)))} disabled={gameActive}
                    style={{
                      background: "rgba(255,215,0,0.1)",
                      border: "1px solid rgba(255,215,0,0.2)",
                      borderRadius: "6px",
                      color: "#FFD700",
                      padding: "4px 8px",
                      cursor: gameActive ? "not-allowed" : "pointer",
                      fontSize: "12px",
                      fontWeight: 700,
                      opacity: gameActive ? 0.4 : 1,
                    }}>½</button>
                  <button onClick={() => setBetAmount(b => Math.min(balance, b * 2))} disabled={gameActive}
                    style={{
                      background: "rgba(255,215,0,0.1)",
                      border: "1px solid rgba(255,215,0,0.2)",
                      borderRadius: "6px",
                      color: "#FFD700",
                      padding: "4px 8px",
                      cursor: gameActive ? "not-allowed" : "pointer",
                      fontSize: "12px",
                      fontWeight: 700,
                      opacity: gameActive ? 0.4 : 1,
                    }}>2×</button>
                </div>
              </div>
              <div style={{ width: "70px", display: "flex", flexDirection: "column", gap: "3px" }}>
                <label style={{ color: "rgba(255,255,255,0.5)", fontSize: "10px" }}>Mines</label>
                <select
                  value={mineCount}
                  onChange={e => setMineCount(Number(e.target.value))}
                  disabled={gameActive}
                  style={{
                    width: "100%",
                    background: "rgba(0,0,0,0.5)",
                    border: "1px solid rgba(255,215,0,0.2)",
                    borderRadius: "6px",
                    padding: "6px 4px",
                    color: "#FFD700",
                    fontSize: "14px",
                    fontWeight: 700,
                    outline: "none",
                    cursor: gameActive ? "not-allowed" : "pointer",
                    flex: 1,
                  }}
                >
                  {MINE_OPTIONS.map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>

            {gameActive && (
              <div style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
              }}>
                <div style={{
                  flex: 1,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "6px 10px",
                  background: profit > 0 ? "rgba(39,174,96,0.1)" : profit < 0 ? "rgba(231,76,60,0.1)" : "rgba(255,255,255,0.03)",
                  borderRadius: "6px",
                  border: `1px solid ${profit > 0 ? "rgba(39,174,96,0.3)" : profit < 0 ? "rgba(231,76,60,0.3)" : "rgba(255,255,255,0.1)"}`,
                }}>
                  <div>
                    <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Multiplier</div>
                    <div style={{ color: "#FFD700", fontWeight: 700, fontSize: "14px" }}>
                      {currentMultiplier.toFixed(2)}×
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Profit</div>
                    <div style={{
                      color: profit > 0 ? "#27ae60" : profit < 0 ? "#e74c3c" : "#FFD700",
                      fontWeight: 700,
                      fontSize: "13px",
                    }}>
                      {profit > 0 ? "+" : ""}{profit.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div style={{
                  padding: "6px 10px",
                  background: "rgba(255,215,0,0.05)",
                  borderRadius: "6px",
                  border: "1px solid rgba(255,215,0,0.1)",
                  textAlign: "center",
                }}>
                  <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "8px" }}>Gems</div>
                  <div style={{ color: "#FFD700", fontWeight: 700, fontSize: "13px" }}>{gemsCount}</div>
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: "8px" }}>
              {!gameActive ? (
                <button
                  onClick={startGame}
                  disabled={betAmount > balance || betAmount <= 0}
                  style={{
                    flex: 1,
                    padding: "12px",
                    background: betAmount > balance || betAmount <= 0
                      ? "rgba(100,100,100,0.3)"
                      : "linear-gradient(180deg, #FFD700 0%, #FF8C00 100%)",
                    border: "none",
                    borderRadius: "10px",
                    color: betAmount > balance || betAmount <= 0 ? "rgba(255,255,255,0.3)" : "#000",
                    fontSize: "16px",
                    fontWeight: 800,
                    cursor: betAmount > balance || betAmount <= 0 ? "not-allowed" : "pointer",
                    letterSpacing: "2px",
                    boxShadow: betAmount > balance || betAmount <= 0 ? "none" : "0 4px 15px rgba(255,215,0,0.3)",
                  }}
                >
                  BET
                </button>
              ) : (
                <>
                  <button
                    onClick={handleRandomPick}
                    disabled={gameOver}
                    style={{
                      flex: 1,
                      padding: "10px",
                      background: gameOver ? "rgba(100,100,100,0.2)" : "rgba(138,43,226,0.3)",
                      border: "1px solid rgba(138,43,226,0.4)",
                      borderRadius: "8px",
                      color: gameOver ? "rgba(255,255,255,0.3)" : "#fff",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: gameOver ? "not-allowed" : "pointer",
                    }}
                  >
                    Random
                  </button>
                  <button
                    onClick={handleCashout}
                    disabled={gameOver || safeRevealed === 0}
                    style={{
                      flex: 2,
                      padding: "10px",
                      background: gameOver || safeRevealed === 0
                        ? "rgba(100,100,100,0.2)"
                        : "linear-gradient(180deg, #27ae60 0%, #1e8449 100%)",
                      border: "none",
                      borderRadius: "8px",
                      color: gameOver || safeRevealed === 0 ? "rgba(255,255,255,0.3)" : "#fff",
                      fontSize: "14px",
                      fontWeight: 800,
                      cursor: gameOver || safeRevealed === 0 ? "not-allowed" : "pointer",
                      letterSpacing: "1px",
                      boxShadow: gameOver || safeRevealed === 0 ? "none" : "0 4px 15px rgba(39,174,96,0.3)",
                    }}
                  >
                    CASHOUT {safeRevealed > 0 && !gameOver ? `$${(betLockedRef.current * currentMultiplier).toFixed(2)}` : ""}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {showWinOverlay && (
        <div style={{
          position: "absolute",
          inset: 0,
          zIndex: 60,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          animation: "winOverlayIn 0.5s ease-out forwards",
        }}>
          <div style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle, rgba(39,174,96,0.25) 0%, rgba(0,0,0,0.4) 70%)",
          }} />
          <div style={{
            position: "relative",
            textAlign: "center",
            animation: "winTextPop 0.6s ease-out forwards",
          }}>
            <div style={{
              fontSize: isRotatedMobile ? "28px" : isMobile ? "36px" : "56px",
              fontWeight: 900,
              background: "linear-gradient(135deg, #FFD700, #27ae60, #FFD700)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              letterSpacing: "3px",
              filter: "drop-shadow(0 0 30px rgba(39,174,96,0.6))",
              textShadow: "0 0 40px rgba(255,215,0,0.5)",
            }}>
              YOU WIN!
            </div>
            <div style={{
              fontSize: isRotatedMobile ? "22px" : isMobile ? "28px" : "42px",
              fontWeight: 800,
              color: "#FFD700",
              marginTop: "8px",
              filter: "drop-shadow(0 0 20px rgba(255,215,0,0.5))",
              animation: "winAmountCount 1s ease-out forwards",
            }}>
              +{winDisplayAmount.toFixed(2)}
            </div>
            <div style={{
              fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "16px",
              color: "rgba(255,255,255,0.6)",
              marginTop: "4px",
              letterSpacing: "2px",
            }}>
              CREDITED TO BALANCE
            </div>
          </div>
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} style={{
              position: "absolute",
              width: isRotatedMobile ? "4px" : "6px",
              height: isRotatedMobile ? "4px" : "6px",
              borderRadius: "50%",
              background: i % 3 === 0 ? "#FFD700" : i % 3 === 1 ? "#27ae60" : "#FFA500",
              left: `${10 + Math.random() * 80}%`,
              top: `${10 + Math.random() * 80}%`,
              animation: `winParticle ${1 + Math.random() * 2}s ease-out ${Math.random() * 0.5}s forwards`,
              boxShadow: `0 0 8px ${i % 3 === 0 ? "#FFD700" : "#27ae60"}`,
            }} />
          ))}
        </div>
      )}

      {showLossOverlay && (
        <div style={{
          position: "absolute",
          inset: 0,
          zIndex: 60,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          animation: "lossOverlayIn 0.3s ease-out forwards",
        }}>
          <div style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle, rgba(231,76,60,0.3) 0%, rgba(0,0,0,0.5) 70%)",
            animation: "lossRedFlash 0.6s ease-out",
          }} />
          <div style={{
            position: "relative",
            textAlign: "center",
            animation: "lossShake 0.5s ease-out",
          }}>
            <div style={{
              fontSize: isRotatedMobile ? "26px" : isMobile ? "32px" : "52px",
              fontWeight: 900,
              color: "#e74c3c",
              letterSpacing: "3px",
              filter: "drop-shadow(0 0 25px rgba(231,76,60,0.7))",
              textShadow: "0 0 30px rgba(231,76,60,0.5)",
            }}>
              MINE HIT!
            </div>
            <div style={{
              fontSize: isRotatedMobile ? "18px" : isMobile ? "22px" : "34px",
              fontWeight: 800,
              color: "#ff6b6b",
              marginTop: "8px",
              filter: "drop-shadow(0 0 15px rgba(231,76,60,0.5))",
            }}>
              -{lossDisplayAmount.toFixed(2)}
            </div>
            <div style={{
              fontSize: isRotatedMobile ? "10px" : isMobile ? "12px" : "16px",
              color: "rgba(255,255,255,0.5)",
              marginTop: "4px",
              letterSpacing: "2px",
            }}>
              BETTER LUCK NEXT TIME
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes sparkleAnim {
          0% { transform: scale(0.3) rotate(0deg); opacity: 0; }
          50% { transform: scale(1.2) rotate(180deg); opacity: 0.8; }
          100% { transform: scale(0.8) rotate(360deg); opacity: 0; }
        }
        @keyframes explosionAnim {
          0% { transform: scale(0.2); opacity: 0; }
          30% { transform: scale(1.3); opacity: 1; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes cashoutFlash {
          0% { opacity: 0.8; }
          100% { opacity: 0; }
        }
        @keyframes winOverlayIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes winTextPop {
          0% { transform: scale(0.3); opacity: 0; }
          60% { transform: scale(1.15); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes winAmountCount {
          0% { transform: translateY(20px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes winParticle {
          0% { transform: translate(0, 0) scale(1); opacity: 1; }
          100% { transform: translate(${Math.random() > 0.5 ? '' : '-'}${30 + Math.random() * 60}px, -${50 + Math.random() * 100}px) scale(0); opacity: 0; }
        }
        @keyframes lossOverlayIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes lossRedFlash {
          0% { background: radial-gradient(circle, rgba(231,76,60,0.6) 0%, rgba(0,0,0,0.7) 70%); }
          50% { background: radial-gradient(circle, rgba(231,76,60,0.15) 0%, rgba(0,0,0,0.3) 70%); }
          100% { background: radial-gradient(circle, rgba(231,76,60,0.3) 0%, rgba(0,0,0,0.5) 70%); }
        }
        @keyframes lossShake {
          0%, 100% { transform: translateX(0); }
          10% { transform: translateX(-8px); }
          20% { transform: translateX(8px); }
          30% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          50% { transform: translateX(-4px); }
          60% { transform: translateX(4px); }
          70% { transform: translateX(-2px); }
          80% { transform: translateX(2px); }
        }
      `}</style>
    </div>
  );
}