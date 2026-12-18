import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { MapPin, Clock, Users } from 'lucide-react'
import type { ArticleSummary, Game, Job } from '~/lib/types'
import { EMPLOYMENT_LABEL, formatDate, safeUrl } from '~/lib/format'
import { LOGO_MARK } from './layout'

// Static stand-in for the 3D orbit's logo: same spot + size as the WebGL logo (4.4 units / visible height per FitCamera
// at each breakpoint), so SSR → three.js crossfades without a jump.
export const OrbitLogo = ({ className = '' }: { className?: string }) => (
  <img
    data-orbit-logo // landing spot for the "Khám phá" logo's scroll hand-off (index.tsx ExploreLogo)
    src={LOGO_MARK}
    alt=""
    width={600}
    height={600}
    className={`pointer-events-none absolute top-1/2 left-1/2 h-[28%] w-auto -translate-1/2 md:h-[37%] lg:h-[40%] ${className}`}
  />
)

// SSR / no-JS / while three.js loads: orbit-sized box with the logo; links kept for crawlers + screen readers.
export const OrbitPoster = ({ games }: { games: Game[] }) => (
  <div className="relative h-[360px] md:h-[560px] lg:h-[640px]">
    <OrbitLogo />
    <ul className="sr-only">
      {games.map((g) => (
        <li key={g.id}>
          <a href={safeUrl(g.domain) ?? undefined}>{g.name}</a>
        </li>
      ))}
    </ul>
  </div>
)

export const btnPrimary =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-7 font-semibold text-white shadow-lg shadow-blue/30 transition hover:brightness-110'
export const btnGhost =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-slate-300 px-5 font-semibold transition hover:border-primary hover:text-primary'

export function Heading({ eyebrow, title, dark, as: H = 'h2' }: { eyebrow: string; title: ReactNode; dark?: boolean; as?: 'h1' | 'h2' }) {
  return (
    <div className="reveal">
      <p className={`eyebrow ${dark ? 'text-sky' : 'text-blue'}`}>{eyebrow}</p>
      <H className="mt-3 font-display text-3xl font-extrabold uppercase md:text-5xl">{title}</H>
    </div>
  )
}

