#!/usr/bin/env node
// 停步倖存者 v32 範例：自動玩一段。node example-full-game.cjs --seed 1 [--steps 1500] [--out 存檔.json]
// 打法很簡單：少挨打、多殺怪、往上走；卡住而且血少就轉生。拿去改成自己的打法。
'use strict';
const fs = require('fs'), play = require('./play.cjs');
const opt = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
function decide(s) {
  const O = s.options;
  if (s.phase !== 'play') return O[0].act;
  const wear = O.find(o => o.act.t === 'wear' && !Object.values(s.gear.on).includes(o.act.id) && s.step % 40 === 0);
  if (wear) return wear.act;
  const re = O.filter(o => o.act.t === 're').pop();
  if (re && s.progress.stuck && s.me.hp < s.me.hpMax * 0.4) return re.act;
  let best = null, top = -Infinity;
  for (const o of O) {
    if (!['m', 'd', 'w'].includes(o.act.t)) continue;
    const v = (o.dead ? -1e6 : 0) - o.hurt / s.me.hpMax * 100 + o.kills * 6 + (o.act.d === 0 ? 2 : 0) - (o.act.d === 2 ? 1 : 0) + ((s.step * 7 + (o.act.d || 0) * 3) % 5) * 0.3;
    if (v > top) { top = v; best = o; }
  }
  return best.act;
}
const g = play.start(Number(opt('--seed', '1'))), max = Number(opt('--steps', '1500'));
let s = play.state(g), n = 0;
while (!s.won && n++ < max) { play.act(g, [decide(s)]); s = play.state(g); }
const out = opt('--out', 'example-save.json');
fs.writeFileSync(out, JSON.stringify(g.save));
console.log(JSON.stringify({ save: out, actions: g.save.acts.length, run: s.run, chapter: s.chapter, row: s.progress.row, hp: s.me.hp, power: s.power, won: s.won }));
