import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { isMarker, isNote, pathOf, sheetHeight, sheetWidth, type Line, type Mark, type Note, type ViewId } from "./service-maps";

/**
 * One view of a service map, or a form, with what's been drawn on it. Maps are paper, so it's white in
 * every theme. It fills its width, and everything on it is sized in tenths of the app's units.
 * Marks with a `delay` draw themselves: when they appear, or with `isScene`, while the card plays.
 */
export default function ServiceMapSheet({ view, marks, isStill = false, isScene = false, className }: {
  view: ViewId;
  marks: readonly Mark[];
  /** For small copies, where everything is already drawn. */
  isStill?: boolean;
  isScene?: boolean;
  className?: string;
}) {
  const motion = isStill ? undefined : isScene ? "scene" : "appear";
  const isForm = view === "waiver";
  return (
    <div className={cn("@container relative aspect-3/4 overflow-hidden bg-white font-[Inter,ui-sans-serif,system-ui,sans-serif] text-[#26262e]", className)}>
      <div className="absolute inset-0 text-[calc(100cqw/30)]">
        {isForm && <Waiver />}
        <svg aria-hidden="true" viewBox={`0 0 ${sheetWidth} ${sheetHeight}`} className="absolute inset-0 size-full">
          {marks.map((mark, index) => !isNote(mark) && <DrawnLine key={keyOf(mark, index)} line={mark} motion={motion} />)}
          {/* On top, so it's always in sight. */}
          {!isForm && <image href={`/blendiq/maps/${view}.svg`} width={sheetWidth} height={sheetHeight} />}
        </svg>
        {marks.map((mark, index) => isNote(mark) && <PlacedNote key={keyOf(mark, index)} note={mark} index={index} motion={motion} />)}
      </div>
    </div>
  );
}

type Motion = "appear" | "scene" | undefined;
/** A shortcut's marks keep their key when something before them goes, so they don't draw themselves again. */
const keyOf = ({ from, delay }: Mark, index: number) => (from ? `${from} ${delay}` : index);
const delayOf = ({ delay }: Mark) => ({ "--delay": `${delay}ms` }) as CSSProperties;

function DrawnLine({ line, motion }: { line: Line; motion: Motion }) {
  const { points, color, width, delay } = line;
  const draws = delay !== undefined && motion;
  return (
    <path
      d={pathOf(points)}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeOpacity={isMarker(width) ? 0.4 : 1}
      strokeLinecap="round"
      strokeLinejoin="round"
      // One dash as long as the line, pulled out of sight before it's drawn.
      pathLength={draws ? 1 : undefined}
      strokeDasharray={draws ? "1.01 3" : undefined}
      style={draws ? delayOf(line) : undefined}
      className={cn(
        draws === "appear" && "animate-map-draw [animation-delay:var(--delay)]",
        draws === "scene" && "[stroke-dashoffset:1.1] transition-[stroke-dashoffset] duration-200 live:[stroke-dashoffset:0] live:delay-(--delay) live:duration-600 live:ease-in-out",
      )}
    />
  );
}

function PlacedNote({ note, index, motion }: { note: Note; index: number; motion: Motion }) {
  const { text, at: [x, y], color, delay } = note;
  const appears = delay !== undefined && motion;
  return (
    <span
      data-note={index}
      className="absolute -translate-1/2 text-[1.1em]"
      style={{ left: `${(x / sheetWidth) * 100}%`, top: `${(y / sheetHeight) * 100}%`, color, ...(appears ? delayOf(note) : undefined) }}
    >
      <span
        className={cn(
          "block rounded-[0.35em] border border-current/55 bg-white/90 px-[0.45em] py-[0.2em] leading-[1.2] font-semibold whitespace-nowrap",
          appears === "appear" && "motion-safe:animate-in motion-safe:duration-300 motion-safe:fill-mode-both motion-safe:fade-in motion-safe:zoom-in-50 motion-safe:[animation-delay:var(--delay)]",
          appears === "scene" && "scale-50 opacity-0 transition duration-200 live:scale-100 live:opacity-100 live:delay-(--delay) live:duration-500 live:ease-pop",
        )}
      >
        {text}
      </span>
    </span>
  );
}

const boxClass = "border border-[#34345a]/80 px-[0.8em] pt-[0.5em]";
const labelClass = "block font-[Georgia,'Times_New_Roman',serif] text-[0.72em] leading-[1.3] tracking-[0.14em]";

/** The app's waiver, with its long middle cut short. The wording is the start and end of its sample. */
function Waiver() {
  return (
    <div className="absolute inset-0 flex flex-col px-[1.5em] pt-[1.7em] pb-[1.5em]">
      <p className="text-center font-[Georgia,'Times_New_Roman',serif] text-[1.45em] leading-[1.2] tracking-[0.04em]">RELEASE OF LIABILITY</p>
      <p className={cn(labelClass, "mt-[0.35em] text-center text-[0.8em] tracking-[0.3em]")}>AND CONSENT TO SERVICES</p>
      <span className="mt-[0.9em] h-px bg-[#c9a45c]" />
      <div className="mt-[1em] grid h-[4em] grid-cols-[2fr_1fr]">
        <Field label="CLIENT:">Dana Kowalski</Field>
        <Field label="DATE:" className="border-l-0">January 12</Field>
      </div>
      <Field label="SERVICES TODAY:" className="mt-[1em] h-[4em]">Root touch-up</Field>
      <p className={cn(labelClass, "mt-[1.2em] flex h-[1.8em] items-center justify-between tracking-[0.1em]")}>
        <span>PATCH TEST OFFERED:<Choice /></span>
        <span>PHOTO RELEASE:<Choice /></span>
      </p>
      <p className="mt-[0.8em] flex-1 space-y-[0.7em] border border-[#34345a]/80 p-[0.95em] text-[0.84em] leading-[1.45]">
        <span className="block">
          I, the client named above, am choosing to receive beauty services from this salon and its staff. I was offered a patch or
          strand test and the chance to ask questions before my service.
        </span>
        <span className="block">I will tell my stylist right away if I feel any discomfort. I understand that results cannot be guaranteed.</span>
        <span className="block">I have read this waiver, I understand it, and I sign it voluntarily.</span>
      </p>
      <div className="mt-[1.1em] grid h-[6.6em] grid-cols-2">
        <Field label="CLIENT’S SIGNATURE:" />
        <Field label="STYLIST SIGNATURE:" className="border-l-0" />
      </div>
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children?: ReactNode }) {
  return (
    <p className={cn(boxClass, className)}>
      <span className={labelClass}>{label}</span>
      <span className="block text-[1.05em] leading-[1.6] font-medium">{children}</span>
    </p>
  );
}

function Choice() {
  return <span className="ml-[0.8em] tracking-[0.9em]">YN</span>;
}
