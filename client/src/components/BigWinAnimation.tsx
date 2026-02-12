import { useState, useEffect, useCallback, useMemo, useRef } from "react";

const ASSET_PATH = "/images/bigwin";

const NUMBER_IMAGES = Array.from({ length: 10 }, (_, i) => `${ASSET_PATH}/BW-Number-${i}.png`);

const BW_SOUNDS = {
  gong: "/sounds/bw-gong.mp3",
  sweep: "/sounds/bw-sweep.mp3",
  orchestral: "/sounds/bw-orchestral.mp3",
  coins: "/sounds/bw-coins.mp3",
  counter: "/sounds/bw-counter.mp3",
  explosion: "/sounds/bw-explosion.mp3",
  sparkle: "/sounds/bw-sparkle.mp3",
  whoosh: "/sounds/bw-whoosh.mp3",
  resonance: "/sounds/bw-resonance.mp3",
  finish: "/sounds/bw-finish.mp3",
};

let bwAudioCtx: AudioContext | null = null;
const bwBufferCache = new Map<string, AudioBuffer>();
const bwActiveNodes: AudioBufferSourceNode[] = [];

function getBwCtx(): AudioContext {
  if (!bwAudioCtx) bwAudioCtx = new AudioContext();
  if (bwAudioCtx.state === "suspended") bwAudioCtx.resume();
  return bwAudioCtx;
}

async function loadBwBuffer(src: string): Promise<AudioBuffer | null> {
  if (bwBufferCache.has(src)) return bwBufferCache.get(src)!;
  try {
    const ctx = getBwCtx();
    const resp = await fetch(src);
    const ab = await resp.arrayBuffer();
    const buf = await ctx.decodeAudioData(ab);
    bwBufferCache.set(src, buf);
    return buf;
  } catch {
    return null;
  }
}

function playBwSound(src: string, volume = 0.5): AudioBufferSourceNode | null {
  const buf = bwBufferCache.get(src);
  if (!buf) {
    loadBwBuffer(src).then(b => {
      if (b) playBwDirect(b, volume);
    });
    return null;
  }
  return playBwDirect(buf, volume);
}

function playBwDirect(buf: AudioBuffer, volume: number): AudioBufferSourceNode {
  const ctx = getBwCtx();
  const source = ctx.createBufferSource();
  source.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(0);
  bwActiveNodes.push(source);
  source.onended = () => {
    const idx = bwActiveNodes.indexOf(source);
    if (idx >= 0) bwActiveNodes.splice(idx, 1);
  };
  return source;
}

function stopAllBwSounds() {
  bwActiveNodes.forEach(n => {
    try { n.stop(); } catch {}
  });
  bwActiveNodes.length = 0;
}

function preloadAllBwSounds() {
  Object.values(BW_SOUNDS).forEach(src => loadBwBuffer(src));
}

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
  rotSpeed: number;
  swayAmount: number;
  zLayer: "front" | "back";
  startAngle: number;
}

interface SparkleData {
  id: number;
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
  color: string;
}

interface EmberData {
  id: number;
  x: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
}

