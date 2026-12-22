import { Heart, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { recommendable, search, substitutes } from "../lib/logic";
import { change, useStore } from "../lib/store";
import type { Exercise } from "../lib/types";
import { movementFor } from "../lib/movements";
import { ExerciseMotion } from "./ExerciseMotion";
import { bestView, MuscleMap } from "./MuscleMap";
import { Button, Chip, cx, Empty, Sheet, Tag } from "./ui";

export const useLib = () => useStore().lib!;

export function useNames() {
  const lib = useLib();
  return useMemo(() => ({
    exercise: new Map(lib.exercises.map((e) => [e.id, e])),
    muscle: new Map(lib.muscles.map((m) => [m.id, m.name])),
    equipment: new Map(lib.equipment_types.map((e) => [e.id, e.name])),
    machine: new Map(lib.equipment.map((e) => [e.id, e])),
  }), [lib]);
}

export function Thumb({ exercise, className = "h-16 w-16" }: { exercise: Exercise; className?: string }) {
  const drawn = !exercise.image && movementFor(exercise);
  const src = exercise.image || exercise.photos[0];
  if (drawn) return <span className={cx("shrink-0 overflow-hidden rounded-xl bg-card2 p-0.5", className)}><ExerciseMotion exercise={exercise} still ratio={1} className="h-full w-full" /></span>;
  if (src) return <img src={src} alt="" loading="lazy" className={cx("shrink-0 rounded-xl bg-card2 object-cover", className)} />;
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-xl bg-card2 p-1", className)}>
      <MuscleMap primary={exercise.primary} secondary={exercise.secondary} view={bestView(exercise.primary)} className="h-full w-full" />
    </span>
  );
}

export function ExerciseRow({ exercise, onClick, action }: { exercise: Exercise; onClick: () => void; action?: ReactNode }) {
  const names = useNames();
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line bg-card p-2">
      <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Thumb exercise={exercise} />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{exercise.name}</span>
          <span className="mb-1 block truncate text-xs text-muted">
            {exercise.primary.map((m) => names.muscle.get(m)).join(", ")} · {names.equipment.get(exercise.equipment)}
          </span>
          <span className="flex gap-1"><Tag>{exercise.mechanic}</Tag><Tag>{exercise.difficulty}</Tag></span>
        </span>
      </button>
      {action}
    </div>
  );
}

export function FavoriteButton({ exercise }: { exercise: Exercise }) {
  return (
    <Button variant="ghost" aria-label={exercise.favorite ? "Remove favorite" : "Add favorite"} aria-pressed={exercise.favorite}
      onClick={() => void change(`/exercises/${exercise.id}`, "PATCH", { favorite: !exercise.favorite }).catch(() => {})}>
      <Heart size={20} className={exercise.favorite ? "fill-red-500 text-red-500" : ""} />
    </Button>
  );
}

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input type="search" aria-label="Search exercises" placeholder="Search: lat, triceps rope, quads…" className="field !pl-10"
        value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** Choose an exercise. With `replace`, substitutes are grouped by how close they are. */
export function ExercisePicker({ title, onPick, onClose, replace, preferred = [], pattern }: {
  title: string; onPick: (id: string) => void; onClose: () => void; replace?: Exercise; preferred?: string[]; pattern?: string;
}) {
  const lib = useLib();
  const names = useNames();
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(!replace);
  const [machinesOnly, setMachinesOnly] = useState(false);

  const groups = useMemo(() => {
    const only = (list: Exercise[]) => list.filter((e) => !machinesOnly || ["machine", "plate_machine", "cable"].includes(e.equipment));
    if (replace && !query && !all) {
      const sub = substitutes(lib, replace);
      const chosen = [...preferred, ...replace.alternative_ids]
        .map((id) => names.exercise.get(id)).filter((e): e is Exercise => !!e && !e.hidden && e.id !== replace.id);
      const seen = new Set(chosen.map((e) => e.id));
      return [
        ["Your choices for this slot", only(chosen)],
        ["Same movement", only(sub.exact.filter((e) => !seen.has(e.id)))],
        ["Different movement, similar muscles", only(sub.overlapping.filter((e) => !seen.has(e.id))).slice(0, 15)],
      ] as const;
    }
    const pool = lib.exercises.filter((e) => (query || recommendable(e, lib.settings)) && (!pattern || query || e.pattern === pattern));
    const list = search(lib, only(pool), query);
    return [[query ? "Results" : "All exercises", list.slice(0, 60)]] as const;
  }, [lib, replace, query, all, machinesOnly, pattern, preferred, names]);

  return (
    <Sheet title={title} onClose={onClose}>
      <SearchBox value={query} onChange={setQuery} />
      <div className="my-3 flex gap-2">
        <Chip active={machinesOnly} onClick={() => setMachinesOnly(!machinesOnly)}>Machines & cables only</Chip>
        {replace && <Chip active={all} onClick={() => setAll(!all)}>Browse everything</Chip>}
      </div>
      {groups.map(([label, list]) => !!list.length && (
        <div key={label} className="mb-4">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{label}</h3>
          <div className="space-y-2">{list.map((e) => <ExerciseRow key={e.id} exercise={e} onClick={() => onPick(e.id)} />)}</div>
        </div>
      ))}
      {groups.every(([, list]) => !list.length) && <Empty>Nothing matches.</Empty>}
    </Sheet>
  );
}
