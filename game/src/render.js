// Canvas rendering: floodlit street stadium, marked pitch, kits, HUD and overlays.
import { GOAL, PITCH, TEAMS, VIEW } from './config.js';

const seeded = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    this.canvas.width = VIEW.width; this.canvas.height = VIEW.height;
    this.canvas.style.width = `${VIEW.width * scale}px`;
    this.canvas.style.height = `${VIEW.height * scale}px`;
    this.canvas.style.left = `${(window.innerWidth - VIEW.width * scale) / 2}px`;
    this.canvas.style.top = `${(window.innerHeight - VIEW.height * scale) / 2}px`;
    this.canvas.style.position = 'fixed';
  }

  draw(world) {
    const c = this.ctx;
    this.drawStadium(c, world);
    this.drawPitch(c);
    this.drawGoals(c);
    this.drawTrail(c, world);
    const sorted = [...world.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) this.drawPlayer(c, world, p);
    this.drawBall(c, world);
    this.drawConfetti(c, world);
    this.drawHud(c, world);
    if (world.phase === 'menu') this.drawMenu(c, world);
    if (world.phase === 'goal') this.drawGoalBanner(c, world);
    if (world.phase === 'fulltime') this.drawFullTime(c, world);
    if (world.phase === 'paused') this.centreText(c, 'PAUSED', 'Press P to play on');
  }

  drawStadium(c, world) {
    const sky = c.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#07182b'); sky.addColorStop(0.55, '#0a2a3a'); sky.addColorStop(1, '#05140f');
    c.fillStyle = sky; c.fillRect(0, 0, VIEW.width, VIEW.height);
    // Crowd banks above and below the pitch, bouncing harder after a goal.
    const excitement = world.phase === 'goal' ? 5 : 1.6;
    for (const bankY of [18, 646]) {
      c.fillStyle = '#10283d'; c.fillRect(0, bankY - 8, VIEW.width, 62);
      for (let i = 0; i < 430; i++) {
        const x = seeded(i + bankY) * VIEW.width;
        const y = bankY + seeded(i * 3 + bankY) * 42;
        const bounce = Math.abs(Math.sin(world.time * 3 + i)) * excitement;
        const colours = ['#ffd166', '#12c2a0', '#f4f7f5', '#ff5d8f', '#7cc7ff'];
        c.fillStyle = colours[i % colours.length];
        c.beginPath(); c.arc(x, y - bounce, 3.1, 0, 6.29); c.fill();
        c.fillRect(x - 3, y - bounce + 3, 6, 6);
      }
    }
    // Floodlight glow.
    for (const x of [70, VIEW.width - 70]) {
      const glow = c.createRadialGradient(x, 58, 4, x, 58, 250);
      glow.addColorStop(0, 'rgba(255,244,190,0.5)'); glow.addColorStop(1, 'rgba(255,244,190,0)');
      c.fillStyle = glow; c.fillRect(x - 260, 0, 520, 340);
      c.fillStyle = '#d9e6ee'; c.fillRect(x - 24, 34, 48, 18);
      c.fillStyle = '#fff7cf';
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x - 15 + i * 10, 43, 3.4, 0, 6.29); c.fill(); }
    }
    // Advertising boards carry the original cup name.
    c.font = '800 17px system-ui, sans-serif'; c.textAlign = 'center';
    const boards = ['NEON NUSANTARA CUP', 'COMETS v SHARKS', 'STREET SOCCER', 'PLAY BOLD'];
    boards.forEach((text, i) => {
      const x = 86 + i * 282;
      c.fillStyle = i % 2 ? '#0e4d64' : '#123a5c'; c.fillRect(x, 76, 262, 24);
      c.fillStyle = '#eaf7ff'; c.fillText(text, x + 131, 93);
      c.fillStyle = i % 2 ? '#123a5c' : '#0e4d64'; c.fillRect(x, 620, 262, 24);
      c.fillStyle = '#eaf7ff'; c.fillText(text, x + 131, 637);
    });
  }

  drawPitch(c) {
    const { x, y, width, height } = PITCH;
    c.save();
    c.beginPath(); c.rect(x, y, width, height); c.clip();
    for (let i = 0; i < 14; i++) {
      c.fillStyle = i % 2 ? '#178a4c' : '#1da35a';
      c.fillRect(x + i * width / 14, y, width / 14 + 1, height);
    }
    const sheen = c.createLinearGradient(x, y, x + width, y + height);
    sheen.addColorStop(0, 'rgba(255,255,255,0.13)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
    c.fillStyle = sheen; c.fillRect(x, y, width, height);
    c.restore();

    c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 3;
    c.strokeRect(x, y, width, height);
    c.beginPath(); c.moveTo(x + width / 2, y); c.lineTo(x + width / 2, y + height); c.stroke();
    c.beginPath(); c.arc(x + width / 2, y + height / 2, 76, 0, 6.29); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + width / 2, y + height / 2, 4, 0, 6.29); c.fill();
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const dir = side === 0 ? 1 : -1;
      c.strokeRect(side === 0 ? gx : gx - 150, y + height / 2 - 150, 150, 300);
      c.strokeRect(side === 0 ? gx : gx - 64, y + height / 2 - 84, 64, 168);
      c.beginPath(); c.arc(gx + dir * 104, y + height / 2, 4, 0, 6.29); c.fill();
      c.beginPath();
      c.arc(gx + dir * 104, y + height / 2, 58, side === 0 ? -0.654 : Math.PI - 0.654, side === 0 ? 0.654 : Math.PI + 0.654);
      c.stroke();
    }
    for (const [cx, cy, a0] of [[x, y, 0], [x + width, y, Math.PI / 2], [x + width, y + height, Math.PI], [x, y + height, Math.PI * 1.5]]) {
      c.beginPath(); c.arc(cx, cy, 18, a0, a0 + Math.PI / 2); c.stroke();
    }
  }

  drawGoals(c) {
    const midY = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      c.fillStyle = 'rgba(240,248,255,0.20)';
      c.fillRect(gx, midY - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        c.beginPath(); c.moveTo(gx + i * GOAL.depth / 4, midY - GOAL.mouth / 2); c.lineTo(gx + i * GOAL.depth / 4, midY + GOAL.mouth / 2); c.stroke();
      }
      for (let i = 0; i <= 8; i++) {
        const yy = midY - GOAL.mouth / 2 + i * GOAL.mouth / 8;
        c.beginPath(); c.moveTo(gx, yy); c.lineTo(gx + GOAL.depth, yy); c.stroke();
      }
      c.strokeStyle = '#ffffff'; c.lineWidth = 5;
      c.strokeRect(gx, midY - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      c.fillStyle = '#ffdf6b';
      for (const py of [midY - GOAL.mouth / 2, midY + GOAL.mouth / 2]) {
        c.beginPath(); c.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, py, 6, 0, 6.29); c.fill();
      }
    }
  }

  drawTrail(c, world) {
    world.ball.trail.forEach((t, i) => {
      c.fillStyle = `rgba(255,255,255,${0.20 - i * 0.013})`;
      c.beginPath(); c.arc(t.x, t.y - t.z * 0.55, 8 - i * 0.35, 0, 6.29); c.fill();
    });
  }

  drawPlayer(c, world, p) {
    const team = TEAMS[p.team];
    const speed = Math.hypot(p.vx, p.vy);
    const stride = speed > 18 ? Math.sin(p.runPhase) * 9 : 0;
    const bob = speed > 18 ? Math.abs(Math.cos(p.runPhase)) * 2.4 : Math.sin(world.time * 2 + p.idx) * 0.7;
    const lunge = p.lunge * 7;
    const x = p.x + Math.cos(p.facing) * lunge;
    const y = p.y + Math.sin(p.facing) * lunge;

    if (p === world.selected && world.phase === 'play') {
      c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, y + 19, 24, 9, 0, 0, 6.29); c.stroke();
      c.strokeStyle = '#12c2a0'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, y + 19, 29, 11, 0, 0, 6.29); c.stroke();
      const ax = x + Math.cos(p.facing) * 38, ay = y + Math.sin(p.facing) * 38;
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax - Math.cos(p.facing - 0.45) * 11, ay - Math.sin(p.facing - 0.45) * 11);
      c.lineTo(ax - Math.cos(p.facing + 0.45) * 11, ay - Math.sin(p.facing + 0.45) * 11); c.closePath(); c.fill();
    }
    // Shadow, legs and boots.
    c.fillStyle = 'rgba(0,0,0,0.30)';
    c.beginPath(); c.ellipse(x, y + 20, 19, 7, 0, 0, 6.29); c.fill();
    c.strokeStyle = team.skin[p.idx]; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 5, y + 7 - bob); c.lineTo(x - 7 + stride, y + 19); c.stroke();
    c.beginPath(); c.moveTo(x + 5, y + 7 - bob); c.lineTo(x + 7 - stride, y + 19); c.stroke();
    c.strokeStyle = team.socks; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x - 7 + stride, y + 15); c.lineTo(x - 7 + stride, y + 20); c.stroke();
    c.beginPath(); c.moveTo(x + 7 - stride, y + 15); c.lineTo(x + 7 - stride, y + 20); c.stroke();
    // Shorts and striped shirt.
    c.fillStyle = team.shorts;
    this.roundRect(c, x - 11, y + 1 - bob, 22, 11, 4); c.fill();
    c.fillStyle = team.shirt;
    this.roundRect(c, x - 13, y - 18 - bob, 26, 22, 7); c.fill();
    c.fillStyle = team.shirtDark;
    c.fillRect(x - 13, y - 9 - bob, 26, 4);
    c.fillRect(x - 3, y - 18 - bob, 6, 22);
    // Arms swinging against the stride.
    c.strokeStyle = team.skin[p.idx]; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x - 12, y - 13 - bob); c.lineTo(x - 17, y - 2 - bob - stride * 0.55); c.stroke();
    c.beginPath(); c.moveTo(x + 12, y - 13 - bob); c.lineTo(x + 17, y - 2 - bob + stride * 0.55); c.stroke();
    // Number, head and hair.
    c.fillStyle = p.team === 0 ? '#ffffff' : '#17233b';
    c.font = '900 11px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText(String([1, 4, 5, 8, 9][p.idx]), x, y - 4 - bob);
    c.fillStyle = team.skin[p.idx];
    c.beginPath(); c.arc(x, y - 27 - bob, 9, 0, 6.29); c.fill();
    c.fillStyle = p.idx % 2 ? '#17120e' : '#2b1c10';
    c.beginPath(); c.arc(x, y - 30 - bob, 9, Math.PI, 6.29); c.fill();
    if (p.role === 'GK') {
      c.fillStyle = '#ff5d8f';
      c.beginPath(); c.arc(x - 18, y - 2 - bob - stride * 0.55, 5, 0, 6.29); c.fill();
      c.beginPath(); c.arc(x + 18, y - 2 - bob + stride * 0.55, 5, 0, 6.29); c.fill();
    }
  }

  drawBall(c, world) {
    const b = world.ball;
    const lift = b.z * 0.55;
    const radius = 9 + b.z * 0.035;
    c.fillStyle = `rgba(0,0,0,${0.34 - Math.min(0.18, b.z / 700)})`;
    c.beginPath(); c.ellipse(b.x, b.y + 8, radius * 1.05, radius * 0.42, 0, 0, 6.29); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(b.x, b.y - lift, radius, 0, 6.29); c.fill();
    c.strokeStyle = '#17233b'; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = '#17233b';
    const spin = world.time * 4;
    for (let i = 0; i < 5; i++) {
      const a = spin + i * 6.283 / 5;
      c.beginPath();
      c.arc(b.x + Math.cos(a) * radius * 0.58, b.y - lift + Math.sin(a) * radius * 0.58, radius * 0.24, 0, 6.29);
      c.fill();
    }
    c.beginPath(); c.arc(b.x, b.y - lift, radius * 0.30, 0, 6.29); c.fill();
  }

  drawConfetti(c, world) {
    for (const p of world.confetti) {
      c.save(); c.translate(p.x, p.y); c.rotate(p.spin);
      c.fillStyle = p.colour; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      c.restore();
    }
  }

  drawHud(c, world) {
    // Broadcast scoreboard: both clubs, the score and the match clock.
    c.fillStyle = 'rgba(4,18,30,0.88)';
    this.roundRect(c, VIEW.width / 2 - 252, 8, 504, 58, 14); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = TEAMS[0].shirt; this.roundRect(c, VIEW.width / 2 - 240, 17, 118, 40, 9); c.fill();
    c.fillStyle = TEAMS[1].shirt; this.roundRect(c, VIEW.width / 2 + 122, 17, 118, 40, 9); c.fill();
    c.textAlign = 'center';
    c.fillStyle = '#ffffff'; c.font = '900 21px system-ui, sans-serif';
    c.fillText('COMETS', VIEW.width / 2 - 181, 44);
    c.fillStyle = '#17233b'; c.fillText('SHARKS', VIEW.width / 2 + 181, 44);
    c.fillStyle = '#ffffff'; c.font = '900 34px system-ui, sans-serif';
    c.fillText(`${world.score[0]} — ${world.score[1]}`, VIEW.width / 2, 45);
    c.font = '800 15px system-ui, sans-serif'; c.fillStyle = '#ffd166';
    c.fillText(world.clockText(), VIEW.width / 2, 62);

    // Stamina and controls.
    c.fillStyle = 'rgba(4,18,30,0.72)';
    this.roundRect(c, 86, 682, 238, 28, 9); c.fill();
    c.fillStyle = '#ffffff'; c.font = '800 12px system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText('STAMINA', 98, 700);
    c.fillStyle = 'rgba(255,255,255,0.25)'; this.roundRect(c, 166, 690, 142, 11, 6); c.fill();
    c.fillStyle = world.selected.stamina > 0.3 ? '#12c2a0' : '#ff5d5d';
    this.roundRect(c, 166, 690, 142 * world.selected.stamina, 11, 6); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '700 14px system-ui, sans-serif'; c.textAlign = 'right';
    c.fillText('WASD move · SHIFT sprint · SPACE pass/tackle · CLICK shoot · E switch', VIEW.width - 86, 701);

    if (world.messageTimer > 0 && world.phase !== 'goal') {
      c.textAlign = 'center'; c.font = '900 30px system-ui, sans-serif';
      c.fillStyle = 'rgba(4,18,30,0.72)';
      const w = c.measureText(world.message).width + 44;
      this.roundRect(c, VIEW.width / 2 - w / 2, 626, w, 44, 12); c.fill();
      c.fillStyle = '#ffffff'; c.fillText(world.message, VIEW.width / 2, 657);
    }
  }

  drawMenu(c, world) {
    c.fillStyle = 'rgba(3,14,24,0.58)'; c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.textAlign = 'center';
    c.fillStyle = '#ffd166'; c.font = '900 25px system-ui, sans-serif';
    c.fillText('FIVE-A-SIDE STREET SOCCER', VIEW.width / 2, 176);
    c.fillStyle = '#ffffff'; c.font = '900 76px system-ui, sans-serif';
    c.fillText('NEON NUSANTARA CUP', VIEW.width / 2, 248);
    c.font = '800 27px system-ui, sans-serif';
    c.fillStyle = TEAMS[0].shirt; c.fillText('JAKARTA COMETS', VIEW.width / 2 - 205, 306);
    c.fillStyle = '#ffffff'; c.fillText('v', VIEW.width / 2, 306);
    c.fillStyle = TEAMS[1].shirt; c.fillText('SURABAYA SHARKS', VIEW.width / 2 + 215, 306);
    c.fillStyle = 'rgba(4,18,30,0.86)';
    this.roundRect(c, VIEW.width / 2 - 330, 344, 660, 150, 18); c.fill();
    c.fillStyle = '#eaf7ff'; c.font = '700 21px system-ui, sans-serif';
    c.fillText('Shape the move: pass, press, sprint and shoot.', VIEW.width / 2, 390);
    c.font = '600 18px system-ui, sans-serif';
    c.fillText('WASD / arrows move · SPACE pass or tackle', VIEW.width / 2, 428);
    c.fillText('Mouse aim + CLICK shoot · SHIFT sprint · E switch player', VIEW.width / 2, 458);
    const pulse = 1 + Math.sin(world.time * 4) * 0.025;
    c.save(); c.translate(VIEW.width / 2, 548); c.scale(pulse, pulse);
    c.fillStyle = '#12c2a0'; this.roundRect(c, -190, -31, 380, 62, 31); c.fill();
    c.fillStyle = '#ffffff'; c.font = '900 25px system-ui, sans-serif';
    c.fillText('CLICK OR PRESS ENTER', 0, 9);
    c.restore();
  }

  drawGoalBanner(c, world) {
    c.textAlign = 'center';
    c.font = '900 92px system-ui, sans-serif';
    c.lineWidth = 10; c.strokeStyle = 'rgba(4,18,30,0.85)';
    c.strokeText('GOAL!', VIEW.width / 2, 252);
    c.fillStyle = '#ffd166'; c.fillText('GOAL!', VIEW.width / 2, 252);
    c.font = '900 30px system-ui, sans-serif'; c.fillStyle = '#ffffff';
    c.fillText(world.message, VIEW.width / 2, 302);
  }

  drawFullTime(c, world) {
    c.fillStyle = 'rgba(3,14,24,0.66)'; c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.fillStyle = 'rgba(4,24,40,0.94)';
    this.roundRect(c, VIEW.width / 2 - 360, 112, 720, 496, 24); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#ffd166'; c.font = '900 28px system-ui, sans-serif';
    c.fillText('FULL TIME', VIEW.width / 2, 188);
    const winner = world.score[0] === world.score[1] ? 'HONOURS EVEN' : `${TEAMS[world.score[0] > world.score[1] ? 0 : 1].name.toUpperCase()} WIN`;
    c.fillStyle = '#ffffff'; c.font = '900 48px system-ui, sans-serif';
    c.fillText(winner, VIEW.width / 2, 246);
    c.font = '900 72px system-ui, sans-serif';
    c.fillText(`${world.score[0]} — ${world.score[1]}`, VIEW.width / 2, 330);
    c.font = '800 22px system-ui, sans-serif';
    c.fillStyle = TEAMS[0].shirt; c.fillText('JAKARTA COMETS', VIEW.width / 2 - 190, 374);
    c.fillStyle = TEAMS[1].shirt; c.fillText('SURABAYA SHARKS', VIEW.width / 2 + 190, 374);
    const totalPossession = Math.max(1, world.stats.possession[0] + world.stats.possession[1]);
    const rows = [
      ['Shots', world.stats.shots], ['Passes', world.stats.passes], ['Tackles won', world.stats.tackles],
      ['Possession', [`${Math.round(world.stats.possession[0] / totalPossession * 100)}%`, `${Math.round(world.stats.possession[1] / totalPossession * 100)}%`]],
    ];
    c.font = '700 20px system-ui, sans-serif';
    rows.forEach(([label, values], i) => {
      const y = 414 + i * 32;
      c.fillStyle = '#ffffff'; c.fillText(String(values[0]), VIEW.width / 2 - 190, y);
      c.fillStyle = '#b9d4e6'; c.fillText(label, VIEW.width / 2, y);
      c.fillStyle = '#ffffff'; c.fillText(String(values[1]), VIEW.width / 2 + 190, y);
    });
    c.fillStyle = '#12c2a0'; this.roundRect(c, VIEW.width / 2 - 180, 536, 360, 48, 24); c.fill();
    c.fillStyle = '#ffffff'; c.font = '900 21px system-ui, sans-serif';
    c.fillText('PRESS R FOR A REMATCH', VIEW.width / 2, 567);
  }

  centreText(c, title, subtitle) {
    c.fillStyle = 'rgba(3,14,24,0.55)'; c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.textAlign = 'center'; c.fillStyle = '#ffffff';
    c.font = '900 64px system-ui, sans-serif'; c.fillText(title, VIEW.width / 2, 350);
    c.font = '700 22px system-ui, sans-serif'; c.fillText(subtitle, VIEW.width / 2, 392);
  }

  roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
}
