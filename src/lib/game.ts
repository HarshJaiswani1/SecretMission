import { randomInt } from "node:crypto";
import { fillDay, newId, rerollAssignment } from "./missions";
import { gameDayKey, isValidTimeZone, isWeekendKey, msUntilNextDrop } from "./time";
import type {
  Assignment,
  Group,
  GroupSettings,
  GroupView,
  HistoryDay,
  LeaderboardRow,
  Player,
  PublicPlayer,
} from "./types";

export class GameError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const MAX_PLAYERS = 30;

/** Time travel is available in `next dev`, or in production with ENABLE_TIME_TRAVEL=1. */
export const devToolsEnabled =
  process.env.NODE_ENV !== "production" || process.env.ENABLE_TIME_TRAVEL === "1";

/** The squad's notion of "now" — real time, plus any dev time-travel offset. */
export function groupNow(group: Group): Date {
  const offset = devToolsEnabled ? (group.devOffsetMs ?? 0) : 0;
  return new Date(Date.now() + offset);
}

// ---------- helpers ----------

export function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

/** A random 6-character code. Uniqueness is enforced when the squad is inserted. */
export function newGroupCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += alphabet[randomInt(alphabet.length)];
  return code;
}

function cleanName(raw: unknown, label: string, max = 24): string {
  const name = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!name) throw new GameError(`${label} is required`);
  if (name.length > max) throw new GameError(`${label} must be at most ${max} characters`);
  return name;
}

function cleanSettings(input: Partial<GroupSettings>, base?: GroupSettings): GroupSettings {
  const missionsPerDay = Number(input.missionsPerDay ?? base?.missionsPerDay ?? 1);
  const dropHour = Number(input.dropHour ?? base?.dropHour ?? 8);
  const weekdaysOnly = Boolean(input.weekdaysOnly ?? base?.weekdaysOnly ?? false);
  const timezone = String(input.timezone ?? base?.timezone ?? "UTC");
  if (![1, 2, 3].includes(missionsPerDay)) throw new GameError("Missions per day must be 1, 2 or 3");
  if (!Number.isInteger(dropHour) || dropHour < 0 || dropHour > 23) throw new GameError("Drop hour must be 0–23");
  if (!isValidTimeZone(timezone)) throw new GameError("Unknown timezone");
  return { missionsPerDay, dropHour, weekdaysOnly, timezone };
}

export function authPlayer(group: Group, token: string | null): Player {
  const player = token ? group.players.find((p) => p.token === token) : undefined;
  if (!player) throw new GameError("You're not a member of this squad", 401);
  return player;
}

const toPublic = (p: Player): PublicPlayer => ({ id: p.id, name: p.name, isHost: p.isHost });

function todayKey(group: Group, now: Date) {
  return gameDayKey(now, group.settings.timezone, group.settings.dropHour);
}

function isMissionDay(group: Group, key: string) {
  return !(group.settings.weekdaysOnly && isWeekendKey(key));
}

/** Generate today's missions if they don't exist yet (lazy "morning drop"). */
export function ensureToday(group: Group, now: Date): string {
  const key = todayKey(group, now);
  if (!isMissionDay(group, key)) return key;
  group.days[key] ??= { key, generatedAt: now.toISOString(), assignments: [] };
  fillDay(group, group.days[key]);
  return key;
}

/** A claim is voided when a majority of the *other* agents dispute it. */
function disputeThreshold(group: Group) {
  return Math.floor((group.players.length - 1) / 2) + 1;
}

function isVoided(group: Group, a: Assignment) {
  return a.status === "completed" && a.disputes.length >= disputeThreshold(group);
}

function pointsFor(group: Group, a: Assignment) {
  return a.status === "completed" && !isVoided(group, a) ? a.difficulty : 0;
}

function findAssignment(group: Group, missionId: string) {
  for (const day of Object.values(group.days)) {
    const a = day.assignments.find((x) => x.id === missionId);
    if (a) return { day, assignment: a };
  }
  throw new GameError("Mission not found", 404);
}

// ---------- commands ----------

