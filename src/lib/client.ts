"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { GroupSettings, GroupView } from "./types";

// ---------- Local sessions (which squads this browser has joined) ----------

export interface Session {
  code: string;
  token: string;
  playerId: string;
  groupName: string;
  playerName: string;
}

const KEY = "secret-mission:sessions";
const EVENT = "secret-mission:sessions-changed";

function readRaw(): string {
  return localStorage.getItem(KEY) ?? "{}";
}

function readAll(): Record<string, Session> {
  try {
    return JSON.parse(readRaw());
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, Session>) {
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new Event(EVENT));
}

export function saveSession(s: Session) {
  writeAll({ ...readAll(), [s.code]: s });
}

export function forgetSession(code: string) {
  const all = readAll();
  delete all[code];
  writeAll(all);
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** All sessions, or `null` during server render / before hydration. */
export function useSessions(): Record<string, Session> | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => {
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as Record<string, Session>;
    } catch {
      return {};
    }
  }, [raw]);
}

// ---------- API ----------

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.token) headers["x-player-token"] = init.token;
  const res = await fetch(url, { ...init, headers, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  return data as T;
}

export interface PublicGroup {
  code: string;
  name: string;
  players: string[];
  settings: { missionsPerDay: number; dropHour: number };
}

export type GroupResponse = { member: true; view: GroupView } | { member: false; group: PublicGroup };

export const api = {
  createGroup: (body: { groupName: string; playerName: string; settings: Partial<GroupSettings> }) =>
    call<{ code: string; token: string; playerId: string }>("/api/groups", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  joinGroup: (code: string, playerName: string) =>
    call<{ code: string; token: string; playerId: string }>(`/api/groups/${encodeURIComponent(code)}/join`, {
      method: "POST",
      body: JSON.stringify({ playerName }),
    }),
  getGroup: (code: string, token?: string) =>
    call<GroupResponse>(`/api/groups/${encodeURIComponent(code)}`, { token }),
  action: (code: string, token: string, action: Record<string, unknown>) =>
    call<{ member: true; view: GroupView }>(`/api/groups/${encodeURIComponent(code)}`, {
      method: "POST",
      token,
      body: JSON.stringify(action),
    }),
};

// ---------- formatting ----------

export function formatHour(h: number) {
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${suffix}`;
}

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export const DIFFICULTY = {
  1: { label: "Easy", className: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10" },
  2: { label: "Medium", className: "text-amber-300 border-amber-400/40 bg-amber-400/10" },
  3: { label: "Hard", className: "text-rose-300 border-rose-400/40 bg-rose-400/10" },
} as const;
