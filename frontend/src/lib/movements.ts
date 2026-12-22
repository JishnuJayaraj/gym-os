/** One animation per movement. Exercises share them; the highlighted muscles come from the exercise itself.
 * They show the path of the movement, not every grip or machine. See figure.ts for the coordinates. */
import { add, alike, blend, dir, front, mix, skeleton, type Limb, type P, type Pose, type Skeleton } from "./figure";
import type { Exercise } from "./types";

type Tone = "gear" | "pad" | "load" | "wire";
export type Prop = { back?: boolean; tone: Tone } & ({ line: P[]; w?: number } | { disc: P; r: number; ring?: boolean });
type Gear = (s: Skeleton, t: number) => Prop[];
export interface Movement {
  view: "side" | "front";
  pose: (t: number) => Pose;
  gear: Gear;
  /** "reps" goes there and back, "cycle" runs round, "hold" moves slowly into a stretch and stays. */
  rhythm: "reps" | "cycle" | "hold";
  seconds: number;
}

// ---------- building blocks ----------
const line = (tone: Tone, w: number, ...pts: P[]): Prop => ({ tone, w, line: pts });
const behind = (...props: Prop[]) => props.map((p) => ({ ...p, back: true }));
const pad = (a: P, b: P) => behind(line("pad", 7, a, b));
const post = (a: P, b: P) => behind(line("gear", 3, a, b));
const none: Gear = () => [];
const all = (...gears: Gear[]): Gear => (s, t) => gears.flatMap((g) => g(s, t));
const still = (...props: Prop[][]): Gear => () => props.flat();

const plate = (at: P, r = 10): Prop[] => [{ tone: "load", disc: at, r, ring: true }, { tone: "load", disc: at, r: 2 }];
const bell = (at: P): Prop[] => [{ tone: "load", disc: at, r: 5.5 }];
const kettle = (at: P): Prop[] => [{ tone: "load", disc: add(at, [0, 8]), r: 6 }, line("load", 2, at, add(at, [0, 4]))];
const wire = (from: P, to: P): Prop[] => [...behind(line("wire", 1.6, from, to)), { tone: "gear", disc: from, r: 3.5, back: true }];
const grip = (s: { elbow: P; hand: P }): Prop => {
  const n = front(s.elbow, s.hand);
  return line("load", 3.5, add(s.hand, n, -5), add(s.hand, n, 5));
};
const cable = (from: P): Gear => (s) => [...wire(from, s.near.hand), grip(s.near)];
const both = (left: P, right: P): Gear => (s) => [...wire(left, s.far.hand), ...wire(right, s.near.hand), ...bellSmall(s.near.hand), ...bellSmall(s.far.hand)];
const bellSmall = (at: P): Prop[] => [{ tone: "load", disc: at, r: 3.5 }];
const bench = (x1: number, x2: number, y: number) => [...pad([x1, y], [x2, y]), ...post([x1 + 8, y + 4], [x1 + 8, 146]), ...post([x2 - 8, y + 4], [x2 - 8, 146])];
const seat = (x: number, y = 118) => [...pad([x - 8, y], [x + 12, y]), ...post([x + 2, y + 4], [x + 2, 146])];
const backrest = (s: Skeleton) => {
  const n = front(s.chest, s.hip);
  return pad(add(mix(s.chest, s.hip, 0.1), n, -11.5), add(mix(s.chest, s.hip, 0.95), n, -11.5));
};
/** A lever of a machine, from a fixed pivot to the hands. */
const lever = (pivot: P): Gear => (s) => [...behind(line("gear", 3, pivot, s.near.hand)), { tone: "gear", disc: pivot, r: 3.5, back: true }, grip(s.near)];
/** What the hands hold, by equipment. `from` is where a cable comes from. */
const held = (equipment: string, from: P): Gear => (s) => {
  const hand = s.near.hand;
  switch (equipment) {
    case "barbell": case "trap_bar": return plate(hand);
    case "ez_bar": return plate(hand, 7);
    case "smith": return [...post([hand[0], 4], [hand[0], 146]), ...plate(hand)];
    case "dumbbell": return bell(hand);
    case "kettlebell": return kettle(hand);
    case "cable": case "band": case "trx": return cable(from)(s, 0);
    case "landmine": return [...behind(line("gear", 3, [190, 143], hand)), ...plate(hand, 8)];
    case "machine": case "plate_machine": return lever(from)(s, 0);
    default: return [];
  }
};
/** Front view: a bar or two weights. */
const heldFront = (equipment: string, from?: P): Gear => (s) => {
  const [l, r] = [s.far.hand, s.near.hand];
  const bar = (over: number, size: number): Prop[] => {
    const a = mix(l, r, -over), b = mix(l, r, 1 + over);
    return [line("load", 2.5, a, b), line("load", 5, add(a, [0, -size]), add(a, [0, size])), line("load", 5, add(b, [0, -size]), add(b, [0, size]))];
  };
  switch (equipment) {
    case "barbell": return bar(0.35, 9);
    case "smith": return [...post([48, 4], [48, 146]), ...post([152, 4], [152, 146]), ...bar(0.3, 8)];
    case "dumbbell": case "kettlebell": return [l, r].flatMap((h): Prop[] => [line("load", 2.5, add(h, [-6, 0]), add(h, [6, 0])), line("load", 5, add(h, [-6, -3]), add(h, [-6, 3])), line("load", 5, add(h, [6, -3]), add(h, [6, 3]))]);
    case "machine": case "plate_machine": return [l, r].map((h) => line("load", 3.5, add(h, [-5, 0]), add(h, [5, 0])));
    case "cable": case "band": return from ? [...wire(from, mix(l, r, 0.5)), line("load", 3, mix(l, r, -0.1), mix(l, r, 1.1))] : [];
    default: return [];
  }
};

type Extra = Partial<Pick<Movement, "view" | "rhythm" | "seconds">>;
/** From pose `a` to pose `b`; `b` lists only what changes. */
const move = (a: Pose, b: Partial<Pose>, gear: Gear = none, extra: Extra = {}): Movement => {
  const [start, end] = alike(a, { ...a, ...b }, extra.view ?? "side");
  return { view: "side", rhythm: "reps", seconds: extra.rhythm === "hold" ? 5 : 3.2, ...extra, gear, pose: (t) => blend(start, end, t) };
};
const facing = (a: Pose, b: Partial<Pose>, gear: Gear = none, extra: Extra = {}) => move(a, b, gear, { view: "front", ...extra });
const cycle = (pose: (t: number) => Pose, gear: Gear = none, seconds = 1.6, extra: Extra = {}): Movement =>
  ({ view: "side", rhythm: "cycle", seconds, ...extra, gear, pose });

const a = (one: number, two: number): Limb => ({ a: [one, two] });
const to = (x: number, y: number, bend?: 1 | -1): Limb => (bend ? { to: [x, y], bend } : { to: [x, y] });
const pts = (x1: number, y1: number, x2: number, y2: number): Limb => ({ pts: [[x1, y1], [x2, y2]] });
const atHead = (x = -3, y = 2, bend?: 1 | -1): Limb => (bend ? { head: [x, y], bend } : { head: [x, y] });

// ---------- starting positions ----------
const stand = (x = 88, more: Partial<Pose> = {}): Pose => ({ hip: [x, 82], torso: 180, arm: a(2, 8), leg: to(x, 139), ...more });
const sit = (x = 78, more: Partial<Pose> = {}): Pose => ({ hip: [x, 108], torso: 182, arm: a(10, 60), leg: to(x + 29, 139), ...more });
const lie = (more: Partial<Pose> = {}): Pose => ({ hip: [104, 104], torso: 270, arm: a(180, 180), leg: to(128, 139), ...more });
const floorLie = (more: Partial<Pose> = {}): Pose => ({ hip: [100, 137], torso: 270, arm: a(88, 88), leg: to(134, 139), ...more });
const kneel = (x = 84, more: Partial<Pose> = {}): Pose => ({ hip: [x, 112], torso: 180, arm: a(4, 10), leg: a(0, -90), foot: -90, ...more });
const fours = (more: Partial<Pose> = {}): Pose => ({ hip: [78, 111], torso: 103, arm: a(0, 0), leg: a(0, -90), foot: -90, nod: -8, ...more });
const face = (more: Partial<Pose> = {}): Pose => ({ hip: [100, 82], torso: 180, arm: a(6, 4), leg: to(110, 139), ...more });
const faceSit = (more: Partial<Pose> = {}): Pose => ({ hip: [100, 108], torso: 180, arm: a(8, 6), leg: pts(115, 114, 116, 139), ...more });
/** Lying on a bench, seen from the head end. */
const faceLie = (more: Partial<Pose> = {}): Pose => ({ hip: [100, 106], torso: 180, length: 0.3, arm: a(90, 90), leg: pts(120, 114, 120, 139), ...more });
const endBench = still(behind(line("pad", 8, [88, 114], [112, 114])), post([100, 118], [100, 146]));
const stool = still(behind(line("pad", 7, [86, 119], [114, 119])), post([100, 122], [100, 146]));

