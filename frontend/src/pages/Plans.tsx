import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, Copy, GripVertical, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { ExercisePicker, useLib, useNames } from "../components/exercise";
import { Button, Card, Chip, cx, Label, NumberInput, PageTitle, Sheet, Tag } from "../components/ui";
import { estimateMinutes, substitutes, uid } from "../lib/logic";
import { change } from "../lib/store";
import type { Program, Slot, Template } from "../lib/types";
import { useStartWorkout } from "./Workout";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const KINDS = [["workout", "Workouts"], ["warmup", "Warm-ups"], ["cooldown", "Cool-downs"]] as const;

export default function Plans() {
  const lib = useLib();
  const [start, preview] = useStartWorkout();
  const [kind, setKind] = useState<Template["kind"]>("workout");
  const [editing, setEditing] = useState<Template | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const [archived, setArchived] = useState(false);
  const templates = lib.templates.filter((t) => t.kind === kind && t.archived === archived);
  const name = (id: string) => lib.templates.find((t) => t.id === id)?.name ?? "?";
  const activate = (id: string) => void change("/settings", "PUT", { ...lib.settings, active_program_id: id, next_day_index: null, next_date: null }).catch(() => {});

  return (
    <div className="space-y-3">
      <PageTitle title="Plans" />
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Programs</h2>
        <Button onClick={() => setProgram({ id: "", name: "", description: "", days: [{ weekday: 0, template_id: lib.templates.find((t) => t.kind === "workout")!.id }] })}><Plus size={16} />Program</Button>
      </div>
      {lib.programs.map((p) => {
        const on = p.id === lib.settings.active_program_id;
        return (
          <Card key={p.id} className={on ? "border-accent" : ""}>
            <div className="flex items-start justify-between gap-2">
              <div><h3 className="font-semibold">{p.name}</h3><p className="text-xs text-muted">{p.description}</p></div>
              {on && <Tag>active</Tag>}
            </div>
            <ul className="mt-2 text-sm">{p.days.map((d, i) => <li key={i} className="flex gap-2"><span className="w-24 shrink-0 text-muted">{DAYS[d.weekday]}</span>{name(d.template_id)}</li>)}</ul>
            <div className="mt-3 flex flex-wrap gap-2">
              {!on && <Button variant="primary" onClick={() => activate(p.id)}>Use this</Button>}
              <Button aria-label={`Edit ${p.name}`} onClick={() => setProgram(p)}><Pencil size={16} /></Button>
              <Button aria-label={`Duplicate ${p.name}`} onClick={() => void change("/programs", "POST", { name: `${p.name} (copy)`, description: p.description, days: p.days }).catch(() => {})}><Copy size={16} /></Button>
              <Button variant="danger" aria-label={`Delete ${p.name}`} onClick={() => confirm(`Delete the program "${p.name}"? Its workouts stay.`) && void change(`/programs/${p.id}`, "DELETE").catch(() => {})}><Trash2 size={16} /></Button>
            </div>
          </Card>
        );
      })}

      <div className="flex items-center justify-between pt-3">
        <h2 className="font-bold">Templates</h2>
        <Button onClick={() => setEditing({ id: "", name: "", description: "", kind, archived: false, slots: [] })}><Plus size={16} />New</Button>
      </div>
      <div className="flex gap-2">
        {KINDS.map(([k, t]) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{t}</Chip>)}
        <Chip active={archived} onClick={() => setArchived(!archived)}>Archived</Chip>
      </div>
      {templates.map((t) => (
        <Card key={t.id}>
          <h3 className="font-semibold">{t.name}</h3>
          <p className="text-xs text-muted">{t.slots.length} exercises{kind === "workout" && ` · about ${estimateMinutes(t)} min`} · {t.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {kind === "workout" && <Button variant="primary" onClick={() => start(t.id, null)}><Play size={16} />Start</Button>}
            <Button onClick={() => setEditing(t)}><Pencil size={16} />Edit</Button>
            <Button aria-label={`Duplicate ${t.name}`} onClick={() => { const { id: _id, ...rest } = t; void change("/templates", "POST", { ...rest, name: `${t.name} (copy)` }).catch(() => {}); }}><Copy size={16} /></Button>
            <Button onClick={() => { const { id, ...rest } = t; void change(`/templates/${id}`, "PUT", { ...rest, archived: !t.archived }).catch(() => {}); }}>{t.archived ? "Restore" : "Archive"}</Button>
            <Button variant="danger" aria-label={`Delete ${t.name}`} onClick={() => confirm(`Delete "${t.name}"? History is kept.`) && void change(`/templates/${t.id}`, "DELETE").catch(() => {})}><Trash2 size={16} /></Button>
          </div>
        </Card>
      ))}
      {editing && <TemplateEditor template={editing} onClose={() => setEditing(null)} />}
      {program && <ProgramEditor program={program} onClose={() => setProgram(null)} />}
      {preview}
    </div>
  );
}

function ProgramEditor({ program, onClose }: { program: Program; onClose: () => void }) {
  const lib = useLib();
  const [f, setF] = useState(program);
  const workouts = lib.templates.filter((t) => t.kind === "workout" && (!t.archived || f.days.some((d) => d.template_id === t.id)));
  const day = (i: number, patch: object) => setF({ ...f, days: f.days.map((d, j) => (i === j ? { ...d, ...patch } : d)) });
  const save = async () => {
    if (!f.name.trim() || !f.days.length) return alert("Give the program a name and at least one day.");
    const body = { name: f.name, description: f.description, days: [...f.days].sort((a, b) => a.weekday - b.weekday) };
    if (await change(f.id ? `/programs/${f.id}` : "/programs", f.id ? "PUT" : "POST", body).catch(() => null)) onClose();
  };
  return (
    <Sheet title={f.id ? "Edit program" : "New program"} onClose={onClose}>
      <div className="space-y-3">
        <Label text="Name"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Label>
        <Label text="Description"><input className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Label>
        {f.days.map((d, i) => (
          <div key={i} className="flex gap-2">
            <select aria-label="Weekday" className="field !w-32" value={d.weekday} onChange={(e) => day(i, { weekday: Number(e.target.value) })}>{DAYS.map((n, w) => <option key={n} value={w}>{n}</option>)}</select>
            <select aria-label="Workout" className="field min-w-0" value={d.template_id} onChange={(e) => day(i, { template_id: e.target.value })}>{workouts.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <Button variant="ghost" aria-label="Remove day" onClick={() => setF({ ...f, days: f.days.filter((_, j) => j !== i) })}><Trash2 size={16} /></Button>
          </div>
        ))}
        <Button className="w-full" onClick={() => setF({ ...f, days: [...f.days, { weekday: (f.days.length * 2) % 7, template_id: workouts[0].id }] })}><Plus size={16} />Add day</Button>
        <Button variant="primary" className="w-full" onClick={save}>Save program</Button>
      </div>
    </Sheet>
  );
}

type Keyed = Slot & { key: string };

function TemplateEditor({ template, onClose }: { template: Template; onClose: () => void }) {
  const lib = useLib();
  const names = useNames();
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description);
  const [slots, setSlots] = useState<Keyed[]>(() => template.slots.map((s) => ({ ...s, key: uid() })));
  const [picker, setPicker] = useState<{ mode: "add" } | { mode: "slot"; pattern: string } | { mode: "alt"; key: string } | null>(null);
  const [patterns, setPatterns] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const muscles = [...new Set(slots.flatMap((s) => names.exercise.get(s.exercise_id)?.primary ?? []))];
  const allPatterns = [...new Set(lib.exercises.map((e) => e.pattern))].sort();
  const simple = template.kind !== "workout";

  const patch = (key: string, p: Partial<Slot>) => setSlots((all) => all.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const newSlot = (id: string, alternatives: string[]): Keyed => {
    const e = names.exercise.get(id)!;
    const timed = e.tracking === "timed" || e.tracking === "cardio";
    return { key: uid(), exercise_id: id, alternative_ids: alternatives, sets: simple || e.category !== "strength" ? 1 : 2, rep_min: e.rep_min, rep_max: e.rep_max,
      rest_s: simple || e.category !== "strength" ? 0 : e.mechanic === "compound" ? 120 : 75, rir: 2, warmup_sets: 0,
      duration_s: timed ? (e.tracking === "cardio" ? 360 : 30) : 0, notes: "" };
  };
  const drag = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id)
      setSlots((all) => arrayMove(all, all.findIndex((s) => s.key === active.id), all.findIndex((s) => s.key === over.id)));
  };
  const save = async () => {
    if (!name.trim()) return alert("Give it a name.");
    const body = { name, description, kind: template.kind, archived: template.archived,
      slots: slots.map(({ key: _k, ...s }) => ({ ...s, sets: s.sets || 1, rep_min: s.rep_min || 1, rep_max: Math.max(s.rep_max || 1, s.rep_min || 1) })) };
    if (await change(template.id ? `/templates/${template.id}` : "/templates", template.id ? "PUT" : "POST", body).catch(() => null)) onClose();
  };
  const close = () => confirm("Close without saving?") && onClose();

  if (picker) {
    const target = picker.mode === "alt" ? slots.find((s) => s.key === picker.key)! : null;
    return <ExercisePicker title={picker.mode === "alt" ? "Add alternative" : "Add exercise"} onClose={() => setPicker(null)}
      replace={target ? names.exercise.get(target.exercise_id) : undefined} preferred={[]} pattern={picker.mode === "slot" ? picker.pattern : undefined}
      onPick={(id) => {
        if (target) patch(target.key, { alternative_ids: [...new Set([...target.alternative_ids, id])].filter((x) => x !== target.exercise_id) });
        else {
          const alternatives = picker.mode === "slot" ? substitutes(lib, names.exercise.get(id)!).exact.slice(0, 4).map((e) => e.id) : [];
          setSlots((all) => [...all, newSlot(id, alternatives)]);
        }
        setPicker(null);
      }} />;
  }

  return (
    <Sheet title={template.id ? "Edit template" : "New template"} onClose={close}>
      <div className="space-y-3">
        <Label text="Name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Label>
        <Label text="Description"><input className="field" value={description} onChange={(e) => setDescription(e.target.value)} /></Label>
        {!!muscles.length && <div className="flex flex-wrap gap-1">{muscles.map((m) => <Tag key={m}>{names.muscle.get(m)}</Tag>)}</div>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drag}>
          <SortableContext items={slots.map((s) => s.key)} strategy={verticalListSortingStrategy}>
            {slots.map((slot) => <SlotRow key={slot.key} slot={slot} simple={simple} onPatch={(p) => patch(slot.key, p)}
              onRemove={() => setSlots((all) => all.filter((s) => s.key !== slot.key))} onAlternative={() => setPicker({ mode: "alt", key: slot.key })} />)}
          </SortableContext>
        </DndContext>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => setPicker({ mode: "add" })}><Plus size={16} />Exercise</Button>
          <Button className="flex-1" onClick={() => setPatterns(!patterns)}><Plus size={16} />Movement slot</Button>
        </div>
        {patterns && <div className="flex flex-wrap gap-1.5">{allPatterns.map((p) => <Chip key={p} onClick={() => { setPatterns(false); setPicker({ mode: "slot", pattern: p }); }}>{p.replace(/_/g, " ")}</Chip>)}</div>}
        <Button variant="primary" className="w-full" onClick={save}>Save</Button>
      </div>
    </Sheet>
  );
}

