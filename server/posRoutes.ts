import { Router, Request, Response } from "express";
import { createHmac } from "crypto";
import { db } from "./db";
import { posAdmins, shops, transactions, spinsLogs, jackpotsHistory, shopAccounts } from "@shared/schema";
import { eq, desc, sql, like, and, gte, lte, or } from "drizzle-orm";

const router = Router();
const TOKEN_SECRET = process.env.SESSION_SECRET || "pos-fallback-secret-key";

function signToken(payload: { id: number; username: string }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", TOKEN_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): Record<string, any> | null {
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

async function seedAdmin() {
  const existing = await db.select().from(posAdmins).where(eq(posAdmins.username, "admin"));
  if (existing.length === 0) {
    await db.insert(posAdmins).values({ username: "admin", password: "admin" });
  }
}
seedAdmin().catch(console.error);

async function requireAuth(req: Request, res: Response, next: Function) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const token = authHeader.split(" ")[1];
  const decoded = verifyToken(token);
  if (!decoded || !decoded.id) {
    return res.status(401).json({ error: "Invalid token" });
  }
  if (decoded.username) {
    const [admin] = await db.select().from(posAdmins).where(eq(posAdmins.id, decoded.id));
    if (!admin) {
      return res.status(401).json({ error: "Admin not found" });
    }
    (req as any).adminId = decoded.id;
    (req as any).adminUsername = decoded.username;
    (req as any).authRole = "admin";
  } else if (decoded.login && decoded.type === "Distributor") {
    const [shop] = await db.select().from(shops).where(eq(shops.id, decoded.id));
    if (!shop || shop.type !== "Distributor") {
      return res.status(401).json({ error: "Distributor not found" });
    }
    (req as any).adminId = decoded.id;
    (req as any).adminUsername = decoded.login;
    (req as any).authRole = "distributor";
  } else {
    return res.status(401).json({ error: "Invalid token" });
  }
  next();
}

router.post("/login", async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password required" });
  }
  const [admin] = await db.select().from(posAdmins).where(eq(posAdmins.username, username));
  if (!admin || admin.password !== password) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = signToken({ id: admin.id, username: admin.username });
  return res.json({ token, username: admin.username });
});

router.get("/me", requireAuth, async (req: Request, res: Response) => {
  const adminId = (req as any).adminId;
  const authRole = (req as any).authRole;

  if (authRole === "distributor") {
    const [shop] = await db.select().from(shops).where(eq(shops.id, adminId));
    if (!shop) return res.status(404).json({ error: "Distributor not found" });
    const [balanceResult] = await db.select({ total: sql<number>`COALESCE(SUM(balance), 0)` }).from(shops).where(eq(shops.createdBy, adminId));
    return res.json({ username: shop.login, totalBalance: balanceResult?.total || 0 });
  }

  const [admin] = await db.select().from(posAdmins).where(eq(posAdmins.id, adminId));
  if (!admin) return res.status(404).json({ error: "Admin not found" });

  const [balanceResult] = await db.select({ total: sql<number>`COALESCE(SUM(balance), 0)` }).from(shops);
  return res.json({ username: admin.username, totalBalance: balanceResult?.total || 0 });
});

router.get("/shops", requireAuth, async (req: Request, res: Response) => {
  const search = req.query.search as string | undefined;
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;
  const conditions: any[] = [];
  if (authRole === "distributor") {
    conditions.push(eq(shops.createdBy, adminId));
  }
  if (search) {
    conditions.push(like(shops.login, `%${search}%`));
  }
  let query = db.select().from(shops);
  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as any;
  }
  const result = await (query as any).orderBy(desc(shops.createdAt));
  return res.json(result);
});

