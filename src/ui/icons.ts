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
  turnLeft: [p("M8 5 4 9l4 4"), p("M4 9h9a7 7 0 0 1 7 7v3")],
  turnRight: [p("m16 5 4 4-4 4"), p("M20 9h-9a7 7 0 0 0-7 7v3")],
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
  trash: [p("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13")]
} as const satisfies Record<string, readonly Shape[]>;

export type IconName = keyof typeof SHAPES;

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Readonly<Record<string, string>>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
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