// ---------- legs ----------
const squat = (e: Exercise): Movement => {
  const gear: Record<string, [Limb, Limb, Gear]> = {
    barbell: [a(-25, 155), a(-45, 140), (s) => plate(add(s.chest, [-4, -3]))],
    smith: [a(-25, 155), a(-45, 140), (s) => [...post([84, 4], [84, 146]), ...plate(add(s.chest, [-4, -3]))]],
    kettlebell: [a(20, 145), a(20, 145), (s) => kettle(add(s.near.hand, [3, -4]))],
    cable: [a(20, 145), a(20, 145), cable([150, 140])],
    plate_machine: [a(55, 90), a(75, 95), (s) => [...post([140, 60], [140, 146]), line("gear", 3, [122, 66], [140, 66]), line("wire", 2, s.hip, [s.hip[0] + 6, 134]), ...plate([s.hip[0] + 6, 134], 8)]],
  };
  const [up, down, g] = gear[e.equipment] ?? [a(35, 60), a(85, 88), none];
  const back = e.equipment === "smith" || e.equipment === "barbell";
  const A = stand(88, { arm: up, leg: to(back ? 90 : 88, 139) });
  return move(A, { hip: [back ? 70 : 72, 114], torso: 149, nod: 10, arm: down }, all(g, /box/.test(e.id) ? still(seat(64, 124)) : none));
};
/** Sled machines: `angle` is the direction the feet push. */
const press = (hip: P, torso: number, angle: number, sled: boolean, calf = false): Movement => {
  const up = dir(angle), n: P = [up[1], -up[0]];
  const footAngle = (Math.atan2(n[0], n[1]) * 180) / Math.PI;
  const foot = (d: number) => { const p = add(hip, up, d); return to(p[0], p[1]); };
  return move({ hip, torso, arm: torso > 250 ? a(84, 92) : a(20, 50), leg: foot(calf ? 52 : 55), foot: calf ? footAngle + 25 : footAngle },
    calf ? { leg: foot(55), foot: footAngle - 25 } : { leg: foot(29) }, (s) => {
      const ball = calf ? s.near.toe : mix(s.near.ankle, s.near.toe, 0.4), c = add(ball, up, 6);
      return [...backrest(s), ...pad(add(hip, [-6, 9]), add(hip, [8, 9])), line("gear", 5, add(c, n, -16), add(c, n, 18)),
        ...(sled ? [...behind(line("gear", 3, add(c, n, -14), add(add(hip, up, 78), n, -18))), ...plate(add(add(c, up, 9), n, 2), 9)] : [])];
    });
};
/** Back on a sliding pad, feet fixed. */
const hack = (angle: number): Movement => {
  const foot: P = [128, 134], up = dir(angle), n = front(up, [0, 0]);
  const hip = (d: number) => add(foot, up, d);
  return move({ hip: hip(56), torso: angle, arm: a(35, 150), leg: { to: foot }, foot: 70 }, { hip: hip(31) }, (s) => [
    ...behind(line("gear", 3, add(add(foot, up, 6), n, -17), add(add(foot, up, 128), n, -17))), ...backrest(s),
    ...pad(add(s.chest, n, 7), add(add(s.chest, n, 7), up, 5)), line("gear", 5, [116, 142], [146, 136]), ...plate(add(add(s.chest, n, -20), up, -12), 8)]);
};
const lunge = (e: Exercise): Movement => {
  const bar = e.equipment === "barbell" || e.equipment === "smith", trx = e.equipment === "trx";
  const back: Pose = { hip: [88, 86], torso: 176, arm: bar ? a(-25, 155) : a(0, 2), leg: to(112, 139), leg2: trx ? to(48, 112) : to(58, 135), foot2: trx ? -60 : 45 };
  return move(back, { hip: [88, 108] }, all(
    bar ? (s) => [...(e.equipment === "smith" ? post([87, 4], [87, 146]) : []), ...plate(add(s.chest, [-3, -3]))] : e.equipment === "dumbbell" ? held("dumbbell", [0, 0]) : none,
    trx ? (s) => behind(line("wire", 1.8, [48, 4], s.far.ankle)) : none));
};
const stepUp = move({ hip: [84, 84], torso: 165, arm: a(0, 5), leg: to(108, 121), leg2: to(80, 139) }, { hip: [106, 64], torso: 178, leg2: to(110, 121) },
  all((s) => bell(s.near.hand), still(behind(line("pad", 9, [98, 131], [136, 131])), behind(line("pad", 9, [98, 141], [136, 141])))));
const gait = (t: number, reach: number, lift: number, x: number): P => {
  const p = ((t % 1) + 1) % 1;
  if (p < 0.55) return [x + reach - (2 * reach * p) / 0.55, 139];
  const q = (p - 0.55) / 0.45;
  return [x - reach + 2 * reach * q, 139 - Math.sin(q * Math.PI) * lift];
};
const walk = (o: { reach?: number; lift?: number; torso?: number; swing?: number; bent?: number; arm?: Limb; low?: number } = {}) => (t: number): Pose => {
  const { reach = 16, lift = 8, torso = 176, swing = 24, bent = 14, low = 2 } = o, s = Math.cos(t * 2 * Math.PI) * swing;
  return { hip: [92, 82 + low + Math.cos(t * 4 * Math.PI) * 1.2], torso, arm: o.arm ?? a(-s, -s + bent), arm2: o.arm ?? a(s, s + bent),
    leg: { to: gait(t, reach, lift, 92) }, leg2: { to: gait(t + 0.5, reach, lift, 92) } };
};
const treadmill = still([line("gear", 5, [52, 146], [142, 146])], post([138, 144], [146, 76]), post([146, 76], [130, 78]));
const hinge = (e: Exercise): Movement => {
  const floor = /deadlift/.test(e.id) && !/romanian/.test(e.id);
  const from: P = [104, 142];
  return move(stand(88, { arm: a(6, 6), leg: to(88, 139) }), floor ? { hip: [66, 106], torso: 126, arm: a(-8, -8), nod: 25 } : { hip: [72, 86], torso: 108, arm: a(-10, -10), nod: 20 },
    held(/machine/.test(e.equipment) ? "trap_bar" : e.equipment, from));
};
const swing = move(stand(88, { arm: a(82, 84) }), { hip: [72, 92], torso: 115, arm: a(-35, -45), nod: 20 }, (s) => {
  const d = front(s.near.elbow, s.near.hand), out: P = [-d[1], d[0]];
  return [{ tone: "load", disc: add(s.near.hand, out, 7), r: 6.5 }];
}, { seconds: 2.4 });
const pullThrough = move(stand(100, { arm: a(-8, -5), leg: to(100, 139) }), { hip: [84, 88], torso: 108, arm: a(-45, -60), nod: 20 }, cable([20, 132]));
const thrust = (weight: boolean): Movement => move({ hip: [98, 128], torso: 246, arm: a(50, 90), leg: to(131, 139), nod: 25 }, { hip: [103, 102], torso: 272 },
  all(still(bench(38, 72, 114)), weight ? (s) => plate(add(s.hip, [0, -9])) : none));
const bridge = (single: boolean): Movement => move({ hip: [98, 137], torso: 270, arm: a(88, 88), leg: to(130, 139), nod: 0, ...(single ? { leg2: a(125, 125) } : {}) },
  { hip: [98, 116], torso: 301, arm: a(82, 88), ...(single ? { leg2: a(118, 118) } : {}), nod: -30 });
const kickback = (e: Exercise): Movement => move(stand(92, { torso: 160, arm: to(134, 74), leg: a(18, -20), leg2: to(92, 139), foot: 60 }), { torso: 152, leg: a(-42, -48), foot: 40 },
  all(still(post([136, 66], [136, 146])), (s) => (e.equipment === "cable" ? wire([170, 138], s.near.ankle) : [...behind(line("gear", 3, [92, 82], s.near.ankle)), line("load", 6, add(s.near.ankle, [-3, 5]), add(s.near.ankle, [5, 5]))])));
const reverseHyper = move({ hip: [104, 85], torso: 92, arm: a(10, 60), leg: a(-8, -8), foot: 60, nod: -5 }, { leg: a(-88, -88), foot: 0 },
  all(still(pad([100, 97], [146, 97]), post([124, 101], [124, 146])), (s) => plate(add(s.near.ankle, [0, 4]), 6)));