router.post("/shops", requireAuth, async (req: Request, res: Response) => {
  const { login, password, type, mode, allowedIp, status, balance, language, timezone, country, city, contactName, email, phone, finance,
    cashbackStatus, bouncebackStatus, bouncebackLimit,
    bouncebackTier1, bouncebackTier1Unit, bouncebackTier2, bouncebackTier2Unit,
    bouncebackTier3, bouncebackTier3Unit, bouncebackTier4, bouncebackTier4Unit } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: "Login and password required" });
  }
  if (password.length < 8 || !/[A-Z]/.test(password)) {
    return res.status(400).json({ error: "Password must be min 8 characters with 1 uppercase" });
  }
  const existing = await db.select().from(shops).where(eq(shops.login, login));
  if (existing.length > 0) {
    return res.status(409).json({ error: "Shop with this login already exists" });
  }
  const values: any = {
    login,
    password,
    type: type || "Shop",
    createdBy: (req as any).adminId,
  };
  if (mode) values.mode = mode;
  if (allowedIp !== undefined) values.allowedIp = allowedIp;
  if (status) values.status = status;
  if (balance !== undefined && !isNaN(parseFloat(balance))) values.balance = parseFloat(balance);
  if (language) values.language = language;
  if (timezone) values.timezone = timezone;
  if (country) values.country = country;
  if (city) values.city = city;
  if (contactName) values.contactName = contactName;
  if (email) values.email = email;
  if (phone) values.phone = phone;
  if (finance !== undefined && !isNaN(parseFloat(finance))) values.finance = parseFloat(finance);
  if (cashbackStatus) values.cashbackStatus = cashbackStatus;
  if (bouncebackStatus) values.bouncebackStatus = bouncebackStatus;
  if (bouncebackLimit !== undefined) values.bouncebackLimit = parseInt(bouncebackLimit) || 1;
  if (bouncebackTier1 !== undefined) values.bouncebackTier1 = parseFloat(bouncebackTier1) || 2;
  if (bouncebackTier1Unit) values.bouncebackTier1Unit = bouncebackTier1Unit;
  if (bouncebackTier2 !== undefined) values.bouncebackTier2 = parseFloat(bouncebackTier2) || 5;
  if (bouncebackTier2Unit) values.bouncebackTier2Unit = bouncebackTier2Unit;
  if (bouncebackTier3 !== undefined) values.bouncebackTier3 = parseFloat(bouncebackTier3) || 10;
  if (bouncebackTier3Unit) values.bouncebackTier3Unit = bouncebackTier3Unit;
  if (bouncebackTier4 !== undefined) values.bouncebackTier4 = parseFloat(bouncebackTier4) || 15;
  if (bouncebackTier4Unit) values.bouncebackTier4Unit = bouncebackTier4Unit;
  const [shop] = await db.insert(shops).values(values).returning();
  return res.json(shop);
});

router.put("/shops/:id", requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { login, password, type, active, mode, allowedIp, status, language, timezone, country, city, contactName, email, phone, finance,
    cashbackStatus, bouncebackStatus, bouncebackLimit,
    bouncebackTier1, bouncebackTier1Unit, bouncebackTier2, bouncebackTier2Unit,
    bouncebackTier3, bouncebackTier3Unit, bouncebackTier4, bouncebackTier4Unit } = req.body;
  const updates: any = {};
  if (login !== undefined) updates.login = login;
  if (password !== undefined) updates.password = password;
  if (type !== undefined) updates.type = type;
  if (active !== undefined) updates.active = active;
  if (mode !== undefined) updates.mode = mode;
  if (allowedIp !== undefined) updates.allowedIp = allowedIp;
  if (status !== undefined) updates.status = status;
  if (language !== undefined) updates.language = language;
  if (timezone !== undefined) updates.timezone = timezone;
  if (country !== undefined) updates.country = country;
  if (city !== undefined) updates.city = city;
  if (contactName !== undefined) updates.contactName = contactName;
  if (email !== undefined) updates.email = email;
  if (phone !== undefined) updates.phone = phone;
  if (finance !== undefined) updates.finance = finance;
  if (cashbackStatus !== undefined) updates.cashbackStatus = cashbackStatus;
  if (bouncebackStatus !== undefined) updates.bouncebackStatus = bouncebackStatus;
  if (bouncebackLimit !== undefined) updates.bouncebackLimit = parseInt(bouncebackLimit) || 1;
  if (bouncebackTier1 !== undefined) updates.bouncebackTier1 = parseFloat(bouncebackTier1) || 0;
  if (bouncebackTier1Unit !== undefined) updates.bouncebackTier1Unit = bouncebackTier1Unit;
  if (bouncebackTier2 !== undefined) updates.bouncebackTier2 = parseFloat(bouncebackTier2) || 0;
  if (bouncebackTier2Unit !== undefined) updates.bouncebackTier2Unit = bouncebackTier2Unit;
  if (bouncebackTier3 !== undefined) updates.bouncebackTier3 = parseFloat(bouncebackTier3) || 0;
  if (bouncebackTier3Unit !== undefined) updates.bouncebackTier3Unit = bouncebackTier3Unit;
  if (bouncebackTier4 !== undefined) updates.bouncebackTier4 = parseFloat(bouncebackTier4) || 0;
  if (bouncebackTier4Unit !== undefined) updates.bouncebackTier4Unit = bouncebackTier4Unit;

  const [updated] = await db.update(shops).set(updates).where(eq(shops.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Shop not found" });
  return res.json(updated);
});

router.delete("/shops/:id", requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string);
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;
  const conditions: any[] = [eq(shops.id, id)];
  if (authRole === "distributor") conditions.push(eq(shops.createdBy, adminId));
  const [deleted] = await db.delete(shops).where(and(...conditions)).returning();
  if (!deleted) return res.status(404).json({ error: "Shop not found" });
  return res.json({ success: true });
});

