#!/usr/bin/env node
// 範例：自動玩完一整局（很弱，多半會輸），最後寫出存檔。想自己寫打法，改 decide 就好。
// node example-full-game.cjs [--seed 1] [--out example-save.json]
'use strict';
const fs = require('fs'), play = require('./play.cjs');
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a[i + 1]; };

function decide(s) {
  const has = t => s.actions.find(x => x.t === t);
  const out = s.items.find(i => i.outside), spot = out && s.placements.find(p => p.t === 'put' && p.u === out.u);
  if (spot) return { t: 'put', u: spot.u, r: spot.r, p: spot.cells[0] };   // 在外面的道具先放進背包
  if (s.phase === 'fight') return has('use') || has('stanch') || has('punch') || has('end');
  return has('take') || has('go') || has('leave') || has('skip') || s.actions[0];
}

const g = play.start(Number(opt('--seed', '1')));
let s = play.state(g), n = 0;
while (s.phase !== 'over' && n++ < 3000) { play.act(g, [decide(s)]); s = play.state(g); }
const out = opt('--out', 'example-save.json');
fs.writeFileSync(out, JSON.stringify(g.save));
console.log(JSON.stringify({ save: out, stage: s.stage, actions: g.save.acts.length, result: s.result || null }));
