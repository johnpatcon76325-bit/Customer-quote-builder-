import type { ReactNode } from "react"

export function OptionButton({
  selected,
  onClick,
  title,
  detail,
  badge,
  recommended = false,
  children,
}: {
  selected: boolean
  onClick: () => void
  title: string
  detail?: string
  badge?: string
  recommended?: boolean
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`glass flex w-full min-h-14 scroll-mb-40 items-start gap-3 rounded-[22px] px-4 py-3 text-left ${selected ? "selected-glow" : ""} ${
        recommended && !selected ? "border-[#ff454b] shadow-[0_0_0_1px_rgba(237,28,36,0.35)]" : ""
      }`}
    >
      <span
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-sm ${
          selected ? "border-[#df2027] bg-[#df2027] text-white" : "border-white/50 bg-transparent text-transparent"
        }`}
        aria-hidden="true"
      >
        ✓
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-snug tracking-[-0.02em]">{title}</span>
        {detail ? <span className="mt-1 block text-sm leading-snug text-[#ddd]">{detail}</span> : null}
        {badge ? <span className="mt-2 block text-sm font-semibold text-white">{badge}</span> : null}
        {children}
      </span>
    </button>
  )
}

export function Field({
  label,
  hint,
  error,
  fieldId,
  children,
}: {
  label: string
  hint?: string
  error?: string
  fieldId?: string
  children: ReactNode
}) {
  return (
    <label id={fieldId} className="customer-field glass block rounded-[18px] px-4 py-2.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#df2027]">
      <span className="block text-xs text-[#ddd]">{label}</span>
      {hint ? <span className="mt-0.5 block text-sm text-[#ddd]">{hint}</span> : null}
      <span className="mt-0.5 block">{children}</span>
      {error ? <span className="mt-1 block text-sm font-medium text-[#ff8a8e]">{error}</span> : null}
    </label>
  )
}

export const controlClass =
  "w-full bg-transparent text-base text-white outline-none placeholder:text-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#df2027]"

export function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5">
      <p className="sr-only">{eyebrow}</p>
      <h1 className="text-[32px] font-bold leading-[1.06] tracking-[-0.045em]">{title}</h1>
      {children ? <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#ddd]">{children}</p> : null}
    </div>
  )
}

export function Note({ tone = "plain", children }: { tone?: "plain" | "good" | "warn"; children: ReactNode }) {
  const toneClass = tone === "warn" ? "selected-glow" : "glass"
  return <div className={`${toneClass} rounded-[22px] px-4 py-3 text-sm leading-relaxed text-white`}>{children}</div>
}

export function BreakerSketch({ dual }: { dual: boolean }) {
  return (
    <svg viewBox="0 0 128 64" className="mt-3 h-16 w-32" aria-hidden="true">
      <rect x="1" y="1" width="126" height="62" rx="8" fill="#111" stroke="rgba(255,255,255,0.28)" />
      {dual ? (
        <>
          <rect x="16" y="12" width="40" height="40" rx="4" fill="#df2027" />
          <rect x="72" y="12" width="40" height="40" rx="4" fill="#df2027" />
          <text x="36" y="36" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="Manrope, sans-serif">
            200
          </text>
          <text x="92" y="36" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="Manrope, sans-serif">
            200
          </text>
        </>
      ) : (
        <>
          <rect x="44" y="10" width="40" height="44" rx="4" fill="#df2027" />
          <text x="64" y="36" textAnchor="middle" fill="#fff" fontSize="12" fontFamily="Manrope, sans-serif">
            200
          </text>
        </>
      )}
    </svg>
  )
}
