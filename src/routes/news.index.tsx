import { Link, createFileRoute } from '@tanstack/react-router'
import { Empty, NewsCard, PageHero } from '~/components/ui'
import { getArticles, getCategories } from '~/lib/api'

type Search = { category?: string; page?: number }

export const Route = createFileRoute('/news/')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    category: typeof s.category === 'string' && s.category ? s.category : undefined,
    page: Number(s.page) > 1 ? Math.floor(Number(s.page)) : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [list, categories] = await Promise.all([getArticles({ data: { page: deps.page, category: deps.category } }), getCategories()])
    return { list, categories }
  },
  head: () => ({ meta: [{ title: 'Tin tức — Efun Corp' }, { name: 'description', content: 'Tin tức, sự kiện mới nhất từ Efun Corp.' }] }),
  component: News,
})

function News() {
  const { list, categories } = Route.useLoaderData()
  const { category, page = 1 } = Route.useSearch()
  const tab = (active: boolean) =>
    `inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold transition ${active ? 'bg-primary text-white' : 'bg-white text-slate-700 hover:text-primary'}`
  return (
    <>
      <PageHero eyebrow="Tin tức & Sự kiện" title="Điểm tin Efun" />
      <section className="bg-slate-100 py-16">
        <div className="mx-auto max-w-site px-4 md:px-8">
          {categories.length > 0 && (
            <nav aria-label="Danh mục" className="mb-10 flex flex-wrap gap-2">
              <Link to="/news" search={{}} className={tab(!category)}>Tất cả</Link>
              {categories.map((c) => (
                <Link key={c.slug} to="/news" search={{ category: c.slug }} className={tab(category === c.slug)}>{c.name}</Link>
              ))}
            </nav>
          )}
          {list.data.length ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{list.data.map((a) => <NewsCard key={a.id} a={a} />)}</div>
          ) : (
            <Empty>Chưa có bài viết nào.</Empty>
          )}
          {list.meta.totalPages > 1 && (
            <nav aria-label="Phân trang" className="mt-12 flex items-center justify-center gap-3">
              {page > 1 && <Link to="/news" search={{ category, page: page - 1 }} className={tab(false)}>← Trước</Link>}
              <span className="text-sm text-slate-600">Trang {page} / {list.meta.totalPages}</span>
              {page < list.meta.totalPages && <Link to="/news" search={{ category, page: page + 1 }} className={tab(false)}>Sau →</Link>}
            </nav>
          )}
        </div>
      </section>
    </>
  )
}
