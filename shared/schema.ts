import { pgTable, text, serial, integer, boolean, real, timestamp } from "drizzle-orm/pg-core";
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

export const reactorRounds = pgTable("reactor_rounds", {
  id: serial("id").primaryKey(),
  roundId: text("round_id").notNull().unique(),
  bet: real("bet").notNull(),
  stage: integer("stage").notNull().default(0),
  cumulativeMultiplier: real("cumulative_multiplier").notNull().default(1),
  state: text("state").notNull().default("active"),
  payout: real("payout").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReactorRoundSchema = createInsertSchema(reactorRounds).pick({
  roundId: true,
  bet: true,
  stage: true,
  cumulativeMultiplier: true,
  state: true,
  payout: true,
});

export type InsertReactorRound = z.infer<typeof insertReactorRoundSchema>;
export type ReactorRound = typeof reactorRounds.$inferSelect;
