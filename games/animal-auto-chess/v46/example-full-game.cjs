#!/usr/bin/env node
// 範例：自動玩完一整局（簡單打法，不一定會贏），最後寫出存檔。想自己寫打法，改 decide 就好。
// node example-full-game.cjs [--seed 1] [--set 三國] [--map 虎牢關] [--out example-save.json]
'use strict';
const fs = require('fs'), play = require('./play.cjs');
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a[i + 1]; };

function decide(s) {
  const first = t => s.actions.find(x => x.t === t);
  if (s.phase === 'captain') return s.actions[0];
  // 寶箱沒開完不能開打；備戰區滿到拿不了，就先賣一個
  if (s.chest) return first('chest') || first('sell');
  // 先買能合成的，再買別的
  const buys = s.actions.filter(x => x.t === 'buy'), own = b => s.units.some(u => u.star === 1 && u.line === s.shop.find(x => x.i === b.i).line);
  const buy = buys.sort((x, y) => own(y) - own(x))[0];
  if (buy) return buy;
  // 場上有空位，把備戰區最強的放上去：射程短的站前面
  const on = s.units.filter(u => u.onBoard), off = s.units.filter(u => !u.onBoard).sort((x, y) => y.star - x.star);
  if (off.length && on.length < s.maxOnBoard) {
    const u = off[0], row = u.range > 1 ? 3 : 0, cost = c => Math.abs(Math.floor(c / 5) - row) * 3 + Math.abs(c % 5 - 2);
    const to = s.moves.find(m => m.id === u.id).cells.filter(c => c < 20 && !on.some(x => x.pos === c)).sort((x, y) => cost(x) - cost(y))[0];
    if (to !== undefined) return { t: 'move', id: u.id, to };
  }
  // 場上最弱的比備戰區最強的弱，就互換
  const weak = on.sort((x, y) => x.star - y.star)[0];
  if (off.length && weak && off[0].star > weak.star) return { t: 'move', id: off[0].id, to: weak.pos };
  return first('skill') || { t: 'ready' };
}

const g = play.start(Number(opt('--seed', '1')), opt('--set', '三國'), { map: opt('--map', '平地') });
let s = play.state(g), n = 0;
while (s.phase !== 'over' && n++ < 3000) {
  const r = play.act(g, [decide(s)]).results[0];
  if (!r.ok) throw new Error(r.why);
  s = play.state(g);
}
const out = opt('--out', 'example-save.json');
fs.writeFileSync(out, JSON.stringify(g.save));
console.log(JSON.stringify({ save: out, round: s.round, actions: g.save.acts.length, result: s.result || null }));
