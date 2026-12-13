// fight.js — the reel and the line.
//
// Once the hook is set the fish is a weight on a line with a breaking load. Holding reel
// brings it in and loads the line; letting go eases the load but lets the fish run back out.
// The rod's strain is the ceiling: past it the line frays, and a frays-to-nothing line parts
// and takes the fish with it. This module owns the distance, the tension and the outcome.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Fight {
  constructor(fish, tackle) {
    this.fish = fish;
    this.tackle = tackle;
    this.distance = 1; // 1 = far out, 0 = at the gunwale
    this.tension = 0.18;
    this.strain = 0.0; // 0..1, how far the line has been pushed past its load
    this.stamina = 1; // the fish tires
    this.t = 0;
    this.state = 'fighting'; // fighting | landed | lost
    this.lostWhy = null;
    this.slack = 0;
  }

  get strainLimit() {
    return this.tackle.strain;
  }

  /** 0..1 for the meter; over 1 the line is being killed. */
  get load() {
    return this.tension / this.strainLimit;
  }

  update(dt, reeling) {
    if (this.state !== 'fighting') return this.state;
    this.t += dt;
    const pull = this.fish.update(dt, this.stamina);

    // A fish runs hardest when it is fresh and far away.
    const surge = pull * (0.55 + this.distance * 0.7);
    const reelForce = reeling ? 0.42 * this.tackle.reelSpeed : 0;

    // Tension moves by what pulls (the fish) minus what gives (the drag, the rod's spring).
    const target = clamp(pull * 1.55 + reelForce * 1.35, 0.05, 3.4);
    this.tension += (target - this.tension) * Math.min(1, dt * (reeling ? 4.2 : 2.4));
    this.tension = clamp(this.tension, 0, 3.6);

    // Distance closes only while the line is loaded but not over its load.
    const over = this.tension / this.strainLimit;
    const margin = 1 - over;
    if (reeling && margin > -0.12) {
      this.distance -= dt * (0.13 + this.tackle.reelSpeed * 0.1) * Math.max(0.15, margin);
    } else if (!reeling) {
      this.distance += dt * 0.1 * (0.4 + surge);
    }
    this.distance = clamp(this.distance, 0, 1.25);
    this.slack = reeling ? 0 : clamp(0.4 + this.distance * 0.6, 0, 1);

    // Past the load the line frays; ease off and it recovers slowly.
    if (over > 1) {
      this.strain += dt * (over - 1) * 0.85;
    } else {
      this.strain -= dt * 0.22 * (1 - over);
    }
    this.strain = clamp(this.strain, 0, 1.2);

    // Trying to haul a fish that is still strong frays the line too.
    this.stamina = clamp(this.stamina - dt * (0.05 + Math.max(0, over) * 0.16), 0.15, 1);

    if (this.strain >= 1) {
      this.state = 'lost';
      this.lostWhy = 'the line parted';
      return this.state;
    }
    if (this.distance <= 0.015) {
      this.state = 'landed';
      return this.state;
    }
    // Give it too much slack for too long and it shakes the hook.
    if (this.tension < 0.12 && this.t > 3 && this.stamina > 0.5) {
      this.slack += dt;
      if (this.slack > 2.6) {
        this.state = 'lost';
        this.lostWhy = 'it shook the hook in the slack line';
      }
    } else {
      this.slack = 0;
    }
    return this.state;
  }
}
