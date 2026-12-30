import { useState } from "react"
import { ADDONS, RESIDENTIAL_KW, preferredCooling, resolveCatalogUnit } from "../lib/catalog.ts"
import { compressImage } from "../lib/compress-image.ts"
import { formatPriceRange } from "../lib/range.ts"
import {
  AC_CHOICES,
  CITY_CHOICES,
  FUEL_CHOICES,
  GAS_DISTANCE_CHOICES,
  METER_CHOICES,
  PAD_CHOICES,
  PANEL_CHOICES,
  PHOTO_SLOTS,
  RUN_CHOICES,
  SQFT_CHOICES,
  TRENCH_CHOICES,
} from "../lib/options.ts"
import { buildQuote, type Quote } from "../lib/quote.ts"
import type { Answers, Lead } from "../lib/types.ts"
import { BreakerSketch, Field, Note, OptionButton, SectionTitle, controlClass } from "./ui.tsx"

function set<K extends keyof Answers>(onChange: (patch: Partial<Answers>) => void, key: K, value: Answers[K]) {
  onChange({ [key]: value })
}

const fieldClass = `${controlClass} aria-invalid:text-[#ff8a8e]`

export function StepCustomer({
  lead,
  errors,
  onChange,
  onContinue,
}: {
  lead: Lead
  errors: Partial<Record<keyof Lead, string>>
  onChange: (patch: Partial<Lead>) => void
  onContinue: () => void
}) {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        onContinue()
      }}
    >
      <SectionTitle eyebrow="Step 1 of 6" title="Let's start with you">
        Turn 2 Electric sends the estimate to this name and the address where the generator will be installed.
      </SectionTitle>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={errors.firstName} fieldId="customer-field-firstName">
            <input
              id="customer-firstName"
              className={fieldClass}
              autoComplete="given-name"
              autoCapitalize="words"
              autoFocus
              aria-invalid={Boolean(errors.firstName)}
              value={lead.firstName}
              onChange={(event) => onChange({ firstName: event.target.value })}
            />
          </Field>
          <Field label="Last name" error={errors.lastName} fieldId="customer-field-lastName">
            <input
              id="customer-lastName"
              className={fieldClass}
              autoComplete="family-name"
              autoCapitalize="words"
              aria-invalid={Boolean(errors.lastName)}
              value={lead.lastName}
              onChange={(event) => onChange({ lastName: event.target.value })}
            />
          </Field>
        </div>
        <Field label="Mobile phone" error={errors.phone} fieldId="customer-field-phone">
          <input
            id="customer-phone"
            className={fieldClass}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="(919) 555-0100"
            aria-invalid={Boolean(errors.phone)}
            value={lead.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
        </Field>
        <Field label="Email" error={errors.email} fieldId="customer-field-email">
          <input
            id="customer-email"
            className={fieldClass}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@email.com"
            aria-invalid={Boolean(errors.email)}
            value={lead.email}
            onChange={(event) => onChange({ email: event.target.value })}
          />
        </Field>
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden="true">⌖</span> Service address
          </p>
          <Field label="Street" error={errors.street} fieldId="customer-field-street">
            <input
              id="customer-street"
              className={fieldClass}
              autoComplete="street-address"
              autoCapitalize="words"
              placeholder="123 Main St"
              aria-invalid={Boolean(errors.street)}
              value={lead.street}
              onChange={(event) => onChange({ street: event.target.value })}
            />
          </Field>
          <div className="grid grid-cols-[1.5fr_0.7fr_1fr] gap-2">
            <Field label="City" error={errors.city} fieldId="customer-field-city">
              <input
                id="customer-city"
                className={fieldClass}
                autoComplete="address-level2"
                autoCapitalize="words"
                placeholder="Cary"
                aria-invalid={Boolean(errors.city)}
                value={lead.city}
                onChange={(event) => onChange({ city: event.target.value })}
              />
            </Field>
            <div>
              <Field label="State" error={errors.state} fieldId="customer-field-state">
                <input
                  id="customer-state"
                  className={`${fieldClass} text-center uppercase tracking-widest`}
                  autoComplete="address-level1"
                  autoCapitalize="characters"
                  inputMode="text"
                  maxLength={2}
                  spellCheck={false}
                  aria-invalid={Boolean(errors.state)}
                  value={lead.state}
                  onChange={(event) => onChange({ state: event.target.value })}
                />
              </Field>
            </div>
            <div>
              <Field label="ZIP" error={errors.zip} fieldId="customer-field-zip">
                <input
                  id="customer-zip"
                  className={fieldClass}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  enterKeyHint="go"
                  maxLength={10}
                  spellCheck={false}
                  placeholder="27513"
                  aria-invalid={Boolean(errors.zip)}
                  value={lead.zip}
                  onChange={(event) => onChange({ zip: event.target.value })}
                />
              </Field>
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}

