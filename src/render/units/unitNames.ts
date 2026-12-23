// Names of the units that share the sprite layer pipeline (a leaf module: safe to use at load time).
export type BaseUnit = 'heli' | 'gunship' | 'transport' | 'jet' | 'tank' | 'tank1' | 'tank2';
/** `w:<unit>` is the torn, burnt-out copy of a unit that a shot-down airframe turns into (see wreckSrc). */
export type UnitName = BaseUnit | `w:${BaseUnit}`;
export const BASE_UNITS: readonly BaseUnit[] = ['heli', 'gunship', 'transport', 'jet', 'tank', 'tank1', 'tank2'];
const WRECK_NAMES = Object.fromEntries(BASE_UNITS.map(n => [n, `w:${n}`])) as Record<BaseUnit, UnitName>;
export const wreckName = (n: BaseUnit) => WRECK_NAMES[n];
export const baseUnit = (n: UnitName): BaseUnit => (n.startsWith('w:') ? n.slice(2) : n) as BaseUnit;
