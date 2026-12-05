import { model, models, Schema } from "mongoose";

const lineItemSchema = new Schema(
  {
    description: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitAmount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    subscription: { type: Schema.Types.ObjectId, ref: "Subscription" },
    status: { type: String, enum: ["paid", "open", "void"], default: "open" },
    currency: { type: String, default: "USD" },
    lineItems: { type: [lineItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    issuedAt: { type: Date, default: Date.now },
    dueAt: { type: Date },
  },
  { timestamps: true },
);

export const Invoice = models.Invoice ?? model("Invoice", invoiceSchema);
