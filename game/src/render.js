// Senja Cup — rendering: pitch, goals, players, ball, crowd, scoreboard.
//
// Everything is drawn with the canvas 2D API from the world state: no
// images, no fonts from the network, no sprites. The scoreboard, the clock
// and the banners are drawn big enough to stay readable when the shot is
// shrunk to a contact sheet.

import {
  CANVAS_HEIGHT, CANVAS_WIDTH, CENTER_CIRCLE_RADIUS, CENTER_SPOT_RADIUS,
  GOAL_DEPTH, GOAL_MOUTH, PENALTY_BOX, PITCH, SIX_YARD_BOX, TEAMS,
} from './config.js';
import { formatClock, goalCenterY, goalMouthBottom, goalMouthTop } from './world.js';

const CROWD_COLORS = ['#fde68a', '#fca5a5', '#93c5fd', '#86efac', '#f0abfc', '#fdba74', '#e5e7eb', '#67e8f9'];
const STAND_DOT_RADIUS = 4;

export function makeCrowd(rng) {
  const dots = [];
  const spacing = 22;
  for (let x = 14; x < CANVAS_WIDTH - 10; x += spacing) {
    dots.push({ x, y: 66 + rng() * 34, color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], phase: rng() * Math.PI * 2 });
    dots.push({ x, y: 758 + rng() * 30, color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], phase: rng() * Math.PI * 2 });
  }
  for (let y = 110; y < CANVAS_HEIGHT - 60; y += spacing) {
    dots.push({ x: 18 + rng() * 44, y, color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], phase: rng() * Math.PI * 2 });
    dots.push({ x: 1218 + rng() * 44, y, color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)], phase: rng() * Math.PI * 2 });
  }
  return dots;
}

function drawStands(ctx, world, time) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Running track ring around the pitch.
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 58, CANVAS_WIDTH, 742 - 58 + 0);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(56, 100, CANVAS_WIDTH - 112, 650);
  const jump = world.crowdExcitement;
  for (const dot of world.crowd) {
    const bounce = jump > 0 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 10 * jump : Math.sin(time * 1.4 + dot.phase) * 1.5;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, STAND_DOT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#22a552' : '#1d9448';
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, CENTER_CIRCLE_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, CENTER_SPOT_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width - PENALTY_BOX.depth;
    ctx.strokeRect(x0, goalCenterY() - PENALTY_BOX.width / 2, PENALTY_BOX.depth, PENALTY_BOX.width);
    const sx0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width - SIX_YARD_BOX.depth;
    ctx.strokeRect(sx0, goalCenterY() - SIX_YARD_BOX.width / 2, SIX_YARD_BOX.depth, SIX_YARD_BOX.width);
    // Penalty spot.
    const spotX = side === 0 ? PITCH.x + 105 : PITCH.x + PITCH.width - 105;
    ctx.beginPath();
    ctx.arc(spotX, goalCenterY(), 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
    const x0 = Math.min(gx, side === 0 ? PITCH.x : PITCH.x + PITCH.width);
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, goalMouthTop(), GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (i * GOAL_DEPTH) / 5, goalMouthTop());
      ctx.lineTo(x0 + (i * GOAL_DEPTH) / 5, goalMouthBottom());
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, goalMouthTop() + (i * GOAL_MOUTH) / 6);
      ctx.lineTo(x0 + GOAL_DEPTH, goalMouthTop() + (i * GOAL_MOUTH) / 6);
      ctx.stroke();
    }
    // Posts and crossbar, bright white so the goal reads at a glance.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, goalMouthTop(), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, goalMouthBottom(), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x0, goalMouthTop() - 3, GOAL_DEPTH, 6);
    ctx.fillRect(x0, goalMouthBottom() - 3, GOAL_DEPTH, 6);
  }
}

function drawPlayer(ctx, player, time) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const radius = 15;
  const bob = player.celebrateTimer > 0 ? Math.abs(Math.sin(time * 10)) * 6 : 0;
  const y = player.y - bob;
  // Controlled-player ring.
  if (player.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, y, radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, y - radius - 16);
    ctx.lineTo(player.x - 6, y - radius - 26);
    ctx.lineTo(player.x + 6, y - radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + radius - 2, radius * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle, darker for the keeper so the role reads.
  ctx.fillStyle = isKeeper ? '#facc15' : team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isKeeper ? '#a16207' : team.shirtDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, y);
  ctx.lineTo(player.x + player.facing * 11, y + player.facingY * 11);
  ctx.stroke();
  // Number.
  ctx.fillStyle = isKeeper ? '#422006' : '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), player.x, y + 0.5);
}

function drawBall(ctx, ball, time) {
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail: a fading line so the ball reads while it flies.
  if (speed > 260 && ball.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ball.trail[0].x, ball.trail[0].y);
    for (const point of ball.trail) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
  // Shadow on the grass; it shrinks and fades as the ball climbs.
  const heightFactor = Math.max(0, 1 - ball.z / 90);
  ctx.fillStyle = `rgba(0,0,0,${0.32 * heightFactor})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 10 * heightFactor + 3, 4 * heightFactor + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  const radius = 9 + ball.z * 0.06;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches, rotated as the ball rolls.
  const angle = time * (speed / 60) + ball.x * 0.01;
  ctx.fillStyle = '#111827';
  for (let i = 0; i < 5; i++) {
    const a = angle + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * radius * 0.55, by + Math.sin(a) * radius * 0.55, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawScoreboard(ctx, world) {
  const w = 520;
  const h = 48;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.senja.shirt;
  ctx.fillText('SENJA FC', x + 92, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${world.score.senja}  -  ${world.score.ombak}`, x + w / 2, y + h / 2 + 1);
  ctx.fillStyle = TEAMS.ombak.shirt;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('OMBAK FC', x + w - 92, y + h / 2);
  // Clock pill, right of the board.
  const cw = 108;
  ctx.fillStyle = world.phase === 'fulltime' ? '#dc2626' : 'rgba(2,6,23,0.88)';
  roundRect(ctx, x + w + 10, y, cw, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + w + 10, y, cw, h, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(formatClock(world.clockMinutes), x + w + 10 + cw / 2, y + h / 2);
  // Half label, left of the board.
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  roundRect(ctx, x - 78, y, 68, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x - 78, y, 68, h, 10);
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 17px system-ui, sans-serif';
  const halfLabel = world.phase === 'fulltime' ? 'FT' : world.half === 1 ? '1ST' : '2ND';
  ctx.fillText(halfLabel, x - 44, y + h / 2);
  // "SENJA CUP" wordmark above the board.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('S E N J A   C U P', CANVAS_WIDTH / 2, y - 0 + h + 12);
}

