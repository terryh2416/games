#!/usr/bin/env node
// 即時對戰：三路演武 v5.0.1：用指令玩。你操作左方（side "me"）的武將，對手是電腦。只用 node 內建模組。
// node play.cjs new --seed 1 --hero meng --diff normal [--out 存檔.json]
// node play.cjs act 存檔.json '[{"op":"goto","x":900,"y":780},{"op":"wait","sec":5}]'   （也可以寫 @檔名.json）
// node play.cjs state 存檔.json
// 輸出一律是 JSON，只含己方看得到的資訊。存檔只記種子和操作；每次從頭重跑，結果相同。
// 也可以 require('./play.cjs') 拿 Session，在同一個行程裡一直玩（不用每次重跑，範例腳本就是這樣用）。
'use strict';
try { require('os').setPriority(19); } catch (e) {}
const fs = require('fs'), path = require('path');
const Core = require('./core.js'), CFG = Core.CFG, TPS = Core.TPS;
const GAME = 'rts-three-lane', VERSION = 'v5.0.1', ME = 0, FOE = 1;
const LEVELS = Object.keys(CFG.diff), LANES = ['top', 'mid', 'bot'], SIDE = ['me', 'enemy'];
const OPS = '{"op":"wait","sec":5} {"op":"goto","x":0,"y":0} {"op":"fight","id":0} {"op":"stop"} {"op":"cast","k":"d|h|q|r","x":0,"y":0} {"op":"buy","k":"sword"} {"op":"summon","k":"heavy|xbow","lane":"mid"} {"op":"recall"}';
const EXAMPLE = '[{"op":"goto","x":900,"y":780},{"op":"wait","sec":5}]';
const SIGHT = 700;   // 武將附近多遠的兵逐一列出（全圖沒有戰爭迷霧，遠的只給各路數量）

class Bad extends Error {}
const r1 = n => Math.round(n * 10) / 10, own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
const clock = t => { const s = Math.floor(t / TPS); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const num = (v, name) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Bad(name + ' 要是數字'); return v; };

