import { Router, Request, Response } from "express";
import { createHmac, randomBytes } from "crypto";
import { db } from "./db";
import { shops, shopAccounts, transactions, jackpotsHistory, spinsLogs, cashiers } from "@shared/schema";
import { eq, desc, sql, like, and, or, gte, lte } from "drizzle-orm";

const router = Router();
const TOKEN_SECRET = process.env.SESSION_SECRET || "pos-fallback-secret-key";

function signToken(payload: { id: number; login: string; type: string; role?: string }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", TOKEN_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): { id: number; login: string; type: string; role?: string } | null {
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

function generateAccountNumber(): string {
  const parts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const num = Math.floor(Math.random() * 100);
    parts.push(num.toString().padStart(2, "0"));
  }
  return parts.join("-");
}

async function requireShopAuth(req: Request, res: Response, next: Function) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const token = authHeader.split(" ")[1];
  const decoded = verifyToken(token);
  if (!decoded || !decoded.id || !decoded.login) {
    return res.status(401).json({ error: "Invalid token" });
  }
  const [shop] = await db.select().from(shops).where(eq(shops.id, decoded.id));
  if (!shop) {
    return res.status(401).json({ error: "Shop not found" });
  }
  (req as any).shopId = decoded.id;
  (req as any).shopLogin = decoded.login;
  (req as any).shopType = decoded.type;
  (req as any).shopRole = decoded.role || "shop";
  next();
}

router.post("/login", async (req: Request, res: Response) => {
  const { login, password } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: "Login and password required" });
  }
  const [shop] = await db.select().from(shops).where(eq(shops.login, login));
  if (!shop || shop.password !== password) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = signToken({ id: shop.id, login: shop.login, type: shop.type });
  return res.json({ token, login: shop.login, type: shop.type, balance: shop.balance });
});

router.post("/cashier-login", async (req: Request, res: Response) => {
  const { login, password } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: "Login and password required" });
  }
  const [cashier] = await db.select().from(cashiers).where(eq(cashiers.login, login));
  if (!cashier) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const hashedPassword = createHmac("sha256", TOKEN_SECRET).update(password).digest("hex");
  if (cashier.password !== hashedPassword) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const [shop] = await db.select().from(shops).where(eq(shops.id, cashier.shopId));
  if (!shop) {
    return res.status(401).json({ error: "Parent shop not found" });
  }
  const token = signToken({ id: shop.id, login: cashier.login, type: shop.type, role: "cashier" });
  return res.json({ token, login: cashier.login, type: shop.type, balance: shop.balance, role: "cashier" });
});

router.get("/me", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
  if (!shop) return res.status(404).json({ error: "Shop not found" });
  const role = (req as any).shopRole || "shop";
  return res.json({ login: (req as any).shopLogin, type: shop.type, balance: shop.balance, role });
});

router.get("/accounts", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const search = req.query.search as string | undefined;

  const conditions: any[] = [eq(shopAccounts.shopId, shopId)];
  if (search) {
    conditions.push(
      or(
        like(shopAccounts.accountNumber, `%${search}%`),
        like(shopAccounts.username, `%${search}%`)
      )
    );
  }

  const result = await db.select().from(shopAccounts)
    .where(and(...conditions))
    .orderBy(desc(shopAccounts.createdAt));
  return res.json(result);
});

router.post("/accounts", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const shopLogin = (req as any).shopLogin;
  const { platform, username, purchaseAmount, bounceback } = req.body;

  const accountNumber = generateAccountNumber();
  const amount = purchaseAmount ? parseFloat(purchaseAmount) : 0;

  const values: any = {
    shopId,
    platform: platform || "River",
    accountNumber,
    username: username || null,
    bounceback: bounceback !== undefined ? bounceback : true,
  };

  if (amount > 0) {
    values.balance = amount;
    values.purchaseTotal = amount;
  }

  const [account] = await db.insert(shopAccounts).values(values).returning();

  if (amount > 0) {
    const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
    if (shop) {
      const balanceBefore = shop.balance;
      const balanceAfter = balanceBefore - amount;
      await db.update(shops).set({ balance: balanceAfter }).where(eq(shops.id, shopId));
      await db.insert(transactions).values({
        shopId,
        type: "purchase",
        amount,
        balanceBefore,
        balanceAfter,
        description: `Purchase of $${amount.toFixed(2)} for account ${accountNumber}`,
        fromLogin: shopLogin,
        toLogin: accountNumber,
      });
    }
  }

  return res.json(account);
});

