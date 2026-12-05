import { BillingError } from "@/services/billing";

export function errorResponse(error: unknown) {
  if (error instanceof BillingError) {
    return Response.json({ error: error.message }, { status: error.statusCode });
  }
  if (error instanceof SyntaxError) {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  console.error("Billing API error:", error);
  const isDatabaseError =
    error instanceof Error &&
    /mongo|database|server selection|buffering timed out/i.test(error.message);
  return Response.json(
    {
      error: isDatabaseError
        ? "Local billing data is unavailable. Check that MongoDB is running."
        : "The request could not be completed.",
    },
    { status: isDatabaseError ? 503 : 500 },
  );
}
