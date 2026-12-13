// rod.js — the rod, the reel, the line and the cast.
//
// Owns the tackle: rods (reach, how hard they pull a fish in, how much strain the line
// takes, what they cost), lures (which fish they tempt, how deep they sit) and hooks (how
// forgiving the strike is). Also owns the cast itself — the charge meter, the arc through
// the air, the splash — the line's draw, and the reel tension used to fight a fish. It
// reports tension as a number; bite.js and main.js decide what tension means.

const TAU = Math.PI * 2;

/** Rods: reach widens the water you can put a float into; strain is the line's breaking load. */
export const RODS = [
  {
    id: 'buluh',
    name: 'Buluh Tua',
    tag: 'old bamboo, 4.2 m — short reach, soft spring',
    reach: [0.85, 1.0],
    reel: 0.9,
    strain: 1.6,
    price: 0,
    color: '#8a6a3c',
    tip: 0.9,
  },
  {
    id: 'genting',
    name: 'Genting Karbon',
    tag: 'carbon two-piece, 6 m — stands off the kelong legs',
    reach: [1.0, 1.12],
    reel: 1.15,
    strain: 2.0,
    price: 90,
    color: '#2f4d5a',
    tip: 1.0,
  },
  {
    id: 'laut',
    name: 'Pengail Laut',
    tag: 'long surf rod, 9 m — reaches the far current',
    reach: [1.12, 1.3],
    reel: 1.35,
    strain: 2.5,
    price: 240,
    color: '#5a3c6a',
    tip: 1.1,
  },
];

/** Lures: rarity lifts the odds of the scarce fish, depth shifts where the float sits. */
export const LURES = [
  {
    id: 'cacing',
    name: 'Cacing Pasir',
    tag: 'sandworm — anything that swims will look',
    rarity: 1.0,
    depthBias: 0.0,
    price: 0,
    color: '#b8705a',
  },
  {
    id: 'udang',
    name: 'Udang Hidup',
    tag: 'live prawn — the shy ones come out',
    rarity: 1.5,
    depthBias: 0.1,
    price: 60,
    color: '#d98a5e',
  },
  {
    id: 'kilau',
    name: 'Kilau Tembaga',
    tag: 'copper spoon — flashes deep, wakes the big ones',
    rarity: 2.3,
    depthBias: 0.28,
    price: 150,
    color: '#c9944a',
  },
];

/** Hooks: a wider strike window, so the read is fairer on a slow rod. */
export const HOOKS = [
  { id: 'besi', name: 'Mata Besi', window: 0.0, price: 0, color: '#9aa4a8' },
  { id: 'tajam', name: 'Mata Tajam', window: 0.16, price: 70, color: '#d8dde0' },
];

export const ROD_BY_ID = new Map(RODS.map((r) => [r.id, r]));
export const LURE_BY_ID = new Map(LURES.map((l) => [l.id, l]));
export const HOOK_BY_ID = new Map(HOOKS.map((h) => [h.id, h]));

/** The tackle the angler carries: which rod, lure and hook, and the coins in the tin. */
export class Tackle {
  constructor() {
    this.rod = 'buluh';
    this.lure = 'cacing';
    this.hook = 'besi';
    this.coins = 0;
    this.owned = { rods: new Set(['buluh']), lures: new Set(['cacing']), hooks: new Set(['besi']) };
  }

  get rodDef() {
    return ROD_BY_ID.get(this.rod);
  }

  get lureDef() {
    return LURE_BY_ID.get(this.lure);
  }

  get hookDef() {
    return HOOK_BY_ID.get(this.hook);
  }

  buy(kind, id) {
    const table = kind === 'rod' ? RODS : kind === 'lure' ? LURES : HOOKS;
    const def = table.find((d) => d.id === id);
    if (!def) return { ok: false, why: 'no such gear' };
    const bag = kind === 'rod' ? this.owned.rods : kind === 'lure' ? this.owned.lures : this.owned.hooks;
    if (bag.has(id)) {
      this.equip(kind, id);
      return { ok: true, why: 'equipped' };
    }
    if (this.coins < def.price) return { ok: false, why: `needs ${def.price - this.coins} more` };
    this.coins -= def.price;
    bag.add(id);
    this.equip(kind, id);
    return { ok: true, why: `bought ${def.name}` };
  }

