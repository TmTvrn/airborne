// Boost dyed cloth across the far half of the clearing. Restore saturation
// in linear colour after tone mapping, before the output colour conversion.
export function distanceLight(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', `
    float distanceFade = smoothstep(42., 76., length(vViewPosition));
    float grazing = 1. - saturate(dot(normal, geometryViewDir));
    float pigment = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
    // Keep bead eyes, seams and dark veins dark.
    float clothMask = smoothstep(.035, .27, pigment);
    vec3 edgeLight = mix(sqrt(diffuseColor.rgb), vec3(1.), .38);
    gl_FragColor.rgb += distanceFade * clothMask *
      (.48 * diffuseColor.rgb + .82 * grazing * grazing * edgeLight);
    #include <tonemapping_fragment>
    float grey = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722));
    gl_FragColor.rgb = max(vec3(0.), gl_FragColor.rgb +
      .24 * distanceFade * (gl_FragColor.rgb - vec3(grey)));
  `);
}
