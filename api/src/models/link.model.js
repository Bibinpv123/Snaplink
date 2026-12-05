import { Schema, model } from "mongoose";

const linkSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // unique index: redirect lookup
    longUrl: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

linkSchema.index({ userId: 1, _id: -1 }); // "my links, newest first" (_id starts with a timestamp)
linkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL: delete AT expiresAt

export const Link = model("Link", linkSchema);
