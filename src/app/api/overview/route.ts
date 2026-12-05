import { errorResponse } from "@/lib/api-response";
import { getOverview } from "@/services/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getOverview());
  } catch (error) {
    return errorResponse(error);
  }
}
