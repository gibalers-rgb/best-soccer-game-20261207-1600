// Senja Cup — ball physics: rolling, friction, bounces, goals.
//
// The ball has a height (z) so a shot can rise and curve: while it is in
// the air its shadow stays on the grass and shrinks as it climbs. Goals
// are scored only when the ball crosses the line low, inside the posts;
// the posts themselves are solid and bounce the ball back.

import { GOAL_DEPTH, GOAL_MOUTH, PITCH, POST_RADIUS, TUNING } from './config.js';
import { goalMouthBottom, goalMouthTop, registerGoal } from './world.js';

function clampBallInsidePitch(ball) {
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const inMouth = ball.y > goalMouthTop() && ball.y < goalMouthBottom();
  // The goal mouths are open while the ball is under the bar (z < 45):
  // a rising shot may enter the net, a ball above the bar bounces back
  // off the stands. Everywhere else the arena boards bounce it back, so
  // play never stops for a throw-in.
  if (ball.x - TUNING.ballRadius < left && !(inMouth && ball.z < 45)) {
    ball.x = left + TUNING.ballRadius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + TUNING.ballRadius > right && !(inMouth && ball.z < 45)) {
    ball.x = right - TUNING.ballRadius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - TUNING.ballRadius < top) {
    ball.y = top + TUNING.ballRadius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + TUNING.ballRadius > bottom) {
    ball.y = bottom - TUNING.ballRadius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
}

function bounceOffPosts(ball) {
  const posts = [
    { x: PITCH.x, y: goalMouthTop() },
    { x: PITCH.x, y: goalMouthBottom() },
    { x: PITCH.x + PITCH.width, y: goalMouthTop() },
    { x: PITCH.x + PITCH.width, y: goalMouthBottom() },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const min = TUNING.ballRadius + POST_RADIUS;
    if (dist > 0 && dist < min && ball.z < 26) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.82;
        ball.vy *= 0.82;
      }
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
    }
  }
}

function checkGoal(world) {
  const ball = world.ball;
  // One crossing is one goal: without this guard the ball sitting in the
  // net would re-register the goal every frame of the celebration.
  if (world.goalScored || ball.z > 45) return;
  const inMouth = ball.y > goalMouthTop() && ball.y < goalMouthBottom();
  if (!inMouth) return;
  if (ball.x < PITCH.x - GOAL_DEPTH * 0.4) {
    registerGoal(world, 'ombak');
  } else if (ball.x > PITCH.x + PITCH.width + GOAL_DEPTH * 0.4) {
    registerGoal(world, 'senja');
  }
}

// A keeper who gets a glove on a fast shot parries it back out: without
// this, every shot on target is a goal, because pickups only work on a
// slow ball. The save has a short cooldown so one dive is one save.
function tryKeeperSave(world) {
  const ball = world.ball;
  if (ball.owner || ball.z > 45) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 380) return;
  for (const keeper of world.players.filter((p) => p.role === 'GK')) {
    if (keeper.saveCooldown > 0) continue;
    const dist = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    if (dist > 44) continue;
    const towardKeeperGoal = keeper.team === 'senja' ? ball.vx < 0 : ball.vx > 0;
    if (!towardKeeperGoal) continue;
    ball.vx = -ball.vx * 0.42;
    ball.vy = ball.vy * 0.3 + (world.rng() - 0.5) * 320;
    ball.vz = 130;
    ball.spin = (world.rng() - 0.5) * 160;
    ball.lastTouch = keeper.team;
    keeper.saveCooldown = 0.8;
    keeper.diveTimer = 0.3;
  }
}

export function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner, in facing direction.
    // It never crosses the goal line while dribbled: a carrier holds the
    // ball in front of the line, so a goal always comes from a real shot.
    const owner = ball.owner;
    ball.x = owner.x + owner.facing * TUNING.dribbleDistance;
    ball.y = owner.y + owner.facingY * TUNING.dribbleDistance;
    ball.x = Math.max(PITCH.x + TUNING.ballRadius, Math.min(PITCH.x + PITCH.width - TUNING.ballRadius, ball.x));
    ball.y = Math.max(PITCH.y + TUNING.ballRadius, Math.min(PITCH.y + PITCH.height - TUNING.ballRadius, ball.y));
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.trail.length = 0;
    return;
  }

  const damping = Math.exp(-TUNING.ballFriction * dt);
  ball.vx *= damping;
  ball.vy *= damping;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > TUNING.ballMaxSpeed) {
    ball.vx = (ball.vx / speed) * TUNING.ballMaxSpeed;
    ball.vy = (ball.vy / speed) * TUNING.ballMaxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: a shot climbs, gravity pulls it back, and a curve bends it.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 620 * dt;
    ball.vy += ball.spin * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.spin *= 0.4;
    }
  }

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  bounceOffPosts(ball);
  clampBallInsidePitch(ball);
  tryKeeperSave(world);
  checkGoal(world);
}

export function kickBall(world, player, targetX, targetY, speed, lift, curve) {
  const ball = world.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  ball.spin = curve;
  ball.lastTouch = player.team;
  ball.trail.length = 0;
}

export function pickBestPassTarget(world, passer) {
  const mates = world.players.filter((p) => p.team === passer.team && p !== passer);
  const fx = passer.facing;
  const fy = passer.facingY;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const align = (dx * fx + dy * fy) / dist;
    if (align < 0.1) continue;
    // Prefer a mate ahead of the passer, in space, nearer the enemy goal.
    const goalX = passer.team === 'senja'
      ? PITCH.x + PITCH.width
      : PITCH.x;
    const progress = passer.team === 'senja' ? mate.x - passer.x : passer.x - mate.x;
    const nearestFoe = Math.min(
      ...world.players
        .filter((p) => p.team !== passer.team)
        .map((p) => Math.hypot(p.x - mate.x, p.y - mate.y)),
    );
    const score = align * 2 + progress / 400 + Math.min(nearestFoe, 220) / 220 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function passBall(world, passer) {
  const target = pickBestPassTarget(world, passer);
  if (!target) return false;
  const leadX = target.x + target.vx * TUNING.passLeadSeconds;
  const leadY = target.y + target.vy * TUNING.passLeadSeconds;
  kickBall(world, passer, leadX, leadY, TUNING.passSpeed, 0, 0);
  return true;
}

export function shootBall(world, shooter, power) {
  const goalX = shooter.team === 'senja'
    ? PITCH.x + PITCH.width + GOAL_DEPTH
    : PITCH.x - GOAL_DEPTH;
  // Aim at the far corner from the shooter, with a little error: not every
  // shot is perfectly placed, and a mishit can strike the post or the keeper.
  const aimHigh = shooter.y < PITCH.y + PITCH.height / 2;
  const mouthTop = goalMouthTop() + 22;
  const mouthBottom = goalMouthBottom() - 22;
  const aimY = (aimHigh ? mouthTop : mouthBottom) + (world.rng() - 0.5) * 56;
  const speed = TUNING.shotMinSpeed + power * (TUNING.shotMaxSpeed - TUNING.shotMinSpeed);
  const curve = (world.rng() - 0.5) * TUNING.shotCurve * (1 - power * 0.5);
  kickBall(world, shooter, goalX, aimY, speed, TUNING.shotLift * (0.4 + power), curve);
}
