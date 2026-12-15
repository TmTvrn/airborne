// Projectiles, explosions and particles.
import { COLORS } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Particle } from '../types.js';
import { TAU, clock, pos, getPuff } from './common.js';

export function drawProjectiles(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  // AA shells: blazing high-contrast gold-amber / white-hot steerable tracer ribbons
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of g.aaShells) {
    if (!s.alive) continue;
    const curving = s.turnRate > 0.008;
    const p = pos(s, a);
    // Subtle dark halo behind the hottest part of the ribbon so gold pops against bright desert sky
    if (s.trail.length > 1) {
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 1; i < s.trail.length; i++) {
        const p0 = s.trail[i - 1]!, p1 = s.trail[i]!, k = i / s.trail.length;
        ctx.strokeStyle = `rgba(92,38,10,${k * 0.34})`;
        ctx.lineWidth = (curving ? 4.8 : 3.8) + k * (curving ? 4.4 : 3.2);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < s.trail.length; i++) {
        const p0 = s.trail[i - 1]!, p1 = s.trail[i]!, k = i / s.trail.length;
        // Glowing outer amber-gold ribbon
        ctx.strokeStyle = curving ? `rgba(255,172,48,${k * 0.92})` : `rgba(255,156,42,${k * 0.78})`;
        ctx.lineWidth = (curving ? 2.8 : 2.1) + k * (curving ? 3.8 : 2.8);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        // Crisp white-gold inner core
        ctx.strokeStyle = `rgba(255,252,222,${k * 0.96})`;
        ctx.lineWidth = (curving ? 1.2 : 0.9) + k * (curving ? 1.8 : 1.3);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }
    // Directional nose flare oriented along flight angle
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(s.angle);
    ctx.globalCompositeOperation = 'lighter';
    const r = curving ? 10.5 : 8.5;
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,240,1)');
    gr.addColorStop(0.38, curving ? 'rgba(255,216,105,0.92)' : 'rgba(255,196,82,0.85)');
    gr.addColorStop(1, 'rgba(255,120,25,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    // Elongated white-hot tracer spearhead
    ctx.fillStyle = '#FFFDF0';
    ctx.beginPath(); ctx.ellipse(1.5, 0, curving ? 7.5 : 6, curving ? 2.4 : 1.9, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  for (const m of g.mortarShells) {
    if (!m.alive) continue;
    ctx.strokeStyle = 'rgba(234,226,255,0.48)'; ctx.lineWidth = 2.2; ctx.setLineDash([3, 4]); ctx.beginPath();
    m.trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
    const p = pos(m, a); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(m.vy, m.vx));
    ctx.fillStyle = '#2A2630'; ctx.strokeStyle = '#141118'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 3.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.mortar; ctx.fillRect(-7.5, -2.2, 3.2, 4.4);
    ctx.restore();
  }

  for (const pr of g.enemyProjectiles) {
    if (!pr.alive) continue;
    const p = pos(pr, a);
    if (pr.kind === 'missile') {
      // Bold thick smoke + orange flame trail
      if (pr.trail.length > 1) {
        ctx.save(); ctx.lineCap = 'round';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(176,154,136,${k * 0.62})`;
          ctx.lineWidth = 3 + k * 6.2;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(255,112,38,${k * 0.88})`;
          ctx.lineWidth = 1.6 + k * 3.8;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255,244,190,${k * 0.9})`;
          ctx.lineWidth = 0.8 + k * 1.6;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle);
      ctx.globalCompositeOperation = 'lighter';
      const fl = 11 + Math.sin(clock * 78 + pr.id) * 3.5;
      ctx.fillStyle = '#FF7A28'; ctx.beginPath(); ctx.moveTo(-8, -3.4); ctx.lineTo(-8 - fl, 0); ctx.lineTo(-8, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF5C0'; ctx.beginPath(); ctx.moveTo(-8, -1.9); ctx.lineTo(-8 - fl * 0.62, 0); ctx.lineTo(-8, 1.9); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#C24330';
      ctx.beginPath(); ctx.moveTo(-9, -2.4); ctx.lineTo(-12.5, -6.5); ctx.lineTo(-5, -2.4); ctx.moveTo(-9, 2.4); ctx.lineTo(-12.5, 6.5); ctx.lineTo(-5, 2.4); ctx.fill();
      ctx.fillStyle = '#E8E2D8'; ctx.strokeStyle = '#1E1614'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(-9, -2.6, 16, 5.2, 2.4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.hostile; ctx.beginPath(); ctx.moveTo(7, -2.5); ctx.lineTo(12, 0); ctx.lineTo(7, 2.5); ctx.closePath(); ctx.fill();
      ctx.restore();

      // High-contrast dual pulsing crimson/amber target-lock rings
      const ringRate = pr.weave > 0 ? 44 : 28;
      const pulse = 0.5 + 0.5 * Math.sin(clock * ringRate + pr.id);
      ctx.save();
      ctx.strokeStyle = `rgba(255,197,80,${0.5 + 0.45 * pulse})`;
      ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(p.x, p.y, 16.5 + pulse * 2.5, clock * 3, clock * 3 + TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,61,110,${0.65 + 0.35 * (1 - pulse)})`;
      ctx.lineWidth = pr.weave > 0 ? 2.2 : 1.9;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12.2, 0, TAU); ctx.stroke();
      ctx.restore();
    } else if (pr.kind === 'rocket') {
      // Bold thick smoke + orange flame trail for gunship rockets
      if (pr.trail.length > 1) {
        ctx.save(); ctx.lineCap = 'round';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(170,148,132,${k * 0.56})`;
          ctx.lineWidth = 2.4 + k * 4.8;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < pr.trail.length; i++) {
          const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length;
          ctx.strokeStyle = `rgba(255,132,48,${k * 0.85})`;
          ctx.lineWidth = 1.4 + k * 3.2;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255,244,195,${k * 0.85})`;
          ctx.lineWidth = 0.7 + k * 1.4;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(pr.angle);
      ctx.globalCompositeOperation = 'lighter';
      const fl = 9 + Math.sin(clock * 80 + pr.id) * 2.5;
      ctx.fillStyle = '#FF8230'; ctx.beginPath(); ctx.moveTo(-7, -2.8); ctx.lineTo(-7 - fl, 0); ctx.lineTo(-7, 2.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF5C0'; ctx.beginPath(); ctx.moveTo(-7, -1.5); ctx.lineTo(-7 - fl * 0.6, 0); ctx.lineTo(-7, 1.5); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#3A3230'; ctx.strokeStyle = '#181412'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(-7.5, -2.2, 13, 4.4, 1.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.hostile; ctx.beginPath(); ctx.moveTo(5.5, -2.2); ctx.lineTo(10, 0); ctx.lineTo(5.5, 2.2); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Dual pulsing crimson/amber target-lock rings
      const pulse = 0.5 + 0.5 * Math.sin(clock * 28 + pr.id);
      ctx.save();
      ctx.strokeStyle = `rgba(255,197,80,${0.45 + 0.4 * pulse})`;
      ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(p.x, p.y, 13.5 + pulse * 1.8, -clock * 2.5, -clock * 2.5 + TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,61,110,${0.55 + 0.35 * (1 - pulse)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, TAU); ctx.stroke();
      ctx.restore();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < pr.trail.length; i++) { const p0 = pr.trail[i - 1]!, p1 = pr.trail[i]!, k = i / pr.trail.length; ctx.strokeStyle = `rgba(255,120,60,${k * 0.7})`; ctx.lineWidth = 1.2 + k * 3.2; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9.5); gr.addColorStop(0, 'rgba(255,245,210,1)'); gr.addColorStop(0.5, 'rgba(255,115,50,0.85)'); gr.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 9.5, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
}

export function drawExplosions(ctx: CanvasRenderingContext2D, g: Game) {
  for (const e of g.explosions) {
    if (e.life <= 0) continue;
    const k = clamp(1 - e.life / e.maxLife, 0, 1);
    const seed = Math.sin(e.x * 12.9898 + e.y * 78.233) * 43758.5453;
    const baseAng = (seed - Math.floor(seed)) * TAU;

    if (e.kind === 'flak') {
      // Contoured warm gray-taupe flak puff cluster with sunlit top rim (zero black smudge)
      const fade = 1 - k;
      const r = e.radius * (0.55 + k * 0.85);
      ctx.save();
      ctx.globalAlpha = fade * 0.82;
      for (let i = 0; i < 3; i++) {
        const ang = baseAng + i * (TAU / 3);
        const ox = Math.cos(ang) * r * 0.34, oy = Math.sin(ang) * r * 0.28;
        const lr = r * (0.52 + (i === 0 ? 0.14 : 0));
        ctx.fillStyle = '#7C6D60';
        ctx.beginPath(); ctx.arc(e.x + ox, e.y + oy, lr, 0, TAU); ctx.fill();
        ctx.fillStyle = '#C9B59E';
        ctx.beginPath(); ctx.arc(e.x + ox - lr * 0.18, e.y + oy - lr * 0.22, lr * 0.62, 0, TAU); ctx.fill();
      }
      ctx.restore();
      continue;
    }

    const grounded = e.kind === 'ground' || e.kind === 'big';
    const lobeCount = e.kind === 'big' ? 5 : 4;
    const cy = grounded ? e.y - e.radius * (0.26 + k * 0.36) : e.y;

    // 1. Contoured warm gray-taupe billowing smoke clouds with sunlit top rim highlight
    if (k > 0.16) {
      const sk = clamp((k - 0.16) / 0.84, 0, 1);
      const smokeAlpha = Math.sin(Math.min(1, sk * 1.6) * Math.PI * 0.5) * (1 - sk * 0.88) * 0.9;
      ctx.save();
      ctx.globalAlpha = clamp(smokeAlpha, 0, 1);
      for (let i = 0; i < lobeCount; i++) {
        const ang = baseAng + (i / lobeCount) * TAU + (i % 2 ? 0.25 : -0.2);
        const spread = e.radius * (0.28 + sk * 0.62);
        const ox = Math.cos(ang) * spread * (grounded ? 1.15 : 0.95);
        const oy = Math.sin(ang) * spread * (grounded ? 0.52 : 0.85) - sk * e.radius * (grounded ? 0.42 : 0.2);
        const lr = e.radius * (0.26 + sk * 0.32) * (0.82 + (i % 3) * 0.14);
        // Warm taupe shadow body
        ctx.fillStyle = '#736459';
        ctx.beginPath(); ctx.arc(e.x + ox, cy + oy, lr, 0, TAU); ctx.fill();
        // Mid warm gray contour
        ctx.fillStyle = '#928173';
        ctx.beginPath(); ctx.arc(e.x + ox - lr * 0.1, cy + oy - lr * 0.12, lr * 0.82, 0, TAU); ctx.fill();
        // Sunlit top rim highlight
        ctx.fillStyle = '#DFCBB2';
        ctx.beginPath(); ctx.arc(e.x + ox - lr * 0.22, cy + oy - lr * 0.26, lr * 0.48, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 2. Crisp expanding shockwave ring
    if (k < 0.82) {
      const rk = k / 0.82;
      ctx.save();
      ctx.strokeStyle = `rgba(255,244,212,${0.82 * (1 - rk)})`;
      ctx.lineWidth = Math.max(0.8, 3.6 * (1 - rk));
      ctx.beginPath();
      if (grounded) ctx.ellipse(e.x, e.y, e.radius * (0.38 + rk * 1.18), e.radius * (0.38 + rk * 1.18) * 0.32, 0, 0, TAU);
      else ctx.arc(e.x, e.y, e.radius * (0.32 + rk * 1.05), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Sculpted layered Metal Slug fireball lobes (#E84A24 -> #FFB03A -> #FFF6C8)
    if (k < 0.78) {
      const fk = k / 0.78;
      const fireAlpha = 1 - fk * fk;
      const expand = 0.42 + Math.sqrt(fk) * 0.62;
      ctx.save();
      ctx.globalAlpha = clamp(fireAlpha, 0, 1);
      // Outer orange-red sculpted lobes
      for (let i = 0; i < lobeCount; i++) {
        const ang = baseAng + (i / lobeCount) * TAU;
        const dist = e.radius * 0.26 * expand;
        const ox = Math.cos(ang) * dist * (grounded ? 1.15 : 1);
        const oy = Math.sin(ang) * dist * (grounded ? 0.55 : 0.9) - fk * e.radius * (grounded ? 0.18 : 0.05);
        const lr = e.radius * (0.38 + (i % 2) * 0.1) * expand * (1 - fk * 0.28);
        ctx.fillStyle = '#E84A24';
        ctx.beginPath(); ctx.arc(e.x + ox, cy + oy, lr, 0, TAU); ctx.fill();
      }
      // Mid bright amber-gold lobes
      for (let i = 0; i < lobeCount; i++) {
        const ang = baseAng + (i / lobeCount) * TAU + 0.35;
        const dist = e.radius * 0.18 * expand;
        const ox = Math.cos(ang) * dist * (grounded ? 1.05 : 0.9);
        const oy = Math.sin(ang) * dist * (grounded ? 0.48 : 0.8) - e.radius * 0.05;
        const lr = e.radius * 0.32 * expand * (1 - fk * 0.34);
        ctx.fillStyle = '#FFB03A';
        ctx.beginPath(); ctx.arc(e.x + ox, cy + oy, lr, 0, TAU); ctx.fill();
      }
      // Hot inner cream-gold core lobes
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < Math.min(3, lobeCount); i++) {
        const ang = baseAng + i * (TAU / 3) - 0.2;
        const dist = e.radius * 0.1 * expand;
        const lr = e.radius * 0.24 * expand * (1 - fk * 0.45);
        ctx.fillStyle = '#FFF6C8';
        ctx.beginPath(); ctx.arc(e.x + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.7, lr, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // 4. Blinding white-hot inner core flash in first 35% of life
    if (k < 0.35) {
      const ck = 1 - k / 0.35;
      const flashR = e.radius * (0.48 + (1 - ck) * 0.38);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(e.x, cy, 0, e.x, cy, flashR);
      gr.addColorStop(0, `rgba(255,255,245,${ck})`);
      gr.addColorStop(0.5, `rgba(255,246,200,${ck * 0.9})`);
      gr.addColorStop(1, 'rgba(255,176,58,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(e.x, cy, flashR, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, front: boolean) {
  for (const p of g.particles) {
    if (!p.alive) continue;
    const isFront = p.kind === 'brass' || (p.kind === 'smoke' && p.x < 230 && p.y < 400 && p.y > 300);
    if (isFront !== front) continue;
    drawParticle(ctx, p, a);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, a: number) {
  if (p.life <= 0) return;
  const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), k = clamp(p.life / p.maxLife, 0, 1);
  ctx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';
  switch (p.kind) {
    case 'smoke': case 'dust': {
      // soft puff: solid core fading to transparent edge so overlapping puffs blend into a plume
      const r = Math.max(0.5, p.size) * 1.35;
      ctx.globalAlpha = Math.min(1, k * 1.8) * 0.85;
      ctx.drawImage(getPuff(p.color), x - r, y - r, r * 2, r * 2);
      break;
    }
    case 'fire': {
      ctx.globalAlpha = k; const r = Math.max(0.5, p.size);
      ctx.drawImage(getPuff(p.color, true), x - r, y - r, r * 2, r * 2);
      break;
    }
    case 'spark':
      ctx.globalAlpha = k; ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.03, y - p.vy * 0.03); ctx.stroke(); break;
    case 'debris': case 'brass':
      ctx.globalAlpha = Math.min(1, k * 3); ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle); ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size); ctx.restore(); break;
    case 'rag':
      ctx.globalAlpha = Math.min(1, k * 2); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(p.angle) * 0.8); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.quadraticCurveTo(0, -p.size * (0.4 + 0.4 * Math.sin(p.angle * 3)), p.size, 0); ctx.quadraticCurveTo(0, p.size * 0.3, -p.size, 0); ctx.fill(); ctx.restore(); break;
  }
}
