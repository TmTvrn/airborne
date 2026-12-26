// Who is painted first. The clearing and the galleries fill the whole picture in expensive materials, but the intruder, the plants in
// front and the trees cover a good part of them. Nearest first means that a covered pixel is refused by depth before it costs anything.
// It never changes the picture: only solid things are ordered, and they come before everything see-through anyway.
const LAST = { 'Moss clearing': 1, 'Far gallery': 2 };
const solid = (o) => o.isMesh && [].concat(o.material).every((m) => !m.transparent && m.depthTest && m.depthWrite);

export function nearestFirst(scene, hero) {
  hero.traverse((o) => { if (solid(o)) o.renderOrder = -1; });
  scene.traverse((o) => { if (LAST[o.name] && solid(o)) o.renderOrder = LAST[o.name]; });
}
