import { clamp, ease } from '../core/math.js';

// What is far away is small, so it acts bigger. Three helps, none of them touches the rules.

/** 0 up close, 1 at the far end of the clearing: how much a body overacts. */
export const loud = (e) => clamp(((e.d ?? 0) - 22) / 34);
/** Drawn a little larger far away and exactly as large as it is where it can be hit. Never more than 15 percent. */
export const grown = (e) => 1 + 0.15 * ease(loud(e));

// Boost dyed cloth across the far half of the clearing. Restore saturation
// in linear colour after tone mapping, before the output colour conversion.
//   glow   how much of its own color a body gives off back there. Green ones get little, or they would turn into goop
//   rim    the soft light around the outline      from   where it starts: flyers stand against the pale crowns much earlier
export function distanceLight(shader, { glow = 1, rim = 0.82, from = 42 } = {}) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', `
    float distanceFade = smoothstep(${from.toFixed(1)}, ${(from + 34).toFixed(1)}, length(vViewPosition));
    float grazing = 1. - saturate(dot(normal, geometryViewDir));
    float pigment = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
    // Keep bead eyes, seams and dark veins dark.
    float clothMask = smoothstep(.035, .27, pigment);
    vec3 edgeLight = mix(sqrt(diffuseColor.rgb), vec3(1.), .38);
    gl_FragColor.rgb += distanceFade * clothMask *
      (${(0.48 * glow).toFixed(3)} * diffuseColor.rgb + ${rim.toFixed(3)} * grazing * grazing * edgeLight);
    #include <tonemapping_fragment>
    float grey = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722));
    gl_FragColor.rgb = max(vec3(0.), gl_FragColor.rgb +
      ${(0.24 * glow).toFixed(3)} * distanceFade * (gl_FragColor.rgb - vec3(grey)));
  `);
}
