import { z } from "zod";

const optionalDate = z.coerce.date().optional();

export const customerInput = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email(),
  company: z.string().trim().min(1).max(100),
  location: z.string().trim().min(1).max(80),
  status: z.enum(["active", "at_risk"]).default("active"),
});

export const planInput = z.object({
  code: z.string().trim().min(2).max(24).transform((value) => value.toUpperCase()),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(180).default(""),
  amount: z.coerce.number().int().min(0),
  interval: z.enum(["month", "year"]).default("month"),
  features: z.array(z.string().trim().min(1)).default([]),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).default("#5078e8"),
  active: z.boolean().default(true),
});

export const subscriptionInput = z.object({
  customerId: z.string().min(2),
  planCode: z.string().min(2),
  seats: z.coerce.number().int().min(1).max(1000).default(1),
  status: z
    .enum(["active", "trialing", "past_due", "paused", "canceled"])
    .default("active"),
  couponCode: z.string().trim().optional(),
});

export const invoiceInput = z.object({
  customerId: z.string().min(2),
  subscriptionId: z.string().optional(),
  lineItems: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(120),
        quantity: z.coerce.number().int().min(1),
        unitAmount: z.coerce.number().int().min(0),
      }),
    )
    .min(1),
  discount: z.coerce.number().int().min(0).default(0),
  tax: z.coerce.number().int().min(0).default(0),
  dueAt: optionalDate,
});

export const couponInput = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .transform((value) => value.toUpperCase()),
  description: z.string().trim().min(2).max(100),
  type: z.enum(["percent", "fixed"]),
  value: z.coerce.number().positive(),
  expiresAt: optionalDate,
});

export const resourceInputs = {
  customers: customerInput,
  plans: planInput,
  subscriptions: subscriptionInput,
  invoices: invoiceInput,
  coupons: couponInput,
} as const;

export type ResourceName = keyof typeof resourceInputs | "transactions" | "dunning";
