import { useMemo } from "react";
import { add, FLOOR, front, mix, skeleton, type P, type Side, type Skeleton } from "../lib/figure";
import { movementFor, progress, type Movement, type Prop } from "../lib/movements";
import type { Exercise } from "../lib/types";
import { cx } from "./ui";

/** One drawn stroke or disc. Every frame has the same list, so each can be animated on its own. */
interface Shape { color: string; w: number; d?: string; at?: P; r?: number; fill?: string }
const COLORS = { gear: "var(--gear)", pad: "var(--pad)", load: "var(--load)", wire: "var(--gear)" };
const n = (x: number) => Math.round(x * 10) / 10;
const path = (...points: P[]) => points.map((p, i) => `${i ? "L" : "M"}${n(p[0])} ${n(p[1])}`).join("");

type Paint = (muscle: string) => string | null;

/** A strip of muscle along a limb, shifted to its front (+) or back (−). */
const strip = (color: string | null, a: P, b: P, from: number, to: number, shift: number, w = 4.2): Shape[] => {
  if (!color) return [];
  const f = front(a, b);
  return [{ color, w, d: path(add(mix(a, b, from), f, shift), add(mix(a, b, to), f, shift)) }];
};
const dot = (color: string | null, at: P, r: number): Shape[] => (color ? [{ color: "none", fill: color, w: 0, at, r }] : []);

function drawProp(p: Prop): Shape {
  const color = COLORS[p.tone];
  if ("line" in p) return { color, w: p.w ?? 3, d: path(...p.line) };
  return p.ring ? { color, w: 3, at: p.disc, r: p.r, fill: "none" } : { color: "none", w: 0, at: p.disc, r: p.r, fill: color };
}

function limbs(s: Side, color: string, paint: Paint | null, view: "side" | "front", part: "arm" | "leg"): Shape[] {
  const flat = view === "front" ? 0 : 1;
  if (part === "leg") {
    const d = path(s.hip, s.knee, s.ankle, s.toe);
    return [{ color: "var(--card2)", w: 12, d }, { color, w: 9, d },
      ...(paint ? [
        ...strip(paint("quads"), s.hip, s.knee, 0.2, 0.85, 1.8 * flat), ...strip(paint("hamstrings"), s.hip, s.knee, 0.2, 0.85, -1.8 * flat),
        ...strip(paint("calves"), s.knee, s.ankle, 0.15, 0.6, -1.6 * flat),
        ...strip(paint("adductors"), s.hip, s.knee, 0.15, 0.75, flat ? 0 : s.knee[0] >= s.hip[0] ? -2 : 2, 3.6),
        ...strip(paint("abductors"), s.hip, s.knee, 0, 0.3, flat ? 0 : s.knee[0] >= s.hip[0] ? 2 : -2, 5),
      ] : [])];
  }
  const d = path(s.shoulder, s.elbow, s.hand);
  return [{ color: "var(--card2)", w: 10.5, d }, { color, w: 7.5, d },
    ...(paint ? [
      ...strip(paint("biceps"), s.shoulder, s.elbow, 0.25, 0.9, 1.3 * flat, 3.8), ...strip(paint("triceps"), s.shoulder, s.elbow, 0.25, 0.9, -1.3 * flat, 3.8),
      ...strip(paint("forearms"), s.elbow, s.hand, 0.1, 0.7, 0, 3.8),
      ...dot(paint("side_delts") ?? paint("front_delts") ?? paint("rear_delts"), s.shoulder, 4),
    ] : [])];
}

function trunk(s: Skeleton, view: "side" | "front", paint: Paint): Shape[] {
  const color = "var(--fig)";
  if (view === "side") {
    const spine = `M${n(s.chest[0])} ${n(s.chest[1])}Q${n(s.bend[0])} ${n(s.bend[1])} ${n(s.hip[0])} ${n(s.hip[1])}`;
    const mid = mix(mix(s.chest, s.hip, 0.5), s.bend, 0.5); // the curve's own middle
    return [{ color, w: 15, d: spine }, { color, w: 6.5, d: path(s.neck, s.head) },
      ...strip(paint("chest"), s.chest, mid, 0.05, 0.75, 4, 5), ...strip(paint("abs"), mid, s.hip, -0.05, 0.8, 4.2, 4.6),
      ...strip(paint("upper_back"), s.chest, mid, 0, 0.75, -4.2, 5), ...strip(paint("lats"), s.chest, mid, 0.35, 1.25, -4, 5),
      ...strip(paint("lower_back"), mid, s.hip, 0.15, 0.85, -4.2, 4.6), ...strip(paint("obliques"), mid, s.hip, 0, 0.75, 0.5, 4.6),
      ...strip(paint("traps"), s.neck, s.chest, -0.6, 1, -2.5, 4.5),
      ...dot(paint("glutes"), add(add(s.hip, front(s.chest, s.hip), -3.8), front(s.near.hip, s.near.knee), -1.5), 5.2)];
  }
  const [l, r] = [s.far.shoulder, s.near.shoulder], [hl, hr] = [s.far.hip, s.near.hip];
  const at = (x: number, y: number): P => mix(mix(l, r, x), mix(hl, hr, x), y);
  const pair = (name: string, x1: number, y1: number, x2: number, y2: number, w: number): Shape[] => {
    const c = paint(name);
    return c ? [{ color: c, w, d: path(at(x1, y1), at(x2, y2)) }, { color: c, w, d: path(at(1 - x1, y1), at(1 - x2, y2)) }] : [];
  };
  return [{ color, fill: color, w: 9, d: `${path(l, r, hr, hl)}Z` }, { color, w: 7, d: path(s.neck, s.head) },
    ...pair("traps", 0.42, -0.12, 0.2, -0.02, 4), ...pair("upper_back", 0.4, 0.1, 0.36, 0.4, 5), ...pair("lats", 0.08, 0.32, 0.26, 0.72, 5.5),
    ...pair("chest", 0.14, 0.2, 0.36, 0.24, 7), ...pair("obliques", 0.02, 0.6, 0.05, 0.88, 4.5), ...pair("abs", 0.4, 0.5, 0.4, 0.95, 4.2),
    ...pair("lower_back", 0.38, 0.72, 0.38, 0.98, 4.2), ...pair("glutes", 0.2, 1.02, 0.24, 1.04, 7)];
}

