import { createFileRoute } from '@tanstack/react-router'

// Same-origin image proxy: WebGL textures need CORS, and some game logos live on hosts without it (id.efun.vn).
// Allowlisted hosts + image content-type only, so this is not an open proxy.
const HOSTS = new Set(['id.efun.vn', 'cdn-img.efun.com.vn'])
// ?w= shrinks to WebP (CDN serves 1920px originals; a 3D photo card needs ~512). Fixed sizes only, so nobody can make
// the server render endless variants. ponytail: resized on every request, relies on the 1-day cache header; add a
// disk/CDN cache in front if traffic grows.
const WIDTHS = new Set([256, 512, 1024])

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
        const w = Number(new URL(request.url).searchParams.get('w')) || 0
        if (w && !WIDTHS.has(w)) return new Response('bad width', { status: 400 })
        if (src.protocol !== 'https:' || src.port || !HOSTS.has(src.hostname)) return new Response('forbidden', { status: 403 })
        const res = await fetch(src, { redirect: 'error' }).catch(() => null)
        const type = res?.headers.get('content-type') ?? ''
        // raster only: an SVG served from our origin could run script (stored XSS)
        if (!res?.ok || !/^image\/(png|jpe?g|webp|gif|avif)\b/i.test(type)) return new Response('not found', { status: 404 })
        let body: BodyInit | null = res.body
        let outType = type
        if (w) {
          try {
            const sharp = (await import('sharp')).default
            body = new Uint8Array(await sharp(Buffer.from(await res.arrayBuffer()), { animated: false }).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer())
            outType = 'image/webp'
          } catch {
            return new Response('not found', { status: 404 }) // body already consumed; broken image just drops out of the scene
          }
        }
        return new Response(body, {
          headers: {
            'content-type': outType,
            'cache-control': 'public, max-age=86400',
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'; sandbox",
          },
        })
      },
    },
  },
})
