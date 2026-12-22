import { GameError } from "./game";

export function errorResponse(err: unknown) {
  if (err instanceof GameError) return Response.json({ error: err.message }, { status: err.status });
  console.error(err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    throw new GameError("Invalid JSON body");
  }
}

export const tokenFrom = (req: Request) => req.headers.get("x-player-token");
