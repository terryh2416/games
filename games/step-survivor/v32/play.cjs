#!/usr/bin/env node
// 停步倖存者 v32：用指令玩。只用 node 內建模組，要和 core.js 放在同一個資料夾。
// node play.cjs new --seed 1 [--out 存檔.json]
// node play.cjs act 存檔.json "@ops.json"   （也可以直接寫 JSON 陣列）
// node play.cjs state 存檔.json
// 輸出一律是 JSON。存檔只記種子和操作，每次從頭重跑，結果相同。
'use strict';
const fs = require('fs');
const C = require('./core.js');
const GAME = 'step-survivor', VERSION = 'v32', DIR = ['上', '右', '下', '左'];
class Bad extends Error {}

function start(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Bad('--seed 要是 0 以上的整數');
  return { save: { game: GAME, version: VERSION, seed, acts: [] }, st: C.newGame(seed) };
}
function load(save) {
  if (!save || save.game !== GAME || !Array.isArray(save.acts)) throw new Bad('這不是 ' + GAME + ' 的存檔');
  if (save.version !== VERSION) throw new Bad('存檔是 ' + save.version + '，這支程式是 ' + VERSION);
  const g = start(save.seed);
  for (const a of save.acts) { if (!ok(g.st, a)) throw new Bad('存檔裡有不合法的操作'); g.st = C.step(g.st, a).state; g.save.acts.push(a); }
  return g;
}
const TS = ['m', 'd', 'w', 'key', 're', 'go', 'next', 'wear', 'off', 'kit'];
function check(a) {   // 格式錯丟 Bad；格式對但現在不能做，由 act 判斷
  if (!a || typeof a !== 'object' || !TS.includes(a.t)) throw new Bad('看不懂 ' + JSON.stringify(a) + '。t 可用：' + TS.join(' ') + '，照抄 state.options 的 act');
  if ((a.t === 'm' || a.t === 'd') && ![0, 1, 2, 3].includes(a.d)) throw new Bad('d 要是 0 上、1 右、2 下、3 左');
  if (a.t === 'kit' && (!Array.isArray(a.ids) || a.ids.some(i => typeof i !== 'string'))) throw new Bad('kit 要帶 ids 陣列');
}
function ok(s, a) { try { check(a); return !!C.can(s, a); } catch (e) { return false; } }
function act(g, ops) {
  if (!Array.isArray(ops) || !ops.length) throw new Bad('操作要是非空的陣列');
  ops.forEach(check);   // 有一筆格式錯就整批不做
  const results = [];
  for (const a of ops) {
    if (!ok(g.st, a)) { results.push({ act: a, ok: false, why: '現在不能做這件事。看 state.options' }); break; }
    const hp = g.st.hp, k = g.st.kills; g.st = C.step(g.st, a).state; g.save.acts.push(a);
    results.push({ act: a, ok: true, hp: [hp, g.st.hp], kills: Math.max(0, g.st.kills - k) });
  }
  return { results, skipped: ops.length - results.length };
}
const nm = id => C.WEAPONS[id].n, xy = c => ({ x: c % C.W, y: Math.floor(c / C.W) });
function text(a) {
  if (a.t === 'm') return '往' + DIR[a.d] + '走 1 格';
  if (a.t === 'd') return '往' + DIR[a.d] + '翻滾';
  if (a.t === 'w') return '原地等 1 步';
  if (a.t === 'key') return '學' + nm(a.id) + '：每 ' + C.WEAPONS[a.id].b + ' 步，' + C.WEAPONS[a.id].sh[0];
  if (a.t === 're') return '轉生，從第 ' + (a.L + 1) + ' 章開頭再來';
  if (a.t === 'go') return '從第 ' + (a.L + 1) + ' 章開頭再來';
  if (a.t === 'next') return '走進下一章';
  if (a.t === 'wear') return '穿上' + C.GEAR[a.id].n + '：' + C.GEAR[a.id].t;
  return '脫下' + C.SLOT_N[a.k];
}
function state(g) {   // 只輸出玩家看得到的
  const s = C.observe(g.st), p = C.progress(g.st), st = C.stuck(g.st);
  return {
    phase: s.phase, run: s.P.runs, chapter: s.L + 1, step: s.step, won: s.P.won || 0,
    me: { x: s.x, y: s.y, facing: DIR[s.f], hp: s.hp, hpMax: s.mhp, lv: s.lv, xp: s.xp, xpNext: s.need, rollIn: Math.max(0, s.rollT), kills: s.kills },
    progress: { row: p.row, rows: C.ROWS, bossSteps: p.boss, bossFight: p.arena, nightIn: Math.max(0, C.NIGHT - s.t), stuck: !!st.on },
    skills: s.weapons.map(w => ({ id: w.id, name: nm(w.id), lv: w.lv, next: C.countdown(g.st, w.id) })),
    learned: s.P.moves.slice(), kit: s.P.kit.slice(),
    power: { atk: s.M.atk, hp: s.M.hp }, artifacts: C.artView(s.P, s, s.L).rows.filter(r => r.n).map(r => ({ id: r.id, name: r.name, n: r.n, max: r.max })),
    gear: { on: { ...s.P.on }, bag: { ...s.P.bag } },
    board: { w: C.W, h: C.H, rocks: s.rocks.map(xy), danger: s.haz.flatMap(h => h.c.map(c => ({ ...xy(c), steps: h.t }))) },
    enemies: s.en.map(e => ({ id: e.i, kind: e.k, name: C.ENEMIES[e.k].n, x: e.x, y: e.y, hp: e.hp, hpMax: e.mh })),
    options: [...C.legalActions(g.st), ...C.freeActions(g.st)].map(a => { const o = { act: a, text: text(a) }; if ('mdw'.includes(a.t)) { const q = C.preview(g.st, a); o.hurt = q.hurt; o.kills = q.kills; o.dead = q.dead; } return o; })
  };
}
module.exports = { start, load, act, state };

if (require.main === module) {
  const v = process.argv.slice(2), opt = (k, d) => { const i = v.indexOf(k); return i < 0 ? d : v[i + 1]; };
  const out = o => console.log(JSON.stringify(o)), write = (f, g) => fs.writeFileSync(f, JSON.stringify(g.save));
  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Bad('讀不到或不是 JSON：' + f); } };
  try {
    if (v[0] === 'new') { const seed = Number(opt('--seed', '1')), g = start(seed), f = opt('--out', 'save-' + seed + '.json'); write(f, g); out({ ok: true, save: f, state: state(g) }); }
    else if (v[0] === 'state' && v[1]) out({ ok: true, state: state(load(read(v[1]))) });
    else if (v[0] === 'act' && v[1] && v[2]) {
      const g = load(read(v[1])); let ops; if (v[2][0] === '@') ops = read(v[2].slice(1)); else try { ops = JSON.parse(v[2]); } catch (e) { throw new Bad('操作不是 JSON。Windows 請存成檔，寫 "@ops.json"'); }
      const r = act(g, ops); write(v[1], g); out({ ok: true, ...r, state: state(g) });
    } else throw new Bad('用法：new --seed 1 ｜ act 存檔.json "@ops.json" ｜ state 存檔.json');
  } catch (e) { if (!(e instanceof Bad)) throw e; out({ ok: false, error: e.message }); process.exitCode = 2; }
}
