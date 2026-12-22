import { randomInt } from "node:crypto";
import type { Assignment, GameDay, Group } from "./types";

/**
 * Mission templates.
 *  {target} → another member of the squad (mission needs ≥2 players)
 *  {word}   → a random word from WORDS
 *  {phrase} → a random phrase from PHRASES
 *  {topic}  → a random conversation topic from TOPICS
 */
export interface MissionTemplate {
  id: string;
  text: string;
  difficulty: 1 | 2 | 3;
}

export const WORDS = [
  "Monday", "banana", "pineapple", "spaghetti", "honestly", "dinosaur", "avocado",
  "penguin", "spreadsheet", "volcano", "croissant", "bamboozle", "llama", "marshmallow",
  "lasagna", "kangaroo", "disco", "pickle", "submarine", "wizard", "tornado", "noodles",
  "flamingo", "broccoli", "ninja", "waffle", "jellyfish", "pancake", "moustache", "zombie",
];

export const PHRASES = [
  "It is what it is", "Living the dream", "Plot twist", "That's what she said",
  "Back in my day", "Let's circle back", "Not gonna lie", "Big if true",
  "No cap", "Same energy", "Main character energy", "Low-key",
];

export const TOPICS = [
  "pineapple on pizza", "whether a hot dog is a sandwich", "the best Bollywood movie",
  "cats vs dogs", "the best biryani in town", "aliens", "the ideal holiday destination",
  "whether cereal is soup", "the worst movie ever made", "who would survive a zombie apocalypse",
];

export const TEMPLATES: MissionTemplate[] = [
  // --- Make someone say something ---
  { id: "say-word-target", text: "Get {target} to say the word “{word}”.", difficulty: 2 },
  { id: "say-word-anyone", text: "Get anyone to say the word “{word}” — without saying it yourself first.", difficulty: 1 },
  { id: "say-phrase-target", text: "Get {target} to say “{phrase}” (exact words).", difficulty: 3 },
  { id: "say-your-name", text: "Get {target} to say your full name out loud.", difficulty: 2 },
  { id: "say-yes-3", text: "Get {target} to say “yes” to three questions in a row.", difficulty: 1 },
  { id: "sing", text: "Get {target} to sing (or hum) at least one line of any song.", difficulty: 3 },

  // --- Find out a secret ---
  { id: "dinner", text: "Find out what {target} ate for dinner last night — without asking directly.", difficulty: 2 },
  { id: "breakfast", text: "Find out what {target} had for breakfast today.", difficulty: 1 },
  { id: "first-concert", text: "Find out the first concert or live show {target} ever went to.", difficulty: 2 },
  { id: "nickname", text: "Find out {target}'s childhood nickname.", difficulty: 3 },
  { id: "phone-wallpaper", text: "Find out what {target}'s phone wallpaper is.", difficulty: 2 },
  { id: "fav-movie", text: "Find out {target}'s all-time favourite movie — without asking about movies.", difficulty: 2 },
  { id: "dream-job", text: "Find out what {target} wanted to be when they were 8 years old.", difficulty: 2 },
  { id: "weekend", text: "Find out exactly what {target} did last Saturday night.", difficulty: 1 },
  { id: "screen-time", text: "Find out {target}'s daily screen time.", difficulty: 3 },
  { id: "last-search", text: "Find out the last thing {target} searched on Google or YouTube.", difficulty: 3 },
  { id: "pet-name", text: "Find out the name of {target}'s first pet (or the pet they always wanted).", difficulty: 2 },

  // --- Make someone do something ---
  { id: "high-five", text: "Get {target} to give you a high five.", difficulty: 1 },
  { id: "laugh", text: "Make {target} laugh out loud — a real laugh, not a polite one.", difficulty: 1 },
  { id: "photo-desk", text: "Get {target} to send you a photo of their desk or workspace.", difficulty: 2 },
  { id: "recommend-movie", text: "Get {target} to recommend you a movie or show.", difficulty: 1 },
  { id: "bring-water", text: "Get {target} to bring you a glass of water or a cup of tea/coffee.", difficulty: 3 },
  { id: "teach", text: "Get {target} to teach you something (a word, a trick, a shortcut).", difficulty: 2 },
  { id: "sticker-emoji", text: "Get {target} to react to one of your messages with 🦄.", difficulty: 3 },
  { id: "story-childhood", text: "Get {target} to tell you a story from their school days.", difficulty: 2 },
  { id: "change-seat", text: "Get {target} to swap seats or places with you.", difficulty: 2 },
  { id: "agree-wrong", text: "Get {target} to agree that {topic} is a serious life decision.", difficulty: 2 },

  // --- Do something sneaky yourself ---
  { id: "word-3-times", text: "Slip the word “{word}” into three different conversations today without anyone noticing.", difficulty: 2 },
  { id: "debate", text: "Start a debate between at least two people about {topic}.", difficulty: 2 },
  { id: "compliment-chain", text: "Compliment three different people today and get each one to compliment you back.", difficulty: 2 },
  { id: "fake-fact", text: "Convince {target} of a (harmless) made-up fact for at least one minute.", difficulty: 3 },
  { id: "same-outfit", text: "Get {target} to notice and comment on something you're wearing.", difficulty: 2 },
  { id: "phrase-in-chat", text: "Use the phrase “{phrase}” in a group chat and get at least one reply that uses it back.", difficulty: 3 },
  { id: "group-photo", text: "Get at least three people into a selfie with you.", difficulty: 2 },
  { id: "mirror", text: "Copy {target}'s gestures for two minutes in a conversation without getting caught.", difficulty: 3 },
  { id: "plans", text: "Get {target} to make plans with you (lunch, coffee, a call) for this week.", difficulty: 1 },
  { id: "ask-advice", text: "Get {target} to give you advice about {topic}.", difficulty: 1 },
  { id: "rate", text: "Get {target} to rate something on a scale of 1 to 10.", difficulty: 1 },
  { id: "spell", text: "Get {target} to spell the word “{word}” for you.", difficulty: 3 },
];

