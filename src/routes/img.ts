import { createFileRoute } from '@tanstack/react-router'

// Same-origin image proxy: WebGL textures need CORS, and some game logos live on hosts without it (id.efun.vn).
// Allowlisted hosts + image content-type only, so this is not an open proxy.
const HOSTS = new Set(['id.efun.vn', 'cdn-img.efun.com.vn'])

export const Route = createFileRoute('/img')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let src: URL
        try {
          src = new URL(new URL(request.url).searchParams.get('u') ?? '')
        } catch {
          return new Response('bad url', { status: 400 })
        }
        if (src.protocol !== 'https:' || !HOSTS.has(src.hostname)) return new Response('forbidden', { status: 403 })
        const res = await fetch(src, { redirect: 'error' }).catch(() => null)
        const type = res?.headers.get('content-type') ?? ''
        if (!res?.ok || !type.startsWith('image/')) return new Response('not found', { status: 404 })
        return new Response(res.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } })
      },
    },
  },
})
