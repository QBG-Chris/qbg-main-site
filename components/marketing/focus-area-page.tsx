import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import FocusAreaArt, { type FocusAreaId } from "./focus-area-art";

type FocusAreaPageProps = {
  id: FocusAreaId;
  title: string;
  description: string;
  tone: string;
  topics: string[];
};

export default function FocusAreaPage({ id, title, description, tone, topics }: FocusAreaPageProps) {
  return (
    <main>
      <section className="qbg-section relative isolate overflow-hidden">
        <div aria-hidden="true" className="qbg-glow pointer-events-none absolute inset-0 -z-10" />
        <div className="qbg-container grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(18rem,24rem)_1fr] lg:gap-16">
          <div className="min-w-0 lg:pt-6">
            <p className="qbg-eyebrow qbg-rise">Classes for</p>
            <h1 className="qbg-title qbg-rise mt-3 [--rise-delay:80ms]">
              {title}
            </h1>
            <p className="qbg-rise mt-6 max-w-2xl text-lg leading-8 text-muted-foreground [--rise-delay:160ms]">
              {description}
            </p>
            <div className="qbg-rise mt-9 flex flex-wrap gap-3 [--rise-delay:240ms]">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/25">
                <Link href="/#book-a-class">
                  Book a class <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/services">See our services</Link>
              </Button>
            </div>
          </div>
          <div className="qbg-rise mx-auto w-full max-w-sm space-y-6 lg:order-first [--rise-delay:200ms] lg:mx-0">
            <div aria-hidden="true" className={cn("live-card relative mx-auto aspect-[5/4] w-full overflow-hidden rounded-3xl border border-border", tone)}>
              <FocusAreaArt id={id} />
            </div>
            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <p className="qbg-eyebrow">Class topics</p>
                <CardTitle className="mt-2 text-2xl font-bold">Shape a class for your team</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-3">
                  {topics.map((topic) => (
                    <li
                      key={topic}
                      className="flex items-center gap-3 rounded-xl bg-muted p-4 text-sm font-medium"
                    >
                      <Check className="size-4 shrink-0 text-primary" />
                      {topic}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </main>
  );
}
