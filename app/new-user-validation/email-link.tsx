"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { readEmailLink } from "@/lib/auth-messages";

/** Welcomes someone whose email link worked, and helps when it didn't. */
export function EmailLink() {
  const [link, setLink] = useState<ReturnType<typeof readEmailLink>>(null);

  useEffect(() => {
    function readLink() {
      const result = readEmailLink(window.location);
      if (!result) return;
      if (result === "recovery") {
        window.location.replace(`/account/password-reset${window.location.hash}`);
        return;
      }
      setLink(result);
      // Tokens aren't used here, and don't belong in the browser's history. A code in the query
      // stays for the navigation bar's Supabase client, which removes it.
      if (result === "confirmed" && window.location.hash) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  if (link === "failed") {
    return (
      <>
        <h1 className="text-center text-4xl font-bold tracking-tight sm:text-5xl">This link no longer works</h1>
        <p role="alert" className="mt-4 max-w-lg text-center text-muted-foreground">
          It has expired or was already used. If you were confirming your email, try signing in. You can get a
          new link there if you still need one.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="rounded-full">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/account/password-reset">Reset password</Link>
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <h1 className="qbg-rise text-center font-bold">
        <span className="block text-4xl tracking-tight sm:text-5xl">
          Welcome to <span className="qbg-pink-gradient-text">Quantum Beauty Group</span>
        </span>
      </h1>
      <p className="qbg-rise mt-4 max-w-lg text-center text-muted-foreground [--rise-delay:120ms]">
        {link === "confirmed"
          ? "Your email is confirmed. You can sign in to BlendIQ and this website with the same account."
          : "Once your email is confirmed, you can sign in to BlendIQ and this website with the same account."}
      </p>
      <Button asChild className="mt-6 rounded-full">
        <Link href="/account">Continue to account</Link>
      </Button>
    </>
  );
}
