import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import "@fontsource/inter";
import SlotMachine3D from "./components/SlotMachine3D";
import GameUI from "./components/GameUI";
import SoundManager from "./components/SoundManager";
import Lobby from "./components/Lobby";
import SlotGame2D from "./components/SlotGame2D";
import JackpotBar from "./components/JackpotBar";

const PRELOAD_IMAGES = [
  "/images/bigwin/BW-Background-Rays.png",
  "/images/bigwin/BW-Shockwave-Ring.png",
  "/images/bigwin/BW-Text-Big-Win.png",
  "/images/bigwin/BW-Coin-01.png",
  "/images/bigwin/BW-Golden-Flash.png",
  ...Array.from({ length: 10 }, (_, i) => `/images/bigwin/BW-Number-${i}.png`),
];

PRELOAD_IMAGES.forEach(src => {
  const img = new Image();
  img.src = src;
});

type Screen = "lobby" | "game3d" | "game2d";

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

function SlotGame3D({ onBack }: { onBack: () => void }) {
  return (
    <div style={{
      width: "100%",
      height: "100%",
      position: "relative",
      overflow: "hidden",
      background: "linear-gradient(135deg, #0a0a1a, #16213e, #0a0a1a)",
    }}>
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

      <button
        onClick={onBack}
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          background: "rgba(15,15,40,0.9)",
          border: "1px solid rgba(138,43,226,0.4)",
          borderRadius: "12px",
          padding: "10px 18px",
          color: "#fff",
          cursor: "pointer",
          fontSize: "14px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          backdropFilter: "blur(10px)",
          transition: "all 0.2s ease",
          zIndex: 50,
        }}
      >
        <span style={{ fontSize: "16px" }}>←</span>
        <span>Lobby</span>
      </button>
    </div>
  );
}

function App() {
  const [screen, setScreen] = useState<Screen>("lobby");
  const [fadeOut, setFadeOut] = useState(false);
  const [fadeIn, setFadeIn] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setFadeIn(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const handleNavigate = (target: Screen) => {
    setFadeOut(true);
    setTimeout(() => {
      setScreen(target);
      setFadeOut(false);
      setFadeIn(true);
      setTimeout(() => setFadeIn(false), 400);
    }, 400);
  };

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
    }}>
      <SoundManager />

      <div style={{
        position: "relative",
        zIndex: 100,
        background: "linear-gradient(180deg, #0a0520 0%, #110830 100%)",
        borderBottom: "1px solid rgba(138,43,226,0.3)",
        boxShadow: "0 4px 20px rgba(0,0,0,0.5), 0 0 30px rgba(138,43,226,0.15)",
        flexShrink: 0,
      }}>
        <JackpotBar />
      </div>

      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>

      {screen === "lobby" && (
        <Lobby
          onStartGame={(gameId?: string) => {
            if (gameId === "neon-dragon") {
              handleNavigate("game2d");
            } else {
              handleNavigate("game3d");
            }
          }}
        />
      )}

      {screen === "game3d" && (
        <SlotGame3D onBack={() => handleNavigate("lobby")} />
      )}

      {screen === "game2d" && (
        <SlotGame2D onBack={() => handleNavigate("lobby")} />
      )}

      </div>

      {(fadeOut || fadeIn) && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "#050510",
          zIndex: 1000,
          pointerEvents: "none",
          opacity: fadeOut ? 1 : 0,
          transition: "opacity 0.4s ease",
          animation: fadeIn ? "fadeOutAnim 0.4s ease forwards" : undefined,
        }} />
      )}

      <style>{`
        @keyframes fadeOutAnim {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}

export default App;
