// Hostile and friendly units plus their in-world telegraphs (rally pips, jet/banzai warnings).
import { assets, drawSpriteAt } from '../assets.js';
import { BUNKER, COLORS, GROUND_Y, RALLY_X, UNITS, W } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import type { Aircraft, Tank, Trooper } from '../types.js';
import { TAU, clock, pos, duskFilter, drawAlertDiamond, drawDuskRim, drawSprite } from './common.js';

export function drawRallyMarker(ctx: CanvasRenderingContext2D, g: Game) {
  const n = g.troopers.filter(t => t.state === 'rallied' || t.state === 'windup').length;
  if (n === 0) return;
  const need = g.banzaiSize();
  ctx.save(); ctx.translate(RALLY_X + 30, GROUND_Y + 14);
  for (let i = 0; i < need; i++) { ctx.fillStyle = i < n ? COLORS.hostile : 'rgba(255,240,220,0.25)'; ctx.beginPath(); ctx.arc(-((need - 1) * 7) / 2 + i * 7, 0, 2.6, 0, TAU); ctx.fill(); }
  ctx.restore();
}

export function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const c of g.aircraft) {
    if (!c.alive || (c.kind === 'jet' && c.state === 'warning')) continue;
    const p = pos(c, a);
    ctx.save(); ctx.translate(p.x, p.y);
    if (c.state === 'dying') ctx.rotate(c.kind === 'helicopter' ? Math.sin(c.spin) * 0.6 + c.spin * 0.15 : -c.spin * 0.25);
    else ctx.rotate(c.tilt);
    if (c.kind === 'helicopter') drawHeli(ctx, c, g, dusk);
    else if (c.kind === 'transport') drawTransport(ctx, c, dusk);
    else drawJet(ctx, c, dusk);
    ctx.restore();
  }
}

