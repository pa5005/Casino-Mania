import { useRef, useMemo, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Text, RoundedBox, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import { useSlots, SYMBOL_EMOJIS, SYMBOL_COLORS, type Symbol as SlotSymbol, SYMBOLS } from "../lib/stores/useSlots";

const REEL_SPACING = 2.2;
const SYMBOL_HEIGHT = 1.8;
const SPIN_SPEED = 0.4;
const REEL_SYMBOLS_COUNT = 12;

function SymbolFace({ symbol, position, rotation }: { symbol: SlotSymbol; position: [number, number, number]; rotation?: [number, number, number] }) {
  const color = SYMBOL_COLORS[symbol];

  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[1.6, 1.4, 0.1]} radius={0.1} smoothness={4}>
        <meshStandardMaterial color="#1a1a2e" metalness={0.3} roughness={0.4} />
      </RoundedBox>
      <Text
        position={[0, 0, 0.08]}
        fontSize={0.7}
        color={color}
        anchorX="center"
        anchorY="middle"
        font="/fonts/inter.json"
      >
        {SYMBOL_EMOJIS[symbol]}
      </Text>
      <Text
        position={[0, -0.55, 0.08]}
        fontSize={0.18}
        color="#aaa"
        anchorX="center"
        anchorY="middle"
      >
        {symbol.toUpperCase()}
      </Text>
    </group>
  );
}

function SpinningReel({ reelIndex, onSpinComplete }: { reelIndex: number; onSpinComplete: () => void }) {
  const groupRef = useRef<THREE.Group>(null);
  const spinning = useSlots(state => state.spinning);
  const spinCount = useSlots(state => state.spinCount);
  const visibleSymbols = useSlots(state => state.visibleSymbols);
  const [localSpinning, setLocalSpinning] = useState(false);
  const spinProgress = useRef(0);
  const targetRotation = useRef(0);
  const startRotation = useRef(0);
  const hasCompleted = useRef(false);

  const reelSymbols = useMemo(() => {
    const syms: SlotSymbol[] = [];
    for (let i = 0; i < REEL_SYMBOLS_COUNT; i++) {
      syms.push(SYMBOLS[i % SYMBOLS.length]);
    }
    return syms;
  }, []);

  const [displaySymbol, setDisplaySymbol] = useState<SlotSymbol>(visibleSymbols[reelIndex]);

  useEffect(() => {
    if (spinning) {
      setLocalSpinning(true);
      spinProgress.current = 0;
      hasCompleted.current = false;
      startRotation.current = groupRef.current?.rotation.x || 0;
      const extraSpins = (3 + reelIndex) * Math.PI * 2;
      targetRotation.current = startRotation.current + extraSpins;
    }
  }, [spinning, spinCount, reelIndex]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    if (localSpinning) {
      const duration = 1.5 + reelIndex * 0.5;
      spinProgress.current += delta / duration;

      if (spinProgress.current >= 1) {
        spinProgress.current = 1;
        setLocalSpinning(false);
        setDisplaySymbol(visibleSymbols[reelIndex]);
        if (!hasCompleted.current) {
          hasCompleted.current = true;
          onSpinComplete();
        }
      }

      const eased = 1 - Math.pow(1 - spinProgress.current, 3);
      groupRef.current.rotation.x = startRotation.current + (targetRotation.current - startRotation.current) * eased;
    }
  });

  useEffect(() => {
    if (!localSpinning) {
      setDisplaySymbol(visibleSymbols[reelIndex]);
    }
  }, [visibleSymbols, reelIndex, localSpinning]);

  return (
    <group ref={groupRef} position={[reelIndex * REEL_SPACING - REEL_SPACING, 0, 0]}>
      <RoundedBox args={[1.9, 1.7, 0.5]} radius={0.08} smoothness={4} position={[0, 0, -0.1]}>
        <meshStandardMaterial color="#0d0d1a" metalness={0.5} roughness={0.3} transparent opacity={0.9} />
      </RoundedBox>

      <Text
        position={[0, 0, 0.2]}
        fontSize={0.85}
        color={SYMBOL_COLORS[displaySymbol]}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#000"
      >
        {SYMBOL_EMOJIS[displaySymbol]}
      </Text>
      <Text
        position={[0, -0.6, 0.2]}
        fontSize={0.2}
        color="#ccc"
        anchorX="center"
        anchorY="middle"
      >
        {displaySymbol.toUpperCase()}
      </Text>
    </group>
  );
}

