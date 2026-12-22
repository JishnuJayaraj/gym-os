import { Plus } from "lucide-react";
import { useState } from "react";
import { ExercisePicker, useLib, useNames } from "../components/exercise";
import { Button, Card, Chip, Empty, Label, NumberInput, PageTitle, Sheet } from "../components/ui";
import { shrinkImage } from "../lib/device";
import { fromUnit, toUnit } from "../lib/logic";
import { change } from "../lib/store";
import type { Machine } from "../lib/types";

export function MachineForm({ machine, exerciseId, onClose, onSaved }: {
  machine?: Machine; exerciseId?: string; onClose: () => void; onSaved?: (id: string) => void;
}) {
  const lib = useLib();
  const names = useNames();
  const unit = lib.settings.unit;
  const [form, setForm] = useState<Omit<Machine, "id">>(() => {
    if (machine) { const { id: _id, ...rest } = machine; return rest; }
    return { name: "", gym: lib.equipment[0]?.gym ?? "", exercise_ids: exerciseId ? [exerciseId] : [], seat: "", backrest: "", handle: "", increment_kg: null, pulley_ratio: "", notes: "", photo: "", archived: false };
  });
  const [picking, setPicking] = useState(false);
  const patch = (p: Partial<Machine>) => setForm((f) => ({ ...f, ...p }));
  const text = (key: "name" | "gym" | "seat" | "backrest" | "handle" | "pulley_ratio" | "notes", label: string, placeholder = "") => (
    <Label text={label}><input className="field" placeholder={placeholder} value={form[key]} onChange={(e) => patch({ [key]: e.target.value })} /></Label>
  );
  const save = async () => {
    if (!form.name.trim()) return alert("Give the machine a name.");
    const result = await change(machine ? `/equipment/${machine.id}` : "/equipment", machine ? "PUT" : "POST", form).catch(() => null);
    if (result) { onSaved?.(result.id); if (!onSaved) onClose(); }
  };
  if (picking) return <ExercisePicker title="Used for" onClose={() => setPicking(false)} onPick={(id) => { patch({ exercise_ids: [...new Set([...form.exercise_ids, id])] }); setPicking(false); }} />;
  return (
    <Sheet title={machine ? "Edit machine" : "New machine"} onClose={onClose}>
      <div className="space-y-3">
        {text("name", "Name", "e.g. Technogym chest press, Cable station 1")}
        {text("gym", "Gym")}
        <div className="grid grid-cols-3 gap-2">{text("seat", "Seat")}{text("backrest", "Backrest")}{text("handle", "Handle")}</div>
        <div className="grid grid-cols-2 gap-2">
          <Label text={`Weight step (${unit})`}><NumberInput label="Weight step" decimal value={form.increment_kg == null ? null : toUnit(form.increment_kg, unit)} onChange={(v) => patch({ increment_kg: v ? fromUnit(v, unit) : null })} /></Label>
          {text("pulley_ratio", "Pulley ratio", "e.g. 2:1")}
        </div>
        {text("notes", "Notes")}
        <div>
          <p className="mb-1 text-xs font-medium text-muted">Used for</p>
          <div className="flex flex-wrap gap-2">
            {form.exercise_ids.map((id) => <Chip key={id} onClick={() => patch({ exercise_ids: form.exercise_ids.filter((x) => x !== id) })}>{names.exercise.get(id)?.name ?? id} ✕</Chip>)}
            <Chip onClick={() => setPicking(true)}>+ exercise</Chip>
          </div>
        </div>
        <Label text="Photo"><input type="file" accept="image/*" className="field" onChange={async (e) => e.target.files?.[0] && patch({ photo: await shrinkImage(e.target.files[0]) })} /></Label>
        {form.photo && <img src={form.photo} alt="" className="w-full rounded-xl" />}
        <Button variant="primary" className="w-full" onClick={save}>Save machine</Button>
        {machine && <Button className="w-full" onClick={async () => { await change(`/equipment/${machine.id}`, "PUT", { ...form, archived: !form.archived }).catch(() => null); onClose(); }}>{machine.archived ? "Restore" : "Archive (history is kept)"}</Button>}
      </div>
    </Sheet>
  );
}

export default function Machines() {
  const lib = useLib();
  const names = useNames();
  const [open, setOpen] = useState<Machine | "new" | null>(null);
  return (
    <div className="space-y-3">
      <PageTitle title="My machines"><Button variant="primary" onClick={() => setOpen("new")}><Plus size={18} />New</Button></PageTitle>
      <p className="text-sm text-muted">Two chest presses rarely feel the same. Save each machine with its settings, then pick it during a workout.</p>
      {lib.equipment.map((m) => (
        <button key={m.id} type="button" className="w-full text-left" onClick={() => setOpen(m)}>
          <Card className={m.archived ? "opacity-50" : ""}>
            <div className="flex gap-3">
              {m.photo && <img src={m.photo} alt="" className="h-16 w-16 rounded-xl object-cover" />}
              <div>
                <p className="font-semibold">{m.name}{m.archived && " (archived)"}</p>
                <p className="text-xs text-muted">{[m.gym, m.seat && `Seat ${m.seat}`, m.backrest && `Back ${m.backrest}`].filter(Boolean).join(" · ")}</p>
                <p className="text-xs text-muted">{m.exercise_ids.map((id) => names.exercise.get(id)?.name).join(", ")}</p>
              </div>
            </div>
          </Card>
        </button>
      ))}
      {!lib.equipment.length && <Empty>No machines saved yet.</Empty>}
      {open && <MachineForm machine={open === "new" ? undefined : open} onClose={() => setOpen(null)} />}
    </div>
  );
}
