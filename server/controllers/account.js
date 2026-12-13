import { requestCode, verifyCode } from "./verification.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User, Food } from "../models/index.js";
import { check, env } from "../config.js";
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export const name = z.string().trim().min(2).max(70);
export const password = z
  .string()
  .min(8)
  .refine((v) => Buffer.byteLength(v) <= 72);
export async function sign(req, res) {
  const email = z.email().max(254).parse(req.body.email).toLowerCase();
  const pass = password.parse(req.body.password);
  let user;
  if (req.path === "/register") {
    const fullName = name.parse(req.body.name);
    const verify = env.REQUIRE_EMAIL_OTP === "true" || env.BREVO_API_KEY || env.RESEND_API_KEY || env.SMTP_URL;
    if (verify) {
      if (req.body.otp === undefined) {
        await requestCode(email);
        return res.status(202).json({ verificationRequired: true });
      }
      await verifyCode(email, req.body.otp);
    }
    user = await User.create({
      name: fullName,
      emailVerifiedAt: verify ? new Date() : undefined,
      email,
      hash: await bcrypt.hash(pass, 12),
    });
  } else {
    user = await User.findOne({ email }).select("+hash");
    check(
      user && !user.blocked && (await bcrypt.compare(pass, user.hash)),
      "Invalid email or password",
      401,
    );
  }
  res.json({
    token: jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: "8h" }),
  });
}
export async function update(req, res) {
  const u = req.user,
    b = req.body;
  switch (req.params.action) {
    case "profile":
      u.name = name.parse(b.name);
      break;
    case "address": {
      const a = z
        .object({
          line: z.string().trim().min(4).max(220),
          city: name,
          pin: z.string().regex(/^[1-9]\d{5}$/),
          phone: z.string().regex(/^[6-9]\d{9}$/),
        })
        .parse(b);
      if (b.id) {
        const old = u.addresses.id(id.parse(b.id));
        check(old);
        old.set(a);
      } else {
        check(u.addresses.length < 15, "Address limit reached");
        u.addresses.push(a);
      }
      break;
    }
    case "remove":
      u.addresses.pull(id.parse(b.id));
      break;
    case "cart": {
      const food = id.parse(b.food),
        qty = z.int().min(0).max(30).parse(b.qty);
      u.cart = u.cart.filter((x) => x.food !== food);
      if (qty) {
        check(await Food.exists({ _id: food }), "Item unavailable");
        check(u.cart.length < 60);
        u.cart.push({ food, qty });
      }
      break;
    }
    case "wishlist": {
      const food = id.parse(b.food);
      if (u.wishlist.includes(food)) u.wishlist.pull(food);
      else {
        check(await Food.exists({ _id: food }));
        u.wishlist.push(food);
      }
      break;
    }
    default:
      check(false);
  }
  await u.save();
  res.json(u);
}
