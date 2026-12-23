// Screen-space limits shared by in-world labels, pips and the ground line.

/** Captions and banners own the top strip: no in-world label, pip or plate is drawn above this y. */
export const HUD_TOP = 58;

/** Frame-wide flags, refreshed by the first unit layers each frame. */
export const frame = {
  /** The position is lost: every hostile wears the pale cream rim. */
  lost: false,
  /** The attract demo plays behind the title: in-world labels, pips and badges stay off. */
  demo: false,
  /** Threat telegraphs are showing (an active, focused game). */
  telegraphs: false,
  /** Displayed opacity of the pit alert (0 while nothing is about to hit the position). */
  pitAlert: 0
};
