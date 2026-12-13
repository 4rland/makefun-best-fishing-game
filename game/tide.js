// Tide, wind and cloud. The sea is not the same water twice in one day: the tide turns
// around noon and moves the current, the wind swings after the heat of the day, and cloud
// cover changes how willing anything is to take a bait. tide.js owns those three curves and
// paints them over the water; main.js asks it how hard a fish is likely to bite.
export class Tide {
  constructor(seed = 1) {
    this.seed = seed;
    this.t = 0;
    this.phase = 0.5;
    this.windX = 0.3;
    this.cloud = 0.25;
    this.biteFactor = 1;
    this.birds = this.makeBirds();
    this.clouds = this.makeClouds();
  }

  makeBirds() {
    const birds = [];
    for (let i = 0; i < 5; i++) {
      birds.push({
        x: (i * 263 + 90) % 1280,
        y: 90 + ((i * 71) % 150),
        speed: 9 + (i % 3) * 4,
        flap: i * 0.7,
      });
    }
    return birds;
  }

  makeClouds() {
    const clouds = [];
    for (let i = 0; i < 7; i++) {
      clouds.push({
        x: (i * 197 + 40) % 1400,
        y: 60 + ((i * 53) % 190),
        w: 120 + ((i * 37) % 160),
        h: 26 + ((i * 11) % 26),
        drift: 3 + (i % 4) * 2,
      });
    }
    return clouds;
  }

  /** Tide runs from low at dawn to high a little after the sun is up, then back out. */
  tideAt(hour) {
    const x = (hour - 5.5) / 13.2;
    return 0.5 - Math.cos(x * Math.PI * 2) * 0.42;
  }

  windAt(hour) {
    const x = (hour - 5.5) / 13.2;
    return Math.sin(x * Math.PI * 1.15 + 0.4) * 0.8;
  }

  cloudAt(hour, seedShift = 0) {
    const x = (hour - 5.5) / 13.2;
    const a = Math.sin(x * 5.1 + this.seed * 0.7 + seedShift);
    const b = Math.cos(x * 2.3 + this.seed * 0.31);
    return Math.max(0, Math.min(1, 0.34 + a * 0.26 + b * 0.18));
  }

  update(dt, hour) {
    this.t += dt;
    this.phase = this.tideAt(hour);
    this.windX = this.windAt(hour);
    this.cloud = this.cloudAt(hour);
    // slack water around the turn of the tide, and heavy cloud, both slow the bite down;
    // a fast-running tide with the wind behind it is when the fish feed.
    const slack = 1 - Math.abs(this.phase - 0.5) * 0.7;
    const run = 0.55 + Math.abs(this.windX) * 0.5;
    const dull = 1 - this.cloud * 0.22;
    this.biteFactor = Math.max(0.62, Math.min(1.45, (slack + run) * 0.62 * dull));
  }

  label() {
    if (this.phase > 0.82) return 'high water';
    if (this.phase < 0.18) return 'low water';
    if (Math.abs(this.phase - 0.5) < 0.08) return 'slack water';
    return this.phase > 0.5 ? 'tide ebbing' : 'tide making';
  }

  windLabel() {
    const v = Math.abs(this.windX);
    const dir = this.windX >= 0 ? 'offshore' : 'onshore';
    if (v > 0.65) return `fresh ${dir}`;
    if (v > 0.3) return `${dir} breeze`;
    return 'still air';
  }

  /** Clouds and birds, drawn over the sea and under everything the angler holds. */
  draw(ctx, hour, width = 1280) {
    ctx.save();
    const warmth = hour < 7 ? 0.22 : hour > 17 ? 0.3 : 0.12;
    ctx.fillStyle = `rgba(246, 238, 226, ${0.10 + this.cloud * 0.16})`;
    for (const c of this.clouds) {
      const x = ((c.x + this.t * c.drift * (0.4 + Math.abs(this.windX))) % (width + 320)) - 160;
      ctx.beginPath();
      ctx.ellipse(x, c.y, c.w, c.h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + c.w * 0.45, c.y - c.h * 0.4, c.w * 0.55, c.h * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(30, 36, 44, ${warmth + 0.18})`;
    ctx.lineWidth = 1.4;
    for (const b of this.birds) {
      const x = ((b.x + this.t * b.speed) % (width + 120)) - 60;
      const flap = Math.sin(this.t * 6 + b.flap) * 4;
      ctx.beginPath();
      ctx.moveTo(x - 7, b.y + flap);
      ctx.quadraticCurveTo(x - 3, b.y - 2, x, b.y);
      ctx.quadraticCurveTo(x + 3, b.y - 2, x + 7, b.y + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** A small tide gauge on the deck rail: the day's water as a line that rises and falls. */
  drawGauge(ctx, x, y, hour) {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 16, 24, 0.45)';
    ctx.fillRect(x, y, 148, 44);
    ctx.strokeStyle = 'rgba(244, 226, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, 147, 43);
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244, 226, 184, 0.68)';
    ctx.fillText(this.label(), x + 10, y + 16);
    ctx.fillText(this.windLabel(), x + 10, y + 32);
    // the day's tide curve, with the now marker walking along it
    ctx.strokeStyle = 'rgba(140, 200, 220, 0.55)';
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const h = 5.5 + (i / 40) * 13.2;
      const px = x + 96 + (i / 40) * 44;
      const py = y + 30 - this.tideAt(h) * 18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    const markX = x + 96 + ((hour - 5.5) / 13.2) * 44;
    const markY = y + 30 - this.tideAt(hour) * 18;
    ctx.fillStyle = '#f4e2b8';
    ctx.beginPath();
    ctx.arc(markX, markY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
