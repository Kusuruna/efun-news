// Shared between the home "Khám phá" logo (routes/index.tsx ExploreLogo, writes) and the games orbit
// (components/games-orbit-3d.tsx, reads every frame). Own tiny module so the page doesn't pull three.js in.
export const handoff = {
  active: false, // ExploreLogo is driving; otherwise the orbit plays its own timed intro
  pending: true, // the DOM logo is still travelling outside the orbit stage: 3D logo hidden, orbit collapsed
  x: 0, // px offset of the travelling logo's centre from the orbit logo's resting centre
  y: 0,
  s: 1, // travelling logo size / resting size
  i: 0, // orbit unfold 0..1, scroll-linked
}
