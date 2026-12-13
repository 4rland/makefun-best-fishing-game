// main.js — the angler and the day.
//
// This file is the game's spine: it owns the one game state, turns the clock from dawn to
// dusk, moves the cast through aim, cast, wait, bite, fight, catch and the day's page, and
// draws the frame in order (sea, line, fish, deck, panel). The rules it leans on live in
// water.js, fish.js, rod.js, bite.js, fight.js, shop.js, log.js, ui.js and save.js; each of
// those answers one question and this file asks it.

import { Water, SPOTS, WATERLINE_Y, HORIZON_Y, skyAt } from './water.js';
import { Fish, pickSpecies, SPECIES_BY_ID } from './fish.js';
import { Tackle, castDistance, drawRod, drawLine, rodBend } from './rod.js';
import { Bite } from './bite.js';
import { Fight } from './fight.js';
import { Shop } from './shop.js';
import { DayLog } from './log.js';
import { loadSave, recordDay } from './save.js';
import {
  drawHud,
  drawFloat,
  drawBiteRing,
  drawTension,
  drawCatchCard,
  drawTitle,
  drawHints,
  Banners,
} from './ui.js';
import { applyShot } from './shots.js';
import { Tide } from './tide.js';
import { Board } from './board.js';
import { Records } from './records.js';

const TAU = Math.PI * 2;
const ROD_ORIGIN = { x: 1148, y: 712 };
const BOAT_CENTER_X = 640;
const DAY_START = 5.9;
const DAY_END = 18.7;