router.post("/accounts/:id/purchase", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const shopLogin = (req as any).shopLogin;
  const accountId = parseInt(req.params.id as string);
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Valid amount required" });
  }

  const [account] = await db.select().from(shopAccounts)
    .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, shopId)));
  if (!account) return res.status(404).json({ error: "Account not found" });

  if (account.locked) {
    return res.status(400).json({ error: "Account is locked" });
  }
  if (account.closed) {
    return res.status(400).json({ error: "Account is closed" });
  }

  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
  if (!shop) return res.status(404).json({ error: "Shop not found" });

  if (shop.balance < amount) {
    return res.status(400).json({ error: "Insufficient shop balance" });
  }

  const shopBalanceBefore = shop.balance;
  const shopBalanceAfter = shopBalanceBefore - amount;

  await db.update(shops).set({ balance: shopBalanceAfter }).where(eq(shops.id, shopId));

  const [updated] = await db.update(shopAccounts).set({
    balance: account.balance + amount,
    purchaseTotal: account.purchaseTotal + amount,
  }).where(eq(shopAccounts.id, accountId)).returning();

  await db.insert(transactions).values({
    shopId,
    type: "purchase",
    amount,
    balanceBefore: shopBalanceBefore,
    balanceAfter: shopBalanceAfter,
    description: `Purchase of $${amount.toFixed(2)} for account ${account.accountNumber}`,
    fromLogin: shopLogin,
    toLogin: account.accountNumber,
  });

  return res.json(updated);
});

router.post("/accounts/:id/redeem", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const shopLogin = (req as any).shopLogin;
  const accountId = parseInt(req.params.id as string);
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Valid amount required" });
  }

  const [account] = await db.select().from(shopAccounts)
    .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, shopId)));
  if (!account) return res.status(404).json({ error: "Account not found" });

  if (account.locked) {
    return res.status(400).json({ error: "Account is locked" });
  }
  if (account.closed) {
    return res.status(400).json({ error: "Account is closed" });
  }

  if (amount > (account.totalWin || 0)) {
    return res.status(400).json({ error: `Insufficient win balance. Available: $${(account.totalWin || 0).toFixed(2)}` });
  }

  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
  if (!shop) return res.status(404).json({ error: "Shop not found" });

  const shopBalanceBefore = shop.balance;
  const shopBalanceAfter = shopBalanceBefore + amount;

  await db.update(shops).set({ balance: shopBalanceAfter }).where(eq(shops.id, shopId));

  const [updated] = await db.update(shopAccounts).set({
    totalWin: (account.totalWin || 0) - amount,
    redeemTotal: account.redeemTotal + amount,
  }).where(eq(shopAccounts.id, accountId)).returning();

  await db.insert(transactions).values({
    shopId,
    type: "redeem",
    amount: -amount,
    balanceBefore: shopBalanceBefore,
    balanceAfter: shopBalanceAfter,
    description: `Redeem of $${amount.toFixed(2)} from account ${account.accountNumber}`,
    fromLogin: account.accountNumber,
    toLogin: shopLogin,
  });

  return res.json(updated);
});

router.post("/accounts/:id/reverse", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const shopLogin = (req as any).shopLogin;
  const accountId = parseInt(req.params.id as string);

  const [account] = await db.select().from(shopAccounts)
    .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, shopId)));
  if (!account) return res.status(404).json({ error: "Account not found" });

  if (account.balance <= 0) {
    return res.status(400).json({ error: "No balance to reverse" });
  }

  const lastPurchase = await db.select().from(transactions)
    .where(and(
      eq(transactions.shopId, shopId),
      eq(transactions.toLogin, account.accountNumber),
      eq(transactions.type, "purchase"),
    ))
    .orderBy(desc(transactions.createdAt))
    .limit(1);

  if (lastPurchase.length === 0) {
    return res.status(400).json({ error: "No purchase found to reverse" });
  }

  const purchaseTime = lastPurchase[0].createdAt;

  const betsAfterPurchase = await db.select({ count: sql<number>`count(*)` })
    .from(spinsLogs)
    .where(and(
      eq(spinsLogs.accountLogin, account.accountNumber),
      eq(spinsLogs.event, "bet"),
      gte(spinsLogs.createdAt, purchaseTime),
    ));

  if (betsAfterPurchase[0] && Number(betsAfterPurchase[0].count) > 0) {
    return res.status(400).json({ error: "Cannot reverse — player has already played" });
  }

  const reverseAmount = account.balance;

  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
  if (!shop) return res.status(404).json({ error: "Shop not found" });

  const shopBalanceBefore = shop.balance;
  const shopBalanceAfter = shopBalanceBefore + reverseAmount;

  await db.update(shops).set({ balance: shopBalanceAfter }).where(eq(shops.id, shopId));

  const [updated] = await db.update(shopAccounts).set({
    balance: 0,
    purchaseTotal: Math.max(0, account.purchaseTotal - reverseAmount),
  }).where(eq(shopAccounts.id, accountId)).returning();

  await db.insert(transactions).values({
    shopId,
    type: "reverse",
    amount: reverseAmount,
    balanceBefore: shopBalanceBefore,
    balanceAfter: shopBalanceAfter,
    description: `Reverse of $${reverseAmount.toFixed(2)} from account ${account.accountNumber}`,
    fromLogin: account.accountNumber,
    toLogin: shopLogin,
  });

  return res.json(updated);
});

router.put("/accounts/:id/lock", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const accountId = parseInt(req.params.id as string);

  const [account] = await db.select().from(shopAccounts)
    .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, shopId)));
  if (!account) return res.status(404).json({ error: "Account not found" });

  const [updated] = await db.update(shopAccounts).set({
    locked: !account.locked,
  }).where(eq(shopAccounts.id, accountId)).returning();

  return res.json(updated);
});

