/** Stylised anatomy drawn for this app. Left-half shapes are mirrored to the right. */
type Shape = [muscle: string, path: string];

const FRONT: Shape[] = [
  ["traps", "M88 58 L99 52 L99 68 L78 70 Z"],
  ["front_delts", "M76 72 Q64 74 62 92 L72 96 Q76 82 87 74 Z"],
  ["side_delts", "M74 71 Q56 72 54 96 L61 99 Q62 80 76 73 Z"],
  ["chest", "M99 74 L86 75 Q74 83 73 98 Q84 112 99 106 Z"],
  ["biceps", "M55 100 L71 97 Q73 120 63 138 L52 134 Q49 116 55 100 Z"],
  ["forearms", "M51 140 L63 143 Q60 168 50 192 L41 189 Q42 160 51 140 Z"],
  ["abs", "M99 110 L85 112 L86 166 Q92 180 99 182 Z"],
  ["obliques", "M82 111 L73 103 Q78 135 76 162 L84 176 Q83 140 82 111 Z"],
  ["abductors", "M75 166 L82 180 L75 214 Q69 190 75 166 Z"],
  ["quads", "M76 214 L84 182 L94 195 Q94 240 88 268 L76 266 Q70 240 76 214 Z"],
  ["adductors", "M86 180 L99 192 L97 230 L95 236 Q93 204 86 180 Z"],
  ["calves", "M75 290 Q70 320 79 355 L84 355 L82 292 Z M87 292 L89 340 Q96 315 92 292 Z"],
];
const BACK: Shape[] = [
  ["traps", "M99 50 L88 60 L76 72 L90 82 L99 112 Z"],
  ["rear_delts", "M75 73 Q60 74 56 96 L69 98 Q74 84 86 80 Z"],
  ["side_delts", "M72 71 Q55 72 53 95 L56 96 Q60 76 72 72 Z"],
  ["upper_back", "M97 114 L88 84 L77 86 Q72 96 74 104 Z"],
  ["lats", "M73 102 L97 118 L96 146 L84 158 Q74 134 73 102 Z"],
  ["triceps", "M55 99 L70 100 Q70 122 63 138 L52 135 Q49 116 55 99 Z"],
  ["forearms", "M51 140 L63 143 Q60 168 50 192 L41 189 Q42 160 51 140 Z"],
  ["lower_back", "M99 130 L99 172 L85 168 L87 158 Z"],
  ["obliques", "M82 160 L74 144 L76 168 L82 170 Z"],
  ["abductors", "M82 172 L74 168 Q70 182 73 196 Z"],
  ["glutes", "M99 175 L83 174 Q71 190 76 212 Q88 222 99 212 Z"],
  ["hamstrings", "M76 218 Q88 226 97 217 L93 266 L86 270 L76 266 Q72 240 76 218 Z"],
  ["adductors", "M99 216 L95 244 L94 226 Z"],
  ["calves", "M77 282 Q68 305 78 328 L86 322 L90 330 Q98 305 90 282 Q84 276 77 282 Z"],
];
const BODY = "M99 14 C86 14 85 40 92 48 L91 58 L72 68 C54 70 52 86 52 100 L48 136 L40 188 L36 206 L46 212 L52 192 L64 148 L73 112 L76 150 L74 172 C68 200 70 240 76 268 L74 290 C70 320 76 345 79 368 L70 380 L88 380 L87 355 C94 330 94 310 92 290 L92 270 L97 225 L99 205 Z";

interface Props {
  primary?: string[]; secondary?: string[]; view?: "front" | "back" | "both";
  onSelect?: (muscle: string) => void; names?: Map<string, string>; className?: string;
}

export function bestView(primary: string[]): "front" | "back" {
  const back = ["lats", "upper_back", "traps", "rear_delts", "triceps", "lower_back", "glutes", "hamstrings"];
  return primary.length && back.includes(primary[0]) ? "back" : "front";
}

function Figure({ shapes, offset, label, primary = [], secondary = [], onSelect, names }: Props & { shapes: Shape[]; offset: number; label: string }) {
  const half = (
    <>
      <path d={BODY} fill="var(--card2)" stroke="var(--line)" />
      {shapes.map(([muscle, d], i) => (
        <path key={i} d={d} stroke="var(--card)" strokeWidth={1}
          fill={primary.includes(muscle) ? "var(--primary)" : secondary.includes(muscle) ? "var(--secondary)" : "var(--muscle)"}
          className={onSelect ? "cursor-pointer hover:opacity-70" : undefined}
          onClick={onSelect && (() => onSelect(muscle))}>
          <title>{names?.get(muscle) ?? muscle.replace("_", " ")}</title>
        </path>
      ))}
    </>
  );
  return (
    <g transform={`translate(${offset} 0)`} aria-label={label}>
      {half}
      <g transform="translate(198 0) scale(-1 1)">{half}</g>
    </g>
  );
}

export function MuscleMap({ view = "both", className, ...props }: Props) {
  const width = view === "both" ? 380 : 180;
  return (
    <svg viewBox={`${view === "both" ? 4 : 9} 8 ${width} 378`} className={className} role="img"
      aria-label={`Muscle diagram. Primary: ${(props.primary ?? []).join(", ") || "none"}`}>
      {view !== "back" && <Figure shapes={FRONT} offset={0} label="Front" {...props} />}
      {view !== "front" && <Figure shapes={BACK} offset={view === "both" ? 190 : 0} label="Back" {...props} />}
    </svg>
  );
}
