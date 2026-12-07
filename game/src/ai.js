// Senja Cup — team AI: support runs, pressing, tackling, goalkeeping.
//
// Every player who is not the human-controlled one is driven here. The
// rules are small and readable: hold a shape around your anchor, chase the
// ball when you are the closest, press the carrier, and let the keeper
// guard the line and dive at fast shots. No hidden state, no lookahead.

import { GOAL_DEPTH, PITCH, TUNING } from './config.js';
import { goalCenterY, keeperOf, nearestToBall, teamPlayers } from './world.js';

function moveToward(player, tx, ty, dt, speedScale) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const speed = TUNING.walkSpeed * speedScale;
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.facing = Math.abs(player.vx) > 8 ? Math.sign(player.vx) : player.facing;
  player.facingY = player.vy / speed;
}

function clampToPitch(player) {
  player.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.width - 14, player.x));
  player.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.height - 14, player.y));
}

function anchorOf(player, world) {
  const ball = world.ball;
  const teamAttack = player.team === 'senja' ? 1 : -1;
  const halfFlip = world.half === 2 ? -1 : 1;
  const attack = teamAttack * halfFlip;
  const fx = attack === 1 ? player.homeFx : 1 - player.homeFx;
  // The whole shape leans toward the ball: defenders stay home, forwards
  // push up when the ball is in the enemy half.
  const ballLean = (ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width;
  const lean = player.role === 'FW' ? ballLean * 0.22 : ballLean * 0.1;
  const ax = PITCH.x + Math.max(0.03, Math.min(0.97, fx + lean)) * PITCH.width;
  const ay = PITCH.y + player.homeFy * PITCH.height
    + (ball.y - (PITCH.y + PITCH.height / 2)) * (player.role === 'FW' ? 0.35 : 0.18);
  return { x: ax, y: ay };
}

function chaseBall(player, world, dt) {
  const ball = world.ball;
  const leadX = ball.x + ball.vx * 0.12;
  const leadY = ball.y + ball.vy * 0.12;
  moveToward(player, leadX, leadY, dt, 1.05);
}

function tryTackle(world, defender, dt) {
  const ball = world.ball;
  if (!ball.owner || ball.owner.team === defender.team) return;
  const dist = Math.hypot(defender.x - ball.x, defender.y - ball.y);
  if (dist < TUNING.tackleRadius) {
    defender.tackleTimer += dt;
    if (defender.tackleTimer >= TUNING.tackleHoldSeconds) {
      // A clean tackle: the ball pops loose toward the defender's own half.
      const dir = defender.team === 'senja' ? -1 : 1;
      ball.owner = null;
      ball.vx = dir * 160 + (world.rng() - 0.5) * 120;
      ball.vy = (world.rng() - 0.5) * 200;
      ball.vz = 0;
      ball.lastTouch = defender.team;
      defender.tackleTimer = 0;
    }
  } else {
    defender.tackleTimer = 0;
  }
}

function updateKeeper(world, keeper, dt) {
  const ball = world.ball;
  const ownGoalX = keeper.team === 'senja'
    ? PITCH.x
    : PITCH.x + PITCH.width;
  const guardX = keeper.team === 'senja'
    ? ownGoalX + 42
    : ownGoalX - 42;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const shotComing = ball.owner === null && ballSpeed > 420
    && ((keeper.team === 'senja' && ball.vx < 0) || (keeper.team === 'ombak' && ball.vx > 0));
  // A keeper reacts to a shot, he does not read it instantly: the delay is
  // what lets a well-placed shot from range beat him.
  if (shotComing && keeper.diveTimer <= 0 && keeper.reactTimer <= 0) {
    keeper.reactTimer = 0.1;
  }
  if (keeper.reactTimer > 0) {
    keeper.reactTimer -= dt;
    if (keeper.reactTimer > 0) {
      moveToward(keeper, guardX, keeper.y, dt, 0.5);
      return;
    }
  }
  if (shotComing && keeper.diveTimer <= 0) {
    // Dive at the ball's line: a burst toward where it will cross the goal.
    // The read is imperfect, so a well-placed shot can beat the keeper.
    const timeToGoal = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
    const interceptY = ball.y + ball.vy * Math.min(timeToGoal, 0.6)
      + (world.rng() - 0.5) * 30;
    const dy = interceptY - keeper.y;
    const dist = Math.hypot(ownGoalX - keeper.x, dy);
    if (dist < 260) {
      keeper.diveTimer = 0.45;
      keeper.vx = ((ownGoalX - keeper.x) / (dist || 1)) * TUNING.keeperDiveSpeed;
      keeper.vy = (dy / (dist || 1)) * TUNING.keeperDiveSpeed;
    }
  }
  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
  } else {
    // Shuffle along the line, tracking the ball's height on the pitch.
    const targetY = PITCH.y + PITCH.height / 2
      + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.45;
    moveToward(keeper, guardX, targetY, dt, 0.85);
    keeper.facing = keeper.team === 'senja' ? 1 : -1;
  }
  keeper.x = Math.max(PITCH.x - GOAL_DEPTH + 8, Math.min(PITCH.x + PITCH.width + GOAL_DEPTH - 8, keeper.x));
  keeper.y = Math.max(goalCenterY() - 130, Math.min(goalCenterY() + 130, keeper.y));
}

export function updateAi(world, dt) {
  const ball = world.ball;
  for (const player of world.players) {
    if (player.saveCooldown > 0) player.saveCooldown -= dt;
    if (player.controlled) continue;
    if (player.celebrateTimer > 0) {
      player.celebrateTimer -= dt;
      continue;
    }
    if (player.role === 'GK') {
      updateKeeper(world, player, dt);
      continue;
    }
    const mates = teamPlayers(world, player.team);
    const closestMate = nearestToBall(world, player.team);
    const ballLoose = ball.owner === null;
    const carrierIsFoe = ball.owner && ball.owner.team !== player.team;
    const iAmChaser = closestMate === player && (ballLoose || carrierIsFoe);
    if (iAmChaser) {
      chaseBall(player, world, dt);
      tryTackle(world, player, dt);
    } else if (ball.owner === player) {
      // A carrier with the ball (an AI mate who just received a pass)
      // dribbles toward the enemy goal. Inside shooting range it holds
      // its ground and shoots instead of walking the ball over the line.
      const goalX = player.team === 'senja'
        ? PITCH.x + PITCH.width
        : PITCH.x;
      const distToGoal = Math.abs(goalX - player.x);
      if (distToGoal < 230) {
        player.facing = player.team === 'senja' ? 1 : -1;
        player.facingY = 0;
        if (world.rng() < dt * 0.8) player.aiShoot = true;
      } else {
        moveToward(player, goalX, goalCenterY() + (player.y < goalCenterY() ? -40 : 40), dt, 0.85);
      }
    } else {
      // Open up space: drift to the anchor, away from the ball's lane.
      const anchor = anchorOf(player, world);
      const laneClear = anchor;
      moveToward(player, laneClear.x, laneClear.y, dt, 0.75);
    }
    clampToPitch(player);
    // Stamina: AI players tire at the same rate when they sprint after the ball.
    player.sprinting = iAmChaser;
    drainOrRegenStamina(player, dt);
  }
}

export function drainOrRegenStamina(player, dt) {
  if (player.sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegenPerSecond * dt);
  }
  if (player.stamina <= 0) player.sprinting = false;
}
