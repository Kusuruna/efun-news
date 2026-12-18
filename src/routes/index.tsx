import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { PILLARS } from '~/lib/content'
import { Heading, OrbitPoster, JobCard, NewsCard, btnGhost, btnPrimary } from '~/components/ui'
import { CONTACT, LOGO_MARK } from '~/components/layout'
import { getArticles, getGames, getJobs } from '~/lib/api'
import type { Game } from '~/lib/types'
import { handoff } from '~/lib/orbit-handoff'

export const Route = createFileRoute('/')({
  loader: async () => {
    const [news, games, jobs] = await Promise.all([getArticles({ data: { limit: 3 } }), getGames(), getJobs({ data: {} })])
    return { news: news.data, games: games.slice(0, 8), jobs: jobs.slice(0, 3) }
  },
  component: Home,
})

const GamesOrbit3D = lazy(() => import('~/components/games-orbit-3d'))

// Poster on SSR / no-JS (links stay crawlable); the three.js chunk is only fetched once the section is near the viewport.
function LazyOrbit({ games }: { games: Game[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '800px 0px' })
    io.observe(ref.current!)
    return () => io.disconnect()
  }, [])
  const poster = <OrbitPoster games={games} />
  return <div ref={ref}>{near ? <Suspense fallback={poster}><GamesOrbit3D games={games} /></Suspense> : poster}</div>
}

// Faded artwork of the 2 lead games bleeding in from the left/right edges (VNG "Your Adventure" style). Video on desktop, still image on mobile.
// [webm (~1MB), mp4 fallback, poster] — muted (picture only), poster shows instantly / under reduced motion
const CDN = 'https://cdn-img.efun.com.vn/efun-image/web-news'
const GAME_ART = [
  [`${CDN}/efun/bg-loop.webm`, 'https://sukien.efun.vn/jx1/video/bg-loop.mp4', `${CDN}/jx1/jx1-efun-bg.jpg`], // left: JX1
  [`${CDN}/efun/1104.webm`, 'https://id.efun.vn/video/2026/1104.mp4?v=2', `${CDN}/cdo/cdo-efun-bg.jpg`], // right: CĐO
]
function GameArt() {
  return GAME_ART.map(([webm, mp4, poster], k) => <ArtVideo key={webm} webm={webm} mp4={mp4} poster={poster} right={k > 0} />)
}

// desktop: only fetch + play while on screen, pause off-screen. Mobile never loads the video, just the poster.
function ArtVideo({ webm, mp4, poster, right }: { webm: string; mp4: string; poster: string; right: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    // poster only (old still image) on mobile / tablet (< lg) and when the OS asks for reduced motion
    if (!v || !matchMedia('(min-width: 1024px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return v.pause()
      if (!v.src) v.src = v.canPlayType('video/webm; codecs="vp9"') ? webm : mp4
      v.muted = true // React doesn't apply the `muted` prop on hydration (react#10389); unmuted autoplay gets blocked
      v.play().catch((err) => console.warn('[game-art] video not playing, poster stays:', v.src, err)) // poster stays
    })
    io.observe(v)
    return () => io.disconnect()
  }, [webm, mp4])
  return (
    <video
      ref={ref}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      className={`game-art pointer-events-none absolute top-1/4 h-3/4 w-[42vw] object-cover ${right ? 'game-art--r right-0' : 'left-0'}`}
    />
  )
}

// mouse parallax: art drifts a few px opposite the pointer (CSS var read by .game-art)
const parallax = (e: React.PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', String((e.clientX - r.left) / r.width - 0.5))
  e.currentTarget.style.setProperty('--my', String((e.clientY - r.top) / r.height - 0.5))
}

// ponytail: mock names until the partner list is confirmed; swap each for { name, logo } + <img alt={name}> then
const PARTNERS = ['Garena', 'Efun', 'MBox', 'Google', 'Facebook', 'TikTok', 'AWS', 'Zalopay', 'Apple Store', 'Google Play']

