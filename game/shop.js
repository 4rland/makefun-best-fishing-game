// shop.js — the bait shop on the kelong deck.
//
// A panel of tackle with prices, opened with S between casts. It owns the shop's own cursor,
// its list and its drawing; it asks the Tackle for a purchase and shows the answer. Gear the
// angler owns is marked and can be swapped in for free, which is how a rod changes the cast.

import { RODS, LURES, HOOKS } from './rod.js';
import { roundRect } from './ui.js';

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

const TABS = [
  { id: 'rod', label: 'Rods', table: RODS },
  { id: 'lure', label: 'Lures', table: LURES },
  { id: 'hook', label: 'Hooks', table: HOOKS },
];

export class Shop {
  constructor() {
    this.open = false;
    this.tab = 0;
    this.cursor = 0;
    this.message = '';
    this.messageT = 0;
  }

  toggle(tackle) {
    this.open = !this.open;
    if (this.open) {
      this.tab = 0;
      this.cursor = 0;
      this.message = '';
    }
    return tackle;
  }

  get table() {
    return TABS[this.tab].table;
  }

  /** Keys: up/down pick, left/right change the counter, enter buys or equips, S/ESC closes. */
  key(code, tackle) {
    if (!this.open) return { closed: false };
    if (code === 'ArrowDown') this.cursor = (this.cursor + 1) % this.table.length;
    if (code === 'ArrowUp') this.cursor = (this.cursor + this.table.length - 1) % this.table.length;
    if (code === 'ArrowRight') {
      this.tab = (this.tab + 1) % TABS.length;
      this.cursor = 0;
    }
    if (code === 'ArrowLeft') {
      this.tab = (this.tab + TABS.length - 1) % TABS.length;
      this.cursor = 0;
    }
    if (code === 'Enter' || code === 'Space') {
      const item = this.table[this.cursor];
      const res = tackle.buy(TABS[this.tab].id, item.id);
      this.message = res.ok ? (res.why === 'equipped' ? `equipped ${item.name}` : res.why) : `no: ${res.why}`;
      this.messageT = 2.2;
      return { bought: res.ok, id: item.id, kind: TABS[this.tab].id };
    }
    if (code === 'Escape' || code === 'KeyS') {
      this.open = false;
      return { closed: true };
    }
    return { closed: false };
  }

  update(dt) {
    if (this.messageT > 0) this.messageT = Math.max(0, this.messageT - dt);
  }

  draw(ctx, tackle) {
    if (!this.open) return;
    ctx.save();
    ctx.fillStyle = 'rgba(3,9,13,0.62)';
    ctx.fillRect(0, 0, 1280, 720);

    const w = 720, h = 430, x = 280, y = 152;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = 'rgba(10,20,26,0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(216,162,74,0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `600 12px ${SERIF}`;
    ctx.fillStyle = 'rgba(232,220,192,0.5)';
    let tx = x + 28;
    for (const ch of 'BAIT & TACKLE') {
      ctx.fillText(ch, tx, y + 36);
      tx += ctx.measureText(ch).width + 2.4;
    }
    ctx.textAlign = 'right';
    ctx.font = `700 20px ${SERIF}`;
    ctx.fillStyle = '#e8c07c';
    ctx.fillText(`${tackle.coins} coins`, x + w - 28, y + 40);
    ctx.textAlign = 'left';

    // tabs
    let tabX = x + 28;
    for (let i = 0; i < TABS.length; i++) {
      const on = i === this.tab;
      ctx.font = `${on ? 700 : 400} 16px ${SERIF}`;
      ctx.fillStyle = on ? '#f6ecd4' : 'rgba(232,220,192,0.45)';
      ctx.fillText(TABS[i].label, tabX, y + 76);
      if (on) {
        ctx.strokeStyle = 'rgba(216,162,74,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tabX, y + 83);
        ctx.lineTo(tabX + ctx.measureText(TABS[i].label).width, y + 83);
        ctx.stroke();
      }
      tabX += ctx.measureText(TABS[i].label).width + 34;
    }
    ctx.strokeStyle = 'rgba(232,220,192,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 24, y + 96);
    ctx.lineTo(x + w - 24, y + 96);
    ctx.stroke();

    // rows
    const table = this.table;
    for (let i = 0; i < table.length; i++) {
      const item = table[i];
      const ry = y + 128 + i * 74;
      const sel = i === this.cursor;
      if (sel) {
        roundRect(ctx, x + 20, ry - 26, w - 40, 64, 8);
        ctx.fillStyle = 'rgba(216,162,74,0.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(216,162,74,0.5)';
        ctx.stroke();
      }
      const owned =
        this.tab === 0
          ? tackle.owned.rods.has(item.id)
          : this.tab === 1
            ? tackle.owned.lures.has(item.id)
            : tackle.owned.hooks.has(item.id);
      const equipped =
        item.id === (this.tab === 0 ? tackle.rod : this.tab === 1 ? tackle.lure : tackle.hook);

      ctx.font = `700 18px ${SERIF}`;
      ctx.fillStyle = sel ? '#f8f0dc' : 'rgba(232,220,192,0.82)';
      ctx.fillText(item.name, x + 36, ry - 4);
      ctx.font = `400 13px ${SERIF}`;
      ctx.fillStyle = 'rgba(232,220,192,0.55)';
      const blurb =
        this.tab === 0
          ? item.tag
          : this.tab === 1
            ? item.tag
            : `${item.window > 0 ? `+${Math.round(item.window * 1000)} ms strike window` : 'a plain hook, no reach'}`;
      ctx.fillText(blurb, x + 36, ry + 18);

      ctx.textAlign = 'right';
      ctx.font = `600 15px ${SERIF}`;
      if (equipped) {
        ctx.fillStyle = '#a8e2b6';
        ctx.fillText('in hand', x + w - 36, ry - 4);
      } else if (owned) {
        ctx.fillStyle = 'rgba(232,220,192,0.75)';
        ctx.fillText('owned · enter to take', x + w - 36, ry - 4);
      } else {
        ctx.fillStyle = tackle.coins >= item.price ? '#e8c07c' : 'rgba(232,180,150,0.6)';
        ctx.fillText(`${item.price} coins`, x + w - 36, ry - 4);
      }
      ctx.textAlign = 'left';
    }

    ctx.font = `400 13px ${SERIF}`;
    ctx.fillStyle = this.messageT > 0 ? '#f6ecd4' : 'rgba(232,220,192,0.4)';
    ctx.fillText(this.message || '↑↓ pick · ←→ counter · enter buy or take · S close', x + 28, y + h - 26);
    ctx.restore();
  }
}
