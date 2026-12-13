import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { User, Category, Food, Order } from "./models/index.js";
import { check } from "./config.js";
import { auth, admin } from "./middleware/auth.js";
import { sign, update, id, name } from "./controllers/account.js";
import {
  list,
  review,
  saveFood,
  upload,
  stats,
} from "./controllers/catalog.js";
import { preview, checkout, payment, status } from "./controllers/orders.js";
const r = express.Router();
export default r;
r.post(
  ["/register", "/login"],
  rateLimit({ windowMs: 600000, limit: 30 }),
  sign,
);
r.get("/foods", list);
r.get("/foods/:id", async (req, res) => {
  const f = await Food.findById(id.parse(req.params.id));
  check(f, "Item unavailable", 404);
  res.json(f);
});
r.get("/categories", async (req, res) =>
  res.json(await Category.find().sort("name")),
);
r.get("/reviews", async (req, res) =>
  res.json(
    await Food.aggregate([
      { $unwind: "$reviews" },
      { $sort: { "reviews._id": -1 } },
      { $limit: 20 },
      {
        $project: {
          food: "$_id",
          _id: "$reviews._id",
          image: 1,
          title: 1,
          rating: "$reviews.rating",
          name: "$reviews.name",
          text: "$reviews.text",
        },
      },
    ]),
  ),
);
r.use(auth);
r.get("/me", (req, res) => res.json(req.user));
r.put("/me/:action", update);
r.get("/wishlist", async (req, res) =>
  res.json(
    await Food.find({ _id: { $in: req.user.wishlist } }).select("-reviews"),
  ),
);
r.post("/foods/:id/reviews", review);
r.get("/cart", preview);
r.post("/orders", rateLimit({ windowMs: 60000, limit: 10 }), checkout);
r.post("/orders/:id/payment", payment);
r.patch("/orders/:id", status);
function pages(Model, all = false) {
  return async (req, res) => {
    const page = z.coerce
      .number()
      .int()
      .positive()
      .max(100000)
      .parse(req.query.page || 1);
    const filter = all ? {} : { owner: req.user.id };
    res.json({
      items: await Model.find(filter)
        .select("-addresses -cart -wishlist")
        .sort("-createdAt")
        .skip((page - 1) * 10)
        .limit(10),
      count: await Model.countDocuments(filter),
    });
  };
}
r.get("/orders", pages(Order));
r.use("/admin", admin);
r.get("/admin/orders", pages(Order, true));
r.get("/admin/stats", stats);
r.get("/admin/users", pages(User, true));
r.patch("/admin/users/:id", async (req, res) => {
  const u = await User.findOneAndUpdate(
    { _id: id.parse(req.params.id), admin: false },
    { blocked: z.boolean().parse(req.body.blocked) },
    { returnDocument: "after" },
  );
  check(u, "Cannot change admin accounts");
  res.json({ blocked: u.blocked });
});
r.post(
  "/admin/image",
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "4mb",
  }),
  upload,
);
r.post("/admin/foods", saveFood);
r.put("/admin/foods/:id", saveFood);
r.delete("/admin/foods/:id", async (req, res) => {
  const food = id.parse(req.params.id);
  await Food.findByIdAndDelete(food);
  await User.updateMany(
    { $or: [{ "cart.food": food }, { wishlist: food }] },
    { $pull: { cart: { food }, wishlist: food }, $inc: { __v: 1 } },
  );
  res.sendStatus(204);
});
r.post("/admin/categories", async (req, res) =>
  res.json(await Category.create({ name: name.parse(req.body.name) })),
);
r.put("/admin/categories/:id", async (req, res) =>
  res.json(
    await Category.findByIdAndUpdate(
      id.parse(req.params.id),
      { name: name.parse(req.body.name) },
      { returnDocument: "after" },
    ),
  ),
);
r.delete("/admin/categories/:id", async (req, res) => {
  const category = id.parse(req.params.id);
  const c = await Category.findById(category);
  check(c && !(await Food.exists({ category })), "Remove or move items first");
  check(
    await Category.findOneAndDelete({ _id: category, revision: c.revision }),
    "Category changed",
  );
  res.sendStatus(204);
});
