import { Suspense, lazy, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, createFileRoute, useLoaderData } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Headset, ShieldCheck, Star, Trophy, Users, Zap } from 'lucide-react'
import { btnPrimary } from '~/components/ui'
import { PHOTOS, SERVICES, STATS } from '~/lib/content'
import { getGames } from '~/lib/api'
import { safeUrl } from '~/lib/format'
import { getLenis } from '~/lib/lenis'
import type { Ui } from '~/components/story-3d'

export const Route = createFileRoute('/')({
  loader: async () => ({ games: (await getGames().catch(() => [])).filter((g) => safeUrl(g.logoUrl)).slice(0, 8) }),
  component: Home,
})

const Story3D = lazy(() => import('~/components/story-3d'))


type Chapter = { eyebrow: string; title: string; text: string; body?: ReactNode; wide?: boolean }
const N = 5

// Phones / short screens: a one-line row you swipe sideways (touch-pan-x: the browser takes a sideways swipe as the
// row's from the first move; the chapter swipe in Home leaves it alone). The side that still has more fades out
// (--l / --r on the swipe-fade mask, styles.css) and gets a ‹ / › button that pages the row, for whoever does not
// think to swipe. Roomy screens lay it out as a grid / wrapped list: nothing overflows, no fade, no buttons.
function SwipeRow({ className, outer, children }: { className: string; outer: string; children: ReactNode }) {
  const ul = useRef<HTMLUListElement>(null)
  const [more, setMore] = useState({ l: false, r: false })
  useEffect(() => {
    const el = ul.current!
    const edges = () => {
      const l = el.scrollLeft > 4
      const r = el.scrollWidth - el.clientWidth - el.scrollLeft > 4
      el.style.setProperty('--l', l ? '1.5rem' : '0px')
      el.style.setProperty('--r', r ? '2.5rem' : '0px')
      setMore((m) => (m.l === l && m.r === r ? m : { l, r }))
    }
    edges()
    el.addEventListener('scroll', edges, { passive: true })
    const ro = new ResizeObserver(edges)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', edges)
      ro.disconnect()
    }
  }, [])
  const page = (dir: number) => ul.current!.scrollBy({ left: dir * ul.current!.clientWidth * 0.7, behavior: 'smooth' })
  const arrow = (dir: number, show: boolean) => (
    <button
      type="button"
      tabIndex={-1} // keyboard users tab through the items themselves (each slides into view on focus)
      aria-hidden
      onClick={() => page(dir)}
      className={`absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-navy/90 text-white shadow-lg backdrop-blur transition-opacity duration-200 roomy:hidden ${dir < 0 ? '-left-2' : '-right-2'} ${show ? '' : 'pointer-events-none opacity-0'}`}
    >
      {dir < 0 ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
    </button>
  )
  return (
    <div data-swipe-x className={`relative ${outer}`}>
      <ul ref={ul} className={`no-scrollbar swipe-fade relative -mx-1 flex touch-pan-x snap-x gap-2 overflow-x-auto overscroll-x-contain px-1 roomy:touch-auto ${className}`}>
        {children}
      </ul>
      {arrow(-1, more.l)}
      {arrow(1, more.r)}
    </div>
  )
}
// slide a tapped / focused item fully into its row (only the row scrolls, never the page). The row is the item's
// offsetParent (relative), so offsetLeft is already in the row's scroll coordinates.
const reveal = (li: HTMLElement) => {
  const row = li.parentElement!
  const l = li.offsetLeft
  if (l < row.scrollLeft || l + li.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: l - 4, behavior: 'smooth' })
}