const backExtension = move({ hip: [98, 88], torso: 62, arm: a(35, 130), leg: a(-45, -45), foot: 45 }, { torso: 135, arm: a(105, 200) },
  still(pad([92, 98], [106, 84]), post([98, 94], [108, 146]), post([50, 134], [110, 146]), pad([54, 122], [60, 128])));
const seatedBack = move(sit(92, { torso: 145, arm: a(60, 150) }), { torso: 200 }, (s) => [...seat(92), line("load", 7, add(s.chest, [-10, 0]), add(s.chest, [-8, 9]))]);
const superman = move({ hip: [96, 139], torso: 91, arm: a(90, 90), leg: a(-90, -90), foot: -90 }, { torso: 104, arm: a(108, 108), leg: a(-101, -101), foot: -100 });
const legExtension = move(sit(74, { torso: 190, arm: a(5, 20), leg: a(88, -5) }), { leg: a(88, 82), foot: 165 }, (s) => [...backrest(s), ...seat(76), ...behind(line("gear", 3, s.near.knee, s.near.ankle)), { tone: "load", disc: add(s.near.ankle, front(s.near.knee, s.near.ankle), 7), r: 5 }]);
const seatedCurl = move(sit(74, { torso: 190, arm: a(20, 80), leg: a(88, 80), foot: 165 }), { leg: a(88, -25), foot: 70 }, (s) => [...backrest(s), ...seat(76), line("pad", 6, add(s.near.knee, [-10, -9]), add(s.near.knee, [-3, -9])), { tone: "load", disc: add(s.near.ankle, front(s.near.knee, s.near.ankle), -7), r: 5 }]);
const lyingCurl = move({ hip: [96, 104], torso: 92, arm: a(20, 60), leg: a(-88, -88), foot: -10, nod: -5 }, { leg: a(-88, -205), foot: -120 }, (s) => [...bench(58, 146, 115), { tone: "load", disc: add(s.near.ankle, front(s.near.knee, s.near.ankle), -7), r: 5 }]);
const standingCurl = move(stand(88, { torso: 165, arm: to(122, 72), leg: a(4, 0), leg2: to(88, 139) }), { leg: a(4, -95), foot: -10 }, (s) => [...post([124, 60], [124, 146]), ...pad([102, 92], [102, 106]), { tone: "load", disc: add(s.near.ankle, front(s.near.knee, s.near.ankle), -7), r: 5 }]);
const nordic = move({ hip: [80, 112], torso: 180, arm: a(20, 120), leg: a(0, -90), foot: -90 }, { hip: [101, 121], torso: 135, arm: a(30, 100), leg: a(-46, -90) }, still(pad([46, 134], [56, 134]), post([51, 134], [51, 146])));
const ballCurl = move({ hip: [84, 122], torso: 286, arm: a(75, 88), leg: to(140, 118), foot: 170, nod: -15 }, { leg: to(112, 116) }, (s) => [{ tone: "pad", disc: [s.near.ankle[0] + 2, 133], r: 13, back: true }]);
const calf = (e: Exercise): Movement => {
  const raise: Pose = stand(88, { hip: [88, 76], leg: to(88, 133), foot: 65 });
  const shoulders = /machine/.test(e.equipment);
  const g: Gear = (s) => [line("pad", 6, [94, 145], [108, 145]), ...(shoulders ? [...pad(add(s.chest, [-6, -7]), add(s.chest, [9, -7])), ...post(add(s.chest, [9, -7]), [150, s.chest[1] - 7]), ...post([150, 20], [150, 146])]
    : e.equipment === "smith" ? [...post([84, 4], [84, 146]), ...plate(add(s.chest, [-4, -3]))] : bell(s.near.hand))];
  return move({ ...raise, hip: [88, 83], leg: to(88, 140), foot: 100, arm: shoulders ? a(40, 150) : e.equipment === "smith" ? a(-25, 155) : a(2, 4) }, { hip: raise.hip, leg: raise.leg, foot: raise.foot }, g);
};
const seatedCalf = move(sit(74, { arm: a(40, 80), leg: to(102, 139), foot: 98 }), { leg: to(102, 132), foot: 62 }, (s) => [...seat(74), line("pad", 7, add(s.near.knee, [-9, -9]), add(s.near.knee, [2, -9])), ...plate(add(s.near.knee, [20, -8]), 8), ...behind(line("gear", 3, add(s.near.knee, [-4, -9]), add(s.near.knee, [20, -8]))), line("pad", 6, [108, 145], [120, 145])]);
const hipMachine = (open: boolean): Movement => {
  const wide = pts(127, 112, 130, 136), close = pts(106, 114, 106, 139);
  return facing(faceSit({ arm: a(18, 12), leg: open ? close : wide }), { leg: open ? wide : close }, all(stool, (s) => [s.near, s.far].map((k, i) => line("load", 6, add(k.knee, [(i ? -1 : 1) * (open ? 7 : -6), -4]), add(k.knee, [(i ? -1 : 1) * (open ? 7 : -6), 8])))));
};
const cableHip = (open: boolean): Movement => facing(face({ hip: [92, 82], arm: a(30, -30), arm2: to(122, 74), leg: open ? a(-4, -4) : a(32, 30), leg2: to(100, 139) }), { leg: open ? a(36, 34) : a(-6, -6) },
  all(still(post([58, 60], [58, 146])), (s) => wire(open ? [24, 140] : [176, 140], s.near.ankle)));
const monster = cycle((t) => { const s = Math.sin(t * 2 * Math.PI); return { hip: [100 + s * 5, 92], torso: 180, arm: a(25, -45), leg: to(116 + Math.max(0, s) * 10, 139 - Math.max(0, Math.cos(t * 2 * Math.PI)) * 4), leg2: to(116 + Math.max(0, -s) * 10, 139 - Math.max(0, -Math.cos(t * 2 * Math.PI)) * 4) }; },
  (s) => [line("load", 2.5, s.far.knee, s.near.knee)], 2.6, { view: "front" });

// ---------- push ----------
const benchPress = (e: Exercise): Movement => {
  const angle = /incline/.test(e.id) ? 232 : /decline/.test(e.id) ? 287 : 270;
  const hip: P = angle === 232 ? [100, 110] : angle === 287 ? [106, 98] : [104, 104];
  const s = skeleton({ hip, torso: angle, arm: a(0, 0), leg: a(0, 0) }, "side").chest;
  const lower: P = [s[0] + (angle === 232 ? 8 : 5), s[1] - 14];
  const cables = e.equipment === "cable";
  return move(lie({ hip, torso: angle, nod: angle === 232 ? -8 : 0, arm: pts(s[0], s[1] - 19, s[0] + (cables ? 4 : 0), s[1] - 38), leg: to(132, 139) }), { arm: pts(s[0] + 6, s[1] + 4, ...lower) },
    all((k) => [...backrest(k), ...pad(add(hip, [-6, 11]), add(hip, [12, 11])), ...post([hip[0] - 4, hip[1] + 14], [hip[0] - 4, 146]), ...post(add(k.chest, [6, 14]), [k.chest[0] + 6, 146])], held(e.equipment, [30, 142])));
};
const chestPress = (e: Exercise): Movement => {
  const up = /incline/.test(e.id) ? 22 : /decline/.test(e.id) ? -20 : 0, standing = /standing/.test(e.id);
  const base = standing ? stand(84, { torso: 172, leg: to(100, 139), leg2: to(70, 137), foot2: 70 }) : sit(72, { torso: up > 0 ? 200 : 186 });
  return move({ ...base, arm: a(-38 + up / 2, 88 + up) }, { arm: a(84 + up, 88 + up) }, all(standing ? none : (s) => [...backrest(s), ...seat(74)],
    e.equipment === "cable" ? (s) => [...wire([20, 60 - up], s.near.hand), grip(s.near)] : lever(up > 0 ? [96, 142] : [118, 12])));
};
const pushUp = (hands: P, straps = false): Movement => {
  const foot: P = [44, 137], body = (shoulder: P): Partial<Pose> => {
    const u = Math.atan2(shoulder[0] - foot[0], shoulder[1] - foot[1]), hip: P = [foot[0] + Math.sin(u) * 56.9, foot[1] + Math.cos(u) * 56.9];
    return { hip, torso: (u * 180) / Math.PI };
  };
  const from = (gap: number): P => { const y = hands[1] - gap; return [foot[0] + Math.sqrt(95 ** 2 - (foot[1] - y) ** 2), y]; };
  return move({ hip: [0, 0], torso: 0, arm: { to: hands }, leg: { to: foot }, foot: 25, nod: -5, ...body(from(38)) } as Pose, body(from(15)),
    straps ? (s) => behind(line("wire", 1.8, [hands[0] + 4, 2], s.near.hand)) : hands[1] < 130 ? still(behind(line("pad", 8, [hands[0] - 8, hands[1] + 6], [hands[0] + 22, hands[1] + 6])), post([hands[0] + 6, hands[1] + 9], [hands[0] + 6, 146])) : none);
};
const dip = (assisted: boolean): Movement => move({ hip: [90, 82], torso: 174, arm: to(98, 82), leg: assisted ? a(12, -80) : a(12, -55), foot: assisted ? -80 : -30 }, { hip: [84, 101], torso: 158 },
  all(still(post([98, 84], [98, 146]), [line("gear", 4, [90, 84], [122, 84])]), assisted ? (s) => pad(add(s.near.knee, [-16, 7]), add(s.near.knee, [6, 7])) : none));
