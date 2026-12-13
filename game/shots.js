// shots.js — the four frames this game is photographed in.
//
// Each entry puts the game into a fixed state and stops the clock, so a screenshot is the
// same frame every time it is taken. They are states a player reaches by playing: the title,
// a cast waiting on the water, a fish being fought at the line's limit, and the day's page.
// Nothing here is part of play; the game only runs this when the page is opened with ?shot=.

import { SPECIES_BY_ID } from './fish.js';

export const SHOTS = [
  { name: 'start', query: '?shot=start&seed=1', caption: 'title' },
  { name: 'cast', query: '?shot=cast&seed=1', caption: 'a cast waiting on the water' },
  { name: 'fight', query: '?shot=fight&seed=1', caption: 'a heavy fish on a loaded line' },
  { name: 'log', query: '?shot=log&seed=1', caption: 'what the day was worth' },
];

/** Put `game` into the state named by `shot` and freeze it there. */
export function applyShot(game, shot) {
  if (shot === 'start') {
    game.phase = 'title';
    game.hour = 6.1;
    game.catchCount = 0;
    game.best = { value: 184, catches: 7 };
    game.freeze = true;
    return game;
  }

  if (shot === 'cast') {
    game.startDay({ keepTackle: true });
    game.phase = 'wait';
    game.hour = 7.4;
    game.spotIndex = 0;
    game.water.setSpot(game.spot);
    game.castsUsed = 2;
    game.catchCount = 2;
    game.tackle.coins = 42;
    game.float = { x: 842, y: 452, dist: 0.62, visible: true };
    game.lineOut = true;
    game.bite.begin(game.rng, 0, 1);
    game.bite.attach(game.makeFish('serindit', 1.28));
    game.bite.state = 'nibble';
    game.bite.nibblePulse = 0.85;
    game.banners.push('something is mouthing the bait', 'plain', 842, 402);
    game.freeze = true;
    return game;
  }

  if (shot === 'fight') {
    game.startDay({ keepTackle: true });
    game.phase = 'fight';
    game.hour = 17.6;
    game.spotIndex = 2;
    game.water.setSpot(game.spot);
    game.castsUsed = 3;
    game.catchCount = 5;
    game.tackle.coins = 128;
    game.tackle.equip('rod', 'genting');
    game.tackle.equip('lure', 'udang');
    game.float = { x: 700, y: 436, dist: 0.44, visible: true };
    game.lineOut = true;
    const fish = game.makeFish('mahkota', 8.4);
    game.hooked = fish;
    game.beginFight(fish, { tension: 1.62, distance: 0.42, strain: 0.34, stamina: 0.62 });
    game.banners.push('the float goes under — this one is heavy', 'gold', 700, 372);
    game.freeze = true;
    return game;
  }

  if (shot === 'log') {
    game.startDay({ keepTackle: true });
    game.phase = 'dayend';
    game.hour = 18.4;
    game.spotIndex = 2;
    game.water.setSpot(game.spot);
    game.tackle.coins = 96;
    game.tackle.equip('rod', 'genting');
    game.tackle.equip('lure', 'udang');
    const rows = [
      ['lentera', 0.42, 'Teluk Pandan', 8.2],
      ['serindit', 1.34, 'Teluk Pandan', 9.4],
      ['kuning', 1.86, 'Teluk Pandan', 11.7],
      ['kerapu', 3.12, 'Teluk Pandan', 13.1],
      ['buntal', 0.94, 'Teluk Pandan', 14.6],
      ['pari', 5.4, 'Teluk Pandan', 16.0],
      ['mahkota', 8.35, 'Teluk Pandan', 17.8],
    ];
    for (const [id, kg, spotName, hour] of rows) {
      const fish = game.makeFish(id, kg);
      game.log.add({ fish, spotName, hour, cast: 1 });
    }
    game.catchCount = game.log.count;
    game.dayPageT = 4.0;
    game.freeze = true;
    return game;
  }

  // Unknown shot name: leave the game at its title rather than guessing.
  game.phase = 'title';
  game.freeze = true;
  return game;
}

export function speciesFor(id) {
  return SPECIES_BY_ID.get(id);
}
