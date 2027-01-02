
// G 由 index.html 給：讀畫面狀態、送操作。core.js、config.js 不改
window.Lesson = function (G) {
  'use strict';
  const C = G.C, CFG = C.CFG, $ = id => document.getElementById(id);
  const BASE = { x: CFG.map.base[0][0] + 80, y: CFG.map.base[0][1] }, ROAD = { x: 1500, y: 2200 }, MINE = CFG.map.points[0], WALK = { x: MINE.x - 330, y: MINE.y };
  const FOES = [[84, -42], [84, 42], [112, 0], [130, -62], [130, 62]], FOE_HP = 1200, NO = ['reinforce', 'ally', 'recall', 'garrison', 'herald', 'squadSkill'];
  let T, script = null, foes = [], want = 0, spot = BASE, lim = 200, t0 = 0, prevCd = 0, eleT = 0, got = {};   // got：連起來步已打中的收尾刀，再示範後不清掉
  const me = () => G.st.heroes[0], A = () => G.ctl === 'A', B = () => G.BIND[G.ctl], K = () => CFG.heroes[me().hk], pt = () => G.st.points[0];
  const heavy = () => G.cap(B().heavy), guards = () => G.st.units.filter(u => u.gd && u.side === 0 && u.hp > 0).length;

  // ---- 練習場 ----
  function foe(k) {
    const st = G.st, c = CFG.units.inf, u = { id: st.nid++, kind: 'inf', side: 1, x: 0, y: 0, r: c.r, hp: FOE_HP, maxhp: FOE_HP, gd: 0, lane: 1, wp: 1, cd: 0, tg: 0, slot: 0, bT: 0, bM: 1,
      q: -1, gar: -1, mi: -1, pi: -1, rf: 0, ex: 0, fr: 0, kbT: 0, kbx: 0, kby: 0, kbI: -99, stunT: 0, airT: 0, slT: 0, slM: 1, chT: 0, chx: 0, chy: 0 };
    u.x = spot.x + FOES[k][0]; u.y = spot.y + FOES[k][1]; return u;
  }
  function open() {
    G.begin(); const st = G.st;
    st.units = []; foes = []; want = 0; script = null; eleT = st.ele.t;
    st.patrols.forEach(p => { p.left = 0; }); st.points.forEach(p => { p.left = 0; p.lord = 0; });
    st.seen.forEach(M => M.points.forEach(p => { p.left = 0; p.lord = 0; }));
    put(BASE, 200, 0, 0);
  }
  // 每次示範前、換玩家前都把練習場擺回同一個樣子
  function put(at, far, n, q) {
    const st = G.st, h = me(); script = null; G.clear(); spot = at; lim = far; want = n;
    st.jobs = []; st.zones = []; foes = foes.slice(0, n);
    for (let k = 0; k < n; k++) { const o = foes[k]; if (!o || o.hp <= 0) foes[k] = foe(k); else { o.x = spot.x + FOES[k][0]; o.y = spot.y + FOES[k][1]; o.hp = FOE_HP; o.kbT = o.stunT = o.airT = o.slT = 0; } }
    st.units = foes.slice();
    Object.assign(h, { x: at.x, y: at.y, mvx: 0, mvy: 0, face: 0, acd: 0, chain: 0, chainT: -99999, hvN: 0, hvT: 0, kbT: 0, slT: 0, bAtkT: 0, bSpdT: 0, recallT: 0, fxT: 0, dead: false, sp: 3 });
    for (const k of C.SKEYS) { h.cd[k] = 0; h.sk[k] = 0; } h.sk.q = q; prevCd = 0;
    Object.assign(pt(), { prog: 0, owner: -1, left: 0, lord: 0, stole: -1 });
    st.seen.forEach(M => Object.assign(M.points[0], { prog: 0, owner: -1, left: 0, lord: 0 }));   // 看到的紀錄一起還原，不然畫面會當成被搶走
    t0 = st.tick; G.snap();
  }
  function pre() {   // 每一拍開始前
    const st = G.st, h = me(), e = st.heroes[1];
    h.hp = h.maxhp; h.xp = 0; e.dead = true; e.respawnT = 1e9; st.waveT = 600; st.ele.t = eleT;
    st.sides[0].reserve = 40; st.sides[0].iron = 600;
    st.towers.concat(st.bases).forEach(b => { b.cd = 1e6; b.hp = b.maxhp; });
    const dx = h.x - spot.x, dy = h.y - spot.y, d = Math.hypot(dx, dy); if (d > lim) { h.x = spot.x + dx / d * lim; h.y = spot.y + dy / d * lim; }
    for (let k = 0; k < want; k++) {
      const u = foes[k];
      if (u.hp <= 0) { if (!u.gone) u.gone = st.tick; if (st.tick - u.gone > 20) st.units.push(foes[k] = foe(k)); continue; }
      if (u.kbT <= 0 && u.airT <= 0 && u.stunT <= 0) { const x = spot.x + FOES[k][0] - u.x, y = spot.y + FOES[k][1] - u.y, L = Math.hypot(x, y); if (L > 4) { u.x += x / L * Math.min(L, 5); u.y += y / L * Math.min(L, 5); } }
      u.stunT = Math.max(u.stunT, 1);   // 不走、不打人
    }
    if (script && !script.done) run(script, h);
  }
  function post() { const c = me().cd.q; if (c > 0 && prevCd <= 0) T.emit('放招'); prevCd = c; }
  function event(e) { if (e.by !== me().id || e.how !== 'hero') return; if (e.hv) { T.emit('收尾刀'); T.emit('收尾刀' + e.f); if (T.phase() === '玩家') got[e.f] = 1; } else if (!e.sk) T.emit('普攻'); }

  // ---- 示範：腳本直接送操作，和玩家同一個入口（core 的 action） ----
  function run(s, h) {
    s.n++; if (s.w > 0) { s.w--; return; }
    const o = s.ops[0];
    if (!o) { if (s.n > 300 || (!G.st.jobs.length && !G.fly())) s.done = true; return; }
    if (typeof o === 'number') { s.w = o; s.ops.shift(); } else if (o(h)) s.ops.shift();
  }
  const demo = (...ops) => () => { const s = script = { ops: ops.slice(), w: 8, n: 0, done: false }; return () => s.done; };
  const ang = h => { const u = foes.find(x => x.hp > 0); return u ? Math.atan2(u.y - h.y, u.x - h.x) : 0; };
  const send = a => () => { G.push({ ...a }); return true; };
  const hit = h => { if (h.acd > 0) return false; G.push({ t: 'attack', a: ang(h) }); return true; };
  const fin = h => { if (h.acd > 0) return false; G.push({ t: 'cast', k: 'h', a: ang(h) }); return true; };
  const near = h => Math.hypot(h.x - MINE.x, h.y - MINE.y) < 40;

  // ---- 亮圈的位置 ----
  const atFoe = () => {   // 甲要用右鍵點到人：圈心放在真的點得到的高度
    const u = foes.find(x => x && x.hp > 0); if (!u) return null;
    if (A()) for (const up of [26, 18, 10, 0]) { const p = G.scr(u.x, u.y, up, 46); if (p && G.enemyAt(p.x, p.y)) return p; }
    return G.scr(u.x, u.y, 26, 46);
  };
  const atMini = s => { const r = $('mini').getBoundingClientRect(), b = CFG.map.base[s]; return { x: r.left + b[0] / CFG.map.w * r.width, y: r.top + b[1] / CFG.map.h * r.height, r: 18 }; };
  const musterBtn = () => $('cmds').querySelector('[data-a=\'' + JSON.stringify({ t: 'muster', q: 0, k: G.st.sides[0].squads[0].k }) + '\']');

  const steps = [
    { kind: '操作', get key() { return ['滑鼠左鍵']; }, text: '站在主堡旁，點右邊這顆按鈕補親衛。', at: musterBtn,
      ready() { put(BASE, 200, 0, 0); G.unlock(); const b = musterBtn(); if (b) b.scrollIntoView({ block: 'nearest' }); },
      demo: demo(h => { G.push({ t: 'muster', q: 0, k: G.st.sides[0].squads[0].k }); return true; }, 30), done: () => guards() > 0 },
    { kind: '操作', get key() { return ['Shift', G.cap(G.BIND.learn.q)]; }, get text() { return '用技能點學會第一招' + K().sk.q.name + '。'; }, at: () => $('sb_q') || $('skbar'),
      ready() { put(ROAD, 260, 3, 0); }, demo: demo(send({ t: 'learn', k: 'q' }), 26), done: () => me().sk.q > 0 },
    { kind: '操作', get key() { return [G.cap(B().cast.q)]; }, get text() { return (A() ? '滑鼠指著敵兵按 ' : '對著敵兵按 ') + G.cap(B().cast.q) + '，放出' + K().sk.q.name + '。'; }, at: atFoe,
      ready() { put(ROAD, 260, 3, 1); }, demo: demo(h => { G.push({ t: 'cast', k: 'q', a: ang(h) }); return true; }, 34), done: c => c.count('放招') > 0 },
    { kind: '操作', get key() { return [A() ? '滑鼠右鍵' : '滑鼠左鍵']; }, get text() { return A() ? '右鍵點敵兵，走過去一直打他。' : '點一下地圖鎖住滑鼠，再按左鍵打前面的敵兵。'; }, at: atFoe,
      ready() { put(ROAD, 260, 3, 1); }, demo: demo(hit, hit, 20), done: c => c.count('普攻') > 0 },
    { kind: '操作', get key() { return [heavy()]; }, get text() { return '對著敵兵按 ' + heavy() + '，用收尾刀打中他。'; }, at: atFoe,
      ready() { put(ROAD, 260, 3, 1); }, demo: demo(fin, 26), done: c => c.count('收尾刀') > 0 },
    { kind: '連起來', get key() { return [A() ? '滑鼠右鍵' : '滑鼠左鍵', heavy()]; }, get text() { const H = K().heavy, k = heavy(), n = A() ? 2 : 1; return '普攻打中幾下再按 ' + k + '，出的招就不同：' + n + ' 下' + H[n].name + '、' + (n + 1) + ' 下' + H[n + 1].name + '，打出兩種就過。'; }, at: atFoe,
      ready(o) { if (!o.again) got = {}; put(ROAD, 260, 5, 1); }, demo: demo(hit, fin, 24, hit, hit, hit, fin, 28), done: () => [1, 2, 3, 4].filter(f => got[f]).length > 1 },
    { kind: '概念', text: '小地圖上藍色方塊是己方主堡，紅色方塊是敵方主堡。', at: () => atMini(G.st.tick - t0 < 50 ? 0 : 1),
      ready() { put(BASE, 200, 0, 1); }, done: () => G.st.tick - t0 > 100 },
    { kind: '概念', get key() { return [A() ? '滑鼠右鍵' : G.cap(B().walk)]; }, get text() { return (A() ? '右鍵點鐵礦走進圈裡' : '按住 ' + G.cap(B().walk) + ' 走進鐵礦的圈裡') + '，站著佔下來就多拿精鐵。'; }, at: () => G.scr(MINE.x, MINE.y, 10, 60),
      ready() { put(WALK, 900, 0, 1); }, wait: () => { const h = me(); return !!(h.mvx || h.mvy) || Math.hypot(h.x - MINE.x, h.y - MINE.y) <= CFG.point.r; },
      demo: demo(send({ t: 'move', x: 1, y: 0 }), near, send({ t: 'move', x: 0, y: 0 }), () => pt().owner === 0, 10), done: () => pt().owner === 0 }
  ];
  const avoid = () => ['panel', 'mini', 'skbar', 'hud', 'alerts', 'btnCtl', 'lockHint', 'chain'].map(id => $(id).getBoundingClientRect()).filter(r => r.width && r.height);
  T = window.Teach.create({ key: 'rts_big_teach', name: '即時對戰 大地圖', win: '拆掉敵方主堡就贏。', next: '先帶親衛打鐵礦，再回線上跟兵線推塔。', steps, auto: false, rate: 2, redo: 10,
    theme: { accent: '#f1ca86', bg: '#112a32', ink: '#fff3d6', font: '"Microsoft JhengHei",sans-serif' }, avoid, enter: open, leave() { script = null; G.end(); }, start: () => G.start(), speed: x => G.rate(x) });

  const off = a => NO.includes(a.t);
  return { T, pre, post, event, off, avoid, foeAt: atFoe, scr: G.scr, get mark() { return foes.find(u => u && u.hp > 0); }, get foe() { return foes[0]; }, get got() { return got; },
    allow(a) { if (T.phase() !== '玩家' || off(a)) return false; if (a.t !== 'move') T.act(); return true; },
    canLock: () => T.step() > 0 && T.phase() !== '接下來' };
};