  equip(kind, id) {
    if (kind === 'rod') this.rod = id;
    else if (kind === 'lure') this.lure = id;
    else this.hook = id;
  }

  get strain() {
    return this.rodDef.strain;
  }

  get reelSpeed() {
    return this.rodDef.reel;
  }

  get strikeWindow() {
    return this.hookDef.window;
  }

  get rarity() {
    return this.lureDef.rarity;
  }

  toJSON() {
    return {
      rod: this.rod,
      lure: this.lure,
      hook: this.hook,
      coins: this.coins,
      owned: {
        rods: [...this.owned.rods],
        lures: [...this.owned.lures],
        hooks: [...this.owned.hooks],
      },
    };
  }

  static fromJSON(o) {
    const t = new Tackle();
    if (!o) return t;
    t.rod = o.rod ?? 'buluh';
    t.lure = o.lure ?? 'cacing';
    t.hook = o.hook ?? 'besi';
    t.coins = o.coins ?? 0;
    t.owned = {
      rods: new Set(o.owned?.rods ?? ['buluh']),
      lures: new Set(o.owned?.lures ?? ['cacing']),
      hooks: new Set(o.owned?.hooks ?? ['besi']),
    };
    return t;
  }
}

/** Where a full-blooded cast lands: near gunwale at 0 charge, far water at 1. */
export function castDistance(spot, charge, rod) {
  const [lo, hi] = spot.reach;
  const [rlo, rhi] = rod.reach;
  const spread = (lo + (hi - lo) * charge) * (rlo + (rhi - rlo) * charge);
  return Math.max(70, spread);
}

/** The rod's flex, 0 (straight) .. 1 (bent hard), drawn from tension and the charge. */
export function rodBend(tension, charge, fighting) {
  if (fighting) return Math.min(1, 0.25 + tension * 0.85);
  return charge * 0.55;
}

/**
 * Draw the rod from the bottom-right of the frame to where the line leaves it, plus a
 * butt and a reel. `bend` curls the tip toward the water.
 */
export function drawRod(ctx, ox, oy, tipX, tipY, bend, tackle, flash = 0) {
  const rod = tackle.rodDef;
  const mx = (ox + tipX) / 2;
  const my = (oy + tipY) / 2 - 40 - bend * 90;
  ctx.lineCap = 'round';
  // shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ox + 3, oy + 3);
  ctx.quadraticCurveTo(mx + 3, my + 3, tipX + 3, tipY + 3);
  ctx.stroke();
  // blank
  const g = ctx.createLinearGradient(ox, oy, tipX, tipY);
  g.addColorStop(0, rod.color);
  g.addColorStop(1, '#e8e0d0');
  ctx.strokeStyle = g;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.quadraticCurveTo(mx, my, tipX, tipY);
  ctx.stroke();
  // whipping
  ctx.strokeStyle = 'rgba(20,26,30,0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 7; i++) {
    const t = i / 8;
    const x = (1 - t) * (1 - t) * ox + 2 * (1 - t) * t * mx + t * t * tipX;
    const y = (1 - t) * (1 - t) * oy + 2 * (1 - t) * t * my + t * t * tipY;
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, TAU);
    ctx.stroke();
  }
  // butt and reel
  ctx.fillStyle = '#2a1d13';
  ctx.beginPath();
  ctx.ellipse(ox, oy, 9, 12, -0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3b4a50';
  ctx.beginPath();
  ctx.arc(ox - 16, oy + 12, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = flash > 0 ? `rgba(255,232,180,${flash})` : 'rgba(150,170,178,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox - 16, oy + 12, 7, 0, TAU);
  ctx.stroke();
}

/** The line from the rod tip to the float, sagging with `slack` (0 taut .. 1 loose). */
export function drawLine(ctx, tipX, tipY, floatX, floatY, slack, strain) {
  const sag = (14 + slack * 46) * (1 - Math.min(1, strain));
  const mx = (tipX + floatX) / 2;
  const my = (tipY + floatY) / 2 + sag;
  ctx.strokeStyle = strain > 0.9 ? 'rgba(255,226,196,0.95)' : 'rgba(226,238,240,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo(mx, my, floatX, floatY);
  ctx.stroke();
  // the line's glint where it leaves the water
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(mx, my - 1);
  ctx.lineTo(floatX, floatY - 1);
  ctx.stroke();
}
