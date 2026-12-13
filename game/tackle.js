// Tackle, water and the things in it: every number the day is built from, and the shop
// that decides what the angler can afford. Kept in one file because they all answer the
// same question — what can be caught here, now, with this rod in hand.

export const SPOTS = [
  {
    id: 'reef',
    name: 'Teluk Pandan',
    tag: 'the reef flat',
    casts: 6,
    reach: [380, 900],
    depth: 'shallow',
    colour: '#6fb3c4',
    fish: ['selar', 'kembung', 'kakap', 'baronang'],
  },
  {
    id: 'channel',
    name: 'Selat Kecil',
    tag: 'the channel',
    casts: 5,
    reach: [520, 1120],
    depth: 'mid',
    colour: '#4a8ea3',
    fish: ['kembung', 'kakap', 'tenggiri', 'kerapu', 'cakalang', 'belida'],
  },
  {
    id: 'drop',
    name: 'Tebing Dalam',
    tag: 'the drop-off',
    casts: 4,
    reach: [660, 1210],
    depth: 'deep',
    colour: '#2f6a7d',
    fish: ['tenggiri', 'kerapu', 'cakalang', 'sunu', 'mahkota', 'napoleon'],
  },
];

export const RODS = [
  { id: 'bamboo', name: 'Bambu Panjang', cost: 0, power: 1.0, strain: 2.0, reach: 1.0 },
  { id: 'glass', name: 'Genting Kaca', cost: 70, power: 1.22, strain: 3.2, reach: 1.12 },
  { id: 'carbon', name: 'Genting Karbon', cost: 190, power: 1.5, strain: 4.6, reach: 1.26 },
];

export const LURES = [
  { id: 'worm', name: 'Cacing', cost: 0, depthBias: 0, rarity: 1.0 },
  { id: 'shrimp', name: 'Udang Hidup', cost: 18, depthBias: 0.1, rarity: 1.35 },
  { id: 'lure', name: 'Mata Besi', cost: 46, depthBias: 0.2, rarity: 1.85 },
];

export const SPECIES = [
  { id: 'selar', name: 'Selar', price: 5, kg: [0.15, 0.5], strength: 0.5, hours: [5.5, 12], colour: '#cfdde8', shape: 'small', fight: 'dart' },
  { id: 'kembung', name: 'Kembung', price: 7, kg: [0.25, 0.9], strength: 0.62, hours: [5.5, 13], colour: '#a8d4dc', shape: 'small', fight: 'dart' },
  { id: 'kakap', name: 'Kakap Merah', price: 13, kg: [0.7, 2.6], strength: 1.0, hours: [6, 16], colour: '#e08a76', shape: 'round', fight: 'steady' },
  { id: 'baronang', name: 'Baronang', price: 11, kg: [0.4, 1.5], strength: 0.8, hours: [8, 16], colour: '#a9c98c', shape: 'round', fight: 'dart' },
  { id: 'tenggiri', name: 'Tenggiri', price: 24, kg: [1.6, 6.5], strength: 1.45, hours: [6, 11], colour: '#b9c6d2', shape: 'long', fight: 'run' },
  { id: 'kerapu', name: 'Kerapu', price: 28, kg: [2, 7], strength: 1.5, hours: [9, 18.7], colour: '#8d7d68', shape: 'round', fight: 'steady' },
  { id: 'cakalang', name: 'Cakalang', price: 20, kg: [1.4, 4.6], strength: 1.3, hours: [5.5, 10], colour: '#6e8ea6', shape: 'long', fight: 'run' },
  { id: 'sunu', name: 'Sunu', price: 34, kg: [3, 9], strength: 1.6, hours: [11, 18.7], colour: '#c9a16c', shape: 'round', fight: 'steady' },
  { id: 'belida', name: 'Belida', price: 48, kg: [2, 6], strength: 1.8, hours: [15, 18.7], colour: '#dfe3cf', shape: 'long', fight: 'dart' },
  { id: 'mahkota', name: 'Mahkota', price: 70, kg: [5, 14], strength: 2.1, hours: [14, 18.7], colour: '#e8b452', shape: 'round', fight: 'run' },
  { id: 'napoleon', name: 'Napoleon', price: 130, kg: [9, 26], strength: 2.6, hours: [12, 18.7], colour: '#5f9f8f', shape: 'round', fight: 'heavy' },
];

