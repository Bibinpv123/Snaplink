import { Schema, model } from "mongoose";

const clickSchema = new Schema({
  code: String,
  ts: { type: Date, default: Date.now },
  country: String,
  browser: String,
  referrer: String,
});

clickSchema.index({ ts: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // keep 90 days

export const Click = model("Click", clickSchema);