export function drawHeli(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, g: Game, dusk: number) {
  const s = assets.sprites.heli;
  const gunship = h.variant === 'gunship';
  if (s) {
    if (gunship) drawSprite(ctx, s, h.hitFlash, dusk, 'brightness(0.76) contrast(1.22)');
    else drawSprite(ctx, s, h.hitFlash, dusk);
  } else {
    ctx.fillStyle = gunship ? '#5D544E' : '#C79A62'; ctx.beginPath(); ctx.ellipse(-8, 0, 26, 13, 0, 0, TAU); ctx.fill(); ctx.fillRect(10, -5, 32, 6);
  }
  const w = s?.w ?? 84, hh = s?.h ?? 36;
  drawDuskRim(ctx, dusk, -4, -hh * 0.15, w * 0.34, hh * 0.38);
  if (gunship) {
    // underslung twin rocket pods + red warhead tips
    ctx.fillStyle = '#2B282B';
    ctx.beginPath(); ctx.roundRect(-w * 0.22, hh * 0.16, 18, 7, 2); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-w * 0.08, hh * 0.22, 16, 6, 2); ctx.fill();
    ctx.fillStyle = COLORS.hostile;
    ctx.fillRect(-w * 0.24, hh * 0.175, 3, 2); ctx.fillRect(-w * 0.24, hh * 0.215, 3, 2);
    ctx.fillRect(-w * 0.10, hh * 0.235, 3, 2.5);
  }
  // main rotor: blurred disc + two flickering blades
  const mx = -w * 0.08, my = -hh * 0.5 - 1, R = w * 0.56, spin = clock * 38 + h.id;
  ctx.fillStyle = 'rgba(40,40,40,0.16)'; ctx.beginPath(); ctx.ellipse(mx, my, R, 2.6, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,30,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) { const k = Math.cos(spin + i * Math.PI); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + k * R, my + Math.sin(spin + i * Math.PI) * 1.2); ctx.stroke(); }
  // tail rotor
  const tx = w * 0.43, ty = -hh * 0.18;
  ctx.fillStyle = 'rgba(40,40,40,0.25)'; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,30,0.7)'; ctx.lineWidth = 1.5; const ts = clock * 45;
  ctx.beginPath(); ctx.moveTo(tx + Math.cos(ts) * 8, ty + Math.sin(ts) * 8); ctx.lineTo(tx - Math.cos(ts) * 8, ty - Math.sin(ts) * 8); ctx.stroke();
  if (h.state === 'dropTell') {
    const k = 0.5 + 0.5 * Math.sin(clock * 28);
    if (gunship) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,61,110,${0.6 + k * 0.4})`;
      ctx.beginPath(); ctx.arc(-w * 0.32, hh * 0.16, 5.5 + k * 2.8, 0, TAU); ctx.fill();
      ctx.restore();
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 18 - k * 2, COLORS.critical, '!', 1.05 + k * 0.12);
    } else {
      // Bold downward drop chevron + high-contrast amber diamond alert badge
      ctx.fillStyle = '#18100C';
      ctx.beginPath(); ctx.moveTo(-8, hh * 0.44); ctx.lineTo(8, hh * 0.44); ctx.lineTo(0, hh * 0.44 + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,197,80,${0.75 + k * 0.25})`;
      ctx.beginPath(); ctx.moveTo(-6, hh * 0.45); ctx.lineTo(6, hh * 0.45); ctx.lineTo(0, hh * 0.45 + 8); ctx.closePath(); ctx.fill();
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 17 - k * 2, COLORS.warning, '!', 0.96 + k * 0.1);
    }
  }
  if (gunship && h.hp < h.maxHp && h.state !== 'dying') {
    for (let i = 0; i < h.maxHp; i++) { ctx.fillStyle = i < h.hp ? COLORS.warning : 'rgba(0,0,0,0.45)'; ctx.fillRect(-8 + i * 9, -hh * 0.65, 7, 3.2); }
  }
  if (h.commando && !h.commandoDone && h.state !== 'dying' && g.status === 'active') {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 18);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,61,110,${0.5 + 0.5 * pulse})`;
    ctx.beginPath(); ctx.arc(-w * 0.32, hh * 0.12, 4.5 + pulse * 2, 0, TAU); ctx.fill();
    ctx.restore();
    if (h.state !== 'dropTell') {
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 18 - pulse * 2, COLORS.critical, '!', 1.0 + pulse * 0.12);
    }
  }
}

export function drawTransport(ctx: CanvasRenderingContext2D, t: Aircraft & { kind: 'transport' }, dusk: number) {
  const s = assets.sprites.transport;
  const w = s?.w ?? 168, hh = s?.h ?? 74;
  if (t.state === 'dropTell' && !t.cargoReleased) {
    // open rear ramp + pulsing jump light
    ctx.fillStyle = '#1E1612'; ctx.beginPath(); ctx.moveTo(w * 0.18, hh * 0.18); ctx.lineTo(w * 0.36, hh * 0.18); ctx.lineTo(w * 0.32, hh * 0.42); ctx.closePath(); ctx.fill();
  }
  if (s) drawSprite(ctx, s, t.hitFlash, dusk);
  else { ctx.fillStyle = '#C79A62'; ctx.beginPath(); ctx.ellipse(0, 4, 80, 14, 0, 0, TAU); ctx.fill(); }
  drawDuskRim(ctx, dusk, 0, -hh * 0.12, w * 0.4, hh * 0.25);
  // propellers (side-on discs at the nacelle fronts)
  for (const [px, py] of [[-w * 0.2, hh * 0.05], [-w * 0.165, hh * 0.19]] as const) {
    ctx.fillStyle = 'rgba(30,30,30,0.18)'; ctx.beginPath(); ctx.ellipse(px, py, 2.4, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,0.55)'; ctx.lineWidth = 2; const k = Math.sin(clock * 50 + px);
    ctx.beginPath(); ctx.moveTo(px, py - 13 * k); ctx.lineTo(px, py + 13 * k); ctx.stroke();
  }
  if (t.state === 'dropTell' && !t.cargoReleased) {
    const k = 0.5 + 0.5 * Math.sin(clock * 24);
    ctx.fillStyle = `rgba(255,197,80,${0.55 + k * 0.45})`; ctx.beginPath(); ctx.arc(w * 0.28, hh * 0.2, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,197,80,${0.5 + k * 0.5})`; ctx.lineWidth = 2.4;
    for (let i = 0; i < 2; i++) { const yy = hh * 0.48 + 4 + i * 7; ctx.beginPath(); ctx.moveTo(w * 0.21, yy); ctx.lineTo(w * 0.28, yy + 6); ctx.lineTo(w * 0.35, yy); ctx.stroke(); }
    drawAlertDiamond(ctx, w * 0.26, -hh * 0.45 - 10 - k * 2, COLORS.warning, '!', 1.05 + k * 0.1);
  }
  // hp pips
  if (t.hp < t.maxHp && t.state !== 'dying') for (let i = 0; i < t.maxHp; i++) { ctx.fillStyle = i < t.hp ? COLORS.warning : 'rgba(0,0,0,0.45)'; ctx.fillRect(-12 + i * 9, -hh * 0.62, 7, 3.2); }
}

