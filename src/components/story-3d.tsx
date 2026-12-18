// /test storytelling greybox: one fixed canvas, camera flies a spline driven by window scroll (works with Lenis).
// ponytail: primitives only (boxes/spheres) to judge pacing + camera path; swap each chapter group for real glTF later.
import { Component, Suspense, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Billboard, Float, Html, Image, Stars, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Game } from '~/lib/types'
import { safeUrl } from '~/lib/format'
import { LOGO_MARK } from './layout'

export const GAP = 22 // world distance between chapters along -z
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const BLUE = '#3fa9e0'
const SKY = '#8dd6f5'

// chapter k sits at z = -k*GAP, on the side opposite its text (text: even → left, odd → right)
const side = (k: number) => (k % 2 ? -3.2 : 3.2)

function CameraRig({ progress, n }: { progress: { p: number }; n: number }) {
  const path = useRef(
    new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, k) => new THREE.Vector3(side(k) * 0.35, 1.2 - (k % 2) * 0.8, 9 - k * GAP))),
  ).current
  const look = useRef(new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, k) => new THREE.Vector3(side(k) * 0.5, 0, -k * GAP)))).current
  const pos = useRef(new THREE.Vector3()).current
  const tgt = useRef(new THREE.Vector3()).current
  const cur = useRef(new THREE.Vector3()).current
  useFrame(({ camera }, dt) => {
    // getPoint (not getPointAt): equal parameter steps land exactly on each chapter's point at p = k/(n-1)
    path.getPoint(progress.p, pos)
    look.getPoint(progress.p, tgt)
    const f = reduced ? 1 : 1 - Math.exp(-6 * dt) // damp: scroll stays in charge, camera just eases after it
    camera.position.lerp(pos, f)
    cur.lerp(tgt, f)
    camera.lookAt(cur)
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
    const target = THREE.MathUtils.smoothstep(local(progress.p, 1, n), 0.12 + lag, 0.32 + lag)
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
    const t = local(progress.p, 2, n)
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
    const t = local(progress.p, 2, n)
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

function Chapters({ progress, n, games, photos }: { progress: { p: number }; n: number; games: Game[]; photos: Photo[] }) {
  const planet = useRef<THREE.Group>(null)
  const orbit = useRef<THREE.Group>(null)
  const sky = useRef<THREE.Group>(null)
  const gyro = useRef<(THREE.Mesh | null)[]>([])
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
    gyro.current.forEach((r, i) => r && (r.rotation[(['x', 'y', 'z'] as const)[i]] += s * (0.4 + i * 0.25)))
    if (!near && progress.p * (n - 1) > 0.6) setNear(true)
  })
  const z = (k: number) => -k * GAP
  return (
    <>
      {/* 0 · Về Efun: the Efun logo as a thick 3D badge */}
      <group ref={planet} position={[side(0), 0, z(0)]}>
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

      {/* 1 · Game & nền tảng: the real game logos orbiting a core */}
      <group position={[side(1), 0, z(1)]} rotation={[0.35, 0, 0]}>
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

      {/* 2 · Cộng đồng: "chòm sao ký ức", event photos as stars joined into one constellation */}
      <group ref={sky} position={[side(2), 0, z(2)]}>{near && <Constellation photos={photos} progress={progress} n={n} />}</group>

      {/* 3 · Dịch vụ & công nghệ: a gyroscope, rings turning on three axes around a glowing core */}
      <group position={[side(3), 0, z(3)]}>
        <mesh>
          <sphereGeometry args={[0.55, 32, 32]} />
          <meshStandardMaterial color={SKY} emissive={SKY} emissiveIntensity={1.2} />
        </mesh>
        {[2.6, 2.1, 1.6].map((r, i) => (
          <mesh key={i} ref={(m) => void (gyro.current[i] = m)}>
            <torusGeometry args={[r, 0.05, 12, 120]} />
            <meshStandardMaterial color={i === 1 ? SKY : BLUE} metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* 4 · Đồng hành: a gate the camera ends in front of */}
      <mesh position={[side(4), 0, z(4)]}>
        <torusGeometry args={[2.6, 0.25, 16, 100]} />
        <meshStandardMaterial color={SKY} emissive={BLUE} emissiveIntensity={0.6} />
      </mesh>
    </>
  )
}

export default function Story3D({ progress, n, games, photos }: { progress: { p: number }; n: number; games: Game[]; photos: Photo[] }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 50, position: [0, 1.2, 9] }} aria-hidden>
      <color attach="background" args={['#0a1a3a']} />
      <fog attach="fog" args={['#0a1a3a', 12, 40]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={2} />
      <Stars radius={80} depth={60} count={2500} factor={3} fade speed={reduced ? 0 : 0.5} />
      <CameraRig progress={progress} n={n} />
      <Chapters progress={progress} n={n} games={games} photos={photos} />
    </Canvas>
  )
}
