import mongoose from "mongoose";

const adSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    category: { type: String, required: true, trim: true, index: true },
    city: { type: String, required: true, trim: true, index: true },
    price: { type: Number, required: true, min: 0, index: true },
    condition: {
      type: String,
      enum: ["new", "used"],
      default: "used",
      index: true
    },
    contactName: { type: String, required: true, trim: true },
    contactPhone: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: "" },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export const Ad = mongoose.model("Ad", adSchema);
