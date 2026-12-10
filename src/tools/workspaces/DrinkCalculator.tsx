import { useMemo, useState } from 'react'

type Style = 'cocktail' | 'mixed' | 'winebeer'
const STYLES: { id: Style; label: string; mix: { cocktail: number; wine: number; beer: number } }[] = [
  { id: 'cocktail', label: 'Cocktail party', mix: { cocktail: 0.6, wine: 0.25, beer: 0.15 } },
  { id: 'mixed', label: 'Mixed bar', mix: { cocktail: 0.35, wine: 0.35, beer: 0.3 } },
  { id: 'winebeer', label: 'Wine & beer', mix: { cocktail: 0, wine: 0.55, beer: 0.45 } },
]

// Rules of thumb from behind the bar (metric, European bottle sizes).
const RULES = {
  firstHour: 2, // drinks per drinking guest in the first hour
  perHour: 1, // then one per hour
  spiritPerCocktail: 0.05, // L (50 ml, incl. liqueurs/modifiers)
  spiritBottle: 0.7, // L
  mixerPerCocktail: 0.1, // L of tonic, soda, juice
  glassesPerWineBottle: 5, // 150 ml pours
  glassesPerSparkling: 6, // toast pours
  iceCocktail: 0.2, // kg per cocktail: shaking + serving
  iceSoft: 0.08, // kg per soft drink
  iceChillBeer: 0.15, // kg per bottle to chill
  iceChillWine: 0.6, // kg per bottle to chill (half of wine is white/rosé/sparkling)
  bag: 2, // kg ice bag
  hotIce: 1.5,
  hotSoft: 1.3,
}

const ceil = Math.ceil
const round1 = (n: number) => Math.round(n * 10) / 10

export function estimate(guests: number, hours: number, style: Style, drinkingShare: number, hot: boolean, toast: boolean, buffer: boolean) {
  const mix = STYLES.find((s) => s.id === style)!.mix
  const b = buffer ? 1.1 : 1
  const drinkers = guests * drinkingShare
  const perGuest = RULES.firstHour + RULES.perHour * Math.max(0, hours - 1)
  const total = drinkers * perGuest * b

  const cocktails = ceil(total * mix.cocktail)
  const wineGlasses = total * mix.wine
  const beers = ceil(total * mix.beer)
  const wineBottles = ceil(wineGlasses / RULES.glassesPerWineBottle)
  const sparkling = toast ? ceil((guests * b) / RULES.glassesPerSparkling) : 0
  const spiritBottles = cocktails ? ceil((cocktails * RULES.spiritPerCocktail) / RULES.spiritBottle) : 0
  const mixers = round1(cocktails * RULES.mixerPerCocktail)

  // Non-drinkers and everyone else still need water and soft drinks.
  const softServings = ceil((guests * (1 + hours * 0.75) + (guests - drinkers) * perGuest * 0.5) * (hot ? RULES.hotSoft : 1) * b)
  const softLitres = round1(softServings * 0.25)

  const iceServe = cocktails * RULES.iceCocktail + softServings * RULES.iceSoft
  const iceChill = beers * RULES.iceChillBeer + (wineBottles / 2 + sparkling) * RULES.iceChillWine
  const ice = ceil((iceServe + iceChill) * (hot ? RULES.hotIce : 1))

  const bartenders = Math.max(1, ceil(guests / (mix.cocktail >= 0.5 ? 40 : mix.cocktail > 0 ? 60 : 90)))

  return {
    total: ceil(total),
    perGuest,
    cocktails,
    spiritBottles,
    mixers,
    wineBottles,
    beers,
    beerCases: ceil(beers / 24),
    sparkling,
    softLitres,
    ice,
    iceBags: ceil(ice / RULES.bag),
    glasses: ceil(guests * 2.5),
    bartenders,
  }
}

