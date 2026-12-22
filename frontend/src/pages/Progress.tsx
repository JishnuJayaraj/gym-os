import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLib, useNames } from "../components/exercise";
import { Card, Chip, Empty, PageTitle } from "../components/ui";
import { completed, day, e1rm, muscleSets, performances, personalRecords, toUnit, volume, weekStart } from "../lib/logic";
import { useStore } from "../lib/store";

const RANGES = [["1M", 31], ["3M", 92], ["1Y", 366], ["All", 100000]] as const;

function Chart({ title, data, unit, bars, note }: { title: string; data: { label: string; value: number }[]; unit: string; bars?: boolean; note?: string }) {
  const Root = bars ? BarChart : LineChart;
  const short = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <Card>
      <h3 className="text-sm font-bold">{title}</h3>
      {note && <p className="text-xs text-muted">{note}</p>}
      <div className="mt-2 h-44">
        <ResponsiveContainer>
          <Root data={data} margin={{ left: -12, right: 8, top: 4 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="label" tickFormatter={short} tick={{ fontSize: 11, fill: "var(--muted)" }} stroke="var(--line)" minTickGap={20} />
            <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} stroke="var(--line)" width={52} domain={bars ? [0, "auto"] : ["auto", "auto"]} allowDecimals={false} />
            <Tooltip labelFormatter={(l) => short(String(l))} formatter={(v) => [`${v} ${unit}`, title]}
              contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12 }} />
            {bars ? <Bar dataKey="value" fill="var(--accent)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              : <Line dataKey="value" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />}
          </Root>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export default function Progress() {
  const lib = useLib();
  const names = useNames();
  const { sessions } = useStore();
  const [range, setRange] = useState<number>(92);
  const [pick, setPick] = useState("");
  const unit = lib.settings.unit;
  const since = day(new Date(Date.now() - range * 86400000));
  const all = completed(sessions);
  const inRange = all.filter((s) => day(s.started_at) >= since).reverse();

  // One line per exercise AND machine: weights from different machines are not comparable.
  const combos = [...new Set(all.flatMap((s) => s.exercises.filter((e) => e.sets.some((x) => x.done && !x.warmup)).map((e) => `${e.exercise_id}|${e.equipment_id ?? ""}`)))];
  const label = (c: string) => {
    const [ex, machine] = c.split("|");
    return `${names.exercise.get(ex)?.name}${machine ? ` — ${names.machine.get(machine)?.name}` : ""}`;
  };
  const selected = combos.includes(pick) ? pick : combos[0];
  const [exerciseId, machineId] = (selected ?? "|").split("|");
  const exercise = names.exercise.get(exerciseId);
  const history = performances(sessions, exerciseId, machineId || null).filter((p) => day(p.session.started_at) >= since).reverse();
  const point = (f: (sets: (typeof history)[0]["sets"]) => number) => history.map((p) => ({ label: day(p.session.started_at), value: Math.round(f(p.sets) * 10) / 10 }));
  const weighted = exercise?.tracking === "weight_reps" || exercise?.tracking === "assisted";
  const timed = exercise?.tracking === "timed" || exercise?.tracking === "cardio";

  const weeks = new Map<string, { count: number; volume: number }>();
  if (inRange.length) {
    const end = weekStart(new Date());
    for (let d = new Date(`${weekStart(inRange[0].started_at)}T12:00:00`); day(d) <= end; d.setDate(d.getDate() + 7)) weeks.set(day(d), { count: 0, volume: 0 });
    for (const s of inRange) {
      const w = weeks.get(weekStart(s.started_at));
      if (w) { w.count++; w.volume += volume(lib, s); }
    }
  }
  const muscles = [...muscleSets(lib, inRange)].sort((a, b) => b[1] - a[1]);
  const records = personalRecords(lib, sessions).filter((r) => day(r.date) >= since).slice(0, 15);

  if (!all.length) return <div><PageTitle title="Progress" /><Empty>Finish your first workout and your charts appear here.</Empty></div>;
  return (
    <div className="space-y-3">
      <PageTitle title="Progress" />
      <div className="flex gap-2">{RANGES.map(([t, d]) => <Chip key={t} active={range === d} onClick={() => setRange(d)}>{t}</Chip>)}</div>

      <h2 className="pt-2 font-bold">By exercise</h2>
      <select aria-label="Exercise" className="field" value={selected} onChange={(e) => setPick(e.target.value)}>
        {combos.map((c) => <option key={c} value={c}>{label(c)}</option>)}
      </select>
      {!history.length && <Empty>No sessions in this range.</Empty>}
      {!!history.length && weighted && <Chart title={exercise!.tracking === "assisted" ? "Least assistance" : "Top weight"} unit={unit} data={point((s) => toUnit((exercise!.tracking === "assisted" ? Math.min : Math.max)(...s.map((x) => x.weight_kg ?? 0)), unit))} />}
      {!!history.length && !timed && <Chart title="Total reps" unit="reps" data={point((s) => s.reduce((t, x) => t + (x.reps ?? 0), 0))} />}
      {!!history.length && timed && <Chart title="Total time" unit="min" data={point((s) => s.reduce((t, x) => t + (x.seconds ?? 0), 0) / 60)} />}
      {!!history.length && exercise?.tracking === "weight_reps" && (
        <>
          <Chart title="Volume" unit={unit} bars data={point((s) => toUnit(s.reduce((t, x) => t + (x.weight_kg ?? 0) * (x.reps ?? 0), 0), unit))} />
          {history.some((p) => p.sets.some((x) => (x.reps ?? 99) <= 12)) && <Chart title="Estimated 1RM" unit={unit}
            note="An approximation from sets of up to 12 reps. Less reliable on machines and isolation exercises; do not test a true maximum from it."
            data={point((s) => toUnit(Math.max(...s.filter((x) => (x.reps ?? 99) <= 12).map((x) => e1rm(x.weight_kg ?? 0, x.reps!)), 0), unit)).filter((p) => p.value > 0)} />}
        </>
      )}

      <h2 className="pt-2 font-bold">Overall</h2>
      {!!weeks.size && <>
        <Chart title="Workouts per week" unit="" bars data={[...weeks].map(([w, v]) => ({ label: w, value: v.count }))} />
        <Chart title="Weekly volume" unit={unit} bars data={[...weeks].map(([w, v]) => ({ label: w, value: Math.round(toUnit(v.volume, unit)) }))} />
        <p className="text-xs text-muted">Trained in {[...weeks.values()].filter((w) => w.count).length} of {weeks.size} weeks.</p>
      </>}
      <Card>
        <h3 className="mb-2 text-sm font-bold">Sets per muscle</h3>
        {muscles.map(([m, n]) => (
          <div key={m} className="mb-1 flex items-center gap-2 text-xs">
            <span className="w-24 shrink-0">{names.muscle.get(m)}</span>
            <span className="h-3 rounded bg-accent" style={{ width: `${(n / muscles[0][1]) * 60}%` }} />
            <span className="text-muted">{Math.round(n * 10) / 10}</span>
          </div>
        ))}
        <p className="text-xs text-muted">Secondary muscles count half.</p>
      </Card>
      <Card>
        <h3 className="mb-2 text-sm font-bold">Personal records</h3>
        {records.map((r, i) => (
          <p key={i} className="flex justify-between gap-2 py-0.5 text-sm">
            <span className="truncate">{names.exercise.get(r.exercise_id)?.name}</span>
            <span className="shrink-0 text-muted">{r.kind === "reps" ? `${r.value} reps` : `${r.kind === "e1rm" ? "1RM≈ " : ""}${Math.round(toUnit(r.value, unit) * 10) / 10} ${unit}`} · {day(r.date)}</span>
          </p>
        ))}
        {!records.length && <p className="text-sm text-muted">No new records in this range yet.</p>}
      </Card>
    </div>
  );
}
