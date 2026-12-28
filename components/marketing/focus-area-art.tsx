import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The line art for each focus area. The parts move while the card around it is `live:` (see
 * globals.css). They only use transitions, so art that's left halfway settles back. Each part is
 * drawn around its own zero point, which is what it turns and grows around.
 */

const gold = "stroke-[#b9812f] dark:stroke-[#e2b673]";
const pink = "stroke-[#d64f8a] dark:stroke-[#f2a6c6]";
const move = "transition-[translate,rotate,scale,opacity] duration-400 live:duration-700 live:ease-pop";
/** A line that draws itself. Needs `pathLength={1}`. Unseen until then, because its round end would be a dot. */
const draw = "opacity-0 [stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset,opacity] duration-200 live:opacity-100 live:[stroke-dashoffset:0] live:duration-500";

function Art({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 280 230"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="absolute inset-0 size-full stroke-current p-4"
    >
      {children}
    </svg>
  );
}

function At({ x, y, turn = 0, children }: { x: number; y: number; turn?: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn})`}>{children}</g>;
}

/** Opens and closes around its screw. */
function Scissors() {
  return (
    <g className={gold}>
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g className="rotate-[16deg] transition-[rotate] duration-300 live:animate-snip">
            <path d="M-3.5 4 L0 -62 L3.5 4 L-3 24" className="fill-(--art-fill)" />
            <ellipse cx="-7" cy="37" rx="11" ry="13" />
          </g>
        </g>
      ))}
      <circle r="1.5" />
    </g>
  );
}

function Comb() {
  return (
    <>
      <path d="M-4 40 V-46 Q-4 -52 2 -52 H20 M-4 40 Q0 46 4 40 V2 H20" />
      <path d="M4 -42 H20 M4 -33 H20 M4 -24 H20 M4 -15 H20 M4 -6 H20" strokeWidth="2.5" />
    </>
  );
}

function OpenBook() {
  return (
    <>
      <path d="M22 158 V206 Q98 196 140 216 Q182 196 258 206 V158" className={gold} />
      <path d="M140 200 Q104 178 32 188 V142 Q104 134 140 156 Q176 134 248 142 V188 Q176 178 140 200 V156" className={cn(pink, "fill-(--art-fill)")} />
    </>
  );
}

const confetti = [
  { x: -72, y: -78, className: pink }, { x: -44, y: -102, className: gold }, { x: -8, y: -110, className: pink },
  { x: 32, y: -106, className: gold }, { x: 64, y: -90, className: pink }, { x: 74, y: -56, className: gold },
];

/** The cap goes up, and confetti comes out of the book. */
function BeautySchools() {
  return (
    <Art>
      <At x={140} y={122}>
        {confetti.map(({ x, y, className }, index) => (
          <g
            key={x}
            className={cn(move, "scale-0 opacity-0 live:scale-100 live:opacity-100 live:[translate:var(--to)]", className)}
            style={{ "--to": `${x}px ${y}px`, transitionDelay: `${index * 40}ms` } as React.CSSProperties}
          >
            {index % 2 ? <circle r="3.5" /> : <path d="M-4 4 L4 -4" />}
          </g>
        ))}
      </At>
      <At x={54} y={104} turn={-24}><Scissors /></At>
      <At x={232} y={96} turn={24}><Comb /></At>
      <OpenBook />
      <At x={140} y={104}>
        <g className={cn(move, "live:[translate:0_-34px] live:rotate-[-9deg]")}>
          <path d="M-34 4 V28 Q0 44 34 28 V4" className="fill-(--art-fill)" />
          <path d="M0 -26 L64 -2 L0 22 L-64 -2 Z" className="fill-(--art-fill)" />
          <At x={50} y={3}>
            <g className={cn(move, "live:rotate-[26deg] live:duration-1000", pink)}>
              <path d="M0 0 V26 M-5 42 L0 26 L5 42 Z" />
            </g>
          </At>
        </g>
      </At>
    </Art>
  );
}

const boardRows = [0, 1, 2, 3];

/** The state board checklist ticks itself off. */
function Apprenticeships() {
  return (
    <Art>
      <At x={52} y={112} turn={-20}><Scissors /></At>
      <At x={232} y={100} turn={24}><g className={cn(move, "live:rotate-[-8deg]")}><Comb /></g></At>
      <g className={cn(move, "live:[translate:0_-8px]")}>
        <rect x="84" y="26" width="112" height="136" rx="10" className="fill-(--art-fill)" />
        <path d="M120 26 V20 Q120 14 126 14 H154 Q160 14 160 20 V26 Z" className={cn(gold, "fill-(--art-fill)")} />
        {boardRows.map((row) => (
          <g key={row} transform={`translate(106 ${54 + row * 27})`}>
            <circle r="8.5" className={pink} />
            <path d="M-4 0 L-1 3.5 L9 -9" pathLength={1} className={cn(draw, pink)} strokeWidth="3.5" style={{ transitionDelay: `${row * 170}ms` }} />
            <path d={row % 2 ? "M22 0 H58" : "M22 0 H72"} />
          </g>
        ))}
      </g>
      <OpenBook />
    </Art>
  );
}

const scallop = Array.from({ length: 12 }, (_, index) => {
  const at = (turn: number, radius: number) => {
    const angle = (turn / 12) * Math.PI * 2;
    return `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`;
  };
  return `${index ? "" : `M${at(0, 21)}`} Q${at(index + 0.5, 28)} ${at(index + 1, 21)}`;
}).join("");

/** The license is signed, and the seal turns into place. */
function LicensedProfessionals() {
  return (
    <Art>
      <rect x="76" y="20" width="128" height="178" rx="12" className="fill-(--art-fill)" />
      <path d="M100 50 H156 M100 72 H180 M100 94 H180 M100 116 H144" />
      <path
        d="M98 166 C104 146 112 146 110 160 C108 174 118 158 122 154 C126 150 124 168 130 162 C134 158 138 156 142 160"
        pathLength={1} className={cn(draw, pink, "live:duration-1000 live:delay-150")}
      />
      <path d="M98 176 H144" strokeWidth="2" className="opacity-40" />
      <At x={54} y={138} turn={-28}><Scissors /></At>
      <At x={236} y={142} turn={24}><g className={cn(move, "live:[translate:-2px_-14px] live:rotate-[-10deg]")}><Comb /></g></At>
      <At x={180} y={160}>
        <g className={cn(move, "origin-[0_0] live:scale-125")}>
          <path d="M-13 16 L-20 48 L-8 41 L0 50 L8 41 L20 48 L13 16" className={cn(pink, "fill-(--art-fill)")} />
          <g className={cn(gold, "transition-[rotate] duration-500 live:rotate-[120deg] live:duration-1000 live:ease-pop")}>
            <path d={scallop} className="fill-(--art-fill)" />
          </g>
          <circle r="13" className={gold} />
          <path d="M-5 0 L-1 5 L7 -5" pathLength={1} className={cn(draw, pink, "live:delay-500")} />
        </g>
      </At>
    </Art>
  );
}

const rays = [-120, -90, -60, 0, 60, 90, 120];
const bars = [
  { x: 164, height: 18, className: "fill-[#d99c45] stroke-none" }, { x: 183, height: 28, className: "fill-[#e77fae] stroke-none" },
  { x: 202, height: 40, className: "fill-[#d99c45] stroke-none" }, { x: 221, height: 54, className: "fill-[#e77fae] stroke-none" },
];

/** The light comes on, and the results climb. */
function Educators() {
  return (
    <Art>
      <path d="M22 116 V214 H124 Q132 224 140 224 Q148 224 156 214 H258 V116" className={gold} />
      <path d="M140 208 Q100 190 34 200 V106 Q100 96 140 116 Q180 96 246 106 V200 Q180 190 140 208 V116" className="fill-(--art-fill)" />
      {[0, 1, 2].map((row) => (
        <g key={row} transform={`translate(56 ${128 + row * 24})`}>
          <circle r="7.5" className={pink} />
          <path d="M-3 0 L0 3 L8 -8" pathLength={1} className={cn(draw, pink)} style={{ transitionDelay: `${250 + row * 140}ms` }} />
          <path d="M18 0 H56" strokeWidth="2.5" />
        </g>
      ))}
      {bars.map(({ x, height, className }, index) => (
        <g key={x} transform={`translate(${x} 186)`}>
          <rect
            y={-height} width="12" height={height} rx="2"
            className={cn("scale-y-[0.3] transition-[scale] duration-300 live:scale-y-100 live:duration-600 live:ease-pop", className)}
            style={{ transitionDelay: `${200 + index * 90}ms` }}
          />
        </g>
      ))}
      <path d="M160 156 L182 144 L200 146 L232 118" pathLength={1} className={cn(draw, "live:delay-500")} />
      <At x={140} y={50}>
        {rays.map((turn) => (
          <g key={turn} transform={`rotate(${turn})`}>
            <path d="M0 -42 V-52" pathLength={1} className={cn(draw, gold)} />
          </g>
        ))}
        <path
          d="M-11 31 V24 Q-26 14 -26 -4 A26 26 0 0 1 26 -4 Q26 14 11 24 V31 Z"
          className="fill-(--art-fill) transition-[fill] duration-300 live:fill-[#ffd466]"
        />
        <path d="M-5 24 V8 Q-12 2 -7 -2 Q0 -4 0 6 Q0 -4 7 -2 Q12 2 5 8 V24" className={cn(gold, "transition-colors live:stroke-[#8a5a12]")} strokeWidth="2.5" />
        <path d="M-10 38 H10 M-6 45 H6" />
      </At>
    </Art>
  );
}

const art = {
  "beauty-schools": BeautySchools,
  apprenticeships: Apprenticeships,
  "licensed-professionals": LicensedProfessionals,
  educators: Educators,
};
export type FocusAreaId = keyof typeof art;

/** Fills the box it's in. `--art-fill` is that box's color, for parts that cover what's behind them. */
export default function FocusAreaArt({ id }: { id: FocusAreaId }) {
  const Picture = art[id];
  return <Picture />;
}
