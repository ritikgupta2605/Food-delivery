import { randomInt, createHmac } from "node:crypto";
import { SignupCode, User } from "../models/index.js";
import { env, check } from "../config.js";
import { sendMail } from "../mail.js";
import { z } from "zod";

const digest = (email, code) =>
  createHmac("sha256", env.JWT_SECRET).update(JSON.stringify(["signup", email, code])).digest("hex");

export async function requestCode(email) {
  check(env.MAIL_FROM, "Email verification is temporarily unavailable.", 503);
  check(!(await User.exists({ email })), "This email is registered. Please sign in.", 409);
  const code = String(randomInt(100000, 1000000));
  const now = Date.now();
  const record = {
    digest: digest(email, code), attempts: 0, sentAt: new Date(now),
    expiresAt: new Date(now + 600000),
  };
  try {
    await SignupCode.updateOne(
      { _id: email, sentAt: { $lte: new Date(now - 60000) } },
      { $set: record }, { upsert: true },
    );
  } catch (err) {
    if (err.code === 11000) check(false, "Wait a minute before requesting another code.", 429);
    throw err;
  }
  try {
    await sendMail({
      from: env.MAIL_FROM, to: email, subject: "Verify your Tasty Burger email",
      text: "Your Tasty Burger signup code is " + code + ". It expires in 10 minutes. Never share it. If you did not request this, ignore this message.",
    });
  } catch {
    await SignupCode.deleteOne({ _id: email, digest: record.digest });
    check(false, "We couldn't send your code. Please try again later.", 503);
  }
}

export async function verifyCode(email, otp) {
  const hash = digest(email, z.string().regex(/^[0-9]{6}$/, "Enter a six-digit code.").parse(otp));
  const active = { _id: email, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } };
  const match = await SignupCode.findOneAndDelete({ ...active, digest: hash });
  if (!match) {
    await SignupCode.updateOne({ ...active, digest: { $ne: hash } }, { $inc: { attempts: 1 } });
    check(false, "Incorrect or expired code. After 5 attempts, request a new code.");
  }
}
