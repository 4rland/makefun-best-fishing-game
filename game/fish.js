// fish.js — who lives in this water, and how each one looks and pulls.
//
// The species table is the game's bestiary: which spot it shoals in, the hours it feeds,
// how long it holds the hook before it spits it out, how hard it fights, what it weighs and
// what the kelong pays for it. Also draws every fish: the shadow under the float, the hooked
// fish on the line, and the catch held up at the gunwale. No game state lives here.

const TAU = Math.PI * 2;

/**
 * biteWindow: seconds between the float going under and the fish spitting the hook.
 * strength: how hard it pulls (the fight's pull force). price: coins per kilogram.
 * depth: 0 = near the boat, 1 = far out — a cast has to be near the fish's depth to draw it.
 */
export const SPECIES = [
  {
    id: 'lentera',
    name: 'Lentera Kecil',
    shape: 'small',
    spots: ['kelong', 'teluk', 'batu'],
    hours: [5.5, 19],
    kg: [0.12, 0.5],
    price: 14,
    biteWindow: 1.15,
    strength: 0.35,
    depth: [0.0, 0.8],
    nibbles: [1, 2],
    rarity: 1.0,
    body: '#c9d8dc',
    belly: '#eef6f6',
    fin: '#8fa6ac',
    stripe: 'rgba(120,150,158,0.45)',
  },
  {
    id: 'serindit',
    name: 'Serindit Perak',
    shape: 'slim',
    spots: ['kelong', 'batu', 'teluk'],
    hours: [6, 17.5],
    kg: [0.4, 1.6],
    price: 22,
    biteWindow: 0.82,
    strength: 0.6,
    depth: [0.15, 0.85],
    nibbles: [2, 3],
    rarity: 1.0,
    body: '#a8c6cf',
    belly: '#e4f0f0',
    fin: '#628a96',
    stripe: 'rgba(60,96,108,0.5)',
  },
  {
    id: 'buntal',
    name: 'Buntal Bulan',
    shape: 'round',
    spots: ['teluk', 'kelong'],
    hours: [7, 19],
    kg: [0.3, 1.1],
    price: 18,
    biteWindow: 0.62,
    strength: 0.45,
    depth: [0.0, 0.5],
    nibbles: [3, 5],
    rarity: 0.8,
    body: '#d8c890',
    belly: '#f6ecc4',
    fin: '#a89860',
    stripe: 'rgba(120,96,40,0.45)',
    note: 'spits the hook fast',
  },
  {
    id: 'kerapu',
    name: 'Kerapu Sabit',
    shape: 'heavy',
    spots: ['batu', 'kelong'],
    hours: [6, 16],
    kg: [1.2, 4.4],
    price: 34,
    biteWindow: 0.95,
    strength: 1.0,
    depth: [0.25, 1.0],
    nibbles: [1, 3],
    rarity: 0.75,
    body: '#8f6f52',
    belly: '#c9a97e',
    fin: '#6b4f38',
    stripe: 'rgba(60,38,24,0.5)',
  },
  {
    id: 'duri',
    name: 'Duri Tujuh',
    shape: 'spiny',
    spots: ['batu'],
    hours: [5.5, 11],
    kg: [0.8, 2.6],
    price: 26,
    biteWindow: 0.55,
    strength: 0.9,
    depth: [0.1, 0.7],
    nibbles: [2, 4],
    rarity: 0.7,
    body: '#7f9a86',
    belly: '#d3e0cc',
    fin: '#4f6b58',
    stripe: 'rgba(40,70,50,0.55)',
    note: 'frays a light line',
  },
  {
    id: 'pari',
    name: 'Pari Kelabu',
    shape: 'flat',
    spots: ['teluk', 'batu'],
    hours: [8, 18],
    kg: [2.5, 7.5],
    price: 20,
    biteWindow: 1.25,
    strength: 1.35,
    depth: [0.45, 1.0],
    nibbles: [1, 2],
    rarity: 0.55,
    body: '#6d7376',
    belly: '#c6cbcc',
    fin: '#4b5154',
    stripe: 'rgba(30,36,38,0.4)',
    note: 'sits on the bottom and pulls like an anchor',
  },
  {
    id: 'mahkota',
    name: 'Mahkota Teluk',
    shape: 'heavy',
    spots: ['teluk'],
    hours: [16, 19],
    kg: [4.5, 12.0],
    price: 62,
    biteWindow: 0.72,
    strength: 1.6,
    depth: [0.55, 1.0],
    nibbles: [1, 1],
    rarity: 0.22,
    body: '#b8693c',
    belly: '#efc07a',
    fin: '#7d3d22',
    stripe: 'rgba(96,40,18,0.55)',
    note: 'feeds only as the light goes',
  },
  {
    id: 'kuning',
    name: 'Sirip Kuning',
    shape: 'slim',
    spots: ['kelong', 'teluk'],
    hours: [11, 16],
    kg: [0.6, 2.2],
    price: 30,
    biteWindow: 0.9,
    strength: 0.75,
    depth: [0.3, 0.9],
    nibbles: [2, 3],
    rarity: 0.6,
    body: '#d8b64c',
    belly: '#f6e6a8',
    fin: '#b08c28',
    stripe: 'rgba(150,110,20,0.45)',
  },
  {
    id: 'biru',
    name: 'Tenggiri Biru',
    shape: 'slim',
    spots: ['batu'],
    hours: [6, 9.5],
    kg: [1.0, 3.8],
    price: 40,
    biteWindow: 0.68,
    strength: 1.15,
    depth: [0.35, 1.0],
    nibbles: [1, 2],
    rarity: 0.5,
    body: '#4c7891',
    belly: '#cfe2ea',
    fin: '#2f5468',
    stripe: 'rgba(20,44,58,0.5)',
  },
];

