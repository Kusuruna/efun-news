// /test storytelling greybox: one fixed canvas, camera flies a spline driven by window scroll (works with Lenis).
// ponytail: primitives only (boxes/spheres) to judge pacing + camera path; swap each chapter group for real glTF later.
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Billboard, Environment, Float, Html, Image, Lightformer, Stars, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Game } from '~/lib/types'
import { safeUrl } from '~/lib/format'
import { LOGO_MARK } from './layout'

export const GAP = 22
// chapter order (must match the text chapters in routes/index.tsx); reorder here only
const CHAPTER = { about: 0, services: 1, games: 2, community: 3, cta: 4 } // world distance between chapters along -z
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const BLUE = '#3fa9e0'
const SKY = '#8dd6f5'

// chapter k sits at z = -k*GAP, on the side opposite its text (text: even → left, odd → right)
const side = (k: number) => (k % 2 ? -3.2 : 3.2)

// Same rule as the `side` variant in styles.css: ≥ 768px wide, or a phone turned sideways (landscape, ≥ 560px) puts
// the text in a column beside the 3D. Otherwise (portrait phones) the text is a card at the bottom, 3D above it.
const isPortrait = (w: number, h: number) => !(w >= 768 || (w > h && w >= 560))
// portrait: look straight at each chapter, tilted down a little (as the old hand-placed phone camera did)
const PORTRAIT_DIR = new THREE.Vector3(0, -3.8, -14).normalize()

// The glowing road through every chapter's spot, running on past the last one ("the next leg"). Shared by Journey
// (draws it) and the finale camera (frames it).
const roadCurve = (n: number) => {
  const stops = n - 1 // chapters before the finale
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(side(0), 0, 10), // starts just before chapter 0
    ...Array.from({ length: stops }, (_, k) => new THREE.Vector3(side(k), k % 2 ? 0.6 : -0.6, -k * GAP)),
    new THREE.Vector3(0, 1, -(stops - 1) * GAP - 18),
    new THREE.Vector3(-6, 3, -(stops - 1) * GAP - 40), // the next leg, fading into the dark
  ])
}

// Finale ("Đồng hành cùng mỗi chặng đường"): the camera looks back down the whole road from high up on the right.
// Only the viewing direction is fixed (the design); distance and offset are solved per screen by fitView, so the road
// and every chapter on it always sit in the space the text card leaves free.
const FINAL_DIR = new THREE.Vector3(-39, -23, -44).normalize()
const FINAL_REF_D = 72 // the distance the finale's fog was tuned at

// What the camera has to fit for each chapter on a wide screen: the object's centre offset from side(k) and its
// on-screen half-width / half-height in world units (ring, orbit, galaxy disk… as seen from the front).
const FRAME: Record<number, { x: number; rx: number; ry: number }> = {
  [CHAPTER.about]: { x: 0, rx: 3.7, ry: 2.6 }, // the badge itself is ~5 tall, plus its float
  [CHAPTER.services]: { x: -1.2, rx: 3.2, ry: 2.4 }, // station is nudged away from the text (see Chapters)
  [CHAPTER.games]: { x: 0, rx: 3.9, ry: 2.2 },
  [CHAPTER.community]: { x: -0.9, rx: 3.7, ry: 2.8 }, // galaxy group sits at x −0.9 inside its chapter
}
const FILL = 0.8 // the object fills at most 80% of its free area: breathing room, and spinning icons never clip
const BASE_D = 9 // camera distance the scene was designed at (fog, tilt are tuned for it)

// The part of the screen (0..1 of the width) not covered by chapter k's text. Measured from the real text card
// (section #ch-k in routes/index.tsx), so it follows the font size, browser zoom and the card's max width.
function freeSpan(k: number, w: number): [number, number] {
  const textLeft = k % 2 === 0
  const box = typeof document === 'undefined' ? undefined : document.querySelector(`#ch-${k} > div`)?.getBoundingClientRect()
  const GAP_PX = 24 // between text and 3D
  const EDGE_L = 24 // "Bỏ qua" button corner
  const EDGE_R = 64 // chapter dots
  let lo = textLeft ? (box?.width ? box.right + GAP_PX : w * 0.45) / w : EDGE_L / w
  let hi = textLeft ? 1 - EDGE_R / w : (box?.width ? box.left - GAP_PX : w * 0.55) / w
  if (hi - lo < 0.3) [lo, hi] = textLeft ? [0.4, 1 - EDGE_R / w] : [EDGE_L / w, 0.6] // squeezed: overlap the text a bit rather than shrink to a dot
  return [lo, hi]
}

type Zone = { x0: number; x1: number; y0: number; y1: number } // NDC box, y up
const HEADER = 72 // site header height (px) + a little air

// Free screen area for chapter k as an NDC box. Landscape: beside the text column, below the header. Portrait: above
// the text card (measured inside its own section, so it doesn't matter where the page is scrolled right now).
function freeZone(k: number, w: number, h: number, portrait: boolean): Zone {
  if (!portrait) {
    const [lo, hi] = freeSpan(k, w)
    return { x0: 2 * lo - 1, x1: 2 * hi - 1, y0: -1 + (2 * 24) / h, y1: 1 - (2 * HEADER) / h }
  }
  const card = typeof document === 'undefined' ? null : document.querySelector(`#ch-${k} > div`)
  const top = card ? card.getBoundingClientRect().top - card.parentElement!.getBoundingClientRect().top : h * 0.5
  const bottom = THREE.MathUtils.clamp(top - 16, HEADER + h * 0.3, h) // tall card: let the 3D sit behind its top rather than vanish
  return { x0: -1 + (2 * 16) / w, x1: 1 - (2 * 48) / w, y0: 1 - (2 * bottom) / h, y1: 1 - (2 * HEADER) / h }
}

// Place a camera looking along `dir` so every point lands inside `zone` (shrunk by `fill`), as large as possible.
// Camera = ctr − dir·d + right·sx + up·sy. For a point with offset q from ctr, its screen x is
// (q·right − sx) / ((q·dir + d)·hh), so "x0 ≤ screen x ≤ x1" is linear in sx for a fixed d:
//   q·right − x1·hh·(q·dir + d) ≤ sx ≤ q·right − x0·hh·(q·dir + d)   (same for y with up, hv, sy).
// Each axis is solvable once the largest lower bound ≤ the smallest upper bound, which only gets easier as d grows,
// so: binary-search the smallest workable d, then put sx / sy in the middle of their allowed range. Exact, no drift.
const UP = new THREE.Vector3(0, 1, 0)
// minD: never come closer than this. Up close the nearest chapter balloons (perspective) and dwarfs the rest of the
// road, so roomy screens keep the designed distance and the leftover room just becomes margin.
function fitView(pts: THREE.Vector3[], dir: THREE.Vector3, zone: Zone, hv: number, hh: number, minD: number, fill = 0.9) {
  const right = new THREE.Vector3().crossVectors(dir, UP).normalize()
  const up = new THREE.Vector3().crossVectors(right, dir) // same basis camera.lookAt builds, so the fit matches
  const ctr = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3())
  const shrink = (a: number, b: number) => [(a + b) / 2 - ((b - a) / 2) * fill, (a + b) / 2 + ((b - a) / 2) * fill]
  const [x0, x1] = shrink(zone.x0, zone.x1)
  const [y0, y1] = shrink(zone.y0, zone.y1)
  const q = pts.map((p) => {
    const o = p.clone().sub(ctr)
    return { r: o.dot(right), u: o.dot(up), f: o.dot(dir) }
  })
  const nearest = Math.max(...q.map((o) => -o.f)) // d must keep every point in front of the camera
  // allowed [lo, hi] for sx and sy at distance d
  const range = (d: number) => {
    let xl = -Infinity, xh = Infinity, yl = -Infinity, yh = Infinity
    for (const o of q) {
      const z = o.f + d
      xl = Math.max(xl, o.r - x1 * hh * z)
      xh = Math.min(xh, o.r - x0 * hh * z)
      yl = Math.max(yl, o.u - y1 * hv * z)
      yh = Math.min(yh, o.u - y0 * hv * z)
    }
    return { xl, xh, yl, yh, ok: xl <= xh && yl <= yh }
  }
  let a = nearest + 1
  let b = Math.max(a, 50)
  while (!range(b).ok && b < 1e4) b *= 2
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2
    if (range(m).ok) b = m
    else a = m
  }
  const d = Math.max(b, minD)
  const { xl, xh, yl, yh } = range(d)
  const cam = ctr.clone().addScaledVector(dir, -d).addScaledVector(right, (xl + xh) / 2).addScaledVector(up, (yl + yh) / 2)
  return { pos: cam, look: cam.clone().addScaledVector(dir, d), d }
}

