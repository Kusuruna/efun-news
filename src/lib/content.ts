import { ChartColumn, CloudUpload, Database, MonitorSmartphone } from 'lucide-react'

// Business lines — one list for home and /about-us. Order matters: the homepage 3D station maps index → module.
export const SERVICES = [
  { icon: ChartColumn, title: 'Dịch vụ trực tuyến', text: 'Tư vấn, cung cấp và hỗ trợ giải pháp trực tuyến giúp doanh nghiệp tiếp cận khách hàng, thúc đẩy tăng trưởng doanh số.' },
  { icon: MonitorSmartphone, title: 'Lập trình trò chơi', text: 'Lập trình game trên mobile, PC và web. Đội ngũ Dev giàu kinh nghiệm, kết hợp cùng các đối tác nước ngoài.' },
  { icon: CloudUpload, title: 'Cloud Services', text: 'Tư vấn, cung cấp dịch vụ điện toán đám mây cho đối tác trong và ngoài nước; đối tác của các hệ thống cloud quốc tế.' },
  { icon: Database, title: 'Máy chủ, hosting', text: 'Hosting chất lượng cao, dedicated server giá hợp lý, hỗ trợ Firewall an toàn.' },
]

export const STATS = [
  ['Người dùng', '480K+'],
  ['Khách hàng', '968'],
  ['Hài lòng', '99%'],
] as const

// Community event photos (host must be on the /img proxy allowlist). Interleaved so both events spread across the
// constellation. ponytail: hard-coded list; move to the CMS (an "Sự kiện cộng đồng" category) once editors manage it.
const EVENT = 'https://cdn-img.efun.com.vn/efun-image/web-news/efun/web-efun/ofline2026'
const QAHT = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ src: `${EVENT}/offline-cdo-${k}.jpg`, caption: 'Quần Anh Hội Tụ' }))
// file names as uploaded: 1–3 "offline-", 4–10 "ofline-"
const HSLK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => ({ src: `${EVENT}/${k <= 3 ? 'offline' : 'ofline'}-jx1-${k}.jpg`, caption: 'Hoa Sơn Luận Kiếm' }))
export const PHOTOS = HSLK.flatMap((h, k) => (QAHT[k] ? [h, QAHT[k]] : [h]))
