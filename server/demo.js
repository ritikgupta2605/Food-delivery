import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { preview } from "vite";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const password = randomBytes(12).toString("hex");
Object.assign(process.env, {
  MONGO_URI: db.getUri(),
  JWT_SECRET: randomBytes(32).toString("hex"),
  ADMIN_EMAIL: "admin@example.org",
  ADMIN_PASSWORD: password,
  CLIENT_URL: "http://localhost:3000",
  RESEND_API_KEY: "",
  SMTP_URL: "",
  CLOUDINARY_URL: "",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
});
await import("./seed.js");
await mongoose.connect(process.env.MONGO_URI);
const app = (await import("./app.js")).default;
const api = app.listen(5000, "127.0.0.1");
const web = await preview({
  root: "..",
  preview: { host: "localhost", port: 3000, strictPort: true },
});
console.log(
  "Temporary demo at http://localhost:3000 · admin@example.org · password",
  password,
);
process.on("SIGINT", async () => {
  web.httpServer.close();
  api.close();
  await mongoose.disconnect();
  await db.stop();
  process.exit();
});
