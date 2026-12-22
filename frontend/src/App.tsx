import { BookOpen, ChartLine, ClipboardList, Dumbbell, History as HistoryIcon, Home as HomeIcon, Settings as SettingsIcon, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router";
import { Button, Card, cx } from "./components/ui";
import { api, ApiError, SignInExpired } from "./lib/api";
import { checkAuth, resolveConflict, useStore } from "./lib/store";
import History from "./pages/History";
import Home from "./pages/Home";
import Library from "./pages/Library";
import Machines from "./pages/Machines";
import Plans from "./pages/Plans";
import Progress from "./pages/Progress";
import Settings from "./pages/Settings";
import Workout from "./pages/Workout";




const NAV = [
  ["/", "Home", HomeIcon], ["/workout", "Workout", Dumbbell], ["/plans", "Plans", ClipboardList], ["/library", "Library", BookOpen], ["/progress", "Progress", ChartLine],
  ["/history", "History", HistoryIcon], ["/machines", "Machines", Wrench], ["/settings", "Settings", SettingsIcon],
] as const;

function Login({ setup }: { setup: boolean }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  return (
    <form className="mx-auto mt-24 max-w-sm space-y-3 p-4" onSubmit={async (e) => {
      e.preventDefault();
      setError("");
      try {
        await api(setup ? "/auth/setup" : "/auth/login", "POST", { password });
        await checkAuth();
      } catch (err) {
        setError(err instanceof ApiError || err instanceof SignInExpired ? err.message : "No connection to the server.");
      }
    }}>
      <h1 className="text-3xl font-bold">Gym OS</h1>
      <p className="text-sm text-muted">{setup ? "Choose a password for your gym log (at least 8 characters)." : "Enter your password."}</p>
      <input type="password" className="field" aria-label="Password" placeholder="Password" autoComplete={setup ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      <button type="submit" className="min-h-12 w-full rounded-xl bg-accent font-semibold text-accent-fg">{setup ? "Create password" : "Sign in"}</button>
    </form>
  );
}

export default function App() {
  const { ready, auth, lib, sessions, conflicts, problem, online, expired } = useStore();
  const location = useLocation();
  const theme = lib?.settings.theme ?? "system";
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  if (!ready) return <p className="p-8 text-center text-muted">Loading…</p>;
  if (auth === "login" || auth === "setup") return <Login setup={auth === "setup"} />;
  if (!lib) return (
    <div className="p-8 text-center">
      <p className="mb-3 text-muted">{problem || "Can't reach the server. Connect once to load your plans."}</p>
      <Button variant="primary" onClick={() => void checkAuth()}>Try again</Button>
    </div>
  );
  const active = sessions.some((s) => s.status === "active");

  return (
    <div className="lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 border-r border-line p-3 lg:block">
        <p className="mb-4 px-3 text-xl font-bold">Gym OS</p>
        <nav aria-label="Main">
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm", isActive ? "bg-card2 font-semibold" : "text-muted")}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-28 lg:pb-8">
        {!online && expired && (
          <div role="status" className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-amber-500/15 p-2 text-xs">
            <p>Your sign-in expired. Workouts are saved on this phone and sync after you sign in.</p>
            <Button className="shrink-0 whitespace-nowrap" onClick={() => window.location.reload()}>Sign in</Button>
          </div>
        )}
        {!online && !expired && <p role="status" className="mb-3 rounded-xl bg-amber-500/15 p-2 text-center text-xs">Offline. Workouts are saved on this phone and sync later. Editing plans needs a connection.</p>}
        {problem && <p role="alert" className="mb-3 rounded-xl bg-red-500/15 p-2 text-center text-xs">{problem}</p>}
        {Object.entries(conflicts).map(([id, server]) => (
          <Card key={id} className="mb-3 border-amber-500">
            <p className="text-sm font-semibold">{server ? "This workout was also changed on another device." : "This workout was deleted on another device."}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => void resolveConflict(id, "device")}>Keep this phone's version</Button>
              <Button onClick={() => void resolveConflict(id, "server")}>{server ? "Use the other version" : "Delete here too"}</Button>
            </div>
          </Card>
        ))}
        {(location.pathname === "/" || location.pathname === "/progress") && (
          <Link to="/settings" aria-label="Settings" className="float-right ml-2 flex h-8 w-11 items-center justify-center text-muted lg:hidden"><SettingsIcon size={22} /></Link>
        )}
        <>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/workout" element={<Workout />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/library" element={<Library />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/history" element={<History />} />
            <Route path="/machines" element={<Machines />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </>
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.slice(0, 5).map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cx("relative flex h-[4.5rem] flex-col items-center justify-center gap-1 text-[11px]", isActive ? "font-semibold text-fg" : "text-muted")}>
            <Icon size={22} />{label}
            {to === "/workout" && active && <span className="absolute top-3 right-1/4 h-2.5 w-2.5 rounded-full bg-accent" />}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
