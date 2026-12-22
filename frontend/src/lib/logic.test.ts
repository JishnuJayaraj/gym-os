import { describe, expect, it } from "vitest";
import { buildSession, nextWorkout, performances, personalRecords, search, substitutes, suggest, weekStreak } from "./logic";
import catalog from "../../../backend/app/seed/exercises.json";
import type { Exercise, Library, Session, Settings } from "./types";

const exercises = catalog.map((e) => ({ ...e, hidden: false, favorite: false, alternative_ids: [], photos: [], image: "", custom: false })) as unknown as Exercise[];
const settings: Settings = {
  unit: "kg", theme: "dark", sound: true, vibrate: true, keep_awake: true, auto_rest: true, default_increment_kg: 2.5,
  show_free_weights: true, active_program_id: "p", warmup_template_id: null, cooldown_template_id: null, next_day_index: null, next_date: null,
};
const lib: Library = { settings, exercises, muscles: [], equipment_types: [], equipment: [], templates: [], programs: [] };

function session(date: string, reps: number[], weight = 20, extra: Partial<Session["exercises"][0]> = {}, machine: string | null = null): Session {
  return {
    id: date + machine, rev: 1, status: "completed", name: "A", template_id: "a", program_id: "p", started_at: `${date}T17:00:00.000Z`,
    ended_at: null, notes: "", warmup: [], cooldown: [],
    exercises: [{
      id: "e", exercise_id: "leg-press", equipment_id: machine, alternative_ids: [], sets_target: 3, rep_min: 8, rep_max: 12,
      rest_s: 90, rir_target: 2, notes: "", skipped: false, pain: false, bad_form: false, ...extra,
      sets: reps.map((r, i) => ({ id: `${i}`, warmup: false, weight_kg: weight, reps: r, rir: null, seconds: null, distance_m: null, done: true, done_at: null })),
    }],
  };
}
const advise = (sessions: Session[]) => suggest(performances(sessions, "leg-press", null), sessions[0].exercises[0], "weight_reps", 2.5)!;

describe("progression", () => {
  it("increases only when every set reaches the top of the range", () => {
    expect(advise([session("2026-01-05", [12, 12, 12])])).toMatchObject({ action: "increase", weight_kg: 22.5 });
    expect(advise([session("2026-01-05", [12, 11, 10])]).action).toBe("keep");
    expect(advise([session("2026-01-05", [12, 12])]).action).toBe("keep");
  });
  it("is careful after pain, bad form or repeated failed sets", () => {
    expect(advise([session("2026-01-05", [12, 12, 12], 20, { pain: true })]).action).toBe("reduce");
    expect(advise([session("2026-01-05", [12, 12, 12], 20, { bad_form: true })]).action).toBe("keep");
    expect(advise([session("2026-01-07", [7, 6, 5]), session("2026-01-05", [7, 7, 6])]).action).toBe("reduce");
  });
  it("never mixes machines", () => {
    const all = [session("2026-01-05", [10], 20), session("2026-01-07", [10], 80, {}, "m2")];
    expect(performances(all, "leg-press", null)).toHaveLength(1);
    expect(performances(all, "leg-press", "m2")[0].sets[0].weight_kg).toBe(80);
    expect(personalRecords(lib, all)).toEqual([]);
  });
});

it("records only beat earlier sessions", () => {
  const records = personalRecords(lib, [session("2026-01-05", [10], 20), session("2026-01-07", [10], 25)]);
  expect(records.map((r) => r.kind).sort()).toEqual(["e1rm", "weight"]);
});

it("keeps the program sequence when a day is missed", () => {
  const program = { id: "p", name: "P", description: "", days: [{ weekday: 0, template_id: "a" }, { weekday: 2, template_id: "b" }] };
  const next = nextWorkout(program, [session("2026-01-05", [10])], settings, new Date("2026-01-09T12:00:00"));
  expect(next).toMatchObject({ template_id: "b", date: "2026-01-12", today: false });
});

it("counts a streak of weeks", () => {
  const sessions = [session("2026-01-06", [10]), session("2026-01-13", [10])];
  expect(weekStreak(sessions, new Date("2026-01-20T12:00:00"))).toBe(2);
  expect(weekStreak(sessions, new Date("2026-02-10T12:00:00"))).toBe(0);
});

it("finds exercises by partial words and synonyms", () => {
  const names = (q: string) => search(lib, exercises, q).map((e) => e.name);
  expect(names("lat")[0]).toContain("Lat");
  expect(names("lat")).toContain("Wide-Grip Lat Pulldown");
  expect(names("triceps rope")).toContain("Rope Triceps Pushdown");
  expect(names("quads")).toContain("Leg Extension");
});

it("does not offer a hip thrust for a leg curl", () => {
  const curl = exercises.find((e) => e.id === "seated-leg-curl")!;
  expect(substitutes(lib, curl).exact.map((e) => e.id)).not.toContain("hip-thrust-machine");
  expect(substitutes(lib, curl).exact.map((e) => e.id)).toContain("lying-leg-curl");
});

it("prefills the previous weight and reps", () => {
  const template = { id: "a", name: "A", description: "", kind: "workout" as const, archived: false,
    slots: [{ exercise_id: "leg-press", alternative_ids: ["hack-squat"], sets: 2, rep_min: 8, rep_max: 12, rest_s: 90, rir: 2, warmup_sets: 1, duration_s: 0, notes: "" }] };
  const built = buildSession(lib, [session("2026-01-05", [11, 9], 40)], template, "p");
  expect(built.exercises[0].sets.map((s) => [s.warmup, s.weight_kg, s.reps])).toEqual([[true, 20, 10], [false, 40, 11], [false, 40, 9]]);
});
