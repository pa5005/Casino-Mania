import { useState, useEffect, useCallback, useRef } from "react";

type MasterPage = "overview" | "distributors" | "shops" | "cashiers" | "players" | "games" | "transactions" | "spins" | "jackpots";

interface OverviewData {
  totalDistributors: number;
  totalShops: number;
  totalCashiers: number;
  totalPlayers: number;
  totalBalance: number;
  totalPurchase: number;
  totalRedeem: number;
  totalSpins: number;
}

interface Distributor {
  id: number;
  username: string;
  balance: number;
  createdAt: string;
}

interface Shop {
  id: number;
  login: string;
  type: string;
  mode: string;
  status: string;
  balance: number;
  active: boolean;
  createdAt: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
}

interface Cashier {
  id: number;
  shopId: number;
  login: string;
  name: string | null;
  allowedIp: string | null;
  createdAt: string;
  shopLogin: string | null;
}

interface Player {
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
  createdAt: string;
  shopLogin: string | null;
}

interface Game {
  id: number;
  name: string;
  slug: string;
  status: string;
  type: string;
}

interface Transaction {
  id: number;
  shopId: number;
  type: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string | null;
  fromLogin: string | null;
  toLogin: string | null;
  createdAt: string;
  shopLogin: string | null;
}

interface SpinLog {
  id: number;
  shopId: number;
  accountLogin: string;
  game: string;
  betAmount: number;
  lines: number;
  event: string;
  winAmount: number;
  multiplier: number;
  balanceAfter: number;
  createdAt: string;
}

const MASTER_API = "/api/master";

async function masterFetch(path: string, token: string, opts: RequestInit = {}) {
  const headers: any = { ...opts.headers, "Authorization": `Bearer ${token}` };
  if (opts.body && typeof opts.body === "string") headers["Content-Type"] = "application/json";
  const res = await fetch(`${MASTER_API}${path}`, { ...opts, headers });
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

const GOLD = "#FFD700";
const NAVY = "#0a0a2e";
const GREEN_HEADER = "#3d6b3d";
const BLUE = "#1976d2";
const RED = "#f44336";
const GREEN = "#4caf50";
const ORANGE = "#ff9800";

const pageLabels: Record<MasterPage, string> = {
  overview: "Overview",
  distributors: "Distributors",
  shops: "Shops",
  cashiers: "Cashiers",
  players: "Players",
  games: "Games",
  transactions: "Transactions",
  spins: "Spins Log",
  jackpots: "Jackpots",
};

const pageIcons: Record<MasterPage, string> = {
  overview: "📊",
  distributors: "👥",
  shops: "🏪",
  cashiers: "💰",
  players: "🎮",
  games: "🎰",
  transactions: "📋",
  spins: "🎲",
  jackpots: "🏆",
};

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
          padding: "12px 20px", borderRadius: 8,
          background: t.type === "success" ? "#e8f5e9" : t.type === "error" ? "#ffebee" : "#fff8e1",
          color: t.type === "success" ? "#2e7d32" : t.type === "error" ? "#c62828" : "#f57f17",
          border: `1px solid ${t.type === "success" ? "#a5d6a7" : t.type === "error" ? "#ef9a9a" : "#ffe082"}`,
          boxShadow: "0 4px 16px rgba(0,0,0,0.15)", fontSize: "0.85rem", fontWeight: 600,
          cursor: "pointer", animation: "masterToastIn 0.3s ease-out", fontFamily: "'Inter', Arial, sans-serif",
        }}>
          {t.type === "success" ? "✅ " : t.type === "error" ? "❌ " : "⚠️ "}{t.message}
        </div>
      ))}
      <style>{`@keyframes masterToastIn { from { opacity:0; transform:translateX(40px); } to { opacity:1; transform:translateX(0); } }`}</style>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000,
      fontFamily: "'Inter', Arial, sans-serif",
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: "#fff", borderRadius: 12, padding: 24, width: "100%", maxWidth: 440,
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

const inputStyle: React.CSSProperties = {
  border: "1px solid #ddd", borderRadius: 6, padding: "8px 12px",
  fontSize: "0.85rem", outline: "none", boxSizing: "border-box", width: "100%",
};

const thStyle: React.CSSProperties = {
  padding: "10px 8px", textAlign: "left", fontSize: "0.75rem", fontWeight: 700,
  color: "#fff", whiteSpace: "nowrap", textTransform: "uppercase", background: GREEN_HEADER,
};

const tdStyle: React.CSSProperties = {
  padding: "8px 8px", borderBottom: "1px solid #eee", fontSize: "0.82rem",
  whiteSpace: "nowrap", color: "#333",
};

