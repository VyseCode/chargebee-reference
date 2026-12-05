import { model, models, Schema } from "mongoose";

const customerSchema = new Schema(
  {
    customerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "at_risk"], default: "active" },
  },
  { timestamps: true },
);

export const Customer =
  models.Customer ?? model("Customer", customerSchema);
