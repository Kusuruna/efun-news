import { Link, createFileRoute, getRouteApi } from '@tanstack/react-router'
import { Html, btnPrimary } from '~/components/ui'
import { getJob } from '~/lib/api'
import { EMPLOYMENT_LABEL, formatDate } from '~/lib/format'

const root = getRouteApi('__root__')

export const Route = createFileRoute('/careers/$slug')({
  loader: ({ params }) => getJob({ data: params.slug }),
  head: ({ loaderData: j }) => ({
    meta: j
      ? [
          { title: `${j.metaTitle || j.title} — Tuyển dụng Efun` },
          { name: 'description', content: j.metaDesc || `${j.title} · ${j.location} · ${j.salaryRange}` },
          { property: 'og:title', content: `${j.metaTitle || j.title} — Tuyển dụng Efun` },
          { property: 'og:description', content: j.metaDesc || `${j.title} · ${j.location} · ${j.salaryRange}` },
        ]
      : [],
  }),
  component: JobPage,
})

function JobPage() {
  const j = Route.useLoaderData()
  const { hrEmail } = root.useLoaderData()
  const info: [string, string | number][] = [
    ['Mã tin', j.code],
    ['Mức lương', j.salaryRange],
    ['Số lượng', j.quantity],
    ['Loại hình', EMPLOYMENT_LABEL[j.employmentType]],
    ['Kinh nghiệm', j.experience],
    ['Học vấn', j.academicLevel],
    ['Thời gian làm việc', j.workingTime],
    ['Địa điểm', j.location],
    ['Hạn nộp', formatDate(j.deadlineAt)],
  ]
  const apply = `mailto:${hrEmail}?subject=${encodeURIComponent(`[Ứng tuyển] ${j.code} - ${j.title}`)}`
  return (
    <div className="mx-auto max-w-site px-4 pt-32 pb-24 md:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <Link to="/careers" className="hover:text-primary">Tuyển dụng</Link> /{' '}
        <Link to="/careers" search={{ category: j.category.slug }} className="hover:text-primary">{j.category.name}</Link>
      </nav>
      <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold md:text-5xl">{j.title}</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-10">
          {[
            ['Mô tả công việc', j.description],
            ['Yêu cầu', j.requirements],
            ['Quyền lợi', j.benefits],
          ].map(([h, html]) => (
            <section key={h}>
              <h2 className="font-display text-xl font-bold uppercase">{h}</h2>
              <div className="mt-4"><Html html={html} /></div>
            </section>
          ))}
        </div>
        <aside className="h-fit rounded-2xl border border-slate-200 p-6 lg:sticky lg:top-24">
          <dl className="divide-y divide-slate-100 text-sm">
            {info.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {j.isOpen && hrEmail ? (
            <a href={apply} className={`${btnPrimary} mt-6 w-full`}>Ứng tuyển ngay</a>
          ) : (
            <p className="mt-6 rounded-full bg-slate-100 py-3 text-center font-semibold text-slate-500">Đã hết hạn nộp hồ sơ</p>
          )}
        </aside>
      </div>
    </div>
  )
}
