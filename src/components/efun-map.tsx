import { useEffect, useRef } from 'react'
import { ExternalLink, Mail, Navigation, Phone } from 'lucide-react'
import { CONTACT, LOGO_MARK } from '~/components/layout'
import 'maplibre-gl/dist/maplibre-gl.css'
// v6 resolves its worker via import.meta.url, which breaks once Vite bundles it; hand it a built worker.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// From the Google Maps place link of Efun technology JSC.
const OFFICE: [number, number] = [105.7830686, 20.9833328]
const PLACE = 'https://maps.app.goo.gl/kU8FjXWC9HZH4ZAEA'
const DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${OFFICE[1]},${OFFICE[0]}`

// Recolor OpenFreeMap "positron" into a navy night map with sky roads.
function paint(map: import('maplibre-gl').Map) {
  for (const l of map.getStyle().layers) {
    const id = l.id
    const set = (k: string, v: unknown) => {
      try { map.setPaintProperty(id, k as never, v as never) } catch { /* property not on this layer */ }
    }
    if (l.type === 'background') set('background-color', '#071a3d')
    else if (l.type === 'fill') {
      if (id.includes('water')) set('fill-color', '#34507a')
      else if (id.includes('building')) { set('fill-color', '#0d2552'); set('fill-outline-color', '#16356e') }
      else set('fill-color', '#08204a')
    } else if (l.type === 'line') {
      if (id.includes('waterway')) set('line-color', '#34507a')
      else if (id.includes('boundary')) set('line-opacity', 0)
      else if (/motorway|major|trunk|primary/.test(id)) { set('line-color', '#8dd6f5'); set('line-opacity', 0.9) }
      else { set('line-color', '#3fa9e0'); set('line-opacity', 0.3) }
    } else if (l.type === 'symbol') {
      set('text-color', id.includes('highway') ? '#8dd6f5' : '#cbd5e1')
      set('text-halo-color', '#071a3d')
    }
  }
}

export function EfunMap() {
  const box = useRef<HTMLDivElement>(null)
  const hud = useRef<HTMLSpanElement>(null)
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current!
    let map: import('maplibre-gl').Map | undefined
    let dead = false
    let foldTimer = 0
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const ml = await import('maplibre-gl')
      if (dead) return
      ml.setWorkerUrl(workerUrl)
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      map = new ml.Map({
        container: el,
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: still ? OFFICE : [106, 16],
        zoom: still ? 15.5 : 1.6,
        cooperativeGestures: true,
        attributionControl: { compact: true }, // full credit line would sit on top of the address card on phones
      })
      // phones: the card covers the map's lower part and the fixed header its top — frame the camera (so the office
      // pin, for the fly-in and the still view alike) in the strip left between them, not half under the card
      if (el.clientWidth < 640) {
        const top = document.querySelector('header')?.offsetHeight ?? 0
        map.setPadding({ top, bottom: el.getBoundingClientRect().bottom - card.current!.getBoundingClientRect().top, left: 0, right: 0 })
      }
      map.on('style.load', () => {
        map!.setProjection({ type: 'globe' })
        paint(map!)
      })
      map.on('move', () => {
        const c = map!.getCenter()
        if (hud.current) hud.current.textContent = `${c.lat.toFixed(4)}°N  ${c.lng.toFixed(4)}°E`
      })
      // The compact credit line opens expanded and MapLibre folds it to its ⓘ on the first drag — which on phones
      // (two-finger pan, cooperativeGestures) hardly ever comes, leaving a white bar under the card. So it folds the
      // same way once the fly-in is over: shown while the map loads, one tap on ⓘ away after.
      const fold = () => el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
      map.once('load', () => {
        if (still) return void (foldTimer = window.setTimeout(fold, 6000))
        map!.flyTo({ center: OFFICE, zoom: 15.5, pitch: 45, bearing: -15, duration: 6000 })
        map!.once('moveend', fold)
      })
      const pin = document.createElement('div')
      pin.className = 'relative grid h-16 w-16 place-items-center'
      pin.innerHTML = `<span class="absolute inset-0 rounded-full bg-sky/40 motion-safe:animate-ping"></span><span class="absolute inset-3 rounded-full bg-sky/30 motion-safe:animate-ping [animation-delay:.6s]"></span><img src="${LOGO_MARK}" alt="" class="relative h-11 w-11 rounded-full bg-navy p-1 ring-2 ring-sky" />`
      new ml.Marker({ element: pin }).setLngLat(OFFICE).addTo(map)
    })
    io.observe(el)
    return () => { dead = true; clearTimeout(foldTimer); io.disconnect(); map?.remove() }
  }, [])

  // phones: both buttons share one row (each grows; nowrap keeps a label whole, a too-narrow screen wraps the row)
  const btn = 'inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-colors sm:min-h-11 sm:flex-none sm:gap-2 sm:px-4 sm:text-sm'
  const icon = 'size-3.5 shrink-0 sm:size-4'
  return (
    <section className="relative h-dvh min-h-[32rem] bg-navy">
      {/* maplibre sets position:relative on its container, so size it with h/w, not inset */}
      <div ref={box} role="region" aria-label={`Bản đồ văn phòng Efun Corp: ${CONTACT.address}`} className="h-full w-full" />
      <span ref={hud} aria-hidden className="pointer-events-none absolute right-4 top-4 rounded-md bg-navy/70 px-2 py-1 font-mono text-xs text-sky backdrop-blur" />
      {/* phones: a compact card (tighter padding, smaller type, contacts on one line) so the map keeps the screen;
          bottom-12 leaves the map's credit line / ⓘ below it clear. sm+: the roomier desktop card */}
      <div ref={card} className="absolute inset-x-3 bottom-12 rounded-xl border border-white/10 bg-navy/80 p-4 text-white shadow-2xl backdrop-blur-md sm:right-auto sm:bottom-8 sm:left-8 sm:max-w-md sm:rounded-2xl sm:bg-navy/75 sm:p-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-sky sm:text-xs sm:tracking-widest">Hạ cánh tại Efun</p>
        <p className="mt-1 text-sm font-semibold leading-snug sm:mt-2 sm:text-lg">{CONTACT.address}</p>
        {/* phones: py-1 keeps the links comfortable tap targets in the small type */}
        <ul className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-slate-300 sm:mt-4 sm:block sm:space-y-2 sm:text-sm sm:text-slate-200">
          <li><a href={`tel:${CONTACT.hotline.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 py-1 hover:text-sky sm:gap-2 sm:py-0"><Phone aria-hidden className={icon} /> {CONTACT.hotline}</a></li>
          <li><a href={`mailto:${CONTACT.email}`} className="inline-flex items-center gap-1.5 py-1 hover:text-sky sm:gap-2 sm:py-0"><Mail aria-hidden className={icon} /> {CONTACT.email}</a></li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2 sm:mt-5">
          <a href={DIRECTIONS} target="_blank" rel="noopener noreferrer" className={`${btn} bg-primary hover:bg-blue`}>
            <Navigation aria-hidden className={icon} /> Chỉ đường
          </a>
          <a href={PLACE} target="_blank" rel="noopener noreferrer" className={`${btn} border border-white/20 hover:bg-white/10`}>
            <ExternalLink aria-hidden className={icon} /> Mở Google Maps
          </a>
        </div>
      </div>
    </section>
  )
}
