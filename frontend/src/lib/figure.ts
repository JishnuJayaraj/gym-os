/** The geometry of the animated figure: poses in, joint positions out. No drawing here.
 *
 * Canvas is 200 × 150, the floor is at y = 146. Angles are in degrees: 0 = down, 90 = forward (screen right),
 * 180 = up, 270 = backward. In a front view 90 means outward, and the second limb mirrors the first. */

export type P = [number, number];
/** A limb is aimed at a point (the middle joint is solved), given by two angles, or by two points (foreshortened). */
export type Limb = { to: P; bend?: 1 | -1 } | { a: [number, number] } | { pts: [P, P] } | { head: P; bend?: 1 | -1 };

export interface Pose {
  hip: P;
  torso: number;
  arm: Limb;
  leg: Limb;
  arm2?: Limb; // the far limb (side view) or the screen-left limb (front view)
  leg2?: Limb;
  foot?: number;
  foot2?: number;
  nod?: number; // head tilt relative to the torso
  curve?: number; // rounds the back
  shrug?: number;
  width?: number; // front view: shoulder width, smaller when the body turns
  length?: number; // front view: torso length, smaller when it leans towards the viewer
}

export interface Side { shoulder: P; elbow: P; hand: P; hip: P; knee: P; ankle: P; toe: P }
export interface Skeleton { near: Side; far: Side; head: P; neck: P; chest: P; bend: P; hip: P }

export const FLOOR = 146;
const TORSO = 38, UPPER = 20, FORE = 19, THIGH = 29, SHIN = 28, NECK = 14.5, FOOT = 10;

export const dir = (angle: number, length = 1): P => [Math.sin((angle * Math.PI) / 180) * length, Math.cos((angle * Math.PI) / 180) * length];
export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k];
export const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The front side of a limb that runs from a to b. */
export function front(a: P, b: P): P {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
}

function solve(from: P, limb: Limb, one: number, two: number, bend: 1 | -1, head: P): [P, P] {
  if ("pts" in limb) return limb.pts;
  if ("a" in limb) {
    const joint = add(from, dir(limb.a[0], one));
    return [joint, add(joint, dir(limb.a[1], two))];
  }
  const goal = "to" in limb ? limb.to : add(head, limb.head);
  const wanted = Math.hypot(goal[0] - from[0], goal[1] - from[1]) || 0.01;
  const reach = Math.max(Math.abs(one - two) + 0.5, Math.min(one + two - 0.01, wanted));
  const end = mix(from, goal, reach / wanted);
  const along = (one * one - two * two + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, one * one - along * along)) * (limb.bend ?? bend);
  return [add(mix(from, end, along / reach), front(from, end), out), end];
}

export function skeleton(pose: Pose, view: "side" | "front"): Skeleton {
  const { hip } = pose;
  const shrug: P = [0, -(pose.shrug ?? 0)];
  const spine = TORSO * (pose.length ?? 1);
  const chest = add(add(hip, dir(pose.torso, spine)), shrug);
  const neck = add(add(hip, dir(pose.torso, spine + 2)), shrug, 0.4);
  const head = add(neck, dir(pose.torso + (pose.nod ?? 0), pose.length && pose.length < 0.5 ? 4 : NECK - 2));
  const bend = add(mix(chest, hip, 0.5), front(chest, hip), -(pose.curve ?? 0) * 2);

  const side = (shoulder: P, hipJoint: P, arm: Limb, leg: Limb, foot: number, at: P): Side => {
    const [elbow, hand] = solve(shoulder, arm, UPPER, FORE, view === "side" ? -1 : 1, at);
    const [knee, ankle] = solve(hipJoint, leg, THIGH, SHIN, 1, at);
    return { shoulder, elbow, hand, hip: hipJoint, knee, ankle, toe: add(ankle, dir(foot, FOOT)) };
  };
  const foot = pose.foot ?? (view === "side" ? 90 : 35);
  const foot2 = pose.foot2 ?? foot;
  if (view === "side") {
    const near = side(chest, hip, pose.arm, pose.leg, foot, head);
    const far = side(chest, hip, pose.arm2 ?? pose.arm, pose.leg2 ?? pose.leg, foot2, head);
    const shift = (s: Side): Side => Object.fromEntries(Object.entries(s).map(([k, p]) => [k, add(p, [2.5, -1.5])])) as unknown as Side;
    return { near, far: shift(far), head, neck, chest, bend, hip };
  }
  // The left limbs are solved as right limbs in a mirrored world, then mirrored back.
  const mirror = (p: P): P => [2 * hip[0] - p[0], p[1]];
  const across = dir(pose.torso - 90, 13 * (pose.width ?? 1));
  const right = side(add(chest, across), add(hip, [7, 0]), pose.arm, pose.leg, foot, head);
  const left = side(mirror(add(chest, across, -1)), add(hip, [7, 0]), pose.arm2 ?? pose.arm, pose.leg2 ?? pose.leg, foot2, mirror(head));
  const back = Object.fromEntries(Object.entries(left).map(([k, p]) => [k, mirror(p)])) as unknown as Side;
  return { near: right, far: back, head, neck, chest, bend, hip };
}

/** Blends two values of the same shape, number by number. */
export function blend<T>(a: T, b: T, t: number): T {
  if (typeof a === "number" && typeof b === "number") return (a + (b - a) * t) as T;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => blend(x, b[i], t)) as T;
  if (a && b && typeof a === "object" && typeof b === "object")
    return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, k in b ? blend(v, (b as Record<string, unknown>)[k], t) : v])) as T;
  return a;
}

const angle = (from: P, end: P) => (Math.atan2(end[0] - from[0], end[1] - from[1]) * 180) / Math.PI;

/** Limbs that two poses describe in different ways are rewritten as angles, so that they can be blended. */
export function alike(a: Pose, b: Pose, view: "side" | "front"): [Pose, Pose] {
  const [first, last] = [{ ...a }, { ...b }], [sa, sb] = [skeleton(a, view), skeleton(b, view)];
  for (const key of ["arm", "leg", "arm2", "leg2"] as const) {
    const [one, two] = [a[key], b[key]];
    if (!two && !one) continue;
    if (one && two && Object.keys(one)[0] === Object.keys(two)[0]) continue;
    const far = key.endsWith("2"), flip = far && view === "front" ? -1 : 1;
    const read = (s: Skeleton): [number, number] => {
      const side = far ? s.far : s.near;
      return key.startsWith("arm") ? [angle(side.shoulder, side.elbow) * flip, angle(side.elbow, side.hand) * flip] : [angle(side.hip, side.knee) * flip, angle(side.knee, side.ankle) * flip];
    };
    const from = read(sa), end = read(sb);
    first[key] = { a: from };
    last[key] = { a: end.map((x, i) => x + Math.round((from[i] - x) / 360) * 360) as [number, number] }; // the short way round
  }
  return [first, last];
}