function Toggle({ selected, title, onClick }: { selected: boolean; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-12 rounded-xl border px-3 text-sm font-semibold ${
        selected ? "selected-glow text-white" : "glass text-[#ddd]"
      }`}
    >
      {title}
    </button>
  )
}

export function StepHome({ answers, onChange }: { answers: Answers; onChange: (patch: Partial<Answers>) => void }) {
  return (
    <div>
      <SectionTitle eyebrow="Step 2 of 6" title="Your home and the electrical service">
        A guess is fine. The panel photo lets us confirm it without a truck roll.
      </SectionTitle>
      <div className="space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Home size</legend>
          <div className="grid gap-2">
            {SQFT_CHOICES.map((choice) => (
              <OptionButton
                key={choice.value}
                selected={answers.sqft === choice.value}
                title={choice.label}
                detail={choice.detail}
                onClick={() => set(onChange, "sqft", choice.value)}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Main service</legend>
          <div className="grid gap-2">
            {(["100", "200", "400", "unsure"] as const).map((value) => (
              <OptionButton
                key={value}
                selected={answers.serviceAmps === value}
                title={value === "100" ? "100A" : value === "200" ? "200A" : value === "400" ? "400A / Dual 200A" : "Not sure"}
                detail={
                  value === "100"
                    ? "Older homes. One smaller main breaker."
                    : value === "200"
                      ? "One main breaker at the top of the panel."
                      : value === "400"
                        ? "Two 200A disconnects, side by side. Whole-home backup needs a second transfer switch."
                        : "We'll read the main breaker from your photo."
                }
                onClick={() => set(onChange, "serviceAmps", value)}
              >
                {value === "200" ? <BreakerSketch dual={false} /> : null}
                {value === "400" ? <BreakerSketch dual /> : null}
              </OptionButton>
            ))}
          </div>
          <div className="mt-3">
            {answers.serviceAmps === "400" ? (
              <Note tone="warn">
                A 400A house usually has two 200A main disconnects. One transfer switch can only cover one of them, so the estimate includes a second 200A automatic transfer switch.
              </Note>
            ) : answers.serviceAmps === "100" ? (
              <Note>
                A single 100A main is common in older homes. An 18 kW standby can land on that service. Anything larger adds a 200A service upgrade so the transfer switch has a legal place to land.
              </Note>
            ) : answers.serviceAmps === "unsure" ? (
              <Note>
                Open the panel. One large breaker is 100A or 200A. Two large 200A breakers side by side means 400A. If you'd rather not guess, snap the photo with the door open.
              </Note>
            ) : answers.serviceAmps === "200" ? (
              <Note>One 200A main is the usual whole-home setup. The turnkey price includes one automatic transfer switch.</Note>
            ) : null}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Where is the panel?</legend>
          <div className="grid gap-2">
            {PANEL_CHOICES.map((choice) => (
              <OptionButton
                key={choice.value}
                selected={answers.panelLocation === choice.value}
                title={choice.label}
                onClick={() => set(onChange, "panelLocation", choice.value)}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Municipality</legend>
          <div className="grid gap-2">
            {CITY_CHOICES.map((choice) => (
              <OptionButton
                key={choice.value}
                selected={answers.municipality === choice.value}
                title={choice.label}
                detail={choice.detail}
                badge={choice.badge}
                onClick={() => set(onChange, "municipality", choice.value)}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  )
}

const APPLIANCES: Array<{ key: "electricRange" | "electricDryer" | "electricWaterHeater" | "electricFurnace"; label: string }> = [
  { key: "electricRange", label: "Range" },
  { key: "electricDryer", label: "Dryer" },
  { key: "electricWaterHeater", label: "Water heater" },
  { key: "electricFurnace", label: "Furnace" },
]

export function StepLoads({ answers, onChange, quote }: { answers: Answers; onChange: (patch: Partial<Answers>) => void; quote: Quote }) {
  return (
    <div>
      <SectionTitle eyebrow="Step 3 of 6" title="What has to run in an outage?">
        A generator either covers every load at once, or an automatic module pauses the heavy ones. That rule is NEC 702.4.
      </SectionTitle>
      <div className="space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">A/C or heat pump units</legend>
          <div className="grid gap-2">
            {AC_CHOICES.map((choice) => (
              <OptionButton
                key={choice.value}
                selected={answers.acCount === choice.value}
                title={choice.label}
                onClick={() => set(onChange, "acCount", choice.value)}
              />
            ))}
          </div>
        </fieldset>
        <div className="space-y-3">
          {APPLIANCES.map((item) => (
            <div key={item.key} className="glass rounded-[22px] p-3">
              <p className="text-sm font-semibold">{item.label}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Toggle selected={!answers[item.key]} title="Gas / none" onClick={() => onChange({ [item.key]: false })} />
                <Toggle selected={answers[item.key]} title="Electric" onClick={() => onChange({ [item.key]: true })} />
              </div>
            </div>
          ))}
          <div className="glass rounded-[22px] p-3">
            <p className="text-sm font-semibold">EV charger</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Toggle selected={!answers.evCharger} title="No" onClick={() => onChange({ evCharger: false })} />
              <Toggle selected={answers.evCharger} title="Yes" onClick={() => onChange({ evCharger: true })} />
            </div>
          </div>
          <div className="glass rounded-[22px] p-3">
            <p className="text-sm font-semibold">Hot tub or pool</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Toggle selected={!answers.hotTub} title="No" onClick={() => onChange({ hotTub: false })} />
              <Toggle selected={answers.hotTub} title="Yes" onClick={() => onChange({ hotTub: true })} />
            </div>
          </div>
        </div>
        {answers.acCount && quote.kohler && quote.generac ? <SizingCard quote={quote} /> : null}
      </div>
    </div>
  )
}

function SizingCard({ quote }: { quote: Quote }) {
  const kohler = quote.kohler
  const generac = quote.generac
  if (!kohler || !generac) return null
  const sheds = kohler.sheds.length > 0 || generac.sheds.length > 0
  return (
    <Note tone={sheds || kohler.dualAtsRequired ? "warn" : "good"}>
      <p className="font-semibold">
        Kohler lands on {kohler.unitKw} kW {kohler.cooling === "liquid" ? "liquid-cooled" : "air-cooled"}
        {kohler.catalogKw !== kohler.unitKw ? `, quoted as the ${kohler.catalogKw} kW catalog unit` : ""}. Generac lands on {generac.unitKw} kW {generac.cooling === "liquid" ? "liquid-cooled" : "air-cooled"}
        {generac.catalogKw !== generac.unitKw ? `, quoted as the ${generac.catalogKw} kW catalog unit` : ""}. Home sizes are 18, 20, 24, 26, and 48 kW.
      </p>
      <ul className="mt-2 space-y-1">
        {kohler.explanations.slice(0, 4).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Note>
  )
}

export function StepSite({ answers, onChange }: { answers: Answers; onChange: (patch: Partial<Answers>) => void }) {
  return (
    <div>
      <SectionTitle eyebrow="Step 4 of 6" title="Fuel and the path to the pad">
        Gas includes the first 15 feet. Each extra 10 feet is $150, priced at the top of the range you pick.
      </SectionTitle>
      <div className="space-y-6">
        <ChoiceList legend="Fuel" choices={FUEL_CHOICES} value={answers.fuel} onPick={(fuel) => onChange({ fuel })} />
        <ChoiceList legend="Gas meter or tank to the generator" choices={GAS_DISTANCE_CHOICES} value={answers.gasDistance} onPick={(gasDistance) => onChange({ gasDistance })} />
        <ChoiceList legend="Electrical run, panel to generator" choices={RUN_CHOICES} value={answers.electricalRun} onPick={(electricalRun) => onChange({ electricalRun })} />
        <ChoiceList legend="Trenching" choices={TRENCH_CHOICES} value={answers.trenching} onPick={(trenching) => onChange({ trenching })} />
        <ChoiceList legend="Will the gas meter need a 2 lb upgrade?" choices={METER_CHOICES} value={answers.meterUpgrade} onPick={(meterUpgrade) => onChange({ meterUpgrade })} />
        <ChoiceList legend="Generator pad" choices={PAD_CHOICES} value={answers.pad} onPick={(pad) => onChange({ pad })} />
      </div>
    </div>
  )
}

function ChoiceList<T extends string>({
  legend,
  choices,
  value,
  onPick,
}: {
  legend: string
  choices: Array<{ value: T; label: string; detail?: string; badge?: string }>
  value: T | null
  onPick: (value: T) => void
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="grid gap-2">
        {choices.map((choice) => (
          <OptionButton
            key={choice.value}
            selected={value === choice.value}
            title={choice.label}
            detail={choice.detail}
            badge={choice.badge}
            onClick={() => onPick(choice.value)}
          />
        ))}
      </div>
    </fieldset>
  )
}

export interface SlotPhoto {
  fileName: string
  contentType: string
  byteLength: number
  dataUrl: string
}

export function StepPhotos({
  photos,
  onPhoto,
  onClear,
}: {
  photos: Partial<Record<string, SlotPhoto>>
  onPhoto: (id: string, photo: SlotPhoto) => void
  onClear: (id: string) => void
}) {
  return (
    <div>
      <SectionTitle eyebrow="Step 5 of 6" title="Four photos, if you can take them">
        Optional, and they are the difference between a two-minute desk review and a site visit. Tap a card to use the camera.
      </SectionTitle>
      <div className="grid gap-3">
        {PHOTO_SLOTS.map((slot) => (
          <PhotoSlot
            key={slot.id}
            label={slot.label}
            hint={slot.hint}
            photo={photos[slot.id]}
            onPhoto={(photo) => onPhoto(slot.id, photo)}
            onClear={() => onClear(slot.id)}
          />
        ))}
      </div>
    </div>
  )
}

function PhotoSlot({
  label,
  hint,
  photo,
  onPhoto,
  onClear,
}: {
  label: string
  hint: string
  photo?: SlotPhoto
  onPhoto: (photo: SlotPhoto) => void
  onClear: () => void
}) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <div className="glass overflow-hidden rounded-[22px]">
      {photo ? (
        <img src={photo.dataUrl} alt={label} className="aspect-[4/3] w-full object-cover" />
      ) : (
        <label className="flex min-h-28 cursor-pointer flex-col justify-center px-4 py-4">
          <span className="text-[17px] font-semibold">{label}</span>
          <span className="mt-1 text-sm text-[#ddd]">{hint}</span>
          <span className="btn-primary mt-3 inline-flex min-h-11 scroll-mb-40 items-center justify-center rounded-full px-4 text-sm font-bold">
            {busy ? "Compressing…" : "Take photo"}
          </span>
          <input
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (!file) return
              setBusy(true)
              setError("")
              void compressImage(file)
                .then((compressed) => onPhoto({ ...compressed, fileName: file.name || `${label}.jpg` }))
                .catch(() => setError("Couldn't read that photo. Try another shot."))
                .finally(() => setBusy(false))
            }}
          />
        </label>
      )}
      {photo ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm">
            <span className="font-semibold">{label}</span>
            <span className="mt-0.5 block text-[#ddd]">{Math.max(1, Math.round(photo.byteLength / 1024))} KB</span>
          </p>
          <button type="button" className="min-h-11 rounded-xl px-3 text-sm font-semibold text-white underline" onClick={onClear}>
            Retake
          </button>
        </div>
      ) : null}
      {error ? <p className="px-4 pb-3 text-sm text-[#ff8a8e]">{error}</p> : null}
    </div>
  )
}

export function StepPackage({ answers, onChange, quote }: { answers: Answers; onChange: (patch: Partial<Answers>) => void; quote: Quote }) {
  const brand = answers.brand ?? "kohler"
  const recommended = brand === "generac" ? quote.generac : quote.kohler
  const active = quote.active

  function chooseBrand(next: Answers["brand"]) {
    onChange({ brand: next, coolingOverride: null, kwOverride: null })
  }

  const kohlerPrice = buildQuote({ ...answers, brand: "kohler", coolingOverride: null, kwOverride: null }).totalCents
  const generacPrice = buildQuote({ ...answers, brand: "generac", coolingOverride: null, kwOverride: null }).totalCents
  const portablePrice = buildQuote({ ...answers, brand: "portable" }).totalCents
  const rangeFor = (patch: Partial<Answers>) => formatPriceRange(buildQuote({ ...answers, ...patch }).totalCents)

  return (
    <div>
      <SectionTitle eyebrow="Step 6 of 6" title="Pick a package">
        Compare the recommended home sizes: 18, 20, 24, 26, and 48 kW. A portable interlock is the budget path.
      </SectionTitle>
      <div className="space-y-6">
        <div className="grid gap-2">
          <OptionButton
            selected={brand === "kohler" && answers.brand !== "portable"}
            title="Kohler"
            detail={quote.kohler ? `${quote.kohler.unitKw} kW recommended` : ""}
            badge={formatPriceRange(kohlerPrice)}
            onClick={() => chooseBrand("kohler")}
          />
          <OptionButton
            selected={brand === "generac"}
            title="Generac"
            detail={quote.generac ? `${quote.generac.unitKw} kW recommended` : ""}
            badge={formatPriceRange(generacPrice)}
            onClick={() => chooseBrand("generac")}
          />
          <OptionButton
            selected={answers.brand === "portable"}
            title="Budget portable interlock"
            detail="Selected circuits only. 7.5% NC tax applies."
            badge={formatPriceRange(portablePrice)}
            onClick={() => chooseBrand("portable")}
          />
        </div>

        {answers.brand === "portable" ? (
          <div className="grid gap-2">
            <OptionButton
              selected={answers.portableAmps === 30}
              title="30A inlet and interlock"
              detail={ADDONS.portable30.name}
              badge={rangeFor({ brand: "portable", portableAmps: 30 })}
              onClick={() => onChange({ portableAmps: 30 })}
            />
            <OptionButton
              selected={answers.portableAmps === 50}
              title="50A inlet, cord, and permit"
              detail={ADDONS.portable50.name}
              badge={rangeFor({ brand: "portable", portableAmps: 50 })}
              onClick={() => onChange({ portableAmps: 50 })}
            />
          </div>
        ) : (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Size</legend>
              <p className="mb-2 text-sm text-[#ddd]">Choose any size. The recommended size is highlighted.</p>
              <div className="grid gap-2">
                {RESIDENTIAL_KW.map((kw) => {
                  const brandKey = brand === "generac" ? "generac" : "kohler"
                  const resolved = resolveCatalogUnit(brandKey, kw)
                  const cooling = preferredCooling(kw)
                  const recommendedSize = kw === recommended?.unitKw
                  const coolingLabel = cooling === "liquid" ? "Liquid-cooled" : "Air-cooled"
                  const catalogNote = resolved.exact
                    ? coolingLabel
                    : `${coolingLabel}. Price uses the ${resolved.unit.kw} kW catalog line`
                  return (
                    <OptionButton
                      key={kw}
                      selected={active?.unitKw === kw}
                      recommended={recommendedSize}
                      title={`${kw} kW`}
                      detail={recommendedSize ? `Recommended. ${catalogNote}` : catalogNote}
                      badge={rangeFor({ brand: brandKey, coolingOverride: cooling, kwOverride: kw })}
                      onClick={() => onChange({ brand: brandKey, coolingOverride: cooling, kwOverride: kw })}
                    />
                  )
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Warranty</legend>
              <div className="grid gap-2">
                <OptionButton
                  selected={answers.warranty === "standard_5"}
                  title="5-year standard"
                  detail={brand === "kohler" ? ADDONS.kohlerWarranty5.name : ADDONS.generacWarranty5.name}
                  badge={rangeFor({ warranty: "standard_5" })}
                  onClick={() => onChange({ warranty: "standard_5" })}
                />
                <OptionButton
                  selected={answers.warranty === "extended_10"}
                  title="10-year extended"
                  detail={brand === "kohler" ? ADDONS.kohlerWarranty10.name : ADDONS.generacWarranty10.name}
                  badge={rangeFor({ warranty: "extended_10" })}
                  onClick={() => onChange({ warranty: "extended_10" })}
                />
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Monitoring</legend>
              <div className="grid gap-2">
                <OptionButton selected={answers.monitoring === "none"} title="No monitoring" onClick={() => onChange({ monitoring: "none" })} />
                <OptionButton
                  selected={answers.monitoring === "hardwired"}
                  title="Hardwired"
                  detail={brand === "kohler" ? ADDONS.kohlerMonitorHardwired.name : "Hardwired Monitoring"}
                  badge={rangeFor({ monitoring: "hardwired" })}
                  onClick={() => onChange({ monitoring: "hardwired" })}
                />
                <OptionButton
                  selected={answers.monitoring === "cellular"}
                  title="Cellular"
                  detail={brand === "kohler" ? ADDONS.kohlerMonitorCellular.name : "Cellular Monitoring"}
                  badge={rangeFor({ monitoring: "cellular" })}
                  onClick={() => onChange({ monitoring: "cellular" })}
                />
              </div>
            </fieldset>
            <OptionButton
              selected={answers.coldWeather}
              title="Cold weather kit"
              detail={brand === "kohler" ? ADDONS.kohlerColdWeather.name : ADDONS.generacColdWeather.name}
              badge={rangeFor({ coldWeather: true })}
              onClick={() => onChange({ coldWeather: !answers.coldWeather })}
            />
          </>
        )}

        <OptionButton
          selected={answers.surge}
          title="Whole-home surge protector"
          detail={ADDONS.surge.name}
          badge={rangeFor({ surge: true })}
          onClick={() => onChange({ surge: !answers.surge })}
        />
        <OptionButton
          selected={answers.emp}
          title="EMP shield"
          detail={ADDONS.emp.name}
          badge={rangeFor({ emp: true })}
          onClick={() => onChange({ emp: !answers.emp })}
        />
        {quote.warnings.length > 0 ? (
          <Note tone="warn">
            <ul className="space-y-1">
              {quote.warnings.slice(0, 4).map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </Note>
        ) : null}
      </div>
    </div>
  )
}
