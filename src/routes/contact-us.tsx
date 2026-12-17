import { createFileRoute } from '@tanstack/react-router'
import { Mail, MapPin, Phone } from 'lucide-react'
import { CONTACT } from '~/components/layout'
import { PageHero } from '~/components/ui'

export const Route = createFileRoute('/contact-us')({
  head: () => ({ meta: [{ title: 'Liên hệ — Efun Corp' }] }),
  component: Contact,
})

function Contact() {
  const items = [
    { icon: Phone, label: 'Hotline', value: CONTACT.hotline, href: `tel:${CONTACT.hotline.replace(/\s/g, '')}` },
    { icon: Mail, label: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}` },
    { icon: MapPin, label: 'Địa chỉ', value: CONTACT.address },
  ]
  return (
    <>
      <PageHero eyebrow="Liên hệ" title="Kết nối với Efun" />
      <section className="mx-auto grid max-w-site gap-10 px-4 py-24 md:px-8 lg:grid-cols-[1fr_1.4fr]">
        <ul className="space-y-4">
          {items.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="flex gap-4 rounded-xl border border-slate-200 p-6">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand text-white"><Icon aria-hidden /></div>
              <div>
                <p className="text-sm text-slate-500">{label}</p>
                {href ? <a href={href} className="font-semibold hover:text-primary">{value}</a> : <p className="font-semibold">{value}</p>}
              </div>
            </li>
          ))}
        </ul>
        <iframe
          title="Bản đồ Efun Corp"
          src={`https://maps.google.com/maps?q=${encodeURIComponent(CONTACT.address)}&output=embed`}
          className="h-96 w-full rounded-2xl border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </section>
    </>
  )
}
