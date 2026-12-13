import mongoose from "mongoose";
const { Schema, model } = mongoose;
const settings = { timestamps: true, optimisticConcurrency: true };
export const User = model(
  "User",
  new Schema(
    {
      name: String,
      emailVerifiedAt: Date,
      email: { type: String, unique: true },
      hash: { type: String, select: false },
      admin: { type: Boolean, default: false },
      blocked: Boolean,
      addresses: [{ line: String, city: String, pin: String, phone: String }],
      cart: [{ _id: false, food: String, qty: Number }],
      wishlist: [String],
    },
    settings,
  ),
);
export const Category = model(
  "Category",
  new Schema({
    name: { type: String, unique: true },
    revision: { type: Number, default: 0 },
  }),
);
export const Food = model(
  "Food",
  new Schema(
    {
      title: String,
      paragraph: String,
      category: String,
      image: String,
      price: Number,
      reviews: [{ author: String, name: String, rating: Number, text: String }],
      rating: { type: Number, default: 0 },
    },
    settings,
  ),
);
export const Order = model(
  "Order",
  new Schema(
    {
      owner: String,
      email: String,
      lines: [{ food: String, title: String, price: Number, qty: Number }],
      address: Object,
      subtotal: Number,
      delivery: Number,
      tax: Number,
      discount: Number,
      total: Number,
      coupon: String,
      method: String,
      status: String,
      payment: String,
      gateway: String,
      paymentId: String,
      cartVersion: Number,
    },
    settings,
  ),
);

export const SignupCode = model("SignupCode", new Schema({
  _id: String,
  digest: String,
  attempts: Number,
  sentAt: Date,
  expiresAt: { type: Date, expires: 0 },
}));
