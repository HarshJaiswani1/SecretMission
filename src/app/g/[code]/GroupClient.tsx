"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AgentLoader, Avatar, Button, Card, Field, IncognitoIcon, SectionLabel, Segmented, Select, Stamp, TextArea, Toggle, cx } from "@/components/ui";
import {
  ApiError,
  DIFFICULTY,
  api,
  forgetSession,
  formatDuration,
  formatHour,
  useSessions,
  type Session,
} from "@/lib/client";
import { prettyDay } from "@/lib/time";
import type { GroupView, HistoryDay, MyMission } from "@/lib/types";

type Tab = "today" | "board" | "history" | "squad";
type Act = (action: Record<string, unknown>) => Promise<boolean>;

export default function GroupClient() {
  const { code: rawCode } = useParams<{ code: string }>();
  const code = rawCode.toUpperCase();
  const sessions = useSessions();
  const session = sessions?.[code];

  if (sessions === null) return <Splash />;
  if (!session) {
    return (
      <main className="pt-safe mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Card className="text-center">
          <IncognitoIcon className="mx-auto size-14 text-stone-500" />
          <h1 className="mt-4 text-xl font-semibold text-stone-50">You&apos;re not in this squad</h1>
          <p className="mt-2 text-sm text-stone-400">
            Not on this device, anyway. Join squad <span className="font-mono text-amber-300">{code}</span> to get your missions.
          </p>
          <div className="mt-6 space-y-2">
            <Link href={`/join/${code}`} className="block"><Button size="lg" className="w-full">Join squad</Button></Link>
            <Link href="/" className="block"><Button variant="subtle" className="w-full">Home</Button></Link>
          </div>
        </Card>
      </main>
    );
  }
  return <Dashboard key={code} session={session} />;
}

function Splash() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center">
      <AgentLoader />
    </main>
  );
}

// ======================================================================
// Shell: sticky header, content, bottom tab bar
// ======================================================================

