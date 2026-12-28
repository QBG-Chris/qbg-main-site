"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import LogonButton from "./logon_button";

const ProfileButton = dynamic(() => import("./profile_button"), { ssr: false, loading: () => <LogonButton /> });

/** Someone who's signed in has one, and so does someone who signed up here and hasn't opened the emailed link yet. */
const hasSupabaseCookie = () => /(?:^|; )sb-/.test(document.cookie);

export default function AuthButton() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    // Most visitors are signed out, so Supabase only loads for someone who may not be. After that it's
    // asked on every page, so signing out shows here too.
    if (!asked.current && !hasSupabaseCookie()) return;
    asked.current = true;
    let cancelled = false;
    let stop: (() => void) | undefined;
    import("@/app/supabase/client").then(({ default: createClient, authConfigured }) => {
      if (cancelled || !authConfigured) return;
      // Re-read the session on navigation after server-side password setup.
      const { data } = createClient().auth.onAuthStateChange((_e, session) => {
        setUser(session?.user ?? null);
      });
      stop = () => data.subscription.unsubscribe();
    }).catch(() => {
      // Without a connection the header keeps its sign-in link. The next page tries again.
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [pathname]);

  return user ? <ProfileButton user={user} /> : <LogonButton />;
}
