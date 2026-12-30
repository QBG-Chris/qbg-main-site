"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { textareaClass } from "@/components/ui/textarea";
import {
  plainText, sampleText, templateParts, TEXT_LIMIT, TEXT_VARIABLES, textLength, type TextVariable,
} from "@/lib/salon-data";
import { cn } from "@/lib/utils";

const chipClass =
  "mx-0.5 inline-block rounded-full bg-accent px-2 text-xs leading-5 font-semibold text-accent-foreground dark:bg-primary/20 dark:text-primary";
const VARIABLES = Object.entries(TEXT_VARIABLES) as [TextVariable, string][];

/** What's written in the box, with its chips as variables. */
function read(node: Node): string {
  if (node instanceof Text) return node.data;
  if (node instanceof HTMLElement && node.dataset.variable) return `{{${node.dataset.variable}}}`;
  if (node instanceof HTMLBRElement) return "\n";
  return Array.from(node.childNodes, read).join("");
}

function toHTML(template: string) {
  const holder = document.createElement("div");
  for (const part of templateParts(template)) {
    if (typeof part === "string") {
      holder.append(part);
      continue;
    }
    const chip = document.createElement("span");
    chip.className = chipClass;
    chip.contentEditable = "false";
    chip.dataset.variable = part.variable;
    chip.textContent = TEXT_VARIABLES[part.variable];
    holder.append(chip);
  }
  return holder.innerHTML.replaceAll("\n", "<br>");
}

/** Moves the cursor to the nearer side of the chip it's in, as nothing can be typed inside one. */
function leaveChip() {
  const selection = getSelection();
  const node = selection?.focusNode;
  const chip = (node instanceof Element ? node : node?.parentElement)?.closest("[data-variable]");
  if (!selection?.isCollapsed || !chip?.parentNode) return;
  const isPast = node === chip ? selection.focusOffset > 0 : selection.focusOffset * 2 >= chip.textContent.length;
  selection.collapse(chip.parentNode, Array.from<Node>(chip.parentNode.childNodes).indexOf(chip) + Number(isPast));
}

/** Puts words and chips where the cursor is. This is the only way that undo knows about. */
function insert(template: string) {
  document.execCommand("insertHTML", false, toHTML(template));
  leaveChip();
}

/** A form that's being saved turns off its fields, but the box isn't one. */
const isLocked = (box: Element) => box.matches("fieldset:disabled *");

/** The box itself. The browser changes what's in it, so it only ever starts from `start`. */
function TemplateBox({ box, start, onChange, ...labels }: {
  box: React.RefObject<HTMLDivElement | null>;
  start: string;
  onChange: (template: string) => void;
  "aria-labelledby": string;
  "aria-describedby": string;
  "aria-invalid": boolean;
}) {
  const [content] = useState(() => templateParts(start).map((part, index) => typeof part === "string" ? part : (
    <span key={index} className={chipClass} contentEditable={false} data-variable={part.variable} suppressContentEditableWarning>
      {TEXT_VARIABLES[part.variable]}
    </span>
  )));

  // React's own version of this event says less about what is about to change.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    function check(event: InputEvent) {
      if (isLocked(element!) || event.inputType.startsWith("format")) return event.preventDefault();
      if (event.inputType !== "insertParagraph") return;
      event.preventDefault();
      document.execCommand("insertLineBreak");
    }
    element.addEventListener("beforeinput", check);
    return () => element.removeEventListener("beforeinput", check);
  }, [box]);

  /** Copies variables as they're saved, so they can be pasted into another text. */
  function copy(event: React.ClipboardEvent) {
    const selection = getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", read(selection.getRangeAt(0).cloneContents()));
    if (event.type === "cut" && !isLocked(event.currentTarget)) document.execCommand("delete");
  }

  return (
    <div
      {...labels}
      ref={box}
      role="textbox"
      aria-multiline="true"
      tabIndex={0}
      contentEditable
      suppressContentEditableWarning
      onInput={(event) => onChange(read(event.currentTarget))}
      onCopy={copy}
      onCut={copy}
      onPaste={(event) => {
        event.preventDefault();
        if (!isLocked(event.currentTarget)) insert(plainText(event.clipboardData.getData("text/plain")).replace(/\r\n?/g, "\n"));
      }}
      onDrop={(event) => event.preventDefault()}
      className={cn(textareaClass, "min-h-24 leading-7 whitespace-pre-wrap wrap-anywhere aria-invalid:border-destructive sm:leading-7")}
    >
      {content}
    </div>
  );
}