/** Build a new squad (not yet saved). The caller picks the code and inserts it. */
export function createGroup(
  code: string,
  input: { groupName: unknown; playerName: unknown; settings: Partial<GroupSettings> },
) {
  const now = new Date();
  const host: Player = {
    id: newId(),
    name: cleanName(input.playerName, "Your name"),
    token: newId(32),
    isHost: true,
    joinedAt: now.toISOString(),
  };
  const group: Group = {
    code,
    name: cleanName(input.groupName, "Squad name", 40),
    createdAt: now.toISOString(),
    settings: cleanSettings(input.settings),
    players: [host],
    days: {},
  };
  return { group, result: { code, token: host.token, playerId: host.id } };
}

export function joinGroup(group: Group, playerName: unknown) {
  const name = cleanName(playerName, "Your name");
  if (group.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new GameError("Someone in this squad already uses that name — pick another");
  }
  if (group.players.length >= MAX_PLAYERS) throw new GameError("This squad is full");
  const player: Player = { id: newId(), name, token: newId(32), isHost: false, joinedAt: new Date().toISOString() };
  group.players.push(player);
  ensureToday(group, groupNow(group)); // the new agent gets today's mission right away
  return { code: group.code, token: player.token, playerId: player.id };
}

export type Action =
  | { type: "complete"; missionId: string; note?: string }
  | { type: "undo"; missionId: string }
  | { type: "reroll"; missionId: string }
  | { type: "dispute"; missionId: string }
  | { type: "settings"; settings: Partial<GroupSettings> }
  | { type: "kick"; playerId: string }
  | { type: "skipDay" };

export function applyAction(group: Group, player: Player, action: Action) {
  const now = groupNow(group);
  const today = ensureToday(group, now);

  switch (action.type) {
    case "complete":
    case "undo":
    case "reroll": {
      const { day, assignment } = findAssignment(group, action.missionId);
      if (assignment.playerId !== player.id) throw new GameError("That's not your mission", 403);
      if (day.key !== today) throw new GameError("That mission has expired");

      if (action.type === "complete") {
        if (assignment.status === "completed") throw new GameError("Already completed");
        assignment.status = "completed";
        assignment.completedAt = now.toISOString();
        assignment.note = String(action.note ?? "").trim().slice(0, 280);
      } else if (action.type === "undo") {
        assignment.status = "active";
        assignment.completedAt = null;
        assignment.note = "";
      } else {
        if (assignment.status === "completed") throw new GameError("You can't reroll a completed mission");
        if (day.assignments.some((a) => a.playerId === player.id && a.rerolled)) {
          throw new GameError("You've already used your reroll today");
        }
        const idx = day.assignments.indexOf(assignment);
        day.assignments[idx] = rerollAssignment(group, day, assignment);
      }
      return;
    }

    case "dispute": {
      const { day, assignment } = findAssignment(group, action.missionId);
      if (day.key >= today) throw new GameError("You can only dispute missions after they're revealed");
      if (assignment.playerId === player.id) throw new GameError("You can't dispute your own mission");
      if (assignment.status !== "completed") throw new GameError("Only completed missions can be disputed");
      const i = assignment.disputes.indexOf(player.id);
      if (i >= 0) assignment.disputes.splice(i, 1);
      else assignment.disputes.push(player.id);
      return;
    }

    case "settings": {
      if (!player.isHost) throw new GameError("Only the squad leader can change settings", 403);
      group.settings = cleanSettings(action.settings, group.settings);
      ensureToday(group, now);
      return;
    }

    case "kick": {
      if (!player.isHost) throw new GameError("Only the squad leader can remove agents", 403);
      if (action.playerId === player.id) throw new GameError("You can't remove yourself");
      const before = group.players.length;
      group.players = group.players.filter((p) => p.id !== action.playerId);
      if (group.players.length === before) throw new GameError("Agent not found", 404);
      // Drop their unfinished missions for today; history stays.
      const day = group.days[today];
      if (day) day.assignments = day.assignments.filter((a) => a.playerId !== action.playerId || a.status === "completed");
      return;
    }

    case "skipDay": {
      if (!devToolsEnabled) throw new GameError("Time travel is disabled", 403);
      if (!player.isHost) throw new GameError("Only the squad leader can time travel", 403);
      // Jump to one minute after the next drop → today is revealed, tomorrow's missions are dealt.
      const jump = msUntilNextDrop(now, group.settings.timezone, group.settings.dropHour) + 60_000;
      group.devOffsetMs = (group.devOffsetMs ?? 0) + jump;
      ensureToday(group, groupNow(group));
      return;
    }

    default:
      throw new GameError("Unknown action");
  }
}

