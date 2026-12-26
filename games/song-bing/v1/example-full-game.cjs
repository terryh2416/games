#!/usr/bin/env node
// 送兵對戰 v1：自動玩完一局的範例，可以改成自己的打法。
// node example-full-game.cjs [--seed 1] [--mode classic|1|2|3] [--level 簡單]
'use strict';
const P = require('./play.cjs');
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const g = new P.Game({ seed: Number(opt('seed', '1')), mode: opt('mode', 'classic'), level: opt('level', '簡單') });
const one = o => P.act(g, [o]).results[0].ok;
// 打法：隔一列蓋一道牆、左右輪流留口，牆升成三種塔，剩的錢送兵加收入
const walls = []; for (let y = 5, k = 0; y <= 19; y += 2, k++) for (let i = 0; i < 10; i++) walls.push([k % 2 ? 10 - i : i, y]);
const kinds = ['rapid', 'heavy', 'rapid', 'aa'];
let log = 0;
while (!g.s.over && g.s.tick < 20 * 1500) {
  let s = P.state(g); const has = new Set(); s.me.board.forEach((l, y) => [...l.slice(3)].forEach((c, x) => { if ('#rha'.includes(c)) has.add(x + ',' + y); }));
  const strong = s.me.towers.length, next = walls.find(([x, y]) => !has.has(x + ',' + y));
  if (strong * 6 < has.size && s.me.gold >= s.upgradeCost[2]) { const w = walls.filter(([x, y]) => has.has(x + ',' + y) && !s.me.towers.some(t => t.x === x && t.y === y)); if (w.length) one({ op: 'upgrade', x: w[w.length >> 1][0], y: w[w.length >> 1][1], branch: kinds[strong % 4] }); }
  else if (next && s.me.gold >= s.me.wallCost) { if (!one({ op: 'build', x: next[0], y: next[1] })) walls.splice(walls.indexOf(next), 1); }
  const up = s.me.towers.filter(t => t.tier < 4).sort((a, b) => a.tier - b.tier)[0]; s = P.state(g);
  if (up && s.me.gold >= s.upgradeCost[up.tier + 1] * 1.2) one({ op: 'upgrade', x: up.x, y: up.y });
  s = P.state(g);
  const u = s.units.filter(u => u.canSend > 0 && u.incomeGain > 0 && u.cost <= s.me.gold * 0.5).sort((a, b) => b.incomeGain / b.cost - a.incomeGain / a.cost)[0]; if (u) one({ op: 'send', unit: u.unit, n: 1 });
  one({ op: 'wait', sec: 1 });
  if (g.s.tick / 1200 > log) { log++; s = P.state(g); console.log(`${s.time} 秒｜我 命 ${s.me.lives} 金 ${s.me.gold} 收入 ${s.me.income}｜對手 命 ${s.opponent.lives}`); }
}
const s = P.state(g);
console.log(JSON.stringify({ over: s.over, result: s.result, time: s.time, myLives: s.me.lives, opponentLives: s.opponent.lives }));
