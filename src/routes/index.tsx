import { Suspense, lazy } from 'react'
import { ClientOnly, Link, createFileRoute } from '@tanstack/react-router'
import type { Game } from '~/lib/types'
import { PILLARS } from '~/lib/content'
import { GameCard, Heading, JobCard, NewsCard, btnGhost, btnPrimary } from '~/components/ui'
import { CONTACT, LOGO_MARK } from '~/components/layout'
import { getArticles, getGames, getJobs } from '~/lib/api'

export const Route = createFileRoute('/')({
  loader: async () => {
    const [news, games, jobs] = await Promise.all([getArticles({ data: { limit: 3 } }), getGames(), getJobs({ data: {} })])
    return { news: news.data, games: games.slice(0, 8), jobs: jobs.slice(0, 3) }
  },
  component: Home,
})

const GamesOrbit3D = lazy(() => import('~/components/games-orbit-3d'))

const GameGrid = ({ games }: { games: Game[] }) => (
  <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{games.map((g) => <GameCard key={g.id} g={g} />)}</ul>
)

const STATS = [
  ['Người dùng', '480K+'],
  ['Khách hàng', '968'],
  ['Hài lòng', '99%'],
]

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
        <dl className="mx-auto grid max-w-site grid-cols-3 gap-8 px-4 py-12 md:px-8">
          {STATS.map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-slate-400">{k}</dt>
              <dd className="font-display text-4xl font-bold tabular-nums text-brand">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-site px-4 py-24 md:px-8">
        <Heading eyebrow="Lĩnh vực hoạt động" title="Bốn trụ cột của Efun" />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-xl border border-slate-200 p-6 transition hover:-translate-y-1 hover:shadow-xl">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-brand text-white"><Icon aria-hidden /></div>
              <h3 className="mt-5 font-display text-lg font-bold">{title}</h3>
              <p className="mt-2 text-slate-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {games.length > 0 && (
        <section className="bg-navy py-24 text-white">
          <div className="mx-auto max-w-site px-4 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Heading eyebrow="Games" title="Game đang phát hành" dark />
              <Link to="/games" className="inline-flex h-11 items-center rounded-full border border-white/30 px-5 font-semibold transition hover:bg-white/10">Tất cả game →</Link>
            </div>
            {/* 3D orbit on the client; the plain grid is the SSR/no-JS fallback (keeps links crawlable) */}
            <ClientOnly fallback={<GameGrid games={games} />}>
              <Suspense fallback={<GameGrid games={games} />}>
                <GamesOrbit3D games={games} />
              </Suspense>
            </ClientOnly>
          </div>
        </section>
      )}

      {news.length > 0 && (
        <section className="bg-slate-100 py-24">
          <div className="mx-auto max-w-site px-4 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Heading eyebrow="Tin tức & Sự kiện" title="Điểm tin Efun" />
              <Link to="/news" className={btnGhost}>Xem tất cả →</Link>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">{news.map((a) => <NewsCard key={a.id} a={a} />)}</div>
          </div>
        </section>
      )}

      {jobs.length > 0 && (
        <section className="mx-auto grid max-w-site gap-12 px-4 py-24 md:px-8 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <Heading eyebrow="Tuyển dụng" title={<>Cùng Efun <span className="text-primary">Crazy Thinking</span></>} />
            <p className="mt-5 text-lg text-slate-600">Môi trường trẻ, sản phẩm thật với hàng trăm nghìn người dùng. Chúng tôi tìm những người dám nghĩ khác.</p>
            <Link to="/careers" className={`${btnPrimary} mt-8`}>Xem tất cả vị trí</Link>
          </div>
          <div className="space-y-4">{jobs.map((j) => <JobCard key={j.id} j={j} />)}</div>
        </section>
      )}

      <section className="mx-auto max-w-site px-4 pb-24 md:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-brand px-8 py-16 text-center text-white md:py-20">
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
