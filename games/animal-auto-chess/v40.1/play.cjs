#!/usr/bin/env node
// 自走棋：三國與動物 v40.1：用指令玩。只用 node 內建模組，要和 core.js、ai.js、資料-動物.js、資料-三國.js 放在同一個資料夾。
// node play.cjs new --seed 1 --set 三國 [--out 存檔.json]
// node play.cjs act 存檔.json '[{"t":"cap","i":0},{"t":"buy","i":0},{"t":"ready"}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON，只含玩家在畫面上看得到的。存檔只記種子和你的操作，電腦的動作每次重算，結果相同。
'use strict';
const fs = require('fs');
const CORE = require('./core.js'), AIS = require('./ai.js');
const GAME = 'animal-auto-chess', VERSION = 'v40.1', BOTS = [null, '甲', '乙', '丙'], SETS = ['三國', '動物'];
const FIELDS = { cap: ['i'], buy: ['i'], sell: ['id'], move: ['id', 'to'], roll: [], skill: ['i', 'id', 'to'], chest: ['i', 'id', 'line', 'k'], ready: [] };
class Bad extends Error {}

function start(seed, set = '三國') {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Bad('--seed 要是 0～4294967295 的整數');
  if (!SETS.includes(set)) throw new Bad('--set 要是 三國 或 動物');
  const C = CORE.of(set);
  return { C, A: AIS.of(set), save: { game: GAME, version: VERSION, set, seed, acts: [] }, st: C.create(seed), cnt: {} };
}
// 你做一個動作，還沒按開打的電腦各做一個；你按開打，電腦把這回合做完。和網頁版同一套順序
function one(g, a) {
  const S = g.st, round = S.round, r = g.C.apply(S, 0, a);
  if (!r.ok) return r;
  g.save.acts.push(a);
  if (a.t === 'ready') {
    if (!S.over && S.round === round) g.A.finish(S, BOTS, null, g.cnt);
    g.cnt = {};
    while (!S.over && S.players[0].out) g.A.finish(S, BOTS, null, {});   // 你出局後，剩下的電腦自己打完
  } else g.A.around(S, BOTS, null, g.cnt);
  return r;
}
const clean = o => {
  if (!o || typeof o !== 'object' || !Object.hasOwn(FIELDS, o.t)) return null;
  const a = { t: o.t };
  for (const f of FIELDS[o.t]) if (o[f] !== undefined) a[f] = o[f];
  return a;
};
function load(save) {
  if (!save || save.game !== GAME || !Array.isArray(save.acts)) throw new Bad('這不是 ' + GAME + ' 的存檔');
  if (save.version !== VERSION) throw new Bad('存檔是 ' + save.version + '，這支程式是 ' + VERSION);
  const g = start(save.seed, save.set);
  for (const o of save.acts) { const a = clean(o); if (!a || !one(g, a).ok) throw new Bad('存檔裡有不合法的操作'); }
  return g;
}
function act(g, ops) {
  if (!Array.isArray(ops) || !ops.length) throw new Bad('操作要是非空的陣列');
  const L = ops.map(o => { const a = clean(o); if (!a) throw new Bad('操作只有 ' + Object.keys(FIELDS).join('、') + '：' + JSON.stringify(o)); return a; });
  const results = [];
  for (const a of L) {
    const r = one(g, a);
    if (!r.ok) { results.push({ op: a, ok: false, why: r.why }); break; }
    const m = r.ev.filter(e => e.k === 'merge').map(e => ({ id: e.id, name: g.C.LINES[e.line].名[e.star - 1], star: e.star }));
    results.push({ op: a, ok: true, ...(m.length ? { merged: m } : {}), ...(a.t === 'ready' ? { fight: lastFight(g) } : {}) });
  }
  return { results, skipped: ops.length - results.length };
}
function lastFight(g) {
  const S = g.st, f = S.last && S.last.fights.find(f => f.a === 0 || f.b === 0);
  if (!f) return null;
  const me = f.a === 0 ? 0 : 1;
  return { round: S.last.round, against: g.C.NAMES[me ? f.a : f.b], result: f.win < 0 ? 'draw' : f.win === me ? 'win' : 'lose', youLost: f.hurt[me], theyLost: f.hurt[1 - me] };
}
function state(g) {
  const S = g.st, C = g.C, v = C.view(S, 0), me = v.me, K = C.LINES;
  const show = (line, star) => ({ line, name: K[line].名[star - 1], star, faction: K[line].種, job: C.JOB[K[line].職].名, ...C.stat(line, star) });
  const cap = c => c ? { name: C.將名(c), skill: C.SKILL[c].名, text: C.SKILL[c].句(), trait: C.capSay(c) } : null;
  const o = { game: GAME, version: VERSION, set: g.save.set, seed: g.save.seed, phase: S.over ? 'over' : me.cap ? 'shop' : 'captain', round: v.round, stage: v.stage,
    players: v.players.map((p, seat) => ({ seat, name: p.name, captain: p.cap ? C.將名(p.cap) : null, hp: p.hp, out: p.out, ...(p.rank ? { rank: p.rank } : {}) })), lastFight: lastFight(g) };
  if (S.over) { o.result = { win: S.champ === 0, champion: C.NAMES[S.champ], rank: S.players[0].rank }; return o; }
  // 每一筆都先在副本上試過，列出來的都做得到；moves 的 cells 是能去的格子
  const ok = a => C.step(S, 0, a).ok;
  if (!me.cap) { o.captains = me.offer.map((c, i) => ({ i, ...cap(c) })); o.actions = o.captains.map(c => ({ t: 'cap', i: c.i })); o.moves = []; return o; }
  o.captain = cap(me.cap);
  o.gold = me.gold; o.cost = v.cost; o.rerollCost = me.free > 0 ? 0 : v.reroll; o.maxOnBoard = v.slots; o.pool = v.pool;
  o.shop = me.shop.map((k, i) => k ? { i, ...show(k, 1), text: C.atkSay(k) } : null).filter(Boolean);
  o.units = me.units.map(u => ({ id: u.id, pos: u.pos, onBoard: u.pos < C.BENCH, ...show(u.line, u.star), ...(u.b ? { bonus: true } : {}) }));
  const foe = v.opp < 0 ? [] : v.players[v.opp].shown;
  o.opponent = v.opp < 0 ? null : { name: C.NAMES[v.opp], lastLineup: foe.map(u => ({ id: u.id, cell: u.cell, ...show(u.line, u.star) })), ...(v.oppShop ? { shop: v.oppShop.map((k, i) => k ? { i, ...show(k, 1) } : null).filter(Boolean) } : {}) };
  o.chest = me.chest.n ? { waiting: me.chest.n, options: me.chest.o.map((c, i) => ({ i, name: C.CHEST[c].名, text: C.CHEST[c].句(), usable: me.chest.ok[i] })) } : null;
  o.skillNote = me.sk.why || '可以用';
  const cells = Array.from({ length: C.BENCH }, (_, to) => ({ t: 'skill', to }));
  const skill = me.sk.why ? [] : { 牌: (v.oppShop || []).map((_, i) => ({ t: 'skill', i })), 格: cells, 空格: cells, 己: me.units.map(u => ({ t: 'skill', id: u.id })), 標記: foe.map(u => ({ t: 'skill', id: u.id })), 血: [{ t: 'skill' }] }[C.SKILL[me.cap].主動] || [];
  const chest = [];
  me.chest.o.forEach((c, i) => {
    const need = C.CHEST[c].要;
    if (!need) chest.push({ t: 'chest', i });
    else if (need === '池') C.KEYS.forEach(line => chest.push({ t: 'chest', i, line }));
    else me.units.forEach(u => need === '我種' ? C.KS.forEach(k => chest.push({ t: 'chest', i, id: u.id, k })) : chest.push({ t: 'chest', i, id: u.id }));
  });
  o.actions = [...o.shop.map(x => ({ t: 'buy', i: x.i })), ...o.units.map(u => ({ t: 'sell', id: u.id })), { t: 'roll' }, ...skill, ...chest, { t: 'ready' }].filter(ok);
  o.moves = o.units.map(u => ({ t: 'move', id: u.id, cells: Array.from({ length: C.BENCH + v.bench }, (_, to) => to).filter(to => ok({ t: 'move', id: u.id, to })) }));
  return o;
}
module.exports = { start, load, act, state };

