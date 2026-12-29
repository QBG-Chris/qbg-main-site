"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import createClient from "@/app/supabase/client";
import { Button } from "@/components/ui/button";

/** Signs out in this browser only, so the BlendIQ app stays signed in, and comes back here afterward. */
export function UseAnotherAddress({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [stage, setStage] = useState<"ready" | "leaving" | "failed">("ready");

  async function change() {
    setStage("leaving");
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) throw error;
      router.replace(`/sign-in?next=${encodeURIComponent(returnTo)}`);
      // The menu still shows the last account's pages otherwise.
      router.refresh();
    } catch {
      setStage("failed");
    }
  }

  return (
    <div className="space-y-2">
      <Button disabled={stage === "leaving"} onClick={change}>{stage === "leaving" ? "Signing out…" : "Use another address"}</Button>
      {stage === "failed" && <p role="alert" className="text-sm font-medium text-destructive">Couldn’t sign you out. Try again.</p>}
    </div>
  );
}
