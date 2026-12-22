"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Avatar, Button, Card, ErrorText, Field, IncognitoIcon, Input, SectionLabel, Segmented, Select, Stamp, Toggle } from "@/components/ui";
import { api, formatHour, saveSession, useSessions } from "@/lib/client";

type Mode = "create" | "join";

export default function Home() {
  const sessions = useSessions();
  const squads = sessions ? Object.values(sessions) : [];
  const [mode, setMode] = useState<Mode>("create");

  return (
    <main className="pt-safe mx-auto w-full max-w-md flex-1 px-4 pb-10">
      <header className="animate-rise pt-6 pb-8">
        <div className="flex items-center justify-between">
          <Stamp>Top secret</Stamp>
          <IncognitoIcon glint className="agent-bob size-14 text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.3)]" />
        </div>
        <h1 className="mt-4 text-[2.5rem] leading-none font-bold tracking-tight text-stone-50">
          Secret
          <br />
          Mission<span className="text-amber-400">.</span>
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-stone-400">
          Every morning each agent in your squad gets a <span className="text-stone-100">different secret mission</span>.
          Make someone say “Monday”, find out what a colleague ate last night, get the quiet one to sing — without
          getting caught.
        </p>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 text-xs text-stone-300 [scrollbar-width:none]">
          {["🎯 Daily missions", "🤫 Secret till tomorrow", "🏆 Leaderboard", "🚩 Call out fakes"].map((t) => (
            <span key={t} className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">{t}</span>
          ))}
        </div>
      </header>

      {squads.length > 0 && (
        <section className="animate-rise mb-8">
          <SectionLabel>Your squads</SectionLabel>
          <div className="space-y-2">
            {squads.map((s) => (
              <Link
                key={s.code}
                href={`/g/${s.code}`}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-white/10 bg-stone-900/60 px-4 py-3 transition active:scale-[0.99] active:bg-stone-800/60"
              >
                <Avatar name={s.groupName} className="size-11 rounded-2xl text-base" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-stone-100">{s.groupName}</span>
                  <span className="block truncate text-sm text-stone-500">
                    Agent {s.playerName} · <span className="font-mono">{s.code}</span>
                  </span>
                </span>
                <span className="text-xl text-stone-600" aria-hidden>›</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="animate-rise">
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: "create", label: "New squad" },
            { value: "join", label: "Join with code" },
          ]}
        />
        <div className="mt-4">{mode === "create" ? <CreateSquad /> : <JoinSquad />}</div>
      </section>
    </main>
  );
}

function CreateSquad() {
  const router = useRouter();
  const [groupName, setGroupName] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [missionsPerDay, setMissionsPerDay] = useState(1);
  const [dropHour, setDropHour] = useState(9);
  const [weekdaysOnly, setWeekdaysOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await api.createGroup({
        groupName,
        playerName,
        settings: { missionsPerDay, dropHour, weekdaysOnly, timezone },
      });
      saveSession({ code: res.code, token: res.token, playerId: res.playerId, groupName: groupName.trim(), playerName: playerName.trim() });
      router.push(`/g/${res.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Squad name">
          <Input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="The Office Spies" maxLength={40} autoComplete="off" required />
        </Field>
        <Field label="Your agent name">
          <Input value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="Alex" maxLength={24} autoComplete="given-name" required />
        </Field>
        <Field label="Missions per day">
          <Segmented
            value={missionsPerDay}
            onChange={setMissionsPerDay}
            options={[1, 2, 3].map((n) => ({ value: n, label: n }))}
          />
        </Field>
        <Field label="Missions drop at">
          <Select value={dropHour} onChange={(e) => setDropHour(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>{formatHour(h)}</option>
            ))}
          </Select>
        </Field>
        <Toggle checked={weekdaysOnly} onChange={setWeekdaysOnly} label="Weekdays only" hint="No missions on Saturday & Sunday" />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? "Creating…" : "Create squad"}
        </Button>
        <p className="text-center text-xs text-stone-500">You&apos;ll be the squad leader and can change these later.</p>
      </form>
    </Card>
  );
}

function JoinSquad() {
  const router = useRouter();
  const [code, setCode] = useState("");

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) router.push(`/join/${code.trim().toUpperCase()}`);
        }}
        className="space-y-5"
      >
        <Field label="Squad code" hint="Ask your squad leader for the 6-character code, or open their invite link.">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            placeholder="ABC123"
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="text-center font-mono text-2xl tracking-[0.4em] uppercase"
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={code.length < 6}>Continue</Button>
      </form>
    </Card>
  );
}
