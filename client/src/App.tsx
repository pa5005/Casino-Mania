import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import "@fontsource/inter";
import SlotMachine3D from "./components/SlotMachine3D";
import GameUI from "./components/GameUI";
import SoundManager from "./components/SoundManager";

function PostEffects() {
  return (
    <EffectComposer>
      <Bloom
        intensity={0.8}
        luminanceThreshold={0.6}
        luminanceSmoothing={0.4}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.2} darkness={0.8} />
    </EffectComposer>
  );
}

function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      position: "relative",
      overflow: "hidden",
      background: "linear-gradient(135deg, #0a0a1a, #16213e, #0a0a1a)",
    }}>
      <SoundManager />
      {ready && (
        <>
          <Canvas
            shadows
            camera={{
              position: [0, 0.5, 10],
              fov: 45,
              near: 0.1,
              far: 100,
            }}
            gl={{
              antialias: true,
              powerPreference: "default",
              toneMapping: 3,
              toneMappingExposure: 1.2,
            }}
          >
            <color attach="background" args={["#060612"]} />
            <fog attach="fog" args={["#060612", 18, 35]} />
            <Suspense fallback={null}>
              <SlotMachine3D />
              <OrbitControls
                enablePan={false}
                enableZoom={false}
                enableRotate={true}
                minPolarAngle={Math.PI / 3}
                maxPolarAngle={Math.PI / 1.8}
                minAzimuthAngle={-Math.PI / 8}
                maxAzimuthAngle={Math.PI / 8}
              />
              <PostEffects />
            </Suspense>
          </Canvas>
          <GameUI />
        </>
      )}
    </div>
  );
}

export default App;
