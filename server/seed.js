import { connect, env } from "./config.js";
import { User, Category, Food } from "./models/index.js";
import bcrypt from "bcryptjs";
import { password } from "./controllers/account.js";
import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
await connect();
try {
  if (!(await Food.exists({}))) {
    const items = JSON.parse(
      await readFile(new URL("./menu.json", import.meta.url)),
    );
    for (const item of items) {
      const cat = await Category.findOneAndUpdate(
        { name: item.category },
        { $setOnInsert: { name: item.category } },
        { upsert: true, returnDocument: "after" },
      );
      await Food.create({ ...item, category: cat.id });
    }
  }
  if (env.ADMIN_EMAIL) {
    const email = env.ADMIN_EMAIL.toLowerCase();
    const existing = await User.findOne({ email });
    if (existing && !existing.admin)
      throw Error("Admin email already registered as a customer");
    if (!existing)
      await User.create({
        email,
        name: "Store manager",
        hash: await bcrypt.hash(password.parse(env.ADMIN_PASSWORD), 12),
        admin: true,
      });
  }
} finally {
  await mongoose.disconnect();
}
