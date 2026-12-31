#!/usr/bin/env node
// 即時對戰：大地圖 v5.11：用指令玩。你操作左方（side "me"），對手是電腦。只用 node 內建模組。
// node play.cjs new --seed 1 --hero meng --diff normal --squad shield [--out 存檔.json]
// node play.cjs act 存檔.json '[{"op":"goto","x":900,"y":1800},{"op":"wait","sec":5}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON，只含己方看得到的資訊。存檔只記種子和操作；每次從頭重跑，結果相同。
'use strict';
const fs = require('fs'), path = require('path');
const Core = require('./core.js'), CFG = Core.CFG, TPS = Core.TPS;
const GAME = 'rts-big-map', VERSION = 'v5.11', ME = 0, FOE = 1;
const SQUADS = Object.keys(CFG.squad.skill), ALLIES = Object.keys(CFG.ally.dur), LEVELS = Object.keys(CFG.diff).filter(k => !CFG.diff[k].test);
const LANES = ['top', 'mid', 'bot'], laneName = i => i < 0 ? 'base' : LANES[i], SIDE = ['me', 'enemy', 'neutral'];
const OPS = '{"op":"wait","sec":5} {"op":"goto","x":0,"y":0} {"op":"attack","id":0} {"op":"stop"} {"op":"cast","k":"q","x":0,"y":0} {"op":"learn","k":"q"} {"op":"research","k":"hero"} {"op":"muster","k":"shield","squad":1} {"op":"squad","n":1} {"op":"squadSkill","x":0,"y":0} {"op":"garrison"} {"op":"reinforce","lane":"mid"} {"op":"ally","kind":"van","lane":"mid"} {"op":"potion"} {"op":"recall","to":"base"}';
const EXAMPLE = '[{"op":"learn","k":"q"},{"op":"goto","x":900,"y":1800},{"op":"wait","sec":5}]';   // 整串照抄就能跑