/** Dark page banner used by inner pages (offsets the fixed header). */
export function PageHero({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-navy pt-16 text-white">
      <div aria-hidden className="absolute -top-40 -right-40 h-[480px] w-[480px] rounded-full bg-brand opacity-25 blur-3xl" />
      <div className="relative mx-auto max-w-site px-4 py-16 md:px-8 md:py-20">
        <Heading eyebrow={eyebrow} title={title} dark as="h1" />
        {children && <div className="mt-5 max-w-2xl text-lg text-slate-300">{children}</div>}
      </div>
    </section>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">{children}</p>
)

export function Html({ html }: { html: string }) {
  // html is sanitized server-side in lib/api.ts
  return <div className="prose prose-slate max-w-none prose-a:text-primary prose-img:rounded-xl" dangerouslySetInnerHTML={{ __html: html }} />
}

export function NewsCard({ a }: { a: ArticleSummary }) {
  return (
    <Link to="/news/$slug" params={{ slug: a.slug }} className="group flex flex-col overflow-hidden rounded-xl bg-white shadow-sm transition hover:shadow-xl">
      <div className="relative aspect-video overflow-hidden bg-brand">
        {a.thumbnailUrl ? (
          <img src={a.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <img src={LOGO_MARK} alt="" width={96} height={96} className="absolute inset-0 m-auto h-24 w-24 opacity-40 transition group-hover:scale-110" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center gap-3 text-sm">
          {a.category && <span className="rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">{a.category.name}</span>}
          <time dateTime={a.publishedAt} className="text-slate-500">{formatDate(a.publishedAt)}</time>
        </div>
        <h3 className="mt-4 font-display text-lg leading-snug font-bold transition group-hover:text-primary">{a.title}</h3>
        {a.excerpt && <p className="mt-2 line-clamp-2 text-slate-600">{a.excerpt}</p>}
      </div>
    </Link>
  )
}

export function JobCard({ j }: { j: Job }) {
  return (
    <Link
      to="/careers/$slug"
      params={{ slug: j.slug }}
      className="group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 transition hover:border-primary hover:shadow-lg sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <span className="text-xs font-semibold tracking-wider text-blue uppercase">{j.category.name}</span>
        <h3 className="mt-1 font-display text-lg font-bold transition group-hover:text-primary">{j.title}</h3>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
          <span>{j.salaryRange}</span>
          <span className="inline-flex items-center gap-1"><Users size={14} aria-hidden /> SL: {j.quantity}</span>
          <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden /> Hạn: {formatDate(j.deadlineAt)}</span>
        </p>
      </div>
      <div className="flex shrink-0 gap-2 text-sm">
        <span className="rounded-full bg-slate-100 px-3 py-1">{EMPLOYMENT_LABEL[j.employmentType]}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1"><MapPin size={14} aria-hidden />{j.location}</span>
      </div>
    </Link>
  )
}

/** /games list tile: big key-art thumbnail + logo, name, tagline, "Xem thêm". */
export function GameTile({ g }: { g: Game }) {
  const site = safeUrl(g.domain)
  const thumb = safeUrl(g.thumbnailUrl) ?? safeUrl(g.metaThumbnail)
  const Wrap = site ? 'a' : 'div'
  return (
    <li>
      <Wrap
        {...(site ? { href: site, target: '_blank', rel: 'noopener noreferrer' } : {})}
        className="group block overflow-hidden rounded-2xl bg-slate-50 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-xl"
      >
        <div className="relative aspect-video overflow-hidden bg-brand">
          {thumb ? (
            <img src={thumb} alt={g.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          ) : (
            g.logoUrl && <img src={g.logoUrl} alt="" loading="lazy" className="absolute inset-0 m-auto h-1/2 w-1/2 object-contain opacity-90 drop-shadow-2xl transition duration-500 group-hover:scale-110" />
          )}
        </div>
        <div className="flex items-center gap-4 p-4 sm:p-5">
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-brand sm:h-20 sm:w-20">
            {g.logoUrl ? (
              <img src={g.logoUrl} alt="" width={80} height={80} loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-2xl font-bold text-white">{g.name[0]}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-bold underline-offset-4 group-hover:underline">{g.name}</h3>
            <p className="mt-1 line-clamp-1 text-sm text-slate-500">{g.description || 'Đang cập nhật mô tả.'}</p>
          </div>
          {site && (
            <span className="btn-dash relative hidden h-12 shrink-0 items-center rounded-full bg-slate-200/70 px-7 font-semibold text-primary sm:inline-flex">
              Xem thêm
              {/* dashed border that runs around the pill on hover (see .btn-dash in styles.css) */}
              <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                <rect x="1" y="1" rx="23" pathLength="100" />
              </svg>
            </span>
          )}
        </div>
      </Wrap>
    </li>
  )
}

export function GameCard({ g }: { g: Game }) {
  const site = safeUrl(g.domain)
  const stores = (
    [
      ['Android', g.linkAndroid],
      ['iOS', g.linkIos],
      ['PC', g.linkPc],
    ] as const
  ).flatMap(([label, u]) => (safeUrl(u) ? [[label, safeUrl(u)!] as const] : []))
  return (
    <li className="flex flex-col rounded-2xl border border-white/10 bg-white/5 p-6 transition hover:-translate-y-1 hover:border-blue hover:bg-white/10">
      <div className="flex items-center gap-4">
        <div className={`grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl ${g.logoUrl ? 'bg-white/10' : 'bg-brand'}`}>
          {g.logoUrl ? (
            <img src={g.logoUrl} alt="" width={64} height={64} loading="lazy" className="h-full w-full object-contain" />
          ) : (
            <span className="font-display text-2xl font-bold">{g.name[0]}</span>
          )}
        </div>
        <h3 className="font-display text-lg leading-snug font-bold">{g.name}</h3>
      </div>
      <p className="mt-4 line-clamp-2 flex-1 text-sm text-slate-300">{g.description || 'Đang cập nhật mô tả.'}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        {site && (
          <a href={site} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full bg-brand px-4 font-semibold hover:brightness-110">
            Trang chủ game
          </a>
        )}
        {stores.map(([label, u]) => (
          <a key={label} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-white/20 px-3 hover:bg-white/10">
            {label}
          </a>
        ))}
      </div>
    </li>
  )
}
