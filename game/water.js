// water.js — the sea, the sky and the light over them.
//
// Owns everything you look past the gunwale: the dawn-to-dusk sky gradient, the sun's
// height and colour, clouds, the far headland, the swell bands, the glitter path and the
// boat's own reflection. Also owns the drift field the float rides, so the sea the float
// sits on and the sea you see are the same water. Nothing here scores anything.

const TAU = Math.PI * 2;

/** Hours 5..19 map to a sky palette; the day is read from this, never from a clock. */
const SKY_KEYS = [
  { h: 5.0, top: [11, 20, 40], mid: [42, 46, 74], low: [96, 74, 84], sun: [150, 96, 92], sunA: 0.35 },
  { h: 6.2, top: [24, 46, 78], mid: [116, 104, 118], low: [232, 156, 108], sun: [255, 186, 118], sunA: 0.75 },
  { h: 8.0, top: [46, 96, 140], mid: [126, 164, 182], low: [226, 206, 176], sun: [255, 238, 200], sunA: 0.5 },
  { h: 11.5, top: [38, 112, 168], mid: [104, 170, 202], low: [196, 222, 232], sun: [255, 252, 236], sunA: 0.4 },
  { h: 15.0, top: [42, 104, 152], mid: [126, 168, 190], low: [220, 214, 190], sun: [255, 244, 210], sunA: 0.45 },
  { h: 17.2, top: [26, 62, 104], mid: [148, 122, 120], low: [244, 168, 108], sun: [255, 174, 104], sunA: 0.8 },
  { h: 18.4, top: [14, 26, 52], mid: [66, 58, 92], low: [178, 96, 88], sun: [206, 118, 90], sunA: 0.55 },
  { h: 19.0, top: [8, 12, 26], mid: [28, 30, 52], low: [68, 52, 66], sun: [110, 74, 84], sunA: 0.3 },
];

const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const rgb = (c, alpha = 1) =>
  alpha >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;

/** Sky state at an hour of the day, interpolated between the palette's keys. */
export function skyAt(hour) {
  const h = Math.max(SKY_KEYS[0].h, Math.min(SKY_KEYS[SKY_KEYS.length - 1].h, hour));
  let i = 0;
  while (i < SKY_KEYS.length - 2 && h > SKY_KEYS[i + 1].h) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const t = Math.max(0, Math.min(1, (h - a.h) / (b.h - a.h)));
  return {
    top: mix3(a.top, b.top, t),
    mid: mix3(a.mid, b.mid, t),
    low: mix3(a.low, b.low, t),
    sun: mix3(a.sun, b.sun, t),
    sunAlpha: mix(a.sunA, b.sunA, t),
    dusk: h < 6.4 || h > 17.0,
    night: h < 5.6 || h > 18.6,
  };
}

/** Horizon and waterline in canvas pixels. The horizon sits high: this is a low boat. */
export const HORIZON_Y = 296;
export const WATERLINE_Y = 372;

/** The three fishing spots. `reach` is how far a cast can travel from the gunwale. */
export const SPOTS = [
  {
    id: 'kelong',
    name: 'Kelong Biru',
    tag: 'the old stilt-platform, deep and quiet',
    skyBias: 0.0,
    swell: 1.0,
    band: [[18, 58, 82], [12, 44, 66]],
    headland: 0.55,
    glitter: 0.5,
    drift: 0.55,
    reach: [210, 690],
    bottom: 470,
    casts: 8,
  },
  {
    id: 'batu',
    name: 'Batu Layar',
    tag: 'rocks and reef, quick water, quick fish',
    skyBias: 0.06,
    swell: 1.7,
    band: [[16, 52, 74], [10, 36, 56]],
    headland: 0.85,
    glitter: 0.35,
    drift: 1.25,
    reach: [150, 560],
    bottom: 380,
    casts: 7,
  },
  {
    id: 'teluk',
    name: 'Teluk Pandan',
    tag: 'the shallow bay where the big ones feed at dusk',
    skyBias: -0.04,
    swell: 0.7,
    band: [[24, 70, 88], [16, 52, 70]],
    headland: 0.35,
    glitter: 0.75,
    drift: 0.35,
    reach: [240, 760],
    bottom: 520,
    casts: 6,
  },
];

