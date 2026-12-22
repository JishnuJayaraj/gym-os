import { ImagePlus, Pause, Play, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { shrinkImage } from "../lib/device";
import { day, fmtWeight, makeEntry, performances, substitutes, buildSession } from "../lib/logic";
import { change, getState, saveSession, useStore } from "../lib/store";
import type { Exercise } from "../lib/types";
import { FavoriteButton, useLib, useNames } from "./exercise";
import { ExerciseMotion } from "./ExerciseMotion";
import { MuscleMap } from "./MuscleMap";
import { Button, Chip, Sheet, Tag } from "./ui";

export function setSummary(s: { weight_kg: number | null; reps: number | null; seconds: number | null; distance_m: number | null }, unit: "kg" | "lb") {
  if (s.seconds != null) return `${s.seconds >= 120 ? `${Math.round(s.seconds / 60)} min` : `${s.seconds} s`}${s.distance_m ? ` · ${s.distance_m} m` : ""}`;
  return s.weight_kg == null ? `${s.reps ?? "–"} reps` : `${fmtWeight(s.weight_kg, unit)} × ${s.reps ?? "–"}`;
}

function Photos({ exercise }: { exercise: Exercise }) {
  const [frame, setFrame] = useState(0);
  const [speed, setSpeed] = useState(0); // ms per frame, 0 = paused
  useEffect(() => {
    if (!speed) return;
    const id = setInterval(() => setFrame((f) => 1 - f), speed);
    return () => clearInterval(id);
  }, [speed]);
  if (exercise.photos.length < 2) return null;
  return (
    <div className="space-y-2">
      {speed ? (
        <img src={exercise.photos[frame]} alt={`${exercise.name}, ${frame ? "end" : "start"} position`} className="w-full rounded-2xl" />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {exercise.photos.map((src, i) => (
            <figure key={src}>
              <img src={src} alt={`${exercise.name}, ${i ? "end" : "start"} position`} className="w-full rounded-xl" />
              <figcaption className="mt-1 text-center text-xs text-muted">{i ? "End" : "Start"}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Button onClick={() => setSpeed(speed ? 0 : 900)}>{speed ? <Pause size={16} /> : <Play size={16} />}{speed ? "Pause" : "Animate"}</Button>
        {!!speed && <Chip active={speed > 900} onClick={() => setSpeed(speed > 900 ? 900 : 2000)}>Slow motion</Chip>}
      </div>
    </div>
  );
}

const List = ({ title, items, ordered }: { title: string; items: string[]; ordered?: boolean }) => {
  const Tag_ = ordered ? "ol" : "ul";
  return items.length ? (
    <div>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <Tag_ className={`space-y-1 pl-5 text-sm text-muted ${ordered ? "list-decimal" : "list-disc"}`}>
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </Tag_>
    </div>
  ) : null;
};

export function Instructions({ exercise }: { exercise: Exercise }) {
  return (
    <div className="space-y-4">
      <List title="Machine setup" items={exercise.setup} />
      <List title="How to do it" items={exercise.steps} ordered />
      {exercise.breathing && <List title="Breathing" items={[exercise.breathing]} />}
      <List title="Common mistakes" items={exercise.mistakes} />
      <List title="Safety" items={exercise.safety} />
    </div>
  );
}

export function ExerciseDetail({ id, onClose, onOpen, onEdit }: { id: string; onClose: () => void; onOpen?: (id: string) => void; onEdit?: (e: Exercise) => void }) {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const navigate = useNavigate();
  const exercise = names.exercise.get(id);
  if (!exercise) return null;
  const unit = lib.settings.unit;
  const machines = [null, ...lib.equipment.map((m) => m.id)];
  const history = machines.flatMap((m) => performances(sessions, id, m).slice(0, 1).map((p) => ({ machine: m, ...p })));
  const exact = substitutes(lib, exercise).exact.slice(0, 6);

  const add = () => {
    const state = getState();
    const session = state.sessions.find((s) => s.status === "active") ?? buildSession(lib, state.sessions, null, null);
    saveSession({ ...session, exercises: [...session.exercises, makeEntry(lib, state.sessions, id)] });
    onClose();
    navigate("/workout");
  };
  const upload = async (file?: File) => {
    if (!file) return;
    const image = await shrinkImage(file);
    const { id: _i, photos: _p, source: _s, license: _l, source_ref: _r, custom: _c, favorite: _f, hidden: _h, ...body } = exercise;
    await change(`/exercises/${id}`, "PUT", { ...body, image }).catch(() => {});
  };

  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <div className="space-y-5">
        <div className="overflow-hidden rounded-2xl bg-card2"><ExerciseMotion exercise={exercise} className="h-60 w-full" /></div>
        {exercise.image && <img src={exercise.image} alt={exercise.name} className="w-full rounded-2xl" />}
        <Photos exercise={exercise} />
        <MuscleMap primary={exercise.primary} secondary={exercise.secondary} names={names.muscle} className="mx-auto h-44 w-full" />
        <p className="text-center text-xs text-muted">Red: main muscles · Amber: also working. The animation shows the movement; your machine may look different.</p>
        <div className="flex flex-wrap items-center gap-1">
          <Tag>{names.equipment.get(exercise.equipment)}</Tag><Tag>{exercise.pattern.replace(/_/g, " ")}</Tag>
          <Tag>{exercise.mechanic}</Tag><Tag>{exercise.difficulty}</Tag>{exercise.unilateral && <Tag>one side at a time</Tag>}
          <Tag>{exercise.rep_min}–{exercise.rep_max} reps</Tag>
        </div>
        <p className="text-sm">
          <b>Primary:</b> {exercise.primary.map((m) => names.muscle.get(m)).join(", ")}
          {!!exercise.secondary.length && <><br /><b>Secondary:</b> {exercise.secondary.map((m) => names.muscle.get(m)).join(", ")}</>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={add}><Plus size={18} />Add to workout</Button>
          <FavoriteButton exercise={exercise} />
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-card2 px-4 text-sm">
            <ImagePlus size={18} />Photo
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
          </label>
        </div>
        <Instructions exercise={exercise} />
        {!!history.length && (
          <div>
            <h3 className="mb-1 font-semibold">Previous performance</h3>
            {history.map((h) => (
              <p key={h.machine ?? "none"} className="text-sm text-muted">
                {day(h.session.started_at)}{h.machine && ` · ${names.machine.get(h.machine)?.name}`}: {h.sets.map((s) => setSummary(s, unit)).join(", ")}
              </p>
            ))}
          </div>
        )}
        {!!exact.length && (
          <div>
            <h3 className="mb-2 font-semibold">Alternatives (same movement)</h3>
            <div className="flex flex-wrap gap-2">{exact.map((e) => <Chip key={e.id} onClick={() => onOpen?.(e.id)}>{e.name}</Chip>)}</div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {onEdit && <Button onClick={() => onEdit(exercise)}>Edit details</Button>}
          <Button onClick={() => void change(`/exercises/${id}`, "PATCH", { hidden: !exercise.hidden }).catch(() => {})}>
            {exercise.hidden ? "Show in suggestions again" : "My gym doesn't have this"}
          </Button>
          {exercise.image && <Button variant="ghost" onClick={() => {
            const { id: _i, photos: _p, source: _s, license: _l, source_ref: _r, custom: _c, favorite: _f, hidden: _h, ...body } = exercise;
            void change(`/exercises/${id}`, "PUT", { ...body, image: "" }).catch(() => {});
          }}>Remove my photo</Button>}
        </div>
        <p className="text-xs text-muted">Source: {exercise.source}. {exercise.license}{exercise.photos.length > 0 && ". Photos: from the same dataset; copyright not cleared, private use only."}</p>
      </div>
    </Sheet>
  );
}
