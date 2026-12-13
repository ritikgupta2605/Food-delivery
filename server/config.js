import "dotenv/config";
import mongoose from "mongoose";
export const env = process.env;
export function check(ok, message = "Invalid request", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { http: status });
}
export async function connect() {
  check(
    env.JWT_SECRET?.length >= 32 && env.MONGO_URI,
    "Set MONGO_URI and a JWT_SECRET of at least 32 characters",
  );
  await mongoose.connect(env.MONGO_URI);
}
