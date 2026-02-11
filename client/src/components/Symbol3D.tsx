import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Symbol as SlotSymbol } from "../lib/stores/useSlots";

function Cherry({ scale = 1 }: { scale?: number }) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.15;
    }
  });
  return (
    <group ref={groupRef} scale={scale}>
      <mesh position={[-0.2, -0.15, 0]}>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial color="#e74c3c" metalness={0.4} roughness={0.2} emissive="#e74c3c" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0.2, -0.15, 0]}>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial color="#c0392b" metalness={0.4} roughness={0.2} emissive="#c0392b" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[-0.1, 0.15, 0]} rotation={[0, 0, 0.3]}>
        <cylinderGeometry args={[0.03, 0.03, 0.4, 8]} />
        <meshStandardMaterial color="#27ae60" metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0.1, 0.15, 0]} rotation={[0, 0, -0.3]}>
        <cylinderGeometry args={[0.03, 0.03, 0.4, 8]} />
        <meshStandardMaterial color="#27ae60" metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.35, 0.05]} rotation={[0.2, 0, 0.3]}>
        <boxGeometry args={[0.25, 0.15, 0.02]} />
        <meshStandardMaterial color="#2ecc71" metalness={0.2} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Lemon({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.6) * 0.1;
    }
  });
  return (
    <mesh ref={ref} scale={[scale * 1.3, scale, scale * 0.9]}>
      <sphereGeometry args={[0.35, 16, 16]} />
      <meshStandardMaterial color="#f1c40f" metalness={0.3} roughness={0.3} emissive="#f1c40f" emissiveIntensity={0.15} />
    </mesh>
  );
}

function Orange({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.3;
    }
  });
  return (
    <group scale={scale}>
      <mesh ref={ref}>
        <sphereGeometry args={[0.35, 16, 16]} />
        <meshStandardMaterial color="#e67e22" metalness={0.3} roughness={0.4} emissive="#e67e22" emissiveIntensity={0.1} />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.04, 0.02, 0.12, 8]} />
        <meshStandardMaterial color="#27ae60" />
      </mesh>
    </group>
  );
}

function Grape({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.2;
    }
  });
  const positions: [number, number, number][] = [
    [0, 0.2, 0], [-0.15, 0, 0], [0.15, 0, 0], [0, 0, 0.1],
    [-0.08, -0.2, 0], [0.08, -0.2, 0], [0, -0.2, 0.08],
    [0, -0.35, 0],
  ];
  return (
    <group ref={ref} scale={scale}>
      {positions.map((pos, i) => (
        <mesh key={i} position={pos}>
          <sphereGeometry args={[0.12, 12, 12]} />
          <meshStandardMaterial color="#9b59b6" metalness={0.4} roughness={0.2} emissive="#9b59b6" emissiveIntensity={0.2} />
        </mesh>
      ))}
      <mesh position={[0, 0.35, 0]} rotation={[0, 0, 0.2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.2, 6]} />
        <meshStandardMaterial color="#27ae60" />
      </mesh>
    </group>
  );
}

function Bell({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 2) * 0.08;
    }
  });
  return (
    <group ref={ref} scale={scale}>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.15, 0.35, 0.5, 16]} />
        <meshStandardMaterial color="#f39c12" metalness={0.7} roughness={0.15} emissive="#f39c12" emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, -0.25, 0]}>
        <torusGeometry args={[0.35, 0.04, 8, 16]} />
        <meshStandardMaterial color="#e67e22" metalness={0.8} roughness={0.1} />
      </mesh>
      <mesh position={[0, -0.32, 0]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#d35400" metalness={0.6} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color="#f39c12" metalness={0.7} roughness={0.2} />
      </mesh>
    </group>
  );
}

function Seven({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(state.clock.elapsedTime) * 0.15;
    }
  });

  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.25, 0.4);
    s.lineTo(0.25, 0.4);
    s.lineTo(0.25, 0.3);
    s.lineTo(0.0, -0.4);
    s.lineTo(-0.1, -0.4);
    s.lineTo(0.15, 0.3);
    s.lineTo(-0.25, 0.3);
    s.closePath();
    return s;
  }, []);

  return (
    <group ref={ref} scale={scale}>
      <mesh>
        <extrudeGeometry args={[shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }]} />
        <meshStandardMaterial color="#e74c3c" metalness={0.6} roughness={0.15} emissive="#e74c3c" emissiveIntensity={0.4} />
      </mesh>
      <pointLight position={[0, 0, 0.3]} color="#e74c3c" intensity={0.5} distance={2} />
    </group>
  );
}

function Diamond({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.8;
      ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.5) * 0.1;
    }
  });
  return (
    <mesh ref={ref} scale={scale}>
      <octahedronGeometry args={[0.4, 0]} />
      <meshStandardMaterial
        color="#3498db"
        metalness={0.9}
        roughness={0.05}
        emissive="#3498db"
        emissiveIntensity={0.3}
        transparent
        opacity={0.85}
      />
    </mesh>
  );
}

function Bar({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.1;
    }
  });
  return (
    <group ref={ref} scale={scale}>
      <mesh position={[0, 0.15, 0]}>
        <boxGeometry args={[0.7, 0.18, 0.12]} />
        <meshStandardMaterial color="#ffd700" metalness={0.8} roughness={0.1} emissive="#ffd700" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[0.7, 0.18, 0.12]} />
        <meshStandardMaterial color="#ffd700" metalness={0.8} roughness={0.1} emissive="#ffd700" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, -0.25, 0]}>
        <boxGeometry args={[0.7, 0.18, 0.12]} />
        <meshStandardMaterial color="#ffd700" metalness={0.8} roughness={0.1} emissive="#ffd700" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

export default function Symbol3D({ symbol, scale = 1 }: { symbol: SlotSymbol; scale?: number }) {
  switch (symbol) {
    case "cherry": return <Cherry scale={scale} />;
    case "lemon": return <Lemon scale={scale} />;
    case "orange": return <Orange scale={scale} />;
    case "grape": return <Grape scale={scale} />;
    case "bell": return <Bell scale={scale} />;
    case "seven": return <Seven scale={scale} />;
    case "diamond": return <Diamond scale={scale} />;
    case "bar": return <Bar scale={scale} />;
    default: return null;
  }
}
