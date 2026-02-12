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
  rotation: number;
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
  const counterRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRefs = useRef<ReturnType<typeof setTimeout>[]>([]);

  const coins = useMemo<CoinData[]>(() =>
    Array.from({ length: 30 }, (_, i) => ({
      id: i,
      x: (i * 3.7 + 2) % 100,
      delay: (i * 0.08) % 1.5,
      duration: 1.8 + (i * 0.13) % 1.2,
      rotation: (i * 47) % 360,
      size: 28 + (i * 3) % 22,
      swayAmount: 15 + (i * 7) % 30,
    })), []);

  const sparkles = useMemo<SparkleData[]>(() =>
    Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: 20 + (i * 4.3) % 60,
      y: 25 + (i * 3.7) % 30,
      size: 3 + (i * 1.3) % 6,
      delay: (i * 0.12) % 1.0,
      duration: 0.8 + (i * 0.15) % 0.8,
    })), []);

  const cleanup = useCallback(() => {
    if (counterRef.current) {
      clearInterval(counterRef.current);
      counterRef.current = null;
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
      let step = 0;
      const totalSteps = 60;
      if (counterRef.current) clearInterval(counterRef.current);
      counterRef.current = setInterval(() => {
        step++;
        const progress = step / totalSteps;
        const eased = 1 - Math.pow(1 - progress, 3);
        setCounterValue(Math.floor(eased * winAmount * 100) / 100);
        if (step >= totalSteps) {
          if (counterRef.current) clearInterval(counterRef.current);
          counterRef.current = null;
          setCounterValue(winAmount);
        }
      }, 50);
    }, 2500);

    addTimeout(() => setPhase(8), 5500);
    addTimeout(() => setPhase(9), 6000);
    addTimeout(() => setPhase(10), 7000);
    addTimeout(() => {
      setPhase(0);
      onComplete();
    }, 7500);

    return cleanup;
  }, [visible, winAmount, onComplete, cleanup, addTimeout]);

  if (!visible && phase === 0) return null;

  const formatAmount = (val: number): string[] => {
    const str = val.toFixed(2);
    return str.split("");
  };

  const digits = formatAmount(counterValue);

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
        opacity: phase >= 1 ? 0.7 : 0,
        transition: "opacity 0.8s ease-in",
      }}>
        <img
          src={`${ASSET_PATH}/BW-Background-Rays.png`}
          alt=""
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "140%",
            maxWidth: "none",
            animation: phase >= 4 ? "bw-rays-rotate 20s linear infinite" : "none",
            opacity: 0.8,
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
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 2,
        }}>
          <img
            src={`${ASSET_PATH}/BW-Shockwave-Ring.png`}
            alt=""
            style={{
              width: "clamp(300px, 80vw, 700px)",
              height: "auto",
              animation: "bw-shockwave-expand 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards",
              filter: "drop-shadow(0 0 40px rgba(255,215,0,0.8)) drop-shadow(0 0 80px rgba(255,180,0,0.4)) brightness(1.3)",
              mixBlendMode: "screen",
            }}
          />
        </div>
      )}

      {phase >= 3 && (
        <div style={{
          position: "absolute",
          top: "28%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 10,
          animation: phase === 9
            ? "bw-text-final-pulse 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)"
            : "bw-text-bounce-in 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
          filter: "drop-shadow(0 0 30px rgba(255,215,0,0.9)) drop-shadow(0 0 60px rgba(255,180,0,0.5)) drop-shadow(0 0 100px rgba(255,140,0,0.3))",
        }}>
          <img
            src={`${ASSET_PATH}/BW-Text-Big-Win.png`}
            alt="BIG WIN"
            style={{
              width: "clamp(240px, 60vw, 550px)",
              height: "auto",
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
                top: "-60px",
                animation: `bw-coin-fall ${coin.duration}s ${coin.delay}s ease-in forwards`,
                zIndex: 5,
              }}
            >
              <img
                src={`${ASSET_PATH}/BW-Coin-01.png`}
                alt=""
                style={{
                  width: `clamp(${Math.round(coin.size * 0.7)}px, ${coin.size * 0.15}vw, ${coin.size}px)`,
                  height: `clamp(${Math.round(coin.size * 0.7)}px, ${coin.size * 0.15}vw, ${coin.size}px)`,
                  animation: `bw-coin-spin ${0.6 + (coin.id % 4) * 0.2}s linear infinite`,
                  filter: "drop-shadow(0 4px 8px rgba(255,215,0,0.5))",
                  ["--sway" as any]: `${coin.swayAmount}px`,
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
              }}
            />
          ))}
        </div>
      )}

      {phase >= 7 && (
        <div style={{
          position: "absolute",
          top: "52%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "clamp(1px, 0.3vw, 3px)",
        }}>
          <span style={{
            fontSize: "clamp(28px, 7vw, 50px)",
            fontWeight: "900",
            color: "#ffd700",
            filter: "drop-shadow(0 0 15px rgba(255,215,0,0.8))",
            marginRight: "clamp(2px, 0.5vw, 6px)",
            animation: "bw-dollar-pulse 0.5s ease-in-out infinite alternate",
          }}>$</span>
          {digits.map((char, i) => {
            if (char === ".") {
              return (
                <span
                  key={`dot-${i}`}
                  style={{
                    fontSize: "clamp(28px, 7vw, 50px)",
                    fontWeight: "900",
                    color: "#ffd700",
                    filter: "drop-shadow(0 0 15px rgba(255,215,0,0.8))",
                    margin: "0 clamp(1px, 0.2vw, 2px)",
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
                key={`digit-${i}-${char}`}
                src={NUMBER_IMAGES[digit]}
                alt={char}
                style={{
                  height: "clamp(40px, 10vw, 80px)",
                  width: "auto",
                  filter: "drop-shadow(0 0 12px rgba(255,215,0,0.7)) drop-shadow(0 0 25px rgba(255,180,0,0.3))",
                  animation: `bw-digit-pop 0.15s ${i * 0.03}s cubic-bezier(0.34, 1.56, 0.64, 1)`,
                }}
              />
            );
          })}
        </div>
      )}

      {phase >= 8 && (
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 9,
          pointerEvents: "none",
        }}>
          <img
            src={`${ASSET_PATH}/BW-Golden-Flash.png`}
            alt=""
            style={{
              width: "clamp(400px, 100vw, 900px)",
              height: "auto",
              animation: "bw-golden-flash 0.6s ease-out forwards",
              mixBlendMode: "screen",
              filter: "brightness(1.5)",
            }}
          />
        </div>
      )}

      <style>{`
        @keyframes bw-rays-rotate {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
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
            transform: scale(1.8);
            opacity: 0;
            filter: drop-shadow(0 0 20px rgba(255,215,0,0.3)) brightness(1);
          }
        }

        @keyframes bw-text-bounce-in {
          0% {
            transform: translate(-50%, -50%) scale(0);
            opacity: 0;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.15);
            opacity: 1;
          }
          70% {
            transform: translate(-50%, -50%) scale(0.95);
          }
          85% {
            transform: translate(-50%, -50%) scale(1.05);
          }
          100% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
          }
        }

        @keyframes bw-text-final-pulse {
          0% { transform: translate(-50%, -50%) scale(1); }
          50% { transform: translate(-50%, -50%) scale(1.15); }
          100% { transform: translate(-50%, -50%) scale(1); }
        }

        @keyframes bw-coin-fall {
          0% {
            transform: translateY(0) translateX(0);
            opacity: 1;
          }
          25% {
            transform: translateY(25vh) translateX(calc(var(--sway, 20px) * 0.5));
          }
          50% {
            transform: translateY(50vh) translateX(calc(var(--sway, 20px) * -0.3));
          }
          75% {
            transform: translateY(75vh) translateX(calc(var(--sway, 20px) * 0.2));
          }
          100% {
            transform: translateY(110vh) translateX(calc(var(--sway, 20px) * -0.1));
            opacity: 0.5;
          }
        }

        @keyframes bw-coin-spin {
          0% { transform: rotateY(0deg); }
          100% { transform: rotateY(360deg); }
        }

        @keyframes bw-sparkle {
          0%, 100% {
            opacity: 0;
            transform: scale(0.5);
          }
          50% {
            opacity: 1;
            transform: scale(1.5);
          }
        }

        @keyframes bw-digit-pop {
          0% { transform: scale(0.8); }
          100% { transform: scale(1); }
        }

        @keyframes bw-dollar-pulse {
          0% { transform: scale(1); }
          100% { transform: scale(1.08); }
        }

        @keyframes bw-golden-flash {
          0% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.5);
          }
          30% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.1);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(1.3);
          }
        }
      `}</style>
    </div>
  );
}