// "Khám phá" characters, back row first (later ones paint on top). cls = position + size (md+ only; hidden on phones).
// JX1 art: transparent PNG cut-outs (figure sits in the right of the canvas) → left side, facing the centre.
// efun/*.jpg: black background → `lighten` blend melts the black into the navy without re-exporting the files.
const CHAR_CDN = 'https://cdn-img.efun.com.vn/efun-image/web-news'
const CHARACTERS = [
  { src: `${CHAR_CDN}/jx1/nhan-vat-2/per9.png`, cls: 'left-[3%] bottom-[36%] w-[24%]' },
  { src: `${CHAR_CDN}/efun/Quạt.jpg`, cls: 'right-[4%] bottom-[36%] w-[16%] mix-blend-lighten' },
  { src: `${CHAR_CDN}/jx1/nhan-vat-2/per7.png`, cls: 'left-[16%] bottom-[18%] w-[26%]' },
  { src: `${CHAR_CDN}/efun/Trường.jpg`, cls: 'right-[18%] bottom-[17%] w-[19%] mix-blend-lighten' },
  { src: `${CHAR_CDN}/jx1/nhan-vat-2/per11.png`, cls: '-left-[6%] bottom-[2%] w-[36%]' },
  { src: `${CHAR_CDN}/efun/AOO.jpg`, cls: '-right-[1%] bottom-[2%] w-[27%] mix-blend-lighten' },
]

const STATS = [
  ['Người dùng', '480K+'],
  ['Khách hàng', '968'],
  ['Hài lòng', '99%'],
]

// Khám phá → games hand-off: the big Efun mark rides the scroll down, shrinking onto the orbit's centre logo
// ([data-orbit-logo], pinned to the 3D logo at rest). Outside the orbit stage it is this DOM image; once it is fully
// inside, the 3D rig (logo + rings + icons) takes its exact position/size and rides the rest of the way, the orbit
// unfolding with the scroll (lib/orbit-handoff). Before JS / under reduced motion: logo sits at its start spot (cropped).
const EXPLORE_LOGO = 'pointer-events-none absolute -bottom-[38%] left-1/2 aspect-square w-[min(110vw,760px)] -translate-x-1/2'
function ExploreLogo() {
  const anchor = useRef<HTMLDivElement>(null)
  const logo = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const root = document.documentElement
    const update = () => {
      raf = 0
      const tgt = document.querySelector<HTMLElement>('[data-orbit-logo]')
      if (!tgt) return
      const a = anchor.current!.getBoundingClientRect()
      const section = anchor.current!.parentElement!.getBoundingClientRect()
      const t = tgt.getBoundingClientRect()
      const stage = tgt.parentElement!.getBoundingClientRect()
      // 0 while Khám phá's bottom is at/below the viewport bottom → 1 once the orbit logo is LAND of the way down the
      // viewport (≈ games section fully in view)
      const LAND = 0.72
      const p = Math.min(1, Math.max(0, (innerHeight - section.bottom) / (innerHeight * (1 - LAND) + t.top + t.height / 2 - section.bottom)))
      const e = p * p * (3 - 2 * p) // smoothstep
      // the travelling logo's top crosses the stage top here: from then on it fits in the canvas and 3D takes over
      const eIn = Math.min(0.95, Math.max(0, (stage.top - a.top) / (t.top - a.top)))
      const inStage = e > 0 && e >= eIn
      const size = a.width + (t.width - a.width) * e
      Object.assign(handoff, {
        active: true,
        pending: !inStage,
        x: (a.left + a.width / 2 - (t.left + t.width / 2)) * (1 - e),
        y: (a.top + a.height / 2 - (t.top + t.height / 2)) * (1 - e),
        s: size / t.width,
        i: inStage ? (e - eIn) / (1 - eIn) : 0,
      })
      const img = logo.current!
      img.style.transform = `translate(${(t.left - a.left) * e}px, ${(t.top - a.top) * e}px) scale(${size / a.width})`
      img.style.filter = `drop-shadow(0 0 80px rgba(63,169,224,${0.55 * (1 - e)}))` // glow fades: the 3D logo has none
      img.style.opacity = inStage ? '0' : '1'
      root.toggleAttribute('data-orbit-pending', !inStage) // static poster logo (before three.js loads) waits too
    }
    const onScroll = () => (raf ||= requestAnimationFrame(update))
    update()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      handoff.active = false
      root.removeAttribute('data-orbit-pending')
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [])
  return (
    <>
      <div ref={anchor} aria-hidden className={`invisible ${EXPLORE_LOGO}`} />
      <img
        ref={logo}
        src={LOGO_MARK}
        alt=""
        width={600}
        height={600}
        className={`${EXPLORE_LOGO} origin-top-left drop-shadow-[0_0_80px_rgba(63,169,224,.55)] will-change-transform`}
      />
    </>
  )
}

