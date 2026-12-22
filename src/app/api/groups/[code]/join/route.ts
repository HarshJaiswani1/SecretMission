import { withGroup } from "@/lib/db";
import { joinGroup } from "@/lib/game";
import { errorResponse, readJson } from "@/lib/http";

export async function POST(req: Request, ctx: RouteContext<"/api/groups/[code]/join">) {
  try {
    const { code } = await ctx.params;
    const body = await readJson(req);
    const result = await withGroup(code, (group) => joinGroup(group, body.playerName), { write: true });
    return Response.json(result, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
