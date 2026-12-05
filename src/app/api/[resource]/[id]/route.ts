import { errorResponse } from "@/lib/api-response";
import { deleteResource, updateResource } from "@/services/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ resource: string; id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { resource, id } = await context.params;
    const result = await updateResource(resource, id, await request.json());
    return Response.json({ item: result });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { resource, id } = await context.params;
    return Response.json(await deleteResource(resource, id));
  } catch (error) {
    return errorResponse(error);
  }
}
