import { cn } from "@/lib/utils";
import { hairLevels } from "./hair-levels";

/** The ten hair levels side by side, as a backdrop. */
export default function LevelBands({ numbered = false }: { numbered?: boolean }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 flex">
      {hairLevels.map(({ level, color, text }, index) => (
        <div
          key={level}
          className={cn("blendiq-strands flex flex-1 items-end justify-center pb-5", numbered && "blendiq-grow")}
          style={{ backgroundColor: color, color: text, animationDelay: numbered ? `${index * 45}ms` : undefined }}
        >
          {numbered && <span className="text-xs font-bold sm:text-lg">{level}</span>}
        </div>
      ))}
    </div>
  );
}
