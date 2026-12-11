import type { ReactNode } from "react"

export function OptionButton({
  selected,
  onClick,
  title,
  detail,
  badge,
  children,
}: {
  selected: boolean
  onClick: () => void
  title: string
  detail?: string
  badge?: string
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex w-full min-h-14 items-start gap-3 rounded-2xl border px-4 py-3 text-left ${
        selected ? "border-copper bg-white shadow-[0_8px_24px_rgba(196,98,45,0.12)]" : "border-line bg-card"
      }`}
    >
      <span
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-sm ${
          selected ? "border-copper bg-copper text-white" : "border-line bg-white text-transparent"
        }`}
        aria-hidden="true"
      >
        ✓
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[17px] font-semibold leading-snug">{title}</span>
          {badge ? <span className="shrink-0 text-sm font-semibold text-copper-dark">{badge}</span> : null}
        </span>
        {detail ? <span className="mt-1 block text-sm leading-snug text-muted">{detail}</span> : null}
        {children}
      </span>
    </button>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      {hint ? <span className="mt-0.5 block text-sm text-muted">{hint}</span> : null}
      <span className="mt-2 block">{children}</span>
      {error ? <span className="mt-1 block text-sm font-medium text-copper-dark">{error}</span> : null}
    </label>
  )
}

export const controlClass =
  "w-full min-h-12 rounded-xl border border-line bg-white px-3 text-base text-ink outline-none focus:border-copper"

export function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-copper-dark">{eyebrow}</p>
      <h1 className="mt-1 font-serif text-[2rem] leading-tight">{title}</h1>
      {children ? <p className="mt-2 text-base leading-relaxed text-muted">{children}</p> : null}
    </div>
  )
}

export function Note({ tone = "plain", children }: { tone?: "plain" | "good" | "warn"; children: ReactNode }) {
  const toneClass =
    tone === "good" ? "border-good/30 bg-good-bg text-good" : tone === "warn" ? "border-warn/30 bg-warn-bg text-warn" : "border-line bg-white text-ink"
  return <div className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${toneClass}`}>{children}</div>
}

export function BreakerSketch({ dual }: { dual: boolean }) {
  return (
    <svg viewBox="0 0 128 64" className="mt-3 h-16 w-32" aria-hidden="true">
      <rect x="1" y="1" width="126" height="62" rx="8" fill="#f7f1e6" stroke="#e3d9c6" />
      {dual ? (
        <>
          <rect x="16" y="12" width="40" height="40" rx="4" fill="#102033" />
          <rect x="72" y="12" width="40" height="40" rx="4" fill="#102033" />
          <text x="36" y="36" textAnchor="middle" fill="#f3efe6" fontSize="11" fontFamily="Outfit, sans-serif">
            200
          </text>
          <text x="92" y="36" textAnchor="middle" fill="#f3efe6" fontSize="11" fontFamily="Outfit, sans-serif">
            200
          </text>
        </>
      ) : (
        <>
          <rect x="44" y="10" width="40" height="44" rx="4" fill="#102033" />
          <text x="64" y="36" textAnchor="middle" fill="#f3efe6" fontSize="12" fontFamily="Outfit, sans-serif">
            200
          </text>
        </>
      )}
    </svg>
  )
}
