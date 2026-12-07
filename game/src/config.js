// Senja Cup — configuration: pitch size, teams, match length, tuning.
//
// Every number the rest of the game needs lives here, so a balance change
// is one edit in one place. Nothing here touches the network or the DOM.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

// The pitch sits inside the stands; the crowd dots fill the margin around it.
export const PITCH = { x: 80, y: 112, width: 1120, height: 626 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 34;
export const PENALTY_BOX = { depth: 150, width: 380 };
export const SIX_YARD_BOX = { depth: 72, width: 220 };
export const CENTER_CIRCLE_RADIUS = 85;
export const CENTER_SPOT_RADIUS = 5;
export const POST_RADIUS = 7;

export const TEAMS = {
  senja: {
    name: 'SENJA FC',
    short: 'SEN',
    shirt: '#f59e0b',
    shirtDark: '#b45309',
    trim: '#fff7ed',
    attack: 1, // Senja attacks the right-hand goal in the first half.
  },
  ombak: {
    name: 'OMBAK FC',
    short: 'OMB',
    shirt: '#0d9488',
    shirtDark: '#0f766e',
    trim: '#ecfeff',
    attack: -1,
  },
};

export const MATCH = {
  minutes: 90,
  // A full 90-minute match is compressed into about three real minutes.
  realSeconds: 180,
  halftimeSeconds: 6,
  celebrationSeconds: 3,
  kickoffSeconds: 1,
  playersPerTeam: 5,
};

export const TUNING = {
  playerRadius: 15,
  walkSpeed: 175,
  sprintSpeed: 262,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 22,
  sprintStaminaFloor: 12,
  ballRadius: 9,
  ballFriction: 1.15, // per second, exponential damping of ball velocity
  ballMaxSpeed: 980,
  dribbleDistance: 24,
  pickupRadius: 26,
  pickupMaxBallSpeed: 330,
  tackleRadius: 28,
  tackleHoldSeconds: 0.28,
  passSpeed: 560,
  passLeadSeconds: 0.22,
  shotMinSpeed: 620,
  shotMaxSpeed: 940,
  shotChargeSeconds: 0.9,
  shotLift: 180,
  shotCurve: 130,
  keeperReach: 34,
  keeperDiveSpeed: 300,
  aiReactionSeconds: 0.25,
};

// A tiny deterministic random source so screenshot poses are reproducible.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