// The space chapter k's object takes: a box around its spot (depth ≈ width: rings and orbits are round).
function objectPoints(k: number) {
  const f = FRAME[k] ?? { x: 0, rx: 3.5, ry: 2.5 }
  const c = new THREE.Vector3(side(k) + f.x, 0, -k * GAP)
  const pts: THREE.Vector3[] = []
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) pts.push(c.clone().add(new THREE.Vector3(dx * f.rx, dy * f.ry, dz * f.rx)))
  return pts
}

// What the finale must show: the road itself, plus each chapter's object around its spot on it.
function finalePoints(n: number) {
  const pts = roadCurve(n).getPoints(80)
  for (let k = 0; k < n - 1; k++) pts.push(...objectPoints(k))
  return pts
}

// Landscape: for each chapter, pick the camera distance that fits the object in the free area (and in the height),
// then slide the camera sideways so the object's centre lands in the middle of that area. Looking straight ahead,
// a point at world offset dx shows at NDC dx / (d·tan(fov/2)·aspect), which is all this needs.
// Portrait (phones): the text card sits at the bottom, so the camera parks straight in front of each chapter, further
// back, and looks below it → the 3D sits centred in the top half instead of half off-screen behind the card.
const rig = (n: number, w: number, h: number, fov: number) => {
  const last = n - 1
  const portrait = isPortrait(w, h)
  const aspect = w / h
  const hv = Math.tan(THREE.MathUtils.degToRad(fov / 2))
  const hh = hv * aspect
  const pos: THREE.Vector3[] = []
  const look: THREE.Vector3[] = []
  const dist: number[] = []
  for (let k = 0; k < n; k++) {
    if (k === last) {
      const zone = freeZone(k, w, h, portrait)
      // wide screens: pull the road a little left, towards the text (it otherwise drifts to the far right edge).
      // Only out of spare room: a narrow free area (laptops) keeps all of it, so the road doesn't shrink or hit the text
      if (!portrait) zone.x1 -= Math.max(0, zone.x1 - zone.x0 - 0.85) * 0.5
      const fin = fitView(finalePoints(n), FINAL_DIR, zone, hv, hh, FINAL_REF_D)
      pos.push(fin.pos)
      look.push(fin.look)
      dist.push(BASE_D + Math.max(0, fin.d - FINAL_REF_D)) // further back than designed → fog moves back with it
    } else if (portrait) {
      // fit the object into the space above the text card (measured), never closer than designed
      const fit = fitView(objectPoints(k), PORTRAIT_DIR, freeZone(k, w, h, true), hv, hh, BASE_D)
      pos.push(fit.pos)
      look.push(fit.look)
      dist.push(fit.d)
    } else {
      const f = FRAME[k] ?? { x: 0, rx: 3.5, ry: 2.5 }
      const [lo, hi] = freeSpan(k, w)
      const c = lo + hi - 1 // centre of the free area, in NDC (−1..1)
      const half = hi - lo // its half-width, in NDC
      // never closer than designed: wide / ultrawide screens look like 16:9, only cramped ones back off
      const d = Math.max(f.rx / (FILL * half * hh), f.ry / (FILL * hv), BASE_D)
      const x = side(k) + f.x - c * d * hh
      pos.push(new THREE.Vector3(x, ((1.2 - (k % 2) * 0.8) * d) / BASE_D, d - k * GAP)) // same slight downward tilt at any distance
      look.push(new THREE.Vector3(x, 0, -k * GAP))
      dist.push(d)
    }
  }
  return { path: new THREE.CatmullRomCurve3(pos), look: new THREE.CatmullRomCurve3(look), dist }
}
function CameraRig({ progress, n }: { progress: { p: number }; n: number }) {
  const last = n - 1
  const { width, height } = useThree((s) => s.size)
  const fov = useThree((s) => (s.camera as THREE.PerspectiveCamera).fov)
  // the framing measures the text cards: measure again once web fonts have loaded and changed their size
  const [fonts, setFonts] = useState(0)
  useEffect(() => void document.fonts?.ready.then(() => setFonts(1)), [])
  const { path, look, dist } = useMemo(() => rig(n, width, height, fov), [n, width, height, fov, fonts])
  const pos = useRef(new THREE.Vector3()).current
  const tgt = useRef(new THREE.Vector3()).current
  const cur = useRef(new THREE.Vector3()).current
  useFrame(({ camera, scene }, dt) => {
    // getPoint (not getPointAt): equal parameter steps land exactly on each chapter's point at p = k/(n-1)
    path.getPoint(progress.p, pos)
    look.getPoint(progress.p, tgt)
    const f = reduced ? 1 : 1 - Math.exp(-6 * dt) // damp: scroll stays in charge, camera just eases after it
    camera.position.lerp(pos, f)
    cur.lerp(tgt, f)
    camera.lookAt(cur)
    // fog hides the chapters behind you on the way; the finale clears it to show the whole road
    const fog = scene.fog as THREE.Fog
    const t = progress.p * last
    const open = THREE.MathUtils.smoothstep(t, last - 1, last)
    // the camera stands further back on narrow screens: push the fog back with it so the chapter in view stays clear
    const i = Math.min(last - 1, Math.max(0, Math.floor(t)))
    const d = THREE.MathUtils.lerp(dist[i], dist[i + 1], THREE.MathUtils.clamp(t - i, 0, 1)) - BASE_D
    fog.near = 12 + d + open * 40
    fog.far = 40 + d + open * 120
  })
  return null
}

// The logo is a flat PNG (no vector source), so thickness = the same cut-out stacked in thin layers: front face full
// colour, inner layers darker → reads as an extruded badge when it turns.
// ponytail: layered planes; swap for an ExtrudeGeometry / glTF once design provides an SVG or 3D logo.
const LAYERS = 28
const DEPTH = 0.45
function LogoBadge() {
  const tex = useTexture(LOGO_MARK)
  tex.colorSpace = THREE.SRGBColorSpace
  return (
    <group>
      {Array.from({ length: LAYERS }, (_, i) => {
        // outer layers are one-sided faces; the back one is turned around so the logo reads correctly from behind too
        const face = i === 0 || i === LAYERS - 1
        const shade = face ? '#ffffff' : new THREE.Color(BLUE).multiplyScalar(0.35 + (0.4 * Math.abs(i - LAYERS / 2)) / LAYERS)
        return (
          <mesh key={i} position={[0, 0, -DEPTH / 2 + (DEPTH * i) / (LAYERS - 1)]} rotation={[0, i === 0 ? Math.PI : 0, 0]}>
            <planeGeometry args={[5, 5]} />
            <meshBasicMaterial map={tex} color={shade} alphaTest={0.5} side={face ? THREE.FrontSide : THREE.DoubleSide} toneMapped={false} />
          </mesh>
        )
      })}
    </group>
  )
}

