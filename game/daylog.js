// The day's page: every fish landed, in order, with its hour, spot, weight and coin. It is
// the game's memory of one day — the season's memory lives in records.js, and the tin's in
// tackle.js. A day is written here so it can be read back at dusk.

import { SPECIES_BY_ID } from './tackle.js';
import { roundRect } from './panel.js';

const SERIF = '"Iowan Old Style", Palatino, Georgia, serif';

export function bandOf(species, kg) {
  const [lo, hi] = species.kg;
  const t = (kg - lo) / Math.max(0.001, hi - lo);
  if (t > 0.86) return 'a trophy';
  if (t > 0.6) return 'a good one';
  if (t > 0.3) return 'a keeper';
  return 'small';
}

export class DayLog {
  constructor() {
    this.entries = [];
    this.t = 0;
  }

  reset() {
    this.entries = [];
  }

  /** One landed fish: the only way anything gets into the ledger. */
  add(fish, spotName, hour, cast) {
    const row = {
      id: fish.species.id,
      name: fish.species.name,
      kg: fish.kg,
      value: fish.value,
      band: bandOf(fish.species, fish.kg),
      spotName,
      hour,
      cast,
      species: fish.species,
      fish,
    };
    this.entries.push(row);
    return row;
  }

  get count() {
    return this.entries.length;
  }

  get total() {
    return this.entries.reduce((a, e) => a + e.value, 0);
  }

  get heaviest() {
    return this.entries.reduce((best, e) => (!best || e.kg > best.kg ? e : best), null);
  }

  update(dt) {
    this.t += dt;
  }

  /** The last few catches, fading upwards on the right of the water. */
  drawTicker(ctx, x, y) {
    ctx.save();
    ctx.font = `400 13px ${SERIF}`;
    const recent = this.entries.slice(-4).reverse();
    recent.forEach((e, i) => {
      ctx.fillStyle = `rgba(232,220,192,${0.7 - i * 0.16})`;
      const hh = Math.floor(e.hour);
      const mm = Math.floor((e.hour - hh) * 60);
      ctx.fillText(
        `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}  ${e.name} ${e.kg.toFixed(2)} kg  ${e.value}`,
        x,
        y + i * 19,
      );
    });
    ctx.restore();
  }

  /** Dusk: the page the day was worth, with the board's pay in it. */
  drawPage(ctx, t, tackle, board) {
    const k = Math.min(1, t / 0.45);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(3,9,13,0.68)';
    ctx.fillRect(0, 0, 1280, 720);

    const w = 720;
    const h = 500;
    const x = 280;
    const y = 110 + (1 - k) * 18;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = '#ece0c4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,26,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#3a2c1a';
    ctx.font = `600 28px ${SERIF}`;
    ctx.fillText('the day, written up', x + 36, y + 52);
    ctx.font = `400 13px ${SERIF}`;
    ctx.fillStyle = 'rgba(58,44,26,0.62)';
    ctx.fillText(`${this.count} fish · ${this.total} c · tin ${tackle.coins} c`, x + 36, y + 76);

    ctx.strokeStyle = 'rgba(60,44,26,0.24)';
    ctx.beginPath();
    ctx.moveTo(x + 36, y + 92);
    ctx.lineTo(x + w - 36, y + 92);
    ctx.stroke();

    const rows = this.entries.slice(-7);
    ctx.font = `400 14px ${SERIF}`;
    rows.forEach((e, i) => {
      const ry = y + 122 + i * 30;
      const hh = Math.floor(e.hour);
      const mm = Math.floor((e.hour - hh) * 60);
      ctx.fillStyle = 'rgba(58,44,26,0.55)';
      ctx.fillText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, x + 36, ry);
      ctx.fillStyle = '#3a2c1a';
      ctx.fillText(`${e.name}`, x + 96, ry);
      ctx.fillStyle = 'rgba(58,44,26,0.7)';
      ctx.fillText(`${e.kg.toFixed(2)} kg`, x + 260, ry);
      ctx.fillText(e.spotName, x + 356, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7a5a20';
      ctx.fillText(`${e.value} c`, x + 470, ry);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(58,44,26,0.45)';
      ctx.fillText(e.band, x + 490, ry);
    });

    if (!rows.length) {
      ctx.fillStyle = 'rgba(58,44,26,0.5)';
      ctx.font = `400 15px ${SERIF}`;
      ctx.fillText('nothing landed. the water keeps what it keeps.', x + 36, y + 140);
    }

    // the board's column, on the right of the page
    const bx = x + w - 232;
    ctx.fillStyle = 'rgba(58,44,26,0.5)';
    ctx.font = `600 12px ${SERIF}`;
    ctx.fillText("TODAY'S BOARD", bx, y + 122);
    const jobs = board?.jobs ?? [];
    jobs.forEach((job, i) => {
      const jy = y + 150 + i * 30;
      ctx.font = `400 13px ${SERIF}`;
      ctx.fillStyle = job.done ? '#3f6d48' : 'rgba(58,44,26,0.72)';
      ctx.fillText(`${job.done ? '✓' : '·'} ${job.text}`, bx, jy);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(58,44,26,0.55)';
      ctx.fillText(`${job.reward} c`, bx + 196, jy);
      ctx.textAlign = 'left';
    });
    if (board?.paid) {
      ctx.font = `600 14px ${SERIF}`;
      ctx.fillStyle = '#7a5a20';
      ctx.fillText(`board paid ${board.paid} c`, bx, y + 150 + jobs.length * 30 + 14);
    }

    const pulse = 0.6 + Math.sin(this.t * 2.2) * 0.2;
    ctx.fillStyle = `rgba(58,44,26,${pulse})`;
    ctx.font = `600 15px ${SERIF}`;
    ctx.fillText('press ENTER for the next day', x + 36, y + h - 24);
    ctx.restore();
  }
}

/** Save and load the season: tin, tackle, best day. Local storage only, no network. */
const SAVE_KEY = 'kelong.save.v1';

export function loadSave(store = globalThis.localStorage) {
  try {
    const raw = store?.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeSave(data, store = globalThis.localStorage) {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    /* private windows have no storage; the day still plays */
  }
}

export function clearSave(store = globalThis.localStorage) {
  try {
    store?.removeItem(SAVE_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Fold a finished day into the season: the best day so far, and the tackle carried over. */
export function recordDay(prev, day, tackle) {
  const bestDay =
    !prev?.best || day.value > prev.best.value
      ? { value: day.value, catches: day.catches, hour: day.hour }
      : prev.best;
  const next = { best: bestDay, tackle: tackle.toJSON(), days: (prev?.days ?? 0) + 1 };
  writeSave(next);
  return next;
}

export { SPECIES_BY_ID };
