// Contained 3D showcase (VNG-style): Efun mark in the centre, game icons orbiting. No scroll-driven camera.
import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Html, Sparkles, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Game } from '~/lib/types'
import { safeUrl } from '~/lib/format'
import { LOGO_MARK } from './layout'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function Core() {
  const tex = useTexture(LOGO_MARK)
  const rings = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (rings.current && !reduced()) rings.current.rotation.z += dt * 0.15
  })
  return (
    <group>
      <Float speed={reduced() ? 0 : 2} rotationIntensity={0.3} floatIntensity={0.6}>
        <mesh>
          <planeGeometry args={[4.4, 4.4]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      </Float>
      <group ref={rings}>
        {[2.6, 3.3].map((r, k) => (
          <mesh key={r} rotation={[Math.PI / 2.3, k * 0.7, 0]}>
            <torusGeometry args={[r, 0.015, 16, 160]} />
            <meshBasicMaterial color={k ? '#8dd6f5' : '#3fa9e0'} transparent opacity={0.55} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const R = 5.5 // orbit radius around the logo
const TILT = 0.32 // view the orbit plane slightly from above so it reads as an ellipse

type Drag = { active: boolean; lastX: number; moved: number; pending: number; vel: number }

function Orbit({ games, portal, drag }: { games: Game[]; portal: HTMLElement; drag: Drag }) {
  const plane = useRef<THREE.Group>(null) // tilted orbit plane (mouse nudges it)
  const spin = useRef<THREE.Group>(null) // rotates inside the plane
  const items = useRef<(THREE.Group | null)[]>([])
  const els = useRef<(HTMLElement | null)[]>([])
  const v = new THREE.Vector3()
  useFrame((state, dt) => {
    if (!plane.current || !spin.current) return
    // always orbit (requested); slow, steady, no camera motion — halved under prefers-reduced-motion.
    // Drag adds the pointer delta directly; on release the throw decays back to the auto spin.
    if (drag.active) {
      spin.current.rotation.y += drag.pending
      drag.pending = 0
    } else {
      spin.current.rotation.y += dt * (reduced() ? 0.2 : 0.4) + drag.vel
      drag.vel *= Math.pow(0.05, dt) // ~95% of the throw gone after 1s
    }
    plane.current.rotation.x = THREE.MathUtils.damp(plane.current.rotation.x, TILT - state.pointer.y * 0.08, 3, dt)
    plane.current.rotation.z = THREE.MathUtils.damp(plane.current.rotation.z, -0.08 + state.pointer.x * 0.06, 3, dt)
    // icons on the far side of the logo fade + shrink, so they visibly pass behind it
    items.current.forEach((o, k) => {
      const el = els.current[k]
      if (!o || !el) return
      const depth = o.getWorldPosition(v).z / R // -1 (behind) .. 1 (front)
      const front = (depth + 1) / 2
      el.style.opacity = String(0.35 + 0.65 * front)
      el.style.transform = `scale(${0.75 + 0.25 * front})`
      el.style.pointerEvents = front > 0.4 ? 'auto' : 'none'
    })
  })
  return (
    <group ref={plane} rotation={[TILT, 0, -0.08]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R, 0.012, 8, 200]} />
        <meshBasicMaterial color="#8dd6f5" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <group ref={spin}>
        {games.map((game, k) => {
          const a = (k / games.length) * Math.PI * 2
          const href = safeUrl(game.domain)
          return (
            <group
              key={game.id}
              ref={(o) => {
                items.current[k] = o
              }}
              position={[Math.sin(a) * R, 0, Math.cos(a) * R]}
            >
              <Html sprite transform distanceFactor={9} portal={{ current: portal }} zIndexRange={[20, 0]}>
                <a
                  ref={(el) => {
                    els.current[k] = el
                  }}
                  href={href ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={game.name}
                  title={game.name}
                  className="group flex flex-col items-center gap-2"
                >
                  <span className="grid h-20 w-20 place-items-center overflow-hidden rounded-2xl border border-white/20 bg-[#0d2250] shadow-[0_0_30px_rgba(63,169,224,.45)] transition group-hover:scale-110 group-hover:border-sky">
                    {game.logoUrl ? (
                      <img src={game.logoUrl} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <b className="font-display text-2xl text-white">{game.name[0]}</b>
                    )}
                  </span>
                  <span className="max-w-32 text-center text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">{game.name}</span>
                </a>
              </Html>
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
  const drag = useRef<Drag>({ active: false, lastX: 0, moved: 0, pending: 0, vel: 0 }).current
  const RAD_PER_PX = 0.008

  // Window listeners (not pointer capture) so a plain click on an icon still reaches its link.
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
      className="relative h-[420px] w-full cursor-grab touch-pan-y select-none active:cursor-grabbing md:h-[520px]"
      onPointerDown={onPointerDown}
      onClickCapture={(e) => {
        if (drag.moved > 6) e.preventDefault() // it was a drag, not a click: don't open the game link
      }}
      onDragStart={(e) => e.preventDefault()} // stop native image/link ghost-drag
    >
      {stage && (
        <Canvas
          frameloop={visible ? 'always' : 'never'}
          eventSource={stage}
          camera={{ position: [0, 0, 17], fov: 38 }}
          dpr={[1, 1.5]}
          aria-hidden
        >
          <Sparkles count={80} scale={[14, 6, 14]} size={3} color="#8dd6f5" speed={reduced() ? 0 : 0.4} />
          <Core />
          <Orbit games={games} portal={stage} drag={drag} />
        </Canvas>
      )}
    </div>
  )
}
