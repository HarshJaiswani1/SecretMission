import { Suspense } from "react";
import { AgentLoader } from "@/components/ui";
import GroupClient from "./GroupClient";

export default function GroupPage() {
  return (
    <Suspense fallback={<AgentLoader />}>
      <GroupClient />
    </Suspense>
  );
}
