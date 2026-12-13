// ui.js — everything drawn on top of the water.
//
// The catch counter, the tin of coins, the hour and the spot, the float and its bite ring,
// the reel tension meter, the small words that pop over the water, the catch card and the
// title screen. It reads the game's state and draws; it changes nothing but its own timers.

const TAU = Math.PI * 2;
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.74) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = `rgba(6,16,22,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,220,192,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function spaced(ctx, text, x, y, spacing = 1.6) {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

/** The little paper-ish HUD: a ledger strip along the top. */
export function drawHud(ctx, s) {
  const { catchCount, tackle, spot, hour, castsLeft, dayValue } = s;
  panel(ctx, 20, 18, 402, 92, 0.66);
  ctx.save();
  ctx.fillStyle = '#e8dcc0';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `600 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.55)';
  spaced(ctx, 'KELONG LEDGER', 38, 42, 2.4);

  ctx.font = `700 30px ${SERIF}`;
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(String(catchCount).padStart(2, '0'), 38, 78);
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.6)';
  ctx.fillText('caught', 82, 78);

  // coins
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

  // spot + hour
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

  // gear strip, top right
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
  ctx.fillText(`${tackle.lureDef.name} · ${tackle.hookDef.name}`, 980, 82);
  ctx.fillText(`strain ${tackle.strain.toFixed(1)}`, 980, 100);
  ctx.restore();

  // the day's light, drawn as a small sun arc on the top edge
  const k = Math.max(0, Math.min(1, (hour - 5) / 14));
  ctx.save();
  ctx.strokeStyle = 'rgba(232,220,192,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(640, 128, 84, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();
  const ax = 640 - Math.cos((Math.PI * 1.16) + k * Math.PI * 0.68) * 84;
  const ay = 128 + Math.sin((Math.PI * 1.16) + k * Math.PI * 0.68) * 84;
  ctx.fillStyle = 'rgba(255,222,168,0.92)';
  ctx.beginPath();
  ctx.arc(ax, ay, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The float: a red-and-cream quill that dips on a nibble and vanishes on a take. */
export function drawFloat(ctx, x, y, dip, biteT, time) {
  const sink = dip * 7 + (biteT > 0 ? 10 + (1 - biteT) * 6 : 0);
  const bob = Math.sin(time * 2.1) * 1.2;
  const fy = y + sink + bob;
  const alpha = biteT > 0 ? 0.35 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  // quill
  ctx.strokeStyle = '#f2e6cc';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x, fy - 26);
  ctx.lineTo(x, fy + 2);
  ctx.stroke();
  // body
  ctx.fillStyle = '#c8442e';
  roundRect(ctx, x - 5, fy - 16, 10, 13, 4);
  ctx.fill();
  ctx.fillStyle = '#f2e6cc';
  roundRect(ctx, x - 5, fy - 5, 10, 6, 3);
  ctx.fill();
  // the tip's dot
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath();
  ctx.arc(x, fy - 27, 2.2, 0, TAU);
  ctx.fill();
  // ripple where it meets the water
  ctx.strokeStyle = 'rgba(230,244,246,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 13 + dip * 6, 3.4, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** The bite ring: one turn of a clock face around the float, the window running out. */
export function drawBiteRing(ctx, x, y, t) {
  if (t <= 0) return;
  const r = 30 + (1 - t) * 16;
  ctx.save();
  ctx.strokeStyle = `rgba(255,226,176,${0.25 + t * 0.5})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y - 18, r, -Math.PI / 2, -Math.PI / 2 + TAU * t);
  ctx.stroke();
  ctx.restore();
}

/** The reel meter: load against the line's breaking load, plus the fray. */
export function drawTension(ctx, fight) {
  const x = 470, y = 628, w = 340, h = 16;
  panel(ctx, x - 14, y - 30, w + 28, h + 54, 0.62);
  ctx.save();
  ctx.font = `400 11px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.6)';
  spaced(ctx, 'LINE', x, y - 12, 2);
  ctx.fillStyle = 'rgba(232,220,192,0.45)';
  ctx.textAlign = 'right';
  ctx.fillText(fight.fish.species.name, x + w, y - 12);
  ctx.textAlign = 'left';

  // track
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();

  const load = Math.max(0, Math.min(1.35, fight.load));
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#4e8f74');
  g.addColorStop(0.55, '#c8b45a');
  g.addColorStop(0.82, '#c8783a');
  g.addColorStop(1, '#b8342c');
  roundRect(ctx, x, y, Math.max(3, (w * Math.min(1, load)) / 1.35), h, 8);
  ctx.fillStyle = g;
  ctx.fill();

  // the breaking-load mark
  const bx = x + (w * 1) / 1.35;
  ctx.strokeStyle = 'rgba(255,240,220,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, y - 4);
  ctx.lineTo(bx, y + h + 4);
  ctx.stroke();

  // fray
  if (fight.strain > 0.02) {
    ctx.fillStyle = `rgba(214,64,48,${0.25 + fight.strain * 0.6})`;
    roundRect(ctx, x, y + h + 6, w * Math.min(1, fight.strain), 2.5, 2);
    ctx.fill();
  }
  ctx.font = `400 11px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.45)';
  ctx.fillText(
    fight.strain > 0.45 ? 'the line is fraying — ease off' : 'hold SPACE to reel · let go to give line',
    x,
    y + h + 26,
  );
  // distance to the boat
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(232,220,192,0.6)';
  ctx.fillText(`${Math.round((1 - fight.distance) * 100)}% in`, x + w, y + h + 26);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** Floating words over the water: nibble, take, early, the catch's weight. */
export class Banners {
  constructor() {
    this.items = [];
  }

  push(text, tone = 'plain', x = 640, y = 300) {
    this.items.push({ text, tone, x, y, t: 0, life: 1.9 });
    if (this.items.length > 6) this.items.shift();
  }

  update(dt) {
    for (const b of this.items) {
      b.t += dt;
      b.y -= dt * 18;
    }
    this.items = this.items.filter((b) => b.t < b.life);
  }

  draw(ctx) {
    for (const b of this.items) {
      const a = Math.min(1, (b.life - b.t) / 0.55) * Math.min(1, b.t / 0.12);
      const cols = {
        plain: '244,234,210',
        good: '168,226,182',
        bad: '236,138,120',
        gold: '255,214,138',
      };
      ctx.save();
      ctx.font = `600 19px ${SERIF}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4,10,14,0.55)';
      ctx.fillText(b.text, b.x + 1, b.y + 1);
      ctx.fillStyle = `rgba(${cols[b.tone] ?? cols.plain},${a})`;
      ctx.fillText(b.text, b.x, b.y);
      ctx.restore();
    }
  }
}

