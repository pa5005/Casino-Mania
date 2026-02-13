import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useSlots } from "../lib/stores/useSlots";
import { useAudio } from "../lib/stores/useAudio";

const HOUSE_EDGE = 0.04;

function calculateWinChance(rollOver: number): number {
  return Math.max(0.01, Math.min(99.99, 100 - rollOver));
}

function calculateMultiplier(winChance: number): number {
  if (winChance <= 0) return 0;
  return parseFloat(((100 / winChance) * (1 - HOUSE_EDGE)).toFixed(4));
}

function calculateRollOverFromMultiplier(multiplier: number): number {
  if (multiplier <= 1) return 98;
  const winChance = (100 * (1 - HOUSE_EDGE)) / multiplier;
  return parseFloat((100 - winChance).toFixed(2));
}

function calculateRollOverFromWinChance(winChance: number): number {
  return parseFloat((100 - winChance).toFixed(2));
}

export default function DiceGame({ onBack }: { onBack: () => void }) {
  const balance = useSlots(s => s.balance);
  const { playHit, playSuccess } = useAudio();

  const [betAmount, setBetAmount] = useState(10);
  const [rollOver, setRollOver] = useState(50.50);
  const [winChance, setWinChance] = useState(calculateWinChance(50.50));
  const [multiplier, setMultiplier] = useState(calculateMultiplier(calculateWinChance(50.50)));
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [won, setWon] = useState<boolean | null>(null);
  const [profit, setProfit] = useState(0);
  const [autoMode, setAutoMode] = useState(false);
  const [showWinFlash, setShowWinFlash] = useState(false);
  const [showLoseFlash, setShowLoseFlash] = useState(false);
  const [animatedResult, setAnimatedResult] = useState<number | null>(null);
  const [history, setHistory] = useState<{ value: number; won: boolean }[]>([]);
  const [shakeIntensity, setShakeIntensity] = useState(0);
  const animIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (animIntervalRef.current) clearTimeout(animIntervalRef.current as any);
    };
  }, []);

  const updateRollOver = useCallback((val: number) => {
    const clamped = Math.max(2, Math.min(98, val));
    setRollOver(parseFloat(clamped.toFixed(2)));
    const wc = calculateWinChance(clamped);
    setWinChance(parseFloat(wc.toFixed(4)));
    setMultiplier(calculateMultiplier(wc));
  }, []);

  const updateMultiplier = useCallback((val: number) => {
    const clamped = Math.max(1.0102, Math.min(990, val));
    setMultiplier(parseFloat(clamped.toFixed(4)));
    const ro = calculateRollOverFromMultiplier(clamped);
    setRollOver(ro);
    setWinChance(calculateWinChance(ro));
  }, []);

  const updateWinChance = useCallback((val: number) => {
    const clamped = Math.max(2, Math.min(98, val));
    setWinChance(parseFloat(clamped.toFixed(4)));
    const ro = calculateRollOverFromWinChance(clamped);
    setRollOver(ro);
    setMultiplier(calculateMultiplier(clamped));
  }, []);

  const doRoll = useCallback(() => {
    if (rolling) return;
    const currentBalance = useSlots.getState().balance;
    if (betAmount > currentBalance || betAmount <= 0) return;

    useSlots.setState(s => ({ balance: s.balance - betAmount }));
    setRolling(true);
    setResult(null);
    setWon(null);
    setAnimatedResult(null);
    setShakeIntensity(0);

    const localRollOver = rollOver;
    const localMultiplier = multiplier;
    const localBet = betAmount;
    const finalResult = parseFloat((Math.random() * 99.99).toFixed(2));

    const totalSteps = 16;
    let step = 0;

    const delays = Array.from({ length: totalSteps }, (_, i) => {
      if (i < 6) return 50;
      if (i < 10) return 70 + (i - 6) * 20;
      return 150 + (i - 10) * 50;
    });

    const runStep = () => {
      step++;
      const progress = step / totalSteps;

      if (step < totalSteps) {
        const nearFinal = progress > 0.7;
        let randVal: number;
        if (nearFinal) {
          const jitter = (1 - progress) * 40;
          randVal = finalResult + (Math.random() - 0.5) * jitter;
          randVal = Math.max(0, Math.min(99.99, randVal));
        } else {
          randVal = Math.random() * 99.99;
        }
        setAnimatedResult(parseFloat(randVal.toFixed(2)));

        if (progress > 0.5) {
          setShakeIntensity(Math.min(6, (progress - 0.5) * 12));
        }

        animIntervalRef.current = setTimeout(runStep, delays[step]) as any;
      } else {
        setShakeIntensity(0);
        const isWin = finalResult > localRollOver;
        const winAmount = isWin ? localBet * localMultiplier : 0;

        if (isWin) {
          useSlots.setState(s => ({ balance: s.balance + winAmount, lastWin: winAmount }));
          setProfit(winAmount - localBet);
          setShowWinFlash(true);
          setTimeout(() => setShowWinFlash(false), 1200);
          playSuccess();
        } else {
          setProfit(-localBet);
          setShowLoseFlash(true);
          setTimeout(() => setShowLoseFlash(false), 1200);
          playHit();
        }

        setResult(finalResult);
        setAnimatedResult(finalResult);
        setWon(isWin);
        setRolling(false);
        setHistory(prev => [{ value: finalResult, won: isWin }, ...prev].slice(0, 20));
      }
    };

    animIntervalRef.current = setTimeout(runStep, delays[0]) as any;
  }, [rolling, betAmount, rollOver, multiplier, playHit, playSuccess]);

  const [vw, setVw] = useState(() => typeof window !== "undefined" ? window.innerWidth : 800);
  const [vh, setVh] = useState(() => typeof window !== "undefined" ? window.innerHeight : 600);

  useEffect(() => {
    const handle = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
    };
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const isRotatedMobile = useMemo(() => {
    const minDim = Math.min(vw, vh);
    return minDim < 500;
  }, [vw, vh]);

  const isMobile = vw < 768;

  const bgParticles = useMemo(() => Array.from({ length: 20 }).map((_, i) => ({
    left: Math.random() * 100,
    size: 3 + Math.random() * 6,
    duration: 10 + Math.random() * 15,
    delay: Math.random() * 12,
    driftX: -30 + Math.random() * 60,
    color: ["#ffd700", "#ff69b4", "#8a2be2", "#4a9eff", "#ff6b6b"][Math.floor(Math.random() * 5)],
    opacity: 0.3 + Math.random() * 0.5,
  })), []);

  const displayResult = animatedResult ?? result;
  const sliderPercent = displayResult !== null ? displayResult : 50;
  const rollOverPercent = rollOver;

  const profitOnWin = betAmount * multiplier - betAmount;

  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "linear-gradient(135deg, #1a0533 0%, #2d1150 30%, #1e0a3a 60%, #0d0520 100%)",
      fontFamily: "'Inter', sans-serif",
      display: "flex",
      flexDirection: "column",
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
          animation: `diceParticle ${p.duration}s ${p.delay}s linear infinite`,
          pointerEvents: "none",
          zIndex: 1,
          ["--drift" as any]: `${p.driftX}px`,
        }} />
      ))}

      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.12) 0%, transparent 60%)",
        pointerEvents: "none",
        zIndex: 1,
      }} />

      <div style={{
        position: "relative",
        zIndex: 10,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: isRotatedMobile ? "4px 8px" : isMobile ? "8px 12px" : "16px 24px",
      }}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: isRotatedMobile ? "4px" : "8px",
          flexShrink: 0,
        }}>
          <button onClick={onBack} style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: "10px",
            color: "#fff",
            padding: isMobile ? "10px 18px" : "8px 16px",
            fontSize: isMobile ? "16px" : "14px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            minHeight: isMobile ? "44px" : "auto",
            minWidth: isMobile ? "44px" : "auto",
          }}>
            <span style={{ fontSize: isMobile ? "22px" : "18px", lineHeight: 1 }}>&#8592;</span>
            <span style={{ fontWeight: 600 }}>Lobby</span>
          </button>

          <div style={{
            background: "linear-gradient(135deg, rgba(15,8,40,0.92), rgba(25,12,55,0.92))",
            border: "1px solid rgba(255,215,0,0.4)",
            borderRadius: "20px",
            padding: isRotatedMobile ? "3px 10px" : "5px 16px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}>
            <span style={{ fontSize: isRotatedMobile ? "12px" : "15px" }}>💰</span>
            <span style={{
              color: "#ffd700",
              fontSize: isRotatedMobile ? "12px" : "15px",
              fontWeight: "bold",
            }}>
              ${balance.toFixed(2)}
            </span>
          </div>
        </div>

        {history.length > 0 && (
          <div style={{
            display: "flex",
            gap: "4px",
            flexWrap: "nowrap",
            overflowX: "auto",
            marginBottom: isRotatedMobile ? "3px" : "6px",
            flexShrink: 0,
            scrollbarWidth: "none",
          }}>
            {history.slice(0, isRotatedMobile ? 8 : 12).map((h, i) => (
              <div key={i} style={{
                padding: isRotatedMobile ? "2px 6px" : "3px 8px",
                borderRadius: "12px",
                fontSize: isRotatedMobile ? "9px" : "11px",
                fontWeight: "bold",
                background: h.won
                  ? "linear-gradient(135deg, rgba(46,204,113,0.3), rgba(46,204,113,0.15))"
                  : "linear-gradient(135deg, rgba(231,76,60,0.3), rgba(231,76,60,0.15))",
                color: h.won ? "#2ecc71" : "#e74c3c",
                border: `1px solid ${h.won ? "rgba(46,204,113,0.4)" : "rgba(231,76,60,0.4)"}`,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}>
                {h.value.toFixed(2)}
              </div>
            ))}
          </div>
        )}

        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: isRotatedMobile ? "row" : "column",
          gap: isRotatedMobile ? "8px" : "12px",
          minHeight: 0,
        }}>
          <div style={{
            ...(isRotatedMobile ? {
              width: "38%",
              minWidth: "150px",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            } : {
              display: "flex",
              flexDirection: "column",
              gap: isMobile ? "6px" : "10px",
            }),
            flexShrink: 0,
          }}>
            <div style={{
              display: "flex",
              gap: "2px",
              borderRadius: "8px",
              overflow: "hidden",
              background: "rgba(0,0,0,0.3)",
              border: "1px solid rgba(138,43,226,0.3)",
            }}>
              {["Manual", "Auto"].map(mode => (
                <button key={mode} onClick={() => setAutoMode(mode === "Auto")} style={{
                  flex: 1,
                  padding: isRotatedMobile ? "5px" : "8px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: "bold",
                  fontSize: isRotatedMobile ? "10px" : "13px",
                  background: (mode === "Manual" && !autoMode) || (mode === "Auto" && autoMode)
                    ? "linear-gradient(135deg, #8a2be2, #6a1b9a)"
                    : "transparent",
                  color: (mode === "Manual" && !autoMode) || (mode === "Auto" && autoMode) ? "#fff" : "rgba(255,255,255,0.5)",
                  transition: "all 0.3s ease",
                }}>
                  {mode}
                </button>
              ))}
            </div>

            <div style={{
              background: "rgba(0,0,0,0.25)",
              borderRadius: "8px",
              padding: isRotatedMobile ? "6px" : "10px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "4px",
              }}>
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "9px" : "11px" }}>
                  Bet Amount
                </span>
              </div>
              <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                <div style={{
                  flex: 1,
                  background: "rgba(0,0,0,0.3)",
                  borderRadius: "6px",
                  padding: isRotatedMobile ? "5px 8px" : "7px 10px",
                  display: "flex",
                  alignItems: "center",
                  border: "1px solid rgba(255,255,255,0.1)",
                }}>
                  <span style={{ color: "#ffd700", fontSize: isRotatedMobile ? "11px" : "14px", marginRight: "4px" }}>$</span>
                  <input
                    type="number"
                    value={betAmount}
                    onChange={e => setBetAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                    disabled={rolling}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#fff",
                      fontSize: isRotatedMobile ? "12px" : "15px",
                      fontWeight: "bold",
                      width: "100%",
                      outline: "none",
                    }}
                  />
                </div>
                <button onClick={() => setBetAmount(prev => Math.max(1, prev / 2))} disabled={rolling}
                  style={{
                    background: "rgba(138,43,226,0.3)",
                    border: "1px solid rgba(138,43,226,0.4)",
                    borderRadius: "6px",
                    color: "#fff",
                    padding: isRotatedMobile ? "4px 6px" : "6px 10px",
                    cursor: rolling ? "not-allowed" : "pointer",
                    fontSize: isRotatedMobile ? "10px" : "12px",
                    fontWeight: "bold",
                  }}>½</button>
                <button onClick={() => setBetAmount(prev => Math.min(balance, prev * 2))} disabled={rolling}
                  style={{
                    background: "rgba(138,43,226,0.3)",
                    border: "1px solid rgba(138,43,226,0.4)",
                    borderRadius: "6px",
                    color: "#fff",
                    padding: isRotatedMobile ? "4px 6px" : "6px 10px",
                    cursor: rolling ? "not-allowed" : "pointer",
                    fontSize: isRotatedMobile ? "10px" : "12px",
                    fontWeight: "bold",
                  }}>2x</button>
              </div>
            </div>

            <button
              onClick={doRoll}
              disabled={rolling || betAmount > balance || betAmount <= 0}
              style={{
                width: "100%",
                padding: isRotatedMobile ? "8px" : "14px",
                borderRadius: "8px",
                border: "none",
                cursor: rolling || betAmount > balance ? "not-allowed" : "pointer",
                fontWeight: "900",
                fontSize: isRotatedMobile ? "13px" : "18px",
                letterSpacing: "2px",
                textTransform: "uppercase",
                background: rolling
                  ? "rgba(100,100,100,0.4)"
                  : "linear-gradient(135deg, #ffd700, #ff8c00, #ffd700)",
                backgroundSize: "200% 100%",
                color: rolling ? "rgba(255,255,255,0.5)" : "#000",
                boxShadow: rolling ? "none" : "0 4px 20px rgba(255,215,0,0.4)",
                transition: "all 0.3s ease",
                animation: !rolling ? "diceBtnShimmer 2s linear infinite" : "none",
              }}
            >
              {rolling ? "Rolling..." : "Bet"}
            </button>

            <div style={{
              background: "rgba(0,0,0,0.25)",
              borderRadius: "8px",
              padding: isRotatedMobile ? "6px" : "10px",
              border: "1px solid rgba(138,43,226,0.2)",
            }}>
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: isRotatedMobile ? "9px" : "11px" }}>
                Profit on Win
              </span>
              <div style={{
                color: "#2ecc71",
                fontSize: isRotatedMobile ? "13px" : "16px",
                fontWeight: "bold",
                marginTop: "2px",
              }}>
                ${profitOnWin.toFixed(2)}
              </div>
            </div>
          </div>

          <div style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: isRotatedMobile ? "8px" : "16px",
            minHeight: 0,
          }}>
            <div style={{
              background: "rgba(0,0,0,0.3)",
              borderRadius: isRotatedMobile ? "10px" : "16px",
              padding: isRotatedMobile ? "12px 10px" : isMobile ? "20px 16px" : "30px 24px",
              border: rolling ? "1px solid rgba(255,215,0,0.4)" : "1px solid rgba(138,43,226,0.25)",
              position: "relative",
              overflow: "hidden",
              transform: shakeIntensity > 0
                ? `translate(${(Math.random() - 0.5) * shakeIntensity}px, ${(Math.random() - 0.5) * shakeIntensity}px)`
                : "none",
              transition: shakeIntensity > 0 ? "none" : "border-color 0.3s ease",
              boxShadow: rolling
                ? `0 0 ${20 + shakeIntensity * 3}px rgba(138,43,226,${0.2 + shakeIntensity * 0.05}), inset 0 0 30px rgba(138,43,226,0.1)`
                : "none",
            }}>
              {showWinFlash && (
                <div style={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: "rgba(46,204,113,0.15)",
                  animation: "diceFlash 0.8s ease-out",
                  pointerEvents: "none",
                  zIndex: 5,
                }} />
              )}
              {showLoseFlash && (
                <div style={{
                  position: "absolute",
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: "rgba(231,76,60,0.15)",
                  animation: "diceFlash 0.8s ease-out",
                  pointerEvents: "none",
                  zIndex: 5,
                }} />
              )}

              {rolling && animatedResult !== null && (
                <div style={{
                  textAlign: "center",
                  marginBottom: isRotatedMobile ? "6px" : "12px",
                }}>
                  <div style={{
                    fontSize: isRotatedMobile ? "28px" : isMobile ? "38px" : "52px",
                    fontWeight: "900",
                    color: "#ffd700",
                    textShadow: `0 0 ${15 + shakeIntensity * 4}px rgba(255,215,0,${0.4 + shakeIntensity * 0.08}), 0 0 ${30 + shakeIntensity * 6}px rgba(138,43,226,0.3)`,
                    letterSpacing: "3px",
                    animation: "dicePulseGlow 0.3s ease-in-out infinite alternate",
                    transform: `scale(${1 + shakeIntensity * 0.02})`,
                  }}>
                    {animatedResult.toFixed(2)}
                  </div>
                </div>
              )}

              {!rolling && result !== null && won !== null && (
                <div style={{
                  textAlign: "center",
                  marginBottom: isRotatedMobile ? "6px" : "12px",
                }}>
                  <div style={{
                    fontSize: isRotatedMobile ? "28px" : isMobile ? "38px" : "52px",
                    fontWeight: "900",
                    color: won ? "#2ecc71" : "#e74c3c",
                    textShadow: won
                      ? "0 0 25px rgba(46,204,113,0.7), 0 0 50px rgba(46,204,113,0.3)"
                      : "0 0 25px rgba(231,76,60,0.7), 0 0 50px rgba(231,76,60,0.3)",
                    animation: "diceResultPop 0.5s cubic-bezier(0.34,1.56,0.64,1)",
                  }}>
                    {result.toFixed(2)}
                  </div>
                  <div style={{
                    fontSize: isRotatedMobile ? "12px" : "15px",
                    color: won ? "#2ecc71" : "#e74c3c",
                    fontWeight: "bold",
                    marginTop: "4px",
                    animation: "diceResultPop 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.1s both",
                  }}>
                    {won ? `+$${(betAmount * multiplier - betAmount).toFixed(2)}` : `-$${betAmount.toFixed(2)}`}
                  </div>
                </div>
              )}

              <div style={{ position: "relative" }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: isRotatedMobile ? "4px" : "8px",
                  fontSize: isRotatedMobile ? "9px" : "11px",
                  color: "rgba(255,255,255,0.4)",
                  fontWeight: "bold",
                }}>
                  {[0, 25, 50, 75, 100].map(n => (
                    <span key={n}>{n}</span>
                  ))}
                </div>

                <div style={{
                  position: "relative",
                  height: isRotatedMobile ? "28px" : isMobile ? "36px" : "44px",
                  borderRadius: "22px",
                  overflow: "hidden",
                  background: "rgba(0,0,0,0.4)",
                  border: "2px solid rgba(138,43,226,0.3)",
                  boxShadow: "inset 0 2px 8px rgba(0,0,0,0.5)",
                }}>
                  <div style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    height: "100%",
                    width: `${rollOverPercent}%`,
                    background: "linear-gradient(90deg, #e74c3c, #c0392b)",
                    transition: "width 0.3s ease",
                    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.3)",
                  }} />
                  <div style={{
                    position: "absolute",
                    top: 0,
                    left: `${rollOverPercent}%`,
                    right: 0,
                    height: "100%",
                    background: "linear-gradient(90deg, #27ae60, #2ecc71)",
                    transition: "left 0.3s ease",
                    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.3)",
                  }} />

                  {displayResult !== null && (
                    <div style={{
                      position: "absolute",
                      top: "50%",
                      left: `${sliderPercent}%`,
                      transform: `translate(-50%, -50%) scale(${rolling ? 1.2 + shakeIntensity * 0.05 : 1})`,
                      width: isRotatedMobile ? "24px" : isMobile ? "30px" : "38px",
                      height: isRotatedMobile ? "24px" : isMobile ? "30px" : "38px",
                      borderRadius: "8px",
                      background: rolling ? "linear-gradient(135deg, #ffd700, #ff8c00)"
                        : won === null ? "linear-gradient(135deg, #6c5ce7, #a29bfe)"
                        : won ? "linear-gradient(135deg, #2ecc71, #27ae60)"
                        : "linear-gradient(135deg, #e74c3c, #c0392b)",
                      border: rolling ? "2px solid rgba(255,215,0,0.9)" : "2px solid rgba(255,255,255,0.8)",
                      boxShadow: rolling
                        ? `0 0 ${15 + shakeIntensity * 5}px rgba(255,215,0,0.7), 0 0 ${30 + shakeIntensity * 8}px rgba(255,140,0,0.4)`
                        : `0 2px 10px rgba(0,0,0,0.5), 0 0 15px ${won ? "rgba(46,204,113,0.5)" : "rgba(231,76,60,0.5)"}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 10,
                      transition: rolling ? "none" : "left 0.3s ease, transform 0.3s ease",
                    }}>
                      <span style={{
                        color: "#fff",
                        fontSize: isRotatedMobile ? "7px" : "9px",
                        fontWeight: "900",
                      }}>
                        {displayResult.toFixed(1)}
                      </span>
                    </div>
                  )}

                  <div style={{
                    position: "absolute",
                    top: "-4px",
                    left: `${rollOverPercent}%`,
                    transform: "translateX(-50%)",
                    width: "3px",
                    height: "calc(100% + 8px)",
                    background: "#fff",
                    boxShadow: "0 0 8px rgba(255,255,255,0.6)",
                    zIndex: 5,
                    transition: "left 0.3s ease",
                  }} />
                </div>

                <input
                  type="range"
                  min="1"
                  max="98"
                  step="0.5"
                  value={rollOver}
                  onChange={e => updateRollOver(parseFloat(e.target.value))}
                  disabled={rolling}
                  style={{
                    position: "absolute",
                    top: isRotatedMobile ? "14px" : isMobile ? "18px" : "20px",
                    left: 0,
                    width: "100%",
                    height: isRotatedMobile ? "28px" : isMobile ? "36px" : "44px",
                    opacity: 0,
                    cursor: rolling ? "not-allowed" : "pointer",
                    zIndex: 20,
                    margin: 0,
                  }}
                />
              </div>
            </div>

            <div style={{
              display: "flex",
              gap: isRotatedMobile ? "4px" : "8px",
            }}>
              {[
                { label: "Multiplier", value: multiplier.toFixed(4), onChange: (v: string) => updateMultiplier(parseFloat(v) || 1.0102), suffix: "x" },
                { label: "Roll Over", value: rollOver.toFixed(2), onChange: (v: string) => updateRollOver(parseFloat(v) || 50), suffix: "" },
                { label: "Win Chance", value: winChance.toFixed(4), onChange: (v: string) => updateWinChance(parseFloat(v) || 50), suffix: "%" },
              ].map((field, idx) => (
                <div key={idx} style={{
                  flex: 1,
                  background: "rgba(0,0,0,0.25)",
                  borderRadius: "8px",
                  padding: isRotatedMobile ? "5px 6px" : "8px 10px",
                  border: "1px solid rgba(138,43,226,0.2)",
                  textAlign: "center",
                }}>
                  <div style={{
                    color: "rgba(255,255,255,0.45)",
                    fontSize: isRotatedMobile ? "8px" : "10px",
                    fontWeight: "bold",
                    marginBottom: "2px",
                    letterSpacing: "0.5px",
                  }}>
                    {field.label}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "2px" }}>
                    <input
                      type="number"
                      step="any"
                      value={field.value}
                      onChange={e => field.onChange(e.target.value)}
                      disabled={rolling}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#fff",
                        fontSize: isRotatedMobile ? "11px" : "14px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "100%",
                        outline: "none",
                      }}
                    />
                    {field.suffix && (
                      <span style={{
                        color: "rgba(255,255,255,0.4)",
                        fontSize: isRotatedMobile ? "9px" : "12px",
                        fontWeight: "bold",
                      }}>
                        {field.suffix}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes diceParticle {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: 0.6; }
          90% { opacity: 0.3; }
          100% { transform: translateY(-110vh) translateX(var(--drift)); opacity: 0; }
        }
        @keyframes diceFlash {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes dicePulseGlow {
          0% { opacity: 0.85; filter: brightness(1); }
          100% { opacity: 1; filter: brightness(1.3); }
        }
        @keyframes diceResultPop {
          0% { transform: scale(0.3) rotate(-5deg); opacity: 0; }
          50% { transform: scale(1.25) rotate(2deg); }
          70% { transform: scale(0.95) rotate(-1deg); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes diceBtnShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type="number"] {
          -moz-appearance: textfield;
        }
      `}</style>
    </div>
  );
}
