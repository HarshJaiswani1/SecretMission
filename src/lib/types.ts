// ---------- Stored data ----------

export type MissionStatus = "active" | "completed";

export interface Player {
  id: string;
  name: string;
  /** Secret token proving "I am this player". Never sent to other players. */
  token: string;
  isHost: boolean;
  joinedAt: string;
}

export interface Assignment {
  id: string;
  playerId: string;
  templateId: string;
  /** Fully rendered mission text, e.g. "Get Priya to say the word “Monday”." */
  text: string;
  targetId: string | null;
  difficulty: 1 | 2 | 3;
  status: MissionStatus;
  completedAt: string | null;
  /** The agent's debrief: how they pulled it off. Revealed when the day ends. */
  note: string;
  /** Player ids who think the claim is bogus. Only possible after reveal. */
  disputes: string[];
  rerolled: boolean;
}

export interface GameDay {
  key: string; // YYYY-MM-DD (game day, starts at the group's drop hour)
  generatedAt: string;
  assignments: Assignment[];
}

export interface GroupSettings {
  missionsPerDay: number; // 1–3
  dropHour: number; // 0–23, local to the group's timezone
  weekdaysOnly: boolean;
  timezone: string; // IANA, e.g. "Asia/Kolkata"
}

export interface Group {
  code: string;
  name: string;
  createdAt: string;
  settings: GroupSettings;
  players: Player[];
  days: Record<string, GameDay>;
  /** Dev-only time travel: how far this squad's clock is ahead of real time. */
  devOffsetMs?: number;
}

// ---------- What the API sends to a player ----------

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
}

export interface MyMission {
  id: string;
  text: string;
  difficulty: 1 | 2 | 3;
  status: MissionStatus;
  note: string;
  rerolled: boolean;
  canReroll: boolean;
}

export interface SquadStatus {
  playerId: string;
  completed: number;
  total: number;
}

export interface RevealedMission {
  id: string;
  playerId: string;
  text: string;
  difficulty: 1 | 2 | 3;
  status: MissionStatus;
  note: string;
  disputes: string[];
  voided: boolean;
  points: number;
}

export interface HistoryDay {
  key: string;
  missions: RevealedMission[];
  winners: string[]; // player ids
  scores: Record<string, number>;
}

export interface LeaderboardRow {
  playerId: string;
  wins: number;
  points: number;
  completed: number;
  assigned: number;
  streak: number; // consecutive finished days with at least one valid completion
}

export interface GroupView {
  code: string;
  name: string;
  settings: GroupSettings;
  players: PublicPlayer[];
  me: PublicPlayer;
  today: {
    key: string;
    isMissionDay: boolean;
    msUntilNextDrop: number;
    missions: MyMission[];
    squad: SquadStatus[];
    disputeThreshold: number;
  };
  history: HistoryDay[];
  leaderboard: LeaderboardRow[];
  /** Present when time-travel dev tools are enabled on the server. */
  dev: { offsetMs: number } | null;
}
