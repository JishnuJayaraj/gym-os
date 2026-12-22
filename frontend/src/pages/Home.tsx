import { Flame, Play, Trophy } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { ExerciseDetail } from "../components/ExerciseDetail";
import { Thumb, useLib, useNames } from "../components/exercise";
import { MuscleMap } from "../components/MuscleMap";
import { Button, Card, Chip, Sheet } from "../components/ui";
import { completed, day, estimateMinutes, muscleSets, nextWorkout, personalRecords, toUnit, volume, weekStart, weekStreak } from "../lib/logic";
import { change, useStore } from "../lib/store";
import { discardWorkout, SyncBadge, useStartWorkout } from "./Workout";

export const niceDate = (value: string) =>
  new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export default function Home() {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const [start, preview] = useStartWorkout();
  const [info, setInfo] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const active = sessions.find((s) => s.status === "active");
  const done = completed(sessions);
  const program = lib.programs.find((p) => p.id === lib.settings.active_program_id);
  const next = nextWorkout(program, sessions, lib.settings);
  const template = lib.templates.find((t) => t.id === next?.template_id);
  const week = done.filter((s) => weekStart(s.started_at) === weekStart(new Date()));
  const trained = muscleSets(lib, week);
  const unit = lib.settings.unit;
  const records = personalRecords(lib, sessions).slice(0, 4);
  const favorites = lib.exercises.filter((e) => e.favorite);
  const muscles = template ? [...new Set(template.slots.flatMap((s) => names.exercise.get(s.exercise_id)?.primary ?? []))] : [];
  const weekVolume = Math.round(toUnit(week.reduce((t, s) => t + volume(lib, s), 0), unit));

  return (
    <div className="space-y-3">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gym OS</h1>
        <SyncBadge />
      </header>

      {active ? (
        <Card className="border-accent">
          <p className="text-xs font-semibold text-muted uppercase">In progress</p>
          <h2 className="mb-3 text-xl font-bold">{active.name}</h2>
          <Link to="/workout" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-accent-fg"><Play size={18} />Resume workout</Link>
          <Button variant="ghost" className="mt-1 w-full" onClick={() => discardWorkout(active)}>Discard workout</Button>
        </Card>
      ) : next && template ? (
        <Card className="border-accent">
          <p className="text-xs font-semibold text-muted uppercase">{next.today ? "Today" : `Next · ${niceDate(next.date)}`}</p>
          <h2 className="text-xl font-bold">{template.name}</h2>
          <p className="mt-1 text-sm text-muted">About {estimateMinutes(template)} min · {template.slots.length} exercises</p>
          <p className="text-sm text-muted">{muscles.map((m) => names.muscle.get(m)).join(", ")}</p>
          <div className="mt-3 flex gap-1.5 overflow-hidden" aria-hidden>
            {template.slots.slice(0, 5).map((s, i) => { const e = names.exercise.get(s.exercise_id); return e && <Thumb key={i} exercise={e} className="aspect-square min-w-0 flex-1" />; })}
          </div>
          <Button variant="primary" className="mt-3 h-14 w-full text-base" onClick={() => start(template.id, program!.id)}><Play size={20} />Start workout</Button>
          <div className="mt-2 flex justify-between">
            <span className="self-center text-xs text-muted">{program!.name}</span>
            <Button variant="ghost" className="whitespace-nowrap" onClick={() => setMoving(true)}>Change</Button>
          </div>
        </Card>
      ) : (
        <Card><p className="mb-3 text-sm text-muted">No active program.</p><Link to="/plans" className="text-sm font-semibold text-accent">Choose a plan →</Link></Card>
      )}
      {!active && <Button className="w-full" onClick={() => start(null, null)}>Quick start an empty workout</Button>}

      <div className="grid grid-cols-3 gap-3">
        {([["This week", `${week.length}/${program?.days.length ?? 3}`, "workouts"],
          ["Volume", weekVolume.toLocaleString(), `${unit} this week`],
          ["Streak", weekStreak(sessions), "weeks"]] as const).map(([k, v, sub]) => (
          <Card key={k} className="!p-3 text-center">
            <p className="text-[11px] text-muted uppercase">{k}</p>
            <p className="flex items-center justify-center gap-1 text-2xl font-bold">{k === "Streak" && <Flame size={18} className="text-orange-500" />}{v}</p>
            <p className="text-[11px] text-muted">{sub}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-2 font-bold">Muscles trained this week</h2>
        <MuscleMap primary={[...trained].filter(([, n]) => n >= 4).map(([m]) => m)} secondary={[...trained].filter(([, n]) => n < 4).map(([m]) => m)} names={names.muscle} className="mx-auto h-48 w-full" />
        <p className="mt-1 text-center text-xs text-muted">Red: 4 or more sets · Amber: some work</p>
      </Card>

      {!!records.length && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 font-bold"><Trophy size={18} />Recent records</h2>
          {records.map((r, i) => (
            <p key={i} className="flex justify-between gap-2 py-1 text-sm">
              <span className="truncate">{names.exercise.get(r.exercise_id)?.name}</span>
              <span className="shrink-0 text-muted">{r.kind === "reps" ? `${r.value} reps` : `${r.kind === "e1rm" ? "est. 1RM " : ""}${Math.round(toUnit(r.value, unit) * 10) / 10} ${unit}`}</span>
            </p>
          ))}
        </Card>
      )}

      {!!done.length && (
        <Card>
          <div className="mb-1 flex justify-between"><h2 className="font-bold">Recent workouts</h2><Link to="/history" className="text-sm text-accent">All</Link></div>
          {done.slice(0, 3).map((s) => (
            <p key={s.id} className="flex justify-between gap-2 py-1 text-sm"><span className="truncate">{s.name}</span><span className="shrink-0 text-muted">{niceDate(day(s.started_at))}</span></p>
          ))}
        </Card>
      )}

      {!!favorites.length && (
        <Card>
          <h2 className="mb-2 font-bold">Favorites</h2>
          <div className="flex flex-wrap gap-2">{favorites.map((e) => <Chip key={e.id} onClick={() => setInfo(e.id)}>{e.name}</Chip>)}</div>
        </Card>
      )}
      {info && <ExerciseDetail id={info} onClose={() => setInfo(null)} onOpen={setInfo} />}
      {preview}

      {moving && program && next && (
        <Sheet title="Next session" onClose={() => setMoving(false)}>
          <label className="text-sm font-medium" htmlFor="next-date">Move to date</label>
          <input id="next-date" type="date" className="field mt-1" min={day(new Date())} value={next.date}
            onChange={(e) => void change("/settings", "PUT", { ...lib.settings, next_date: e.target.value || null }).catch(() => {})} />
          <p className="mt-4 mb-2 text-sm font-medium">Which workout comes next</p>
          <div className="space-y-2">
            {program.days.map((d, i) => (
              <Button key={i} className="w-full" variant={i === next.index ? "primary" : "secondary"}
                onClick={() => void change("/settings", "PUT", { ...lib.settings, next_day_index: i }).catch(() => {})}>
                {lib.templates.find((t) => t.id === d.template_id)?.name}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">The program continues in order from the workout you actually do.</p>
        </Sheet>
      )}
    </div>
  );
}
