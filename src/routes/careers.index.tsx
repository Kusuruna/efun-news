import { Link, createFileRoute } from '@tanstack/react-router'
import { Empty, JobCard, PageHero } from '~/components/ui'
import { getJobCategories, getJobs } from '~/lib/api'

type Search = { category?: string }

export const Route = createFileRoute('/careers/')({
  validateSearch: (s: Record<string, unknown>): Search => ({ category: typeof s.category === 'string' && s.category ? s.category : undefined }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [jobs, categories] = await Promise.all([getJobs({ data: { category: deps.category } }), getJobCategories()])
    return { jobs, categories }
  },
  head: () => ({ meta: [{ title: 'Tuyển dụng — Efun Corp' }, { name: 'description', content: 'Cơ hội nghề nghiệp tại Efun Corp.' }] }),
  component: Careers,
})

function Careers() {
  const { jobs, categories } = Route.useLoaderData()
  const { category } = Route.useSearch()
  const tab = (active: boolean) =>
    `inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold transition ${active ? 'bg-primary text-white' : 'bg-white text-slate-700 hover:text-primary'}`
  return (
    <>
      <PageHero eyebrow="Tuyển dụng" title={<>Cùng Efun <span className="text-brand">Crazy Thinking</span></>}>
        Môi trường trẻ, sản phẩm thật với hàng trăm nghìn người dùng. Chúng tôi tìm những người dám nghĩ khác.
      </PageHero>
      <section className="bg-slate-100 py-16">
        <div className="mx-auto max-w-site px-4 md:px-8">
          {categories.length > 0 && (
            <nav aria-label="Nhóm công việc" className="mb-10 flex flex-wrap gap-2">
              <Link to="/careers" search={{}} className={tab(!category)}>Tất cả</Link>
              {categories.map((c) => (
                <Link key={c.slug} to="/careers" search={{ category: c.slug }} className={tab(category === c.slug)}>{c.name}</Link>
              ))}
            </nav>
          )}
          {jobs.length ? <div className="space-y-4">{jobs.map((j) => <JobCard key={j.id} j={j} />)}</div> : <Empty>Hiện chưa có vị trí tuyển dụng.</Empty>}
        </div>
      </section>
    </>
  )
}
