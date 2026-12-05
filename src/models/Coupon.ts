import { model, models, Schema } from "mongoose";

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, required: true },
    type: { type: String, enum: ["percent", "fixed"], required: true },
    value: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["active", "expired"], default: "active" },
    redemptions: { type: Number, default: 0 },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

export const Coupon = models.Coupon ?? model("Coupon", couponSchema);
