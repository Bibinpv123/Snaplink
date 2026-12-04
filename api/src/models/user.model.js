import { Schema, model } from "mongoose";

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    refreshTokenHash: { type: String }, // lets logout cancel the refresh token (Day 9)
  },
  { timestamps: true },
);

export const User = model("User", userSchema);