router.post("/shops/:id/deposit", requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { amount } = req.body;
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Valid amount required" });
  }
  const [shop] = await db.select().from(shops).where(eq(shops.id, id));
  if (!shop) return res.status(404).json({ error: "Shop not found" });

  const balanceBefore = shop.balance;
  const balanceAfter = balanceBefore + amount;
  const adminUsername = (req as any).adminUsername;

  await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, id));
  await db.insert(transactions).values({
    shopId: id,
    type: "deposit",
    amount,
    balanceBefore,
    balanceAfter,
    description: `Deposit of $${amount.toFixed(2)}`,
    fromLogin: adminUsername,
    toLogin: shop.login,
    createdBy: (req as any).adminId,
  });
  return res.json({ balance: balanceAfter });
});

router.post("/shops/:id/withdraw", requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { amount } = req.body;
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Valid amount required" });
  }
  const [shop] = await db.select().from(shops).where(eq(shops.id, id));
  if (!shop) return res.status(404).json({ error: "Shop not found" });
  if (shop.balance < amount) return res.status(400).json({ error: "Insufficient balance" });

  const balanceBefore = shop.balance;
  const balanceAfter = balanceBefore - amount;
  const adminUsername = (req as any).adminUsername;

  await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, id));
  await db.insert(transactions).values({
    shopId: id,
    type: "withdraw",
    amount: -amount,
    balanceBefore,
    balanceAfter,
    description: `Withdrawal of $${amount.toFixed(2)}`,
    fromLogin: shop.login,
    toLogin: adminUsername,
    createdBy: (req as any).adminId,
  });
  return res.json({ balance: balanceAfter });
});

router.get("/transactions", requireAuth, async (req: Request, res: Response) => {
  const shopId = req.query.shopId ? parseInt(req.query.shopId as string) : undefined;
  const from = req.query.from as string | undefined;
  const until = req.query.until as string | undefined;
  const login = req.query.login as string | undefined;
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;

  const conditions: any[] = [];

  if (authRole === "distributor") {
    conditions.push(eq(shops.createdBy, adminId));
  }
  if (shopId) {
    conditions.push(eq(transactions.shopId, shopId));
  }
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
});

router.get("/statistics", requireAuth, async (req: Request, res: Response) => {
  const from = req.query.from as string | undefined;
  const until = req.query.until as string | undefined;
  const login = req.query.login as string | undefined;
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;

  const shopConditions: any[] = [];
  if (authRole === "distributor") {
    shopConditions.push(eq(shops.createdBy, adminId));
  }
  if (login) {
    shopConditions.push(like(shops.login, `%${login}%`));
  }

  let shopsQuery = db.select().from(shops);
  if (shopConditions.length > 0) {
    shopsQuery = shopsQuery.where(and(...shopConditions)) as any;
  }
  const allShops = await shopsQuery;

  const stats = [];

  for (const shop of allShops) {
    const txConditions: any[] = [eq(transactions.shopId, shop.id)];
    if (from) {
      txConditions.push(gte(transactions.createdAt, new Date(from)));
    }
    if (until) {
      txConditions.push(lte(transactions.createdAt, new Date(until)));
    }

    const [depositResult] = await db.select({
      total: sql<number>`COALESCE(SUM(amount), 0)`,
    }).from(transactions).where(and(...txConditions, eq(transactions.type, "deposit")));

    const [withdrawResult] = await db.select({
      total: sql<number>`COALESCE(ABS(SUM(amount)), 0)`,
    }).from(transactions).where(and(...txConditions, eq(transactions.type, "withdraw")));

    const purchases = Number(depositResult?.total) || 0;
    const redeems = Number(withdrawResult?.total) || 0;
    const profit = purchases - redeems;
    const payoutPercent = purchases > 0 ? (redeems / purchases) * 100 : 0;

    stats.push({
      login: shop.login,
      type: shop.type,
      balance: shop.balance,
      purchases,
      bounceback: 0,
      bouncebackPercent: 0,
      freeEntry: 0,
      redeems,
      profit,
      payoutPercent: Math.round(payoutPercent * 100) / 100,
    });
  }

  return res.json(stats);
});

