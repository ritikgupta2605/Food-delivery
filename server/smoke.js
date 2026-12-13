import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright";
import { preview } from "vite";
import mongoose from "mongoose";
import assert from "node:assert/strict";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const adminPass = randomBytes(16).toString("hex");
Object.assign(process.env, {
  NODE_ENV: "test",
  DEMO_PAYMENTS: "true",
  JWT_SECRET: randomBytes(40).toString("hex"),
  MONGO_URI: db.getUri(),
  ADMIN_EMAIL: "admin@example.org",
  ADMIN_PASSWORD: adminPass,
  CLIENT_URL: "http://localhost:3101",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  CLOUDINARY_URL: "",
  BREVO_API_KEY: "", REQUIRE_EMAIL_OTP: "false", SMTP_URL: "",
  RESEND_API_KEY: "",
});
let browser, web, api;
try {
  await import("./seed.js");
  await mongoose.connect(process.env.MONGO_URI);
  api = (await import("./app.js")).default.listen(5101);
  web = await preview({
    root: "..",
    build: { outDir: "dist-smoke" },
    preview: { host: "localhost", port: 3101, strictPort: true },
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await p.route("https://fonts.googleapis.com/**", (r) => r.abort());
  const open = async (path) => {
    await p.goto("http://localhost:3101/" + path, {
      waitUntil: "domcontentloaded",
    });
    await p.waitForSelector("#root > :first-child");
    await p.waitForTimeout(160);
  };
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const fill = (k, v) => p.locator("[name=" + k + "]").fill(v);
  async function responsive() {
    for (const width of [320, 390, 768, 1024, 1366, 1920]) {
      await p.setViewportSize({ width, height: 800 });
      await p.waitForTimeout(60);
      const size = await p.evaluate(() => document.documentElement.scrollWidth);
      if (size > width + 1)
        errors.push(p.url() + " " + width + " overflow " + size);
    }
    await p.setViewportSize({ width: 390, height: 820 });
    console.log("Checked", p.url());
  }
  try {
    for (const route of [
      "",
      "about",
      "shop",
      "blog",
      "contact",
      "login",
      "signup",
    ]) {
      await open(route);
      await responsive();
    }
    const inputs = p.locator("form input");
    for (const [i, v] of [
      "Test Person",
      "buyer@example.org",
      adminPass,
      adminPass,
    ].entries())
      await inputs.nth(i).fill(v);
    const originalFetch = global.fetch;
    let otp;
    process.env.BREVO_API_KEY = "test";
    process.env.MAIL_FROM = "test@example.org";
    global.fetch = async (url, opts) => {
      if (url !== "https://api.brevo.com/v3/smtp/email") return originalFetch(url, opts);
      otp = JSON.parse(opts.body).textContent.match(/[0-9]{6}/)[0];
      return Response.json({});
    };
    await click("Sign Up");
    const code = p.getByLabel("Email verification code");
    await code.waitFor();
    await responsive();
    await code.fill(otp);
    await click("Verify & sign up");
    global.fetch = originalFetch;
    process.env.BREVO_API_KEY = process.env.MAIL_FROM = "";
    await p.getByText("Crispy Burger").first().waitFor();
    await responsive();
    await click("Account");
    await p.getByText("Wishlist", { exact: true }).waitFor();
    await click("Account");
    await open("");
    await p.getByLabel("Search burgers", { exact: true }).fill("Crispy");
    await p.getByRole("button", { name: "Search menu" }).click();
    await p.getByText("Crispy Burger", { exact: true }).waitFor();
    assert.equal(await p.locator(".card").count(), 1);
    await click("Crispy Burger");
    await p.locator("textarea").fill("Very fresh");
    await click("Save review");
    await p.getByText("Very fresh").first().waitFor();
    await responsive();
    await p.getByLabel("Wishlist", { exact: true }).first().click();
    await p.waitForSelector("[aria-pressed=true]");
    await click("Add to cart");

    const quantity = async (n) =>
      p.locator(".quantity").getByText(String(n), { exact: true }).waitFor();
    const adjust = async (dir, n) => {
      await p.getByRole("button", { name: dir + " Crispy Burger" }).click();
      if (n) await quantity(n);
      else await p.getByText("Add to cart", { exact: true }).first().waitFor();
    };
    const bar = p.locator(".cart-shortcut");
    await quantity(1);
    await bar.getByText("1 item", { exact: true }).waitFor();
    await bar.getByText("₹99.15 subtotal").waitFor();
    await adjust("Increase", 2);
    await bar.getByText("2 items").waitFor();
    await bar.getByText("₹198.30 subtotal").waitFor();
    await responsive();
    await open("menu");
    await quantity(2);
    await adjust("Decrease", 1);
    await open("wishlist");
    await quantity(1);
    await adjust("Decrease", 0);
    await bar.waitFor({ state: "detached" });
    await open("cart");
    await p.getByText("Your cart is empty.").waitFor();
    await open("menu");
    await click("Add to cart");
    await quantity(1);
    await adjust("Increase", 2);
    await bar.click();
    await p.waitForURL("**/cart");
    await bar.waitFor({ state: "detached" });
    await p.getByText("Crispy Burger · ₹198.30").waitFor();
    await adjust("Decrease", 1);
    await p.getByText("Crispy Burger · ₹99.15").waitFor();
    console.log(
      "Quantity and totals confirmed across details, menu, wishlist and cart",
    );

    for (const r of ["wishlist", "profile", "cart"]) {
      await open(r);
      await responsive();
    }
    for (const [k, v] of Object.entries({
      line: "12 Sample Road",
      city: "Delhi",
      pin: "110001",
      phone: "9000000000",
    }))
      await fill(k, v);
    await click("Add address");
    await p.getByText(/12 Sample Road/).waitFor();
    await fill("code", "TASTY10");
    await click("Apply");
    await p.getByText("−₹9.92").waitFor();
    await responsive();
    await p.getByText(/Place order/).click();
    await p.getByText(/Placed/).waitFor();
    await p.locator(".order-card h3").click();
    const receipt = p.getByRole("dialog");
    await receipt.getByText("Discount (TASTY10)").waitFor();
    await receipt.getByText("₹133.69").waitFor();
    await responsive();
    await p.keyboard.press("Escape");
    await receipt.waitFor({ state: "hidden" });
    await responsive();
    await open("menu");
    await click("Add to cart");
    await p.locator(".cart-shortcut").click();
    for (const [action, result] of [
      ["Simulate decline", "Declined"],
      ["Cancel demo payment", "Cancelled"],
      ["Simulate success", "Successful"],
    ]) {
      await p.getByLabel("Payment method").selectOption("Demo");
      await p.getByText(/Try demo payment/).click();
      await click(action);
      await p
        .getByText("Demo · " + result, { exact: false })
        .first()
        .waitFor();
      const card = p
        .locator(".order-card")
        .filter({ hasText: "Demo · " + result })
        .first();
      await card.getByRole("button", { name: /View order/ }).click();
      await receipt.getByText("Demo · " + result).waitFor();
      assert.ok(
        (await receipt.innerText()).includes(
          (await card.locator("h3").innerText()).split(" ·")[0],
        ),
      );
      await receipt.getByLabel("Close").click();
      await receipt.waitFor({ state: "hidden" });
      await open("cart");
    }
    await p.getByText("Your cart is empty.").waitFor();
    console.log("Demo payment outcomes passed");
    await open("blog");
    await p.getByText("Very fresh").waitFor();
    await responsive();
    await open("login");
    await inputs.first().fill("admin@example.org");
    await inputs.nth(1).fill(adminPass);
    await p.locator("form button").click();
    await p.waitForURL("**/menu");
    await open("admin");
    await responsive();
    for (const t of ["Menu", "Users", "Orders"]) {
      await p.getByRole("button", { name: t, exact: true }).click();
      await p.waitForTimeout(180);
      await responsive();
      if (t === "Menu") {
        await fill("title", "Test Burger");
        await fill("paragraph", "A burger");
        await fill("price", "123");
        await click("Save food");
        await p.getByText("Next", { exact: true }).click();
        await p.getByText(/Test Burger/).waitFor();
        await click("Edit");
        await fill("title", "New burger");
        await click("Save food");
        await p.getByText(/New burger/).waitFor();
      }
    }
    await click("Mark Preparing");
    await p.getByText("Mark Out for delivery").waitFor();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(errors, (await p.locator("body").innerText()).slice(0, 600));
    throw e;
  }
} finally {
  await browser?.close();
  web?.httpServer.close();
  api?.close();
  await mongoose.disconnect();
  await db.stop();
}
