/**
 * The service maps and forms in the demo. The kinds, views, pens and sizes are the app's, from its
 * `service_map_models.dart` and `service_map_painter.dart`, and the drawings in /public/blendiq/maps are
 * its `service_map_outline_data.dart` as SVGs. Everything is placed in a box of 300 by 400.
 */
export const sheetWidth = 300;
export const sheetHeight = 400;

export type Point = readonly [x: number, y: number];
type Shared = {
  color: string;
  /** Milliseconds until it draws itself. Without one, someone drew it and it's just there. */
  delay?: number;
  /** The shortcut that put it there, which also takes it off. */
  from?: string;
};
export type Line = Shared & { points: readonly Point[]; width: number };
export type Note = Shared & { text: string; at: Point };
export type Mark = Line | Note;
export const isNote = (mark: Mark): mark is Note => "text" in mark;

export const inks = [
  { name: "Ink", color: "#171717" }, { name: "Pink", color: "#db2777" }, { name: "Orange", color: "#ea580c" },
  { name: "Green", color: "#16a34a" }, { name: "Blue", color: "#2563eb" }, { name: "Purple", color: "#7c3aed" },
] as const;
const [ink, pink, , , blue, purple] = inks.map(({ color }) => color);
export const pens = [{ name: "Fine", width: 1.5 }, { name: "Medium", width: 3 }, { name: "Marker", width: 14 }] as const;
const [fine, medium, marker] = pens.map(({ width }) => width);
/** Lines at least this wide are see-through, like a highlighter. */
export const isMarker = (width: number) => width >= 10;

const round = (value: number) => Math.round(value * 10) / 10;

/** A line through its points, smoothed through the middle of each pair as the app does it. */
export function pathOf(points: readonly Point[]) {
  const [[startX, startY]] = points;
  const curves = points.slice(1, -1).map(([x, y], index) => {
    const [nextX, nextY] = points[index + 2];
    return `Q${round(x)} ${round(y)} ${round((x + nextX) / 2)} ${round((y + nextY) / 2)}`;
  });
  const [endX, endY] = points[points.length - 1];
  return `M${round(startX)} ${round(startY)}${curves.join("")}L${round(endX)} ${round(endY)}`;
}

/** Marks that draw themselves one after another. */
const drawn = (marks: Mark[], step = 160): Mark[] => marks.map((mark, index) => ({ ...mark, delay: index * step }));
const line = (color: string, width: number, ...points: Point[]): Line => ({ color, width, points });
const note = (color: string, text: string, x: number, y: number): Note => ({ color, text, at: [x, y] });

/** Two passes of the marker along a nail, from its tip to its base. */
const polish = (color: string, [tipX, tipY]: Point, [baseX, baseY]: Point, apart = 3.4): Line => {
  const length = Math.hypot(baseX - tipX, baseY - tipY);
  const [x, y] = [(apart * (baseY - tipY)) / length, (-apart * (baseX - tipX)) / length];
  return line(
    color, marker,
    [tipX + x, tipY + y], [tipX + x, tipY + y], [baseX + x, baseY + y], [baseX + x, baseY + y],
    [baseX - x, baseY - y], [baseX - x, baseY - y], [tipX - x, tipY - y], [tipX - x, tipY - y],
  );
};
export const nails = {
  thumb: polish(pink, [30.5, 166], [41, 184], 3),
  index: polish(pink, [103, 41], [103, 59.5]),
  middle: polish(pink, [153, 15], [153, 35]),
  ring: polish(pink, [201.5, 42], [201.5, 60]),
  pinky: polish(pink, [250.5, 92.5], [247, 107], 3),
};

/** One length of lash: shaded over the lashes, and written in the band under them. */
const zone = (color: string, text: string, from: Point, to: Point, at: Point): [Line, Note] => [line(color, marker, from, to), note(color, text, ...at)];
export const lashZones = [
  zone(purple, "12mm", [55, 181], [78, 198], [62, 272]),
  zone(blue, "11mm", [94, 206], [118, 212], [106, 293]),
  zone(pink, "10mm", [134, 213], [160, 211], [150, 300]),
  zone(purple, "9mm", [176, 207], [200, 197], [194, 293]),
  zone(blue, "8mm", [215, 190], [238, 175], [238, 272]),
];

/** "Dana Kowalski", more or less, and Maya's, from the top left of a signature's box. */
const signatures = {
  dana: [
    [[17, 5], [14, 15], [11, 27], [10, 31]],
    [[7, 9], [16, 2], [32, 4], [37, 16], [28, 29], [12, 33], [4, 29], [12, 26], [26, 31], [37, 30], [45, 22], [41, 19], [36, 25], [39, 31], [46, 23], [46, 30], [51, 27], [54, 21], [54, 31], [59, 21], [63, 22], [62, 31], [68, 25], [74, 20], [69, 21], [66, 28], [71, 31], [76, 21], [76, 31], [84, 27], [97, 25], [112, 19]],
  ],
  maya: [
    [[4, 32], [10, 16], [15, 4], [17, 20], [19, 30], [25, 16], [31, 4], [32, 20], [33, 31], [40, 27], [47, 21], [42, 21], [39, 28], [44, 31], [49, 21], [49, 30], [55, 22], [55, 30], [62, 21], [58, 36], [51, 42], [54, 34], [68, 28], [76, 21], [71, 22], [68, 29], [74, 31], [78, 22], [79, 31], [92, 27], [108, 22]],
  ],
} satisfies Record<string, Point[][]>;
const signature = (who: keyof typeof signatures, x: number, y: number) =>
  signatures[who].map((points) => line(ink, 1.6, ...points.map(([right, down]): Point => [x + right, y + down])));
