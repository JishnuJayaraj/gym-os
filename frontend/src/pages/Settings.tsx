import { useState } from "react";
import { Link } from "react-router";
import { useLib } from "../components/exercise";
import { Button, Card, Label, PageTitle } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { change, getState, logout, reload, sync } from "../lib/store";
import type { Settings as S } from "../lib/types";

export default function Settings() {
  const lib = useLib();
  const s = lib.settings;
  const [passwords, setPasswords] = useState({ current: "", new: "" });
  const [before, setBefore] = useState("");
  const [busy, setBusy] = useState(false);
  const save = (patch: Partial<S>) => void change("/settings", "PUT", { ...s, ...patch }).catch(() => {});

  /** Data operations need the device to be fully synced first. */
  const dataAction = async (message: string, action: () => Promise<unknown>, after = reload) => {
    if (!confirm(message)) return;
    setBusy(true);
    try {
      await sync();
      if (getState().dirty.length || getState().deleted.length) throw new Error("Some workouts are not synced yet. Try again when the badge says Synced.");
      await action();
      await after();
      alert("Done.");
    } catch (error) {
      alert(error instanceof ApiError || error instanceof Error ? error.message : "It did not work.");
    } finally {
      setBusy(false);
    }
  };
  const toggle = (key: "sound" | "vibrate" | "keep_awake" | "auto_rest" | "show_free_weights", text: string) => (
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
      {text}<input type="checkbox" className="h-6 w-6 accent-[var(--accent)]" checked={s[key]} onChange={(e) => save({ [key]: e.target.checked })} />
    </label>
  );
  const pick = (label: string, value: string, options: [string, string][], onChange: (v: string) => void) => (
    <Label text={label}><select className="field" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Label>
  );
  const routines = (kind: string): [string, string][] => [["", "None"], ...lib.templates.filter((t) => t.kind === kind).map((t) => [t.id, t.name] as [string, string])];
  const download = "flex min-h-11 items-center justify-center rounded-xl border border-line bg-card2 text-sm";

  return (
    <div className="space-y-3">
      <PageTitle title="Settings" />
      <Link to="/machines" className="block rounded-2xl border border-line bg-card p-4 font-semibold">My machines →</Link>
      <Link to="/history" className="block rounded-2xl border border-line bg-card p-4 font-semibold lg:hidden">Workout history →</Link>
      <Card className="space-y-2">
        {pick("Weight unit", s.unit, [["kg", "Kilograms"], ["lb", "Pounds"]], (v) => save({ unit: v as S["unit"] }))}
        {pick("Theme", s.theme, [["system", "System"], ["dark", "Dark"], ["light", "Light"]], (v) => save({ theme: v as S["theme"] }))}
        <div>
          <p className="mb-1 text-xs font-medium text-muted">Default weight step in kg (machines can override){s.unit === "lb" && ". In pounds the step is 5 lb."}</p>
          <div className="flex gap-2">{[1, 1.25, 2.5, 5].map((v) => <Button key={v} variant={s.default_increment_kg === v ? "primary" : "secondary"} disabled={s.unit === "lb"} onClick={() => save({ default_increment_kg: v })}>{v}</Button>)}</div>
        </div>
        {toggle("auto_rest", "Start rest timer after each set")}
        {toggle("sound", "Sound when rest ends")}
        {toggle("vibrate", "Vibrate when rest ends")}
        {toggle("keep_awake", "Keep screen on during workouts")}
        {toggle("show_free_weights", "Suggest free-weight exercises")}
        {pick("Warm-up routine", s.warmup_template_id ?? "", routines("warmup"), (v) => save({ warmup_template_id: v || null }))}
        {pick("Cool-down routine", s.cooldown_template_id ?? "", routines("cooldown"), (v) => save({ cooldown_template_id: v || null }))}
      </Card>

      <Card className="space-y-2">
        <h2 className="font-bold">Your data</h2>
        <p className="text-xs text-muted">Nothing is deleted automatically.</p>
        <a className={download} href="/api/data/history.csv" download>Export history (CSV)</a>
        <a className={download} href="/api/data/export.json" download>Export everything (JSON)</a>
        <a className={download} href="/api/data/backup.sqlite3" download>Download database backup</a>
        <Label text="Import a JSON export (replaces all data)">
          <input type="file" accept=".json,application/json" className="field" disabled={busy} onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void dataAction("Replace ALL current data with this file?", async () => api("/data/import", "POST", JSON.parse(await file.text())));
          }} />
        </Label>
        <Label text="Restore a database backup (replaces all data, signs you out)">
          <input type="file" accept=".sqlite3,.db" className="field" disabled={busy} onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const form = new FormData();
            form.append("file", file);
            void dataAction("Replace ALL current data with this backup?", () => api("/data/restore", "POST", form));
          }} />
        </Label>
        <Label text="Delete workouts older than">
          <div className="flex gap-2">
            <input type="date" className="field" value={before} onChange={(e) => setBefore(e.target.value)} />
            <Button variant="danger" disabled={!before || busy} onClick={() => void dataAction(`Permanently delete all workouts before ${before}?`, () => api(`/sessions?before=${before}`, "DELETE"))}>Delete</Button>
          </div>
        </Label>
        <Button variant="danger" className="w-full" disabled={busy} onClick={() => {
          if (prompt("This deletes all workouts, plans and machines. Type RESET to confirm.") === "RESET")
            void dataAction("Last check: really reset the app?", () => api("/data/reset", "POST", { confirm: "RESET" }));
        }}>Reset application</Button>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-bold">Account</h2>
        <input type="password" autoComplete="current-password" aria-label="Current password" placeholder="Current password" className="field" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
        <input type="password" autoComplete="new-password" aria-label="New password" placeholder="New password (8+ characters)" className="field" value={passwords.new} onChange={(e) => setPasswords({ ...passwords, new: e.target.value })} />
        <Button className="w-full" onClick={async () => {
          try { await api("/auth/password", "POST", passwords); setPasswords({ current: "", new: "" }); alert("Password changed."); }
          catch (e) { alert(e instanceof ApiError ? e.message : "No connection."); }
        }}>Change password</Button>
        <Button className="w-full" onClick={() => {
          const pending = getState().dirty.length;
          if (confirm(pending ? "Unsynced workouts on this phone will be LOST. Sign out anyway?" : "Sign out?")) void logout().catch(() => alert("No connection."));
        }}>Sign out</Button>
      </Card>
    </div>
  );
}
