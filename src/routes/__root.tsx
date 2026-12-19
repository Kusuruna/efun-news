import { useEffect, useState, type ReactNode } from 'react'
import { getLenis } from '~/lib/lenis'
import { HeadContent, Link, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { Footer, Header, LOGO_MARK } from '~/components/layout'
import { btnPrimary } from '~/components/ui'
import { getSiteConfig } from '~/lib/api'
import css from '~/styles.css?url'

const SITE_DESC =
  'Công Ty Cổ Phần Efun là doanh nghiệp tại Việt Nam hoạt động chính trong lĩnh vực phát triển và phát hành game trực tuyến, đi kèm hạ tầng đám mây và quảng cáo số.'

export const Route = createRootRoute({
  loader: () => getSiteConfig(),
  staleTime: Infinity,
  // Child routes override same-name/property tags (deepest wins). Canonical + og:url live here, once, from the
  // current path (query dropped so ?page/?utm variants fold into one URL); skipped when SITE_URL is unset.
  head: ({ loaderData, matches }) => {
    const url = loaderData?.siteUrl ? loaderData.siteUrl + (matches.at(-1)?.pathname ?? '/') : ''
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { title: 'Efun Corp — Crazy Thinking' },
        { name: 'description', content: SITE_DESC },
        { property: 'og:description', content: SITE_DESC },
        { property: 'og:site_name', content: 'Efun Corp' },
        { property: 'og:type', content: 'website' },
        { property: 'og:locale', content: 'vi_VN' },
        // ponytail: square logo as fallback share image → 'summary' card; swap in a 1200×630 banner + summary_large_image
        { property: 'og:image', content: LOGO_MARK },
        { name: 'twitter:card', content: 'summary' },
        ...(url ? [{ property: 'og:url', content: url }] : []),
      ],
      links: [
        ...(url ? [{ rel: 'canonical', href: url }] : []),
        { rel: 'stylesheet', href: css },
        { rel: 'icon', href: LOGO_MARK },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Lexend:wght@500;600;700;800&display=swap' },
      ],
    }
  },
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
  // splash: SSR'd so it shows before JS; lifts once the first page load (images, fonts, scripts) finishes and, on the
  // home page, once the lazily loaded 3D has drawn its first frame (else phones see an empty navy screen after it).
  // 3D failing / WebGL missing → a 6s cap. Root never remounts, so client-side navigation never shows it again.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const need3d = location.pathname === '/'
    let page = document.readyState === 'complete'
    let scene = !need3d
    const check = () => page && scene && setLoaded(true)
    const onLoad = () => ((page = true), check())
    const onScene = () => ((scene = true), check())
    const cap = window.setTimeout(() => setLoaded(true), 6000)
    addEventListener('load', onLoad)
    addEventListener('story3d:ready', onScene)
    check()
    return () => {
      clearTimeout(cap)
      removeEventListener('load', onLoad)
      removeEventListener('story3d:ready', onScene)
    }
  }, [])
  // while it covers the page, the page underneath must not scroll (a swipe would step the home story behind it)
  useEffect(() => {
    if (loaded) return
    const html = document.documentElement
    html.style.overflow = 'hidden'
    return () => void (html.style.overflow = '')
  }, [loaded])
  return (
    <Document>
      {/* phones first: dvh (not inset-0 alone) so the mark sits in the middle of what is visible under the browser
          bars; safe-area padding keeps it clear of notches; sizes step up from small screens */}
      <div
        aria-hidden
        className={`splash fixed inset-x-0 top-0 z-[60] flex h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-navy px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition-[opacity,visibility] duration-700 sm:gap-8 ${loaded ? 'invisible opacity-0' : ''}`}
      >
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-[min(80vw,28rem)] w-[min(80vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue/20 blur-3xl" />
        <img src={LOGO_MARK} alt="" width={96} height={96} className="splash-logo relative h-20 w-20 object-contain sm:h-24 sm:w-24" />
        <p className="relative font-display text-xs font-semibold tracking-[0.4em] text-sky/80 uppercase sm:text-sm">Crazy Thinking</p>
        <div className="relative h-0.5 w-[min(60vw,10rem)] overflow-hidden rounded-full bg-white/10">
          <div className="splash-bar h-full w-2/5 rounded-full bg-brand" />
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
