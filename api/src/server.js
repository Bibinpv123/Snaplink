import mongoose from "mongoose";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { connectDb } from "./config/db.js";
import { redis } from "./config/redis.js";
import "./models/user.model.js";
import "./models/link.model.js";
import "./models/click.model.js";

await connectDb(env.mongoUri);
const server = app.listen(env.port, () => console.log(`API on :${env.port}`));

const shutdown = () => {
  console.log("Shutting down...");
  server.close(async () => {
    // 1. stop new requests, 2. finish in-flight ones
    await mongoose.disconnect(); // 3. close connections
    await redis.quit();
    console.log("Clean shutdown");
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref(); // 4. force exit after 10 s
};
process.on("SIGTERM", shutdown); // signal from Docker / AWS
process.on("SIGINT", shutdown); // Ctrl+C in your terminal