const overhead = (e: Exercise): Movement => {
  const standing = /barbell-over|alternating/.test(e.id) || (e.equipment === "cable" && !/seated/.test(e.id));
  const base = standing ? face() : faceSit(), cables = e.equipment === "cable";
  const low = a(62, 178), high = a(158, 176);
  if (/alternating/.test(e.id)) return facing({ ...base, arm: low, arm2: high }, { arm: high, arm2: low }, both([30, 140], [170, 140]));
  return facing({ ...base, arm: low }, { arm: high }, all(standing ? none : stool, cables ? both([30, 140], [170, 140]) : heldFront(e.equipment)));
};
const landminePress = move(stand(80, { torso: 172, arm: a(10, 140), leg: to(96, 139), leg2: to(66, 137), foot2: 70 }), { arm: a(128, 130) }, held("landmine", [0, 0]));
/** Arms swing together or apart in front of the body. */
const fly = (o: { seated?: boolean; wide: number; close: number; out?: boolean; gear: Gear; single?: boolean }): Movement => {
  const base = o.seated ? faceSit() : face({ leg: to(112, 139) }), y = o.seated ? 70 : 44;
  const wide = pts(131, y + 4 + (o.wide - y) * 0.45, 149, o.wide), close = pts(119, y + 4 + (o.close - y) * 0.6, 104, o.close);
  const [first, last] = o.out ? [close, wide] : [wide, close];
  return facing({ ...base, arm: first, arm2: o.single ? a(25, -50) : first }, { arm: last, arm2: o.single ? a(25, -50) : last }, all(o.seated ? stool : none, o.gear));
};
const flyPads: Gear = (s) => [s.near, s.far].flatMap((k) => [line("load", 6, add(k.hand, [0, -7]), add(k.hand, [0, 7]))]);
const lyingFly = (e: Exercise): Movement => facing(faceLie({ arm: pts(132, 92, 150, 84) }), { arm: pts(119, 76, 104, 62) }, all(endBench, e.equipment === "cable" ? both([20, 140], [180, 140]) : heldFront("dumbbell")));

// ---------- pull ----------
const pulldown = (e: Exercise): Movement => {
  const close = /close|v-bar|underhand/.test(e.id), single = /single/.test(e.id), dual = /dual|single/.test(e.id);
  const up = close ? pts(116, 53, 107, 36) : dual ? pts(121, 54, 116, 36) : to(131, 39, -1);
  const down = close ? pts(124, 88, 107, 78) : dual ? pts(129, 87, 120, 71) : to(129, 68, -1);
  return facing(faceSit({ hip: [100, 110], arm: up, arm2: single ? a(12, 8) : up, leg: pts(114, 113, 116, 139) }), { arm: down, arm2: single ? a(12, 8) : down },
    all(stool, still(behind(line("pad", 6, [84, 105], [116, 105]))), dual ? (s) => [...wire([116, 4], s.near.hand), ...bellSmall(s.near.hand), ...(single ? [] : [...wire([84, 4], s.far.hand), ...bellSmall(s.far.hand)])] : heldFront("cable", [100, 4])));
};
const pullUp = (e: Exercise): Movement => {
  const close = /chin|neutral/.test(e.id), x = close ? 114 : 126, y = 8;
  const gear = all(still(behind(line("gear", 4, [60, y], [140, y])), post([60, y], [60, 146]), post([140, y], [140, 146])),
    e.equipment === "machine" ? (s) => [...behind(line("pad", 7, add(s.far.knee, [-6, 5]), add(s.near.knee, [6, 5]))), ...post(add(s.hip, [0, 34]), [100, 146])] : e.equipment === "band" ? (s) => behind(line("wire", 3, [94, y], add(s.hip, [0, 36]), [106, y])) : none);
  return facing({ hip: [100, 84], torso: 180, arm: to(x, y, -1), leg: pts(108, 113, 108, 124) }, { hip: [100, 64], leg: pts(108, 93, 108, 104) }, gear);
};
const deadHang = facing({ hip: [100, 84], torso: 180, arm: to(122, 8, -1), leg: a(2, -2) }, { hip: [100, 83] }, still(behind(line("gear", 4, [60, 8], [140, 8])), post([60, 8], [60, 146]), post([140, 8], [140, 146])), { rhythm: "hold" });
const straightArm = (e: Exercise): Movement => move(stand(80, { torso: 160, hip: [78, 84], arm: a(118, 122), leg: to(86, 139) }), { arm: a(18, 22) }, held(e.equipment, [160, 6]));
const seatedRow = (e: Exercise): Movement => {
  const y = /elevated|shotgun/.test(e.id) ? 50 : 96;
  return move({ hip: [70, 120], torso: 168, arm: a(78, 82), leg: to(122, 121), foot: 155 }, { torso: 186, arm: a(-28, 88) }, all(still(pad([56, 131], [84, 131]), post([70, 134], [70, 146]), [line("gear", 5, [133, 106], [127, 134])]), cable([184, y])));
};
const machineRow = (e: Exercise): Movement => {
  const high = /high/.test(e.id);
  return move(sit(76, { torso: 172, arm: high ? a(128, 132) : a(80, 84) }), { arm: high ? a(5, 120) : a(-35, 88) }, all((s) => [...seat(76), ...pad(add(s.chest, [15, 6]), add(s.chest, [13, 24])), ...post(add(s.chest, [13, 24]), [100, 146])], lever(high ? [150, 10] : [140, 142])));
};
const bentRow = (e: Exercise): Movement => {
  const one = /one-arm/.test(e.id), chest = /chest-supported|incline/.test(e.id);
  const pose: Pose = chest ? { hip: [76, 92], torso: 128, arm: a(0, 0), leg: to(52, 137), foot: 60, nod: 15 } : { hip: [70, 88], torso: 112, arm: a(0, 0), leg: to(82, 139), nod: 15, ...(one ? { arm2: to(118, 108), leg2: a(12, -85), foot2: -85 } : {}) };
  const eq = /t-bar|landmine/.test(e.id) ? "landmine" : e.equipment;
  return move(pose, { arm: a(chest ? -62 : -72, 4) }, all(one ? still(bench(72, 134, 122)) : chest ? (s) => { const n = front(s.chest, s.hip); return [...pad(add(s.chest, n, 11), add(s.hip, n, 11)), ...post(add(mix(s.chest, s.hip, 0.5), n, 14), [104, 146])]; } : none,
    eq === "landmine" ? (s) => [...behind(line("gear", 3, [184, 143], s.near.hand)), ...plate(add(s.near.hand, [8, 2]), 8)] : held(eq, [0, 0])));
};
const pullRow = (e: Exercise): Movement => {
  if (e.equipment === "trx") return move({ hip: [84, 105], torso: 222, arm: to(94, 62), leg: to(122, 137), foot: 130 }, { hip: [92, 93], torso: 207, arm: to(94, 62) }, (s) => behind(line("wire", 1.8, [112, 2], s.near.hand)));
  const down = /kneeling/.test(e.id) ? kneel(80, { torso: 172 }) : stand(78, { hip: [74, 90], torso: 168, leg: to(86, 139) });
  const high = /high/.test(e.id);
  return move({ ...down, arm: high ? a(125, 128) : a(80, 84) }, { arm: high ? a(-15, 118) : a(-30, 88) }, cable(high ? [178, 8] : [184, e.equipment === "sled" ? 138 : 84]));
};
const facePull = move(stand(76, { torso: 184, arm: pts(96, 43, 115, 40), leg: to(82, 139) }), { arm: pts(68, 38, 84, 26) }, cable([182, 28]));
const bentRaise = (e: Exercise): Movement => facing(face({ hip: [100, 84], length: 0.45, arm: a(3, 0), leg: to(112, 139) }), { arm: a(84, 82) }, e.equipment === "cable" ? (s) => [...wire([20, 140], s.near.hand), ...wire([180, 140], s.far.hand), ...bellSmall(s.near.hand), ...bellSmall(s.far.hand)] : heldFront("dumbbell"));
const shrug = (e: Exercise): Movement => facing(face({ arm: a(9, 4), shrug: -1 }), { shrug: 8 }, heldFront(/machine/.test(e.equipment) ? "machine" : e.equipment, [100, 142]));

