import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import "@fontsource/inter";
import SlotMachine3D from "./components/SlotMachine3D";
import GameUI from "./components/GameUI";
import SoundManager from "./components/SoundManager";

function LoadingScreen() {
  return (
    <div style={{
      position: "absolute",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #0a0a1a, #16213e, #0a0a1a)",
      color: "#ffd700",
      fontSize: "24px",
      fontWeight: "bold",
      zIndex: 100,
    }}>
      <div style={{ fontSize: "48px", marginBottom: "20px" }}>🎰</div>
      <div>Loading MEGA SLOTS...</div>
      <div style={{
        width: "200px",
        height: "4px",
        background: "rgba(255,255,255,0.1)",
        borderRadius: "2px",
        marginTop: "20px",
        overflow: "hidden",
      }}>
        <div style={{
          width: "60%",
          height: "100%",
          background: "linear-gradient(90deg, #ffd700, #ff8c00)",
          borderRadius: "2px",
          animation: "loadingBar 1.5s ease-in-out infinite",
        }} />
      </div>
      <style>{`
        @keyframes loadingBar {
          0% { width: 0%; margin-left: 0; }
          50% { width: 60%; margin-left: 20%; }
          100% { width: 0%; margin-left: 100%; }
        }
      `}</style>
    </div>
  );
}

function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 500);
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
              position: [0, 0, 10],
              fov: 45,
              near: 0.1,
              far: 100,
            }}
            gl={{
              antialias: true,
              powerPreference: "default",
            }}
          >
            <color attach="background" args={["#0a0a1a"]} />
            <fog attach="fog" args={["#0a0a1a", 15, 30]} />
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
            </Suspense>
          </Canvas>
          <GameUI />
        </>
      )}
    </div>
  );
}

export default App;
