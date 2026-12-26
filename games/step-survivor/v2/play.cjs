#!/usr/bin/env node
// 停步倖存者 v2：用指令玩。只用 node 內建模組，要和 core.js 放在同一個資料夾。
// node play.cjs new --seed 1 [--out 存檔.json]
// node play.cjs act 存檔.json '[{"op":"pick","n":1},{"op":"move","d":"up"},{"op":"wait"}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON。存檔只記種子和操作，每次從頭重跑，結果相同。
'use strict';
const fs = require('fs');
const C = require('./core.js');
const GAME = 'step-survivor', VERSION = 'v2', DIR = ['up', 'right', 'down', 'left'];
const OPS = '{"op":"move","d":"up|right|down|left"} {"op":"wait"} {"op":"pick","n":1}';
class Bad extends Error {}

function start(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Bad('--seed 要是 0 以上的整數');
  return { save: { game: GAME, version: VERSION, seed, acts: [] }, st: C.newGame(seed) };
}
function load(save) {
  if (!save || save.game !== GAME || !Array.isArray(save.acts)) throw new Bad('這不是 ' + GAME + ' 的存檔');
  if (save.version !== VERSION) throw new Bad('存檔是 ' + save.version + '，這支程式是 ' + VERSION);
  const g = start(save.seed);
  for (const a of save.acts) { try { g.st = C.step(g.st, a).state; } catch (e) { throw new Bad('存檔裡有不合法的操作'); } g.save.acts.push(a); }
  return g;
}
function toAct(o, phase) {   // 格式錯丟 Bad；格式對但現在不能做，由 act 判斷
  if (!o || typeof o !== 'object') throw new Bad('每筆操作要是物件。可用：' + OPS);
  if (o.op === 'wait') return { t: 'w' };
  if (o.op === 'move' && DIR.includes(o.d)) return { t: 'm', d: DIR.indexOf(o.d) };
  if (o.op === 'pick' && Number.isInteger(o.n) && o.n > 0) return { t: phase === 'route' ? 'r' : 'c', i: o.n - 1 };
  throw new Bad('看不懂 ' + JSON.stringify(o) + '。可用：' + OPS);
}
const legal = (st, a) => C.legalActions(st).some(b => b.t === a.t && b.d === a.d && b.i === a.i);
const REASON = { play: '走不過去（牆或石頭），或現在不是選東西的時候', level: '現在要先 pick 選卡', route: '現在要先 pick 選下一關的路', over: '這局已經結束' };

function act(g, ops) {
  if (!Array.isArray(ops) || !ops.length) throw new Bad('操作要是非空的陣列');
  ops.forEach(o => toAct(o, 'play'));   // 有一筆格式錯就整批不做
  const results = [];
  for (const o of ops) {
    const a = toAct(o, g.st.phase);
    if (!legal(g.st, a)) { results.push({ op: o, ok: false, why: REASON[g.st.phase] }); break; }   // 做不到就停，後面的不做
    const before = g.st, r = C.step(g.st, a); g.st = r.state; g.save.acts.push(a);
    results.push({ op: o, ok: true, hurt: g.st.taken - before.taken, kills: g.st.kills - before.kills });
  }
  return { results, skipped: ops.length - results.length };
}

