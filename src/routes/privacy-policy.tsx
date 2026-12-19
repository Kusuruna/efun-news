import { createFileRoute } from '@tanstack/react-router'
import { Html } from '~/components/ui'
import { LEGAL_SLUG, getArticle } from '~/lib/api'
import { formatDate } from '~/lib/format'

// Legal text is a CMS article (Efun edits it there) shown on its own page: wider column, no news chrome.
export const Route = createFileRoute('/privacy-policy')({
  loader: () => getArticle({ data: LEGAL_SLUG }),
  head: ({ loaderData: a }) => ({
    meta: a
      ? [
          { title: `${a.metaTitle || a.title} — Efun Corp` },
          { name: 'description', content: a.metaDesc || a.excerpt || '' },
          { property: 'og:title', content: a.metaTitle || a.title },
          { property: 'og:description', content: a.metaDesc || a.excerpt || '' },
        ]
      : [],
  }),
  component: Legal,
})

function Legal() {
  const a = Route.useLoaderData()
  return (
    <article className="mx-auto max-w-5xl px-4 pt-32 pb-24 md:px-8">
      <h1 className="font-display text-3xl leading-tight font-extrabold md:text-5xl">{a.title}</h1>
      <p className="mt-4 text-sm text-slate-500">Cập nhật: <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time></p>
      <div className="mt-10 md:text-lg"><Html html={a.content} /></div>
    </article>
  )
}
