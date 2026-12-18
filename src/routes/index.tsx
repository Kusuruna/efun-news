import { Suspense, lazy, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ChartColumn, CloudUpload, Database, Headset, MonitorSmartphone, ShieldCheck, Star, Trophy, Users, Zap } from 'lucide-react'
import { btnPrimary } from '~/components/ui'
import { CONTACT } from '~/components/layout'
import { STATS } from '~/lib/content'
import { getGames } from '~/lib/api'
import { safeUrl } from '~/lib/format'
import { getLenis } from '~/lib/lenis'
import type { Photo, Ui } from '~/components/story-3d'

export const Route = createFileRoute('/')({
  loader: async () => ({ games: (await getGames().catch(() => [])).filter((g) => safeUrl(g.logoUrl)).slice(0, 8) }),
  component: Home,
})

const Story3D = lazy(() => import('~/components/story-3d'))

// Community event photos (host must be on the /img proxy allowlist). Interleaved so both events spread across the
// constellation. ponytail: hard-coded list; move to the CMS (an "Sự kiện cộng đồng" category) once editors manage it.
const EVENT = 'https://cdn-img.efun.com.vn/efun-image/web-news/efun/web-efun/ofline2026'
const QAHT = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ src: `${EVENT}/offline-cdo-${k}.jpg`, caption: 'Quần Anh Hội Tụ' }))
// file names as uploaded: 1–3 "offline-", 4–10 "ofline-"
const HSLK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => ({ src: `${EVENT}/${k <= 3 ? 'offline' : 'ofline'}-jx1-${k}.jpg`, caption: 'Hoa Sơn Luận Kiếm' }))
const PHOTOS: Photo[] = HSLK.flatMap((h, k) => (QAHT[k] ? [h, QAHT[k]] : [h]))

type Chapter = { eyebrow: string; title: string; text: string; body?: ReactNode; wide?: boolean }
const N = 5