class Bad extends Error {}
const r1 = n => Math.round(n * 10) / 10, own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
const clock = t => { const s = Math.floor(t / TPS); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function start(seed, hero, diff, squad = 'shield') {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Bad('--seed 要是 0 以上的整數');
  if (!own(CFG.heroes, hero)) throw new Bad('--hero 要是 ' + Core.HKEYS.join('|'));
  if (!LEVELS.includes(diff)) throw new Bad('--diff 要是 ' + LEVELS.join('|'));
  if (!SQUADS.includes(squad)) throw new Bad('--squad 要是 ' + SQUADS.join('|'));
  const other = Core.HKEYS.filter(k => k !== hero), foe = other[seed % other.length];   // 和網頁版同一條規則
  const g = { save: { game: GAME, version: VERSION, seed, hero, diff, squad, ops: [] }, order: null, events: [], sent: '0,0',
    st: Core.create(seed, { heroes: [hero, foe], diff, squads: [squad, CFG.ai.squads[foe][0]] }), ai: Core.createAI(FOE, seed, diff) };
  g.v = Core.view(g.st, ME); g.memo = memo(g);
  return g;
}

// ---- 只看 view：己方看得到（或最後看到）的東西 ----
function structures(v) {
  return v.towers.filter(t => t.side === FOE && Core.towerOpen(v, t)).concat(Core.baseOpen(v, FOE) && v.bases[FOE].hp > 0 ? [v.bases[FOE]] : []);
}
function targets(v) {   // 現在打得到的對象
  const e = v.heroes[FOE];
  return v.units.filter(u => u.side !== ME && u.hp > 0).concat(e ? [e] : [], structures(v));
}
function nearest(v, max) {
  const h = v.heroes[ME]; let best = null, bd = max;
  for (const t of targets(v)) { const d = dist(h, t) - t.r; if (d <= bd) { bd = d; best = t; } }
  return best;
}
const angle = (h, p) => Math.round(Math.atan2(p.y - h.y, p.x - h.x) * 1000) / 1000;

// ---- 發生的事 ----
function memo(g) {
  const v = g.v, h = v.heroes[ME];
  return { lv: h.lv, dead: h.dead, recalls: g.st.stats.recalls[ME], towers: v.towers.map(t => t.hp > 0), points: v.points.map(p => p.owner) };
}
function note(g, type, more) { g.events.push(Object.assign({ time: clock(g.st.tick), type }, more)); }
function diffEvents(g) {
  const a = g.memo, b = memo(g), who = o => o < 0 ? 'none' : SIDE[o];
  if (b.lv > a.lv) note(g, 'level_up', { lv: b.lv });
  if (b.dead && !a.dead) { note(g, 'died'); g.order = null; }
  if (!b.dead && a.dead) note(g, 'respawned');
  if (b.recalls > a.recalls) note(g, 'recalled');
  g.v.towers.forEach((t, i) => { if (a.towers[i] && !b.towers[i]) note(g, 'tower_down', { id: t.id, side: SIDE[t.side], lane: laneName(t.lane), tier: t.tier }); });
  b.points.forEach((o, i) => { if (o !== a.points[i]) note(g, 'point_owner', { index: i, kind: g.v.points[i].k, owner: who(o) }); });
  if (g.v.over) note(g, 'game_over', { result: result(g.v) });
  g.memo = b;
}
const result = v => !v.over ? null : v.winner === ME ? 'win' : v.winner === FOE ? 'lose' : 'draw';

// ---- 走一格：把 goto／attack 換成移動，武器範圍內有敵人就自動普攻 ----
function tick(g, extra) {
  const v = g.v, h = v.heroes[ME], acts = extra ? [extra] : [];
  if (!h.dead) {
    let go = null, tg = null, o = g.order;
    if (o && o.op === 'goto') {
      if (dist(h, o) <= 12) { g.order = null; note(g, 'arrived', { x: o.x, y: o.y }); } else go = o;
    } else if (o && o.op === 'attack') {
      tg = targets(v).find(t => t.id === o.id);
      if (!tg) { g.order = null; note(g, 'target_gone', { id: o.id }); } else if (dist(h, tg) - tg.r > h.rad * 0.8) go = tg;
    }
    let mx = 0, my = 0;
    if (go) { const d = dist(h, go) || 1; mx = Math.round((go.x - h.x) / d * 1000) / 1000; my = Math.round((go.y - h.y) / d * 1000) / 1000; }
    const key = mx + ',' + my;
    if (h.recallT <= 0 && !(extra && extra.t === 'recall') && (key !== g.sent || (go && !h.mvx && !h.mvy))) { acts.push({ t: 'move', x: mx, y: my }); g.sent = key; }
    if (h.acd <= 0 && h.recallT <= 0 && !(extra && extra.t === 'recall')) {
      const hit = tg && dist(h, tg) - tg.r <= h.rad ? tg : nearest(v, h.rad);
      if (hit) acts.push({ t: 'attack', a: angle(h, hit) });
    }
  } else g.sent = '0,0';
  acts.forEach(a => { a.s = ME; });
  Core.step(g.st, acts.concat(Core.aiAct(g.ai, g.st)));
  g.v = Core.view(g.st, ME);
  diffEvents(g);
}

// ---- 操作：格式錯丟 Bad（整批不算）；格式對但現在做不到，回 ok:false 和原因 ----
const num = (o, k) => { if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) throw new Bad(o.op + ' 要有數字 ' + k); return o[k]; };
function clean(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Bad('每個操作要是物件，例：' + EXAMPLE);
  const pick = (list, key = 'k') => { if (!list.includes(o[key])) throw new Bad(o.op + ' 的 ' + key + ' 要是 ' + list.join('|')); return o[key]; };
  const spot = c => { if (o.x !== undefined || o.y !== undefined) { c.x = num(o, 'x'); c.y = num(o, 'y'); } return c; }, NUMS = Array.from({ length: CFG.squad.max }, (_, i) => i + 1);
  switch (o.op) {
    case 'wait': { const s = num(o, 'sec'); if (s <= 0 || s > 120) throw new Bad('wait 的 sec 要大於 0、最多 120'); return { op: 'wait', sec: s }; }
    case 'goto': return { op: 'goto', x: Math.max(0, Math.min(CFG.map.w, num(o, 'x'))), y: Math.max(0, Math.min(CFG.map.h, num(o, 'y'))) };
    case 'attack': return { op: 'attack', id: num(o, 'id') };
    case 'stop': case 'garrison': case 'potion': return { op: o.op };
    case 'cast': return spot({ op: 'cast', k: pick(Core.SKEYS) });
    case 'learn': return { op: 'learn', k: pick(Core.SKEYS) };
    case 'research': return { op: 'research', k: pick(Core.TKEYS) };
    case 'muster': return { op: 'muster', k: pick(SQUADS), squad: pick(NUMS, 'squad') };
    case 'squad': return { op: 'squad', n: pick(NUMS, 'n') };
    case 'squadSkill': return spot({ op: 'squadSkill' });
    case 'reinforce': return { op: 'reinforce', lane: pick(LANES, 'lane') };
    case 'ally': return { op: 'ally', kind: pick(ALLIES, 'kind'), lane: pick(LANES, 'lane') };
    case 'recall': return { op: 'recall', to: o.to === undefined ? 'base' : pick(['base', 'barracks'], 'to') };
  }
  throw new Bad('沒有這個操作。可用：' + OPS);
}
function run(g, o) {
  const v = g.v, h = v.heroes[ME], no = why => ({ op: o.op, ok: false, why }), yes = { op: o.op, ok: true };
  if (v.over) return no('這局已經結束');
  if (o.op === 'wait') { for (let n = Math.max(1, Math.round(o.sec * TPS)); n > 0 && !g.v.over; n--) tick(g); return yes; }
  // 規則說不行就回原因；可以就花一格送出去
  const send = a => { const why = Core.why(g.v, ME, a); if (why) return no(why); tick(g, a); return yes; };
  if (o.op === 'research') return send({ t: 'research', k: o.k });
  if (o.op === 'reinforce') return send({ t: 'reinforce', lane: LANES.indexOf(o.lane) });
  if (o.op === 'ally') return send({ t: 'ally', kind: o.kind, lane: LANES.indexOf(o.lane) });
  if (o.op === 'squad') {
    if (!v.sides[ME].squads[o.n - 1]) return no('還沒有這一隊');
    for (let i = 0; i < CFG.squad.max && g.v.sides[ME].cur !== o.n - 1 && !g.v.over; i++) tick(g, { t: 'squadNext' });
    return yes;
  }
  if (o.op === 'learn') { if (!Core.canLearn(h, o.k)) return no(h.sp <= 0 ? '沒有技能點' : '等級不夠或已滿級'); tick(g, { t: 'learn', k: o.k }); return yes; }
  if (h.dead) return no('陣亡中');
  if (o.op === 'goto') { g.order = o; return yes; }
  if (o.op === 'stop') { g.order = null; return yes; }
  if (o.op === 'attack') {
    if (targets(v).some(t => t.id === o.id)) { g.order = o; return yes; }
    // 塔、主堡的位置本來就公開，自己人本來就看得到；其他一律說看不到（不存在和藏在迷霧裡同一句）
    const known = v.bases.concat(v.towers, v.units.filter(u => u.side === ME), h).some(t => t.id === o.id);
    return no(known ? '這個目標現在打不了' : '看不到這個目標');
  }
  if (o.op === 'recall') {
    const a = { t: 'recall', to: o.to }, why = Core.why(v, ME, a);
    if (why) return no(why);
    g.order = null; g.sent = '0,0'; tick(g, a); return yes;
  }
  if (o.op === 'muster') return send({ t: 'muster', k: o.k, q: o.squad - 1 });
  if (o.op === 'garrison' || o.op === 'potion') return send({ t: o.op });
  if (o.op === 'squadSkill') {
    const near = nearest(v, 1e9), to = o.x !== undefined ? o : near || { x: h.x + 100, y: h.y };
    return send({ t: 'squadSkill', a: angle(h, to), x: Math.round(to.x), y: Math.round(to.y) });
  }
  // cast
  if (h.sk[o.k] <= 0) return no('還沒學');
  if (h.cd[o.k] > 0) return no('冷卻中，還要 ' + r1(h.cd[o.k] / TPS) + ' 秒');
  const near = nearest(v, 1e9), a = o.x !== undefined ? angle(h, o) : near ? angle(h, near) : h.face;
  tick(g, { t: 'cast', k: o.k, a }); return yes;
}
function act(g, ops) {
  const list = (Array.isArray(ops) ? ops : [ops]).map(clean);
  g.events = [];
  const results = list.map(o => { g.save.ops.push(o); return run(g, o); });
  return { results, events: g.events, state: state(g) };
}

