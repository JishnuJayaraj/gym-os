import { Trash2 } from "lucide-react";
import { useState } from "react";
import { setSummary } from "../components/ExerciseDetail";
import { useLib, useNames } from "../components/exercise";
import { Button, Card, Empty, NumberInput, PageTitle, Sheet, Tag } from "../components/ui";
import { completed, day, fmtDuration, fromUnit, personalRecords, toUnit, volume } from "../lib/logic";
import { removeSession, saveSession, useStore } from "../lib/store";
import type { Session } from "../lib/types";
import { niceDate } from "./Home";

export default function History() {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  const records = personalRecords(lib, sessions);
  const unit = lib.settings.unit;
  const q = query.toLowerCase();
  const list = completed(sessions).filter((s) =>
    !q || [s.name, s.notes, day(s.started_at), ...s.exercises.map((e) => names.exercise.get(e.exercise_id)?.name)].join(" ").toLowerCase().includes(q));
  const session = sessions.find((s) => s.id === open);

  return (
    <div className="space-y-3">
      <PageTitle title="History" />
      <input type="search" className="field" aria-label="Search history" placeholder="Search by workout, exercise or date" value={query} onChange={(e) => setQuery(e.target.value)} />
      {list.slice(0, limit).map((s) => {
        const prs = records.filter((r) => r.session_id === s.id).length;
        return (
          <button type="button" key={s.id} className="w-full text-left" onClick={() => setOpen(s.id)}>
            <Card>
              <div className="flex justify-between gap-2"><span className="font-semibold">{s.name}</span><span className="shrink-0 text-sm text-muted">{niceDate(day(s.started_at))}</span></div>
              <p className="text-xs text-muted">
                {s.ended_at && `${fmtDuration((Date.parse(s.ended_at) - Date.parse(s.started_at)) / 1000)} · `}
                {s.exercises.length} exercises · {Math.round(toUnit(volume(lib, s), unit)).toLocaleString()} {unit}{prs > 0 && ` · 🏆 ${prs}`}
              </p>
            </Card>
          </button>
        );
      })}
      {!list.length && <Empty>{query ? "Nothing found." : "Finished workouts appear here."}</Empty>}
      {list.length > limit && <Button className="w-full" onClick={() => setLimit(limit + 30)}>Show more</Button>}
      {session && <Detail session={session} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Detail({ session, onClose }: { session: Session; onClose: () => void }) {
  const lib = useLib();
  const names = useNames();
  const [edit, setEdit] = useState<Session | null>(null);
  const s = edit ?? session;
  const unit = lib.settings.unit;
  const setSet = (entry: string, id: string, patch: object) =>
    setEdit({ ...s, exercises: s.exercises.map((e) => (e.id === entry ? { ...e, sets: e.sets.map((x) => (x.id === id ? { ...x, ...patch } : x)) } : e)) });
  const drop = (entry: string, id: string) =>
    setEdit({ ...s, exercises: s.exercises.map((e) => (e.id === entry ? { ...e, sets: e.sets.filter((x) => x.id !== id) } : e)).filter((e) => e.sets.length || e.skipped) });
  return (
    <Sheet title={s.name} onClose={() => (!edit || confirm("Discard your changes?")) && onClose()}>
      <div className="space-y-3">
        {edit ? (
          <input type="date" aria-label="Workout date" className="field" value={day(s.started_at)} onChange={(e) => {
            if (!e.target.value) return;
            const at = new Date(s.started_at);
            const [y, m, d] = e.target.value.split("-").map(Number);
            at.setFullYear(y, m - 1, d);
            const length = s.ended_at ? Date.parse(s.ended_at) - Date.parse(s.started_at) : 0;
            setEdit({ ...s, started_at: at.toISOString(), ended_at: new Date(at.getTime() + length).toISOString() });
          }} />
        ) : <p className="text-sm text-muted">{new Date(s.started_at).toLocaleString()}</p>}
        {s.exercises.map((e) => {
          const exercise = names.exercise.get(e.exercise_id);
          return (
            <Card key={e.id}>
              <p className="font-semibold">{exercise?.name}</p>
              {e.equipment_id && <Tag>{names.machine.get(e.equipment_id)?.name}</Tag>}
              {e.skipped && <Tag>skipped</Tag>}
              {e.sets.map((set, i) => edit ? (
                <div key={set.id} className="mt-2 flex items-center gap-2">
                  <span className="w-6 text-sm">{set.warmup ? "W" : i + 1}</span>
                  {set.seconds != null ? <NumberInput label="Seconds" value={set.seconds} onChange={(v) => setSet(e.id, set.id, { seconds: v })} /> : <>
                    <NumberInput label="Weight" decimal value={set.weight_kg == null ? null : toUnit(set.weight_kg, unit)} onChange={(v) => setSet(e.id, set.id, { weight_kg: v == null ? null : fromUnit(v, unit) })} />
                    <NumberInput label="Reps" value={set.reps} onChange={(v) => setSet(e.id, set.id, { reps: v })} />
                    <NumberInput label="Reps in reserve" value={set.rir} onChange={(v) => setSet(e.id, set.id, { rir: v == null ? null : Math.min(10, v) })} />
                  </>}
                  <Button variant="ghost" aria-label="Delete set" onClick={() => drop(e.id, set.id)}><Trash2 size={16} /></Button>
                </div>
              ) : (
                <p key={set.id} className="text-sm text-muted">{set.warmup ? "Warm-up" : `Set ${i + 1}`}: {setSummary(set, unit)}{set.rir != null && ` · ${set.rir} in reserve`}</p>
              ))}
              {(e.pain || e.bad_form) && <p className="mt-1 text-xs text-muted">{e.pain && "Pain noted. "}{e.bad_form && "Technique was shaky."}</p>}
            </Card>
          );
        })}
        {edit ? <textarea aria-label="Notes" className="field" value={s.notes} onChange={(e) => setEdit({ ...s, notes: e.target.value })} /> : s.notes && <p className="text-sm">📝 {s.notes}</p>}
        {edit
          ? <Button variant="primary" className="w-full" onClick={() => { saveSession(edit); setEdit(null); }}>Save changes</Button>
          : <Button className="w-full" onClick={() => setEdit(session)}>Edit</Button>}
        <Button variant="danger" className="w-full" onClick={() => { if (confirm("Delete this workout permanently?")) { removeSession(session.id); onClose(); } }}><Trash2 size={16} />Delete workout</Button>
      </div>
    </Sheet>
  );
}
