import { useMemo, useState } from 'react'
import { downloadBlob } from '../util'

export type Vibe = 'cocktail' | 'balanced' | 'winebeer'
export type Season = 'warm' | 'cool'

const VIBES: { id: Vibe; label: string; mix: { cocktail: number; wine: number; beer: number } }[] = [
  { id: 'cocktail', label: 'Cocktail-focused', mix: { cocktail: 0.6, wine: 0.25, beer: 0.15 } },
  { id: 'balanced', label: 'Balanced', mix: { cocktail: 0.35, wine: 0.35, beer: 0.3 } },
  { id: 'winebeer', label: 'Wine & Beer', mix: { cocktail: 0, wine: 0.55, beer: 0.45 } },
]

// Which spirits the cocktail menu leans on. Warm: spritzes, G&Ts, mojitos, margaritas. Cool: stirred and brown.
const SPIRITS: Record<Season, { name: string; note: string; share: number }[]> = {
  warm: [
    { name: 'Gin', note: 'G&T, Tom Collins, Negroni', share: 0.28 },
    { name: 'Vodka', note: 'mules, cosmos, highballs', share: 0.2 },
    { name: 'White rum', note: 'mojitos, daiquiris', share: 0.2 },
    { name: 'Tequila', note: 'margaritas, palomas', share: 0.14 },
    { name: 'Aperitivo (Aperol / Campari)', note: 'spritzes, Negroni', share: 0.18 },
  ],
  cool: [
    { name: 'Bourbon / whisky', note: 'old fashioned, whisky sour, highball', share: 0.28 },
    { name: 'Gin', note: 'Negroni, martini, G&T', share: 0.22 },
    { name: 'Vodka', note: 'espresso martini, mules', share: 0.18 },
    { name: 'Dark rum', note: 'dark ’n’ stormy, rum old fashioned', share: 0.16 },
    { name: 'Sweet vermouth & amaro', note: 'Manhattan, Negroni, digestivo', share: 0.16 },
  ],
}

const MIXERS: Record<Season, { name: string; share: number }[]> = {
  warm: [
    { name: 'Tonic water', share: 0.3 },
    { name: 'Soda water', share: 0.3 },
    { name: 'Ginger beer', share: 0.15 },
    { name: 'Prosecco', share: 0.15 },
    { name: 'Cola', share: 0.1 },
  ],
  cool: [
    { name: 'Ginger beer / ale', share: 0.3 },
    { name: 'Tonic water', share: 0.25 },
    { name: 'Cola', share: 0.2 },
    { name: 'Soda water', share: 0.15 },
    { name: 'Cold-brew / espresso', share: 0.1 },
  ],
}

// Wine colour split by season.
const WINE: Record<Season, { red: number; white: number; rose: number }> = {
  warm: { red: 0.25, white: 0.5, rose: 0.25 },
  cool: { red: 0.55, white: 0.35, rose: 0.1 },
}

// Rules of thumb from behind the bar (metric, European bottle sizes).
const RULES = {
  firstHour: 2, // drinks per drinking guest in the first hour
  perHour: 1, // then one per hour
  spiritPerCocktail: 0.05, // L of base spirit + modifier
  spiritBottle: 0.7, // L
  mixerPerCocktail: 0.1, // L
  syrupPerCocktail: 0.012, // L of simple syrup on average
  citrusJuicePerCocktail: 0.015, // L of fresh lime/lemon juice on average
  glassesPerWineBottle: 5, // 150 ml pours
  glassesPerSparkling: 6, // toast pours
  iceCocktail: 0.25, // kg per cocktail: shaking + serving
  iceSoft: 0.08, // kg per soft drink
  iceChillBeer: 0.15, // kg per bottle to chill
  iceChillWine: 0.6, // kg per chilled bottle (white, rosé, sparkling)
  bag: 2, // kg ice bag
  warmIce: 1.5,
  warmSoft: 1.3,
  warmBeer: 1.15,
}

const ceil = Math.ceil
const round1 = (n: number) => Math.round(n * 10) / 10
const pos = (n: number) => (n > 0 ? ceil(n) : 0)

export type Plan = ReturnType<typeof estimate>

