/**
 * Authored icon set: 24px grid, 2px round strokes, currentColor.
 * One family for every control so no emoji or unicode glyph stands in for an icon.
 *
 * Shapes are data, built with createElementNS, so no markup string reaches an HTML parser.
 */

type Shape = readonly [tag: "path" | "rect" | "circle", attrs: Readonly<Record<string, string>>];

const p = (d: string): Shape => ["path", { d }];

const SHAPES = {
  undo: [p("M9 14 4 9l5-5"), p("M4 9h10.5a5.5 5.5 0 0 1 0 11H11")],
  redo: [p("m15 14 5-5-5-5"), p("M20 9H9.5a5.5 5.5 0 0 0 0 11H13")],
  reset: [p("M3 12a9 9 0 1 0 3-6.7"), p("M3 4v5h5")],
  link: [
    p("M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"),
    p("M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7")
  ],
  front: [["rect", { x: "5", y: "5", width: "14", height: "14", rx: "2" }], p("M9 9h6M9 12h6M9 15h3")],
  cube: [p("M12 2.8 20 7.2v9.6l-8 4.4-8-4.4V7.2z"), p("M4 7.2 12 11.6l8-4.4M12 11.6v9.6")],
  left: [p("m14.5 5-7 7 7 7")],
  right: [p("m9.5 5 7 7-7 7")],
  up: [p("m5 14.5 7-7 7 7")],
  down: [p("m5 9.5 7 7 7-7")],
  smaller: [["circle", { cx: "10.5", cy: "10.5", r: "6.5" }], p("m20 20-4.8-4.8M7.5 10.5h6")],
  bigger: [["circle", { cx: "10.5", cy: "10.5", r: "6.5" }], p("m20 20-4.8-4.8M7.5 10.5h6M10.5 7.5v6")],
  tiltLeft: [p("M4.5 12a8 8 0 1 1 2.6 5.9"), p("M2 8.5 4.5 12 8 9.5")],
  tiltRight: [p("M19.5 12a8 8 0 1 0-2.6 5.9"), p("M22 8.5 19.5 12 16 9.5")],
  copy: [["rect", { x: "8.5", y: "8.5", width: "12", height: "12", rx: "2.5" }], p("M15.5 5.5v-.5A1.5 1.5 0 0 0 14 3.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h.5")],
  check: [p("m5 12.5 4.5 4.5L19 7.5")],
  shelf: [p("M3 10h18M3 20h18"), ["rect", { x: "5.5", y: "3.5", width: "5", height: "6.5", rx: "1" }], ["rect", { x: "13", y: "14", width: "6", height: "6", rx: "1" }]],
  pencil: [p("M4 20h4L19.5 8.5l-4-4L4 16z"), p("m13 7 4 4")],
  print: [p("M7 9V3h10v6"), ["rect", { x: "3", y: "9", width: "18", height: "8", rx: "2" }], p("M7 14h10v7H7z")],
  download: [p("M12 3v12"), p("m7 10 5 5 5-5"), p("M4 20h16")],
  share: [
    ["circle", { cx: "18", cy: "5", r: "2.5" }],
    ["circle", { cx: "6", cy: "12", r: "2.5" }],
    ["circle", { cx: "18", cy: "19", r: "2.5" }],
    p("m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4")
  ],
  live: [
    ["rect", { x: "3", y: "4.5", width: "18", height: "15", rx: "2.5" }],
    p("M3 9h18"),
    ["circle", { cx: "6.2", cy: "6.8", r: ".6", fill: "currentColor" }]
  ],
  close: [p("M6 6l12 12M18 6 6 18")],
  external: [p("M14 4h6v6"), p("M20 4 11 13"), p("M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5")],
  play: [["rect", { x: "2.5", y: "5", width: "19", height: "14", rx: "4" }], p("m10 9 5 3-5 3z")],
  comic: [["rect", { x: "3.5", y: "3", width: "17", height: "18", rx: "2" }], p("M3.5 10.5h17M11 3v7.5M14 10.5V21"), p("M6 17.5c1-2 3.5-2 4.5 0")],
  photo: [["rect", { x: "3", y: "6.5", width: "18", height: "13", rx: "3" }], ["circle", { cx: "12", cy: "13", r: "3.6" }], p("m8 6.5 1.5-2.5h5L16 6.5")],
  chat: [p("M4 5.5h16v11h-9L6.5 20v-3.5H4z"), p("M8 9.5h8M8 12.8h5")],
  music: [["circle", { cx: "7", cy: "17.5", r: "2.8" }], ["circle", { cx: "17", cy: "15.5", r: "2.8" }], p("M9.8 17.5V6l10-2v11.5")],
  search: [["circle", { cx: "10.5", cy: "10.5", r: "6.5" }], p("m20 20-4.8-4.8")],
  shop: [p("M5 8h14l1 12H4z"), p("M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5")],
  book: [p("M12 6.5C10 4.8 7 4.5 3.5 4.8v13.4c3.5-.3 6.5 0 8.5 1.7 2-1.7 5-2 8.5-1.7V4.8C17 4.5 14 4.8 12 6.5zM12 6.5v13.4")],
  game: [["rect", { x: "2.5", y: "7", width: "19", height: "11", rx: "5.5" }], p("M8 10.5v4M6 12.5h4M15.5 11.5h.01M18 13.8h.01")],
  paint: [p("M12 3.5a8.5 8.5 0 1 0 0 17c1.8 0 2-1.5 1.3-2.5-.8-1.2 0-2.5 1.5-2.5h2.2c2 0 3.5-1.5 3.5-3.5 0-4.7-3.8-8.5-8.5-8.5z"), p("M8 9h.01M12 7.2h.01M16 9h.01M7 13h.01")],
  globe: [["circle", { cx: "12", cy: "12", r: "8.5" }], p("M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17")],
  pin: [p("M12 21c-4-4.5-6.5-7.6-6.5-11a6.5 6.5 0 0 1 13 0c0 3.4-2.5 6.5-6.5 11z"), ["circle", { cx: "12", cy: "10", r: "2.3" }]],
  code: [p("m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14")],
  trash: [p("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13")]
} as const satisfies Record<string, readonly Shape[]>;

export type IconName = keyof typeof SHAPES;

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Readonly<Record<string, string>>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

/** The same drawing for a canvas, on the 24px grid. */
export function iconPath(name: IconName): Path2D {
  const path = new Path2D();
  for (const [tag, a] of SHAPES[name] as readonly Shape[]) {
    if (tag === "path") path.addPath(new Path2D(a.d));
    else if (tag === "circle") {
      path.moveTo(+a.cx + +a.r, +a.cy);
      path.arc(+a.cx, +a.cy, +a.r, 0, Math.PI * 2);
    } else path.roundRect(+a.x, +a.y, +a.width, +a.height, +a.rx);
  }
  return path;
}

export function icon(name: IconName, size = 20): SVGSVGElement {
  const svg = svgEl("svg", {
    class: "icon",
    width: String(size),
    height: String(size),
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    focusable: "false"
  });
  for (const [tag, attrs] of SHAPES[name] as readonly Shape[]) svg.appendChild(svgEl(tag, attrs));
  return svg;
}
