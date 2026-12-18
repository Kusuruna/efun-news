import { Cloud, Cpu, Gamepad2, Megaphone } from 'lucide-react'

// ponytail: copy adapted from the current efun.vn; replace with final text from Efun.
export const PILLARS = [
  { icon: Gamepad2, title: 'Game Online', text: 'Phát triển và phát hành các tựa game MMORPG, mobile cho thị trường Việt Nam.' },
  { icon: Cloud, title: 'Cloud & Hosting', text: 'Hạ tầng máy chủ, cloud server ổn định, hỗ trợ kỹ thuật 24/7.' },
  { icon: Megaphone, title: 'Quảng cáo trực tuyến', text: 'Đối tác chính thức Google & Facebook, tối ưu chiến dịch đa nền tảng.' },
  { icon: Cpu, title: 'AI Lab', text: 'Nghiên cứu và ứng dụng trí tuệ nhân tạo vào sản phẩm và vận hành.' },
]

export const VALUES = [
  ['Crazy Thinking', 'Dám nghĩ khác, dám thử cái mới để tạo ra sản phẩm khác biệt.'],
  ['Người dùng là trung tâm', 'Mọi quyết định bắt đầu từ trải nghiệm của game thủ và khách hàng.'],
  ['Tận tâm & minh bạch', 'Vận hành ổn định, hỗ trợ nhanh, cam kết rõ ràng với đối tác.'],
] as const

export const STATS = [
  ['Người dùng', '480K+'],
  ['Khách hàng', '968'],
  ['Hài lòng', '99%'],
] as const
