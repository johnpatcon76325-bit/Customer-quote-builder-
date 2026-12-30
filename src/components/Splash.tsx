import { Logo } from "./Logo.tsx"

export function Splash({ onStart }: { onStart: () => void }) {
  return (
    <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-6.5rem)] w-full max-w-lg flex-col px-6 pb-8 pt-4">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="glass grid size-48 place-items-center rounded-[43px] p-4 shadow-[0_20px_60px_#000,0_0_0_1px_rgba(255,255,255,0.2)]">
          <Logo className="h-auto w-full" />
        </div>
        <h1 className="mt-10 text-[34px] font-bold leading-[1.1] tracking-[-0.04em]">Virtual Generator Quote</h1>
        <p className="mt-3.5 text-base leading-relaxed text-[#ddd]">
          Family owned. 15+ years of experience.
          <br />
          Raleigh, Durham, Clayton and Garner.
        </p>
      </div>
      <button
        type="button"
        onClick={onStart}
        className="btn-primary flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-base font-bold shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
      >
        Get a free estimate
        <span aria-hidden="true">→</span>
      </button>
      <p className="mt-4 text-center text-[13px] leading-relaxed text-[#ddd]">
        Turn2 Electric, LLC
        <br />
        NC Electrical License #34860
      </p>
    </div>
  )
}
