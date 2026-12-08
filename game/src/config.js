// Neon Nusantara Cup: shared pitch geometry, kits and match tuning.
export const VIEW = { width: 1280, height: 720 };
export const PITCH = { x: 86, y: 104, width: 1108, height: 512 };
export const GOAL = { depth: 34, mouth: 132 };
export const MATCH_SECONDS = 90;

export const TEAMS = [
  {
    id: 'comets', short: 'COM', name: 'Jakarta Comets',
    shirt: '#12c2a0', shirtDark: '#07856f', shorts: '#f4f7f5', socks: '#0b3b4d',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#6b4423', '#a9713f'], attackDir: 1,
  },
  {
    id: 'sharks', short: 'SHK', name: 'Surabaya Sharks',
    shirt: '#ffcf3f', shirtDark: '#e09f00', shorts: '#17233b', socks: '#f4f7f5',
    skin: ['#c68642', '#8d5524', '#e0ac69', '#a9713f', '#6b4423'], attackDir: -1,
  },
];

// Five-a-side shape in pitch fractions, own goal on the left for team 0.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50, speed: 0.82 },
  { role: 'DF', x: 0.24, y: 0.28, speed: 0.94 },
  { role: 'DF', x: 0.24, y: 0.72, speed: 0.94 },
  { role: 'MF', x: 0.44, y: 0.50, speed: 1.00 },
  { role: 'FW', x: 0.62, y: 0.42, speed: 1.04 },
];

export const TUNING = {
  playerSpeed: 252,
  sprintMultiplier: 1.38,
  aiSpeed: 218,
  ballFriction: 0.55,
  passSpeed: 520,
  shotSpeed: 760,
  tackleRange: 34,
  controlRange: 24,
};
