import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";

const ShopDashboard = lazy(() => import("./ShopDashboard"));

type Page = "shops" | "create" | "accounts" | "transactions" | "statistics" | "spins" | "jackpots" | "promotions" | "downloads";

interface Shop {
  id: number;
  login: string;
  password: string;
  type: string;
  balance: number;
  createdAt: string;
  lastLogin: string | null;
  active: boolean;
  createdBy?: number | null;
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
  shopLogin: string | null;
  fromLogin?: string;
  toLogin?: string;
}

interface Stats {
  totalShops: number;
  activeShops: number;
  totalBalance: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalSpins: number;
  totalBets: number;
  totalWins: number;
  houseProfit: number;
}

interface StatRow {
  login: string;
  type: string;
  balance: number;
  purchases: number;
  bounceback: number;
  bouncebackPercent: number;
  freeEntry: number;
  redeems: number;
  profit: number;
  payoutPercent: number;
}

interface SpinLog {
  id: number;
  shopId: number | null;
  game: string;
  betAmount: number;
  winAmount: number;
  multiplier: number | null;
  createdAt: string;
  lines?: number;
  event?: string;
  balanceAfter?: number;
  accountLogin?: string;
}

interface JackpotItem {
  id: number;
  shopId: number | null;
  jackpotType: string;
  amount: number;
  game: string | null;
  createdAt: string;
  shopLogin?: string;
  accountNumber?: string;
  type?: string;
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

function formatNumberWithCommas(n: number): string {
  const parts = n.toFixed(2).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.join(".");
}

function formatAmountWithSign(n: number): string {
  const abs = Math.abs(n);
  const parts = abs.toFixed(2).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const formatted = parts.join(".");
  return n < 0 ? `-${formatted}` : formatted;
}

function getDefaultFromDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

function getTodayDate(): string {
  return new Date().toISOString().split("T")[0];
}

const API_BASE = "/api/pos";

async function apiFetch(path: string, opts: RequestInit = {}) {
  const token = localStorage.getItem("pos_token");
  const headers: any = { ...opts.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (opts.body && typeof opts.body === "string") headers["Content-Type"] = "application/json";
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  if (res.status === 401) {
    localStorage.removeItem("pos_token");
    window.location.reload();
    throw new Error("Unauthorized");
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

const inputStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.15)",
  color: "#fff",
  borderRadius: "8px",
  padding: "10px 14px",
  fontSize: "0.9rem",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
  fontFamily: "'Inter', sans-serif",
};

const btnGreen: React.CSSProperties = {
  background: "linear-gradient(135deg, #2ecc71, #27ae60)",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  padding: "10px 20px",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "0.9rem",
  fontFamily: "'Inter', sans-serif",
};

const btnRed: React.CSSProperties = {
  background: "linear-gradient(135deg, #e74c3c, #c0392b)",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  padding: "6px 14px",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "0.8rem",
  fontFamily: "'Inter', sans-serif",
};

const btnOrange: React.CSSProperties = {
  background: "linear-gradient(135deg, #f39c12, #e67e22)",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  padding: "6px 14px",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: "0.8rem",
  fontFamily: "'Inter', sans-serif",
};

const btnDefault: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: "8px",
  padding: "6px 14px",
  cursor: "pointer",
  fontSize: "0.8rem",
  fontFamily: "'Inter', sans-serif",
};

const cardStyle: React.CSSProperties = {
  background: "rgba(15,10,40,0.85)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "12px",
  backdropFilter: "blur(10px)",
  padding: "20px",
};

const tableHeaderStyle: React.CSSProperties = {
  background: "rgba(138,43,226,0.15)",
  textTransform: "uppercase",
  color: "rgba(255,255,255,0.7)",
  fontSize: "0.75rem",
  fontWeight: 700,
  letterSpacing: "0.5px",
};

const thStyle: React.CSSProperties = {
  padding: "12px 14px",
  textAlign: "left",
  borderBottom: "1px solid rgba(255,255,255,0.06)",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "10px 14px",
  borderBottom: "1px solid rgba(255,255,255,0.06)",
  fontSize: "0.85rem",
  whiteSpace: "nowrap",
};

const filterBarStyle: React.CSSProperties = {
  ...cardStyle,
  padding: "16px",
  marginBottom: "16px",
  display: "flex",
  flexWrap: "wrap",
  gap: "12px",
  alignItems: "flex-end",
};

const filterInputStyle: React.CSSProperties = {
  ...inputStyle,
  width: "auto",
  padding: "8px 10px",
  fontSize: "0.85rem",
};

const filterLabelStyle: React.CSSProperties = {
  color: "rgba(255,255,255,0.5)",
  fontSize: "0.75rem",
  marginBottom: "4px",
};

function LoginPage({ onLogin }: { onLogin: (token: string, username: string, role: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const adminRes = await fetch("/api/pos/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const adminData = await adminRes.json();
      if (adminRes.ok && adminData.token) {
        localStorage.setItem("pos_token", adminData.token);
        localStorage.setItem("pos_role", "admin");
        onLogin(adminData.token, adminData.username, "admin");
        return;
      }
    } catch {}
    try {
      const shopRes = await fetch("/api/shop/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: username, password }),
      });
      const shopData = await shopRes.json();
      if (!shopRes.ok) throw new Error(shopData.error || "Invalid credentials");
      const role = shopData.type === "Shop" ? "shop" : "distributor";
      localStorage.setItem("pos_token", shopData.token);
      localStorage.setItem("pos_role", role);
      onLogin(shopData.token, shopData.login, role);
    } catch (err: any) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Inter', sans-serif",
    }}>
      <div style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(138,43,226,0.12) 0%, transparent 60%)",
        pointerEvents: "none",
      }} />
      <form onSubmit={handleSubmit} style={{
        ...cardStyle,
        width: "100%",
        maxWidth: "400px",
        margin: "0 20px",
        position: "relative",
        zIndex: 1,
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}>
        <div style={{
          textAlign: "center",
          fontSize: "2rem",
          fontWeight: 900,
          background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "3px",
          filter: "drop-shadow(0 0 20px rgba(255,215,0,0.3))",
        }}>
          MEGA SLOTS
        </div>
        <div style={{
          textAlign: "center",
          color: "rgba(255,255,255,0.5)",
          fontSize: "0.9rem",
          letterSpacing: "2px",
          marginBottom: "8px",
        }}>
          POS Administration
        </div>
        {error && (
          <div style={{
            background: "rgba(231,76,60,0.15)",
            border: "1px solid rgba(231,76,60,0.4)",
            borderRadius: "8px",
            padding: "10px 14px",
            color: "#e74c3c",
            fontSize: "0.85rem",
          }}>
            {error}
          </div>
        )}
        <input
          style={inputStyle}
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
        />
        <input
          style={inputStyle}
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" disabled={loading} style={{
          ...btnGreen,
          opacity: loading ? 0.6 : 1,
          width: "100%",
          padding: "12px",
          fontSize: "1rem",
        }}>
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          ...cardStyle,
          width: "100%",
          maxWidth: "440px",
          margin: "0 20px",
        }}
      >
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
        }}>
          <h3 style={{ margin: 0, color: "#fff", fontSize: "1.1rem" }}>{title}</h3>
          <button onClick={onClose} style={{
            ...btnDefault,
            padding: "4px 10px",
            fontSize: "1rem",
          }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ShopsPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [shops, setShops] = useState<Shop[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [depositModal, setDepositModal] = useState<Shop | null>(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [editModal, setEditModal] = useState<Shop | null>(null);
  const [editLogin, setEditLogin] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editType, setEditType] = useState("Shop");
  const [credentialsModal, setCredentialsModal] = useState<Shop | null>(null);
  const [expandedDistributors, setExpandedDistributors] = useState<Set<number>>(new Set());

  const toggleDistributor = (id: number) => {
    setExpandedDistributors(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const fetchShops = useCallback(async (s?: string) => {
    setLoading(true);
    try {
      const data = await apiFetch(`/shops${s ? `?search=${encodeURIComponent(s)}` : ""}`);
      setShops(data);
    } catch { }
    setLoading(false);
  }, []);

  useEffect(() => { fetchShops(); }, [fetchShops]);

  const handleSearch = () => fetchShops(search);

  const handleDeposit = async () => {
    if (!depositModal || !depositAmount) return;
    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt <= 0) return;
    try {
      await apiFetch(`/shops/${depositModal.id}/deposit`, {
        method: "POST",
        body: JSON.stringify({ amount: amt }),
      });
      setDepositModal(null);
      setDepositAmount("");
      fetchShops(search);
    } catch { }
  };

  const handleDelete = async (shop: Shop) => {
    if (!confirm(`Delete shop "${shop.login}"?`)) return;
    try {
      await apiFetch(`/shops/${shop.id}`, { method: "DELETE" });
      fetchShops(search);
    } catch { }
  };

  const handleEdit = async () => {
    if (!editModal) return;
    const updates: any = {};
    if (editLogin) updates.login = editLogin;
    if (editPassword) updates.password = editPassword;
    updates.type = editType;
    try {
      await apiFetch(`/shops/${editModal.id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      setEditModal(null);
      fetchShops(search);
    } catch { }
  };

  const openEdit = (shop: Shop) => {
    setEditModal(shop);
    setEditLogin(shop.login);
    setEditPassword("");
    setEditType(shop.type);
  };

  return (
    <div>
      <div style={{ display: "flex", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
        <input
          style={{ ...inputStyle, flex: 1, minWidth: "200px" }}
          placeholder="Search shops..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        />
        <button onClick={handleSearch} style={btnGreen}>Search</button>
      </div>

      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "900px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>Login</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Created</th>
              <th style={thStyle}>Last Login</th>
              <th style={thStyle}>Balance</th>
              <th style={thStyle}>Deposit</th>
              <th style={thStyle}>Manage</th>
              <th style={thStyle}>Delete</th>
              <th style={thStyle}>Login as</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : shops.length === 0 ? (
              <tr><td colSpan={9} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No shops found</td></tr>
            ) : (() => {
              const shopIds = new Set(shops.map(s => s.id));
              const rootItems = shops.filter(s => !s.createdBy || !shopIds.has(s.createdBy));
              const rows: React.ReactNode[] = [];
              let rowIdx = 0;

              const getChildren = (parentId: number) => shops.filter(s => s.createdBy === parentId);

              const renderRow = (shop: Shop, indent: number) => {
                const i = rowIdx++;
                const isDistributor = shop.type === "Distributor";
                const children = getChildren(shop.id);
                const hasChildren = children.length > 0;
                const isExpanded = expandedDistributors.has(shop.id);
                return (
                  <tr key={shop.id} style={{
                    background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
                    transition: "background 0.15s",
                  }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
                  >
                    <td style={{ ...tdStyle, color: "#fff", fontWeight: 600, paddingLeft: `${14 + indent * 24}px` }}>
                      <span
                        onClick={() => hasChildren && toggleDistributor(shop.id)}
                        style={{ cursor: hasChildren ? "pointer" : "default", display: "inline-flex", alignItems: "center", gap: "6px" }}
                      >
                        {hasChildren && (
                          <span style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "18px",
                            height: "18px",
                            borderRadius: "3px",
                            background: "rgba(255,255,255,0.1)",
                            border: "1px solid rgba(255,255,255,0.2)",
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "rgba(255,255,255,0.7)",
                            flexShrink: 0,
                          }}>
                            {isExpanded ? "−" : "+"}
                          </span>
                        )}
                        {indent > 0 && !hasChildren && <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "12px" }}>├</span>}
                        {shop.login}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <span style={{
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        background: shop.type === "Distributor" ? "rgba(243,156,18,0.2)" : "rgba(46,204,113,0.2)",
                        color: shop.type === "Distributor" ? "#f39c12" : "#2ecc71",
                      }}>
                        {shop.type}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(shop.createdAt)}</td>
                    <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(shop.lastLogin)}</td>
                    <td style={{ ...tdStyle, color: shop.balance > 0 ? "#2ecc71" : shop.balance < 0 ? "#e74c3c" : "#ffd700", fontWeight: 700 }}>
                      ${formatMoney(shop.balance)}
                    </td>
                    <td style={tdStyle}>
                      <button onClick={() => { setDepositModal(shop); setDepositAmount(""); }} style={btnOrange}>
                        Deposit
                      </button>
                    </td>
                    <td style={tdStyle}>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button onClick={() => openEdit(shop)} style={btnDefault} title="Edit">✏️</button>
                        <button onClick={() => {
                          const newPass = prompt("Enter new password for " + shop.login);
                          if (newPass) apiFetch(`/shops/${shop.id}`, { method: "PUT", body: JSON.stringify({ password: newPass }) }).then(() => fetchShops(search));
                        }} style={btnDefault} title="Reset Password">🔑</button>
                      </div>
                    </td>
                    <td style={tdStyle}>
                      <button onClick={() => handleDelete(shop)} style={btnRed}>Delete</button>
                    </td>
                    <td style={tdStyle}>
                      <button onClick={() => setCredentialsModal(shop)} style={btnDefault} title="View credentials">👁️</button>
                    </td>
                  </tr>
                );
              };

              const renderTree = (items: Shop[], indent: number) => {
                for (const item of items) {
                  rows.push(renderRow(item, indent));
                  if (expandedDistributors.has(item.id)) {
                    const children = getChildren(item.id);
                    if (children.length > 0) {
                      renderTree(children, indent + 1);
                    }
                  }
                }
              };
              renderTree(rootItems, 0);
              return rows;
            })()}
          </tbody>
        </table>
      </div>

      {depositModal && (
        <Modal title={`Deposit to ${depositModal.login}`} onClose={() => setDepositModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem" }}>
              Current balance: <span style={{ color: "#ffd700", fontWeight: 700 }}>${formatMoney(depositModal.balance)}</span>
            </div>
            <input
              style={inputStyle}
              type="number"
              step="0.01"
              min="0"
              placeholder="Amount"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              autoFocus
            />
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button onClick={() => setDepositModal(null)} style={btnDefault}>Cancel</button>
              <button onClick={handleDeposit} style={btnGreen}>Deposit</button>
            </div>
          </div>
        </Modal>
      )}

      {editModal && (
        <Modal title={`Edit Shop: ${editModal.login}`} onClose={() => setEditModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>Login</label>
            <input style={inputStyle} value={editLogin} onChange={(e) => setEditLogin(e.target.value)} />
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>New Password (leave blank to keep)</label>
            <input style={inputStyle} type="password" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="Leave blank to keep current" />
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>Type</label>
            <select
              value={editType}
              onChange={(e) => setEditType(e.target.value)}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              <option value="Shop" style={{ background: "#1a1040" }}>Shop</option>
              <option value="Distributor" style={{ background: "#1a1040" }}>Distributor</option>
            </select>
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "4px" }}>
              <button onClick={() => setEditModal(null)} style={btnDefault}>Cancel</button>
              <button onClick={handleEdit} style={btnGreen}>Save</button>
            </div>
          </div>
        </Modal>
      )}

      {credentialsModal && (
        <Modal title={`Credentials: ${credentialsModal.login}`} onClose={() => setCredentialsModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem" }}>
              <strong style={{ color: "#fff" }}>Login:</strong> {credentialsModal.login}
            </div>
            <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem" }}>
              <strong style={{ color: "#fff" }}>Password:</strong> {credentialsModal.password}
            </div>
            <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem" }}>
              <strong style={{ color: "#fff" }}>Type:</strong> {credentialsModal.type}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button onClick={() => setCredentialsModal(null)} style={btnDefault}>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CreateShopPage({ onCreated }: { onCreated: () => void }) {
  const [activeTab, setActiveTab] = useState<"general" | "bonuses">("general");
  const [accountType, setAccountType] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [mode, setMode] = useState("Sweepstakes");
  const [allowedIp, setAllowedIp] = useState("");
  const [status, setStatus] = useState("Enabled");
  const [balance, setBalance] = useState("");
  const [language, setLanguage] = useState("English");
  const [timezone, setTimezone] = useState("(GMT -8:00) Pacific Time (US & Canada)");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [finance, setFinance] = useState("0.00");
  const [cashbackStatus, setCashbackStatus] = useState("Enabled");
  const [bouncebackStatus, setBouncebackStatus] = useState("Enabled");
  const [bouncebackLimit, setBouncebackLimit] = useState("1");
  const [bbTier1, setBbTier1] = useState("2");
  const [bbTier1Unit, setBbTier1Unit] = useState("USD");
  const [bbTier2, setBbTier2] = useState("5");
  const [bbTier2Unit, setBbTier2Unit] = useState("USD");
  const [bbTier3, setBbTier3] = useState("10");
  const [bbTier3Unit, setBbTier3Unit] = useState("USD");
  const [bbTier4, setBbTier4] = useState("15");
  const [bbTier4Unit, setBbTier4Unit] = useState("USD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fieldRowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minHeight: "36px",
  };
  const fieldLabelStyle: React.CSSProperties = {
    width: "140px",
    flexShrink: 0,
    textAlign: "right",
    color: "rgba(255,255,255,0.7)",
    fontSize: "0.85rem",
    fontWeight: 500,
  };
  const fieldInputStyle: React.CSSProperties = {
    ...inputStyle,
    flex: 1,
    maxWidth: "400px",
  };
  const selectStyle: React.CSSProperties = {
    ...fieldInputStyle,
    cursor: "pointer",
  };
  const sectionTitleStyle: React.CSSProperties = {
    fontSize: "1.05rem",
    fontWeight: 700,
    color: "#fff",
    marginBottom: "12px",
    marginTop: "8px",
    paddingBottom: "8px",
    borderBottom: "1px solid rgba(255,255,255,0.08)",
  };
  const requiredStar: React.CSSProperties = {
    color: "#e74c3c",
    marginLeft: "2px",
  };
  const hintStyle: React.CSSProperties = {
    color: "rgba(255,255,255,0.35)",
    fontSize: "0.7rem",
    marginTop: "1px",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!accountType) { setError("Please select an account type"); return; }
    if (!login) { setError("Login is required"); return; }
    if (!password) { setError("Password is required"); return; }
    if (password.length < 8 || !/[A-Z]/.test(password)) {
      setError("Password must be min 8 characters with 1 uppercase letter");
      return;
    }
    if (password !== repeatPassword) { setError("Passwords do not match"); return; }
    setLoading(true);
    try {
      await apiFetch("/shops", {
        method: "POST",
        body: JSON.stringify({
          login, password,
          type: accountType,
          mode, allowedIp: allowedIp || undefined,
          status, balance: balance ? parseFloat(balance) : 0,
          language, timezone,
          country: country || undefined,
          city: city || undefined,
          contactName: contactName || undefined,
          email: email || undefined,
          phone: phone || undefined,
          finance: finance ? parseFloat(finance) : 0,
          cashbackStatus, bouncebackStatus,
          bouncebackLimit: parseInt(bouncebackLimit) || 1,
          bouncebackTier1: parseFloat(bbTier1) || 2,
          bouncebackTier1Unit: bbTier1Unit,
          bouncebackTier2: parseFloat(bbTier2) || 5,
          bouncebackTier2Unit: bbTier2Unit,
          bouncebackTier3: parseFloat(bbTier3) || 10,
          bouncebackTier3Unit: bbTier3Unit,
          bouncebackTier4: parseFloat(bbTier4) || 15,
          bouncebackTier4Unit: bbTier4Unit,
        }),
      });
      setSuccess(`Account "${login}" created successfully!`);
      setAccountType("");
      setLogin("");
      setPassword("");
      setRepeatPassword("");
      setMode("Sweepstakes");
      setAllowedIp("");
      setStatus("Enabled");
      setBalance("");
      setLanguage("English");
      setTimezone("(GMT -8:00) Pacific Time (US & Canada)");
      setCountry("");
      setCity("");
      setContactName("");
      setEmail("");
      setPhone("");
      setFinance("0.00");
      onCreated();
    } catch (err: any) {
      setError(err.message || "Failed to create shop");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setAccountType("");
    setLogin("");
    setPassword("");
    setRepeatPassword("");
    setMode("Sweepstakes");
    setAllowedIp("");
    setStatus("Enabled");
    setBalance("");
    setError("");
    setSuccess("");
  };

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: "8px 20px",
    border: "none",
    borderBottom: active ? "2px solid #8a2be2" : "2px solid transparent",
    background: "transparent",
    color: active ? "#8a2be2" : "rgba(255,255,255,0.6)",
    fontWeight: active ? 700 : 400,
    fontSize: "0.9rem",
    cursor: "pointer",
    fontFamily: "'Inter', sans-serif",
    transition: "all 0.15s",
  });

  return (
    <div style={{ maxWidth: "650px" }}>
      <div style={{ display: "flex", gap: "0", marginBottom: "16px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        <button style={tabStyle(activeTab === "general")} onClick={() => setActiveTab("general")}>General</button>
        <button style={tabStyle(activeTab === "bonuses")} onClick={() => setActiveTab("bonuses")}>Bonuses</button>
      </div>

      {error && (
        <div style={{
          background: "rgba(231,76,60,0.15)",
          border: "1px solid rgba(231,76,60,0.4)",
          borderRadius: "8px",
          padding: "10px 14px",
          color: "#e74c3c",
          fontSize: "0.85rem",
          marginBottom: "16px",
        }}>{error}</div>
      )}
      {success && (
        <div style={{
          background: "rgba(46,204,113,0.15)",
          border: "1px solid rgba(46,204,113,0.4)",
          borderRadius: "8px",
          padding: "10px 14px",
          color: "#2ecc71",
          fontSize: "0.85rem",
          marginBottom: "16px",
        }}>{success}</div>
      )}

      {activeTab === "general" ? (
        <form onSubmit={handleSubmit}>
          <div style={cardStyle}>
            <div style={sectionTitleStyle}>Master Fields</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Account Type <span style={requiredStar}>*</span></div>
                <select value={accountType} onChange={(e) => setAccountType(e.target.value)} style={selectStyle}>
                  <option value="" style={{ background: "#1a1040" }}>-- select --</option>
                  <option value="Shop" style={{ background: "#1a1040" }}>Shop</option>
                  <option value="Distributor" style={{ background: "#1a1040" }}>Distributor</option>
                </select>
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Login <span style={requiredStar}>*</span></div>
                <input style={fieldInputStyle} value={login} onChange={(e) => setLogin(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>
                  <div>Password <span style={requiredStar}>*</span></div>
                  <div style={hintStyle}>Min 8 characters & 1 uppercase</div>
                </div>
                <input style={fieldInputStyle} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Repeat password <span style={requiredStar}>*</span></div>
                <input style={fieldInputStyle} type="password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Mode</div>
                <select value={mode} onChange={(e) => setMode(e.target.value)} style={selectStyle}>
                  <option value="Sweepstakes" style={{ background: "#1a1040" }}>Sweepstakes</option>
                  <option value="Casino" style={{ background: "#1a1040" }}>Casino</option>
                  <option value="Hybrid" style={{ background: "#1a1040" }}>Hybrid</option>
                </select>
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>
                  <div>Allowed IP</div>
                  <div style={hintStyle}>comma separated</div>
                </div>
                <input style={fieldInputStyle} value={allowedIp} onChange={(e) => setAllowedIp(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Status</div>
                <select value={status} onChange={(e) => setStatus(e.target.value)} style={selectStyle}>
                  <option value="Enabled" style={{ background: "#1a1040" }}>Enabled</option>
                  <option value="Disabled" style={{ background: "#1a1040" }}>Disabled</option>
                </select>
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Balance</div>
                <input style={fieldInputStyle} type="number" step="0.01" value={balance} onChange={(e) => setBalance(e.target.value)} />
              </div>
            </div>
          </div>

          <div style={{ ...cardStyle, marginTop: "16px" }}>
            <div style={sectionTitleStyle}>Regional settings</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Language <span style={requiredStar}>*</span></div>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} style={selectStyle}>
                  <option value="English" style={{ background: "#1a1040" }}>English</option>
                  <option value="Spanish" style={{ background: "#1a1040" }}>Spanish</option>
                  <option value="French" style={{ background: "#1a1040" }}>French</option>
                  <option value="Portuguese" style={{ background: "#1a1040" }}>Portuguese</option>
                  <option value="Chinese" style={{ background: "#1a1040" }}>Chinese</option>
                  <option value="Arabic" style={{ background: "#1a1040" }}>Arabic</option>
                </select>
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Time Zone <span style={requiredStar}>*</span></div>
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} style={selectStyle}>
                  <option value="(GMT -12:00) Eniwetok, Kwajalein" style={{ background: "#1a1040" }}>(GMT -12:00) Eniwetok, Kwajalein</option>
                  <option value="(GMT -11:00) Midway Island, Samoa" style={{ background: "#1a1040" }}>(GMT -11:00) Midway Island, Samoa</option>
                  <option value="(GMT -10:00) Hawaii" style={{ background: "#1a1040" }}>(GMT -10:00) Hawaii</option>
                  <option value="(GMT -9:00) Alaska" style={{ background: "#1a1040" }}>(GMT -9:00) Alaska</option>
                  <option value="(GMT -8:00) Pacific Time (US & Canada)" style={{ background: "#1a1040" }}>(GMT -8:00) Pacific Time (US & Canada)</option>
                  <option value="(GMT -7:00) Mountain Time (US & Canada)" style={{ background: "#1a1040" }}>(GMT -7:00) Mountain Time (US & Canada)</option>
                  <option value="(GMT -6:00) Central Time (US & Canada)" style={{ background: "#1a1040" }}>(GMT -6:00) Central Time (US & Canada)</option>
                  <option value="(GMT -5:00) Eastern Time (US & Canada)" style={{ background: "#1a1040" }}>(GMT -5:00) Eastern Time (US & Canada)</option>
                  <option value="(GMT -4:00) Atlantic Time (Canada)" style={{ background: "#1a1040" }}>(GMT -4:00) Atlantic Time (Canada)</option>
                  <option value="(GMT -3:00) Buenos Aires" style={{ background: "#1a1040" }}>(GMT -3:00) Buenos Aires</option>
                  <option value="(GMT -2:00) Mid-Atlantic" style={{ background: "#1a1040" }}>(GMT -2:00) Mid-Atlantic</option>
                  <option value="(GMT -1:00) Azores" style={{ background: "#1a1040" }}>(GMT -1:00) Azores</option>
                  <option value="(GMT) London, Dublin" style={{ background: "#1a1040" }}>(GMT) London, Dublin</option>
                  <option value="(GMT +1:00) Berlin, Paris" style={{ background: "#1a1040" }}>(GMT +1:00) Berlin, Paris</option>
                  <option value="(GMT +2:00) Helsinki, Cairo" style={{ background: "#1a1040" }}>(GMT +2:00) Helsinki, Cairo</option>
                  <option value="(GMT +3:00) Moscow, Istanbul" style={{ background: "#1a1040" }}>(GMT +3:00) Moscow, Istanbul</option>
                  <option value="(GMT +4:00) Abu Dhabi, Baku" style={{ background: "#1a1040" }}>(GMT +4:00) Abu Dhabi, Baku</option>
                  <option value="(GMT +5:00) Islamabad, Karachi" style={{ background: "#1a1040" }}>(GMT +5:00) Islamabad, Karachi</option>
                  <option value="(GMT +5:30) Mumbai, Kolkata" style={{ background: "#1a1040" }}>(GMT +5:30) Mumbai, Kolkata</option>
                  <option value="(GMT +6:00) Dhaka, Almaty" style={{ background: "#1a1040" }}>(GMT +6:00) Dhaka, Almaty</option>
                  <option value="(GMT +7:00) Bangkok, Jakarta" style={{ background: "#1a1040" }}>(GMT +7:00) Bangkok, Jakarta</option>
                  <option value="(GMT +8:00) Hong Kong, Singapore" style={{ background: "#1a1040" }}>(GMT +8:00) Hong Kong, Singapore</option>
                  <option value="(GMT +9:00) Tokyo, Seoul" style={{ background: "#1a1040" }}>(GMT +9:00) Tokyo, Seoul</option>
                  <option value="(GMT +10:00) Sydney, Melbourne" style={{ background: "#1a1040" }}>(GMT +10:00) Sydney, Melbourne</option>
                  <option value="(GMT +11:00) Solomon Islands" style={{ background: "#1a1040" }}>(GMT +11:00) Solomon Islands</option>
                  <option value="(GMT +12:00) Auckland, Fiji" style={{ background: "#1a1040" }}>(GMT +12:00) Auckland, Fiji</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ ...cardStyle, marginTop: "16px" }}>
            <div style={sectionTitleStyle}>Contact Details</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Country</div>
                <input style={fieldInputStyle} value={country} onChange={(e) => setCountry(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>City</div>
                <input style={fieldInputStyle} value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Name</div>
                <input style={fieldInputStyle} value={contactName} onChange={(e) => setContactName(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>E-mail</div>
                <input style={fieldInputStyle} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Phone number</div>
                <input style={fieldInputStyle} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Finance</div>
                <input style={fieldInputStyle} type="number" step="0.01" value={finance} onChange={(e) => setFinance(e.target.value)} />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "20px", justifyContent: "center" }}>
            <button type="submit" disabled={loading} style={{
              ...btnGreen,
              opacity: loading ? 0.6 : 1,
              padding: "10px 24px",
            }}>
              {loading ? "Creating..." : "Create shop"}
            </button>
            <button type="button" onClick={handleCancel} style={{
              ...btnDefault,
              padding: "10px 24px",
            }}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div>
          <div style={cardStyle}>
            <div style={sectionTitleStyle}>CashBack</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Status</div>
                <select value={cashbackStatus} onChange={(e) => setCashbackStatus(e.target.value)} style={selectStyle}>
                  <option value="Enabled" style={{ background: "#1a1040" }}>Enabled</option>
                  <option value="Disabled" style={{ background: "#1a1040" }}>Disabled</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ ...cardStyle, marginTop: "16px" }}>
            <div style={sectionTitleStyle}>BounceBack</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>Status</div>
                <select value={bouncebackStatus} onChange={(e) => setBouncebackStatus(e.target.value)} style={selectStyle}>
                  <option value="Enabled" style={{ background: "#1a1040" }}>Enabled</option>
                  <option value="Disabled" style={{ background: "#1a1040" }}>Disabled</option>
                </select>
              </div>
              <div style={fieldRowStyle}>
                <div style={fieldLabelStyle}>
                  <div>Bounceback Limit</div>
                  <div style={hintStyle}>per 24 hours</div>
                </div>
                <select value={bouncebackLimit} onChange={(e) => setBouncebackLimit(e.target.value)} style={selectStyle}>
                  {[1,2,3,4,5,6,7,8,9,10].map(n => (
                    <option key={n} value={n} style={{ background: "#1a1040" }}>{n}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginTop: "8px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "12px" }}>
                <div style={fieldRowStyle}>
                  <div style={fieldLabelStyle}>
                    <div style={{ color: "#e74c3c", fontWeight: 600, fontSize: "0.85rem" }}>5 ... 19.99</div>
                    <div style={hintStyle}>max $2 or 20%</div>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flex: 1, maxWidth: "400px" }}>
                    <input type="number" step="0.01" value={bbTier1} onChange={(e) => setBbTier1(e.target.value)} style={{ ...fieldInputStyle, maxWidth: "120px" }} />
                    <select value={bbTier1Unit} onChange={(e) => setBbTier1Unit(e.target.value)} style={{ ...selectStyle, maxWidth: "100px" }}>
                      <option value="USD" style={{ background: "#1a1040" }}>USD</option>
                      <option value="%" style={{ background: "#1a1040" }}>%</option>
                    </select>
                  </div>
                </div>

                <div style={{ ...fieldRowStyle, marginTop: "8px" }}>
                  <div style={fieldLabelStyle}>
                    <div style={{ color: "#e74c3c", fontWeight: 600, fontSize: "0.85rem" }}>20 ... 49.99</div>
                    <div style={hintStyle}>max $5 or 25%</div>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flex: 1, maxWidth: "400px" }}>
                    <input type="number" step="0.01" value={bbTier2} onChange={(e) => setBbTier2(e.target.value)} style={{ ...fieldInputStyle, maxWidth: "120px" }} />
                    <select value={bbTier2Unit} onChange={(e) => setBbTier2Unit(e.target.value)} style={{ ...selectStyle, maxWidth: "100px" }}>
                      <option value="USD" style={{ background: "#1a1040" }}>USD</option>
                      <option value="%" style={{ background: "#1a1040" }}>%</option>
                    </select>
                  </div>
                </div>

                <div style={{ ...fieldRowStyle, marginTop: "8px" }}>
                  <div style={fieldLabelStyle}>
                    <div style={{ color: "#e74c3c", fontWeight: 600, fontSize: "0.85rem" }}>50 ... 99.99</div>
                    <div style={hintStyle}>max $10 or 25%</div>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flex: 1, maxWidth: "400px" }}>
                    <input type="number" step="0.01" value={bbTier3} onChange={(e) => setBbTier3(e.target.value)} style={{ ...fieldInputStyle, maxWidth: "120px" }} />
                    <select value={bbTier3Unit} onChange={(e) => setBbTier3Unit(e.target.value)} style={{ ...selectStyle, maxWidth: "100px" }}>
                      <option value="USD" style={{ background: "#1a1040" }}>USD</option>
                      <option value="%" style={{ background: "#1a1040" }}>%</option>
                    </select>
                  </div>
                </div>

                <div style={{ ...fieldRowStyle, marginTop: "8px" }}>
                  <div style={fieldLabelStyle}>
                    <div style={{ color: "#e74c3c", fontWeight: 600, fontSize: "0.85rem" }}>100 ... INF</div>
                    <div style={hintStyle}>max $15 or 25%<br/>but not more than 90$</div>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flex: 1, maxWidth: "400px" }}>
                    <input type="number" step="0.01" value={bbTier4} onChange={(e) => setBbTier4(e.target.value)} style={{ ...fieldInputStyle, maxWidth: "120px" }} />
                    <select value={bbTier4Unit} onChange={(e) => setBbTier4Unit(e.target.value)} style={{ ...selectStyle, maxWidth: "100px" }}>
                      <option value="USD" style={{ background: "#1a1040" }}>USD</option>
                      <option value="%" style={{ background: "#1a1040" }}>%</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center", marginTop: "20px" }}>
            <button onClick={() => setActiveTab("general")} style={{ ...btnGreen, padding: "10px 24px" }}>
              Save Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [fromTime, setFromTime] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [untilTime, setUntilTime] = useState("");
  const [loginSearch, setLoginSearch] = useState("");

  const fetchTransactions = useCallback(async (from?: string, until?: string, login?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (until) params.set("until", until);
      if (login) params.set("login", login);
      const qs = params.toString();
      const data = await apiFetch(`/transactions${qs ? `?${qs}` : ""}`);
      setTransactions(data);
    } catch { }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleApply = () => {
    let from = "";
    let until = "";
    if (fromDate) {
      from = new Date(`${fromDate}T${fromTime || "00:00"}`).toISOString();
    }
    if (untilDate) {
      until = new Date(`${untilDate}T${untilTime || "23:59"}`).toISOString();
    }
    fetchTransactions(from, until, loginSearch);
  };

  const handleReset = () => {
    setFromDate("");
    setFromTime("");
    setUntilDate("");
    setUntilTime("");
    setLoginSearch("");
    fetchTransactions();
  };

  return (
    <div>
      <div style={filterBarStyle}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>From</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ ...filterInputStyle, width: "150px" }} />
            <input type="time" value={fromTime} onChange={(e) => setFromTime(e.target.value)} style={{ ...filterInputStyle, width: "120px" }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Until</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <input type="date" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} style={{ ...filterInputStyle, width: "150px" }} />
            <input type="time" value={untilTime} onChange={(e) => setUntilTime(e.target.value)} style={{ ...filterInputStyle, width: "120px" }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>search by login</span>
          <input
            type="text"
            placeholder="Enter login"
            value={loginSearch}
            onChange={(e) => setLoginSearch(e.target.value)}
            style={{ ...filterInputStyle, width: "180px" }}
          />
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
          <button onClick={handleApply} style={{ ...btnGreen, padding: "8px 16px", fontSize: "0.85rem" }}>Apply Filter</button>
          <button onClick={handleReset} style={{ ...btnDefault, padding: "8px 16px", fontSize: "0.85rem" }}>Reset</button>
        </div>
      </div>

      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "800px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>Date</th>
              <th style={thStyle}>Amount</th>
              <th style={thStyle}>Description</th>
              <th style={thStyle}>From → to</th>
              <th style={thStyle}>Balance change</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : transactions.length === 0 ? (
              <tr><td colSpan={5} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No transactions</td></tr>
            ) : transactions.map((t, i) => (
              <tr key={t.id} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(t.createdAt)}</td>
                <td style={{ ...tdStyle, color: t.amount < 0 ? "#e74c3c" : "#2ecc71", fontWeight: 700 }}>
                  {formatAmountWithSign(t.amount)}
                </td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.5)", maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {t.description || "—"}
                </td>
                <td style={{ ...tdStyle, color: "#fff" }}>
                  {(t.fromLogin || t.shopLogin || "—")} → {(t.toLogin || "—")}
                </td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>
                  {formatMoney(t.balanceBefore)} → {formatMoney(t.balanceAfter)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatisticsPage() {
  const [stats, setStats] = useState<StatRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState(getDefaultFromDate(5));
  const [untilDate, setUntilDate] = useState(getTodayDate());
  const [loginSearch, setLoginSearch] = useState("");

  const fetchStats = useCallback(async (from?: string, until?: string, login?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", new Date(from).toISOString());
      if (until) params.set("until", new Date(until + "T23:59:59").toISOString());
      if (login) params.set("login", login);
      const qs = params.toString();
      const data = await apiFetch(`/statistics${qs ? `?${qs}` : ""}`);
      if (Array.isArray(data)) {
        setStats(data);
      } else {
        setStats([]);
      }
    } catch {
      setStats([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStats(fromDate, untilDate);
  }, [fetchStats]);

  const handleApply = () => {
    fetchStats(fromDate, untilDate, loginSearch);
  };

  const handleReset = () => {
    const newFrom = getDefaultFromDate(5);
    const newUntil = getTodayDate();
    setFromDate(newFrom);
    setUntilDate(newUntil);
    setLoginSearch("");
    fetchStats(newFrom, newUntil);
  };

  return (
    <div>
      <div style={filterBarStyle}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>From</span>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ ...filterInputStyle, width: "150px" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Until</span>
          <input type="date" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} style={{ ...filterInputStyle, width: "150px" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Logins</span>
          <input
            type="text"
            placeholder="Search logins"
            value={loginSearch}
            onChange={(e) => setLoginSearch(e.target.value)}
            style={{ ...filterInputStyle, width: "180px" }}
          />
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
          <button onClick={handleApply} style={{ ...btnGreen, padding: "8px 16px", fontSize: "0.85rem" }}>Apply Filter</button>
          <button onClick={handleReset} style={{ ...btnDefault, padding: "8px 16px", fontSize: "0.85rem" }}>Reset</button>
        </div>
      </div>

      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1100px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>Login</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Balance</th>
              <th style={thStyle}>Purchases</th>
              <th style={thStyle}>Bounceback</th>
              <th style={thStyle}>%</th>
              <th style={thStyle}>Free Entry</th>
              <th style={thStyle}>Redeems</th>
              <th style={thStyle}>Profit</th>
              <th style={thStyle}>PayOut%</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : stats.length === 0 ? (
              <tr><td colSpan={10} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No data found</td></tr>
            ) : stats.map((row, i) => (
              <tr key={i} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "#fff", fontWeight: 600 }}>{row.login}</td>
                <td style={tdStyle}>
                  <span style={{
                    padding: "3px 8px",
                    borderRadius: "10px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    background: row.type === "distributor" ? "rgba(243,156,18,0.2)" : "rgba(46,204,113,0.2)",
                    color: row.type === "distributor" ? "#f39c12" : "#2ecc71",
                  }}>
                    {row.type}
                  </span>
                </td>
                <td style={{ ...tdStyle, color: "#ffd700", fontWeight: 700 }}>{formatNumberWithCommas(row.balance || 0)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.8)" }}>{formatNumberWithCommas(row.purchases || 0)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.8)" }}>{formatNumberWithCommas(row.bounceback || 0)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{(row.bouncebackPercent || 0).toFixed(1)}%</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.8)" }}>{formatNumberWithCommas(row.freeEntry || 0)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.8)" }}>{formatNumberWithCommas(row.redeems || 0)}</td>
                <td style={{ ...tdStyle, color: (row.profit || 0) >= 0 ? "#2ecc71" : "#e74c3c", fontWeight: 700 }}>{formatNumberWithCommas(row.profit || 0)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{(row.payoutPercent || 0).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SpinsPage() {
  const [spins, setSpins] = useState<SpinLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState("");
  const [days, setDays] = useState(5);

  const fetchSpins = useCallback(async (acct?: string, d?: number) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (acct) params.set("account", acct);
      if (d) params.set("days", d.toString());
      const qs = params.toString();
      const data = await apiFetch(`/spins${qs ? `?${qs}` : ""}`);
      setSpins(data);
    } catch { }
    setLoading(false);
  }, []);

  const handleSearch = () => {
    fetchSpins(account, days);
  };

  return (
    <div>
      <div style={filterBarStyle}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Search by Account</span>
          <input
            type="text"
            placeholder="Enter account"
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            style={{ ...filterInputStyle, width: "200px" }}
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>for X days</span>
          <select
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value))}
            style={{ ...filterInputStyle, width: "120px", cursor: "pointer" }}
          >
            <option value={1} style={{ background: "#1a1040" }}>1 day</option>
            <option value={3} style={{ background: "#1a1040" }}>3 days</option>
            <option value={5} style={{ background: "#1a1040" }}>5 days</option>
            <option value={7} style={{ background: "#1a1040" }}>7 days</option>
            <option value={14} style={{ background: "#1a1040" }}>14 days</option>
            <option value={30} style={{ background: "#1a1040" }}>30 days</option>
          </select>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
          <button onClick={handleSearch} style={{ ...btnGreen, padding: "8px 16px", fontSize: "0.85rem" }}>Search</button>
        </div>
      </div>

      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "800px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>DATE</th>
              <th style={thStyle}>GAME</th>
              <th style={thStyle}>BET</th>
              <th style={thStyle}>LINES</th>
              <th style={thStyle}>EVENT</th>
              <th style={thStyle}>VALUE</th>
              <th style={thStyle}>BALANCE</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : spins.length === 0 ? (
              <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No spin logs</td></tr>
            ) : spins.map((s, i) => (
              <tr key={s.id} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(s.createdAt)}</td>
                <td style={{ ...tdStyle, color: "#fff", fontWeight: 600 }}>{s.game}</td>
                <td style={{ ...tdStyle, color: "#f39c12", fontWeight: 700 }}>{formatMoney(s.betAmount)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{s.lines ?? "—"}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{s.event ?? "—"}</td>
                <td style={{ ...tdStyle, color: s.winAmount > 0 ? "#2ecc71" : "rgba(255,255,255,0.4)", fontWeight: 700 }}>
                  {formatMoney(s.winAmount)}
                </td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>
                  {s.balanceAfter != null ? formatMoney(s.balanceAfter) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function JackpotsPage() {
  const [jackpots, setJackpots] = useState<JackpotItem[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [fromTime, setFromTime] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [untilTime, setUntilTime] = useState("");
  const [shopFilter, setShopFilter] = useState("");
  const [jackpotType, setJackpotType] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [accountSearch, setAccountSearch] = useState("");

  useEffect(() => {
    apiFetch("/shops").then(setShops).catch(() => {});
  }, []);

  const fetchJackpots = useCallback(async (params?: Record<string, string>) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => { if (v) sp.set(k, v); });
      }
      const qs = sp.toString();
      const data = await apiFetch(`/jackpots${qs ? `?${qs}` : ""}`);
      setJackpots(data);
    } catch { }
    setLoading(false);
  }, []);

  const handleApply = () => {
    const params: Record<string, string> = {};
    if (fromDate) {
      params.from = new Date(`${fromDate}T${fromTime || "00:00"}`).toISOString();
    }
    if (untilDate) {
      params.until = new Date(`${untilDate}T${untilTime || "23:59"}`).toISOString();
    }
    if (shopFilter) params.shop = shopFilter;
    if (jackpotType) params.jackpotType = jackpotType;
    if (typeFilter) params.type = typeFilter;
    if (accountSearch) params.account = accountSearch;
    fetchJackpots(params);
  };

  const handleReset = () => {
    setFromDate("");
    setFromTime("");
    setUntilDate("");
    setUntilTime("");
    setShopFilter("");
    setJackpotType("");
    setTypeFilter("");
    setAccountSearch("");
    fetchJackpots();
  };

  useEffect(() => {
    fetchJackpots();
  }, [fetchJackpots]);

  return (
    <div>
      <div style={filterBarStyle}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>From</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ ...filterInputStyle, width: "150px" }} />
            <input type="time" value={fromTime} onChange={(e) => setFromTime(e.target.value)} style={{ ...filterInputStyle, width: "120px" }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Until</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <input type="date" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} style={{ ...filterInputStyle, width: "150px" }} />
            <input type="time" value={untilTime} onChange={(e) => setUntilTime(e.target.value)} style={{ ...filterInputStyle, width: "120px" }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Shop</span>
          <select
            value={shopFilter}
            onChange={(e) => setShopFilter(e.target.value)}
            style={{ ...filterInputStyle, width: "160px", cursor: "pointer" }}
          >
            <option value="" style={{ background: "#1a1040" }}>-- all --</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id} style={{ background: "#1a1040" }}>{s.login}</option>
            ))}
          </select>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Jackpot</span>
          <select
            value={jackpotType}
            onChange={(e) => setJackpotType(e.target.value)}
            style={{ ...filterInputStyle, width: "130px", cursor: "pointer" }}
          >
            <option value="" style={{ background: "#1a1040" }}>-- all --</option>
            <option value="Mini" style={{ background: "#1a1040" }}>Mini</option>
            <option value="Minor" style={{ background: "#1a1040" }}>Minor</option>
            <option value="Major" style={{ background: "#1a1040" }}>Major</option>
            <option value="Grand" style={{ background: "#1a1040" }}>Grand</option>
          </select>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Type</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{ ...filterInputStyle, width: "120px", cursor: "pointer" }}
          >
            <option value="" style={{ background: "#1a1040" }}>-- all --</option>
            <option value="Win" style={{ background: "#1a1040" }}>Win</option>
            <option value="Seed" style={{ background: "#1a1040" }}>Seed</option>
          </select>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={filterLabelStyle}>Account # or Username</span>
          <input
            type="text"
            placeholder="Search..."
            value={accountSearch}
            onChange={(e) => setAccountSearch(e.target.value)}
            style={{ ...filterInputStyle, width: "180px" }}
          />
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
          <button onClick={handleApply} style={{ ...btnGreen, padding: "8px 16px", fontSize: "0.85rem" }}>Apply Filter</button>
          <button onClick={handleReset} style={{ ...btnDefault, padding: "8px 16px", fontSize: "0.85rem" }}>Reset</button>
        </div>
      </div>

      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "700px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>Date</th>
              <th style={thStyle}>Shop</th>
              <th style={thStyle}>Account #</th>
              <th style={thStyle}>Jackpot</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : jackpots.length === 0 ? (
              <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No results found.</td></tr>
            ) : jackpots.map((j, i) => (
              <tr key={j.id} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(j.createdAt)}</td>
                <td style={{ ...tdStyle, color: "#fff" }}>{j.shopLogin || (j.shopId ? `#${j.shopId}` : "—")}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{j.accountNumber || "—"}</td>
                <td style={{ ...tdStyle, color: "#ffd700", fontWeight: 700 }}>{j.jackpotType}</td>
                <td style={tdStyle}>
                  <span style={{
                    padding: "3px 8px",
                    borderRadius: "10px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    background: j.type === "Win" ? "rgba(46,204,113,0.2)" : "rgba(243,156,18,0.2)",
                    color: j.type === "Win" ? "#2ecc71" : "#f39c12",
                  }}>
                    {j.type || "—"}
                  </span>
                </td>
                <td style={{ ...tdStyle, color: "#2ecc71", fontWeight: 700 }}>${formatMoney(j.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PromotionsPage() {
  const promotions = [
    {
      title: "Thunder 7 Trainee VIP offer",
      description: "",
      badge: "⏱️ limited time",
      gradient: "linear-gradient(135deg, rgba(255,215,0,0.25), rgba(255,165,0,0.15))",
      accentColor: "#ffd700",
    },
    {
      title: "Bounceback",
      description: "1st purchase = Extra entries",
      badge: "regular",
      gradient: "linear-gradient(135deg, rgba(138,43,226,0.2), rgba(75,0,130,0.15))",
      accentColor: "#8a2be2",
    },
    {
      title: "Daily Wheel",
      description: "To receive up to 5,000 entries",
      badge: "regular",
      gradient: "linear-gradient(135deg, rgba(46,204,113,0.2), rgba(39,174,96,0.15))",
      accentColor: "#2ecc71",
    },
    {
      title: "Cashback Wheel",
      description: "To receive up to 25%",
      badge: "regular",
      gradient: "linear-gradient(135deg, rgba(52,152,219,0.2), rgba(41,128,185,0.15))",
      accentColor: "#3498db",
    },
    {
      title: "Jackpot",
      description: "",
      badge: "regular",
      gradient: "linear-gradient(135deg, rgba(231,76,60,0.2), rgba(192,57,43,0.15))",
      accentColor: "#e74c3c",
    },
    {
      title: "Fish Tournaments",
      description: "Prizepool of the week: $120,000",
      badge: "regular",
      gradient: "linear-gradient(135deg, rgba(26,188,156,0.2), rgba(22,160,133,0.15))",
      accentColor: "#1abc9c",
    },
  ];

  return (
    <div>
      <div style={{ ...cardStyle, marginBottom: "24px" }}>
        <p style={{ color: "rgba(255,255,255,0.8)", fontSize: "0.9rem", lineHeight: 1.6, margin: "0 0 12px 0" }}>
          Dear partners, Here you can find regular and special occasion promotions as well as available offers. Click on the card for details.
        </p>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.85rem", lineHeight: 1.6, margin: 0 }}>
          Soon, there will be a link to download promotional materials, which you can use for promotion and user acquisition.
        </p>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
        gap: "16px",
      }}>
        {promotions.map((promo, i) => (
          <div
            key={i}
            style={{
              ...cardStyle,
              background: promo.gradient,
              border: `1px solid ${promo.accentColor}30`,
              cursor: "pointer",
              transition: "transform 0.2s, box-shadow 0.2s",
              position: "relative",
              overflow: "hidden",
              minHeight: "140px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-4px)";
              e.currentTarget.style.boxShadow = `0 8px 32px ${promo.accentColor}30`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            <div>
              <div style={{
                display: "inline-block",
                padding: "4px 10px",
                borderRadius: "12px",
                fontSize: "0.7rem",
                fontWeight: 700,
                background: promo.badge === "regular" ? "rgba(138,43,226,0.3)" : "rgba(255,215,0,0.3)",
                color: promo.badge === "regular" ? "#c084fc" : "#ffd700",
                marginBottom: "12px",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}>
                {promo.badge}
              </div>
              <h3 style={{
                margin: "0 0 8px 0",
                fontSize: "1.1rem",
                fontWeight: 700,
                color: "#fff",
              }}>
                {promo.title}
              </h3>
              {promo.description && (
                <p style={{
                  margin: 0,
                  fontSize: "0.85rem",
                  color: "rgba(255,255,255,0.6)",
                  lineHeight: 1.4,
                }}>
                  {promo.description}
                </p>
              )}
            </div>
            <div style={{
              position: "absolute",
              top: "-20px",
              right: "-20px",
              width: "80px",
              height: "80px",
              borderRadius: "50%",
              background: `${promo.accentColor}10`,
              pointerEvents: "none",
            }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function DownloadsPage() {
  const releases = [
    "Release June 26, 2024",
    "Release June 05, 2024",
    "Release April 26, 2024",
    "Release April 11, 2024",
    "Release March 28, 2024",
    "Release March 26, 2024",
    "Release March 07, 2024",
  ];

  return (
    <div>
      <div style={{ ...cardStyle, marginBottom: "24px" }}>
        <p style={{ color: "rgba(255,255,255,0.8)", fontSize: "0.9rem", lineHeight: 1.6, margin: 0 }}>
          Dear partners, This page is for posters, postcards, game banners, customer cards, etc. Just hit the Download button in order to save the files. If you require materials that are not available here, you can always send us a message and we will do our best to get what you need as soon as possible.
        </p>
      </div>

      <div style={{ ...cardStyle, marginBottom: "24px", display: "flex", alignItems: "center", gap: "14px" }}>
        <span style={{ fontSize: "1.5rem" }}>📥</span>
        <div>
          <div style={{ color: "#fff", fontWeight: 700, fontSize: "1rem", marginBottom: "4px" }}>Download from Dropbox</div>
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.85rem" }}>Access all available promotional materials</div>
        </div>
        <button
          style={{ ...btnGreen, marginLeft: "auto", padding: "10px 24px" }}
          onClick={() => {}}
        >
          Open Dropbox
        </button>
      </div>

      <h3 style={{ color: "#fff", fontSize: "1.1rem", fontWeight: 700, marginBottom: "16px" }}>Last updates</h3>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {releases.map((release, i) => (
          <div
            key={i}
            style={{
              ...cardStyle,
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              gap: "14px",
              cursor: "pointer",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(138,43,226,0.15)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(15,10,40,0.85)"; }}
          >
            <div style={{
              width: "40px",
              height: "40px",
              borderRadius: "10px",
              background: "rgba(138,43,226,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.2rem",
              flexShrink: 0,
            }}>
              📄
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: "0.9rem" }}>{release}</div>
            </div>
            <div style={{
              color: "rgba(255,255,255,0.4)",
              fontSize: "0.8rem",
            }}>
              →
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface AccountItem {
  id: number;
  shopId: number;
  shopLogin: string;
  platform: string;
  accountNumber: string;
  username: string | null;
  balance: number;
  purchaseTotal: number;
  redeemTotal: number;
  state: string;
  locked: boolean;
  closed: boolean;
  bounceback: boolean;
  createdAt: string;
}

function AccountsPage() {
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchAccounts = useCallback(async (s?: string) => {
    setLoading(true);
    try {
      const data = await apiFetch(`/accounts${s ? `?search=${encodeURIComponent(s)}` : ""}`);
      setAccounts(data);
    } catch { }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);

  const handleSearch = () => fetchAccounts(search);

  return (
    <div>
      <div style={{ display: "flex", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
        <input
          style={{ ...inputStyle, flex: 1, minWidth: "200px" }}
          placeholder="Search by account # or username..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        />
        <button onClick={handleSearch} style={btnGreen}>Search</button>
      </div>

      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1100px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>Account #</th>
              <th style={thStyle}>Username</th>
              <th style={thStyle}>Shop</th>
              <th style={thStyle}>Platform</th>
              <th style={thStyle}>Balance</th>
              <th style={thStyle}>Purchase</th>
              <th style={thStyle}>Redeem</th>
              <th style={thStyle}>State</th>
              <th style={thStyle}>Locked</th>
              <th style={thStyle}>Closed</th>
              <th style={thStyle}>Bounceback</th>
              <th style={thStyle}>Created</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={12} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : accounts.length === 0 ? (
              <tr><td colSpan={12} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No accounts found</td></tr>
            ) : accounts.map((acct, i) => (
              <tr key={acct.id} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
                transition: "background 0.15s",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "#fff", fontWeight: 600, fontFamily: "monospace" }}>{acct.accountNumber}</td>
                <td style={{ ...tdStyle, color: "#fff" }}>{acct.username || "—"}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.7)" }}>{acct.shopLogin}</td>
                <td style={tdStyle}>
                  <span style={{
                    padding: "3px 8px",
                    borderRadius: "10px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    background: acct.platform === "River" ? "rgba(52,152,219,0.2)" : "rgba(155,89,182,0.2)",
                    color: acct.platform === "River" ? "#3498db" : "#9b59b6",
                  }}>
                    {acct.platform}
                  </span>
                </td>
                <td style={{ ...tdStyle, color: acct.balance > 0 ? "#2ecc71" : "#ffd700", fontWeight: 700 }}>
                  ${formatMoney(acct.balance)}
                </td>
                <td style={{ ...tdStyle, color: "#2ecc71" }}>${formatMoney(acct.purchaseTotal)}</td>
                <td style={{ ...tdStyle, color: "#e74c3c" }}>${formatMoney(acct.redeemTotal)}</td>
                <td style={tdStyle}>
                  <span style={{
                    padding: "3px 8px",
                    borderRadius: "10px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    background: acct.state === "Online" ? "rgba(46,204,113,0.2)" : "rgba(255,255,255,0.1)",
                    color: acct.state === "Online" ? "#2ecc71" : "rgba(255,255,255,0.5)",
                  }}>
                    {acct.state}
                  </span>
                </td>
                <td style={{ ...tdStyle, color: acct.locked ? "#e74c3c" : "rgba(255,255,255,0.4)" }}>
                  {acct.locked ? "Yes" : "No"}
                </td>
                <td style={{ ...tdStyle, color: acct.closed ? "#e74c3c" : "rgba(255,255,255,0.4)" }}>
                  {acct.closed ? "Yes" : "No"}
                </td>
                <td style={{ ...tdStyle, color: acct.bounceback ? "#2ecc71" : "rgba(255,255,255,0.4)" }}>
                  {acct.bounceback ? "On" : "Off"}
                </td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>{formatDate(acct.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: "12px", color: "rgba(255,255,255,0.4)", fontSize: "0.8rem" }}>
        Total: {accounts.length} account{accounts.length !== 1 ? "s" : ""}
      </div>
    </div>
  );
}

const navItems: { page: Page; icon: string; label: string }[] = [
  { page: "shops", icon: "👥", label: "Shops management" },
  { page: "create", icon: "➕", label: "Create shop" },
  { page: "accounts", icon: "📇", label: "Accounts" },
  { page: "transactions", icon: "📋", label: "Transactions history" },
  { page: "statistics", icon: "📊", label: "Statistics" },
  { page: "spins", icon: "🎰", label: "Spins logs" },
  { page: "jackpots", icon: "🏆", label: "Jackpots history" },
  { page: "promotions", icon: "🎁", label: "Promotions" },
  { page: "downloads", icon: "📥", label: "Download from dropbox" },
];

const pageLabels: Record<Page, string> = {
  shops: "Shops Management",
  create: "Create Shop",
  accounts: "Accounts",
  transactions: "Transactions History",
  statistics: "Statistics",
  spins: "Spins Logs",
  jackpots: "Jackpots History",
  promotions: "Promotions",
  downloads: "Download from Dropbox",
};

export default function POSPanel() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("pos_token"));
  const [role, setRole] = useState<string>(() => localStorage.getItem("pos_role") || "admin");
  const [username, setUsername] = useState("");
  const [page, setPage] = useState<Page>("shops");
  const [totalBalance, setTotalBalance] = useState(0);
  const [now, setNow] = useState(new Date());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" ? window.innerWidth < 768 : false);
  const refreshKey = useRef(0);

  useEffect(() => {
    const handle = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchMe = useCallback(async () => {
    try {
      const data = await apiFetch("/me");
      setUsername(data.username);
      setTotalBalance(data.totalBalance);
    } catch {
      setToken(null);
      localStorage.removeItem("pos_token");
      localStorage.removeItem("pos_role");
    }
  }, []);

  useEffect(() => {
    if (token && (role === "admin" || role === "distributor")) fetchMe();
  }, [token, fetchMe, role]);

  useEffect(() => {
    if (token && (role === "admin" || role === "distributor")) fetchMe();
  }, [page]);

  const handleLogin = (t: string, u: string, r: string) => {
    setToken(t);
    setUsername(u);
    setRole(r);
  };

  const handleLogout = () => {
    localStorage.removeItem("pos_token");
    localStorage.removeItem("pos_role");
    setToken(null);
    setUsername("");
    setRole("admin");
  };

  const navigateTo = (p: Page) => {
    setPage(p);
    refreshKey.current++;
    if (isMobile) setSidebarOpen(false);
  };

  if (!token) {
    return <LoginPage onLogin={handleLogin} />;
  }

  if (role === "shop") {
    return (
      <Suspense fallback={<div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#f5f5f5", fontFamily: "'Inter', sans-serif", color: "#666" }}>Loading...</div>}>
        <ShopDashboard token={token} onLogout={handleLogout} />
      </Suspense>
    );
  }

  const pad = (n: number) => n.toString().padStart(2, "0");
  const timeStr = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  const sidebar = (
    <div style={{
      width: isMobile ? "280px" : "240px",
      height: "100%",
      background: "rgba(10,5,30,0.95)",
      borderRight: "1px solid rgba(138,43,226,0.3)",
      display: "flex",
      flexDirection: "column",
      fontFamily: "'Inter', sans-serif",
      flexShrink: 0,
      position: isMobile ? "fixed" : "relative",
      top: 0,
      left: isMobile ? (sidebarOpen ? 0 : -280) : 0,
      zIndex: isMobile ? 9999 : 1,
      transition: isMobile ? "left 0.3s ease" : "none",
      boxShadow: isMobile && sidebarOpen ? "4px 0 20px rgba(0,0,0,0.5)" : "none",
    }}>
      <div style={{
        padding: "16px",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
      }}>
        <div style={{
          background: "linear-gradient(135deg, rgba(46,204,113,0.15), rgba(255,215,0,0.1))",
          border: "1px solid rgba(46,204,113,0.3)",
          borderRadius: "10px",
          padding: "12px 14px",
          textAlign: "center",
        }}>
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.75rem", marginBottom: "4px" }}>Your balance:</div>
          <div style={{ color: "#ffd700", fontSize: "1.2rem", fontWeight: 800 }}>{formatMoney(totalBalance)} usd</div>
        </div>
      </div>

      <nav style={{ flex: 1, padding: "8px 0", overflowY: "auto" }}>
        {navItems.map((item) => {
          const active = page === item.page;
          return (
            <button
              key={item.page}
              onClick={() => navigateTo(item.page)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                width: "100%",
                padding: "12px 16px",
                border: "none",
                borderLeft: active ? "3px solid #8a2be2" : "3px solid transparent",
                background: active ? "rgba(138,43,226,0.25)" : "transparent",
                color: active ? "#fff" : "rgba(255,255,255,0.6)",
                cursor: "pointer",
                fontSize: "0.85rem",
                fontWeight: active ? 600 : 400,
                textAlign: "left",
                fontFamily: "'Inter', sans-serif",
                transition: "all 0.15s",
              }}
              onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "rgba(138,43,226,0.1)"; }}
              onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
            >
              <span style={{ fontSize: "1.1rem" }}>{item.icon}</span>
              {item.label}
            </button>
          );
        })}
        <button
          onClick={handleLogout}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "12px 16px",
            border: "none",
            borderLeft: "3px solid transparent",
            background: "transparent",
            color: "rgba(255,255,255,0.5)",
            cursor: "pointer",
            fontSize: "0.85rem",
            textAlign: "left",
            fontFamily: "'Inter', sans-serif",
            marginTop: "8px",
            transition: "all 0.15s",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(231,76,60,0.15)"; e.currentTarget.style.color = "#e74c3c"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "rgba(255,255,255,0.5)"; }}
        >
          <span style={{ fontSize: "1.1rem" }}>🚪</span>
          Logout
        </button>
      </nav>

      <div style={{
        padding: "12px 16px",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        color: "rgba(255,255,255,0.4)",
        fontSize: "0.75rem",
        textAlign: "center",
      }}>
        🕐 {timeStr}
      </div>
    </div>
  );

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      background: "linear-gradient(135deg, #050510 0%, #0a0a2e 30%, #120828 60%, #050510 100%)",
      display: "flex",
      fontFamily: "'Inter', sans-serif",
      color: "#fff",
      overflow: "hidden",
    }}>
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            zIndex: 9998,
          }}
        />
      )}

      {sidebar}

      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        minWidth: 0,
      }}>
        <div style={{
          padding: "12px 20px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          background: "rgba(10,5,30,0.6)",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          flexShrink: 0,
        }}>
          {isMobile && (
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{
                ...btnDefault,
                padding: "8px 12px",
                fontSize: "1.2rem",
                lineHeight: 1,
              }}
            >
              ☰
            </button>
          )}
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.85rem" }}>
            <span style={{ cursor: "pointer" }} onClick={() => navigateTo("shops")}>🏠 Home</span>
            <span style={{ margin: "0 8px" }}>/</span>
            <span style={{ color: "#fff" }}>{pageLabels[page]}</span>
          </div>
        </div>

        <div style={{
          flex: 1,
          overflow: "auto",
          padding: isMobile ? "16px" : "24px",
        }}>
          <h2 style={{
            margin: "0 0 20px 0",
            fontSize: "1.4rem",
            fontWeight: 700,
            color: "#fff",
          }}>
            {pageLabels[page]}
          </h2>

          {page === "shops" && <ShopsPage key={`shops-${refreshKey.current}`} onNavigate={navigateTo} />}
          {page === "create" && <CreateShopPage key={`create-${refreshKey.current}`} onCreated={fetchMe} />}
          {page === "accounts" && <AccountsPage key={`accounts-${refreshKey.current}`} />}
          {page === "transactions" && <TransactionsPage key={`trans-${refreshKey.current}`} />}
          {page === "statistics" && <StatisticsPage key={`stats-${refreshKey.current}`} />}
          {page === "spins" && <SpinsPage key={`spins-${refreshKey.current}`} />}
          {page === "jackpots" && <JackpotsPage key={`jackpots-${refreshKey.current}`} />}
          {page === "promotions" && <PromotionsPage key={`promos-${refreshKey.current}`} />}
          {page === "downloads" && <DownloadsPage key={`downloads-${refreshKey.current}`} />}
        </div>
      </div>
    </div>
  );
}