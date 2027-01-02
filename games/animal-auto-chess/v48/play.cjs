#!/usr/bin/env node
// 三國自走棋 v48：用指令玩。只用 node 內建模組，要和 core.js、ai.js、資料-動物.js、資料-三國.js、資料-新.js、資料-殘局.js 放在同一個資料夾。
// node play.cjs new --seed 1 [--mode 四人] [--map 虎牢關] [--puzzle 1] [--out 存檔.json]
// node play.cjs list   （列出每一套的玩法、地圖、殘局題數）
// node play.cjs act 存檔.json '[{"t":"cap","i":0},{"t":"buy","i":0},{"t":"ready"}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON，只含玩家在畫面上看得到的。存檔只記種子和你的操作，電腦的動作每次重算，結果相同。
'use strict';
const fs = require('fs');
const CORE = require('./core.js'), AIS = require('./ai.js');
const GAME = 'animal-auto-chess', VERSION = 'v48', BOTS = [null, '甲', '乙', '丙'], SETS = ['三國'];
const FIELDS = { cap: ['i'], buy: ['i'], sell: ['id'], move: ['id', 'to'], roll: [], skill: ['i', 'id', 'to', '天'], chest: ['i', 'id', 'line', 'k'], ready: [], lord: ['to'], gift: ['id'], go: ['路', 'i'] };
class Bad extends Error {}

