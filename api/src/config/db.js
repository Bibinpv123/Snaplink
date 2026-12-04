import mongoose from "mongoose";

export const connectDb = (uri) =>
  mongoose.connect(uri, { maxPoolSize: 20, serverSelectionTimeoutMS: 5000 }); // pool of 20; give up after 5 s
