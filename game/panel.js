// Every rectangle the player reads: the ledger, the gear strip, the day's board and records
// are drawn by their own files; this one draws the frame around the play — panels, the catch
// card, the banners that name what just happened, the hints on the deck edge, the title, the
// shop and the paused veil.

const SERIF = '"Iowan Old Style", Palatino, Georgia, serif';
const SANS = 'ui-sans-serif, system-ui, -apple-system, sans-serif';
const TAU = Math.PI * 2;

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, alpha = 0.6) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = `rgba(8,15,22,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,220,192,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function spaced(ctx, text, x, y, gap) {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + gap;
  }
}

/** The ledger: how many landed, what is in the tin, where and when. */
export function drawHud(ctx, s) {
  const { catchCount, tackle, spot, hour, castsLeft, dayValue } = s;
  panel(ctx, 20, 18, 402, 92, 0.66);
  ctx.save();
  ctx.font = `600 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.55)';
  spaced(ctx, 'KELONG LEDGER', 38, 42, 2.4);

  ctx.font = `700 30px ${SERIF}`;
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(String(catchCount).padStart(2, '0'), 38, 78);
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.6)';
  ctx.fillText('caught', 82, 78);

  ctx.fillStyle = '#d8a24a';
  ctx.beginPath();
  ctx.arc(148, 68, 8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2a10';
  ctx.font = `700 10px ${SERIF}`;
  ctx.fillText('$', 145, 72);
  ctx.fillStyle = '#f4ead2';
  ctx.font = `700 22px ${SERIF}`;
  ctx.fillText(String(tackle.coins), 162, 76);
  ctx.fillStyle = 'rgba(232,220,192,0.55)';
  ctx.font = `400 11px ${SERIF}`;
  ctx.fillText('in the tin', 162, 92);

  ctx.font = `600 16px ${SERIF}`;
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(spot.name, 254, 52);
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.6)';
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  ctx.fillText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}  ·  ${castsLeft} casts left`, 254, 72);
  ctx.fillText(`day so far  ${dayValue} coins`, 254, 92);
  ctx.restore();

  panel(ctx, 962, 18, 298, 92, 0.6);
  ctx.save();
  ctx.font = `400 11px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.55)';
  spaced(ctx, 'IN HAND', 980, 40, 2.2);
  ctx.font = `600 15px ${SERIF}`;
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(tackle.rodDef.name, 980, 62);
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.66)';
  ctx.fillText(tackle.lureDef.name, 980, 82);
  ctx.fillText(`strain ${tackle.strain.toFixed(1)}`, 980, 100);
  ctx.restore();

  // the sun's own arc along the top edge: the day's light, read at a glance
  const k = Math.max(0, Math.min(1, (hour - 5) / 14));
  ctx.save();
  ctx.strokeStyle = 'rgba(232,220,192,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(640, 128, 84, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();
  const ax = 640 - Math.cos(Math.PI * 1.16 + k * Math.PI * 0.68) * 84;
  const ay = 128 + Math.sin(Math.PI * 1.16 + k * Math.PI * 0.68) * 84;
  ctx.fillStyle = 'rgba(255,222,168,0.92)';
  ctx.beginPath();
  ctx.arc(ax, ay, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The fight: a tension bar that tells the truth about the line. */
export function drawTension(ctx, fight) {
  const load = Math.max(0, Math.min(1, fight.load));
  const w = 420;
  const x = 640 - w / 2;
  const y = 636;
  ctx.save();
  ctx.fillStyle = 'rgba(8,15,22,0.62)';
  roundRect(ctx, x - 12, y - 34, w + 24, 66, 6);
  ctx.fill();
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.6)';
  ctx.fillText(fight.fish.species.name, x, y - 16);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(fight.progress * 100)}% landed`, x + w, y - 16);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(8,15,22,0.8)';
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  const safe = fight.safeZone;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fc4a0');
  grad.addColorStop(Math.max(0.02, safe - 0.18), '#c8d488');
  grad.addColorStop(Math.min(0.98, safe + 0.02), load > 0.86 ? '#e2705a' : '#e6b352');
  grad.addColorStop(1, '#e2705a');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w * load, 12, 6);
  ctx.fill();
  ctx.strokeStyle = `rgba(226,112,90,${load > 0.86 ? 0.9 : 0.3})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.86, y - 4);
  ctx.lineTo(x + w * 0.86, y + 16);
  ctx.stroke();
  ctx.restore();
}

