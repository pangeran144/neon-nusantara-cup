// Neon Nusantara Cup entry point: fixed-step match loop and accessible status updates.
import { MatchAudio } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { applyShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = new MatchAudio();
const world = new World(audio);
const input = new Input(canvas);
const renderer = new Renderer(canvas);

const params = new URLSearchParams(window.location.search);
const shotMode = applyShot(world, params.get('shot'));
if (shotMode) world.time = 2.4;

canvas.addEventListener('pointerdown', () => audio.ensure());
window.addEventListener('keydown', () => audio.ensure());

let last = performance.now();
let accumulator = 0;
let lastStatus = '';

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    accumulator += elapsed;
    const step = 1 / 120;
    while (accumulator >= step) {
      world.update(step, input);
      input.endFrame();
      accumulator -= step;
    }
  } else {
    world.time += elapsed * 0.25;
  }
  renderer.draw(world);
  const text = `${world.phase}. Jakarta Comets ${world.score[0]}, Surabaya Sharks ${world.score[1]}, clock ${world.clockText()}. ${world.message}`;
  if (text !== lastStatus) { status.textContent = text; lastStatus = text; }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