// Services (SERVICES, content.ts): the 3D station reads `svc.on` (set by the tiles) to turn the matching module forward.
// Pick-one tile grid: the hovered/focused tile lights up (first by default) and only its description shows below —
// long copy without overflowing a one-screen chapter. Used by the services bar and the "why Efun" grid.
type Tile = { icon: typeof Star; title: string; text: string }
function Tiles({ items, cols, onPick }: { items: Tile[]; cols: string; onPick?: (k: number) => void }) {
  const [on, setOn] = useState(0)
  const id = useId()
  const pick = (k: number) => {
    setOn(k)
    onPick?.(k)
  }
  return (
    <>
      {/* roomy screens: a grid. Phones / short screens: one swipeable row (snaps per tile), so the card stays short
          and the 3D above it keeps its room */}
      <SwipeRow outer="mt-4 roomy:mt-8" className={`snap-mandatory roomy:mx-0 roomy:grid roomy:overflow-visible roomy:px-0 ${cols}`}>
        {items.map(({ icon: Icon, title }, k) => {
          const props = {
            onMouseEnter: () => pick(k),
            onFocus: () => pick(k),
            'aria-describedby': on === k ? id : undefined,
            className: `flex h-full w-full items-center gap-2 rounded-xl border p-3 text-left roomy:flex-col roomy:items-start roomy:gap-3 roomy:p-4 transition-colors duration-300 ${on === k ? 'border-primary bg-primary text-white' : 'border-white/10 bg-white/5 text-slate-300 backdrop-blur-sm hover:text-white'}`,
          }
          const inner = (
            <>
              <Icon aria-hidden size={28} strokeWidth={1.5} className={`size-5 shrink-0 roomy:size-7 transition-transform duration-300 ${on === k ? 'scale-110' : ''}`} />
              <span className="font-display text-sm leading-snug font-semibold">{title}</span>
            </>
          )
          return (
            // ~2⅓ tiles per phone row: the next one peeks in
            <li key={title} className="w-[42%] max-w-44 min-w-36 shrink-0 snap-start roomy:w-auto roomy:max-w-none">
              <button
                type="button"
                onClick={(e) => {
                  pick(k)
                  reveal(e.currentTarget.parentElement!)
                }}
                aria-pressed={on === k}
                {...props}
              >
                {inner}
              </button>
            </li>
          )
        })}
      </SwipeRow>
      {/* key → remount → @starting-style fade for each new description */}
      <p key={on} id={id} className="mt-3 min-h-[2lh] text-sm text-slate-300 roomy:mt-4 roomy:min-h-[3lh] roomy:text-base transition duration-300 starting:translate-y-1 starting:opacity-0">
        {items[on].text}
      </p>
    </>
  )
}

// "Why Efun": six promises shown right before the contact buttons
const REASONS: Tile[] = [
  { icon: Star, title: 'Chất lượng dịch vụ', text: 'Đáp ứng tối đa yêu cầu của khách hàng với tiêu chuẩn quốc tế.' },
  { icon: Users, title: 'Đội ngũ lãnh đạo', text: 'Giàu kinh nghiệm trong lĩnh vực game và công nghệ với nhiều năm thực chiến.' },
  { icon: Headset, title: 'Hỗ trợ 24/7', text: 'Tiếp nhận và xử lý mọi vấn đề kịp thời, không để khách hàng phải đợi lâu.' },
  { icon: Zap, title: 'Chi phí hợp lý', text: 'Dẫn đầu về chất lượng với chi phí cạnh tranh, mang lại giá trị tốt nhất.' },
  { icon: Trophy, title: 'Quy trình làm việc', text: 'Chuyên nghiệp, bài bản, giao sản phẩm đúng tiến độ cam kết.' },
  { icon: ShieldCheck, title: 'Cam kết', text: 'Luôn cam kết chất lượng và chuyên nghiệp trong từng sản phẩm và dịch vụ.' },
]

