#!/usr/bin/env node
// 範例：打完一整局。每 2 秒看一次局面，決定下一步，最後寫出存檔。
// node example-full-game.cjs [--seed 1] [--hero meng] [--diff easy] [--out example-save.json]
// 只讀 play.state() 給的資訊，和指令 play.cjs state 印的一樣。想自己寫打法，改 decide 就好。
'use strict';
const play = require('./play.cjs');
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a[i + 1]; };

function decide(s, mem) {
  const ops = [], me = s.me, near = s.enemyUnits.filter(u => u.dist < 180).length;
  for (const k of ['hero', 'troop', 'guard']) { const t = me.tech[k]; if (t.nextCost && me.iron >= t.nextCost) { ops.push({ op: 'research', k }); break; } }
  for (const k of ['r', 'q', 'e', 'w']) if (me.skills[k].canLearn) { ops.push({ op: 'learn', k }); break; }
  const wait = { op: 'wait', sec: 2 };
  if (me.dead || me.recallSec) return ops.concat(wait);
  if (me.atBase && me.gold >= 150) ops.push({ op: 'summon', k: 'heavy', lane: 'mid' });
  // 血少就回家，補到九成再出門
  if (me.hp < me.maxhp * 0.35) mem.home = true;
  if (me.hp > me.maxhp * 0.9) mem.home = false;
  if (mem.home) {
    if (me.atBase) return ops.concat({ op: 'stop' }, wait);
    if (!s.enemyUnits.some(u => u.dist < 350) && !s.enemyHero) return ops.concat({ op: 'recall' }, wait);
    return ops.concat({ op: 'goto', x: s.bases[0].x, y: s.bases[0].y }, wait);
  }
  for (const k of ['r', 'q', 'w', 'e']) if (me.skills[k].lv && !me.skills[k].cooldownSec && near >= 3) { ops.push({ op: 'cast', k }); break; }
  // 走中路：跟著我方最前面的兵；兵到了塔邊就打塔，內塔倒了就打主堡
  const lane = s.lanes.mid, goal = s.bases[1].attackable ? s.bases[1] : s.towers.find(t => t.side === 'enemy' && t.lane === 'mid' && t.attackable);
  const front = lane.front, gd = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  if (front && goal && gd(front, goal) < 260) ops.push({ op: 'attack', id: goal.id });
  else if (front) ops.push({ op: 'goto', x: front.x, y: front.y });
  else ops.push({ op: 'goto', x: 600, y: 900 });
  return ops.concat(wait);
}

const g = play.start(Number(opt('--seed', '1')), opt('--hero', 'meng'), opt('--diff', 'easy')), out = opt('--out', 'example-save.json'), mem = {};
let s = play.state(g), steps = 0;
while (!s.over) { s = play.act(g, decide(s, mem)).state; steps++; }
play.store(g, out);
console.log(JSON.stringify({ ok: true, save: out, steps, time: s.time, result: s.result, lv: s.me.lv, score: s.score, bases: s.bases.map(b => b.hp) }, null, 1));
