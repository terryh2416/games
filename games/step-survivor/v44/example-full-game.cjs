#!/usr/bin/env node
// 停步倖存者 v44 範例：自動玩一段。node example-full-game.cjs --seed 1 [--steps 1500] [--out 存檔.json]
// 打法很簡單：往目標走、少挨打、多殺怪；打不過而且血少就時光回溯。拿去改成自己的打法。
'use strict';
const fs = require('fs'), play = require('./play.cjs');
const opt = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
// 從目標往回數，每一格離目標幾步；目標在畫面外就用畫面邊上離它最近的空地
function dist(s) {
  const b = s.board, D = b.rows.map(r => Array(r.length).fill(Infinity)), free = (x, y) => x >= 0 && y >= 0 && x < b.w && y < b.h && b.rows[y][x] !== '#', q = [];
  const gx = s.goal.x - b.x0, gy = s.goal.y - b.y0;
  let near = Infinity; const c = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (free(x, y)) { const d = Math.max(Math.abs(x - gx), Math.abs(y - gy)); c.push([x, y, d]); near = Math.min(near, d); }
  for (const [x, y, d] of c) if (d <= near + 1) { D[y][x] = d; q.push([x, y]); }
  for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (free(x + k, y + j) && D[y + j][x + k] > D[y][x] + 1) { D[y + j][x + k] = D[y][x] + 1; q.push([x + k, y + j]); } }
  return (x, y) => { const r = D[y - b.y0], v = r && r[x - b.x0]; return Number.isFinite(v) ? v : 60; };
}
const been = new Map();
function decide(s) {
  const O = s.options;
  if (s.phase !== 'play') return O[0].act;
  const wear = O.find(o => o.act.t === 'wear' && !Object.values(s.gear.on).includes(o.act.id) && s.step % 40 === 0);
  if (wear) return wear.act;
  const re = O.filter(o => o.act.t === 're').pop();
  if (re && s.weak && s.me.hp < s.me.hpMax * 0.4) return re.act;
  const far = dist(s), at = (x, y) => [s.run, s.scene, x, y].join();
  been.set(at(s.me.x, s.me.y), (been.get(at(s.me.x, s.me.y)) || 0) + 1);
  let best = null, top = -Infinity;
  for (const o of O) {
    if (!['m', 'd', 'w'].includes(o.act.t)) continue;
    const v = (o.dead ? -1e6 : 0) - o.hurt / s.me.hpMax * 100 + o.kills * 6 - far(o.to.x, o.to.y) * 2 - (been.get(at(o.to.x, o.to.y)) || 0) * 1.5;
    if (v > top) { top = v; best = o; }
  }
  return best.act;
}
const g = play.start(Number(opt('--seed', '1'))), max = Number(opt('--steps', '1500'));
let s = play.state(g), n = 0;
while (!s.won && n++ < max) { play.act(g, [decide(s)]); s = play.state(g); }
const out = opt('--out', 'example-save.json');
fs.writeFileSync(out, JSON.stringify(g.save));
console.log(JSON.stringify({ save: out, actions: g.save.acts.length, run: s.run, chapter: s.chapter, scene: s.scene, x: s.me.x, y: s.me.y, hp: s.me.hp, power: s.power, won: s.won }));