class Session {
  constructor(seed, hero, diff) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Bad('--seed 要是 0 以上的整數');
    if (!Core.HKEYS.includes(hero)) throw new Bad('--hero 要是 ' + Core.HKEYS.join('|'));
    if (!LEVELS.includes(diff)) throw new Bad('--diff 要是 ' + LEVELS.join('|'));
    this.seed = seed; this.hero = hero; this.diff = diff;
    const foes = Core.HKEYS.filter(k => k !== hero);   // 和網頁一樣：敵將是沒被選走的那位
    this.st = Core.create(seed, { heroes: [hero, foes[seed % foes.length]], diff });
    this.ai = Core.createAI(FOE, seed, diff);
    this.order = null; this.mvKey = ''; this.log = []; this.notes = [];
  }
  me() { return this.st.heroes[ME]; }
  find(id) {
    const st = this.st;
    return st.heroes.find(x => x.id === id) || st.bases.find(x => x.id === id) || st.towers.find(x => x.id === id) || st.units.find(x => x.id === id) || null;
  }
  alive(t) { return t && t.hp > 0 && !t.dead && (t.kind !== 'tower' || Core.towerOpen(this.st, t)) && (t.kind !== 'base' || Core.baseOpen(this.st, t.side)); }
  move(acts, dx, dy) {
    const d = Math.sqrt(dx * dx + dy * dy), x = d ? Math.round(dx / d * 1000) / 1000 : 0, y = d ? Math.round(dy / d * 1000) / 1000 : 0, k = x + ',' + y;
    if (k !== this.mvKey) { this.mvKey = k; acts.push({ s: ME, t: 'move', x, y }); }
  }
  tick() {   // 走一格：照目前的命令（goto／fight）送動作，再讓電腦和世界走一格
    const st = this.st, h = this.me(), acts = [];
    const o = this.order;
    if (o && !h.dead && h.recallT <= 0) {
      if (o.t === 'goto') {
        if (dist(h, o) <= 20) { this.order = null; this.move(acts, 0, 0); } else this.move(acts, o.x - h.x, o.y - h.y);
      } else if (o.t === 'fight') {
        const tg = this.find(o.id);
        if (!tg || tg.side === ME || !this.alive(tg)) { this.order = null; this.move(acts, 0, 0); this.notes.push('目標 ' + o.id + ' 沒了，停下'); }
        else {
          const d = dist(h, tg), a = Math.round(Math.atan2(tg.y - h.y, tg.x - h.x) * 1000) / 1000;
          if (d - tg.r > h.rad * 0.7) this.move(acts, tg.x - h.x, tg.y - h.y); else this.move(acts, 0, 0);
          if (d - tg.r <= h.rad && Core.canAct(st, h, 'attack')) acts.push({ s: ME, t: 'attack', a });
        }
      }
    }
    this.flush(acts);
  }
  flush(acts) {
    const st = this.st;
    acts = acts.concat(Core.aiAct(this.ai, st));
    for (const a of acts) { a.tk = st.tick; this.log.push(a); }
    Core.step(st, acts);
  }
  now(a) {   // 立即動作：這一格送出，回傳有沒有成功
    const ok = Core.apply(this.st, Object.assign({ s: ME }, a));
    if (ok) { this.flush([]); this.log.push(Object.assign({ s: ME, tk: this.st.tick - 1, done: true }, a)); }
    return ok;
  }
  run(ops) {
    if (!Array.isArray(ops)) throw new Bad('操作要是 JSON 陣列，例如 ' + EXAMPLE);
    const out = [];
    for (const op of ops) {
      if (this.st.over) { out.push({ op: op && op.op, ok: false, why: '對局已結束' }); break; }
      out.push(this.one(op));
    }
    return out;
  }
  one(op) {
    if (!op || typeof op !== 'object') throw new Bad('每個操作要是物件，可用的有：' + OPS);
    const h = this.me(), st = this.st;
    const ang = () => r1(Math.atan2(num(op.y, 'y') - h.y, num(op.x, 'x') - h.x) * 1000) / 1000;
    switch (op.op) {
      case 'wait': {
        const s = num(op.sec, 'sec'); if (s <= 0 || s > 600) throw new Bad('sec 要在 0～600 之間');
        const end = st.tick + Math.round(s * TPS);
        while (!st.over && st.tick < end) this.tick();
        return { op: 'wait', ok: true, sec: s };
      }
      case 'goto': num(op.x, 'x'); num(op.y, 'y'); this.order = { t: 'goto', x: Math.max(0, Math.min(CFG.map.w, op.x)), y: Math.max(0, Math.min(CFG.map.h, op.y)) }; return { op: 'goto', ok: true };
      case 'fight': {
        const tg = this.find(num(op.id, 'id'));
        if (!tg || tg.side === ME || !this.alive(tg)) return { op: 'fight', ok: false, why: '找不到這個敵方目標，或它還不能打' };
        this.order = { t: 'fight', id: tg.id }; return { op: 'fight', ok: true };
      }
      case 'stop': { this.order = null; const a = []; this.move(a, 0, 0); this.flush(a); return { op: 'stop', ok: true }; }
      case 'cast': {
        if (op.k !== 'd' && !Core.SKEYS.includes(op.k)) throw new Bad('cast 的 k 要是 d（派生）、h（重擊）、q（保留技能）、r（無雙）');
        const a = op.x === undefined ? r1(h.face * 1000) / 1000 : ang();
        return { op: 'cast', k: op.k, ok: this.now({ t: 'cast', k: op.k, a }) };
      }
      case 'buy':
        if (op.k !== 'camp' && !own(CFG.items, op.k)) throw new Bad('buy 的 k 要是 camp|' + Object.keys(CFG.items).join('|'));
        return { op: 'buy', k: op.k, ok: this.now({ t: 'buy', k: op.k }), why: Core.inFountain(st, h) || h.dead ? undefined : '要在主堡溫泉內或陣亡時才能買' };
      case 'summon': {
        const teams = Object.keys(CFG.summon).filter(k => CFG.summon[k].n);
        if (!teams.includes(op.k)) throw new Bad('summon 的 k 要是 ' + teams.join('|'));
        const why = !(Core.inFountain(st, h) || h.dead) ? '要在主堡溫泉內或陣亡時才能叫兵' : Core.squad(st, ME).length ? '場上已經有一隊，同時只能有一隊' : st.sides[ME].gold < CFG.summon[op.k].cost ? '金不夠' : undefined;
        const ln = LANES.indexOf(op.lane); if (ln < 0) throw new Bad('lane 要是 ' + LANES.join('|'));
        return { op: 'summon', k: op.k, lane: op.lane, ok: this.now({ t: 'summon', k: op.k, lane: ln }), why };
      }
      case 'recall': this.order = null; this.mvKey = '0,0'; return { op: 'recall', ok: this.now({ t: 'recall' }) };
      default: throw new Bad('不認得的 op：' + JSON.stringify(op.op) + '。可用的有：' + OPS);
    }
  }
  view() {   // 只給己方看得到的；全圖沒有戰爭迷霧
    const st = this.st, h = this.me(), e = st.heroes[FOE], sd = st.sides[ME];
    const pos = t => ({ x: Math.round(t.x), y: Math.round(t.y) });
    const hp = t => ({ hp: Math.round(t.hp), maxhp: Math.round(t.maxhp) });
    const near = st.units.filter(u => u.hp > 0 && dist(u, h) <= SIGHT).sort((a, b) => dist(a, h) - dist(b, h)).slice(0, 30)
      .map(u => Object.assign({ id: u.id, kind: u.kind, name: CFG.units[u.kind] ? CFG.units[u.kind].name : u.kind, side: SIDE[u.side], lane: LANES[u.lane] || 'base' }, pos(u), hp(u)));
    const lanes = {}; LANES.forEach((n, i) => { lanes[n] = { me: 0, enemy: 0 }; });
    st.units.forEach(u => { if (u.hp > 0 && LANES[u.lane]) lanes[LANES[u.lane]][SIDE[u.side]]++; });
    return {
      game: GAME, version: VERSION, seed: this.seed, tick: st.tick, time: clock(st.tick), over: st.over,
      result: st.over ? (st.winner === ME ? 'win' : st.winner === FOE ? 'lose' : 'draw') + '（' + st.endReason + '）' : null,
      me: Object.assign({ id: h.id, hero: h.hk, name: CFG.heroes[h.hk].name, lv: h.lv, dead: h.dead, respawnSec: h.dead ? r1(h.respawnT / TPS) : 0, gold: Math.floor(sd.gold),
        items: h.items.slice(), camp: h.camp, squad: Core.squad(st, ME).length, cd: { attack: r1(h.acd / TPS), derive: r1(h.cd.d / TPS), q: r1(h.cd.q / TPS) }, musou: Math.round(h.musou), musouMax: CFG.musou.max, chain: h.chain, range: Math.round(h.rad),
        inFountain: Core.inFountain(st, h), recallSec: r1(h.recallT / TPS), order: this.order }, pos(h), hp(h)),
      enemyHero: Object.assign({ id: e.id, hero: e.hk, name: CFG.heroes[e.hk].name, lv: e.lv, dead: e.dead }, pos(e), hp(e)),
      bases: st.bases.map(b => Object.assign({ id: b.id, side: SIDE[b.side], canHit: Core.baseOpen(st, b.side) }, pos(b), hp(b))),
      towers: st.towers.filter(t => t.hp > 0).map(t => Object.assign({ id: t.id, side: SIDE[t.side], lane: LANES[t.lane] || 'base', canHit: Core.towerOpen(st, t) }, pos(t), hp(t))),
      points: st.points.map((p, i) => ({ i, x: p.x, y: p.y, owner: p.owner < 0 ? 'none' : SIDE[p.owner] })),
      lanes, near, notes: this.notes.splice(0)
    };
  }
}
module.exports = { Session, Bad, LANES, OPS };

