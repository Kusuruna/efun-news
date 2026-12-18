// /test storytelling greybox: one fixed canvas, camera flies a spline driven by window scroll (works with Lenis).
// ponytail: primitives only (boxes/spheres) to judge pacing + camera path; swap each chapter group for real glTF later.
import { Component, Suspense, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Billboard, Float, Html, Image, Stars, useTexture } from '@react-three/drei'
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

// Finale ("Đồng hành cùng mỗi chặng đường"): the last stop pulls the camera high and wide so every chapter so far shows
// along one glowing route. ponytail: hand-placed framing for 16:9-ish screens; recheck if chapters are added.
const FINAL_POS = new THREE.Vector3(30, 20, 14)
const FINAL_LOOK = new THREE.Vector3(-9, -3, -30)
function CameraRig({ progress, n }: { progress: { p: number }; n: number }) {
  const last = n - 1
  const path = useRef(
    new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, k) => (k === last ? FINAL_POS : new THREE.Vector3(side(k) * 0.35, 1.2 - (k % 2) * 0.8, 9 - k * GAP)))),
  ).current
  const look = useRef(new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, k) => (k === last ? FINAL_LOOK : new THREE.Vector3(side(k) * 0.5, 0, -k * GAP))))).current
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
    const open = THREE.MathUtils.smoothstep(progress.p * last, last - 1, last)
    fog.near = 12 + open * 40
    fog.far = 40 + open * 120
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
  const tex = useTexture(`/img?u=${encodeURIComponent(game.logoUrl!)}`) // same-origin proxy: some logo hosts lack CORS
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

