import { customAlphabet } from "nanoid";
import { Link } from "../models/link.model.js";
import { redis } from "../config/redis.js";

const genCode = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  7,
); // base62, 7 chars
const DAY = 86400; // seconds
const badRequest = (msg) => Object.assign(new Error(msg), { status: 400 });

function assertSafeUrl(raw) {
  let url;
  try {
    url = new URL(raw); // throws on "not a url"
  } catch {
    throw badRequest("Invalid URL");
  }
  if (!["http:", "https:"].includes(url.protocol))
    throw badRequest("Only http/https URLs"); // blocks javascript: links
  return url.toString();
}

export async function createLink({ longUrl, alias, expiresAt, userId }) {
  const safeUrl = assertSafeUrl(longUrl);
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = alias || genCode();
    try {
      const link = await Link.create({
        code,
        longUrl: safeUrl,
        userId,
        expiresAt,
      });
      await redis.del(`link:${code}`).catch(() => {}); // clear a cached "not found"
      return link;
    } catch (err) {
      if (err.code !== 11000) throw err; // 11000 = duplicate key (unique index)
      if (alias) throw Object.assign(new Error("Alias taken"), { status: 409 });
    } // random code collided -> loop and try a new one
  }
  throw new Error("Could not generate a unique code");
}

export async function resolveCode(code) {
  const key = `link:${code}`;
  const cached = await redis.get(key).catch(() => null); // Redis down? use the DB
  if (cached === "__nf__") return null; // negative cache
  if (cached) return cached; // cache HIT

  const link = await Link.findOne(
    { code },
    { longUrl: 1, expiresAt: 1 },
  ).lean();
  if (!link || (link.expiresAt && link.expiresAt < new Date())) {
    await redis.set(key, "__nf__", "EX", 60).catch(() => {}); // remember "not found" 60 s
    return null;
  }
  const ttl = link.expiresAt // never cache longer than the link lives
    ? Math.max(
        1,
        Math.min(DAY, Math.floor((link.expiresAt - Date.now()) / 1000)),
      )
    : DAY;
  await redis.set(key, link.longUrl, "EX", ttl).catch(() => {});
  return link.longUrl;
}