// Game icon: flat rounded card facing out from the core, so it turns edge-on as the orbit spins. Two faces (back one
// turned around) so the logo never reads mirrored. Hidden until chapter 1 comes into view, then each drops in from
// above, flipping into place, staggered. All landed by local 0.42 — before the chapter is centred (0.5) — and damped so
// a jerky scroll wheel still reads smooth.
const ICON = 1.4
const hover = { i: -1 } // which game icon the pointer is on (one scene per page) → the orbit slows down
function GameIcon({ game, i, count, progress, n }: { game: Game; i: number; count: number; progress: { p: number }; n: number }) {
  const gl = useThree((s) => s.gl)
  const tex = useTexture(`/img?w=256&u=${encodeURIComponent(game.logoUrl!)}`) // same-origin proxy: some logo hosts lack CORS
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = gl.capabilities.getMaxAnisotropy() // stays crisp when the card turns edge-on
  const g = useRef<THREE.Group>(null)
  const e = useRef(0)
  const pop = useRef(0) // 0 → 1 while hovered, eased
  const [hot, setHot] = useState(false)
  const href = safeUrl(game.domain)
  const a = (i / count) * Math.PI * 2
  useFrame((_, dt) => {
    const o = g.current!
    const lag = (i / count) * 0.1
    const target = THREE.MathUtils.smoothstep(local(progress.p, CHAPTER.games, n), 0.12 + lag, 0.32 + lag)
    e.current = reduced ? target : THREE.MathUtils.damp(e.current, target, 8, dt)
    pop.current = reduced ? +hot : THREE.MathUtils.damp(pop.current, +hot, 4.5, dt)
    const k = e.current
    const h = pop.current
    o.visible = k > 0.01
    // hovered: grows, lifts out of the ring toward the viewer and tilts back a touch
    o.scale.setScalar(Math.max(1e-4, k * (1 + 0.35 * h)))
    o.position.set(0, (1 - k) * 6 + h * 0.35, h * 0.9)
    o.rotation.x = -(1 - k) * 1.4 - h * 0.12 // flips down flat-to-facing as it lands
  })
  const enter = (on: boolean) => {
    setHot(on)
    hover.i = on ? i : hover.i === i ? -1 : hover.i
    document.body.style.cursor = on && href ? 'pointer' : ''
  }
  return (
    <group position={[Math.sin(a) * 3.2, 0, Math.cos(a) * 3.2]} rotation={[0, a, 0]}>
      <group
        ref={g}
        visible={false}
        onPointerOver={(ev) => (ev.stopPropagation(), enter(true))}
        onPointerOut={() => enter(false)}
        onClick={(ev) => {
          ev.stopPropagation()
          if (href && e.current > 0.9 && dragMoved.v < 6) window.open(href, '_blank', 'noopener,noreferrer')
        }}
      >
        {[0, Math.PI].map((r) => (
          // transparent: drei only cuts the rounded corners with it on; zoom trims stray edge pixels baked into some logos
          <Image key={r} texture={tex} scale={ICON} radius={0.22} zoom={1.06} transparent rotation={[0, r, 0]} position={[0, 0, r ? -0.005 : 0.005]} toneMapped={false} />
        ))}
        {hot && (
          <Html center position={[0, -ICON / 2 - 0.3, 0]} pointerEvents="none">
            <span className="block w-44 rounded-full bg-navy/80 px-3 py-1 text-center text-xs font-semibold text-white shadow-lg shadow-blue/30 backdrop-blur transition duration-200 starting:translate-y-1 starting:opacity-0">
              {game.name}
            </span>
          </Html>
        )}
      </group>
    </group>
  )
}

// A logo / photo that fails to load (404, non-image) just drops out instead of taking the whole scene down.
class SkipOnError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export type Photo = { src: string; caption: string }
// what the DOM side has lit up: service tile, "why Efun" tile, contact button hovered
export type Ui = { on: number; ally: number; boost: boolean }