if (require.main === module) {
  const a = process.argv.slice(2), say = o => console.log(JSON.stringify(o));
  const opt = (n, d) => { const i = a.indexOf(n); if (i < 0) return d; if (a[i + 1] === undefined) throw new Bad(n + ' 後面要有值'); return a[i + 1]; };
  const parse = t => { try { return JSON.parse(t.replace(/^\ufeff/, '')); } catch { throw new Bad('JSON 格式不對'); } };
  const read = f => { let t; try { t = fs.readFileSync(f, 'utf8'); } catch { throw new Bad('讀不到檔案：' + f); } return parse(t); };
  try {
    if (a[0] === 'new') { const g = start(Number(opt('--seed', '1')), opt('--set', '三國')), f = opt('--out', `save-${g.save.seed}.json`); fs.writeFileSync(f, JSON.stringify(g.save)); say({ ok: true, save: f, state: state(g) }); }
    else if (a[0] === 'state' && a[1]) say({ ok: true, state: state(load(read(a[1]))) });
    else if (a[0] === 'act' && a[1] && a[2]) { const g = load(read(a[1])), r = act(g, a[2][0] === '@' ? read(a[2].slice(1)) : parse(a[2])); fs.writeFileSync(a[1], JSON.stringify(g.save)); say({ ok: true, ...r, state: state(g) }); }
    else throw new Bad('用法：new --seed 1 --set 三國｜act 存檔.json 操作｜state 存檔.json');
  } catch (e) { if (!(e instanceof Bad)) throw e; say({ ok: false, error: e.message }); process.exit(2); }
}
