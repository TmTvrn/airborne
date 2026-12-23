// measureText, remembered: the telegraph labels are a small set of strings redrawn every frame.
const widths = new Map<string, Map<string, number>>();

/** Width of `text` in `font`. Leaves ctx.font set to `font` only on a first measurement. */
export function labelWidth(ctx: CanvasRenderingContext2D, font: string, text: string) {
  let byText = widths.get(font);
  if (!byText) widths.set(font, byText = new Map());
  let w = byText.get(text);
  if (w === undefined) {
    ctx.font = font;
    w = ctx.measureText(text).width;
    byText.set(text, w);
  }
  return w;
}
