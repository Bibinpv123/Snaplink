import Redis from "ioredis";
import { env } from "./env.js";

export const redis = new Redis(env.redisUrl, { maxRetriesPerRequest: 1 }); // fail fast: don't hang if Redis is down
