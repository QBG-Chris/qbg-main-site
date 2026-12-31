"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Check, RotateCcw, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AppAvatar, appButtonClass } from "./app-ui";
import ServiceMapSheet from "./service-map-sheet";
import {
  inks, isMarker, isNote, kinds, lastHaircut, pens, sheetHeight, sheetWidth,
  type Kind, type KindId, type Mark, type Point, type ViewId,
} from "./service-maps";

/** Every version of each view, so a change can be undone. The last one is what's on it now. */
type Drawings = Partial<Record<ViewId, Mark[][]>>;
const blank: Mark[] = [];
const opening: Drawings = Object.fromEntries(kinds.map(({ opensOn, start }) => [opensOn, [start]]));
const openingViews = Object.fromEntries(kinds.map(({ id, opensOn }) => [id, opensOn])) as Record<KindId, ViewId>;

/** A map or form as it was when it was saved. */
type Saved = { kind: Kind; views: { id: ViewId; marks: Mark[] }[] };

const panelClass = "blendiq-app rounded-2xl border border-(--app-border) bg-(--app-card)! p-4 text-sm leading-[1.4]";
const groupClass = "flex flex-wrap";
const toolLabelClass = "text-[13px] font-semibold text-(--app-muted)";

/** Pick a map or the waiver, draw on it with a pen like the app's, and save it to a client. */
export default function ServiceMapDemo() {
  const [kindId, setKindId] = useState<KindId>(kinds[0].id);
  const [openViews, setOpenViews] = useState(openingViews);
  const [drawings, setDrawings] = useState(opening);
  const [pen, setPen] = useState(kinds[0].pen);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [news, setNews] = useState(kinds[0].help);

  const nowOn = (view: ViewId) => drawings[view]?.at(-1) ?? blank;
  const kind = kinds.find(({ id }) => id === kindId)!;
  const view = openViews[kindId];
  const marks = nowOn(view);
  const canUndo = (drawings[view]?.length ?? 1) > 1;
  const record = saved.find((other) => other.kind === kind);
  const isSaved = record?.views.every(({ id, marks: then }) => then === nowOn(id)) ?? false;

  function change(next: Mark[]) {
    setDrawings({ ...drawings, [view]: [...(drawings[view] ?? [blank]), next] });
  }

  function open(next: Kind) {
    setKindId(next.id);
    setPen(next.pen);
    setNews(next.help);
  }

  function save() {
    const views = kind.views.map(({ id }) => ({ id, marks: nowOn(id) }));
    setSaved([{ kind, views }, ...saved.filter((other) => other.kind !== kind)]);
    setNews(`The ${kind.title.toLowerCase()} is on Dana’s profile now.`);
  }

  function startOver() {
    setOpenViews(openingViews);
    setDrawings(opening);
    setSaved([]);
    open(kinds[0]);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h3 className="blendiq-demo-heading">Draw it, sign it, keep it</h3>
        <p className="max-w-lg text-lg leading-8 text-pretty text-foreground/75">
          Paint a nail map, mark your foils, or hand over the waiver. It’s all saved to the client, so next time you know exactly
          what you did. It’s on every plan, Free included.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-5 lg:grid-cols-[13.5rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_17rem]">
        <div role="group" aria-label="Maps and forms" className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-1">
          {kinds.map((other) => (
            <button
              key={other.id}
              type="button"
              aria-pressed={other.id === kindId}
              onClick={() => open(other)}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-2xl border p-2 text-center text-[13px] leading-tight font-bold transition-colors sm:text-sm lg:flex-row lg:gap-3.5 lg:p-3 lg:text-left lg:text-base",
                other.id === kindId ? "border-foreground bg-foreground text-background" : "border-transparent bg-background/60 hover:bg-background",
              )}
            >
              <ServiceMapSheet isStill view={other.opensOn} marks={nowOn(other.opensOn)} className="w-full max-w-15 shrink-0 rounded-md ring-1 ring-black/10 lg:w-13" />
              {other.title}
            </button>
          ))}
        </div>

        <div className={cn(panelClass, "@container")}>
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h4 className="text-lg font-bold">{kind.title}</h4>
            {kind.views.length > 1 && (
              <div role="group" aria-label="View" className={cn(groupClass, "gap-1.5")}>
                {kind.views.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === view}
                    onClick={() => setOpenViews({ ...openViews, [kindId]: id })}
                    className={cn(
                      "flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[8px] border border-(--app-border) px-3 text-[13px] font-semibold transition-colors",
                      id === view ? "bg-(--app-selected) text-(--app-on-selected)" : "hover:bg-(--app-idle)",
                    )}
                  >
                    {label}
                    {nowOn(id).length > 0 && <span className="size-1.5 rounded-full bg-(--app-accent)"><span className="sr-only">, drawn on</span></span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-4 @lg:flex-row @lg:justify-center @lg:gap-5">
            <Paper key={view} view={view} title={kind.title} marks={marks} pen={pen} onChange={change} />

            <div className="flex flex-col gap-4 @lg:w-38 @lg:shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div role="group" aria-label="Pen" className={groupClass}>
                  {pens.map(({ name, width }) => (
                    <button
                      key={name}
                      type="button"
                      aria-label={name}
                      aria-pressed={width === pen.width}
                      onClick={() => setPen({ ...pen, width })}
                      className="grid size-11 cursor-pointer place-items-center @lg:size-12"
                    >
                      <span className={cn("grid size-7.5 place-items-center rounded-full bg-white ring-offset-2 ring-offset-(--app-card)", width === pen.width ? "ring-2 ring-(--app-foreground)" : "ring-1 ring-(--app-border)")}>
                        <span
                          className="rounded-full"
                          style={{ width: Math.min(18, width * 2), height: Math.min(18, width * 2), backgroundColor: pen.color, opacity: isMarker(width) ? 0.5 : 1 }}
                        />
                      </span>
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="Pen color" className={groupClass}>
                  {inks.map(({ name, color }) => (
                    <button
                      key={name}
                      type="button"
                      aria-label={name}
                      aria-pressed={color === pen.color}
                      onClick={() => setPen({ ...pen, color })}
                      className="grid h-11 w-10 cursor-pointer place-items-center @lg:size-12"
                    >
                      <span
                        className={cn("size-6.5 rounded-full ring-offset-2 ring-offset-(--app-card)", color === pen.color ? "ring-2 ring-(--app-foreground)" : "ring-1 ring-(--app-border)")}
                        style={{ backgroundColor: color }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {view === kind.opensOn && (
                <div role="group" aria-label="Shortcuts">
                  <p aria-hidden="true" className={toolLabelClass}>{kindId === "waiver" ? "Fill in" : "Add"}</p>
                  <div className={cn(groupClass, "mt-1.5 gap-1.5")}>
                    {kind.shortcuts.map(({ label, marks: added }) => {
                      const isOn = marks.some(({ from }) => from === label);
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={isOn}
                          onClick={() => change(isOn ? marks.filter(({ from }) => from !== label) : [...marks, ...added])}
                          className={cn(
                            "flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors",
                            isOn ? "border-(--app-accent) bg-(--app-selected) text-(--app-on-selected)" : "border-(--app-border) hover:bg-(--app-idle)",
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex gap-2 @lg:mt-auto @lg:flex-wrap">
                <IconButton icon={Undo2} label="Undo" isOff={!canUndo} onClick={() => setDrawings({ ...drawings, [view]: drawings[view]!.slice(0, -1) })} />
                <IconButton icon={Trash2} label="Clear this view" isOff={!marks.length} onClick={() => change(blank)} />
                <button
                  type="button"
                  aria-disabled={isSaved}
                  onClick={() => !isSaved && save()}
                  className={cn(appButtonClass, "flex-1 whitespace-nowrap transition-colors @lg:w-full @lg:flex-none", isSaved ? "cursor-default bg-(--app-success-soft) text-(--app-success)" : "cursor-pointer")}
                >
                  {isSaved ? <><Check aria-hidden="true" className="size-4" />Saved</> : "Save to Dana"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className={cn(panelClass, "pb-1 lg:col-start-2 xl:col-start-auto")}>
          <div className="flex items-center gap-3">
            <AppAvatar>DK</AppAvatar>
            <div>
              <p className="text-base leading-snug font-bold">Dana Kowalski</p>
              <h4 className="text-[13px] text-(--app-muted)">Service maps and forms</h4>
            </div>
          </div>
          <ul className="mt-3 divide-y divide-(--app-border) border-t border-(--app-border)">
            {saved.map(({ kind: { id, title, service, opensOn }, views }) => {
              const shown = views.find(({ marks: drawn }) => drawn.length) ?? { id: opensOn, marks: blank };
              return <Record key={id} view={shown.id} marks={shown.marks} title={service} detail={`${title} · Today`} isNew />;
            })}
            <Record view="back" marks={lastHaircut} title="Haircut" detail="Hair Blueprint · Oct 20" />
          </ul>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p role="status" className="text-foreground/75">{news}</p>
        <button
          type="button"
          onClick={startOver}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-current/25 px-4.5 text-sm font-semibold transition-colors hover:bg-foreground/5"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Start over
        </button>
      </div>
    </>
  );
}

/** The paper to draw on. One finger or the mouse draws, and notes can be dragged. */
function Paper({ view, title, marks, pen, onChange }: {
  view: ViewId;
  title: string;
  marks: Mark[];
  pen: { color: string; width: number };
  onChange: (marks: Mark[]) => void;
}) {
  /** The line being drawn or the note being moved. Moves can come faster than the page is drawn. */
  const hold = useRef<{ pointer: number; points: Point[]; note?: number; moved?: boolean } | null>(null);
  const [held, setHeld] = useState<Mark[] | null>(null);

  function at({ currentTarget, clientX, clientY }: PointerEvent<HTMLDivElement>): Point {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    return [((clientX - left) / width) * sheetWidth, ((clientY - top) / height) * sheetHeight];
  }

  /** The marks with what's being held in its place. */
  function placed(): Mark[] {
    const { points, note } = hold.current!;
    if (note === undefined) return [...marks, { ...pen, points: [...points] }];
    return marks.map((mark, index) => (index === note && isNote(mark) ? { ...mark, at: points[points.length - 1] } : mark));
  }

  function take(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || hold.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const index = (event.target as Element).closest<HTMLElement>("[data-note]")?.dataset.note;
    hold.current = { pointer: event.pointerId, points: [at(event)], note: index === undefined ? undefined : Number(index) };
    if (index === undefined) setHeld(placed());
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (hold.current?.pointer !== event.pointerId) return;
    const point = at(event);
    const last = hold.current.points[hold.current.points.length - 1];
    // Too close to matter, as in the app.
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 0.6) return;
    hold.current.points.push(point);
    hold.current.moved = true;
    setHeld(placed());
  }

  function letGo(event: PointerEvent<HTMLDivElement>) {
    if (hold.current?.pointer !== event.pointerId) return;
    // A second finger means zooming, so that line isn't kept.
    const isKept = event.type === "pointerup" && (hold.current.note === undefined || hold.current.moved);
    if (isKept) onChange(placed());
    hold.current = null;
    setHeld(null);
  }

  return (
    <div
      role="img"
      aria-label={`${title}, ${marks.length ? "with drawings and notes" : "blank"}`}
      onPointerDown={take}
      onPointerMove={move}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      className="mx-auto w-full max-w-92 cursor-crosshair touch-pinch-zoom overflow-hidden rounded-[10px] ring-1 ring-black/10 select-none @lg:mx-0 [&_[data-note]]:cursor-grab"
    >
      <ServiceMapSheet view={view} marks={held ?? marks} />
    </div>
  );
}

function IconButton({ icon: Icon, label, isOff, onClick }: { icon: LucideIcon; label: string; isOff: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      // Stays focusable, so keyboard users keep their place.
      aria-disabled={isOff}
      onClick={() => !isOff && onClick()}
      className="grid size-11.5 cursor-pointer place-items-center rounded-[10px] border border-(--app-border) transition-colors hover:bg-(--app-idle) aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
    >
      <Icon aria-hidden="true" className="size-4.5" />
    </button>
  );
}

function Record({ view, marks, title, detail, isNew = false }: { view: ViewId; marks: Mark[]; title: string; detail: string; isNew?: boolean }) {
  return (
    <li className={cn("flex items-center gap-3 py-3", isNew && "motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in motion-safe:slide-in-from-top-3")}>
      <ServiceMapSheet isStill view={view} marks={marks} className="w-12 shrink-0 rounded-[6px] ring-1 ring-black/10" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="text-[13px] text-(--app-muted)">{detail}</p>
      </div>
    </li>
  );
}