export default function BigWinAnimation({ visible, winAmount, onComplete }: BigWinAnimationProps) {
  const [phase, setPhase] = useState(0);
  const [counterValue, setCounterValue] = useState(0);
  const [screenShake, setScreenShake] = useState(false);
  const [zoom, setZoom] = useState(1);
  const rafRef = useRef<number>(0);
  const zoomRafRef = useRef<number>(0);
  const counterStartRef = useRef(0);
  const timeoutRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const coins = useMemo<CoinData[]>(() =>
    Array.from({ length: 50 }, (_, i) => ({
      id: i,
      x: (i * 2.05 + 0.5) % 100,
      delay: (i * 0.08) % 3.0,
      duration: 2.2 + (i * 0.09) % 1.8,
      size: 22 + (i * 3.7) % 30,
      rotSpeed: 0.4 + (i * 0.07) % 0.6,
      swayAmount: 8 + (i * 4.3) % 30,
      zLayer: i % 3 === 0 ? "front" as const : "back" as const,
      startAngle: (i * 37) % 360,
    })), []);

  const sparkles = useMemo<SparkleData[]>(() => {
    const colors = ["#ffd700", "#fff", "#ff8c00", "#ffec8b", "#ffe4b5"];
    return Array.from({ length: 30 }, (_, i) => ({
      id: i,
      x: 10 + (i * 2.8) % 80,
      y: 10 + (i * 3.3) % 65,
      size: 2 + (i * 1.1) % 5,
      delay: (i * 0.09) % 1.5,
      duration: 0.6 + (i * 0.11) % 0.8,
      color: colors[i % colors.length],
    }));
  }, []);

  const embers = useMemo<EmberData[]>(() =>
    Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: 20 + (i * 3.1) % 60,
      delay: (i * 0.15) % 2.0,
      duration: 2.5 + (i * 0.2) % 2.0,
      size: 2 + (i * 0.8) % 4,
      drift: -20 + (i * 5.3) % 40,
    })), []);

  const cleanup = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (zoomRafRef.current) {
      cancelAnimationFrame(zoomRafRef.current);
      zoomRafRef.current = 0;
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
    preloadAllBwSounds();
  }, []);

  useEffect(() => {
    if (!visible) {
      cleanup();
      stopAllBwSounds();
      setPhase(0);
      setCounterValue(0);
      setScreenShake(false);
      setZoom(1);
      return;
    }

    setPhase(1);
    playBwSound(BW_SOUNDS.gong, 0.7);
    playBwSound(BW_SOUNDS.whoosh, 0.4);

    addTimeout(() => setPhase(2), 300);

    addTimeout(() => {
      setPhase(3);
      playBwSound(BW_SOUNDS.sweep, 0.5);
    }, 800);

    addTimeout(() => {
      setPhase(4);
      playBwSound(BW_SOUNDS.orchestral, 0.5);
    }, 1500);

    addTimeout(() => {
      setPhase(5);
      playBwSound(BW_SOUNDS.coins, 0.45);
    }, 2000);

    addTimeout(() => setPhase(6), 2200);

    addTimeout(() => {
      setPhase(7);
      playBwSound(BW_SOUNDS.counter, 0.4);
      counterStartRef.current = performance.now();
      const counterDuration = 3000;

      const zoomStart = performance.now();
      const zoomDuration = 3000;
      const animateZoom = (now: number) => {
        const elapsed = now - zoomStart;
        const progress = Math.min(elapsed / zoomDuration, 1);
        const eased = progress * progress * (3 - 2 * progress);
        setZoom(1 + eased * 0.05);
        if (progress < 1) {
          zoomRafRef.current = requestAnimationFrame(animateZoom);
        } else {
          zoomRafRef.current = 0;
        }
      };
      zoomRafRef.current = requestAnimationFrame(animateZoom);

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

    addTimeout(() => {
      setPhase(8);
      setScreenShake(true);
      playBwSound(BW_SOUNDS.explosion, 0.6);
      playBwSound(BW_SOUNDS.sparkle, 0.5);
      addTimeout(() => setScreenShake(false), 300);
    }, 5500);

    addTimeout(() => {
      setPhase(9);
      playBwSound(BW_SOUNDS.resonance, 0.4);
    }, 6500);

    addTimeout(() => {
      setPhase(10);
      playBwSound(BW_SOUNDS.finish, 0.5);
    }, 7000);

    addTimeout(() => {
      stopAllBwSounds();
      setPhase(0);
      onCompleteRef.current();
    }, 7500);

    return cleanup;
  }, [visible, winAmount, cleanup, addTimeout]);

  if (!visible && phase === 0) return null;

  const amountStr = counterValue.toFixed(2);
  const digitChars = amountStr.split("");

  const shakeStyle = screenShake ? {
    animation: "bw-screen-shake 0.3s ease-out",
  } : {};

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
        ...shakeStyle,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{
        position: "absolute",
        inset: 0,
        transform: `scale(${zoom})`,
        transformOrigin: "center center",
        willChange: "transform",
      }}>

        <div style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at center, rgba(60,10,30,0.94) 0%, rgba(25,5,40,0.97) 40%, rgba(5,0,15,0.99) 100%)",
          opacity: phase >= 1 ? 1 : 0,
          transition: "opacity 0.4s ease-in",
        }} />

        <div style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at 50% 45%, rgba(180,120,0,0.12) 0%, transparent 50%)",
          opacity: phase >= 4 ? 1 : 0,
          transition: "opacity 0.8s ease-in",
          pointerEvents: "none",
        }} />

        <div style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: phase >= 4 ? 0.85 : 0,
          transition: "opacity 1s ease-in",
          overflow: "hidden",
        }}>
          <img
            src={`${ASSET_PATH}/BW-Background-Rays.png`}
            alt=""
            style={{
              width: "max(160%, 160vh)",
              maxWidth: "none",
              flexShrink: 0,
              animation: phase >= 1 ? "bw-rays-rotate 18s linear infinite" : "none",
              filter: phase >= 4
                ? "brightness(1.3) saturate(1.2) hue-rotate(-10deg)"
                : "brightness(0.8) saturate(0.6)",
              transition: "filter 1s ease",
              willChange: "transform",
            }}
          />
        </div>

        <div style={{
          position: "absolute",
          inset: 0,
          boxShadow: phase >= 4
            ? "inset 0 0 250px 120px rgba(0,0,0,0.85)"
            : phase >= 1
              ? "inset 0 0 200px 80px rgba(0,0,0,0.3)"
              : "none",
          pointerEvents: "none",
          zIndex: 1,
          transition: "box-shadow 0.8s ease",
        }} />

        {phase >= 2 && (
          <div style={{
            position: "absolute",
            inset: 0,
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
                width: "clamp(300px, 80vmin, 700px)",
                height: "auto",
                animation: "bw-shockwave-expand 1.4s cubic-bezier(0.22, 0.68, 0.36, 1) forwards",
                filter: "drop-shadow(0 0 50px rgba(255,215,0,1)) drop-shadow(0 0 100px rgba(255,180,0,0.6)) brightness(1.5)",
                mixBlendMode: "screen",
                willChange: "transform, opacity",
              }}
            />
          </div>
        )}

        {phase >= 1 && (
          <div style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2,
            pointerEvents: "none",
            opacity: phase >= 2 ? 0 : 1,
            transition: "opacity 0.3s ease",
          }}>
            <div style={{
              width: "clamp(10px, 3vmin, 20px)",
              height: "clamp(10px, 3vmin, 20px)",
              borderRadius: "50%",
              background: "radial-gradient(circle, #fff 0%, #ffd700 30%, transparent 70%)",
              boxShadow: "0 0 80px 40px rgba(255,215,0,0.8), 0 0 200px 100px rgba(255,180,0,0.4)",
              animation: "bw-gong-flash 0.4s ease-out forwards",
            }} />
          </div>
        )}

        {phase >= 5 && (
          <div style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
            zIndex: 4,
            pointerEvents: "none",
            opacity: phase >= 10 ? 0 : 1,
            transition: phase >= 10 ? "opacity 0.5s ease-out" : "none",
          }}>
            {coins.filter(c => c.zLayer === "back").map(coin => (
              <div
                key={coin.id}
                style={{
                  position: "absolute",
                  left: `${coin.x}%`,
                  top: "-60px",
                  willChange: "transform",
                  ["--sway" as string]: `${coin.swayAmount}px`,
                  ["--start-rot" as string]: `${coin.startAngle}deg`,
                  animation: `bw-coin-fall ${coin.duration}s ${coin.delay}s cubic-bezier(0.25, 0, 0.6, 1) infinite`,
                  opacity: 0.7,
                }}
              >
                <img
                  src={`${ASSET_PATH}/BW-Coin-01.png`}
                  alt=""
                  style={{
                    width: `clamp(${Math.round(coin.size * 0.55)}px, ${(coin.size * 0.07).toFixed(1)}vw, ${Math.round(coin.size * 0.85)}px)`,
                    height: "auto",
                    animation: `bw-coin-spin-3d ${coin.rotSpeed}s linear infinite`,
                    filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5)) brightness(0.85)",
                    willChange: "transform",
                  }}
                />
              </div>
            ))}
          </div>
        )}

        {phase >= 3 && (
          <div style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            paddingBottom: "18%",
            zIndex: 10,
            pointerEvents: "none",
          }}>
            <div style={{ position: "relative" }}>
              <img
                src={`${ASSET_PATH}/BW-Text-Big-Win.png`}
                alt="BIG WIN"
                style={{
                  width: "clamp(240px, 60vmin, 540px)",
                  height: "auto",
                  animation: phase === 9
                    ? "bw-text-final-pulse 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)"
                    : "bw-text-bounce-in 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
                  filter: `
                    drop-shadow(0 0 20px rgba(255,215,0,1))
                    drop-shadow(0 0 50px rgba(255,180,0,0.7))
                    drop-shadow(0 0 100px rgba(255,140,0,0.4))
                    drop-shadow(0 8px 16px rgba(0,0,0,0.6))
                  `,
                  willChange: "transform, opacity",
                }}
              />
              <div style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.3) 45%, rgba(255,255,255,0.5) 50%, rgba(255,255,255,0.3) 55%, transparent 60%)",
                animation: "bw-shine-sweep 2.5s 0.8s ease-in-out infinite",
                mixBlendMode: "overlay",
                pointerEvents: "none",
                willChange: "transform",
              }} />
            </div>
          </div>
        )}

        {phase >= 5 && (
          <div style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
            zIndex: 15,
            pointerEvents: "none",
            opacity: phase >= 10 ? 0 : 1,
            transition: phase >= 10 ? "opacity 0.5s ease-out" : "none",
          }}>
            {coins.filter(c => c.zLayer === "front").map(coin => (
              <div
                key={coin.id}
                style={{
                  position: "absolute",
                  left: `${coin.x}%`,
                  top: "-60px",
                  willChange: "transform",
                  ["--sway" as string]: `${coin.swayAmount}px`,
                  ["--start-rot" as string]: `${coin.startAngle}deg`,
                  animation: `bw-coin-fall ${coin.duration}s ${coin.delay}s cubic-bezier(0.25, 0, 0.6, 1) infinite`,
                }}
              >
                <img
                  src={`${ASSET_PATH}/BW-Coin-01.png`}
                  alt=""
                  style={{
                    width: `clamp(${Math.round(coin.size * 0.65)}px, ${(coin.size * 0.08).toFixed(1)}vw, ${coin.size}px)`,
                    height: "auto",
                    animation: `bw-coin-spin-3d ${coin.rotSpeed}s linear infinite`,
                    filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.6)) drop-shadow(0 0 8px rgba(255,215,0,0.4))",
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
            zIndex: 16,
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
                  background: `radial-gradient(circle, ${sp.color} 0%, transparent 70%)`,
                  boxShadow: `0 0 ${sp.size * 4}px ${sp.color}`,
                  animation: `bw-sparkle ${sp.duration}s ${sp.delay}s ease-in-out infinite`,
                  willChange: "transform, opacity",
                }}
              />
            ))}
          </div>
        )}

        {phase >= 6 && (
          <div style={{
            position: "absolute",
            inset: 0,
            zIndex: 3,
            pointerEvents: "none",
            overflow: "hidden",
          }}>
            {embers.map(em => (
              <div
                key={em.id}
                style={{
                  position: "absolute",
                  left: `${em.x}%`,
                  bottom: "-10px",
                  width: `${em.size}px`,
                  height: `${em.size}px`,
                  borderRadius: "50%",
                  background: "radial-gradient(circle, #ffd700 0%, #ff6600 50%, transparent 100%)",
                  boxShadow: `0 0 ${em.size * 3}px rgba(255,150,0,0.6)`,
                  ["--drift" as string]: `${em.drift}px`,
                  animation: `bw-ember-rise ${em.duration}s ${em.delay}s ease-out infinite`,
                  willChange: "transform, opacity",
                }}
              />
            ))}
          </div>
        )}

        {phase >= 7 && (
          <div style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            paddingTop: "10%",
            zIndex: 20,
            pointerEvents: "none",
            animation: "bw-counter-fade-in 0.5s ease-out",
          }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "clamp(0px, 0.2vw, 2px)",
              padding: "8px 20px",
              borderRadius: "12px",
              background: "linear-gradient(180deg, rgba(40,10,0,0.4) 0%, rgba(20,5,0,0.3) 100%)",
              border: "1px solid rgba(255,215,0,0.2)",
              boxShadow: "0 0 30px rgba(255,215,0,0.15), inset 0 0 20px rgba(255,215,0,0.05)",
            }}>
              <span style={{
                fontSize: "clamp(28px, 8vmin, 56px)",
                fontWeight: "900",
                color: "#ffd700",
                textShadow: "0 0 20px rgba(255,215,0,0.9), 0 4px 8px rgba(0,0,0,0.8)",
                marginRight: "clamp(2px, 0.4vw, 6px)",
                animation: "bw-dollar-pulse 0.6s ease-in-out infinite alternate",
                willChange: "transform",
              }}>$</span>
              {digitChars.map((char, i) => {
                if (char === ".") {
                  return (
                    <span
                      key="dot"
                      style={{
                        fontSize: "clamp(28px, 8vmin, 56px)",
                        fontWeight: "900",
                        color: "#ffd700",
                        textShadow: "0 0 15px rgba(255,215,0,0.8), 0 4px 8px rgba(0,0,0,0.8)",
                        margin: "0 clamp(0px, 0.1vw, 2px)",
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
                      height: "clamp(40px, 10vmin, 80px)",
                      width: "auto",
                      filter: `
                        drop-shadow(0 0 15px rgba(255,215,0,0.8))
                        drop-shadow(0 0 30px rgba(255,180,0,0.4))
                        drop-shadow(0 6px 12px rgba(0,0,0,0.7))
                      `,
                      animation: "bw-num-tick 0.08s ease-out",
                      willChange: "transform",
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
            inset: 0,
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
                width: "clamp(400px, 100vmin, 900px)",
                height: "auto",
                animation: "bw-golden-flash 0.7s ease-out forwards",
                mixBlendMode: "screen",
                filter: "brightness(1.8) saturate(1.3)",
                willChange: "transform, opacity",
              }}
            />
          </div>
        )}

        {phase >= 8 && (
          <div style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle at center, rgba(255,215,0,0.15) 0%, transparent 60%)",
            animation: "bw-explosion-ring 0.5s ease-out forwards",
            zIndex: 8,
            pointerEvents: "none",
          }} />
        )}

      </div>

      <style>{`
        @keyframes bw-rays-rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes bw-gong-flash {
          0% {
            transform: scale(0.5);
            opacity: 1;
            box-shadow: 0 0 80px 40px rgba(255,215,0,0.8), 0 0 200px 100px rgba(255,180,0,0.4);
          }
          50% {
            transform: scale(3);
            opacity: 0.8;
          }
          100% {
            transform: scale(8);
            opacity: 0;
            box-shadow: 0 0 200px 100px rgba(255,215,0,0), 0 0 400px 200px rgba(255,180,0,0);
          }
        }

        @keyframes bw-shockwave-expand {
          0% {
            transform: scale(0);
            opacity: 1;
            filter: drop-shadow(0 0 80px rgba(255,215,0,1)) brightness(2.5);
          }
          40% {
            opacity: 0.9;
            filter: drop-shadow(0 0 60px rgba(255,215,0,0.9)) brightness(1.8);
          }
          100% {
            transform: scale(2.5);
            opacity: 0;
            filter: drop-shadow(0 0 20px rgba(255,215,0,0.2)) brightness(1);
          }
        }

        @keyframes bw-text-bounce-in {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          45% {
            transform: scale(1.15);
            opacity: 1;
          }
          65% {
            transform: scale(0.95);
          }
          80% {
            transform: scale(1.05);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        @keyframes bw-text-final-pulse {
          0% { transform: scale(1); }
          40% { transform: scale(1.12); }
          100% { transform: scale(1); }
        }

        @keyframes bw-shine-sweep {
          0% { transform: translateX(-120%); }
          30% { transform: translateX(120%); }
          100% { transform: translateX(120%); }
        }

        @keyframes bw-coin-fall {
          0% {
            transform: translateY(0) translateX(0);
            opacity: 0;
          }
          4% {
            opacity: 1;
          }
          20% {
            transform: translateY(22vh) translateX(calc(var(--sway) * 0.6));
          }
          40% {
            transform: translateY(44vh) translateX(calc(var(--sway) * -0.4));
          }
          60% {
            transform: translateY(66vh) translateX(calc(var(--sway) * 0.3));
          }
          80% {
            transform: translateY(88vh) translateX(calc(var(--sway) * -0.15));
          }
          92% {
            opacity: 0.5;
          }
          100% {
            transform: translateY(115vh) translateX(calc(var(--sway) * 0.05));
            opacity: 0;
          }
        }

        @keyframes bw-coin-spin-3d {
          0% {
            transform: rotateY(var(--start-rot, 0deg)) rotateX(10deg);
          }
          25% {
            transform: rotateY(calc(var(--start-rot, 0deg) + 90deg)) rotateX(-5deg);
          }
          50% {
            transform: rotateY(calc(var(--start-rot, 0deg) + 180deg)) rotateX(10deg);
          }
          75% {
            transform: rotateY(calc(var(--start-rot, 0deg) + 270deg)) rotateX(-5deg);
          }
          100% {
            transform: rotateY(calc(var(--start-rot, 0deg) + 360deg)) rotateX(10deg);
          }
        }

        @keyframes bw-sparkle {
          0%, 100% {
            opacity: 0;
            transform: scale(0.2) rotate(0deg);
          }
          50% {
            opacity: 1;
            transform: scale(1.8) rotate(180deg);
          }
        }

        @keyframes bw-ember-rise {
          0% {
            transform: translateY(0) translateX(0);
            opacity: 0;
          }
          10% {
            opacity: 0.8;
          }
          100% {
            transform: translateY(-100vh) translateX(var(--drift));
            opacity: 0;
          }
        }

        @keyframes bw-counter-fade-in {
          0% { opacity: 0; transform: scale(0.7) translateY(15px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }

        @keyframes bw-dollar-pulse {
          0% { transform: scale(1); }
          100% { transform: scale(1.08); }
        }

        @keyframes bw-num-tick {
          0% { transform: scale(1.06); }
          100% { transform: scale(1); }
        }

        @keyframes bw-golden-flash {
          0% {
            opacity: 0;
            transform: scale(0.4);
          }
          25% {
            opacity: 1;
            transform: scale(1.15);
          }
          100% {
            opacity: 0;
            transform: scale(1.4);
          }
        }

        @keyframes bw-explosion-ring {
          0% {
            transform: scale(0.3);
            opacity: 1;
            box-shadow: 0 0 100px 50px rgba(255,215,0,0.3);
          }
          100% {
            transform: scale(3);
            opacity: 0;
            box-shadow: 0 0 200px 100px rgba(255,215,0,0);
          }
        }

        @keyframes bw-screen-shake {
          0% { transform: translate(0, 0); }
          10% { transform: translate(-4px, 3px); }
          20% { transform: translate(5px, -3px); }
          30% { transform: translate(-3px, 4px); }
          40% { transform: translate(4px, -2px); }
          50% { transform: translate(-2px, 3px); }
          60% { transform: translate(3px, -3px); }
          70% { transform: translate(-3px, 2px); }
          80% { transform: translate(2px, -2px); }
          90% { transform: translate(-1px, 1px); }
          100% { transform: translate(0, 0); }
        }
      `}</style>
    </div>
  );
}