router.put("/accounts/:id/close", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const accountId = parseInt(req.params.id as string);

  const [account] = await db.select().from(shopAccounts)
    .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, shopId)));
  if (!account) return res.status(404).json({ error: "Account not found" });

  const [updated] = await db.update(shopAccounts).set({
    closed: !account.closed,
  }).where(eq(shopAccounts.id, accountId)).returning();

  return res.json(updated);
});

router.put("/accounts/:id/password", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const accountId = parseInt(req.params.id as string);

  const [account] = await db.select().from(shopAccounts)
    .where(and(eq(shopAccounts.id, accountId), eq(shopAccounts.shopId, shopId)));
  if (!account) return res.status(404).json({ error: "Account not found" });

  return res.json({ success: true });
});

router.get("/transactions", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const from = req.query.from as string | undefined;
  const until = req.query.until as string | undefined;

  const conditions: any[] = [eq(transactions.shopId, shopId)];
  if (from) {
    conditions.push(gte(transactions.createdAt, new Date(from)));
  }
  if (until) {
    conditions.push(lte(transactions.createdAt, new Date(until)));
  }

  const result = await db.select().from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.createdAt))
    .limit(200);
  return res.json(result);
});

router.get("/jackpots", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const from = req.query.from as string | undefined;
  const until = req.query.until as string | undefined;

  const conditions: any[] = [eq(jackpotsHistory.shopId, shopId)];
  if (from) {
    conditions.push(gte(jackpotsHistory.createdAt, new Date(from)));
  }
  if (until) {
    conditions.push(lte(jackpotsHistory.createdAt, new Date(until)));
  }

  const result = await db.select().from(jackpotsHistory)
    .where(and(...conditions))
    .orderBy(desc(jackpotsHistory.createdAt));
  return res.json(result);
});

router.get("/cashiers", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const result = await db.select().from(cashiers).where(eq(cashiers.shopId, shopId)).orderBy(desc(cashiers.createdAt));
  return res.json(result.map(c => ({ ...c, password: undefined })));
});

router.post("/cashiers", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const shopLogin = (req as any).shopLogin;
  const { login, password, name, allowedIp } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: "Login and password are required" });
  }
  if (login.length > 50) {
    return res.status(400).json({ error: "Login must be at most 50 characters" });
  }
  if (/\s/.test(login)) {
    return res.status(400).json({ error: "Login cannot contain spaces" });
  }
  if (/_/.test(login)) {
    return res.status(400).json({ error: "Login cannot contain underscores" });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }
  if (!/[A-Z]/.test(password)) {
    return res.status(400).json({ error: "Password must contain at least 1 uppercase letter" });
  }
  const fullLogin = `${shopLogin}_${login}`;
  const existing = await db.select().from(cashiers).where(and(eq(cashiers.shopId, shopId), eq(cashiers.login, fullLogin)));
  if (existing.length > 0) {
    return res.status(400).json({ error: "Cashier with this login already exists" });
  }
  const hashedPassword = createHmac("sha256", TOKEN_SECRET).update(password).digest("hex");
  const [created] = await db.insert(cashiers).values({
    shopId,
    login: fullLogin,
    password: hashedPassword,
    name: name || null,
    allowedIp: allowedIp || null,
  }).returning();
  return res.json({ ...created, password: undefined });
});

router.put("/cashiers/:id", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const cashierId = parseInt(req.params.id as string);
  const { password, name, allowedIp } = req.body;
  const [existing] = await db.select().from(cashiers).where(and(eq(cashiers.id, cashierId), eq(cashiers.shopId, shopId)));
  if (!existing) {
    return res.status(404).json({ error: "Cashier not found" });
  }
  const updates: any = {};
  if (name !== undefined) updates.name = name || null;
  if (allowedIp !== undefined) updates.allowedIp = allowedIp || null;
  if (password) {
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    if (!/[A-Z]/.test(password)) {
      return res.status(400).json({ error: "Password must contain at least 1 uppercase letter" });
    }
    updates.password = createHmac("sha256", TOKEN_SECRET).update(password).digest("hex");
  }
  if (Object.keys(updates).length === 0) {
    return res.json({ ...existing, password: undefined });
  }
  const [updated] = await db.update(cashiers).set(updates).where(eq(cashiers.id, cashierId)).returning();
  return res.json({ ...updated, password: undefined });
});

router.delete("/cashiers/:id", requireShopAuth, async (req: Request, res: Response) => {
  const shopId = (req as any).shopId;
  const cashierId = parseInt(req.params.id as string);
  const [existing] = await db.select().from(cashiers).where(and(eq(cashiers.id, cashierId), eq(cashiers.shopId, shopId)));
  if (!existing) {
    return res.status(404).json({ error: "Cashier not found" });
  }
  await db.delete(cashiers).where(eq(cashiers.id, cashierId));
  return res.json({ ok: true });
});

export default router;
