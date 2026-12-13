import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { check, env } from "../config.js";
export async function auth(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(
      req.get("Authorization")?.split(" ")[1],
      env.JWT_SECRET,
      { algorithms: ["HS256"] },
    );
  } catch {
    check(false, "Please sign in again", 401);
  }
  req.user = await User.findById(payload.sub);
  check(req.user && !req.user.blocked, "Account unavailable", 401);
  next();
}
export function admin(req, res, next) {
  check(req.user.admin, "Admin only", 403);
  next();
}
