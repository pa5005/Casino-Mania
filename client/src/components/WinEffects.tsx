import { useRef, useMemo, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useSlots } from "../lib/stores/useSlots";

function Particle({ startPosition, color, speed, size }: {
  startPosition: THREE.Vector3;
  color: string;
  speed: number;
  size: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const velocity = useMemo(() => new THREE.Vector3(
    (Math.random() - 0.5) * 4,
    Math.random() * 3 + 2,
    (Math.random() - 0.5) * 2,
  ), []);
  const life = useRef(0);

  useFrame((_, delta) => {
    if (!ref.current) return;
    life.current += delta * speed;
    ref.current.position.x = startPosition.x + velocity.x * life.current;
    ref.current.position.y = startPosition.y + velocity.y * life.current - 2 * life.current * life.current;
    ref.current.position.z = startPosition.z + velocity.z * life.current;
    const fade = Math.max(0, 1 - life.current * 0.8);
    ref.current.scale.setScalar(fade * size);
    if (ref.current.material instanceof THREE.MeshStandardMaterial) {
      ref.current.material.opacity = fade;
    }
  });

  return (
    <mesh ref={ref} position={startPosition}>
      <sphereGeometry args={[0.08, 8, 8]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1}
        transparent
        opacity={1}
      />
    </mesh>
  );
}

function StarBurst({ position, color }: { position: [number, number, number]; color: string }) {
  const ref = useRef<THREE.Group>(null);
  const [scale, setScale] = useState(0);

  useFrame((_, delta) => {
    setScale(prev => {
      const next = prev + delta * 3;
      return next > 2 ? 2 : next;
    });
    if (ref.current) {
      ref.current.rotation.z += delta * 2;
      const opacity = Math.max(0, 1 - scale / 2);
      ref.current.children.forEach(child => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          child.material.opacity = opacity;
        }
      });
    }
  });

  const points = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      pts.push([Math.cos(angle) * 0.5, Math.sin(angle) * 0.5, 0]);
    }
    return pts;
  }, []);

  return (
    <group ref={ref} position={position} scale={scale}>
      {points.map((p, i) => (
        <mesh key={i} position={p}>
          <boxGeometry args={[0.15, 0.15, 0.05]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={2}
            transparent
            opacity={1}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function WinEffects() {
  const lastWin = useSlots(state => state.lastWin);
  const spinning = useSlots(state => state.spinning);
  const [showParticles, setShowParticles] = useState(false);
  const [particleKey, setParticleKey] = useState(0);

  useEffect(() => {
    if (lastWin > 0 && !spinning) {
      setShowParticles(true);
      setParticleKey(prev => prev + 1);
      const timer = setTimeout(() => setShowParticles(false), 2500);
      return () => clearTimeout(timer);
    }
  }, [lastWin, spinning]);

  const particles = useMemo(() => {
    if (!showParticles) return [];
    const count = lastWin > 100 ? 40 : lastWin > 20 ? 25 : 15;
    const colors = lastWin > 100
      ? ["#ffd700", "#ff8c00", "#ff4500", "#ffd700"]
      : lastWin > 20
        ? ["#ffd700", "#4a9eff", "#e74c3c"]
        : ["#ffd700", "#4a9eff"];

    return Array.from({ length: count }, (_, i) => ({
      id: i,
      position: new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        -0.5,
        (Math.random() - 0.5) * 1 + 0.5,
      ),
      color: colors[i % colors.length],
      speed: 0.5 + Math.random() * 0.5,
      size: 0.5 + Math.random() * 1.5,
    }));
  }, [showParticles, particleKey, lastWin]);

  if (!showParticles) return null;

  return (
    <group key={particleKey}>
      {particles.map(p => (
        <Particle
          key={p.id}
          startPosition={p.position}
          color={p.color}
          speed={p.speed}
          size={p.size}
        />
      ))}
      {lastWin > 50 && (
        <>
          <StarBurst position={[-2.2, 0, 0.5]} color="#ffd700" />
          <StarBurst position={[0, 0, 0.5]} color="#ff8c00" />
          <StarBurst position={[2.2, 0, 0.5]} color="#ffd700" />
        </>
      )}
    </group>
  );
}
