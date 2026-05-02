import express from "express";
import { Ad } from "../models/Ad.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

function buildSort(sortBy = "createdAt", order = "desc") {
  const direction = order === "asc" ? 1 : -1;
  const allowed = ["createdAt", "updatedAt", "price", "title", "city", "category"];
  if (!allowed.includes(sortBy)) {
    return { createdAt: -1 };
  }
  return { [sortBy]: direction };
}

router.use(authMiddleware);

router.get("/", async (req, res) => {
  const {
    category,
    city,
    condition,
    isActive,
    search = "",
    minPrice,
    maxPrice,
    sortBy,
    order
  } = req.query;

  const query = { userId: req.user.id };

  if (category) query.category = category;
  if (city) query.city = city;
  if (condition) query.condition = condition;
  if (isActive === "true" || isActive === "false") {
    query.isActive = isActive === "true";
  }

  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  if (search) {
    query.$or = [
      { title: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
      { city: { $regex: search, $options: "i" } },
      { category: { $regex: search, $options: "i" } }
    ];
  }

  const ads = await Ad.find(query).sort(buildSort(sortBy, order));
  return res.json(ads);
});

router.post("/", async (req, res) => {
  const {
    title,
    description,
    category,
    city,
    price,
    condition,
    contactName,
    contactPhone,
    imageUrl,
    isActive
  } = req.body;

  if (!title || !category || !city || price === undefined || !contactName || !contactPhone) {
    return res.status(400).json({ message: "Required fields: title, category, city, price, contactName, contactPhone" });
  }

  const ad = await Ad.create({
    userId: req.user.id,
    title,
    description: description || "",
    category,
    city,
    price: Number(price),
    condition: condition || "used",
    contactName,
    contactPhone,
    imageUrl: imageUrl || "",
    isActive: isActive === undefined ? true : Boolean(isActive)
  });

  req.io.to(req.user.id).emit("ad:created", ad);
  return res.status(201).json(ad);
});

router.put("/:id", async (req, res) => {
  const ad = await Ad.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    req.body,
    { new: true, runValidators: true }
  );

  if (!ad) {
    return res.status(404).json({ message: "Объявление не найдено" });
  }

  req.io.to(req.user.id).emit("ad:updated", ad);
  return res.json(ad);
});

router.delete("/:id", async (req, res) => {
  const ad = await Ad.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
  if (!ad) {
    return res.status(404).json({ message: "Объявление не найдено" });
  }

  req.io.to(req.user.id).emit("ad:deleted", { id: req.params.id });
  return res.status(204).send();
});

export default router;