// ---------- read model ----------

export function buildView(group: Group, me: Player, now: Date): GroupView {
  const today = todayKey(group, now);
  const playerIds = new Set(group.players.map((p) => p.id));
  const todayDay = group.days[today];
  const todays = todayDay?.assignments ?? [];

  const myToday = todays.filter((a) => a.playerId === me.id);
  const usedReroll = myToday.some((a) => a.rerolled);

  const squad = group.players.map((p) => {
    const mine = todays.filter((a) => a.playerId === p.id);
    return { playerId: p.id, completed: mine.filter((a) => a.status === "completed").length, total: mine.length };
  });

  // Past days are revealed to everyone.
  const pastKeys = Object.keys(group.days).filter((k) => k < today).sort().reverse();
  const history: HistoryDay[] = pastKeys.map((key) => {
    const day = group.days[key];
    const scores: Record<string, number> = {};
    for (const a of day.assignments) scores[a.playerId] = (scores[a.playerId] ?? 0) + pointsFor(group, a);
    const best = Math.max(0, ...Object.values(scores));
    const winners = best > 0 ? Object.keys(scores).filter((id) => scores[id] === best) : [];
    return {
      key,
      scores,
      winners,
      missions: day.assignments.map((a) => ({
        id: a.id,
        playerId: a.playerId,
        text: a.text,
        difficulty: a.difficulty,
        status: a.status,
        note: a.note,
        disputes: a.disputes,
        voided: isVoided(group, a),
        points: pointsFor(group, a),
      })),
    };
  });

  const leaderboard: LeaderboardRow[] = group.players.map((p) => {
    let wins = 0, points = 0, completed = 0, assigned = 0, streak = 0;
    let streakBroken = false;
    for (const h of history) {
      if (h.winners.includes(p.id)) wins++;
      const mine = h.missions.filter((m) => m.playerId === p.id);
      if (mine.length === 0) continue;
      assigned += mine.length;
      const valid = mine.filter((m) => m.points > 0);
      completed += valid.length;
      points += valid.reduce((s, m) => s + m.points, 0);
      if (!streakBroken) {
        if (valid.length > 0) streak++;
        else streakBroken = true;
      }
    }
    // Today counts towards points live (it can't be disputed yet).
    const mineToday = todays.filter((a) => a.playerId === p.id);
    assigned += mineToday.length;
    const doneToday = mineToday.filter((a) => a.status === "completed");
    completed += doneToday.length;
    points += doneToday.reduce((s, a) => s + a.difficulty, 0);
    if (doneToday.length > 0) streak++;
    return { playerId: p.id, wins, points, completed, assigned, streak };
  });
  leaderboard.sort((a, b) => b.wins - a.wins || b.points - a.points || b.completed - a.completed);

  return {
    code: group.code,
    name: group.name,
    settings: group.settings,
    players: group.players.map(toPublic),
    me: toPublic(me),
    today: {
      key: today,
      isMissionDay: isMissionDay(group, today),
      msUntilNextDrop: msUntilNextDrop(now, group.settings.timezone, group.settings.dropHour),
      missions: myToday.map((a) => ({
        id: a.id,
        text: a.text,
        difficulty: a.difficulty,
        status: a.status,
        note: a.note,
        rerolled: a.rerolled,
        canReroll: !usedReroll && a.status === "active",
      })),
      squad,
      disputeThreshold: disputeThreshold(group),
    },
    // Past players (kicked) may still appear in history; keep only known ids in winners display.
    history: history.map((h) => ({ ...h, winners: h.winners.filter((id) => playerIds.has(id)) })),
    leaderboard,
    dev: devToolsEnabled ? { offsetMs: group.devOffsetMs ?? 0 } : null,
  };
}

/** Minimal info for the join screen (no secrets). */
export function publicInfo(group: Group) {
  return {
    code: group.code,
    name: group.name,
    players: group.players.map((p) => p.name),
    settings: { missionsPerDay: group.settings.missionsPerDay, dropHour: group.settings.dropHour },
  };
}
