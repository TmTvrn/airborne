// Four settings for the picture. `auto` starts high and gives something up only when frames stay late for a while.
const STEPS = {
  high: { ratio: 1.75, shadow: 2048, pixels: 5.2e6 },
  medium: { ratio: 1.15, shadow: 1024, pixels: 1.6e6 },
  low: { ratio: 0.8, shadow: 512, pixels: 1e6 },
};
/** Every pixel costs the same, however large the screen is. So `auto` counts pixels, and a 4K screen does not pay four times the price. Whoever picks a quality by hand gets it in full. */
export const sharpness = (name, auto, w, h, device) => Math.min(device, STEPS[name].ratio, auto ? Math.sqrt(STEPS[name].pixels / (w * h)) : Infinity);
const ORDER = ['high', 'medium', 'low'];

export function makeQuality(view, wish) {
  let now = '', slow = 0, step = 0;
  function apply() {
    const auto = wish() === 'auto', name = auto ? ORDER[step] : wish(), { shadow } = STEPS[name];
    view.size(innerWidth, innerHeight, sharpness(name, auto, innerWidth, innerHeight, devicePixelRatio));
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
