// A studio reflected in the resin, eyes and wax. The set itself stays visible
// behind them. Prefilter once so broad felt and polished glass see the same
// lights through different roughness levels.
import * as T from 'three';
import { hdri } from '../../tech/blockhead/hero-v2/room.js';

export function studio(renderer, scene, intensity = .40) {
  renderer.toneMapping = T.NeutralToneMapping;
  // The direct lights still work on machines without floating point targets.
  if (!renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')) return;

  const photo = hdri(renderer, 'studio', 512);
  const pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromEquirectangular(photo.texture);
  photo.dispose();
  pmrem.dispose();
  scene.environment = reflection.texture;
  scene.environmentIntensity = intensity;
}
