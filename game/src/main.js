// Senja Cup — main loop: menu, kickoff, play, goal, half-time, full-time.
//
// main.js owns the frame loop and the human-controlled player. The world
// holds the state, physics.js moves the ball, ai.js moves everyone else,
// render.js draws, audio.js makes the noise. A frozen world (a ?shot=
// pose) renders but never advances, so screenshots are deterministic.

import { CANVAS_HEIGHT, CANVAS_WIDTH, MATCH, PITCH, TUNING } from './config.js';
import { createWorld, nearestToBall, PHASES, setControlled, startFulltime, startHalftime, startKickoff, cycleControlled, teamPlayers } from './world.js';
import { createInput, consumeClick, consumeKey, isDown, moveVector } from './input.js';
import { updateAi, drainOrRegenStamina } from './ai.js';
import { passBall, shootBall, stepBall } from './physics.js';
import { drawWorld, makeCrowd } from './render.js';
import { createAudio, playCheer, playClick, playKick, playWhistle, unlockAudio } from './audio.js';
import { applyShot, readShotQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const input = createInput(canvas);
const audio = createAudio();
const shotQuery = readShotQuery();
const world = createWorld(shotQuery ? shotQuery.seed : 20261207);
world.crowd = makeCrowd(world.rng);
if (shotQuery) applyShot(world, shotQuery.shot, shotQuery.seed);
// Debug hook for play-testing: lets a test read the score and clock.
window.__senjaWorld = world;

let paused = false;
let lastTime = performance.now();
let animTime = 0;
let chargeStart = 0;

function restartMatch() {
  const fresh = createWorld(20261207 + Math.floor(Math.random() * 1000));
  fresh.crowd = world.crowd;
  Object.assign(world, fresh);
  world.crowd = fresh.crowd;
  startKickoff(world, 'senja');
  playWhistle(audio, false);
}

function switchToNearestAt(point) {
  let best = null;
  let bestDist = Infinity;
  for (const player of teamPlayers(world, 'senja')) {
    const dist = Math.hypot(player.x - point.x, player.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  if (best) {
    setControlled(world, best);
    playClick(audio);
  }
}

function tryPickup(world) {
  const ball = world.ball;
  if (ball.owner || ball.z > 12) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > TUNING.pickupMaxBallSpeed) return;
  const player = nearestToBall(world, null);
  if (!player) return;
  const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (dist < TUNING.pickupRadius) {
    ball.owner = player;
    ball.lastTouch = player.team;
    ball.vx = 0;
    ball.vy = 0;
    if (player.team === 'senja' && player !== world.controlled) {
      setControlled(world, player);
    }
  }
}

function updateControlled(world, dt) {
  const player = world.controlled;
  if (!player) return;
  const move = moveVector(input);
  const wantSprint = isDown(input, 'Shift', 'ShiftLeft', 'ShiftRight');
  player.sprinting = wantSprint && player.stamina > TUNING.sprintStaminaFloor && (move.x !== 0 || move.y !== 0);
  const speed = player.sprinting
    ? TUNING.sprintSpeed
    : TUNING.walkSpeed * (player.stamina <= 0 ? 0.55 : 1);
  player.vx = move.x * speed;
  player.vy = move.y * speed;
  player.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.width - 14, player.x + player.vx * dt));
  player.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.height - 14, player.y + player.vy * dt));
  if (move.x !== 0 || move.y !== 0) {
    player.facing = move.x !== 0 ? Math.sign(move.x) : player.facing;
    player.facingY = move.y;
  }
  drainOrRegenStamina(player, dt);

  // Space: a quick tap passes to the best mate ahead; holding it charges
  // a shot, released toward the enemy goal with power and lift.
  if (isDown(input, ' ', 'Space')) {
    if (!world.charging) {
      world.charging = true;
      chargeStart = performance.now();
      world.shotPower = 0;
    }
    world.shotPower = Math.min(1, (performance.now() - chargeStart) / (TUNING.shotChargeSeconds * 1000));
  } else if (world.charging) {
    world.charging = false;
    if (world.ball.owner === player) {
      const nearGoal = Math.abs((player.team === 'senja' ? PITCH.x + PITCH.width : PITCH.x) - player.x) < 430;
      if (world.shotPower > 0.22 && nearGoal) {
        shootBall(world, player, world.shotPower);
        playKick(audio, true);
      } else {
        if (passBall(world, player)) playKick(audio, false);
      }
    }
    world.shotPower = 0;
  }
}

