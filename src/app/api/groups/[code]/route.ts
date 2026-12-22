import { withGroup } from "@/lib/db";
import { applyAction, authPlayer, buildView, ensureToday, groupNow, publicInfo, type Action } from "@/lib/game";
import { errorResponse, readJson, tokenFrom } from "@/lib/http";

/**
 * GET without a valid token → public info (for the join screen).
 * GET with a token → the player's personal view: their secret missions,
 * the squad's progress, revealed history and the leaderboard.
 * Missions are generated lazily on the first request after the morning drop.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/groups/[code]">) {
  try {
    const { code } = await ctx.params;
    const token = tokenFrom(req);
    const result = await withGroup(
      code,
      (group) => {
        const me = token ? group.players.find((p) => p.token === token) : undefined;
        if (!me) return { member: false as const, group: publicInfo(group) };
        const now = groupNow(group);
        ensureToday(group, now);
        return { member: true as const, view: buildView(group, me, now) };
      },
      { write: true },
    );
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}

// Player actions: complete / undo / reroll / dispute / settings / kick.
export async function POST(req: Request, ctx: RouteContext<"/api/groups/[code]">) {
  try {
    const { code } = await ctx.params;
    const token = tokenFrom(req);
    const action = (await readJson(req)) as unknown as Action;
    const view = await withGroup(
      code,
      (group) => {
        const me = authPlayer(group, token);
        applyAction(group, me, action);
        return buildView(group, me, groupNow(group));
      },
      { write: true },
    );
    return Response.json({ member: true, view });
  } catch (err) {
    return errorResponse(err);
  }
}
