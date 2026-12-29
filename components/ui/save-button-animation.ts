import {
  DRAIN, easeInOut, easeOut, ENTER, failedMark, JOINED, level, mix, part, REFILL, savedMark, SPLIT, SPREAD, stirringMark, type Mark,
} from "@/lib/save-button-motion";

export type SaveStage = "ready" | "saving" | "saved" | "failed";

/** What a button that couldn't save offers. */
export const RETRY = "Retry";

/** How long "Saved" stays before the label returns. */
const HOLD = 1600;
const FADE = [0, 240] as const;

/** Half the width of each result's mark, the space before its word, and the space kept clear beside them. */
const CHECK_HALF = 7.4;
const BANG_HALF = 1.7;
const GAP = 7;
const MARGIN = 10;

/** How long each stage has something new to draw. Stirring goes on until there's an answer. */
const LENGTH: Record<SaveStage, number> = { ready: FADE[1], saving: Infinity, saved: 600, failed: DRAIN[1] };

/** What the site's own CSS says, read when a stage begins. */
type Look = { ink: string; success: string; onSuccess: string; error: string; onError: string; edge: string; font: string; scale: number };

/**
 * Draws a save button's stages on a canvas over its label. BlendIQ's lib/src/shared/save_button.dart
 * is the original. Its fill is this button's own background, so any variant works.
 */
export class SaveAnimation {
  private stage: SaveStage = "ready";
  /** The stage before this one, while something of it is left to show. */
  private previous: SaveStage | null = null;
  private startedAt = 0;
  private time = 0;
  /** Where the drops were when the answer came. */
  private from: Mark | null = null;
  /** An answer that came before the drops had met. */
  private answer: SaveStage | null = null;
  /** Whether the device asks for less motion. */
  private isStill = false;
  private look: Look | null = null;
  private frame = 0;
  private hold = 0;

  constructor(
    private readonly button: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly label: HTMLElement,
    private readonly onSettled: () => void,
    private word = "Saved",
  ) {}

  show(stage: SaveStage, word: string) {
    this.word = word;
    if (stage === (this.answer ?? this.stage)) return;
    // Let the drops meet first, so a quick answer still reads as one.
    if (this.stage === "saving" && stage !== "ready" && !this.isStill && this.time < ENTER) this.answer = stage;
    else this.begin(stage);
  }

  /** Draws the stage as it stands, after the button changed size or the site changed its colors. */
  redraw() {
    if (this.stage === "ready" || !this.look) return;
    this.look = this.readLook();
    this.draw();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    window.clearTimeout(this.hold);
  }

  private begin(next: SaveStage) {
    this.dispose();
    if (this.stage === "saving") this.from = this.mark();
    this.previous = this.stage;
    this.stage = next;
    this.answer = null;
    this.time = 0;
    this.startedAt = performance.now();
    this.isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.look = this.readLook();
    if (next === "saved") this.hold = window.setTimeout(this.onSettled, HOLD);
    this.draw();
    if (!this.isStill) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.time = Math.max(0, now - this.startedAt);
    if (this.answer && this.time >= ENTER) return this.begin(this.answer);
    this.draw();
    if (this.time < LENGTH[this.stage]) this.frame = requestAnimationFrame(this.tick);
  };

  private readLook(): Look {
    const styles = getComputedStyle(this.button);
    const token = (name: string) => styles.getPropertyValue(name).trim();
    return {
      ink: styles.color,
      success: token("--status-success-ink"), onSuccess: token("--status-success-soft"),
      error: token("--status-error-soft"), onError: token("--status-error-ink"), edge: token("--status-edge"),
      font: `${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`,
      scale: parseFloat(styles.fontSize) / 14,
    };
  }

  /** `time`, or the end of the stage when nothing should move. Still drops sit side by side. */
  private get shownTime() {
    return !this.isStill ? this.time : this.stage === "saving" ? 1270 : 9999;
  }

  /** Coming back from "Retry", rather than from the label. */
  private get isAgain() {
    return this.stage === "saving" && this.previous === "failed";
  }

  private mark(): Mark {
    const from = this.from ?? stirringMark(ENTER);
    switch (this.stage) {
      case "saving":
        return stirringMark(this.shownTime, { labelWidth: this.label.offsetWidth / (this.look?.scale ?? 1), again: this.isAgain });
      case "saved":
        return savedMark(this.shownTime, from);
      case "failed":
        return failedMark(this.shownTime, from);
      case "ready":
        return this.previous === "saved" ? savedMark(9999, from) : from;
    }
  }

  /** Leaves only what's between the drops of the label, which wipe it away as they come in. */
  private wipeLabel(mark: Mark, scale: number) {
    const { style } = this.label;
    if (this.stage === "ready") {
      style.clipPath = "";
      style.opacity = this.previous === "saving" ? String(part(this.shownTime, FADE)) : "";
    } else if (this.stage !== "saving" || this.isAgain || this.shownTime >= ENTER) {
      style.opacity = "0";
    } else {
      const width = Math.max(0, Math.abs(mark.second.x) - 3) * 2 * scale;
      style.clipPath = `inset(0 max(0px, calc(50% - ${width / 2}px)))`;
      style.opacity = String(1 - part(this.shownTime, [60, 200]));
    }
  }

