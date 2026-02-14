import { Router, Request, Response } from "express";
import { createHmac } from "crypto";
import { db } from "./db";
import { masterAdmins, posAdmins, shops, shopAccounts, cashiers, transactions, spinsLogs, jackpotsHistory } from "@shared/schema";
import { eq, desc, sql, like, and, or, gte, lte, count } from "drizzle-orm";

const router = Router();
const TOKEN_SECRET = process.env.SESSION_SECRET || "master-fallback-secret-key";

function hashPassword(password: string): string {
  return createHmac("sha256", TOKEN_SECRET).update(password).digest("hex");
}

function signToken(payload: { id: number; username: string }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", TOKEN_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): { id: number; username: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = createHmac("sha256", TOKEN_SECRET).update(data).digest("base64url");
  if (sig !== expectedSig) return null;
  try {
    return JSON.parse(Buffer.from(data, "base64url").toString());
  } catch {
    return null;
  }
}

async function seedMasterAdmin() {
  const existing = await db.select().from(masterAdmins);
  if (existing.length === 0) {
    await db.insert(masterAdmins).values({
      username: "master",
      password: hashPassword("Master123!"),
    });
  }
}
seedMasterAdmin().catch(console.error);

async function requireMasterAuth(req: Request, res: Response, next: Function) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const token = authHeader.split(" ")[1];
    const decoded = verifyToken(token);
    if (!decoded || !decoded.id) {
      return res.status(401).json({ error: "Invalid token" });
    }
    const [admin] = await db.select().from(masterAdmins).where(eq(masterAdmins.id, decoded.id));
    if (!admin) {
      return res.status(401).json({ error: "Master admin not found" });
    }
    (req as any).masterAdminId = decoded.id;
    (req as any).masterAdminUsername = decoded.username;
    next();
  } catch (err) {
    return res.status(500).json({ error: "Auth error" });
  }
}

router.post("/login", async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password required" });
    }
    await seedMasterAdmin();
    const [admin] = await db.select().from(masterAdmins).where(eq(masterAdmins.username, username));
    if (!admin) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const hashedInput = hashPassword(password);
    if (admin.password !== hashedInput) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = signToken({ id: admin.id, username: admin.username });
    return res.json({ token, username: admin.username });
  } catch (err) {
    return res.status(500).json({ error: "Login failed" });
  }
});

router.get("/me", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const [admin] = await db.select().from(masterAdmins).where(eq(masterAdmins.id, (req as any).masterAdminId));
    if (!admin) return res.status(404).json({ error: "Admin not found" });
    return res.json({ id: admin.id, username: admin.username, createdAt: admin.createdAt });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch admin info" });
  }
});

router.get("/overview", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const [distributorsCount] = await db.select({ total: count() }).from(posAdmins);
    const [shopsCount] = await db.select({ total: count() }).from(shops);
    const [cashiersCount] = await db.select({ total: count() }).from(cashiers);
    const [playersCount] = await db.select({ total: count() }).from(shopAccounts);
    const [totalBalance] = await db.select({ total: sql<number>`COALESCE(SUM(balance), 0)` }).from(shops);
    const [totalPurchase] = await db.select({ total: sql<number>`COALESCE(SUM(purchase_total), 0)` }).from(shopAccounts);
    const [totalRedeem] = await db.select({ total: sql<number>`COALESCE(SUM(redeem_total), 0)` }).from(shopAccounts);
    const [spinsCount] = await db.select({ total: count() }).from(spinsLogs);

    return res.json({
      totalDistributors: Number(distributorsCount.total),
      totalShops: Number(shopsCount.total),
      totalCashiers: Number(cashiersCount.total),
      totalPlayers: Number(playersCount.total),
      totalBalance: Number(totalBalance.total),
      totalPurchase: Number(totalPurchase.total),
      totalRedeem: Number(totalRedeem.total),
      totalSpins: Number(spinsCount.total),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch overview" });
  }
});

router.get("/distributors", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const search = req.query.search as string | undefined;
    const conditions: any[] = [];
    if (search) {
      conditions.push(like(posAdmins.username, `%${search}%`));
    }
    let query = db.select().from(posAdmins);
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    const result = await (query as any).orderBy(desc(posAdmins.createdAt));
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch distributors" });
  }
});

