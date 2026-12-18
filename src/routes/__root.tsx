import { useEffect, useState, type ReactNode } from 'react'
import { getLenis } from '~/lib/lenis'
import { HeadContent, Link, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { Footer, Header, LOGO_MARK } from '~/components/layout'
import { btnPrimary } from '~/components/ui'
import { getSiteConfig } from '~/lib/api'
import css from '~/styles.css?url'

export const Route = createRootRoute({
  loader: () => getSiteConfig(),
  staleTime: Infinity,
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Efun Corp — Crazy Thinking' },
      { name: 'description', content: 'Efun Corp: phát hành game online, điện toán đám mây, quảng cáo trực tuyến và nghiên cứu AI.' },
      { property: 'og:site_name', content: 'Efun Corp' },
      { property: 'og:image', content: LOGO_MARK },
    ],
    links: [
      { rel: 'stylesheet', href: css },
      { rel: 'icon', href: LOGO_MARK },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Lexend:wght@500;600;700;800&display=swap' },
    ],
  }),
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: ({ error }) => (
    <Message title="Đã có lỗi xảy ra" text="Không tải được nội dung. Vui lòng thử lại sau ít phút." detail={import.meta.env.DEV ? String(error) : undefined} />
  ),
})

function Root() {
  const { careers } = Route.useLoaderData()
  // inertia smooth scroll (wheel/trackpad; touch stays native). Drives the real window scroll, so scroll listeners
  // and CSS scroll timelines keep working. Off under reduced motion.
  useEffect(() => void getLenis(), []) // root never unmounts: no teardown
  // splash: SSR'd so it shows before JS; lifts once the first page load (images, fonts, scripts) finishes.
  // Root never remounts, so client-side navigation never shows it again.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (document.readyState === 'complete') return setLoaded(true)
    const done = () => setLoaded(true)
    addEventListener('load', done)
    return () => removeEventListener('load', done)
  }, [])
  return (
    <Document>
      <div aria-hidden className={`splash fixed inset-0 z-[60] grid place-items-center bg-navy transition-[opacity,visibility] duration-700 ${loaded ? 'invisible opacity-0' : ''}`}>
        <div className="grid justify-items-center gap-8">
          <img src={LOGO_MARK} alt="" width={96} height={96} className="splash-logo h-24 w-24 object-contain" />
          <div className="h-0.5 w-40 overflow-hidden rounded-full bg-white/10">
            <div className="splash-bar h-full w-2/5 rounded-full bg-brand" />
          </div>
        </div>
      </div>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Bỏ qua tới nội dung
      </a>
      <Header careers={careers} />
      <main id="main">
        <Outlet />
      </main>
      <Footer careers={careers} />
    </Document>
  )
}

function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <HeadContent />
      </head>
      <body className="font-sans text-slate-900 antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function Message({ title, text, detail }: { title: string; text: string; detail?: string }) {
  return (
    <section className="mx-auto max-w-site px-4 pt-40 pb-24 text-center md:px-8">
      <h1 className="font-display text-4xl font-extrabold uppercase">{title}</h1>
      <p className="mt-4 text-lg text-slate-600">{text}</p>
      {detail && <pre className="mt-4 text-sm text-red-700">{detail}</pre>}
      <Link to="/" className={`${btnPrimary} mt-8`}>Về trang chủ</Link>
    </section>
  )
}

function NotFound() {
  return <Message title="404" text="Không tìm thấy trang bạn yêu cầu." />
}
