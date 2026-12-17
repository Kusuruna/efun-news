import { Link, createFileRoute } from '@tanstack/react-router'
import { Html } from '~/components/ui'
import { getArticle } from '~/lib/api'
import { formatDate } from '~/lib/format'

export const Route = createFileRoute('/news/$slug')({
  loader: ({ params }) => getArticle({ data: params.slug }),
  head: ({ loaderData: a }) => ({
    meta: a
      ? [
          { title: `${a.metaTitle || a.title} — Efun Corp` },
          { name: 'description', content: a.metaDesc || a.excerpt || '' },
          { property: 'og:title', content: a.metaTitle || a.title },
          ...(a.ogImageUrl || a.thumbnailUrl ? [{ property: 'og:image', content: (a.ogImageUrl || a.thumbnailUrl)! }] : []),
        ]
      : [],
  }),
  component: ArticlePage,
})

function ArticlePage() {
  const a = Route.useLoaderData()
  return (
    <article className="mx-auto max-w-3xl px-4 pt-32 pb-24 md:px-8">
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
  )
}
