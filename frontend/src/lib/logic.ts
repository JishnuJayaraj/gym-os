import type { Exercise, Library, Program, Session, SessionExercise, Settings, Slot, Template, WorkoutSet } from "./types";

// crypto.randomUUID needs HTTPS; getRandomValues also works on a plain-HTTP home network.
export function uid(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
}

const LB = 2.20462262;
export const toUnit = (kg: number, unit: Settings["unit"]) => (unit === "kg" ? Math.round(kg * 100) / 100 : Math.round(kg * LB * 4) / 4);
export const fromUnit = (value: number, unit: Settings["unit"]) => (unit === "kg" ? value : Math.round((value / LB) * 10000) / 10000);
export const fmtWeight = (kg: number | null, unit: Settings["unit"]) => (kg == null ? "–" : `${toUnit(kg, unit)} ${unit}`);

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
}

/** Local calendar date as YYYY-MM-DD. */
export function day(value: Date | string): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Monday of the week containing the date, as YYYY-MM-DD. */
export function weekStart(value: Date | string): string {
  const d = new Date(value);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return day(d);
}

export const workingSets = (ex: SessionExercise) => ex.sets.filter((s) => s.done && !s.warmup);

export const completed = (sessions: Session[]) =>
  sessions.filter((s) => s.status === "completed").sort((a, b) => b.started_at.localeCompare(a.started_at));

export interface Performance { session: Session; entry: SessionExercise; sets: WorkoutSet[] }

/** All past performances of an exercise on one machine (null = no machine chosen), newest first.
 * Weights are never mixed across machines. */
export function performances(sessions: Session[], exerciseId: string, equipmentId: string | null, excludeId?: string): Performance[] {
  const out: Performance[] = [];
  for (const session of completed(sessions)) {
    if (session.id === excludeId) continue;
    for (const entry of session.exercises) {
      if (entry.exercise_id !== exerciseId || entry.equipment_id !== equipmentId) continue;
      const sets = workingSets(entry);
      if (sets.length) out.push({ session, entry, sets });
    }
  }
  return out;
}

export function lastMachine(sessions: Session[], exerciseId: string): string | null {
  for (const session of completed(sessions)) {
    const entry = session.exercises.find((e) => e.exercise_id === exerciseId && workingSets(e).length);
    if (entry) return entry.equipment_id;
  }
  return null;
}

export const increment = (lib: Library, equipmentId: string | null) =>
  lib.equipment.find((m) => m.id === equipmentId)?.increment_kg ??
  (lib.settings.unit === "lb" ? fromUnit(5, "lb") : lib.settings.default_increment_kg);

const blankSet = (warmup: boolean): WorkoutSet => ({
  id: uid(), warmup, weight_kg: null, reps: null, rir: null, seconds: null, distance_m: null, done: false, done_at: null,
});

/** Sets prefilled from the previous performance on the same machine. */
export function makeSets(
  exercise: Exercise, plan: { sets: number; rep_min: number; warmup_sets: number; duration_s: number },
  previous: WorkoutSet[], step: number,
): WorkoutSet[] {
  const working = Array.from({ length: plan.sets }, (_, i) => {
    const set = blankSet(false);
    const before = previous[Math.min(i, previous.length - 1)];
    if (exercise.tracking === "timed" || exercise.tracking === "cardio") {
      set.seconds = before?.seconds ?? (plan.duration_s || (exercise.tracking === "cardio" ? 600 : 30));
      set.distance_m = before?.distance_m ?? null;
    } else {
      set.reps = before?.reps ?? plan.rep_min;
      set.weight_kg = before?.weight_kg ?? null;
    }
    return set;
  });
  const top = working[0]?.weight_kg;
  const warmups = Array.from({ length: exercise.tracking === "weight_reps" ? plan.warmup_sets : 0 }, (_, i) => {
    const set = blankSet(true);
    set.reps = 10;
    if (top) set.weight_kg = Math.round((top * (0.5 + 0.2 * i)) / step) * step;
    return set;
  });
  return [...warmups, ...working];
}

