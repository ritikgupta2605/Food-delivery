import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { preview } from "vite";
const port = Number(process.env.DEMO_PORT || 3000);
const apiPort = Number(process.env.DEMO_API_PORT || 5000);
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const password = randomBytes(12).toString("hex");
Object.assign(process.env, {
  MONGO_URI: db.getUri(),
  JWT_SECRET: randomBytes(32).toString("hex"),
  ADMIN_EMAIL: "admin@example.org",
  ADMIN_PASSWORD: password,
  CLIENT_URL: "http://localhost:" + port,
  NODE_ENV: "test",
  DEMO_PAYMENTS: "true",
  RESEND_API_KEY: "",
  BREVO_API_KEY: "", REQUIRE_EMAIL_OTP: "false", SMTP_URL: "",
  CLOUDINARY_URL: "",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
});
await import("./seed.js");
await mongoose.connect(process.env.MONGO_URI);
const app = (await import("./app.js")).default;
const api = app.listen(apiPort, "127.0.0.1");
const web = await preview({
  root: "..",
  build: { outDir: process.env.DEMO_DIST || "dist" },
  preview: { host: "localhost", port, strictPort: true },
});
console.log(
  "Temporary demo at http://localhost:" +
    port +
    " · admin@example.org · password",
  password,
);
process.on("SIGINT", async () => {
  web.httpServer.close();
  api.close();
  await mongoose.disconnect();
  await db.stop();
  process.exit();
});