// ---------- shoulders and arms ----------
const lateral = (e: Exercise): Movement => {
  const seated = /seated/.test(e.id) || e.equipment === "machine", y = e.equipment === "machine";
  return facing({ ...(seated ? faceSit() : face()), arm: y ? a(8, 60) : a(8, 6) }, { arm: y ? a(86, 95) : a(88, 86) }, all(seated ? stool : none,
    e.equipment === "cable" ? (s) => [...wire([30, 140], s.near.hand), ...wire([170, 140], s.far.hand), ...bellSmall(s.near.hand), ...bellSmall(s.far.hand)]
      : y ? (s) => [s.near, s.far].map((k) => line("load", 6, mix(k.shoulder, k.elbow, 0.6), mix(k.elbow, k.hand, 0.15)))
        : e.equipment === "band" ? (s) => [...wire([100, 144], s.near.hand), ...wire([100, 144], s.far.hand)] : heldFront("dumbbell")));
};
const upright = (e: Exercise): Movement => facing(face({ arm: a(4, -8) }), { arm: a(100, -62) }, heldFront(e.equipment, [100, 142]));
const yRaise = facing(face({ arm: a(6, 4) }), { arm: a(148, 150) }, both([170, 140], [30, 140]));
const frontRaise = (e: Exercise): Movement => move(stand(84, { arm: a(6, 8) }), { arm: a(90, 92) }, held(e.equipment, [30, 140]));
const rotate = (inward: boolean, e: Exercise): Movement => facing(face({ arm: a(4, inward ? 80 : -70), arm2: a(20, -40) }), { arm: a(4, inward ? -70 : 80) }, (s) => [...wire([inward ? 184 : 16, 74], s.near.hand), ...(e.equipment === "band" ? [] : bellSmall(s.near.hand))]);
const curl = (e: Exercise): Movement => {
  const id = e.id;
  if (/overhead|high-cable/.test(id)) return facing(face({ arm: a(92, 90) }), { arm: a(94, 232) }, both([14, 34], [186, 34]));
  if (/lying/.test(id)) return move(floorLie({ arm: a(84, 88) }), { arm: a(92, 225) }, cable([190, 128]));
  if (/preacher|machine-biceps/.test(id)) return move(sit(70, { torso: 170, arm: a(52, 58) }), { arm: a(52, 172) }, all((s) => [...seat(70), ...pad(add(s.near.shoulder, [6, 13]), add(s.near.elbow, [4, 8])), ...post(add(s.near.elbow, [-4, 8]), [96, 146])], e.equipment === "cable" ? cable([160, 138]) : e.equipment === "machine" ? (s) => [...behind(line("gear", 3, s.near.elbow, s.near.hand)), ...bell(s.near.hand)] : held("ez_bar", [0, 0])));
  if (/concentration/.test(id)) return move(sit(74, { torso: 140, arm: a(8, 6), arm2: to(104, 104), leg: to(108, 139), nod: 10 }), { arm: a(8, 140) }, all(still(seat(74)), held("dumbbell", [0, 0])));
  if (/incline/.test(id)) return move(sit(84, { torso: 214, arm: a(0, 2), leg: to(116, 139) }), { arm: a(4, 150) }, all((s) => [...backrest(s), ...seat(86)], held("dumbbell", [0, 0])));
  if (/bayesian/.test(id)) return move(stand(96, { arm: a(-34, -30), leg: to(108, 139), leg2: to(84, 137), foot2: 70 }), { arm: a(-20, 125) }, cable([24, 138]));
  return move(stand(86, { arm: a(2, 10) }), { arm: a(10, 152) }, held(e.equipment, [152, 142]));
};
const pushdown = (e: Exercise): Movement => move(stand(84, { torso: 172, hip: [82, 83], leg: to(84, 139), arm: a(4, 118) }), { arm: a(0, 6) }, held(e.equipment, [124, 4]));
const extension = (e: Exercise): Movement => {
  const id = e.id;
  if (/skull|lying/.test(id)) return move(lie({ arm: a(186, 268) }), { arm: a(180, 180) }, all((s) => [...backrest(s), ...bench(62, 118, 115)], held(e.equipment, [16, 132])));
  if (/incline/.test(id)) return move(sit(90, { torso: 222, arm: a(170, 280), leg: to(120, 139) }), { arm: a(160, 152) }, all((s) => [...backrest(s), ...seat(92)], cable([16, 90])));
  if (/machine/.test(id)) return move(sit(74, { torso: 176, arm: a(55, 165) }), { arm: a(52, 58) }, (s) => [...seat(74), ...pad(add(s.near.shoulder, [6, 13]), add(s.near.elbow, [4, 8])), ...behind(line("gear", 3, s.near.elbow, s.near.hand)), ...bell(s.near.hand)]);
  const base = /kneeling/.test(id) ? kneel(96, { torso: 168 }) : /dumbbell/.test(id) ? sit(84) : stand(100, { torso: 164, leg: to(114, 139), leg2: to(84, 137), foot2: 70 });
  return move({ ...base, arm: a(168, 292) }, { arm: a(164, 160) }, all(/dumbbell/.test(id) ? still(seat(84)) : none, held(e.equipment, [18, /low/.test(id) ? 138 : 56])));
};
const tricepsKickback = move({ hip: [74, 88], torso: 114, arm: a(-72, 4), leg: to(84, 139), nod: 15 }, { arm: a(-72, -74) }, held("dumbbell", [0, 0]));
const benchDip = move({ hip: [86, 98], torso: 180, arm: to(76, 98), leg: to(138, 137), foot: 130 }, { hip: [87, 118], torso: 180 }, still(bench(38, 78, 104)));
const seatedDip = move(sit(80, { arm: a(-48, 25) }), { arm: a(-6, 4) }, all((s) => [...backrest(s), ...seat(82)], lever([140, 100])));
const wrist = (e: Exercise): Movement => move(sit(70, { torso: 158, arm: pts(92, 92, 111, 101) }), { arm: pts(92, 92, 112, 93) }, all(still(seat(70)), held(e.equipment, [160, 140])));

