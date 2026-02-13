import { useState, useEffect, useCallback, useRef, useMemo } from "react";

interface CasinoAccount {
  id: number;
  accountNumber: string;
  balance: number;
  username: string | null;
}

interface PinLoginProps {
  onLogin: (account: CasinoAccount) => void;
}

function formatPin(raw: string): string {
  const padded = raw.toUpperCase().padEnd(12, "\u2022");
  const pairs: string[] = [];
  for (let i = 0; i < 12; i += 2) {
    pairs.push(padded.substring(i, i + 2));
  }
  return pairs.join(" - ");
}

interface Sparkle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  color: string;
}

function FloatingSparkles() {
  const sparkles = useMemo<Sparkle[]>(() => {
    const colors = ["#ffd700", "#ff8c00", "#8a2be2", "#ffd700", "#d4af37", "#ff8c00"];
    return Array.from({ length: 18 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 2 + Math.random() * 3,
      duration: 6 + Math.random() * 10,
      delay: Math.random() * -15,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
  }, []);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 2 }}>
      {sparkles.map(s => (
        <div
          key={s.id}
          style={{
            position: "absolute",
            left: `${s.x}%`,
            bottom: "-5%",
            width: `${s.size}px`,
            height: `${s.size}px`,
            borderRadius: "50%",
            background: s.color,
            boxShadow: `0 0 ${s.size * 2}px ${s.color}, 0 0 ${s.size * 4}px ${s.color}40`,
            animation: `pinSparkleFloat ${s.duration}s ${s.delay}s linear infinite`,
            opacity: 0,
          }}
        />
      ))}
    </div>
  );
}

