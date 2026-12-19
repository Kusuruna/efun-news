import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { Html } from '~/components/ui'
import { LOGO_MARK } from '~/components/layout'
import { LEGAL_SLUG, getArticle, getArticles } from '~/lib/api'
import type { ArticleSummary } from '~/lib/types'
import { formatDate } from '~/lib/format'

export const Route = createFileRoute('/news/$slug')({
  loader: async ({ params }) => {
    if (params.slug === LEGAL_SLUG) throw redirect({ to: '/privacy-policy', statusCode: 301 }) // one URL per page
    const a = await getArticle({ data: params.slug })
    // same category first (latest if uncategorised); a failing list must not take the article down with it
    const more = await getArticles({ data: { limit: 6, category: a.category?.slug } }).catch(() => null)
    return { ...a, related: (more?.data ?? []).filter((r) => r.id !== a.id).slice(0, 5) }
  },
  head: ({ loaderData: a }) => ({
    meta: a
      ? [
          { title: `${a.metaTitle || a.title} — Efun Corp` },
          { name: 'description', content: a.metaDesc || a.excerpt || '' },
          { property: 'og:title', content: a.metaTitle || a.title },
          { property: 'og:description', content: a.metaDesc || a.excerpt || '' },
          { property: 'og:type', content: 'article' },
          { property: 'article:published_time', content: a.publishedAt },
          ...(a.ogImageUrl || a.thumbnailUrl
            ? [{ property: 'og:image', content: (a.ogImageUrl || a.thumbnailUrl)! }, { name: 'twitter:card', content: 'summary_large_image' }]
            : []),
        ]
      : [],
  }),
  component: ArticlePage,
})

function ArticlePage() {
  const a = Route.useLoaderData()
  return (
    <div className="mx-auto grid max-w-6xl gap-16 px-4 pt-32 pb-24 md:px-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <article>
        <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
          <Link to="/news" className="hover:text-primary">Tin tức</Link>
          {a.category && <> / <Link to="/news" search={{ category: a.category.slug }} className="hover:text-primary">{a.category.name}</Link></>}
        </nav>
        <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold md:text-5xl">{a.title}</h1>
        <p className="mt-4 text-sm text-slate-500">
          <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
          {a.author && <> · {a.author.fullName}</>}
        </p>
        {a.thumbnailUrl && <img src={a.thumbnailUrl} alt="" className="mt-8 aspect-video w-full rounded-2xl object-cover" />}
        <div className="mt-10"><Html html={a.content} /></div>
      </article>
      {a.related.length > 0 && <Related items={a.related} />}
    </div>
  )
}

function Related({ items }: { items: ArticleSummary[] }) {
  return (
    <aside aria-labelledby="related" className="lg:sticky lg:top-28 lg:self-start">
      <h2 id="related" className="border-b-2 border-primary pb-3 font-display text-xl font-bold uppercase">Tin liên quan</h2>
      <ul className="mt-6 space-y-5">
        {items.map((r) => (
          <li key={r.id}>
            <Link to="/news/$slug" params={{ slug: r.slug }} className="group flex gap-4">
              <div className="relative aspect-[3/2] w-28 shrink-0 overflow-hidden rounded-lg bg-brand">
                {r.thumbnailUrl ? (
                  <img src={r.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                ) : (
                  <img src={LOGO_MARK} alt="" width={40} height={40} className="absolute inset-0 m-auto h-10 w-10 opacity-40" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {r.category && <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">{r.category.name}</span>}
                  <time dateTime={r.publishedAt} className="text-slate-500">{formatDate(r.publishedAt)}</time>
                </div>
                <h3 className="mt-2 line-clamp-2 font-display text-sm leading-snug font-bold transition group-hover:text-primary">{r.title}</h3>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  )
}
