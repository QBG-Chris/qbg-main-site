"use client";

import { SceneCard } from "@/components/motion/expanding-cards";
import { usePlayOnTouch } from "@/components/motion/play-on-touch";
import { TeamScene } from "@/components/blendiq/demo-scenes";
import { teamCard } from "@/components/blendiq/team-card";

/** The team demo from /blend-iq. Its link opens that demo there. */
export default function BlendIqCard() {
  usePlayOnTouch("blend-iq-preview");
  return (
    <div id="blend-iq-preview">
      <SceneCard href={`/blend-iq#demo-${teamCard.id}`} title={teamCard.title} text={teamCard.text} tone={teamCard.tone} className="h-[30rem]">
        <TeamScene />
      </SceneCard>
    </div>
  );
}
