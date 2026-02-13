import { Router, Request, Response } from "express";
import { createHmac } from "crypto";
import { db } from "./db";
import { posAdmins, shops, transactions, spinsLogs, jackpotsHistory } from "@shared/schema";
import { eq, desc, sql, like, and } from "drizzle-orm";

const router = Router();
const TOKEN_SECRET = process.env.SESSION_SECRET || "pos-fallback-secret-key";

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
  if (!decoded || !decoded.id || !decoded.username) {
    return res.status(401).json({ error: "Invalid token" });
  }
  const [admin] = await db.select().from(posAdmins).where(eq(posAdmins.id, decoded.id));
  if (!admin) {
    return res.status(401).json({ error: "Admin not found" });
  }
  (req as any).adminId = decoded.id;
  (req as any).adminUsername = decoded.username;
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
  const [admin] = await db.select().from(posAdmins).where(eq(posAdmins.id, adminId));
  if (!admin) return res.status(404).json({ error: "Admin not found" });

  const [balanceResult] = await db.select({ total: sql<number>`COALESCE(SUM(balance), 0)` }).from(shops);
  return res.json({ username: admin.username, totalBalance: balanceResult?.total || 0 });
});

router.get("/shops", requireAuth, async (req: Request, res: Response) => {
  const search = req.query.search as string | undefined;
  let query = db.select().from(shops);
  if (search) {
    query = query.where(like(shops.login, `%${search}%`)) as any;
  }
  const result = await (query as any).orderBy(desc(shops.createdAt));
  return res.json(result);
});

router.post("/shops", requireAuth, async (req: Request, res: Response) => {
  const { login, password, type } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: "Login and password required" });
  }
  const existing = await db.select().from(shops).where(eq(shops.login, login));
  if (existing.length > 0) {
    return res.status(409).json({ error: "Shop with this login already exists" });
  }
  const [shop] = await db.insert(shops).values({
    login,
    password,
    type: type || "Shop",
    createdBy: (req as any).adminId,
  }).returning();
  return res.json(shop);
});

router.put("/shops/:id", requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { login, password, type, active } = req.body;
  const updates: any = {};
  if (login !== undefined) updates.login = login;
  if (password !== undefined) updates.password = password;
  if (type !== undefined) updates.type = type;
  if (active !== undefined) updates.active = active;

  const [updated] = await db.update(shops).set(updates).where(eq(shops.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Shop not found" });
  return res.json(updated);
});

router.delete("/shops/:id", requireAuth, async (req: Request, res: Response) => {
  const id = parseInt(req.params.id as string);
  const [deleted] = await db.delete(shops).where(eq(shops.id, id)).returning();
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

  await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, id));
  await db.insert(transactions).values({
    shopId: id,
    type: "deposit",
    amount,
    balanceBefore,
    balanceAfter,
    description: `Deposit of $${amount.toFixed(2)}`,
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

  await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, id));
  await db.insert(transactions).values({
    shopId: id,
    type: "withdraw",
    amount: -amount,
    balanceBefore,
    balanceAfter,
    description: `Withdrawal of $${amount.toFixed(2)}`,
    createdBy: (req as any).adminId,
  });
  return res.json({ balance: balanceAfter });
});

router.get("/transactions", requireAuth, async (req: Request, res: Response) => {
  const shopId = req.query.shopId ? parseInt(req.query.shopId as string) : undefined;
  let query = db.select({
    id: transactions.id,
    shopId: transactions.shopId,
    type: transactions.type,
    amount: transactions.amount,
    balanceBefore: transactions.balanceBefore,
    balanceAfter: transactions.balanceAfter,
    description: transactions.description,
    createdAt: transactions.createdAt,
    shopLogin: shops.login,
  }).from(transactions).leftJoin(shops, eq(transactions.shopId, shops.id));

  if (shopId) {
    query = query.where(eq(transactions.shopId, shopId)) as any;
  }
  const result = await (query as any).orderBy(desc(transactions.createdAt)).limit(200);
  return res.json(result);
});

router.get("/statistics", requireAuth, async (req: Request, res: Response) => {
  const [shopCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(shops);
  const [activeShops] = await db.select({ count: sql<number>`COUNT(*)` }).from(shops).where(eq(shops.active, true));
  const [totalBalance] = await db.select({ total: sql<number>`COALESCE(SUM(balance), 0)` }).from(shops);
  const [totalDeposits] = await db.select({ total: sql<number>`COALESCE(SUM(amount), 0)` }).from(transactions).where(eq(transactions.type, "deposit"));
  const [totalWithdrawals] = await db.select({ total: sql<number>`COALESCE(ABS(SUM(amount)), 0)` }).from(transactions).where(eq(transactions.type, "withdraw"));
  const [totalSpins] = await db.select({ count: sql<number>`COUNT(*)` }).from(spinsLogs);
  const [totalBets] = await db.select({ total: sql<number>`COALESCE(SUM(bet_amount), 0)` }).from(spinsLogs);
  const [totalWins] = await db.select({ total: sql<number>`COALESCE(SUM(win_amount), 0)` }).from(spinsLogs);

  return res.json({
    totalShops: shopCount?.count || 0,
    activeShops: activeShops?.count || 0,
    totalBalance: totalBalance?.total || 0,
    totalDeposits: totalDeposits?.total || 0,
    totalWithdrawals: totalWithdrawals?.total || 0,
    totalSpins: totalSpins?.count || 0,
    totalBets: totalBets?.total || 0,
    totalWins: totalWins?.total || 0,
    houseProfit: (totalBets?.total || 0) - (totalWins?.total || 0),
  });
});

router.get("/spins", requireAuth, async (req: Request, res: Response) => {
  const result = await db.select().from(spinsLogs).orderBy(desc(spinsLogs.createdAt)).limit(200);
  return res.json(result);
});

router.get("/jackpots", requireAuth, async (req: Request, res: Response) => {
  const result = await db.select().from(jackpotsHistory).orderBy(desc(jackpotsHistory.createdAt)).limit(200);
  return res.json(result);
});

export default router;
