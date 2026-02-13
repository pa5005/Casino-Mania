import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import SlotMachine3D from "./SlotMachine3D";
import GameUI from "./GameUI";

function PostEffects() {
  return (
    <EffectComposer>
      <Bloom intensity={0.8} luminanceThreshold={0.6} luminanceSmoothing={0.4} mipmapBlur />
      <Vignette eskil={false} offset={0.2} darkness={0.8} />
    </EffectComposer>
  );
}

export default function SlotGame3DWrapper({ onBack }: { onBack: () => void }) {
  return (
    <div style={{
      width: "100%", height: "100%", position: "relative", overflow: "hidden",
      background: "linear-gradient(135deg, #0a0a1a, #16213e, #0a0a1a)",
    }}>
      <Canvas shadows camera={{ position: [0, 0.5, 10], fov: 45, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: "default", toneMapping: 3, toneMappingExposure: 1.2 }}>
        <color attach="background" args={["#060612"]} />
        <fog attach="fog" args={["#060612", 18, 35]} />
        <Suspense fallback={null}>
          <SlotMachine3D />
          <OrbitControls enablePan={false} enableZoom={false} enableRotate={true}
            minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 1.8}
            minAzimuthAngle={-Math.PI / 8} maxAzimuthAngle={Math.PI / 8} />
          <PostEffects />
        </Suspense>
      </Canvas>
      <GameUI />
      <button onClick={onBack} style={{
        position: "absolute", top: "6px", left: "6px",
        background: "rgba(15,8,40,0.9)", border: "1px solid rgba(138,43,226,0.4)",
        borderRadius: "8px", padding: "6px 10px", color: "#fff", cursor: "pointer",
        fontSize: "11px", display: "flex", alignItems: "center", gap: "4px",
        backdropFilter: "blur(10px)", transition: "all 0.2s ease", zIndex: 50,
      }}>
        <span style={{ fontSize: "12px" }}>←</span>
      </button>
    </div>
  );
}
