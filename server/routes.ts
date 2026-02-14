import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import posRoutes from "./posRoutes";
import shopRoutes from "./shopRoutes";
import casinoRoutes from "./casinoRoutes";
import masterRoutes from "./masterRoutes";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use("/api/pos", posRoutes);
  app.use("/api/shop", shopRoutes);
  app.use("/api/casino", casinoRoutes);
  app.use("/api/master", masterRoutes);

  return httpServer;
}
