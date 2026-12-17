import { Link, createFileRoute } from '@tanstack/react-router'
import { PageHero, btnPrimary } from '~/components/ui'
import { PILLARS } from '~/lib/content'

export const Route = createFileRoute('/service')({
  head: () => ({ meta: [{ title: 'Dịch vụ — Efun Corp' }] }),
  component: Service,
})

function Service() {
  return (
    <>
      <PageHero eyebrow="Dịch vụ" title="Giải pháp từ Efun">Từ phát hành game đến hạ tầng cloud và quảng cáo — một đối tác cho toàn bộ hành trình số.</PageHero>
      <section className="mx-auto max-w-site space-y-6 px-4 py-24 md:px-8">
        {PILLARS.map(({ icon: Icon, title, text }) => (
          <article key={title} className="flex flex-col gap-6 rounded-2xl border border-slate-200 p-8 md:flex-row md:items-center">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand text-white"><Icon size={28} aria-hidden /></div>
            <div>
              <h2 className="font-display text-2xl font-bold">{title}</h2>
              <p className="mt-2 text-lg text-slate-600">{text}</p>
            </div>
          </article>
        ))}
        <div className="pt-6 text-center"><Link to="/contact-us" className={btnPrimary}>Nhận tư vấn</Link></div>
      </section>
    </>
  )
}