export const SPECIES_BY_ID = new Map(SPECIES.map((s) => [s.id, s]));
export const ROD_BY_ID = new Map(RODS.map((r) => [r.id, r]));
export const LURE_BY_ID = new Map(LURES.map((l) => [l.id, l]));

/** Which of a spot's fish are about at this hour. */
export function candidates(spotId, hour) {
  const spot = SPOTS.find((s) => s.id === spotId) ?? SPOTS[0];
  return spot.fish
    .map((id) => SPECIES_BY_ID.get(id))
    .filter((s) => s && hour >= s.hours[0] && hour <= s.hours[1]);
}

/** A weighted pick: small fish are common, the big ones are a day's luck. */
export function pickSpecies(spotId, hour, depth, rng, rarity = 1) {
  const pool = candidates(spotId, hour);
  if (!pool.length) return SPECIES_BY_ID.get(spot.fish[0]);
  const deep = depth > 0.55;
  const weightOf = (s) => {
    const span = Math.max(0.35, s.kg[1] - s.kg[0]);
    const size = 1 / span;
    const rare = s.price > 30 ? rarity : 1;
    const depthFit = deep ? 0.7 + s.kg[1] * 0.16 : 1.25 - s.kg[1] * 0.05;
    return size * rare * Math.max(0.25, depthFit);
  };
  const total = pool.reduce((a, s) => a + weightOf(s), 0);
  let roll = rng() * total;
  for (const s of pool) {
    roll -= weightOf(s);
    if (roll <= 0) return s;
  }
  return pool[pool.length - 1];
}

export function rollWeight(species, rng) {
  const [lo, hi] = species.kg;
  const t = Math.pow(rng(), 1.9);
  return +(lo + (hi - lo) * t).toFixed(2);
}

export function priceOf(species, kg) {
  return Math.max(2, Math.round(species.price * (0.55 + kg * 1.05)));
}

/** The angler's bag: coins, rod, lure, and the strain the line will take. */
export class Tackle {
  constructor(coins = 0, rodId = 'bamboo', lureId = 'worm') {
    this.coins = coins;
    this.rodId = rodId;
    this.lureId = lureId;
    this.owned = new Set([rodId]);
  }

  get rodDef() {
    return ROD_BY_ID.get(this.rodId) ?? RODS[0];
  }

  get lureDef() {
    return LURE_BY_ID.get(this.lureId) ?? LURES[0];
  }

  get strain() {
    return this.rodDef.strain;
  }

  get rarity() {
    return this.lureDef.rarity;
  }

  buyRod(id) {
    const rod = ROD_BY_ID.get(id);
    if (!rod || this.owned.has(id) || this.coins < rod.cost) return false;
    this.coins -= rod.cost;
    this.owned.add(id);
    this.rodId = id;
    return true;
  }

  buyLure(id) {
    const lure = LURE_BY_ID.get(id);
    if (!lure || this.coins < lure.cost) return false;
    this.coins -= lure.cost;
    this.lureId = id;
    return true;
  }

  toJSON() {
    return { coins: this.coins, rodId: this.rodId, lureId: this.lureId, owned: [...this.owned] };
  }

  static fromJSON(raw) {
    const tackle = new Tackle(raw?.coins ?? 0, raw?.rodId ?? 'bamboo', raw?.lureId ?? 'worm');
    for (const id of raw?.owned ?? []) tackle.owned.add(id);
    return tackle;
  }
}