function Home() {
  const { news, games, jobs } = Route.useLoaderData() // jobs is [] when CAREERS_ENABLED=false
  return (
    <>
      <section className="relative overflow-hidden bg-navy pt-16 text-white">
        <div aria-hidden className="absolute -top-40 -right-40 h-[560px] w-[560px] rounded-full bg-brand opacity-30 blur-3xl" />
        <div aria-hidden className="absolute bottom-0 -left-32 h-80 w-80 rounded-full bg-deep opacity-40 blur-3xl" />
        <div className="relative mx-auto grid max-w-site items-center gap-10 px-4 py-20 md:grid-cols-2 md:px-8 md:py-28">
          <div>
            <p className="eyebrow text-sky">Crazy Thinking</p>
            <h1 className="mt-4 font-display text-4xl leading-tight font-extrabold uppercase md:text-6xl">
              Phát triển và phát hành <span className="text-brand">game online</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-300">
              Công Ty Cổ Phần Efun là đối tác cùng phát triển các hệ thống nền của các trò chơi trực tuyến với nhiều công ty lớn trên thế giới.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/games" className={btnPrimary}>Khám phá game</Link>
              <Link to="/service" className="inline-flex h-12 items-center rounded-full border border-white/30 px-7 font-semibold transition hover:bg-white/10">Dịch vụ</Link>
            </div>
          </div>
          <img src={LOGO_MARK} alt="" width={600} height={600} className="mx-auto w-full max-w-md drop-shadow-[0_20px_60px_rgba(63,169,224,.45)]" />
        </div>
      </section>

      <section aria-label="Số liệu" className="border-t border-white/10 bg-navy text-white">
        <dl className="reveal-kids mx-auto grid max-w-site grid-cols-3 gap-8 px-4 py-12 md:px-8">
          {STATS.map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-slate-400">{k}</dt>
              <dd className="font-display text-4xl font-bold tabular-nums text-brand">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* "Khám phá": the Efun mark is the planet rising from the bottom edge (cropped), characters around it.
          On scroll it shrinks into the next section, where the same mark sits at the centre of the games orbit. */}
      {/* one navy backdrop for both sections (no seam); the logo overflows Khám phá into the games section */}
      <div className="bg-navy">
      <section className="relative flex min-h-[720px] flex-col items-center overflow-x-clip px-4 pt-12 text-center text-white motion-reduce:overflow-hidden md:min-h-[860px]">
        <p className="eyebrow relative text-sky">Crazy Thinking</p>
        <h2 className="reveal relative mt-4 font-display text-5xl leading-none font-extrabold uppercase md:text-7xl">
          Khám phá <span className="text-brand">Efun Corp</span>
        </h2>
        <p className="reveal relative mt-6 max-w-xl text-lg text-slate-300">
          Công Ty Cổ Phần Efun là đối tác cùng phát triển các hệ thống nền của các trò chơi trực tuyến với nhiều công ty lớn trên thế giới.
        </p>
        <ExploreLogo />
        {CHARACTERS.map(({ src, cls }) => (
          <img key={src} src={src} alt="" loading="lazy" decoding="async" className={`pointer-events-none absolute hidden h-auto md:block ${cls}`} />
        ))}
      </section>

      {games.length > 0 && (
        <section className="relative min-h-svh overflow-hidden pt-24 pb-40 text-white" onPointerMove={parallax}>
          {/* depth lighting: blue core light behind the orbit + dark vignette at the edges; top faded out so it joins Khám phá */}
          <div aria-hidden className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,#000_30%)] bg-[radial-gradient(ellipse_40%_45%_at_50%_62%,rgba(63,169,224,.35),transparent_70%),radial-gradient(ellipse_70%_60%_at_50%_100%,rgba(30,90,180,.35),transparent_70%),radial-gradient(ellipse_at_center,transparent_45%,rgba(2,8,24,.6))]" />
          <GameArt />
          <div className="relative mx-auto max-w-site px-4 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Heading eyebrow="Games" title="Game đang phát hành" dark />
              <Link to="/games" className="inline-flex h-11 items-center rounded-full border border-white/30 px-5 font-semibold transition hover:bg-white/10">Tất cả game →</Link>
            </div>
            <LazyOrbit games={games} />
          </div>
        </section>
      )}
      </div>

      <section className="mx-auto max-w-site px-4 py-24 md:px-8">
        <Heading eyebrow="Lĩnh vực hoạt động" title="Bốn trụ cột của Efun" />
        <div className="reveal-kids mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-xl border border-slate-200 p-6 transition hover:-translate-y-1 hover:shadow-xl">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-brand text-white"><Icon aria-hidden /></div>
              <h3 className="mt-5 font-display text-lg font-bold">{title}</h3>
              <p className="mt-2 text-slate-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {news.length > 0 && (
        <section className="bg-slate-100 py-24">
          <div className="mx-auto max-w-site px-4 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Heading eyebrow="Tin tức & Sự kiện" title="Điểm tin Efun" />
              <Link to="/news" className={btnGhost}>Xem tất cả →</Link>
            </div>
            <div className="reveal-kids mt-12 grid gap-6 md:grid-cols-3">{news.map((a) => <NewsCard key={a.id} a={a} />)}</div>
          </div>
        </section>
      )}

      <section aria-label="Đối tác" className="overflow-hidden border-t border-slate-200 bg-white py-20">
        <div className="text-center"><Heading eyebrow="Partners" title="Đối tác" /></div>
        {/* list twice + per-item padding (not gap) so -50% lands exactly on the copy: seamless loop; pauses on hover.
            mask on a static wrapper (not the moving list) fades the edges instead of a hard crop */}
        <div className="reveal mt-12 motion-safe:[mask-image:linear-gradient(to_right,transparent,#000_10%,#000_90%,transparent)]">
          <ul className="marquee flex w-max">
            {[...PARTNERS, ...PARTNERS].map((p, k) => (
              <li key={k} aria-hidden={k >= PARTNERS.length || undefined} className="pr-5">
                <div className="grid h-20 w-44 place-items-center rounded-xl border border-slate-200 bg-slate-50 font-display text-lg font-bold text-slate-500 transition duration-200 hover:border-blue/50 hover:bg-white hover:text-primary hover:shadow-lg hover:shadow-blue/10">
                  {p}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {jobs.length > 0 && (
        <section className="mx-auto grid max-w-site gap-12 px-4 py-24 md:px-8 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <Heading eyebrow="Tuyển dụng" title={<>Cùng Efun <span className="text-primary">Crazy Thinking</span></>} />
            <p className="mt-5 text-lg text-slate-600">Môi trường trẻ, sản phẩm thật với hàng trăm nghìn người dùng. Chúng tôi tìm những người dám nghĩ khác.</p>
            <Link to="/careers" className={`${btnPrimary} mt-8`}>Xem tất cả vị trí</Link>
          </div>
          <div className="reveal-kids space-y-4">{jobs.map((j) => <JobCard key={j.id} j={j} />)}</div>
        </section>
      )}

      <section className="mx-auto max-w-site px-4 pb-24 md:px-8">
        <div className="reveal relative overflow-hidden rounded-3xl bg-brand px-8 py-16 text-center text-white md:py-20">
          <div aria-hidden className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-white/10" />
          <h2 className="relative font-display text-3xl font-extrabold uppercase md:text-5xl">Không giới hạn. Không điểm dừng.</h2>
          <p className="relative mx-auto mt-4 max-w-2xl text-lg text-white/90">Bạn có ý tưởng hợp tác hoặc cần giải pháp? Đội ngũ Efun luôn sẵn sàng.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <a href={`tel:${CONTACT.hotline.replace(/\s/g, '')}`} className="inline-flex h-12 items-center rounded-full bg-white px-7 font-semibold text-deep transition hover:bg-sky">Gọi {CONTACT.hotline}</a>
            <Link to="/contact-us" className="inline-flex h-12 items-center rounded-full border border-white/60 px-7 font-semibold transition hover:bg-white/10">Liên hệ</Link>
          </div>
        </div>
      </section>
    </>
  )
}
