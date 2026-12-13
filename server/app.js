import { webhook } from "./controllers/orders.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { env } from "./config.js";
import routes from "./routes.js";
import mongoose from "mongoose";
const app = express();
export default app;
if (env.RENDER) app.set("trust proxy", 1);
app.use(helmet());
app.post(
  "/api/webhooks/razorpay",
  express.raw({ type: "application/json" }),
  webhook,
);
app.use(
  cors({ origin: env.CLIENT_URL || "http://localhost:3000" }),
  express.json({ limit: "32kb" }),
);
app.get("/health", (_, res) =>
  res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503),
);
app.use(
  "/api",
  rateLimit({ windowMs: 60000, limit: 200 }),
  (req, res, next) => {
    req.body ??= {};
    next();
  },
  routes,
);
app.use((err, req, res, next) => {
  if (err.issues) return res.status(400).json({ error: err.issues[0].message });
  if (err.code === 11000 || err.name === "VersionError")
    return res
      .status(409)
      .json({
        error: "Duplicate entry or concurrent change. Refresh and try again.",
      });
  if (!err.http) console.error(err.name, req.path);
  res
    .status(err.http || err.status || 500)
    .json({ error: err.http ? err.message : "Request failed. Please retry." });
});