function list() {
  return Object.fromEntries(SETS.map(set => { const C = CORE.of(set); return [set, {
    modes: Object.entries(C.D.玩法).filter(([, m]) => m.套.includes(set)).map(([mode, m]) => ({ mode, name: m.名, text: m.句(), rules: m.則 ? m.則() : [], pickMap: m.選圖 })),
    maps: Object.values(C.D.圖).map(m => ({ map: m.名, text: m.句() })), puzzles: C.題庫.length, ultRules: C.氣說() }]; }));
}
function start(seed, set = '三國', { mode = '四人', map = '平地', puzzle = 1 } = {}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Bad('--seed 要是 0～4294967295 的整數');
  if (!SETS.includes(set)) throw new Bad('--set 只有 三國');
  const C = CORE.of(set);
  const M = Object.hasOwn(C.D.玩法, mode) && C.D.玩法[mode], key = Object.keys(C.D.圖).find(k => C.D.圖[k].名 === map);
  if (!M || !M.套.includes(set)) throw new Bad(set + ' 的 --mode 要是 ' + Object.keys(C.D.玩法).filter(k => C.D.玩法[k].套.includes(set)).join('、'));
  if (map !== '平地' && !key) throw new Bad(set + ' 的 --map 要是 平地、' + Object.values(C.D.圖).map(m => m.名).join('、'));
  if (map !== '平地' && !M.選圖) throw new Bad(mode + ' 的地圖是固定的，不能選');
  if (mode === '殘局' && !(Number.isInteger(puzzle) && puzzle >= 1 && puzzle <= C.題庫.length)) throw new Bad('--puzzle 要是 1～' + C.題庫.length);
  const opt = { ...(key ? { 圖: key } : {}), ...(mode !== '四人' ? { 玩: mode } : {}), ...(mode === '殘局' ? { 題: puzzle - 1 } : {}) };
  return { C, A: AIS.of(set), save: { game: GAME, version: VERSION, set, seed, mode, map, ...(mode === '殘局' ? { puzzle } : {}), acts: [] }, st: C.create(seed, opt), cnt: {} };
}
// 你做一個動作，還沒按開打的電腦各做一個；你按開打，電腦把這回合做完。和網頁版同一套順序
function one(g, a) {
  const S = g.st, last = S.last, four = S.players.length === 4, r = g.C.apply(S, 0, a);
  if (!r.ok) return r;
  g.save.acts.push(a);
  if (a.t === 'ready') {
    if (four && !S.over && S.last === last) g.A.finish(S, BOTS, null, g.cnt);
    g.cnt = {};
    while (four && !S.over && S.players[0].out) g.A.finish(S, BOTS, null, {});   // 你出局後，剩下的電腦自己打完
  } else if (four) g.A.around(S, BOTS, null, g.cnt);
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
  const g = start(save.seed, save.set, save);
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
  if (S.玩 === '討伐') return { round: S.last.round, against: '董卓', yourDamageSoFar: S.傷[0] };
  return { round: S.last.round, against: S.players.length === 2 ? '對手' : g.C.NAMES[me ? f.a : f.b], result: f.win < 0 ? 'draw' : f.win === me ? 'win' : 'lose', youLost: f.hurt[me], theyLost: f.hurt[1 - me] };
}
function state(g) {
  const S = g.st, C = g.C, v = C.view(S, 0), me = v.me, K = C.LINES;
  const show = (line, star) => ({ line, name: K[line].名[star - 1], star, faction: K[line].種, job: C.JOB[K[line].職].名, ...C.stat(line, star) });
  // 地圖和玩法多出來的東西；格子 0～19 是自己這邊，20～39 是對面
  const unit = u => ({ id: u.id, pos: u.pos, ...show(u.line, u.star) });
  const extra = o => {
    if (v.圖) { const f = v.場; o.terrain = { map: C.D.圖[v.圖].名, text: C.D.圖[v.圖].句(), wind: f.風, weather: { name: f.天, text: C.D.天[f.天].句() }, walls: f.牆, grass: f.草, granary: f.倉, ice: f.冰, gates: f.門, fireColumns: f.火欄 }; }
    if (v.主公) o.lord = v.主公;
    if (v.隊友) { o.teamHp = { you: v.隊血[0], them: v.隊血[1] }; o.ally = { captain: v.隊友.cap ? C.將名(v.隊友.cap) : null, ready: v.隊友.ready, gold: v.隊友.gold, benchFull: v.隊友.full, giftSent: v.隊友.送過, units: v.隊友.units.map(unit) }; }
    if (v.魔) o.boss = { hp: v.魔.hp, maxHp: v.魔.max, attack: v.魔.atk, damage: v.魔.傷, round: v.魔.回[0], rounds: v.魔.回[1] };
    if (v.遠征) { const e = v.遠征, 寶 = k => ({ name: C.D.寶物[k].名, text: C.D.寶物[k].句(C.D.寶物[k].v) }); o.expedition = { stage: e.關 + 1, route: e.路.map(k => C.D.圖[k].名), lives: e.命, cleared: e.過, hard: e.強, treasures: e.寶.map(寶), mustChoose: e.待.length > 0, choices: { 補: e.貨.補.map(([k, s], i) => ({ i, ...show(k, s) })), 寶: e.貨.寶.map((k, i) => ({ i, ...寶(k) })) }, enemy: e.敵.map(unit) }; }
    return o;
  };
  const cap = c => c ? { name: C.將名(c), skill: C.SKILL[c].名, text: C.SKILL[c].句(), trait: C.capSay(c) } : null;
  const o = { game: GAME, version: VERSION, set: g.save.set, seed: g.save.seed, mode: g.save.mode, ...(S.玩 === '殘局' ? { puzzle: S.題 + 1 } : {}), map: v.圖 ? C.D.圖[v.圖].名 : '平地', phase: S.over ? 'over' : me.cap ? 'shop' : 'captain', round: v.round, stage: v.stage,
    players: v.players.map((p, seat) => ({ seat, name: v.players[seat].name, captain: p.cap ? C.將名(p.cap) : null, hp: p.hp, out: p.out, ...(p.rank ? { rank: p.rank } : {}) })), lastFight: lastFight(g) };
  if (S.over) { o.result = { win: S.champ === 0, champion: S.players.length === 2 ? ['你', '對手'][S.champ] : C.NAMES[S.champ], rank: S.players[0].rank }; return extra(o); }
  // 每一筆都先在副本上試過，列出來的都做得到；moves 的 cells 是能去的格子
  const ok = a => C.step(S, 0, a).ok;
  if (!me.cap) { o.captains = me.offer.map((c, i) => ({ i, ...cap(c) })); o.actions = o.captains.map(c => ({ t: 'cap', i: c.i })); o.moves = []; return extra(o); }
  o.captain = cap(me.cap); extra(o);
  o.gold = me.gold; o.cost = v.cost; o.rerollCost = me.free > 0 ? 0 : v.reroll; o.maxOnBoard = v.slots; o.pool = v.pool;
  o.shop = me.shop.map((k, i) => k ? { i, ...show(k, 1), text: C.atkSay(k), ult: C.大說(k) || undefined } : null).filter(Boolean);
  o.units = me.units.map(u => ({ id: u.id, pos: u.pos, onBoard: u.pos < C.BENCH, ...show(u.line, u.star), ...(u.b ? { bonus: true } : {}) }));
  const foe = v.opp < 0 ? [] : v.players[v.opp].shown;
  o.opponent = v.opp < 0 ? null : { name: C.NAMES[v.opp], lastLineup: foe.map(u => ({ id: u.id, cell: u.cell, ...show(u.line, u.star) })), ...(v.oppShop ? { shop: v.oppShop.map((k, i) => k ? { i, ...show(k, 1) } : null).filter(Boolean) } : {}) };
  o.chest = me.chest.n ? { waiting: me.chest.n, options: me.chest.o.map((c, i) => ({ i, name: C.CHEST[c].名, text: C.CHEST[c].句(), usable: me.chest.ok[i] })) } : null;
  o.skillNote = me.sk.why || '可以用';
  const cells = Array.from({ length: C.BENCH }, (_, to) => ({ t: 'skill', to }));
  const skill = me.sk.why ? [] : { 牌: (v.oppShop || []).map((_, i) => ({ t: 'skill', i })), 格: cells, 空格: cells, 己: me.units.map(u => ({ t: 'skill', id: u.id })), 標記: foe.map(u => ({ t: 'skill', id: u.id })), 血: [{ t: 'skill' }], 任格: Array.from({ length: C.BENCH * 2 }, (_, to) => ({ t: 'skill', to })), 欄: [0, 1, 2, 3, 4].map(to => ({ t: 'skill', to })), 天: ['晴', '雨', '霧', '雷'].map(天 => ({ t: 'skill', 天 })) }[C.SKILL[me.cap].主動] || [];
  const chest = [];
  me.chest.o.forEach((c, i) => {
    const need = C.CHEST[c].要;
    if (!need) chest.push({ t: 'chest', i });
    else if (need === '池') C.KEYS.forEach(line => chest.push({ t: 'chest', i, line }));
    else me.units.forEach(u => need === '我種' ? C.KS.forEach(k => chest.push({ t: 'chest', i, id: u.id, k })) : chest.push({ t: 'chest', i, id: u.id }));
  });
  const more = [...(v.主公 ? cells.map(c => ({ t: 'lord', to: c.to })) : []), ...(v.隊友 ? me.units.map(u => ({ t: 'gift', id: u.id })) : []), ...(v.遠征 ? [...[0, 1, 2].flatMap(i => [{ t: 'go', 路: '補', i }, { t: 'go', 路: '寶', i }]), { t: 'go', 路: '強' }] : [])];
  o.actions = [...o.shop.map(x => ({ t: 'buy', i: x.i })), ...o.units.map(u => ({ t: 'sell', id: u.id })), { t: 'roll' }, ...skill, ...chest, ...more, { t: 'ready' }].filter(ok);
  o.moves = o.units.map(u => ({ t: 'move', id: u.id, cells: Array.from({ length: C.BENCH + v.bench }, (_, to) => to).filter(to => ok({ t: 'move', id: u.id, to })) }));
  return o;
}
module.exports = { list, start, load, act, state };

