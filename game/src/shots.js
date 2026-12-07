// Senja Cup — screenshot poses: deterministic setups for ?shot=.
//
// Each shot freezes the world in a composed moment so the screenshot is
// the same every run: the title kickoff, a live attack, a goal
// celebration, and the full-time screen. The query also takes &seed=.

import { PITCH, TEAMS } from './config.js';
import { PHASES, placeFormation, resetBallToCenter, setControlled, teamPlayers } from './world.js';

function poseAttackers(world) {
  // Senja pressing the Ombak box: two forwards and a defender near the ball.
  const senja = teamPlayers(world, 'senja');
  const ombak = teamPlayers(world, 'ombak');
  const cx = PITCH.x + PITCH.width;
  const cy = PITCH.y + PITCH.height / 2;
  senja[3].x = cx - 210; senja[3].y = cy - 95;
  senja[4].x = cx - 300; senja[4].y = cy + 70;
  senja[1].x = cx - 430; senja[1].y = cy - 150;
  senja[2].x = cx - 480; senja[2].y = cy + 160;
  senja[0].x = PITCH.x + 60; senja[0].y = cy;
  ombak[0].x = cx - 46; ombak[0].y = cy + 18;
  ombak[1].x = cx - 130; ombak[1].y = cy - 90;
  ombak[2].x = cx - 150; ombak[2].y = cy + 110;
  ombak[3].x = cx - 330; ombak[3].y = cy - 40;
  ombak[4].x = cx - 380; ombak[4].y = cy + 130;
  for (const player of world.players) {
    player.vx = 0;
    player.vy = 0;
    player.facing = player.team === 'senja' ? 1 : -1;
    player.facingY = 0;
  }
}

export function applyShot(world, shotName, seed) {
  world.seed = seed;
  world.frozen = true;
  world.showTitle = false;
  if (shotName === 'start') {
    world.phase = PHASES.menu;
    world.clockMinutes = 0;
    world.half = 1;
    world.score.senja = 0;
    world.score.ombak = 0;
    world.showTitle = true;
    placeFormation(world);
    resetBallToCenter(world);
    setControlled(world, teamPlayers(world, 'senja')[4]);
  } else if (shotName === 'play') {
    world.phase = PHASES.play;
    world.clockMinutes = 23 + 14 / 60;
    world.half = 1;
    world.score.senja = 1;
    world.score.ombak = 0;
    poseAttackers(world);
    const ball = world.ball;
    ball.x = PITCH.x + PITCH.width - 255;
    ball.y = PITCH.y + PITCH.height / 2 - 60;
    ball.z = 6;
    ball.vx = 480;
    ball.vy = -90;
    ball.vz = 0;
    ball.spin = 0;
    ball.owner = null;
    ball.trail = [
      { x: ball.x - 130, y: ball.y + 26, z: 2 },
      { x: ball.x - 95, y: ball.y + 19, z: 3 },
      { x: ball.x - 60, y: ball.y + 12, z: 4 },
      { x: ball.x - 28, y: ball.y + 5, z: 5 },
    ];
    setControlled(world, teamPlayers(world, 'senja')[3]);
    world.controlled.facing = 1;
    world.controlled.facingY = -0.2;
  } else if (shotName === 'goal') {
    world.phase = PHASES.goal;
    world.phaseTimer = 2.2;
    world.clockMinutes = 67 + 32 / 60;
    world.half = 2;
    world.score.senja = 2;
    world.score.ombak = 0;
    world.crowdExcitement = 1;
    world.goalFlash = 0.7;
    poseAttackers(world);
    const scorer = teamPlayers(world, 'senja')[3];
    scorer.x = PITCH.x + PITCH.width - 190;
    scorer.y = PITCH.y + PITCH.height / 2 - 40;
    scorer.celebrateTimer = 2.2;
    world.scorer = scorer;
    const ball = world.ball;
    ball.x = PITCH.x + PITCH.width + 16;
    ball.y = PITCH.y + PITCH.height / 2 + 12;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = null;
    ball.trail.length = 0;
    setControlled(world, scorer);
  } else if (shotName === 'end') {
    world.phase = PHASES.fulltime;
    world.clockMinutes = 90;
    world.half = 2;
    world.score.senja = 2;
    world.score.ombak = 1;
    world.crowdExcitement = 0.4;
    placeFormation(world);
    resetBallToCenter(world);
    setControlled(world, teamPlayers(world, 'senja')[4]);
  }
  return world;
}

export function readShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  if (!shot) return null;
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}
