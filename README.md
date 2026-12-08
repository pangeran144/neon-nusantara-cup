# Neon Nusantara Cup

Five-a-side street soccer in the browser: **Jakarta Comets** (you) vs **Surabaya Sharks** (AI). Built as an entry for the make.fun bounty "Make the best soccer game" (December 2026). No dependencies, no build step, no external assets — everything is drawn on canvas and every sound is synthesized with WebAudio.

## Play

Serve the `game/` folder with any static server and open it:

```bash
cd game
python3 -m http.server 8000
# open http://localhost:8000
```

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint (drains stamina) |
| Space / J | Pass, or tackle when defending |
| Mouse aim + click, or K / L | Shoot |
| E / Tab | Switch player |
| P | Pause |
| M | Mute |
| R / Enter | Start / rematch |

## Features

- Full match flow: menu, kickoff, goals with celebrations, accelerated 90-minute clock, full-time stats and rematch.
- Passing picks a teammate by aim direction, forward progress, openness and distance, with lead passes.
- Team AI: formation shape shifts with the ball, teammates make runs, nearest opponent presses, a second contains, the AI carrier dribbles, passes and shoots.
- Goalkeepers track the ball, come off their line, catch weak shots and parry strong ones.
- Ball physics with friction, height, bounce, posts and boards.
- Synthesized crowd ambience, kicks, tackles, post hits, whistles and goal jingles.

## Structure

- `game/index.html` — page shell and canvas.
- `game/src/config.js` — pitch geometry, kits, formation, tuning.
- `game/src/world.js` — simulation, AI and physics.
- `game/src/render.js` — stadium, pitch, players, HUD and overlays.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized match audio.
- `game/src/main.js` — fixed-step game loop.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=play|start|goal|end&seed=1`).

## License

MIT