export const SPECIES_BY_ID = new Map(SPECIES.map((s) => [s.id, s]));

/** Does this species feed at this spot and hour? */
export function isActive(species, spotId, hour) {
  if (!species.spots.includes(spotId)) return false;
  return hour >= species.hours[0] && hour <= species.hours[1];
}

/** The fish a cast can draw: only what feeds here and now, and only what sits at this depth. */
export function candidates(spotId, hour, depth) {
  return SPECIES.filter((s) => {
    if (!isActive(s, spotId, hour)) return false;
    return depth >= s.depth[0] - 0.12 && depth <= s.depth[1] + 0.12;
  });
}

/**
 * Weighted pick. Gear's lure raises the odds of the rarer fish (`lureRarity`) and the gear's
 * hook steadies the odds of a nibble turning into a bite (handled in bite.js).
 */
export function pickSpecies(spotId, hour, depth, rng, lureRarity = 1) {
  const pool = candidates(spotId, hour, depth);
  if (pool.length === 0) return SPECIES[0];
  const weights = pool.map((s) => Math.pow(s.rarity, 1 / Math.max(0.4, lureRarity)));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** A fish of a species: its weight, its fight, and how it looks on the way in. */
export class Fish {
  constructor(species, rng, scale = 1) {
    this.species = species;
    const t = rng();
    this.kg = +(species.kg[0] + (species.kg[1] - species.kg[0]) * Math.pow(t, 1.7)).toFixed(2);
    this.value = Math.max(1, Math.round(this.kg * species.price));
    this.strength = species.strength * (0.85 + (this.kg / species.kg[1]) * 0.5);
    this.biteWindow = species.biteWindow;
    this.phase = rng() * TAU;
    this.dir = rng() < 0.5 ? -1 : 1;
    this.pull = 0;
    this.t = 0;
    this.scale = scale;
  }

  /** The fight's pull, 0..~1.6: surges timed with the body's beat, stronger when fresh. */
  update(dt, stamina = 1) {
    this.t += dt;
    this.pull =
      (0.45 + Math.sin(this.t * (1.6 + this.strength) + this.phase) * 0.45) * stamina * this.strength;
    return this.pull;
  }

  get label() {
    return `${this.species.name} · ${this.kg.toFixed(2)} kg`;
  }

  /** A dark shape under the surface, the way a fish reads from above. */
  drawShadow(ctx, x, y, alpha = 0.34) {
    const s = this.species;
    const len = 26 + this.kgLength();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#04141c';
    ctx.translate(x, y + 26);
    ctx.scale(1, 0.42);
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.5, 7, 0, 0, TAU);
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(-len * 0.5 - 11, -6);
    ctx.lineTo(-len * 0.5 - 9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  kgLength() {
    return Math.pow(this.kg, 0.45) * 34;
  }

  /** The fish as drawn in the frame: hooked on the line, or held up for the catch card. */
  draw(ctx, x, y, opts = {}) {
    const s = this.species;
    const scale = opts.scale ?? 1;
    const len = this.kgLength() * scale;
    const hh = len * (s.shape === 'round' ? 0.62 : s.shape === 'heavy' ? 0.46 : s.shape === 'flat' ? 0.42 : 0.3);
    const tilt = opts.tilt ?? 0;
    const dir = opts.dir ?? this.dir;
    const wig = Math.sin((opts.t ?? this.t) * 9) * (opts.wiggle ?? 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(dir, 1);
    const ang = wig * 0.16;

    // Tail
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.46, 0);
    ctx.lineTo(-len * 0.46 - len * 0.24, -hh * 0.95 + wig * 3);
    ctx.lineTo(-len * 0.46 - len * 0.13, 0 + wig * 1.5);
    ctx.lineTo(-len * 0.46 - len * 0.24, hh * 0.95 + wig * 3);
    ctx.closePath();
    ctx.fill();

    // Body
    const bodyGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    bodyGrad.addColorStop(0, s.body);
    bodyGrad.addColorStop(0.62, s.body);
    bodyGrad.addColorStop(1, s.belly);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    if (s.shape === 'flat') {
      // a ray: a wide diamond with a whip tail
      ctx.moveTo(len * 0.5, 0);
      ctx.quadraticCurveTo(len * 0.1, -hh * 1.5, -len * 0.16, -hh * 0.2);
      ctx.quadraticCurveTo(-len * 0.1, hh * 1.5, len * 0.5, 0);
    } else {
      ctx.ellipse(0, 0, len * 0.5, hh, ang, 0, TAU);
    }
    ctx.fill();

    // Dorsal + pectoral fins
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.06, -hh * 0.86);
    if (s.shape === 'spiny') {
      for (let i = 0; i < 5; i++) {
        ctx.lineTo(-len * 0.06 + i * len * 0.1, -hh * 1.65);
        ctx.lineTo(-len * 0.02 + i * len * 0.1, -hh * 0.86);
      }
    } else {
      ctx.quadraticCurveTo(len * 0.02, -hh * 1.55, len * 0.2, -hh * 0.7);
    }
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-len * 0.02, hh * 0.5);
    ctx.quadraticCurveTo(len * 0.06, hh * 1.25, len * 0.16, hh * 0.45);
    ctx.closePath();
    ctx.fill();

    // Flank stripe, gill line and eye: what makes a shape read as a species.
    ctx.strokeStyle = s.stripe;
    ctx.lineWidth = Math.max(1, len * 0.02);
    ctx.beginPath();
    ctx.moveTo(-len * 0.34, -hh * 0.1);
    ctx.quadraticCurveTo(0, -hh * 0.34, len * 0.36, -hh * 0.08);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(len * 0.24, -hh * 0.14, hh * 0.42, -1.1, 1.5);
    ctx.stroke();

    ctx.fillStyle = '#101820';
    ctx.beginPath();
    ctx.arc(len * 0.36, -hh * 0.2, Math.max(1.5, hh * 0.14), 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(len * 0.375, -hh * 0.24, Math.max(0.7, hh * 0.05), 0, TAU);
    ctx.fill();

    // Wet sheen along the back.
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, len * 0.026);
    ctx.beginPath();
    ctx.moveTo(-len * 0.3, -hh * 0.62);
    ctx.quadraticCurveTo(0, -hh * 0.92, len * 0.3, -hh * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}
