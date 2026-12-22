/** One small store. Workouts are saved on the device first and synced when the server answers. */
import { useSyncExternalStore } from "react";
import { api, ApiError, SignInExpired } from "./api";
import { idb } from "./idb";
import type { Library, Session } from "./types";

export interface Rest { endAt: number; total: number; left: number | null }

interface State {
  ready: boolean;
  auth: "unknown" | "setup" | "login" | "ok";
  lib: Library | null;
  sessions: Session[];
  dirty: string[];
  deleted: string[];
  conflicts: Record<string, Session | null>;
  problem: string;
  online: boolean;
  expired: boolean; // offline only because the login proxy wants a new sign-in
  rest: Rest | null;
}

let state: State = {
  ready: false, auth: "unknown", lib: null, sessions: [], dirty: [], deleted: [], conflicts: {}, problem: "",
  online: true, expired: false, rest: JSON.parse(localStorage.getItem("gym-rest") ?? "null"),
};
const listeners = new Set<() => void>();
const sent: Record<string, string> = {}; // last payload per session, to recognise our own lost response

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export const useStore = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => state);
export const getState = () => state;
const unreachable = (error: unknown) => ({ online: false, expired: error instanceof SignInExpired });

const storageFailed = () => set({ problem: "This browser could not save on the device. Keep the app open until it shows Synced." });
const saveMeta = () => idb.set("meta", { dirty: state.dirty, deleted: state.deleted, sent }).catch(storageFailed);

export function setRest(rest: Rest | null) {
  localStorage.setItem("gym-rest", JSON.stringify(rest));
  set({ rest });
}

export function saveSession(session: Session) {
  const others = state.sessions.filter((s) => s.id !== session.id);
  set({ sessions: [session, ...others], dirty: [...new Set([...state.dirty, session.id])] });
  idb.putSession(session).catch(storageFailed);
  saveMeta();
  scheduleSync();
}

export function removeSession(id: string) {
  set({
    sessions: state.sessions.filter((s) => s.id !== id),
    dirty: state.dirty.filter((d) => d !== id),
    deleted: [...new Set([...state.deleted, id])],
  });
  idb.deleteSession(id).catch(storageFailed);
  saveMeta();
  scheduleSync();
}

let timer: number | undefined;
function scheduleSync(delay = 800) {
  clearTimeout(timer);
  timer = window.setTimeout(() => void sync(), delay);
}

/** Stable JSON so the same content compares equal whatever the key order. */
const canon = (value: unknown): string =>
  JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v,
  );
const body = ({ rev: _rev, ...rest }: Session) => rest;

async function push(id: string, force = false) {
  const session = state.sessions.find((s) => s.id === id);
  if (!session) return;
  const payload = canon(body(session));
  const previous = sent[id];
  sent[id] = payload;
  await saveMeta();
  let rev: number;
  try {
    rev = (await api<{ rev: number }>(`/sessions/${id}`, "PUT", { base_rev: session.rev, force, session: body(session) })).rev;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 409) {
      const { rev: serverRev, ...server } = error.body.server as Session;
      if (previous && canon(server) === previous) {
        // The server has what we sent earlier; only the answer was lost.
        adoptRev(id, serverRev);
        return push(id);
      }
      set({ conflicts: { ...state.conflicts, [id]: error.body.server } });
      return;
    }
    if (error.status === 410) {
      set({ conflicts: { ...state.conflicts, [id]: null } });
      return;
    }
    throw error;
  }
  const current = adoptRev(id, rev);
  if (current && canon(body(current)) === payload) {
    set({ dirty: state.dirty.filter((d) => d !== id) });
    delete sent[id];
    await saveMeta();
  } else scheduleSync();
}

function adoptRev(id: string, rev: number) {
  const current = state.sessions.find((s) => s.id === id);
  if (!current) return;
  const next = { ...current, rev };
  set({ sessions: state.sessions.map((s) => (s.id === id ? next : s)) });
  idb.putSession(next).catch(storageFailed);
  return next;
}

