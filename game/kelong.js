// Kelong Biru — the angler and the day.
//
// One game state, turned from dawn to dusk: aim, cast, wait, strike, fight, catch, and the
// page at the end of the day. The picture is sea.js, the panels panel.js, the rules
// tackle.js, the record daylog.js; the tide, the board and the season's bests are their own
// files. This one owns the clock and asks each of them its question.

import { SPOTS, Tackle, pickSpecies, rollWeight, priceOf, SPECIES_BY_ID, RODS, LURES } from './tackle.js';
import { Sea, drawRod, drawLine, drawFloat, drawFishShadow, WATERLINE_Y, HORIZON_Y, W, H, TAU } from './sea.js';
import {
  drawHud,
  drawTension,
  drawCatchCard,
  drawHints,
  drawTitle,
  drawShop,
  drawPaused,
  Banners,
} from './panel.js';
import { DayLog, bandOf, loadSave, recordDay } from './daylog.js';
import { Tide } from './tide.js';
import { Board } from './board.js';
import { Records } from './records.js';

const DAY_START = 5.9;
const DAY_END = 18.7;
const ROD_ORIGIN = { x: 1148, y: 712 };

/** A small seeded generator, so a shot of the game is the same shot every time. */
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

/** The fish on the hook: what it weighs, how hard it pulls, and how it behaves. */
class Fish {
  constructor(species, rng) {
    this.species = species;
    this.kg = rollWeight(species, rng);
    this.value = priceOf(species, this.kg);
    this.band = bandOf(species, this.kg);
    this.strength = species.strength * (0.82 + (this.kg / species.kg[1]) * 0.55);
    this.behaviour = species.fight;
  }
}

/** The fight: reel to gain line, give line when the strain gets dangerous, land it. */
class Fight {
  constructor(fish, tackle) {
    this.fish = fish;
    this.tackle = tackle;
    this.distance = 1;
    this.load = 0.18;
    this.progress = 0;
    this.slack = 0.2;
    this.safeZone = 0.34;
    this.t = 0;
    this.lostWhy = null;
    this.jerk = 0;
  }

  update(dt, reeling) {
    this.t += dt;
    const power = this.fish.strength / Math.max(0.85, this.tackle.rodDef.power);
    const pull = power * (0.55 + 0.45 * Math.sin(this.t * (this.fish.behaviour === 'run' ? 2.6 : 1.4)));
    this.jerk = Math.sin(this.t * 7.5) * 0.06 * power;

    if (reeling) {
      this.load += (0.5 + pull * 0.55) * dt;
      this.progress += (0.3 + 0.5 / Math.max(1, power)) * dt;
      this.slack = Math.max(0, this.slack - dt * 0.5);
    } else {
      this.load -= (0.62 + this.slack) * dt;
      this.progress -= 0.07 * dt;
      this.slack = Math.min(0.7, this.slack + dt * 0.42);
    }
    this.load = Math.max(0.02, this.load + this.jerk * dt);
    this.progress = Math.max(0, Math.min(1, this.progress));
    this.distance = 1 - this.progress * 0.92;

    if (this.load >= 1) {
      this.lostWhy = 'the line went — too much strain';
      return 'lost';
    }
    if (this.progress >= 1) return 'landed';
    if (this.load < 0.06 && this.t > 3.2) {
      this.lostWhy = 'the hook pulled free in slack line';
      return 'lost';
    }
    return null;
  }
}

export class Game {
  constructor(canvas, seed = 1) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.seed = seed;
    this.rng = mulberry32(seed * 7919 + 13);
    this.sea = new Sea(seed);
    this.tide = new Tide(seed);
    this.board = new Board();
    this.records = new Records();
    this.log = new DayLog();
    this.banners = new Banners();
    this.restored = loadSave();
    this.tackle = Tackle.fromJSON(this.restored?.tackle);
    this.best = this.restored?.best ?? null;

    this.phase = 'title';
    this.spotIndex = 0;
    this.hour = DAY_START;
    this.time = 0;
    this.catchCount = 0;
    this.castsUsed = 0;
    this.dayNo = 0;
    this.charge = 0;
    this.charging = false;
    this.reeling = false;
    this.paused = false;
    this.freeze = false;

