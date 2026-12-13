// The board: three jobs chalked up on the boat's plank each morning, paid out of the tin
// when the day ends. They are what turns a pile of fish into a plan — one is about weight,
// one is about a species, one is about the water you fished.
const TEMPLATES = [
  {
    id: 'weight',
    make: (seeded) => {
      const kg = 2 + Math.floor(seeded() * 5);
      return {
        text: `Land a fish over ${kg} kg`,
        reward: 12 + kg * 4,
        test: (day) => day.entries.some((e) => e.fish.kg >= kg),
      };
    },
  },
  {
    id: 'count',
    make: (seeded) => {
      const n = 2 + Math.floor(seeded() * 3);
      return {
        text: `Bring in ${n} fish`,
        reward: 10 + n * 6,
        test: (day) => day.entries.length >= n,
      };
    },
  },
  {
    id: 'species',
    make: (seeded) => {
      const names = ['Kakap', 'Kerapu', 'Tenggiri', 'Baronang', 'Cakalang', 'Sunu'];
      const name = names[Math.floor(seeded() * names.length)];
      return {
        text: `Catch a ${name}`,
        reward: 26,
        test: (day) => day.entries.some((e) => e.fish.species.name === name),
      };
    },
  },
  {
    id: 'spots',
    make: (seeded) => {
      const n = 2;
      return {
        text: `Fish ${n} different spots`,
        reward: 18,
        test: (day) => new Set(day.entries.map((e) => e.spotName)).size >= n,
      };
    },
  },
  {
    id: 'value',
    make: (seeded) => {
      const c = 40 + Math.floor(seeded() * 60);
      return {
        text: `Sell ${c} c of fish`,
        reward: Math.round(c * 0.4),
        test: (day) => day.entries.reduce((a, e) => a + e.fish.value, 0) >= c,
      };
    },
  },
  {
    id: 'hour',
    make: (seeded) => {
      const late = seeded() > 0.5;
      return {
        text: late ? 'Land one after 16h' : 'Land one before 8h',
        reward: 20,
        test: (day) => day.entries.some((e) => (late ? e.hour >= 16 : e.hour <= 8)),
      };
    },
  },
];

export class Board {
  constructor() {
    this.jobs = [];
    this.day = 0;
    this.paid = 0;
    this.justPaid = null;
    this.paidT = 0;
  }

  /** Chalk up a fresh board; the day's seed keeps it the same on a replayed day. */
  start(dayNumber, seeded = Math.random) {
    this.day = dayNumber;
    this.paid = 0;
    this.justPaid = null;
    const pool = TEMPLATES.slice();
    const chosen = [];
    while (chosen.length < 3 && pool.length) {
      const i = Math.floor(seeded() * pool.length);
      chosen.push(pool.splice(i, 1)[0]);
    }
    this.jobs = chosen.map((tpl) => {
      const job = tpl.make(seeded);
      return { ...job, id: tpl.id, done: false };
    });
  }

  /** Called with the whole log once the day is over: pays what the day earned. */
  settle(day) {
    let paid = 0;
    for (const job of this.jobs) {
      if (job.done) continue;
      if (job.test(day)) {
        job.done = true;
        paid += job.reward;
      }
    }
    this.paid = paid;
    this.justPaid = paid > 0 ? paid : null;
    this.paidT = 2.6;
    return paid;
  }

  update(dt) {
    if (this.paidT > 0) this.paidT -= dt;
  }

  draw(ctx, x, y) {
    if (!this.jobs.length) return;
    const w = 236;
    const h = 30 + this.jobs.length * 26;
    ctx.save();
    ctx.fillStyle = 'rgba(9, 16, 24, 0.5)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(244, 226, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244, 226, 184, 0.6)';
    ctx.fillText("today's board", x + 10, y + 17);
    this.jobs.forEach((job, i) => {
      const ly = y + 38 + i * 26;
      ctx.fillStyle = job.done ? 'rgba(150, 210, 170, 0.95)' : 'rgba(246, 236, 214, 0.86)';
      ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(`${job.done ? '✓' : '·'} ${job.text}`, x + 10, ly);
      ctx.fillStyle = 'rgba(244, 226, 184, 0.55)';
      ctx.fillText(`${job.reward} c`, x + w - 44, ly);
    });
    ctx.restore();
  }
}