/** The catch card: the fish held up, its species, its weight, what the kelong will pay. */
export function drawCatchCard(ctx, fish, t, life = 3.4) {
  const k = Math.min(1, t / 0.28);
  const out = Math.min(1, Math.max(0, (life - t) / 0.4));
  const a = Math.min(k, out);
  const w = 460, h = 210;
  const x = 640 - w / 2, y = 208 - (1 - k) * 26;
  ctx.save();
  ctx.globalAlpha = a;
  panel(ctx, x, y, w, h, 0.82);
  ctx.strokeStyle = 'rgba(216,162,74,0.45)';
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 6);
  ctx.stroke();
  fish.draw(ctx, x + 140, y + 108, { scale: Math.min(1.5, 0.8 + fish.kg * 0.08), t: t, wiggle: 1.2 });
  ctx.font = `600 13px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.55)';
  spaced(ctx, 'IN THE NET', x + 268, y + 52, 2.2);
  ctx.font = `700 25px ${SERIF}`;
  ctx.fillStyle = '#f6ecd4';
  ctx.fillText(fish.species.name, x + 268, y + 88);
  ctx.font = `400 17px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.85)';
  ctx.fillText(`weighs ${fish.kg.toFixed(2)} kg`, x + 268, y + 120);
  ctx.fillStyle = '#e8c07c';
  ctx.font = `700 21px ${SERIF}`;
  ctx.fillText(`${fish.value} coins`, x + 268, y + 154);
  ctx.restore();
}

/** Title screen: the name, a line about the day, and the first three things to press. */
export function drawTitle(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,14,0.42)';
  ctx.fillRect(0, 0, 1280, 720);

  ctx.textAlign = 'center';
  ctx.font = `700 68px ${SERIF}`;
  ctx.fillStyle = '#f6ecd4';
  ctx.fillText('Kelong Biru', 640, 226);
  ctx.font = `400 18px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.78)';
  ctx.fillText('one boat, one rod, and a day of water to read', 640, 262);

  const lines = [
    'SPACE  hold to charge, release to cast',
    'SPACE  strike when the float goes under — not on a tap',
    'SPACE  hold to reel, let go before the line parts',
    'S  the shop   1 2 3  change water   ESC  pause',
  ];
  ctx.font = `400 17px ${SERIF}`;
  lines.forEach((l, i) => {
    ctx.fillStyle = `rgba(232,220,192,${0.82 - i * 0.06})`;
    ctx.fillText(l, 640, 432 + i * 30);
  });

  const pulse = 0.55 + Math.sin(s.time * 2.4) * 0.35;
  ctx.font = `600 20px ${SERIF}`;
  ctx.fillStyle = `rgba(255,222,168,${pulse})`;
  ctx.fillText('press ENTER to push off', 640, 596);
  ctx.textAlign = 'left';

  if (s.best && s.best.value > 0) {
    ctx.font = `400 14px ${SERIF}`;
    ctx.fillStyle = 'rgba(232,220,192,0.5)';
    ctx.textAlign = 'center';
    ctx.fillText(`best day so far: ${s.best.value} coins · ${s.best.catches} fish`, 640, 640);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

/** Bottom-of-frame key hints while playing, so the controls never need a manual. */
export function drawHints(ctx, s) {
  ctx.save();
  ctx.font = `400 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(232,220,192,0.42)';
  const hint =
    s.phase === 'aim'
      ? 'hold SPACE to charge · release to cast'
      : s.phase === 'wait'
        ? 'watch the float · strike only when it stays under'
        : s.phase === 'fight'
          ? 'hold SPACE to reel · release when the line frays'
          : 'ESC pause · S shop · 1 2 3 change water';
  ctx.fillText(hint, 26, 706);
  ctx.textAlign = 'right';
  ctx.fillText('Kelong Biru · make.fun', 1254, 706);
  ctx.restore();
}
