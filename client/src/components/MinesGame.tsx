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
        setTimeout(() => setShowCashoutFlash(false), 1500);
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
    setTimeout(() => setShowCashoutFlash(false), 1500);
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

  const panelWidth = isRotatedMobile ? "28vw" : isMobile ? "30vw" : "280px";
  const gridAreaSize = isRotatedMobile ? "60vh" : isMobile ? "58vw" : "500px";

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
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

      <button
        onClick={onBack}
        style={{
          position: "absolute",
          top: isRotatedMobile ? "4px" : "8px",
          left: isRotatedMobile ? "4px" : "8px",
          background: "rgba(15,8,40,0.9)",
          border: "1px solid rgba(255,215,0,0.3)",
          borderRadius: "8px",
          padding: isRotatedMobile ? "4px 8px" : "6px 12px",
          color: "#fff",
          cursor: "pointer",
          fontSize: isRotatedMobile ? "10px" : "12px",
          display: "flex",
          alignItems: "center",
          gap: "4px",
          backdropFilter: "blur(10px)",
          zIndex: 50,
        }}
      >
        <span>←</span>
      </button>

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
        zIndex: 10,
        display: "flex",
        gap: isRotatedMobile ? "8px" : isMobile ? "10px" : "20px",
        alignItems: "flex-start",
        maxWidth: "100%",
        padding: isRotatedMobile ? "4px" : isMobile ? "6px" : "20px",
      }}>

        <div style={{
          width: panelWidth,
          minWidth: isRotatedMobile ? "140px" : isMobile ? "160px" : "260px",
          maxWidth: isRotatedMobile ? "200px" : isMobile ? "220px" : "280px",
          background: "linear-gradient(180deg, rgba(20,12,50,0.95) 0%, rgba(10,6,30,0.98) 100%)",
          border: "1px solid rgba(255,215,0,0.2)",
          borderRadius: isRotatedMobile ? "8px" : "12px",
          padding: isRotatedMobile ? "8px" : isMobile ? "10px" : "16px",
          display: "flex",
          flexDirection: "column",
          gap: isRotatedMobile ? "5px" : isMobile ? "6px" : "10px",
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
              fontSize: isRotatedMobile ? "9px" : isMobile ? "10px" : "12px",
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
              fontSize: isRotatedMobile ? "9px" : isMobile ? "10px" : "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}>Auto</button>
          </div>

          <div>
            <label style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "8px" : isMobile ? "9px" : "11px", marginBottom: "3px", display: "block" }}>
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
                  fontSize: isRotatedMobile ? "11px" : isMobile ? "12px" : "14px",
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
            <label style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "8px" : isMobile ? "9px" : "11px", marginBottom: "3px", display: "block" }}>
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
                fontSize: isRotatedMobile ? "11px" : isMobile ? "12px" : "14px",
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
            <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "8px" : isMobile ? "9px" : "11px" }}>Gems</span>
            <span style={{ color: "#FFD700", fontWeight: 700, fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "13px" }}>{gemsCount}</span>
          </div>

          {!gameActive ? (
            <button
              onClick={startGame}
              disabled={betAmount > balance || betAmount <= 0}
              style={{
                width: "100%",
                padding: isRotatedMobile ? "8px" : isMobile ? "10px" : "12px",
                background: betAmount > balance || betAmount <= 0
                  ? "rgba(100,100,100,0.3)"
                  : "linear-gradient(180deg, #FFD700 0%, #FF8C00 100%)",
                border: "none",
                borderRadius: "8px",
                color: betAmount > balance || betAmount <= 0 ? "rgba(255,255,255,0.3)" : "#000",
                fontSize: isRotatedMobile ? "12px" : isMobile ? "13px" : "16px",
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
                  padding: isRotatedMobile ? "6px" : isMobile ? "7px" : "8px",
                  background: gameOver ? "rgba(100,100,100,0.2)" : "rgba(138,43,226,0.3)",
                  border: "1px solid rgba(138,43,226,0.4)",
                  borderRadius: "6px",
                  color: gameOver ? "rgba(255,255,255,0.3)" : "#fff",
                  fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "13px",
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
                  <div style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "7px" : isMobile ? "8px" : "10px" }}>Multiplier</div>
                  <div style={{ color: "#FFD700", fontWeight: 700, fontSize: isRotatedMobile ? "12px" : isMobile ? "14px" : "18px" }}>
                    {currentMultiplier.toFixed(2)}×
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "7px" : isMobile ? "8px" : "10px" }}>Profit</div>
                  <div style={{
                    color: profit > 0 ? "#27ae60" : profit < 0 ? "#e74c3c" : "#FFD700",
                    fontWeight: 700,
                    fontSize: isRotatedMobile ? "11px" : isMobile ? "13px" : "16px",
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
                  padding: isRotatedMobile ? "8px" : isMobile ? "10px" : "12px",
                  background: gameOver || safeRevealed === 0
                    ? "rgba(100,100,100,0.2)"
                    : "linear-gradient(180deg, #27ae60 0%, #1e8449 100%)",
                  border: "none",
                  borderRadius: "8px",
                  color: gameOver || safeRevealed === 0 ? "rgba(255,255,255,0.3)" : "#fff",
                  fontSize: isRotatedMobile ? "11px" : isMobile ? "12px" : "14px",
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

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            padding: isRotatedMobile ? "4px 6px" : "6px 10px",
            background: "rgba(0,0,0,0.3)",
            borderRadius: "6px",
            border: "1px solid rgba(255,255,255,0.05)",
          }}>
            <span style={{ color: "rgba(255,255,255,0.4)", fontSize: isRotatedMobile ? "8px" : isMobile ? "9px" : "11px" }}>Balance</span>
            <span style={{ color: "#FFD700", fontWeight: 700, fontSize: isRotatedMobile ? "10px" : isMobile ? "11px" : "13px" }}>
              {balance.toFixed(2)}
            </span>
          </div>

          {lastWin > 0 && (
            <div style={{
              textAlign: "center",
              padding: isRotatedMobile ? "4px" : "6px",
              background: "rgba(39,174,96,0.15)",
              borderRadius: "6px",
              border: "1px solid rgba(39,174,96,0.3)",
            }}>
              <div style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "7px" : isMobile ? "8px" : "10px" }}>Last Win</div>
              <div style={{ color: "#27ae60", fontWeight: 700, fontSize: isRotatedMobile ? "12px" : isMobile ? "14px" : "18px" }}>
                +{lastWin.toFixed(2)}
              </div>
            </div>
          )}
        </div>

        <div style={{
          width: gridAreaSize,
          height: gridAreaSize,
          maxWidth: isRotatedMobile ? "55vh" : isMobile ? "55vw" : "500px",
          maxHeight: isRotatedMobile ? "55vh" : isMobile ? "55vw" : "500px",
          display: "grid",
          gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
          gap: isRotatedMobile ? "4px" : isMobile ? "5px" : "8px",
          padding: isRotatedMobile ? "6px" : isMobile ? "8px" : "12px",
          background: "rgba(10,5,30,0.6)",
          borderRadius: isRotatedMobile ? "10px" : "16px",
          border: "1px solid rgba(255,215,0,0.15)",
          boxShadow: "0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,215,0,0.1)",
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
                  borderRadius: isRotatedMobile ? "6px" : "10px",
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
                    padding: isRotatedMobile ? "6px" : isMobile ? "8px" : "12px",
                    opacity: showUnrevealed ? 0.3 : 1,
                    transition: "opacity 0.3s ease",
                    filter: showMine ? "drop-shadow(0 0 8px rgba(231,76,60,0.6))" : showSafe ? "drop-shadow(0 0 8px rgba(255,215,0,0.4))" : "none",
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
      </div>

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
      `}</style>
    </div>
  );
}