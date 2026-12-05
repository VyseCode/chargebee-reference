import { model, models, Schema } from "mongoose";

const planSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    interval: { type: String, enum: ["month", "year"], default: "month" },
    features: { type: [String], default: [] },
    color: { type: String, default: "#5078e8" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Plan = models.Plan ?? model("Plan", planSchema);