export function estimate(guests: number, hours: number, vibe: Vibe, season: Season, opts = { share: 0.85, toast: false, buffer: true }) {
  const warm = season === 'warm'
  const base = VIBES.find((v) => v.id === vibe)!.mix
  // Warm weather nudges people from wine to beer.
  const beerShare = base.beer * (warm ? RULES.warmBeer : 1)
  const norm = base.cocktail + base.wine + beerShare
  const mix = { cocktail: base.cocktail / norm, wine: base.wine / norm, beer: beerShare / norm }

  const b = opts.buffer ? 1.1 : 1
  const drinkers = guests * opts.share
  const perGuest = RULES.firstHour + RULES.perHour * Math.max(0, hours - 1)
  const total = drinkers * perGuest * b

  const cocktails = ceil(total * mix.cocktail)
  const wineGlasses = total * mix.wine
  const beers = ceil(total * mix.beer)
  const wineBottles = ceil(wineGlasses / RULES.glassesPerWineBottle)
  const ws = WINE[season]
  const wine = { red: pos(wineBottles * ws.red), white: pos(wineBottles * ws.white), rose: pos(wineBottles * ws.rose) }
  const sparkling = opts.toast ? ceil((guests * b) / RULES.glassesPerSparkling) : 0

  const spiritLitres = cocktails * RULES.spiritPerCocktail
  const spirits = cocktails
    ? SPIRITS[season].map((s) => ({ ...s, bottles: Math.max(1, ceil((spiritLitres * s.share) / RULES.spiritBottle)) }))
    : []
  const mixerLitres = cocktails * RULES.mixerPerCocktail
  const mixers = cocktails ? MIXERS[season].map((m) => ({ name: m.name, litres: Math.max(1, ceil(mixerLitres * m.share)) })) : []
  const syrup = cocktails ? Math.max(0.5, round1(cocktails * RULES.syrupPerCocktail)) : 0
  const juiceLitres = cocktails * RULES.citrusJuicePerCocktail

  // Non-drinkers and everyone else still need water and soft drinks.
  const softServings = ceil((guests * (1 + hours * 0.75) + (guests - drinkers) * perGuest * 0.5) * (warm ? RULES.warmSoft : 1) * b)
  const softLitres = round1(softServings * 0.25)

  // Ice: cubed ice goes in glasses and shakers; the rest (any ice) chills bottles in tubs.
  const warmIce = warm ? RULES.warmIce : 1
  const iceServe = ceil((cocktails * RULES.iceCocktail + softServings * RULES.iceSoft) * warmIce)
  const iceChill = ceil((beers * RULES.iceChillBeer + (wine.white + wine.rose + sparkling) * RULES.iceChillWine) * warmIce)
  const ice = iceServe + iceChill

  // Garnishes. A lime gives ~30 ml juice or 8 wedges; an orange gives 8 wheels.
  const limes = cocktails ? ceil((juiceLitres * 0.65) / 0.03 + cocktails * (warm ? 0.12 : 0.06)) : 0
  const lemons = cocktails ? ceil((juiceLitres * 0.35) / 0.04 + cocktails * 0.04) : 0
  const oranges = cocktails ? ceil(cocktails * (warm ? 0.06 : 0.08)) : 0
  const herbs = cocktails ? Math.max(1, ceil(cocktails / (warm ? 12 : 30))) : 0
  const cherries = cocktails && !warm ? Math.max(1, ceil(cocktails / 60)) : 0

  // Glassware: people put glasses down and take a new one, so plan ~1.5 per guest per drink type.
  const typeGuests = (share: number) => (share > 0 ? guests * Math.min(1, share + 0.2) * 1.5 : 0)
  const cocktailGlasses = typeGuests(mix.cocktail)
  const glassware = [
    { name: 'Highball / Collins', n: pos(cocktailGlasses * 0.55 + guests * 0.4), note: 'long drinks, also water & soft drinks' },
    { name: 'Rocks / old fashioned', n: pos(cocktailGlasses * (warm ? 0.3 : 0.45)), note: 'short and stirred drinks' },
    { name: 'Wine glasses', n: pos(typeGuests(mix.wine) + (warm ? guests * 0.15 * (mix.cocktail > 0 ? 1 : 0) : 0)), note: warm ? 'also spritzes' : 'one size works for red & white' },
    { name: 'Coupes', n: pos(cocktailGlasses * (warm ? 0.15 : 0.2)), note: 'margaritas, sours, espresso martinis' },
    { name: 'Flutes', n: sparkling ? ceil(guests * 1.1) : 0, note: 'for the toast' },
  ].filter((g) => g.n > 0)

  const bartenders = Math.max(1, ceil(guests / (mix.cocktail >= 0.5 ? 40 : mix.cocktail > 0 ? 60 : 90)))

  return {
    total: ceil(total),
    perGuest,
    cocktails,
    spirits,
    mixers,
    syrup,
    wine,
    wineBottles: wine.red + wine.white + wine.rose,
    beers,
    beerCases: ceil(beers / 24),
    sparkling,
    softLitres,
    ice,
    iceServe,
    iceChill,
    iceBags: ceil(ice / RULES.bag),
    limes,
    lemons,
    oranges,
    herbs,
    cherries,
    glassware,
    bartenders,
  }
}

