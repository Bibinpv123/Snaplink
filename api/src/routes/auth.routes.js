import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { z } from "zod";
import { User } from "../models/user.model.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";

const r = Router();
const Creds = z.object({ email: z.email(), password: z.string().min(8) });
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

r.post("/register", async (req, res) => {
  const { email, password } = Creds.parse(req.body); // throws ZodError -> 400
  const passwordHash = await bcrypt.hash(password, 12); // cost 12 ≈ 250 ms
  try {
    await User.create({ email, passwordHash });
  } catch (err) {
    if (err.code === 11000)
      return res.status(409).json({ error: "Email already registered" });
    throw err;
  }
  res.status(201).json({ ok: true });
});

r.post("/login", async (req, res) => {
  const { email, password } = Creds.parse(req.body);
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ error: "Wrong email or password" }); // never say which
  const accessToken = jwt.sign({ sub: user.id }, env.accessSecret, {
    expiresIn: "15m",
  });
  const refreshToken = jwt.sign({ sub: user.id }, env.refreshSecret, {
    expiresIn: "7d",
  });
  user.refreshTokenHash = sha(refreshToken); // lets logout revoke it
  await user.save();
  res.cookie("rt", refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ accessToken });
});

r.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id, { email: 1 });
  res.json({ id: req.user.id, email: user?.email });
});

r.post("/refresh", async (req, res) => {
  const token = req.cookies.rt; // httpOnly cookie, sent only to /api/auth
  if (!token) return res.status(401).json({ error: "No refresh token" });
  let sub;
  try {
    ({ sub } = jwt.verify(token, env.refreshSecret)); // signature + expiry check
  } catch {
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  }
  const user = await User.findById(sub);
  if (!user || user.refreshTokenHash !== sha(token)) // revoked by logout?
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  const accessToken = jwt.sign({ sub: user.id }, env.accessSecret, {
    expiresIn: "15m",
  });
  res.json({ accessToken });
});

r.post("/logout", async (req, res) => {
  const token = req.cookies.rt;
  if (token)
    await User.updateOne(
      { refreshTokenHash: sha(token) },
      { $unset: { refreshTokenHash: 1 } }, // refresh token can no longer be used
    );
  res.clearCookie("rt", { path: "/api/auth" }); // path must match the one in res.cookie
  res.status(204).end();
});

export default r;