export function makeEntry(
  lib: Library, sessions: Session[], exerciseId: string,
  slot?: Partial<Slot>, equipmentId: string | null = lastMachine(sessions, exerciseId),
): SessionExercise {
  const exercise = lib.exercises.find((e) => e.id === exerciseId)!;
  const single = exercise.tracking === "cardio" || exercise.category === "mobility";
  const plan = {
    sets: slot?.sets ?? (single ? 1 : 2), rep_min: slot?.rep_min ?? exercise.rep_min,
    warmup_sets: slot?.warmup_sets ?? 0, duration_s: slot?.duration_s ?? 0,
  };
  const previous = performances(sessions, exerciseId, equipmentId)[0]?.sets ?? [];
  return {
    id: uid(), exercise_id: exerciseId, equipment_id: equipmentId, alternative_ids: slot?.alternative_ids ?? [],
    sets_target: plan.sets, rep_min: plan.rep_min, rep_max: slot?.rep_max ?? exercise.rep_max,
    rest_s: slot?.rest_s ?? (exercise.mechanic === "compound" ? 120 : 75), rir_target: slot?.rir ?? 2,
    notes: slot?.notes ?? "", skipped: false, pain: false, bad_form: false,
    sets: makeSets(exercise, plan, previous, increment(lib, equipmentId)),
  };
}

function checklist(lib: Library, templateId: string | null) {
  const template = lib.templates.find((t) => t.id === templateId);
  return (template?.slots ?? []).map((s) => ({
    exercise_id: s.exercise_id, done: false,
    detail: s.duration_s ? (s.duration_s >= 120 ? `${Math.round(s.duration_s / 60)} min easy` : `${s.duration_s} s`) : `${s.rep_min} reps`,
  }));
}

/** The slot's default, unless an alternative was used the last time this template was trained. */
function chosenExercise(lib: Library, sessions: Session[], template: Template, slot: Slot): string {
  const choices = [slot.exercise_id, ...slot.alternative_ids].filter((id) => {
    const e = lib.exercises.find((x) => x.id === id);
    return e && !e.hidden;
  });
  for (const session of completed(sessions)) {
    if (session.template_id !== template.id) continue;
    const used = session.exercises.find((e) => !e.skipped && choices.includes(e.exercise_id));
    if (used) return used.exercise_id;
  }
  return choices[0] ?? slot.exercise_id;
}

export function buildSession(
  lib: Library, sessions: Session[], template: Template | null, programId: string | null, now = new Date(),
): Session {
  return {
    id: uid(), rev: 0, status: "active", name: template?.name ?? "Quick workout", template_id: template?.id ?? null,
    program_id: programId, started_at: now.toISOString(), ended_at: null, notes: "",
    warmup: checklist(lib, lib.settings.warmup_template_id), cooldown: checklist(lib, lib.settings.cooldown_template_id),
    exercises: (template?.slots ?? []).map((slot) => {
      const id = chosenExercise(lib, sessions, template!, slot);
      const alternatives = [slot.exercise_id, ...slot.alternative_ids].filter((x) => x !== id);
      return makeEntry(lib, sessions, id, { ...slot, alternative_ids: alternatives });
    }),
  };
}

export const estimateMinutes = (template: Template) =>
  Math.round(
    (10 * 60 + template.slots.reduce((t, s) => t + (s.duration_s || (s.sets + s.warmup_sets) * (45 + s.rest_s)), 0)) / 300,
  ) * 5;

const FREE_WEIGHTS = ["dumbbell", "barbell", "kettlebell", "ez_bar", "trap_bar", "landmine"];
export const recommendable = (e: Exercise, s: Settings) => !e.hidden && (s.show_free_weights || !FREE_WEIGHTS.includes(e.equipment));

/** exact: same movement and a shared primary muscle. overlapping: same muscles, different movement. */
export function substitutes(lib: Library, exercise: Exercise) {
  const pool = lib.exercises.filter(
    (e) => e.id !== exercise.id && e.category === exercise.category && recommendable(e, lib.settings) &&
      e.primary.some((m) => exercise.primary.includes(m)),
  );
  const rank = (e: Exercise) => (["machine", "plate_machine", "cable"].includes(e.equipment) ? 0 : 1);
  pool.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { exact: pool.filter((e) => e.pattern === exercise.pattern), overlapping: pool.filter((e) => e.pattern !== exercise.pattern) };
}

