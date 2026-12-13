// bite.js — reading the bite.
//
// A fish does not take the bait at once. It taps it: one, two, three small dips of the float
// while it makes up its mind. Strike on a tap and it is gone. When it finally takes the bait
// the float goes under and stays under for a window that belongs to the species — strike
// inside that window and the hook sets; strike after it and the bait comes back bare. This
// module owns only that timeline and the events it reports. It never moves the float.

/** Seconds before a fish shows any interest, at a place with this much gear on the water. */
export const IDLE_RANGE = [2.2, 7.0];

export class Bite {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = 'idle'; // idle | nibble | bite | done
    this.fish = null;
    this.timer = 0;
    this.nibbleLeft = 0;
    this.nibblePulse = 0; // 0..1, the float's dip, for the draw
    this.biteLeft = 0;
    this.window = 0;
    this.strikes = 0;
    this.events = []; // drained by main.js each frame
  }

  /** Any interest yet? 0 with no fish, the pulse while it taps. */
  get dip() {
    return this.nibblePulse;
  }

  /** 1 at the instant the float goes under, falling to 0 as the window runs out. */
  get biteHeat() {
    if (this.state !== 'bite' || this.window <= 0) return 0;
    return Math.max(0, this.biteLeft / this.window);
  }

  get busy() {
    return this.state !== 'idle';
  }

  /**
   * Begin waiting on a cast. `rng` is the game's seeded generator, `hookWindow` the extra
   * seconds a better hook buys, `patience` shortens the wait (a bait in the right spot).
   */
  begin(rng, hookWindow = 0, patience = 1) {
    this.reset();
    this.state = 'nibble';
    this.rng = rng;
    this.hookWindow = hookWindow;
    this.timer = (IDLE_RANGE[0] + rng() * (IDLE_RANGE[1] - IDLE_RANGE[0])) * patience;
    this.patience = patience;
  }

  /** The fish that came to look. Its nibble count and window shape the timeline. */
  attach(fish) {
    this.fish = fish;
    const [lo, hi] = fish.species.nibbles;
    this.nibbleLeft = lo + Math.floor((this.rng ? this.rng() : Math.random()) * (hi - lo + 1));
  }

  update(dt) {
    this.nibblePulse = Math.max(0, this.nibblePulse - dt * 4.2);
    if (this.state === 'idle' || this.state === 'done') return;

    if (this.state === 'nibble') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (!this.fish) {
          this.events.push({ type: 'look' }); // something came and went — bait still out
          this.state = 'done';
          return;
        }
        if (this.nibbleLeft > 0) {
          this.nibbleLeft -= 1;
          this.nibblePulse = 1;
          this.timer = 0.42 + (this.rng ? this.rng() : 0.5) * 0.75;
          this.events.push({ type: 'nibble' });
        } else {
          this.state = 'bite';
          this.window = this.fish.biteWindow + this.hookWindow;
          this.biteLeft = this.window;
          this.events.push({ type: 'bite' });
        }
      }
      return;
    }

    if (this.state === 'bite') {
      this.biteLeft -= dt;
      if (this.biteLeft <= 0) {
        this.state = 'done';
        this.events.push({ type: 'spit' });
      }
    }
  }

  /**
   * The strike. Returns the read, never a score: 'early' while the fish is only tapping,
   * 'hooked' inside the window, 'late' once the window has gone, 'none' if nothing is there.
   */
  strike() {
    this.strikes += 1;
    if (this.state === 'nibble') {
      this.state = 'done';
      return 'early';
    }
    if (this.state === 'bite') {
      this.state = 'done';
      return this.biteLeft > 0 ? 'hooked' : 'late';
    }
    return 'none';
  }

  /** How much of the window is left, for the ring drawn around the float. */
  get ring() {
    return { show: this.state === 'bite', t: this.biteHeat };
  }
}