/**
 * Writes one automatic text. Variables are chips that go in at the cursor and are deleted whole, as
 * in the BlendIQ app, and a preview shows what a client would get. The form gets it as `text`.
 */
export function TemplateField({ value, standard }: { value: string; standard: string }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const cursor = useRef<Range>(null);
  const [text, setText] = useState(value);
  const [start, setStart] = useState({ text: value, version: 0 });
  const length = textLength(plainText(text));
  const isTooLong = length > TEXT_LIMIT;

  // Someone who gets to the buttons with the keyboard has left the box by then.
  useEffect(() => {
    function remember() {
      const selection = getSelection();
      if (!selection?.rangeCount || !box.current?.contains(selection.anchorNode)) return;
      leaveChip();
      cursor.current = selection.getRangeAt(0).cloneRange();
    }
    document.addEventListener("selectionchange", remember);
    return () => document.removeEventListener("selectionchange", remember);
  }, []);

  // The button for this goes away once it's used.
  useEffect(() => {
    if (start.version) box.current?.focus();
  }, [start.version]);

  function insertVariable(variable: TextVariable) {
    const element = box.current;
    const selection = getSelection();
    if (!element || !selection) return;
    const range = cursor.current;
    element.focus();
    selection.removeAllRanges();
    if (range && element.contains(range.commonAncestorContainer)) {
      selection.addRange(range);
    } else {
      selection.selectAllChildren(element);
      selection.collapseToEnd();
    }
    insert(`{{${variable}}}`);
  }

  function startOver() {
    cursor.current = null;
    setText(standard);
    setStart(({ version }) => ({ text: standard, version: version + 1 }));
  }

  return (
    <div className="space-y-4 text-sm">
      <input type="hidden" name="text" value={text} />
      <div className="space-y-1.5">
        <p id={`${id}-label`} className="font-medium">Message</p>
        <TemplateBox
          key={start.version} box={box} start={start.text} onChange={setText}
          aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`} aria-invalid={isTooLong}
        />
        <div id={`${id}-help`} className="flex items-start justify-between gap-4 text-muted-foreground">
          <p>Variables count at their longest, like a long client name.</p>
          <p className={cn("shrink-0 tabular-nums", isTooLong && "font-semibold text-destructive")}>
            {length}/{TEXT_LIMIT}<span className="sr-only"> characters</span>
          </p>
        </div>
      </div>
      <div role="group" aria-labelledby={`${id}-variables`} className="space-y-2">
        <p id={`${id}-variables`} className="font-medium">Insert variable</p>
        <div className="flex flex-wrap gap-2">
          {VARIABLES.map(([variable, label]) => (
            <Button
              key={variable} type="button" variant="outline" size="sm"
              // Keeps the cursor where it is.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insertVariable(variable)}
            >
              <Plus aria-hidden="true" /> {label}
            </Button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-medium">Preview</p>
        <div className="rounded-lg border border-border bg-muted/40 px-3 py-4">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-green-700 px-3.5 py-2 whitespace-pre-wrap wrap-anywhere text-white empty:hidden">
            {sampleText(plainText(text))}
          </p>
          {!text.trim() && <p className="text-center text-muted-foreground">Your message will appear here.</p>}
        </div>
      </div>
      {text.trim() !== standard && <Button type="button" variant="outline" size="sm" onClick={startOver}>Use the default wording</Button>}
    </div>
  );
}
