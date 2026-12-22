import { insertGroup } from "@/lib/db";
import { createGroup, newGroupCode } from "@/lib/game";
import { errorResponse, readJson } from "@/lib/http";
import type { GroupSettings } from "@/lib/types";

// Create a new squad. The creator becomes the squad leader.
export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const input = {
      groupName: body.groupName,
      playerName: body.playerName,
      settings: (body.settings ?? {}) as Partial<GroupSettings>,
    };
    // Retry on the (very unlikely) chance the random code is already taken.
    for (let attempt = 0; attempt < 5; attempt++) {
      const { group, result } = createGroup(newGroupCode(), input);
      if (await insertGroup(group)) return Response.json(result, { status: 201 });
    }
    throw new Error("Could not find a free squad code");
  } catch (err) {
    return errorResponse(err);
  }
}
