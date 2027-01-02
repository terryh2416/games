#!/usr/bin/env node
// 送兵對戰 v10：用指令玩。只用 node 內建模組，要和 engine.js 放在同一個資料夾。
// node play.cjs new [--mode duel|1～6] [--level 簡單|普通|困難|地獄] [--points works:1,tower:2] [--seed 1] [--out 存檔.json]
// node play.cjs act 存檔.json '[{"op":"build","x":3,"y":5},{"op":"send","unit":"sheep","n":5},{"op":"wait","sec":5}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON。存檔只記種子和操作，每次從頭重跑，結果相同。
'use strict';
const fs = require('fs');
const E = require('./engine.js');
const GAME = 'song-bing', VERSION = 'v10', DELAY = 10, MAX_WAIT = 120;
const LV = { easy: '簡單', normal: '普通', hard: '困難', hell: '地獄' }, STAGES = E.terrain.levels.TERRAIN.levels;
const OPS = '{"op":"build","x":3,"y":5} {"op":"upgrade","x":3,"y":5,"branch":"rapid"} {"op":"sell","x":3,"y":5} {"op":"send","unit":"sheep","n":5} {"op":"wait","sec":5}';
const WHY = { gold: '錢不夠', cell: '這格不能蓋（超出範圍、有東西、是旗或脈點）', rock: '這格是岩石，不能蓋', mark: '旗和脈點上不能蓋', rank: '這關的塔不能再升', creep: '有兵站在這格', block: '會把路封死', cap: '名額用完（這段時間的送兵數，或塔的座數上限）', none: '這裡沒有你的塔，或沒有這種兵', max: '已經是最高階', nobr: '第一次升級要選 branch', br: '沒有這種塔', locked: '還沒開放', over: '這局已經結束', n: 'n 要是正整數' };
class Bad extends Error {}

class Game {
  constructor({ mode, level, seed, points }) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 999999999) throw new Bad('--seed 要是 0 到 999999999 的整數');
    let X = E.duel, sides = null, fight = seed; this.title = '一對一'; this.points = null;
    if (mode === 'duel') { if (points) throw new Bad('--points 只有佈陣關卡能用'); }
    else {
      X = E.terrain;
      const i = +mode - 1; if (!STAGES[i]) throw new Bad('--mode 要是 duel 或 1～' + STAGES.length);
      const C = X.campaign, kinds = C.kinds(STAGES[i]); let run = C.newRun('terrain', seed); run.done = STAGES.slice(0, i).map(l => l.id);
      run = C.act(run, { type: 'open', id: STAGES[i].id });
      if (points) {   // 開打前分點：先清掉預設的，再照給的一點一點加
        const step = (id, delta) => { try { run = C.act(run, { type: 'point', id, delta }); } catch (e) { throw new Bad('--points 不合：' + e.message + '。這關一共 ' + STAGES[i].points + ' 點，可分：' + kinds.map(k => k.id + ' ' + k.name + '（最多 ' + k.max + '）').join('、')); } };
        for (const [id, n] of Object.entries((run.points || {})[STAGES[i].id] || {})) for (let k = 0; k < n; k++) step(id, -1);
        for (const [id, n] of Object.entries(points)) for (let k = 0; k < n; k++) step(id, 1);
      }
      const used = (run.points || {})[STAGES[i].id] || {}; this.points = { total: STAGES[i].points, used: Object.fromEntries(kinds.map(k => [k.id, used[k.id] || 0])) };
      const b = C.battle(run); sides = b.sides; fight = b.seed; level = b.level; this.title = b.title;
    }
    if (!X.ai.LEVELS.includes(level)) throw new Bad('--level 要是 ' + X.ai.LEVELS.join('、'));
    this.X = X; this.save = { game: GAME, version: VERSION, mode, level, seed, ...(points ? { points } : {}), acts: [], tick: 0 };
    this.r = X.replay.recorder(sides ? sides.map(o => X.rules.makeRules(o)) : X.rules.makeRules({}), fight); this.s = this.r.state;
    this.ai = X.ai.makeAI({ level }); this.rng = X.hash.makeRng(parseInt(X.hash.hashData(['agent', fight, 1]).slice(0, 8), 16));
    this.ask = null; this.fresh();
  }
  get rate() { return this.s.rules.tickRate; }
  // 每個 tick：整秒時電腦看一眼 → 半秒前想好的指令落地 → 玩家的指令 → 前進（和網頁相同）
  fresh() {
    const s = this.s; if (s.over) return;
    if (s.tick % this.rate === 0) this.ask = { due: s.tick + DELAY, cmds: this.ai(this.X.view.view(s, 1), this.rng) };
    if (this.ask && this.ask.due === s.tick) { for (const c of this.ask.cmds) this.r.apply(1, c && c.type, c && c.args); this.ask = null; }
  }
  apply(type, args) { const e = this.r.apply(0, type, args); if (!e) this.save.acts.push([this.s.tick, type, args]); return e; }
  step() { this.r.step(); this.save.tick = this.s.tick; this.fresh(); }
  run(ticks) { for (let i = 0; i < ticks && !this.s.over; i++) this.step(); }
}
function load(sv) {
  if (!sv || sv.game !== GAME || !Array.isArray(sv.acts) || !Number.isInteger(sv.tick)) throw new Bad('這不是 ' + GAME + ' 的存檔');
  if (sv.version !== VERSION) throw new Bad('存檔是 ' + sv.version + '，這支程式是 ' + VERSION);
  const g = new Game(sv);
  for (const [t, type, args] of sv.acts) { g.run(t - g.s.tick); if (g.s.tick !== t || g.apply(type, args)) throw new Bad('存檔裡有不合法的操作'); }
  g.run(sv.tick - g.s.tick); return g;
}