let syncing: Promise<void> | null = null;
export function sync(): Promise<void> {
  // Cleared in .finally(), which always runs after the assignment, even when there was nothing to do.
  syncing ??= runSync().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function runSync() {
  try {
    for (const id of state.deleted) {
      await api(`/sessions/${id}`, "DELETE");
      set({ deleted: state.deleted.filter((d) => d !== id) });
      await saveMeta();
    }
    let failure = "";
    for (const id of state.dirty) {
      if (id in state.conflicts) continue;
      try {
        await push(id);
      } catch (error) {
        // One rejected workout must not block the others.
        if (error instanceof ApiError && error.status !== 401 && error.status < 500) failure = `Sync problem: ${error.message}`;
        else throw error;
      }
    }
    set({ online: true, expired: false, problem: failure });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) set({ auth: "login" });
    else if (error instanceof ApiError) set({ problem: `Sync problem: ${error.message}` });
    else set(unreachable(error));
  }
}

export async function resolveConflict(id: string, keep: "device" | "server") {
  const server = state.conflicts[id];
  const { [id]: _gone, ...conflicts } = state.conflicts;
  set({ conflicts });
  delete sent[id];
  if (keep === "device") {
    try {
      await push(id, true);
    } catch (error) {
      set(unreachable(error));
    }
  } else if (server) {
    set({ sessions: state.sessions.map((s) => (s.id === id ? server : s)), dirty: state.dirty.filter((d) => d !== id) });
    await idb.putSession(server);
    await saveMeta();
  } else {
    set({ sessions: state.sessions.filter((s) => s.id !== id), dirty: state.dirty.filter((d) => d !== id) });
    await idb.deleteSession(id);
    await saveMeta();
  }
}

/** Fetches library and history. Local unsynced workouts always win over the server copy. */
export async function refresh() {
  await sync();
  if (state.auth === "login") return;
  try {
    const { sessions, ...lib } = await api<Library & { sessions: Session[] }>("/bootstrap");
    // Keep the device copy when it has unsynced changes or is newer than the fetched one.
    const fetched = new Map(sessions.map((s) => [s.id, s]));
    const local = new Map(
      state.sessions.filter((s) => state.dirty.includes(s.id) || s.rev > (fetched.get(s.id)?.rev ?? Infinity)).map((s) => [s.id, s]),
    );
    const merged = [...local.values(), ...sessions.filter((s) => !local.has(s.id) && !state.deleted.includes(s.id))];
    const keep = new Set(merged.map((s) => s.id));
    const gone = state.sessions.filter((s) => !keep.has(s.id));
    // Update memory before any await, so an edit made meanwhile is not overwritten.
    set({ lib, sessions: merged, online: true, expired: false });
    for (const s of gone) await idb.deleteSession(s.id);
    for (const s of merged) if (!local.has(s.id)) await idb.putSession(s);
    await idb.set("lib", lib);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) set({ auth: "login" });
    else if (error instanceof ApiError) set({ problem: error.message });
    else set(unreachable(error));
  }
}

export async function start() {
  try {
    const [lib, sessions, meta] = await Promise.all([idb.get<Library>("lib"), idb.sessions<Session>(), idb.get<any>("meta")]);
    Object.assign(sent, meta?.sent ?? {});
    set({ lib: lib ?? null, sessions, dirty: meta?.dirty ?? [], deleted: meta?.deleted ?? [] });
  } catch {
    storageFailed();
  }
  if (state.lib) set({ ready: true }); // open instantly from the device copy
  await checkAuth();
  set({ ready: true });
  navigator.storage?.persist?.();
  window.addEventListener("online", () => void refresh());
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void sync());
  setInterval(() => (state.dirty.length || state.deleted.length) && void sync(), 15000);
}

export async function checkAuth() {
  try {
    const status = await api<{ configured: boolean; logged_in: boolean }>("/auth/status");
    set({ auth: status.logged_in ? "ok" : status.configured ? "login" : "setup", online: true, expired: false });
    if (status.logged_in) await refresh();
  } catch (error) {
    set({ ...unreachable(error), auth: state.lib ? "ok" : "unknown" });
  }
}

/** After import, restore or reset: the server is the truth, drop the device copy. */
export async function reload() {
  await idb.clear();
  setRest(null);
  set({ sessions: [], dirty: [], deleted: [], conflicts: {}, lib: null });
  await checkAuth();
}

export async function logout() {
  await api("/auth/logout", "POST");
  await reload();
}

/** For plan, library and settings edits, which need the server. */
export async function change(path: string, method: string, data?: unknown) {
  try {
    const result = await api(path, method, data);
    await refresh();
    return result;
  } catch (error) {
    alert(error instanceof ApiError || error instanceof SignInExpired ? error.message : "No connection to the server. This change needs to be online.");
    throw error;
  }
}