type Line = [string, string]
type Section = { title: string; lines: Line[] }

export function shoppingList(r: Plan, season: Season): Section[] {
  const warm = season === 'warm'
  const s: Section[] = []
  if (r.spirits.length) s.push({ title: 'Spirits (70 cl)', lines: r.spirits.map((x) => [`${x.bottles} × ${x.name}`, x.note]) })
  if (r.mixers.length)
    s.push({
      title: 'Mixers & syrups',
      lines: [...r.mixers.map((m) =>
          (m.name === 'Prosecco' ? [`${ceil(m.litres / 0.75)} × Prosecco (75 cl)`, 'for spritzes'] : [`${m.litres} L ${m.name}`, 'well chilled']) as Line,
        ), [`${r.syrup} L simple syrup`, '1:1 sugar and water, make ahead']],
    })
  const wb: Line[] = []
  if (r.wine.white) wb.push([`${r.wine.white} × white wine (75 cl)`, warm ? 'crisp: Vermentino, Falanghina' : 'rounder: Chardonnay, Verdicchio'])
  if (r.wine.rose) wb.push([`${r.wine.rose} × rosé (75 cl)`, 'dry'])
  if (r.wine.red) wb.push([`${r.wine.red} × red wine (75 cl)`, warm ? 'light, serve slightly cool' : 'medium to full body'])
  if (r.sparkling) wb.push([`${r.sparkling} × Prosecco (75 cl)`, 'one toast per guest'])
  if (r.beers) wb.push([`${r.beers} × beer (33 cl)`, `≈ ${r.beerCases} case${r.beerCases > 1 ? 's' : ''} of 24`])
  if (wb.length) s.push({ title: 'Wine, beer & bubbles', lines: wb })
  s.push({ title: 'Soft drinks & water', lines: [[`${r.softLitres} L`, 'still & sparkling water, sodas, juice']] })
  s.push({
    title: 'Ice',
    lines: [
      [`${r.iceServe} kg cubed ice`, 'for glasses and shakers; keep it clean and separate'],
      ...(r.iceChill ? ([[`${r.iceChill} kg ice for chilling`, 'tubs for beer & white wine, any ice works']] as Line[]) : []),
      [`= ${r.ice} kg total`, `≈ ${r.iceBags} bags of 2 kg${warm ? ' · warm-weather melt included' : ''}`],
    ],
  })
  const g: Line[] = []
  if (r.limes) g.push([`${r.limes} limes`, 'juice + wedges'])
  if (r.lemons) g.push([`${r.lemons} lemons`, 'juice + twists'])
  if (r.oranges) g.push([`${r.oranges} oranges`, warm ? 'wheels for spritzes' : 'peels for old fashioneds & Negronis'])
  if (r.herbs) g.push([`${r.herbs} bunch${r.herbs > 1 ? 'es' : ''} of ${warm ? 'fresh mint' : 'rosemary'}`, warm ? 'mojitos & smashes' : 'aromatic garnish'])
  if (r.cherries) g.push([`${r.cherries} jar${r.cherries > 1 ? 's' : ''} of cocktail cherries`, 'Manhattans, whisky sours'])
  if (g.length) s.push({ title: 'Garnishes', lines: g })
  s.push({ title: 'Glassware (rent or borrow)', lines: r.glassware.map((x) => [`${x.n} × ${x.name}`, x.note]) })
  return s
}

