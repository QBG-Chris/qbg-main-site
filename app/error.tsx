"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <main className="qbg-container qbg-section min-h-[60vh] text-center">
      <h1 className="text-4xl font-bold tracking-tight">We couldn’t load this page</h1>
      <p role="alert" className="mt-4 text-muted-foreground">
        Try again or contact us if the problem continues.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button className="rounded-full" onClick={retry}>Try again</Button>
        <Button asChild variant="outline" className="rounded-full">
          <Link href="/contact">Contact us</Link>
        </Button>
      </div>
    </main>
  );
}
