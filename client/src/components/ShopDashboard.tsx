import { useState, useEffect, useCallback, useRef } from "react";

type Page = "accounts" | "accounts_history" | "transactions" | "jackpots" | "cashiers" | "promotions" | "downloads" | "api_service";

interface ShopAccount {
  id: number;
  shopId: number;
  platform: string;
  accountNumber: string;
  username: string | null;
  balance: number;
  purchaseTotal: number;
  redeemTotal: number;
  totalWin: number;
  state: string;
  locked: boolean;
  closed: boolean;
  bounceback: boolean;
  createdAt: string;
}

interface ShopInfo {
  login: string;
  type: string;
  balance: number;
}

interface TransactionItem {
  id: number;
  shopId: number;
  type: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string;
  fromLogin?: string;
  toLogin?: string;
}

interface JackpotItem {
  id: number;
  shopId: number | null;
  jackpotType: string;
  amount: number;
  game: string | null;
  createdAt: string;
}

const SHOP_API = "/api/shop";

async function shopFetch(path: string, token: string, opts: RequestInit = {}) {
  const headers: any = { ...opts.headers, "Authorization": `Bearer ${token}` };
  if (opts.body && typeof opts.body === "string") headers["Content-Type"] = "application/json";
  const res = await fetch(`${SHOP_API}${path}`, { ...opts, headers });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  const dt = new Date(d);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(dt.getDate())}.${pad(dt.getMonth() + 1)}.${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
}

function formatMoney(n: number): string {
  return n.toFixed(2);
}

function getCurrentDateTime(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const offset = -now.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const absHours = Math.floor(Math.abs(offset) / 60);
  return `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} GMT${sign}${absHours}`;
}

const BLUE = "#1976d2";
const BLUE_DARK = "#1565c0";
const ORANGE = "#ff9800";
const ORANGE_DARK = "#f57c00";
const GREEN = "#4caf50";
const RED = "#f44336";

const pageLabels: Record<Page, string> = {
  accounts: "Accounts management",
  accounts_history: "Accounts history",
  transactions: "Transactions history",
  jackpots: "Jackpots history",
  cashiers: "Cashiers management",
  promotions: "Promotions",
  downloads: "Download materials",
  api_service: "API Service",
};

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000,
      fontFamily: "'Inter', Arial, sans-serif",
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: "#fff", borderRadius: 12, padding: 24, width: "100%", maxWidth: 400,
        boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, color: "#333", fontSize: "1.1rem" }}>{title}</h3>
          <button onClick={onClose} style={{
            background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 6,
            padding: "4px 10px", cursor: "pointer", fontSize: "1rem", color: "#666",
          }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface Toast {
  id: number;
  message: string;
  type: "success" | "error" | "warning";
}

let toastId = 0;

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div style={{ position: "fixed", top: 16, right: 16, zIndex: 99999, display: "flex", flexDirection: "column", gap: 8, maxWidth: 400 }}>
      {toasts.map(t => (
        <div key={t.id} onClick={() => onDismiss(t.id)} style={{
          padding: "12px 20px",
          borderRadius: 8,
          background: t.type === "success" ? "#e8f5e9" : t.type === "error" ? "#ffebee" : "#fff8e1",
          color: t.type === "success" ? "#2e7d32" : t.type === "error" ? "#c62828" : "#f57f17",
          border: `1px solid ${t.type === "success" ? "#a5d6a7" : t.type === "error" ? "#ef9a9a" : "#ffe082"}`,
          boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
          fontSize: "0.85rem",
          fontWeight: 600,
          cursor: "pointer",
          animation: "shopToastIn 0.3s ease-out",
          fontFamily: "'Inter', Arial, sans-serif",
        }}>
          {t.type === "success" ? "\u2705 " : t.type === "error" ? "\u274c " : "\u26a0\ufe0f "}{t.message}
        </div>
      ))}
      <style>{`@keyframes shopToastIn { from { opacity:0; transform:translateX(40px); } to { opacity:1; transform:translateX(0); } }`}</style>
    </div>
  );
}