export default function DrinkCalculator() {
  const [guests, setGuests] = useState(40)
  const [hours, setHours] = useState(4)
  const [vibe, setVibe] = useState<Vibe>('balanced')
  const [season, setSeason] = useState<Season>('warm')
  const [share, setShare] = useState(0.85)
  const [toast, setToast] = useState(false)
  const [buffer, setBuffer] = useState(true)
  const [copied, setCopied] = useState(false)

  const r = useMemo(() => estimate(guests, hours, vibe, season, { share, toast, buffer }), [guests, hours, vibe, season, share, toast, buffer])
  const sections = useMemo(() => shoppingList(r, season), [r, season])

  const asText = () =>
    [
      `Party plan: ${guests} guests · ${hours} h · ${VIBES.find((v) => v.id === vibe)!.label} · ${season === 'warm' ? 'Warm' : 'Cool'} season`,
      `≈ ${r.total} drinks · ${r.ice} kg ice · ${r.bartenders} bartender${r.bartenders > 1 ? 's' : ''}`,
      ...sections.flatMap((s) => ['', s.title.toUpperCase(), ...s.lines.map(([a, b]) => `- ${a} (${b})`)]),
      '',
      'Made with the free Party Drink Calculator by Tharusha Fernando',
    ].join('\n')

  const copy = async () => {
    await navigator.clipboard.writeText(asText())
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
          <span className="ctrl-label">Event duration <b>{hours} h</b></span>
          <input type="range" min={1} max={10} step={0.5} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
        </label>
        <div className="ctrl">
          <span className="ctrl-label">Vibe</span>
          <div className="seg" role="radiogroup" aria-label="Vibe">
            {VIBES.map((v) => (
              <button key={v.id} role="radio" aria-checked={vibe === v.id} className={vibe === v.id ? 'on' : ''} onClick={() => setVibe(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="ctrl">
          <span className="ctrl-label">Season</span>
          <div className="seg" role="radiogroup" aria-label="Season">
            <button role="radio" aria-checked={season === 'warm'} className={season === 'warm' ? 'on' : ''} onClick={() => setSeason('warm')}>☀ Warm</button>
            <button role="radio" aria-checked={season === 'cool'} className={season === 'cool' ? 'on' : ''} onClick={() => setSeason('cool')}>❄ Cool</button>
          </div>
          <span className="small dim">
            {season === 'warm' ? 'More ice, water and beer; white wine, spritzes and mojitos.' : 'Stirred and brown spirits, more red wine, less ice.'}
          </span>
        </div>
        <details className="qr-more">
          <summary>Fine-tune</summary>
          <div className="drinks-form">
            <label className="ctrl">
              <span className="ctrl-label">Guests drinking alcohol <b>{Math.round(share * 100)}%</b></span>
              <input type="range" min={0.3} max={1} step={0.05} value={share} onChange={(e) => setShare(Number(e.target.value))} />
            </label>
            <div className="checks">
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
        </details>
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
        {sections.map((s) => (
          <div key={s.title} className="shop-section">
            <h3 className="shop-h">{s.title}</h3>
            <ul className="shop-list">
              {s.lines.map(([a, b]) => (
                <li key={a}>
                  <b>{a}</b>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="ws-actions row">
          <button className="btn btn-primary btn-sm" onClick={copy}>{copied ? 'Copied ✓' : 'Copy shopping list'}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => downloadBlob(new Blob([asText()], { type: 'text/plain' }), `party-shopping-list-${guests}-guests.txt`)}>
            Download .txt
          </button>
        </div>
        <p className="dim small">
          Based on {RULES.firstHour} drinks per guest in the first hour, then {RULES.perHour} per hour ({r.perGuest} each over {hours} h), 50 ml of
          spirit per cocktail and 70 cl bottles. Estimates, not promises: crowds vary.
        </p>
      </div>

      <a className="drinks-cta" href="./index.html#services">
        <span className="eyebrow amber">Private Bartending · Rome</span>
        <span className="drinks-cta-text">
          Rather enjoy your own party? I’ll bring the bar, the menu, the ice plan and the shaking arm.
        </span>
        <span className="drinks-cta-link">Book Private Bartending →</span>
      </a>
    </div>
  )
}