export const danaSigns = signature("dana", 20, 337);
export const mayaSigns = signature("maya", 156, 336);
/** A ring around the Y of a question. */
const circled = (x: number, y: number) =>
  line(ink, fine, [x + 4, y - 6], [x - 5, y - 7], [x - 7, y], [x - 4, y + 6], [x + 5, y + 6], [x + 7, y - 2], [x + 2, y - 7], [x - 4, y - 6]);
export const photosAllowed = circled(264.5, 172.5);

export type KindId = "nails" | "hair" | "lashes" | "waiver";
export type ViewId =
  | "left-hand" | "right-hand" | "front" | "back" | "left" | "right" | "crown" | "left-eye" | "right-eye" | "waiver";
export type Kind = {
  id: KindId;
  title: string;
  /** What it's saved as. */
  service: string;
  views: { id: ViewId; label: string }[];
  /** The view it opens on. Its shortcuts are for this one. */
  opensOn: ViewId;
  help: string;
  pen: { color: string; width: number };
  /** What's drawn when it's opened. */
  start: Mark[];
  shortcuts: { label: string; marks: Mark[] }[];
};

const kindsAsWritten: Kind[] = [
  {
    id: "nails", title: "Nail Map", service: "Gel polish",
    views: [{ id: "left-hand", label: "Left Hand" }, { id: "right-hand", label: "Right Hand" }],
    opensOn: "left-hand",
    help: "Two nails to go. Pick a color and paint them.",
    pen: { color: pink, width: marker },
    start: drawn([nails.thumb, nails.index, nails.middle]),
    shortcuts: [
      { label: "Almond", marks: [note(ink, "Almond", 57, 118)] },
      { label: "Chrome", marks: [note(purple, "Chrome", 252, 60)] },
      { label: "Gel", marks: [note(pink, "Gel", 153, 260)] },
    ],
  },
  {
    id: "hair", title: "Hair Blueprint", service: "Highlights",
    views: [
      { id: "front", label: "Front" }, { id: "back", label: "Back" }, { id: "left", label: "Left" },
      { id: "right", label: "Right" }, { id: "crown", label: "Crown" },
    ],
    opensOn: "back",
    help: "Draw your sections and foils, or add a note.",
    pen: { color: pink, width: medium },
    start: drawn([
      line(blue, fine, [150, 54], [150, 120], [150, 190], [150, 250]),
      line(blue, fine, [66, 125], [105, 108], [150, 103], [195, 108], [235, 125]),
      line(blue, fine, [70, 176], [105, 162], [150, 158], [195, 162], [230, 176]),
      ...[-58, -40, -22, 22, 40, 58].map((from) => line(pink, medium, [150 + from * 0.72, 72 + Math.abs(from) * 0.22], [150 + from, 97 + Math.abs(from) * 0.12])),
      note(pink, "Foils", 150, 82),
    ], 110),
    shortcuts: [
      { label: "Toner", marks: [note(purple, "Toner", 150, 132)] },
      { label: "0° guide", marks: [line(ink, fine, [84, 240], [115, 247], [150, 250], [185, 247], [216, 240]), note(ink, "0° guide", 150, 270)] },
      { label: "Balayage", marks: [
        line(pink, marker, [97, 182], [94, 205], [96, 228]), line(pink, marker, [203, 182], [206, 205], [204, 228]), note(pink, "Balayage", 150, 205),
      ] },
    ],
  },
  {
    id: "lashes", title: "Lash Map", service: "Hybrid set",
    views: [{ id: "left-eye", label: "Left Eye" }, { id: "right-eye", label: "Right Eye" }],
    opensOn: "left-eye",
    help: "Mark the lengths from the outer corner to the inner one.",
    pen: { color: purple, width: fine },
    start: drawn(lashZones.slice(0, 3).flat(), 120),
    shortcuts: [
      { label: "9mm", marks: [...lashZones[3]] },
      { label: "8mm", marks: [...lashZones[4]] },
      { label: "CC curl", marks: [note(ink, "CC curl", 150, 130)] },
    ],
  },
  {
    id: "waiver", title: "Liability Waiver", service: "Color",
    views: [{ id: "waiver", label: "Waiver" }],
    opensOn: "waiver",
    help: "Dana signs right on your screen. Try it with your finger or mouse.",
    pen: { color: ink, width: fine },
    start: [],
    shortcuts: [
      { label: "Photos: yes", marks: [photosAllowed] },
      { label: "Dana signs", marks: danaSigns },
      { label: "Maya signs", marks: mayaSigns },
    ],
  },
];

/** Every kind, with each shortcut's marks named after it. */
export const kinds = kindsAsWritten.map((kind) => ({
  ...kind,
  shortcuts: kind.shortcuts.map(({ label, marks }) => ({ label, marks: drawn(marks, 350).map((mark) => ({ ...mark, from: label })) })),
}));

/** What's already on Dana's profile, from the haircut in the Client Vault demo. */
export const lastHaircut: Mark[] = [
  line(blue, fine, [150, 54], [150, 150], [150, 262]),
  line(blue, fine, [72, 190], [150, 172], [228, 190]),
  line(pink, medium, [88, 246], [150, 258], [212, 246]),
  note(blue, "45° elevation", 150, 140), note(pink, "Point cut", 150, 282),
];