function AccountsPage({ token, onLogout, onRefreshBalance }: { token: string; onLogout: () => void; onRefreshBalance: () => void }) {
  const [accounts, setAccounts] = useState<ShopAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState("River");
  const [purchaseAmount, setPurchaseAmount] = useState("0.00");
  const [username, setUsername] = useState("");
  const [bounceback, setBounceback] = useState(true);
  const [purchaseModal, setPurchaseModal] = useState<ShopAccount | null>(null);
  const [redeemModal, setRedeemModal] = useState<ShopAccount | null>(null);
  const [modalAmount, setModalAmount] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: "success" | "error" | "warning") => {
    const id = ++toastId;
    setToasts(prev => [...prev.slice(-4), { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const handleErr = useCallback((err: any) => {
    if (err?.message === "SESSION_EXPIRED") { onLogoutRef.current(); return; }
    addToast(err?.message || "Operation failed", "error");
  }, [addToast]);

  const fetchAccounts = useCallback(async (s?: string) => {
    setLoading(true);
    try {
      const data = await shopFetch(`/accounts${s ? `?search=${encodeURIComponent(s)}` : ""}`, token);
      setAccounts(data);
    } catch (e) { handleErr(e); }
    setLoading(false);
  }, [token, handleErr]);

  const fetchAccountsRef = useRef(fetchAccounts);
  fetchAccountsRef.current = fetchAccounts;
  const initialFetchDone = useRef(false);

  useEffect(() => {
    if (initialFetchDone.current) return;
    initialFetchDone.current = true;
    fetchAccountsRef.current();
  }, []);

  const handleSearch = () => fetchAccounts(search);

  const handleCreateAccount = async () => {
    const amt = parseFloat(purchaseAmount) || 0;
    if (amt < 0) { addToast("Invalid purchase amount", "error"); return; }
    try {
      await shopFetch("/accounts", token, {
        method: "POST",
        body: JSON.stringify({
          platform: selectedPlatform,
          username: username || null,
          purchaseAmount: amt,
          bounceback,
        }),
      });
      setPurchaseAmount("0.00");
      setUsername("");
      fetchAccounts();
      onRefreshBalance();
      addToast("Account created successfully" + (amt > 0 ? ` with $${amt.toFixed(2)} deposit` : ""), "success");
    } catch (e) { handleErr(e); }
  };

  const handlePurchase = async () => {
    if (!purchaseModal || !modalAmount) { addToast("Please enter an amount", "warning"); return; }
    const amt = parseFloat(modalAmount);
    if (isNaN(amt) || amt <= 0) { addToast("Please enter a valid amount greater than 0", "error"); return; }
    try {
      await shopFetch(`/accounts/${purchaseModal.id}/purchase`, token, {
        method: "POST",
        body: JSON.stringify({ amount: amt }),
      });
      addToast(`Purchase of $${amt.toFixed(2)} completed for ${purchaseModal.accountNumber}`, "success");
      setPurchaseModal(null);
      setModalAmount("");
      fetchAccounts();
      onRefreshBalance();
    } catch (e) { handleErr(e); }
  };

  const handleRedeem = async () => {
    if (!redeemModal || !modalAmount) { addToast("Please enter an amount", "warning"); return; }
    const amt = parseFloat(modalAmount);
    if (isNaN(amt) || amt <= 0) { addToast("Please enter a valid amount greater than 0", "error"); return; }
    if (amt > (redeemModal.totalWin || 0)) {
      addToast(`Insufficient win balance. Available: $${formatMoney(redeemModal.totalWin || 0)}`, "error");
      return;
    }
    try {
      await shopFetch(`/accounts/${redeemModal.id}/redeem`, token, {
        method: "POST",
        body: JSON.stringify({ amount: amt }),
      });
      addToast(`Redeemed $${amt.toFixed(2)} from ${redeemModal.accountNumber}`, "success");
      setRedeemModal(null);
      setModalAmount("");
      fetchAccounts();
      onRefreshBalance();
    } catch (e) { handleErr(e); }
  };

  const handleLock = async (account: ShopAccount) => {
    try {
      await shopFetch(`/accounts/${account.id}/lock`, token, { method: "PUT" });
      fetchAccounts();
      addToast(`Account ${account.accountNumber} ${account.locked ? "unlocked" : "locked"}`, "success");
    } catch (e) { handleErr(e); }
  };

  const handleClose = async (account: ShopAccount) => {
    if (!account.closed && account.balance > 0) {
      addToast("Cannot close account with remaining balance. Redeem or reverse first.", "error");
      return;
    }
    try {
      await shopFetch(`/accounts/${account.id}/close`, token, { method: "PUT" });
      fetchAccounts();
      addToast(`Account ${account.accountNumber} ${account.closed ? "reopened" : "closed"}`, "success");
    } catch (e) { handleErr(e); }
  };

  const handlePassword = async (account: ShopAccount) => {
    try {
      await shopFetch(`/accounts/${account.id}/password`, token, { method: "PUT" });
      addToast("Password reset successful", "success");
    } catch (e) { handleErr(e); }
  };

  const handleReverse = async (account: ShopAccount) => {
    if (account.balance <= 0) {
      addToast("No balance to reverse", "warning");
      return;
    }
    if (!confirm(`Reverse $${formatMoney(account.balance)} from account ${account.accountNumber}?\n\nThis will only work if the player has NOT played yet.`)) return;
    try {
      await shopFetch(`/accounts/${account.id}/reverse`, token, { method: "POST" });
      addToast(`Reversed $${formatMoney(account.balance)} from ${account.accountNumber}`, "success");
      fetchAccounts();
      onRefreshBalance();
    } catch (e) { handleErr(e); }
  };

  const inputStyle: React.CSSProperties = {
    border: "1px solid #ddd", borderRadius: 6, padding: "8px 12px",
    fontSize: "0.85rem", outline: "none", boxSizing: "border-box",
  };

  const thStyle: React.CSSProperties = {
    padding: "10px 8px", textAlign: "left", borderBottom: "2px solid #e0e0e0",
    fontSize: "0.75rem", fontWeight: 700, color: "#666", whiteSpace: "nowrap",
    textTransform: "uppercase",
  };

  const tdStyle: React.CSSProperties = {
    padding: "8px 8px", borderBottom: "1px solid #eee", fontSize: "0.82rem",
    whiteSpace: "nowrap", color: "#333",
  };

  const btnSmall = (bg: string, color: string = "#fff"): React.CSSProperties => ({
    background: bg, color, border: bg === "#fff" || bg === "transparent" ? "1px solid #ccc" : "none",
    borderRadius: 4, padding: "4px 10px", cursor: "pointer", fontSize: "0.75rem", fontWeight: 600,
  });

  return (
    <div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <div style={{ display: "flex", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 400, background: "#fff", border: "1px solid #e0e0e0", borderRadius: 8, padding: 20 }}>
          <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#333", marginBottom: 8 }}>Platform</div>
          <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
            <button onClick={() => setSelectedPlatform("River")} style={{
              flex: 1, padding: "16px 20px", borderRadius: 8, cursor: "pointer",
              background: selectedPlatform === "River" ? `linear-gradient(135deg, ${BLUE}, ${BLUE_DARK})` : "#f5f5f5",
              border: selectedPlatform === "River" ? "none" : "2px solid #ddd",
              color: selectedPlatform === "River" ? "#fff" : "#333",
              display: "flex", alignItems: "center", gap: 12, position: "relative",
            }}>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>RIVER</div>
                <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>river777.com</div>
              </div>
              {selectedPlatform === "River" && (
                <div style={{ position: "absolute", top: 6, right: 6, color: "#4caf50", fontSize: "1.2rem", textShadow: "0 0 2px rgba(0,0,0,0.3)" }}>✓</div>
              )}
            </button>
            <button onClick={() => setSelectedPlatform("Thunder7")} style={{
              flex: 1, padding: "16px 20px", borderRadius: 8, cursor: "pointer",
              background: selectedPlatform === "Thunder7" ? `linear-gradient(135deg, ${ORANGE}, ${ORANGE_DARK})` : "#f5f5f5",
              border: selectedPlatform === "Thunder7" ? "none" : "2px solid #ddd",
              color: selectedPlatform === "Thunder7" ? "#fff" : "#333",
              display: "flex", alignItems: "center", gap: 12, position: "relative",
            }}>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>THUNDER7</div>
                <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>thunder7 app</div>
              </div>
              {selectedPlatform === "Thunder7" && (
                <div style={{ position: "absolute", top: 6, right: 6, color: "#4caf50", fontSize: "1.2rem", textShadow: "0 0 2px rgba(0,0,0,0.3)" }}>✓</div>
              )}
            </button>
          </div>
          <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: "0.75rem", color: "#666", marginBottom: 4, display: "block" }}>Purchase Amount *</label>
              <input style={{ ...inputStyle, width: "100%" }} type="number" step="0.01" min="0" value={purchaseAmount} onChange={(e) => setPurchaseAmount(e.target.value)} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: "0.75rem", color: "#666", marginBottom: 4, display: "block" }}>Username/Notes</label>
              <input style={{ ...inputStyle, width: "100%" }} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username or notes" />
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: "0.85rem", color: "#333", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={bounceback} onChange={(e) => setBounceback(e.target.checked)} />
              Bounceback ☑ Available
            </label>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={handleCreateAccount} style={{
              background: BLUE, color: "#fff", border: "none", borderRadius: 6,
              padding: "10px 24px", fontWeight: 600, cursor: "pointer", fontSize: "0.85rem",
            }}>Create account</button>
            <button onClick={() => { setPurchaseAmount("0.00"); setUsername(""); }} style={{
              background: "#fff", color: "#333", border: "1px solid #ccc", borderRadius: 6,
              padding: "10px 24px", fontWeight: 600, cursor: "pointer", fontSize: "0.85rem",
            }}>Cancel</button>
          </div>
        </div>

        <div style={{
          width: 260, background: "linear-gradient(135deg, #1a237e, #283593)", borderRadius: 12,
          padding: 20, color: "#fff", display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "center", gap: 12,
        }}>
          <div style={{ fontSize: "0.8rem", color: "#90caf9" }}>River offers</div>
          <div style={{
            width: 120, height: 120, borderRadius: "50%", border: "4px solid #ffd740",
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "conic-gradient(#f44336, #ff9800, #ffeb3b, #4caf50, #2196f3, #9c27b0, #f44336)",
          }}>
            <div style={{
              width: 80, height: 80, borderRadius: "50%", background: "#1a237e",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.65rem", fontWeight: 700, textAlign: "center", lineHeight: 1.3,
            }}>DAILY<br/>WHEEL</div>
          </div>
          <div style={{ fontSize: "0.75rem", textAlign: "center", lineHeight: 1.4 }}>
            Up to <strong>12500</strong> entries<br/>every day
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 16, justifyContent: "flex-end" }}>
        <input
          style={{ ...inputStyle, width: 260 }}
          placeholder="Account # or Username"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        />
        <button onClick={handleSearch} style={{
          background: BLUE, color: "#fff", border: "none", borderRadius: 6,
          padding: "8px 20px", fontWeight: 600, cursor: "pointer", fontSize: "0.85rem",
        }}>Search</button>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
          <thead>
            <tr style={{ background: "#fafafa" }}>
              <th style={thStyle}>Platform</th>
              <th style={thStyle}>Account #</th>
              <th style={thStyle}>Username/Notes</th>
              <th style={thStyle}>Created</th>
              <th style={thStyle}>Balance / Total Win</th>
              <th style={thStyle}>State</th>
              <th style={thStyle}>Purchase / Redeem</th>
              <th style={thStyle}>Promo</th>
              <th style={thStyle}>Reverse</th>
              <th style={thStyle}>Lock</th>
              <th style={thStyle}>PWD</th>
              <th style={thStyle}>Close</th>
              <th style={thStyle}>Hist</th>
              <th style={thStyle}>Logs</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={14} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : accounts.length === 0 ? (
              <tr><td colSpan={14} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No accounts found</td></tr>
            ) : accounts.map((acc, i) => {
              const isRiver = acc.platform === "River";
              return (
                <tr key={acc.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                  <td style={tdStyle}>
                    <span style={{ fontWeight: 600, color: isRiver ? BLUE : ORANGE }}>{acc.platform}</span>
                  </td>
                  <td style={tdStyle}>
                    <span style={{
                      background: isRiver ? "#e3f2fd" : "#fff3e0",
                      color: isRiver ? BLUE : ORANGE,
                      padding: "3px 8px", borderRadius: 4, fontWeight: 600, fontSize: "0.8rem",
                      fontFamily: "monospace",
                    }}>{acc.accountNumber}</span>
                  </td>
                  <td style={tdStyle}>{acc.username || "—"}</td>
                  <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(acc.createdAt)}</td>
                  <td style={{ ...tdStyle, fontWeight: 700, color: acc.balance > 0 ? GREEN : "#333" }}>{formatMoney(acc.balance)} / {formatMoney(acc.totalWin)}</td>
                  <td style={tdStyle}>
                    {acc.closed ? (
                      <span style={{ background: "#ffebee", color: RED, padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600 }}>Closed</span>
                    ) : (
                      <span style={{
                        background: acc.state === "Online" ? "#e8f5e9" : "#ffebee",
                        color: acc.state === "Online" ? GREEN : RED,
                        padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600,
                      }}>{acc.state || "Offline"}</span>
                    )}
                  </td>
                  <td style={tdStyle}>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button onClick={() => { setPurchaseModal(acc); setModalAmount(""); }} style={btnSmall(BLUE)}>Purchase</button>
                      <button onClick={() => { setRedeemModal(acc); setModalAmount(""); }} style={btnSmall(ORANGE)}>Redeem</button>
                    </div>
                  </td>
                  <td style={tdStyle}><button style={btnSmall(BLUE)}>Promo</button></td>
                  <td style={tdStyle}><button onClick={() => handleReverse(acc)} style={btnSmall("#fff", "#333")}>Reverse</button></td>
                  <td style={tdStyle}>
                    <input type="checkbox" checked={acc.locked} onChange={() => handleLock(acc)} style={{ cursor: "pointer" }} />
                  </td>
                  <td style={tdStyle}>
                    <button onClick={() => handlePassword(acc)} style={btnSmall("#fff", "#333")} title="Reset Password">🔑</button>
                  </td>
                  <td style={tdStyle}>
                    <button onClick={() => handleClose(acc)} style={btnSmall("#fff", RED)} title="Close Account">
                      {acc.closed ? "Open" : "Close"}
                    </button>
                  </td>
                  <td style={tdStyle}><button style={btnSmall("#fff", "#333")} title="History">📋</button></td>
                  <td style={tdStyle}><button style={btnSmall("#fff", "#333")} title="Logs">📊</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {purchaseModal && (
        <Modal title={`Purchase for account ${purchaseModal.accountNumber}`} onClose={() => setPurchaseModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ color: "#666", fontSize: "0.85rem" }}>
              Current balance: <strong style={{ color: GREEN }}>{formatMoney(purchaseModal.balance)}</strong>
            </div>
            <input
              style={{ border: "1px solid #ddd", borderRadius: 6, padding: "10px 14px", fontSize: "0.9rem", outline: "none", width: "100%", boxSizing: "border-box" }}
              type="number" step="0.01" min="0" placeholder="Amount"
              value={modalAmount} onChange={(e) => setModalAmount(e.target.value)} autoFocus
            />
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button onClick={() => setPurchaseModal(null)} style={{ background: "#f5f5f5", color: "#333", border: "1px solid #ccc", borderRadius: 6, padding: "8px 16px", cursor: "pointer", fontWeight: 600 }}>Cancel</button>
              <button onClick={handlePurchase} style={{ background: GREEN, color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", cursor: "pointer", fontWeight: 600 }}>Confirm</button>
            </div>
          </div>
        </Modal>
      )}

      {redeemModal && (
        <Modal title={`Redeem from account ${redeemModal.accountNumber}`} onClose={() => setRedeemModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ color: "#666", fontSize: "0.85rem" }}>
              Redeemable wins: <strong style={{ color: GREEN }}>{formatMoney(redeemModal.totalWin || 0)}</strong>
            </div>
            <input
              style={{ border: "1px solid #ddd", borderRadius: 6, padding: "10px 14px", fontSize: "0.9rem", outline: "none", width: "100%", boxSizing: "border-box" }}
              type="number" step="0.01" min="0" placeholder="Amount"
              value={modalAmount} onChange={(e) => setModalAmount(e.target.value)} autoFocus
            />
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button onClick={() => setRedeemModal(null)} style={{ background: "#f5f5f5", color: "#333", border: "1px solid #ccc", borderRadius: 6, padding: "8px 16px", cursor: "pointer", fontWeight: 600 }}>Cancel</button>
              <button onClick={handleRedeem} style={{ background: GREEN, color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", cursor: "pointer", fontWeight: 600 }}>Confirm</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TransactionsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [items, setItems] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  useEffect(() => {
    shopFetch("/transactions", token).then(setItems).catch((e) => {
      if (e?.message === "SESSION_EXPIRED") onLogoutRef.current();
    }).finally(() => setLoading(false));
  }, [token]);

  const thStyle: React.CSSProperties = {
    padding: "10px 12px", textAlign: "left", borderBottom: "2px solid #e0e0e0",
    fontSize: "0.75rem", fontWeight: 700, color: "#666", textTransform: "uppercase",
  };
  const tdStyle: React.CSSProperties = {
    padding: "8px 12px", borderBottom: "1px solid #eee", fontSize: "0.85rem", color: "#333",
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 16px", color: "#333", fontSize: "1.2rem" }}>Transactions History</h2>
      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 800 }}>
          <thead><tr style={{ background: "#fafafa" }}>
            <th style={thStyle}>ID</th>
            <th style={thStyle}>Type</th>
            <th style={thStyle}>Amount</th>
            <th style={thStyle}>Balance Before</th>
            <th style={thStyle}>Balance After</th>
            <th style={thStyle}>Description</th>
            <th style={thStyle}>Date</th>
          </tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No transactions found</td></tr>
            ) : items.map((t, i) => (
              <tr key={t.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={tdStyle}>{t.id}</td>
                <td style={tdStyle}>
                  <span style={{
                    background: t.type === "purchase" ? "#e3f2fd" : "#fff3e0",
                    color: t.type === "purchase" ? BLUE : ORANGE,
                    padding: "2px 8px", borderRadius: 4, fontWeight: 600, fontSize: "0.8rem",
                  }}>{t.type}</span>
                </td>
                <td style={{ ...tdStyle, fontWeight: 700, color: t.amount >= 0 ? GREEN : RED }}>{formatMoney(t.amount)}</td>
                <td style={tdStyle}>{formatMoney(t.balanceBefore)}</td>
                <td style={tdStyle}>{formatMoney(t.balanceAfter)}</td>
                <td style={tdStyle}>{t.description || "—"}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(t.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function JackpotsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [items, setItems] = useState<JackpotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  useEffect(() => {
    shopFetch("/jackpots", token).then(setItems).catch((e) => {
      if (e?.message === "SESSION_EXPIRED") onLogoutRef.current();
    }).finally(() => setLoading(false));
  }, [token]);

  const thStyle: React.CSSProperties = {
    padding: "10px 12px", textAlign: "left", borderBottom: "2px solid #e0e0e0",
    fontSize: "0.75rem", fontWeight: 700, color: "#666", textTransform: "uppercase",
  };
  const tdStyle: React.CSSProperties = {
    padding: "8px 12px", borderBottom: "1px solid #eee", fontSize: "0.85rem", color: "#333",
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 16px", color: "#333", fontSize: "1.2rem" }}>Jackpots History</h2>
      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 600 }}>
          <thead><tr style={{ background: "#fafafa" }}>
            <th style={thStyle}>ID</th>
            <th style={thStyle}>Type</th>
            <th style={thStyle}>Amount</th>
            <th style={thStyle}>Game</th>
            <th style={thStyle}>Date</th>
          </tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={5} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No jackpots found</td></tr>
            ) : items.map((j, i) => (
              <tr key={j.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={tdStyle}>{j.id}</td>
                <td style={tdStyle}>{j.jackpotType}</td>
                <td style={{ ...tdStyle, fontWeight: 700, color: GREEN }}>{formatMoney(j.amount)}</td>
                <td style={tdStyle}>{j.game || "—"}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(j.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface CashierItem {
  id: number;
  shopId: number;
  login: string;
  name: string | null;
  allowedIp: string | null;
  createdAt: string;
}

function CashiersPage({ token, onLogout, shopLogin }: { token: string; onLogout: () => void; shopLogin: string }) {
  const [cashiersList, setCashiersList] = useState<CashierItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editCashier, setEditCashier] = useState<CashierItem | null>(null);

  const [formLogin, setFormLogin] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRepeat, setFormRepeat] = useState("");
  const [formName, setFormName] = useState("");
  const [formIp, setFormIp] = useState("");
  const [formError, setFormError] = useState("");

  const fetchCashiers = useCallback(async () => {
    try {
      const data = await shopFetch("/cashiers", token);
      setCashiersList(data);
    } catch (err: any) {
      if (err?.message === "SESSION_EXPIRED") onLogout();
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => { fetchCashiers(); }, [fetchCashiers]);

  const resetForm = () => {
    setFormLogin(""); setFormPassword(""); setFormRepeat("");
    setFormName(""); setFormIp(""); setFormError("");
  };

  const openCreate = () => {
    resetForm();
    setEditCashier(null);
    setShowCreate(true);
  };

  const openEdit = (c: CashierItem) => {
    setEditCashier(c);
    setFormLogin(c.login);
    setFormPassword(""); setFormRepeat("");
    setFormName(c.name || "");
    setFormIp(c.allowedIp || "");
    setFormError("");
    setShowCreate(true);
  };

  const handleSubmit = async () => {
    setFormError("");
    if (!editCashier) {
      if (!formLogin.trim()) { setFormError("Login is required"); return; }
      if (!formPassword) { setFormError("Password is required"); return; }
      if (formPassword.length < 8) { setFormError("Min 8 characters & 1 uppercase"); return; }
      if (!/[A-Z]/.test(formPassword)) { setFormError("Password must contain at least 1 uppercase letter"); return; }
      if (formPassword !== formRepeat) { setFormError("Passwords do not match"); return; }
      try {
        await shopFetch("/cashiers", token, {
          method: "POST",
          body: JSON.stringify({
            login: formLogin.trim(),
            password: formPassword,
            name: formName.trim(),
            allowedIp: formIp.trim(),
          }),
        });
        setShowCreate(false);
        resetForm();
        fetchCashiers();
      } catch (err: any) {
        if (err?.message === "SESSION_EXPIRED") onLogout();
        else setFormError(err?.message || "Failed to create cashier");
      }
    } else {
      if (formPassword) {
        if (formPassword.length < 8) { setFormError("Min 8 characters & 1 uppercase"); return; }
        if (!/[A-Z]/.test(formPassword)) { setFormError("Password must contain at least 1 uppercase letter"); return; }
        if (formPassword !== formRepeat) { setFormError("Passwords do not match"); return; }
      }
      try {
        await shopFetch(`/cashiers/${editCashier.id}`, token, {
          method: "PUT",
          body: JSON.stringify({
            password: formPassword || undefined,
            name: formName.trim(),
            allowedIp: formIp.trim(),
          }),
        });
        setShowCreate(false);
        setEditCashier(null);
        resetForm();
        fetchCashiers();
      } catch (err: any) {
        if (err?.message === "SESSION_EXPIRED") onLogout();
        else setFormError(err?.message || "Failed to update cashier");
      }
    }
  };

  const handleDelete = async (c: CashierItem) => {
    if (!confirm(`Delete cashier "${c.login}"?`)) return;
    try {
      await shopFetch(`/cashiers/${c.id}`, token, { method: "DELETE" });
      fetchCashiers();
    } catch (err: any) {
      if (err?.message === "SESSION_EXPIRED") onLogout();
    }
  };

  const thStyle: React.CSSProperties = {
    padding: "10px 14px", textAlign: "left", fontWeight: 600,
    fontSize: "0.82rem", color: "#fff", background: "#3d6b3d",
    borderBottom: "2px solid #2e5a2e",
  };
  const tdStyle: React.CSSProperties = {
    padding: "10px 14px", fontSize: "0.82rem", color: "#333",
    borderBottom: "1px solid #eee",
  };
  const inputStyle: React.CSSProperties = {
    padding: "7px 10px", border: "1px solid #ccc", borderRadius: 4,
    fontSize: "0.85rem", width: "100%", boxSizing: "border-box",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: "0.82rem", fontWeight: 600, color: "#555",
    textAlign: "right", minWidth: 130, paddingRight: 8,
  };
  const btnBlue: React.CSSProperties = {
    padding: "7px 18px", background: BLUE, color: "#fff",
    border: "none", borderRadius: 4, cursor: "pointer", fontWeight: 600, fontSize: "0.82rem",
  };
  const btnGray: React.CSSProperties = {
    padding: "7px 18px", background: "#e0e0e0", color: "#333",
    border: "none", borderRadius: 4, cursor: "pointer", fontWeight: 600, fontSize: "0.82rem",
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, color: "#333", fontSize: "1.1rem" }}>Cashiers Management</h2>
        <button onClick={openCreate} style={btnBlue}>+ Create Cashier</button>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={thStyle}>Login</th>
              <th style={thStyle}>Name</th>
              <th style={thStyle}>Allowed IP</th>
              <th style={{ ...thStyle, textAlign: "center" }}>Manage</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#999" }}>Loading...</td></tr>
            ) : cashiersList.length === 0 ? (
              <tr><td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#999" }}>No cashiers found</td></tr>
            ) : cashiersList.map(c => (
              <tr key={c.id} style={{ background: "#fff" }} onMouseEnter={e => (e.currentTarget.style.background = "#f9f9f9")} onMouseLeave={e => (e.currentTarget.style.background = "#fff")}>
                <td style={tdStyle}>{c.login}</td>
                <td style={tdStyle}>{c.name || "—"}</td>
                <td style={tdStyle}>{c.allowedIp || "—"}</td>
                <td style={{ ...tdStyle, textAlign: "center" }}>
                  <button onClick={() => openEdit(c)} style={{
                    padding: "3px 10px", background: "#e3f2fd", color: BLUE,
                    border: `1px solid ${BLUE}`, borderRadius: 4, cursor: "pointer",
                    fontSize: "0.75rem", fontWeight: 600, marginRight: 6,
                  }}>Edit</button>
                  <button onClick={() => handleDelete(c)} style={{
                    padding: "3px 10px", background: "#ffebee", color: RED,
                    border: `1px solid ${RED}`, borderRadius: 4, cursor: "pointer",
                    fontSize: "0.75rem", fontWeight: 600,
                  }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <Modal title={editCashier ? "Edit cashier" : "Create cashier"} onClose={() => { setShowCreate(false); setEditCashier(null); resetForm(); }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={labelStyle}>Login *</span>
              {editCashier ? (
                <span style={{ fontSize: "0.85rem", color: "#333", fontWeight: 600 }}>{editCashier.login}</span>
              ) : (
                <div style={{ display: "flex", alignItems: "center", flex: 1, gap: 0 }}>
                  <span style={{
                    padding: "7px 8px", background: "#f5f5f5", border: "1px solid #ccc",
                    borderRight: "none", borderRadius: "4px 0 0 4px", fontSize: "0.82rem",
                    color: "#666", whiteSpace: "nowrap",
                  }}>{shopLogin}_</span>
                  <input value={formLogin} onChange={e => setFormLogin(e.target.value)}
                    style={{ ...inputStyle, borderRadius: "0 4px 4px 0" }} placeholder="cashier_login" />
                </div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={labelStyle}>
                Password *
                <div style={{ fontSize: "0.65rem", fontWeight: 400, color: "#999" }}>Min 8 characters & 1 uppercase</div>
              </span>
              <input type="password" value={formPassword} onChange={e => setFormPassword(e.target.value)}
                style={{ ...inputStyle, flex: 1 }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={labelStyle}>Repeat password *</span>
              <input type="password" value={formRepeat} onChange={e => setFormRepeat(e.target.value)}
                style={{ ...inputStyle, flex: 1 }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={labelStyle}>Name</span>
              <input value={formName} onChange={e => setFormName(e.target.value)}
                style={{ ...inputStyle, flex: 1 }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={labelStyle}>
                Allowed IP
                <div style={{ fontSize: "0.65rem", fontWeight: 400, color: "#999" }}>comma separated</div>
              </span>
              <input value={formIp} onChange={e => setFormIp(e.target.value)}
                style={{ ...inputStyle, flex: 1 }} />
            </div>
            {formError && (
              <div style={{ color: RED, fontSize: "0.8rem", fontWeight: 600, textAlign: "center" }}>{formError}</div>
            )}
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 4 }}>
              <button onClick={handleSubmit} style={btnBlue}>{editCashier ? "Save" : "Create"}</button>
              <button onClick={() => { setShowCreate(false); setEditCashier(null); resetForm(); }} style={btnGray}>Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ApiServicePage({ token }: { token: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const sectionStyle: React.CSSProperties = {
    background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0",
    padding: 20, marginBottom: 16,
  };
  const titleStyle: React.CSSProperties = {
    fontSize: "1rem", fontWeight: 700, color: "#333", margin: "0 0 4px",
    display: "flex", alignItems: "center", gap: 8,
  };
  const methodBadge = (method: string): React.CSSProperties => ({
    display: "inline-block", padding: "2px 8px", borderRadius: 4,
    fontSize: "0.7rem", fontWeight: 700, color: "#fff", letterSpacing: "0.5px",
    background: method === "POST" ? "#4caf50" : method === "PUT" ? "#ff9800" : method === "DELETE" ? "#f44336" : "#1976d2",
  });
  const codeBlockStyle: React.CSSProperties = {
    background: "#1e1e2e", color: "#cdd6f4", borderRadius: 6,
    padding: 14, fontSize: "0.78rem", fontFamily: "'Fira Code', 'Consolas', monospace",
    overflowX: "auto", position: "relative", lineHeight: 1.6, whiteSpace: "pre",
  };
  const paramRow: React.CSSProperties = {
    display: "flex", gap: 8, padding: "6px 0", borderBottom: "1px solid #f0f0f0",
    fontSize: "0.82rem", alignItems: "center",
  };
  const paramName: React.CSSProperties = { fontWeight: 700, color: "#1976d2", minWidth: 120, fontFamily: "monospace" };
  const paramType: React.CSSProperties = { color: "#888", minWidth: 70, fontSize: "0.75rem" };
  const paramDesc: React.CSSProperties = { color: "#555", flex: 1 };
  const required: React.CSSProperties = { color: "#f44336", fontSize: "0.7rem", fontWeight: 700 };
  const optional: React.CSSProperties = { color: "#999", fontSize: "0.7rem" };
  const responseTitle: React.CSSProperties = { fontSize: "0.8rem", fontWeight: 700, color: "#333", margin: "12px 0 6px" };

  const endpoints = [
    {
      id: "auth",
      title: "Authentication",
      method: "INFO",
      path: "",
      desc: "All API requests require a Bearer token in the Authorization header. Use your shop login token.",
      example: `Authorization: Bearer ${token.substring(0, 20)}...`,
      noParams: true,
    },
    {
      id: "create",
      title: "Create Account",
      method: "POST",
      path: "/api/shop/accounts",
      desc: "Create a new player account with an optional initial deposit.",
      params: [
        { name: "platform", type: "string", desc: "Platform name (e.g. \"River\", \"Thunder7\")", req: true },
        { name: "username", type: "string", desc: "Player username or notes", req: false },
        { name: "purchaseAmount", type: "number", desc: "Initial deposit amount (0 if no deposit)", req: false },
        { name: "bounceback", type: "boolean", desc: "Enable bounceback (default: true)", req: false },
      ],
      example: `curl -X POST "${baseUrl}/api/shop/accounts" \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "platform": "River",
    "username": "Player1",
    "purchaseAmount": 50,
    "bounceback": true
  }'`,
      response: `{
  "id": 1,
  "accountNumber": "79-12-82-58-94-28",
  "balance": 50,
  "platform": "River",
  "username": "Player1",
  "purchaseTotal": 50,
  "redeemTotal": 0,
  "totalWin": 0,
  "locked": false,
  "closed": false
}`,
      errors: ["Insufficient shop balance"],
    },
    {
      id: "purchase",
      title: "Purchase (Deposit to Player)",
      method: "POST",
      path: "/api/shop/accounts/:id/purchase",
      desc: "Add credits to a player account. Deducts from your shop balance.",
      params: [
        { name: "id", type: "number", desc: "Account ID (in URL)", req: true },
        { name: "amount", type: "number", desc: "Amount to deposit (must be > 0)", req: true },
      ],
      example: `curl -X POST "${baseUrl}/api/shop/accounts/1/purchase" \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "amount": 25.00 }'`,
      response: `{
  "id": 1,
  "balance": 75.00,
  "purchaseTotal": 75.00,
  ...
}`,
      errors: ["Insufficient shop balance", "Account is locked", "Account is closed", "Account not found"],
    },
    {
      id: "redeem",
      title: "Redeem (Withdraw Winnings)",
      method: "POST",
      path: "/api/shop/accounts/:id/redeem",
      desc: "Redeem player winnings. Only deducts from totalWin (not balance). Adds back to shop balance.",
      params: [
        { name: "id", type: "number", desc: "Account ID (in URL)", req: true },
        { name: "amount", type: "number", desc: "Amount to redeem (must be <= totalWin)", req: true },
      ],
      example: `curl -X POST "${baseUrl}/api/shop/accounts/1/redeem" \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "amount": 10.00 }'`,
      response: `{
  "id": 1,
  "totalWin": 11.55,
  "redeemTotal": 10.00,
  ...
}`,
      errors: ["Insufficient win balance", "Account is locked", "Account is closed"],
    },
    {
      id: "reverse",
      title: "Reverse (Undo Deposit)",
      method: "POST",
      path: "/api/shop/accounts/:id/reverse",
      desc: "Reverse the last deposit. Only works if the player has NOT played any games since the deposit. Returns the full balance back to the shop.",
      params: [
        { name: "id", type: "number", desc: "Account ID (in URL)", req: true },
      ],
      example: `curl -X POST "${baseUrl}/api/shop/accounts/1/reverse" \\
  -H "Authorization: Bearer YOUR_TOKEN"`,
      response: `{
  "id": 1,
  "balance": 0,
  "purchaseTotal": 25.00,
  ...
}`,
      errors: ["No balance to reverse", "No purchase found to reverse", "Cannot reverse — player has already played"],
    },
    {
      id: "lock",
      title: "Lock / Unlock Account",
      method: "PUT",
      path: "/api/shop/accounts/:id/lock",
      desc: "Toggle the lock state of a player account. Locked accounts cannot log in or play.",
      params: [
        { name: "id", type: "number", desc: "Account ID (in URL)", req: true },
      ],
      example: `curl -X PUT "${baseUrl}/api/shop/accounts/1/lock" \\
  -H "Authorization: Bearer YOUR_TOKEN"`,
      response: `{ "id": 1, "locked": true, ... }`,
      errors: ["Account not found"],
    },
    {
      id: "close",
      title: "Close / Reopen Account",
      method: "PUT",
      path: "/api/shop/accounts/:id/close",
      desc: "Toggle the closed state of a player account. Closed accounts cannot be used.",
      params: [
        { name: "id", type: "number", desc: "Account ID (in URL)", req: true },
      ],
      example: `curl -X PUT "${baseUrl}/api/shop/accounts/1/close" \\
  -H "Authorization: Bearer YOUR_TOKEN"`,
      response: `{ "id": 1, "closed": true, ... }`,
      errors: ["Account not found"],
    },
    {
      id: "list",
      title: "List Accounts",
      method: "GET",
      path: "/api/shop/accounts",
      desc: "Get all player accounts for your shop. Optionally search by account number or username.",
      params: [
        { name: "search", type: "string", desc: "Search query (in URL query param, optional)", req: false },
      ],
      example: `curl "${baseUrl}/api/shop/accounts?search=79-12" \\
  -H "Authorization: Bearer YOUR_TOKEN"`,
      response: `[
  { "id": 1, "accountNumber": "79-12-82-58-94-28", "balance": 50, ... },
  ...
]`,
      errors: [],
    },
  ];

  return (
    <div>
      <h2 style={{ margin: "0 0 6px", color: "#333", fontSize: "1.2rem" }}>API Service Documentation</h2>
      <p style={{ color: "#666", fontSize: "0.85rem", margin: "0 0 20px" }}>
        Use these endpoints to integrate with your systems. All requests require your shop authentication token.
      </p>

      <div style={sectionStyle}>
        <div style={titleStyle}>
          <span style={{ ...methodBadge("GET"), background: "#9c27b0" }}>AUTH</span>
          Authentication
        </div>
        <p style={{ color: "#555", fontSize: "0.85rem", margin: "8px 0" }}>
          Include your token in the <code style={{ background: "#f5f5f5", padding: "1px 6px", borderRadius: 3 }}>Authorization</code> header for every request:
        </p>
        <div style={codeBlockStyle}>
          <button onClick={() => copyToClipboard(`Authorization: Bearer ${token}`, "auth")} style={{
            position: "absolute", top: 8, right: 8, background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.2)", borderRadius: 4, color: "#cdd6f4",
            padding: "3px 8px", cursor: "pointer", fontSize: "0.7rem",
          }}>{copied === "auth" ? "Copied!" : "Copy"}</button>
{`Authorization: Bearer ${token}`}
        </div>
        <p style={{ color: "#e65100", fontSize: "0.78rem", margin: "8px 0 0", fontWeight: 600 }}>
          Keep your token secret. Do not share it publicly.
        </p>
      </div>

      {endpoints.filter(e => e.id !== "auth").map(ep => (
        <div key={ep.id} style={sectionStyle}>
          <div style={titleStyle}>
            <span style={methodBadge(ep.method)}>{ep.method}</span>
            {ep.title}
          </div>
          <p style={{ color: "#555", fontSize: "0.85rem", margin: "6px 0" }}>{ep.desc}</p>

          <div style={{
            background: "#f5f5f5", padding: "8px 14px", borderRadius: 6, fontFamily: "monospace",
            fontSize: "0.82rem", color: "#333", margin: "8px 0", fontWeight: 600,
          }}>
            {ep.method} {ep.path}
          </div>

          {ep.params && ep.params.length > 0 && (
            <>
              <div style={responseTitle}>Parameters</div>
              <div style={{ border: "1px solid #f0f0f0", borderRadius: 6, padding: "4px 12px" }}>
                {ep.params.map(p => (
                  <div key={p.name} style={paramRow}>
                    <span style={paramName}>{p.name}</span>
                    <span style={paramType}>{p.type}</span>
                    <span style={paramDesc}>{p.desc}</span>
                    <span style={p.req ? required : optional}>{p.req ? "required" : "optional"}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div style={responseTitle}>Example Request</div>
          <div style={codeBlockStyle}>
            <button onClick={() => copyToClipboard(ep.example, ep.id)} style={{
              position: "absolute", top: 8, right: 8, background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.2)", borderRadius: 4, color: "#cdd6f4",
              padding: "3px 8px", cursor: "pointer", fontSize: "0.7rem",
            }}>{copied === ep.id ? "Copied!" : "Copy"}</button>
{ep.example}
          </div>

          {ep.response && (
            <>
              <div style={responseTitle}>Example Response</div>
              <div style={{ ...codeBlockStyle, background: "#1a1a2e" }}>
{ep.response}
              </div>
            </>
          )}

          {ep.errors && ep.errors.length > 0 && (
            <>
              <div style={responseTitle}>Possible Errors</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {ep.errors.map(err => (
                  <span key={err} style={{
                    background: "#ffebee", color: "#c62828", padding: "3px 10px",
                    borderRadius: 4, fontSize: "0.75rem", fontWeight: 600, border: "1px solid #ef9a9a",
                  }}>{err}</span>
                ))}
              </div>
            </>
          )}
        </div>
      ))}

      <div style={sectionStyle}>
        <div style={titleStyle}>
          <span style={{ ...methodBadge("GET"), background: "#607d8b" }}>NOTE</span>
          Error Handling
        </div>
        <p style={{ color: "#555", fontSize: "0.85rem", margin: "8px 0" }}>
          All errors return a JSON object with an <code style={{ background: "#f5f5f5", padding: "1px 6px", borderRadius: 3 }}>error</code> field:
        </p>
        <div style={{ ...codeBlockStyle, background: "#1a1a2e" }}>
{`{
  "error": "Error message description"
}

HTTP Status Codes:
  200 - Success
  400 - Bad request (invalid input, insufficient balance, etc.)
  401 - Unauthorized (invalid or expired token)
  404 - Resource not found`}
        </div>
      </div>
    </div>
  );
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div style={{ padding: 40, textAlign: "center" }}>
      <h2 style={{ color: "#333", margin: "0 0 12px" }}>{title}</h2>
      <p style={{ color: "#888" }}>This section is under development.</p>
    </div>
  );
}

export default function ShopDashboard({ token, onLogout, role = "shop" }: { token: string; onLogout: () => void; role?: string }) {
  const isCashier = role === "cashier";
  const [shopInfo, setShopInfo] = useState<ShopInfo | null>(null);
  const [currentPage, setCurrentPage] = useState<Page>("accounts");
  const [dateTime, setDateTime] = useState(getCurrentDateTime());
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const handleErr = useCallback((err: any) => {
    if (err?.message === "SESSION_EXPIRED") onLogoutRef.current();
  }, []);

  const fetchedRef = useRef(false);
  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    shopFetch("/me", token).then((data) => {
      setShopInfo(data);
    }).catch(handleErr);
  }, [token, handleErr]);

  useEffect(() => {
    const interval = setInterval(() => setDateTime(getCurrentDateTime()), 1000);
    return () => clearInterval(interval);
  }, []);

  const refreshBalance = useCallback(() => {
    shopFetch("/me", token).then((data) => setShopInfo(data)).catch(handleErr);
  }, [token, handleErr]);

  const navItems: { page: Page; label: string; bold?: boolean }[] = isCashier
    ? [
        { page: "accounts", label: "Accounts management", bold: true },
        { page: "accounts_history", label: "Accounts history" },
      ]
    : [
        { page: "accounts", label: "Accounts management", bold: true },
        { page: "accounts_history", label: "Accounts history" },
        { page: "transactions", label: "Transactions history" },
        { page: "jackpots", label: "Jackpots history" },
        { page: "cashiers", label: "Cashiers management" },
      ];

  const navItems2: { page: Page; label: string }[] = isCashier
    ? [
        { page: "promotions", label: "Promotions" },
        { page: "downloads", label: "Download materials" },
      ]
    : [
        { page: "promotions", label: "Promotions" },
        { page: "downloads", label: "Download materials" },
        { page: "api_service", label: "API Service" },
      ];

  const navLinkStyle = (active: boolean, bold?: boolean): React.CSSProperties => ({
    display: "block", padding: "7px 12px",
    cursor: "pointer", fontSize: "0.82rem",
    fontWeight: bold ? 700 : 400,
    color: active ? BLUE : BLUE,
    background: active ? "#e3f2fd" : "transparent",
    textDecoration: "none", border: "none", width: "100%", textAlign: "left",
    borderRadius: 4,
  });

  const sidebarStyle: React.CSSProperties = {
    width: 220, minWidth: 220, background: "#fff", borderRight: "1px solid #e0e0e0",
    display: "flex", flexDirection: "column", overflow: "auto",
    position: "relative", zIndex: 100,
  };

  return (
    <div style={{
      width: "100vw", height: "100vh", display: "flex",
      fontFamily: "'Inter', Arial, sans-serif", background: "#f5f5f5",
    }}>
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.3)", zIndex: 99,
          display: "none",
        }} className="shop-sidebar-overlay" />
      )}

      <style>{`
        @media (max-width: 767px) {
          .shop-sidebar { display: none !important; }
          .shop-sidebar.open { display: flex !important; position: fixed !important; top: 0; left: 0; bottom: 0; z-index: 100; }
          .shop-sidebar-overlay { display: block !important; }
          .shop-hamburger { display: flex !important; }
        }
        @media (min-width: 768px) {
          .shop-sidebar { display: flex !important; }
          .shop-hamburger { display: none !important; }
          .shop-sidebar-overlay { display: none !important; }
        }
      `}</style>

      <div className={`shop-sidebar${sidebarOpen ? " open" : ""}`} style={sidebarStyle}>
        <div style={{
          background: "#e3f2fd", padding: "14px 16px", margin: 12, borderRadius: 8,
          fontSize: "0.85rem", color: "#1565c0", fontWeight: 600,
        }}>
          Your balance: {formatMoney(shopInfo?.balance || 0)} usd
        </div>

        <div style={{ padding: "0 8px", flex: 1 }}>
          {navItems.map((item) => (
            <button key={item.page} onClick={() => { setCurrentPage(item.page); setSidebarOpen(false); }}
              style={navLinkStyle(currentPage === item.page, item.bold)}>
              {item.bold ? "▸ " : "  "}{item.label}
            </button>
          ))}

          <div style={{ height: 1, background: "#eee", margin: "10px 12px" }} />

          {navItems2.map((item) => (
            <button key={item.page} onClick={() => { setCurrentPage(item.page); setSidebarOpen(false); }}
              style={{ ...navLinkStyle(currentPage === item.page), color: currentPage === item.page ? GREEN : GREEN }}>
              {"  "}{item.label}
            </button>
          ))}

          <div style={{ height: 1, background: "#eee", margin: "10px 12px" }} />

          <div style={{ padding: "4px 12px", fontSize: "0.7rem", color: "#999", fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>
            GET APP
          </div>
          <div style={{ padding: "4px 12px 2px" }}>
            <span style={{ fontSize: "0.82rem", color: BLUE, cursor: "pointer" }}>▸ River</span>
          </div>
          <div style={{ padding: "2px 12px 8px" }}>
            <span style={{ fontSize: "0.82rem", color: BLUE, cursor: "pointer" }}>▸ Thunder7 <span style={{ fontSize: "0.6rem", background: RED, color: "#fff", padding: "1px 5px", borderRadius: 3, fontWeight: 700, marginLeft: 4 }}>NEW</span></span>
          </div>

          <div style={{ height: 1, background: "#eee", margin: "10px 12px" }} />

          <button onClick={onLogout} style={{
            ...navLinkStyle(false), color: RED, fontWeight: 600,
          }}>
            {"  "}Logout
          </button>
        </div>

        <div style={{
          padding: "12px 16px", borderTop: "1px solid #eee",
          fontSize: "0.7rem", color: "#999", textAlign: "center",
        }}>
          {dateTime}
        </div>
      </div>

      <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>
        <div style={{
          padding: "10px 20px", background: "#fff", borderBottom: "1px solid #e0e0e0",
          display: "flex", alignItems: "center", gap: 12,
        }}>
          <button className="shop-hamburger" onClick={() => setSidebarOpen(!sidebarOpen)} style={{
            display: "none", alignItems: "center", justifyContent: "center",
            background: "none", border: "1px solid #ddd", borderRadius: 6,
            padding: "6px 10px", cursor: "pointer", fontSize: "1.2rem", color: "#333",
          }}>☰</button>
          <div style={{ fontSize: "0.85rem", color: "#888" }}>
            🏠 <span style={{ color: BLUE, cursor: "pointer" }} onClick={() => setCurrentPage("accounts")}>Home</span> / <span style={{ color: "#333" }}>{pageLabels[currentPage]}</span>
          </div>
        </div>

        <div style={{ flex: 1, padding: 20, overflow: "auto" }}>
          {currentPage === "accounts" && <AccountsPage token={token} onLogout={onLogout} onRefreshBalance={refreshBalance} />}
          {currentPage === "transactions" && <TransactionsPage token={token} onLogout={onLogout} />}
          {currentPage === "jackpots" && <JackpotsPage token={token} onLogout={onLogout} />}
          {currentPage === "accounts_history" && <PlaceholderPage title="Accounts History" />}
          {currentPage === "cashiers" && <CashiersPage token={token} onLogout={onLogout} shopLogin={shopInfo?.login || ""} />}
          {currentPage === "promotions" && <PlaceholderPage title="Promotions" />}
          {currentPage === "downloads" && <PlaceholderPage title="Download Materials" />}
          {currentPage === "api_service" && <ApiServicePage token={token} />}
        </div>
      </div>
    </div>
  );
}