router.post("/distributors", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const { username, password, balance } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password required" });
    }
    const existing = await db.select().from(posAdmins).where(eq(posAdmins.username, username));
    if (existing.length > 0) {
      return res.status(409).json({ error: "Distributor with this username already exists" });
    }
    const [created] = await db.insert(posAdmins).values({
      username,
      password,
      balance: balance !== undefined ? parseFloat(balance) : 0,
    }).returning();
    return res.json(created);
  } catch (err) {
    return res.status(500).json({ error: "Failed to create distributor" });
  }
});

router.put("/distributors/:id", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { password, balance } = req.body;
    const updates: any = {};
    if (password !== undefined) updates.password = password;
    if (balance !== undefined) updates.balance = parseFloat(balance);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }
    const [updated] = await db.update(posAdmins).set(updates).where(eq(posAdmins.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Distributor not found" });
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: "Failed to update distributor" });
  }
});

router.delete("/distributors/:id", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const [deleted] = await db.delete(posAdmins).where(eq(posAdmins.id, id)).returning();
    if (!deleted) return res.status(404).json({ error: "Distributor not found" });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete distributor" });
  }
});

router.post("/distributors/:id/deposit", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Valid amount required" });
    }
    const [distributor] = await db.select().from(posAdmins).where(eq(posAdmins.id, id));
    if (!distributor) return res.status(404).json({ error: "Distributor not found" });
    const newBalance = distributor.balance + amount;
    await db.update(posAdmins).set({ balance: newBalance }).where(eq(posAdmins.id, id));
    return res.json({ balance: newBalance });
  } catch (err) {
    return res.status(500).json({ error: "Failed to deposit" });
  }
});

router.post("/distributors/:id/withdraw", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Valid amount required" });
    }
    const [distributor] = await db.select().from(posAdmins).where(eq(posAdmins.id, id));
    if (!distributor) return res.status(404).json({ error: "Distributor not found" });
    if (distributor.balance < amount) {
      return res.status(400).json({ error: "Insufficient balance" });
    }
    const newBalance = distributor.balance - amount;
    await db.update(posAdmins).set({ balance: newBalance }).where(eq(posAdmins.id, id));
    return res.json({ balance: newBalance });
  } catch (err) {
    return res.status(500).json({ error: "Failed to withdraw" });
  }
});

router.get("/shops", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const search = req.query.search as string | undefined;
    const conditions: any[] = [];
    if (search) {
      conditions.push(like(shops.login, `%${search}%`));
    }
    let query = db.select({
      id: shops.id,
      login: shops.login,
      type: shops.type,
      mode: shops.mode,
      status: shops.status,
      balance: shops.balance,
      active: shops.active,
      createdBy: shops.createdBy,
      createdAt: shops.createdAt,
      lastLogin: shops.lastLogin,
      country: shops.country,
      city: shops.city,
      contactName: shops.contactName,
      email: shops.email,
      phone: shops.phone,
    }).from(shops);
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    const result = await (query as any).orderBy(desc(shops.createdAt));
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch shops" });
  }
});

router.put("/shops/:id", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { password, status, balance, active, mode, login, type, allowedIp, language, timezone, country, city, contactName, email, phone } = req.body;
    const updates: any = {};
    if (password !== undefined) updates.password = password;
    if (status !== undefined) updates.status = status;
    if (balance !== undefined) updates.balance = parseFloat(balance);
    if (active !== undefined) updates.active = active;
    if (mode !== undefined) updates.mode = mode;
    if (login !== undefined) updates.login = login;
    if (type !== undefined) updates.type = type;
    if (allowedIp !== undefined) updates.allowedIp = allowedIp;
    if (language !== undefined) updates.language = language;
    if (timezone !== undefined) updates.timezone = timezone;
    if (country !== undefined) updates.country = country;
    if (city !== undefined) updates.city = city;
    if (contactName !== undefined) updates.contactName = contactName;
    if (email !== undefined) updates.email = email;
    if (phone !== undefined) updates.phone = phone;
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }
    const [updated] = await db.update(shops).set(updates).where(eq(shops.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Shop not found" });
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: "Failed to update shop" });
  }
});

router.delete("/shops/:id", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const [deleted] = await db.delete(shops).where(eq(shops.id, id)).returning();
    if (!deleted) return res.status(404).json({ error: "Shop not found" });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete shop" });
  }
});

