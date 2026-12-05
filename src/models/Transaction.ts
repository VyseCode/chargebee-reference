import { model, models, Schema } from "mongoose";

const transactionSchema = new Schema(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    invoice: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    subscription: { type: Schema.Types.ObjectId, ref: "Subscription" },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    status: { type: String, enum: ["succeeded", "failed"], required: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, default: "Visa ending in 4242" },
    attempt: { type: Number, default: 1, min: 1 },
    failureReason: { type: String },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const Transaction =
  models.Transaction ?? model("Transaction", transactionSchema);