export default function PinLogin({ onLogin }: PinLoginProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [checkingStored, setCheckingStored] = useState(true);
  const pressTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const onLoginRef = useRef(onLogin);
  onLoginRef.current = onLogin;
  const rememberRef = useRef(remember);
  rememberRef.current = remember;
  const autoLoginDoneRef = useRef(false);

  const doLogin = useCallback(async (accountNumber: string, isAuto = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/casino/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (isAuto) {
          localStorage.removeItem("casino_account_number");
          setCheckingStored(false);
          setLoading(false);
          return;
        }
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }
      if (rememberRef.current || isAuto) {
        localStorage.setItem("casino_account_number", accountNumber);
      }
      onLoginRef.current(data);
    } catch {
      if (isAuto) {
        localStorage.removeItem("casino_account_number");
        setCheckingStored(false);
      } else {
        setError("Connection error");
      }
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoLoginDoneRef.current) return;
    autoLoginDoneRef.current = true;
    const stored = localStorage.getItem("casino_account_number");
    if (stored) {
      doLogin(stored, true);
    } else {
      setCheckingStored(false);
    }
  }, [doLogin]);

  const handleKey = useCallback((key: string) => {
    setPressedKey(key);
    if (pressTimeoutRef.current) clearTimeout(pressTimeoutRef.current);
    pressTimeoutRef.current = setTimeout(() => setPressedKey(null), 150);

    if (key === "CLR") {
      setPin("");
      setError("");
      return;
    }
    if (key === "OK") {
      if (pin.length !== 12) {
        setError("Enter all 12 characters");
        return;
      }
      const raw = pin.toUpperCase();
      const formatted = raw.match(/.{1,2}/g)!.join("-");
      doLogin(formatted);
      return;
    }
    if (pin.length < 12) {
      setPin(prev => prev + key);
      setError("");
    }
  }, [pin, doLogin]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (k === "BACKSPACE" || k === "DELETE") {
        handleKey("CLR");
        return;
      }
      if (k === "ENTER") {
        handleKey("OK");
        return;
      }
      if (/^[0-9A-F]$/.test(k)) {
        handleKey(k);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey]);

  if (checkingStored) {
    return (
      <div style={{
        position: "fixed",
        inset: 0,
        background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
      }}>
        <div style={{
          fontSize: "clamp(28px, 5vw, 42px)",
          fontWeight: 900,
          background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "4px",
          filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
          animation: "pinPulseGlow 1.5s ease-in-out infinite",
        }}>
          MEGA SLOTS
        </div>
      </div>
    );
  }

  const buttons = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["A", "0", "B"],
    ["C", "D", "E"],
    ["CLR", "F", "OK"],
  ];

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Inter', sans-serif",
      overflow: "hidden",
      zIndex: 99999,
    }}>
      <div style={{
        position: "absolute",
        inset: 0,
        backgroundImage: "url(/images/pin-login-bg.png)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        zIndex: 0,
      }} />

      <div style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(135deg, rgba(5,5,16,0.75) 0%, rgba(10,10,46,0.6) 30%, rgba(18,8,40,0.65) 60%, rgba(5,5,16,0.8) 100%)",
        zIndex: 1,
      }} />

      <div style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.12) 0%, transparent 60%)",
        zIndex: 1,
        pointerEvents: "none",
      }} />

      <FloatingSparkles />

      <div style={{
        position: "relative",
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "clamp(6px, 1.5vh, 14px)",
        width: "100%",
        maxWidth: "380px",
        padding: "0 20px",
        boxSizing: "border-box",
      }}>
        <div style={{
          fontSize: "clamp(28px, 5vw, 42px)",
          fontWeight: 900,
          background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "4px",
          filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
          marginBottom: "clamp(0px, 0.5vh, 4px)",
        }}>
          MEGA SLOTS
        </div>

        <div style={{
          fontSize: "clamp(10px, 2vw, 13px)",
          color: "rgba(255,215,0,0.5)",
          letterSpacing: "6px",
          textTransform: "uppercase",
          marginBottom: "clamp(4px, 1vh, 10px)",
        }}>
          CASINO
        </div>

        <div style={{
          fontSize: "clamp(16px, 3.5vw, 22px)",
          fontWeight: 700,
          color: "#fff",
          textShadow: "0 0 15px rgba(255,255,255,0.3)",
          letterSpacing: "2px",
          textTransform: "uppercase",
          marginBottom: "clamp(2px, 0.5vh, 6px)",
        }}>
          Enter your PIN
        </div>

        <div style={{
          width: "100%",
          background: "rgba(10,5,30,0.6)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          border: "1.5px solid rgba(138,43,226,0.35)",
          borderRadius: "14px",
          padding: "clamp(12px, 2vh, 18px) 16px",
          textAlign: "center",
          fontSize: "clamp(16px, 3.5vw, 22px)",
          fontWeight: 700,
          fontFamily: "'Courier New', monospace",
          color: "#FFD700",
          letterSpacing: "2px",
          boxShadow: "0 0 20px rgba(138,43,226,0.15), inset 0 0 25px rgba(138,43,226,0.05), 0 4px 20px rgba(0,0,0,0.4)",
          textShadow: "0 0 12px rgba(255,215,0,0.5)",
          animation: "pinDisplayGlow 3s ease-in-out infinite",
        }}>
          {formatPin(pin)}
        </div>

        {error && (
          <div style={{
            background: "rgba(231,76,60,0.15)",
            border: "1px solid rgba(231,76,60,0.35)",
            borderRadius: "10px",
            padding: "8px 16px",
            color: "#ff6b6b",
            fontSize: "clamp(11px, 2.2vw, 13px)",
            fontWeight: 600,
            textShadow: "0 0 8px rgba(255,68,68,0.3)",
            textAlign: "center",
            width: "100%",
            boxSizing: "border-box",
          }}>
            {error}
          </div>
        )}

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "clamp(5px, 1vh, 8px)",
          width: "100%",
          maxWidth: "300px",
        }}>
          {buttons.map((row) =>
            row.map((key) => {
              const isClr = key === "CLR";
              const isOk = key === "OK";
              const isLetter = /^[A-F]$/.test(key);
              const isPressed = pressedKey === key;

              let bg = "linear-gradient(180deg, rgba(138,43,226,0.35) 0%, rgba(90,20,160,0.45) 100%)";
              let color = "#e0d0ff";
              let borderColor = "rgba(138,43,226,0.4)";
              let glowColor = "rgba(138,43,226,0.25)";

              if (isLetter) {
                bg = "linear-gradient(180deg, rgba(100,30,180,0.3) 0%, rgba(70,15,140,0.4) 100%)";
                color = "#c8b0ff";
                borderColor = "rgba(120,50,200,0.35)";
              }

              if (isClr) {
                bg = "linear-gradient(180deg, rgba(231,76,60,0.4) 0%, rgba(180,50,40,0.5) 100%)";
                color = "#ffb0a0";
                borderColor = "rgba(231,76,60,0.45)";
                glowColor = "rgba(231,76,60,0.2)";
              } else if (isOk) {
                bg = "linear-gradient(180deg, rgba(46,204,113,0.4) 0%, rgba(30,160,80,0.5) 100%)";
                color = "#a0ffc0";
                borderColor = "rgba(46,204,113,0.45)";
                glowColor = "rgba(46,204,113,0.2)";
              }

              return (
                <button
                  key={key}
                  onClick={() => handleKey(key)}
                  disabled={loading}
                  style={{
                    background: bg,
                    backdropFilter: "blur(8px)",
                    WebkitBackdropFilter: "blur(8px)",
                    color,
                    border: `1.5px solid ${borderColor}`,
                    borderRadius: "12px",
                    padding: "clamp(10px, 1.8vh, 14px) 0",
                    fontSize: isClr || isOk ? "clamp(12px, 2.5vw, 15px)" : "clamp(16px, 3.2vw, 20px)",
                    fontWeight: 700,
                    fontFamily: "'Inter', sans-serif",
                    cursor: loading ? "not-allowed" : "pointer",
                    boxShadow: isPressed
                      ? `0 0 15px ${glowColor}, inset 0 0 12px rgba(255,255,255,0.08)`
                      : `0 2px 10px rgba(0,0,0,0.3), 0 0 8px ${glowColor}`,
                    transform: isPressed ? "scale(0.92)" : "scale(1)",
                    transition: "transform 0.1s ease, box-shadow 0.15s ease",
                    opacity: loading ? 0.5 : 1,
                    userSelect: "none",
                    WebkitTapHighlightColor: "transparent",
                    letterSpacing: isClr || isOk ? "2px" : "1px",
                    textShadow: `0 0 8px ${glowColor}`,
                  }}
                >
                  {key}
                </button>
              );
            })
          )}
        </div>

        <label style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          color: "rgba(255,255,255,0.45)",
          fontSize: "clamp(11px, 2.2vw, 13px)",
          cursor: "pointer",
          userSelect: "none",
          marginTop: "clamp(2px, 0.5vh, 6px)",
        }}>
          <div
            onClick={() => setRemember(!remember)}
            style={{
              width: "18px",
              height: "18px",
              borderRadius: "4px",
              border: remember ? "1.5px solid #FFD700" : "1.5px solid rgba(138,43,226,0.4)",
              background: remember ? "rgba(255,215,0,0.15)" : "rgba(10,5,30,0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s ease",
              flexShrink: 0,
            }}
          >
            {remember && (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2.5 6L5 8.5L9.5 3.5" stroke="#FFD700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </div>
          Remember my PIN
        </label>

        {loading && (
          <div style={{
            color: "rgba(255,215,0,0.6)",
            fontSize: "clamp(11px, 2.2vw, 13px)",
            letterSpacing: "2px",
            animation: "pinPulseGlow 1s ease-in-out infinite",
          }}>
            Verifying...
          </div>
        )}
      </div>

      <style>{`
        @keyframes pinSparkleFloat {
          0% { transform: translateY(0) translateX(0); opacity: 0; }
          10% { opacity: 0.7; }
          90% { opacity: 0.3; }
          100% { transform: translateY(-100vh) translateX(30px); opacity: 0; }
        }
        @keyframes pinDisplayGlow {
          0%, 100% { box-shadow: 0 0 20px rgba(138,43,226,0.15), inset 0 0 25px rgba(138,43,226,0.05), 0 4px 20px rgba(0,0,0,0.4); }
          50% { box-shadow: 0 0 30px rgba(138,43,226,0.25), inset 0 0 30px rgba(138,43,226,0.08), 0 4px 25px rgba(0,0,0,0.4), 0 0 50px rgba(255,215,0,0.05); }
        }
        @keyframes pinPulseGlow {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
