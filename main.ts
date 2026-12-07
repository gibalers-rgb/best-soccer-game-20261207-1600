// Senja Cup — hand-in program for make.fun's best-soccer-game bounty.
//
// The game itself is plain static files under game/ (game/index.html plus its
// ES modules, no library, no network request at all), and this program hands
// it in: it copies game/ and screenshots/ from beside this file to /output
// and writes /output/dossier.json with the kit's vendored library.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Node 22.18 or later runs this TypeScript file as it is; the grader runs
// Node 22.23.4.) Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output. Serve the game itself with `node serve.ts` and open
// http://localhost:8080 in desktop Chrome.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, from the kit's RULES.txt: the dossier text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most 993 entries
// and 48 MiB with no path over 1,000 bytes, index.html at most 1 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail fast, in plain words, when the two things the scorer must see are
// not there yet: the page itself, and at least one screenshot of the game.
const gameIndex = join(here, 'game', 'index.html');
const shotsDir = join(here, 'screenshots');
if (!existsSync(gameIndex)) {
  console.error('main.ts: game/index.html is missing — the game has no page to open.');
  process.exitCode = 1;
} else if (!existsSync(shotsDir) || readdirSync(shotsDir).filter((n) => !n.startsWith('.')).length === 0) {
  console.error('main.ts: screenshots/ holds no image — the judge needs 3 or 4 screenshots of the game.');
  process.exitCode = 1;
} else {
  // Check the scorer's caps before copying anything, so a local run fails
  // here with the file's name instead of inside buildDossier: 3 or 4
  // screenshots of at most 256 KiB each, and an index.html of at most 1 MiB.
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  const problems = [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} image(s), the scorer wants 3 or 4`);
  }
  for (const shot of shots) {
    const size = statSync(join(shotsDir, shot)).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`${shot} is ${size} bytes, over the 256 KiB screenshot cap`);
    }
  }
  const indexSize = statSync(gameIndex).size;
  if (indexSize > 1048576) {
    problems.push(`game/index.html is ${indexSize} bytes, over the 1 MiB cap`);
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`main.ts: ${problem}.`);
    process.exitCode = 1;
  } else {
    // Copy the deliverable into place: the game first, then its screenshots.
    mkdirSync(out, { recursive: true });
    cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
    mkdirSync(join(out, 'screenshots'), { recursive: true });
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

    try {
      const dossier = buildDossier(out, caps);
      writeFileSync(join(out, 'dossier.json'), dossier);
      // A short success line, so a local run confirms what was handed in.
      const shotSizes = shots.map((shot) => `${shot} ${statSync(join(out, 'screenshots', shot)).size} bytes`).join(', ');
      console.log(`main.ts: handed in game/ + ${shots.length} screenshot(s) + dossier.json (${dossier.length} bytes) to ${out}`);
      console.log(`main.ts: screenshots: ${shotSizes}`);
    } catch (err) {
      if (err instanceof DossierError) {
        // buildDossier stops at its first refusal; its message names the file
        // and the cap it breaks. A local run is where this is read, before submit.
        console.error(`main.ts: no dossier.json written: ${err.message}`);
        process.exitCode = 1;
      } else {
        throw err;
      }
    }
  }
}
