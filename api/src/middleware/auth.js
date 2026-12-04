import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1]; // "Bearer <token>"
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const { sub } = jwt.verify(token, env.accessSecret);
    req.user = { id: sub }; // user id ONLY from the verified token
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