  private draw() {
    const context = this.canvas.getContext("2d");
    if (!context || !this.look) return;
    const { look, stage, previous, shownTime: time } = this;
    const [width, height] = [this.canvas.clientWidth, this.canvas.clientHeight];
    const density = Math.min(3, window.devicePixelRatio || 1);
    const [across, down] = [Math.round(width * density), Math.round(height * density)];
    // Setting a size also clears the canvas, even to the size it has.
    if (this.canvas.width !== across || this.canvas.height !== down) [this.canvas.width, this.canvas.height] = [across, down];
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);

    const mark = this.mark();
    this.wipeLabel(mark, look.scale);
    const [x, y] = [width / 2, height / 2];
    const corner = Math.hypot(x, y) + 4;

    const flood = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
    };
    const circle = (radius: number) => {
      const path = new Path2D();
      path.arc(x, y, Math.max(0, radius), 0, 2 * Math.PI);
      return path;
    };
    const within = (path: Path2D, paint: () => void) => {
      context.save();
      context.clip(path);
      paint();
      context.restore();
    };
    /** `tint` sets the second drop apart from the first, from 0 to 1, by letting the button show through. */
    const paintMark = (color: string, { at = x, tint = 0 } = {}) => {
      context.save();
      context.translate(at, y);
      context.scale(look.scale, look.scale);
      context.fillStyle = color;
      if (tint > 0 && mark.distance > 0) {
        const { first, second, blend } = mark;
        const gradient = context.createLinearGradient(first.x, first.y, second.x, second.y);
        gradient.addColorStop(0.499 - 0.32 * blend, color);
        gradient.addColorStop(0.501 + 0.32 * blend, `color-mix(in srgb, ${color} ${100 - 38 * tint}%, transparent)`);
        context.fillStyle = gradient;
      }
      context.fill(mark.path);
      context.restore();
    };
    /**
     * The mark, which steps aside for `word` to come out from behind it. `half` is half the mark's
     * width, and `shown` how much of this has happened. It stays alone when there's no room.
     */
    const paintResult = (color: string, word: string, half: number, shown: number, tint = 0) => {
      context.font = look.font;
      const text = context.measureText(word);
      const all = (half * 2 + GAP) * look.scale + text.width;
      if (shown === 0 || width - MARGIN * 2 < all - 0.01) return paintMark(color, { tint });
      const aside = (half * look.scale - all / 2) * shown;
      paintMark(color, { at: x + aside, tint });
      context.save();
      context.globalAlpha = part(shown, [0.15, 0.9]);
      context.fillStyle = color;
      context.fillText(
        word, x + aside + (half + GAP) * look.scale - 10 * look.scale * (1 - shown),
        y + (text.fontBoundingBoxAscent - text.fontBoundingBoxDescent) / 2,
      );
      context.restore();
    };
    const paintSaved = (shown: number) => paintResult(look.onSuccess, this.word, CHECK_HALF, shown);

    if (stage === "ready") {
      const left = 1 - part(time, FADE);
      if (left === 0 || !previous) return;
      if (previous === "saving") {
        context.globalAlpha = left;
        paintMark(look.ink, { tint: 1 });
        context.globalAlpha = 1;
      } else if (previous === "saved") {
        // The color closes back up over the label.
        within(circle(corner * easeInOut(left)), () => {
          flood(look.success);
          paintSaved(1);
        });
      }
    } else if (stage === "saving") {
      const tint = part(time, [0, 160]);
      const filled = this.isAgain ? part(time, REFILL) : 1;
      if (filled === 1) return paintMark(look.ink, { tint });
      const surface = mix(height + 5, -5, easeOut(filled));
      const swell = 3 * Math.sin(Math.PI * filled);
      within(level(width, height, surface, swell, time, true), () => {
        flood(look.error);
        paintMark(look.onError);
      });
      within(level(width, height, surface, swell, time), () => paintMark(look.ink, { tint }));
    } else if (stage === "saved") {
      const spread = part(time, SPREAD);
      if (time < JOINED) return paintMark(look.ink, { tint: 1 - part(time, [20, 145]) });
      if (spread === 0) return paintMark(look.ink);
      const shown = easeOut(part(time, [250, 470]));
      if (spread < 1) {
        const reach = mix(5, corner, easeOut(spread));
        // The wet edge of the color as it spreads.
        context.globalAlpha = 1 - part(time, [200, 480]);
        context.fillStyle = look.edge;
        context.fill(circle(reach + 5));
        context.globalAlpha = 1;
        context.fillStyle = look.success;
        context.fill(circle(reach));
      } else flood(look.success);
      paintSaved(shown);
    } else {
      const drained = part(time, DRAIN);
      const shown = easeOut(part(time, [330, 560]));
      const paintFailed = (color: string, tint = 0) => paintResult(color, RETRY, BANG_HALF, shown, tint);
      const tint = 1 - part(time, [SPLIT, 330]);
      const hollow = () => {
        flood(look.error);
        paintFailed(look.onError);
      };
      if (drained === 0) return paintFailed(look.ink, tint);
      if (drained === 1) return hollow();
      const surface = mix(-5, height + 5, easeInOut(drained));
      const swell = 3.2 * Math.sin(Math.PI * drained);
      within(level(width, height, surface, swell, time, true), hollow);
      within(level(width, height, surface, swell, time), () => paintFailed(look.ink, tint));
    }
  }
}
