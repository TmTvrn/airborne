// Four settings for the picture. `auto` starts high and gives something up only when frames stay late for a while.
const STEPS = {
  high: { ratio: 1.75, shadow: 2048 },
  medium: { ratio: 1.15, shadow: 1024 },
  low: { ratio: 0.8, shadow: 512 },
};
const ORDER = ['high', 'medium', 'low'];

export function makeQuality(view, wish) {
  let now = '', slow = 0, step = 0;
  function apply() {
    const name = wish() === 'auto' ? ORDER[step] : wish(), { ratio, shadow } = STEPS[name];
    view.size(innerWidth, innerHeight, Math.min(devicePixelRatio, ratio));
    if (name === now) return;
    now = name;
    view.scene.userData.place?.quality(name);
    view.scene.traverse((o) => {
      if (!o.isDirectionalLight || !o.castShadow) return;
      o.shadow.mapSize.set(shadow, shadow);
      o.shadow.map?.dispose();
      o.shadow.map = null;
    });
  }
  return {
    apply,
    /** Watches real frame times during play. A single hiccup is forgiven, two bad seconds are not. */
    watch(dt) {
      if (wish() !== 'auto' || step === ORDER.length - 1) return;
      slow = dt > 0.024 ? slow + dt : Math.max(0, slow - dt * 2);
      if (slow > 2) { slow = 0; step++; apply(); }
    },
  };
}