function load(file) {
  let s; try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Bad('讀不到存檔 ' + file); }
  if (s.game !== GAME) throw new Bad('這個存檔不是 ' + GAME);
  const g = new Session(s.seed, s.hero, s.diff);
  for (const ops of s.batches) g.run(ops);
  return { s, g };
}
function main() {
  const [cmd, a1, a2] = process.argv.slice(2), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
  if (cmd === 'new') {
    const seed = +arg('--seed', 1), hero = arg('--hero', 'meng'), diff = arg('--diff', 'normal'), out = arg('--out', 'game.json');
    const g = new Session(seed, hero, diff);
    fs.writeFileSync(out, JSON.stringify({ game: GAME, version: VERSION, seed, hero, diff, batches: [] }));
    return Object.assign({ saved: path.resolve(out), ops: OPS }, g.view());
  }
  if (cmd === 'state') return load(a1).g.view();
  if (cmd === 'act') {
    if (!a2) throw new Bad('用法：node play.cjs act 存檔.json \'' + EXAMPLE + '\'');
    let ops; try { ops = JSON.parse(a2[0] === '@' ? fs.readFileSync(a2.slice(1), 'utf8') : a2); } catch (e) { throw new Bad('操作不是合法 JSON，例如 ' + EXAMPLE); }
    const { s, g } = load(a1), res = g.run(ops);
    s.batches.push(ops); fs.writeFileSync(a1, JSON.stringify(s));
    return Object.assign({ results: res }, g.view());
  }
  throw new Bad('用法：node play.cjs new|act|state …（看檔頭註解）');
}
if (require.main === module) {
  try { console.log(JSON.stringify(main(), null, 1)); }
  catch (e) { console.log(JSON.stringify({ error: e instanceof Bad ? e.message : String(e && e.stack || e) })); process.exit(e instanceof Bad ? 2 : 1); }
}
