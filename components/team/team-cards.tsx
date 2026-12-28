"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Check, Expand } from "lucide-react";
import ExpandingCards, { type ExpandingCard } from "@/components/motion/expanding-cards";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { team, type TeamMember } from "./team";

const sections = ["Beauty Ambassadors", "Technical Operations"];
/** The same for the card and the profile, so the picture is ready when it moves from one to the other. */
const photoSizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";
const photoName = (slug: string) => `person-${slug}-photo`;

/** Someone with nothing to say yet has no profile to open. */
const members = team.filter(({ bio }) => bio.trim());

function onPageLoad(callback: () => void) {
  window.addEventListener("load", callback);
  return () => window.removeEventListener("load", callback);
}

function TabPhoto({ member: { img, isInitials } }: { member: TeamMember }) {
  return (
    <span aria-hidden="true" className="relative -ml-2 size-8 shrink-0 overflow-hidden rounded-full bg-background/70">
      <Image src={img} alt="" fill sizes="96px" className={cn("object-cover", isInitials ? "scale-140 object-center" : "origin-top scale-125 object-top")} />
    </span>
  );
}

/** Everything on the person's own page. */
function Profile({ member: { slug, name, title, img, bio, education }, eager }: { member: TeamMember; eager: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
      {/* Stands on the edge of the card. */}
      <div className="border-current/15 max-lg:border-b lg:-mb-10 lg:self-end">
        <div className="morph-photo relative mx-auto aspect-4/5 w-full max-w-64 lg:max-w-none" style={{ viewTransitionName: photoName(slug) }}>
          <Image src={img} alt="" fill sizes={photoSizes} loading={eager ? "eager" : "lazy"} decoding="sync" className="object-contain object-bottom" />
        </div>
      </div>
      <div className="lg:self-center">
        <h3 className="text-3xl leading-[1.08] font-extrabold tracking-[-0.03em] sm:text-4xl xl:text-5xl">{name}</h3>
        <p className="mt-2.5 text-lg font-semibold opacity-75">{title}</p>
        <p className="mt-6 max-w-2xl text-lg leading-8 whitespace-pre-line text-pretty opacity-85">{bio}</p>
        {education.length > 0 && (
          <>
            <h4 className="mt-7 font-bold">Qualifications</h4>
            <ul className="mt-3 flex flex-wrap gap-2">
              {education.map((item) => (
                <li key={item} className="flex items-center gap-2 rounded-full bg-background/60 py-2 pr-4 pl-3 text-sm font-semibold">
                  <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </>
        )}
        <Button asChild size="lg" className="mt-8 rounded-full"><Link href="/contact">Contact the team</Link></Button>
      </div>
    </div>
  );
}

function PersonCard({ member: { slug, name, title, img, hello, helloSide, tone }, card, eager, first }: {
  member: TeamMember;
  /** Missing for someone without a profile. */
  card?: ExpandingCard;
  eager: boolean;
  /** The first photo is the biggest thing on a phone's first screen. */
  first: boolean;
}) {
  return (
    <article id={card?.id} className={cn("relative isolate scroll-mt-24", card && "live-card")}>
      {/* The color starts below the top of the picture, so people stand taller than their card. */}
      <div
        {...card?.piece}
        className={cn("morph-piece absolute inset-x-0 top-[18%] bottom-0 -z-10 rounded-3xl border border-border", tone)}
      />
      <div className="relative mx-auto w-[88%] pt-2">
        <div className="morph-photo relative aspect-4/5" style={card && { viewTransitionName: photoName(slug) }}>
          <Image
            src={img} alt="" fill sizes={photoSizes} loading={eager ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined}
            className="origin-bottom object-contain object-bottom transition-[scale] duration-300 live:scale-106 live:duration-500 live:ease-pop"
          />
        </div>
      </div>
      {hello && (
        <p
          aria-hidden="true"
          className={cn(
            "absolute top-[4%] z-10 w-max max-w-36 scale-0 rounded-3xl bg-foreground px-4 py-2.5 leading-tight font-extrabold text-background opacity-0 shadow-xl shadow-black/15 transition duration-200 live:scale-100 live:opacity-100 live:delay-100 live:duration-500 live:ease-pop",
            helloSide === "left" ? "-left-1 origin-bottom-right rounded-br-md live:-rotate-4" : "-right-1 origin-bottom-left rounded-bl-md live:rotate-4",
          )}
        >
          {hello}
        </p>
      )}
      <div data-snow="card" className="mx-3 mb-3 flex min-h-20 items-center gap-3 rounded-2xl bg-card p-3 pl-5 text-card-foreground shadow-sm ring-1 ring-border">
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">
            {card ? (
              <Link href={`/about/${slug}`} {...card.trigger} className="outline-none after:absolute after:inset-0 after:z-10">
                {name}
              </Link>
            ) : name}
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{title}</p>
        </div>
        {card && (
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-current/20 transition duration-300 live:scale-110 live:border-transparent live:bg-primary live:text-primary-foreground live:ease-pop">
            <Expand className="size-4" />
          </span>
        )}
      </div>
    </article>
  );
}

/** Everyone at QBG. Each card says hi and opens into the person's profile, which also has its own page. */
export default function TeamCards() {
  // Profiles get their photos ready to open once the page has loaded, so they don't slow down the ones on screen.
  const pageLoaded = useSyncExternalStore(onPageLoad, () => document.readyState === "complete", () => false);
  const items = members.map((member) => ({
    id: member.slug,
    tab: member.name.split(" ")[0],
    icon: <TabPhoto member={member} />,
    title: member.name,
    tone: member.tone,
    panel: <Profile member={member} eager={pageLoaded} />,
  }));

  return (
    <ExpandingCards group="person" label="Team" items={items} className="mt-12 lg:mt-16">
      {(card) => sections.map((section, sectionIndex) => (
        <section key={section} aria-labelledby={`team-${sectionIndex}`} className="mt-14 first:mt-0 lg:mt-24">
          <h2 data-reveal id={`team-${sectionIndex}`} className="text-center text-2xl font-bold">{section}</h2>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {team.filter((member) => member.team === section).map((member, index) => (
              <div
                key={member.slug}
                data-reveal
                style={{ "--reveal-delay": `${(index % 3) * 90}ms` } as React.CSSProperties}
                className={index % 3 === 1 ? "lg:mt-8 lg:-mb-8" : undefined}
              >
                <PersonCard member={member} card={member.bio.trim() ? card(member.slug) : undefined} eager={sectionIndex === 0} first={sectionIndex === 0 && index === 0} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </ExpandingCards>
  );
}
