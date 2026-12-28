"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const LogonButton = () => {
  // The sign-in page brings Supabase with it, so it's only fetched ahead for someone about to go there.
  const [isLikely, setIsLikely] = useState(false);
  return (
    <Button
      asChild
      className="rounded-full bg-foreground px-3 sm:px-5 font-semibold text-background hover:bg-foreground/85"
    >
      <Link
        href="/sign-in"
        prefetch={isLikely ? null : false}
        onPointerEnter={() => setIsLikely(true)}
        onFocus={() => setIsLikely(true)}
      >
        Sign in
      </Link>
    </Button>
  );
};

export default LogonButton;