// "Dải ngân hà ký ức": a four-armed spiral galaxy of particles; the event photos are its big sparkling stars, spread
// evenly across the disk. Photos stay hidden until the pointer reaches a star, which then
// blooms into the photo. Nothing moves under the pointer (no spin, no lean) and hit areas are generous, so hover is easy.
// Scroll-in (once): the dust, packed into the core, unwinds into the four arms with a flash → the memory stars light up.
// Then: every dust grain twinkles on its own beat (GPU), a hovered star sends a ripple of light across the disk, and a
// shooting star crosses now and then. Reduced motion: born at once, no twinkle/ripple/meteors.
const CW = 1.15 // photo card: 4:3, rounded, frameless; bloomed at BLOOM×
const CH = CW * 0.75
const BLOOM = 1.7
const R = 4.6 // galaxy radius
const TWIST = 0.55 // arm curl per unit radius: open arms, not a tight swirl
const DUST = 9000 // fine star dust
const NEB = 220 // big faint glows along the arms: the milky haze that makes it read as a galaxy
const rand = (i: number, salt: number) => (Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1 // stable pseudo-random, -1..1

// count particles, radius growing with index (so drawing the first N ignites the galaxy from the core outward)
function cloud(count: number, spread: number, disk: number, colorAt: (u: number, k: number) => THREE.Color, salt: number) {
  const pos = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  for (let k = 0; k < count; k++) {
    seed[k] = rand(k, 11 + salt) * 0.5 + 0.5
    const r = R * (0.06 + 0.94 * Math.pow((k + 1) / count, 1.1))
    const u = r / R
    // `disk` share fills the space between the four arms; the inner fifth is a round bulge, so arms grow out of a core
    const inArm = u > 0.2 && rand(k, 7 + salt) > disk * 2 - 1
    const a = inArm ? (k % 4) * (Math.PI / 2) + r * TWIST + rand(k, 1 + salt) * spread * (0.5 + u) : rand(k, 8 + salt) * Math.PI
    const thick = 0.25 * (1 - u * 0.75) // thicker toward the bulge
    pos.set([Math.cos(a) * r + 0.08 * rand(k, 2 + salt), rand(k, 3 + salt) * thick, Math.sin(a) * r + 0.08 * rand(k, 9 + salt)], k * 3)
    const c = colorAt(u, k)
    col.set([c.r, c.g, c.b], k * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  return g
}

function galaxy(m: number) {
  const core = new THREE.Color('#fff4e0')
  const mid = new THREE.Color(SKY)
  const edge = new THREE.Color(BLUE)
  const deep = new THREE.Color('#1b4ba0')
  const c = new THREE.Color()
  const dust = cloud(DUST, 0.22, 0.2, (u) => c.copy(core).lerp(mid, Math.min(1, u * 2.5)).lerp(edge, Math.max(0, u * 1.6 - 0.6)), 0)
  const neb = cloud(NEB, 0.12, 0, (u, k) => c.copy(k % 3 ? deep : edge).lerp(core, Math.max(0, 0.5 - u)), 20)
  // memory stars on a sunflower (golden-angle) layout: evenly spaced across the disk, so none crowd and hover is easy
  const stars = Array.from({ length: m }, (_, i) => {
    const r = 1.1 + (R - 1.5) * Math.sqrt((i + 0.5) / m)
    const a = i * 2.39996
    return new THREE.Vector3(Math.cos(a) * r, rand(i, 6) * 0.15, Math.sin(a) * r)
  })
  return { dust, neb, stars }
}

let glowTex: THREE.Texture | undefined // soft round glow, drawn once
const glow = () => {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return (glowTex = new THREE.CanvasTexture(c))
}

let sparkTex: THREE.Texture | undefined // glow + 4-point flare: reads as "a star you can touch", drawn once
const sparkle = () => {
  if (sparkTex) return sparkTex
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.drawImage(glow().image as HTMLCanvasElement, 64, 64)
  for (const [w, h] of [[256, 6], [6, 256]]) {
    const g = w > h ? ctx.createLinearGradient(0, 0, 256, 0) : ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.5, 'rgba(255,255,255,1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(128 - w / 2, 128 - h / 2, w, h)
  }
  return (sparkTex = new THREE.CanvasTexture(c))
}

const noHit = () => null
// hint until the first hover: every few seconds one star half-opens a faint ghost of its photo, then folds back
const peek = { i: -1, v: 0, done: false, cyc: -1 }
const BIRTH = 1.6 // s: dust unwinding from the core into the arms

type GalaxyUniforms = { uBirth: { value: number }; uTime: { value: number }; uRipple: { value: THREE.Vector3 }; uRippleT: { value: number }; uRippleA: { value: number } }
// PointsMaterial + three injections: birth swirl (position), own-beat twinkle and the hover ripple (size + brightness)
function galaxyPoints(u: GalaxyUniforms, size: number, opacity: number) {
  const m = new THREE.PointsMaterial({ map: glow(), size, vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `attribute float aSeed;
uniform float uBirth, uTime, uRippleT, uRippleA;
uniform vec3 uRipple;
void main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float b = clamp(uBirth * 1.5 - length(position.xz) / ${R.toFixed(1)} * 0.5, 0.0, 1.0); // the core settles first
b = 1.0 - pow(1.0 - b, 3.0);
float ang = (1.0 - b) * 2.4;
transformed.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * transformed.xz * mix(0.04, 1.0, b);
transformed.y *= b;
float tw = 0.7 + 0.3 * sin(uTime * (1.2 + aSeed * 2.8) + aSeed * 40.0);
float wave = exp(-pow((distance(position, uRipple) - uRippleT * 3.5) * 2.5, 2.0)) * exp(-uRippleT * 0.9) * uRippleA;`)
      .replace('gl_PointSize = size;', `vColor.xyz *= 0.45 + 0.55 * tw + wave * 2.2;
gl_PointSize = size * (tw + wave * 1.3);`)
  }
  return m
}

let streakTex: THREE.Texture | undefined // meteor trail: transparent tail → white head, drawn once
const streak = () => {
  if (streakTex) return streakTex
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 8
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 256, 0)
  g.addColorStop(0, 'rgba(141,214,245,0)')
  g.addColorStop(0.85, 'rgba(200,235,255,.6)')
  g.addColorStop(1, 'rgba(255,255,255,1)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 8)
  return (streakTex = new THREE.CanvasTexture(c))
}

// one meteor at a time, every 6–10 s, falling across the galaxy from the upper left
function ShootingStar() {
  const ref = useRef<THREE.Mesh>(null)
  const st = useRef({ next: 2, t0: -9, from: new THREE.Vector3(), dir: new THREE.Vector3() }).current
  useFrame(({ clock }) => {
    const m = ref.current!
    const now = clock.elapsedTime
    if (now >= st.next) {
      const a = -0.35 - Math.random() * 0.35
      st.t0 = now
      st.next = now + 6 + Math.random() * 4
      st.from.set(-7 + Math.random() * 3, 2.5 + Math.random() * 1.5, 0.6)
      st.dir.set(Math.cos(a), Math.sin(a), 0)
      m.rotation.z = a
    }
    const p = (now - st.t0) / 0.9
    m.visible = p < 1
    if (!m.visible) return
    m.position.copy(st.from).addScaledVector(st.dir, p * 7)
    ;(m.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.PI * p)
  })
  return (
    <mesh ref={ref} visible={false} scale={[2.2, 0.035, 1]} raycast={noHit}>
      <planeGeometry />
      <meshBasicMaterial map={streak()} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
function MemoryStar({ photo, i, at, hot, setHot, born }: { photo: Photo; i: number; at: THREE.Vector3; hot: number; setHot: (i: number) => void; born: { at: number } }) {
  const gl = useThree((s) => s.gl)
  const tex = useTexture(`/img?w=512&u=${encodeURIComponent(photo.src)}`) // same-origin proxy: WebGL needs CORS
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = gl.capabilities.getMaxAnisotropy()
  const halo = useRef<THREE.Mesh>(null)
  const hit = useRef<THREE.Mesh>(null)
  const card = useRef<THREE.Group>(null)
  const img = useRef<THREE.Mesh>(null)
  const show = useRef(0)
  const pop = useRef(0)
  const dim = useRef(1)
  const me = hot === i
  useFrame(({ clock }, dt) => {
    const ease = (v: number, to: number, k: number) => (reduced ? to : THREE.MathUtils.damp(v, to, k, dt))
    // once the dust has settled, the memory stars light one by one (sunflower order = inner first)
    const since = born.at < 0 ? -1 : clock.elapsedTime - born.at
    const lit = reduced ? +(born.at >= 0) : THREE.MathUtils.smoothstep(since, BIRTH * 0.8 + i * 0.07, BIRTH * 0.8 + i * 0.07 + 0.3)
    show.current = ease(show.current, lit, 6)
    pop.current = ease(pop.current, +me, 5)
    dim.current = ease(dim.current, hot < 0 || me ? 1 : 0.35, 4.5)
    const k = show.current
    const h = Math.max(pop.current, peek.i === i ? peek.v : 0)
    const twinkle = reduced ? 1 : 0.8 + Math.sin(clock.elapsedTime * 2.2 + i * 1.7) * 0.2
    halo.current!.scale.setScalar(Math.max(1e-4, k * (0.9 * twinkle + 1.2 * h)))
    ;(halo.current!.material as THREE.MeshBasicMaterial).opacity = k * dim.current * (1 - 0.6 * h)
    // the bloomed card grows out of the star toward the viewer; the hit area grows with it so the hover holds
    const c = card.current!
    c.visible = h > 0.01
    c.scale.setScalar(Math.max(1e-4, h * BLOOM))
    c.position.z = h * 0.8
    ;(img.current!.material as THREE.Material).opacity = h
    hit.current!.scale.set(Math.max(0.95, h * CW * BLOOM), Math.max(0.95, h * CH * BLOOM), 1) // ≈ star + its glow
    hit.current!.visible = k > 0.5
  })
  return (
    <Billboard position={at}>
      <mesh ref={halo} raycast={noHit}>
        <planeGeometry />
        <meshBasicMaterial map={sparkle()} color="#dff4ff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh
        ref={hit}
        onPointerOver={(ev) => {
          ev.stopPropagation()
          setHot(i)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHot(-1)
          document.body.style.cursor = ''
        }}
        onClick={(ev) => {
          ev.stopPropagation()
          if (!me) setHot(i) // touch: first tap blooms, second opens
          else if (pop.current > 0.8) window.open(photo.src, '_blank', 'noopener,noreferrer')
        }}
      >
        <planeGeometry />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <group ref={card} visible={false}>
        <Image ref={img} texture={tex} scale={[CW, CH]} radius={0.12} transparent opacity={0} renderOrder={2} toneMapped={false} raycast={noHit} />
        {me && (
          <Html center position={[0, -CH / 2 - 0.12, 0]} pointerEvents="none">
            <span className="block w-52 rounded-full bg-navy/80 px-3 py-1 text-center text-xs font-semibold text-white shadow-lg shadow-blue/30 backdrop-blur transition duration-200 starting:translate-y-1 starting:opacity-0">
              {photo.caption}
            </span>
          </Html>
        )}
      </group>
    </Billboard>
  )
}

function Galaxy({ photos, progress, n }: { photos: Photo[]; progress: { p: number }; n: number }) {
  const { dust, neb, stars } = useRef(galaxy(photos.length)).current
  const [hot, setHot] = useState(-1)
  const born = useRef({ at: -1 }).current
  const u = useRef<GalaxyUniforms>({ uBirth: { value: 0 }, uTime: { value: 0 }, uRipple: { value: new THREE.Vector3() }, uRippleT: { value: 99 }, uRippleA: { value: 1 } }).current
  const mats = useRef({ dust: galaxyPoints(u, 0.07, 0.9), neb: galaxyPoints(u, 1.4, 0.16) }).current
  const bulge = useRef<THREE.Mesh>(null)
  // an open photo closes by tapping anywhere outside it: off the canvas here (text card, header…), on the canvas via
  // onPointerMissed below. Also with Esc, and on its own once the reader leaves this chapter.
  useEffect(() => {
    if (hot < 0) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHot(-1)
    const onDown = (e: PointerEvent) => !(e.target instanceof HTMLCanvasElement) && setHot(-1)
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onDown)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onDown)
    }
  }, [hot])
  useEffect(() => {
    if (hot < 0 || reduced) return
    u.uRipple.value.copy(stars[hot])
    u.uRippleT.value = 0
    u.uRippleA.value = 1
  }, [hot, u, stars])
  useFrame(({ clock }, dt) => {
    const now = clock.elapsedTime
    if (born.at < 0 && local(progress.p, CHAPTER.community, n) > 0.05) born.at = now
    const birth = born.at < 0 ? 0 : reduced ? 1 : Math.min(1, (now - born.at) / BIRTH)
    u.uBirth.value = birth
    u.uTime.value = reduced ? 0 : now
    u.uRippleT.value += dt
    if (hot >= 0) peek.done = true
    const pt = now - born.at - BIRTH - 1.5
    peek.i = peek.done || reduced || born.at < 0 || pt < 0 ? -1 : Math.floor((rand(Math.floor(pt / 3.5), 5) * 0.5 + 0.5) * photos.length)
    const cyc = Math.floor(pt / 3.5)
    if (peek.i >= 0 && cyc !== peek.cyc) {
      peek.cyc = cyc // each peek sends a softer ripple than a real hover
      u.uRipple.value.copy(stars[peek.i])
      u.uRippleT.value = 0
      u.uRippleA.value = 0.45
    }
    peek.v = Math.sin(Math.PI * Math.min(1, (pt % 3.5) / 1.6)) * 0.35
    if (hot >= 0 && Math.abs(progress.p * (n - 1) - CHAPTER.community) > 0.4) setHot(-1)
    mats.dust.opacity = Math.min(1, birth * 4) * (hot < 0 ? 0.9 : 0.55)
    mats.neb.opacity = Math.min(1, birth * 4) * 0.16
    const flash = reduced ? 0 : Math.sin(Math.PI * Math.min(1, birth / 0.35)) // a brief burst at the core as it's born
    const bm = bulge.current!
    bm.scale.setScalar(2.8 * (1 + flash * 0.6))
    ;(bm.material as THREE.MeshBasicMaterial).opacity = Math.min(1, birth * 3) * 0.85 + flash * 0.8
  })
  return (
    <>
      {/* onPointerMissed: a click/tap outside the open photo (empty space, the text card's margins) closes it */}
      <group position={[-0.9, 0, 0]} rotation={[0.85, 0, 0.35]} scale={0.8} onPointerMissed={() => hot >= 0 && setHot(-1)}>
        <Billboard>
          <mesh ref={bulge} raycast={noHit}>
            <planeGeometry />
            <meshBasicMaterial map={glow()} color="#d6ecff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
        <points geometry={dust} material={mats.dust} raycast={noHit} />
        <points geometry={neb} material={mats.neb} raycast={noHit} />
        {photos.map((ph, i) => (
          <SkipOnError key={ph.src + i}>
            <Suspense fallback={null}>
              <MemoryStar photo={ph} i={i} at={stars[i]} hot={hot} setHot={setHot} born={born} />
            </Suspense>
          </SkipOnError>
        ))}
      </group>
      {!reduced && <ShootingStar />}
    </>
  )
}

// Drag to spin (game orbit): the rig follows the pointer 1:1 while held, then keeps the throw and eases back
// to its own slow spin. Window listeners so the drag continues off the object. A drag of > 6px swallows the click that
// ends it, so spinning never opens a game / photo by accident.
const dragMoved = { v: 0 }
function useDragSpin() {
  const st = useRef({ on: false, x: 0, t: 0, vel: 0, pending: 0 }).current
  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (st.on) return // bubbles once per intersected child: handle the first only
    e.stopPropagation()
    Object.assign(st, { on: true, x: e.nativeEvent.clientX, t: performance.now(), vel: 0, pending: 0 })
    dragMoved.v = 0
    document.body.style.cursor = 'grabbing'
    const move = (ev: PointerEvent) => {
      const now = performance.now()
      const dx = ev.clientX - st.x
      st.pending += dx * 0.006 // px → radians
      st.vel = THREE.MathUtils.clamp(((dx * 0.006) / Math.max(8, now - st.t)) * 1000, -6, 6) // rad/s for the throw
      st.x = ev.clientX
      st.t = now
      dragMoved.v += Math.abs(dx)
    }
    const up = () => {
      st.on = false
      if (performance.now() - st.t > 80 || reduced) st.vel = 0 // held still before letting go: no throw
      document.body.style.cursor = ''
      setTimeout(() => (dragMoved.v = 0)) // after R3F's click for this pointerup has been handled
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  const step = (o: THREE.Object3D, base: number, dt: number) => {
    if (st.on) {
      o.rotation.y += st.pending
      st.pending = 0
    } else {
      o.rotation.y += base * dt + st.vel * dt
      st.vel *= Math.pow(0.08, dt) // throw fades over ~1s
    }
  }
  return { onPointerDown, step }
}

// Invisible grab area so the empty space between cards also spins the rig. Never stops propagation: cards behind it
// still get hover/click.
const GrabZone = ({ r, h }: { r: number; h: number }) => (
  <mesh onPointerOver={() => (document.body.style.cursor ||= 'grab')} onPointerOut={() => document.body.style.cursor === 'grab' && (document.body.style.cursor = '')}>
    <cylinderGeometry args={[r, r, h, 48, 1, true]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
  </mesh>
)

// local progress of chapter k: 0 when it arrives, 1 at the next one
const local = (p: number, k: number, n: number) => THREE.MathUtils.clamp(p * (n - 1) - k + 1, 0, 2) / 2

// Chapter 3 · "Trạm vũ trụ Efun": one hub (the platform) with four docked modules (the services). Picking a service
// tile turns the station the short way round until that module faces you; its windows light up, the others dim.
// It only turns when asked — no idle spin.
// Surface detail is painted on small canvases (no texture files): hull plates with seams, solar cells in a grid.
// ponytail: procedural look; swap for a modelled glTF station if design ever provides one.
const paint = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  if (typeof document === 'undefined') return null // module also loads during SSR
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
const plates = paint(256, 256, (c) => {
  c.fillStyle = '#e9edf2'
  c.fillRect(0, 0, 256, 256)
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) {
      c.fillStyle = `hsl(212 12% ${80 + ((r * 7 + k * 3) % 5) * 3}%)` // plates differ a touch in tone
      c.fillRect(k * 64 + ((r % 2) * 32) + 2, r * 64 + 2, 60, 60)
    }
})
const cells = paint(128, 128, (c) => {
  c.fillStyle = '#0a1f4d'
  c.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 4; x++) {
      const g = c.createLinearGradient(0, y * 16, 0, y * 16 + 15)
      g.addColorStop(0, '#2a5bb5')
      g.addColorStop(1, '#123a85')
      c.fillStyle = g
      c.fillRect(x * 32 + 1, y * 16 + 1, 30, 14)
    }
})
const radiator = paint(64, 64, (c) => {
  c.fillStyle = '#eef1f5'
  c.fillRect(0, 0, 64, 64)
  c.fillStyle = '#b9c2cd'
  for (let y = 0; y < 64; y += 8) c.fillRect(0, y, 64, 2) // coolant tubes
})
// same plate canvas as a bump map: the seams between plates read as raised edges in the light
const HULL = new THREE.MeshStandardMaterial({ color: '#ffffff', map: plates, bumpMap: plates, bumpScale: 3, metalness: 0.55, roughness: 0.4 })
const HATCH = new THREE.MeshStandardMaterial({ color: '#6b7787', metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide })
const RAD = new THREE.MeshStandardMaterial({ map: radiator, metalness: 0.1, roughness: 0.6 })
const PORT = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }) // warm cabin light behind the portholes
const TRIM = new THREE.MeshStandardMaterial({ color: '#b4bfcc', metalness: 0.6, roughness: 0.35 }) // bare metal: rings, caps, truss
const FOIL = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.7, roughness: 0.4 }) // not fully metal: stays gold, never mirrors black space // gold insulation blanket
const SOLAR = new THREE.MeshStandardMaterial({ map: cells, metalness: 0.6, roughness: 0.2, emissive: '#0b2a5c', emissiveIntensity: 0.25 })
// Dish antenna: a real parabolic bowl (y = 0.9·r², lathed), visible from both sides, with rim, feed horn at the
// focus (f = 1 / (4·0.9)) and three struts holding it.
const DISH_R = 0.34
const DISH_F = 1 / (4 * 0.9)
const DISH = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => new THREE.Vector2((DISH_R * i) / 12, 0.9 * ((DISH_R * i) / 12) ** 2)), 40)
const DISH_MAT = new THREE.MeshStandardMaterial({ color: '#f1f4f8', metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide })
const STRUTS = [0, 1, 2].map((k) => {
  const a = (k * Math.PI * 2) / 3
  const from = new THREE.Vector3(Math.cos(a) * DISH_R * 0.9, 0.9 * (DISH_R * 0.9) ** 2, Math.sin(a) * DISH_R * 0.9)
  const d = new THREE.Vector3(0, DISH_F, 0).sub(from)
  return { pos: from.clone().addScaledVector(d, 0.5), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), len: d.length() }
})
const NAV = ['#ff3b3b', '#3bff7a'].map((color) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true })) // port / starboard
const ARM = 2.6 // hub centre → module centre