function SlotRow({ slot, simple, onPatch, onRemove, onAlternative }: {
  slot: Keyed; simple: boolean; onPatch: (p: Partial<Slot>) => void; onRemove: () => void; onAlternative: () => void;
}) {
  const names = useNames();
  const [open, setOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slot.key });
  const e = names.exercise.get(slot.exercise_id);
  const number = (key: "sets" | "rep_min" | "rep_max" | "rest_s" | "rir" | "warmup_sets" | "duration_s", label: string) => (
    <Label text={label}><NumberInput label={label} value={slot[key]} onChange={(v) => onPatch({ [key]: v ?? 0 })} /></Label>
  );
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cx("rounded-2xl border border-line bg-card", isDragging && "relative z-10 shadow-xl")}>
      <div className="flex items-center">
        <button type="button" className="min-h-12 cursor-grab touch-none px-2 text-muted" aria-label={`Reorder ${e?.name}`} {...attributes} {...listeners}><GripVertical size={20} /></button>
        <button type="button" className="min-w-0 flex-1 py-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="block truncate text-sm font-semibold">{e?.name}</span>
          <span className="text-xs text-muted">{slot.duration_s ? `${slot.duration_s} s` : `${slot.sets} × ${slot.rep_min}–${slot.rep_max}`} · {e?.pattern.replace(/_/g, " ")}</span>
        </button>
        <ChevronDown size={18} className={cx("mr-1 text-muted", open && "rotate-180")} />
        <Button variant="ghost" aria-label={`Remove ${e?.name}`} onClick={onRemove}><Trash2 size={16} /></Button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-line p-3">
          <div className="grid grid-cols-3 gap-2">
            {!simple && number("sets", "Sets")}{number("rep_min", "Min reps")}{number("rep_max", "Max reps")}
            {!simple && <>{number("rest_s", "Rest (s)")}{number("rir", "Reps in reserve")}{number("warmup_sets", "Warm-up sets")}</>}
            {number("duration_s", "Seconds")}
          </div>
          <Label text="Notes"><input className="field" value={slot.notes} onChange={(ev) => onPatch({ notes: ev.target.value })} /></Label>
          <p className="text-xs font-medium text-muted">Alternatives (tap to remove)</p>
          <div className="flex flex-wrap gap-1.5">
            {slot.alternative_ids.map((id) => <Chip key={id} onClick={() => onPatch({ alternative_ids: slot.alternative_ids.filter((x) => x !== id) })}>{names.exercise.get(id)?.name} ✕</Chip>)}
            <Chip onClick={onAlternative}>+ alternative</Chip>
          </div>
        </div>
      )}
    </div>
  );
}
