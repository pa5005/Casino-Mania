import { useState, useEffect, useCallback, useRef } from "react";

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
  const padded = raw.toUpperCase().padEnd(12, "_");
  const pairs: string[] = [];
  for (let i = 0; i < 12; i += 2) {
    pairs.push(padded.substring(i, i + 2));
  }
  return pairs.join("-");
}

export default function PinLogin({ onLogin }: PinLoginProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [checkingStored, setCheckingStored] = useState(true);
  const pressTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const stored = localStorage.getItem("casino_account_number");
    if (stored) {
      doLogin(stored, true);
    } else {
      setCheckingStored(false);
    }
  }, []);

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
      if (remember || isAuto) {
        localStorage.setItem("casino_account_number", accountNumber);
      }
      onLogin(data);
    } catch {
      if (isAuto) {
        localStorage.removeItem("casino_account_number");
        setCheckingStored(false);
      } else {
        setError("Connection error");
      }
      setLoading(false);
    }
  }, [remember, onLogin]);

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
      const formatted = formatPin(pin).replace(/_/g, "");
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
        background: "linear-gradient(180deg, #050520 0%, #0a0a3a 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
        color: "rgba(255,255,255,0.5)",
        fontSize: "1rem",
      }}>
        Loading...
      </div>
    );
  }

  const buttons = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["A", "B", "C"],
    ["D", "E", "F"],
    ["CLR", "0", "OK"],
  ];

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "linear-gradient(180deg, #050520 0%, #080835 40%, #0a0a3a 100%)",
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
        background: "radial-gradient(ellipse at 50% 20%, rgba(100,60,255,0.12) 0%, transparent 60%)",
        pointerEvents: "none",
      }} />

      <div style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: "35%",
        background: "linear-gradient(180deg, transparent 0%, rgba(10,5,30,0.8) 100%)",
        pointerEvents: "none",
      }} />

      <div style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: "30%",
        overflow: "hidden",
        pointerEvents: "none",
      }}>
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "5%",
          width: "40px",
          height: "120px",
          background: "linear-gradient(180deg, #0d0d30 0%, #060620 100%)",
          borderRadius: "2px 2px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "10%",
          width: "60px",
          height: "180px",
          background: "linear-gradient(180deg, #0e0e35 0%, #070725 100%)",
          borderRadius: "3px 3px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "18%",
          width: "35px",
          height: "100px",
          background: "linear-gradient(180deg, #0c0c2e 0%, #050520 100%)",
          borderRadius: "2px 2px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "25%",
          width: "70px",
          height: "200px",
          background: "linear-gradient(180deg, #0f0f38 0%, #080828 100%)",
          borderRadius: "3px 3px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "35%",
          width: "45px",
          height: "140px",
          background: "linear-gradient(180deg, #0d0d32 0%, #060622 100%)",
          borderRadius: "2px 2px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          left: "42%",
          width: "55px",
          height: "160px",
          background: "linear-gradient(180deg, #0e0e34 0%, #070724 100%)",
          borderRadius: "3px 3px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          right: "35%",
          width: "50px",
          height: "150px",
          background: "linear-gradient(180deg, #0d0d30 0%, #060620 100%)",
          borderRadius: "2px 2px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          right: "25%",
          width: "65px",
          height: "190px",
          background: "linear-gradient(180deg, #0f0f36 0%, #080826 100%)",
          borderRadius: "3px 3px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          right: "15%",
          width: "40px",
          height: "110px",
          background: "linear-gradient(180deg, #0c0c2e 0%, #050520 100%)",
          borderRadius: "2px 2px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          right: "8%",
          width: "55px",
          height: "170px",
          background: "linear-gradient(180deg, #0e0e34 0%, #070724 100%)",
          borderRadius: "3px 3px 0 0",
        }} />
        <div style={{
          position: "absolute",
          bottom: 0,
          right: "2%",
          width: "45px",
          height: "130px",
          background: "linear-gradient(180deg, #0d0d31 0%, #060621 100%)",
          borderRadius: "2px 2px 0 0",
        }} />
      </div>

      <div style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: "15%",
        background: "linear-gradient(180deg, transparent, rgba(100,60,255,0.03))",
        backgroundImage: `
          linear-gradient(90deg, rgba(100,60,255,0.06) 1px, transparent 1px),
          linear-gradient(0deg, rgba(100,60,255,0.06) 1px, transparent 1px)
        `,
        backgroundSize: "40px 20px",
        transform: "perspective(200px) rotateX(40deg)",
        transformOrigin: "bottom",
        pointerEvents: "none",
        opacity: 0.5,
      }} />

      <div style={{
        position: "relative",
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "clamp(8px, 2vh, 16px)",
        width: "100%",
        maxWidth: "340px",
        padding: "0 20px",
        boxSizing: "border-box",
      }}>
        <div style={{
          fontSize: "clamp(20px, 5vw, 28px)",
          fontWeight: 800,
          color: "#fff",
          textShadow: "0 0 20px rgba(120,140,255,0.6), 0 0 40px rgba(100,120,255,0.3)",
          letterSpacing: "3px",
          textTransform: "uppercase",
          marginBottom: "clamp(4px, 1vh, 8px)",
        }}>
          Enter your PIN
        </div>

        <div style={{
          width: "100%",
          background: "rgba(10,8,40,0.8)",
          border: "2px solid rgba(100,80,255,0.3)",
          borderRadius: "12px",
          padding: "clamp(12px, 2vh, 18px) 16px",
          textAlign: "center",
          fontSize: "clamp(18px, 4.5vw, 26px)",
          fontWeight: 700,
          fontFamily: "'Courier New', monospace",
          color: "#c0d0ff",
          letterSpacing: "3px",
          boxShadow: "0 0 15px rgba(100,80,255,0.15), inset 0 0 20px rgba(100,80,255,0.05)",
          textShadow: "0 0 10px rgba(150,170,255,0.5)",
          minHeight: "28px",
        }}>
          {formatPin(pin)}
        </div>

        {error && (
          <div style={{
            color: "#ff4466",
            fontSize: "clamp(12px, 2.5vw, 14px)",
            fontWeight: 600,
            textShadow: "0 0 10px rgba(255,68,102,0.4)",
            textAlign: "center",
          }}>
            {error}
          </div>
        )}

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "clamp(6px, 1.2vh, 10px)",
          width: "100%",
          maxWidth: "280px",
        }}>
          {buttons.map((row, ri) =>
            row.map((key) => {
              const isClr = key === "CLR";
              const isOk = key === "OK";
              const isPressed = pressedKey === key;

              let bg = "linear-gradient(135deg, rgba(60,40,150,0.7) 0%, rgba(40,25,120,0.8) 100%)";
              let color = "#d0d8ff";
              let border = "1px solid rgba(120,100,255,0.3)";
              let shadow = "0 2px 8px rgba(60,40,150,0.3)";

              if (isClr) {
                bg = "linear-gradient(135deg, rgba(200,40,80,0.7) 0%, rgba(160,30,60,0.8) 100%)";
                color = "#ffb0c0";
                border = "1px solid rgba(255,80,120,0.4)";
                shadow = "0 2px 8px rgba(200,40,80,0.3)";
              } else if (isOk) {
                bg = "linear-gradient(135deg, rgba(40,180,80,0.7) 0%, rgba(30,140,60,0.8) 100%)";
                color = "#b0ffc0";
                border = "1px solid rgba(80,255,120,0.4)";
                shadow = "0 2px 8px rgba(40,180,80,0.3)";
              }

              return (
                <button
                  key={key}
                  onClick={() => handleKey(key)}
                  disabled={loading}
                  style={{
                    background: bg,
                    color,
                    border,
                    borderRadius: "14px",
                    padding: "clamp(10px, 2vh, 14px) 0",
                    fontSize: "clamp(16px, 3.5vw, 20px)",
                    fontWeight: 700,
                    fontFamily: "'Inter', sans-serif",
                    cursor: loading ? "not-allowed" : "pointer",
                    boxShadow: isPressed
                      ? `${shadow}, inset 0 0 15px rgba(255,255,255,0.1)`
                      : shadow,
                    transform: isPressed ? "scale(0.93)" : "scale(1)",
                    transition: "transform 0.1s ease, box-shadow 0.1s ease",
                    opacity: loading ? 0.5 : 1,
                    userSelect: "none",
                    WebkitTapHighlightColor: "transparent",
                    letterSpacing: isClr || isOk ? "1px" : "0",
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
          color: "rgba(255,255,255,0.5)",
          fontSize: "clamp(12px, 2.5vw, 14px)",
          cursor: "pointer",
          userSelect: "none",
          marginTop: "clamp(2px, 0.5vh, 6px)",
        }}>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            style={{
              width: "16px",
              height: "16px",
              accentColor: "#7c6cff",
              cursor: "pointer",
            }}
          />
          Remember my PIN
        </label>

        {loading && (
          <div style={{
            color: "rgba(180,190,255,0.7)",
            fontSize: "clamp(12px, 2.5vw, 14px)",
            letterSpacing: "1px",
          }}>
            Verifying...
          </div>
        )}
      </div>

      <style>{`
        @keyframes pinGlow {
          0%, 100% { box-shadow: 0 0 15px rgba(100,80,255,0.15); }
          50% { box-shadow: 0 0 25px rgba(100,80,255,0.25), 0 0 40px rgba(100,80,255,0.1); }
        }
      `}</style>
    </div>
  );
}
