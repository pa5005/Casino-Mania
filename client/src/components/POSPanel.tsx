import { useState, useEffect, useCallback, useRef } from "react";

type Page = "shops" | "create" | "transactions" | "statistics" | "spins" | "jackpots";

interface Shop {
  id: number;
  login: string;
  password: string;
  type: string;
  balance: number;
  createdAt: string;
  lastLogin: string | null;
  active: boolean;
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

interface SpinLog {
  id: number;
  shopId: number | null;
  game: string;
  betAmount: number;
  winAmount: number;
  multiplier: number | null;
  createdAt: string;
}

interface JackpotItem {
  id: number;
  shopId: number | null;
  jackpotType: string;
  amount: number;
  game: string | null;
  createdAt: string;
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

function LoginPage({ onLogin }: { onLogin: (token: string, username: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem("pos_token", data.token);
      onLogin(data.token, data.username);
    } catch (err: any) {
      setError(err.message || "Login failed");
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
            ) : shops.map((shop, i) => (
              <tr key={shop.id} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
                transition: "background 0.15s",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "#fff", fontWeight: 600 }}>{shop.login}</td>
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
                    💰 Deposit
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
                  <button onClick={() => handleDelete(shop)} style={btnRed}>🗑️</button>
                </td>
                <td style={tdStyle}>
                  <button onClick={() => setCredentialsModal(shop)} style={btnDefault} title="View credentials">👁️</button>
                </td>
              </tr>
            ))}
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
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [type, setType] = useState("Shop");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!login || !password) { setError("Login and password required"); return; }
    setLoading(true);
    try {
      await apiFetch("/shops", {
        method: "POST",
        body: JSON.stringify({ login, password, type }),
      });
      setSuccess(`Shop "${login}" created successfully!`);
      setLogin("");
      setPassword("");
      setType("Shop");
      onCreated();
    } catch (err: any) {
      setError(err.message || "Failed to create shop");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "500px" }}>
      <form onSubmit={handleSubmit} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "14px" }}>
        {error && (
          <div style={{
            background: "rgba(231,76,60,0.15)",
            border: "1px solid rgba(231,76,60,0.4)",
            borderRadius: "8px",
            padding: "10px 14px",
            color: "#e74c3c",
            fontSize: "0.85rem",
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
          }}>{success}</div>
        )}
        <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>Login</label>
        <input style={inputStyle} value={login} onChange={(e) => setLogin(e.target.value)} placeholder="Shop login" />
        <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>Password</label>
        <input style={inputStyle} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Shop password" />
        <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>Type</label>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
          <option value="Shop" style={{ background: "#1a1040" }}>Shop</option>
          <option value="Distributor" style={{ background: "#1a1040" }}>Distributor</option>
        </select>
        <button type="submit" disabled={loading} style={{ ...btnGreen, opacity: loading ? 0.6 : 1, marginTop: "4px" }}>
          {loading ? "Creating..." : "Create Shop"}
        </button>
      </form>
    </div>
  );
}