// ---------- core ----------
const crunch = (e: Exercise): Movement => {
  const id = e.id, hold = atHead(-2, -2, -1);
  if (/machine/.test(id)) return move(sit(82, { torso: 184, arm: a(150, 200), leg: to(110, 139) }), { torso: 138, curve: 5, arm: a(105, 160) }, (s) => [...seat(82), ...behind(line("gear", 3, [82, 108], s.near.hand)), grip(s.near)]);
  if (/seated-cable/.test(id)) return move(sit(82, { torso: 182, arm: atHead(6, 2) }), { torso: 135, curve: 5 }, all(still(seat(82)), cable([70, 4])));
  if (/standing/.test(id)) return move(stand(84, { torso: 172, arm: atHead(6, 2) }), { hip: [78, 84], torso: 118, curve: 6 }, cable([128, 4]));
  if (/cable-crunch/.test(id)) return move(kneel(84, { torso: 160, arm: atHead(7, 2) }), { hip: [80, 113], torso: 102, curve: 7 }, cable([136, 4]));
  const ball = /ball-crunch/.test(id) && /stability/.test(id), decline = /decline/.test(id);
  if (decline) return move({ hip: [104, 98], torso: 292, arm: hold, leg: to(134, 116), foot: 60 }, { torso: 246, curve: 5 }, still(pad([64, 122], [112, 104]), post([84, 118], [84, 146]), post([134, 112], [134, 146]), [line("pad", 7, [128, 108], [136, 108])]));
  if (ball) return move({ hip: [100, 108], torso: 278, arm: hold, leg: to(130, 139) }, { torso: 240, curve: 4 }, still([{ tone: "pad", disc: [84, 130], r: 17, back: true }]));
  return move(floorLie({ arm: /medicine/.test(id) ? a(182, 180) : hold, nod: 0 }), { torso: 238, curve: 5, nod: -14 }, /medicine/.test(id) ? (s) => [{ tone: "load", disc: s.near.hand, r: 7 }] : none);
};
const slam = move(stand(86, { arm: a(172, 176) }), { hip: [68, 100], torso: 128, arm: a(30, 20), nod: 10 }, (s) => [{ tone: "load", disc: add(s.near.hand, [3, 3]), r: 8 }], { seconds: 2.4 });
const legRaise = (bent: boolean, cables: boolean): Movement => move(floorLie({ leg: bent ? a(150, 60) : a(88, 88), foot: bent ? 150 : 170 }), bent ? { hip: [96, 130], torso: 284, leg: a(222, 130), foot: 220, nod: -14 } : { leg: a(172, 174), foot: 260 }, cables ? (s) => wire([188, 136], s.near.ankle) : none);
const kneeRaise = move({ hip: [92, 86], torso: 181, arm: a(4, 90), leg: a(2, 0), foot: 60 }, { leg: a(108, 20), curve: 2 }, all((s) => backrest(s), still(pad([88, 76], [112, 76]), post([80, 100], [80, 146]))));
const plank = move({ hip: [98, 120], torso: 98, arm: a(0, 90), leg: to(44, 134), foot: 25, nod: -5 }, { hip: [98, 118.5] }, none, { rhythm: "hold" });
const sidePlank = move({ hip: [98, 132], torso: 118, arm: a(180, 180), arm2: a(0, 70), leg: a(-84, -84), foot: 0 }, { hip: [98, 124], torso: 107 }, none, { rhythm: "hold" });
const birdDog = move(fours({ arm2: a(0, 0), leg2: a(0, -90), foot2: -90 }), { arm: a(94, 96), leg2: a(-94, -94), foot2: -40 });
const deadBug = move(floorLie({ arm: a(180, 180), arm2: a(180, 180), leg: a(180, 92), leg2: a(180, 92), foot: 180 }), { arm: a(262, 262), leg2: a(104, 96) });
const ballTuck = move({ hip: [92, 112], torso: 100, arm: to(130, 143), leg: to(38, 114), foot: -60, nod: -5 }, { hip: [92, 104], torso: 112, leg: to(70, 116) }, (s) => [{ tone: "pad", disc: [s.near.ankle[0], 132], r: 14, back: true }]);
const fallout = move(kneel(70, { torso: 172, arm: a(50, 55) }), { hip: [82, 116], torso: 138, leg: a(-25, -90), arm: a(132, 134) }, (s) => behind(line("wire", 1.8, [150, 2], s.near.hand)));
const chop = (up: boolean): Movement => {
  const at = (x: number, y: number) => ({ arm: to(x, y), arm2: to(200 - x, y) });
  const high = at(132, 24), low = at(74, 92);
  return facing(face({ hip: [100, 84], leg: to(116, 139), ...(up ? low : high) }), { ...(up ? high : low), hip: [100, up ? 82 : 88] }, (s) => [...wire([up ? 20 : 182, up ? 138 : 8], mix(s.near.hand, s.far.hand, 0.5)), ...bellSmall(mix(s.near.hand, s.far.hand, 0.5))]);
};
const sideBend = (e: Exercise): Movement => facing(face({ torso: 192, arm: a(4, 2), arm2: a(50, -60) }), { torso: 160 }, (s) => (e.equipment === "cable" ? [...wire([176, 140], s.near.hand), ...bellSmall(s.near.hand)] : [{ tone: "load", disc: add(s.near.hand, [0, 3]), r: 6 }]));
const windmill = facing(face({ arm: a(176, 178), arm2: a(10, 8), leg: to(118, 139) }), { torso: 236, arm: a(140, 178), arm2: a(-20, -20) }, (s) => kettle(add(s.near.hand, [0, -14])));
const twist = (e: Exercise): Movement => {
  const reach = /russian/.test(e.id), y = reach ? 116 : 94;
  const pose = (x: number, w: number) => ({ width: w, arm: to(x, y), arm2: to(200 - x, y), nod: (x - 100) / 3 });
  return facing(faceSit({ ...(reach ? { hip: [100, 126] as P, leg: pts(112, 108, 111, 139), length: 0.8 } : {}), ...pose(124, 0.7) }), pose(76, 0.7), reach ? (s) => bell(mix(s.near.hand, s.far.hand, 0.5)) : all(stool, (s) => [line("load", 6, add(s.far.hand, [0, -3]), add(s.near.hand, [0, -3]))]));
};
const pallof = move(stand(86, { arm: a(-10, 118), leg: to(90, 139), hip: [84, 84], torso: 174 }), { arm: a(84, 86) }, (s) => [...wire([26, 62], s.near.hand), grip(s.near)]);

// ---------- cardio ----------
const wheel = (c: P, r: number, t: number): Prop[] => [{ tone: "gear", disc: c, r, ring: true, back: true }, ...behind(line("gear", 2.5, add(c, dir(90 - t * 360, r)), add(c, dir(270 - t * 360, r))))];
const bike = (o: { hip: P; torso: number; crank: P; arm: Limb | ((t: number) => [Limb, Limb]); recumbent?: boolean }): Movement => cycle((t) => {
  const foot = (p: number): Limb => { const q = add(o.crank, dir(90 - p * 360, 10)); return to(q[0], q[1] - 4); };
  const [arm, arm2] = typeof o.arm === "function" ? o.arm(t) : [o.arm, o.arm];
  return { hip: o.hip, torso: o.torso, arm, arm2, leg: foot(t), leg2: foot(t + 0.5), foot: o.recumbent ? 160 : 80 };
}, (s, t) => [...wheel(o.crank, 10, t), ...pad(add(o.hip, [-9, 9]), add(o.hip, [6, 9])), ...post(add(o.hip, [0, 12]), [o.hip[0] + 6, 142]), ...behind(line("gear", 4, [o.hip[0] - 8, 144], [150, 144])),
  ...(o.recumbent ? backrest(s) : [...post([134, 142], [126, 66]), { tone: "gear" as const, disc: [140, 124] as P, r: 16, ring: true, back: true }])], 1.4);