// ---- 給玩家看的局面 ----
function state(g) {
  const v = g.v, h = v.heroes[ME], sd = v.sides[ME], S = g.st.stats, HC = CFG.heroes[h.hk], e = v.heroes[FOE], seen = o => o.vis !== false;
  const unit = u => ({ id: u.id, side: SIDE[u.side], kind: u.kind, x: r1(u.x), y: r1(u.y), hp: Math.ceil(u.hp), dist: r1(dist(h, u)) });
  const foes = v.units.filter(u => u.side !== ME && u.hp > 0).map(unit).sort((a, b) => a.dist - b.dist || a.id - b.id);
  const mine = v.units.filter(u => u.side === ME && u.hp > 0), lanes = {};
  LANES.forEach((n, i) => { const L = mine.filter(u => u.lane === i), f = L.reduce((a, b) => !a || b.x > a.x ? b : a, null); lanes[n] = { units: L.length, front: f ? { x: r1(f.x), y: r1(f.y) } : null }; });
  const spot = (p, i) => ({ index: i, kind: p.k, lane: p.lane < 0 ? null : LANES[p.lane], x: p.x, y: p.y, owner: p.owner < 0 ? 'none' : SIDE[p.owner], progress: r1(p.prog), visible: seen(p), guardsLeft: p.left });
  const squads = sd.squads.map((q, i) => q ? { n: i + 1, kind: q.k, count: Core.squadCount(v, ME, i), selected: sd.cur === i, skill: CFG.squad.skill[q.k].name, cooldownSec: r1(q.cd / TPS) } : null).filter(Boolean);
  return {
    game: GAME, version: VERSION, seed: g.save.seed, diff: g.save.diff, time: clock(v.tick), tick: v.tick, over: v.over, result: result(v), nextWaveSec: r1(v.waveT / TPS),
    me: { id: h.id, hero: h.hk, name: HC.name, x: r1(h.x), y: r1(h.y), hp: Math.ceil(h.hp), maxhp: h.maxhp, dead: h.dead, respawnSec: h.dead ? r1(h.respawnT / TPS) : 0,
      lv: h.lv, skillPoints: h.sp, attack: h.atk, range: h.rad, reserve: Math.floor(sd.reserve), reservePerMin: Core.reserveRate(v, ME), iron: Math.floor(sd.iron), ironPerMin: Core.ironRate(v, ME),
      atBase: Core.inFountain(v, h), recallSec: h.recallT > 0 ? r1(h.recallT / TPS) : 0, recallCooldownSec: r1(Math.max(0, h.rcCd) / TPS), canMuster: !h.dead && Core.canMuster(v, h), hasTroops: Core.backed(v, h), order: g.order,
      squads, ally: sd.ally ? { kind: sd.ally.kind, lane: LANES[sd.ally.lane] } : null, allyCooldownSec: r1(Math.max(0, sd.allyCd) / TPS),
      skills: Object.fromEntries(Core.SKEYS.map(k => { const s = HC.sk[k]; return [k, { name: s.name, type: s.type, lv: h.sk[k], cooldownSec: r1(h.cd[k] / TPS), canLearn: Core.canLearn(h, k), reach: s.len || (s.r ? s.r + (s.off || s.dist && s.type === 'dash' && s.dist || 0) : 0) }]; })),
      tech: Object.fromEntries(Core.TKEYS.map(k => [k, { lv: sd.tech[k], nextCost: Core.techCost(v, ME, k) }])) },
    lanes, score: { kills: S.kills[ME], heroKills: S.heroKills[ME], deaths: S.heroDeaths[ME] },
    enemyHero: e ? { id: e.id, hero: e.hk, x: r1(e.x), y: r1(e.y), hp: Math.ceil(e.hp), maxhp: e.maxhp, lv: e.lv, dist: r1(dist(h, e)) } : null,
    enemyUnitsSeen: foes.length, enemyUnits: foes.slice(0, 20),
    bases: v.bases.map((b, i) => ({ id: b.id, side: SIDE[i], x: b.x, y: b.y, hp: Math.ceil(b.hp), maxhp: b.maxhp, attackable: i === FOE && Core.baseOpen(v, FOE), visible: seen(b) })),
    towers: v.towers.map(t => ({ id: t.id, side: SIDE[t.side], lane: laneName(t.lane), tier: t.tier, x: t.x, y: t.y, hp: Math.max(0, Math.ceil(t.hp)), attackable: t.side === FOE && Core.towerOpen(v, t), visible: seen(t) })),
    points: v.points.map(spot)
  };
}

