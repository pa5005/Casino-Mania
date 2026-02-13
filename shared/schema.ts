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

export const posAdmins = pgTable("pos_admins", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shops = pgTable("shops", {
  id: serial("id").primaryKey(),
  login: varchar("login", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  type: varchar("type", { length: 50 }).notNull().default("Shop"),
  balance: doublePrecision("balance").notNull().default(0),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const spinsLogs = pgTable("spins_logs", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id"),
  game: varchar("game", { length: 100 }).notNull(),
  betAmount: doublePrecision("bet_amount").notNull(),
  winAmount: doublePrecision("win_amount").notNull(),
  multiplier: doublePrecision("multiplier"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const jackpotsHistory = pgTable("jackpots_history", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id"),
  jackpotType: varchar("jackpot_type", { length: 50 }).notNull(),
  amount: doublePrecision("amount").notNull(),
  game: varchar("game", { length: 100 }),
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
