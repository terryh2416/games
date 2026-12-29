#!/usr/bin/env node
// 停步倖存者 v8：用指令玩。只用 node 內建模組，要和 core.js 放在同一個資料夾。
// node play.cjs new --seed 1 [--out 存檔.json]
// node play.cjs act 存檔.json '[{"op":"key","id":"frost"},{"op":"move","d":"up"},{"op":"wait"}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON。存檔只記種子和操作，每次從頭重跑，結果相同。
'use strict';
const fs = require('fs');
const C = require('./core.js');
const GAME = 'step-survivor', VERSION = 'v8', DIR = ['up', 'right', 'down', 'left'];
const OPS = '{"op":"key","id":"frost"} {"op":"move","d":"up|right|down|left"} {"op":"roll","d":"up"} {"op":"wait"} {"op":"talent","id":"frost"} {"op":"talent","id":"frost","fork":1} {"op":"keep"} {"op":"pick","n":1} {"op":"slot","n":2,"id":"frost"} {"op":"slot","n":2,"id":null} {"op":"fuse","id":"glacier"} {"op":"go"}。現在能做的照 state.options 抄';
const IDS = [...C.SPELLS, ...C.FUSIONS, ...C.TALENTS];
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
function toAct(o) {   // 格式錯丟 Bad；格式對但現在不能做，由 act 判斷
  if (!o || typeof o !== 'object') throw new Bad('每筆操作要是物件。可用：' + OPS);
  const id = () => { if (!IDS.includes(o.id)) throw new Bad('沒有這個 id：' + JSON.stringify(o.id) + '。可用：' + IDS.join(' ')); return o.id; };
  if (o.op === 'wait') return { t: 'w' };
  if (o.op === 'keep') return { t: 'keep' };
  if (o.op === 'go') return { t: 'go' };
  if (o.op === 'move' && DIR.includes(o.d)) return { t: 'm', d: DIR.indexOf(o.d) };
  if (o.op === 'roll' && DIR.includes(o.d)) return { t: 'd', d: DIR.indexOf(o.d) };
  if (o.op === 'pick' && Number.isInteger(o.n) && o.n > 0) return { t: 'r', i: o.n - 1 };
  if (o.op === 'key') return { t: 'key', id: id() };
  if (o.op === 'fuse') return { t: 'fuse', id: id() };
  if (o.op === 'talent' && (o.fork === undefined || o.fork === 1 || o.fork === 2)) return o.fork ? { t: 'pt', id: id(), i: o.fork - 1 } : { t: 'pt', id: id() };
  if (o.op === 'slot' && Number.isInteger(o.n) && o.n > 0) return { t: 'slot', i: o.n - 1, id: o.id === null ? null : id() };
  throw new Bad('看不懂 ' + JSON.stringify(o) + '。可用：' + OPS);
}
const same = (a, b) => a.t === b.t && a.d === b.d && a.i === b.i && (a.id === undefined ? b.id === undefined : a.id === b.id);
const legal = (st, a) => C.legalActions(st).some(b => same(a, b));
const REASON = { key: '現在要先用 key 選主招', play: '走不過去（牆、石頭、柵欄），或現在不能做這件事', level: '現在要用 talent 點天賦，或 keep 存著', route: '現在要先 pick 選下一關的路', prep: '現在是關前：用 slot、fuse 排法術，go 開始', over: '這局已經結束' };

function act(g, ops) {
  if (!Array.isArray(ops) || !ops.length) throw new Bad('操作要是非空的陣列');
  ops.forEach(o => toAct(o));   // 有一筆格式錯就整批不做
  const results = [];
  for (const o of ops) {
    const a = toAct(o);
    if (!legal(g.st, a)) { results.push({ op: o, ok: false, why: REASON[g.st.phase] + '。看 state.options' }); break; }   // 做不到就停，後面的不做
    const before = g.st, r = C.step(g.st, a); g.st = r.state; g.save.acts.push(a);
    results.push({ op: o, ok: true, hurt: g.st.taken - before.taken, kills: g.st.kills - before.kills });
  }
  return { results, skipped: ops.length - results.length };
}