// Services: the 3D station reads `svc.on` (set by the tiles) to turn the matching module forward.
const SERVICES: Tile[] = [
  { icon: ChartColumn, title: 'Dịch vụ trực tuyến', text: 'Tư vấn, cung cấp và hỗ trợ giải pháp trực tuyến giúp doanh nghiệp tiếp cận khách hàng, thúc đẩy tăng trưởng doanh số.' },
  { icon: MonitorSmartphone, title: 'Lập trình trò chơi', text: 'Lập trình game trên mobile, PC và web. Đội ngũ Dev giàu kinh nghiệm, kết hợp cùng các đối tác nước ngoài.' },
  { icon: CloudUpload, title: 'Cloud Services', text: 'Tư vấn, cung cấp dịch vụ điện toán đám mây cho đối tác trong và ngoài nước; đối tác của các hệ thống cloud quốc tế.' },
  { icon: Database, title: 'Máy chủ, hosting', text: 'Hosting chất lượng cao, dedicated server giá hợp lý, hỗ trợ Firewall an toàn.' },
]
// Pick-one tile grid: the hovered/focused tile lights up (first by default) and only its description shows below —
// long copy without overflowing a one-screen chapter. Used by the services bar and the "why Efun" grid.
type Tile = { icon: typeof Star; title: string; text: string }
function Tiles({ items, cols, onPick, to }: { items: Tile[]; cols: string; onPick?: (k: number) => void; to?: '/service' }) {
  const [on, setOn] = useState(0)
  const id = useId()
  const pick = (k: number) => {
    setOn(k)
    onPick?.(k)
  }
  return (
    <>
      <ul className={`mt-8 grid grid-cols-2 gap-2 ${cols}`}>
        {items.map(({ icon: Icon, title }, k) => {
          const props = {
            onMouseEnter: () => pick(k),
            onFocus: () => pick(k),
            'aria-describedby': on === k ? id : undefined,
            className: `flex h-full w-full flex-col gap-3 rounded-xl border p-4 text-left transition-colors duration-300 ${on === k ? 'border-primary bg-primary text-white' : 'border-white/10 bg-white/5 text-slate-300 backdrop-blur-sm hover:text-white'}`,
          }
          const inner = (
            <>
              <Icon aria-hidden size={28} strokeWidth={1.5} className={`transition-transform duration-300 ${on === k ? 'scale-110' : ''}`} />
              <span className="font-display text-sm leading-snug font-semibold">{title}</span>
            </>
          )
          return (
            <li key={title}>
              {to ? <Link to={to} {...props}>{inner}</Link> : <button type="button" onClick={() => pick(k)} aria-pressed={on === k} {...props}>{inner}</button>}
            </li>
          )
        })}
      </ul>
      {/* key → remount → @starting-style fade for each new description */}
      <p key={on} id={id} className="mt-4 min-h-[3lh] text-slate-300 transition duration-300 starting:translate-y-1 starting:opacity-0">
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
  const wrap = useRef<HTMLDivElement>(null)
  const svc = useRef<Ui>({ on: 0, ally: 0, boost: false }).current // what the tiles/buttons have lit; read by the 3D scene
  const progress = useRef({ p: 0 }).current // read every frame by the canvas; no React re-render per scroll
  const [active, setActive] = useState(0)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true) // canvas is client-only
    let raf = 0
    const update = () => {
      raf = 0
      const r = wrap.current!.getBoundingClientRect()
      progress.p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)))
      setActive(Math.round(progress.p * (N - 1))) // bails out when unchanged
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
    const stops = () => [...wrap.current!.querySelectorAll('section')].map((s) => s.offsetTop + wrap.current!.offsetTop).concat(html.scrollHeight - innerHeight)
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
    let y0 = 0
    const onTouchStart = (e: TouchEvent) => void (y0 = e.touches[0].clientY)
    const onTouchMove = (e: TouchEvent) => e.preventDefault()
    const onTouchEnd = (e: TouchEvent) => {
      const dy = y0 - e.changedTouches[0].clientY
      if (Math.abs(dy) > 40) step(Math.sign(dy))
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
        <dl className="mt-8 grid grid-cols-3 gap-4">
          {STATS.map(([k, v]) => (
            <div key={k}>
              <dd className="font-display text-3xl font-bold tabular-nums text-sky md:text-4xl">{v}</dd>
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
      body: <Tiles items={SERVICES} cols="sm:grid-cols-4" to="/service" onPick={(k) => (svc.on = k)} />,
      wide: true,
    },
    {
      eyebrow: '03 · Game',
      title: 'MMORPG kinh điển',
      text: `Chuyên sâu dòng nhập vai có chiều sâu: bang hội, quốc chiến, cày cuốc bền bỉ.${games.length ? ` ${games.length} tựa game đang phát hành.` : ''}`,
      body: games.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2">
          {games.map((g) => {
            const href = safeUrl(g.domain)
            return (
              <li key={g.id}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-sm font-semibold transition hover:bg-white/10">
                    {g.name} <span aria-hidden className="ml-1">↗</span><span className="sr-only"> (mở tab mới)</span>
                  </a>
                ) : (
                  <span className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-sm">{g.name}</span>
                )}
              </li>
            )
          })}
        </ul>
      ),
    },
    {
      eyebrow: '04 · Cộng đồng',
      title: 'Từ trong game bước ra đời thực',
      text: 'Giải đấu Hoa Sơn Luận Kiếm, Big Offline Quần Anh Hội Tụ: tình anh em từ thế giới ảo được gắn kết ngoài đời.',
    },
    {
      eyebrow: '05 · Đồng hành',
      title: 'Đồng hành cùng mỗi chặng đường',
      text: 'Bạn có ý tưởng hợp tác? Đội ngũ Efun luôn sẵn sàng.',
      wide: true,
      body: (
        <>
          <Tiles items={REASONS} cols="sm:grid-cols-3" onPick={(k) => (svc.ally = k)} />
          {/* hovering the actions fires up every engine in the 3D fleet */}
          <div
            className="mt-4 flex flex-wrap gap-3"
            onMouseEnter={() => (svc.boost = true)}
            onMouseLeave={() => (svc.boost = false)}
            onFocus={() => (svc.boost = true)}
            onBlur={() => (svc.boost = false)}
          >
            <Link to="/contact-us" className={btnPrimary}>Liên hệ Efun</Link>
            <a href={`tel:${CONTACT.hotline.replace(/\s/g, '')}`} className="inline-flex h-12 items-center rounded-full border border-white/30 px-6 font-semibold transition hover:bg-white/10">
              Gọi {CONTACT.hotline}
            </a>
          </div>
        </>
      ),
    },
  ]

  return (
    <div ref={wrap} className="relative bg-navy text-white">
      <div className="sticky top-0 h-svh">{mounted && <Suspense fallback={null}><Story3D progress={progress} n={N} games={games} photos={PHOTOS} svc={svc} /></Suspense>}</div>

      {/* chapter dots: where am I + jump */}
      <nav aria-label="Chương" className="fixed top-1/2 right-4 z-30 -translate-y-1/2 md:right-8">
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
      <a href={`#ch-${N - 1}`} onClick={jump(N - 1)} className="fixed bottom-6 left-4 z-30 rounded-full border border-white/30 px-4 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/10 md:left-8">
        Bỏ qua ↓
      </a>

      {/* overlay lets the pointer through to the 3D (hover/click icons); only the text cards catch it */}
      <div className="pointer-events-none relative -mt-[100svh]">
        {chapters.map((c, k) => (
          <section key={k} id={`ch-${k}`} className={`flex min-h-svh snap-start items-center px-4 py-24 md:px-16 ${k % 2 ? 'md:justify-end' : ''}`}>
            <div
              className={`pointer-events-auto ${c.wide ? 'max-w-2xl' : 'max-w-lg'} rounded-2xl bg-navy/60 p-6 backdrop-blur-sm transition duration-700 md:bg-transparent md:p-0 md:backdrop-blur-none ${active === k ? 'opacity-100' : 'translate-y-6 opacity-0'} motion-reduce:translate-y-0 motion-reduce:opacity-100`}
            >
              <p className="eyebrow text-sky">{c.eyebrow}</p>
              {k ? <h2 className="mt-3 font-display text-3xl leading-tight font-extrabold uppercase md:text-5xl">{c.title}</h2> : <h1 className="mt-3 font-display text-4xl leading-tight font-extrabold uppercase md:text-6xl">{c.title}</h1>}
              <p className="mt-4 text-lg text-slate-300">{c.text}</p>
              {c.body}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