export default function DrinkCalculator() {
  const [guests, setGuests] = useState(40)
  const [hours, setHours] = useState(4)
  const [style, setStyle] = useState<Style>('mixed')
  const [share, setShare] = useState(0.85)
  const [hot, setHot] = useState(false)
  const [toast, setToast] = useState(false)
  const [buffer, setBuffer] = useState(true)
  const [copied, setCopied] = useState(false)

  const r = useMemo(() => estimate(guests, hours, style, share, hot, toast, buffer), [guests, hours, style, share, hot, toast, buffer])

  const list = [
    r.cocktails > 0 && [`${r.spiritBottles} × spirits (70 cl)`, `for ~${r.cocktails} cocktails`],
    r.cocktails > 0 && [`${r.mixers} L mixers`, 'tonic, soda, juices'],
    r.wineBottles > 0 && [`${r.wineBottles} × wine (75 cl)`, 'about half white or rosé'],
    r.beers > 0 && [`${r.beers} × beer (33 cl)`, `≈ ${r.beerCases} case${r.beerCases > 1 ? 's' : ''} of 24`],
    r.sparkling > 0 && [`${r.sparkling} × Prosecco`, 'one toast per guest'],
    [`${r.softLitres} L water & soft drinks`, 'still, sparkling, sodas'],
    [`${r.ice} kg ice`, `≈ ${r.iceBags} bags of 2 kg${hot ? ' · hot-weather melt included' : ''}`],
    [`${r.glasses} glasses or cups`, 'guests lose track of theirs'],
  ].filter(Boolean) as [string, string][]

  const copy = async () => {
    const text = [`Party plan: ${guests} guests, ${hours} h, ${STYLES.find((s) => s.id === style)!.label}`, ...list.map(([a, b]) => `- ${a} (${b})`)].join('\n')
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="ws-body drinks-layout">
      <div className="drinks-form">
        <label className="ctrl">
          <span className="ctrl-label">Guests <b>{guests}</b></span>
          <input type="range" min={5} max={300} step={5} value={guests} onChange={(e) => setGuests(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Duration <b>{hours} h</b></span>
          <input type="range" min={1} max={10} step={0.5} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
        </label>
        <div className="ctrl">
          <span className="ctrl-label">Bar style</span>
          <div className="seg" role="radiogroup" aria-label="Bar style">
            {STYLES.map((s) => (
              <button key={s.id} role="radio" aria-checked={style === s.id} className={style === s.id ? 'on' : ''} onClick={() => setStyle(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <label className="ctrl">
          <span className="ctrl-label">Guests drinking alcohol <b>{Math.round(share * 100)}%</b></span>
          <input type="range" min={0.3} max={1} step={0.05} value={share} onChange={(e) => setShare(Number(e.target.value))} />
        </label>
        <div className="checks">
          <label className="check">
            <input type="checkbox" checked={hot} onChange={(e) => setHot(e.target.checked)} />
            Summer / outdoors
          </label>
          <label className="check">
            <input type="checkbox" checked={toast} onChange={(e) => setToast(e.target.checked)} />
            Prosecco toast
          </label>
          <label className="check">
            <input type="checkbox" checked={buffer} onChange={(e) => setBuffer(e.target.checked)} />
            +10% safety buffer
          </label>
        </div>
      </div>

      <div className="drinks-out">
        <div className="drinks-stats">
          <div>
            <span className="stat">{r.total}</span>
            <span className="stat-label">drinks served</span>
          </div>
          <div>
            <span className="stat amber-text">{r.ice}<small> kg</small></span>
            <span className="stat-label">of ice</span>
          </div>
          <div>
            <span className="stat">{r.bartenders}</span>
            <span className="stat-label">bartender{r.bartenders > 1 ? 's' : ''}</span>
          </div>
        </div>
        <ul className="shop-list">
          {list.map(([a, b]) => (
            <li key={a}>
              <b>{a}</b>
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <div className="ws-actions row">
          <button className="btn btn-ghost btn-sm" onClick={copy}>{copied ? 'Copied ✓' : 'Copy shopping list'}</button>
        </div>
        <p className="dim small">
          Based on {RULES.firstHour} drinks per guest in the first hour, then {RULES.perHour} per hour ({r.perGuest} each over {hours} h). Estimates,
          not promises: crowds vary.
        </p>
      </div>

      <a className="drinks-cta" href="./index.html?service=bar#contact">
        <span className="eyebrow amber">Private bartending · Rome</span>
        <span className="drinks-cta-text">
          Rather not run the bar yourself? I’ll bring the tools, the menu and the shaking arm.
        </span>
        <span className="drinks-cta-link">Book a bartender →</span>
      </a>
    </div>
  )
}
