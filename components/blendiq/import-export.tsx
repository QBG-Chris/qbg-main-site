"use client";

import { useEffect, useState, type CSSProperties, type PointerEvent } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, EllipsisVertical, FileSpreadsheet, ListFilter, Menu, Phone, Search } from "lucide-react";
import { useSeen } from "@/components/motion/play-when-seen";
import { cn } from "@/lib/utils";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";
import { AppAvatar } from "./app-ui";
import { clients } from "./client-cards";

const rows = clients.filter(({ name }) => ["Chloe Anders", "Dana Kowalski", "Jo Park", "Priya Shah", "Uma Nair"].includes(name));

/** The spreadsheet's tabs are over the last of them. */
const sheetRows = rows.slice(0, -1);
const tabs = ["clients", "appointments", "backbar", "finances"];

/** Where the icon comes to rest, in percent. It's on the line between two of the spreadsheet's columns. */
const rest = 54;
/** How long it takes to cross the first time, and to come back, in milliseconds. */
const sweep = 850;
const wayBack = 700;

/** Both sides have the same rows, so each client stays in place as the icon goes by. */
const topClass = "flex h-11 items-center px-3.5";
const toolsClass = "flex h-12 items-center gap-2";
const rowClass = "h-13";
const columnsClass = "grid grid-cols-[9%_45%_46%] items-center *:truncate @md:grid-cols-[7%_24%_23%_22%_24%]";
const cellClass = "border-l border-border px-2";
const wideCellClass = cn(cellClass, "hidden @md:block");

function Spreadsheet() {
  return (
    <div className="absolute inset-0 bg-background font-[Arial,Helvetica,sans-serif] text-[13px]">
      <p className={cn(topClass, "gap-3 text-xs text-muted-foreground")}>
        <FileSpreadsheet className="size-4.5 text-success" /><span>File</span><span>Edit</span><span>View</span>
        <b className="ml-auto text-[13px] text-foreground">clients.csv</b>
      </p>
      <p className={cn(toolsClass, "border-t border-border px-3.5 text-muted-foreground")}>
        <i className="font-serif">fx</i><span className="h-5 border-l border-border" />{rows[0].name}
      </p>
      <p className={cn(columnsClass, "h-8 border-y border-border bg-muted text-xs text-muted-foreground *:leading-8")}>
        <span /><span className={cellClass}>Name</span><span className={cellClass}>Phone</span>
        <span className={wideCellClass}>Allergies</span><span className={wideCellClass}>Last patch test</span>
      </p>
      {sheetRows.map(({ name, phone, allergies, patchTest }, index) => (
        <p key={name} className={cn(columnsClass, rowClass, "border-b border-border *:leading-13")}>
          <span className="bg-muted text-center text-xs text-muted-foreground">{index + 2}</span>
          <span className={cellClass}>{name}</span>
          <span className={cn(cellClass, "tabular-nums")}>{phone}</span>
          <span className={wideCellClass}>{allergies ?? "None"}</span>
          <span className={cn(wideCellClass, "tabular-nums")}>{patchTest ?? "\u00a0"}</span>
        </p>
      ))}
      <p className="grid h-18 grid-cols-4 bg-muted text-[11px] text-muted-foreground *:pt-3 *:text-center @md:text-xs">
        {tabs.map((tab, index) => (
          <span key={tab} className={cn(index === 0 && "border-b-2 border-success bg-background font-bold text-success")}>{tab}</span>
        ))}
      </p>
    </div>
  );
}

/** The app's client list, from its client_vault_page.dart. */
function ClientVault() {
  return (
    <div className="blendiq-app absolute inset-0 bg-(--app-card)! text-[13px]" style={{ clipPath: "inset(0 calc(100% - var(--in-blendiq) * 1%) 0 0)" }}>
      <p className={cn(topClass, "gap-2.5 text-[15px] font-bold")}><Menu className="size-4.5" />Client Vault</p>
      <div className={cn(toolsClass, "border-t border-(--app-border) px-3 text-(--app-muted)")}>
        <span className="flex h-9 flex-1 items-center gap-2 rounded-[14px] border border-(--app-muted)/35 px-3"><Search className="size-4" />Search clients</span>
        <span className="grid size-9 place-items-center rounded-full border border-(--app-muted)/35 text-(--app-foreground)"><ListFilter className="size-4" /></span>
      </div>
      <p className="h-8 px-4 text-xs leading-8 text-(--app-muted)">{rows.length} clients</p>
      {rows.map(({ name, phone }) => (
        <div key={name} className={cn(rowClass, "group flex items-center gap-3 pr-3 pl-3.5")}>
          {/* Pops up as the icon goes by. */}
          <AppAvatar className="size-9 text-xs [scale:clamp(0,(var(--in-blendiq)-6)/10,1)]">
            {name.split(" ").map(([letter]) => letter).join("")}
          </AppAvatar>
          <span className="flex h-full min-w-0 flex-1 items-center justify-between border-b border-(--app-border) leading-tight whitespace-nowrap group-last:border-0">
            <span>
              <b className="block font-semibold @md:text-sm">{name}</b>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-(--app-muted)"><Phone className="size-3" />{phone}</span>
            </span>
            <EllipsisVertical className="size-4.5" />
          </span>
        </div>
      ))}
    </div>
  );
}