const cell = c => ({ x: c % C.W, y: Math.floor(c / C.W) });
const nm = id => (C.WEAPONS[id] || C.PASSIVES[id]).n;
function pub(s, a) {   // 規則裡的一個操作 → 這支程式收的寫法，加上說明
  if (a.t === 'w') return { op: 'wait' };
  if (a.t === 'm') return { op: 'move', d: DIR[a.d] };
  if (a.t === 'd') return { op: 'roll', d: DIR[a.d] };
  if (a.t === 'keep') return { op: 'keep', text: '點數先存著' };
  if (a.t === 'go') return { op: 'go', text: '開始下一關' };
  if (a.t === 'key') { const ty = Object.values(C.TYPES); return { op: 'key', id: a.id, name: nm(a.id), text: '主招，一局不換。' + ty.filter(q => q.weak === a.id).map(q => q.n + '怪怕它').concat(ty.filter(q => q.res === a.id).map(q => q.n + '怪耐它')).join('，') }; }
  if (a.t === 'r') { const r = s.routes[a.i]; return { op: 'pick', n: a.i + 1, route: C.MODS[r.m].n, text: C.MODS[r.m].t, reward: C.REWARDS[r.r].n, rewardText: C.REWARDS[r.r].t }; }
  if (a.t === 'fuse') return { op: 'fuse', id: a.id, name: nm(a.id), text: '合體格換成這一招' };
  if (a.t === 'slot') return { op: 'slot', n: a.i + 1, id: a.id, text: a.id === null ? '第 ' + (a.i + 1) + ' 格拿下來' : nm(a.id) + ' 放第 ' + (a.i + 1) + ' 格' };
  const o = { op: 'talent', id: a.id, name: nm(a.id) }; if (a.i !== undefined) { o.fork = a.i + 1; o.forkName = a.i ? '快（格子少、打得重）' : '廣（打得多、每隻較輕）'; }
  try { o.changes = C.cardInfo(s, a).map(q => q[1] == null ? q[0] + '：' + q[2] : q[0] + '：' + q[1] + ' → ' + q[2]); } catch (e) {}
  return o;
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
  const s = g.st, P = C.progress(s), o = { game: GAME, version: VERSION, seed: g.save.seed, phase: s.phase, stage: s.L + 1, stageName: C.STAGES[s.L].n, steps: s.step,
    me: { x: s.x, y: s.y, facing: DIR[s.f], hp: s.hp, maxhp: s.mhp, level: s.lv, xp: s.xp, xpNeed: s.need, points: s.pts, kills: s.kills },
    key: s.key ? nm(s.key) : null,
    spells: s.spells.map(q => ({ id: q.id, name: nm(q.id), level: q.lv })),
    slots: s.slots.map(id => id ? nm(id) : null), fusion: s.fuse ? nm(s.fuse) : null,
    weapons: s.weapons.map(w => ({ id: w.id, name: nm(w.id), level: w.lv, everySteps: C.beatOf(s, w.id), firesIn: C.countdown(s, w.id) })),
    passives: Object.keys(s.pas).map(k => ({ id: k, name: C.PASSIVES[k].n, level: s.pas[k] })) };
  if (s.phase === 'play') {
    o.progress = { row: P.row, rows: P.rows, gates: P.gates, gateShut: !!P.shut, gateFoesLeft: P.left, gateFoesTotal: P.total, stepsWithoutAdvance: P.idle, chaseAt: C.IDLE, boss: P.arena ? C.nameOf(P.k) : null };
    o.board = board(s); o.legend = '@你 E怪 #石頭 *經驗 !下一步會被打 2＝兩步以上後會被打 ?要出怪 ^你的陷阱。畫面只看得到身邊這一塊，往上走（up）才會前進。!和2只標地上的範圍攻擊，怪撞你或射你看 options 的 hurt';
    o.enemies = s.en.map(e => ({ name: C.nameOf(e.k), x: e.x, y: e.y, hp: e.hp, dist: Math.abs(e.x - s.x) + Math.abs(e.y - s.y) }));
    o.gems = s.gems.map(q => ({ x: q.x, y: q.y }));
    o.options = C.legalActions(s).map(a => { const q = pub(s, a); if (a.t === 'w' || a.t === 'm' || a.t === 'd') { const p = C.preview(s, a); Object.assign(q, { hurt: p.hurt, kills: p.kills, dead: p.dead, fires: p.fires.map(i => nm(i)) }); } return q; });
  } else if (s.phase === 'over') o.result = { win: !!s.res.win, reason: s.res.reason, hash: C.hash(s) };
  else o.options = C.legalActions(s).map(a => pub(s, a));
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
