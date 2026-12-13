// Personal bests, one line per species, kept between days. A trophy is only a trophy
// because the tin remembers last week's.
const KEY = 'kelong.records.v1';

export class Records {
  constructor(seedStore = globalThis.localStorage) {
    this.store = seedStore;
    this.best = {};
    this.fresh = null;
    this.freshT = 0;
    this.load();
  }

  load() {
    try {
      const raw = this.store?.getItem(KEY);
      if (raw) this.best = JSON.parse(raw) ?? {};
    } catch {
      this.best = {};
    }
  }

  save() {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.best));
    } catch {
      /* a private window has no storage; the day still plays */
    }
  }

  /** Returns true when this fish beats the one on the plank. */
  record(fish) {
    if (!fish || !fish.species) return false;
    const id = fish.species.id;
    const prev = this.best[id];
    if (prev && prev.kg >= fish.kg) return false;
    this.best[id] = { kg: +fish.kg.toFixed(2), value: fish.value, name: fish.species.name };
    this.fresh = fish;
    this.freshT = 3.2;
    this.save();
    return true;
  }

  bestOf(id) {
    return this.best[id] ?? null;
  }

  update(dt) {
    if (this.freshT > 0) this.freshT -= dt;
    else this.fresh = null;
  }

  carriers(limit = 5) {
    return Object.entries(this.best)
      .sort((a, b) => b[1].kg - a[1].kg)
      .slice(0, limit);
  }

  /** The plank's trophy row: biggest fish of the season so far. */
  draw(ctx, x, y) {
    const rows = this.carriers(4);
    if (!rows.length) return;
    ctx.save();
    const w = 208;
    const h = 26 + rows.length * 22;
    ctx.fillStyle = 'rgba(9, 16, 24, 0.45)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(244, 226, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244, 226, 184, 0.58)';
    ctx.fillText('the season so far', x + 10, y + 16);
    rows.forEach(([id, row], i) => {
      const ly = y + 34 + i * 22;
      ctx.fillStyle = id === this.fresh?.species?.id ? '#f0c874' : 'rgba(246, 236, 214, 0.82)';
      ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(row.name, x + 10, ly);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(244, 226, 184, 0.6)';
      ctx.fillText(`${row.kg.toFixed(2)} kg`, x + w - 10, ly);
      ctx.textAlign = 'left';
    });
    ctx.restore();
  }

  drawFresh(ctx, x, y) {
    if (!this.fresh || this.freshT <= 0) return;
    const alpha = Math.min(1, this.freshT / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 16px "Iowan Old Style", Palatino, Georgia, serif';
    ctx.fillStyle = '#f0c874';
    ctx.textAlign = 'center';
    ctx.fillText(`best ${this.fresh.species.name} yet — ${this.fresh.kg.toFixed(2)} kg`, x, y);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}