// service-specific kit on top of / in front of a module (local: +z faces out, +y up)
function ModuleKit({ k, glass }: { k: number; glass: THREE.Material }) {
  if (k === 0)
    // online services: a dish antenna
    return (
      <group position={[0.15, 0.36, 0]}>
        <mesh position={[0, 0.12, 0]} material={TRIM}>
          <cylinderGeometry args={[0.03, 0.045, 0.26, 12]} />
        </mesh>
        {/* tilted out and up, toward the viewer when this module faces front */}
        <group position={[0, 0.27, 0]} rotation={[0.75, 0, 0]}>
          <mesh geometry={DISH} material={DISH_MAT} />
          <mesh position={[0, 0.9 * DISH_R ** 2, 0]} rotation={[Math.PI / 2, 0, 0]} material={TRIM}>
            <torusGeometry args={[DISH_R, 0.012, 8, 48]} />
          </mesh>
          {STRUTS.map((t, i) => (
            <mesh key={i} position={t.pos} quaternion={t.q} material={TRIM}>
              <cylinderGeometry args={[0.006, 0.006, t.len, 6]} />
            </mesh>
          ))}
          <mesh position={[0, DISH_F, 0]} material={TRIM}>
            <cylinderGeometry args={[0.03, 0.02, 0.07, 12]} />
          </mesh>
        </group>
      </group>
    )
  if (k === 1)
    // game dev: a big screen on the outward face
    return (
      <mesh position={[0, 0.05, 0.43]} material={glass}>
        <planeGeometry args={[0.75, 0.42]} />
      </mesh>
    )
  if (k === 2)
    // cloud: a little cloud riding on top
    return (
      <group position={[0, 0.55, 0]}>
        {([[-0.2, 0, 0.17], [0, 0.08, 0.22], [0.2, 0, 0.17]] as const).map(([x, y, r], i) => (
          <mesh key={i} position={[x, y, 0]} material={glass}>
            <sphereGeometry args={[r, 24, 24]} />
          </mesh>
        ))}
      </group>
    )
  // hosting: a server rack with rows of status lights
  return (
    <group position={[0, 0.62, 0]}>
      <mesh material={HULL}>
        <boxGeometry args={[0.6, 0.42, 0.32]} />
      </mesh>
      {[0, 1, 2].map((r) =>
        [0, 1, 2, 3].map((c) => (
          <mesh key={`${r}${c}`} position={[-0.18 + c * 0.12, 0.12 - r * 0.12, 0.17]} material={glass}>
            <sphereGeometry args={[0.025, 8, 8]} />
          </mesh>
        )),
      )}
    </group>
  )
}