/** Deterministic 1D value noise, enough for swell, clouds and shimmer. */
function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const a = h(i), b = h(i + 1);
  const t = f * f * (3 - 2 * f);
  return a + (b - a) * t;
}

export class Water {
  constructor(seed = 1) {
    this.seed = seed;
    this.t = 0;
    this.spot = SPOTS[0];
    this.hour = 6.5;
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      this.clouds.push({
        x: (i * 197.3 + seed * 53) % 1500 - 110,
        y: 40 + ((i * 71.7 + seed * 31) % 150),
        w: 90 + ((i * 53.1) % 130),
        h: 14 + ((i * 17.3) % 16),
        v: 2.6 + ((i * 7.1) % 30) / 10,
        a: 0.14 + ((i * 13.7) % 20) / 100,
      });
    }
    this.birds = [];
    for (let i = 0; i < 4; i++) {
      this.birds.push({ x: 300 + i * 233, y: 120 + ((i * 47) % 90), v: 8 + i * 2.5, p: i * 1.7 });
    }
  }

  setSpot(spot) {
    this.spot = spot;
  }

  /** Advance the sea. `dt` seconds; the sea never pauses, not even while shopping. */
  update(dt) {
    this.t += dt;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > 1400) c.x = -160;
    }
    for (const b of this.birds) {
      b.x += b.v * dt;
      if (b.x > 1380) b.x = -40;
    }
  }

  /** Height of the swell at canvas x (px), used by the float so it rides the drawn water. */
  swellAt(x, depth = 1) {
    const s = this.spot.swell;
    const t = this.t;
    return (
      Math.sin(x * 0.013 + t * 1.15) * 2.6 * s * depth +
      Math.sin(x * 0.031 - t * 0.73 + 1.7) * 1.4 * s * depth +
      Math.sin(x * 0.004 + t * 0.41) * 3.2 * s * depth
    );
  }

  /** Sideways push of the current at x, px per second: the float drifts with it. */
  driftAt(x) {
    return (noise1(x * 0.004 + this.t * 0.06 + this.seed * 3.1) - 0.5) * 26 * this.spot.drift;
  }

  /** Where the sunlight lands on the water, for the glitter path and the fish's highlights. */
  sunX() {
    return 640 + Math.sin((this.hour - 12) * 0.42) * 470;
  }

  sunY() {
    const k = Math.max(0, Math.min(1, (this.hour - 5) / 14));
    return 470 - Math.sin(k * Math.PI) * 430;
  }

  draw(ctx) {
    const sky = skyAt(this.hour);
    this.drawSky(ctx, sky);
    this.drawHeadland(ctx, sky);
    this.drawWater(ctx, sky);
    this.drawBoat(ctx, sky);
  }

  drawSky(ctx, sky) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 30);
    g.addColorStop(0, rgb(sky.top));
    g.addColorStop(0.62, rgb(sky.mid));
    g.addColorStop(1, rgb(sky.low));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, HORIZON_Y + 34);

    // Sun and its halo.
    const sx = this.sunX();
    const sy = this.sunY();
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 220);
    halo.addColorStop(0, rgb(sky.sun, 0.9 * sky.sunAlpha + 0.1));
    halo.addColorStop(0.25, rgb(sky.sun, 0.28 * sky.sunAlpha));
    halo.addColorStop(1, rgb(sky.sun, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 230, sy - 230, 460, 460);
    ctx.fillStyle = rgb(sky.sun, 0.85);
    ctx.beginPath();
    ctx.arc(sx, sy, sky.dusk ? 26 : 19, 0, TAU);
    ctx.fill();

    // Clouds: flat bars of warm light, the way a tropical sky goes.
    for (const c of this.clouds) {
      const tint = sky.dusk ? 255 : 236;
      ctx.fillStyle = `rgba(${tint},${sky.dusk ? 186 : 232},${sky.dusk ? 150 : 240},${c.a})`;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.42, 0, 0, TAU);
      ctx.ellipse(c.x + c.w * 0.22, c.y - c.h * 0.2, c.w * 0.33, c.h * 0.5, 0, 0, TAU);
      ctx.ellipse(c.x - c.w * 0.25, c.y + c.h * 0.08, c.w * 0.28, c.h * 0.34, 0, 0, TAU);
      ctx.fill();
    }

    for (const b of this.birds) {
      const flap = Math.sin(this.t * 6 + b.p) * 3.6;
      ctx.strokeStyle = rgb(sky.top, 0.5);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(b.x - 6, b.y + flap);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + 6, b.y + flap);
      ctx.stroke();
    }
  }

  drawHeadland(ctx, sky) {
    const k = this.spot.headland;
    const base = HORIZON_Y + 2;
    // Far ridge, pale with haze.
    ctx.fillStyle = rgb(mix3(sky.mid, [60, 78, 92], 0.55), 0.55);
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= 1280; x += 20) {
      const y =
        base -
        (18 + 30 * noise1(x * 0.006 + this.seed * 0.7) + 16 * Math.sin(x * 0.004)) * k;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(1280, base);
    ctx.closePath();
    ctx.fill();

    // Near ridge with a stilt-platform silhouette on the first spot.
    ctx.fillStyle = rgb(mix3(sky.low, [22, 34, 42], 0.78), 0.9);
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= 1280; x += 16) {
      const y = base - (6 + 14 * noise1(x * 0.011 + 9.3) + 8 * Math.sin(x * 0.009 + 2)) * k;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(1280, base);
    ctx.closePath();
    ctx.fill();

    if (this.spot.id === 'kelong') {
      const px = 232;
      ctx.fillStyle = rgb(mix3(sky.low, [16, 24, 30], 0.9), 0.95);
      ctx.fillRect(px, base - 46, 132, 12);
      ctx.fillRect(px + 10, base - 60, 56, 16);
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 8 + i * 28, base - 34, 4, 34);
      // a lamp on the platform, lit at dusk
      if (sky.dusk || sky.night) {
        const lx = px + 96, ly = base - 66;
        const gl = ctx.createRadialGradient(lx, ly, 1, lx, ly, 46);
        gl.addColorStop(0, 'rgba(255,214,148,0.75)');
        gl.addColorStop(1, 'rgba(255,214,148,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(lx - 48, ly - 48, 96, 96);
        ctx.fillStyle = 'rgba(255,236,190,0.95)';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.2, 0, TAU);
        ctx.fill();
      }
    }
    if (this.spot.id === 'batu') {
      // A low reef of black rocks breaking water at the horizon.
      ctx.fillStyle = rgb(mix3(sky.low, [14, 20, 26], 0.86), 0.92);
      ctx.beginPath();
      ctx.moveTo(880, base);
      ctx.lineTo(904, base - 20);
      ctx.lineTo(930, base - 8);
      ctx.lineTo(958, base - 30);
      ctx.lineTo(986, base - 10);
      ctx.lineTo(1014, base - 24);
      ctx.lineTo(1048, base);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawWater(ctx, sky) {
    const s = this.spot;
    const g = ctx.createLinearGradient(0, HORIZON_Y, 0, 720);
    g.addColorStop(0, rgb(mix3(sky.low, s.band[0], 0.55)));
    g.addColorStop(0.22, rgb(s.band[0]));
    g.addColorStop(0.72, rgb(s.band[1]));
    g.addColorStop(1, rgb(mix3(s.band[1], [6, 18, 26], 0.55)));
    ctx.fillStyle = g;
    ctx.fillRect(0, HORIZON_Y, 1280, 720 - HORIZON_Y);

    // A warm sliver of sky reflected at the horizon line.
    const refl = ctx.createLinearGradient(0, HORIZON_Y, 0, HORIZON_Y + 90);
    refl.addColorStop(0, rgb(sky.low, 0.5));
    refl.addColorStop(1, rgb(sky.low, 0));
    ctx.fillStyle = refl;
    ctx.fillRect(0, HORIZON_Y, 1280, 90);

    // Swell bands: long horizontal strokes that get thicker toward the boat.
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const y = HORIZON_Y + 8 + Math.pow(i / 26, 1.7) * (720 - HORIZON_Y);
      const alpha = 0.05 + (i / 26) * 0.13;
      ctx.strokeStyle = `rgba(${s.band[0][0] + 60},${s.band[0][1] + 70},${s.band[0][2] + 66},${alpha})`;
      ctx.lineWidth = 1 + (i / 26) * 2.4;
      ctx.beginPath();
      for (let x = -20; x <= 1300; x += 26) {
        const yy =
          y +
          Math.sin(x * 0.01 + this.t * (0.7 + i * 0.01) + i) * (1.2 + i * 0.16 * s.swell) +
          Math.sin(x * 0.026 - this.t * 0.5) * 0.9;
        if (x === -20) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    // The sun's glitter path, drawn as broken dashes down the water.
    const sx = this.sunX();
    const gl = 0.5 + Math.sin(this.t * 0.6) * 0.06;
    for (let i = 0; i < 46; i++) {
      const p = i / 46;
      const y = HORIZON_Y + 6 + Math.pow(p, 1.5) * (720 - HORIZON_Y) * 0.95;
      const spread = 12 + p * 150;
      const jitter = Math.sin(i * 12.9 + this.t * 1.3) * spread * 0.45;
      const x = sx + jitter;
      const w = 4 + p * 26;
      const a = (1 - p * 0.75) * gl * s.glitter * sky.sunAlpha;
      ctx.strokeStyle = rgb(sky.sun, Math.min(0.72, a));
      ctx.lineWidth = 1.4 + p * 3.4;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }

    // Haze where water meets air, so the horizon never reads as a hard line.
    const haze = ctx.createLinearGradient(0, HORIZON_Y - 14, 0, HORIZON_Y + 26);
    haze.addColorStop(0, rgb(sky.low, 0));
    haze.addColorStop(0.45, rgb(sky.low, 0.34));
    haze.addColorStop(1, rgb(sky.low, 0));
    ctx.fillStyle = haze;
    ctx.fillRect(0, HORIZON_Y - 14, 1280, 40);
  }

  /** The dory you fish from: gunwale across the bottom of the frame, oars, a bucket. */
  drawBoat(ctx, sky) {
    const y = 662;
    // Reflection of the hull.
    ctx.fillStyle = rgb(mix3(sky.low, [10, 22, 28], 0.6), 0.35);
    ctx.beginPath();
    ctx.ellipse(640, y + 46, 480, 24, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#20160f';
    ctx.beginPath();
    ctx.moveTo(96, 720);
    ctx.lineTo(150, y);
    ctx.lineTo(1130, y);
    ctx.lineTo(1184, 720);
    ctx.closePath();
    ctx.fill();

    // Planking.
    ctx.strokeStyle = 'rgba(120,86,54,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const yy = y + 10 + i * 11;
      ctx.beginPath();
      ctx.moveTo(120 + i * 5, yy);
      ctx.lineTo(1160 - i * 5, yy);
      ctx.stroke();
    }

    // Gunwale highlight, warm with the sky.
    const rim = ctx.createLinearGradient(0, y - 4, 0, y + 8);
    rim.addColorStop(0, rgb(sky.low, 0.8));
    rim.addColorStop(1, 'rgba(60,38,24,0)');
    ctx.fillStyle = rim;
    ctx.fillRect(148, y - 4, 984, 10);

    // An oar laid across the thwart, and a bait bucket.
    ctx.strokeStyle = '#8a6134';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(196, y + 32);
    ctx.lineTo(420, y + 6);
    ctx.stroke();
    ctx.fillStyle = '#5d4429';
    ctx.beginPath();
    ctx.ellipse(208, y + 36, 22, 7, -0.24, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#3e4a4c';
    ctx.beginPath();
    ctx.moveTo(1010, y + 44);
    ctx.lineTo(1022, y + 8);
    ctx.lineTo(1082, y + 8);
    ctx.lineTo(1096, y + 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b3436';
    ctx.beginPath();
    ctx.ellipse(1053, y + 8, 30, 7, 0, 0, TAU);
    ctx.fill();

    // Wet sheen on the near gunwale.
    ctx.fillStyle = 'rgba(214,240,246,0.07)';
    ctx.fillRect(152, y + 8, 976, 3);
  }
}
