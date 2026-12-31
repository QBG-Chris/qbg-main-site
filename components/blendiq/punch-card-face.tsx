import { Check, Gift, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { conditionOf, rewardLabel, type PunchCard } from "./punch-card";

const stampClass = "absolute -inset-px grid place-items-center rounded-full bg-[#d4276d] text-white transition duration-200 ease-in";
const stamped = "scale-100 opacity-100";
const lifted = "scale-190 opacity-0";

/**
 * A punch card, drawn like the paper kind in every theme. Punches are stamped on, and the last place is
 * the reward. On a card, it goes to `live` punches while it plays.
 */
export default function PunchCardFace({ card, filled, live = filled, className }: {
  card: PunchCard;
  filled: number;
  live?: number;
  className?: string;
}) {
  const { name, punches, reward } = card;
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-[#fffdfb] text-[#2b1420] shadow-xl ring-1 shadow-black/25 ring-black/5", className)}>
      <div className="bg-[#fbe4ed] px-5 pt-3.5 pb-3">
        <p className="flex items-center justify-between gap-3 text-sm font-bold">
          {name}<Ticket aria-hidden="true" className="size-4.5 text-[#b81d5b]" />
        </p>
        <p className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-[#b81d5b]">{rewardLabel(reward)}</p>
        <p className="text-sm text-[#2b1420]/75">{conditionOf(card)}</p>
      </div>
      {/* Always two rows, so a longer card has smaller places instead of more height. */}
      <div
        role="img"
        aria-label={`${filled} of ${punches} punches`}
        className="grid min-h-(--places,0) content-center gap-2 px-5 py-4"
        style={{ gridTemplateColumns: `repeat(${Math.ceil((punches + 1) / 2)}, minmax(0, var(--place)))` }}
      >
        {Array.from({ length: punches + 1 }, (_, place) => {
          const isReward = place === punches;
          const isOn = place < filled || (isReward && filled >= punches);
          const comesOn = !isOn && (place < live || (isReward && live >= punches));
          const Icon = isReward ? Gift : Check;
          return (
            <span
              key={isReward ? "reward" : place}
              className={cn(
                "relative grid aspect-square place-items-center rounded-full border-[1.5px] border-[#d9c3cd] text-[#8a6476]",
                isReward && "border-dashed border-[#b81d5b]",
              )}
            >
              {isReward && <Gift className="size-[46%]" />}
              <span
                className={cn(
                  stampClass, isOn ? stamped : lifted,
                  comesOn && "live:scale-100 live:opacity-100",
                  comesOn && (isReward ? "live:delay-[950ms] live:duration-500 live:ease-pop" : "live:delay-300"),
                )}
              >
                <Icon strokeWidth={isReward ? 2 : 3} className={cn("size-[50%]", comesOn && isReward && "live:animate-demo-ring live:[animation-delay:1200ms]")} />
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
