// A long lens close to a small puppet: sharp where the eye is, soft in front and behind.
// The set is drawn once into a picture with its depth, then every point is mixed with its neighbours as far as it is out of focus.
import * as T from 'three';

const REACH = 13; // the largest blot, in points of a picture 900 high
export function makeLens(renderer) {
  const size = new T.Vector2(); let film = null;
  const u = { uFilm: { value: null }, uDepth: { value: null }, uPoint: { value: new T.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 260 }, uFocus: { value: 10 }, uOpen: { value: 1 }, uReach: { value: REACH }, uDip: { value: 1 } };
  const glass = new T.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D uFilm, uDepth; uniform vec2 uPoint; uniform float uNear, uFar, uFocus, uOpen, uReach, uDip;
      float away(vec2 p) { float z = texture2D(uDepth, p).x; return uNear * uFar / (uFar - z * (uFar - uNear)); }
      float blot(float d) { return min(1., abs(1. - uFocus / d) * uOpen) * uReach; }
      vec3 light(vec2 p) { vec3 c = texture2D(uFilm, p).rgb; return c * c; }
      void main() {
        float d = away(vUv), mine = blot(d), sum = 1., r = 1.6, a = 0.; vec3 c = light(vUv);
        // Golden angle, so that few points fill a round blot evenly. Whoever stands behind may not bleed over somebody sharp.
        for (int i = 0; i < 40; i++) {
          if (r > uReach) break;
          vec2 p = vUv + vec2(cos(a), sin(a)) * uPoint * r; float far = away(p), theirs = blot(far);
          if (far > d) theirs = min(theirs, mine * 2.);
          c += mix(c / sum, light(p), smoothstep(r - .9, r + .9, theirs)); sum += 1.;
          a += 2.39996323; r += 2.1 / r * (uReach / 13.);
        }
        c /= sum; vec2 q = vUv - .5;
        c *= (1. - .62 * smoothstep(.32, .86, length(q))) * uDip; // the lens is small, the corners know it
        gl_FragColor = vec4(sqrt(c), 1.);
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), glass), room = new T.Scene(), eye = new T.Camera();
  quad.frustumCulled = false; room.add(quad);

  function load() {
    renderer.getDrawingBufferSize(size);
    if (film?.width === size.x && film.height === size.y) return;
    film?.dispose();
    film = new T.WebGLRenderTarget(size.x, size.y, { samples: 4, depthTexture: new T.DepthTexture(size.x, size.y, T.UnsignedIntType), colorSpace: T.SRGBColorSpace });
    // Told that this picture is as good as the screen, the renderer keeps its shaders. Otherwise every material on the set
    // would be compiled a second time for the sake of six seconds. The format says that the numbers are already final.
    film.isXRRenderTarget = true; film.texture.internalFormat = 'RGBA8';
    u.uFilm.value = film.texture; u.uDepth.value = film.depthTexture; u.uPoint.value.set(1 / size.x, 1 / size.y); u.uReach.value = REACH * size.y / 900;
  }
  return {
    /** `shot`: { focus, open } where it is sharp and how quickly it stops to be, `dip` 0..1 how much light. `show` off: only a rehearsal. */
    shoot(set, camera, shot, show) {
      load(); Object.assign(u.uNear, { value: camera.near }); u.uFar.value = camera.far; u.uFocus.value = shot.focus; u.uOpen.value = shot.open; u.uDip.value = shot.dip ?? 1;
      renderer.setRenderTarget(film); renderer.render(set, camera); renderer.setRenderTarget(null);
      if (show) renderer.render(room, eye);
    },
    rehearse() { load(); renderer.render(room, eye); },
    dispose() { film?.dispose(); film = null; },
  };
}