// "Chòm sao ký ức": each photo is a star, the community is the constellation that links them. Photos hang at different
// depths (so the pointer-lean gives real parallax), joined to their nearest neighbours by thin lines. Nothing spins.
// Scroll-in: stars ignite → lines draw themselves → photos rise out of the depth. Any count fits (spread grows).
const CW = 1.15 // card: 4:3, rounded, frameless
const CH = CW * 0.75
const rand = (i: number, salt: number) => (Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1 // stable pseudo-random, -1..1
function constellation(m: number) {
  const cols = Math.ceil(Math.sqrt(m * 1.6))
  const rows = Math.ceil(m / cols)
  const pts = Array.from({ length: m }, (_, i) => {
    const row = Math.floor(i / cols)
    return new THREE.Vector3(
      (i % cols - (cols - 1) / 2 + (row % 2) * 0.5) * CW * 1.2 + rand(i, 1) * 0.35,
      ((rows - 1) / 2 - row) * CH * 1.55 + rand(i, 2) * 0.3,
      rand(i, 3) * 1.8, // depth spread
    )
  })
  // each star → its nearest neighbour, every third also → its 2nd nearest; deduped, ordered so the drawing flows
  const seen = new Set<string>()
  const edges: [number, number][] = []
  pts.forEach((pt, i) => {
    const near = pts.map((q, j) => [j, j === i ? Infinity : pt.distanceTo(q)] as const).sort((x, y) => x[1] - y[1])
    for (const [j] of near.slice(0, i % 3 ? 1 : 2)) {
      const key = `${Math.min(i, j)}-${Math.max(i, j)}`
      if (!seen.has(key)) seen.add(key), edges.push([Math.min(i, j), Math.max(i, j)])
    }
  })
  edges.sort((x, y) => x[0] - y[0])
  return { pts, edges }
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

function PhotoStar({ photo, i, count, at, hot, setHot, progress, n }: { photo: Photo; i: number; count: number; at: THREE.Vector3; hot: number; setHot: (i: number) => void; progress: { p: number }; n: number }) {
  const gl = useThree((s) => s.gl)
  const tex = useTexture(`/img?u=${encodeURIComponent(photo.src)}`) // same-origin proxy: WebGL needs CORS
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = gl.capabilities.getMaxAnisotropy()
  const card = useRef<THREE.Group>(null)
  const img = useRef<THREE.Mesh>(null)
  const halo = useRef<THREE.Mesh>(null)
  const show = useRef(0)
  const pop = useRef(0)
  const dim = useRef(1)
  const me = hot === i
  useFrame(({ clock }, dt) => {
    const t = local(progress.p, CHAPTER.community, n)
    const lag = (i / count) * 0.12
    const star = THREE.MathUtils.smoothstep(t, 0.04 + lag * 0.5, 0.14 + lag * 0.5) // the point of light first
    const target = THREE.MathUtils.smoothstep(t, 0.2 + lag, 0.36 + lag) // then the photo
    const ease = (v: number, to: number, k: number) => (reduced ? to : THREE.MathUtils.damp(v, to, k, dt))
    show.current = ease(show.current, target, 6)
    pop.current = ease(pop.current, +me, 4.5)
    dim.current = ease(dim.current, hot < 0 || me ? 1 : 0.3, 4.5)
    const k = show.current
    const h = pop.current
    const c = card.current!
    c.visible = k > 0.01
    c.position.set(0, 0, (1 - k) * -3 + h * 1) // rises out of the depth; hovered drifts toward you
    c.scale.setScalar(Math.max(1e-4, (0.6 + 0.4 * k) * (1 + 0.3 * h)))
    ;(img.current!.material as THREE.Material).opacity = k * dim.current
    const twinkle = reduced ? 1 : 0.85 + Math.sin(clock.elapsedTime * 2 + i * 1.7) * 0.15
    const hl = halo.current!
    hl.scale.setScalar(star * (k > 0.5 ? CW * 2.2 * (1 + 0.4 * h) : 0.9))
    ;(hl.material as THREE.MeshBasicMaterial).opacity = star * twinkle * (0.35 + 0.4 * h) * dim.current
  })
  return (
    <group position={at}>
      <mesh ref={halo} renderOrder={1}>
        <planeGeometry />
        <meshBasicMaterial map={glow()} color={SKY} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <group
        ref={card}
        visible={false}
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
          if (show.current > 0.9) window.open(photo.src, '_blank', 'noopener,noreferrer')
        }}
      >
        <Image ref={img} texture={tex} scale={[CW, CH]} radius={0.12} transparent opacity={0} renderOrder={2} toneMapped={false} />
        {me && (
          <Html center position={[0, -CH / 2 - 0.25, 0]} pointerEvents="none">
            <span className="block w-52 rounded-full bg-navy/80 px-3 py-1 text-center text-xs font-semibold text-white shadow-lg shadow-blue/30 backdrop-blur transition duration-200 starting:translate-y-1 starting:opacity-0">
              {photo.caption}
            </span>
          </Html>
        )}
      </group>
    </group>
  )
}

