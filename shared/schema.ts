import { pgTable, text, serial, integer, boolean, timestamp, doublePrecision, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const masterAdmins = pgTable("master_admins", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const posAdmins = pgTable("pos_admins", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  balance: doublePrecision("balance").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shops = pgTable("shops", {
  id: serial("id").primaryKey(),
  login: varchar("login", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  type: varchar("type", { length: 50 }).notNull().default("Shop"),
  mode: varchar("mode", { length: 50 }).notNull().default("Sweepstakes"),
  allowedIp: text("allowed_ip"),
  status: varchar("status", { length: 20 }).notNull().default("Enabled"),
  balance: doublePrecision("balance").notNull().default(0),
  language: varchar("language", { length: 50 }).notNull().default("English"),
  timezone: varchar("timezone", { length: 100 }).notNull().default("(GMT -8:00) Pacific Time (US & Canada)"),
  country: varchar("country", { length: 100 }),
  city: varchar("city", { length: 100 }),
  contactName: varchar("contact_name", { length: 100 }),
  email: varchar("email", { length: 200 }),
  phone: varchar("phone", { length: 50 }),
  finance: doublePrecision("finance").notNull().default(0),
  cashbackStatus: varchar("cashback_status", { length: 20 }).notNull().default("Enabled"),
  bouncebackStatus: varchar("bounceback_status", { length: 20 }).notNull().default("Enabled"),
  bouncebackLimit: integer("bounceback_limit").notNull().default(1),
  bouncebackTier1: doublePrecision("bounceback_tier1").notNull().default(2),
  bouncebackTier1Unit: varchar("bounceback_tier1_unit", { length: 10 }).notNull().default("USD"),
  bouncebackTier2: doublePrecision("bounceback_tier2").notNull().default(5),
  bouncebackTier2Unit: varchar("bounceback_tier2_unit", { length: 10 }).notNull().default("USD"),
  bouncebackTier3: doublePrecision("bounceback_tier3").notNull().default(10),
  bouncebackTier3Unit: varchar("bounceback_tier3_unit", { length: 10 }).notNull().default("USD"),
  bouncebackTier4: doublePrecision("bounceback_tier4").notNull().default(15),
  bouncebackTier4Unit: varchar("bounceback_tier4_unit", { length: 10 }).notNull().default("USD"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastLogin: timestamp("last_login"),
  createdBy: integer("created_by"),
  active: boolean("active").notNull().default(true),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  amount: doublePrecision("amount").notNull(),
  balanceBefore: doublePrecision("balance_before").notNull(),
  balanceAfter: doublePrecision("balance_after").notNull(),
  description: text("description"),
  fromLogin: varchar("from_login", { length: 100 }),
  toLogin: varchar("to_login", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const spinsLogs = pgTable("spins_logs", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id"),
  accountLogin: varchar("account_login", { length: 100 }),
  game: varchar("game", { length: 100 }).notNull(),
  betAmount: doublePrecision("bet_amount").notNull(),
  lines: integer("lines"),
  event: varchar("event", { length: 50 }),
  winAmount: doublePrecision("win_amount").notNull(),
  multiplier: doublePrecision("multiplier"),
  balanceAfter: doublePrecision("balance_after"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const jackpotsHistory = pgTable("jackpots_history", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id"),
  shopLogin: varchar("shop_login", { length: 100 }),
  accountNumber: varchar("account_number", { length: 100 }),
  jackpotType: varchar("jackpot_type", { length: 50 }).notNull(),
  amount: doublePrecision("amount").notNull(),
  type: varchar("type", { length: 50 }),
  game: varchar("game", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shopAccounts = pgTable("shop_accounts", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id").notNull(),
  platform: varchar("platform", { length: 50 }).notNull().default("River"),
  accountNumber: varchar("account_number", { length: 100 }).notNull(),
  username: varchar("username", { length: 200 }),
  balance: doublePrecision("balance").notNull().default(0),
  purchaseTotal: doublePrecision("purchase_total").notNull().default(0),
  redeemTotal: doublePrecision("redeem_total").notNull().default(0),
  totalWin: doublePrecision("total_win").notNull().default(0),
  state: varchar("state", { length: 20 }).notNull().default("Offline"),
  locked: boolean("locked").notNull().default(false),
  closed: boolean("closed").notNull().default(false),
  bounceback: boolean("bounceback").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cashiers = pgTable("cashiers", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id").notNull(),
  login: varchar("login", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  name: varchar("name", { length: 200 }),
  allowedIp: text("allowed_ip"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertShopSchema = createInsertSchema(shops).pick({
  login: true,
  password: true,
  type: true,
});

export type InsertShop = z.infer<typeof insertShopSchema>;
export type Shop = typeof shops.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type SpinLog = typeof spinsLogs.$inferSelect;
export type JackpotHistory = typeof jackpotsHistory.$inferSelect;
export type ShopAccount = typeof shopAccounts.$inferSelect;
export type Cashier = typeof cashiers.$inferSelect;
