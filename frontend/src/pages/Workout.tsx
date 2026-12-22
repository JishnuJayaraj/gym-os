import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, CircleAlert, Dumbbell, Ellipsis, Info, Minus, Play, Plus, SkipForward, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ExerciseDetail, setSummary } from "../components/ExerciseDetail";
import { ExercisePicker, Thumb, useLib, useNames } from "../components/exercise";
import { MachineForm } from "./Machines";
import { ExerciseMotion } from "../components/ExerciseMotion";
import { RestTimer } from "../components/RestTimer";
import { Button, Card, cx, NumberInput, Sheet } from "../components/ui";
import { unlockAudio } from "../lib/device";
import {
  buildSession, estimateMinutes, fmtDuration, fromUnit, increment, makeEntry, makeSets, performances, personalRecords,
  suggest, toUnit, uid, volume, workingSets,
} from "../lib/logic";
import { change, getState, removeSession, saveSession, setRest, useStore } from "../lib/store";
import type { ChecklistItem, Session, SessionExercise, WorkoutSet } from "../lib/types";

/** Opens a preview first, so that no workout starts by accident. Render the returned sheet. */
export function useStartWorkout() {
  const navigate = useNavigate();
  const [preview, setPreview] = useState<{ templateId: string | null; programId: string | null } | null>(null);
  const open = (templateId: string | null, programId: string | null) => {
    if (getState().sessions.some((s) => s.status === "active")) navigate("/workout");
    else setPreview({ templateId, programId });
  };
  return [open, preview && <Preview {...preview} onClose={() => setPreview(null)} />] as const;
}

function Preview({ templateId, programId, onClose }: { templateId: string | null; programId: string | null; onClose: () => void }) {
  const lib = useLib();
  const names = useNames();
  const navigate = useNavigate();
  const template = lib.templates.find((t) => t.id === templateId) ?? null;
  const begin = () => {
    unlockAudio();
    saveSession(buildSession(lib, getState().sessions, template, programId));
    localStorage.setItem("gym-step", template ? "-1" : "0");
    setRest(null);
    onClose();
    navigate("/workout");
  };
  return (
    <Sheet title={template?.name ?? "Empty workout"} onClose={onClose}>
      {template ? (
        <>
          <p className="text-sm text-muted">{template.slots.length} exercises · about {estimateMinutes(template)} min</p>
          <ul className="my-3 divide-y divide-line">
            {template.slots.map((slot, i) => {
              const e = names.exercise.get(slot.exercise_id);
              return e && (
                <li key={i} className="flex items-center gap-3 py-2">
                  <Thumb exercise={e} className="h-14 w-14" />
                  <span className="min-w-0 flex-1 text-sm font-medium">{e.name}</span>
                  <span className="shrink-0 text-xs text-muted">{e.tracking === "timed" || e.tracking === "cardio" ? `${slot.sets} × time` : `${slot.sets} × ${slot.rep_min}–${slot.rep_max}`}</span>
                </li>
              );
            })}
          </ul>
        </>
      ) : <p className="mb-4 text-sm text-muted">Add exercises as you go.</p>}
      <div className="sticky -bottom-4 -mx-4 -mb-4 bg-bg px-4 pt-2 pb-4">
        <Button variant="primary" className="h-14 w-full text-base" onClick={begin}><Play size={20} />Start now</Button>
      </div>
    </Sheet>
  );
}

const hasDoneSets = (session: Session) => session.exercises.some((e) => e.sets.some((s) => s.done));

/** Asks only when completed sets would be lost. Returns whether the workout is gone. */
export function discardWorkout(session: Session): boolean {
  if (hasDoneSets(session) && !confirm("Discard this workout? All its sets will be deleted.")) return false;
  removeSession(session.id);
  setRest(null);
  return true;
}

export default function Workout() {
  const { sessions } = useStore();
  const active = sessions.find((s) => s.status === "active");
  const [finished, setFinished] = useState<Session | null>(null);
  if (finished) return <Summary session={finished} onDone={() => setFinished(null)} />;
  return active ? <Active session={active} onFinish={setFinished} /> : <Chooser />;
}

