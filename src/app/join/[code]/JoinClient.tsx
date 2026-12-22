"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AgentLoader, Avatar, Button, Card, ErrorText, Field, IncognitoIcon, Input, Stamp } from "@/components/ui";
import { api, formatHour, saveSession, useSessions, type PublicGroup } from "@/lib/client";

export default function JoinClient() {
  const { code: rawCode } = useParams<{ code: string }>();
  const code = rawCode.toUpperCase();
  const router = useRouter();
  const sessions = useSessions();
  const alreadyMember = sessions?.[code];

  const [group, setGroup] = useState<PublicGroup | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (alreadyMember) router.replace(`/g/${code}`);
  }, [alreadyMember, code, router]);

  useEffect(() => {
    let cancelled = false;
    api
      .getGroup(code)
      .then((res) => {
        if (cancelled) return;
        if (!res.member) setGroup(res.group);
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!group) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.joinGroup(code, name);
      saveSession({ code: res.code, token: res.token, playerId: res.playerId, groupName: group.name, playerName: name.trim() });
      router.push(`/g/${res.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="pt-safe mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-8">
      <Link href="/" className="-ml-2 inline-flex min-h-11 w-fit items-center px-2 text-sm text-stone-400 active:text-stone-100">
        ‹ Secret Mission
      </Link>
      <div className="flex flex-1 flex-col justify-center py-6">
        {loadError ? (
          <Card className="space-y-4">
            <ErrorText>{loadError}</ErrorText>
            <Link href="/"><Button variant="ghost" className="w-full">Back home</Button></Link>
          </Card>
        ) : !group ? (
          <AgentLoader label={`Locating squad ${code}`} />
        ) : (
          <div className="animate-rise">
            <div className="mb-6 text-center">
              <IncognitoIcon glint className="agent-bob mx-auto mb-4 size-16 text-amber-400" />
              <Stamp>Invitation</Stamp>
              <p className="mt-5 text-sm text-stone-400">You&apos;ve been recruited to</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-50">{group.name}</h1>
              <p className="mt-2 text-sm text-stone-400">
                {group.settings.missionsPerDay} secret mission{group.settings.missionsPerDay > 1 ? "s" : ""} a day · drops at{" "}
                {formatHour(group.settings.dropHour)}
              </p>
              {group.players.length > 0 && (
                <div className="mt-5 flex flex-col items-center gap-2">
                  <div className="flex -space-x-2">
                    {group.players.slice(0, 6).map((n) => (
                      <Avatar key={n} name={n} className="ring-2 ring-stone-950" />
                    ))}
                  </div>
                  <p className="text-xs text-stone-500">
                    {group.players.slice(0, 3).join(", ")}
                    {group.players.length > 3 && ` +${group.players.length - 3} more`} already in the field
                  </p>
                </div>
              )}
            </div>
            <Card>
              <form onSubmit={submit} className="space-y-5">
                <Field label="Your agent name" hint="Use the name your squad knows you by — it shows up in other people's missions.">
                  <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" placeholder="Alex" required />
                </Field>
                <ErrorText>{error}</ErrorText>
                <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? "Joining…" : "Accept the mission"}</Button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}
