import { checkout } from "./controllers/orders.js";
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import app from "./app.js";
import { User } from "./models/index.js";
import { env } from "./config.js";
test("store integration with isolated Mongo replica set", async (t) => {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const original = global.fetch;
  t.after(async () => {
    global.fetch = original;
    await mongoose.disconnect();
    await db.stop();
  });
  Object.assign(env, {
    JWT_SECRET: crypto.randomBytes(32).toString("hex"),
    BREVO_API_KEY: "", REQUIRE_EMAIL_OTP: "false", SMTP_URL: "",
    RESEND_API_KEY: "",
    RAZORPAY_KEY_ID: "rzp_test_fixture",
    RAZORPAY_KEY_SECRET: "test",
  });
  await mongoose.connect(db.getUri());
  const call =
    (token = "") =>
    (method, path, data, status = 200) =>
      request(app)
        [method]("/api/" + path)
        .set("Authorization", "Bearer " + token)
        .send(data)
        .expect(status)
        .then((r) => r.body);
  const guest = call(),
    info = {
      name: "Tester",
      email: "user@example.org",
      password: "example123",
    };
  await t.test("Signup OTP delivery, cooldown, lockout, expiration, single use", async () => {
    env.BREVO_API_KEY = "test";
    env.MAIL_FROM = "test@example.org";
    const { SignupCode } = await import("./models/index.js");
    const email = "verify@example.org";
    const register = (status, otp) => guest("post", "register", {...info, email, otp}, status);
    let code;
    global.fetch = async () => new Response(null, {status: 503});
    await register(503);
    global.fetch = async (_, options) => {
      code = JSON.parse(options.body).textContent.match(/[0-9]{6}/)[0];
      return Response.json({});
    };
    assert.deepEqual(await register(202), {verificationRequired:true});
    await register(429);
    for (let i=0; i<5; i++) await register(400, "000000");
    await register(400, code);
    await SignupCode.updateOne({_id:email}, {attempts:0, expiresAt:new Date(0), sentAt:new Date(0)});
    await register(400, code);
    assert.equal(await User.exists({email}), null);
    await register(202);
    assert.ok((await register(200,code)).token);
    await register(400,code);
    assert.ok((await User.findOne({email})).emailVerifiedAt);
    await User.deleteOne({email});
    global.fetch = original;
    env.BREVO_API_KEY = env.MAIL_FROM = "";
  });
  const customer = call(
    (await guest("post", "register", { ...info, admin: true })).token,
  );
  const admin = call(
    (await guest("post", "register", { ...info, email: "admin@example.org" }))
      .token,
  );
  await User.updateOne({ email: "admin@example.org" }, { admin: true });
  await t.test("JWT, bcrypt and role isolation", async () => {
    await guest("get", "me", undefined, 401);
    await guest("post", "login", { ...info, password: "incorrect" }, 401);
    assert.ok((await guest("post", "login", info)).token);
    assert.equal((await customer("get", "me")).hash, undefined);
    assert.match(
      (await User.findOne({ email: info.email }).select("+hash")).hash,
      /^\$2/,
    );
    await customer("get", "admin/users", undefined, 403);
  });
  const category = (await admin("post", "admin/categories", { name: "Test" }))
    ._id;
  const item = {
    category,
    title: "Crispy",
    price: 10000,
    paragraph: "A burger",
    image: "/menu/burger-11.jpg",
  };
  const food = (await admin("post", "admin/foods", item))._id;
  await t.test("menu, categories, reviews, wishlist", async () => {
    await admin("put", "admin/foods/" + food, {
      ...item,
      title: "Crispy Burger",
    });
    assert.equal(
      (await guest("get", "foods?q=cris&category=" + category)).count,
      1,
    );
    await admin("delete", "admin/categories/" + category, undefined, 400);
    await customer("post", "foods/" + food + "/reviews", {
      rating: 5,
      text: "Great",
    });
    assert.equal((await guest("get", "foods/" + food)).rating, 5);
    await customer("put", "me/wishlist", { food });
    assert.equal((await customer("get", "wishlist")).length, 1);
  });
  const address = (
    await customer("put", "me/address", {
      line: "Test street",
      city: "Delhi",
      phone: "9876543210",
      pin: "110001",
    })
  ).addresses[0]._id;
  async function cart() {
    await customer("put", "me/cart", { food, qty: 2 });
    const { version, total } = await customer("get", "cart?coupon=TASTY10");
    assert.equal(total, 22900);
    return { address, method: "COD", version, total, coupon: "TASTY10" };
  }
  await t.test(
    "server pricing, concurrent checkout and fulfilment",
    async () => {
      await customer("put", "me/cart", { food, qty: -1 }, 400);
      await customer("get", "cart?coupon=bad", undefined, 400);
      const data = await cart();
      await customer("post", "orders", { ...data, total: 1 }, 409);
      const attempts = await Promise.allSettled([
        customer("post", "orders", data),
        customer("post", "orders", data),
      ]);
      assert.equal(attempts.filter((x) => x.status === "fulfilled").length, 1);
      const path = "orders/" + attempts.find((x) => x.value).value.order._id;
      assert.equal((await customer("get", "orders")).count, 1);
      assert.equal((await customer("get", "cart")).total, 0);
      await customer("patch", path, { status: "Preparing" }, 403);
      await admin("patch", path, { status: "Preparing" });
      await customer("patch", path, { status: "Cancelled" }, 400);
      for (const status of ["Out for delivery", "Delivered"])
        await admin("patch", path, { status });
      assert.equal((await admin("get", "admin/stats")).revenue, 22900);
      const o = await customer("post", "orders", await cart());
      await customer("patch", "orders/" + o.order._id, { status: "Cancelled" });
    },
  );
  await t.test(
    "simulated Razorpay HTTP boundary and real HMAC verification",
    async () => {
      global.fetch = async (url, opts) =>
        Response.json(
          opts.method === "POST"
            ? { id: "order_1" }
            : {
                id: "pay_1",
                order_id: "order_1",
                amount: 22900,
                currency: "INR",
                status: "captured",
              },
        );
      for (const outcome of ["Failed", "Cancelled", "Paid"]) {
        const { order } = await customer("post", "orders", {
          ...(await cart()),
          method: "Razorpay",
        });
        const path = "orders/" + order._id + "/payment";
        await admin("post", path, { outcome }, 404);
        if (outcome !== "Paid") {
          assert.equal(
            (await customer("post", path, { outcome })).payment,
            outcome,
          );
          continue;
        }
        const data = {
          razorpay_order_id: "order_1",
          razorpay_payment_id: "pay_1",
          razorpay_signature: "0".repeat(64),
        };
        await customer("post", path, data, 400);
        data.razorpay_signature = crypto
          .createHmac("sha256", "test")
          .update("order_1|pay_1")
          .digest("hex");
        assert.equal((await customer("post", path, data)).payment, "Paid");
        assert.equal((await customer("get", "cart")).total, 0);
      }
    },
  );

  await t.test("Demo is opt-in and cannot inflate revenue", async () => {
    const data = {
      ...(await cart()),
      method: "Demo",
      demoOutcome: "Successful",
    };
    const revenue = (await admin("get", "admin/stats")).revenue;
    env.DEMO_PAYMENTS = "false";
    await customer("post", "orders", data, 403);
    env.DEMO_PAYMENTS = "true";
    const previous = env.NODE_ENV;
    env.NODE_ENV = "production";
    env.PORTFOLIO_MODE = "false";
    assert.equal((await customer("get", "cart")).demo, false);
    env.PORTFOLIO_MODE = "true";
    assert.equal((await customer("get", "cart")).demo, true);
    const user = await User.findOne({ "addresses._id": address });
    await assert.rejects(
      checkout({ user, body: { ...data, demoOutcome: "Paid" } }, {}),
      { name: "ZodError" },
    );
    const { order } = await customer("post", "orders", data);
    assert.equal(order.payment, "Successful");
    for (const status of ["Preparing", "Out for delivery", "Delivered"])
      await admin("patch", "orders/" + order._id, { status });
    assert.equal((await admin("get", "admin/stats")).revenue, revenue);
    env.DEMO_PAYMENTS = "false";
    delete env.PORTFOLIO_MODE;
    if (previous === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previous;
  });
  await t.test("webhook rejects forgeries and handles retries", async () => {
    env.RAZORPAY_WEBHOOK_SECRET = "fixture";
    global.fetch = async () => Response.json({ id: "order_webhook" });
    await customer("post", "orders", { ...(await cart()), method: "Razorpay" });
    const body = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            order_id: "order_webhook",
            id: "pay_W",
            amount: 22900,
            currency: "INR",
            status: "captured",
          },
        },
      },
    });
    const send = (sig) =>
      request(app)
        .post("/api/webhooks/razorpay")
        .set("Content-Type", "application/json")
        .set("x-razorpay-signature", sig)
        .send(body);
    await send("0".repeat(64)).expect(403);
    const sig = crypto
      .createHmac("sha256", "fixture")
      .update(body)
      .digest("hex");
    await send(sig).expect(204);
    await send(sig).expect(204);
    assert.equal((await customer("get", "cart")).total, 0);
  });
  await admin("delete", "admin/foods/" + food, undefined, 204);
  await admin("delete", "admin/categories/" + category, undefined, 204);
  await admin("patch", "admin/users/" + (await customer("get", "me"))._id, {
    blocked: true,
  });
  await customer("get", "me", undefined, 401);
});