const btnSmall = (bg: string, color: string = "#fff"): React.CSSProperties => ({
  background: bg, color, border: bg === "#fff" || bg === "transparent" ? "1px solid #ccc" : "none",
  borderRadius: 4, padding: "4px 10px", cursor: "pointer", fontSize: "0.75rem", fontWeight: 600,
});

const btnPrimary: React.CSSProperties = {
  background: BLUE, color: "#fff", border: "none", borderRadius: 6,
  padding: "10px 20px", fontWeight: 600, cursor: "pointer", fontSize: "0.85rem",
};

function OverviewPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    masterFetch("/overview", token)
      .then(setData)
      .catch((e) => { if (e?.message === "SESSION_EXPIRED") onLogout(); })
      .finally(() => setLoading(false));
  }, [token, onLogout]);

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "#999" }}>Loading overview...</div>;
  if (!data) return <div style={{ padding: 40, textAlign: "center", color: "#999" }}>Failed to load overview</div>;

  const cards = [
    { label: "Total Distributors", value: data.totalDistributors, icon: "👥", bg: "#e3f2fd", color: "#1565c0" },
    { label: "Total Shops", value: data.totalShops, icon: "🏪", bg: "#f3e5f5", color: "#7b1fa2" },
    { label: "Total Cashiers", value: data.totalCashiers, icon: "💰", bg: "#fff3e0", color: "#e65100" },
    { label: "Total Players", value: data.totalPlayers, icon: "🎮", bg: "#e8f5e9", color: "#2e7d32" },
    { label: "Total Balance", value: `$${formatMoney(data.totalBalance)}`, icon: "💵", bg: "#e0f7fa", color: "#00695c" },
    { label: "Total Purchases", value: `$${formatMoney(data.totalPurchase)}`, icon: "📈", bg: "#fce4ec", color: "#c62828" },
    { label: "Total Redeems", value: `$${formatMoney(data.totalRedeem)}`, icon: "📉", bg: "#fff8e1", color: "#f57f17" },
    { label: "Total Spins", value: data.totalSpins.toLocaleString(), icon: "🎲", bg: "#ede7f6", color: "#4527a0" },
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
      {cards.map((c) => (
        <div key={c.label} style={{
          background: c.bg, borderRadius: 12, padding: 20,
          display: "flex", flexDirection: "column", gap: 8,
          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        }}>
          <div style={{ fontSize: "1.8rem" }}>{c.icon}</div>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: c.color, textTransform: "uppercase" }}>{c.label}</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 700, color: c.color }}>{c.value}</div>
        </div>
      ))}
    </div>
  );
}

function DistributorsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModal, setCreateModal] = useState(false);
  const [depositModal, setDepositModal] = useState<Distributor | null>(null);
  const [withdrawModal, setWithdrawModal] = useState<Distributor | null>(null);
  const [editModal, setEditModal] = useState<Distributor | null>(null);
  const [formUsername, setFormUsername] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formEditPassword, setFormEditPassword] = useState("");
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const fetchedRef = useRef(false);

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
    setError(err?.message || "Operation failed");
    addToast(err?.message || "Operation failed", "error");
  }, [addToast]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await masterFetch("/distributors", token);
      setDistributors(data);
    } catch (e) { handleErr(e); }
    setLoading(false);
  }, [token, handleErr]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleCreate = async () => {
    if (!formUsername || !formPassword) { setError("Username and password required"); return; }
    setError("");
    try {
      await masterFetch("/distributors", token, {
        method: "POST",
        body: JSON.stringify({ username: formUsername, password: formPassword }),
      });
      addToast("Distributor created", "success");
      setCreateModal(false);
      setFormUsername("");
      setFormPassword("");
      fetchData();
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleDeposit = async () => {
    if (!depositModal || !formAmount) return;
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) { setError("Valid amount required"); return; }
    setError("");
    try {
      await masterFetch(`/distributors/${depositModal.id}/deposit`, token, {
        method: "POST", body: JSON.stringify({ amount: amt }),
      });
      addToast(`Deposited $${amt.toFixed(2)} to ${depositModal.username}`, "success");
      setDepositModal(null);
      setFormAmount("");
      fetchData();
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleWithdraw = async () => {
    if (!withdrawModal || !formAmount) return;
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) { setError("Valid amount required"); return; }
    setError("");
    try {
      await masterFetch(`/distributors/${withdrawModal.id}/withdraw`, token, {
        method: "POST", body: JSON.stringify({ amount: amt }),
      });
      addToast(`Withdrew $${amt.toFixed(2)} from ${withdrawModal.username}`, "success");
      setWithdrawModal(null);
      setFormAmount("");
      fetchData();
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleEdit = async () => {
    if (!editModal) return;
    const updates: any = {};
    if (formEditPassword) updates.password = formEditPassword;
    if (Object.keys(updates).length === 0) { setError("No changes"); return; }
    setError("");
    try {
      await masterFetch(`/distributors/${editModal.id}`, token, {
        method: "PUT", body: JSON.stringify(updates),
      });
      addToast("Distributor updated", "success");
      setEditModal(null);
      setFormEditPassword("");
      fetchData();
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleDelete = async (d: Distributor) => {
    if (!confirm(`Delete distributor "${d.username}"?`)) return;
    try {
      await masterFetch(`/distributors/${d.id}`, token, { method: "DELETE" });
      addToast("Distributor deleted", "success");
      fetchData();
    } catch (e) { handleErr(e); }
  };

  return (
    <div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#333" }}>Distributors</h2>
        <button onClick={() => { setCreateModal(true); setError(""); setFormUsername(""); setFormPassword(""); }} style={btnPrimary}>+ Create Distributor</button>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
          <thead>
            <tr>
              <th style={thStyle}>Username</th>
              <th style={thStyle}>Balance</th>
              <th style={thStyle}>Created</th>
              <th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : distributors.length === 0 ? (
              <tr><td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No distributors found</td></tr>
            ) : distributors.map((d, i) => (
              <tr key={d.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{d.username}</td>
                <td style={{ ...tdStyle, fontWeight: 700, color: d.balance > 0 ? GREEN : "#333" }}>${formatMoney(d.balance)}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(d.createdAt)}</td>
                <td style={tdStyle}>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button onClick={() => { setDepositModal(d); setFormAmount(""); setError(""); }} style={btnSmall(GREEN)}>Deposit</button>
                    <button onClick={() => { setWithdrawModal(d); setFormAmount(""); setError(""); }} style={btnSmall(ORANGE)}>Withdraw</button>
                    <button onClick={() => { setEditModal(d); setFormEditPassword(""); setError(""); }} style={btnSmall(BLUE)}>Edit</button>
                    <button onClick={() => handleDelete(d)} style={btnSmall(RED)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {createModal && (
        <Modal title="Create Distributor" onClose={() => setCreateModal(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <input style={inputStyle} placeholder="Username" value={formUsername} onChange={(e) => setFormUsername(e.target.value)} />
            <input style={inputStyle} placeholder="Password" type="password" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} />
            <button onClick={handleCreate} style={btnPrimary}>Create</button>
          </div>
        </Modal>
      )}

      {depositModal && (
        <Modal title={`Deposit to ${depositModal.username}`} onClose={() => setDepositModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ color: "#666", fontSize: "0.85rem" }}>Current balance: <strong style={{ color: GREEN }}>${formatMoney(depositModal.balance)}</strong></div>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <input style={inputStyle} type="number" step="0.01" min="0" placeholder="Amount" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} />
            <button onClick={handleDeposit} style={{ ...btnPrimary, background: GREEN }}>Deposit</button>
          </div>
        </Modal>
      )}

      {withdrawModal && (
        <Modal title={`Withdraw from ${withdrawModal.username}`} onClose={() => setWithdrawModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ color: "#666", fontSize: "0.85rem" }}>Current balance: <strong style={{ color: GREEN }}>${formatMoney(withdrawModal.balance)}</strong></div>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <input style={inputStyle} type="number" step="0.01" min="0" placeholder="Amount" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} />
            <button onClick={handleWithdraw} style={{ ...btnPrimary, background: ORANGE }}>Withdraw</button>
          </div>
        </Modal>
      )}

      {editModal && (
        <Modal title={`Edit ${editModal.username}`} onClose={() => setEditModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <input style={inputStyle} placeholder="New Password (leave blank to keep)" type="password" value={formEditPassword} onChange={(e) => setFormEditPassword(e.target.value)} />
            <button onClick={handleEdit} style={btnPrimary}>Save Changes</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ShopsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [depositModal, setDepositModal] = useState<Shop | null>(null);
  const [withdrawModal, setWithdrawModal] = useState<Shop | null>(null);
  const [editModal, setEditModal] = useState<Shop | null>(null);
  const [formAmount, setFormAmount] = useState("");
  const [formStatus, setFormStatus] = useState("");
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const fetchedRef = useRef(false);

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
    setError(err?.message || "Operation failed");
    addToast(err?.message || "Operation failed", "error");
  }, [addToast]);

  const fetchData = useCallback(async (s?: string) => {
    setLoading(true);
    try {
      const data = await masterFetch(`/shops${s ? `?search=${encodeURIComponent(s)}` : ""}`, token);
      setShops(data);
    } catch (e) { handleErr(e); }
    setLoading(false);
  }, [token, handleErr]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleSearch = () => fetchData(search);

  const handleDeposit = async () => {
    if (!depositModal || !formAmount) return;
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) { setError("Valid amount required"); return; }
    setError("");
    try {
      await masterFetch(`/shops/${depositModal.id}/deposit`, token, {
        method: "POST", body: JSON.stringify({ amount: amt }),
      });
      addToast(`Deposited $${amt.toFixed(2)} to ${depositModal.login}`, "success");
      setDepositModal(null);
      setFormAmount("");
      fetchData(search);
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleWithdraw = async () => {
    if (!withdrawModal || !formAmount) return;
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) { setError("Valid amount required"); return; }
    setError("");
    try {
      await masterFetch(`/shops/${withdrawModal.id}/withdraw`, token, {
        method: "POST", body: JSON.stringify({ amount: amt }),
      });
      addToast(`Withdrew $${amt.toFixed(2)} from ${withdrawModal.login}`, "success");
      setWithdrawModal(null);
      setFormAmount("");
      fetchData(search);
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleEdit = async () => {
    if (!editModal) return;
    const updates: any = {};
    if (formStatus) updates.status = formStatus;
    if (Object.keys(updates).length === 0) { setError("No changes"); return; }
    setError("");
    try {
      await masterFetch(`/shops/${editModal.id}`, token, {
        method: "PUT", body: JSON.stringify(updates),
      });
      addToast("Shop updated", "success");
      setEditModal(null);
      setFormStatus("");
      fetchData(search);
    } catch (e: any) { setError(e?.message || "Failed"); }
  };

  const handleDelete = async (s: Shop) => {
    if (!confirm(`Delete shop "${s.login}"?`)) return;
    try {
      await masterFetch(`/shops/${s.id}`, token, { method: "DELETE" });
      addToast("Shop deleted", "success");
      fetchData(search);
    } catch (e) { handleErr(e); }
  };

  return (
    <div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#333" }}>Shops</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={{ ...inputStyle, width: 240 }} placeholder="Search by login..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} />
          <button onClick={handleSearch} style={btnPrimary}>Search</button>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
          <thead>
            <tr>
              <th style={thStyle}>Login</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Balance</th>
              <th style={thStyle}>Created</th>
              <th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : shops.length === 0 ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No shops found</td></tr>
            ) : shops.map((s, i) => (
              <tr key={s.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{s.login}</td>
                <td style={tdStyle}>{s.type || "—"}</td>
                <td style={tdStyle}>
                  <span style={{
                    background: s.status === "active" ? "#e8f5e9" : "#ffebee",
                    color: s.status === "active" ? GREEN : RED,
                    padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600,
                  }}>{s.status || "—"}</span>
                </td>
                <td style={{ ...tdStyle, fontWeight: 700, color: s.balance > 0 ? GREEN : "#333" }}>${formatMoney(s.balance)}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(s.createdAt)}</td>
                <td style={tdStyle}>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button onClick={() => { setDepositModal(s); setFormAmount(""); setError(""); }} style={btnSmall(GREEN)}>Deposit</button>
                    <button onClick={() => { setWithdrawModal(s); setFormAmount(""); setError(""); }} style={btnSmall(ORANGE)}>Withdraw</button>
                    <button onClick={() => { setEditModal(s); setFormStatus(s.status || ""); setError(""); }} style={btnSmall(BLUE)}>Edit</button>
                    <button onClick={() => handleDelete(s)} style={btnSmall(RED)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {depositModal && (
        <Modal title={`Deposit to ${depositModal.login}`} onClose={() => setDepositModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ color: "#666", fontSize: "0.85rem" }}>Current balance: <strong style={{ color: GREEN }}>${formatMoney(depositModal.balance)}</strong></div>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <input style={inputStyle} type="number" step="0.01" min="0" placeholder="Amount" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} />
            <button onClick={handleDeposit} style={{ ...btnPrimary, background: GREEN }}>Deposit</button>
          </div>
        </Modal>
      )}

      {withdrawModal && (
        <Modal title={`Withdraw from ${withdrawModal.login}`} onClose={() => setWithdrawModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ color: "#666", fontSize: "0.85rem" }}>Current balance: <strong style={{ color: GREEN }}>${formatMoney(withdrawModal.balance)}</strong></div>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <input style={inputStyle} type="number" step="0.01" min="0" placeholder="Amount" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} />
            <button onClick={handleWithdraw} style={{ ...btnPrimary, background: ORANGE }}>Withdraw</button>
          </div>
        </Modal>
      )}

      {editModal && (
        <Modal title={`Edit Shop: ${editModal.login}`} onClose={() => setEditModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {error && <div style={{ color: RED, fontSize: "0.85rem" }}>{error}</div>}
            <label style={{ fontSize: "0.8rem", color: "#666" }}>Status</label>
            <select style={{ ...inputStyle }} value={formStatus} onChange={(e) => setFormStatus(e.target.value)}>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="inactive">Inactive</option>
            </select>
            <button onClick={handleEdit} style={btnPrimary}>Save Changes</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CashiersPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [cashiers, setCashiers] = useState<Cashier[]>([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const fetchedRef = useRef(false);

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

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await masterFetch("/cashiers", token);
      setCashiers(data);
    } catch (e) { handleErr(e); }
    setLoading(false);
  }, [token, handleErr]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleDelete = async (c: Cashier) => {
    if (!confirm(`Delete cashier "${c.login}"?`)) return;
    try {
      await masterFetch(`/cashiers/${c.id}`, token, { method: "DELETE" });
      addToast("Cashier deleted", "success");
      fetchData();
    } catch (e) { handleErr(e); }
  };

  return (
    <div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <h2 style={{ margin: "0 0 16px 0", fontSize: "1.2rem", color: "#333" }}>Cashiers</h2>
      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
          <thead>
            <tr>
              <th style={thStyle}>Login</th>
              <th style={thStyle}>Shop</th>
              <th style={thStyle}>Name</th>
              <th style={thStyle}>Allowed IP</th>
              <th style={thStyle}>Created</th>
              <th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : cashiers.length === 0 ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No cashiers found</td></tr>
            ) : cashiers.map((c, i) => (
              <tr key={c.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{c.login}</td>
                <td style={tdStyle}>{c.shopLogin || "—"}</td>
                <td style={tdStyle}>{c.name || "—"}</td>
                <td style={tdStyle}>{c.allowedIp || "—"}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(c.createdAt)}</td>
                <td style={tdStyle}>
                  <button onClick={() => handleDelete(c)} style={btnSmall(RED)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PlayersPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const fetchedRef = useRef(false);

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

  const fetchData = useCallback(async (s?: string) => {
    setLoading(true);
    try {
      const data = await masterFetch(`/players${s ? `?search=${encodeURIComponent(s)}` : ""}`, token);
      setPlayers(data);
    } catch (e) { handleErr(e); }
    setLoading(false);
  }, [token, handleErr]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleSearch = () => fetchData(search);

  const handleLock = async (p: Player) => {
    try {
      await masterFetch(`/players/${p.id}/lock`, token, { method: "PUT" });
      addToast(`Player ${p.accountNumber} ${p.locked ? "unlocked" : "locked"}`, "success");
      fetchData(search);
    } catch (e) { handleErr(e); }
  };

  const handleClose = async (p: Player) => {
    try {
      await masterFetch(`/players/${p.id}/close`, token, { method: "PUT" });
      addToast(`Player ${p.accountNumber} ${p.closed ? "reopened" : "closed"}`, "success");
      fetchData(search);
    } catch (e) { handleErr(e); }
  };

  return (
    <div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#333" }}>Players</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={{ ...inputStyle, width: 240 }} placeholder="Search account # or username..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} />
          <button onClick={handleSearch} style={btnPrimary}>Search</button>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
          <thead>
            <tr>
              <th style={thStyle}>Account #</th>
              <th style={thStyle}>Shop</th>
              <th style={thStyle}>Platform</th>
              <th style={thStyle}>Balance</th>
              <th style={thStyle}>Total Win</th>
              <th style={thStyle}>Purchase Total</th>
              <th style={thStyle}>Redeem Total</th>
              <th style={thStyle}>State</th>
              <th style={thStyle}>Locked</th>
              <th style={thStyle}>Closed</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : players.length === 0 ? (
              <tr><td colSpan={10} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No players found</td></tr>
            ) : players.map((p, i) => (
              <tr key={p.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...tdStyle, fontWeight: 600, fontFamily: "monospace" }}>{p.accountNumber}</td>
                <td style={tdStyle}>{p.shopLogin || "—"}</td>
                <td style={tdStyle}>{p.platform}</td>
                <td style={{ ...tdStyle, fontWeight: 700, color: p.balance > 0 ? GREEN : "#333" }}>${formatMoney(p.balance)}</td>
                <td style={tdStyle}>${formatMoney(p.totalWin)}</td>
                <td style={tdStyle}>${formatMoney(p.purchaseTotal)}</td>
                <td style={tdStyle}>${formatMoney(p.redeemTotal)}</td>
                <td style={tdStyle}>
                  <span style={{
                    background: p.state === "Online" ? "#e8f5e9" : "#f5f5f5",
                    color: p.state === "Online" ? GREEN : "#666",
                    padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600,
                  }}>{p.state || "Offline"}</span>
                </td>
                <td style={tdStyle}>
                  <button onClick={() => handleLock(p)} style={btnSmall(p.locked ? RED : "#e0e0e0", p.locked ? "#fff" : "#333")}>
                    {p.locked ? "🔒 Unlock" : "🔓 Lock"}
                  </button>
                </td>
                <td style={tdStyle}>
                  <button onClick={() => handleClose(p)} style={btnSmall(p.closed ? GREEN : "#e0e0e0", p.closed ? "#fff" : "#333")}>
                    {p.closed ? "Reopen" : "Close"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GamesPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    masterFetch("/games", token)
      .then(setGames)
      .catch((e) => { if (e?.message === "SESSION_EXPIRED") onLogout(); })
      .finally(() => setLoading(false));
  }, [token, onLogout]);

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "#999" }}>Loading games...</div>;

  return (
    <div>
      <h2 style={{ margin: "0 0 16px 0", fontSize: "1.2rem", color: "#333" }}>Games</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
        {games.map((g) => (
          <div key={g.id} style={{
            background: "#fff", borderRadius: 12, padding: 20, border: "1px solid #e0e0e0",
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#333" }}>{g.name}</div>
              <span style={{
                background: g.status === "active" ? "#e8f5e9" : "#ffebee",
                color: g.status === "active" ? GREEN : RED,
                padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600,
              }}>{g.status}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.85rem", color: "#666" }}>
              <div><strong>Type:</strong> {g.type}</div>
              <div><strong>Slug:</strong> {g.slug}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TransactionsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const fetchedRef = useRef(false);

  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const fetchData = useCallback(async (from?: string, until?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (until) params.set("until", until);
      const qs = params.toString();
      const data = await masterFetch(`/transactions${qs ? `?${qs}` : ""}`, token);
      setTxns(data);
    } catch (e: any) {
      if (e?.message === "SESSION_EXPIRED") onLogoutRef.current();
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleFilter = () => fetchData(fromDate, untilDate);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#333" }}>Transactions</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input style={{ ...inputStyle, width: 160 }} type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <span style={{ color: "#999" }}>to</span>
          <input style={{ ...inputStyle, width: 160 }} type="date" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} />
          <button onClick={handleFilter} style={btnPrimary}>Filter</button>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
          <thead>
            <tr>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Amount</th>
              <th style={thStyle}>Before</th>
              <th style={thStyle}>After</th>
              <th style={thStyle}>From</th>
              <th style={thStyle}>To</th>
              <th style={thStyle}>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : txns.length === 0 ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No transactions found</td></tr>
            ) : txns.map((t, i) => (
              <tr key={t.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={tdStyle}>
                  <span style={{
                    background: t.type === "deposit" ? "#e8f5e9" : t.type === "withdraw" ? "#ffebee" : "#e3f2fd",
                    color: t.type === "deposit" ? GREEN : t.type === "withdraw" ? RED : BLUE,
                    padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600,
                  }}>{t.type}</span>
                </td>
                <td style={{ ...tdStyle, fontWeight: 700, color: t.amount >= 0 ? GREEN : RED }}>${formatMoney(Math.abs(t.amount))}</td>
                <td style={tdStyle}>${formatMoney(t.balanceBefore)}</td>
                <td style={tdStyle}>${formatMoney(t.balanceAfter)}</td>
                <td style={tdStyle}>{t.fromLogin || "—"}</td>
                <td style={tdStyle}>{t.toLogin || "—"}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(t.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SpinsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [spins, setSpins] = useState<SpinLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [gameFilter, setGameFilter] = useState("");
  const fetchedRef = useRef(false);

  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const fetchData = useCallback(async (from?: string, until?: string, game?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (until) params.set("until", until);
      if (game) params.set("game", game);
      const qs = params.toString();
      const data = await masterFetch(`/spins${qs ? `?${qs}` : ""}`, token);
      setSpins(data);
    } catch (e: any) {
      if (e?.message === "SESSION_EXPIRED") onLogoutRef.current();
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleFilter = () => fetchData(fromDate, untilDate, gameFilter);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#333" }}>Spins Log</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input style={{ ...inputStyle, width: 160 }} type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <span style={{ color: "#999" }}>to</span>
          <input style={{ ...inputStyle, width: 160 }} type="date" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} />
          <input style={{ ...inputStyle, width: 140 }} placeholder="Game filter..." value={gameFilter} onChange={(e) => setGameFilter(e.target.value)} />
          <button onClick={handleFilter} style={btnPrimary}>Filter</button>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000 }}>
          <thead>
            <tr>
              <th style={thStyle}>Game</th>
              <th style={thStyle}>Account</th>
              <th style={thStyle}>Bet</th>
              <th style={thStyle}>Win</th>
              <th style={thStyle}>Multiplier</th>
              <th style={thStyle}>Balance After</th>
              <th style={thStyle}>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : spins.length === 0 ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No spins found</td></tr>
            ) : spins.map((s, i) => (
              <tr key={s.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{s.game}</td>
                <td style={{ ...tdStyle, fontFamily: "monospace" }}>{s.accountLogin}</td>
                <td style={tdStyle}>${formatMoney(s.betAmount)}</td>
                <td style={{ ...tdStyle, fontWeight: 700, color: s.winAmount > 0 ? GREEN : "#333" }}>${formatMoney(s.winAmount)}</td>
                <td style={tdStyle}>{s.multiplier?.toFixed(2) || "—"}x</td>
                <td style={tdStyle}>${formatMoney(s.balanceAfter)}</td>
                <td style={{ ...tdStyle, color: "#888", fontSize: "0.8rem" }}>{formatDate(s.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface JackpotLog {
  id: number;
  shopId: number;
  shopLogin: string | null;
  accountNumber: string | null;
  jackpotType: string | null;
  type: string | null;
  amount: number;
  game: string | null;
  createdAt: string;
}

function JackpotsPage({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [jackpots, setJackpots] = useState<JackpotLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const fetchedRef = useRef(false);

  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const fetchData = useCallback(async (from?: string, until?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (until) params.set("until", until);
      const qs = params.toString();
      const data = await masterFetch(`/jackpots${qs ? `?${qs}` : ""}`, token);
      setJackpots(data);
    } catch (e: any) {
      if (e?.message === "SESSION_EXPIRED") onLogoutRef.current();
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchData();
  }, [fetchData]);

  const handleFilter = () => fetchData(fromDate, untilDate);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem", color: "#333" }}>Jackpots</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input style={{ ...inputStyle, width: 160 }} type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <span style={{ color: "#999" }}>to</span>
          <input style={{ ...inputStyle, width: 160 }} type="date" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} />
          <button onClick={handleFilter} style={btnPrimary}>Filter</button>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #e0e0e0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
          <thead>
            <tr>
              <th style={thStyle}>Jackpot Type</th>
              <th style={thStyle}>Amount</th>
              <th style={thStyle}>Shop</th>
              <th style={thStyle}>Account #</th>
              <th style={thStyle}>Game</th>
              <th style={thStyle}>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>Loading...</td></tr>
            ) : jackpots.length === 0 ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#999", padding: 20 }}>No jackpots found</td></tr>
            ) : jackpots.map((j, i) => (
              <tr key={j.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>
                  <span style={{
                    background: "#fff8e1", color: "#f57f17",
                    padding: "3px 8px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 600,
                  }}>{j.jackpotType || j.type || "—"}</span>
                </td>
                <td style={{ ...tdStyle, fontWeight: 700, color: GREEN }}>${formatMoney(j.amount)}</td>
                <td style={tdStyle}>{j.shopLogin || "—"}</td>
                <td style={{ ...tdStyle, fontFamily: "monospace" }}>{j.accountNumber || "—"}</td>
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

export default function MasterDashboard() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("master_token"));
  const [page, setPage] = useState<MasterPage>("overview");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = async () => {
    if (!loginUsername || !loginPassword) { setLoginError("Username and password required"); return; }
    setLoginLoading(true);
    setLoginError("");
    try {
      const res = await fetch(`${MASTER_API}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) { setLoginError(data.error || "Login failed"); setLoginLoading(false); return; }
      localStorage.setItem("master_token", data.token);
      setToken(data.token);
      setLoginUsername("");
      setLoginPassword("");
    } catch {
      setLoginError("Connection error");
    }
    setLoginLoading(false);
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem("master_token");
    setToken(null);
    setPage("overview");
  }, []);

  if (!token) {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        background: "linear-gradient(135deg, #0a0a2e 0%, #1a1a4e 40%, #2d1b69 100%)",
        fontFamily: "'Inter', Arial, sans-serif",
      }}>
        <div style={{
          background: "rgba(255,255,255,0.05)", borderRadius: 16, padding: 40, width: "100%", maxWidth: 400,
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.1)",
          backdropFilter: "blur(10px)",
        }}>
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <div style={{ fontSize: "2rem", marginBottom: 8 }}>👑</div>
            <h1 style={{ margin: 0, color: GOLD, fontSize: "1.5rem", fontWeight: 800, letterSpacing: 2 }}>MASTER ADMIN</h1>
            <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.8rem", marginTop: 4 }}>Casino Management Platform</div>
          </div>
          {loginError && (
            <div style={{
              background: "rgba(244,67,54,0.15)", border: "1px solid rgba(244,67,54,0.3)",
              borderRadius: 8, padding: "10px 14px", marginBottom: 16, color: "#ff6b6b", fontSize: "0.85rem",
            }}>{loginError}</div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <input
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 8, padding: "12px 16px", color: "#fff", fontSize: "0.9rem", outline: "none",
                width: "100%", boxSizing: "border-box",
              }}
              placeholder="Username"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            />
            <input
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 8, padding: "12px 16px", color: "#fff", fontSize: "0.9rem", outline: "none",
                width: "100%", boxSizing: "border-box",
              }}
              type="password"
              placeholder="Password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            />
            <button
              onClick={handleLogin}
              disabled={loginLoading}
              style={{
                background: `linear-gradient(135deg, ${GOLD}, #FFA500)`, color: "#1a1a2e", border: "none",
                borderRadius: 8, padding: "12px 24px", fontWeight: 700, cursor: loginLoading ? "wait" : "pointer",
                fontSize: "0.95rem", letterSpacing: 1, opacity: loginLoading ? 0.7 : 1,
              }}
            >{loginLoading ? "Signing in..." : "SIGN IN"}</button>
          </div>
        </div>
      </div>
    );
  }

  const pages: MasterPage[] = ["overview", "distributors", "shops", "cashiers", "players", "games", "transactions", "spins", "jackpots"];

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'Inter', Arial, sans-serif" }}>
      <div style={{
        width: 220, background: NAVY, color: "#fff", display: "flex", flexDirection: "column",
        flexShrink: 0, position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 100,
      }}>
        <div style={{ padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <div style={{ color: GOLD, fontWeight: 800, fontSize: "1rem", letterSpacing: 2 }}>👑 MASTER ADMIN</div>
        </div>

        <nav style={{ flex: 1, padding: "8px 0", overflowY: "auto" }}>
          {pages.map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              style={{
                display: "flex", alignItems: "center", gap: 10, width: "100%",
                padding: "10px 16px", border: "none", cursor: "pointer",
                background: page === p ? "rgba(255,215,0,0.12)" : "transparent",
                color: page === p ? GOLD : "rgba(255,255,255,0.7)",
                fontSize: "0.85rem", fontWeight: page === p ? 700 : 500,
                textAlign: "left", borderLeft: page === p ? `3px solid ${GOLD}` : "3px solid transparent",
                transition: "all 0.15s",
              }}
            >
              <span>{pageIcons[p]}</span>
              <span>{pageLabels[p]}</span>
            </button>
          ))}
        </nav>

        <div style={{ padding: "12px 16px", borderTop: "1px solid rgba(255,255,255,0.1)" }}>
          <button
            onClick={handleLogout}
            style={{
              width: "100%", padding: "8px 12px", background: "rgba(244,67,54,0.15)",
              color: "#ff6b6b", border: "1px solid rgba(244,67,54,0.3)", borderRadius: 6,
              cursor: "pointer", fontWeight: 600, fontSize: "0.8rem",
            }}
          >🚪 Logout</button>
        </div>
      </div>

      <div style={{ flex: 1, marginLeft: 220, background: "#f5f5f5", minHeight: "100vh" }}>
        <div style={{
          padding: "16px 24px", background: "#fff", borderBottom: "1px solid #e0e0e0",
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <h1 style={{ margin: 0, fontSize: "1.1rem", color: "#333", fontWeight: 600 }}>
            {pageIcons[page]} {pageLabels[page]}
          </h1>
        </div>

        <div style={{ padding: 24 }}>
          {page === "overview" && <OverviewPage token={token} onLogout={handleLogout} />}
          {page === "distributors" && <DistributorsPage token={token} onLogout={handleLogout} />}
          {page === "shops" && <ShopsPage token={token} onLogout={handleLogout} />}
          {page === "cashiers" && <CashiersPage token={token} onLogout={handleLogout} />}
          {page === "players" && <PlayersPage token={token} onLogout={handleLogout} />}
          {page === "games" && <GamesPage token={token} onLogout={handleLogout} />}
          {page === "transactions" && <TransactionsPage token={token} onLogout={handleLogout} />}
          {page === "spins" && <SpinsPage token={token} onLogout={handleLogout} />}
          {page === "jackpots" && <JackpotsPage token={token} onLogout={handleLogout} />}
        </div>
      </div>
    </div>
  );
}