function updateClock(world, dt) {
  if (world.phase !== PHASES.play) return;
  world.clockMinutes += (MATCH.minutes / MATCH.realSeconds) * dt;
  if (world.half === 1 && world.clockMinutes >= 45) {
    world.clockMinutes = 45;
    startHalftime(world);
    playWhistle(audio, true);
  } else if (world.clockMinutes >= MATCH.minutes) {
    startFulltime(world);
    playWhistle(audio, true);
    playCheer(audio);
  }
}

function updatePhase(world, dt) {
  world.phaseTimer -= dt;
  if (world.phase === PHASES.kickoff && world.phaseTimer <= 0) {
    world.phase = PHASES.play;
    playWhistle(audio, false);
  } else if (world.phase === PHASES.goal && world.phaseTimer <= 0) {
    startKickoff(world, world.concedingTeam || 'ombak');
  } else if (world.phase === PHASES.halftime && world.phaseTimer <= 0) {
    startKickoff(world, 'ombak');
  }
}

function update(world, dt) {
  // Global keys, whatever the phase.
  if (consumeKey(input, 'p', 'P')) {
    paused = !paused;
    playClick(audio);
  }
  if (consumeKey(input, 'r', 'R')) {
    restartMatch();
    return;
  }
  const click = consumeClick(input);
  if (click) switchToNearestAt(click);
  if (consumeKey(input, 'Tab')) {
    // Tab cycles the controlled player. (S is WASD-down, so it cannot
    // also switch players.)
    if (world.phase === PHASES.play) cycleControlled(world);
  }
  if (paused) return;

  if (world.phase === PHASES.menu) {
    if (consumeKey(input, 'Enter') || input.anyKeyPressed) {
      input.anyKeyPressed = false;
      startKickoff(world, 'senja');
      playWhistle(audio, false);
    }
    return;
  }
  if (world.phase === PHASES.fulltime) {
    if (consumeKey(input, 'Enter')) restartMatch();
    return;
  }
  if (world.phase === PHASES.halftime) {
    updatePhase(world, dt);
    return;
  }

  updatePhase(world, dt);
  if (world.phase === PHASES.play || world.phase === PHASES.kickoff) {
    updateControlled(world, dt);
    updateAi(world, dt);
    // An AI carrier that decided to shoot does it here, once.
    for (const player of world.players) {
      if (player.aiShoot) {
        player.aiShoot = false;
        if (world.ball.owner === player) {
          shootBall(world, player, 0.55 + world.rng() * 0.3);
          playKick(audio, true);
        }
      }
    }
    stepBall(world, dt);
    tryPickup(world);
    // The human always controls the Senja player nearest the ball when
    // the other team has it, so a chase never strands the player.
    if (world.ball.owner && world.ball.owner.team === 'ombak') {
      const nearest = nearestToBall(world, 'senja');
      if (nearest !== world.controlled) setControlled(world, nearest);
    }
    updateClock(world, dt);
  }
  if (world.phase === PHASES.goal) {
    stepBall(world, dt);
  }
  world.crowdExcitement = Math.max(0, world.crowdExcitement - dt * 0.25);
  world.goalFlash = Math.max(0, world.goalFlash - dt * 0.5);
  if (world.messageTimer > 0) world.messageTimer -= dt;
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  animTime += dt;
  if (!world.frozen) update(world, dt);
  drawWorld(ctx, world, animTime);
  requestAnimationFrame(frame);
}

canvas.addEventListener('mousedown', () => unlockAudio(audio));
window.addEventListener('keydown', () => unlockAudio(audio), { once: true });
requestAnimationFrame(frame);
