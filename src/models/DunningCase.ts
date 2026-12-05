import { model, models, Schema } from "mongoose";

const dunningCaseSchema = new Schema(
  {
    caseId: { type: String, required: true, unique: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    subscription: {
      type: Schema.Types.ObjectId,
      ref: "Subscription",
      required: true,
    },
    invoice: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    status: {
      type: String,
      enum: ["open", "retry_scheduled", "recovered", "exhausted"],
      default: "open",
    },
    attemptCount: { type: Number, default: 1, min: 0 },
    nextRetryAt: { type: Date },
    lastFailureAt: { type: Date, default: Date.now },
    reason: { type: String, default: "Card was declined" },
  },
  { timestamps: true },
);

export const DunningCase =
  models.DunningCase ?? model("DunningCase", dunningCaseSchema);
