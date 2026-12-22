import { describe, expect, it } from "vitest";
import catalog from "../../../backend/app/seed/exercises.json";
import { skeleton, type P, type Side } from "./figure";
import { movementFor, progress } from "./movements";
import type { Exercise } from "./types";

const exercises = catalog as unknown as Exercise[];
const points = (s: Side): P[] => [s.elbow, s.hand, s.knee, s.ankle];

describe("exercise animations", () => {
  it.each(exercises.map((e) => [e.id, e] as const))("%s moves and stays in the picture", (_id, exercise) => {
    const m = movementFor(exercise)!;
    expect(m).toBeTruthy();
    const frames = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ s: skeleton(m.pose(t), m.view), gear: m.gear(skeleton(m.pose(t), m.view), t) }));
    let travel = 0;
    for (const { s, gear } of frames) {
      expect(gear.length).toBe(frames[0].gear.length); // each part is animated on its own
      for (const p of [s.head, ...points(s.near), ...points(s.far)]) {
        expect(Number.isFinite(p[0]) && Number.isFinite(p[1])).toBe(true);
        expect(p[0]).toBeGreaterThan(-5);
        expect(p[0]).toBeLessThan(205);
        expect(p[1]).toBeGreaterThan(-10);
        expect(p[1]).toBeLessThan(148);
      }
      const seen = (x: typeof s) => [...points(x.near), ...points(x.far), x.head, x.near.toe];
      seen(s).forEach((p, i) => {
        const q = seen(frames[0].s)[i];
        travel = Math.max(travel, Math.hypot(p[0] - q[0], p[1] - q[1]));
      });
    }
    if (!["plank", "side-plank", "dead-hang"].includes(exercise.id)) expect(travel).toBeGreaterThan(4);
  });

  it("loops without a jump", () => {
    for (const rhythm of ["reps", "hold"] as const) {
      expect(progress(rhythm, 0)).toBeCloseTo(0);
      expect(progress(rhythm, 1)).toBeCloseTo(0);
      expect(progress(rhythm, 0.45)).toBeCloseTo(1);
    }
    for (const e of exercises) {
      const m = movementFor(e)!;
      if (m.rhythm !== "cycle") continue;
      const [a, b] = [skeleton(m.pose(0), m.view), skeleton(m.pose(1), m.view)];
      points(a.near).forEach((p, i) => expect(Math.hypot(p[0] - points(b.near)[i][0], p[1] - points(b.near)[i][1]), e.id).toBeLessThan(0.5));
    }
  });

  it("falls back by movement for exercises added by hand", () => {
    expect(movementFor({ ...exercises[0], id: "mine-1", custom: true, pattern: "squat", equipment: "machine" })).toBeTruthy();
    expect(movementFor({ ...exercises[0], id: "mine-2", custom: true, pattern: "something" })).toBeNull();
  });
});