function Constellation({ photos, progress, n }: { photos: Photo[]; progress: { p: number }; n: number }) {
  const { pts, edges } = useRef(constellation(photos.length)).current
  const [hot, setHot] = useState(-1)
  const lines = useRef<THREE.LineSegments>(null)
  const lit = useRef<THREE.LineSegments>(null)
  const geo = useRef(new THREE.BufferGeometry().setFromPoints(edges.flatMap(([a, b]) => [pts[a], pts[b]]))).current
  const litGeo = useRef(new THREE.BufferGeometry()).current
  // lines touching the hovered photo, drawn brighter on top
  const litFor = useRef(-2)
  useFrame(() => {
    const t = local(progress.p, CHAPTER.community, n)
    const draw = THREE.MathUtils.smoothstep(t, 0.1, 0.3) // lines draw themselves in order
    geo.setDrawRange(0, Math.floor(draw * edges.length) * 2)
    ;(lines.current!.material as THREE.LineBasicMaterial).opacity = hot < 0 ? 0.35 : 0.12
    if (litFor.current !== hot) {
      litFor.current = hot
      litGeo.setFromPoints(edges.filter((e) => e.includes(hot)).flatMap(([a, b]) => [pts[a], pts[b]]))
    }
    lit.current!.visible = hot >= 0
  })
  return (
    <>
      <lineSegments ref={lines} geometry={geo}>
        <lineBasicMaterial color={SKY} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
      </lineSegments>
      <lineSegments ref={lit} geometry={litGeo} visible={false}>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </lineSegments>
      {photos.map((ph, i) => (
        <SkipOnError key={ph.src + i}>
          <Suspense fallback={null}>
            <PhotoStar photo={ph} i={i} count={photos.length} at={pts[i]} hot={hot} setHot={setHot} progress={progress} n={n} />
          </Suspense>
        </SkipOnError>
      ))}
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
const HULL = new THREE.MeshStandardMaterial({ color: '#c9d4e2', metalness: 0.65, roughness: 0.35 })
const TRIM = new THREE.MeshStandardMaterial({ color: BLUE, metalness: 0.5, roughness: 0.3 })
const SOLAR = new THREE.MeshStandardMaterial({ color: '#1b4ba0', metalness: 0.8, roughness: 0.25, emissive: '#0b2a5c', emissiveIntensity: 0.4 })
const ARM = 2.6 // hub centre → module centre

// service-specific kit on top of / in front of a module (local: +z faces out, +y up)
function ModuleKit({ k, glass }: { k: number; glass: THREE.Material }) {
  if (k === 0)
    // online services: a dish antenna
    return (
      <group position={[0.15, 0.42, 0]}>
        <mesh position={[0, 0.12, 0]} material={HULL}>
          <cylinderGeometry args={[0.03, 0.03, 0.25, 8]} />
        </mesh>
        <mesh position={[0, 0.3, 0.05]} rotation={[-0.9, 0, 0]} material={HULL}>
          <sphereGeometry args={[0.32, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3.2]} />
        </mesh>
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
      <mesh material={TRIM}>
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
        {/* hub + docking ring + top dome */}
        <mesh material={HULL}>
          <cylinderGeometry args={[0.85, 0.85, 0.6, 48]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={TRIM}>
          <torusGeometry args={[1.08, 0.07, 12, 64]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={HULL}>
          <sphereGeometry args={[0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        {/* keel: mast + solar wings below */}
        <mesh position={[0, -1.2, 0]} material={HULL}>
          <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 1.05, -1.65, 0]} material={SOLAR}>
            <boxGeometry args={[1.6, 0.55, 0.03]} />
          </mesh>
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
                <capsuleGeometry args={[0.4, 0.9, 8, 24]} />
              </mesh>
              {/* window band */}
              <mesh position={[0, 0, 0.39]} material={glass[k]}>
                <boxGeometry args={[1.0, 0.1, 0.04]} />
              </mesh>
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
  const stops = n - 1 // chapters before the finale
  const road = useRef(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(side(0), 0, 10), // starts just before chapter 0
      ...Array.from({ length: stops }, (_, k) => new THREE.Vector3(side(k), k % 2 ? 0.6 : -0.6, -k * GAP)),
      new THREE.Vector3(0, 1, -(stops - 1) * GAP - 18),
      new THREE.Vector3(-6, 3, -(stops - 1) * GAP - 40), // the next leg, fading into the dark
    ]),
  ).current
  const tube = useRef(new THREE.TubeGeometry(road, 400, 0.09, 8, false)).current
  const mat = useRef(new THREE.MeshBasicMaterial({ color: SKY, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })).current
  const beacons = useRef<(THREE.Group | null)[]>([])
  const halos = useRef<(THREE.Mesh | null)[]>([])
  const pulse = useRef<THREE.Group>(null)
  const lit = useRef([0, 0, 0, 0, 0, 0])
  const glowAmt = useRef(0)
  const phase = useRef(0)
  const at = useRef(new THREE.Vector3()).current
  const BEACON_T = [0.1, 0.22, 0.34, 0.46, 0.58, 0.7] // spread along the travelled part of the road
  useFrame((_, dt) => {
    const t = local(progress.p, CHAPTER.cta, n)
    const draw = THREE.MathUtils.smoothstep(t, 0.0, 0.45)
    tube.setDrawRange(0, Math.floor(draw * tube.index!.count / 6) * 6) // whole triangles only
    const ease = (v: number, to: number, k: number) => (reduced ? to : THREE.MathUtils.damp(v, to, k, dt))
    glowAmt.current = ease(glowAmt.current, +svc.boost, 3)
    mat.opacity = 0.55 + 0.45 * glowAmt.current
    beacons.current.forEach((b, i) => {
      if (!b) return
      const show = THREE.MathUtils.smoothstep(draw, BEACON_T[i] / 0.8, BEACON_T[i] / 0.8 + 0.08) // appear as the road reaches them
      lit.current[i] = ease(lit.current[i], +(svc.ally === i), 4)
      b.scale.setScalar(Math.max(1e-4, show * (1 + 1.4 * lit.current[i])))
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
      {BEACON_T.map((bt, i) => (
        <group key={i} ref={(g) => void (beacons.current[i] = g)} position={road.getPointAt(bt)}>
          <mesh>
            <octahedronGeometry args={[0.35, 0]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <Billboard>
            <mesh ref={(m) => void (halos.current[i] = m)} scale={4}>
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
  const sky = useRef<THREE.Group>(null)
  const spin = useRef(0.5)
  const orbitDrag = useDragSpin()
  const [near, setNear] = useState(false) // photos are the heaviest part: only fetch them once the viewer heads their way
  useFrame(({ pointer }, dt) => {
    const s = reduced ? 0 : dt
    planet.current!.rotation.y += s * 0.6 // full 360° spin (back face is un-mirrored in LogoBadge)
    spin.current = THREE.MathUtils.damp(spin.current, hover.i < 0 ? 0.5 : 0.06, 4, dt) // eases to a crawl on hover
    orbitDrag.step(orbit.current!, reduced ? 0 : spin.current, dt)
    // the constellation leans a touch toward the pointer: photos at different depths shift apart (parallax), no spin
    const sk = sky.current!
    sk.rotation.x = THREE.MathUtils.damp(sk.rotation.x, reduced ? 0 : -pointer.y * 0.12, 3, dt)
    sk.rotation.y = THREE.MathUtils.damp(sk.rotation.y, reduced ? 0 : pointer.x * 0.18, 3, dt)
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

      {/* Cộng đồng: "chòm sao ký ức", event photos as stars joined into one constellation */}
      <group ref={sky} position={[side(CHAPTER.community), 0, z(CHAPTER.community)]}>{near && <Constellation photos={photos} progress={progress} n={n} />}</group>

      {/* Dịch vụ: Trạm vũ trụ Efun, turned by the service tiles */}
      <group position={[side(CHAPTER.services), 0, z(CHAPTER.services)]}>
        <Station svc={svc} progress={progress} n={n} />
      </group>

      {/* Đồng hành: the road through every chapter, seen from afar (world space: it spans all chapters) */}
      <Journey svc={svc} progress={progress} n={n} />
    </>
  )
}

export default function Story3D({ progress, n, games, photos, svc }: { progress: { p: number }; n: number; games: Game[]; photos: Photo[]; svc: Ui }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 50, position: [0, 1.2, 9] }} aria-hidden>
      <color attach="background" args={['#0a1a3a']} />
      <fog attach="fog" args={['#0a1a3a', 12, 40]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={2} />
      <Stars radius={80} depth={60} count={2500} factor={3} fade speed={reduced ? 0 : 0.5} />
      <CameraRig progress={progress} n={n} />
      <Chapters progress={progress} n={n} games={games} photos={photos} svc={svc} />
    </Canvas>
  )
}
