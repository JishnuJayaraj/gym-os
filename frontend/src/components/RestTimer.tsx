import { Pause, Play, SkipForward } from "lucide-react";
import { useEffect, useState } from "react";
import { beep } from "../lib/device";
import { fmtDuration } from "../lib/logic";
import { setRest, useStore } from "../lib/store";
import { Button } from "./ui";

/** Time comes from the stored end timestamp, so it survives reloads and app switches. */
export function RestTimer() {
  const { rest, lib } = useStore();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!rest || rest.left != null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [rest]);

  const left = rest ? (rest.left ?? rest.endAt - now) : 0;
  const over = !!rest && rest.left == null && left <= 0;
  useEffect(() => {
    if (!over || !rest) return;
    // Stay silent if the rest ran out long ago (app was closed).
    if (Date.now() - rest.endAt < 5000) {
      if (lib?.settings.sound) beep();
      if (lib?.settings.vibrate) navigator.vibrate?.([200, 100, 200]);
    }
    setRest(null);
  }, [over]); // eslint-disable-line

  if (!rest || over) return null;
  const add = (s: number) =>
    setRest({ ...rest, total: rest.total + s * 1000, endAt: rest.endAt + s * 1000, left: rest.left == null ? null : rest.left + s * 1000 });
  return (
    <div role="timer" className="overflow-hidden rounded-2xl border border-accent bg-card shadow-xl">
      <div className="h-1 bg-accent transition-[width] duration-300" style={{ width: `${Math.min(100, (left / rest.total) * 100)}%` }} />
      <div className="flex items-center gap-1 p-2">
        <div className="flex-1 pl-2">
          <div className="text-[11px] font-medium text-muted uppercase">Rest</div>
          <div className="text-3xl leading-none font-bold tabular-nums">{fmtDuration(left / 1000)}</div>
        </div>
        <Button onClick={() => add(15)}>+15</Button>
        <Button onClick={() => add(30)}>+30</Button>
        <Button aria-label={rest.left == null ? "Pause" : "Resume"}
          onClick={() => setRest(rest.left == null ? { ...rest, left } : { ...rest, left: null, endAt: Date.now() + rest.left })}>
          {rest.left == null ? <Pause size={18} /> : <Play size={18} />}
        </Button>
        <Button aria-label="Skip rest" onClick={() => setRest(null)}><SkipForward size={18} /></Button>
      </div>
    </div>
  );
}