function Chooser() {
  const lib = useLib();
  const [start, preview] = useStartWorkout();
  const program = lib.programs.find((p) => p.id === lib.settings.active_program_id);
  const mine = program?.days.map((d) => d.template_id) ?? [];
  const templates = lib.templates.filter((t) => t.kind === "workout" && !t.archived)
    .sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Start a workout</h1><SyncBadge /></div>
      <Button variant="primary" className="w-full" onClick={() => start(null, null)}><Plus size={18} />Empty workout</Button>
      {templates.map((t) => (
        <button key={t.id} type="button" onClick={() => start(t.id, mine.includes(t.id) ? program!.id : null)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 text-left">
          <span>
            <span className="block font-semibold">{t.name}</span>
            <span className="text-xs text-muted">{t.slots.length} exercises · about {estimateMinutes(t)} min{mine.includes(t.id) ? " · your program" : ""}</span>
          </span>
          <ChevronRight className="shrink-0 text-muted" />
        </button>
      ))}
      {preview}
    </div>
  );
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  return <span className="tabular-nums">{fmtDuration((now - Date.parse(since)) / 1000)}</span>;
}

function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const acquire = () => {
      if (document.visibilityState === "visible")
        navigator.wakeLock.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {});
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => { gone = true; document.removeEventListener("visibilitychange", acquire); void lock?.release(); };
  }, [enabled]);
}