router.post("/shops/:id/deposit", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Valid amount required" });
    }
    const [shop] = await db.select().from(shops).where(eq(shops.id, id));
    if (!shop) return res.status(404).json({ error: "Shop not found" });
    const balanceBefore = shop.balance;
    const balanceAfter = balanceBefore + amount;
    await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, id));
    await db.insert(transactions).values({
      shopId: id,
      type: "deposit",
      amount,
      balanceBefore,
      balanceAfter,
      description: `Master deposit of $${amount.toFixed(2)}`,
      fromLogin: (req as any).masterAdminUsername,
      toLogin: shop.login,
      createdBy: (req as any).masterAdminId,
    });
    return res.json({ balance: balanceAfter });
  } catch (err) {
    return res.status(500).json({ error: "Failed to deposit" });
  }
});

router.post("/shops/:id/withdraw", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Valid amount required" });
    }
    const [shop] = await db.select().from(shops).where(eq(shops.id, id));
    if (!shop) return res.status(404).json({ error: "Shop not found" });
    if (shop.balance < amount) {
      return res.status(400).json({ error: "Insufficient balance" });
    }
    const balanceBefore = shop.balance;
    const balanceAfter = balanceBefore - amount;
    await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, id));
    await db.insert(transactions).values({
      shopId: id,
      type: "withdraw",
      amount: -amount,
      balanceBefore,
      balanceAfter,
      description: `Master withdrawal of $${amount.toFixed(2)}`,
      fromLogin: shop.login,
      toLogin: (req as any).masterAdminUsername,
      createdBy: (req as any).masterAdminId,
    });
    return res.json({ balance: balanceAfter });
  } catch (err) {
    return res.status(500).json({ error: "Failed to withdraw" });
  }
});

router.get("/cashiers", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const result = await db.select({
      id: cashiers.id,
      shopId: cashiers.shopId,
      login: cashiers.login,
      name: cashiers.name,
      allowedIp: cashiers.allowedIp,
      createdAt: cashiers.createdAt,
      shopLogin: shops.login,
    }).from(cashiers).leftJoin(shops, eq(cashiers.shopId, shops.id)).orderBy(desc(cashiers.createdAt));
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch cashiers" });
  }
});

router.delete("/cashiers/:id", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const [deleted] = await db.delete(cashiers).where(eq(cashiers.id, id)).returning();
    if (!deleted) return res.status(404).json({ error: "Cashier not found" });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete cashier" });
  }
});

router.get("/players", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const search = req.query.search as string | undefined;
    const conditions: any[] = [];
    if (search) {
      conditions.push(or(
        like(shopAccounts.accountNumber, `%${search}%`),
        like(shopAccounts.username, `%${search}%`)
      ));
    }
    let query = db.select({
      id: shopAccounts.id,
      shopId: shopAccounts.shopId,
      platform: shopAccounts.platform,
      accountNumber: shopAccounts.accountNumber,
      username: shopAccounts.username,
      balance: shopAccounts.balance,
      purchaseTotal: shopAccounts.purchaseTotal,
      redeemTotal: shopAccounts.redeemTotal,
      totalWin: shopAccounts.totalWin,
      state: shopAccounts.state,
      locked: shopAccounts.locked,
      closed: shopAccounts.closed,
      bounceback: shopAccounts.bounceback,
      createdAt: shopAccounts.createdAt,
      shopLogin: shops.login,
    }).from(shopAccounts).leftJoin(shops, eq(shopAccounts.shopId, shops.id));
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    const result = await (query as any).orderBy(desc(shopAccounts.createdAt));
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch players" });
  }
});

router.put("/players/:id/lock", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const [account] = await db.select().from(shopAccounts).where(eq(shopAccounts.id, id));
    if (!account) return res.status(404).json({ error: "Player not found" });
    const [updated] = await db.update(shopAccounts).set({ locked: !account.locked }).where(eq(shopAccounts.id, id)).returning();
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: "Failed to toggle lock" });
  }
});

router.put("/players/:id/close", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const [account] = await db.select().from(shopAccounts).where(eq(shopAccounts.id, id));
    if (!account) return res.status(404).json({ error: "Player not found" });
    const [updated] = await db.update(shopAccounts).set({ closed: !account.closed }).where(eq(shopAccounts.id, id)).returning();
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: "Failed to toggle close" });
  }
});

