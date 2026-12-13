// log.js — the day's page.
//
// Every fish kept is written here: species, weight, spot, the hour it came aboard and what
// it is worth. The log totals the day, marks the best fish, and draws itself as a ledger
// page at dusk and as a short running tally while fishing. It never changes the day.

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class DayLog {
  constructor() {
    this.entries = [];
  }

  add({ fish, spotName, hour, cast }) {
    const entry = {
      name: fish.species.name,
      kg: fish.kg,
      value: fish.value,
      spot: spotName,
      hour,
      cast,
      id: fish.species.id,
    };
    this.entries.push(entry);
    return entry;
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

  /** Species kept today, in the order they first came aboard. */
  get species() {
    const seen = new Map();
    for (const e of this.entries) seen.set(e.id, (seen.get(e.id) ?? 0) + 1);
    return [...seen.entries()];
  }

  toJSON() {
    return this.entries;
  }

  static fromJSON(list) {
    const log = new DayLog();
    if (Array.isArray(list)) log.entries = list.slice(0, 80);
    return log;
  }

  /** The running tally in the corner: last few fish, oldest faintest. */
  drawTicker(ctx, x, y) {
    ctx.save();
    ctx.font = `400 13px ${SERIF}`;
    const recent = this.entries.slice(-4).reverse();
    recent.forEach((e, i) => {
      const a = 0.7 - i * 0.16;
      ctx.fillStyle = `rgba(232,220,192,${a})`;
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

  /** Dusk: the page the day was worth. */
  drawPage(ctx, t, tackle) {
    const k = Math.min(1, t / 0.45);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(3,9,13,0.68)';
    ctx.fillRect(0, 0, 1280, 720);

    const w = 720, h = 500, x = 280, y = 110 + (1 - k) * 18;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = '#ece0c4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,26,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // ruled lines
    ctx.strokeStyle = 'rgba(80,60,36,0.13)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 34, y + 148 + i * 24);
      ctx.lineTo(x + w - 34, y + 148 + i * 24);
      ctx.stroke();
    }

    ctx.fillStyle = '#241a10';
    ctx.font = `700 30px ${SERIF}`;
    ctx.fillText('The day’s catch', x + 34, y + 56);
    ctx.font = `400 14px ${SERIF}`;
    ctx.fillStyle = 'rgba(36,26,16,0.66)';
    ctx.fillText('kelong ledger · kept fish only', x + 34, y + 82);
    ctx.font = `600 15px ${SERIF}`;
    ctx.fillStyle = '#7a2a18';
    ctx.fillText(`${this.count} kept`, x + w - 190, y + 56);
    ctx.textAlign = 'right';
    ctx.font = `700 30px ${SERIF}`;
    ctx.fillText(`${this.total} coins`, x + w - 34, y + 56);
    ctx.textAlign = 'left';

    // column heads
    ctx.font = `600 11px ${SERIF}`;
    ctx.fillStyle = 'rgba(36,26,16,0.5)';
    ctx.fillText('TIME', x + 34, y + 122);
    ctx.fillText('FISH', x + 104, y + 122);
    ctx.fillText('SPOT', x + 356, y + 122);
    ctx.textAlign = 'right';
    ctx.fillText('KG', x + 566, y + 122);
    ctx.fillText('COINS', x + w - 34, y + 122);
    ctx.textAlign = 'left';

    const rows = this.entries.slice(-12);
    ctx.font = `400 16px ${SERIF}`;
    rows.forEach((e, i) => {
      const ry = y + 148 + i * 24;
      const hh = Math.floor(e.hour);
      const mm = Math.floor((e.hour - hh) * 60);
      ctx.fillStyle = 'rgba(36,26,16,0.62)';
      ctx.fillText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, x + 34, ry);
      ctx.fillStyle = '#241a10';
      ctx.fillText(e.name, x + 104, ry);
      ctx.fillStyle = 'rgba(36,26,16,0.66)';
      ctx.fillText(e.spot, x + 356, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#241a10';
      ctx.fillText(e.kg.toFixed(2), x + 566, ry);
      ctx.fillStyle = '#7a2a18';
      ctx.fillText(String(e.value), x + w - 34, ry);
      ctx.textAlign = 'left';
    });
    if (this.entries.length > rows.length) {
      ctx.font = `400 13px ${SERIF}`;
      ctx.fillStyle = 'rgba(36,26,16,0.5)';
      ctx.fillText(`+ ${this.entries.length - rows.length} earlier fish`, x + 104, y + 148 + rows.length * 24);
    }

    const best = this.heaviest;
    ctx.font = `400 15px ${SERIF}`;
    ctx.fillStyle = 'rgba(36,26,16,0.72)';
    if (best) ctx.fillText(`heaviest: ${best.name}, ${best.kg.toFixed(2)} kg from ${best.spot}`, x + 34, y + h - 62);
    ctx.fillText(`tackle: ${tackle.rodDef.name} · ${tackle.lureDef.name}`, x + 34, y + h - 40);
    ctx.fillStyle = '#7a2a18';
    ctx.font = `600 15px ${SERIF}`;
    ctx.fillText('press ENTER to push off again', x + 34, y + h - 18);
    ctx.restore();
  }
}