function Active({ session, onFinish }: { session: Session; onFinish: (s: Session) => void }) {
  const lib = useLib();
  const names = useNames();
  const [step, setStepState] = useState(() => Number(localStorage.getItem("gym-step") ?? 0));
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const navigate = useNavigate();
  useWakeLock(lib.settings.keep_awake);
  const count = session.exercises.length;
  const current = Math.max(-1, Math.min(step, count));
  const setStep = (n: number) => { localStorage.setItem("gym-step", String(n)); setStepState(n); window.scrollTo(0, 0); };
  const save = (patch: Partial<Session>) => saveSession({ ...session, ...patch });
  const saveEntry = (entry: SessionExercise) => save({ exercises: session.exercises.map((e) => (e.id === entry.id ? entry : e)) });

  const planned = session.exercises.filter((e) => !e.skipped).flatMap((e) => e.sets.filter((s) => !s.warmup));

  const finish = () => {
    const open = planned.filter((s) => !s.done).length;
    if (!hasDoneSets(session)) return alert("No completed sets yet. Tick at least one set, or discard the workout.");
    if (open && !confirm(`${open} planned sets are not ticked. They will not be saved. Finish anyway?`)) return;
    const done: Session = {
      ...session, status: "completed", ended_at: new Date().toISOString(),
      exercises: session.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length || e.skipped),
    };
    saveSession(done);
    setRest(null);
    if (session.program_id && (lib.settings.next_day_index != null || lib.settings.next_date))
      void change("/settings", "PUT", { ...lib.settings, next_day_index: null, next_date: null }).catch(() => {});
    onFinish(done);
  };
  const discard = () => { if (discardWorkout(session)) navigate("/"); };

  const entry = session.exercises[current];
  return (
    <div className="pb-28">
      <div className="sticky top-0 z-20 -mx-4 bg-bg/95 px-4 pt-1 pb-1 backdrop-blur">
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="-ml-3 !px-3" aria-label="End workout" onClick={() => (hasDoneSets(session) ? setLeaving(true) : discard())}><X size={22} /></Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{session.name}</p>
            <p className="flex items-center gap-2 text-xs text-muted"><Elapsed since={session.started_at} /><SyncBadge /></p>
          </div>
          {current !== count && <Button className="!min-h-10 shrink-0" onClick={() => setStep(count)}>Finish</Button>}
        </div>
        <nav aria-label="Workout steps" className="flex">
          {[-1, ...session.exercises.keys(), count].map((i) => {
            const e = session.exercises[i];
            const work = e?.sets.filter((s) => !s.warmup) ?? [];
            const share = i === -1 ? Number(current > -1) : !e ? 0 : e.skipped ? 0 : work.filter((s) => s.done).length / (work.length || 1);
            const label = i === -1 ? "Warm-up" : e ? `Exercise ${i + 1}: ${names.exercise.get(e.exercise_id)?.name ?? ""}` : "Cool-down";
            return (
              <button key={i} type="button" aria-label={label} aria-current={current === i ? "step" : undefined} onClick={() => setStep(i)} className="flex h-8 min-w-0 flex-1 items-center px-0.5">
                <span className={cx("block w-full overflow-hidden rounded-full bg-card2 transition-[height]", current === i ? "h-2.5 ring-1 ring-accent" : "h-1.5")}>
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-2 space-y-3">
        {current === -1 && (
          <>
            <Checklist title="Warm-up" items={session.warmup} onChange={(warmup) => save({ warmup })} />
            <Button variant="primary" className="w-full" onClick={() => setStep(0)}>Start exercises<ChevronRight size={18} /></Button>
          </>
        )}
        {entry && <ExerciseStep key={entry.id} session={session} entry={entry} onChange={saveEntry}
          onRemove={() => save({ exercises: session.exercises.filter((e) => e.id !== entry.id) })}
          onSkip={() => { saveEntry({ ...entry, skipped: !entry.skipped }); if (!entry.skipped) setStep(current + 1); }} />}
        {entry && (
          <div className="flex gap-2">
            <Button aria-label="Previous" onClick={() => setStep(current - 1)}><ChevronLeft size={18} /></Button>
            <button type="button" onClick={() => setStep(current + 1)} className={cx("flex min-h-14 min-w-0 flex-1 items-center justify-between rounded-xl border px-4 text-left", entry.skipped || entry.sets.every((s) => s.done) ? "border-accent bg-accent text-accent-fg" : "border-line bg-card")}>
              <span className="min-w-0"><span className="block text-xs opacity-70">Next</span>
                <span className="block truncate text-sm font-semibold">{names.exercise.get(session.exercises[current + 1]?.exercise_id)?.name ?? "Cool-down & finish"}</span></span>
              <ChevronRight size={18} />
            </button>
          </div>
        )}
        {current >= count && (
          <>
            {count === 0 && <p className="text-center text-sm text-muted">Add your first exercise.</p>}
            <Button className="w-full" onClick={() => setAdding(true)}><Plus size={18} />Add exercise</Button>
            <Checklist title="Cool-down" items={session.cooldown} onChange={(cooldown) => save({ cooldown })} />
            <Card>
              <label className="text-sm font-semibold" htmlFor="notes">Workout notes</label>
              <textarea id="notes" rows={2} className="field mt-2" value={session.notes} onChange={(e) => save({ notes: e.target.value })} />
            </Card>
            <Button variant="primary" className="h-14 w-full text-base" onClick={finish}><Check size={20} />Finish & save</Button>
            <Button variant="danger" className="w-full" onClick={discard}><Trash2 size={16} />Discard workout</Button>
          </>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-2xl px-3 lg:bottom-4"><RestTimer /></div>
      {leaving && (
        <Sheet title="End workout?" onClose={() => setLeaving(false)}>
          <div className="space-y-2">
            <Button variant="primary" className="h-14 w-full text-base" onClick={() => { setLeaving(false); finish(); }}><Check size={20} />Finish & save</Button>
            <Button className="h-12 w-full" onClick={() => setLeaving(false)}>Keep going</Button>
            <Button variant="danger" className="h-12 w-full" onClick={discard}><Trash2 size={16} />Discard workout</Button>
          </div>
        </Sheet>
      )}
      {adding && <ExercisePicker title="Add exercise" onClose={() => setAdding(false)} onPick={(id) => {
        save({ exercises: [...session.exercises, makeEntry(lib, sessions_(), id)] });
        setStep(count);
        setAdding(false);
      }} />}
    </div>
  );
}
const sessions_ = () => getState().sessions;

export function SyncBadge() {
  const { dirty, deleted, online } = useStore();
  const pending = dirty.length + deleted.length;
  const [text, color] = !pending ? ["Synced", "bg-emerald-500"] : online ? ["Saving…", "bg-amber-400"] : ["Saved on phone", "bg-amber-500"];
  return <span role="status" className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted"><span className={cx("h-2 w-2 rounded-full", color)} />{text}</span>;
}

function Checklist({ title, items, onChange }: { title: string; items: ChecklistItem[]; onChange: (i: ChecklistItem[]) => void }) {
  const lib = useLib();
  const names = useNames();
  const [swap, setSwap] = useState<number | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  if (!items.length) return null;
  const update = (i: number, patch: Partial<ChecklistItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const cardio = lib.exercises.filter((e) => e.category === "cardio" && !e.hidden);
  return (
    <Card>
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      <ul className="divide-y divide-line">
        {items.map((item, i) => {
          const e = names.exercise.get(item.exercise_id);
          if (!e) return null;
          return (
            <li key={i} className="flex items-center gap-2 py-2">
              <button type="button" role="checkbox" aria-checked={item.done} aria-label={e.name} onClick={() => update(i, { done: !item.done })}
                className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border", item.done ? "border-accent bg-accent text-accent-fg" : "border-line bg-card2")}>
                {item.done && <Check size={20} />}
              </button>
              <button type="button" aria-label={`How to: ${e.name}`} onClick={() => setInfo(e.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <Thumb exercise={e} className="h-14 w-14" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{e.name}</span>
                  <span className="block text-xs text-muted">{item.detail}</span>
                </span>
              </button>
              {e.category === "cardio" && <Button variant="ghost" aria-label="Choose another machine" onClick={() => setSwap(i)}><ArrowRightLeft size={18} /></Button>}
            </li>
          );
        })}
      </ul>
      {swap != null && (
        <Sheet title="Cardio machine" onClose={() => setSwap(null)}>
          <div className="flex flex-wrap gap-2">
            {cardio.map((e) => <Button key={e.id} onClick={() => { update(swap, { exercise_id: e.id }); setSwap(null); }}>{e.name}</Button>)}
          </div>
        </Sheet>
      )}
      {info && <ExerciseDetail id={info} onClose={() => setInfo(null)} />}
    </Card>
  );
}

const STEP_INPUT = "!min-h-10 !border-0 !bg-transparent !p-0 text-center !text-2xl font-bold";

/** A large number with − and + beside it, easy to hit between sets. */
function Stepper({ label, less, more, onStep, children }: { label: string; less: string; more: string; onStep: (direction: 1 | -1) => void; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 items-center rounded-2xl bg-card2 p-1">
      <Button aria-label={less} className="h-14 w-11 shrink-0 !bg-card !px-0" onClick={() => onStep(-1)}><Minus size={20} /></Button>
      <div className="min-w-0 flex-1 text-center">{children}<p className="-mt-1.5 truncate text-xs text-muted">{label}</p></div>
      <Button aria-label={more} className="h-14 w-11 shrink-0 !bg-card !px-0" onClick={() => onStep(1)}><Plus size={20} /></Button>
    </div>
  );
}

function Option({ icon, value, pressed, onClick, children }: { icon: React.ReactNode; value?: string; pressed?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button aria-pressed={pressed} onClick={onClick} className={cx("w-full !justify-start !gap-3 min-h-12", pressed && "!border-accent")}>
      {icon}<span className="flex-1 text-left">{children}</span>
      {pressed ? <Check size={18} /> : value && <span className="max-w-[45%] truncate text-xs text-muted">{value}</span>}
    </Button>
  );
}

function ExerciseStep({ session, entry, onChange, onRemove, onSkip }: {
  session: Session; entry: SessionExercise; onChange: (e: SessionExercise) => void; onRemove: () => void; onSkip: () => void;
}) {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const [sheet, setSheet] = useState<"swap" | "info" | "machine" | "newMachine" | "more" | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const exercise = names.exercise.get(entry.exercise_id);
  if (!exercise) return <Card>This exercise no longer exists.</Card>;

  const unit = lib.settings.unit;
  const timed = exercise.tracking === "timed" || exercise.tracking === "cardio";
  const weighted = !timed && exercise.tracking !== "bodyweight_reps";
  const step = increment(lib, entry.equipment_id);
  const stepShown = toUnit(step, unit);
  const history = performances(sessions, exercise.id, entry.equipment_id, session.id);
  const previous = history[0]?.sets ?? [];
  const suggestion = suggest(history, entry, exercise.tracking, step);
  const machine = entry.equipment_id ? names.machine.get(entry.equipment_id) : undefined;
  const machines = lib.equipment.filter((m) => !m.archived);
  const next = entry.sets.find((s) => !s.done);
  const started = entry.sets.some((s) => s.done);
  const shown = entry.sets.find((s) => s.id === chosen) ?? next;
  const setName = (set: WorkoutSet) => `${set.warmup ? "warm-up" : "set"} ${entry.sets.filter((s) => s.warmup === set.warmup).indexOf(set) + 1}`;

  /** A new weight carries forward to the open sets that had the same old weight. */
  const update = (id: string, patch: Partial<WorkoutSet>) => {
    const at = entry.sets.findIndex((s) => s.id === id);
    const old = entry.sets[at];
    onChange({ ...entry, sets: entry.sets.map((s, i) => {
      if (i === at) return { ...s, ...patch };
      if (i > at && "weight_kg" in patch && !s.done && s.warmup === old.warmup && s.weight_kg === old.weight_kg) return { ...s, weight_kg: patch.weight_kg! };
      return s;
    }) });
  };
  const toggle = (set: WorkoutSet) => {
    unlockAudio();
    setChosen(set.id);
    if (set.done) return update(set.id, { done: false, done_at: null });
    if (weighted && set.weight_kg == null) return alert("Enter the weight first. Use 0 if there is none.");
    if (!timed && !set.reps) return alert("Enter the repetitions first.");
    setChosen(null); // the next open set comes up by itself
    update(set.id, { done: true, done_at: new Date().toISOString() });
    if (lib.settings.auto_rest && entry.rest_s && !timed) {
      const ms = (set.warmup ? Math.min(60, entry.rest_s) : entry.rest_s) * 1000;
      setRest({ endAt: Date.now() + ms, total: ms, left: null });
    }
  };
  const bump = (field: "weight_kg" | "reps" | "seconds", delta: number) => {
    if (!shown) return;
    if (field === "weight_kg") update(shown.id, { weight_kg: fromUnit(Math.max(0, Math.round((toUnit(shown.weight_kg ?? 0, unit) + delta) * 100) / 100), unit) });
    else update(shown.id, { [field]: Math.max(0, (shown[field] ?? 0) + delta) });
  };
  const applyWeight = (kg: number) => {
    onChange({ ...entry, sets: entry.sets.map((s) => (s.done || s.warmup ? s : { ...s, weight_kg: kg, reps: suggestion?.action === "increase" ? entry.rep_min : s.reps })) });
    setDismissed(true);
  };
  /** Switching exercise or machine loads that one's own history. */
  const retarget = (exerciseId: string, equipmentId: string | null) => {
    const target = names.exercise.get(exerciseId)!;
    const prior = performances(sessions, exerciseId, equipmentId, session.id)[0]?.sets ?? [];
    const sameExercise = exerciseId === exercise.id;
    const plan = { sets: entry.sets_target || 2, rep_min: sameExercise ? entry.rep_min : target.rep_min, warmup_sets: entry.sets.filter((s) => s.warmup).length, duration_s: 0 };
    const base: SessionExercise = {
      ...entry, exercise_id: exerciseId, equipment_id: equipmentId,
      rep_min: sameExercise ? entry.rep_min : target.pattern === exercise.pattern ? entry.rep_min : target.rep_min,
      rep_max: sameExercise ? entry.rep_max : target.pattern === exercise.pattern ? entry.rep_max : target.rep_max,
      alternative_ids: sameExercise ? entry.alternative_ids : [...new Set([entry.exercise_id, ...entry.alternative_ids])].filter((x) => x !== exerciseId),
      sets: makeSets(target, plan, prior, increment(lib, equipmentId)),
    };
    // Sets already performed stay on the old entry; the new one is inserted after it.
    if (started) {
      const fresh = { ...base, id: uid() };
      const kept = { ...entry, sets: entry.sets.filter((s) => s.done) };
      saveSession({ ...session, exercises: session.exercises.flatMap((e) => (e.id === entry.id ? [kept, fresh] : [e])) });
    } else onChange(base);
    setDismissed(false);
    setSheet(null);
  };

  const addSet = () => {
    const last = entry.sets[entry.sets.length - 1];
    const set = last ? { ...last, id: uid(), warmup: false, done: false, done_at: null, rir: null }
      : makeSets(exercise, { sets: 1, rep_min: entry.rep_min, warmup_sets: 0, duration_s: 0 }, previous, step)[0];
    onChange({ ...entry, sets: [...entry.sets, set] });
  };
  const addWarmup = () => {
    const top = entry.sets.find((s) => !s.warmup)?.weight_kg;
    const warm: WorkoutSet = { id: uid(), warmup: true, weight_kg: top ? Math.round(top / 2 / step) * step : null, reps: 10, rir: null, seconds: null, distance_m: null, done: false, done_at: null };
    onChange({ ...entry, sets: [warm, ...entry.sets] });
  };
  const before = shown && !shown.warmup ? previous[entry.sets.filter((s) => !s.warmup).indexOf(shown)] : undefined;
  const lastWork = [...entry.sets].reverse().find((s) => s.done && !s.warmup);

  return (
    <>
      <Card className="overflow-hidden !p-0">
        <button type="button" onClick={() => setSheet("info")} aria-label="Exercise details" className="relative block w-full bg-card2">
          {exercise.image ? <img src={exercise.image} alt={exercise.name} className="h-[clamp(8rem,22dvh,15rem)] w-full object-cover" />
            : <ExerciseMotion exercise={exercise} ratio={1.8} className="h-[clamp(8rem,22dvh,15rem)] w-full" />}
          <Info size={18} className="absolute top-3 right-3 text-muted" />
        </button>
        <div className="flex items-start gap-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl leading-tight font-bold">{exercise.name}</h2>
            <p className="mt-0.5 text-sm text-muted">
              {timed ? `${entry.sets_target} × time` : `${entry.sets_target} × ${entry.rep_min}–${entry.rep_max}`}
              {!timed && ` · stop with ${entry.rir_target} reps left`}
            </p>
            {machine && (
              <p className="mt-1 text-sm">
                {[machine.name, machine.seat && `Seat ${machine.seat}`, machine.backrest && `Backrest ${machine.backrest}`, machine.handle && `Handle ${machine.handle}`, machine.notes].filter(Boolean).join(" · ")}
              </p>
            )}
            {entry.notes && <p className="mt-1 text-sm text-muted">📝 {entry.notes}</p>}
          </div>
          <Button variant="ghost" className="-mt-1 -mr-3 !px-3" aria-label="More options" onClick={() => setSheet("more")}><Ellipsis size={22} /></Button>
        </div>
      </Card>

      {suggestion && suggestion.action !== "keep" && !dismissed && !started && (
        <Card className="border-accent !p-3">
          <p className="text-sm">{suggestion.reason}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" onClick={() => applyWeight(suggestion.weight_kg)}>Use {toUnit(suggestion.weight_kg, unit)} {unit}</Button>
            <Button onClick={() => setDismissed(true)}>Keep my weight</Button>
          </div>
        </Card>
      )}

      {entry.skipped ? (
        <Card className="text-center"><p className="mb-3 text-sm text-muted">Skipped today.</p><Button className="w-full" onClick={onSkip}>Do it after all</Button></Card>
      ) : (
        <Card>
          <div className="flex gap-1.5" role="group" aria-label="Sets">
            {entry.sets.map((set) => (
              <button key={set.id} type="button" data-testid="set-row" aria-label={`Show ${setName(set)}`} aria-pressed={set === shown} onClick={() => setChosen(set.id)}
                className={cx("flex h-11 min-w-0 flex-1 items-center justify-center rounded-xl border text-sm font-semibold",
                  set.done ? "border-transparent bg-accent text-accent-fg" : "border-line bg-card2 text-muted", set === shown && "ring-2 ring-accent ring-offset-2 ring-offset-card")}>
                {set.done ? <Check size={18} /> : set.warmup ? "W" : setName(set).slice(4)}
              </button>
            ))}
          </div>

          {shown ? (
            <div className="mt-3 space-y-3">
              <p className="flex justify-between gap-2 text-sm">
                <span className="font-semibold">{shown.warmup ? "Warm-up set" : `Set ${setName(shown).slice(4)} of ${entry.sets.filter((s) => !s.warmup).length}`}</span>
                {before && <span className="truncate text-muted">Last time {setSummary(before, unit)}</span>}
              </p>
              <div className="flex gap-2">
                {weighted && (
                  <Stepper label={exercise.tracking === "assisted" ? `${unit} help` : unit} less="Less weight" more="More weight" onStep={(d) => bump("weight_kg", d * stepShown)}>
                    <NumberInput label={`Weight, ${setName(shown)}`} decimal className={STEP_INPUT} value={shown.weight_kg == null ? null : toUnit(shown.weight_kg, unit)}
                      onChange={(v) => update(shown.id, { weight_kg: v == null ? null : fromUnit(v, unit) })} />
                  </Stepper>
                )}
                {timed ? (
                  <div className="flex-1 space-y-3">
                    <Stepper label="seconds" less="Less time" more="More time" onStep={(d) => bump("seconds", d * 15)}>
                      <NumberInput label={`Seconds, ${setName(shown)}`} className={STEP_INPUT} value={shown.seconds} onChange={(v) => update(shown.id, { seconds: v })} />
                    </Stepper>
                    {exercise.tracking === "cardio" && (
                      <label className="flex items-center justify-between gap-3 text-sm text-muted">Metres (optional)
                        <NumberInput label={`Metres, ${setName(shown)}`} className="!w-28 text-center" value={shown.distance_m} onChange={(v) => update(shown.id, { distance_m: v })} />
                      </label>
                    )}
                  </div>
                ) : (
                  <Stepper label="reps" less="One rep less" more="One rep more" onStep={(d) => bump("reps", d)}>
                    <NumberInput label={`Reps, ${setName(shown)}`} className={STEP_INPUT} value={shown.reps} onChange={(v) => update(shown.id, { reps: v })} />
                  </Stepper>
                )}
              </div>
              <Button variant={shown.done ? "secondary" : "primary"} className="h-15 w-full text-lg" aria-label={`${shown.done ? "Undo" : "Complete"} ${setName(shown)}`} onClick={() => toggle(shown)}>
                {shown.done ? "Undo this set" : <><Check size={24} />Done</>}
              </Button>
            </div>
          ) : (
            <div className="mt-4">
              <p className="text-center font-semibold">All sets done</p>
              {!timed && lastWork && (
                <div className="mt-3">
                  <p className="mb-2 text-center text-sm text-muted">How many more reps could you have done?</p>
                  <div className="flex gap-1.5">
                    {[0, 1, 2, 3, 4].map((r) => (
                      <Button key={r} className="flex-1 !px-0" variant={lastWork.rir === r ? "primary" : "secondary"} aria-pressed={lastWork.rir === r}
                        onClick={() => update(lastWork.id, { rir: lastWork.rir === r ? null : r })}>{r === 4 ? "4+" : r}</Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {sheet === "more" && (
        <Sheet title={exercise.name} onClose={() => setSheet(null)}>
          <div className="space-y-2">
            <Option icon={<ArrowRightLeft size={18} />} onClick={() => setSheet("swap")}>Swap exercise</Option>
            <Option icon={<Dumbbell size={18} />} onClick={() => setSheet("machine")} value={machine?.name}>Which machine?</Option>
            <Option icon={<Plus size={18} />} onClick={addSet} value={`${entry.sets.filter((s) => !s.warmup).length} sets`}>Add a set</Option>
            {entry.sets.length > 1 && !entry.sets[entry.sets.length - 1].done && <Option icon={<Minus size={18} />} onClick={() => onChange({ ...entry, sets: entry.sets.slice(0, -1) })}>Remove last set</Option>}
            {weighted && !started && <Option icon={<Plus size={18} />} onClick={addWarmup} value={`${entry.sets.filter((s) => s.warmup).length} now`}>Add a warm-up set</Option>}
            <Option icon={<CircleAlert size={18} />} pressed={entry.pain} onClick={() => onChange({ ...entry, pain: !entry.pain })}>Something hurt</Option>
            <Option icon={<CircleAlert size={18} />} pressed={entry.bad_form} onClick={() => onChange({ ...entry, bad_form: !entry.bad_form })}>Technique was shaky</Option>
            {!entry.skipped && <Option icon={<SkipForward size={18} />} onClick={() => { setSheet(null); onSkip(); }}>Skip today</Option>}
            {!started && <Option icon={<Trash2 size={18} />} onClick={() => { if (confirm("Remove this exercise from today's workout?")) { setSheet(null); onRemove(); } }}>Remove from workout</Option>}
          </div>
        </Sheet>
      )}
      {sheet === "swap" && <ExercisePicker title="Swap exercise" replace={exercise} preferred={entry.alternative_ids} onClose={() => setSheet(null)}
        onPick={(id) => retarget(id, lastOn(id))} />}
      {sheet === "info" && <ExerciseDetail id={exercise.id} onClose={() => setSheet(null)} />}
      {sheet === "machine" && (
        <Sheet title="Which machine are you on?" onClose={() => setSheet(null)}>
          <p className="mb-3 text-sm text-muted">Each machine keeps its own weight history, so numbers from different machines are never mixed.</p>
          <div className="space-y-2">
            {[null, ...machines.filter((m) => !m.exercise_ids.length || m.exercise_ids.includes(exercise.id) || m.id === entry.equipment_id)].map((m) => (
              <Button key={m?.id ?? "none"} className="w-full !justify-between" variant={(m?.id ?? null) === entry.equipment_id ? "primary" : "secondary"}
                onClick={() => retarget(exercise.id, m?.id ?? null)}>
                <span>{m ? m.name : "Not specified"}</span><span className="text-xs opacity-70">{m?.gym}</span>
              </Button>
            ))}
            <Button className="w-full" onClick={() => setSheet("newMachine")}><Plus size={16} />Add this machine</Button>
          </div>
        </Sheet>
      )}
      {sheet === "newMachine" && <MachineForm exerciseId={exercise.id} onClose={() => setSheet(null)} onSaved={(id) => {
        // Naming the machine you are on keeps the numbers already typed.
        onChange({ ...entry, equipment_id: id });
        setSheet(null);
      }} />}
    </>
  );

  function lastOn(exerciseId: string) {
    const found = sessions.filter((s) => s.id !== session.id && s.status === "completed")
      .sort((a, b) => b.started_at.localeCompare(a.started_at))
      .flatMap((s) => s.exercises).find((e) => e.exercise_id === exerciseId && workingSets(e).length);
    return found?.equipment_id ?? null;
  }
}

function Summary({ session, onDone }: { session: Session; onDone: () => void }) {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const navigate = useNavigate();
  const records = personalRecords(lib, sessions).filter((r) => r.session_id === session.id);
  const sets = session.exercises.reduce((t, e) => t + workingSets(e).length, 0);
  return (
    <div className="space-y-3 text-center">
      <h1 className="pt-6 text-3xl font-bold">Workout saved 💪</h1>
      <Card className="grid grid-cols-3 gap-2">
        {[["Time", fmtDuration((Date.parse(session.ended_at!) - Date.parse(session.started_at)) / 1000)], ["Sets", sets],
          ["Volume", `${Math.round(toUnit(volume(lib, session), lib.settings.unit))} ${lib.settings.unit}`]].map(([k, v]) => (
          <div key={k}><div className="text-xl font-bold">{v}</div><div className="text-xs text-muted">{k}</div></div>
        ))}
      </Card>
      {!!records.length && (
        <Card>
          <h2 className="mb-2 font-bold">New personal records</h2>
          {records.map((r, i) => (
            <p key={i} className="text-sm">🏆 {names.exercise.get(r.exercise_id)?.name}: {r.kind === "reps" ? `${r.value} reps` : `${toUnit(r.value, lib.settings.unit)} ${lib.settings.unit}${r.kind === "e1rm" ? " estimated 1RM" : ""}`}</p>
          ))}
        </Card>
      )}
      <SyncBadge />
      <Button variant="primary" className="w-full" onClick={() => { onDone(); navigate("/"); }}>Done</Button>
    </div>
  );
}