router.get("/games", requireMasterAuth, async (_req: Request, res: Response) => {
  try {
    const games = [
      { id: 1, name: "Mines", slug: "mines", status: "active", type: "instant" },
      { id: 2, name: "Dice", slug: "dice", status: "active", type: "instant" },
      { id: 3, name: "Chicken Crash", slug: "chicken-crash", status: "active", type: "crash" },
      { id: 4, name: "Keno", slug: "keno", status: "active", type: "lottery" },
      { id: 5, name: "Color Rush", slug: "color-rush", status: "active", type: "instant" },
      { id: 6, name: "Plinko", slug: "plinko", status: "active", type: "instant" },
    ];
    return res.json(games);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch games" });
  }
});

router.get("/spins", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const from = req.query.from as string | undefined;
    const until = req.query.until as string | undefined;
    const game = req.query.game as string | undefined;
    const account = req.query.account as string | undefined;

    const conditions: any[] = [];
    if (from) {
      conditions.push(gte(spinsLogs.createdAt, new Date(from)));
    }
    if (until) {
      conditions.push(lte(spinsLogs.createdAt, new Date(until)));
    }
    if (game) {
      conditions.push(eq(spinsLogs.game, game));
    }
    if (account) {
      conditions.push(like(spinsLogs.accountLogin, `%${account}%`));
    }

    let query = db.select({
      id: spinsLogs.id,
      shopId: spinsLogs.shopId,
      accountLogin: spinsLogs.accountLogin,
      game: spinsLogs.game,
      betAmount: spinsLogs.betAmount,
      lines: spinsLogs.lines,
      event: spinsLogs.event,
      winAmount: spinsLogs.winAmount,
      multiplier: spinsLogs.multiplier,
      balanceAfter: spinsLogs.balanceAfter,
      createdAt: spinsLogs.createdAt,
    }).from(spinsLogs);

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const result = await (query as any).orderBy(desc(spinsLogs.createdAt)).limit(200);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch spins" });
  }
});

router.get("/transactions", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const from = req.query.from as string | undefined;
    const until = req.query.until as string | undefined;
    const login = req.query.login as string | undefined;

    const conditions: any[] = [];
    if (from) {
      conditions.push(gte(transactions.createdAt, new Date(from)));
    }
    if (until) {
      conditions.push(lte(transactions.createdAt, new Date(until)));
    }
    if (login) {
      conditions.push(or(
        like(shops.login, `%${login}%`),
        like(transactions.fromLogin, `%${login}%`),
        like(transactions.toLogin, `%${login}%`)
      ));
    }

    let query = db.select({
      id: transactions.id,
      shopId: transactions.shopId,
      type: transactions.type,
      amount: transactions.amount,
      balanceBefore: transactions.balanceBefore,
      balanceAfter: transactions.balanceAfter,
      description: transactions.description,
      fromLogin: transactions.fromLogin,
      toLogin: transactions.toLogin,
      createdAt: transactions.createdAt,
      shopLogin: shops.login,
    }).from(transactions).leftJoin(shops, eq(transactions.shopId, shops.id));

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const result = await (query as any).orderBy(desc(transactions.createdAt)).limit(200);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch transactions" });
  }
});

router.get("/jackpots", requireMasterAuth, async (req: Request, res: Response) => {
  try {
    const from = req.query.from as string | undefined;
    const until = req.query.until as string | undefined;

    const conditions: any[] = [];
    if (from) {
      conditions.push(gte(jackpotsHistory.createdAt, new Date(from)));
    }
    if (until) {
      conditions.push(lte(jackpotsHistory.createdAt, new Date(until)));
    }

    let query = db.select({
      id: jackpotsHistory.id,
      shopId: jackpotsHistory.shopId,
      shopLogin: jackpotsHistory.shopLogin,
      accountNumber: jackpotsHistory.accountNumber,
      jackpotType: jackpotsHistory.jackpotType,
      type: jackpotsHistory.type,
      amount: jackpotsHistory.amount,
      game: jackpotsHistory.game,
      createdAt: jackpotsHistory.createdAt,
    }).from(jackpotsHistory);

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const result = await (query as any).orderBy(desc(jackpotsHistory.createdAt)).limit(200);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch jackpots" });
  }
});

export default router;
