// A soldier's animation frame: which pose he holds, quantised so that each frame can be baked once.

export type Stance = 'air' | 'flail' | 'walk' | 'charge' | 'windup' | 'ledge' | 'idle';
export const STANCE_INDEX: Record<Stance, number> = { air: 0, flail: 1, walk: 2, charge: 3, windup: 4, ledge: 5, idle: 6 };
/** Animation steps per half cycle of a swinging limb (frames run -SWING_STEPS..SWING_STEPS). */
export const SWING_STEPS = 6;

/** Limb positions in local units (troopers face left). */
export interface Pose {
  /** Foot x of each leg. */
  lx1: number; lx2: number;
  /** Arm segments, four numbers each (shoulder x, y, hand x, y). */
  arms: number[];
  /** Butt, receiver and muzzle points of the rifle. */
  rifle: number[] | null;
}

// head (face) and helmet geometry, local units: a big Metal Slug head
export const HEAD_X = -0.5, HEAD_Y = -7.7, HEAD_R = 3;
export const HELM_Y = -8.9, HELM_R = 4.5;

/** The arm and rifle pose of a stance; `step` is the animation frame within it. */
export function buildPose(stance: Stance, step: number, banzai: boolean): Pose {
  const swing = step / SWING_STEPS;
  const stride = stance === 'walk' || stance === 'charge' ? swing : 0;
  const flail = stance === 'flail' ? swing * 0.9 : 0;
  const reach = stance === 'charge' ? 4.6 : 3.6;
  const lx1 = -stride * reach + flail * 3, lx2 = stride * reach - flail * 3;
  if (stance === 'flail') return { lx1, lx2, arms: [-2, -4, -6.2, -6 + flail * 4, 2, -4, 6.2, -6 - flail * 4], rifle: null };
  if (stance === 'air') return { lx1, lx2, arms: [-2, -4.2, -4.8, -9.6, 2, -4.2, 4.8, -9.6], rifle: null };
  if (stance === 'ledge') return { lx1, lx2, arms: [-0.5, -3.4, -5.2, -2.2], rifle: null };
  // banzai charge: rifle thrust high and forward, bayonet up, both fists on it
  if (stance === 'charge' && banzai) return { lx1, lx2, arms: [-0.5, -3.4, -4.9, -5.9, 1.2, -3.2, -2.1, -2], rifle: [-1.4, -1.2, -4.2, -5, -9.6, -12.4] };
  // rifle: raised forward-up when charging, shaken overhead in the windup
  const charging = stance === 'charge';
  const raise = stance === 'windup' ? windupRaise(step) : 0;
  return {
    lx1, lx2,
    arms: [-0.5, -3.4, charging ? -4.4 : -5.4, charging ? -6.4 : -2.2 + raise],
    rifle: [1.4, -0.6 + raise * 0.5, charging ? -3.2 : -3.8, charging ? -5.2 : -2.4 + raise * 0.9, charging ? -9.2 : -11.6, charging ? -11.2 : -4.6 + raise * 1.6]
  };
}

/** The windup shake: the rifle's lift runs from -5.4 to -1.8 in SWING_STEPS steps (0..SWING_STEPS). */
const windupRaise = (step: number) => -5.4 + step * (3.6 / SWING_STEPS);
export const windupStep = (raise: number) => Math.round((raise + 5.4) / (3.6 / SWING_STEPS));
