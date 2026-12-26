#!/usr/bin/env node
// 範例：自動玩完一整局（不一定會贏），最後寫出存檔。想自己寫打法，改 decide 就好。
// node example-full-game.cjs [--seed 1] [--out example-save.json]
'use strict';
const fs = require('fs'), play = require('./play.cjs');
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a[i + 1]; };
const MOVE = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

function decide(s) {
  if (s.phase === 'level') { const v = { fuse: 5, upgrade: 4, new_weapon: 3, refine: 2, passive: 1, heal: 0 }; return { op: 'pick', n: s.options.slice().sort((p, q) => v[q.type] - v[p.type])[0].n }; }
  if (s.phase === 'route') return { op: 'pick', n: 1 };
  let best = null, top = -Infinity;
  for (const o of s.options) {   // 少扣血最重要，再來是殺怪、離怪遠、撿經驗
    const m = MOVE[o.d] || [0, 0], x = s.me.x + m[0], y = s.me.y + m[1], far = p => Math.abs(p.x - x) + Math.abs(p.y - y);
    let v = (o.dead ? -1000 : 0) - o.hurt * 10 + o.kills * 6;
    for (const e of s.enemies) v -= 3 / Math.max(1, far(e));
    if (s.gems.length) v -= Math.min(...s.gems.map(far)) * 0.5;
    const row = s.board[y] ? s.board[y].split(' ')[x] : '.'; if (row === '2') v -= 4;
    if (v > top) { top = v; best = o; }
  }
  return best.op === 'wait' ? { op: 'wait' } : { op: 'move', d: best.d };
}

const g = play.start(Number(opt('--seed', '1')));
let s = play.state(g);
while (s.phase !== 'over' && s.steps < 3000) { play.act(g, [decide(s)]); s = play.state(g); }
const out = opt('--out', 'example-save.json');
fs.writeFileSync(out, JSON.stringify(g.save));
console.log(JSON.stringify({ save: out, stage: s.stage, steps: s.steps, hp: s.me.hp, kills: s.me.kills, result: s.result || null }));