/** The card that names the fish, its weight and what the tin took. */
export function drawCatchCard(ctx, fish, t, life = 3.4) {
  const k = Math.min(1, t / 0.28);
  const fade = t > life - 0.5 ? Math.max(0, (life - t) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = k * fade;
  const w = 392;
  const h = 128;
  const x = 640 - w / 2;
  const y = 452 - (1 - k) * 16;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(236,224,196,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,44,26,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#3a2c1a';
  ctx.font = `600 24px ${SERIF}`;
  ctx.fillText(fish.species.name, x + 24, y + 44);
  ctx.font = `400 14px ${SERIF}`;
  ctx.fillStyle = 'rgba(58,44,26,0.72)';
  ctx.fillText(`${fish.kg.toFixed(2)} kg`, x + 24, y + 72);
  ctx.fillText(fish.band ?? '', x + 24, y + 96);
  ctx.textAlign = 'right';
  ctx.font = `700 26px ${SERIF}`;
  ctx.fillStyle = '#7a5a20';
  ctx.fillText(`${fish.value} c`, x + w - 24, y + 52);
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(58,44,26,0.6)';
  ctx.fillText('into the tin', x + w - 24, y + 74);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** Short lived words over the water: a cast, a strike, a miss. */
export class Banners {
  constructor() {
    this.items = [];
  }

  push(text, kind = 'plain', x = 640, y = 320) {
    this.items.push({ text, kind, x, y, t: 0, life: 1.9 });
    if (this.items.length > 8) this.items.shift();
  }

  update(dt) {
    for (const b of this.items) b.t += dt;
    this.items = this.items.filter((b) => b.t < b.life);
  }

  draw(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const b of this.items) {
      const k = b.t / b.life;
      const alpha = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `600 20px ${SERIF}`;
      ctx.fillStyle =
        b.kind === 'gold' ? '#f2cc78' : b.kind === 'bad' ? '#e09080' : b.kind === 'good' ? '#a8dcb4' : 'rgba(240,232,212,0.9)';
      const y = b.y - k * 18;
      ctx.fillText(b.text, 640, y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

/** The key hints, on the wet deck edge so they read as chalk. */
export function drawHints(ctx, s) {
  const text =
    s.phase === 'wait'
      ? 'SPACE strike when the float goes under  ·  R reel in'
      : s.phase === 'fight'
        ? 'hold SPACE to reel  ·  release before the line breaks'
        : s.phase === 'aim'
          ? 'hold SPACE to charge a cast  ·  1-3 change spot  ·  S shop'
          : 'SPACE CHARGE · RELEASE CAST · SPACE STRIKE · R REEL · S SHOP · 1-3 SPOT · ESC MENU';
  ctx.save();
  ctx.font = `400 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(236,224,196,0.55)';
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, 702);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(236,224,196,0.38)';
  ctx.fillText('Kelong Biru · make.fun', 1258, 702);
  ctx.restore();
}

export function drawTitle(ctx, s) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, 260);
  grad.addColorStop(0, 'rgba(6,12,18,0.72)');
  grad.addColorStop(1, 'rgba(6,12,18,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 260);

  ctx.textAlign = 'center';
  ctx.font = `600 58px ${SERIF}`;
  ctx.fillStyle = '#f2e6cc';
  ctx.fillText('Kelong Biru', 640, 132);
  ctx.font = `400 16px ${SERIF}`;
  ctx.fillStyle = 'rgba(236,224,196,0.7)';
  ctx.fillText('a dawn-to-dusk fishing day on the old stilt platform', 640, 164);

  const best = s.best ? `best day ${s.best.value} c · ${s.best.catches} fish` : 'no day on the ledger yet';
  ctx.font = `400 14px ${SERIF}`;
  ctx.fillStyle = 'rgba(236,224,196,0.55)';
  ctx.fillText(best, 640, 190);

  const pulse = 0.68 + Math.sin(s.time * 2.4) * 0.18;
  ctx.fillStyle = `rgba(242,204,120,${pulse})`;
  ctx.font = `600 17px ${SERIF}`;
  ctx.fillText('press ENTER to push off', 640, 236);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** The shop: rods on the left page, lures on the right, the tin at the bottom. */
export function drawShop(ctx, shop, tackle, rods, lures) {
  if (!shop.open) return;
  const w = 760;
  const h = 470;
  const x = 640 - w / 2;
  const y = 120;
  ctx.save();
  ctx.fillStyle = 'rgba(3,9,13,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#ece0c4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,44,26,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#3a2c1a';
  ctx.font = `600 26px ${SERIF}`;
  ctx.fillText('Kedai Alat', x + 32, y + 46);
  ctx.font = `400 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(58,44,26,0.66)';
  ctx.fillText(`tin: ${tackle.coins} c`, x + 32, y + 70);

  ctx.font = `600 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(58,44,26,0.5)';
  spaced(ctx, 'RODS', x + 32, y + 104, 2);
  spaced(ctx, 'LURES', x + 400, y + 104, 2);

  rods.forEach((rod, i) => {
    const ry = y + 124 + i * 44;
    const owned = tackle.owned.has(rod.id);
    const active = tackle.rodId === rod.id;
    ctx.font = `600 15px ${SERIF}`;
    ctx.fillStyle = active ? '#7a5a20' : '#3a2c1a';
    ctx.fillText(`${i + 1}  ${rod.name}`, x + 32, ry);
    ctx.font = `400 12px ${SERIF}`;
    ctx.fillStyle = 'rgba(58,44,26,0.62)';
    ctx.fillText(`power ${rod.power.toFixed(2)} · strain ${rod.strain.toFixed(1)}`, x + 220, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = owned ? 'rgba(58,44,26,0.5)' : '#7a5a20';
    ctx.fillText(owned ? (active ? 'in hand' : 'owned') : `${rod.cost} c`, x + 360, ry);
    ctx.textAlign = 'left';
  });

  lures.forEach((lure, i) => {
    const ry = y + 124 + i * 44;
    const active = tackle.lureId === lure.id;
    ctx.font = `600 15px ${SERIF}`;
    ctx.fillStyle = active ? '#7a5a20' : '#3a2c1a';
    ctx.fillText(`${i + 4}  ${lure.name}`, x + 400, ry);
    ctx.font = `400 12px ${SERIF}`;
    ctx.fillStyle = 'rgba(58,44,26,0.62)';
    ctx.fillText(`rarity ${lure.rarity.toFixed(2)} · depth ${lure.depthBias.toFixed(2)}`, x + 560, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = active ? 'rgba(58,44,26,0.5)' : '#7a5a20';
    ctx.fillText(active ? 'baited' : `${lure.cost} c`, x + 720, ry);
    ctx.textAlign = 'left';
  });

  ctx.font = `400 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(58,44,26,0.6)';
  ctx.fillText(shop.message || 'press a number to buy or take · S or ESC to close', x + 32, y + h - 28);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,9,13,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#f6ecd4';
  ctx.font = `600 34px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('paused', 640, 350);
  ctx.font = `400 15px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.7)';
  ctx.fillText('ESC to go back to the water', 640, 382);
  ctx.textAlign = 'left';
  ctx.restore();
}

export { SERIF, SANS, TAU };
