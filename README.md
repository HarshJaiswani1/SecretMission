# Secret Mission 🕵️

A daily party game for a group of friends or coworkers. Every morning each agent gets a **different secret mission**
("Get Priya to say the word *Monday*", "Find out what Ben ate for dinner last night — without asking directly"),
plays it out through the day, and logs it when done. The next morning all missions are revealed, the squad can
call out fakes, and the leaderboard tracks who wins most days.

## Run it

Squads are stored in Postgres (Supabase).

```bash
npm install
# .env.local → DATABASE_URL=postgresql://…   (Supabase: Connect → Transaction pooler)
npm run db:setup   # creates the table (safe to run again)
npm run dev        # http://localhost:3000
```

### Deploying to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. In Vercel → Settings → Environment Variables, set `DATABASE_URL` to Supabase's **Transaction pooler** string
   (port 6543). The "Direct connection" host is IPv6-only and Vercel can't reach it.
3. Deploy.

Production: `npm run build && npm start`.

## How the game works

- **Squads.** One person creates a squad and becomes the leader. Others join with the 6-character code or the invite
  link (`/join/CODE`). There are no accounts: each browser gets a secret player token, stored in localStorage.
- **Daily drop.** Missions drop at the squad's chosen hour (in the squad's timezone). They're generated the first time
  anyone opens the app after the drop, and stay live until the next drop. You can set 1–3 missions per day, and choose
  weekdays only.
- **Unique missions.** Nobody in the squad gets the same mission on the same day. Players don't repeat recent missions,
  and targets are spread out so one person isn't picked by everyone.
- **Playing.** Missions are blurred until you tap them, so people looking at your screen can't read them. Mark a mission
  done with a short debrief. You get **one reroll per day**.
- **Points.** Easy = 1, Medium = 2, Hard = 3. During the day everyone can see who has finished, but not what their
  mission was.
- **Reveal & disputes.** After the next drop, the day's missions and debriefs become visible to everyone. If most of
  the other agents dispute a claim, it is voided and its points are removed.
- **Leaderboard.** The top scorer each day wins that day. Agents are ranked by days won, then by total points. Streaks
  count consecutive days with at least one completed mission.

## Testing multiple days (time travel)

In `npm run dev`, the squad leader sees a **🧪 Time travel** card on the **Squad** tab. Clicking **Skip to next day**
moves that squad's clock to one minute after the next drop. The current day is revealed and scored, and new missions
are dealt. Each squad keeps its own clock (`devOffsetMs` in the squad's data), so other squads aren't affected. The
button is hidden in production builds unless you set `ENABLE_TIME_TRAVEL=1`. To start over completely, delete the rows in
the `groups` table.

## Code map

| Path | What it does |
| --- | --- |
| `src/lib/missions.ts` | Mission templates and word lists, plus the code that picks missions. Add more missions here. |
| `src/lib/game.ts` | Game rules: create/join, daily generation, actions, scoring, leaderboard |
| `src/lib/time.ts` | Game-day maths (timezone, drop hour) |
| `src/lib/db.ts` | Storage: one Postgres row per squad (`groups` table, data as JSON), row-locked per request |
| `db/schema.sql` | Table setup, run by `npm run db:setup` |
| `src/app/api/groups/...` | Route handlers: `POST /api/groups`, `GET/POST /api/groups/[code]`, `POST /api/groups/[code]/join` |
| `src/app/g/[code]` | Squad dashboard (Today · Leaderboard · Revealed · Squad) |

## Deploying

The JSON-file store works on any single server (a VPS, Railway or Render with a persistent disk). Serverless hosts
like Vercel don't keep files between requests. To deploy there, replace the `withDb` function in `src/lib/db.ts` with
a real database (Postgres, Redis, Turso, …). The rest of the app doesn't need to change.
