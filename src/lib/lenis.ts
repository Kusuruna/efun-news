import Lenis from 'lenis'

// One shared smooth-scroll instance (root turns it on; pages like /test drive it). Lazy because child effects run
// before the root's, so whoever asks first creates it. null under reduced motion: plain native scroll.
let inst: Lenis | null | undefined
export const getLenis = () => {
  if (inst === undefined) inst = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : new Lenis({ autoRaf: true, anchors: true })
  return inst
}
