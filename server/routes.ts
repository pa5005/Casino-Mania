import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import posRoutes from "./posRoutes";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use("/api/pos", posRoutes);

  return httpServer;
}