function Dashboard({ session }: { session: Session }) {
  const router = useRouter();
  const [view, setView] = useState<GroupView | null>(null);
  const [toast, setToast] = useState("");
  const [tab, setTab] = useState<Tab>("today");
  const [fetchedAt, setFetchedAt] = useState(0);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await api.getGroup(session.code, session.token);
      if (!res.member) throw new ApiError("You're not a member of this squad", 401);
      setView(res.view);
      setFetchedAt(Date.now());
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
        forgetSession(session.code);
        router.replace(err.status === 401 ? `/join/${session.code}` : "/");
        return;
      }
      setToast((err as Error).message);
    }
  }, [session, router]);

  // Initial load, polling, and refresh when the app comes back to the foreground.
  useEffect(() => {
    const first = setTimeout(load, 0);
    const poll = setInterval(load, 30_000);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [load]);

  // Clock for the countdown.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-hide toasts.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const remaining = view && now ? view.today.msUntilNextDrop - (now - fetchedAt) : null;
  const dropReloadRef = useRef(false);
  useEffect(() => {
    if (remaining !== null && remaining <= 0 && !dropReloadRef.current) {
      dropReloadRef.current = true;
      load().finally(() => (dropReloadRef.current = false));
    }
  }, [remaining, load]);

  const act: Act = useCallback(
    async (action) => {
      try {
        const res = await api.action(session.code, session.token, action);
        setView(res.view);
        setFetchedAt(Date.now());
        return true;
      } catch (err) {
        setToast((err as Error).message);
        return false;
      }
    },
    [session],
  );

  const switchTab = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  if (!view) return <Splash />;

  const names = Object.fromEntries(view.players.map((p) => [p.id, p.name]));
  const pendingToday = view.today.missions.filter((m) => m.status === "active").length;

  return (
    <div className="flex flex-1 flex-col">
      {/* Header */}
      <header className="pt-safe sticky top-0 z-20 border-b border-white/5 bg-stone-950/75 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-md items-center gap-2 px-2 pb-2.5">
          <Link href="/" aria-label="All squads" className="flex size-11 shrink-0 items-center justify-center rounded-full text-2xl text-stone-400 active:bg-white/5">
            ‹
          </Link>
          <IncognitoIcon className="size-7 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-semibold text-stone-50">{view.name}</h1>
            <p className="truncate text-xs text-stone-500">
              Agent {view.me.name}
              {view.me.isHost && " · leader"}
            </p>
          </div>
          <div className="mr-2 shrink-0 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-right">
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-amber-200/70">Next drop</div>
            <div className="font-mono text-sm leading-tight text-amber-300 tabular-nums">
              {remaining !== null ? formatDuration(remaining) : "—"}
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main key={tab} className="pb-tabbar animate-rise mx-auto w-full max-w-md flex-1 px-4 pt-5">
        {tab === "today" && <TodayTab view={view} names={names} act={act} />}
        {tab === "board" && <LeaderboardTab view={view} names={names} />}
        {tab === "history" && <HistoryTab view={view} names={names} act={act} />}
        {tab === "squad" && <SquadTab view={view} act={act} session={session} />}
      </main>

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}>
          <p role="alert" className="animate-rise max-w-sm rounded-2xl border border-rose-400/30 bg-stone-900/95 px-4 py-3 text-sm text-rose-200 shadow-2xl backdrop-blur">
            {toast}
          </p>
        </div>
      )}

      {/* Bottom tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-stone-950/85 backdrop-blur-xl">
        <div className="mx-auto grid max-w-md grid-cols-4">
          <TabButton active={tab === "today"} onClick={() => switchTab("today")} label="Missions" badge={pendingToday} icon={<IconTarget />} />
          <TabButton active={tab === "board"} onClick={() => switchTab("board")} label="Ranks" icon={<IconTrophy />} />
          <TabButton active={tab === "history"} onClick={() => switchTab("history")} label="Revealed" icon={<IconEye />} />
          <TabButton active={tab === "squad"} onClick={() => switchTab("squad")} label="Squad" icon={<IconUsers />} />
        </div>
      </nav>
    </div>
  );
}

function TabButton({ active, onClick, label, icon, badge }: { active: boolean; onClick: () => void; label: string; icon: ReactNode; badge?: number }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition", active ? "text-amber-300" : "text-stone-500 active:text-stone-300")}
    >
      <span className={cx("relative flex h-7 w-12 items-center justify-center rounded-full transition", active && "bg-amber-400/15")}>
        {icon}
        {!!badge && (
          <span className="absolute -top-0.5 right-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">{badge}</span>
        )}
      </span>
      {label}
    </button>
  );
}

// ======================================================================
// Missions (today)
// ======================================================================

function TodayTab({ view, names, act }: { view: GroupView; names: Record<string, string>; act: Act }) {
  const { today } = view;
  const doneCount = today.missions.filter((m) => m.status === "completed").length;

  return (
    <div className="space-y-7">
      {!today.isMissionDay ? (
        <Card className="py-10 text-center">
          <IncognitoIcon className="mx-auto size-14 rotate-[-8deg] text-stone-500" />
          <h2 className="mt-4 text-lg font-semibold text-stone-50">Weekend. Agents are off duty.</h2>
          <p className="mt-1 text-sm text-stone-400">Missions resume next weekday at {formatHour(view.settings.dropHour)}.</p>
        </Card>
      ) : (
        <section>
          <SectionLabel right={prettyDay(today.key)}>
            Your mission{today.missions.length > 1 ? "s" : ""}
            {today.missions.length > 1 && ` · ${doneCount}/${today.missions.length}`}
          </SectionLabel>
          <div className="space-y-4">
            {today.missions.map((m, i) => (
              <MissionCard key={m.id} mission={m} index={i + 1} act={act} />
            ))}
          </div>
        </section>
      )}

      {view.players.length < 2 && (
        <InviteCard code={view.code} compact />
      )}

      {today.isMissionDay && view.players.length > 1 && (
        <section>
          <SectionLabel right="Missions stay hidden">Field report</SectionLabel>
          <Card className="divide-y divide-white/5 p-0">
            {today.squad.map((s) => {
              const allDone = s.total > 0 && s.completed === s.total;
              return (
                <div key={s.playerId} className="flex items-center gap-3 px-4 py-3">
                  <Avatar name={names[s.playerId] ?? "?"} />
                  <span className={cx("min-w-0 flex-1 truncate text-[15px]", s.playerId === view.me.id ? "text-amber-300" : "text-stone-200")}>
                    {names[s.playerId]}
                    {s.playerId === view.me.id && <span className="ml-1.5 text-xs text-stone-500">you</span>}
                  </span>
                  {allDone ? (
                    <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-medium text-emerald-300">✓ Done</span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      {Array.from({ length: s.total }, (_, i) => (
                        <span key={i} className={cx("size-2.5 rounded-full", i < s.completed ? "bg-emerald-400" : "bg-white/15")} />
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
          </Card>
          <p className="mt-2.5 px-1 text-xs leading-relaxed text-stone-500">
            Everyone can see who&apos;s finished, not what their mission was. All missions are revealed after the next drop.
          </p>
        </section>
      )}
    </div>
  );
}

function MissionCard({ mission, index, act }: { mission: MyMission; index: number; act: Act }) {
  const [revealed, setRevealed] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const diff = DIFFICULTY[mission.difficulty];
  const done = mission.status === "completed";

  async function run(action: Record<string, unknown>) {
    setBusy(true);
    const ok = await act(action);
    setBusy(false);
    return ok;
  }

  return (
    <>
      <div
        className={cx(
          "relative overflow-hidden rounded-3xl border p-5",
          done
            ? "border-emerald-400/30 bg-gradient-to-b from-emerald-400/[0.08] to-stone-900/60"
            : "border-amber-400/20 bg-gradient-to-b from-amber-400/[0.07] to-stone-900/60",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] tracking-[0.2em] text-stone-500">FILE #{String(index).padStart(2, "0")}</span>
          {done ? <Stamp tone="green">Accomplished</Stamp> : <Stamp>Classified</Stamp>}
        </div>

        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="mt-4 block min-h-28 w-full rounded-2xl text-left"
          aria-label={revealed ? "Hide mission" : "Reveal mission"}
        >
          <p className={cx("font-type text-[23px] leading-snug text-stone-50 transition duration-300", !revealed && "redacted")}>
            {mission.text}
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 text-xs text-stone-500">
            {revealed ? "👁 Tap to hide" : "🔒 Tap to reveal. Check nobody's looking"}
          </span>
        </button>

        <div className="mt-4 flex items-center gap-2">
          <span className={cx("rounded-full border px-2.5 py-1 text-xs font-medium", diff.className)}>
            {diff.label} · +{mission.difficulty}
          </span>
          {mission.rerolled && <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-stone-500">↻ Rerolled</span>}
        </div>

        {done && mission.note && (
          <p className="mt-4 border-l-2 border-emerald-400/50 bg-black/30 px-4 py-3 text-sm leading-relaxed text-stone-300">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">{"//"} Your debrief</span>
            <span className="font-type text-[15px]">{mission.note}</span>
          </p>
        )}

        <div className="mt-5 space-y-2">
          {!done ? (
            <Button size="lg" className="w-full" onClick={() => setSheet(true)} disabled={busy}>
              ✓ Mission accomplished
            </Button>
          ) : (
            <Button variant="subtle" className="w-full" onClick={() => run({ type: "undo", missionId: mission.id })} disabled={busy}>
              Undo. I haven&apos;t finished yet
            </Button>
          )}
          {mission.canReroll && (
            <Button
              variant="ghost"
              className="w-full"
              disabled={busy}
              onClick={() => {
                if (confirm("Swap this mission for a new one? You only get one reroll per day.")) {
                  setRevealed(false);
                  run({ type: "reroll", missionId: mission.id });
                }
              }}
            >
              ↻ Reroll mission <span className="text-stone-500">(1 per day)</span>
            </Button>
          )}
        </div>
      </div>

      {sheet && (
        <CompleteSheet
          mission={mission}
          busy={busy}
          onClose={() => setSheet(false)}
          onSubmit={async (note) => {
            if (await run({ type: "complete", missionId: mission.id, note })) setSheet(false);
          }}
        />
      )}
    </>
  );
}

/** Bottom sheet for logging a completed mission. */
function CompleteSheet({ mission, busy, onClose, onSubmit }: { mission: MyMission; busy: boolean; onClose: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  // Portal to <body> so the sheet sits above the header and tab bar
  // (the animated tab content would otherwise trap it in its own layer).
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Log mission">
      <button aria-label="Close" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(note);
        }}
        className="pb-safe animate-rise relative w-full max-w-md rounded-t-[2rem] border-t border-white/10 bg-stone-900"
      >
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-white/15" />
        <div className="space-y-4 p-5">
          <div>
            <div className="flex items-center gap-3">
              <IncognitoIcon className="size-9 shrink-0 text-emerald-400" />
              <h2 className="text-xl font-semibold text-stone-50">Mission accomplished?</h2>
            </div>
            <p className="font-type mt-3 border-l-2 border-amber-400/50 pl-3 text-[15px] text-stone-300">{mission.text}</p>
          </div>
          <Field label="Debrief" hint="How did you pull it off? Your squad reads this when missions are revealed. Make it convincing.">
            <TextArea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              rows={4}
              autoFocus
              placeholder="Asked Rahul what day the sprint review was. He said Monday."
            />
          </Field>
          <div className="flex justify-end px-1 font-mono text-[11px] text-stone-600">{note.length}/280</div>
          <Button type="submit" variant="success" size="lg" className="w-full" disabled={busy}>
            {busy ? "Logging…" : `Log it · +${mission.difficulty} pt${mission.difficulty > 1 ? "s" : ""}`}
          </Button>
          <Button type="button" variant="subtle" className="w-full" onClick={onClose}>Not yet</Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

// ======================================================================
// Leaderboard
// ======================================================================

function LeaderboardTab({ view, names }: { view: GroupView; names: Record<string, string> }) {
  const rows = view.leaderboard;
  const finishedDays = view.history.length;
  const podium = rows.length >= 2 ? rows.slice(0, 3) : [];
  const rest = rows.slice(podium.length);

  return (
    <div className="space-y-6">
      {podium.length > 0 && (
        <section className="grid grid-cols-3 items-end gap-2 pt-2">
          {/* Order on screen: 2nd, 1st, 3rd */}
          {[podium[1], podium[0], podium[2]].map((row, i) => {
            if (!row) return <div key={`empty-${i}`} />;
            const place = row === podium[0] ? 1 : row === podium[1] ? 2 : 3;
            const height = place === 1 ? "h-28" : place === 2 ? "h-20" : "h-14";
            const medal = ["🥇", "🥈", "🥉"][place - 1];
            return (
              <div key={row.playerId} className="flex min-w-0 flex-col items-center">
                <div className="relative">
                  <Avatar name={names[row.playerId] ?? "?"} className={cx(place === 1 ? "size-16 text-2xl" : "size-12 text-lg", row.playerId === view.me.id && "ring-2 ring-amber-400")} />
                  <span className="absolute -right-1 -bottom-1 text-xl">{medal}</span>
                </div>
                <span className="mt-2 w-full truncate text-center text-sm font-medium text-stone-100">{names[row.playerId]}</span>
                <span className="text-xs text-stone-500">
                  {row.wins} win{row.wins === 1 ? "" : "s"} · {row.points} pts
                </span>
                <div
                  className={cx(
                    "mt-2 flex w-full items-start justify-center rounded-t-2xl border border-b-0 pt-2 font-mono text-lg font-bold",
                    height,
                    place === 1 ? "border-amber-400/30 bg-amber-400/15 text-amber-300" : "border-white/10 bg-white/[0.04] text-stone-400",
                  )}
                >
                  {place}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <Card className="divide-y divide-white/5 p-0">
        {(podium.length ? rest : rows).map((row, i) => {
          const rank = i + 1 + podium.length;
          return (
            <div key={row.playerId} className={cx("flex items-center gap-3 px-4 py-3", row.playerId === view.me.id && "bg-amber-400/[0.06]")}>
              <span className="w-5 text-center font-mono text-sm text-stone-500">{rank}</span>
              <Avatar name={names[row.playerId] ?? "?"} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] text-stone-100">{names[row.playerId]}</div>
                <div className="text-xs text-stone-500">
                  {row.completed}/{row.assigned} done{row.streak > 0 && ` · 🔥 ${row.streak}`}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[15px] text-amber-300">{row.wins} 🏆</div>
                <div className="font-mono text-xs text-stone-500">{row.points} pts</div>
              </div>
            </div>
          );
        })}
        {podium.length > 0 && rest.length === 0 && (
          <p className="px-4 py-3 text-center text-xs text-stone-500">That&apos;s the whole squad.</p>
        )}
      </Card>

      {podium.length > 0 && (
        <Card className="grid grid-cols-3 gap-2 p-4 text-center">
          {podium.map((row) => (
            <div key={row.playerId} className="min-w-0">
              <div className="truncate text-xs text-stone-500">{names[row.playerId]}</div>
              <div className="mt-1 font-mono text-sm text-stone-200">{row.completed}/{row.assigned}</div>
              <div className="text-[11px] text-stone-500">{row.streak > 0 ? `🔥 ${row.streak} streak` : "no streak"}</div>
            </div>
          ))}
        </Card>
      )}

      <p className="px-1 text-xs leading-relaxed text-stone-500">
        Ranked by <span className="text-stone-300">days won</span>, then points. The top scorer each day wins it (Easy 1 ·
        Medium 2 · Hard 3).{" "}
        {finishedDays === 0 ? "First winner is crowned after the next drop." : `${finishedDays} day${finishedDays > 1 ? "s" : ""} played.`}
      </p>
    </div>
  );
}

// ======================================================================
// Revealed history
// ======================================================================

function HistoryTab({ view, names, act }: { view: GroupView; names: Record<string, string>; act: Act }) {
  if (view.history.length === 0) {
    return (
      <Card className="py-10 text-center">
        <IncognitoIcon className="mx-auto size-14 text-stone-500" />
        <h2 className="mt-4 font-semibold text-stone-50">Nothing declassified yet</h2>
        <p className="mt-1 text-sm text-stone-400">
          Today&apos;s missions are revealed after the next drop at {formatHour(view.settings.dropHour)}.
        </p>
      </Card>
    );
  }
  const t = view.today.disputeThreshold;
  return (
    <div className="space-y-4">
      <p className="px-1 text-xs leading-relaxed text-stone-500">
        Think someone faked it? Tap <span className="text-rose-300">🚩 Dispute</span>. {t} dispute{t > 1 ? "s" : ""} void{t > 1 ? "" : "s"} a
        mission and remove its points.
      </p>
      {view.history.map((day, i) => (
        <HistoryDayCard key={day.key} day={day} view={view} names={names} act={act} defaultOpen={i === 0} />
      ))}
    </div>
  );
}

function HistoryDayCard({ day, view, names, act, defaultOpen }: { day: HistoryDay; view: GroupView; names: Record<string, string>; act: Act; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const byPlayer = new Map<string, typeof day.missions>();
  for (const m of day.missions) byPlayer.set(m.playerId, [...(byPlayer.get(m.playerId) ?? []), m]);
  const winnerNames = day.winners.map((id) => names[id] ?? "Former agent");

  return (
    <Card className="overflow-hidden p-0">
      <button onClick={() => setOpen((o) => !o)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left active:bg-white/[0.03]" aria-expanded={open}>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-stone-50">{prettyDay(day.key)}</div>
          <div className="truncate text-sm text-amber-300">{winnerNames.length ? `🏆 ${joinNames(winnerNames)}` : <span className="text-stone-500">No winner</span>}</div>
        </div>
        <span className={cx("text-xl text-stone-500 transition", open && "rotate-90")}>›</span>
      </button>

      {open && (
        <div className="space-y-5 border-t border-white/5 px-4 pt-4 pb-5">
          {[...byPlayer.entries()].map(([playerId, missions]) => (
            <div key={playerId}>
              <div className="mb-2 flex items-center gap-2.5">
                <Avatar name={names[playerId] ?? "?"} className="size-7 text-xs" />
                <span className="flex-1 truncate text-sm font-medium text-stone-200">{names[playerId] ?? "Former agent"}</span>
                <span className="font-mono text-xs text-stone-500">{day.scores[playerId] ?? 0} pts</span>
              </div>
              <ul className="space-y-2">
                {missions.map((m) => {
                  const mine = m.playerId === view.me.id;
                  const iDisputed = m.disputes.includes(view.me.id);
                  return (
                    <li key={m.id} className="rounded-2xl border border-white/5 bg-black/25 p-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <p className={cx("font-type text-[15px] leading-snug", m.voided ? "text-stone-500 line-through" : "text-stone-200")}>{m.text}</p>
                        <span
                          className={cx(
                            "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                            m.voided ? "bg-rose-400/15 text-rose-300" : m.status === "completed" ? "bg-emerald-400/15 text-emerald-300" : "bg-white/5 text-stone-500",
                          )}
                        >
                          {m.voided ? "voided" : m.status === "completed" ? `+${m.points}` : "missed"}
                        </span>
                      </div>
                      {m.note && <p className="mt-2 border-l-2 border-white/10 pl-2.5 text-sm leading-relaxed text-stone-400">“{m.note}”</p>}
                      {m.status === "completed" && (m.disputes.length > 0 || !mine) && (
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <span className="min-w-0 truncate text-xs text-rose-300/80">
                            {m.disputes.length > 0 && `🚩 ${m.disputes.map((id) => names[id] ?? "someone").join(", ")}`}
                          </span>
                          {!mine && (
                            <Button
                              size="sm"
                              variant={iDisputed ? "danger" : "ghost"}
                              onClick={() => act({ type: "dispute", missionId: m.id })}
                              className="shrink-0"
                            >
                              {iDisputed ? "Withdraw" : "🚩 Dispute"}
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ======================================================================
// Squad & settings
// ======================================================================

function InviteCard({ code, compact }: { code: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/join/${code}`;
    const text = "Join my squad on Secret Mission. You'll get a secret mission every morning 🕵️";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Secret Mission", text, url });
        return;
      } catch {
        /* user cancelled: fall through to copy */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Card className={cx("text-center", compact && "border-dashed")}>
      {compact && <IncognitoIcon className="mx-auto mb-3 size-10 text-stone-500" />}
      {compact && <p className="mb-3 text-sm text-stone-400">You&apos;re the only agent. Missions get better with targets, so recruit your squad.</p>}
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Squad code</div>
      <div className="mt-1 font-mono text-4xl font-bold tracking-[0.25em] text-amber-300">{code}</div>
      <Button size="lg" className="mt-4 w-full" onClick={share}>
        {copied ? "Link copied ✓" : "Share invite link"}
      </Button>
    </Card>
  );
}

function SquadTab({ view, act, session }: { view: GroupView; act: Act; session: Session }) {
  const router = useRouter();

  return (
    <div className="space-y-7">
      <InviteCard code={view.code} />

      <section>
        <SectionLabel>Agents · {view.players.length}</SectionLabel>
        <Card className="divide-y divide-white/5 p-0">
          {view.players.map((p) => (
            <div key={p.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <Avatar name={p.name} />
              <span className="min-w-0 flex-1 truncate text-[15px] text-stone-200">
                {p.name}
                {p.isHost && <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] text-amber-300">leader</span>}
                {p.id === view.me.id && <span className="ml-2 text-xs text-stone-500">you</span>}
              </span>
              {view.me.isHost && p.id !== view.me.id && (
                <Button size="sm" variant="subtle" onClick={() => confirm(`Remove ${p.name} from the squad?`) && act({ type: "kick", playerId: p.id })}>
                  Remove
                </Button>
              )}
            </div>
          ))}
        </Card>
      </section>

      {view.dev && view.me.isHost && <TimeTravel view={view} act={act} />}

      {view.me.isHost ? (
        <SettingsForm view={view} act={act} />
      ) : (
        <section>
          <SectionLabel>Rules of engagement</SectionLabel>
          <Card className="space-y-3 text-[15px]">
            <Rule label="Missions per day" value={String(view.settings.missionsPerDay)} />
            <Rule label="Drop time" value={formatHour(view.settings.dropHour)} />
            <Rule label="Days" value={view.settings.weekdaysOnly ? "Weekdays only" : "Every day"} />
            <Rule label="Timezone" value={view.settings.timezone} />
          </Card>
        </section>
      )}

      <Button
        variant="subtle"
        className="w-full text-rose-300/80"
        onClick={() => {
          if (confirm("Forget this squad on this device? You'll need to rejoin with a new name to play here again.")) {
            forgetSession(session.code);
            router.push("/");
          }
        }}
      >
        Leave squad on this device
      </Button>
    </div>
  );
}

function Rule({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-stone-500">{label}</span>
      <span className="truncate text-stone-200">{value}</span>
    </div>
  );
}

function TimeTravel({ view, act }: { view: GroupView; act: Act }) {
  const [busy, setBusy] = useState(false);
  const days = (view.dev?.offsetMs ?? 0) / 86_400_000;
  return (
    <Card className="border-dashed border-sky-400/40 bg-sky-400/[0.04]">
      <h2 className="font-semibold text-sky-300">🧪 Time travel <span className="text-xs font-normal text-sky-300/60">dev only</span></h2>
      <p className="mt-1 text-sm leading-relaxed text-stone-400">
        Jump to just after the next drop. Today is revealed and scored, and new missions are dealt.
        {days > 0 && ` Clock is ${days.toFixed(1)} day${days >= 1.05 ? "s" : ""} ahead (game day ${prettyDay(view.today.key)}).`}
      </p>
      <Button
        size="lg"
        className="mt-4 w-full bg-sky-400"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await act({ type: "skipDay" });
          setBusy(false);
        }}
      >
        {busy ? "Travelling…" : "⏭ Skip to next day"}
      </Button>
    </Card>
  );
}

function SettingsForm({ view, act }: { view: GroupView; act: Act }) {
  const [missionsPerDay, setMissionsPerDay] = useState(view.settings.missionsPerDay);
  const [dropHour, setDropHour] = useState(view.settings.dropHour);
  const [weekdaysOnly, setWeekdaysOnly] = useState(view.settings.weekdaysOnly);
  const [timezone, setTimezone] = useState(view.settings.timezone);
  const [saved, setSaved] = useState(false);
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [timezone];

  return (
    <section>
      <SectionLabel>Squad settings</SectionLabel>
      <Card>
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act({ type: "settings", settings: { missionsPerDay, dropHour, weekdaysOnly, timezone } })) {
              setSaved(true);
              setTimeout(() => setSaved(false), 1500);
            }
          }}
        >
          <Field label="Missions per day" hint="Raising it gives everyone extra missions right away.">
            <Segmented value={missionsPerDay} onChange={setMissionsPerDay} options={[1, 2, 3].map((n) => ({ value: n, label: n }))} />
          </Field>
          <Field label="Drop time">
            <Select value={dropHour} onChange={(e) => setDropHour(Number(e.target.value))}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>{formatHour(h)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Timezone">
            <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {(zones.includes(timezone) ? zones : [timezone, ...zones]).map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </Select>
          </Field>
          <Toggle checked={weekdaysOnly} onChange={setWeekdaysOnly} label="Weekdays only" hint="No missions on Saturday & Sunday" />
          <Button type="submit" size="lg" className="w-full">{saved ? "Saved ✓" : "Save settings"}</Button>
        </form>
      </Card>
    </section>
  );
}

function joinNames(names: string[]) {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

// ======================================================================
// Icons (inline, 22px)
// ======================================================================

const iconProps = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function IconTarget() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}
function IconTrophy() {
  return (
    <svg {...iconProps}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M16 6h3a3 3 0 0 1-3 4M8 6H5a3 3 0 0 0 3 4M12 13v4M8.5 20h7M10 17h4" />
    </svg>
  );
}
function IconEye() {
  return (
    <svg {...iconProps}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function IconUsers() {
  return (
    <svg {...iconProps}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />
    </svg>
  );
}