const cell = c => ({ x: c % C.W, y: Math.floor(c / C.W) });
function card(s, c, i) {
  const o = { n: i + 1 };
  if (c.k === 'pas') return Object.assign(o, { type: 'passive', name: C.PASSIVES[c.id].n, text: C.PASSIVES[c.id].t[s.pas[c.id] || 0] });
  if (c.k === 'heal') return Object.assign(o, { type: 'heal', text: `回 ${C.MEAL.hp} 血，血量上限 +${C.MEAL.max}` });
  if (c.k === 'refine') return Object.assign(o, { type: 'refine', text: C.WEAPONS[c.id].f.map(k => C.WEAPONS[k].n).join('、') + ' 各 +1 級，再多選一次' });
  const w = C.WEAPONS[c.id], had = s.weapons.find(q => q.id === c.id), lv = had ? had.lv + 1 : 1;
  return Object.assign(o, { type: { new: 'new_weapon', up: 'upgrade', fuse: 'fuse' }[c.k], name: w.n, level: lv, everySteps: C.beatOf(s, c.id), damage: C.baseDmg(s, c.id, lv), text: w.sh[lv - 1] });
}
function board(s) {
  const g = Array.from({ length: C.H }, () => Array(C.W).fill('.')), put = (c, v) => { const p = cell(c); g[p.y][p.x] = v; };
  for (const h of s.haz) for (const c of h.c) put(c, h.t <= 1 ? '!' : '2');
  for (const t of s.traps) g[t.y][t.x] = '^';
  for (const q of s.gems) g[q.y][q.x] = '*';
  for (const m of s.marks) g[m.y][m.x] = '?';
  for (const c of s.rocks) put(c, '#');
  for (const e of s.en) g[e.y][e.x] = 'E';
  g[s.y][s.x] = '@';
  return g.map(r => r.join(' '));
}
function state(g) {
  const s = g.st, o = { game: GAME, version: VERSION, seed: g.save.seed, phase: s.phase, stage: s.L + 1, stageName: C.STAGES[s.L].n, steps: s.step,
    me: { x: s.x, y: s.y, facing: DIR[s.f], hp: s.hp, maxhp: s.mhp, level: s.lv, xp: s.xp, xpNeed: s.need, kills: s.kills },
    weapons: s.weapons.map(w => ({ name: C.WEAPONS[w.id].n, level: w.lv, everySteps: C.beatOf(s, w.id), firesIn: C.countdown(s, w.id), damage: C.baseDmg(s, w.id, w.lv), text: C.WEAPONS[w.id].sh[w.lv - 1] })),
    passives: Object.keys(s.pas).map(k => ({ name: C.PASSIVES[k].n, level: s.pas[k] })) };
  if (s.phase === 'play') {
    o.board = board(s); o.legend = '@你 E怪 #石頭 *經驗 !下一步會被打 2＝兩步以上後會被打 ?要出怪 ^你的陷阱。!和2只標地上的範圍攻擊，怪撞你或射你看 options 的 hurt';
    o.enemies = s.en.map(e => ({ name: C.nameOf(e.k), x: e.x, y: e.y, hp: e.hp, dist: Math.abs(e.x - s.x) + Math.abs(e.y - s.y) }));
    o.gems = s.gems.map(q => ({ x: q.x, y: q.y }));
    o.options = C.legalActions(s).map(a => { const p = C.preview(s, a); return Object.assign(a.t === 'w' ? { op: 'wait' } : { op: 'move', d: DIR[a.d] }, { hurt: p.hurt, kills: p.kills, dead: p.dead, fires: p.fires.map(i => C.WEAPONS[i].n) }); });
  } else if (s.phase === 'level') o.options = s.choices.map((c, i) => card(s, c, i));
  else if (s.phase === 'route') o.options = s.routes.map((r, i) => ({ n: i + 1, route: C.MODS[r.m].n, text: C.MODS[r.m].t, reward: C.REWARDS[r.r].n, rewardText: C.REWARDS[r.r].t }));
  else o.result = { win: !!s.res.win, hash: C.hash(s) };
  return o;
}
module.exports = { start, load, act, state };

if (require.main === module) {
  const v = process.argv.slice(2), opt = (n, d) => { const i = v.indexOf(n); return i < 0 ? d : v[i + 1]; };
  const say = o => console.log(JSON.stringify(o, null, 1)), read = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\ufeff/, ''));
  try {
    if (v[0] === 'new') {
      const g = start(Number(opt('--seed', '1'))), f = opt('--out', 'save-' + g.save.seed + '.json');
      if (!f) throw new Bad('--out 後面要寫檔名');
      if (fs.existsSync(f)) throw new Bad(f + ' 已經存在，換一個 --out 檔名');
      fs.writeFileSync(f, JSON.stringify(g.save)); say({ ok: true, save: f, ops: OPS, state: state(g) });
    } else if (v[0] === 'act' && v[1] && v[2]) {
      const g = load(read(v[1])); let ops;
      try { ops = v[2][0] === '@' ? read(v[2].slice(1)) : JSON.parse(v[2]); } catch (e) { throw new Bad('操作不是合法的 JSON。引號打不好就存成檔，用 "@檔名"'); }
      const r = act(g, ops); fs.writeFileSync(v[1], JSON.stringify(g.save)); say(Object.assign({ ok: true }, r, { state: state(g) }));
    } else if (v[0] === 'state' && v[1]) say({ ok: true, state: state(load(read(v[1]))) });
    else throw new Bad('用法：play.cjs new --seed 1 ｜ act 存檔.json \'[操作]\' ｜ state 存檔.json。操作：' + OPS);
  } catch (e) { say({ ok: false, error: e.message }); process.exitCode = 2; }
}