// ---- 存檔 ----
function load(file) {
  let s; try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Bad('存檔讀不了：' + file); }
  if (!s || s.game !== GAME || !Array.isArray(s.ops)) throw new Bad('這不是本遊戲的存檔');
  if (s.version !== VERSION) throw new Bad('存檔是 ' + s.version + '，這裡是 ' + VERSION + '，請用同一版');
  const g = start(s.seed, s.hero, s.diff, s.squad);
  if (s.ops.length) act(g, s.ops);
  g.events = []; return g;
}
const store = (g, file) => fs.writeFileSync(file, JSON.stringify(g.save) + '\n');

module.exports = { start, act, state, load, store };
if (require.main === module) {
  const [cmd, ...a] = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a[i + 1]; };
  const print = o => fs.writeSync(1, JSON.stringify(o, null, 1) + '\n');
  try {
    if (cmd === 'new') {
      const seed = Number(opt('--seed', '1')), g = start(seed, opt('--hero', 'meng'), opt('--diff', 'normal'), opt('--squad', 'shield'));
      let f = opt('--out'); if (!f) { const b = `save-${g.save.hero}-${g.save.diff}-${seed}`; let i = 1; do { f = b + (i > 1 ? '-' + i : '') + '.json'; i++; } while (fs.existsSync(f)); }
      else if (fs.existsSync(f)) throw new Bad('已經有這個檔：' + f);
      store(g, f); print({ ok: true, save: f, map: { w: CFG.map.w, h: CFG.map.h, lanes: Object.fromEntries(LANES.map((n, i) => [n, CFG.map.lanes[i]])) }, ops: OPS, state: state(g) });
    } else if (cmd === 'act' && a.length === 2) {
      let ops, txt = a[1]; try { if (txt[0] === '@') txt = fs.readFileSync(txt.slice(1), 'utf8').replace(/^\ufeff/, ''); ops = JSON.parse(txt); } catch (e) { throw new Bad('操作不是正確的 JSON。例：' + EXAMPLE); }
      const g = load(a[0]), out = act(g, ops);
      store(g, a[0]); print(Object.assign({ ok: true, save: a[0] }, out));
    } else if (cmd === 'state' && a.length === 1) print({ ok: true, save: a[0], state: state(load(a[0])) });
    else throw new Bad('用法：new --seed N --hero ' + Core.HKEYS.join('|') + ' --diff ' + LEVELS.join('|') + ' --squad ' + SQUADS.join('|') + '｜act <存檔> <操作 JSON 或 @檔名>｜state <存檔>');
  } catch (e) { if (!(e instanceof Bad)) throw e; print({ ok: false, error: e.message }); process.exitCode = 2; }
}
