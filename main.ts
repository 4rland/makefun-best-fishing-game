// main.ts — the hand-in.
//
// The grader starts this file on Node 22 with nothing but the standard library. It stages the
// entry into the output directory (game/ and screenshots/, exactly as committed) and then writes
// dossier.json there: the one file the judge opens, built by the vendored make.fun library from
// what it finds on disk.
//
// Outside the grader the output directory comes from MAKEFUN_OUTPUT_DIR:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The run is a pure function of the repository. No clock, no randomness, no network: same commit
// in, same bytes out, so a second run of the same commit rewrites dossier.json identically.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

/** The repository root, whichever directory the grader started us in. */
const ROOT = dirname(fileURLToPath(import.meta.url));

/** Where the entry is staged. The grader mounts it at /output. */
const STAGE = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The judge's limits, quoted from the kit's reference/gate.json. buildDossier refuses an entry
 * that breaks one of them rather than handing the judge something it will not open.
 */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy a directory tree by hand, so a missing source is a message and not a stack trace. */
function stageDir(from: string, to: string): number {
  if (!existsSync(from)) {
    console.log(`main.ts: ${from} is not in this commit, nothing to stage`);
    return 0;
  }
  mkdirSync(to, { recursive: true });
  let copied = 0;
  for (const name of readdirSync(from).sort()) {
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) {
      copied += stageDir(src, dst);
    } else {
      copyFileSync(src, dst);
      copied += 1;
    }
  }
  return copied;
}

/** Stage, build, write, and say plainly what happened. */
function handIn(): void {
  mkdirSync(STAGE, { recursive: true });

  const files = stageDir(join(ROOT, 'game'), join(STAGE, 'game'));
  const shots = stageDir(join(ROOT, 'screenshots'), join(STAGE, 'screenshots'));
  console.log(`main.ts: staged ${files} game files and ${shots} screenshots in ${STAGE}`);

  try {
    const dossier = buildDossier(STAGE, CAPS);
    const target = join(STAGE, 'dossier.json');
    writeFileSync(target, dossier);
    console.log(`main.ts: wrote ${target} (${Buffer.byteLength(dossier)} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // A dossier over a cap is the judge's answer before the judge sees it: fail loudly here.
    console.error(`main.ts: dossier not written — ${err.message}`);
    process.exitCode = 1;
  }
}

handIn();
