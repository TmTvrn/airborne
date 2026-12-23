// Shared render toolkit: the public surface of ./common/.
export { TAU, BEDROCK_Y, FONT_DISPLAY, clock, advanceClock, pos, reducedMotion, duskAmount, duskFilter, hash01, fract } from './common/base.js';
export { puffCache, resetRenderCaches } from './common/cache.js';
export { SMOKE, mixHeat, parseColor, darkenColor, toneLum, type GlowKind } from './common/color.js';
export { star, drawAlertDiamond, drawRibbonBar } from './common/glyphs.js';
export { FillBatch, glowInto } from './common/batch.js';
export { getPuff, bakedSprite, getGlow, drawGlow, getFlash, getFireLight, drawLightPool, poolSprite, sootStain, sootHalo } from './common/sprites.js';
export { fireBallR, drawFireFrame, drawFireball } from './common/fireball.js';
export { drawSmokeFrame, smokePuff } from './common/smoke.js';
export { drawFlame } from './common/flame.js';
export { puffInto } from './common/puff.js';
export { drawSmokeColumn, type SmokeColumnOpts } from './common/column.js';
export { resetFxBudget, spend, ruinFxBudget, extendFxBudget, type BudgetKey } from './common/budget.js';