function drawHud(ctx, world) {
  const player = world.controlled;
  // Dark strip behind the help line so it reads over the crowd dots.
  ctx.fillStyle = 'rgba(2,6,23,0.65)';
  ctx.fillRect(0, CANVAS_HEIGHT - 24, CANVAS_WIDTH, 24);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('WASD gerak  ·  Shift sprint  ·  Space oper / tahan = tembak  ·  Tab ganti pemain  ·  Klik ganti pemain  ·  P jeda  ·  R ulang', 14, CANVAS_HEIGHT - 12);
  if (player && world.phase === 'play') {
    // Stamina bar for the controlled player.
    const bw = 170;
    const bx = CANVAS_WIDTH - bw - 16;
    const by = CANVAS_HEIGHT - 30;
    ctx.fillStyle = 'rgba(2,6,23,0.7)';
    roundRect(ctx, bx - 8, by - 6, bw + 16, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(bx, by, bw * (player.stamina / 100), 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA', bx, by - 8 + 0);
    if (world.charging) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx, by + 14, bw * world.shotPower, 6);
    }
  }
}

function drawBanner(ctx, text, subtext, time) {
  const pulse = 1 + Math.sin(time * 6) * 0.03;
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  roundRect(ctx, -330, -58, 660, 116, 18);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  roundRect(ctx, -330, -58, 660, 116, 18);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -6);
  if (subtext) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(subtext, 0, 36);
  }
  ctx.restore();
}

function drawTitleScreen(ctx, world, time) {
  // A light veil plus a centred panel: the kickoff formation stays visible
  // around it, so the cover still shows the whole game.
  ctx.fillStyle = 'rgba(2,6,23,0.30)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 780;
  const h = 260;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('SENJA CUP', CANVAS_WIDTH / 2, y + 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Senja FC  vs  Ombak FC  ·  5 lawan 5  ·  90 menit', CANVAS_WIDTH / 2, y + 138);
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER untuk kickoff', CANVAS_WIDTH / 2, y + 186);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Oper dengan Space, tahan Space untuk tembak. Sprint pakai Shift — stamina habis, larimu melambat.', CANVAS_WIDTH / 2, y + 228);
}

function drawEndScreen(ctx, world) {
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 620;
  const h = 330;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = (CANVAS_HEIGHT - h) / 2 - 20;
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, y + 62);
  const winner = world.score.senja === world.score.ombak
    ? 'IMBANG — seri yang sengit!'
    : world.score.senja > world.score.ombak
      ? 'SENJA FC MENANG!'
      : 'OMBAK FC MENANG!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(winner, CANVAS_WIDTH / 2, y + 118);
  // One centred line: names flanking the score, measured so nothing overlaps.
  const scoreY = y + 200;
  ctx.font = 'bold 34px system-ui, sans-serif';
  const scoreText = `${world.score.senja}  -  ${world.score.ombak}`;
  const scoreWidth = ctx.measureText(scoreText).width;
  const gap = 26;
  ctx.fillStyle = TEAMS.senja.shirt;
  ctx.textAlign = 'right';
  ctx.fillText('SENJA FC', CANVAS_WIDTH / 2 - scoreWidth / 2 - gap, scoreY);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(scoreText, CANVAS_WIDTH / 2, scoreY);
  ctx.fillStyle = TEAMS.ombak.shirt;
  ctx.textAlign = 'left';
  ctx.fillText('OMBAK FC', CANVAS_WIDTH / 2 + scoreWidth / 2 + gap, scoreY);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Tekan ENTER atau R untuk main lagi', CANVAS_WIDTH / 2, y + 278);
}

export function drawWorld(ctx, world, time) {
  drawStands(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so lower ones draw over higher ones.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, time);
  drawBall(ctx, world.ball, time);
  drawScoreboard(ctx, world);
  drawHud(ctx, world);
  if (world.phase === 'goal') {
    const scorer = world.scorer;
    const scorerName = scorer
      ? `No. ${scorer.num} ${TEAMS[scorer.team].name} mencetak gol!`
      : '';
    drawBanner(ctx, 'GOOOL!', scorerName, time);
  } else if (world.phase === 'halftime') {
    drawBanner(ctx, 'HALF TIME', `${world.score.senja} - ${world.score.ombak}  ·  babak kedua segera dimulai`, time);
  } else if (world.phase === 'menu' || world.showTitle) {
    drawTitleScreen(ctx, world, time);
  } else if (world.phase === 'fulltime') {
    drawEndScreen(ctx, world);
  } else if (world.messageTimer > 0 && world.message) {
    drawBanner(ctx, world.message, '', time);
  }
  if (world.goalFlash > 0) {
    ctx.fillStyle = `rgba(251,191,36,${world.goalFlash * 0.12})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
}