function frame(m: Movement, moment: number, paint: Paint): Shape[] {
  const t = progress(m.rhythm, moment), s = skeleton(m.pose(t), m.view), gear = m.gear(s, t);
  const lit = m.view === "front" ? paint : null, farColor = m.view === "front" ? "var(--fig)" : "var(--fig-far)";
  return [
    ...gear.filter((p) => p.back).map(drawProp),
    ...limbs(s.far, farColor, lit, m.view, "leg"), ...(m.view === "side" ? limbs(s.far, farColor, lit, m.view, "arm") : []),
    ...(m.view === "front" ? limbs(s.near, "var(--fig)", paint, m.view, "leg") : []),
    ...trunk(s, m.view, paint), { color: "none", fill: "var(--fig)", w: 0, at: s.head, r: 8 },
    ...(m.view === "side" ? limbs(s.near, "var(--fig)", paint, m.view, "leg") : limbs(s.far, farColor, lit, m.view, "arm")),
    ...limbs(s.near, "var(--fig)", paint, m.view, "arm"),
    ...gear.filter((p) => !p.back).map(drawProp),
  ];
}

/** The part of the canvas the figure uses during the whole movement, so that it fills the picture. */
function crop(m: Movement, ratio: number): string {
  let [x1, y1, x2, y2] = [200, FLOOR + 3, 0, 0];
  for (let i = 0; i <= 8; i++) {
    const s = skeleton(m.pose(i / 8), m.view);
    const gear = m.gear(s, i / 8).filter((p) => p.tone === "load").flatMap((p) => ("line" in p ? p.line : [p.disc]));
    for (const p of [s.head, ...Object.values(s.near), ...Object.values(s.far), ...gear] as P[]) {
      x1 = Math.min(x1, p[0] - 12); x2 = Math.max(x2, p[0] + 12); y1 = Math.min(y1, p[1] - 12); y2 = Math.max(y2, p[1] + 8);
    }
  }
  y2 = Math.max(y2, FLOOR + 3);
  const h = Math.max(108, y2 - y1, (x2 - x1) / ratio), w = h * ratio;
  return [(x1 + x2 - w) / 2, y2 - h, w, h].map(n).join(" ");
}

const FRAMES = 24;

/** Shows how an exercise moves, with the working muscles lit. `still` draws one pose, for lists. */
export function ExerciseMotion({ exercise, still, ratio = 1.5, className }: { exercise: Exercise; still?: boolean; ratio?: number; className?: string }) {
  const drawing = useMemo(() => {
    const movement = movementFor(exercise);
    if (!movement) return null;
    const paint: Paint = (muscle) => (exercise.primary.includes(muscle) ? "var(--primary)" : exercise.secondary.includes(muscle) ? "var(--secondary)" : null);
    const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frames = calm ? [frame(movement, 0.45, paint)] : Array.from({ length: FRAMES + 1 }, (_, i) => frame(movement, i / FRAMES, paint));
    return { frames, box: crop(movement, ratio), seconds: movement.seconds };
  }, [exercise, still, ratio]);
  if (!drawing) return null;
  const { frames, box, seconds } = drawing;
  const [left, , width] = box.split(" ").map(Number);

  const moving = (i: number, name: string, value: (s: Shape) => string | number) => {
    const values = frames.map((f) => value(f[i]));
    return values.every((v) => v === values[0]) ? null : <animate attributeName={name} dur={`${seconds}s`} repeatCount="indefinite" values={values.join(";")} />;
  };
  return (
    <svg viewBox={box} className={cx("block", className)} role={still ? undefined : "img"} aria-hidden={still || undefined}
      aria-label={still ? undefined : `Animation: ${exercise.name}`} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <line x1={left} x2={left + width} y1={FLOOR} y2={FLOOR} stroke="var(--line)" strokeWidth={1.5} />
      {frames[0].map((shape, i) => {
        const paint = { stroke: shape.color, strokeWidth: shape.w, fill: shape.fill ?? "none" };
        return shape.at
          ? <circle key={i} cx={n(shape.at[0])} cy={n(shape.at[1])} r={shape.r} {...paint}>{moving(i, "cx", (s) => n(s.at![0]))}{moving(i, "cy", (s) => n(s.at![1]))}</circle>
          : <path key={i} d={shape.d} {...paint}>{moving(i, "d", (s) => s.d!)}</path>;
      })}
    </svg>
  );
}
