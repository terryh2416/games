#!/usr/bin/env node
// 範例：自動玩完一整局（不一定會贏），最後寫出存檔。想自己寫打法，改 decide 就好。
// node example-full-game.cjs [--seed 1] [--out example-save.json]
'use strict';
const fs = require('fs'), play = require('./play.cjs');
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a[i + 1]; };
const MOVE = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

function decide(s) {
  const O = s.options, pick = op => O.find(o => o.op === op);
  if (s.phase === 'key') return { op: 'key', id: O[0].id };
  if (s.phase === 'level') {   // 先把主招點滿（第 3 層選廣），再點別的
    const main = O.filter(o => o.op === 'talent' && o.name === s.key), t = main.find(o => o.fork === 1) || main[0] || pick('talent');
    return t ? (t.fork ? { op: 'talent', id: t.id, fork: t.fork } : { op: 'talent', id: t.id }) : { op: 'keep' };
  }
  if (s.phase === 'route') return { op: 'pick', n: 1 };
  if (s.phase === 'prep') {   // 學了還沒裝的法術放進空格，然後開始
    const put = O.find(o => o.op === 'slot' && o.id && !s.slots.includes(o.text.split(' ')[0]) && !s.slots[o.n - 1]);
    return put ? { op: 'slot', n: put.n, id: put.id } : { op: 'go' };
  }
  let best = null, top = -Infinity;
  for (const o of O) {   // 少扣血最重要，再來是殺怪、往上走、離怪遠、撿經驗
    if (o.op === 'talent' || o.op === 'keep') continue;
    const m = MOVE[o.d] || [0, 0], k = o.op === 'roll' ? 2 : 1, x = s.me.x + m[0] * k, y = s.me.y + m[1] * k, far = q => Math.abs(q.x - x) + Math.abs(q.y - y);
    let v = (o.dead ? -1000 : 0) - o.hurt * 10 + o.kills * 6 - (o.op === 'roll' ? 2 : 0) + (o.d === 'up' ? 1.5 : 0) - (o.d === 'down' ? 1 : 0);
    for (const n of s.enemies) v -= 3 / Math.max(1, far(n));
    if (s.gems.length) v -= Math.min(...s.gems.map(far)) * 0.3;
    const row = s.board[y] ? s.board[y].split(' ')[x] : '.'; if (row === '2') v -= 4;
    if (v > top) { top = v; best = o; }
  }
  return best.op === 'wait' ? { op: 'wait' } : { op: best.op, d: best.d };
}

const g = play.start(Number(opt('--seed', '1')));
let s = play.state(g);
while (s.phase !== 'over' && s.steps < 3000) { play.act(g, [decide(s)]); s = play.state(g); }
const out = opt('--out', 'example-save.json');
fs.writeFileSync(out, JSON.stringify(g.save));
console.log(JSON.stringify({ save: out, stage: s.stage, steps: s.steps, hp: s.me.hp, kills: s.me.kills, result: s.result || null }));
