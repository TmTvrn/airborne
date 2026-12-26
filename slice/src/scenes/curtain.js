// The iris: dark felt with a hole in it, cut by hand and hemmed with blanket stitch. It hides every cut between a scene and the play.
import * as T from 'three';

export function makeCurtain(renderer) {
  const u = { uOpen: { value: 0 }, uRatio: { value: 1 }, uEye: { value: new T.Vector2() } };
  const felt = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      varying vec2 vAt; uniform float uOpen, uRatio; uniform vec2 uEye;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9871.7); }
      float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      void main() {
        vec2 p = (vAt - uEye * (1. - uOpen)) * vec2(uRatio, 1.);
        float a = atan(p.y, p.x), r = length(p), far = uOpen * uOpen * (uRatio + 1.35);
        // Nobody cuts a perfect circle with scissors.
        float edge = far * (1. + .035 * sin(a * 5. + 1.) + .022 * sin(a * 11. + 2.));
        float d = r - edge, soft = fwidth(d) + .002;
        float cover = smoothstep(-soft, soft, d);
        float wool = cloud(vAt * vec2(uRatio, 1.) * 90.) * .5 + cloud(p * vec2(310., 40.)) * .5;
        vec3 c = mix(vec3(.070, .026, .115), vec3(.150, .058, .200), wool);
        // The hem stands a little proud, and golden thread runs over it.
        float hem = smoothstep(.075, .0, d);
        c *= 1. + .55 * hem * smoothstep(.0, .02, d);
        float n = floor(max(8., far * 34.)), s = abs(fract(a / 6.28318 * n) - .5) * 6.28318 / n * r;
        float stitch = smoothstep(.0105, .006, s) * step(.004, d) * smoothstep(.062, .054, d);
        float hoop = smoothstep(.0095, .005, abs(d - .056));
        c = mix(c, vec3(.86, .58, .27) * (.75 + .35 * wool), max(stitch, hoop) * step(.02, uOpen));
        float shade = .45 * smoothstep(-.12, 0., d) * (1. - cover);
        gl_FragColor = vec4(c * cover, max(cover, shade));
        if (uOpen <= 0.) gl_FragColor = vec4(mix(vec3(.070, .026, .115), vec3(.150, .058, .200), wool), 1.);
      }`,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), felt), room = new T.Scene(), eye = new T.Camera(), size = new T.Vector2();
  quad.frustumCulled = false; room.add(quad);
  return {
    /** `open` 0 closed .. 1 out of the picture. `at` is where the iris looks last, -1..1. */
    draw(open, at) {
      if (open >= 1) return;
      renderer.getDrawingBufferSize(size); u.uRatio.value = size.x / size.y; u.uOpen.value = Math.max(0, open);
      if (at) u.uEye.value.copy(at); else u.uEye.value.set(0, 0);
      const auto = renderer.autoClear, shadows = renderer.shadowMap.needsUpdate; renderer.autoClear = false; renderer.shadowMap.needsUpdate = false;
      renderer.render(room, eye); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = shadows;
    },
  };
}
