import crypto from "node:crypto";
import mongoose from "mongoose";
import mail from "nodemailer";
import { z } from "zod";
import { Food, Order, User } from "../models/index.js";
import { check, env } from "../config.js";
import { id } from "./account.js";
async function quote(u, code = "") {
  const coupon = z.string().trim().toUpperCase().max(20).parse(code);
  check(!coupon || coupon === "TASTY10", "Unknown coupon");
  const foods = await Food.find({ _id: { $in: u.cart.map((x) => x.food) } });
  const lines = u.cart.map(({ food, qty }) => {
    const f = foods.find((x) => x.id === food);
    return {
      food,
      qty,
      title: f?.title || "Unavailable",
      price: f?.price || 0,
      image: f?.image,
    };
  });
  const subtotal = lines.reduce((a, x) => a + x.qty * x.price, 0);
  const delivery = subtotal && subtotal < 50000 ? 4000 : 0;
  const discount = coupon ? Math.round(subtotal / 10) : 0;
  const tax = Math.round((subtotal - discount) * 0.05);
  return {
    lines,
    subtotal,
    delivery,
    tax,
    discount,
    coupon,
    total: subtotal + delivery + tax - discount,
    version: u.__v,
  };
}
function demoEnabled() {
  return (
    env.DEMO_PAYMENTS === "true" &&
    (env.PORTFOLIO_MODE === "true" ||
      (env.NODE_ENV !== "production" && !env.RENDER))
  );
}
export async function preview(req, res) {
  res.json({
    ...(await quote(req.user, req.query.coupon)),
    demo: demoEnabled(),
    portfolio: env.PORTFOLIO_MODE === "true",
    online: Boolean(
      env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") && env.RAZORPAY_KEY_SECRET,
    ),
  });
}
async function gateway(path, data) {
  const key = env.RAZORPAY_KEY_ID,
    secret = env.RAZORPAY_KEY_SECRET;
  check(
    key?.startsWith("rzp_test_") && secret,
    "Razorpay test keys are missing",
    503,
  );
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
  });
  check(
    r.ok,
    "Payment service unavailable. Check order history before retrying.",
    502,
  );
  return r.json();
}
async function notify(o) {
  const message = {
    from: env.MAIL_FROM,
    to: o.email,
    subject: "Tasty Burger order " + o.id,
    text:
      "Order confirmed\n" +
      o.lines.map((x) => x.qty + " × " + x.title).join("\n") +
      "\nINR " +
      (o.total / 100).toFixed(2) +
      " · " +
      o.method,
  };
  if (env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    });
    if (!r.ok) throw Error();
  } else if (env.SMTP_URL)
    await mail.createTransport(env.SMTP_URL).sendMail(message);
}
function confirm(o) {
  notify(o).catch(() => console.error("Confirmation email failed", o.id));
}
export async function checkout(req, res) {
  const u = req.user,
    b = req.body;
  const address = u.addresses.id(id.parse(b.address));
  check(address, "Select a saved address");
  const method = z.enum(["COD", "Razorpay", "Demo"]).parse(b.method);
  const bill = await quote(u, b.coupon);
  check(
    bill.lines.length &&
      bill.lines.every((x) => x.price) &&
      bill.total === b.total &&
      bill.version === b.version,
    "Your cart changed. Refresh and review the total.",
    409,
  );
  const o = new Order({
    ...bill,
    owner: u.id,
    email: u.email,
    address: address.toObject(),
    method,
    cartVersion: u.__v + 1,
    status: "Placed",
    payment: "Due",
  });
  if (method === "Demo") {
    check(demoEnabled(), "Demo payments disabled", 403);
    const outcome = z
      .enum(["Successful", "Declined", "Cancelled"])
      .parse(b.demoOutcome);
    o.payment = outcome;
    o.status = outcome === "Successful" ? "Placed" : "Cancelled";
    o.paymentId = "demo_" + crypto.randomUUID();
  }
  if (method === "Razorpay") {
    const remote = await gateway("orders", {
      amount: o.total,
      currency: "INR",
      receipt: o.id,
    });
    o.gateway = remote.id;
    o.status = "Awaiting payment";
    o.payment = "Pending";
  }
  await mongoose.connection.transaction(async (session) => {
    const result = await User.updateOne(
      { _id: u.id, __v: u.__v },
      {
        $inc: { __v: 1 },
        ...(o.status === "Placed" ? { $set: { cart: [] } } : {}),
      },
      { session },
    );
    check(result.modifiedCount, "Checkout already submitted", 409);
    await o.save({ session });
  });
  if (method === "COD") confirm(o);
  res.json({ order: o, key: env.RAZORPAY_KEY_ID });
}
export async function payment(req, res) {
  const o = await Order.findOne({
    _id: id.parse(req.params.id),
    owner: req.user.id,
    method: "Razorpay",
  });
  check(o, "Order missing", 404);
  if (o.payment === "Paid") return res.json(o);
  const b = req.body;
  if (["Failed", "Cancelled"].includes(b.outcome)) {
    o.payment = b.outcome;
    o.status = "Cancelled";
    return res.json(await o.save());
  }
  let p;
  if (b.reconcile === true) {
    const result = await gateway("orders/" + o.gateway + "/payments");
    p = result.items.find((x) => x.status === "captured");
    check(p, "No captured payment yet. Try again later.");
  } else {
    const pid = z
      .string()
      .regex(/^pay_[a-zA-Z0-9]+$/)
      .parse(b.razorpay_payment_id);
    const sig = z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(b.razorpay_signature);
    const expected = crypto
      .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(o.gateway + "|" + pid)
      .digest();
    check(
      b.razorpay_order_id === o.gateway &&
        crypto.timingSafeEqual(expected, Buffer.from(sig, "hex")),
      "Invalid signature",
    );
    p = await gateway("payments/" + pid);
  }

  return capture(o, p, res);
}
export async function webhook(req, res) {
  const secret = env.RAZORPAY_WEBHOOK_SECRET;
  check(
    secret && env.RAZORPAY_KEY_ID?.startsWith("rzp_test_"),
    "Webhook disabled",
    503,
  );
  const sig = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .parse(req.get("x-razorpay-signature"));
  check(
    crypto.timingSafeEqual(
      crypto.createHmac("sha256", secret).update(req.body).digest(),
      Buffer.from(sig, "hex"),
    ),
    "Invalid webhook",
    403,
  );
  const event = JSON.parse(req.body.toString());
  if (event.event !== "payment.captured") return res.sendStatus(204);
  const p = event.payload.payment.entity;
  const o = await Order.findOne({
    gateway: z.string().min(1).parse(p.order_id),
    method: "Razorpay",
    payment: { $ne: "Paid" },
  });
  if (!o) return res.sendStatus(204);
  return capture(o, p, res, true);
}
async function capture(o, p, res, webhook = false) {
  check(
    p.order_id === o.gateway &&
      p.amount === o.total &&
      p.currency === "INR" &&
      p.status === "captured",
    "Payment not captured. Use Check payment in Orders.",
  );
  o.paymentId = p.id;
  o.payment = "Paid";
  o.status = "Placed";
  await mongoose.connection.transaction(async (session) => {
    await o.save({ session });
    await User.updateOne(
      { _id: o.owner, __v: o.cartVersion },
      { $set: { cart: [] }, $inc: { __v: 1 } },
      { session },
    );
  });
  confirm(o);
  if (webhook) return res.sendStatus(204);
  res.json(o);
}
export async function status(req, res) {
  const o = await Order.findById(id.parse(req.params.id));
  check(o && (req.user.admin || o.owner === req.user.id), "Order missing", 404);
  const next = req.body.status;
  const flow = {
    Placed: "Preparing",
    Preparing: "Out for delivery",
    "Out for delivery": "Delivered",
  };
  if (next === "Cancelled")
    check(
      o.status === "Placed" && o.method === "COD",
      "Only unprepared cash orders can be cancelled",
    );
  else
    check(
      req.user.admin && typeof next === "string" && flow[o.status] === next,
      "Invalid transition",
      403,
    );
  o.status = next;
  if (next === "Delivered" && o.method !== "Demo") o.payment = "Paid";
  if (next === "Cancelled") o.payment = "Cancelled";
  res.json(await o.save());
}
