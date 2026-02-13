import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import posRoutes from "./posRoutes";
import shopRoutes from "./shopRoutes";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use("/api/pos", posRoutes);
  app.use("/api/shop", shopRoutes);

  return httpServer;
}
