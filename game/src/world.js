// Senja Cup — match state: teams, players, ball, score, clock, phases.
//
// The world is plain data plus the small functions that reset it for a
// kickoff, a goal, half-time and full-time. It knows nothing about the
// canvas, the keyboard or sound; physics.js, ai.js and render.js read it.

import { GOAL_MOUTH, MATCH, PITCH, TEAMS, TUNING, makeRng } from './config.js';

export const PHASES = {
  menu: 'menu',
  kickoff: 'kickoff',
  play: 'play',
  goal: 'goal',
  halftime: 'halftime',
  fulltime: 'fulltime',
};

// Formation anchors, as fractions of the pitch from the team's own goal.
// Five a side: one keeper, two defenders, two forwards.
const FORMATION = [
  { role: 'GK', num: 1, fx: 0.04, fy: 0.5 },
  { role: 'DF', num: 2, fx: 0.26, fy: 0.28 },
  { role: 'DF', num: 3, fx: 0.26, fy: 0.72 },
  { role: 'FW', num: 9, fx: 0.52, fy: 0.32 },
  { role: 'FW', num: 10, fx: 0.52, fy: 0.68 },
];

export function makePlayer(teamKey, slot, rng) {
  const team = TEAMS[teamKey];
  const jitter = (rng() - 0.5) * 14;
  return {
    team: teamKey,
    role: slot.role,
    num: slot.num,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team.attack,
    facingY: 0,
    stamina: TUNING.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    diveTimer: 0,
    reactTimer: 0,
    saveCooldown: 0,
    controlled: false,
    celebrateTimer: 0,
    homeFx: slot.fx,
    homeFy: slot.fy + jitter / PITCH.height,
  };
}

export function placeFormation(world) {
  for (const player of world.players) {
    const team = TEAMS[player.team];
    const attack = team.attack * (world.half === 2 ? -1 : 1);
    const fx = attack === 1 ? player.homeFx : 1 - player.homeFx;
    player.x = PITCH.x + fx * PITCH.width;
    player.y = PITCH.y + player.homeFy * PITCH.height;
    player.vx = 0;
    player.vy = 0;
    player.facing = attack;
    player.facingY = 0;
    player.tackleTimer = 0;
    player.diveTimer = 0;
  }
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: PHASES.menu,
    phaseTimer: 0,
    half: 1,
    clockMinutes: 0,
    score: { senja: 0, ombak: 0 },
    players: [],
    ball: {
      x: PITCH.x + PITCH.width / 2,
      y: PITCH.y + PITCH.height / 2,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      owner: null,
      lastTouch: 'senja',
      trail: [],
    },
    controlled: null,
    scorer: null,
    goalScored: false,
    concedingTeam: null,
    shotPower: 0,
    charging: false,
    crowdExcitement: 0,
    showTitle: true,
    frozen: false,
    goalFlash: 0,
    message: '',
    messageTimer: 0,
  };
  for (const teamKey of ['senja', 'ombak']) {
    for (const slot of FORMATION) {
      world.players.push(makePlayer(teamKey, slot, rng));
    }
  }
  placeFormation(world);
  world.controlled = nearestToBall(world, 'senja');
  if (world.controlled) world.controlled.controlled = true;
  return world;
}

export function teamPlayers(world, teamKey) {
  return world.players.filter((p) => p.team === teamKey);
}

export function keeperOf(world, teamKey) {
  return world.players.find((p) => p.team === teamKey && p.role === 'GK');
}

export function nearestToBall(world, teamKey) {
  let best = null;
  let bestDist = Infinity;
  for (const player of world.players) {
    if (teamKey && player.team !== teamKey) continue;
    const dx = player.x - world.ball.x;
    const dy = player.y - world.ball.y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

export function setControlled(world, player) {
  if (world.controlled) world.controlled.controlled = false;
  world.controlled = player;
  if (player) player.controlled = true;
}

export function cycleControlled(world) {
  const mates = teamPlayers(world, 'senja');
  if (!world.controlled) {
    setControlled(world, nearestToBall(world, 'senja'));
    return;
  }
  const idx = mates.indexOf(world.controlled);
  setControlled(world, mates[(idx + 1) % mates.length]);
}

export function resetBallToCenter(world) {
  const ball = world.ball;
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.spin = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

export function startKickoff(world, kickingTeam) {
  placeFormation(world);
  resetBallToCenter(world);
  world.goalScored = false;
  const kicker = teamPlayers(world, kickingTeam).find((p) => p.role === 'FW');
  if (kicker) {
    kicker.x = PITCH.x + PITCH.width / 2 - TEAMS[kickingTeam].attack * 30;
    kicker.y = PITCH.y + PITCH.height / 2 + 12;
  }
  world.ball.owner = kicker || null;
  world.ball.lastTouch = kickingTeam;
  world.phase = PHASES.kickoff;
  world.phaseTimer = MATCH.kickoffSeconds;
  world.showTitle = false;
  setControlled(world, nearestToBall(world, 'senja'));
}

export function registerGoal(world, scoringTeam) {
  world.goalScored = true;
  world.score[scoringTeam] += 1;
  world.scorer = world.ball.lastTouch === scoringTeam
    ? nearestToBall(world, scoringTeam)
    : teamPlayers(world, scoringTeam).find((p) => p.role === 'FW');
  world.concedingTeam = scoringTeam === 'senja' ? 'ombak' : 'senja';
  world.phase = PHASES.goal;
  world.phaseTimer = MATCH.celebrationSeconds;
  world.crowdExcitement = 1;
  world.goalFlash = 1;
  if (world.scorer) world.scorer.celebrateTimer = MATCH.celebrationSeconds;
}

export function startHalftime(world) {
  world.phase = PHASES.halftime;
  world.phaseTimer = MATCH.halftimeSeconds;
  world.half = 2;
  world.message = 'HALF TIME';
  world.messageTimer = MATCH.halftimeSeconds;
}

export function startFulltime(world) {
  world.phase = PHASES.fulltime;
  world.phaseTimer = 0;
  world.clockMinutes = MATCH.minutes;
  world.message = 'FULL TIME';
  world.messageTimer = 0;
}

export function formatClock(minutes) {
  const total = Math.max(0, Math.min(MATCH.minutes, Math.floor(minutes)));
  const mm = String(total).padStart(2, '0');
  const ss = String(Math.floor((minutes - total) * 60)).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function goalCenterY() {
  return PITCH.y + PITCH.height / 2;
}

export function goalMouthTop() {
  return goalCenterY() - GOAL_MOUTH / 2;
}

export function goalMouthBottom() {
  return goalCenterY() + GOAL_MOUTH / 2;
}
