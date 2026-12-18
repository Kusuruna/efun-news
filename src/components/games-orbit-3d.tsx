// Contained 3D showcase (VNG-style): Efun mark in the centre, game icons orbiting. No scroll-driven camera.
import { Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, Float, Html, Image, Sparkles, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Game } from '~/lib/types'
import { safeUrl } from '~/lib/format'
import { LOGO_MARK } from './layout'
import { OrbitLogo } from './ui'
import { handoff } from '~/lib/orbit-handoff'

// read once: matchMedia allocates a MediaQueryList per call and this was hit every frame
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Intro: the home page's "Khám phá" logo slides down onto this one (see lib/orbit-handoff). While it is still outside
// the stage: 3D logo hidden, orbit collapsed. Once inside, the whole 3D rig takes over its position/size and rides the
// rest of the way, rings + icons unfolding with the scroll. No ExploreLogo (other pages / reduced motion) → timed intro.
type Intro = { t: number } // 0 collapsed .. 1 fully out
const pending = () => handoff.active && handoff.pending
const clamp01 = (x: number) => THREE.MathUtils.clamp(x, 0, 1)
const easeOut = (x: number) => 1 - (1 - x) ** 3
const easeOutBack = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2
const grow = (t: number, delay: number, len: number) => Math.max(1e-4, easeOut(clamp01((t - delay) / len))) // scale 0 = singular matrix

const HALF = 2.2 // logo plane half-size
const ca = new THREE.Vector3()
const cb = new THREE.Vector3()
const local = new THREE.Matrix4()

// Moves + scales everything (logo, rings, icons) onto the travelling DOM logo during the hand-off; identity after.
function Rig({ rig, children }: { rig: React.RefObject<THREE.Group | null>; children: ReactNode }) {
  useFrame(({ camera, size }) => {
    const g = rig.current
    if (!g) return
    const on = handoff.active && !handoff.pending
    const upp = (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * camera.position.z) / size.height // world units per px at z=0
    g.position.set(on ? handoff.x * upp : 0, on ? -handoff.y * upp : 0, 0)
    g.scale.setScalar(on ? handoff.s : 1)
  })
  return <group ref={rig}>{children}</group>
}

