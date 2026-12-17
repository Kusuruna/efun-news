import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Menu, X } from 'lucide-react'

export const LOGO_MARK = 'https://cdn-img.efun.com.vn/efun-image/web-news/efun/logo.png'
const LOGO_FULL = 'https://cdn-img.efun.com.vn/efun-image/web-news/efun/logo_efun.png'

export const CONTACT = {
  hotline: '1900 988961',
  email: 'support@efun.vn',
  owner: 'Ông Nguyễn Văn Hiển',
  address: 'Số 10-16A8 làng Việt Kiều Châu Âu, phường Hà Đông, Tp Hà Nội',
}

const NAV = [
  { to: '/', label: 'Trang chủ' },
  { to: '/about-us', label: 'Về chúng tôi' },
  { to: '/service', label: 'Dịch vụ' },
  { to: '/games', label: 'Games' },
  { to: '/news', label: 'Tin tức' },
  { to: '/careers', label: 'Tuyển dụng' },
] as const

// logo_efun.png is 852x610 with transparent padding; artwork ≈ (78,210)-(778,398) → crop.
// ponytail: CSS crop; swap for a trimmed asset when design provides one.
function Logo() {
  return (
    <Link to="/" aria-label="Efun Corp — Trang chủ" className="relative block h-10 w-[149px] shrink-0 overflow-hidden">
      <img src={LOGO_FULL} alt="Efun Corp" width={852} height={610} className="absolute max-w-none" style={{ width: 181, left: -17, top: -45 }} />
    </Link>
  )
}

export function Header({ careers }: { careers: boolean }) {
  const [open, setOpen] = useState(false)
  const items = NAV.filter((n) => careers || n.to !== '/careers')
  const linkCls = 'rounded-full px-4 py-2 transition hover:text-white'
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-navy/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-site items-center justify-between px-4 md:px-8">
        <Logo />
        <nav aria-label="Chính" className="hidden lg:block">
          <ul className="flex items-center gap-1 text-sm font-medium text-slate-300">
            {items.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className={linkCls} activeProps={{ className: 'bg-white/10 text-white' }} activeOptions={{ exact: n.to === '/' }}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link to="/contact-us" className="hidden rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue/30 transition hover:brightness-110 lg:inline-flex">
          Liên hệ
        </Link>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center text-white lg:hidden"
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Chính (di động)" className="border-t border-white/10 bg-navy lg:hidden">
          <ul className="mx-auto max-w-site space-y-1 px-4 py-4 text-slate-200">
            {[...items, { to: '/contact-us', label: 'Liên hệ' } as const].map((n) => (
              <li key={n.to}>
                <Link to={n.to} onClick={() => setOpen(false)} className="block rounded-lg px-4 py-3 hover:bg-white/10" activeProps={{ className: 'bg-white/10 text-white' }} activeOptions={{ exact: n.to === '/' }}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}

export function Footer({ careers }: { careers: boolean }) {
  const a = 'hover:text-sky'
  return (
    <footer className="bg-navy text-slate-300">
      <div className="mx-auto grid max-w-site gap-10 px-4 py-16 md:grid-cols-[1.6fr_1fr_1fr] md:px-8">
        <div>
          <img src={LOGO_MARK} alt="" width={48} height={48} className="h-12 w-12" />
          <address className="mt-6 space-y-2 text-sm leading-relaxed not-italic">
            <p>Phát hành bởi <strong className="text-white">Efun Corp</strong></p>
            <p>Hotline: <a href={`tel:${CONTACT.hotline.replace(/\s/g, '')}`} className="text-white hover:text-sky">{CONTACT.hotline}</a></p>
            <p>Email: <a href={`mailto:${CONTACT.email}`} className="text-white hover:text-sky">{CONTACT.email}</a></p>
            <p>Người chịu trách nhiệm nội dung: {CONTACT.owner}</p>
            <p>Địa chỉ: {CONTACT.address}</p>
          </address>
        </div>
        <nav aria-label="Công ty">
          <h2 className="font-display text-sm font-semibold tracking-wider text-white uppercase">Công ty</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><Link to="/about-us" className={a}>Về chúng tôi</Link></li>
            <li><Link to="/service" className={a}>Dịch vụ</Link></li>
            <li><Link to="/games" className={a}>Games</Link></li>
            {careers && <li><Link to="/careers" className={a}>Tuyển dụng</Link></li>}
          </ul>
        </nav>
        <nav aria-label="Hỗ trợ">
          <h2 className="font-display text-sm font-semibold tracking-wider text-white uppercase">Hỗ trợ</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><Link to="/news" className={a}>Tin tức</Link></li>
            <li><Link to="/contact-us" className={a}>Liên hệ</Link></li>
            <li><Link to="/terms" className={a}>Điều khoản dịch vụ & Chính sách bảo mật</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10 py-6 text-center text-xs text-slate-400">© {new Date().getFullYear()} Efun Corp. All rights reserved.</div>
    </footer>
  )
}
