export type Tracking = "weight_reps" | "bodyweight_reps" | "assisted" | "timed" | "cardio";

export interface Exercise {
  id: string; name: string; aliases: string[]; description: string; equipment: string;
  category: "strength" | "cardio" | "mobility"; pattern: string; split: "push" | "pull" | "legs" | "core" | "full";
  mechanic: "compound" | "isolation"; difficulty: "beginner" | "intermediate" | "advanced"; unilateral: boolean;
  tracking: Tracking; rep_min: number; rep_max: number; breathing: string; setup: string[]; steps: string[];
  mistakes: string[]; safety: string[]; alternative_ids: string[]; primary: string[]; secondary: string[];
  image: string; photos: string[]; source: string; license: string; source_ref: string;
  custom: boolean; favorite: boolean; hidden: boolean;
}
export interface Muscle { id: string; name: string; region: string }
export interface EquipmentType { id: string; name: string; group: string }
export interface Machine {
  id: string; name: string; gym: string; exercise_ids: string[]; seat: string; backrest: string; handle: string;
  increment_kg: number | null; pulley_ratio: string; notes: string; photo: string; archived: boolean;
}
export interface Slot {
  exercise_id: string; alternative_ids: string[]; sets: number; rep_min: number; rep_max: number; rest_s: number;
  rir: number; warmup_sets: number; duration_s: number; notes: string;
}
export interface Template {
  id: string; name: string; description: string; kind: "workout" | "warmup" | "cooldown"; archived: boolean; slots: Slot[];
}
export interface Program { id: string; name: string; description: string; days: { weekday: number; template_id: string }[] }
export interface Settings {
  unit: "kg" | "lb"; theme: "system" | "dark" | "light"; sound: boolean; vibrate: boolean; keep_awake: boolean;
  auto_rest: boolean; default_increment_kg: number; show_free_weights: boolean; active_program_id: string | null;
  warmup_template_id: string | null; cooldown_template_id: string | null; next_day_index: number | null; next_date: string | null;
}
export interface WorkoutSet {
  id: string; warmup: boolean; weight_kg: number | null; reps: number | null; rir: number | null;
  seconds: number | null; distance_m: number | null; done: boolean; done_at: string | null;
}
export interface SessionExercise {
  id: string; exercise_id: string; equipment_id: string | null; alternative_ids: string[]; sets_target: number;
  rep_min: number; rep_max: number; rest_s: number; rir_target: number; notes: string; skipped: boolean;
  pain: boolean; bad_form: boolean; sets: WorkoutSet[];
}
export interface ChecklistItem { exercise_id: string; detail: string; done: boolean }
export interface Session {
  id: string; status: "active" | "completed"; name: string; template_id: string | null; program_id: string | null;
  started_at: string; ended_at: string | null; notes: string; warmup: ChecklistItem[]; cooldown: ChecklistItem[];
  exercises: SessionExercise[]; rev: number;
}
export interface Library {
  settings: Settings; muscles: Muscle[]; equipment_types: EquipmentType[]; exercises: Exercise[];
  equipment: Machine[]; templates: Template[]; programs: Program[];
}
