// Eight hand-cut capitals. Each cut gets a dark welt, a felt face and a running stitch.
import { tools } from './paint.js';
const cuts = {
  A: 'M0 105L23 2L60 0L84 102L57 105L53 83L30 85L27 106ZM33 62L48 61L40 24Z',
  I: 'M3 2L38 0L35 104L2 105Z',
  R: 'M2 104L1 3Q75 -9 75 30Q78 53 57 61L81 98L50 106L32 66L30 104ZM29 20L30 46Q49 46 48 32Q48 20 29 20Z',
  B: 'M0 102L1 3Q75 -10 70 28Q70 41 56 48C95 57 86 121 0 102ZM29 20V40Q46 42 45 30Q45 19 29 20ZM29 61V85Q51 88 51 72Q51 58 29 61Z',
  O: 'M44 1C101 -1 100 106 43 107C-16 108 -11 2 44 1ZM44 23C24 23 24 85 43 85C62 85 62 23 44 23Z',
  N: 'M3 106L1 3L30 1L56 54L54 0L81 1L80 103L54 105L28 53L30 104Z',
  E: 'M3 105L1 1L69 0L67 25L31 24L30 41L60 39L61 63L31 64L31 82L71 79L73 104Z',
};
export function wordmark(canvas) {
  const {c, paint, at, dye, line, grain} = tools(canvas);
  c.scale(2,2);
  const offsets = [23,111,155,239,322,414,500,588];
  Array.from('AIRBORNE').forEach((ch,i)=>{
    const y = [55,45,31,24,23,29,36,54][i];
    at(offsets[i],y,[-.14,-.09,-.02,-.09,.05,-.03,.09,.14][i],1,()=>{
      const cut=new Path2D(cuts[ch]);
      c.save();
      c.translate(0,9);
      paint(cut,'#55243b','#1e0a1c',18);
      line(cut,'#9d573f',9);
      c.restore();
      paint(cut,dye(0,0,6,105,'#fffee2','#ffe9b6','#d69154'),'#63332b',6);
      c.clip(cut,'evenodd');
      line(cut,'#a86138',13,[2,5]);
      line(cut,'#fff6ce',6);
    });
  });
  grain(54);
}
