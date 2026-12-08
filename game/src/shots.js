// Deterministic screenshot scenes: real game states posed for the cover and gallery.
import { PITCH } from './config.js';

export function applyShot(world, name) {
  if (!name) return false;
  world.resetMatch();
  const place = (team, idx, fx, fy, facing = 0) => {
    const p = world.players[team * 5 + idx];
    p.x = PITCH.x + fx * PITCH.width;
    p.y = PITCH.y + fy * PITCH.height;
    p.vx = 0; p.vy = 0; p.facing = facing; p.runPhase = idx * 1.7 + team;
    return p;
  };

  if (name === 'start') {
    world.phase = 'menu';
    world.clock = 0;
    return true;
  }
  if (name === 'play') {
    world.phase = 'play';
    world.score = [1, 1];
    world.clock = 57;
    // Comets build an attack down the right while Sharks press and cover.
    place(0, 0, 0.06, 0.50); place(0, 1, 0.30, 0.24, 0.4); place(0, 2, 0.34, 0.76, -0.3);
    const carrier = place(0, 3, 0.63, 0.58, -0.25);
    place(0, 4, 0.82, 0.34, 0.2);
    place(1, 0, 0.94, 0.47, Math.PI); place(1, 1, 0.78, 0.25, Math.PI);
    place(1, 2, 0.80, 0.72, Math.PI); place(1, 3, 0.70, 0.52, Math.PI);
    place(1, 4, 0.52, 0.36, Math.PI);
    carrier.vx = 190; carrier.vy = -70;
    world.ball.owner = carrier;
    world.ball.x = carrier.x + 22; world.ball.y = carrier.y - 8;
    world.ball.trail = Array.from({ length: 10 }, (_, i) => ({ x: world.ball.x - i * 13, y: world.ball.y + i * 4, z: 0 }));
    world.selected = carrier;
    world.flash('COMETS ON THE BREAK', 3);
    return true;
  }
  if (name === 'goal') {
    world.phase = 'goal';
    world.score = [2, 1];
    world.clock = 74;
    world.celebration = 3;
    world.conceded = 1;
    place(0, 0, 0.08, 0.50); place(0, 1, 0.42, 0.28, 0.5); place(0, 2, 0.46, 0.74, -0.5);
    place(0, 3, 0.72, 0.62, -0.7); place(0, 4, 0.88, 0.42, -0.4);
    place(1, 0, 0.93, 0.58, Math.PI); place(1, 1, 0.80, 0.30, Math.PI);
    place(1, 2, 0.82, 0.74, Math.PI); place(1, 3, 0.64, 0.44, Math.PI);
    place(1, 4, 0.55, 0.62, Math.PI);
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.width + 18;
    world.ball.y = PITCH.y + PITCH.height / 2 - 28;
    world.ball.z = 24;
    world.ball.trail = Array.from({ length: 12 }, (_, i) => ({ x: world.ball.x - i * 16, y: world.ball.y + i * 3, z: 24 - i }));
    world.message = 'GOAL! COMETS SCORE!';
    world.messageTimer = 3;
    const colours = ['#12c2a0', '#ffffff', '#ff5d8f', '#ffd166'];
    world.confetti = Array.from({ length: 110 }, (_, i) => ({
      x: PITCH.x + PITCH.width - 40 - (i % 14) * 17,
      y: PITCH.y + 90 + (i * 37) % 330,
      vx: 0, vy: 0, life: 3, colour: colours[i % 4], size: 4 + (i % 5), spin: i,
    }));
    return true;
  }
  if (name === 'end') {
    world.phase = 'fulltime';
    world.score = [3, 2];
    world.clock = 90;
    world.stats = { shots: [9, 7], passes: [42, 35], tackles: [11, 9], possession: [49, 41] };
    return true;
  }
  return false;
}
