import { createFileRoute } from '@tanstack/react-router'
import { PageHero } from '~/components/ui'
import { CONTACT } from '~/components/layout'

export const Route = createFileRoute('/terms')({
  head: () => ({ meta: [{ title: 'Điều khoản dịch vụ & Chính sách bảo mật — Efun Corp' }] }),
  component: Terms,
})

// ponytail: skeleton until Efun provides the official terms text (or a URL to link instead).
function Terms() {
  return (
    <>
      <PageHero eyebrow="Pháp lý" title="Điều khoản dịch vụ & Chính sách bảo mật" />
      <article className="prose prose-slate mx-auto max-w-3xl px-4 py-16 md:px-8">
        <h2>1. Điều khoản dịch vụ</h2>
        <p>Nội dung đang được cập nhật.</p>
        <h2>2. Chính sách bảo mật</h2>
        <p>Nội dung đang được cập nhật.</p>
        <h2>3. Liên hệ</h2>
        <p>Mọi thắc mắc vui lòng liên hệ <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> hoặc hotline {CONTACT.hotline}.</p>
      </article>
    </>
  )
}
