import { X } from "lucide-react";
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Button({ variant = "secondary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-accent text-accent-fg font-semibold",
    secondary: "bg-card2 text-fg border border-line",
    ghost: "text-muted",
    danger: "bg-card2 text-red-600 dark:text-red-400 border border-line",
  };
  return <button type="button" className={cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm active:scale-[.98]", styles[variant], className)} {...props} />;
}

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <section className={cx("rounded-2xl border border-line bg-card p-4", className)}>{children}</section>
);

export const Chip = ({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) => (
  <button type="button" aria-pressed={active} onClick={onClick}
    className={cx("min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium", active ? "border-accent bg-accent text-accent-fg" : "border-line bg-card2 text-muted")}>
    {children}
  </button>
);

export const Tag = ({ children }: { children: ReactNode }) => (
  <span className="rounded-md bg-card2 px-2 py-0.5 text-[11px] font-medium text-muted capitalize">{children}</span>
);

export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="mb-4 flex min-h-11 items-center justify-between gap-2">
    <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
    <div className="flex gap-2">{children}</div>
  </header>
);

export const Label = ({ text, children }: { text: string; children: ReactNode }) => (
  <label className="block text-xs font-medium text-muted">
    {text}
    <div className="mt-1 text-sm font-normal text-fg">{children}</div>
  </label>
);

/** Bottom sheet on phones, dialog on desktop. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-3xl border border-line bg-bg sm:rounded-3xl">
        <div className="flex items-center justify-between gap-2 border-b border-line p-3 pl-4">
          <h2 className="font-semibold">{title}</h2>
          <Button variant="ghost" aria-label="Close" onClick={onClose}><X size={20} /></Button>
        </div>
        <div className="overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}

/** Numeric input that tolerates a decimal comma and half-typed values. */
export function NumberInput({ value, onChange, decimal, className, label }: {
  value: number | null; onChange: (v: number | null) => void; decimal?: boolean; className?: string; label: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input aria-label={label} className={cx("field tabular-nums", className)} type="text" inputMode={decimal ? "decimal" : "numeric"}
      value={draft ?? (value ?? "")}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const text = e.target.value.replace(",", ".");
        if (!(decimal ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{0,5}$/).test(text)) return;
        setDraft(text);
        onChange(text === "" || text === "." ? null : Number(text));
      }}
      onBlur={() => setDraft(null)} />
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="py-6 text-center text-sm text-muted">{children}</p>;