router.get("/spins", requireAuth, async (req: Request, res: Response) => {
  const account = req.query.account as string | undefined;
  const days = req.query.days ? parseInt(req.query.days as string) : 5;
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;

  const conditions: any[] = [];

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);
  conditions.push(gte(spinsLogs.createdAt, cutoffDate));

  if (authRole === "distributor") {
    const ownedShops = await db.select({ id: shops.id }).from(shops).where(eq(shops.createdBy, adminId));
    const ownedIds = ownedShops.map(s => s.id);
    if (ownedIds.length > 0) {
      conditions.push(sql`${spinsLogs.shopId} IN (${sql.join(ownedIds.map(id => sql`${id}`), sql`, `)})`);
    } else {
      return res.json([]);
    }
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
});

router.get("/jackpots", requireAuth, async (req: Request, res: Response) => {
  const from = req.query.from as string | undefined;
  const until = req.query.until as string | undefined;
  const shopParam = req.query.shop as string | undefined;
  const jackpotType = req.query.jackpotType as string | undefined;
  const typeParam = req.query.type as string | undefined;
  const account = req.query.account as string | undefined;
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;

  const conditions: any[] = [];

  if (authRole === "distributor") {
    const ownedShops = await db.select({ id: shops.id }).from(shops).where(eq(shops.createdBy, adminId));
    const ownedIds = ownedShops.map(s => s.id);
    if (ownedIds.length > 0) {
      conditions.push(sql`${jackpotsHistory.shopId} IN (${sql.join(ownedIds.map(id => sql`${id}`), sql`, `)})`);
    } else {
      return res.json([]);
    }
  }

  if (from) {
    conditions.push(gte(jackpotsHistory.createdAt, new Date(from)));
  }
  if (until) {
    conditions.push(lte(jackpotsHistory.createdAt, new Date(until)));
  }
  if (shopParam) {
    const shopIdNum = parseInt(shopParam);
    if (!isNaN(shopIdNum)) {
      conditions.push(eq(jackpotsHistory.shopId, shopIdNum));
    } else {
      conditions.push(like(jackpotsHistory.shopLogin, `%${shopParam}%`));
    }
  }
  if (jackpotType) {
    conditions.push(eq(jackpotsHistory.jackpotType, jackpotType));
  }
  if (typeParam) {
    conditions.push(eq(jackpotsHistory.type, typeParam));
  }
  if (account) {
    conditions.push(like(jackpotsHistory.accountNumber, `%${account}%`));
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
});

router.get("/accounts", requireAuth, async (req: Request, res: Response) => {
  const search = req.query.search as string | undefined;
  const shopId = req.query.shopId ? parseInt(req.query.shopId as string) : undefined;
  const authRole = (req as any).authRole;
  const adminId = (req as any).adminId;

  let shopIds: number[] = [];
  if (authRole === "distributor") {
    const ownedShops = await db.select({ id: shops.id }).from(shops).where(eq(shops.createdBy, adminId));
    shopIds = ownedShops.map(s => s.id);
    if (shopIds.length === 0) return res.json([]);
  }

  const conditions: any[] = [];
  if (shopIds.length > 0) {
    conditions.push(sql`${shopAccounts.shopId} IN (${sql.join(shopIds.map(id => sql`${id}`), sql`, `)})`);
  }
  if (shopId) {
    conditions.push(eq(shopAccounts.shopId, shopId));
  }
  if (search) {
    conditions.push(or(
      like(shopAccounts.accountNumber, `%${search}%`),
      like(shopAccounts.username || "", `%${search}%`)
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
    state: shopAccounts.state,
    locked: shopAccounts.locked,
    closed: shopAccounts.closed,
    bounceback: shopAccounts.bounceback,
    createdAt: shopAccounts.createdAt,
  }).from(shopAccounts);

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as any;
  }

  const result = await (query as any).orderBy(desc(shopAccounts.createdAt)).limit(500);

  const allShops = await db.select({ id: shops.id, login: shops.login }).from(shops);
  const shopMap = new Map(allShops.map(s => [s.id, s.login]));

  const enriched = result.map((a: any) => ({
    ...a,
    shopLogin: shopMap.get(a.shopId) || "Unknown",
  }));

  return res.json(enriched);
});

export default router;
