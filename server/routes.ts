import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { startRound, handleTap, cashOut, checkRateLimit } from "./reactor-engine";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.post("/api/reactor/start", (req, res) => {
    try {
      const { bet } = req.body;
      if (typeof bet !== "number" || isNaN(bet)) {
        return res.status(400).json({ message: "Invalid bet value" });
      }
      const result = startRound(bet);
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ message: err.message });
    }
  });

  app.post("/api/reactor/tap", (req, res) => {
    try {
      const { roundId, clientAngle } = req.body;
      if (!roundId || typeof roundId !== "string") {
        return res.status(400).json({ message: "Invalid roundId" });
      }

      const sessionId = req.ip || "unknown";
      if (!checkRateLimit(sessionId)) {
        return res.status(429).json({ message: "Rate limit exceeded" });
      }

      const result = handleTap(roundId, clientAngle);
      return res.json(result);
    } catch (err: any) {
      if (err.message === "Round not found") {
        return res.status(404).json({ message: err.message });
      }
      return res.status(400).json({ message: err.message });
    }
  });

  app.post("/api/reactor/cashout", (req, res) => {
    try {
      const { roundId } = req.body;
      if (!roundId || typeof roundId !== "string") {
        return res.status(400).json({ message: "Invalid roundId" });
      }
      const result = cashOut(roundId);
      return res.json(result);
    } catch (err: any) {
      if (err.message === "Round not found") {
        return res.status(404).json({ message: err.message });
      }
      return res.status(400).json({ message: err.message });
    }
  });

  return httpServer;
}