function check(o) {
  const int = v => Number.isInteger(v);
  if (o && o.op === 'wait' && o.sec > 0 && o.sec <= MAX_WAIT) return;
  if (o && ['build', 'sell', 'upgrade'].includes(o.op) && int(o.x) && int(o.y)) return;
  if (o && o.op === 'send' && typeof o.unit === 'string' && (o.n === undefined || int(o.n) && o.n > 0)) return;
  throw new Bad('看不懂 ' + JSON.stringify(o) + '。可用：' + OPS + '（wait 最多 ' + MAX_WAIT + ' 秒）');
}
function act(g, ops) {
  if (!Array.isArray(ops) || !ops.length) throw new Bad('操作要是非空的陣列');
  ops.forEach(check);   // 有一筆格式錯就整批不做
  const results = [];
  for (const o of ops) {
    let e = g.s.over ? 'over' : null;
    if (!e && o.op === 'wait') g.run(Math.max(1, Math.round(o.sec * g.rate)));
    else if (!e && o.op === 'build') e = g.apply('build', [o.x, o.y]);
    else if (!e && o.op === 'send') e = g.apply('send', [o.unit, o.n || 1]);
    else if (!e) {
      const t = g.X.view.view(g.s, 0).me.towers.find(t => t.x === o.x && t.y === o.y);
      e = !t ? 'none' : g.apply(o.op, o.op === 'sell' ? [t.uid] : t.tier === 1 ? [t.uid, o.branch] : [t.uid]);
    }
    results.push(e ? { ok: false, code: e, reason: WHY[e] || e } : { ok: true });
    if (e) break;
  }
  return { results, skipped: ops.length - results.length };
}

