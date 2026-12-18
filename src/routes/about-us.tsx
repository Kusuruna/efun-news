import { createFileRoute } from '@tanstack/react-router'
import { Heading, PageHero } from '~/components/ui'
import { VALUES } from '~/lib/content'

export const Route = createFileRoute('/about-us')({
  head: () => ({ meta: [{ title: 'Về chúng tôi — Efun Corp' }] }),
  component: About,
})


function About() {
  return (
    <>
      <PageHero eyebrow="Về chúng tôi" title="Efun Corp">
        Công ty Cổ phần Efun — doanh nghiệp công nghệ tại Hà Nội, hoạt động trong lĩnh vực game online, điện toán đám mây, quảng cáo trực tuyến và nghiên cứu AI.
      </PageHero>
      <section className="mx-auto max-w-site px-4 py-24 md:px-8">
        <Heading eyebrow="Giá trị cốt lõi" title="Điều chúng tôi tin" />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {VALUES.map(([t, d]) => (
            <article key={t} className="rounded-xl border border-slate-200 p-8">
              <div className="h-1.5 w-12 rounded-full bg-brand" />
              <h3 className="mt-6 font-display text-xl font-bold">{t}</h3>
              <p className="mt-3 text-slate-600">{d}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}
