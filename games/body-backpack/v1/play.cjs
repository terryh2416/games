#!/usr/bin/env node
// 背包就是身體 v1：用指令玩。只用 node 內建模組，要和 core.js 放在同一個資料夾。
// node play.cjs new --seed 1 [--out 存檔.json]
// node play.cjs act 存檔.json '[{"t":"take","i":0}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON，只含玩家在畫面上看得到的。存檔只記種子和操作，每次從頭重跑，結果相同。
'use strict';
const fs = require('fs');
const G = require('./core.js').of('brawl');
const GAME = 'body-backpack', VERSION = 'v1', PLACE = ['put', 'move'];
class Bad extends Error {}
const key = a => JSON.stringify(Object.keys(a).sort().map(k => [k, a[k]]));
const find = (st, a) => G.legalActions(st).find(b => key(b) === key(a));

function start(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw new Bad('--seed 要是 0～2147483647 的整數');
  return { save: { game: GAME, version: VERSION, seed, acts: [] }, st: G.newGame(seed) };
}
function load(save) {
  if (!save || save.game !== GAME || !Array.isArray(save.acts)) throw new Bad('這不是 ' + GAME + ' 的存檔');
  if (save.version !== VERSION) throw new Bad('存檔是 ' + save.version + '，這支程式是 ' + VERSION);
  const g = start(save.seed);
  for (const a of save.acts) { const b = a && typeof a === 'object' && find(g.st, a); if (!b) throw new Bad('存檔裡有不合法的操作'); g.st = G.step(g.st, b).state; g.save.acts.push(b); }
  return g;
}
function act(g, ops) {
  if (!Array.isArray(ops) || !ops.length) throw new Bad('操作要是非空的陣列');
  for (const o of ops) if (!o || typeof o !== 'object' || typeof o.t !== 'string') throw new Bad('每筆操作要是有 t 的物件，照抄 state 的 actions：' + JSON.stringify(o));
  const results = [], wounds = s => s.wt.filter(Boolean).length;
  for (const o of ops) {
    const a = find(g.st, o);
    if (!a) { results.push({ op: o, ok: false, why: G.result(g.st) ? '這局已經結束' : '現在不能做這個，看 state 的 actions 和 placements' }); break; }
    const before = wounds(g.st); g.st = G.step(g.st, a).state; g.save.acts.push(a);
    results.push({ op: o, ok: true, wounds: wounds(g.st) - before });
  }
  return { results, skipped: ops.length - results.length };
}
function state(g) {
  const st = g.st, s = G.observe(st), over = G.result(st), item = id => ({ id, name: G.ITEMS[id].n, text: G.desc(id) });
  const o = { game: GAME, version: VERSION, seed: g.save.seed, phase: over ? 'over' : s.phase, stage: s.stage, gold: s.gold, open: s.open,
    wounds: s.wt.map((w, cell) => w ? { cell, id: G.W[w].id, name: G.W[w].n } : null).filter(Boolean),
    items: s.items.map(i => ({ u: i.u, id: i.id, name: G.ITEMS[i.id].n, upgraded: !!i.up, r: i.r, p: i.p, text: G.desc(i.id, i.up), ...(i.p < 0 ? { outside: true } : { works: !!G.works(st, i) }), ...(s.fight && i.p >= 0 ? { cost: G.costOf(st, i) } : {}) })) };
  if (over) { o.result = over; return o; }
  if (s.fight) {
    o.turn = s.fight.turn; o.energy = s.fight.ap; o.block = s.fight.temp + s.fight.buck.length; o.stored = s.fight.store;
    o.enemies = s.fight.en.map((e, n) => ({ n, name: G.EN[e.id].n, hp: e.hp, maxhp: e.mhp, armor: e.sh, burn: e.burn, next: { ...e.it, ...(e.it.w ? { wound: G.W[e.it.w].n } : {}) } }));
  } else if (s.opts && s.opts.length) o.options = s.opts.map(x => typeof x === 'string' ? item(x) : x);
  const L = G.legalActions(st), m = new Map();
  o.actions = L.filter(a => !PLACE.includes(a.t));
  for (const a of L) if (PLACE.includes(a.t)) { const k = a.t + a.u + '/' + a.r; if (!m.has(k)) m.set(k, { t: a.t, u: a.u, r: a.r, cells: [] }); m.get(k).cells.push(a.p); }
  o.placements = [...m.values()];
  return o;
}
module.exports = { start, load, act, state };

if (require.main === module) {
  const a = process.argv.slice(2), say = o => console.log(JSON.stringify(o));
  const opt = (n, d) => { const i = a.indexOf(n); if (i < 0) return d; if (a[i + 1] === undefined) throw new Bad(n + ' 後面要有值'); return a[i + 1]; };
  const read = f => { let t; try { t = fs.readFileSync(f, 'utf8'); } catch { throw new Bad('讀不到檔案：' + f); } return parse(t); };
  const parse = t => { try { return JSON.parse(t.replace(/^\ufeff/, '')); } catch { throw new Bad('JSON 格式不對'); } };
  try {
    if (a[0] === 'new') { const g = start(Number(opt('--seed', '1'))), f = opt('--out', `save-${g.save.seed}.json`); fs.writeFileSync(f, JSON.stringify(g.save)); say({ ok: true, save: f, state: state(g) }); }
    else if (a[0] === 'state' && a[1]) say({ ok: true, state: state(load(read(a[1]))) });
    else if (a[0] === 'act' && a[1] && a[2]) { const g = load(read(a[1])), r = act(g, a[2][0] === '@' ? read(a[2].slice(1)) : parse(a[2])); fs.writeFileSync(a[1], JSON.stringify(g.save)); say({ ok: true, ...r, state: state(g) }); }
    else throw new Bad('用法：new --seed 1｜act 存檔.json 操作｜state 存檔.json');
  } catch (e) { if (!(e instanceof Bad)) throw e; say({ ok: false, error: e.message }); process.exit(2); }
}