if (require.main === module) {
  const a = process.argv.slice(2), say = o => console.log(JSON.stringify(o));
  const opt = (n, d) => { const i = a.indexOf(n); if (i < 0) return d; if (a[i + 1] === undefined) throw new Bad(n + ' 後面要有值'); return a[i + 1]; };
  const parse = t => { try { return JSON.parse(t.replace(/^\ufeff/, '')); } catch { throw new Bad('JSON 格式不對'); } };
  const read = f => { let t; try { t = fs.readFileSync(f, 'utf8'); } catch { throw new Bad('讀不到檔案：' + f); } return parse(t); };
  try {
    if (a[0] === 'new') { const g = start(Number(opt('--seed', '1')), opt('--set', '三國'), { mode: opt('--mode', '四人'), map: opt('--map', '平地'), puzzle: Number(opt('--puzzle', '1')) }), f = opt('--out', `save-${g.save.seed}.json`); fs.writeFileSync(f, JSON.stringify(g.save)); say({ ok: true, save: f, state: state(g) }); }
    else if (a[0] === 'list') say({ ok: true, sets: list() });
    else if (a[0] === 'state' && a[1]) say({ ok: true, state: state(load(read(a[1]))) });
    else if (a[0] === 'act' && a[1] && a[2]) { const g = load(read(a[1])), r = act(g, a[2][0] === '@' ? read(a[2].slice(1)) : parse(a[2])); fs.writeFileSync(a[1], JSON.stringify(g.save)); say({ ok: true, ...r, state: state(g) }); }
    else throw new Bad('用法：list｜new --seed 1 --set 三國 --mode 四人 --map 平地｜act 存檔.json 操作｜state 存檔.json');
  } catch (e) { if (!(e instanceof Bad)) throw e; say({ ok: false, error: e.message }); process.exit(2); }
}