function Core({ onReady, intro, stage, rig }: { onReady: () => void; intro: Intro; stage: HTMLElement; rig: React.RefObject<THREE.Group | null> }) {
  const tex = useTexture(LOGO_MARK)
  const mesh = useRef<THREE.Mesh>(null)
  const rings = useRef<(THREE.Mesh | null)[]>([])
  useEffect(onReady, [onReady]) // logo texture loaded + mounted: safe to swap out the static poster
  useFrame(({ camera, size }) => {
    const m = mesh.current
    if (!m) return
    m.visible = !pending()
    rings.current.forEach((r, k) => r?.scale.setScalar(grow(intro.t, k * 0.1, 0.4)))
    // pin the DOM stand-in ([data-orbit-logo]) onto the projected 3D logo at rest (rig undone): the slide-down's target
    const el = stage.querySelector<HTMLElement>('[data-orbit-logo]')
    if (!el || !rig.current) return
    local.copy(rig.current.matrixWorld).invert().multiply(m.matrixWorld)
    ca.set(-HALF, HALF, 0).applyMatrix4(local).project(camera)
    cb.set(HALF, -HALF, 0).applyMatrix4(local).project(camera)
    el.style.left = `${((ca.x + cb.x) / 4 + 0.5) * size.width}px`
    el.style.top = `${(0.5 - (ca.y + cb.y) / 4) * size.height}px`
    el.style.height = `${((ca.y - cb.y) / 2) * size.height}px`
  })
  return (
    <group>
      {/* bob only, no tilt: the projected logo must stay a square to match the DOM logo it swaps with */}
      <Float speed={reduced ? 0 : 2} rotationIntensity={0} floatIntensity={0.6}>
        <mesh ref={mesh}>
          <planeGeometry args={[HALF * 2, HALF * 2]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.1} /* transparent margin must not hide icons behind it */ toneMapped={false} />
        </mesh>
      </Float>
      <group>{/* inner rings stay still (spinning them in z read as a wobbling wheel); drawn first, no depth write → never cover the logo */}
        {[2.6, 3.3].map((r, k) => (
          <mesh
            key={r}
            ref={(o) => {
              rings.current[k] = o
            }}
            rotation={[Math.PI / 2.3, k * 0.7, 0]}
            renderOrder={-1}
          >
            <torusGeometry args={[r, 0.015, 16, 160]} />
            <meshBasicMaterial color={k % 2 ? '#8dd6f5' : '#3fa9e0'} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const R = 5.5 // orbit radius around the logo
const FOV = 38

// Fit the orbit to the stage: close up on wide screens (bigger), pulled back on narrow/mobile (smaller, nothing clipped).
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const unitsPerZ = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) // visible height per unit of distance
    camera.position.z = Math.max(16, 15 / (unitsPerZ * (size.width / size.height))) // keep ~15 units of width visible
    camera.updateProjectionMatrix()
  }, [camera, size])
  return null
}
const ICON = 1.8 // icon size in world units

// One broken game logo (404 / CORS) must not take the whole canvas down: just skip that icon.
class SkipOnError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
const TILT = 0.32 // view the orbit plane slightly from above so it reads as an ellipse

type Drag = { active: boolean; lastX: number; moved: number; pending: number; vel: number }

// Icons are real WebGL planes (not HTML overlays), so the depth buffer decides what's in front:
// the logo and rings cover icons behind them and icons in front cover the logo, with no fake occlusion.
function Orbit({ games, drag, stage, intro }: { games: Game[]; drag: Drag; stage: HTMLElement; intro: Intro }) {
  const plane = useRef<THREE.Group>(null) // tilted orbit plane (mouse nudges it)
  const spin = useRef<THREE.Group>(null) // rotates inside the plane
  const items = useRef<(THREE.Group | null)[]>([])
  const imgs = useRef<(THREE.Mesh | null)[]>([])
  const fronts = useRef<number[]>([])
  const pops = useRef<number[]>([]) // per-icon hover scale, eased toward 1.15 / 1
  const ring = useRef<THREE.Mesh>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const v = new THREE.Vector3()
  useFrame((state, dt) => {
    if (!plane.current || !spin.current) return
    // hand-off: unfold follows the scroll; otherwise a 1.1s timed intro
    intro.t = handoff.active ? (handoff.pending ? 0 : handoff.i) : reduced ? 1 : clamp01(intro.t + dt / 1.1)
    ring.current?.scale.setScalar(grow(intro.t, 0.2, 0.4))
    // always orbit (requested); slow, steady, no camera motion — halved under prefers-reduced-motion.
    // Drag adds the pointer delta directly; on release the throw decays back to the auto spin.
    if (drag.active) {
      spin.current.rotation.y += drag.pending
      drag.pending = 0
    } else {
      spin.current.rotation.y += dt * (reduced ? 0.2 : 0.4) + drag.vel
      drag.vel *= Math.pow(0.05, dt) // ~95% of the throw gone after 1s
    }
    plane.current.rotation.x = THREE.MathUtils.damp(plane.current.rotation.x, TILT - state.pointer.y * 0.08, 3, dt)
    plane.current.rotation.z = THREE.MathUtils.damp(plane.current.rotation.z, -0.08 + state.pointer.x * 0.06, 3, dt)
    // icons on the far side fade + shrink for depth
    const n = items.current.length
    items.current.forEach((o, k) => {
      if (!o) return
      // icons fly out from the centre one after another, with a little overshoot
      const q = easeOutBack(clamp01((intro.t - 0.1 - (k / n) * 0.35) / 0.45))
      const a = (k / n) * Math.PI * 2
      o.position.set(Math.sin(a) * R * q, 0, Math.cos(a) * R * q)
      const front = (o.getWorldPosition(v).z / R + 1) / 2 // 0 (behind) .. 1 (front)
      fronts.current[k] = front
      const pop = (pops.current[k] = reduced ? (hovered === k ? 1.15 : 1) : THREE.MathUtils.damp(pops.current[k] ?? 1, hovered === k ? 1.15 : 1, 12, dt))
      o.scale.setScalar(Math.max(1e-4, q * (0.75 + 0.25 * front) * pop))
      const m = imgs.current[k]?.material as THREE.Material | undefined
      if (m) m.opacity = clamp01(q) * (0.35 + 0.65 * front)
    })
  })
  const open = (k: number, href: string | null) => {
    if (!href || intro.t < 1 || drag.moved > 6 || fronts.current[k] < 0.4) return // drag, or icon on the far side
    window.open(href, '_blank', 'noopener,noreferrer')
  }
  return (
    <group ref={plane} rotation={[TILT, 0, -0.08]}>
      {/* orbit ring drawn before the logo (no depth write): logo + icons (renderOrder 2) always paint over it */}
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]} renderOrder={-1}>
        <torusGeometry args={[R, 0.012, 8, 100]} />
        <meshBasicMaterial color="#8dd6f5" transparent opacity={0.35} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={spin}>
        {games.map((game, k) => {
          const href = safeUrl(game.domain)
          return (
            <group
              key={game.id}
              ref={(o) => {
                items.current[k] = o
              }}
            >
              <Billboard>
                <SkipOnError>
                  <Suspense fallback={null}>
                    <Image
                      ref={(m) => {
                        imgs.current[k] = m
                      }}
                      url={`/img?u=${encodeURIComponent(game.logoUrl!)}`} // same-origin proxy: some logo hosts lack CORS
                      scale={ICON}
                      radius={0.3}
                      transparent
                      renderOrder={2}
                      toneMapped={false}
                      onClick={(e) => {
                        e.stopPropagation()
                        open(k, href)
                      }}
                      onPointerOver={(e) => {
                        e.stopPropagation()
                        setHovered(k)
                        stage.style.cursor = 'pointer'
                      }}
                      onPointerOut={() => {
                        setHovered(null)
                        stage.style.cursor = ''
                      }}
                    />
                  </Suspense>
                </SkipOnError>
                {hovered === k && (
                  <Html center position={[0, -ICON / 2 - 0.35, 0]} pointerEvents="none">
                    <span className="block w-40 text-center text-xs font-semibold text-white transition duration-200 starting:translate-y-1 starting:opacity-0">{game.name}</span>
                  </Html>
                )}
              </Billboard>
            </group>
          )
        })}
      </group>
    </group>
  )
}

