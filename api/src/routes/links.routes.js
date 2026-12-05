import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { Link } from "../models/link.model.js";
import { Click } from "../models/click.model.js";
import { createLink } from "../services/link.service.js";
import { redis } from "../config/redis.js";
import { env } from "../config/env.js";

const r = Router();
r.use(requireAuth); // every route below needs a logged-in user

const NewLink = z.object({
  longUrl: z.string().max(2048),
  alias: z
    .string()
    .regex(/^[0-9a-zA-Z_-]{3,30}$/)
    .refine((a) => !["api", "health"].includes(a), "Reserved word")
    .optional(),
  expiresAt: z.coerce
    .date()
    .refine((d) => d > new Date(), "Must be in the future")
    .optional(),
});

r.post("/", async (req, res) => {
  const body = NewLink.parse(req.body);
  const link = await createLink({ ...body, userId: req.user.id }); // owner from the token
  res
    .status(201)
    .json({ code: link.code, shortUrl: `${env.baseUrl}/${link.code}` });
});

r.get("/", async (req, res) => {
  // cursor pagination
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const { cursor } = req.query;
  if (cursor && !mongoose.isValidObjectId(cursor))
    return res.status(400).json({ error: "Bad cursor" });
  const filter = {
    userId: req.user.id,
    ...(cursor && { _id: { $lt: cursor } }),
  };
  const items = await Link.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();
  const hasMore = items.length > limit; // fetched 1 extra just to know this
  res.json({
    items: items.slice(0, limit),
    nextCursor: hasMore ? items[limit - 1]._id : null,
  });
});

r.get("/:code/stats", async (req, res) => {
  const link = await Link.findOne({
    code: req.params.code,
    userId: req.user.id,
  }).lean();
  if (!link) return res.status(404).json({ error: "Not found" }); // not yours = not found
  const days = await Click.aggregate([
    { $match: { code: link.code } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$ts" } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  res.json({ total, days: days.map((d) => ({ day: d._id, count: d.count })) });
});

r.delete("/:code", async (req, res) => {
  const { code } = req.params;
  const result = await Link.deleteOne({ code, userId: req.user.id }); // userId = ownership check
  if (result.deletedCount === 0) return res.status(404).json({ error: "Not found" }); // missing OR not yours
  await redis.del(`link:${code}`).catch(() => {}); // else Redis keeps redirecting for up to 24 h
  res.status(204).end();
});

export default r;
