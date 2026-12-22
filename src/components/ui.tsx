import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------------------------------------------------------------------------
// Brand: the incognito agent (hat + glasses)
// ---------------------------------------------------------------------------

/** Incognito agent mark: a fedora over round spy glasses. Uses currentColor. */
export function IncognitoIcon({ className, glint = false }: { className?: string; glint?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" className={className} aria-hidden>
      {/* hat crown with a band notch */}
      <path d="M12.5 21 15 9.2c.4-1.9 2.4-3 4.2-2.3l4.8 1.8 4.8-1.8c1.8-.7 3.8.4 4.2 2.3L35.5 21Z" />
      <path d="M13.6 17.2h20.8l.6 2.8H13Z" fill="#0c0a09" opacity=".45" />
      {/* brim */}
      <rect x="3" y="20.5" width="42" height="4.5" rx="2.25" />
      {/* glasses */}
      <circle cx="15" cy="34.5" r="6.2" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <circle cx="33" cy="34.5" r="6.2" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <path d="M21 33.4c2-1.6 4-1.6 6 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      {glint && (
        <g className="agent-glint" fill="#fff">
          <path d="M12.2 32.8 14.6 30.4l1.2 1.2-2.4 2.4Z" />
          <path d="M30.2 32.8 32.6 30.4l1.2 1.2-2.4 2.4Z" />
        </g>
      )}
    </svg>
  );
}

/** Full-screen-ish loading state: a bobbing incognito agent. */
export function AgentLoader({ label = "Decrypting your dossier" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center" role="status">
      <div className="relative">
        <span className="absolute inset-x-2 -bottom-2 h-2 rounded-[50%] bg-black/60 blur-[3px]" />
        <IncognitoIcon glint className="agent-bob size-16 text-amber-400 drop-shadow-[0_0_18px_rgba(251,191,36,0.25)]" />
      </div>
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-stone-500">
        {label}
        <span className="scan-dots" />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

type Variant = "primary" | "ghost" | "danger" | "subtle" | "success";
type Size = "md" | "lg" | "sm";

const VARIANT_CLASS: Record<Variant, string> = {
  primary: "btn-solid btn-primary",
  success: "btn-solid btn-success",
  ghost: "btn-bracket",
  danger: "btn-bracket btn-danger",
  subtle: "btn-subtle",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button {...props} className={cx("btn", `btn-${size}`, VARIANT_CLASS[variant], className)} />;
}

// ---------------------------------------------------------------------------
// Layout bits
// ---------------------------------------------------------------------------

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("rounded-3xl border border-white/10 bg-stone-900/60 p-5 backdrop-blur-sm", className)}>
      {children}
    </div>
  );
}

/** Section header: ■ LABEL ───────── right */
export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2.5 px-1">
      <span className="size-1.5 shrink-0 bg-amber-400" />
      <h2 className="shrink-0 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-stone-400">{children}</h2>
      <span className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
      {right && <span className="shrink-0 font-mono text-[11px] text-stone-500">{right}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Form fields
// ---------------------------------------------------------------------------

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="flex items-center gap-1.5 px-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-stone-400">
        <span className="text-amber-400/80">{"//"}</span>
        {label}
      </span>
      {children}
      {hint && <span className="block px-0.5 text-xs leading-relaxed text-stone-500">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className="field-shell">
      <input {...props} className={cx("field-input", className)} />
    </span>
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <span className="field-shell">
      <textarea {...props} className={cx("field-input", className)} />
    </span>
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="field-shell">
      <select {...props} className={cx("field-input", className)} />
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-amber-400" fill="currentColor" aria-hidden>
        <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
      </svg>
    </span>
  );
}

/** Control-panel keys: easier to tap than a <select> for 2–4 options. */
export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
}) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button key={String(o.value)} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value} className="seg-key">
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Hardware-style ON/OFF switch. */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="field-shell flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left"
    >
      <span>
        <span className="block text-[15px] text-stone-100">{label}</span>
        {hint && <span className="block text-xs text-stone-500">{hint}</span>}
      </span>
      <span className="switch-track" aria-hidden>
        <span className="label-on">ON</span>
        <span className="label-off">OFF</span>
        <span className="switch-thumb" />
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

export function Stamp({ children, className, tone = "red" }: { children: ReactNode; className?: string; tone?: "red" | "green" }) {
  return (
    <span
      className={cx(
        "inline-block -rotate-3 rounded-md border-2 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em]",
        tone === "red" ? "border-rose-500/70 text-rose-400" : "border-emerald-400/70 text-emerald-300",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="border-l-2 border-rose-400 bg-rose-400/10 px-4 py-3 font-mono text-xs text-rose-200">
      <span className="mr-2 font-bold text-rose-400">ALERT</span>
      {children}
    </p>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  // Solid (not translucent) so overlapping avatars don't bleed into each other.
  const hues = ["bg-amber-900 text-amber-200", "bg-rose-900 text-rose-200", "bg-sky-900 text-sky-200", "bg-emerald-900 text-emerald-200", "bg-violet-900 text-violet-200", "bg-orange-900 text-orange-200"];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className={cx("inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold", hues[h % hues.length], className)}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export { cx };
