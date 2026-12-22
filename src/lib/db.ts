import postgres from "postgres";
import { GameError } from "./game";
import type { Group } from "./types";

/**
 * Storage: one row per squad in a Postgres table (Supabase), the squad's
 * data kept as JSON. Table setup lives in `db/schema.sql` (`npm run db:setup`).
 *
 * Each request locks only its own squad's row (`SELECT … FOR UPDATE`), so two
 * players acting at the same moment can't overwrite each other, even when
 * Vercel runs many copies of the app at once.
 */

function connectionString() {
  const url = process.env.DATABASE_URL ?? process.env.supabase_uri;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

const isLocal = (url: string) => /@(localhost|127\.0\.0\.1)[:/]/.test(url);

function createClient() {
  const url = connectionString();
  return postgres(url, {
    // Supabase's transaction pooler (port 6543) doesn't support prepared statements.
    prepare: false,
    ssl: isLocal(url) ? false : "require",
    // Serverless: keep few connections per instance and let idle ones go.
    max: 3,
    idle_timeout: 20,
  });
}

// Reuse one client across hot reloads in dev.
const globalForDb = globalThis as unknown as { __sql?: postgres.Sql };
function sql() {
  return (globalForDb.__sql ??= createClient());
}

/**
 * Run `fn` on the squad with this code. With `write: true` the row is locked
 * for the duration and the (possibly mutated) squad is saved afterwards, if
 * anything changed.
 */
export async function withGroup<T>(
  code: string,
  fn: (group: Group) => T | Promise<T>,
  opts: { write: boolean },
): Promise<T> {
  const normalized = code.trim().toUpperCase();
  const result = await sql().begin(async (tx) => {
    const rows = opts.write
      ? await tx<{ data: Group }[]>`select data from groups where code = ${normalized} for update`
      : await tx<{ data: Group }[]>`select data from groups where code = ${normalized}`;
    if (rows.length === 0) throw new GameError("No squad with that code", 404);
    const group = rows[0].data;
    const before = JSON.stringify(group);
    const value = await fn(group);
    if (opts.write && JSON.stringify(group) !== before) {
      await tx`update groups set data = ${tx.json(group as unknown as postgres.JSONValue)}, updated_at = now()
               where code = ${normalized}`;
    }
    return value;
  });
  return result as T;
}

/** Insert a brand-new squad. Returns false if the code is already taken. */
export async function insertGroup(group: Group): Promise<boolean> {
  const rows = await sql()`
    insert into groups (code, data) values (${group.code}, ${sql().json(group as unknown as postgres.JSONValue)})
    on conflict (code) do nothing
    returning code`;
  return rows.length === 1;
}