const elliptical = cycle((t) => {
  const foot = (p: number): Limb => { const q = add([92, 129], [Math.cos(p * 2 * Math.PI) * 17, Math.sin(p * 2 * Math.PI) * 6]); return to(q[0], q[1]); };
  const s = Math.cos(t * 2 * Math.PI) * 10;
  return { hip: [90, 78], torso: 174, arm: to(116 - s, 62), arm2: to(116 + s, 62), leg: foot(t), leg2: foot(t + 0.5) };
}, (s) => [...[s.near, s.far].flatMap((k) => [...behind(line("gear", 5, add(k.ankle, [-8, 5]), add(k.ankle, [46, 7]))), ...behind(line("gear", 3, k.hand, [128, 124]))]), { tone: "gear", disc: [140, 130], r: 14, ring: true, back: true }], 1.8);
const rower = move({ hip: [104, 122], torso: 150, arm: a(80, 86), leg: to(136, 122), foot: 150 }, { hip: [82, 122], torso: 200, arm: a(-20, 92) }, all((s) => [...pad(add(s.hip, [-8, 9]), add(s.hip, [8, 9])), ...behind(line("gear", 4, [40, 136], [160, 136])), ...post([44, 138], [44, 146]), { tone: "gear", disc: [164, 118], r: 15, ring: true, back: true }], cable([164, 104])), { seconds: 2.6 });
const skiErg = move(stand(82, { arm: a(140, 158) }), { hip: [72, 92], torso: 138, arm: a(-5, 0), nod: 15 }, all(still(post([146, 6], [146, 146])), cable([140, 10])), { seconds: 2.2 });
const stairs = cycle((t) => {
  const step = (p: number): Limb => { const q = ((p % 1) + 1) % 1; return q < 0.6 ? to(104 - 20 * (q / 0.6), 119 + 20 * (q / 0.6)) : to(84 + 20 * ((q - 0.6) / 0.4), 139 - 20 * ((q - 0.6) / 0.4) - Math.sin(((q - 0.6) / 0.4) * Math.PI) * 9); };
  return { hip: [86, 80], torso: 170, arm: to(116, 74), leg: step(t), leg2: step(t + 0.5) };
}, (_, t) => { const d = (t * 2) % 1; return [0, 1, 2, 3].flatMap((i) => { const x = 74 + (i - d) * 20, y = 145 - (i - d) * 20; return y < 147 ? behind(line("gear", 4, [x, y], [x + 18, y])) : behind(line("gear", 4, [74, 146], [92, 146])); }).concat(post([146, 146], [118, 76])); }, 2);
const jumpRope = cycle((t) => { const up = Math.max(0, Math.sin(t * 2 * Math.PI)) * 9; return { hip: [100, 83 - up], torso: 180, arm: a(22, 58), leg: to(107, 139 - up), foot: 20 }; },
  (s, t) => { const y = 80 + Math.sin(t * 2 * Math.PI) * 93; const pt = (k: number): P => { const u = 1 - k, l = s.far.hand, r = s.near.hand; return [u ** 3 * l[0] + 3 * u * u * k * (l[0] - 14) + 3 * u * k * k * (r[0] + 14) + k ** 3 * r[0], u ** 3 * l[1] + 3 * u * u * k * y + 3 * u * k * k * y + k ** 3 * r[1]]; }; return [line("load", 2, ...[0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map(pt))]; }, 0.9, { view: "front" });

// ---------- mobility ----------
const hold = (p: Pose, q: Partial<Pose>, gear: Gear = none, view: "side" | "front" = "side") => move(p, q, gear, { rhythm: "hold", view });
const roller = (at: P): Gear => still([{ tone: "load", disc: at, r: 7, back: true }]);
const wall = still(behind(line("gear", 5, [136, 20], [136, 146])));
const stretches: Record<string, Movement> = {
  "ankle-circles": cycle((t) => ({ hip: [84, 82], torso: 180, arm: a(20, 70), leg: a(48, 20), leg2: to(84, 139), foot: 75 + Math.sin(t * 2 * Math.PI) * 32 }), none, 2.4),
  "arm-circles": cycle((t) => { const u = t * 360; return { hip: [88, 82], torso: 180, arm: a(u, u), arm2: a(u, u), leg: to(88, 139) }; }, none, 2.6),
  "arm-swings": facing(face({ arm: pts(133, 45, 152, 47) }), { arm: pts(118, 58, 101, 54) }, none, { seconds: 2 }),
  "biceps-stretch": hold(stand(84, { arm: a(-20, -20) }), { arm: a(-62, -64) }),
  "calf-stretch": hold(stand(92, { hip: [88, 84], torso: 168, arm: to(134, 58), leg: to(62, 139), leg2: to(112, 139) }), { hip: [96, 86], torso: 160, leg: to(60, 139) }, wall),
  "cat-stretch": move(fours({ curve: -3, nod: 25 }), { curve: 8, nod: -50 }, none, { seconds: 4.5 }),
  "chest-and-shoulder-stretch": hold(stand(84, { arm: a(-10, -20) }), { torso: 186, arm: a(-50, -45) }),
  "child-s-pose": hold(fours(), { hip: [64, 122], torso: 78, arm: a(80, 84), leg: a(62, -90), nod: -8, curve: 3 }),
  "cross-body-shoulder-stretch": hold(face({ arm: pts(132, 48, 150, 52), arm2: pts(80, 63, 78, 80) }), { arm: pts(102, 52, 82, 51), arm2: pts(82, 62, 96, 54) }, none, "front"),
  "figure-four-glute-stretch": hold(floorLie({ arm: a(100, 100), leg: to(128, 136), leg2: a(140, 40) }), { leg: a(165, 85), leg2: a(150, 60), arm: a(118, 118) }),
  "forearm-stretch": hold(fours({ hip: [80, 111] }), { hip: [70, 114], torso: 100, arm: to(114, 143) }),
  "groin-stretch": hold(faceSit({ hip: [100, 132], arm: to(107, 138), leg: pts(127, 128, 106, 140) }), { leg: pts(129, 138, 106, 141), torso: 180, length: 0.92 }, none, "front"),
  "hip-circles": cycle((t) => ({ hip: [100 + Math.cos(t * 2 * Math.PI) * 7, 84 + Math.sin(t * 2 * Math.PI) * 2], torso: 180 + Math.cos(t * 2 * Math.PI) * 7, arm: a(55, -70), leg: to(112, 139), leg2: to(112 + Math.cos(t * 2 * Math.PI) * 14, 139) }), none, 2.8, { view: "front" }),
  "hip-flexor-stretch": hold({ hip: [80, 108], torso: 176, arm: a(20, 60), leg: a(-8, -90), foot: -90, leg2: to(112, 139), foot2: 90 }, { hip: [92, 113], leg: a(-40, -90), torso: 184 }),
  "hip-hinge-drill": move(stand(88, { arm: a(-25, 60) }), { hip: [74, 86], torso: 112, nod: 15, arm: a(-60, 45) }),
  "inchworm": move(stand(60, { arm: a(0, 0), hip: [58, 83], torso: 55, leg: to(62, 139), nod: 0 }), { hip: [101.5, 119], torso: 105, arm: to(138, 143), leg: to(48, 137), foot: 30 }, none, { seconds: 4.5 }),
  "kettlebell-halo": cycle((t) => { const u = t * 2 * Math.PI, x = 100 + Math.cos(u) * 17, y = 26 + Math.sin(u) * 7; return { hip: [100, 82], torso: 180, arm: to(x + 3, y, 1), arm2: to(200 - x + 3, y, 1), leg: to(110, 139) }; }, (s) => [{ tone: "load", disc: add(mix(s.near.hand, s.far.hand, 0.5), [0, -2]), r: 6.5 }], 2.8, { view: "front" }),
  "knee-to-wall-ankle-rock": move(stand(92, { hip: [84, 90], torso: 172, arm: to(134, 62), leg: to(112, 139), leg2: to(66, 137), foot2: 60 }), { hip: [94, 98], leg: to(112, 139) }, wall),
  "leg-swings": move(stand(88, { arm: to(118, 62), leg: a(-34, -44), leg2: to(88, 139) }), { leg: a(52, 48) }, still(post([120, 54], [120, 146])), { seconds: 2 }),
  "quad-stretch": hold(stand(88, { arm: a(-10, -10), leg: a(0, -30), leg2: to(88, 139), arm2: a(60, 90) }), { leg: a(-6, -168), foot: -170, arm: to(72, 84) }),
  "seated-hamstring-stretch": hold({ hip: [66, 136], torso: 176, arm: a(50, 60), leg: a(90, 90), foot: 175 }, { torso: 118, arm: a(78, 82), curve: 3 }),
  "shoulder-circles": cycle((t) => ({ hip: [88, 82], torso: 180, arm: a(4, 8), leg: to(88, 139), shrug: 3 + Math.sin(t * 2 * Math.PI) * 5 }), none, 2.4),
  "thoracic-rotation": move(fours({ arm: atHead(-3, 4), arm2: a(0, 0), torso: 100 }), { arm: a(170, 250), torso: 106, nod: 20 }, none, { seconds: 4 }),
  "triceps-stretch": hold(face({ arm: a(150, 172) }), { arm: a(172, -30), arm2: pts(98, 18, 114, 20) }, none, "front"),
  "upper-back-stretch": hold(stand(84, { arm: a(70, 80) }), { torso: 172, curve: 6, arm: a(84, 88), nod: -30 }),
  "world-s-greatest-stretch": hold({ hip: [84, 104], torso: 118, arm: to(118, 142), arm2: to(118, 142), leg: to(118, 139), leg2: to(38, 128), foot2: 40 }, { torso: 122, arm: a(176, 180), nod: 30 }),
  "foam-roll-calves": move({ hip: [66, 128], torso: 200, arm: to(44, 143), leg: to(120, 126), foot: 170 }, { hip: [78, 128], arm: to(56, 143), leg: to(132, 126) }, roller([110, 138])),
  "foam-roll-hamstrings": move({ hip: [66, 126], torso: 198, arm: to(46, 143), leg: to(122, 132), foot: 170 }, { hip: [80, 126], leg: to(136, 132), arm: to(60, 143) }, roller([90, 138])),
  "foam-roll-lats": move({ hip: [104, 137], torso: 280, arm: a(268, 268), leg: a(84, 86), foot: 170 }, { hip: [92, 137] }, roller([70, 139])),
  "foam-roll-outer-thigh": move({ hip: [98, 128], torso: 118, arm: a(20, 80), leg: a(-82, -84), foot: 0 }, { hip: [110, 128] }, roller([84, 138])),
  "foam-roll-quads": move({ hip: [98, 128], torso: 102, arm: a(0, 80), leg: a(-88, -86), foot: 20, nod: 10 }, { hip: [112, 128] }, roller([84, 138])),
  "foam-roll-upper-back": move({ hip: [104, 126], torso: 276, arm: atHead(-2, -2, -1), leg: to(134, 139) }, { hip: [92, 126], leg: to(134, 139) }, roller([72, 137])),
};

// ---------- which exercise uses which movement ----------
const special: Record<string, Movement | ((e: Exercise) => Movement)> = {
  ...stretches,
  "leg-press": press([62, 112], 226, 128, true), "narrow-stance-leg-press": press([62, 112], 226, 128, true),
  "lying-squat-machine": press([84, 114], 262, 96, false), "smith-machine-leg-press": press([84, 126], 268, 170, false),
  "leg-press-calf-raise": press([62, 112], 226, 128, true, true), "seated-calf-press-machine": press([66, 110], 200, 98, false, true),
  "seated-calf-raise": seatedCalf,
  "hack-squat": hack(212), "narrow-stance-hack-squat": hack(212), "pendulum-squat": hack(204), "v-squat-machine": hack(196),
  "dumbbell-step-up": stepUp, "sled-push": cycle(walk({ torso: 128, reach: 20, arm: a(82, 88), low: 10 }), (s) => [...post([s.near.hand[0], 70], [s.near.hand[0], 142]), line("gear", 6, [130, 143], [184, 143]), ...plate([160, 130], 10)], 1.6),
  "kettlebell-swing": swing, "cable-pull-through": pullThrough,
  "hip-thrust-machine": thrust(true), "smith-machine-hip-thrust": thrust(true), "glute-bridge": bridge(false), "single-leg-glute-bridge": bridge(true),
  "reverse-hyper": reverseHyper, "back-extension-machine": seatedBack, "superman": superman,
  "seated-leg-curl": seatedCurl, "standing-leg-curl": standingCurl, "nordic-glute-ham-raise": nordic, "stability-ball-leg-curl": ballCurl,
  "hip-abduction-machine": hipMachine(true), "hip-adduction-machine": hipMachine(false), "cable-hip-abduction": cableHip(true), "band-monster-walk": monster,
  "push-up": pushUp([134, 143]), "incline-push-up": pushUp([128, 112]), "trx-push-up": pushUp([130, 128], true),
  "parallel-bar-dip": dip(false), "assisted-dip-machine": dip(true), "landmine-press": landminePress,
  "rope-straight-arm-pulldown": straightArm, "straight-arm-pulldown": straightArm, "machine-high-row": machineRow, "single-arm-high-cable-row": pullRow,
  "pec-deck-machine-fly": fly({ seated: true, wide: 72, close: 72, gear: flyPads }),
  "reverse-pec-deck": fly({ seated: true, wide: 72, close: 72, out: true, gear: flyPads }),
  "low-to-high-cable-fly": fly({ wide: 78, close: 44, gear: both([14, 140], [186, 140]) }), "incline-cable-fly": fly({ seated: true, wide: 88, close: 58, gear: both([14, 140], [186, 140]) }),
  "single-arm-cable-fly": fly({ wide: 46, close: 56, single: true, gear: (s) => [...wire([186, 40], s.near.hand), ...bellSmall(s.near.hand)] }),
  "cable-pull-around": fly({ wide: 46, close: 60, single: true, gear: (s) => [...wire([186, 40], s.near.hand), ...bellSmall(s.near.hand)] }),
  "band-chest-fly": fly({ wide: 48, close: 50, gear: both([14, 48], [186, 48]) }),
  "cable-bench-fly": lyingFly, "dumbbell-fly": lyingFly, "incline-dumbbell-fly": lyingFly,
  "band-pull-apart": fly({ wide: 46, close: 48, out: true, gear: (s) => [line("load", 2.5, s.far.hand, s.near.hand)] }),
  "face-pull": facePull, "cable-row-to-neck": facePull, "rope-rear-delt-row": facePull,
  "cable-rear-delt-fly": fly({ wide: 44, close: 46, out: true, gear: both([170, 20], [30, 20]) }),
  "cable-upright-row": upright, "smith-upright-row": upright, "cable-y-raise": yRaise,
  "cable-internal-rotation": (e) => rotate(true, e),
  "bench-dip": benchDip, "dumbbell-kickback": tricepsKickback, "seated-dip-machine": seatedDip,
  "medicine-ball-slam": slam, "lying-leg-raise": legRaise(false, false), "reverse-crunch": legRaise(true, false), "cable-reverse-crunch": legRaise(true, true),
  "captain-s-chair-knee-raise": kneeRaise, "bird-dog": birdDog, "dead-bug": deadBug, "stability-ball-knee-tuck": ballTuck, "trx-fallout": fallout,
  "cable-lift": chop(true), "cable-wood-chop": chop(false), "cable-side-bend": sideBend, "dumbbell-side-bend": sideBend, "kettlebell-windmill": windmill,
  "side-plank": sidePlank, "pallof-press-with-rotation": pallof, "dead-hang": deadHang,
  "suitcase-carry": cycle(walk({ swing: 0, bent: 2 }), (s) => bell(s.near.hand), 1.5),
  "stationary-bike": bike({ hip: [80, 80], torso: 148, crank: [96, 126], arm: to(126, 68) }), "easy-cool-down-cardio": bike({ hip: [80, 80], torso: 160, crank: [96, 126], arm: to(126, 68) }),
  "air-bike": bike({ hip: [80, 80], torso: 164, crank: [96, 126], arm: (t) => { const s = Math.cos(t * 2 * Math.PI) * 9; return [to(116 + s, 62), to(116 - s, 62)]; } }),
  "recumbent-bike": bike({ hip: [64, 110], torso: 204, crank: [110, 112], arm: a(20, 60), recumbent: true }),
  elliptical, "rowing-machine": rower, "ski-ergometer": skiErg, "stair-climber": stairs, "jump-rope": jumpRope,
  "treadmill-walk": cycle(walk(), treadmill, 1.4), "treadmill-jog": cycle(walk({ reach: 18, lift: 20, torso: 170, swing: 40, bent: 85, low: 4 }), treadmill, 0.95),
  "treadmill-run": cycle(walk({ reach: 23, lift: 28, torso: 166, swing: 52, bent: 92, low: 5 }), treadmill, 0.75),
};
const byPattern: Record<string, Movement | ((e: Exercise) => Movement)> = {
  squat: (e) => (/lunge|split/.test(e.id) ? lunge(e) : squat(e)),
  hip_hinge: hinge, hip_extension: kickback, back_extension: backExtension,
  knee_extension: legExtension, knee_flexion: lyingCurl, calf_raise: calf,
  hip_abduction: hipMachine(true), hip_adduction: cableHip(false),
  horizontal_push: (e) => (["barbell", "smith", "dumbbell"].includes(e.equipment) ? benchPress(e) : e.equipment === "bodyweight" ? pushUp([134, 143]) : chestPress(e)),
  vertical_push: overhead, chest_fly: fly({ wide: 38, close: 66, gear: both([14, 10], [186, 10]) }),
  vertical_pull: (e) => (["pull_up_bar", "band", "machine"].includes(e.equipment) ? pullUp(e) : pulldown(e)),
  horizontal_pull: (e) => (/seated|elevated/.test(e.id) ? seatedRow(e) : ["trx", "sled", "cable"].includes(e.equipment) ? pullRow(e) : e.equipment === "machine" || /iso-lateral/.test(e.id) ? machineRow(e) : bentRow(e)),
  rear_delt: bentRaise, shrug, shoulder_abduction: lateral, shoulder_flexion: frontRaise, shoulder_rotation: (e) => rotate(false, e),
  elbow_flexion: curl, elbow_extension: (e) => (/pushdown/.test(e.id) ? pushdown(e) : extension(e)), wrist,
  core_flexion: crunch, anti_extension: plank, anti_rotation: pallof, rotation: twist,
  carry: cycle(walk({ swing: 0, bent: 2 }), (s) => [...bell(s.far.hand), ...bell(s.near.hand)], 1.5),
  cardio: cycle(walk(), none, 1.4), mobility: stretches["arm-circles"],
};

/** The animation for an exercise, or null when nothing fits (an exercise added by hand in an unknown movement). */
export function movementFor(exercise: Exercise): Movement | null {
  const found = special[exercise.id] ?? (exercise.custom && exercise.pattern === "mobility" ? undefined : byPattern[exercise.pattern]);
  return (typeof found === "function" ? found(exercise) : found) ?? null;
}

/** Where in the movement (0–1) the figure is at a moment (0–1) of one loop. */
export function progress(rhythm: Movement["rhythm"], moment: number): number {
  if (rhythm === "cycle") return moment;
  const ease = (x: number) => (1 - Math.cos(Math.max(0, Math.min(1, x)) * Math.PI)) / 2;
  const [start, top, leave, end] = rhythm === "hold" ? [0.05, 0.3, 0.8, 0.98] : [0.06, 0.4, 0.52, 0.94];
  return moment < leave ? ease((moment - start) / (top - start)) : 1 - ease((moment - leave) / (end - leave));
}
