import { createFileRoute } from '@tanstack/react-router'
import { EfunMap } from '~/components/efun-map'
import { PageHero } from '~/components/ui'

export const Route = createFileRoute('/contact-us')({
  head: () => ({ meta: [{ title: 'Liên hệ — Efun Corp' }] }),
  component: Contact,
})

function Contact() {
  return (
    <>
      <PageHero eyebrow="Liên hệ" title="Kết nối với Efun" />
      <EfunMap />
    </>
  )
}