function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopFilter, setShopFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/shops").then(setShops).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/transactions${shopFilter ? `?shopId=${shopFilter}` : ""}`)
      .then(setTransactions)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [shopFilter]);

  return (
    <div>
      <div style={{ marginBottom: "16px" }}>
        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          style={{ ...inputStyle, maxWidth: "300px", cursor: "pointer" }}
        >
          <option value="" style={{ background: "#1a1040" }}>All Shops</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id} style={{ background: "#1a1040" }}>{s.login}</option>
          ))}
        </select>
      </div>
      <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "800px" }}>
          <thead>
            <tr style={tableHeaderStyle}>
              <th style={thStyle}>ID</th>
              <th style={thStyle}>Shop</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Amount</th>
              <th style={thStyle}>Balance Before</th>
              <th style={thStyle}>Balance After</th>
              <th style={thStyle}>Description</th>
              <th style={thStyle}>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
            ) : transactions.length === 0 ? (
              <tr><td colSpan={8} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No transactions</td></tr>
            ) : transactions.map((t, i) => (
              <tr key={t.id} style={{
                background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
              >
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.5)" }}>#{t.id}</td>
                <td style={{ ...tdStyle, color: "#fff", fontWeight: 600 }}>{t.shopLogin || `#${t.shopId}`}</td>
                <td style={tdStyle}>
                  <span style={{
                    padding: "3px 8px",
                    borderRadius: "10px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    background: t.type === "deposit" ? "rgba(46,204,113,0.2)" : "rgba(231,76,60,0.2)",
                    color: t.type === "deposit" ? "#2ecc71" : "#e74c3c",
                  }}>
                    {t.type}
                  </span>
                </td>
                <td style={{ ...tdStyle, color: t.amount >= 0 ? "#2ecc71" : "#e74c3c", fontWeight: 700 }}>
                  ${formatMoney(Math.abs(t.amount))}
                </td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>${formatMoney(t.balanceBefore)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>${formatMoney(t.balanceAfter)}</td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.5)", maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {t.description || "—"}
                </td>
                <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(t.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatisticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/statistics").then(setStats).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ color: "rgba(255,255,255,0.5)", textAlign: "center", padding: "40px" }}>Loading statistics...</div>;
  if (!stats) return <div style={{ color: "#e74c3c", textAlign: "center", padding: "40px" }}>Failed to load statistics</div>;

  const cards = [
    { icon: "👥", label: "Total Shops", value: stats.totalShops.toString(), color: "#8a2be2" },
    { icon: "✅", label: "Active Shops", value: stats.activeShops.toString(), color: "#2ecc71" },
    { icon: "💰", label: "Total Balance", value: `$${formatMoney(stats.totalBalance)}`, color: "#ffd700" },
    { icon: "📥", label: "Total Deposits", value: `$${formatMoney(stats.totalDeposits)}`, color: "#2ecc71" },
    { icon: "📤", label: "Total Withdrawals", value: `$${formatMoney(stats.totalWithdrawals)}`, color: "#e74c3c" },
    { icon: "🎰", label: "Total Spins", value: stats.totalSpins.toString(), color: "#9b59b6" },
    { icon: "🎯", label: "Total Bets", value: `$${formatMoney(stats.totalBets)}`, color: "#f39c12" },
    { icon: "🏆", label: "Total Wins", value: `$${formatMoney(stats.totalWins)}`, color: "#2ecc71" },
    { icon: "💎", label: "House Profit", value: `$${formatMoney(stats.houseProfit)}`, color: stats.houseProfit >= 0 ? "#ffd700" : "#e74c3c" },
  ];

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
      gap: "16px",
    }}>
      {cards.map((c, i) => (
        <div key={i} style={{
          ...cardStyle,
          display: "flex",
          alignItems: "center",
          gap: "14px",
        }}>
          <div style={{
            fontSize: "2rem",
            width: "50px",
            height: "50px",
            borderRadius: "12px",
            background: `${c.color}20`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}>
            {c.icon}
          </div>
          <div>
            <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.8rem", marginBottom: "4px" }}>{c.label}</div>
            <div style={{ color: c.color, fontSize: "1.3rem", fontWeight: 800 }}>{c.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function SpinsPage() {
  const [spins, setSpins] = useState<SpinLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/spins").then(setSpins).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "700px" }}>
        <thead>
          <tr style={tableHeaderStyle}>
            <th style={thStyle}>ID</th>
            <th style={thStyle}>Shop</th>
            <th style={thStyle}>Game</th>
            <th style={thStyle}>Bet Amount</th>
            <th style={thStyle}>Win Amount</th>
            <th style={thStyle}>Multiplier</th>
            <th style={thStyle}>Date</th>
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
              <td style={{ ...tdStyle, color: "rgba(255,255,255,0.5)" }}>#{s.id}</td>
              <td style={{ ...tdStyle, color: "#fff" }}>{s.shopId ? `#${s.shopId}` : "—"}</td>
              <td style={{ ...tdStyle, color: "#fff", fontWeight: 600 }}>{s.game}</td>
              <td style={{ ...tdStyle, color: "#f39c12", fontWeight: 700 }}>${formatMoney(s.betAmount)}</td>
              <td style={{ ...tdStyle, color: s.winAmount > 0 ? "#2ecc71" : "rgba(255,255,255,0.4)", fontWeight: 700 }}>
                ${formatMoney(s.winAmount)}
              </td>
              <td style={{ ...tdStyle, color: s.multiplier && s.multiplier > 1 ? "#ffd700" : "rgba(255,255,255,0.5)" }}>
                {s.multiplier ? `${s.multiplier.toFixed(2)}x` : "—"}
              </td>
              <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(s.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JackpotsPage() {
  const [jackpots, setJackpots] = useState<JackpotItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/jackpots").then(setJackpots).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "600px" }}>
        <thead>
          <tr style={tableHeaderStyle}>
            <th style={thStyle}>ID</th>
            <th style={thStyle}>Shop</th>
            <th style={thStyle}>Type</th>
            <th style={thStyle}>Amount</th>
            <th style={thStyle}>Game</th>
            <th style={thStyle}>Date</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>Loading...</td></tr>
          ) : jackpots.length === 0 ? (
            <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "rgba(255,255,255,0.4)" }}>No jackpot history</td></tr>
          ) : jackpots.map((j, i) => (
            <tr key={j.id} style={{
              background: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
            }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(138,43,226,0.1)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent")}
            >
              <td style={{ ...tdStyle, color: "rgba(255,255,255,0.5)" }}>#{j.id}</td>
              <td style={{ ...tdStyle, color: "#fff" }}>{j.shopId ? `#${j.shopId}` : "—"}</td>
              <td style={{ ...tdStyle, color: "#ffd700", fontWeight: 700 }}>{j.jackpotType}</td>
              <td style={{ ...tdStyle, color: "#2ecc71", fontWeight: 700 }}>${formatMoney(j.amount)}</td>
              <td style={{ ...tdStyle, color: "#fff" }}>{j.game || "—"}</td>
              <td style={{ ...tdStyle, color: "rgba(255,255,255,0.6)" }}>{formatDate(j.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const navItems: { page: Page; icon: string; label: string }[] = [
  { page: "shops", icon: "👥", label: "Shops management" },
  { page: "create", icon: "➕", label: "Create shop" },
  { page: "transactions", icon: "📋", label: "Transactions history" },
  { page: "statistics", icon: "📊", label: "Statistics" },
  { page: "spins", icon: "🎰", label: "Spins logs" },
  { page: "jackpots", icon: "🏆", label: "Jackpots history" },
];

const pageLabels: Record<Page, string> = {
  shops: "Shops Management",
  create: "Create Shop",
  transactions: "Transactions History",
  statistics: "Statistics",
  spins: "Spins Logs",
  jackpots: "Jackpots History",
};

export default function POSPanel() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("pos_token"));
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
    }
  }, []);

  useEffect(() => {
    if (token) fetchMe();
  }, [token, fetchMe]);

  useEffect(() => {
    if (token) fetchMe();
  }, [page]);

  const handleLogin = (t: string, u: string) => {
    setToken(t);
    setUsername(u);
  };

  const handleLogout = () => {
    localStorage.removeItem("pos_token");
    setToken(null);
    setUsername("");
  };

  const navigateTo = (p: Page) => {
    setPage(p);
    refreshKey.current++;
    if (isMobile) setSidebarOpen(false);
  };

  if (!token) {
    return <LoginPage onLogin={handleLogin} />;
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
          {page === "transactions" && <TransactionsPage key={`trans-${refreshKey.current}`} />}
          {page === "statistics" && <StatisticsPage key={`stats-${refreshKey.current}`} />}
          {page === "spins" && <SpinsPage key={`spins-${refreshKey.current}`} />}
          {page === "jackpots" && <JackpotsPage key={`jackpots-${refreshKey.current}`} />}
        </div>
      </div>
    </div>
  );
}