function MachineCabinet() {
  return (
    <group>
      <RoundedBox args={[8, 6, 1.5]} radius={0.15} smoothness={4} position={[0, 0, -0.5]}>
        <meshStandardMaterial color="#16213e" metalness={0.6} roughness={0.3} />
      </RoundedBox>

      <RoundedBox args={[8.4, 6.4, 1.2]} radius={0.2} smoothness={4} position={[0, 0, -0.7]}>
        <meshStandardMaterial color="#0f3460" metalness={0.7} roughness={0.2} />
      </RoundedBox>

      <RoundedBox args={[7, 2.4, 0.3]} radius={0.1} smoothness={4} position={[0, 0, 0.35]}>
        <meshStandardMaterial color="#0a0a1a" metalness={0.4} roughness={0.5} />
      </RoundedBox>

      <Text
        position={[0, 2.3, 0.5]}
        fontSize={0.55}
        color="#ffd700"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#b8860b"
      >
        MEGA SLOTS
      </Text>

      <Text
        position={[0, 1.7, 0.5]}
        fontSize={0.2}
        color="#e0e0e0"
        anchorX="center"
        anchorY="middle"
      >
        FORTUNE AWAITS
      </Text>

      {[-3.8, -2.5, -1.2, 0, 1.2, 2.5, 3.8].map((x, i) => (
        <pointLight
          key={i}
          position={[x, 2.8, 1]}
          color={i % 2 === 0 ? "#ffd700" : "#ff6b6b"}
          intensity={0.5}
          distance={2}
        />
      ))}

      <RoundedBox args={[7, 0.15, 0.3]} radius={0.05} smoothness={4} position={[0, 1.05, 0.35]}>
        <meshStandardMaterial color="#ffd700" metalness={0.8} roughness={0.2} emissive="#ffd700" emissiveIntensity={0.3} />
      </RoundedBox>
      <RoundedBox args={[7, 0.15, 0.3]} radius={0.05} smoothness={4} position={[0, -1.05, 0.35]}>
        <meshStandardMaterial color="#ffd700" metalness={0.8} roughness={0.2} emissive="#ffd700" emissiveIntensity={0.3} />
      </RoundedBox>

      <mesh position={[0, -3.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15, 10]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.9} roughness={0.1} />
      </mesh>
    </group>
  );
}

function WinGlow() {
  const lastWin = useSlots(state => state.lastWin);
  const glowRef = useRef<THREE.PointLight>(null);
  const [intensity, setIntensity] = useState(0);

  useEffect(() => {
    if (lastWin > 0) {
      setIntensity(3);
    }
  }, [lastWin]);

  useFrame((_, delta) => {
    if (intensity > 0) {
      setIntensity(prev => Math.max(0, prev - delta * 1.5));
      if (glowRef.current) {
        glowRef.current.intensity = intensity;
      }
    }
  });

  return (
    <>
      <pointLight ref={glowRef} position={[0, 0, 3]} color="#ffd700" intensity={0} distance={10} />
      {lastWin > 0 && intensity > 0.5 && (
        <Text
          position={[0, -1.7, 0.6]}
          fontSize={0.4}
          color="#ffd700"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.02}
          outlineColor="#b8860b"
        >
          {`WIN: $${lastWin}`}
        </Text>
      )}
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

      <WinGlow />

      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 5, 5]} intensity={0.8} castShadow />
      <directionalLight position={[-5, 3, 3]} intensity={0.3} color="#4a9eff" />
      <pointLight position={[0, 0, 4]} intensity={1} color="#ffffff" distance={8} />
    </group>
  );
}