export interface Suggestion { action: "increase" | "keep" | "reduce"; weight_kg: number; reason: string }

/** Double progression: add reps within the range first, then add weight. */
export function suggest(history: Performance[], entry: SessionExercise, tracking: Exercise["tracking"], step: number): Suggestion | null {
  const last = history[0];
  if (!last || (tracking !== "weight_reps" && tracking !== "assisted")) return null;
  const weights = last.sets.map((s) => s.weight_kg).filter((w): w is number => w != null);
  if (!weights.length) return null;
  // For assisted machines the weight is help: progress means less of it.
  const sign = tracking === "assisted" ? -1 : 1;
  const top = sign === 1 ? Math.max(...weights) : Math.min(...weights);
  const harder = Math.max(0, top + sign * step);
  const easier = Math.max(0, top - sign * step);
  const reps = last.sets.map((s) => s.reps ?? 0);
  const failed = (p: Performance) => p.sets.some((s) => (s.reps ?? 0) < p.entry.rep_min);

  if (last.entry.pain)
    return { action: "reduce", weight_kg: easier, reason: "You flagged pain last time. Go lighter, and stop if it returns. Pain that persists needs a professional." };
  if (failed(last) && history[1] && failed(history[1]))
    return { action: "reduce", weight_kg: easier, reason: `Reps fell below ${entry.rep_min} in your last two sessions. A small step down lets you rebuild.` };
  if (last.entry.bad_form)
    return { action: "keep", weight_kg: top, reason: "You noted shaky technique. Keep the weight and make every rep clean." };
  if (last.sets.length >= entry.sets_target && reps.every((r) => r >= entry.rep_max)) {
    if (last.sets.some((s) => s.rir === 0))
      return { action: "keep", weight_kg: top, reason: "You hit the top of the range but reached failure. Repeat it with 1–3 reps in reserve first." };
    return { action: "increase", weight_kg: harder, reason: `Every set reached ${entry.rep_max} reps. You can take the next step${tracking === "assisted" ? " (less assistance)" : ""}.` };
  }
  return { action: "keep", weight_kg: top, reason: `Stay at this weight and add reps until every set reaches ${entry.rep_max}.` };
}

/** Epley estimate. Only meaningful for loaded lifts up to about 12 reps. */
export const e1rm = (weight: number, reps: number) => (reps === 1 ? weight : weight * (1 + reps / 30));

export interface Record_ { exercise_id: string; kind: "weight" | "e1rm" | "reps"; value: number; date: string; session_id: string }

/** Every time a best was beaten, per exercise and machine. A first performance is not a record. */
export function personalRecords(lib: Library, sessions: Session[]): Record_[] {
  const tracking = new Map(lib.exercises.map((e) => [e.id, e.tracking]));
  const best = new Map<string, number>();
  const records: Record_[] = [];
  for (const session of completed(sessions).reverse()) {
    const now = new Map<string, Record_>();
    for (const entry of session.exercises) {
      const mode = tracking.get(entry.exercise_id);
      for (const set of workingSets(entry)) {
        const values: [Record_["kind"], number][] = [];
        if (mode === "weight_reps" && set.weight_kg && set.reps) {
          values.push(["weight", set.weight_kg]);
          if (set.reps <= 12) values.push(["e1rm", e1rm(set.weight_kg, set.reps)]);
        } else if (mode === "bodyweight_reps" && set.reps) values.push(["reps", set.reps]);
        for (const [kind, value] of values) {
          const key = `${entry.exercise_id}|${entry.equipment_id}|${kind}`;
          if (value > (now.get(key)?.value ?? 0))
            now.set(key, { exercise_id: entry.exercise_id, kind, value, date: session.started_at, session_id: session.id });
        }
      }
    }
    for (const [key, record] of now) {
      const previous = best.get(key);
      if (previous !== undefined && record.value > previous + 1e-9) records.push(record);
      best.set(key, Math.max(previous ?? 0, record.value));
    }
  }
  return records.reverse();
}

