// Match simulation: players, ball physics, team shape, pressing, passing and shooting.
import { FORMATION, GOAL, MATCH_SECONDS, PITCH, TEAMS, TUNING } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

export class World {
  constructor(audio) {
    this.audio = audio;
    this.players = [];
    for (let team = 0; team < 2; team++) {
      FORMATION.forEach((slot, idx) => {
        const fx = team === 0 ? slot.x : 1 - slot.x;
        this.players.push({
          team, idx, role: slot.role, speedFactor: slot.speed,
          homeX: PITCH.x + fx * PITCH.width, homeY: PITCH.y + slot.y * PITCH.height,
          x: 0, y: 0, vx: 0, vy: 0, facing: TEAMS[team].attackDir > 0 ? 0 : Math.PI,
          stamina: 1, runPhase: Math.random() * 6.28, kickCooldown: 0, tackleCooldown: 0,
          decision: Math.random() * 0.6, lunge: 0,
        });
      });
    }
    this.ball = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, receiver: null, lastTouch: 0, trail: [] };
    this.confetti = [];
    this.resetMatch();
    this.phase = 'menu';
  }

  resetMatch() {
    this.score = [0, 0];
    this.clock = 0;
    this.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] };
    this.message = '';
    this.messageTimer = 0;
    this.kickoff(0);
  }

  kickoff(team) {
    for (const p of this.players) {
      p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
      p.facing = TEAMS[p.team].attackDir > 0 ? 0 : Math.PI;
    }
    const centre = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
    const taker = this.players[team * 5 + 3];
    taker.x = centre.x - TEAMS[team].attackDir * 26; taker.y = centre.y;
    const partner = this.players[team * 5 + 4];
    partner.x = centre.x - TEAMS[team].attackDir * 70; partner.y = centre.y - 64;
    Object.assign(this.ball, { x: centre.x, y: centre.y, vx: 0, vy: 0, z: 0, vz: 0, owner: taker, receiver: null, lastTouch: team, trail: [] });
    this.selected = team === 0 ? taker : this.players[3];
    this.celebration = 0;
  }

  goalCentre(teamAttacking) {
    return {
      x: teamAttacking === 0 ? PITCH.x + PITCH.width : PITCH.x,
      y: PITCH.y + PITCH.height / 2,
    };
  }

  startMatch() {
    this.resetMatch();
    this.phase = 'play';
    this.audio.ensure(); this.audio.whistle(1);
    this.flash('KICK OFF');
  }

  flash(text, seconds = 1.6) { this.message = text; this.messageTimer = seconds; }

  update(dt, input) {
    this.time = (this.time || 0) + dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    this.updateConfetti(dt);

    if (input.wasPressed('m')) this.flash(this.audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1);
    if (this.phase === 'menu') {
      if (input.wasPressed('enter', ' ') || input.mouse.clicked) this.startMatch();
      return;
    }
    if (this.phase === 'fulltime') {
      if (input.wasPressed('r', 'enter') || input.mouse.clicked) this.startMatch();
      return;
    }
    if (input.wasPressed('p')) {
      this.phase = this.phase === 'paused' ? 'play' : 'paused';
      this.flash(this.phase === 'paused' ? 'PAUSED' : 'PLAY ON', 1);
    }
    if (this.phase === 'paused') return;
    if (this.phase === 'goal') {
      this.celebration -= dt;
      this.updateBallPhysics(dt);
      if (this.celebration <= 0) { this.kickoff(this.conceded); this.phase = 'play'; this.audio.whistle(1); }
      return;
    }

    this.clock += dt;
    if (this.clock >= MATCH_SECONDS) {
      this.phase = 'fulltime';
      this.audio.whistle(3);
      return;
    }
    if (this.ball.owner) this.stats.possession[this.ball.owner.team] += dt;

    this.handlePlayerInput(dt, input);
    for (const p of this.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.lunge = Math.max(0, p.lunge - dt * 3);
      if (p !== this.selected) this.updateAI(p, dt);
    }
    this.separatePlayers();
    this.updateBall(dt);
  }

  handlePlayerInput(dt, input) {
    const me = this.selected;
    const axis = input.axis();
    const sprinting = input.sprint && me.stamina > 0.02 && axis.active;
    const speed = TUNING.playerSpeed * me.speedFactor * (sprinting ? TUNING.sprintMultiplier : 1);
    me.vx = axis.x * speed; me.vy = axis.y * speed;
    me.x = clamp(me.x + me.vx * dt, PITCH.x + 14, PITCH.x + PITCH.width - 14);
    me.y = clamp(me.y + me.vy * dt, PITCH.y + 14, PITCH.y + PITCH.height - 14);
    if (axis.active) { me.facing = Math.atan2(axis.y, axis.x); me.runPhase += dt * (sprinting ? 15 : 11); }
    me.stamina = clamp(me.stamina + (sprinting ? -dt * 0.34 : dt * 0.16), 0, 1);

    if (input.wasPressed('e', 'tab')) this.switchPlayer();
    const mine = this.ball.owner === me;
    if (mine && input.wasPressed(' ', 'j')) this.passBall(me, input);
    else if (!mine && input.wasPressed(' ', 'j')) this.tackle(me);
    if (mine && (input.mouse.clicked || input.wasPressed('k', 'l'))) {
      const target = input.mouse.clicked ? input.mouse : this.goalCentre(0);
      this.shoot(me, target);
    }
  }

  switchPlayer() {
    const candidates = this.players.filter((p) => p.team === 0 && p.role !== 'GK');
    candidates.sort((a, b) => dist(a, this.ball) - dist(b, this.ball));
    this.selected = candidates[0] === this.selected && candidates[1] ? candidates[1] : candidates[0];
  }

  passBall(from, input = null) {
    const mates = this.players.filter((p) => p.team === from.team && p !== from && p.role !== 'GK');
    let aim = { x: TEAMS[from.team].attackDir, y: 0 };
    if (input && input.axis().active) aim = input.axis();
    let best = mates[0], bestScore = -Infinity;
    for (const mate of mates) {
      const to = norm(mate.x - from.x, mate.y - from.y);
      const forward = to.x * TEAMS[from.team].attackDir;
      const aligned = to.x * aim.x + to.y * aim.y;
      const openness = Math.min(...this.players.filter((p) => p.team !== from.team).map((p) => dist(p, mate)));
      const score = aligned * 2.2 + forward * 0.8 + openness / 260 - dist(from, mate) / 900;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    const lead = 0.32;
    const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
    const dir = norm(tx - from.x, ty - from.y);
    const speed = clamp(dist(from, best) * 2.1, 330, TUNING.passSpeed + 130);
    this.releaseBall(from, dir.x * speed, dir.y * speed, 0, best);
    this.stats.passes[from.team]++;
    this.audio.kick(0.35);
    if (from.team === 0) this.selected = best;
  }

  shoot(from, target) {
    const dir = norm(target.x - from.x, target.y - from.y);
    const range = Math.hypot(target.x - from.x, target.y - from.y);
    const power = clamp(0.55 + range / 620, 0.6, 1.12);
    this.releaseBall(from, dir.x * TUNING.shotSpeed * power, dir.y * TUNING.shotSpeed * power, 190 * power, null);
    this.stats.shots[from.team]++;
    this.audio.kick(1);
    this.flash(from.team === 0 ? 'SHOT!' : 'SHARKS SHOOT!', 0.8);
  }

  releaseBall(from, vx, vy, vz, receiver) {
    Object.assign(this.ball, {
      x: from.x + Math.cos(from.facing) * 18, y: from.y + Math.sin(from.facing) * 18,
      vx, vy, vz, z: Math.max(this.ball.z, 2), owner: null, receiver, lastTouch: from.team,
    });
    from.kickCooldown = 0.45;
  }

  tackle(me) {
    if (me.tackleCooldown > 0) return;
    me.tackleCooldown = 0.75; me.lunge = 1;
    const owner = this.ball.owner;
    this.audio.tackle();
    if (owner && owner.team !== me.team && dist(me, owner) < TUNING.tackleRange + 14) {
      const dir = norm(this.ball.x - me.x, this.ball.y - me.y);
      this.ball.owner = null; this.ball.receiver = me;
      this.ball.vx = dir.x * 190; this.ball.vy = dir.y * 190; this.ball.lastTouch = me.team;
      owner.kickCooldown = 0.8;
      this.stats.tackles[me.team]++;
      this.flash('BALL WON!', 0.9);
    }
  }

  updateAI(p, dt) {
    const ball = this.ball;
    const owner = ball.owner;
    const myTeamHasBall = owner && owner.team === p.team;
    const iHaveBall = owner === p;
    let target = this.shapeTarget(p);
    let speed = TUNING.aiSpeed * p.speedFactor;

    if (p.role === 'GK') {
      const goalX = p.team === 0 ? PITCH.x + 34 : PITCH.x + PITCH.width - 34;
      const comeOut = Math.abs(ball.x - goalX) < 190 && !myTeamHasBall;
      target = { x: goalX + (comeOut ? TEAMS[p.team].attackDir * 42 : 0), y: clamp(ball.y, PITCH.y + PITCH.height / 2 - 92, PITCH.y + PITCH.height / 2 + 92) };
      speed *= 1.12;
    } else if (iHaveBall) {
      this.aiWithBall(p, dt);
      return;
    } else if (myTeamHasBall) {
      // Make a run into a lane ahead of the ball instead of standing in formation.
      const lane = (p.idx - 2) * 92;
      target = {
        x: clamp(ball.x + TEAMS[p.team].attackDir * (130 + p.idx * 26), PITCH.x + 50, PITCH.x + PITCH.width - 50),
        y: clamp(PITCH.y + PITCH.height / 2 + lane, PITCH.y + 46, PITCH.y + PITCH.height - 46),
      };
      if (p.role === 'DF') target.x = clamp(p.homeX + TEAMS[p.team].attackDir * 90, PITCH.x + 50, PITCH.x + PITCH.width - 50);
    } else if (owner && owner.team !== p.team) {
      const mates = this.players.filter((q) => q.team === p.team && q.role !== 'GK' && q !== this.selected);
      mates.sort((a, b) => dist(a, owner) - dist(b, owner));
      if (mates[0] === p) { target = { x: owner.x, y: owner.y }; speed *= 1.06; }
      else if (mates[1] === p) target = { x: (owner.x + p.homeX) / 2, y: (owner.y + p.homeY) / 2 };
      if (p.team === 1 && mates[0] === p && dist(p, owner) < 40 && p.tackleCooldown <= 0 && Math.random() < dt * 1.5) {
        p.tackleCooldown = 1.1; p.lunge = 1;
        if (Math.random() < 0.62) {
          ball.owner = null; ball.receiver = p;
          ball.vx = -owner.vx * 0.4 - 120; ball.vy = (Math.random() - 0.5) * 220;
          this.stats.tackles[1]++;
          this.flash('SHARKS WIN IT BACK', 0.9);
        }
      }
    } else if (!owner && ball.receiver === p) {
      target = { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18 };
      speed *= 1.08;
    } else if (!owner) {
      const mates = this.players.filter((q) => q.team === p.team && q.role !== 'GK' && q !== this.selected);
      mates.sort((a, b) => dist(a, ball) - dist(b, ball));
      if (mates[0] === p) target = { x: ball.x, y: ball.y };
    }
    this.moveToward(p, target, speed, dt);
  }

  shapeTarget(p) {
    const shift = (this.ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
    return {
      x: clamp(p.homeX + shift, PITCH.x + 36, PITCH.x + PITCH.width - 36),
      y: clamp(p.homeY + (this.ball.y - (PITCH.y + PITCH.height / 2)) * 0.10, PITCH.y + 36, PITCH.y + PITCH.height - 36),
    };
  }

  aiWithBall(p, dt) {
    p.decision -= dt;
    const goal = this.goalCentre(p.team);
    const nearest = Math.min(...this.players.filter((q) => q.team !== p.team).map((q) => dist(q, p)));
    const rangeToGoal = Math.abs(goal.x - p.x);
    if (p.decision <= 0) {
      p.decision = 0.55 + Math.random() * 0.7;
      if (rangeToGoal < 330 && Math.abs(p.y - goal.y) < 230) { this.shoot(p, { x: goal.x, y: goal.y + (Math.random() - 0.5) * 92 }); return; }
      if (nearest < 92 && Math.random() < 0.78) { this.passBall(p); return; }
    }
    const dodge = nearest < 110 ? Math.sin(this.time * 3.1 + p.idx) * 130 : 0;
    const target = { x: goal.x, y: clamp(goal.y + dodge + (p.y - goal.y) * 0.35, PITCH.y + 50, PITCH.y + PITCH.height - 50) };
    this.moveToward(p, target, TUNING.aiSpeed * p.speedFactor * 0.96, dt);
  }

  moveToward(p, target, speed, dt) {
    const dx = target.x - p.x, dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const step = Math.min(d, speed * dt);
    p.vx = dx / d * speed; p.vy = dy / d * speed;
    p.x += dx / d * step; p.y += dy / d * step;
    p.facing = Math.atan2(dy, dx);
    p.runPhase += dt * 11;
  }

  separatePlayers() {
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 27) {
          const push = (27 - d) / 2;
          a.x -= dx / d * push; a.y -= dy / d * push;
          b.x += dx / d * push; b.y += dy / d * push;
        }
      }
    }
  }

  updateBall(dt) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      const dribble = 19 + Math.min(10, Math.hypot(owner.vx, owner.vy) / 42);
      ball.x = owner.x + Math.cos(owner.facing) * dribble;
      ball.y = owner.y + Math.sin(owner.facing) * dribble;
      ball.vx = owner.vx; ball.vy = owner.vy; ball.z = 0; ball.vz = 0;
      this.pushTrail();
      return;
    }
    this.updateBallPhysics(dt);
    if (this.phase !== 'play') return;
    this.tryControlBall();
  }

  updateBallPhysics(dt) {
    const ball = this.ball;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    const friction = Math.pow(TUNING.ballFriction, dt);
    ball.vx *= friction; ball.vy *= friction;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt; ball.vz -= 620 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.42 : 0; }
    }
    this.pushTrail();
    const midY = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(ball.y - midY) < GOAL.mouth / 2;
    // Goals first, then posts and boards keep the street game flowing.
    if (this.phase === 'play' && inMouth && ball.x > PITCH.x + PITCH.width + 8) return this.scoreGoal(0);
    if (this.phase === 'play' && inMouth && ball.x < PITCH.x - 8) return this.scoreGoal(1);
    for (const postY of [midY - GOAL.mouth / 2, midY + GOAL.mouth / 2]) {
      for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
        const d = Math.hypot(ball.x - postX, ball.y - postY);
        if (d < 13 && d > 0.01) {
          const n = norm(ball.x - postX, ball.y - postY);
          const dot = ball.vx * n.x + ball.vy * n.y;
          ball.vx = (ball.vx - 2 * dot * n.x) * 0.72;
          ball.vy = (ball.vy - 2 * dot * n.y) * 0.72;
          ball.x = postX + n.x * 14; ball.y = postY + n.y * 14;
          this.audio.post(); this.flash('OFF THE POST!', 1);
        }
      }
    }
    if (ball.y < PITCH.y + 8) { ball.y = PITCH.y + 8; ball.vy = Math.abs(ball.vy) * 0.72; }
    if (ball.y > PITCH.y + PITCH.height - 8) { ball.y = PITCH.y + PITCH.height - 8; ball.vy = -Math.abs(ball.vy) * 0.72; }
    if (!inMouth && ball.x < PITCH.x + 8) { ball.x = PITCH.x + 8; ball.vx = Math.abs(ball.vx) * 0.72; }
    if (!inMouth && ball.x > PITCH.x + PITCH.width - 8) { ball.x = PITCH.x + PITCH.width - 8; ball.vx = -Math.abs(ball.vx) * 0.72; }
    if (inMouth) {
      ball.x = clamp(ball.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.width + GOAL.depth);
      if (Math.abs(ball.y - midY) > GOAL.mouth / 2 - 6 && (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.width)) {
        ball.vy *= -0.5; ball.y = midY + Math.sign(ball.y - midY) * (GOAL.mouth / 2 - 7);
      }
    }
  }

  pushTrail() {
    this.ball.trail.unshift({ x: this.ball.x, y: this.ball.y, z: this.ball.z });
    if (this.ball.trail.length > 14) this.ball.trail.pop();
  }

  tryControlBall() {
    const ball = this.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of this.players) {
      if (p.kickCooldown > 0) continue;
      const d = dist(p, ball);
      const reach = p.role === 'GK' ? 40 : TUNING.controlRange;
      if (d > reach || ball.z > 46) continue;
      if (p.role === 'GK' && speed > 430) {
        // A strong hand: parry the shot away instead of catching it cleanly.
        const away = norm(ball.x - p.x, ball.y - p.y - 60);
        ball.vx = away.x * 390 + TEAMS[p.team].attackDir * 160;
        ball.vy = away.y * 390;
        ball.receiver = null; ball.lastTouch = p.team; p.kickCooldown = 0.7;
        this.flash('WHAT A SAVE!', 1.1); this.audio.kick(0.7);
        return;
      }
      if (speed > 620 && ball.receiver !== p) continue;
      ball.owner = p; ball.receiver = null; ball.lastTouch = p.team;
      p.facing = Math.atan2(ball.vy, ball.vx) || p.facing;
      if (p.team === 0 && p.role !== 'GK') this.selected = p;
      if (p.role === 'GK') p.decision = 0.8;
      return;
    }
    if (speed < 26) {
      const nearest = [...this.players].sort((a, b) => dist(a, ball) - dist(b, ball))[0];
      if (dist(nearest, ball) < 44) ball.receiver = nearest;
    }
  }

  scoreGoal(team) {
    this.score[team]++;
    this.conceded = 1 - team;
    this.phase = 'goal';
    this.celebration = 2.8;
    this.ball.vx *= 0.25; this.ball.vy *= 0.25;
    this.audio.goal();
    this.flash(team === 0 ? 'GOAL! COMETS SCORE!' : 'GOAL FOR THE SHARKS', 2.6);
    const colours = [TEAMS[team].shirt, '#ffffff', '#ff5d8f', '#ffd166'];
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: this.ball.x, y: this.ball.y,
        vx: (Math.random() - 0.5) * 520, vy: -Math.random() * 420 - 80,
        life: 1.6 + Math.random(), colour: colours[i % colours.length], size: 3 + Math.random() * 5,
        spin: Math.random() * 6.28,
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 520 * dt; c.life -= dt; c.spin += dt * 9;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0);
  }

  clockText() {
    const minute = Math.min(90, Math.floor(this.clock / MATCH_SECONDS * 90));
    const second = Math.floor((this.clock / MATCH_SECONDS * 90 - minute) * 60);
    return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
  }
}
