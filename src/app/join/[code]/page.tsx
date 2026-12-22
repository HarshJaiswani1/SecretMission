import { Suspense } from "react";
import { AgentLoader } from "@/components/ui";
import JoinClient from "./JoinClient";

export default function JoinPage() {
  return (
    <Suspense fallback={<AgentLoader label="Checking credentials" />}>
      <JoinClient />
    </Suspense>
  );
}