function Station({ svc, progress, n }: { svc: Ui; progress: { p: number }; n: number }) {
  const rig = useRef<THREE.Group>(null)
  const turn = useRef<THREE.Group>(null)
  // per-module window glass: emissive driven by how "lit" that module is
  const glass = useRef([0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: SKY, emissive: SKY, emissiveIntensity: 0.15, toneMapped: false }))).current
  const lit = useRef([1, 0, 0, 0])
  useFrame(({ clock }, dt) => {
    const show = THREE.MathUtils.smoothstep(local(progress.p, CHAPTER.services, n), 0.1, 0.36)
    const r = rig.current!
    r.scale.setScalar(Math.max(1e-4, 0.6 + 0.4 * show))
    r.position.y = (1 - show) * -2 + (reduced ? 0 : Math.sin(clock.elapsedTime * 0.6) * 0.08) // drifts, barely
    r.visible = show > 0.01
    // module k sits at angle k·90°; face it by turning to −k·90°, choosing the nearest equivalent (short way round)
    const tu = turn.current!
    const want = (-svc.on * Math.PI) / 2
    const target = want + Math.round((tu.rotation.y - want) / (Math.PI * 2)) * Math.PI * 2
    tu.rotation.y = reduced ? target : THREE.MathUtils.damp(tu.rotation.y, target, 3, dt)
    glass.forEach((g, k) => {
      lit.current[k] = reduced ? +(svc.on === k) : THREE.MathUtils.damp(lit.current[k], +(svc.on === k), 4, dt)
      g.emissiveIntensity = 0.15 + 1.9 * lit.current[k]
    })
    const blink = reduced || (clock.elapsedTime % 1.6) < 0.12 ? 1 : 0.15 // short flash, like real nav strobes
    NAV.forEach((m) => (m.opacity = blink))
  })
  return (
    <group ref={rig} rotation={[0.28, 0, 0]}>
      {/* Efun logo floating above the hub, always facing you */}
      <Billboard position={[0, 1.35, 0]}>
        <mesh position={[0, 0, -0.2]} scale={2.4}>
          <planeGeometry />
          <meshBasicMaterial map={glow()} color={BLUE} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        <group scale={0.22}>
          <Suspense fallback={null}>
            <LogoBadge />
          </Suspense>
        </group>
      </Billboard>
      <group ref={turn}>
        {/* hub + gold insulation band + docking ring + top dome */}
        <mesh material={HULL}>
          <cylinderGeometry args={[0.85, 0.85, 0.6, 48]} />
        </mesh>
        <mesh material={FOIL}>
          <cylinderGeometry args={[0.87, 0.87, 0.18, 48]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={TRIM}>
          <torusGeometry args={[1.08, 0.05, 12, 64]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={HULL}>
          <sphereGeometry args={[0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        {/* ring of lit portholes, offset so none sits on an arm */}
        {Array.from({ length: 12 }, (_, i) => {
          const a = ((i + 0.5) / 12) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.sin(a) * 0.855, 0.19, Math.cos(a) * 0.855]} rotation={[0, a, 0]} material={PORT}>
              <circleGeometry args={[0.045, 16]} />
            </mesh>
          )
        })}
        {/* keel: mast + solar wings below */}
        <mesh position={[0, -1.2, 0]} material={HULL}>
          <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
        </mesh>
        <mesh position={[0, -1.65, 0]} material={TRIM}>
          <boxGeometry args={[4.9, 0.06, 0.06]} />
        </mesh>
        {/* radiator wing across the mast (perpendicular to the solar arrays) */}
        <mesh position={[0, -1.05, 0]} material={RAD}>
          <boxGeometry args={[0.32, 0.015, 1.4]} />
        </mesh>
        {/* rotary joints where each solar wing meets the truss */}
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.22, -1.65, 0]} rotation={[0, 0, Math.PI / 2]} material={TRIM}>
            <cylinderGeometry args={[0.08, 0.08, 0.16, 16]} />
          </mesh>
        ))}
        {[-1, 1].map((sd, i) => (
          <group key={sd}>
            {[0, 1].map((j) => (
              <mesh key={j} position={[sd * (0.75 + j * 0.92), -1.65, 0]} rotation={[0.35, 0, 0]} material={SOLAR}>
                <boxGeometry args={[0.86, 0.95, 0.02]} />
              </mesh>
            ))}
            <mesh position={[sd * 2.47, -1.65, 0]} material={NAV[i]}>
              <sphereGeometry args={[0.045, 12, 12]} />
            </mesh>
          </group>
        ))}
        {/* four modules on arms, one per service */}
        {[0, 1, 2, 3].map((k) => (
          <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
            <mesh position={[0, 0, (0.85 + ARM - 0.55) / 2]} rotation={[Math.PI / 2, 0, 0]} material={HULL}>
              <cylinderGeometry args={[0.07, 0.07, ARM - 0.55 - 0.85, 8]} />
            </mesh>
            <group position={[0, 0, ARM]}>
              {/* pod lies across the arm */}
              <mesh rotation={[0, 0, Math.PI / 2]} material={HULL}>
                <cylinderGeometry args={[0.38, 0.38, 1.1, 32]} />
              </mesh>
              {[-1, 1].map((e) => (
                <group key={e}>
                  <mesh position={[e * 0.62, 0, 0]} rotation={[0, 0, (-e * Math.PI) / 2]} material={TRIM}>
                    <cylinderGeometry args={[0.24, 0.38, 0.14, 32]} />
                  </mesh>
                  <mesh position={[e * 0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={FOIL}>
                    <cylinderGeometry args={[0.39, 0.39, 0.12, 32]} />
                  </mesh>
                </group>
              ))}
              {/* window band */}
              <mesh position={[0, 0, 0.38]} material={glass[k]}>
                <boxGeometry args={[0.6, 0.1, 0.04]} />
              </mesh>
              {/* docking hatches at both ends */}
              {[-1, 1].map((e) => (
                <group key={e} position={[e * 0.695, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                  <mesh material={TRIM}>
                    <torusGeometry args={[0.17, 0.022, 8, 32]} />
                  </mesh>
                  <mesh material={HATCH}>
                    <circleGeometry args={[0.16, 32]} />
                  </mesh>
                </group>
              ))}
              {/* EVA handrail under the window, on two stand-offs */}
              <mesh position={[0, -0.22, 0.37]} rotation={[0, 0, Math.PI / 2]} material={TRIM}>
                <cylinderGeometry args={[0.012, 0.012, 0.7, 6]} />
              </mesh>
              {[-0.3, 0.3].map((x) => (
                <mesh key={x} position={[x, -0.21, 0.345]} material={TRIM}>
                  <boxGeometry args={[0.02, 0.02, 0.05]} />
                </mesh>
              ))}
              {/* equipment boxes on the underside */}
              {[-0.22, 0.2].map((x, i) => (
                <mesh key={x} position={[x, -0.4, i ? 0.05 : -0.04]} material={i ? FOIL : HULL}>
                  <boxGeometry args={[0.22, 0.08, 0.18]} />
                </mesh>
              ))}
              <ModuleKit k={k} glass={glass[k]} />
            </group>
          </group>
        ))}
      </group>
    </group>
  )
}

// Chapter "Đồng hành": one glowing road through every chapter's spot, drawn in as the camera pulls back, running on
// past the last one ("the next leg"). Six beacons along it = the six "why Efun" tiles; picking a tile lights its
// beacon. Hovering the contact buttons sends a pulse of light down the whole road and on into the next leg.
function Journey({ svc, progress, n }: { svc: Ui; progress: { p: number }; n: number }) {
  const road = useRef(roadCurve(n)).current
  const tube = useRef(new THREE.TubeGeometry(road, 400, 0.09, 8, false)).current
  const mat = useRef(new THREE.MeshBasicMaterial({ color: SKY, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })).current
  const beacons = useRef<(THREE.Group | null)[]>([])
  const halos = useRef<(THREE.Mesh | null)[]>([])
  const pulse = useRef<THREE.Group>(null)
  const lit = useRef([0, 0, 0, 0, 0, 0])
  const glowAmt = useRef(0)
  const phase = useRef(0)
  const at = useRef(new THREE.Vector3()).current
  // beacons sit halfway between consecutive control points (start, chapters…, next leg) — never on a chapter, so
  // their glow can't cover its 3D. getPoint (not getPointAt): parameter j/(points-1) is exactly control point j.
  const segs = road.points.length - 1
  const BEACON_U = [0, 1, 2, 3, 4, 5].map((j) => (j + 0.5) / segs)
  useFrame((_, dt) => {
    const t = local(progress.p, CHAPTER.cta, n)
    const draw = THREE.MathUtils.smoothstep(t, 0.0, 0.45)
    tube.setDrawRange(0, Math.floor(draw * tube.index!.count / 6) * 6) // whole triangles only
    const ease = (v: number, to: number, k: number) => (reduced ? to : THREE.MathUtils.damp(v, to, k, dt))
    glowAmt.current = ease(glowAmt.current, +svc.boost, 3)
    mat.opacity = 0.55 + 0.45 * glowAmt.current
    beacons.current.forEach((b, i) => {
      if (!b) return
      const show = THREE.MathUtils.smoothstep(draw, BEACON_U[i], BEACON_U[i] + 0.06) // appear as the road reaches them (≈)
      lit.current[i] = ease(lit.current[i], +(svc.ally === i), 4)
      b.scale.setScalar(Math.max(1e-4, show * (1 + 0.7 * lit.current[i])))
      const h = halos.current[i]
      if (h) (h.material as THREE.MeshBasicMaterial).opacity = show * (0.35 + 0.65 * lit.current[i])
    })
    // light pulse: runs the road on loop while the contact buttons are hovered, fades out after
    const pl = pulse.current!
    pl.visible = glowAmt.current > 0.02
    if (pl.visible) {
      phase.current = (phase.current + dt * 0.3) % 1
      road.getPointAt(phase.current, at)
      pl.position.copy(at)
      pl.scale.setScalar(6 * glowAmt.current)
    }
  })
  return (
    <>
      <mesh geometry={tube} material={mat} />
      {BEACON_U.map((u, i) => (
        <group key={i} ref={(g) => void (beacons.current[i] = g)} position={road.getPoint(u)}>
          <mesh>
            <octahedronGeometry args={[0.35, 0]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <Billboard>
            <mesh ref={(m) => void (halos.current[i] = m)} scale={2.4}>
              <planeGeometry />
              <meshBasicMaterial map={glow()} color={SKY} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
          </Billboard>
        </group>
      ))}
      {/* moved as a whole (position on the Billboard, not its child) so it keeps facing the camera */}
      <Billboard ref={pulse} visible={false}>
        <mesh>
          <planeGeometry />
          <meshBasicMaterial map={glow()} color="#ffffff" transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </Billboard>
    </>
  )
}

function Chapters({ progress, n, games, photos, svc }: { progress: { p: number }; n: number; games: Game[]; photos: Photo[]; svc: Ui }) {
  const planet = useRef<THREE.Group>(null)
  const orbit = useRef<THREE.Group>(null)
  const spin = useRef(0.5)
  const orbitDrag = useDragSpin()
  const [near, setNear] = useState(false) // photos are the heaviest part: only fetch them once the viewer heads their way
  useFrame((_, dt) => {
    const s = reduced ? 0 : dt
    planet.current!.rotation.y += s * 0.6 // full 360° spin (back face is un-mirrored in LogoBadge)
    spin.current = THREE.MathUtils.damp(spin.current, hover.i < 0 ? 0.5 : 0.06, 4, dt) // eases to a crawl on hover
    orbitDrag.step(orbit.current!, reduced ? 0 : spin.current, dt)
    if (!near && progress.p * (n - 1) > CHAPTER.community - 1.4) setNear(true)
  })
  const z = (k: number) => -k * GAP
  return (
    <>
      {/* Về Efun: the Efun logo as a thick 3D badge */}
      <group ref={planet} position={[side(CHAPTER.about), 0, z(CHAPTER.about)]}>
        <Float speed={reduced ? 0 : 1.5} rotationIntensity={0.3} floatIntensity={0.6}>
          <Suspense fallback={null}>
            <LogoBadge />
          </Suspense>
        </Float>
        <mesh rotation={[1.2, 0, 0.3]}>
          <torusGeometry args={[3.6, 0.04, 8, 120]} />
          <meshBasicMaterial color={SKY} />
        </mesh>
      </group>

      {/* Game: the real game logos orbiting a core */}
      <group position={[side(CHAPTER.games), 0, z(CHAPTER.games)]} rotation={[0.35, 0, 0]}>
        {/* core: the Efun logo (same badge as chapter 0), always facing the viewer, with a soft glow behind */}
        <Billboard>
          <mesh position={[0, 0, -0.3]}>
            <planeGeometry args={[4.2, 4.2]} />
            <meshBasicMaterial map={glow()} color={BLUE} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <Float speed={reduced ? 0 : 1.5} rotationIntensity={0.25} floatIntensity={0.3}>
            <group scale={0.4}>
              <Suspense fallback={null}>
                <LogoBadge />
              </Suspense>
            </group>
          </Float>
        </Billboard>
        <group ref={orbit} onPointerDown={orbitDrag.onPointerDown}>
          <GrabZone r={4} h={2.6} />
          {games.map((g, i) => (
            <SkipOnError key={g.id}>
              <Suspense fallback={null}>
                <GameIcon game={g} i={i} count={games.length} progress={progress} n={n} />
              </Suspense>
            </SkipOnError>
          ))}
        </group>
      </group>

      {/* Cộng đồng: "dải ngân hà ký ức", event photos as the bright stars along its arms */}
      <group position={[side(CHAPTER.community), 0, z(CHAPTER.community)]}>{near && <Galaxy photos={photos} progress={progress} n={n} />}</group>

      {/* Dịch vụ: Trạm vũ trụ Efun, turned by the service tiles */}
      <group position={[side(CHAPTER.services) + FRAME[CHAPTER.services].x, 0, z(CHAPTER.services)]}>
        <Station svc={svc} progress={progress} n={n} />
      </group>

      {/* Đồng hành: the road through every chapter, seen from afar (world space: it spans all chapters) */}
      <Journey svc={svc} progress={progress} n={n} />
    </>
  )
}

export default function Story3D({ progress, n, games, photos, svc }: { progress: { p: number }; n: number; games: Game[]; photos: Photo[]; svc: Ui }) {
  return (
    // onCreated + 2 frames: the first picture is on screen → the splash (__root.tsx) may lift
    <Canvas dpr={[1, 1.5]} camera={{ fov: 50, position: [0, 1.2, 9] }} aria-hidden onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new Event('story3d:ready'))))}>
      <color attach="background" args={['#0a1a3a']} />
      <fog attach="fog" args={['#0a1a3a', 12, 40]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={2} />
      <directionalLight position={[-6, -2, -4]} intensity={0.8} color={SKY} />
      {/* built once from a few light panels (no HDR download): gives the station's metal and foil something to reflect */}
      <Environment resolution={128}>
        <Lightformer intensity={3} position={[6, 6, 4]} scale={[8, 4, 1]} />
        <Lightformer intensity={1.5} color={SKY} position={[-6, 0, -2]} scale={[4, 10, 1]} />
        <Lightformer intensity={0.6} color={BLUE} position={[0, -6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>
      <Stars radius={80} depth={60} count={2500} factor={3} fade speed={reduced ? 0 : 0.5} />
      <CameraRig progress={progress} n={n} />
      <Chapters progress={progress} n={n} games={games} photos={photos} svc={svc} />
    </Canvas>
  )
}
