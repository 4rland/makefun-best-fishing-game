// The picture: sky, island, water, the kelong deck, the rod, the line and the float. All of
// it drawn in canvas 2D in the order the eye reads it — far to near. kelong.js owns the day;
// this file only knows how to paint one frame of it.

export const W = 1280;
export const H = 720;
export const HORIZON_Y = 296;
export const WATERLINE_Y = 372;
const TAU = Math.PI * 2;

const SKY_KEYS = [
  { h: 5.5, top: '#1b2a3f', mid: '#5d6a78', low: '#c68a63', sea: '#17313f' },
  { h: 7.0, top: '#7fa8c4', mid: '#cbd3cd', low: '#f0d3a6', sea: '#31607a' },
  { h: 12.0, top: '#8ec6dd', mid: '#c8e3ea', low: '#ecdfc2', sea: '#2c6f8c' },
  { h: 16.0, top: '#7fb2cf', mid: '#d6cfb9', low: '#f0cf9a', sea: '#2a627e' },
  { h: 18.0, top: '#3a4a6b', mid: '#a97267', low: '#e2a06a', sea: '#1e4358' },
  { h: 18.7, top: '#1d2740', mid: '#5d4a54', low: '#b07a55', sea: '#122c3a' },
];

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function mix(a, b, t) {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(pa[0] + (pb[0] - pa[0]) * k)},${Math.round(pa[1] + (pb[1] - pa[1]) * k)},${Math.round(
    pa[2] + (pb[2] - pa[2]) * k,
  )})`;
}

/** The hour's palette, interpolated between the six keys above. */
export function skyAt(hour) {
  let i = 0;
  while (i < SKY_KEYS.length - 2 && hour > SKY_KEYS[i + 1].h) i++;
  const a = SKY_KEYS[i];
  const b = SKY_KEYS[i + 1];
  const t = (hour - a.h) / Math.max(0.001, b.h - a.h);
  return {
    top: mix(a.top, b.top, t),
    mid: mix(a.mid, b.mid, t),
    low: mix(a.low, b.low, t),
    sea: mix(a.sea, b.sea, t),
  };
}

export class Sea {
  constructor(seed = 1) {
    this.seed = seed;
    this.t = 0;
    this.hour = 6;
    this.spot = null;
    this.swellPhase = seed * 0.37;
  }

  setSpot(spot) {
    this.spot = spot;
  }

  update(dt) {
    this.t += dt;
  }

  /** How high the water is at this x: the float and the line read this. */
  swellAt(x) {
    return Math.sin(x * 0.011 + this.t * 1.4 + this.swellPhase) * 2.4 + Math.sin(x * 0.03 - this.t * 0.8) * 1.1;
  }

  /** The current, in px/s, stronger in the deep water. */
  driftAt(x) {
    const base = this.spot?.id === 'drop' ? 9 : this.spot?.id === 'channel' ? 5.5 : 2.5;
    return Math.sin(x * 0.004 + this.t * 0.22) * base;
  }

  draw(ctx) {
    const sky = skyAt(this.hour);
    const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.62, sky.mid);
    grad.addColorStop(1, sky.low);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, HORIZON_Y + 2);

    this.drawSun(ctx, sky);
    this.drawIsland(ctx, sky);

    const sea = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
    sea.addColorStop(0, sky.sea);
    sea.addColorStop(0.42, mix('#1d4c60', sky.sea, 0.35));
    sea.addColorStop(1, '#0a1e2a');
    ctx.fillStyle = sea;
    ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

    this.drawGlitter(ctx, sky);
    this.drawBands(ctx);
    this.drawDeck(ctx);
  }

  drawSun(ctx, sky) {
    const t = (this.hour - 5.5) / 13.2;
    const x = 190 + t * (W - 420);
    const y = HORIZON_Y - Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 196;
    const glow = ctx.createRadialGradient(x, y, 8, x, y, 150);
    glow.addColorStop(0, 'rgba(255,242,212,0.62)');
    glow.addColorStop(1, 'rgba(255,242,212,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 150, 0, TAU);
    ctx.fill();
    ctx.fillStyle = this.hour > 17.4 ? 'rgba(255,196,132,0.95)' : 'rgba(255,248,226,0.95)';
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, TAU);
    ctx.fill();
    this.sunX = x;
    this.sunY = y;
  }

  drawIsland(ctx, sky) {
    ctx.save();
    ctx.fillStyle = mix('#243642', sky.mid, 0.25);
    ctx.beginPath();
    ctx.moveTo(0, HORIZON_Y + 1);
    ctx.lineTo(0, HORIZON_Y - 26);
    for (let x = 0; x <= 470; x += 22) {
      const y = HORIZON_Y - 26 - Math.sin(x * 0.007 + 0.6) * 20 - Math.sin(x * 0.021) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(470, HORIZON_Y + 1);
    ctx.closePath();
    ctx.fill();

    // a second, paler headland further out
    ctx.fillStyle = mix('#2d4450', sky.low, 0.42);
    ctx.beginPath();
    ctx.moveTo(940, HORIZON_Y + 1);
    for (let x = 940; x <= W; x += 26) {
      const y = HORIZON_Y - 10 - Math.sin((x - 940) * 0.011 + 2.2) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON_Y + 1);
    ctx.closePath();
    ctx.fill();

    // palms on the near headland, silhouettes only
    ctx.strokeStyle = 'rgba(22,34,40,0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const x = 90 + i * 46;
      const base = HORIZON_Y - 18 - Math.sin(x * 0.03) * 4;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x + 3, base - 18, x + 9, base - 34);
      ctx.stroke();
      for (let f = 0; f < 5; f++) {
        const a = -0.35 + f * 0.42;
        ctx.beginPath();
        ctx.moveTo(x + 9, base - 34);
        ctx.quadraticCurveTo(x + 9 + Math.cos(a) * 16, base - 40 + Math.sin(a) * 6, x + 9 + Math.cos(a) * 28, base - 30 + Math.sin(a) * 14);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** The sun's road on the water: broken specular streaks under the sun. */
  drawGlitter(ctx, sky) {
    const x0 = this.sunX ?? W * 0.5;
    ctx.save();
    for (let i = 0; i < 46; i++) {
      const y = HORIZON_Y + 8 + i * ((H - HORIZON_Y) / 46);
      const spread = 16 + i * 3.4;
      const jitter = Math.sin(i * 1.7 + this.t * 1.2) * spread * 0.35;
      const w = 10 + Math.abs(Math.sin(i * 2.3 + this.t)) * (16 + i * 1.4);
      ctx.globalAlpha = 0.05 + (this.hour > 16 ? 0.14 : 0.09) * (1 - i / 52);
      ctx.fillStyle = this.hour > 17.4 ? '#ffd9a0' : '#fff4d8';
      ctx.fillRect(x0 + jitter - w / 2, y, w, 1.6);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** Horizontal swell lines, nearer ones longer and lighter. */
  drawBands(ctx) {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const p = i / 26;
      const y = HORIZON_Y + 6 + Math.pow(p, 1.7) * (H - HORIZON_Y - 6);
      const drift = Math.sin(this.t * 0.5 + i) * (4 + i * 0.8);
      ctx.strokeStyle = `rgba(214,240,255,${0.05 + p * 0.1})`;
      ctx.lineWidth = 0.8 + p * 1.2;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 26) {
        const yy = y + Math.sin((x + drift * 6) * 0.012 + i * 0.5) * (1 + p * 2.2);
        if (x === -20) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The kelong: a plank deck across the bottom of the frame, wet at the near edge. */
  drawDeck(ctx) {
    const deckY = 560;
    ctx.save();
    ctx.fillStyle = '#20180f';
    ctx.beginPath();
    ctx.moveTo(-10, H + 10);
    ctx.lineTo(-10, deckY + 16);
    ctx.quadraticCurveTo(W * 0.5, deckY - 22, W + 10, deckY + 10);
    ctx.lineTo(W + 10, H + 10);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 9; i++) {
      const y = deckY + 8 + i * 18;
      ctx.strokeStyle = `rgba(120,94,62,${0.16 - i * 0.012})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + 12);
      ctx.quadraticCurveTo(W * 0.5, y - 12, W, y + 6);
      ctx.stroke();
    }

    // the gunwale and two posts
    ctx.fillStyle = '#2f2416';
    ctx.fillRect(0, deckY - 4, W, 8);
    for (const px of [96, 1064]) {
      ctx.fillStyle = '#3a2c1a';
      ctx.fillRect(px, deckY - 96, 16, 96);
      ctx.fillStyle = 'rgba(255,232,196,0.08)';
      ctx.fillRect(px, deckY - 96, 4, 96);
    }

    // a tin pail and a coil of line, the day's small furniture
    ctx.fillStyle = '#3f4a4c';
    ctx.beginPath();
    ctx.ellipse(1188, deckY + 94, 34, 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(1154, deckY + 62, 68, 32);
    ctx.strokeStyle = 'rgba(200,220,225,0.25)';
    ctx.beginPath();
    ctx.ellipse(1188, deckY + 62, 34, 12, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

/** The rod, drawn from the butt at the deck to the tip that holds the line. */
export function drawRod(ctx, ox, oy, tipX, tipY, bend, tackle, flash = 0) {
  const midX = ox + (tipX - ox) * 0.55 + bend * 34;
  const midY = oy + (tipY - oy) * 0.5 + bend * 52;
  ctx.save();
  ctx.lineCap = 'round';
  const shaft = ctx.createLinearGradient(ox, oy, tipX, tipY);
  shaft.addColorStop(0, '#2a2114');
  shaft.addColorStop(0.5, tackle?.rodDef?.id === 'carbon' ? '#4a5560' : '#6a4f2e');
  shaft.addColorStop(1, '#c9a86a');
  ctx.strokeStyle = shaft;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();

  // guides
  ctx.strokeStyle = 'rgba(240,226,196,0.6)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const gx = (1 - t) * (1 - t) * ox + 2 * (1 - t) * t * midX + t * t * tipX;
    const gy = (1 - t) * (1 - t) * oy + 2 * (1 - t) * t * midY + t * t * tipY;
    ctx.beginPath();
    ctx.arc(gx, gy - 4, 2.6, 0, TAU);
    ctx.stroke();
  }

  // the reel
  ctx.fillStyle = '#1d1a15';
  ctx.beginPath();
  ctx.arc(ox + 34, oy - 44, 15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = flash > 0.1 ? 'rgba(255,214,140,0.9)' : 'rgba(210,196,166,0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox + 34, oy - 44, 15, 0, TAU);
  ctx.stroke();
  ctx.restore();
  return { tipX, tipY };
}

/** The line: a slack curve while waiting, a straight strained line in a fight. */
export function drawLine(ctx, tipX, tipY, fx, fy, slack = 0.25, strain = 0) {
  ctx.save();
  const sag = slack * 60 * (1 - strain);
  ctx.strokeStyle = `rgba(255,255,255,${0.32 + strain * 0.4})`;
  ctx.lineWidth = 1 + strain * 1.4;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + fx) / 2, Math.max(tipY, fy) + sag, fx, fy);
  ctx.stroke();
  ctx.restore();
}

