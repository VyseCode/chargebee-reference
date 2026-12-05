import { errorResponse } from "@/lib/api-response";
import { createResource, listResource } from "@/services/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ resource: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { resource } = await context.params;
    const url = new URL(request.url);
    const data = await listResource(resource, url.searchParams);
    return Response.json(data);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { resource } = await context.params;
    const result = await createResource(resource, await request.json());
    return Response.json({ item: result }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
