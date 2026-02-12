import { useRef, useMemo, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Text, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { useSlots, SYMBOL_COLORS, SYMBOLS, type Symbol as SlotSymbol } from "../lib/stores/useSlots";
import Symbol3D from "./Symbol3D";
import WinEffects from "./WinEffects";
import gsap from "gsap";

const REEL_SPACING = 2.4;

function ReelBackground({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox args={[2.0, 2.0, 0.6]} radius={0.1} smoothness={4}>
        <meshStandardMaterial color="#080818" metalness={0.5} roughness={0.4} />
      </RoundedBox>
      <RoundedBox args={[2.1, 2.1, 0.55]} radius={0.12} smoothness={4} position={[0, 0, -0.05]}>
        <meshStandardMaterial color="#1a1a3a" metalness={0.6} roughness={0.3} />
      </RoundedBox>
    </group>
  );
}

function SpinningReel({ reelIndex, onSpinComplete }: { reelIndex: number; onSpinComplete: () => void }) {
  const symbolRef = useRef<THREE.Group>(null);
  const spinning = useSlots(state => state.spinning);
  const spinCount = useSlots(state => state.spinCount);
  const visibleSymbols = useSlots(state => state.visibleSymbols);
  const [localSpinning, setLocalSpinning] = useState(false);
  const [displaySymbol, setDisplaySymbol] = useState<SlotSymbol>(visibleSymbols[reelIndex]);
  const [blurSymbols, setBlurSymbols] = useState<SlotSymbol[]>([]);
  const blurInterval = useRef<NodeJS.Timeout | null>(null);
  const hasCompleted = useRef(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const spinProxy = useRef({ rotX: 0, posY: 0, speed: 0 });

  useEffect(() => {
    if (spinning) {
      setLocalSpinning(true);
      hasCompleted.current = false;
      spinProxy.current = { rotX: 0, posY: 0, speed: 0 };

      blurInterval.current = setInterval(() => {
        setBlurSymbols([
          SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
          SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
          SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        ]);
      }, 70);

      if (tlRef.current) tlRef.current.kill();
      const tl = gsap.timeline();
      tlRef.current = tl;
      const proxy = spinProxy.current;

      const reelDelay = reelIndex * 0.15;

      tl.to(proxy, {
        speed: 15,
        duration: 0.35,
        ease: "power2.in",
        delay: reelDelay,
      });

      const spinDuration = 0.8 + reelIndex * 0.5;
      tl.to(proxy, {
        speed: 15,
        duration: spinDuration,
        ease: "none",
      });

      tl.to(proxy, {
        speed: 0,
        duration: 0.6,
        ease: "power3.out",
        onComplete: () => {
          if (blurInterval.current) clearInterval(blurInterval.current);
          setBlurSymbols([]);
          setDisplaySymbol(visibleSymbols[reelIndex]);

          gsap.fromTo(proxy,
            { posY: 0.25 },
            {
              posY: 0,
              duration: 0.4,
              ease: "elastic.out(1.2, 0.4)",
              onComplete: () => {
                setLocalSpinning(false);
                if (!hasCompleted.current) {
                  hasCompleted.current = true;
                  onSpinComplete();
                }
              },
            }
          );
        },
      });
    }
    return () => {
      if (tlRef.current) tlRef.current.kill();
      if (blurInterval.current) clearInterval(blurInterval.current);
    };
  }, [spinning, spinCount, reelIndex]);

  useEffect(() => {
    if (!localSpinning && !spinning) {
      setDisplaySymbol(visibleSymbols[reelIndex]);
    }
  }, [visibleSymbols, reelIndex, localSpinning, spinning]);

  useFrame((_, delta) => {
    if (!symbolRef.current) return;
    const proxy = spinProxy.current;

    if (localSpinning && proxy.speed > 0) {
      symbolRef.current.rotation.x += delta * proxy.speed;
      symbolRef.current.position.y = Math.sin(Date.now() * 0.015) * 0.15 * (proxy.speed / 15);
    } else if (!localSpinning) {
      symbolRef.current.position.y = proxy.posY;
      symbolRef.current.rotation.x *= 0.85;
      if (Math.abs(symbolRef.current.rotation.x) < 0.01) {
        symbolRef.current.rotation.x = 0;
      }
    }
  });

  const xPos = reelIndex * REEL_SPACING - REEL_SPACING;

  return (
    <group position={[xPos, 0, 0]}>
      <ReelBackground position={[0, 0, -0.1]} />

      <group ref={symbolRef} position={[0, 0, 0.3]}>
        {localSpinning ? (
          <group>
            {blurSymbols.length > 0 && (
              <>
                <group position={[0, 0.7, 0]} scale={0.45}>
                  <Symbol3D symbol={blurSymbols[0]} scale={0.8} />
                </group>
                <group position={[0, 0, 0]} scale={0.85}>
                  <Symbol3D symbol={blurSymbols[1]} scale={0.8} />
                </group>
                <group position={[0, -0.7, 0]} scale={0.45}>
                  <Symbol3D symbol={blurSymbols[2]} scale={0.8} />
                </group>
              </>
            )}
          </group>
        ) : (
          <group>
            <Symbol3D symbol={displaySymbol} scale={1.1} />
          </group>
        )}
      </group>

      {!localSpinning && (
        <Text
          position={[0, -0.85, 0.35]}
          fontSize={0.16}
          color={SYMBOL_COLORS[displaySymbol]}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.01}
          outlineColor="#000"
        >
          {displaySymbol.toUpperCase()}
        </Text>
      )}
    </group>
  );
}

function MachineCabinet() {
  const lightsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (lightsRef.current) {
      lightsRef.current.children.forEach((child, i) => {
        if (child instanceof THREE.PointLight) {
          child.intensity = 0.3 + Math.sin(state.clock.elapsedTime * 3 + i * 0.8) * 0.25;
        }
      });
    }
  });

  return (
    <group>
      <RoundedBox args={[8.5, 7, 1.8]} radius={0.2} smoothness={4} position={[0, 0, -0.7]}>
        <meshStandardMaterial color="#0f1a3a" metalness={0.7} roughness={0.25} />
      </RoundedBox>

      <RoundedBox args={[9, 7.5, 1.5]} radius={0.25} smoothness={4} position={[0, 0, -1]}>
        <meshStandardMaterial color="#0a1230" metalness={0.8} roughness={0.2} />
      </RoundedBox>

      <RoundedBox args={[7.8, 2.8, 0.4]} radius={0.12} smoothness={4} position={[0, 0, 0.15]}>
        <meshStandardMaterial color="#050510" metalness={0.4} roughness={0.5} />
      </RoundedBox>

      <RoundedBox args={[8, 0.12, 0.35]} radius={0.04} smoothness={4} position={[0, 1.35, 0.2]}>
        <meshStandardMaterial color="#ffd700" metalness={0.9} roughness={0.1} emissive="#ffd700" emissiveIntensity={0.5} />
      </RoundedBox>
      <RoundedBox args={[8, 0.12, 0.35]} radius={0.04} smoothness={4} position={[0, -1.35, 0.2]}>
        <meshStandardMaterial color="#ffd700" metalness={0.9} roughness={0.1} emissive="#ffd700" emissiveIntensity={0.5} />
      </RoundedBox>

      <Text
        position={[0, 2.6, 0.3]}
        fontSize={0.65}
        color="#ffd700"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.04}
        outlineColor="#b8860b"
      >
        MEGA SLOTS
      </Text>

      <Text
        position={[0, 1.9, 0.3]}
        fontSize={0.22}
        color="#e0e0e0"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.01}
        outlineColor="#333"
      >
        FORTUNE AWAITS
      </Text>

      <group ref={lightsRef}>
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((x, i) => (
          <pointLight
            key={i}
            position={[x, 3.2, 0.8]}
            color={i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#ff6b6b" : "#4a9eff"}
            intensity={0.4}
            distance={2.5}
          />
        ))}
      </group>

      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((x, i) => (
        <mesh key={`bulb-${i}`} position={[x, 3.2, 0.5]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshStandardMaterial
            color={i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#ff6b6b" : "#4a9eff"}
            emissive={i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#ff6b6b" : "#4a9eff"}
            emissiveIntensity={2}
          />
        </mesh>
      ))}

      <RoundedBox args={[3.5, 0.4, 0.15]} radius={0.06} smoothness={4} position={[0, -1.8, 0.3]}>
        <meshStandardMaterial color="#1a1a3a" metalness={0.5} roughness={0.3} />
      </RoundedBox>
      <Text
        position={[0, -1.8, 0.4]}
        fontSize={0.14}
        color="#888"
        anchorX="center"
        anchorY="middle"
      >
        PRESS SPIN TO PLAY
      </Text>

      <mesh position={[0, -4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 12]} />
        <meshStandardMaterial color="#0a0a1e" metalness={0.95} roughness={0.05} />
      </mesh>

      <mesh position={[-3.5, -2.5, 0.5]}>
        <cylinderGeometry args={[0.08, 0.12, 0.8, 12]} />
        <meshStandardMaterial color="#c0392b" metalness={0.6} roughness={0.2} />
      </mesh>
      <mesh position={[-3.5, -2.0, 0.5]}>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#e74c3c" metalness={0.5} roughness={0.2} emissive="#e74c3c" emissiveIntensity={0.3} />
      </mesh>

      <mesh position={[3.5, -2.5, 0.5]}>
        <cylinderGeometry args={[0.08, 0.12, 0.8, 12]} />
        <meshStandardMaterial color="#c0392b" metalness={0.6} roughness={0.2} />
      </mesh>
      <mesh position={[3.5, -2.0, 0.5]}>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#e74c3c" metalness={0.5} roughness={0.2} emissive="#e74c3c" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function WinHighlight() {
  const lastWin = useSlots(state => state.lastWin);
  const spinning = useSlots(state => state.spinning);
  const glowRef = useRef<THREE.PointLight>(null);
  const leftRef = useRef<THREE.PointLight>(null);
  const rightRef = useRef<THREE.PointLight>(null);
  const [active, setActive] = useState(false);
  const glowTlRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    if (lastWin > 0 && !spinning) {
      setActive(true);

      if (glowRef.current) {
        if (glowTlRef.current) glowTlRef.current.kill();
        const proxy = { intensity: 0, sideIntensity: 0 };
        glowTlRef.current = gsap.to(proxy, {
          intensity: 3.5,
          sideIntensity: 2.5,
          duration: 0.4,
          ease: "power2.out",
          yoyo: true,
          repeat: 5,
          onUpdate: () => {
            if (glowRef.current) glowRef.current.intensity = proxy.intensity;
            if (leftRef.current) leftRef.current.intensity = proxy.sideIntensity;
            if (rightRef.current) rightRef.current.intensity = proxy.sideIntensity;
          },
          onComplete: () => {
            setActive(false);
            if (glowRef.current) glowRef.current.intensity = 0;
            if (leftRef.current) leftRef.current.intensity = 0;
            if (rightRef.current) rightRef.current.intensity = 0;
          },
        });
      }
    }
    return () => {
      if (glowTlRef.current) glowTlRef.current.kill();
    };
  }, [lastWin, spinning]);

  return (
    <>
      <pointLight ref={glowRef} position={[0, 0, 3]} color="#ffd700" intensity={0} distance={12} />
      <pointLight ref={leftRef} position={[-2.4, 0, 2]} color="#ff8c00" intensity={0} distance={5} />
      <pointLight ref={rightRef} position={[2.4, 0, 2]} color="#ff8c00" intensity={0} distance={5} />
    </>
  );
}

export default function SlotMachine3D() {
  const finishSpin = useSlots(state => state.finishSpin);
  const completedReels = useRef(0);
  const spinning = useSlots(state => state.spinning);

  useEffect(() => {
    if (spinning) {
      completedReels.current = 0;
    }
  }, [spinning]);

  const handleReelComplete = () => {
    completedReels.current += 1;
    if (completedReels.current >= 3) {
      finishSpin();
    }
  };

  return (
    <group>
      <MachineCabinet />

      <SpinningReel reelIndex={0} onSpinComplete={handleReelComplete} />
      <SpinningReel reelIndex={1} onSpinComplete={handleReelComplete} />
      <SpinningReel reelIndex={2} onSpinComplete={handleReelComplete} />

      <WinHighlight />
      <WinEffects />

      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 5, 5]} intensity={0.7} castShadow />
      <directionalLight position={[-5, 3, 3]} intensity={0.25} color="#4a9eff" />
      <pointLight position={[0, 0, 5]} intensity={1.2} color="#ffffff" distance={10} />
      <spotLight position={[0, 6, 4]} angle={0.4} penumbra={0.5} intensity={0.8} color="#ffd700" castShadow />
    </group>
  );
}