const buttonClass =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-5 text-sm font-bold transition-colors duration-300";

/** It plays from "waiting" to "resting" by itself. The other two are people moving it. */
type Mode = "waiting" | "importing" | "settling" | "resting" | "sliding" | "dragging";

/**
 * The same clients as a spreadsheet and in BlendIQ. The icon sweeps across to import them, then comes part of the way back
 * to show both. After that it can be dragged, or sent either way with the buttons.
 */
export default function ImportExport({ className }: { className?: string }) {
  const [picture, isSeen] = useSeen<HTMLDivElement>();
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<Mode>("waiting");

  useEffect(() => {
    if (!isSeen) return;
    const go = (nextMode: Mode, place: number, wait: number) => {
      const next = setTimeout(() => {
        setMode(nextMode);
        setAt(place);
      }, wait);
      return () => clearTimeout(next);
    };
    if (mode === "waiting") {
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      return isStill ? go("resting", rest, 0) : go("importing", 100, 200);
    }
    if (mode === "importing") return go("settling", rest, sweep + 100);
    if (mode === "settling") return go("resting", rest, wayBack);
  }, [isSeen, mode]);

  function slideTo(place: number) {
    setMode("sliding");
    setAt(place);
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    // A mouse that's only passing over doesn't move the icon.
    if (event.type === "pointermove" && !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    // It glides to where it's pressed, then keeps up with the pointer.
    setMode(event.type === "pointermove" ? "dragging" : "sliding");
    setAt(Math.min(1, Math.max(0, (event.clientX - left) / width)) * 100);
  }

  const isImporting = mode === "importing" || (mode === "sliding" && at === 100);
  const isExporting = mode === "settling" || (mode === "sliding" && at === 0);

  return (
    <div ref={picture} role="group" aria-label="The same clients as a spreadsheet and in BlendIQ" className={cn("select-none", className)}>
      <div
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag(event);
        }}
        onPointerMove={drag}
        className={cn(
          "relative cursor-ew-resize touch-pan-y",
          mode === "importing" && "transition-[--in-blendiq] ease-in-out",
          mode === "settling" && "transition-[--in-blendiq] ease-pop",
          mode === "sliding" && "transition-[--in-blendiq] duration-500 ease-out",
        )}
        style={{ "--in-blendiq": at, transitionDuration: mode === "importing" ? `${sweep}ms` : mode === "settling" ? `${wayBack}ms` : undefined } as CSSProperties}
      >
        <div aria-hidden="true" className="@container relative h-100.5 overflow-hidden rounded-2xl border border-border shadow-xl shadow-black/10">
          <Spreadsheet />
          <ClientVault />
          <span className="absolute inset-y-0 left-[calc(var(--in-blendiq)*1%)] w-0.5 -translate-x-1/2 bg-primary shadow-[0_0_14px_1px_color-mix(in_oklab,var(--primary)_55%,transparent)] [opacity:min(1,var(--in-blendiq)/5,(100-var(--in-blendiq))/5)]" />
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={at}
          onChange={(event) => slideTo(event.currentTarget.valueAsNumber)}
          aria-label="Slide between the spreadsheet and BlendIQ"
          aria-valuetext={`${Math.round(at)}% BlendIQ, ${Math.round(100 - at)}% spreadsheet`}
          className="peer pointer-events-none absolute inset-0 size-full opacity-0"
        />
        {/* Stays inside the picture at either end. */}
        <Image
          src={blendiqIcon}
          alt=""
          draggable={false}
          className="pointer-events-none absolute top-full left-[calc(var(--in-blendiq)*1%)] size-15 translate-x-[calc(var(--in-blendiq)*-1%)] -translate-y-1/2 rounded-2xl drop-shadow-lg peer-focus-visible:outline-3 peer-focus-visible:outline-ring"
        />
      </div>
      <div className="mt-11 flex justify-between">
        <button
          type="button"
          onClick={() => slideTo(0)}
          className={cn(buttonClass, isExporting ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted")}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />Export
        </button>
        <button
          type="button"
          onClick={() => slideTo(100)}
          className={cn(buttonClass, isImporting ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted")}
        >
          Import<ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