/** The float: a quill that bobs, taps on a nibble and goes under on a take. */
export function drawFloat(ctx, x, y, dip, biteT, time) {
  const under = biteT > 0 ? Math.min(1, biteT * 2.2) : 0;
  const bob = Math.sin(time * 3.2) * 1.8 + dip;
  const py = y + bob + under * 12;
  ctx.save();
  ctx.globalAlpha = 1 - under * 0.55;
  ctx.strokeStyle = 'rgba(246,238,214,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, py - 16);
  ctx.lineTo(x, py);
  ctx.stroke();
  ctx.fillStyle = under > 0.4 ? '#e26a52' : '#d8553c';
  ctx.beginPath();
  ctx.arc(x, py - 4, 4.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, py + 2, 10, 3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A fish seen under the water: a soft body, a tail, and the flash that drew the strike. */
export function drawFishShadow(ctx, x, y, species, kg, t, hooked) {
  const size = 18 + Math.min(1.2, kg / 8) * 40;
  const swim = hooked ? Math.sin(t * 9) * 10 : Math.sin(t * 1.7) * 6;
  const flip = hooked ? Math.sin(t * 6) * 0.18 : Math.sin(t * 1.1) * 0.06;
  const long = species?.shape === 'long';
  const small = species?.shape === 'small';
  const bodyW = size * (long ? 1.35 : small ? 0.75 : 0.95);
  const bodyH = size * (long ? 0.32 : small ? 0.36 : 0.62);

  ctx.save();
  ctx.translate(x + swim, y + 16);
  ctx.rotate(flip);
  ctx.globalAlpha = hooked ? 0.95 : 0.4;

  // body, lit from above and darker at the belly
  const body = ctx.createLinearGradient(0, -bodyH, 0, bodyH);
  body.addColorStop(0, species?.colour ?? '#9fc4d2');
  body.addColorStop(1, 'rgba(12,32,44,0.9)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyW, bodyH, 0, 0, TAU);
  ctx.fill();

  // tail
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.92, 0);
  ctx.lineTo(-bodyW * 1.42, -bodyH * 0.9);
  ctx.quadraticCurveTo(-bodyW * 1.15, 0, -bodyW * 1.42, bodyH * 0.9);
  ctx.closePath();
  ctx.fill();

  // dorsal and pectoral fins
  ctx.fillStyle = 'rgba(16,44,58,0.75)';
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.3, -bodyH * 0.86);
  ctx.quadraticCurveTo(0, -bodyH * 1.75, bodyW * 0.5, -bodyH * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bodyW * 0.1, 0);
  ctx.quadraticCurveTo(-bodyW * 0.2, bodyH * 0.9, bodyW * 0.4, bodyH * 0.55);
  ctx.closePath();
  ctx.fill();

  // eye and the lateral line
  ctx.fillStyle = 'rgba(10,18,22,0.9)';
  ctx.beginPath();
  ctx.arc(bodyW * 0.62, -bodyH * 0.16, Math.max(1.6, size * 0.07), 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bodyW * 0.55, bodyH * 0.12);
  ctx.quadraticCurveTo(0, bodyH * 0.02, -bodyW * 0.7, bodyH * 0.2);
  ctx.stroke();

  if (hooked) {
    // the flash and the splash of a fish that would rather be elsewhere
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(230,246,255,0.7)';
    for (let i = 0; i < 6; i++) {
      const a = t * 3 + i * 1.3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * bodyW * 1.15, -Math.abs(Math.sin(a)) * bodyH * 2.4, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = 'rgba(220,244,255,0.8)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const r = bodyW * (1.25 + i * 0.28) + Math.sin(t * 4 + i) * 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export { TAU, mix };
