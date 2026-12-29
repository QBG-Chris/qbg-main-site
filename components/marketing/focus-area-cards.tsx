"use client";

import Link from "next/link";
import { ArrowRight, Check, GraduationCap, Lightbulb, NotebookPen, Scissors, type LucideIcon } from "lucide-react";
import ExpandingCards, { SceneCard } from "@/components/motion/expanding-cards";
import { Button } from "@/components/ui/button";
import FocusAreaArt, { type FocusAreaId } from "./focus-area-art";
import { focusAreas } from "./focus-areas";

const icons: Record<FocusAreaId, LucideIcon> = {
  "beauty-schools": GraduationCap,
  apprenticeships: NotebookPen,
  "licensed-professionals": Scissors,
  educators: Lightbulb,
};
const areas = (Object.keys(focusAreas) as FocusAreaId[]).map((id) => ({ id, ...focusAreas[id] }));

/** Everything on the area's own page. */
function FocusArea({ id, title, description, topics }: (typeof areas)[number]) {
  return (
    <div className="grid grid-cols-1 items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      {/* Finished, the way the card left it. */}
      <div aria-hidden="true" data-live className="live-card relative mx-auto aspect-[5/4] w-full max-w-md">
        <FocusAreaArt id={id} />
      </div>
      <div>
        <p className="qbg-eyebrow text-inherit opacity-70">Classes for</p>
        <h3 className="mt-3 text-3xl leading-[1.08] font-extrabold tracking-[-0.03em] text-balance sm:text-4xl xl:text-5xl">{title}</h3>
        <p className="mt-5 text-lg leading-8 text-pretty opacity-80">{description}</p>
        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {topics.map((topic) => (
            <li key={topic} className="flex items-center gap-3 rounded-xl bg-background/60 px-4 py-3 font-semibold">
              <Check aria-hidden="true" className="size-4.5 shrink-0 text-primary" />
              {topic}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="rounded-full">
            <a href="#book-a-class">Book a class <ArrowRight /></a>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full">
            <Link href="/services">See our services</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

const items = areas.map((area) => {
  const Icon = icons[area.id];
  return { ...area, icon: <Icon aria-hidden="true" className="size-4" />, panel: <FocusArea {...area} /> };
});

/** Who classes are for. Each card opens here, and links to its own page. */
export default function FocusAreaCards() {
  return (
    <ExpandingCards group="classes" label="Who classes are for" items={items} className="mt-10">
      {(card) => (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {areas.map(({ id, href, title, summary, tone }, index) => (
            <div key={id} data-reveal style={{ "--reveal-delay": `${index * 90}ms` } as React.CSSProperties}>
              <SceneCard
                card={card(id)} href={href} title={title} text={summary} tone={tone}
                small="phone" className="max-sm:aspect-square max-sm:h-auto"
              >
                <FocusAreaArt id={id} />
              </SceneCard>
            </div>
          ))}
        </div>
      )}
    </ExpandingCards>
  );
}