function Home() {
  const { games } = Route.useLoaderData()
  const { careers } = useLoaderData({ from: '__root__' })
  const wrap = useRef<HTMLDivElement>(null)
  const svc = useRef<Ui>({ on: 0, ally: 0, boost: false }).current // what the tiles/buttons have lit; read by the 3D scene
  const progress = useRef({ p: 0 }).current // read every frame by the canvas; no React re-render per scroll
  const [active, setActive] = useState(0)
  const [past, setPast] = useState(false) // story scrolled away (footer in view): the chapter dots step aside
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true) // canvas is client-only
    let raf = 0
    const update = () => {
      raf = 0
      const r = wrap.current!.getBoundingClientRect()
      progress.p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)))
      setActive(Math.round(progress.p * (N - 1))) // bails out when unchanged
      setPast(r.bottom < innerHeight * 0.75)
    }
    const onScroll = () => (raf ||= requestAnimationFrame(update))
    update()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [progress])

  // Full-page stepping: one wheel gesture / swipe / key = exactly one chapter, eased by Lenis — no flying past a
  // chapter. Stops = each chapter's top + the page end (footer). Under reduced motion (no Lenis): native CSS snap.
  const goTo = useRef<(k: number) => void>(() => {})
  useEffect(() => {
    const lenis = getLenis()
    const html = document.documentElement
    if (!lenis) {
      html.style.scrollSnapType = 'y mandatory'
      goTo.current = (k) => wrap.current!.querySelectorAll('section')[k]?.scrollIntoView()
      return () => void (html.style.scrollSnapType = '')
    }
    lenis.options.virtualScroll = () => false // Lenis ignores wheel/touch here (we drive every move); scrollTo still works
    // a chapter taller than the screen (phones) gets a second stop at its bottom, so nothing in it is skipped
    const stops = () =>
      [...wrap.current!.querySelectorAll('section')]
        .flatMap((s) => {
          const y = s.offsetTop + wrap.current!.offsetTop
          return s.offsetHeight > innerHeight + 8 ? [y, y + s.offsetHeight - innerHeight] : [y]
        })
        .concat(html.scrollHeight - innerHeight)
    let moving = false
    const to = (i: number) => {
      const s = stops()
      i = Math.max(0, Math.min(s.length - 1, i))
      moving = true
      lenis.scrollTo(s[i], { lock: true, duration: 1.1, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), onComplete: () => void (moving = false) })
    }
    const step = (dir: number) => {
      if (moving) return
      const s = stops()
      const cur = s.reduce((best, y, i) => (Math.abs(y - scrollY) < Math.abs(s[best] - scrollY) ? i : best), 0)
      if (s[cur + dir] !== undefined) to(cur + dir)
    }
    goTo.current = to
    // wheel: a trackpad flick fires a long tail of events; one step per gesture, re-armed after 180ms of quiet
    let armed = true
    let quiet = 0
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      clearTimeout(quiet)
      quiet = window.setTimeout(() => (armed = true), 180)
      if (!armed || Math.abs(e.deltaY) < 2) return
      armed = false
      step(Math.sign(e.deltaY))
    }
    let x0 = 0
    let y0 = 0
    let multi = false // a pinch is never a chapter swipe, even when its last finger lifts
    let row = false // started on a sideways swipe row (tiles, game pills)
    let axis: '' | 'x' | 'y' = ''
    const onTouchStart = (e: TouchEvent) => {
      multi = e.touches.length > 1
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
      row = !!(e.target as Element).closest?.('[data-swipe-x]')
      axis = ''
    }
    // pinch-zoomed in → touch is the reader's again (pan around, no chapter jumps); 2 fingers: pinch-zoom stays.
    // On a swipe row the first move picks the axis: sideways → the row scrolls natively; up/down → chapter step.
    const zoomed = () => (visualViewport?.scale ?? 1) > 1.01
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1 || zoomed()) return
      if (!axis) axis = Math.abs(e.touches[0].clientX - x0) > Math.abs(e.touches[0].clientY - y0) ? 'x' : 'y'
      if (!(row && axis === 'x')) e.preventDefault()
    }
    const onTouchEnd = (e: TouchEvent) => {
      const dy = y0 - e.changedTouches[0].clientY
      if (Math.abs(dy) > 40 && !multi && !zoomed() && !(row && axis === 'x')) step(Math.sign(dy))
    }
    const KEYS: Record<string, number> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      const dir = e.key === ' ' ? (e.shiftKey ? -1 : 1) : KEYS[e.key]
      if (dir) {
        e.preventDefault()
        step(dir)
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault()
        to(e.key === 'Home' ? 0 : Infinity)
      }
    }
    addEventListener('wheel', onWheel, { passive: false })
    addEventListener('touchstart', onTouchStart, { passive: true })
    addEventListener('touchmove', onTouchMove, { passive: false })
    addEventListener('touchend', onTouchEnd)
    addEventListener('keydown', onKey)
    return () => {
      clearTimeout(quiet)
      lenis.options.virtualScroll = undefined
      removeEventListener('wheel', onWheel)
      removeEventListener('touchstart', onTouchStart)
      removeEventListener('touchmove', onTouchMove)
      removeEventListener('touchend', onTouchEnd)
      removeEventListener('keydown', onKey)
    }
  }, [])
  const jump = (k: number) => (e: React.MouseEvent) => {
    e.preventDefault()
    goTo.current(k)
  }

  // Text lives in the DOM (crawlable, screen-reader friendly); the canvas behind only illustrates it.
  const chapters: Chapter[] = [
    {
      eyebrow: '01 · Về Efun',
      title: 'Efun - Crazy Thinking: Nơi ý tưởng bắt đầu',
      text: 'Biến những ý tưởng táo bạo thành trải nghiệm giải trí đỉnh cao và giải pháp công nghệ đột phá.',
      body: (
        <dl className="mt-6 grid grid-cols-3 gap-4 md:mt-8">
          {STATS.map(([k, v]) => (
            <div key={k}>
              <dd className="font-display text-2xl font-bold tabular-nums text-sky sm:text-3xl md:text-4xl short:text-2xl">{v}</dd>
              <dt className="text-sm text-slate-400">{k}</dt>
            </div>
          ))}
        </dl>
      ),
    },
    {
      eyebrow: '02 · Dịch vụ',
      title: 'Công nghệ & dịch vụ số',
      text: 'Phát hành game G1 được cấp phép, cùng nền tảng do Efun tự xây dựng.',
      body: <Tiles items={SERVICES} cols="roomy:grid-cols-4" onPick={(k) => (svc.on = k)} />,
      wide: true,
    },
    {
      eyebrow: '03 · Game',
      title: 'MMORPG kinh điển',
      text: `Chuyên sâu dòng nhập vai có chiều sâu: bang hội, quốc chiến, cày cuốc bền bỉ.${games.length ? ` ${games.length} tựa game đang phát hành.` : ''}`,
      body: games.length > 0 && (
        // phones / short screens: one swipeable row of pills instead of five wrapped lines
        <SwipeRow outer="mt-4 roomy:mt-6" className="roomy:mx-0 roomy:flex-wrap roomy:overflow-visible roomy:px-0">
          {games.map((g) => {
            const href = safeUrl(g.domain)
            return (
              <li key={g.id} className="shrink-0 snap-start" onFocus={(e) => reveal(e.currentTarget)}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-sm font-semibold whitespace-nowrap transition hover:bg-white/10">
                    {g.name} <span aria-hidden className="ml-1">↗</span><span className="sr-only"> (mở tab mới)</span>
                  </a>
                ) : (
                  <span className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-sm whitespace-nowrap">{g.name}</span>
                )}
              </li>
            )
          })}
        </SwipeRow>
      ),
    },
    {
      eyebrow: '04 · Cộng đồng',
      title: 'Từ trong game bước ra đời thực',
      text: 'Giải đấu Hoa Sơn Luận Kiếm, Big Offline Quần Anh Hội Tụ: tình anh em từ thế giới ảo được gắn kết ngoài đời. Di chuột hoặc chạm vào từng ngôi sao để xem lại khoảnh khắc.',
    },
    {
      eyebrow: '05 · Đồng hành',
      title: 'Đồng hành cùng mỗi chặng đường',
      text: 'Bạn có ý tưởng hợp tác? Đội ngũ Efun luôn sẵn sàng.',
      wide: true,
      body: (
        <>
          <Tiles items={REASONS} cols="roomy:grid-cols-3" onPick={(k) => (svc.ally = k)} />
          {/* hovering the actions fires up every engine in the 3D fleet. Phones: both buttons share one row */}
          <div
            className="mt-2 flex gap-3 roomy:mt-4 max-sm:[&>a]:h-11 max-sm:[&>a]:flex-1 max-sm:[&>a]:px-3 max-sm:[&>a]:text-sm"
            onMouseEnter={() => (svc.boost = true)}
            onMouseLeave={() => (svc.boost = false)}
            onFocus={() => (svc.boost = true)}
            onBlur={() => (svc.boost = false)}
          >
            <Link to="/contact-us" className={btnPrimary}>Liên hệ Efun</Link>
            {/* careers page can be switched off in site config → no button rather than a 404 */}
            {careers && (
              <Link to="/careers" className="inline-flex h-12 items-center rounded-full border border-white/30 px-6 font-semibold transition hover:bg-white/10">
                Nhập hội Efun
              </Link>
            )}
          </div>
        </>
      ),
    },
  ]

  return (
    <div ref={wrap} className="relative overflow-x-clip bg-navy text-white">
      <div className="sticky top-0 h-svh">{mounted && <Suspense fallback={null}><Story3D progress={progress} n={N} games={games} photos={PHOTOS} svc={svc} /></Suspense>}</div>

      {/* chapter dots: where am I + jump */}
      <nav aria-label="Chương" inert={past} className={`fixed top-1/2 right-4 z-30 -translate-y-1/2 transition-opacity duration-300 md:right-8 ${past ? 'opacity-0' : ''}`}>
        <ol className="space-y-3">
          {chapters.map((c, k) => (
            <li key={k}>
              <a href={`#ch-${k}`} onClick={jump(k)} aria-label={c.eyebrow} aria-current={active === k ? 'step' : undefined} className="grid h-6 w-6 place-items-center">
                <span className={`block rounded-full transition-all duration-300 ${active === k ? 'h-3 w-3 bg-sky' : 'h-2 w-2 bg-white/40'}`} />
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <a href={`#ch-${N - 1}`} onClick={jump(N - 1)} hidden={active === N - 1} className="fixed bottom-6 left-4 z-30 rounded-full border border-white/30 px-4 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/10 md:left-8 short:hidden">
        Bỏ qua ↓
      </a>

      {/* overlay lets the pointer through to the 3D (hover/click icons); only the text cards catch it */}
      <div className="pointer-events-none relative -mt-[100svh]">
        {chapters.map((c, k) => (
          // `side` / `short`: see styles.css. The 3D camera measures this card to frame around it (story-3d freeZone).
          <section key={k} id={`ch-${k}`} className={`flex min-h-svh snap-start items-end pt-24 pr-10 pb-20 pl-4 side:items-center side:px-16 side:py-24 short:pt-20 short:pb-6 ${k % 2 ? 'side:justify-end' : ''}`}>
            {/* on small desktops the text column narrows (vw cap) so the 3D beside it keeps room */}
            <div
              className={`pointer-events-auto w-full ${c.wide ? 'max-w-2xl side:max-w-[min(42rem,48vw)]' : 'max-w-lg side:max-w-[min(32rem,40vw)]'} rounded-2xl bg-navy/60 p-5 backdrop-blur-sm transition duration-700 side:bg-transparent side:p-0 side:backdrop-blur-none ${active === k ? 'opacity-100' : 'translate-y-6 opacity-0'} motion-reduce:translate-y-0 motion-reduce:opacity-100`}
            >
              <p className="eyebrow text-sky">{c.eyebrow}</p>
              {k ? <h2 className="mt-2 font-display text-2xl leading-tight font-extrabold uppercase sm:mt-3 sm:text-3xl md:text-5xl short:text-2xl">{c.title}</h2> : <h1 className="mt-2 font-display text-3xl leading-tight font-extrabold uppercase sm:mt-3 sm:text-4xl md:text-6xl short:text-3xl">{c.title}</h1>}
              <p className="mt-3 text-sm text-slate-300 sm:mt-4 sm:text-base md:text-lg short:mt-2 short:text-sm">{c.text}</p>
              {c.body}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
