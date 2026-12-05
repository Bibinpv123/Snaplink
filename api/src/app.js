// No listen() here, so tests can import the app without starting a server
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { redis } from "./config/redis.js";
import { ZodError } from "zod";
import authRoutes from "./routes/auth.routes.js";
import linkRoutes from "./routes/links.routes.js";
import redirectRoutes from "./routes/redirect.routes.js";

export const app = express();
app.set("trust proxy", 1); // behind a load balancer, read the real user's IP
app.use(helmet(), cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: "10kb" }), cookieParser(), pinoHttp());

app.get("/health", async (req, res) => {
  const db = mongoose.connection.readyState === 1; // 1 = connected
  const cache = await redis
    .ping()
    .then(() => true)
    .catch(() => false);
  res.status(db ? 200 : 503).json({ db, cache }); // Redis down = degraded, not dead
});
app.use("/api/auth", authRoutes);
app.use("/api/links", linkRoutes);
app.use("/", redirectRoutes); // keep LAST: /:code matches any single path

app.use((err, req, res, next) => {
  if (err instanceof ZodError)
    // bad input = user's fault, not ours
    return res.status(400).json({
      error: "Invalid input",
      details: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    });
  req.log.error(err);
  res
    .status(err.status || 500)
    .json({ error: err.status ? err.message : "Internal error" });
});
