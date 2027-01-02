#!/usr/bin/env node
// 即時對戰：三路演武 v5.0.1：範例，從頭玩到對局結束（拆掉一方主堡，或時間到）。
// node example-full-game.cjs [--seed 1] [--hero meng] [--diff easy]
// 策略很簡單：走中路，打最近的敵人；血少回城、在溫泉買裝、錢夠就叫兵。只用 play.cjs 給的資訊。
'use strict';
const { Session } = require('./play.cjs');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const g = new Session(+arg('--seed', 1), arg('--hero', 'meng'), arg('--diff', 'easy'));
const BUY = ['sword', 'leather', 'sandal', 'halberd', 'shield', 'fangtian', 'mingguang'];
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let v = g.view(), last = '';
while (!v.over) {
  const me = v.me, ops = [];
  if (me.dead || me.inFountain) {
    for (const k of BUY) if (!me.items.includes(k)) { ops.push({ op: 'buy', k }); break; }
    if (v.me.gold >= 600) ops.push({ op: 'summon', k: 'heavy', lane: 'mid' });
  }
  if (me.dead) ops.push({ op: 'wait', sec: 2 });
  else if (me.recallSec > 0) ops.push({ op: 'wait', sec: 1 });
  else if (me.hp < me.maxhp * 0.3 && !me.inFountain) ops.push({ op: 'recall' }, { op: 'wait', sec: 1 });
  else if (me.inFountain && me.hp < me.maxhp * 0.9) ops.push({ op: 'stop' }, { op: 'wait', sec: 2 });
  else {
    const foes = v.near.filter(u => u.side === 'enemy');
    if (v.enemyHero && !v.enemyHero.dead && d(v.enemyHero, me) < 500) foes.push(v.enemyHero);
    v.towers.concat(v.bases).filter(t => t.side === 'enemy' && t.canHit && d(t, me) < 600).forEach(t => foes.push(t));
    foes.sort((a, b) => d(a, me) - d(b, me));
    if (foes.length) {
      ops.push({ op: 'fight', id: foes[0].id });
      if (me.musou >= me.musouMax) ops.push({ op: 'cast', k: 'r', x: foes[0].x, y: foes[0].y });
      else if (me.chain === 2 && me.cd.derive <= 0) ops.push({ op: 'cast', k: 'd', x: foes[0].x, y: foes[0].y });
      else if (me.chain >= 3) ops.push({ op: 'cast', k: 'h', x: foes[0].x, y: foes[0].y });
    } else {   // 沒敵人：沿中路往敵方主堡走
      const eb = v.bases.find(b => b.side === 'enemy');
      ops.push({ op: 'goto', x: Math.min(me.x + 400, eb.x), y: 780 });
    }
    ops.push({ op: 'wait', sec: 1 });
  }
  g.run(ops);
  v = g.view();
  const line = v.time.split(':')[0];
  if (line !== last) { last = line; console.log(`${v.time} Lv${v.me.lv} 血 ${v.me.hp}/${v.me.maxhp} 金 ${v.me.gold} 裝 ${v.me.items.length} 我方主堡 ${v.bases[0].hp} 敵方主堡 ${v.bases[1].hp}`); }
}
console.log(JSON.stringify({ result: v.result, time: v.time, tick: v.tick, myLv: v.me.lv, enemyLv: v.enemyHero.lv }));