const r1 = v => Math.round(v * 10) / 10;
function board(map, towers) {
  const g = Array.from({ length: map.h }, (_, y) => Array(map.w).fill(y < map.spawnRows || y >= map.h - map.leakRows ? '=' : '.'));
  const put = (list, c) => (list || []).forEach((i, n) => { g[Math.floor(i / map.w)][i % map.w] = c || String(n + 1); });
  put(map.rocks, 'X'); put(map.high, '^'); put(map.ore, '$'); put(map.flags); put(map.vein, 'G'); put(map.blood, 'H'); put(map.wind, 'W'); put(map.trade, 'T'); if (map.spawn >= 0) put([map.spawn], 'S');
  for (const t of towers) g[t.y][t.x] = t.tier === 1 ? '#' : t.branch[0];
  return g.map((l, y) => String(y).padStart(2) + ' ' + l.join(''));
}
function state(g) {
  const v = g.X.view.view(g.s, 0), R = g.s.rs ? g.s.rs[0] : g.s.rules, O = g.s.rs ? g.s.rs[1] : R, m = v.me, names = R.roster || { branches: Object.keys(R.branches), units: Object.keys(R.units).sort((a, b) => R.units[a].open - R.units[b].open || R.units[a].cost - R.units[b].cost) }, tally = l => { const o = {}; for (const c of l) o[c.unit] = (o[c.unit] || 0) + 1; return o; };
  return {
    mode: g.save.mode, title: g.title, level: g.save.level, seed: g.save.seed, ...(g.points ? { points: g.points } : {}), time: r1(v.t), over: v.over,
    result: v.over ? { win: v.winner === 0, draw: v.winner !== 0 && v.winner !== 1 } : null,
    me: { lives: m.lives, gold: r1(m.gold), income: r1(m.income), wallCost: r1(m.wallCost ?? R.towers[1].cost), ...(m.cap && m.cap.max ? { towerCap: m.cap } : {}), pathLen: m.pathLen, queue: m.queue.length, board: board(R.map, m.towers),
      towers: m.towers.filter(t => t.tier > 1).map(t => ({ x: t.x, y: t.y, tier: t.tier, branch: t.branch })) },
    opponent: { lives: v.opp.lives, incomeVsMe: v.incomeVs, pathLen: v.opp.pathLen, board: board(O.map, v.opp.towers) },
    incoming: tally(v.incoming), outgoing: tally(v.outgoing),
    nearExit: v.incoming.length ? r1(Math.max(...v.incoming.map(c => c.y))) : null,
    branches: names.branches.map(b => ({ branch: b, name: R.branches[b].name })),
    units: names.units.map(u => { const d = R.units[u]; return { unit: u, name: d.name, type: { normal: '一般', fast: '快', hard: '硬', air: '飛' }[d.cls] || d.cls, cost: r1(m.price ? m.price[u] : d.cost), incomeGain: r1(d.inc), canSend: m.quota[u], opensAt: d.open }; }),
    upgradeCost: { 2: R.towers[2].cost, 3: R.towers[3].cost, 4: R.towers[4].cost }
  };
}

function main() {
  const [cmd, ...av] = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av.splice(i, 2)[1]; };
  const write = (f, g) => fs.writeFileSync(f, JSON.stringify(g.save)), read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\ufeff/, '')); } catch { throw new Bad('讀不到或不是 JSON：' + f); } };
  if (cmd === 'new') {
    const seed = Number(opt('seed', '1')), lv = opt('level', '普通'), out = opt('out', 'save-' + seed + '.json');
    const pt = opt('points', null), points = pt && Object.fromEntries(pt.split(',').map(s => { const m = /^(\w+):(\d)$/.exec(s.trim()); if (!m) throw new Bad('--points 寫法：works:1,tower:2'); return [m[1], +m[2]]; }));
    const g = new Game({ mode: opt('mode', 'duel'), level: LV[lv] || lv, seed, points }); write(out, g);
    return { ok: true, save: out, state: state(g) };
  }
  if (cmd === 'state' || cmd === 'act') {
    const f = av[0]; if (!f) throw new Bad('要給存檔檔名');
    const g = load(read(f)); if (cmd === 'state') return { ok: true, state: state(g) };
    let ops; const a = av[1] || ''; try { ops = a[0] === '@' ? read(a.slice(1)) : JSON.parse(a); } catch (e) { throw e instanceof Bad ? e : new Bad('操作不是 JSON。可用：' + OPS); }
    const r = act(g, ops); write(f, g); return { ok: true, ...r, state: state(g) };
  }
  throw new Bad('用法：new、act、state，看檔案開頭的說明');
}
module.exports = { Game, load, act, state };
if (require.main === module) {
  try { console.log(JSON.stringify(main(), null, 1)); } catch (e) { if (!(e instanceof Bad)) throw e; console.log(JSON.stringify({ ok: false, error: e.message })); process.exitCode = 2; }
}