export function volume(lib: Library, session: Session): number {
  const tracking = new Map(lib.exercises.map((e) => [e.id, e.tracking]));
  return session.exercises.reduce(
    (total, e) =>
      total + (tracking.get(e.exercise_id) === "weight_reps" ? workingSets(e).reduce((t, s) => t + (s.weight_kg ?? 0) * (s.reps ?? 0), 0) : 0),
    0,
  );
}

/** Working sets per muscle: primary counts 1, secondary 0.5. */
export function muscleSets(lib: Library, sessions: Session[]): Map<string, number> {
  const exercises = new Map(lib.exercises.map((e) => [e.id, e]));
  const out = new Map<string, number>();
  for (const session of sessions)
    for (const entry of session.exercises) {
      const e = exercises.get(entry.exercise_id);
      const n = workingSets(entry).length;
      if (!e || e.category !== "strength" || !n) continue;
      for (const m of e.primary) out.set(m, (out.get(m) ?? 0) + n);
      for (const m of e.secondary) out.set(m, (out.get(m) ?? 0) + n / 2);
    }
  return out;
}

/** Consecutive weeks with a workout. The current week does not break the streak before it ends. */
export function weekStreak(sessions: Session[], now = new Date()): number {
  const weeks = new Set(completed(sessions).map((s) => weekStart(s.started_at)));
  const cursor = new Date(weekStart(now) + "T12:00:00");
  if (!weeks.has(day(cursor))) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while (weeks.has(day(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

/** The program is a sequence: a missed or moved day never skips a workout. */
export function nextWorkout(program: Program | undefined, sessions: Session[], settings: Settings, now = new Date()) {
  if (!program?.days.length) return null;
  const done = completed(sessions).filter((s) => s.program_id === program.id);
  const lastIndex = done.length ? program.days.findIndex((d) => d.template_id === done[0].template_id) : -1;
  const index = (settings.next_day_index ?? lastIndex + 1) % program.days.length;
  let date = settings.next_date && settings.next_date >= day(now) ? settings.next_date : null;
  if (!date) {
    const weekdays = new Set(program.days.map((d) => d.weekday));
    const cursor = new Date(now);
    cursor.setHours(12, 0, 0, 0);
    if (done.length && day(done[0].started_at) === day(now)) cursor.setDate(cursor.getDate() + 1);
    while (!weekdays.has((cursor.getDay() + 6) % 7)) cursor.setDate(cursor.getDate() + 1);
    date = day(cursor);
  }
  return { index, template_id: program.days[index].template_id, date, today: date === day(now) };
}

const GROUP_WORDS: Record<string, string> = { quads: "quadriceps quads legs", lats: "lats back", upper_back: "back", abs: "abs core", glutes: "glutes butt" };

/** All words must match; whole words and name matches rank first. */
export function search(lib: Library, list: Exercise[], query: string): Exercise[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  const equipment = new Map(lib.equipment_types.map((e) => [e.id, e.name]));
  const scored: [number, Exercise][] = [];
  for (const e of list) {
    const name = e.name.toLowerCase();
    const rest = [...e.aliases, equipment.get(e.equipment), e.pattern.replace(/_/g, " "),
      ...e.primary.map((m) => GROUP_WORDS[m] ?? m.replace(/_/g, " ")), ...e.secondary.map((m) => m.replace(/_/g, " "))]
      .join(" ").toLowerCase();
    let score = 0;
    let all = true;
    for (const w of words) {
      const names = name.split(/[\s-]+/);
      if (names.includes(w)) score += 8;
      else if (names.some((n) => n.startsWith(w))) score += 4;
      else if (name.includes(w)) score += 3;
      else if (rest.split(/[\s,]+/).includes(w)) score += 2;
      else if (rest.includes(w)) score += 1;
      else all = false;
    }
    if (all) scored.push([score, e]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).map((x) => x[1]);
}
