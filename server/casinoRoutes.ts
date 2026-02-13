import { Router, Request, Response } from "express";
import { db } from "./db";
import { shopAccounts } from "@shared/schema";
import { eq } from "drizzle-orm";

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

export default router;
