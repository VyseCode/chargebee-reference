import { model, models, Schema } from "mongoose";

const subscriptionSchema = new Schema(
  {
    subscriptionId: { type: String, required: true, unique: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    plan: { type: Schema.Types.ObjectId, ref: "Plan", required: true },
    status: {
      type: String,
      enum: ["active", "trialing", "past_due", "paused", "canceled"],
      default: "active",
    },
    seats: { type: Number, default: 1, min: 1 },
    amount: { type: Number, required: true, min: 0 },
    interval: { type: String, enum: ["month", "year"], default: "month" },
    startedAt: { type: Date, default: Date.now },
    nextBillingAt: { type: Date },
    paymentMethod: { type: String, default: "Visa ending in 4242" },
    couponCode: { type: String },
    dunningStatus: {
      type: String,
      enum: ["none", "retry_scheduled", "recovered"],
      default: "none",
    },
  },
  { timestamps: true },
);

export const Subscription =
  models.Subscription ?? model("Subscription", subscriptionSchema);
