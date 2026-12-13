import { z } from "zod";
import mongoose from "mongoose";
import { v2 as cloud } from "cloudinary";
import { Food, Category, Order, User } from "../models/index.js";
import { check, env } from "../config.js";
import { id, name } from "./account.js";
export async function list(req, res) {
  const { q = "", category, sort, page } = req.query;
  const where = {};
  if (category) where.category = id.parse(category);
  if (q) {
    const pattern = new RegExp(
      z
        .string()
        .max(80)
        .parse(q)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    where.$or = [{ title: pattern }, { paragraph: pattern }];
  }
  const offset =
    (z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .parse(page || 1) -
      1) *
    8;
  const order =
    sort === "low"
      ? "price _id"
      : sort === "high"
        ? "-price _id"
        : sort === "rating"
          ? "-rating _id"
          : "_id";
  res.json({
    items: await Food.find(where)
      .select("-reviews")
      .sort(order)
      .skip(offset)
      .limit(8),
    count: await Food.countDocuments(where),
  });
}
export async function review(req, res) {
  const f = await Food.findById(id.parse(req.params.id));
  check(f, "Item unavailable", 404);
  const r = z
    .object({
      rating: z.int().min(1).max(5),
      text: z.string().trim().min(2).max(500),
    })
    .parse(req.body);
  f.reviews = f.reviews.filter((x) => x.author !== req.user.id);
  f.reviews.push({ ...r, author: req.user.id, name: req.user.name });
  f.rating = f.reviews.reduce((a, x) => a + x.rating, 0) / f.reviews.length;
  res.json(await f.save());
}
export async function saveFood(req, res) {
  const data = z
    .object({
      title: name,
      paragraph: z.string().trim().min(3).max(500),
      price: z.int().min(100).max(1000000),
      category: id,
      image: z
        .string()
        .max(600)
        .regex(
          /^(\/menu\/burger-1[1-8]\.jpg|https:\/\/res\.cloudinary\.com\/[\w./-]+)$/,
        ),
    })
    .parse(req.body);
  const food = await mongoose.connection.transaction(async (session) => {
    check(
      await Category.findByIdAndUpdate(
        data.category,
        { $inc: { revision: 1 } },
        { session },
      ),
      "Choose a valid category",
    );
    const f = req.params.id
      ? await Food.findById(id.parse(req.params.id)).session(session)
      : new Food();
    check(f, "Item unavailable", 404);
    return f.set(data).save({ session });
  });
  res.json(food);
}
export async function upload(req, res) {
  check(env.CLOUDINARY_URL, "Cloudinary is not configured", 503);
  cloud.config({ secure: true });
  check(Buffer.isBuffer(req.body));
  const file = await new Promise((resolve, reject) =>
    cloud.uploader
      .upload_stream(
        { folder: "food", allowed_formats: ["jpg", "jpeg", "png", "webp"] },
        (e, r) => (e ? reject(e) : resolve(r)),
      )
      .end(req.body),
  );
  res.json({ url: file.secure_url });
}
export async function stats(req, res) {
  const sales = await Order.aggregate([
    { $match: { payment: "Paid" } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m-%d",
            date: "$createdAt",
            timezone: "Asia/Kolkata",
          },
        },
        amount: { $sum: "$total" },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: -1 } },
  ]);
  res.json({
    sales: sales.slice(0, 7),
    revenue: sales.reduce((n, x) => n + x.amount, 0),
    orders: await Order.countDocuments(),
    users: await User.countDocuments(),
    foods: await Food.countDocuments(),
  });
}