/** Seeded generator: the same cast sequence every run, so screenshots repeat exactly. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(canvas, seed = 1) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rng = mulberry32(seed * 7919 + 13);
    this.water = new Water(seed);
    this.tackle = new Tackle();
    this.log = new DayLog();
    this.bite = new Bite();
    this.shop = new Shop();
    this.banners = new Banners();
    this.tide = new Tide(seed);
    this.board = new Board();
    this.records = new Records();
    this.dayNo = 0;
    this.phase = 'title';
    this.spotIndex = 0;
    this.hour = DAY_START;
    this.time = 0;
    this.catchCount = 0;
    this.castsUsed = 0;
    this.charge = 0;
    this.charging = false;
    this.reeling = false;
    this.float = { x: 0, y: 0, dist: 0, visible: false };
    this.lineOut = false;
    this.castT = 0;
    this.hooked = null;
    this.fight = null;
    this.catchT = 0;
    this.landed = null;
    this.dayPageT = 0;
    this.aimX = 720;
    this.freeze = false;
    this.best = null;
    this.paused = false;
    this.settleT = 0;
    this.lastFrame = 0;
    this.restored = loadSave();
    if (this.restored) {
      this.tackle = Tackle.fromJSON(this.restored.tackle);
      this.best = this.restored.best ?? null;
    }
  }

  get spot() {
    return SPOTS[this.spotIndex];
  }

  get castsLeft() {
    return Math.max(0, this.spot.casts - this.castsUsed);
  }

  get dayValue() {
    return this.log.total;
  }

  /** A fish of a species at a chosen weight — used by the game and by the shot presets. */
  makeFish(id, kg) {
    const species = SPECIES_BY_ID.get(id) ?? pickSpecies(this.spot.id, this.hour, 0.5, this.rng, 1);
    const fish = new Fish(species, this.rng);
    if (kg) {
      fish.kg = +kg.toFixed(2);
      fish.value = Math.max(1, Math.round(fish.kg * species.price));
      fish.strength = species.strength * (0.85 + (fish.kg / species.kg[1]) * 0.5);
    }
    return fish;
  }

  startDay({ keepTackle = true } = {}) {
    if (!keepTackle) this.tackle = new Tackle();
    this.log = new DayLog();
    this.bite = new Bite();
    this.phase = 'aim';
    this.hour = DAY_START;
    this.catchCount = 0;
    this.castsUsed = 0;
    this.charge = 0;
    this.charging = false;
    this.float = { x: 0, y: 0, dist: 0, visible: false };
    this.lineOut = false;
    this.hooked = null;
    this.fight = null;
    this.landed = null;
    this.catchT = 0;
    this.dayPageT = 0;
    this.castsUsed = 0;
    this.banners.items.length = 0;
    this.dayNo += 1;
    this.board.start(this.dayNo, this.rng);
    this.banners.push(`${this.spot.name} — ${this.spot.tag}`, 'plain', 640, 240);
  }

  setSpot(index) {
    if (this.phase !== 'aim' && this.phase !== 'wait') return;
    if (index === this.spotIndex || index < 0 || index >= SPOTS.length) return;
    this.spotIndex = index;
    this.water.setSpot(this.spot);
    this.castsUsed = 0;
    this.reelIn();
    this.banners.push(`${this.spot.name} — ${this.spot.tag}`, 'plain', 640, 240);
  }

  /** Put the line back on the rod without a fish. */
  reelIn() {
    this.bite.reset();
    this.float.visible = false;
    this.lineOut = false;
    this.hooked = null;
    this.fight = null;
    this.phase = 'aim';
  }

  // ---- the cast ---------------------------------------------------------------------

  releaseCast() {
    if (this.phase !== 'aim' || this.castsLeft <= 0) return;
    const charge = Math.max(0.08, this.charge);
    this.castsUsed += 1;
    const dist = castDistance(this.spot, charge, this.tackle.rodDef);
    const targetX = Math.max(60, Math.min(1240, this.aimX));
    this.float = { x: targetX, y: WATERLINE_Y + 40 - dist * 0.02, dist, visible: true };
    this.castT = 0;
    this.phase = 'cast';
    this.charge = 0;
    this.charging = false;
    this.banners.push(charge > 0.8 ? 'a long cast — the far water' : 'cast', 'plain', targetX, 320);
  }

  /** Once the float lands: what lives at that depth, at this hour, in this spot. */
  beginWaiting() {
    const depth = Math.max(0, Math.min(1, (this.float.dist - this.spot.reach[0]) / (this.spot.reach[1] - this.spot.reach[0])));
    this.float.depth = depth;
    const fish = pickSpecies(this.spot.id, this.hour, depth + this.tackle.lureDef.depthBias, this.rng, this.tackle.rarity);
    const interest = this.rng();
    const bitePressure = 0.6 + interest * 0.9 * this.tide.biteFactor;
    this.bite.begin(this.rng, this.tackle.strikeWindow, Math.max(0.35, bitePressure));
    this.bite.attach(new Fish(fish, this.rng));
    this.phase = 'wait';
    this.lineOut = true;
  }

  // ---- the fight -------------------------------------------------------------------

  beginFight(fish, overrides = {}) {
    this.hooked = fish;
    this.fight = new Fight(fish, this.tackle);
    Object.assign(this.fight, overrides);
    this.phase = 'fight';
    this.float.dist = this.fight.distance * 400 + 180;
  }

  landCatch() {
    const fish = this.hooked;
    this.log.add({ fish, spotName: this.spot.name, hour: this.hour, cast: this.castsUsed });
    this.tackle.coins += fish.value;
    this.catchCount += 1;
    this.landed = fish;
    this.catchT = 0;
    this.phase = 'catch';
    this.banners.push(`${fish.species.name} · ${fish.kg.toFixed(2)} kg`, 'gold', 640, 470);
    if (this.records.record(fish)) {
      this.banners.push(`new best ${fish.species.name}`, 'good', 640, 500);
    }
  }

  endDay() {
    this.phase = 'dayend';
    this.dayPageT = 0;
    this.reelIn();
    this.phase = 'dayend';
    const bonus = this.board.settle({ entries: this.log.entries, value: this.log.total });
    if (bonus > 0) {
      this.tackle.coins += bonus;
      this.banners.push(`the board paid ${bonus} c`, 'gold', 640, 300);
    }
    this.best = recordDay(
      this.restored,
      { value: this.log.total, catches: this.log.count, hour: this.hour, entries: this.log.entries },
      this.tackle,
    ).best;
  }

  // ---- input -----------------------------------------------------------------------

  keyDown(code) {
    if (this.freeze) return;
    if (this.shop.open) {
      this.shop.key(code, this.tackle);
      return;
    }
    switch (code) {
      case 'Enter':
        if (this.phase === 'title') this.startDay();
        else if (this.phase === 'dayend') this.startDay();
        break;
      case 'Space':
        if (this.phase === 'aim') {
          this.charging = true;
        } else if (this.phase === 'wait') {
          this.strike();
        } else if (this.phase === 'fight') {
          this.reeling = true;
        }
        break;
      case 'KeyR':
        if (this.phase === 'wait' || this.phase === 'cast') this.reelIn();
        break;
      case 'KeyS':
        if (this.phase === 'aim' || this.phase === 'wait') this.shop.open = true;
        break;
      case 'Escape':
        if (this.phase === 'aim' || this.phase === 'wait' || this.phase === 'fight') this.paused = !this.paused;
        break;
      case 'Digit1':
        this.setSpot(0);
        break;
      case 'Digit2':
        this.setSpot(1);
        break;
      case 'Digit3':
        this.setSpot(2);
        break;
      default:
        break;
    }
  }

  keyUp(code) {
    if (this.freeze) return;
    if (code === 'Space') {
      if (this.phase === 'aim' && this.charging) this.releaseCast();
      if (this.phase === 'fight') this.reeling = false;
    }
  }

  strike() {
    const read = this.bite.strike();
    const fish = this.bite.fish;
    if (read === 'hooked') {
      this.beginFight(fish);
      this.banners.push('hooked!', 'good', this.float.x, 360);
      return;
    }
    if (read === 'early') {
      this.banners.push('struck too early — it let go', 'bad', this.float.x, 380);
    } else if (read === 'late') {
      this.banners.push('too late — the bait came back bare', 'bad', this.float.x, 380);
    } else {
      this.banners.push('nothing there yet', 'plain', this.float.x, 380);
      return;
    }
    this.settleT = 1.5;
    this.phase = 'settle';
    this.bite.reset();
  }

  // ---- the frame -------------------------------------------------------------------

  update(dt) {
    this.time += dt;
    this.water.setSpot(this.spot);
    this.water.hour = this.hour;
    this.water.update(dt);
    this.banners.update(dt);
    this.shop.update(dt);
    this.tide.update(dt, this.hour);
    this.board.update(dt);
    this.records.update(dt);
    if (this.freeze) {
      return;
    }
    if (this.paused) return;

    if (this.phase !== 'title' && this.phase !== 'dayend') {
      this.hour = Math.min(DAY_END, this.hour + dt * 0.021);
    }

    if (this.phase === 'aim') {
      if (this.charging) this.charge = Math.min(1, this.charge + dt * 0.85);
    }

    if (this.phase === 'cast') {
      this.castT += dt;
      if (this.castT > 0.55) {
        this.float.y = WATERLINE_Y + 34;
        this.beginWaiting();
      }
    }

    if (this.phase === 'wait') {
      this.bite.update(dt);
      for (const e of this.bite.events.splice(0)) {
        if (e.type === 'nibble') this.banners.push('tap — hold', 'plain', this.float.x, 392);
        if (e.type === 'bite') this.banners.push('under!', 'gold', this.float.x, 384);
        if (e.type === 'spit') {
          this.banners.push('it spat the hook', 'bad', this.float.x, 392);
          this.settleT = 1.4;
          this.phase = 'settle';
        }
        if (e.type === 'look') {
          this.banners.push('it lost interest', 'bad', this.float.x, 392);
          this.settleT = 1.2;
          this.phase = 'settle';
        }
      }
      // the float rides the swell and drifts with the current
      if (this.float.visible) {
        this.float.x = Math.max(40, Math.min(1240, this.float.x + this.water.driftAt(this.float.x) * dt * 0.5));
        this.float.y = WATERLINE_Y + 34 + this.water.swellAt(this.float.x);
      }
    }

    if (this.phase === 'fight' && this.fight) {
      const outcome = this.fight.update(dt, this.reeling);
      this.float.dist = this.fight.distance * 400 + 180;
      this.float.x = Math.max(80, Math.min(1220, this.float.x + (640 - this.float.x) * dt * 0.32));
      this.float.y = WATERLINE_Y + 26 + this.water.swellAt(this.float.x);
      if (outcome === 'landed') {
        this.landCatch();
      } else if (outcome === 'lost') {
        this.banners.push(this.fight.lostWhy ?? 'lost it', 'bad', this.float.x, 380);
        this.hooked = null;
        this.fight = null;
        this.settleT = 1.8;
        this.phase = 'settle';
        this.bite.reset();
      }
    }

    if (this.phase === 'catch') {
      this.catchT += dt;
      if (this.catchT > 3.6) {
        this.landed = null;
        this.hooked = null;
        this.fight = null;
        if (this.castsLeft <= 0 || this.hour >= DAY_END) this.endDay();
        else this.reelIn();
      }
    }

    if (this.phase === 'settle') {
      this.settleT -= dt;
      if (this.settleT <= 0) {
        if (this.castsLeft <= 0 || this.hour >= DAY_END) this.endDay();
        else this.reelIn();
      }
    }

    if (this.phase === 'dayend') this.dayPageT += dt;

    if (this.phase !== 'title' && this.phase !== 'dayend' && (this.hour >= DAY_END || (this.castsLeft <= 0 && this.phase === 'aim'))) {
      this.endDay();
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, 1280, 720);
    this.water.hour = this.hour;
    this.water.draw(ctx);
    this.tide.draw(ctx, this.hour);
    this.drawLineAndFloat(ctx);
    this.drawFish(ctx);

    // rod: from the deck to the tip that holds the line
    const floatX = this.float.visible ? this.float.x : 780;
    const floatY = this.float.visible ? this.float.y : WATERLINE_Y + 30;
    const tipX = Math.min(1120, Math.max(360, floatX + 250));
    const tipY = 470 - Math.max(0, this.fight ? this.fight.load : this.charge) * 70;
    const bend = rodBend(this.fight ? this.fight.load : 0, this.charge, !!this.fight);
    drawRod(ctx, ROD_ORIGIN.x, ROD_ORIGIN.y, tipX, tipY, bend, this.tackle, this.fight ? 0.5 : 0);
    if (this.lineOut || this.phase === 'cast') {
      const strain = this.fight ? Math.min(1, this.fight.load) : 0;
      drawLine(ctx, tipX, tipY, floatX, floatY, this.fight ? this.fight.slack : 0.25, strain);
    }

    // aim arc while charging
    if (this.phase === 'aim') this.drawAim(ctx);

    drawHud(ctx, {
      catchCount: this.catchCount,
      tackle: this.tackle,
      spot: this.spot,
      hour: this.hour,
      castsLeft: this.castsLeft,
      dayValue: this.dayValue,
    });

    this.log.drawTicker(ctx, 1010, 150);

    if (this.phase !== 'title') {
      this.board.draw(ctx, 16, 126);
      this.records.draw(ctx, 16, 246);
      this.tide.drawGauge(ctx, 16, 372);
      this.records.drawFresh(ctx, 640, 590);
    }

    if (this.phase === 'fight' && this.fight) drawTension(ctx, this.fight);
    if (this.phase === 'catch' && this.landed) drawCatchCard(ctx, this.landed, this.catchT);

    this.banners.draw(ctx);
    drawHints(ctx, { phase: this.phase });

    if (this.phase === 'title') drawTitle(ctx, { time: this.time, best: this.best });
    if (this.phase === 'dayend') this.log.drawPage(ctx, this.dayPageT, this.tackle);
    this.shop.draw(ctx, this.tackle);

    if (this.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(3,9,13,0.55)';
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#f6ecd4';
      ctx.font = '600 34px "Iowan Old Style", Palatino, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('paused', 640, 350);
      ctx.font = '400 15px "Iowan Old Style", Palatino, Georgia, serif';
      ctx.fillStyle = 'rgba(232,220,192,0.7)';
      ctx.fillText('ESC to go back to the water', 640, 382);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }

  drawAim(ctx) {
    const charge = this.charge;
    const reach = castDistance(this.spot, Math.max(0.08, charge), this.tackle.rodDef);
    // dotted arc from the rod tip out to where the float would land
    ctx.save();
    ctx.strokeStyle = `rgba(255,238,204,${0.18 + charge * 0.4})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    const landX = Math.max(60, Math.min(1240, this.aimX));
    ctx.moveTo(ROD_ORIGIN.x - 90, 560);
    ctx.quadraticCurveTo((ROD_ORIGIN.x + landX) / 2, 380 - charge * 60, landX, WATERLINE_Y + 30);
    ctx.stroke();
    ctx.setLineDash([]);
    // landing marker
    ctx.strokeStyle = `rgba(255,238,204,${0.3 + charge * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(landX, WATERLINE_Y + 34, 16 + charge * 8, 5, 0, 0, TAU);
    ctx.stroke();
    ctx.font = '400 12px "Iowan Old Style", Palatino, Georgia, serif';
    ctx.fillStyle = 'rgba(255,238,204,0.55)';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(reach / 10)} m`, landX, WATERLINE_Y + 58);
    ctx.textAlign = 'left';
    // charge meter on the gunwale
    const w = 220, x = 530, y = 690;
    ctx.fillStyle = 'rgba(6,16,22,0.55)';
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = `rgba(255,222,168,${0.5 + charge * 0.5})`;
    ctx.fillRect(x, y, w * charge, 6);
    ctx.restore();
  }

  drawLineAndFloat(ctx) {
    if (!this.float.visible) return;
    if (this.phase === 'cast') {
      // the float in the air: an arc from the deck to the water
      const k = Math.min(1, this.castT / 0.55);
      const sx = ROD_ORIGIN.x - 90;
      const sy = 556;
      const x = sx + (this.float.x - sx) * k;
      const y = sy + (WATERLINE_Y + 34 - sy) * k - Math.sin(k * Math.PI) * 120;
      ctx.save();
      ctx.fillStyle = '#c8442e';
      ctx.beginPath();
      ctx.arc(x, y, 4.4, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    const y = this.float.y || WATERLINE_Y + 34;
    const dip = this.bite.state === 'nibble' ? this.bite.dip * 0.8 : 0;
    drawFloat(ctx, this.float.x, y, dip, this.bite.biteHeat, this.time);
    const ring = this.bite.ring;
    if (ring.show) drawBiteRing(ctx, this.float.x, y, ring.t);
  }

  drawFish(ctx) {
    if (this.phase === 'fight' && this.hooked) {
      const f = this.hooked;
      const x = this.float.x;
      const y = WATERLINE_Y + 40 + this.water.swellAt(x);
      f.drawShadow(ctx, x, y + 10, 0.4);
      // the fish breaks the surface when the line is loaded hard
      const show = this.fight.load > 0.62;
      if (show) {
        ctx.save();
        const splash = this.fight.load - 0.55;
        ctx.globalAlpha = Math.min(1, splash * 2.4);
        f.draw(ctx, x + Math.sin(this.time * 6) * 6, y + 6, {
          scale: 0.9,
          tilt: -0.5 + Math.sin(this.time * 3) * 0.2,
          t: this.time,
          wiggle: 1.6,
        });
        ctx.strokeStyle = 'rgba(228,244,246,0.55)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(x, y + 6, 34 + i * 13, 6 + i * 2.5, 0, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
      return;
    }
    if (this.phase === 'catch' && this.landed) return; // the card holds it up
    if (this.phase === 'wait' && this.bite.fish && this.bite.state !== 'idle') {
      // a dark shape circling the float: what is down there reading the bait
      const f = this.bite.fish;
      const wobble = Math.sin(this.time * 1.6) * 42;
      f.drawShadow(ctx, this.float.x + wobble, WATERLINE_Y + 96, 0.3);
    }
  }
}

// ---- boot -------------------------------------------------------------------------

const params = new URLSearchParams(globalThis.location?.search ?? '');
const seed = Number(params.get('seed') ?? 1) || 1;
const canvas = document.getElementById('sea');
const game = new Game(canvas, seed);

if (params.has('shot')) applyShot(game, params.get('shot'));
else game.startDay({ keepTackle: true });

const stage = document.getElementById('stage');
const fit = () => {
  const s = Math.min(globalThis.innerWidth / 1280, globalThis.innerHeight / 720);
  canvas.style.width = `${Math.round(1280 * s)}px`;
  canvas.style.height = `${Math.round(720 * s)}px`;
};
fit();
globalThis.addEventListener('resize', fit);

globalThis.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  game.keyDown(e.code);
});
globalThis.addEventListener('keyup', (e) => game.keyUp(e.code));
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  game.aimX = Math.max(60, Math.min(1240, ((e.clientX - r.left) / r.width) * 1280));
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);
  game.draw();
  globalThis.requestAnimationFrame(frame);
}
globalThis.requestAnimationFrame(frame);

globalThis.kelong = game;
globalThis.HORIZON_Y = HORIZON_Y;
globalThis.skyAt = skyAt;
