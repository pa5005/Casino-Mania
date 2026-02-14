import { Router, Request, Response } from "express";
import { db } from "./db";
import { shopAccounts, spinsLogs } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

const router = Router();

router.post("/login", async (req: Request, res: Response) => {
  const { accountNumber } = req.body;
  if (!accountNumber) {
    return res.status(400).json({ error: "Account number required" });
  }

  const [account] = await db.select().from(shopAccounts)
    .where(eq(shopAccounts.accountNumber, accountNumber));

  if (!account) {
    return res.status(401).json({ error: "Invalid PIN" });
  }

  if (account.locked) {
    return res.status(403).json({ error: "Account is locked" });
  }

  if (account.closed) {
    return res.status(403).json({ error: "Account is closed" });
  }

  return res.json({
    id: account.id,
    accountNumber: account.accountNumber,
    balance: account.balance,
    totalWin: account.totalWin,
    username: account.username,
  });
});

router.get("/me", async (req: Request, res: Response) => {
  const accountNumber = req.query.accountNumber as string;
  if (!accountNumber) {
    return res.status(400).json({ error: "Account number required" });
  }

  const [account] = await db.select().from(shopAccounts)
    .where(eq(shopAccounts.accountNumber, accountNumber));

  if (!account) {
    return res.status(401).json({ error: "Invalid PIN" });
  }

  if (account.locked) {
    return res.status(403).json({ error: "Account is locked" });
  }

  if (account.closed) {
    return res.status(403).json({ error: "Account is closed" });
  }

  return res.json({
    id: account.id,
    accountNumber: account.accountNumber,
    balance: account.balance,
    totalWin: account.totalWin,
    username: account.username,
  });
});

router.get("/balance", async (req: Request, res: Response) => {
  const accountNumber = req.query.accountNumber as string;
  if (!accountNumber) {
    return res.status(400).json({ error: "Account number required" });
  }

  const [account] = await db.select().from(shopAccounts)
    .where(eq(shopAccounts.accountNumber, accountNumber));

  if (!account) {
    return res.status(401).json({ error: "Invalid PIN" });
  }

  return res.json({ balance: account.balance });
});

router.post("/update-balance", async (req: Request, res: Response) => {
  try {
    const { accountNumber, amount, game, type } = req.body;

    if (!accountNumber || typeof accountNumber !== "string") {
      return res.status(400).json({ error: "Account number required" });
    }
    if (typeof amount !== "number" || amount <= 0 || !isFinite(amount)) {
      return res.status(400).json({ error: "Amount must be a positive number" });
    }
    if (!game || typeof game !== "string") {
      return res.status(400).json({ error: "Game name required" });
    }
    if (type !== "bet" && type !== "win") {
      return res.status(400).json({ error: "Type must be 'bet' or 'win'" });
    }

    const [account] = await db.select().from(shopAccounts)
      .where(eq(shopAccounts.accountNumber, accountNumber));

    if (!account) {
      return res.status(404).json({ error: "Account not found" });
    }

    if (account.locked) {
      return res.status(403).json({ error: "Account is locked" });
    }

    if (account.closed) {
      return res.status(403).json({ error: "Account is closed" });
    }

    const currentBalance = account.balance;

    if (type === "bet") {
      if (currentBalance < amount) {
        return res.status(400).json({ error: "Insufficient balance" });
      }
      const newBalance = Math.round((currentBalance - amount) * 100) / 100;

      await db.update(shopAccounts)
        .set({ balance: newBalance })
        .where(eq(shopAccounts.accountNumber, accountNumber));

      await db.insert(spinsLogs).values({
        shopId: account.shopId,
        accountLogin: accountNumber,
        game,
        betAmount: amount,
        winAmount: 0,
        balanceAfter: newBalance,
        event: "bet",
      });

      return res.json({ balance: newBalance });
    }

    const newTotalWin = Math.round(((account.totalWin || 0) + amount) * 100) / 100;

    await db.update(shopAccounts)
      .set({ totalWin: newTotalWin })
      .where(eq(shopAccounts.accountNumber, accountNumber));

    await db.insert(spinsLogs).values({
      shopId: account.shopId,
      accountLogin: accountNumber,
      game,
      betAmount: 0,
      winAmount: amount,
      balanceAfter: currentBalance,
      event: "win",
    });

    return res.json({ balance: currentBalance, totalWin: newTotalWin });
  } catch (err) {
    console.error("update-balance error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