export default function GamesOrbit3D({ games }: { games: Game[] }) {
  const [stage, setStage] = useState<HTMLDivElement | null>(null) // state, not ref: must exist before Html mounts
  const [visible, setVisible] = useState(false)
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const drag = useRef<Drag>({ active: false, lastX: 0, moved: 0, pending: 0, vel: 0 }).current
  const intro = useRef<Intro>({ t: 0 }).current
  const rig = useRef<THREE.Group>(null)
  const RAD_PER_PX = 0.008
  // ponytail: games without a logo are left out of the orbit (they're still on /games); add a text badge if that becomes common
  const withLogo = games.filter((g) => safeUrl(g.logoUrl))

  // Window listeners (not pointer capture) so a plain click on an icon still fires its onClick.
  const onPointerDown = (e: React.PointerEvent) => {
    Object.assign(drag, { active: true, lastX: e.clientX, moved: 0, vel: 0 })
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - drag.lastX
      drag.lastX = ev.clientX
      drag.moved += Math.abs(dx)
      drag.pending += dx * RAD_PER_PX
      drag.vel = dx * RAD_PER_PX
    }
    const up = () => {
      drag.active = false
      setTimeout(() => (drag.moved = 0)) // after the click that follows pointerup, so keyboard Enter isn't swallowed later
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }

  useEffect(() => {
    if (!stage) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting)) // pause rendering off-screen
    io.observe(stage)
    return () => io.disconnect()
  }, [stage])
  return (
    <div
      ref={setStage}
      className="relative h-[360px] w-full cursor-grab touch-pan-y select-none active:cursor-grabbing md:h-[560px] lg:h-[640px]"
      onPointerDown={onPointerDown}
      onDragStart={(e) => e.preventDefault()} // stop native image/link ghost-drag
    >
      {/* static logo until the WebGL one is ready, then crossfade */}
      <OrbitLogo className={`transition-opacity duration-500 ${ready ? 'opacity-0' : ''}`} />
      {stage && (
        <Canvas
          frameloop={visible ? 'always' : 'never'}
          eventSource={stage}
          camera={{ position: [0, 0, 17], fov: FOV }}
          dpr={[1, 1.5]}
          style={{ opacity: ready ? 1 : 0, transition: 'opacity .5s' }}
          aria-hidden
        >
          <Sparkles count={80} scale={[14, 6, 14]} size={3} color="#8dd6f5" speed={reduced ? 0 : 0.4} />
          <FitCamera />
          <Rig rig={rig}>
            <Core onReady={onReady} intro={intro} stage={stage} rig={rig} />
            <Orbit games={withLogo} drag={drag} stage={stage} intro={intro} />
          </Rig>
        </Canvas>
      )}
      {/* canvas icons aren't focusable: keyboard / screen-reader users get the same links, shown when focused */}
      <ul className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:inset-x-0 focus-within:bottom-2 focus-within:flex focus-within:flex-wrap focus-within:justify-center focus-within:gap-2">
        {withLogo.map((g) => (
          <li key={g.id}>
            <a href={safeUrl(g.domain) ?? undefined} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-3 py-1 text-sm">
              {g.name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
