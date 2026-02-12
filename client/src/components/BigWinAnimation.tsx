import { useState, useEffect, useCallback, useMemo, useRef } from "react";

const ASSET_PATH = "/images/bigwin";

const NUMBER_IMAGES = [
  `${ASSET_PATH}/BW-Number-0.png`,
  `${ASSET_PATH}/BW-Number-1.png`,
  `${ASSET_PATH}/BW-Number-2.png`,
  `${ASSET_PATH}/BW-Number-3.png`,
  `${ASSET_PATH}/BW-Number-4.png`,
  `${ASSET_PATH}/BW-Number-5.png`,
  `${ASSET_PATH}/BW-Number-6.png`,
  `${ASSET_PATH}/BW-Number-7.png`,
  `${ASSET_PATH}/BW-Number-8.png`,
  `${ASSET_PATH}/BW-Number-9.png`,
];

interface BigWinAnimationProps {
  visible: boolean;
  winAmount: number;
  onComplete: () => void;
}

interface CoinData {
  id: number;
  x: number;
  delay: number;
  duration: number;
  size: number;
  swayAmount: number;
}

interface SparkleData {
  id: number;
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
}

export default function BigWinAnimation({ visible, winAmount, onComplete }: BigWinAnimationProps) {
  const [phase, setPhase] = useState(0);
  const [counterValue, setCounterValue] = useState(0);
  const rafRef = useRef<number>(0);
  const counterStartRef = useRef(0);
  const timeoutRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const coins = useMemo<CoinData[]>(() =>
    Array.from({ length: 35 }, (_, i) => ({
      id: i,
      x: (i * 2.9 + 1) % 100,
      delay: (i * 0.12) % 2.5,
      duration: 2.0 + (i * 0.11) % 1.5,
      size: 26 + (i * 3) % 20,
      swayAmount: 10 + (i * 5) % 25,
    })), []);

  const sparkles = useMemo<SparkleData[]>(() =>
    Array.from({ length: 24 }, (_, i) => ({
      id: i,
      x: 15 + (i * 3.1) % 70,
      y: 18 + (i * 2.9) % 40,
      size: 3 + (i * 1.2) % 5,
      delay: (i * 0.1) % 1.2,
      duration: 0.7 + (i * 0.13) % 0.9,
    })), []);

  const cleanup = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    timeoutRefs.current.forEach(t => clearTimeout(t));
    timeoutRefs.current = [];
  }, []);

  const addTimeout = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timeoutRefs.current.push(t);
    return t;
  }, []);

  useEffect(() => {
    if (!visible) {
      cleanup();
      setPhase(0);
      setCounterValue(0);
      return;
    }

    setPhase(1);

    addTimeout(() => setPhase(2), 500);
    addTimeout(() => setPhase(3), 1000);
    addTimeout(() => setPhase(4), 1500);
    addTimeout(() => setPhase(5), 2000);
    addTimeout(() => setPhase(6), 2200);

    addTimeout(() => {
      setPhase(7);
      counterStartRef.current = performance.now();
      const counterDuration = 3000;
      const animate = (now: number) => {
        const elapsed = now - counterStartRef.current;
        const progress = Math.min(elapsed / counterDuration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setCounterValue(Math.floor(eased * winAmount * 100) / 100);
        if (progress < 1) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          setCounterValue(winAmount);
          rafRef.current = 0;
        }
      };
      rafRef.current = requestAnimationFrame(animate);
    }, 2500);

    addTimeout(() => setPhase(8), 5500);
    addTimeout(() => setPhase(9), 6000);
    addTimeout(() => setPhase(10), 7000);
    addTimeout(() => {
      setPhase(0);
      onCompleteRef.current();
    }, 7500);

    return cleanup;
  }, [visible, winAmount, cleanup, addTimeout]);

  if (!visible && phase === 0) return null;

  const amountStr = counterValue.toFixed(2);
  const digitChars = amountStr.split("");

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 200,
        pointerEvents: phase >= 10 ? "none" : "auto",
        opacity: phase >= 10 ? 0 : 1,
        transition: phase >= 10 ? "opacity 0.5s ease-out" : "none",
        overflow: "hidden",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at center, rgba(40,10,60,0.92) 0%, rgba(10,2,20,0.97) 60%, rgba(0,0,0,0.99) 100%)",
        opacity: phase >= 1 ? 1 : 0,
        transition: "opacity 0.5s ease-in",
      }} />

      <div style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: phase >= 1 ? 0.7 : 0,
        transition: "opacity 0.8s ease-in",
        overflow: "hidden",
      }}>
        <img
          src={`${ASSET_PATH}/BW-Background-Rays.png`}
          alt=""
          style={{
            width: "max(140%, 140vh)",
            maxWidth: "none",
            flexShrink: 0,
            animation: phase >= 1 ? "bw-rays-rotate 20s linear infinite" : "none",
            willChange: "transform",
          }}
        />
      </div>

      <div style={{
        position: "absolute",
        inset: 0,
        boxShadow: "inset 0 0 200px 80px rgba(0,0,0,0.8)",
        pointerEvents: "none",
        zIndex: 1,
      }} />

      {phase >= 2 && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 2,
          pointerEvents: "none",
        }}>
          <img
            src={`${ASSET_PATH}/BW-Shockwave-Ring.png`}
            alt=""
            style={{
              width: "clamp(280px, 70vmin, 600px)",
              height: "auto",
              animation: "bw-shockwave-expand 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards",
              filter: "drop-shadow(0 0 40px rgba(255,215,0,0.8)) drop-shadow(0 0 80px rgba(255,180,0,0.4)) brightness(1.3)",
              mixBlendMode: "screen",
              willChange: "transform, opacity",
            }}
          />
        </div>
      )}

      {phase >= 3 && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: "22%",
          zIndex: 10,
          pointerEvents: "none",
        }}>
          <img
            src={`${ASSET_PATH}/BW-Text-Big-Win.png`}
            alt="BIG WIN"
            style={{
              width: "clamp(220px, 55vmin, 500px)",
              height: "auto",
              animation: phase === 9
                ? "bw-text-final-pulse 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)"
                : "bw-text-bounce-in 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
              filter: "drop-shadow(0 0 30px rgba(255,215,0,0.9)) drop-shadow(0 0 60px rgba(255,180,0,0.5)) drop-shadow(0 0 100px rgba(255,140,0,0.3))",
              willChange: "transform, opacity",
            }}
          />
        </div>
      )}

      {phase >= 5 && (
        <div style={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          zIndex: 5,
          pointerEvents: "none",
        }}>
          {coins.map(coin => (
            <div
              key={coin.id}
              style={{
                position: "absolute",
                left: `${coin.x}%`,
                top: "-50px",
                willChange: "transform",
                ["--sway" as any]: `${coin.swayAmount}px`,
                animation: `bw-coin-fall ${coin.duration}s ${coin.delay}s ease-in infinite`,
              }}
            >
              <img
                src={`${ASSET_PATH}/BW-Coin-01.png`}
                alt=""
                style={{
                  width: `clamp(${Math.round(coin.size * 0.65)}px, ${(coin.size * 0.08).toFixed(1)}vw, ${coin.size}px)`,
                  height: "auto",
                  animation: `bw-coin-spin ${0.5 + (coin.id % 5) * 0.15}s linear infinite`,
                  filter: "drop-shadow(0 3px 6px rgba(255,215,0,0.4))",
                  willChange: "transform",
                }}
              />
            </div>
          ))}
        </div>
      )}

      {phase >= 6 && (
        <div style={{
          position: "absolute",
          inset: 0,
          zIndex: 8,
          pointerEvents: "none",
        }}>
          {sparkles.map(sp => (
            <div
              key={sp.id}
              style={{
                position: "absolute",
                left: `${sp.x}%`,
                top: `${sp.y}%`,
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                borderRadius: "50%",
                background: sp.id % 3 === 0 ? "#ffd700" : sp.id % 3 === 1 ? "#fff" : "#ff8c00",
                boxShadow: `0 0 ${sp.size * 3}px ${sp.id % 3 === 0 ? "#ffd700" : sp.id % 3 === 1 ? "#fff" : "#ff8c00"}`,
                animation: `bw-sparkle ${sp.duration}s ${sp.delay}s ease-in-out infinite`,
                willChange: "transform, opacity",
              }}
            />
          ))}
        </div>
      )}

      {phase >= 7 && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: "8%",
          zIndex: 12,
          pointerEvents: "none",
          animation: "bw-counter-fade-in 0.4s ease-out",
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "clamp(0px, 0.2vw, 2px)",
          }}>
            <span style={{
              fontSize: "clamp(26px, 7vmin, 48px)",
              fontWeight: "900",
              color: "#ffd700",
              filter: "drop-shadow(0 0 15px rgba(255,215,0,0.8))",
              marginRight: "clamp(1px, 0.3vw, 4px)",
              animation: "bw-dollar-pulse 0.5s ease-in-out infinite alternate",
              willChange: "transform",
            }}>$</span>
            {digitChars.map((char, i) => {
              if (char === ".") {
                return (
                  <span
                    key={`dot`}
                    style={{
                      fontSize: "clamp(26px, 7vmin, 48px)",
                      fontWeight: "900",
                      color: "#ffd700",
                      filter: "drop-shadow(0 0 15px rgba(255,215,0,0.8))",
                      margin: "0 clamp(0px, 0.1vw, 1px)",
                      lineHeight: 1,
                    }}
                  >
                    .
                  </span>
                );
              }
              const digit = parseInt(char);
              if (isNaN(digit)) return null;
              return (
                <img
                  key={`pos-${i}`}
                  src={NUMBER_IMAGES[digit]}
                  alt={char}
                  style={{
                    height: "clamp(36px, 9vmin, 72px)",
                    width: "auto",
                    filter: "drop-shadow(0 0 12px rgba(255,215,0,0.7)) drop-shadow(0 0 25px rgba(255,180,0,0.3))",
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {phase >= 8 && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9,
          pointerEvents: "none",
        }}>
          <img
            src={`${ASSET_PATH}/BW-Golden-Flash.png`}
            alt=""
            style={{
              width: "clamp(350px, 90vmin, 800px)",
              height: "auto",
              animation: "bw-golden-flash 0.6s ease-out forwards",
              mixBlendMode: "screen",
              filter: "brightness(1.5)",
              willChange: "transform, opacity",
            }}
          />
        </div>
      )}

      <style>{`
        @keyframes bw-rays-rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes bw-shockwave-expand {
          0% {
            transform: scale(0);
            opacity: 1;
            filter: drop-shadow(0 0 60px rgba(255,215,0,1)) brightness(2);
          }
          60% {
            opacity: 0.8;
            filter: drop-shadow(0 0 40px rgba(255,215,0,0.8)) brightness(1.5);
          }
          100% {
            transform: scale(2);
            opacity: 0;
            filter: drop-shadow(0 0 20px rgba(255,215,0,0.3)) brightness(1);
          }
        }

        @keyframes bw-text-bounce-in {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          50% {
            transform: scale(1.15);
            opacity: 1;
          }
          70% {
            transform: scale(0.95);
          }
          85% {
            transform: scale(1.05);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        @keyframes bw-text-final-pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.15); }
          100% { transform: scale(1); }
        }

        @keyframes bw-coin-fall {
          0% {
            transform: translateY(0);
            opacity: 0;
          }
          5% {
            opacity: 1;
          }
          25% {
            transform: translateY(25vh) translateX(calc(var(--sway) * 0.5));
          }
          50% {
            transform: translateY(50vh) translateX(calc(var(--sway) * -0.3));
          }
          75% {
            transform: translateY(75vh) translateX(calc(var(--sway) * 0.2));
          }
          95% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(115vh) translateX(calc(var(--sway) * -0.1));
            opacity: 0;
          }
        }

        @keyframes bw-coin-spin {
          0% { transform: rotateY(0deg); }
          100% { transform: rotateY(360deg); }
        }

        @keyframes bw-sparkle {
          0%, 100% {
            opacity: 0;
            transform: scale(0.3);
          }
          50% {
            opacity: 1;
            transform: scale(1.5);
          }
        }

        @keyframes bw-counter-fade-in {
          0% { opacity: 0; transform: scale(0.8); }
          100% { opacity: 1; transform: scale(1); }
        }

        @keyframes bw-dollar-pulse {
          0% { transform: scale(1); }
          100% { transform: scale(1.06); }
        }

        @keyframes bw-golden-flash {
          0% {
            opacity: 0;
            transform: scale(0.5);
          }
          30% {
            opacity: 1;
            transform: scale(1.1);
          }
          100% {
            opacity: 0;
            transform: scale(1.3);
          }
        }
      `}</style>
    </div>
  );
}
