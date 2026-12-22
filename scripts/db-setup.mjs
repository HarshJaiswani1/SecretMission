// Creates the table in the database named by DATABASE_URL (or supabase_uri).
// Usage: npm run db:setup
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? process.env.supabase_uri;
if (!url) {
  console.error("Set DATABASE_URL in .env.local first");
  process.exit(1);
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { prepare: false, ssl: local ? false : "require", max: 1 });
try {
  await sql.unsafe(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const [{ n }] = await sql`select count(*)::int as n from groups`;
  console.log(`Table "groups" is ready (${n} squads).`);
} finally {
  await sql.end();
}