const TEMPLATE_BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export function templateNeedsTarget(t: MissionTemplate) {
  return t.text.includes("{target}");
}

function pick<T>(arr: readonly T[]): T {
  return arr[randomInt(arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newId(len = 12): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < len; i++) s += alphabet[randomInt(alphabet.length)];
  return s;
}

/** Template ids this player has had in the last `lookback` game days. */
function recentTemplatesFor(group: Group, playerId: string, beforeKey: string, lookback = 10): Set<string> {
  const keys = Object.keys(group.days)
    .filter((k) => k < beforeKey)
    .sort()
    .slice(-lookback);
  const used = new Set<string>();
  for (const k of keys) {
    for (const a of group.days[k].assignments) if (a.playerId === playerId) used.add(a.templateId);
  }
  return used;
}

/**
 * Pick a fresh mission for one player.
 * Rules: never the same template twice in the squad on the same day, avoid
 * templates the player had recently, and spread the targets around.
 */
function buildAssignment(group: Group, day: GameDay, playerId: string, extraExclude: string[] = []): Assignment {
  const others = group.players.filter((p) => p.id !== playerId);
  const takenToday = new Set(day.assignments.map((a) => a.templateId));
  extraExclude.forEach((id) => takenToday.add(id));
  const recent = recentTemplatesFor(group, playerId, day.key);

  const eligible = TEMPLATES.filter((t) => others.length > 0 || !templateNeedsTarget(t));
  const tiers = [
    eligible.filter((t) => !takenToday.has(t.id) && !recent.has(t.id)),
    eligible.filter((t) => !takenToday.has(t.id)),
    eligible,
  ];
  const pool = tiers.find((t) => t.length > 0)!;
  const template = pick(pool);

  let targetId: string | null = null;
  let text = template.text;
  if (templateNeedsTarget(template)) {
    // Prefer someone who isn't already a target today, so missions don't all pile on one person.
    const targetCounts = new Map<string, number>();
    for (const a of day.assignments) if (a.targetId) targetCounts.set(a.targetId, (targetCounts.get(a.targetId) ?? 0) + 1);
    const ownTargets = new Set(day.assignments.filter((a) => a.playerId === playerId).map((a) => a.targetId));
    const candidates = shuffle(others).sort((a, b) => {
      const ownA = ownTargets.has(a.id) ? 1 : 0;
      const ownB = ownTargets.has(b.id) ? 1 : 0;
      if (ownA !== ownB) return ownA - ownB;
      return (targetCounts.get(a.id) ?? 0) - (targetCounts.get(b.id) ?? 0);
    });
    const target = candidates[0];
    targetId = target.id;
    text = text.replaceAll("{target}", target.name);
  }
  text = text
    .replaceAll("{word}", pick(WORDS))
    .replaceAll("{phrase}", pick(PHRASES))
    .replaceAll("{topic}", pick(TOPICS));

  return {
    id: newId(),
    playerId,
    templateId: template.id,
    text,
    targetId,
    difficulty: template.difficulty,
    status: "active",
    completedAt: null,
    note: "",
    disputes: [],
    rerolled: false,
  };
}

/** Make sure every player has their missions for this day. Returns true if anything changed. */
export function fillDay(group: Group, day: GameDay): boolean {
  let changed = false;
  // Random order so nobody always gets "first pick" of targets.
  for (const player of shuffle(group.players)) {
    const have = day.assignments.filter((a) => a.playerId === player.id).length;
    for (let i = have; i < group.settings.missionsPerDay; i++) {
      day.assignments.push(buildAssignment(group, day, player.id));
      changed = true;
    }
  }
  return changed;
}

export function rerollAssignment(group: Group, day: GameDay, assignment: Assignment): Assignment {
  const others = day.assignments.filter((a) => a.id !== assignment.id);
  const fresh = buildAssignment(group, { ...day, assignments: others }, assignment.playerId, [assignment.templateId]);
  return { ...fresh, id: assignment.id, rerolled: true };
}

export function templateById(id: string) {
  return TEMPLATE_BY_ID.get(id);
}
