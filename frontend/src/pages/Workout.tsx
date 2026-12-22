import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, ChevronDown, Info, Minus, Plus, SkipForward, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ExerciseDetail, Instructions, setSummary } from "../components/ExerciseDetail";
import { ExercisePicker, Thumb, useLib, useNames } from "../components/exercise";
import { MachineForm } from "./Machines";
import { MuscleMap } from "../components/MuscleMap";
import { RestTimer } from "../components/RestTimer";
import { Button, Card, Chip, cx, NumberInput, Sheet } from "../components/ui";
import { unlockAudio } from "../lib/device";
import {
  buildSession, estimateMinutes, fmtDuration, fromUnit, increment, makeEntry, makeSets, performances, personalRecords,
  suggest, toUnit, uid, volume, workingSets,
} from "../lib/logic";
import { change, getState, removeSession, saveSession, setRest, useStore } from "../lib/store";
import type { ChecklistItem, Session, SessionExercise, WorkoutSet } from "../lib/types";

export function useStartWorkout() {
  const lib = useLib();
  const navigate = useNavigate();
  return (templateId: string | null, programId: string | null) => {
    const { sessions } = getState();
    unlockAudio();
    if (sessions.some((s) => s.status === "active")) {
      alert("You already have a workout in progress. Finish or discard it first.");
    } else {
      const template = lib.templates.find((t) => t.id === templateId) ?? null;
      saveSession(buildSession(lib, sessions, template, programId));
      localStorage.setItem("gym-step", template ? "-1" : "0");
      setRest(null);
    }
    navigate("/workout");
  };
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
  const start = useStartWorkout();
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
  useWakeLock(lib.settings.keep_awake);
  const count = session.exercises.length;
  const current = Math.max(-1, Math.min(step, count));
  const setStep = (n: number) => { localStorage.setItem("gym-step", String(n)); setStepState(n); window.scrollTo(0, 0); };
  const save = (patch: Partial<Session>) => saveSession({ ...session, ...patch });
  const saveEntry = (entry: SessionExercise) => save({ exercises: session.exercises.map((e) => (e.id === entry.id ? entry : e)) });

  const planned = session.exercises.filter((e) => !e.skipped).flatMap((e) => e.sets.filter((s) => !s.warmup));
  const progress = planned.length ? planned.filter((s) => s.done).length / planned.length : 0;

  const finish = () => {
    const open = planned.filter((s) => !s.done).length;
    const any = session.exercises.some((e) => e.sets.some((s) => s.done));
    if (!any) return alert("No completed sets yet. Tick at least one set, or discard the workout.");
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
  const discard = () => {
    if (!confirm("Discard this workout? All its sets will be deleted.")) return;
    removeSession(session.id);
    setRest(null);
  };

  const entry = session.exercises[current];
  return (
    <div className="pb-28">
      <div className="sticky top-0 z-20 -mx-4 border-b border-line bg-bg/95 px-4 pt-2 pb-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="truncate font-semibold">{session.name}</span>
          <span className="flex items-center gap-3 text-muted"><Elapsed since={session.started_at} /><SyncBadge /></span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-card2"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress * 100}%` }} /></div>
        <nav aria-label="Workout steps" className="mt-2 flex gap-1.5 overflow-x-auto">
          <Chip active={current === -1} onClick={() => setStep(-1)}>Warm-up</Chip>
          {session.exercises.map((e, i) => {
            const done = e.sets.filter((s) => !s.warmup).every((s) => s.done);
            return <Chip key={e.id} active={current === i} onClick={() => setStep(i)}>{e.skipped ? "–" : done ? "✓" : i + 1}</Chip>;
          })}
          <Chip active={current === count} onClick={() => setStep(count)}>Finish</Chip>
        </nav>
      </div>

      <div className="mt-4 space-y-3">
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
            <button type="button" onClick={() => setStep(current + 1)} className="flex min-h-14 flex-1 items-center justify-between rounded-xl border border-line bg-card px-4 text-left">
              <span><span className="block text-[11px] text-muted uppercase">Next</span>
                <span className="text-sm font-semibold">{names.exercise.get(session.exercises[current + 1]?.exercise_id)?.name ?? "Cool-down & finish"}</span></span>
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
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{e.name}</div>
                <div className="text-xs text-muted">{item.detail}</div>
              </div>
              {e.category === "cardio" && <Button variant="ghost" aria-label="Choose another machine" onClick={() => setSwap(i)}><ArrowRightLeft size={18} /></Button>}
              <Button variant="ghost" aria-label={`How to: ${e.name}`} onClick={() => setInfo(e.id)}><Info size={18} /></Button>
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

function Adjust({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <Button aria-label={label} className="h-12 flex-1 !px-1 text-base font-semibold" onClick={onClick}>{children}</Button>;
}

function ExerciseStep({ session, entry, onChange, onRemove, onSkip }: {
  session: Session; entry: SessionExercise; onChange: (e: SessionExercise) => void; onRemove: () => void; onSkip: () => void;
}) {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const [sheet, setSheet] = useState<"swap" | "info" | "machine" | "newMachine" | null>(null);
  const [expanded, setExpanded] = useState(false);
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
    if (set.done) return update(set.id, { done: false, done_at: null });
    if (weighted && set.weight_kg == null) return alert("Enter the weight first. Use 0 if there is none.");
    if (!timed && !set.reps) return alert("Enter the repetitions first.");
    update(set.id, { done: true, done_at: new Date().toISOString() });
    if (lib.settings.auto_rest && entry.rest_s && !timed) {
      const ms = (set.warmup ? Math.min(60, entry.rest_s) : entry.rest_s) * 1000;
      setRest({ endAt: Date.now() + ms, total: ms, left: null });
    }
  };
  const bump = (field: "weight_kg" | "reps" | "seconds", delta: number) => {
    if (!next) return;
    if (field === "weight_kg") update(next.id, { weight_kg: fromUnit(Math.max(0, Math.round((toUnit(next.weight_kg ?? 0, unit) + delta) * 100) / 100), unit) });
    else update(next.id, { [field]: Math.max(0, (next[field] ?? 0) + delta) });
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

  return (
    <>
      <Card>
        <div className="flex gap-3">
          <button type="button" onClick={() => setSheet("info")} aria-label="Exercise details"><Thumb exercise={exercise} className="h-24 w-24" /></button>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl leading-tight font-bold">{exercise.name}</h2>
            <p className="text-xs text-muted">{exercise.primary.map((m) => names.muscle.get(m)).join(", ")}</p>
            <p className="mt-1 text-sm font-medium">
              {timed ? `${entry.sets_target} × time` : `${entry.sets_target} × ${entry.rep_min}–${entry.rep_max}`} · {entry.rir_target} reps in reserve
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => setSheet("swap")}><ArrowRightLeft size={16} />Swap</Button>
          <Button onClick={() => setSheet("machine")} className="max-w-full"><span className="truncate">{machine ? machine.name : "Which machine?"}</span><ChevronDown size={16} /></Button>
          <Button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}><Info size={16} />How to</Button>
        </div>
        {machine && (machine.seat || machine.backrest || machine.handle || machine.notes) && (
          <p className="mt-2 rounded-xl bg-card2 p-2 text-sm">
            {[machine.seat && `Seat ${machine.seat}`, machine.backrest && `Backrest ${machine.backrest}`, machine.handle && `Handle ${machine.handle}`, machine.notes].filter(Boolean).join(" · ")}
          </p>
        )}
        {!expanded && exercise.steps[0] && <p className="mt-2 line-clamp-2 text-sm text-muted">{exercise.steps[0]}</p>}
        {expanded && (
          <div className="mt-3 space-y-3">
            <MuscleMap primary={exercise.primary} secondary={exercise.secondary} className="mx-auto h-44 w-full" />
            <Instructions exercise={exercise} />
          </div>
        )}
        {entry.notes && <p className="mt-2 text-sm text-muted">📝 {entry.notes}</p>}
      </Card>

      {suggestion && !dismissed && !started && (
        <Card className="border-accent">
          <p className="text-sm font-semibold">
            {suggestion.action === "increase" ? "Ready to progress" : suggestion.action === "reduce" ? "Consider going lighter" : "Keep the weight"}
            : {toUnit(suggestion.weight_kg, unit)} {unit}
          </p>
          <p className="mt-1 text-sm text-muted">{suggestion.reason}</p>
          <div className="mt-2 flex gap-2">
            {suggestion.action !== "keep" && <Button variant="primary" onClick={() => applyWeight(suggestion.weight_kg)}>Use {toUnit(suggestion.weight_kg, unit)} {unit}</Button>}
            <Button onClick={() => setDismissed(true)}>{suggestion.action === "keep" ? "OK" : "Keep my weight"}</Button>
          </div>
        </Card>
      )}

      <Card className={cx("!p-2", entry.skipped && "opacity-50")}>
        <div className="grid grid-cols-[2rem_1fr_4.5rem_4.5rem_3rem] items-center gap-1.5 px-1 pb-1 text-[11px] font-semibold text-muted uppercase">
          <span>Set</span><span>Previous</span><span className="text-center">{timed ? "Sec" : weighted ? (exercise.tracking === "assisted" ? "Assist" : unit) : ""}</span>
          <span className="text-center">{timed ? "Metres" : "Reps"}</span><span />
        </div>
        {entry.sets.map((set) => {
          const index = entry.sets.filter((s) => s.warmup === set.warmup).indexOf(set);
          const before = set.warmup ? undefined : previous[index];
          const which = `${set.warmup ? "warm-up" : "set"} ${index + 1}`;
          return (
            <div key={set.id} data-testid="set-row" className={cx("grid grid-cols-[2rem_1fr_4.5rem_4.5rem_3rem] items-center gap-1.5 rounded-xl p-1", set.done && "bg-emerald-500/15", set === next && "ring-1 ring-accent")}>
              <span className="text-center text-sm font-bold">{set.warmup ? "W" : index + 1}</span>
              <span className="truncate text-xs text-muted">{before ? setSummary({ ...before }, unit).replace(` ${unit}`, "") : "–"}</span>
              {timed ? <NumberInput label={`Seconds, ${which}`} className="!px-1 text-center" value={set.seconds} onChange={(v) => update(set.id, { seconds: v })} />
                : weighted ? <NumberInput label={`Weight, ${which}`} decimal className="!px-1 text-center text-lg font-bold" value={set.weight_kg == null ? null : toUnit(set.weight_kg, unit)} onChange={(v) => update(set.id, { weight_kg: v == null ? null : fromUnit(v, unit) })} />
                : <span />}
              {timed ? <NumberInput label={`Metres, ${which}`} className="!px-1 text-center" value={set.distance_m} onChange={(v) => update(set.id, { distance_m: v })} />
                : <NumberInput label={`Reps, ${which}`} className="!px-1 text-center text-lg font-bold" value={set.reps} onChange={(v) => update(set.id, { reps: v })} />}
              <button type="button" aria-label={`${set.done ? "Undo" : "Complete"} ${which}`} aria-pressed={set.done} onClick={() => toggle(set)}
                className={cx("flex h-12 w-12 items-center justify-center rounded-xl border", set.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-line bg-card2 text-muted")}>
                <Check size={22} />
              </button>
            </div>
          );
        })}

        {next && !entry.skipped && (
          <div className="mt-2 flex gap-1.5">
            {weighted && <><Adjust label="Less weight" onClick={() => bump("weight_kg", -stepShown)}><Minus size={14} />{stepShown}</Adjust>
              <Adjust label="More weight" onClick={() => bump("weight_kg", stepShown)}><Plus size={14} />{stepShown}</Adjust></>}
            {timed ? <><Adjust label="Less time" onClick={() => bump("seconds", -15)}>−15 s</Adjust><Adjust label="More time" onClick={() => bump("seconds", 15)}>+15 s</Adjust></>
              : <><Adjust label="One rep less" onClick={() => bump("reps", -1)}>−1 rep</Adjust><Adjust label="One rep more" onClick={() => bump("reps", 1)}>+1 rep</Adjust></>}
          </div>
        )}

        {!timed && entry.sets.some((s) => s.done && !s.warmup) && (() => {
          const last = [...entry.sets].reverse().find((s) => s.done && !s.warmup)!;
          return (
            <div className="mt-3 px-1">
              <p className="mb-1 text-xs text-muted">Last set: how many more reps could you have done? (optional)</p>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3, 4].map((r) => <Chip key={r} active={last.rir === r} onClick={() => update(last.id, { rir: last.rir === r ? null : r })}>{r === 4 ? "4+" : r}</Chip>)}
              </div>
            </div>
          );
        })()}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => {
            const last = entry.sets[entry.sets.length - 1];
            const set = last ? { ...last, id: uid(), warmup: false, done: false, done_at: null, rir: null }
              : makeSets(exercise, { sets: 1, rep_min: entry.rep_min, warmup_sets: 0, duration_s: 0 }, previous, step)[0];
            onChange({ ...entry, sets: [...entry.sets, set] });
          }}><Plus size={16} />Set</Button>
          <Button disabled={entry.sets.length <= 1} onClick={() => onChange({ ...entry, sets: entry.sets.slice(0, -1) })}><Minus size={16} />Set</Button>
          {weighted && !started && <Button onClick={() => {
            const top = entry.sets.find((s) => !s.warmup)?.weight_kg;
            const warm: WorkoutSet = { id: uid(), warmup: true, weight_kg: top ? Math.round(top / 2 / step) * step : null, reps: 10, rir: null, seconds: null, distance_m: null, done: false, done_at: null };
            onChange({ ...entry, sets: [warm, ...entry.sets] });
          }}><Plus size={16} />Warm-up set</Button>}
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Chip active={entry.pain} onClick={() => onChange({ ...entry, pain: !entry.pain })}>Something hurt</Chip>
        <Chip active={entry.bad_form} onClick={() => onChange({ ...entry, bad_form: !entry.bad_form })}>Technique was shaky</Chip>
        <Chip active={entry.skipped} onClick={onSkip}><SkipForward size={12} className="inline" /> {entry.skipped ? "Skipped" : "Skip"}</Chip>
        {!started && <Chip onClick={() => confirm("Remove this exercise from today's workout?") && onRemove()}>Remove</Chip>}
      </div>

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
