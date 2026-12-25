# Shared surfaces

Inside `slice/`, import `skin` from `src/skin/index.js`. Each material needs UVs, with the long grain running along V. Keep one leaf, feather or stitched patch on a complete UV square so its spine or seam lands down the middle.

```js
const material = skin('wool', '#82a755');
const windowPane = skin('resin', '#d7e8fc');
```

`wool`, `leaf`, `twig`, `moss`, `feather`, `wicker`, `leather`, `hide`, `resin` and `wax` each bake one 256 × 256 sRGB color texture and two linear textures. One stores the tangent-space normal. The other stores ambient occlusion in red and roughness in green. The full set takes about 10 MiB including mipmaps. Resin uses alpha blending to reveal passengers.

Call `skin` with a stable tint. Different tints reuse the same maps. Clone the material before animating its color, enabling vertex colors or changing its side. Never dispose shared maps with a puppet. A double-sided transparent shell adds draws and can obscure the contents of its own windows.

## Inspect

- Run `node src/skin/bench.mjs` and open `dist/skin.html`. Move the pointer to sweep the key light across the ball, strip and leaf.
- Run `node --test src/skin/verify.mjs` for sharing, color space, geometry and audience pose checks.
- Run `npm run check` followed by `node stage.cjs` for the actual game camera. The comparison JPEGs in `src/place/proof/` are for review only. The game loads no images.