export function drawJet(ctx: CanvasRenderingContext2D, j: Aircraft & { kind: 'jet' }, dusk: number) {
  const s = assets.sprites.jet, w = s?.w ?? 82;
  // afterburner
  const fl = 16 + Math.sin(clock * 60) * 4;
  const gr = ctx.createLinearGradient(w * 0.44, 0, w * 0.44 + fl * 2, 0); gr.addColorStop(0, 'rgba(255,252,225,0.98)'); gr.addColorStop(0.4, 'rgba(255,170,60,0.85)'); gr.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(w * 0.44, -4.5); ctx.lineTo(w * 0.44 + fl * 2, 0); ctx.lineTo(w * 0.44, 5.5); ctx.closePath(); ctx.fill();
  if (s) drawSprite(ctx, s, j.hitFlash, dusk);
  else { ctx.fillStyle = '#C79A62'; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(30, -8); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); }
  drawDuskRim(ctx, dusk, 0, -4, w * 0.36, 9);
  if (j.lockStarted && !j.fired && Math.sin(clock * 40) > 0) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-w * 0.1, 12, 4, 0, TAU); ctx.fill(); }
}

export function drawFriendlies(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  const s = assets.sprites.jet;
  for (const f of g.friendlies) {
    const p = pos(f, a);
    ctx.save(); ctx.translate(p.x, p.y);
    const w = s?.w ?? 82;
    const fl = 28 + Math.sin(clock * 70 + f.id) * 6;
    const gr = ctx.createLinearGradient(-w * 0.44, 0, -w * 0.44 - fl, 0);
    gr.addColorStop(0, 'rgba(255,248,210,0.98)');
    gr.addColorStop(0.38, 'rgba(255,168,68,0.85)');
    gr.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-w * 0.44, -4.5); ctx.lineTo(-w * 0.44 - fl, 0); ctx.lineTo(-w * 0.44, 5.5); ctx.closePath(); ctx.fill();
    if (s) drawSpriteAt(ctx, s, 0, 0, 0, true, duskFilter(dusk * 0.5, 'hue-rotate(165deg) saturate(0.78) brightness(1.08)'));
    else { ctx.fillStyle = '#4FA9C8'; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-30, -8); ctx.lineTo(-30, 8); ctx.closePath(); ctx.fill(); }
    drawDuskRim(ctx, Math.max(dusk, 0.55), 0, -4, w * 0.36, 9);
    ctx.restore();
  }
  for (const r of g.rockets) {
    const p = pos(r, a);
    const ang = Math.atan2(r.vy, r.vx);
    // Thick smoky-orange exhaust plume trail (readable over bright sky & dusk)
    if (r.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < r.trail.length; i++) {
        const p0 = r.trail[i - 1]!, p1 = r.trail[i]!, k = i / r.trail.length;
        ctx.strokeStyle = `rgba(180,152,130,${k * 0.55})`;
        ctx.lineWidth = 2.5 + k * 5.5;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < r.trail.length; i++) {
        const p0 = r.trail[i - 1]!, p1 = r.trail[i]!, k = i / r.trail.length;
        ctx.strokeStyle = `rgba(255,122,40,${k * 0.88})`;
        ctx.lineWidth = 1.6 + k * 4.2;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255,245,192,${k * 0.92})`;
        ctx.lineWidth = 0.8 + k * 1.8;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.restore();
    }
    // Fiery exhaust cone + dark missile body
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = 'lighter';
    const flame = 12 + Math.sin(clock * 85 + r.id) * 3.5;
    ctx.fillStyle = '#FF7A28';
    ctx.beginPath(); ctx.moveTo(-7, -3.6); ctx.lineTo(-7 - flame, 0); ctx.lineTo(-7, 3.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFF5C0';
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-7 - flame * 0.65, 0); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // Swept tail fins
    ctx.fillStyle = '#1E252C';
    ctx.beginPath();
    ctx.moveTo(-8, -2.5); ctx.lineTo(-11, -6.2); ctx.lineTo(-4, -2.5);
    ctx.moveTo(-8, 2.5); ctx.lineTo(-11, 6.2); ctx.lineTo(-4, 2.5);
    ctx.fill();
    // Dark steel missile body + crisp friendly relief stripe
    ctx.fillStyle = '#2B353E'; ctx.strokeStyle = '#14191E'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-8, -2.6, 15, 5.2, 2.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.relief; ctx.fillRect(-2, -2.2, 3.5, 4.4);
    ctx.fillStyle = '#E8F2F6';
    ctx.beginPath(); ctx.moveTo(7, -2.5); ctx.lineTo(12, 0); ctx.lineTo(7, 2.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawTanks(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const t of g.tanks) { if (!t.alive) continue; drawTank(ctx, t, pos(t, a), dusk); }
}

export function drawTank(ctx: CanvasRenderingContext2D, t: Tank, p: { x: number; y: number }, dusk: number) {
  const s = assets.sprites.tank, w = s?.w ?? 64, h = s?.h ?? 35;
  const air = t.state === 'descending' || t.state === 'hardFall';
  if (air && t.canopy) drawCanopy(ctx, p.x, p.y - h * 0.45, 1, 42, 30, Math.sin(clock * 1.6 + t.id) * 0.06, true);
  ctx.save(); ctx.translate(p.x + t.recoil * 2.5, p.y);
  if (air) ctx.rotate(Math.sin(clock * 2 + t.id) * 0.05);
  // barrel from the turret mantlet (shared with sim muzzle calculation)
  const bx = UNITS.tankBarrelOffset.x, by = UNITS.tankBarrelOffset.y, len = UNITS.tankBarrelLen - t.recoil * 6;
  ctx.strokeStyle = '#2B211A'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t.barrel) * len, by + Math.sin(t.barrel) * len); ctx.stroke();
  ctx.strokeStyle = dusk > 0.35 ? '#A07E56' : '#8D7556'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t.barrel) * (len - 1), by + Math.sin(t.barrel) * (len - 1)); ctx.stroke();
  ctx.lineCap = 'butt';
  if (s) drawSprite(ctx, s, t.hitFlash, dusk);
  else { ctx.fillStyle = '#B48A5A'; ctx.fillRect(-28, -6, 56, 14); ctx.fillRect(-14, -16, 26, 11); }
  drawDuskRim(ctx, dusk, 0, -h * 0.22, w * 0.42, h * 0.34);

  if (t.state === 'aiming') {
    const k = 1 - clamp(t.stateTimer / UNITS.tankAimTime, 0, 1);
    const tip = { x: bx + Math.cos(t.barrel) * len, y: by + Math.sin(t.barrel) * len };
    const pulse = 0.5 + 0.5 * Math.sin(clock * (22 + k * 24));
    // Sighting line telegraph as shot approaches
    if (t.stateTimer <= 0.7) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,${Math.round(135 - k * 80)},55,${(0.28 + 0.34 * k) * (0.72 + 0.28 * pulse)})`;
      ctx.lineWidth = 1.4; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(BUNKER.x - (p.x + t.recoil * 2.5), BUNKER.y - p.y); ctx.stroke();
      ctx.restore();
    }
    // Bright amber-to-white muzzle warning glint + star cross
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glR = 4.5 + k * 6.5 + pulse * 2;
    const gl = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, glR);
    gl.addColorStop(0, 'rgba(255,252,225,0.98)');
    gl.addColorStop(0.42, `rgba(255,${Math.round(205 - k * 125)},58,${0.85})`);
    gl.addColorStop(1, 'rgba(255,70,40,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, glR, 0, TAU); ctx.fill();
    // Crisp 4-point star glint at muzzle
    const sp = 5 + k * 7 + pulse * 2.5;
    ctx.strokeStyle = `rgba(255,244,195,${0.65 + 0.35 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.x - sp, tip.y); ctx.lineTo(tip.x + sp, tip.y);
    ctx.moveTo(tip.x, tip.y - sp); ctx.lineTo(tip.x, tip.y + sp);
    ctx.stroke();
    ctx.restore();

    // Unmistakable shot-charge countdown meter above the tank turret
    const barW = 42, barH = 6.5;
    const barX = -barW / 2, barY = -h * 0.5 - 16;
    const chargeCol = k < 0.55 ? COLORS.warning : k < 0.82 ? '#FF7A28' : COLORS.critical;
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,10,0.88)';
    ctx.beginPath(); ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 3); ctx.fill();
    ctx.strokeStyle = k > 0.72 ? `rgba(255,61,110,${0.75 + 0.25 * pulse})` : 'rgba(255,220,165,0.6)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,210,0.16)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = chargeCol;
    ctx.fillRect(barX, barY, barW * k, barH);
    // Bright leading-edge tick
    ctx.fillStyle = '#FFF8E4';
    ctx.fillRect(barX + Math.max(0, barW * k - 2), barY, 2, barH);
    // Radial warning pip to left of bar
    const rx = barX - 8, ry = barY + barH / 2;
    ctx.fillStyle = 'rgba(20,12,10,0.88)';
    ctx.beginPath(); ctx.arc(rx, ry, 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = chargeCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rx, ry, 4, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    if (k > 0.72) {
      ctx.fillStyle = pulse > 0.45 ? '#FFF8E4' : COLORS.critical;
      ctx.beginPath(); ctx.arc(rx, ry, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  if (!air && t.hp < 2) { ctx.fillStyle = 'rgba(255,120,40,0.75)'; ctx.beginPath(); ctx.arc(w * 0.1 + Math.sin(clock * 20) * 1, -h * 0.4, 2.8, 0, TAU); ctx.fill(); }
  ctx.restore();
}

export function drawCanopy(ctx: CanvasRenderingContext2D, x: number, y: number, open: number, wide: number, lines: number, swing: number, big = false, officer = false) {
  const r = wide * (0.25 + 0.75 * open), hh = r * 0.62 * (0.6 + 0.4 * open);
  ctx.save(); ctx.translate(x, y); ctx.rotate(swing);
  ctx.strokeStyle = 'rgba(60,50,40,0.6)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-r * 0.92, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.92, -lines); ctx.moveTo(-r * 0.4, -lines - hh * 0.2); ctx.lineTo(0, 0); ctx.lineTo(r * 0.4, -lines - hh * 0.2); ctx.stroke();
  ctx.translate(0, -lines);
  ctx.fillStyle = officer ? '#B83232' : COLORS.canopy; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0);
  const scallops = 6, step = (r * 2) / scallops;
  for (let i = 0; i < scallops; i++) {
    const x0 = r - i * step, x1 = x0 - step;
    ctx.quadraticCurveTo((x0 + x1) * 0.5, -hh * 0.18, x1, 0);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = officer ? '#FFD24D' : big ? '#8C6F4A' : COLORS.canopyStripe; ctx.beginPath(); ctx.moveTo(-r * 0.25, 0); ctx.bezierCurveTo(-r * 0.25, -hh * 1.1, r * 0.25, -hh * 1.1, r * 0.25, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,40,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.stroke();
  ctx.restore();
}

export function drawTroopers(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const t of g.troopers) { if (!t.alive) continue; drawTrooper(ctx, t, pos(t, a), g, dusk); }
}

export function drawTrooper(ctx: CanvasRenderingContext2D, t: Trooper, p: { x: number; y: number }, g: Game, dusk: number) {
  const air = t.state === 'parachute' || t.state === 'falling' || t.state === 'hardFall';
  const y = p.y + (air ? 0 : t.depth * 0.4);
  if (t.state === 'parachute' && t.canopy > 0) drawCanopy(ctx, p.x, y - 8, t.canopy, 17, 18, t.swing, false, t.officer);

  const outline = '#18120E';
  const uniformMain = t.commando ? '#2E343C' : t.officer ? '#4B5730' : '#586737';
  const uniformShade = t.commando ? '#1C2026' : t.officer ? '#333C1F' : '#3E4926';
  const packColor = t.commando ? '#23262C' : '#6A563C';
  const helmetMain = t.commando ? '#262B32' : t.officer ? '#354022' : '#4E5F30';
  const rimHighlight = dusk > 0.45 ? 'rgba(255,196,125,0.68)' : 'rgba(245,240,210,0.58)';

  ctx.save(); ctx.translate(p.x, y); ctx.scale(1.32, 1.32);
  if (t.state === 'parachute') ctx.rotate(t.swing * 0.6);
  if (t.state === 'hardFall' || t.state === 'falling') ctx.rotate(Math.sin(t.phase * 14) * 0.5);
  const run = t.state === 'walking' || t.state === 'charging' || t.state === 'climbing';
  const stunned = t.state === 'stunned';
  const lean = t.state === 'charging' || t.state === 'climbing' ? -0.32 : t.state === 'windup' ? 0.14 : 0;
  const stride = run ? Math.sin(t.phase * (t.state === 'walking' ? 13 : 19)) : 0;
  if (stunned) ctx.rotate(Math.PI / 2 * 0.9);
  ctx.rotate(lean);

  // Chunky legs + boots with dark outline
  const flail = t.state === 'hardFall' ? Math.sin(t.phase * 30) * 0.9 : 0;
  const lx1 = -stride * 3.4 + flail * 3, lx2 = stride * 3.4 - flail * 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(lx2, 8.2); ctx.stroke();
  ctx.strokeStyle = uniformShade; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(lx2, 8.2); ctx.stroke();
  // Sturdy boots
  ctx.fillStyle = '#1E1815';
  ctx.beginPath(); ctx.ellipse(lx1 - 0.8, 8.8, 2.3, 1.3, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(lx2 - 0.8, 8.8, 2.3, 1.3, 0, 0, TAU); ctx.fill();

  // Backpack (behind shoulder on right side, since troopers face left)
  ctx.fillStyle = packColor; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(1.8, -5.2, 3.6, 6.2, 1.2); ctx.fill(); ctx.stroke();
  if (t.commando) {
    // Tactical crimson strap accent on commando pack
    ctx.fillStyle = COLORS.critical; ctx.fillRect(2.4, -3.4, 2.4, 1.2);
  }

  // Shaded chunky torso + belt
  ctx.fillStyle = uniformMain; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8); ctx.fill(); ctx.stroke();
  // Shaded right-side torso shadow
  ctx.fillStyle = uniformShade;
  ctx.fillRect(0.5, -5.0, 2.1, 7.0);
  // Belt + buckle
  ctx.fillStyle = '#241B15'; ctx.fillRect(-3.0, 0.4, 6.0, 1.5);
  ctx.fillStyle = t.officer ? '#FFD24D' : '#8C7A56'; ctx.fillRect(-1.2, 0.4, 1.8, 1.5);
  if (t.officer) {
    // Crimson/gold officer sash & shoulder trim
    ctx.fillStyle = '#B83232'; ctx.fillRect(-2.6, -5.2, 5.2, 1.5);
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.4, -4.4, 1.6, 1.1);
  }

  // Arms + angled chunky rifle (or C4 charge on ledge)
  if (air && t.state !== 'hardFall') {
    ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-2, -4.2); ctx.lineTo(-4.8, -9.6); ctx.moveTo(2, -4.2); ctx.lineTo(4.8, -9.6); ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-2, -4.2); ctx.lineTo(-4.8, -9.6); ctx.moveTo(2, -4.2); ctx.lineTo(4.8, -9.6); ctx.stroke();
  } else if (t.state === 'hardFall') {
    ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-6.2, -6 + flail * 4); ctx.moveTo(2, -4); ctx.lineTo(6.2, -6 - flail * 4); ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-6.2, -6 + flail * 4); ctx.moveTo(2, -4); ctx.lineTo(6.2, -6 - flail * 4); ctx.stroke();
  } else {
    const raise = t.state === 'windup' ? Math.sin(clock * 16 + t.id) * 1.8 - 3.6 : 0;
    if (t.commando && t.state === 'ledge') {
      ctx.fillStyle = '#3B2820'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
      ctx.fillRect(-8.2, -3.8, 5.2, 4.2); ctx.strokeRect(-8.2, -3.8, 5.2, 4.2);
      if (Math.sin(clock * 26) > 0) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-5.6, -1.7, 1.7, 0, TAU); ctx.fill(); }
    } else {
      // Chunky rifle stock + steel barrel
      ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(1.2, -0.8 + raise * 0.5); ctx.lineTo(-10.2, -4.4 + raise * 1.5); ctx.stroke();
      ctx.strokeStyle = '#6B462B'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(1.0, -0.9 + raise * 0.5); ctx.lineTo(-3.6, -2.4 + raise * 0.9); ctx.stroke();
      ctx.strokeStyle = '#4B525A'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-3.6, -2.4 + raise * 0.9); ctx.lineTo(-10.0, -4.3 + raise * 1.5); ctx.stroke();
      if (t.state === 'windup' || t.state === 'charging' || t.state === 'climbing') {
        ctx.fillStyle = '#F2F2EA'; ctx.beginPath(); ctx.arc(-10.8, -4.7 + raise * 1.5, 1.2, 0, TAU); ctx.fill();
      }
    }
    // Forward gripping arm
    ctx.strokeStyle = outline; ctx.lineWidth = 3.1;
    ctx.beginPath(); ctx.moveTo(-0.5, -3.4); ctx.lineTo(-5.2, -2.2 + raise); ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-0.5, -3.4); ctx.lineTo(-5.2, -2.2 + raise); ctx.stroke();
  }

  // Face
  ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = outline; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(-0.4, -7.2, 2.5, 0, TAU); ctx.fill(); ctx.stroke();
  if (t.commando) {
    // Dark tactical goggles/mask band
    ctx.fillStyle = '#181B20'; ctx.fillRect(-3.0, -8.1, 3.6, 1.5);
    ctx.fillStyle = '#FF557A'; ctx.fillRect(-2.6, -7.8, 1.4, 0.9);
  }

  // Rounded steel helmet with top rim highlight / officer peaked cap
  if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, -8.8, 3.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-3.8, -9.2, 7.6, 1.3);
    ctx.fillStyle = '#1B1D16'; ctx.fillRect(-5.4, -8.4, 3.8, 1.2);
  } else {
    ctx.fillStyle = helmetMain; ctx.strokeStyle = outline; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.arc(0, -8.2, 3.9, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Helmet brim flare
    ctx.fillStyle = helmetMain; ctx.fillRect(-4.3, -8.7, 8.6, 1.3);
    // Sunlit top rim highlight
    ctx.strokeStyle = rimHighlight; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(-0.4, -8.4, 2.8, Math.PI * 1.12, Math.PI * 1.72); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.restore();

  if (t.officer && !air && !stunned) {
    // bright gold officer chevron above head
    const cy = y - 21 + Math.sin(clock * 8 + t.id) * 1.2;
    ctx.strokeStyle = '#18120E'; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 4.5, cy + 2.2); ctx.lineTo(p.x, cy - 2.2); ctx.lineTo(p.x + 4.5, cy + 2.2); ctx.stroke();
    ctx.strokeStyle = '#FFD24D'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - 4.5, cy + 2.2); ctx.lineTo(p.x, cy - 2.2); ctx.lineTo(p.x + 4.5, cy + 2.2); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (stunned) { ctx.fillStyle = COLORS.warning; for (let i = 0; i < 3; i++) { const ang = clock * 6 + i * TAU / 3; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * 6, y - 8 + Math.sin(ang) * 2, 1.2, 0, TAU); ctx.fill(); } }
  if (t.commando && (t.state === 'parachute' || t.state === 'ledge') && g.status === 'active') {
    ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 20);
    ctx.beginPath(); ctx.arc(p.x, y - 4, 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

export function drawMines(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = Math.sin(clock * 2.1 + m.id) * 0.14;
    // dark charcoal parachute with crimson trim
    ctx.save(); ctx.translate(p.x, p.y - 8); ctx.rotate(swing);
    const r = 18, hh = 11, lines = 16;
    ctx.strokeStyle = 'rgba(40,36,36,0.7)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.9, -lines); ctx.moveTo(-r * 0.35, -lines - hh * 0.15); ctx.lineTo(0, 0); ctx.lineTo(r * 0.35, -lines - hh * 0.15); ctx.stroke();
    ctx.translate(0, -lines);
    ctx.fillStyle = '#2B282C'; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#A8263A'; ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.bezierCurveTo(-r * 0.28, -hh * 1.15, r * 0.28, -hh * 1.15, r * 0.28, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,18,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.stroke();
    ctx.restore();

    // spiked black mine body + pulsing crimson LED
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(swing * 0.5);
    ctx.strokeStyle = '#1B191D'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const ang = i * (TAU / 8);
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * 7, Math.sin(ang) * 7); ctx.lineTo(Math.cos(ang) * 12, Math.sin(ang) * 12); ctx.stroke();
    }
    ctx.fillStyle = '#242228'; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4B4652'; ctx.lineWidth = 1; ctx.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(m.pulse * 14);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,61,110,${0.55 + 0.45 * pulse})`;
    ctx.beginPath(); ctx.arc(0, 0, 3 + pulse * 1.8, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // outer faint blast hint ring on pulse peak
    ctx.strokeStyle = `rgba(255,61,110,${0.18 + 0.22 * pulse})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, 14 + pulse * 2, 0, TAU); ctx.stroke();
  }
}

export function drawWarnings(ctx: CanvasRenderingContext2D, g: Game) {
  for (const j of g.aircraft) {
    if (j.kind !== 'jet' || j.state !== 'warning') continue;
    const k = 0.5 + 0.5 * Math.sin(clock * 22);
    ctx.fillStyle = `rgba(255,197,80,${0.5 + k * 0.5})`;
    for (let i = 0; i < 2; i++) { const x = W - 12 - i * 12; ctx.beginPath(); ctx.moveTo(x, j.y - 10); ctx.lineTo(x - 10, j.y); ctx.lineTo(x, j.y + 10); ctx.lineTo(x - 4, j.y); ctx.closePath(); ctx.fill(); }
  }
  for (const b of g.banzai) {
    if (b.committed) continue;
    const k = 0.5 + 0.5 * Math.sin(clock * 20);
    ctx.fillStyle = `rgba(255,61,110,${0.5 + 0.5 * k})`; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!!', RALLY_X + 30, GROUND_Y - 30);
  }
}