    this.float = { x: 760, y: WATERLINE_Y + 34, dist: 520, depth: 0.4, visible: false };
    this.castT = 0;
    this.hooked = null;
    this.fight = null;
    this.landed = null;
    this.catchT = 0;
    this.settleT = 0;
    this.waitT = 0;
    this.biteIn = 0;
    this.biteWindow = 0;
    this.biteTaps = 0;
    this.tapT = 0;
    this.dayPageT = 0;
    this.aimX = 760;
    this.shopOpen = false;
    this.shopMessage = '';
  }

  get spot() {
    return SPOTS[this.spotIndex];
  }

  get castsLeft() {
    return Math.max(0, this.spot.casts - this.castsUsed);
  }

  rodOrigin() {
    return ROD_ORIGIN;
  }

  clockLabel() {
    const hh = Math.floor(this.hour);
    const mm = Math.floor((this.hour - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  // ---- the day -----------------------------------------------------------------------

  startDay() {
    this.log.reset();
    this.banners.items.length = 0;
    this.phase = 'aim';
    this.hour = DAY_START;
    this.catchCount = 0;
    this.castsUsed = 0;
    this.charge = 0;
    this.charging = false;
    this.float.visible = false;
    this.hooked = null;
    this.fight = null;
    this.landed = null;
    this.catchT = 0;
    this.dayPageT = 0;
    this.settleT = 0;
    this.dayNo += 1;
    this.board.start(this.dayNo, this.rng);
    this.banners.push(`${this.spot.name} — ${this.spot.tag}`, 'plain', 640, 250);
  }

  setSpot(index) {
    if (this.phase !== 'aim' && this.phase !== 'wait') return;
    if (index < 0 || index >= SPOTS.length || index === this.spotIndex) return;
    this.spotIndex = index;
    this.sea.setSpot(this.spot);
    this.castsUsed = 0;
    this.reelIn();
    this.banners.push(`${this.spot.name} — ${this.spot.tag}`, 'plain', 640, 250);
  }

  reelIn() {
    this.float.visible = false;
    this.hooked = null;
    this.fight = null;
    this.phase = 'aim';
    this.biteIn = 0;
    this.biteWindow = 0;
  }

  // ---- cast, wait, strike ------------------------------------------------------------

  releaseCast() {
    if (this.phase !== 'aim' || this.castsLeft <= 0) return;
    const charge = Math.max(0.1, this.charge);
    this.castsUsed += 1;
    const [near, far] = this.spot.reach;
    const reach = (near + (far - near) * charge) * this.tackle.rodDef.reach;
    this.float.x = Math.max(70, Math.min(1220, 520 + (this.aimX - 520) * 0.5 + reach * 0.28));
    this.float.y = WATERLINE_Y + 34;
    this.float.dist = reach;
    this.float.visible = true;
    this.castT = 0;
    this.charge = 0;
    this.charging = false;
    this.phase = 'cast';
    this.banners.push(charge > 0.82 ? 'a long cast — the far water' : 'cast', 'plain', this.float.x, 330);
  }

  /** The wait: something finds the bait after a while, taps, then takes it. */
  beginWaiting() {
    const [near, far] = this.spot.reach;
    const depth = Math.max(0, Math.min(1, (this.float.dist - near) / Math.max(1, far - near)));
    this.float.depth = depth;
    const species = pickSpecies(this.spot.id, this.hour, depth + this.tackle.lureDef.depthBias, this.rng, this.tackle.rarity);
    this.pending = new Fish(species, this.rng);
    const pressure = Math.max(0.4, Math.min(1.5, this.tide.biteFactor));
    this.biteIn = (2.4 + this.rng() * 5.2) / pressure;
    this.waitT = 0;
    this.biteTaps = this.rng() < 0.5 ? 1 : 2;
    this.biteWindow = 0;
    this.tapT = 0;
    this.phase = 'wait';
    this.banners.push('the bait is down', 'plain', this.float.x, 400);
  }

  strike() {
    if (this.biteWindow > 0) {
      this.beginFight(this.pending);
      this.banners.push('hooked!', 'good', this.float.x, 360);
      return;
    }
    if (this.biteIn > 0.6) {
      this.banners.push('struck too early — it let go', 'bad', this.float.x, 380);
    } else {
      this.banners.push('too late — the bait came back bare', 'bad', this.float.x, 380);
    }
    this.settleT = 1.5;
    this.phase = 'settle';
  }

  beginFight(fish) {
    this.hooked = fish;
    this.fight = new Fight(fish, this.tackle);
    this.phase = 'fight';
  }

  landCatch() {
    const fish = this.hooked;
    if (!fish) return;
    const row = this.log.add(fish, this.spot.name, this.hour, this.castsUsed);
    this.tackle.coins += fish.value;
    this.catchCount += 1;
    this.landed = fish;
    this.catchT = 0;
    this.phase = 'catch';
    this.banners.push(`${fish.species.name} · ${fish.kg.toFixed(2)} kg`, 'gold', 640, 420);
    if (this.records.record(fish)) this.banners.push(`best ${fish.species.name} yet`, 'good', 640, 452);
    return row;
  }

  endDay() {
    if (this.phase === 'dayend') return;
    this.phase = 'dayend';
    this.dayPageT = 0;
    this.float.visible = false;
    this.hooked = null;
    this.fight = null;
    const bonus = this.board.settle({ entries: this.log.entries, value: this.log.total });
    if (bonus > 0) this.tackle.coins += bonus;
    const next = recordDay(this.restored, { value: this.log.total, catches: this.log.count, hour: this.hour }, this.tackle);
    this.restored = next;
    this.best = next.best;
  }

  // ---- input -------------------------------------------------------------------------

  keyDown(code) {
    if (this.freeze) return;
    if (this.shopOpen) {
      this.shopKey(code);
      return;
    }
    switch (code) {
      case 'Enter':
        if (this.phase === 'title' || this.phase === 'dayend') this.startDay();
        break;
      case 'Space':
        if (this.phase === 'aim') this.charging = true;
        else if (this.phase === 'wait') this.strike();
        else if (this.phase === 'fight') this.reeling = true;
        break;
      case 'KeyR':
        if (this.phase === 'wait' || this.phase === 'cast') this.reelIn();
        break;
      case 'KeyS':
        if (this.phase === 'aim' || this.phase === 'wait') this.shopOpen = true;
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

  shopKey(code) {
    if (code === 'KeyS' || code === 'Escape') {
      this.shopOpen = false;
      return;
    }
    const rodIndex = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
    const lureIndex = ['Digit4', 'Digit5', 'Digit6'].indexOf(code);
    if (rodIndex >= 0) {
      const rod = RODS[rodIndex];
      if (this.tackle.owned.has(rod.id)) {
        this.tackle.rodId = rod.id;
        this.shopMessage = `${rod.name} in hand`;
      } else if (this.tackle.buyRod(rod.id)) {
        this.shopMessage = `${rod.name} bought for ${rod.cost} c`;
      } else {
        this.shopMessage = `not enough in the tin for ${rod.name}`;
      }
    } else if (lureIndex >= 0) {
      const lure = LURES[lureIndex];
      if (this.tackle.buyLure(lure.id)) this.shopMessage = `${lure.name} on the hook`;
      else this.shopMessage = `not enough in the tin for ${lure.name}`;
    }
  }

  aimic(dx) {
    this.aimX = Math.max(560, Math.min(1200, this.aimX + dx));
  }

  // ---- the frame ---------------------------------------------------------------------

  update(dt) {
    this.time += dt;
    this.sea.setSpot(this.spot);
    this.sea.hour = this.hour;
    this.sea.update(dt);
    this.banners.update(dt);
    this.log.update(dt);
    this.records.update(dt);
    this.board.update(dt);
    this.tide.update(dt, this.hour);
    if (this.freeze) return;
    if (this.paused || this.shopOpen) return;

    if (this.phase !== 'title' && this.phase !== 'dayend') {
      this.hour = Math.min(DAY_END, this.hour + dt * 0.021);
    }

    if (this.phase === 'aim' && this.charging) {
      this.charge = Math.min(1, this.charge + dt * 0.85);
    }

    if (this.phase === 'cast') {
      this.castT += dt;
      if (this.castT > 0.55) {
        this.float.y = WATERLINE_Y + 34;
        this.beginWaiting();
      }
    }

    if (this.phase === 'wait') {
      this.waitT += dt;
      if (this.biteIn > 0) {
        this.biteIn -= dt;
        if (this.biteIn <= 0) {
          this.biteWindow = Math.max(0.5, 1.25 - (this.pending?.strength ?? 1) * 0.14);
          this.banners.push('under!', 'gold', this.float.x, 384);
        }
      } else if (this.biteWindow > 0) {
        this.biteWindow -= dt;
        if (this.biteWindow <= 0) {
          this.banners.push('it spat the bait', 'bad', this.float.x, 392);
          this.settleT = 1.3;
          this.phase = 'settle';
        }
      } else if (this.biteTaps > 0) {
        this.tapT += dt;
        if (this.tapT > 0.7) {
          this.tapT = 0;
          this.biteTaps -= 1;
          this.banners.push('tap — hold', 'plain', this.float.x, 396);
        }
      }
      if (this.float.visible) {
        this.float.x = Math.max(50, Math.min(1240, this.float.x + this.sea.driftAt(this.float.x) * dt * 0.6));
        this.float.y = WATERLINE_Y + 34 + this.sea.swellAt(this.float.x);
      }
    }

    if (this.phase === 'fight' && this.fight) {
      const outcome = this.fight.update(dt, this.reeling);
      this.float.x = Math.max(80, Math.min(1220, this.float.x + (640 - this.float.x) * dt * 0.3));
      this.float.y = WATERLINE_Y + 26 + this.sea.swellAt(this.float.x);
      this.float.dist = 380 + this.fight.distance * 620;
      if (outcome === 'landed') this.landCatch();
      else if (outcome === 'lost') {
        this.banners.push(this.fight.lostWhy, 'bad', this.float.x, 380);
        this.hooked = null;
        this.fight = null;
        this.settleT = 1.7;
        this.phase = 'settle';
      }
    }

    if (this.phase === 'catch') {
      this.catchT += dt;
      if (this.catchT > 3.4) {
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

    if (this.phase !== 'title' && this.phase !== 'dayend' && this.phase !== 'catch' && (this.hour >= DAY_END || (this.castsLeft <= 0 && this.phase === 'aim'))) {
      this.endDay();
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    this.sea.hour = this.hour;
    this.sea.draw(ctx);
    this.tide.draw(ctx, this.hour);

    this.drawUnderWater(ctx);

    const floatX = this.float.visible ? this.float.x : 780;
    const floatY = this.float.visible ? this.float.y : WATERLINE_Y + 30;
    const tipX = Math.min(1150, Math.max(400, floatX + 236));
    const bend = this.fight ? Math.min(1, this.fight.load) : this.charge;
    const tipY = 470 - bend * 74;
    drawRod(ctx, ROD_ORIGIN.x, ROD_ORIGIN.y, tipX, tipY, bend, this.tackle, this.fight ? 0.5 : 0);

    if (this.float.visible && this.phase !== 'title' && this.phase !== 'dayend') {
      const strain = this.fight ? Math.min(1, this.fight.load) : 0;
      drawLine(ctx, tipX, tipY, floatX, floatY, this.fight ? this.fight.slack : 0.3, strain);
      drawFloat(ctx, floatX, floatY, this.sea.swellAt(floatX) * 0.5, this.biteWindow > 0 ? 1 : 0, this.time);
    }

    if (this.phase === 'aim') this.drawAim(ctx);

    if (this.phase !== 'title') {
      drawHud(ctx, {
        catchCount: this.catchCount,
        tackle: this.tackle,
        spot: this.spot,
        hour: this.hour,
        castsLeft: this.castsLeft,
        dayValue: this.log.total,
      });
      this.board.draw(ctx, 16, 132);
      this.records.draw(ctx, 16, 252);
      this.log.drawTicker(ctx, 1010, 150);
      this.tide.drawGauge(ctx, 16, 378);
      this.records.drawFresh(ctx, 640, 590);
    }

    if (this.phase === 'fight' && this.fight) drawTension(ctx, this.fight);
    if (this.phase === 'catch' && this.landed) drawCatchCard(ctx, this.landed, this.catchT);

    this.banners.draw(ctx);
    if (this.phase !== 'title') drawHints(ctx, { phase: this.phase });

    if (this.phase === 'title') drawTitle(ctx, { time: this.time, best: this.best });
    if (this.phase === 'dayend') this.log.drawPage(ctx, this.dayPageT, this.tackle, this.board);
    drawShop(ctx, { open: this.shopOpen, message: this.shopMessage }, this.tackle, RODS, LURES);
    if (this.paused) drawPaused(ctx);
  }

  /** The fish under the float: a shadow on the way in, a shape on the hook. */
  drawUnderWater(ctx) {
    if (this.phase === 'fight' && this.hooked) {
      drawFishShadow(ctx, this.float.x, this.float.y, this.hooked.species, this.hooked.kg, this.time, true);
      return;
    }
    if (this.phase === 'wait' && this.biteIn > 0 && this.biteIn < 1.2 && this.pending) {
      drawFishShadow(ctx, this.float.x + 26, this.float.y + 10, this.pending.species, this.pending.kg, this.time, false);
    }
  }

  drawAim(ctx) {
    const charge = this.charge;
    const [near, far] = this.spot.reach;
    const reach = (near + (far - near) * Math.max(0.1, charge)) * this.tackle.rodDef.reach;
    const landX = Math.max(70, Math.min(1220, 520 + (this.aimX - 520) * 0.5 + reach * 0.28));
    ctx.save();
    ctx.strokeStyle = `rgba(255,238,204,${0.18 + charge * 0.42})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(ROD_ORIGIN.x - 90, 560);
    ctx.quadraticCurveTo((ROD_ORIGIN.x + landX) / 2, 380 - charge * 60, landX, WATERLINE_Y + 30);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255,238,204,${0.3 + charge * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(landX, WATERLINE_Y + 34, 16 + charge * 8, 5, 0, 0, TAU);
    ctx.stroke();
    ctx.font = '400 12px "Iowan Old Style", Palatino, Georgia, serif';
    ctx.fillStyle = 'rgba(255,238,204,0.55)';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(reach / 10)} m`, landX, WATERLINE_Y + 58);
    ctx.textAlign = 'left';

    const w = 220;
    const x = 530;
    const y = 690;
    ctx.fillStyle = 'rgba(9,16,24,0.55)';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = charge > 0.85 ? '#e6b352' : '#7fc4a0';
    ctx.fillRect(x, y, w * charge, 10);
    ctx.restore();
  }
}

/** Boot: a canvas, a game, and the browser's frames. */
export function boot(canvas) {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') ?? 1) || 1;
  const game = new Game(canvas, seed);
  globalThis.kelong = game;

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) game.aimic(e.code === 'ArrowRight' ? 22 : -22);
    game.keyDown(e.code);
    if (['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => game.keyUp(e.code));

  const shot = params.get('shot');
  if (shot) applyShot(game, shot);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}

/** The four states the entry's screenshots are taken in, built the same way every run. */
export function applyShot(game, shot) {
  game.startDay();
  const stage = (spotIndex, hour) => {
    game.spotIndex = spotIndex;
    game.hour = hour;
    game.sea.setSpot(game.spot);
    game.tide.update(0, hour);
  };

  if (shot === 'start') {
    game.phase = 'title';
    game.freeze = true;
    return;
  }

  if (shot === 'cast') {
    stage(0, 7.4);
    game.aimX = 780;
    game.charge = 0.55;
    game.releaseCast();
    game.castT = 0.6;
    game.float.y = WATERLINE_Y + 34;
    game.beginWaiting();
    game.biteIn = 3.2;
    game.freeze = true;
    return;
  }

  if (shot === 'fight') {
    stage(2, 17.6);
    game.float = { x: 812, y: WATERLINE_Y + 30, dist: 980, depth: 0.8, visible: true };
    const species = SPECIES_BY_ID.get('mahkota');
    const fish = new Fish(species, () => 0.92);
    game.pending = fish;
    game.beginFight(fish);
    game.fight.progress = 0.58;
    game.fight.load = 0.52;
    game.fight.distance = 1 - 0.58 * 0.92;
    game.fight.t = 2.2;
    game.landed = fish;
    game.freeze = true;
    return;
  }

  if (shot === 'log') {
    stage(1, 18.6);
    const rolls = [
      ['kakap', 1.9, 9.2, 'Selat Kecil'],
      ['tenggiri', 4.2, 11.4, 'Selat Kecil'],
      ['kerapu', 5.1, 14.1, 'Tebing Dalam'],
      ['sunu', 6.8, 16.2, 'Tebing Dalam'],
      ['mahkota', 8.4, 17.6, 'Tebing Dalam'],
    ];
    for (const [id, kg, hour, spotName] of rolls) {
      const species = SPECIES_BY_ID.get(id);
      const fish = { species, kg, value: priceOf(species, kg), band: bandOf(species, kg) };
      game.hour = hour;
      game.log.add(fish, spotName, hour, 3);
    }
    game.hour = 18.6;
    game.catchCount = game.log.count;
    game.tackle.coins = 128;
    game.board.settle({ entries: game.log.entries, value: game.log.total });
    game.phase = 'dayend';
    game.dayPageT = 0.9;
    game.freeze = true;
  }
}

export { Fish, Fight, DAY_START, DAY_END, ROD_ORIGIN, HORIZON_Y };
