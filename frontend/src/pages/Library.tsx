import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { ExerciseDetail } from "../components/ExerciseDetail";
import { ExerciseRow, FavoriteButton, SearchBox, useLib, useNames } from "../components/exercise";
import { MuscleMap } from "../components/MuscleMap";
import { Button, Card, Chip, Empty, Label, PageTitle, Sheet } from "../components/ui";
import { search } from "../lib/logic";
import { change } from "../lib/store";
import type { Exercise } from "../lib/types";

const GROUPS = [["machine", "Machines"], ["cable", "Cables"], ["free_weight", "Free weights"], ["cardio", "Cardio"], ["other", "Other"]];
const PAGE = 40;

export default function Library() {
  const lib = useLib();
  const names = useNames();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Exercise | "new" | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [showMap, setShowMap] = useState(false);
  // Filters live in the URL so they survive navigation and reloads.
  const get = (key: string) => params.get(key) ?? "";
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
    setLimit(PAGE);
  };
  const flip = (key: string, value: string) => set(key, get(key) === value ? "" : value);
  const groups = useMemo(() => new Map(lib.equipment_types.map((e) => [e.id, e.group])), [lib]);
  const patterns = useMemo(() => [...new Set(lib.exercises.map((e) => e.pattern))].sort(), [lib]);

  const list = search(lib, lib.exercises.filter((e) =>
    (!get("muscle") || e.primary.includes(get("muscle")) || e.secondary.includes(get("muscle"))) &&
    (!get("group") || groups.get(e.equipment) === get("group")) &&
    (!get("equipment") || e.equipment === get("equipment")) &&
    (!get("pattern") || e.pattern === get("pattern")) &&
    (!get("split") || e.split === get("split")) &&
    (!get("mechanic") || e.mechanic === get("mechanic")) &&
    (!get("level") || e.difficulty === "beginner") &&
    (!get("fav") || e.favorite) &&
    (get("hidden") ? e.hidden : !e.hidden),
  ), get("q"));
  // With a muscle filter, exercises that mainly train it come first.
  if (get("muscle") && !get("q")) list.sort((a, b) => Number(b.primary.includes(get("muscle"))) - Number(a.primary.includes(get("muscle"))));

  const select = (key: string, label: string, options: [string, string][]) => (
    <select aria-label={label} className="field !w-auto !min-h-9 !py-1 text-xs" value={get(key)} onChange={(e) => set(key, e.target.value)}>
      <option value="">{label}</option>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );

  return (
    <div className="space-y-3">
      <PageTitle title="Exercises"><Button onClick={() => setEditing("new")}><Plus size={18} />New</Button></PageTitle>
      <SearchBox value={get("q")} onChange={(v) => set("q", v)} />
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Chip active={showMap} onClick={() => setShowMap(!showMap)}>Muscle map</Chip>
        {GROUPS.map(([v, t]) => <Chip key={v} active={get("group") === v} onClick={() => flip("group", v)}>{t}</Chip>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {select("muscle", "Muscle", lib.muscles.map((m) => [m.id, m.name]))}
        {select("equipment", "Equipment", lib.equipment_types.map((e) => [e.id, e.name]))}
        {select("pattern", "Movement", patterns.map((p) => [p, p.replace(/_/g, " ")]))}
        {select("split", "Push/pull/legs", [["push", "Push"], ["pull", "Pull"], ["legs", "Legs"], ["core", "Core"], ["full", "Full body"]])}
        {select("mechanic", "Type", [["compound", "Compound"], ["isolation", "Isolation"]])}
        <Chip active={!!get("level")} onClick={() => flip("level", "1")}>Beginner</Chip>
        <Chip active={!!get("fav")} onClick={() => flip("fav", "1")}>Favorites</Chip>
        <Chip active={!!get("hidden")} onClick={() => flip("hidden", "1")}>Hidden</Chip>
      </div>

      {showMap && (
        <Card>
          <p className="mb-2 text-center text-sm text-muted">Front and back. Tap a muscle.</p>
          <MuscleMap primary={get("muscle") ? [get("muscle")] : []} names={names.muscle} onSelect={(m) => flip("muscle", m)} className="mx-auto h-80 w-full" />
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {lib.muscles.map((m) => <Chip key={m.id} active={get("muscle") === m.id} onClick={() => flip("muscle", m.id)}>{m.name}</Chip>)}
          </div>
        </Card>
      )}

      <p className="text-xs text-muted">{list.length} exercises{params.size > 0 && <button type="button" className="ml-2 underline" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}</p>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {list.slice(0, limit).map((e) => <ExerciseRow key={e.id} exercise={e} onClick={() => setOpen(e.id)} action={<FavoriteButton exercise={e} />} />)}
      </div>
      {!list.length && <Empty>No exercise matches these filters.</Empty>}
      {list.length > limit && <Button className="w-full" onClick={() => setLimit(limit + PAGE)}>Show more</Button>}

      {open && !editing && <ExerciseDetail id={open} onClose={() => setOpen(null)} onOpen={setOpen} onEdit={setEditing} />}
      {editing && <ExerciseForm exercise={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ExerciseForm({ exercise, onClose }: { exercise?: Exercise; onClose: () => void }) {
  const lib = useLib();
  const patterns = [...new Set(lib.exercises.map((e) => e.pattern))].sort();
  const [f, setF] = useState(() => {
    if (exercise) { const { id: _i, photos: _p, source: _s, license: _l, source_ref: _r, custom: _c, favorite: _f, hidden: _h, ...body } = exercise; return body; }
    return { name: "", equipment: "machine", category: "strength" as const, pattern: "horizontal_push", split: "push" as const, mechanic: "compound" as const,
      difficulty: "beginner" as const, unilateral: false, tracking: "weight_reps" as const, rep_min: 8, rep_max: 12, description: "", breathing: "",
      aliases: [] as string[], setup: [] as string[], steps: [] as string[], mistakes: [] as string[], safety: [] as string[], alternative_ids: [] as string[],
      primary: ["chest"], secondary: [] as string[], image: "" };
  });
  const patch = (p: object) => setF((x) => ({ ...x, ...p }));
  const choose = (key: "equipment" | "category" | "pattern" | "split" | "mechanic" | "difficulty" | "tracking", label: string, options: string[]) => (
    <Label text={label}><select className="field" value={f[key]} onChange={(e) => patch({ [key]: e.target.value })}>
      {options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
    </select></Label>
  );
  const lines = (key: "steps" | "setup" | "mistakes" | "safety", label: string) => (
    <Label text={`${label} (one per line)`}><textarea rows={3} className="field" value={f[key].join("\n")} onChange={(e) => patch({ [key]: e.target.value.split("\n") })} /></Label>
  );
  const muscles = (key: "primary" | "secondary", label: string) => (
    <div>
      <p className="mb-1 text-xs font-medium text-muted">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {lib.muscles.map((m) => <Chip key={m.id} active={f[key].includes(m.id)} onClick={() => patch({ [key]: f[key].includes(m.id) ? f[key].filter((x) => x !== m.id) : [...f[key], m.id] })}>{m.name}</Chip>)}
      </div>
    </div>
  );
  const save = async () => {
    if (!f.name.trim() || !f.primary.length) return alert("A name and at least one primary muscle are required.");
    const clean = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);
    const body = { ...f, setup: clean(f.setup), steps: clean(f.steps), mistakes: clean(f.mistakes), safety: clean(f.safety), aliases: clean(f.aliases) };
    if (await change(exercise ? `/exercises/${exercise.id}` : "/exercises", exercise ? "PUT" : "POST", body).catch(() => null)) onClose();
  };
  return (
    <Sheet title={exercise ? "Edit exercise" : "New exercise"} onClose={onClose}>
      <div className="space-y-3">
        <Label text="Name"><input className="field" value={f.name} onChange={(e) => patch({ name: e.target.value })} /></Label>
        <Label text="Other names (comma separated)"><input className="field" value={f.aliases.join(",")} onChange={(e) => patch({ aliases: e.target.value.split(",") })} /></Label>
        <div className="grid grid-cols-2 gap-2">
          {choose("equipment", "Equipment", lib.equipment_types.map((e) => e.id))}
          {choose("pattern", "Movement", patterns)}
          {choose("split", "Split", ["push", "pull", "legs", "core", "full"])}
          {choose("mechanic", "Type", ["compound", "isolation"])}
          {choose("tracking", "Tracked as", ["weight_reps", "bodyweight_reps", "assisted", "timed", "cardio"])}
          {choose("category", "Category", ["strength", "cardio", "mobility"])}
          {choose("difficulty", "Difficulty", ["beginner", "intermediate", "advanced"])}
          <Label text="Sides"><select className="field" value={String(f.unilateral)} onChange={(e) => patch({ unilateral: e.target.value === "true" })}><option value="false">Both together</option><option value="true">One at a time</option></select></Label>
        </div>
        {muscles("primary", "Primary muscles")}
        {muscles("secondary", "Secondary muscles")}
        {lines("setup", "Machine setup")}{lines("steps", "Steps")}{lines("mistakes", "Common mistakes")}{lines("safety", "Safety")}
        <Label text="Breathing"><input className="field" value={f.breathing} onChange={(e) => patch({ breathing: e.target.value })} /></Label>
        <Button variant="primary" className="w-full" onClick={save}>Save exercise</Button>
      </div>
    </Sheet>
  );
}
