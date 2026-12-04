import "dotenv/config"; // loads api/.env into process.env

const required = [
  "MONGO_URI",
  "REDIS_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "BASE_URL",
];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing env ${key}`); // fail fast
}

export const env = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGO_URI,
  redisUrl: process.env.REDIS_URL,
  accessSecret: process.env.JWT_ACCESS_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  baseUrl: process.env.BASE_URL,
  corsOrigin: process.env.CORS_ORIGIN,
};
