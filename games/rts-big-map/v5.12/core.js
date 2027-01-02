// 即時對戰 — 純核心（2D 平面邏輯 x,y；3D 只是畫面）。不碰 DOM、不用 Math.random / Date。
// 同一種子＋同一組開局選擇（opts）＋同一串 action → 結果完全相同。node 與瀏覽器共用。
// 帶兵搶據點：後備兵和精鐵兩種資源、三隊親衛、9 個據點、加派、援將、回城冷卻、警報。
(function (root) {
  'use strict';
  var CFG = (typeof module !== 'undefined' && module.exports) ? require('./config.js') : root.CFG;
  var TPS = CFG.tps, DT = 1 / TPS;
  var LANES = CFG.map.lanes.length;
  var HKEYS = ['meng', 'gong', 'jun'], SKEYS = ['q', 'w', 'e', 'r'], TKEYS = ['hero', 'troop', 'guard'];
  var NEU = 2;   // 中立方（據點守軍、巡邏隊）的 side；st.sides、st.heroes、st.bases 都只有 0、1

  // ---- 三角函數自己算 ----  Math.sin／cos／atan2 各瀏覽器和 node 最後幾位不同，長局會走樣、重播對不上。
  // 這裡只用 + - * / 和 sqrt（標準規定各引擎結果相同）。核心裡不可以再用 Math 的三角、pow、exp、log。
  var PI2A = 1.5707963267341256, PI2B = 6.077100506506192e-11;   // π/2 拆成兩段，減的時候不掉精度
  function kSin(r) { var z = r * r, t = r, sum = r; for (var n = 2; n < 20; n += 2) { t = -t * z / (n * (n + 1)); sum += t; } return sum; }
  function kCos(r) { var z = r * r, t = 1, sum = 1; for (var n = 1; n < 20; n += 2) { t = -t * z / (n * (n + 1)); sum += t; } return sum; }
  function trig(x, add) {
    var q = Math.round(x / (PI2A + PI2B)), r = (x - q * PI2A) - q * PI2B, k = (((q + add) % 4) + 4) % 4;
    return k === 0 ? kSin(r) : k === 1 ? kCos(r) : k === 2 ? -kSin(r) : -kCos(r);
  }
  function dsin(x) { return trig(x, 0); }
  function dcos(x) { return trig(x, 1); }
  function datan2(y, x) {
    var ax = Math.abs(x), ay = Math.abs(y), hi = Math.max(ax, ay);
    if (!hi) return 0;
    var t = Math.min(ax, ay) / hi, m = 1;
    while (m < 4) { t = t / (1 + Math.sqrt(1 + t * t)); m *= 2; }   // 半角兩次，級數收斂快
    var z = t * t, p = t, sum = t;
    for (var n = 3; n < 25; n += 2) { p = -p * z; sum += p / n; }
    var a = sum * m; if (ay > ax) a = Math.PI / 2 - a; if (x < 0) a = Math.PI - a;
    return y < 0 ? -a : a;
  }

  function rnd(o) {
    var s = o.rs = (o.rs + 0x6D2B79F5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function sec(x) { return Math.round(x * TPS); }
  function d2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  var PATHS = [CFG.map.lanes, CFG.map.lanes.map(function (p) { return p.slice().reverse(); })];
  function lanePath(side, i) { return PATHS[side][i]; }
  function clampMap(h) { h.x = Math.max(20, Math.min(CFG.map.w - 20, h.x)); h.y = Math.max(20, Math.min(CFG.map.h - 20, h.y)); }

  // 開局選擇：opts.heroes = [玩家武將, 敵方武將]；沒給就依種子輪換
  function normOpts(seed, opts) {
    opts = opts || {};
    var hs = opts.heroes || [];
    var h0 = HKEYS.indexOf(hs[0]) >= 0 ? hs[0] : HKEYS[seed % 3];
    var h1 = HKEYS.indexOf(hs[1]) >= 0 ? hs[1] : HKEYS[(seed + 1) % 3];
    var q = opts.squads || [], KS = Object.keys(CFG.squad.skill);
    function pick(i, hk) { return KS.indexOf(q[i]) >= 0 ? q[i] : CFG.ai.squads[hk][0]; }   // 開局免費的那一隊
    return { heroes: [h0, h1], diff: opts.diff || 'normal', squads: [pick(0, h0), pick(1, h1)] };
  }

  function create(seed, opts) {
    seed = seed >>> 0;
    var o = normOpts(seed, opts);
    function z() { return [{}, {}]; }
    var st = {
      seed: seed, opts: o, tick: 0, rs: seed ^ 0x5bd1e995, nid: 30,
      over: false, winner: -1, endReason: '', _grid: undefined,
      bases: [], heroes: [], units: [], points: [], patrols: [], towers: [], sides: [], waveT: sec(3), waves: 0,
      jobs: [], zones: [],
      ele: { ph: 'wait', t: sec(CFG.elephant.first), n: 0, pit: 0, id: 0, x: CFG.elephant.pits[0][0], y: CFG.elephant.pits[0][1], idle: 0, prog: [0, 0], hs: -1, open: [true, true, true], lane: -1, tw: 0, at: 0, ch: 0, rams: 0 },
      log: [],   // 每筆收支：[時間 tick, 方, '兵'|'鐵', 用途, 量]
      stats: { kills: [0, 0], heroDeaths: [0, 0], heroKills: [0, 0], spawned: [0, 0], towerDmg: [0, 0], baseDmg: [0, 0], towersLost: [0, 0], recalls: [0, 0], research: [0, 0], caps: [0, 0], dealt: z(), guardLost: [0, 0], ele: { spawn: 0, horn: [0, 0], lost: 0, march: [0, 0], ram: [0, 0], stop: [0, 0], iron: [0, 0] } }
    };
    for (var s = 0; s < 2; s++) {
      var bp = CFG.map.base[s], HC = CFG.heroes[o.heroes[s]];
      st.bases.push({ id: 1 + s, kind: 'base', side: s, x: bp[0], y: bp[1], r: CFG.map.baseR, hp: CFG.base.hp, maxhp: CFG.base.hp, cd: 0, shotT: -99, sx: 0, sy: 0 });
      var h = { id: 3 + s, kind: 'hero', hk: o.heroes[s], side: s, x: bp[0] + (s ? -80 : 80), y: bp[1], r: CFG.hero.r,
        hp: HC.hp, maxhp: HC.hp, dead: false, respawnT: 0, mvx: 0, mvy: 0, face: s ? Math.PI : 0, acd: 0, swing: 0, sweep: 0,
        lv: 1, xp: 0, sp: 1, sk: { q: 0, w: 0, e: 0, r: 0 }, cd: { q: 0, w: 0, e: 0, r: 0 },
        bAtk: 1, bAtkT: 0, bSpd: 1, bSpdT: 0, recallT: 0, rcTo: -1, rcCd: 0, aggT: -999, kbT: 0, kbx: 0, kby: 0, kbI: -99, kbF: 0, slT: 0, slM: 1, chain: 0, chainT: -99999, form: -1, enh: false, hvN: 0, hvT: 0, hvA: 0, fxK: '', fxT: 0, fxX: 0, fxY: 0, fxA: 0,
        atk: 0, aspd: 1, spd: 0, armor: 0, rad: 0, fan: 0 };
      st.heroes.push(h);
      st.sides.push({ reserve: CFG.reserve.start, iron: 0, rAcc: 0, iAcc: 0, zeroT: 0, tech: { hero: 0, troop: 0, guard: 0 }, tm: {}, morale: 0, own: {}, siegeT: 0,
        squads: [null, null, null], cur: 0, ally: null, allyCd: 0, alerts: [null, null, null] });
      recalc(st, s); h.hp = h.maxhp;
    }
    CFG.map.points.forEach(function (p) { st.points.push({ k: p.k, x: p.x, y: p.y, lane: p.lane === undefined ? -1 : p.lane, prog: 0, owner: -1, left: CFG.point.guards[p.k], lord: 0, lim: 0, gap: 0, hot: [false, false], gT: 0 }); });
    var TW = CFG.tower, tid = 5;
    for (s = 0; s < 2; s++) for (var l = 0; l < LANES; l++) {
      ['inner', 'outer'].forEach(function (tier) {
        var p = tier === 'inner' ? pointAlong(lanePath(0, l), TW.innerAt) : { x: CFG.map.outerX, y: lanePath(0, l)[l === 1 ? 0 : 1][1], nx: 0, ny: 0 }, px = Math.round(p.x + p.nx * TW.off);
        st.towers.push({ id: tid++, kind: 'tower', tier: tier, side: s, lane: l, x: s ? CFG.map.w - px : px, y: Math.round(p.y + p.ny * TW.off),
          r: TW.r, hp: TW.hp, maxhp: TW.hp, cd: 0, shotT: -99, sx: 0, sy: 0, tgId: 0, hn: 0 });
      });
    }
    // 主堡前左右各一座塔（lane -1，不屬於任何一路），放在陣列最後
    for (s = 0; s < 2; s++) [-1, 1].forEach(function (d) {
      st.towers.push({ id: tid++, kind: 'tower', tier: 'base', side: s, lane: -1, x: s ? CFG.map.w - TW.baseX : TW.baseX, y: CFG.map.base[s][1] + d * TW.baseDy,
        r: TW.r, hp: TW.hp, maxhp: TW.hp, cd: 0, shotT: -99, sx: 0, sy: 0, tgId: 0, hn: 0 });
    });
    for (s = 0; s < 2; s++) { st.sides[s].squads[0] = newSquad(o.squads[s]); fillSquad(st, s, 0, CFG.squad.size); }
    st.points.forEach(function (m, mi) {
      spawnNeutral(st, mi);
    });
    CFG.patrol.routes.forEach(function (r, i) {
      st.patrols.push({ x: r[0][0], y: r[0][1], wp: 1, left: CFG.patrol.n });
      for (var k = 0; k < CFG.patrol.n; k++) { var u = spawnUnit(st, NEU, 'patrol', r[0][0] + (r[0][0] > CFG.map.w / 2 ? -1 : 1) * (k % 2) * 30, r[0][1] + (k >> 1) * 30, -1); u.pi = i; u.slot = k; }
    });
    // 每方記住敵塔、敵本營、據點「最後看到」的樣子
    st.seen = [0, 1].map(function () {
      return { bases: st.bases.map(function (b) { return b.hp; }), towers: st.towers.map(function (t) { return t.hp; }), points: st.points.map(function (m) { return { prog: 0, owner: -1, left: m.left, lord: m.lord }; }) };
    });
    owns(st); updateSeen(st);
    return st;
  }
  // 守軍站位：左右鏡像；中線上的據點用左右對稱的角度
  function campPos(m, k) {
    var n = CFG.point.guards[m.k], a = Math.PI / 2 + (k + 0.5) * Math.PI * 2 / n, R = CFG.point.ring; if (k >= n) return [m.x, m.y]; if (m.x > CFG.map.w / 2) a = Math.PI - a;   // 守將站中央
    return [m.x + dcos(a) * R, m.y + dsin(a) * R];
  }
  function weakOf(side, k) { return side === NEU ? CFG.point.weak[k] : undefined; }

  function spawnCamp(st, side, mi, k) {
    var m = st.points[mi], q = campPos(m, k), n = CFG.point.guards[m.k], u = spawnUnit(st, side, Math.min(k, n - 1 - k) % 3 === 1 ? 'campbow' : 'camp', q[0], q[1], -1);
    u.mi = mi; u.slot = k; if (m.k === 'fort') u.hp = u.maxhp = u.hp * CFG.point.fortMult; if (weakOf(u.side, m.k)) u.hp = u.maxhp = u.hp * weakOf(u.side, m.k).hp; return u;
  }

  function spawnNeutral(st, mi) {
    var m = st.points[mi], n = CFG.point.guards[m.k], u; for (var k = 0; k < n; k++) spawnCamp(st, NEU, mi, k);
    m.lord = CFG.point.timed[m.k] ? 1 : 0; m.left = n + m.lord;
    if (m.lord) { u = spawnUnit(st, NEU, 'camplord', m.x, m.y, -1); u.mi = mi; u.slot = n; }
  }

  function stepTimed(st) {
    st.points.forEach(function (p, i) {
      if (p.gap > 0) {
        if (--p.gap > 0) return;
        spawnNeutral(st, i); st.seen.forEach(function (M) { M.points[i].left = p.left; M.points[i].lord = p.lord; }); return;
      }
      if (p.mv) { p.mv = 0; return; }
      if (!p.lim || --p.lim > 0) return;
      p.owner = -1; p.prog = 0; p.stole = -1; p.left = 0; p.lord = 0; p.gap = Math.max(1, sec(CFG.point.gap));
      st.units = st.units.filter(function (u) { return !(isCamp(u) && u.mi === i); });
      st.units.forEach(function (u) {
        if (u.gar !== i || !u.gd) return;
        var used = {}, k = 0; st.units.forEach(function (o) { if (o.gd && o.side === u.side && o.q === u.q && o.gar < 0) used[o.slot] = 1; }); while (used[k]) k++;
        u.gar = -1; u.slot = k; u.tg = 0;
      });
      st.seen.forEach(function (M) { var a = M.points[i]; a.owner = -1; a.prog = 0; a.left = 0; a.lord = 0; });
    });
  }

  function capCamp(st, mi) {
    var p = st.points[mi], n = Math.ceil(CFG.point.guards[p.k] * CFG.point.capGuards), used = {}, c = 0, k;
    st.units.forEach(function (u) { if (u.mi === mi && isCamp(u) && u.hp > 0) { used[u.slot] = 1; c++; } });
    for (k = 0; c < n; k++) if (!used[k]) { spawnCamp(st, p.owner, mi, k); c++; }
    p.left = c;
  }
  // 佔領方的守軍長回來：gT 是下一名還要幾拍；敵人在 hot 內就停住不倒數
  function regrow(st) {
    st.points.forEach(function (p, i) {
      if (p.owner < 0 || p.hot[1 - p.owner]) return;
      if (p.left >= CFG.point.guards[p.k]) { p.gT = sec(CFG.point.regrowEvery); return; }
      if (--p.gT > 0) return;
      var used = {}, k = 0; st.units.forEach(function (u) { if (u.mi === i && isCamp(u) && u.hp > 0) used[u.slot] = 1; }); while (used[k]) k++;
      spawnCamp(st, p.owner, i, k); p.left++; p.gT = sec(CFG.point.regrowEvery);
    });
  }
  function newSquad(k) { return { k: k, cd: 0, act: 0, fx: -99, fxX: 0, fxY: 0, fxA: 0 }; }
  // 各方佔著哪些據點（每步重算：被佔走效果馬上停）
  function owns(st) {
    for (var s = 0; s < 2; s++) { var c = { mine: 0, barr: 0, siege: 0, stable: 0, pass: 0, fort: 0 }; for (var i = 0; i < st.points.length; i++) if (st.points[i].owner === s) c[st.points[i].k]++; st.sides[s].own = c; }
  }
  // ---- 收支：全部走這兩個，順便記帳 ----
  function addReserve(st, s, v, why) { var sd = st.sides[s], a = Math.min(v, CFG.reserve.max - sd.reserve); if (v > 0 && a <= 0) return; sd.reserve += a; st.log.push([st.tick, s, '兵', why, a]); }
  function addIron(st, s, v, why) { st.sides[s].iron += v; st.log.push([st.tick, s, '鐵', why, v]); }

  // ---- 兵的格子索引：找「附近的兵」時不用掃全部。只是加速，不進 st、不影響結果 ----
  var GC = 150, GW = Math.ceil(CFG.map.w / GC) + 1, GH = Math.ceil(CFG.map.h / GC) + 1;
  function makeGrid(units, side) {   // side 有給就只收那一方
    var g = new Array(GW * GH);
    for (var i = 0; i < units.length; i++) {
      var u = units[i]; if (side !== undefined && u.side !== side) continue;
      var k = ((u.x / GC) | 0) * GH + ((u.y / GC) | 0);
      if (g[k]) g[k].push(u); else g[k] = [u];
    }
    return g;
  }

  // ---- 視野（純函式；只看 st） ----  grid：可選，makeGrid(st.units, side)，給了比較快、結果一樣
  function seesPoint(st, side, x, y, grid) {
    var V = CFG.vision, i, o, r2, L;
    o = st.heroes[side]; if (!o.dead && d2(o.x, o.y, x, y) <= V.hero * V.hero) return true;
    o = st.bases[side]; if (d2(o.x, o.y, x, y) <= V.base * V.base) return true;
    L = st.towers; r2 = V.tower * V.tower;
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.side === side && o.hp > 0 && d2(o.x, o.y, x, y) <= r2) return true; }
    r2 = V.point * V.point;
    L = st.points; for (i = 0; i < L.length; i++) { o = L[i]; if (o.owner === side && d2(o.x, o.y, x, y) <= (o.k === 'pass' ? V.pass * V.pass : r2)) return true; }
    var AL = st.sides[side].ally; if (AL && AL.id && AL.kind === 'scout') { o = byId(st, AL.id); if (o && d2(o.x, o.y, x, y) <= V.scout * V.scout) return true; }
    r2 = V.unit * V.unit;
    if (grid) {
      var x0 = Math.max(0, ((x - V.unit) / GC) | 0), x1 = Math.min(GW - 1, ((x + V.unit) / GC) | 0), y0 = Math.max(0, ((y - V.unit) / GC) | 0), y1 = Math.min(GH - 1, ((y + V.unit) / GC) | 0);
      for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) {
        L = grid[gx * GH + gy]; if (!L) continue;
        for (i = 0; i < L.length; i++) { o = L[i]; if (o.hp > 0 && d2(o.x, o.y, x, y) <= r2) return true; }
      }
      return false;
    }
    L = st.units;
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.side === side && o.hp > 0 && d2(o.x, o.y, x, y) <= r2) return true; }
    return false;
  }
  // side 這一方現在看不看得到 ent。自己人永遠看得到；陣亡的武將看不到
  function visible(st, side, ent, grid) {
    if (ent.kind === 'hero' && ent.dead) return ent.side === side;
    if (ent.side === side || side === NEU) return true;
    return seesPoint(st, side, ent.x, ent.y, grid);
  }
  // 所有視野圓（畫面罩暗用，和 seesPoint 同一份資料）
  function sightCircles(st, side) {
    var V = CFG.vision, out = [], h = st.heroes[side];
    if (!h.dead) out.push([h.x, h.y, V.hero]);
    out.push([st.bases[side].x, st.bases[side].y, V.base]);
    st.towers.forEach(function (t) { if (t.side === side && t.hp > 0) out.push([t.x, t.y, V.tower]); });
    st.points.forEach(function (p) { if (p.owner === side) out.push([p.x, p.y, p.k === 'pass' ? V.pass : V.point]); });
    st.units.forEach(function (u) { if (u.side === side && u.hp > 0) out.push([u.x, u.y, u.kind === 'ascout' ? V.scout : V.unit]); });
    return out;
  }
  function updateSeen(st) {
    for (var s = 0; s < 2; s++) {
      var M = st.seen[s], i, o, e = 1 - s, G = makeGrid(st.units, s);
      if (M.bases[e] !== st.bases[e].hp && seesPoint(st, s, st.bases[e].x, st.bases[e].y, G)) M.bases[e] = st.bases[e].hp;
      M.bases[s] = st.bases[s].hp;
      for (i = 0; i < st.towers.length; i++) { o = st.towers[i]; if (M.towers[i] !== o.hp && (o.side === s || seesPoint(st, s, o.x, o.y, G))) M.towers[i] = o.hp; }
      for (i = 0; i < st.points.length; i++) { o = st.points[i]; var a = M.points[i]; if ((a.prog !== o.prog || a.owner !== o.owner || a.left !== o.left || a.lord !== o.lord) && seesPoint(st, s, o.x, o.y, G)) { a.prog = o.prog; a.owner = o.owner; a.left = o.left; a.lord = o.lord; }
        else if (CFG.point.timed[o.k] && a.owner !== o.owner) { a.owner = o.owner; a.prog = o.owner < 0 ? 0 : o.owner ? -100 : 100; a.lord = 0; a.left = Math.min(a.left, CFG.point.guards[o.k]); } }   // 限時據點的佔領方雙方都知道；守軍人數照舊要看得到
    }
  }
  // side 這一方知道的全部東西。形狀和 st 一樣，看不到的敵將是 null、看不到的兵不在 units 裡、
  // 敵塔／敵本營／據點位置一直在，看不到時數值是最後看到的（vis: false）。敵方的後備兵、精鐵、科技、編隊不給。
  function view(st, side) {
    var e = 1 - side, M = st.seen[side], G = makeGrid(st.units, side), v = { side: side, tick: st.tick, over: st.over, winner: st.winner, waves: st.waves, waveT: st.waveT };
    v.sides = [null, null]; v.sides[side] = st.sides[side];
    v.heroes = [null, null]; v.heroes[side] = st.heroes[side];
    var h = st.heroes[e];
    if (visible(st, side, h, G)) v.heroes[e] = { id: h.id, kind: 'hero', hk: h.hk, side: e, x: h.x, y: h.y, r: h.r, hp: h.hp, maxhp: h.maxhp, lv: h.lv, face: h.face, dead: false };
    v.units = st.units.filter(function (u) { return u.side === side || visible(st, side, u, G); });
    function stat(o, hp) {
      var vis = visible(st, side, o, G), c = { id: o.id, kind: o.kind, side: o.side, x: o.x, y: o.y, r: o.r, maxhp: o.maxhp, hp: vis ? o.hp : hp, vis: vis };
      if (o.kind === 'tower') { c.tier = o.tier; c.lane = o.lane; }
      return c;
    }
    v.bases = st.bases.map(function (b, i) { return b.side === side ? b : stat(b, M.bases[i]); });
    v.towers = st.towers.map(function (t, i) { return t.side === side ? t : stat(t, M.towers[i]); });
    v.points = st.points.map(function (p, i) { var vis = seesPoint(st, side, p.x, p.y, G), o = vis ? p : M.points[i]; return { k: p.k, lane: p.lane, x: p.x, y: p.y, prog: o.prog, owner: o.owner, left: o.left, lord: o.lord, lim: p.lim, gap: p.gap, vis: vis }; });   // lim、gap 雙方都知道
    // 象王：進度雙方都看得到；血和出征時的位置要看得到牠本人（在 units 裡）才知道
    var E = st.ele;
    v.ele = { ph: E.ph, t: E.t, n: E.n, pit: E.pit, id: E.id, x: E.x, y: E.y, prog: [E.prog[0], E.prog[1]], hs: E.hs, open: E.open.slice(), lane: E.lane, tw: E.tw, at: E.at, ch: E.ch, rams: E.rams };
    return v;
  }

  function pointAlong(path, f) {
    var tot = 0, i, segs = [];
    for (i = 1; i < path.length; i++) { var L = Math.sqrt(d2(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1])); segs.push(L); tot += L; }
    var want = tot * f;
    for (i = 0; i < segs.length; i++) {
      if (want <= segs[i] || i === segs.length - 1) {
        var a = path[i], b = path[i + 1], t = Math.min(1, want / segs[i]), dx = (b[0] - a[0]) / segs[i], dy = (b[1] - a[1]) / segs[i];
        return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, nx: -dy, ny: dx };
      }
      want -= segs[i];
    }
  }
  function towerOpen(st, t) {
    if (t.hp <= 0) return false;
    if (t.tier === 'outer') return true;
    if (t.tier === 'base') return baseOpen(st, t.side);   // 主堡塔和主堡一樣，任一內塔倒了才打得到
    for (var i = 0; i < st.towers.length; i++) { var o = st.towers[i]; if (o.side === t.side && o.lane === t.lane && o.tier === 'outer') return o.hp <= 0; }
    return true;
  }
  function baseOpen(st, side) {
    for (var i = 0; i < st.towers.length; i++) { var o = st.towers[i]; if (o.side === side && o.tier === 'inner' && o.hp <= 0) return true; }
    return false;
  }

  // ---- 科技 ----  已研究各級某一項加總
  function techSum(st, s, key) {
    return st.sides[s].tm[key] || 0;
  }
  function techRecalc(sd) {   // 研究後重算加總（每步每個兵都會讀，所以存起來）
    sd.tm = {};
    TKEYS.forEach(function (k) { CFG.tech[k].lv.slice(0, sd.tech[k]).forEach(function (L) { for (var key in L) sd.tm[key] = Math.round(((sd.tm[key] || 0) + L[key]) * 1000) / 1000; }); });
  }
  function techCost(st, s, k) { var n = st.sides[s].tech[k]; return n >= CFG.tech[k].lv.length ? 0 : CFG.techCost[n]; }   // 0＝已滿級
  // 不能做的原因（''＝可以）。畫面的按鈕提示、電腦、apply 用同一份。st 可以是真狀態或 view()
  function why(st, s, a) {
    var h = st.heroes[s], sd = st.sides[s], q, P, n;
    switch (a.t) {
      case 'cast':
        if (a.k !== 'h') return '';
        return h.dead ? '陣亡中' : h.acd > 0 ? '上一下還沒收招' : '';
      case 'muster': {
        if (h.dead) return '陣亡中';
        if (!CFG.squad.skill[a.k]) return '沒有這種親衛';
        if (!(a.q >= 0 && a.q < CFG.squad.max)) return '沒有這一隊';
        if (!canMuster(st, h)) return '要在主堡或己方兵營';
        q = sd.squads[a.q]; n = squadCount(st, s, a.q);
        if (q && q.k !== a.k && n > 0) return sd.reserve < CFG.squad.size * CFG.squad.swapPerMan ? '後備兵不夠 ' + CFG.squad.size * CFG.squad.swapPerMan + ' 名' : '';
        if (n >= CFG.squad.size) return '這隊滿了';
        return sd.reserve < 1 ? '沒有後備兵' : '';
      }
      case 'squadSkill':
        if (h.dead) return '陣亡中';
        q = sd.squads[sd.cur]; if (!q || !squadCount(st, s, sd.cur)) return '這隊沒有人';
        return q.cd > 0 ? '冷卻 ' + Math.ceil(q.cd / TPS) + ' 秒' : '';
      case 'garrison':
        if (h.dead) return '陣亡中';
        P = ringOf(st, h); if (P < 0) return '要站在己方據點圈內';
        return squadCount(st, s, sd.cur) < CFG.squad.garrison ? '這隊不到 ' + CFG.squad.garrison + ' 名' : '';
      case 'reinforce':
        if (!(a.lane >= 0 && a.lane < LANES)) return '沒有這一路';
        return sd.reserve < CFG.reinforce.cost ? '後備兵不夠 ' + CFG.reinforce.cost + ' 名' : '';
      case 'ally':
        if (!CFG.ally.dur[a.kind]) return '沒有這種援將';
        if (!(a.lane >= 0 && a.lane < LANES)) return '沒有這一路';
        if (sd.ally) return '已有一名援將';
        if (sd.allyCd > 0) return '冷卻 ' + Math.ceil(sd.allyCd / TPS) + ' 秒';
        if (sd.iron < CFG.ally.iron) return '精鐵不夠 ' + CFG.ally.iron;
        return sd.reserve < CFG.ally.reserve ? '後備兵不夠 ' + CFG.ally.reserve + ' 名' : '';
      case 'herald':   // 選象王走哪一路；陣亡中也能選
        if (st.ele.ph !== 'hold' || st.ele.hs !== s) return '沒有號角';
        if (!(a.lane >= 0 && a.lane < LANES)) return '沒有這一路';
        return st.ele.open[a.lane] ? '' : '這一路沒有塔了';
      case 'potion':
        if (h.dead) return '陣亡中';
        if (h.hp >= h.maxhp) return '血是滿的';
        return sd.iron < CFG.potion.iron ? '精鐵不夠 ' + CFG.potion.iron : '';
      case 'recall':
        if (h.dead) return '陣亡中';
        if (h.recallT > 0) return '正在回城';
        if (h.rcCd > 0) return '冷卻 ' + Math.ceil(h.rcCd / TPS) + ' 秒';
        if (a.to === 'barracks') return ownBarracks(st, h) < 0 ? '沒有己方兵營' : '';
        if (a.to !== 'base') return '沒有這個地點';
        return inFountain(st, h) ? '已經在主堡' : '';
      case 'research': {
        if (TKEYS.indexOf(a.k) < 0) return '沒有這條科技';
        var c = techCost(st, s, a.k); return !c ? '已滿級' : sd.iron < c ? '精鐵不夠 ' + c : '';
      }
    }
    return '';
  }
  function ownBarracks(st, h) { var b = -1, bd = 1e18; st.points.forEach(function (p, i) { if (p.k === 'barr' && p.owner === h.side) { var d = d2(h.x, h.y, p.x, p.y); if (d < bd) { bd = d; b = i; } } }); return b; }
  function ringOf(st, h) { for (var i = 0; i < st.points.length; i++) { var p = st.points[i]; if (p.owner === h.side && d2(h.x, h.y, p.x, p.y) <= CFG.point.r * CFG.point.r) return i; } return -1; }
  function canMuster(st, h) { if (inFountain(st, h)) return true; var i = ringOf(st, h); return i >= 0 && st.points[i].k === 'barr'; }
  function squadCount(st, s, q) { var n = 0, L = st.units; for (var i = 0; i < L.length; i++) if (L[i].gd && L[i].side === s && L[i].q === q && L[i].gar < 0 && L[i].hp > 0) n++; return n; }
  function guardCount(st, s) { return squadCount(st, s, 0) + squadCount(st, s, 1) + squadCount(st, s, 2); }
  function reserveRate(st, s) { return CFG.reserve.perMin + (st.sides[s].own.barr || 0) * CFG.point.barrReserve; }   // 每分鐘
  function ironRate(st, s) { return CFG.iron.basePerMin + (st.sides[s].own.mine || 0) * CFG.point.mineIron; }          // 每分鐘

  // ---- 英雄數值：等級＋科技重算（研究、升級時呼叫） ----
  function recalc(st, s) {
    var h = st.heroes[s], HC = CFG.heroes[h.hk], X = CFG.xp, lvAdd = h.lv - 1;
    var hp = HC.hp + X.hpPerLv * lvAdd + techSum(st, s, 'hp'), old = h.maxhp || hp;
    h.maxhp = hp; if (h.hp > 0) h.hp = Math.min(hp, h.hp + Math.max(0, hp - old));
    h.atk = (HC.atk.dmg + X.atkPerLv * lvAdd + techSum(st, s, 'atk')) * CFG.hero.dmg;
    h.aspd = 1 + techSum(st, s, 'aspd'); h.spd = HC.speed; h.armor = Math.min(0.6, techSum(st, s, 'armor')); h.rad = HC.atk.radius; h.fan = HC.atk.fan;
  }
  function xpNeed(lv) { return CFG.xp.needBase + CFG.xp.needPerLv * lv; }
  function addXp(st, s, v) {
    var h = st.heroes[s], X = CFG.xp, lv0 = h.lv;
    if (h.lv >= X.maxLv) return;
    h.xp += v;
    while (h.lv < X.maxLv && h.xp >= xpNeed(h.lv)) { h.xp -= xpNeed(h.lv); h.lv++; h.sp++; recalc(st, s); }
    if (h.lv >= X.maxLv) h.xp = 0;
    if (h.lv > lv0) { refreshHp(st, 0); refreshHp(st, 1); }
  }
  function inFountain(st, h) { var b = st.bases[h.side], R = CFG.fountain.r; return !h.dead && d2(h.x, h.y, b.x, b.y) <= R * R; }
  function canLearn(h, k) {
    if (h.sp <= 0 || SKEYS.indexOf(k) < 0) return false;
    var cur = h.sk[k];
    if (cur >= CFG.skillMax[k]) return false;
    if (k === 'r') return h.lv >= CFG.rNeed[cur];
    return cur < Math.ceil(h.lv / 2);
  }

  // gd 親衛；q 第幾隊；gar 留守在哪個據點（-1＝跟著武將）；mi 守軍的據點；pi 巡邏隊；rf 加派兵；fr 新補的多出來的血
  function spawnUnit(st, side, type, x, y, lane) {
    var c = CFG.units[type], u = { id: st.nid++, kind: type, side: side, x: x, y: y, r: c.r, hp: c.hp, maxhp: c.hp, gd: CFG.squad.skill[type] ? 1 : 0, lane: lane, wp: 1, cd: 0, tg: 0, slot: 0, bT: 0, bM: 1,
      q: -1, gar: -1, mi: -1, pi: -1, rf: 0, ex: 0, fr: 0, kbT: 0, kbx: 0, kby: 0, kbI: -99, stunT: 0, airT: 0, slT: 0, slM: 1, chT: 0, chx: 0, chy: 0 };
    if (side !== NEU && !isCamp(u) && type !== 'ele') { u.hp = u.maxhp = c.hp * unitHpMult(st, u); st.stats.spawned[side]++; }
    st.units.push(u);
    return u;
  }

  var GROW = { inf: 1, arc: 1, heavy: 1, bolt: 1, shield: 1, spear: 1, xbow: 1, sapper: 1 };
  function troopLv(st, s) { return Math.max(st.heroes[s].lv, st.heroes[1 - s].lv - CFG.xp.troopGap); }
  function troopMult(st, s) { return 1 + CFG.xp.troopPerLv * (troopLv(st, s) - 1); }
  function growMult(st, u) { return GROW[u.kind] && u.side !== NEU ? troopMult(st, u.side) : 1; }
  function refreshHp(st, s) {   // 研究或升級後，場上的兵血上限跟著變，多出來的補上
    st.units.forEach(function (u) { if (u.side !== s || u.hp <= 0 || isAlly(u) || isCamp(u) || u.kind === 'ele') return; var m = CFG.units[u.kind].hp * unitHpMult(st, u); u.hp += Math.max(0, m - u.maxhp); u.maxhp = m; });
  }
  function unitHpMult(st, u) { return growMult(st, u) * (1 + techSum(st, u.side, 'tHp') + (u.gd ? techSum(st, u.side, 'gHp') : 0)) * (1 + u.fr); }
  function fillSquad(st, s, q, n) {   // 補 n 名到第 q 隊，站在武將旁
    var h = st.heroes[s], sq = st.sides[s].squads[q], used = {}, fr = techSum(st, s, 'fresh');
    st.units.forEach(function (u) { if (u.gd && u.side === s && u.q === q && u.gar < 0 && u.hp > 0) used[u.slot] = 1; });
    for (var i = 0; i < CFG.squad.size && n > 0; i++) if (!used[i]) {
      var p = squadSpot(h, q, i), u = spawnUnit(st, s, sq.k, p[0], p[1], -1); u.q = q; u.slot = i; u.fr = fr; u.hp = u.maxhp = CFG.units[sq.k].hp * unitHpMult(st, u); n--;
    }
  }
  function squadSpot(h, q, slot) { var a = slot * Math.PI * 2 / CFG.squad.size + q * 0.4, R = CFG.squad.rings[q]; return [h.x + (h.side ? -1 : 1) * dcos(a) * R, h.y + dsin(a) * R]; }

  function moraleMult(st, s) { return s === NEU ? 1 : 1 + CFG.morale.effect * st.sides[s].morale; }
  function addMorale(st, s, v) { var M = CFG.morale.max, sd = st.sides[s]; sd.morale = Math.max(-M, Math.min(M, sd.morale + v)); }
  function fortMult(st, s) { return s !== NEU && st.sides[s].own.fort ? 1 + CFG.point.fortDmg : 1; }

  // ---- 事件：給畫面做打擊感用。沒人聽就是 null；聽的人不可以改 st ----
  var EV = null;
  function onEvent(f) { EV = f; }

  // ---- 傷害 ----  how：hero／guard／lane／reinf／ally／siege／tower／base／camp（記傷害來源用）；by：打的人
  function damage(st, t, amt, src, how, by) {
    if (t.hp <= 0 || (t.kind === 'hero' && t.dead)) return;
    if (t.kind === 'hero') { amt *= 1 - t.armor; t.recallT = 0; if (how === 'hero') st.heroes[src].aggT = st.tick; }
    if (how === 'hero' && (t.gd || t.rf)) { amt = Math.min(amt, t.maxhp * CFG.hero.troopCap); if (Math.abs(t.hp - amt) < 1e-6) amt = t.hp; }
    if (t.kind === 'ele') { if (how === 'hero') amt *= CFG.elephant.heroCut; if (t.side !== NEU && escorted(st, t)) amt *= CFG.elephant.menCut; }
    if (t.kind === 'camplord' && how === 'hero') amt *= CFG.point.lordCut;
    if (t.kind === 'base') amt *= Math.max(CFG.base.siegeMin, st.tick / TPS / 60 / CFG.base.siegeFullMin);
    var eff = Math.min(amt, t.hp);
    if (how === 'tower') st.stats.towerDmg[src] += eff; else if (how === 'base') st.stats.baseDmg[src] += eff;
    if (src !== NEU && t.kind !== 'hero' && t.kind !== 'base') { var D = st.stats.dealt[src]; D[how] = (D[how] || 0) + eff; }
    t.hp -= amt;
    if (EV) EV({ t: 'hit', to: t.id, kind: t.kind, side: t.side, x: t.x, y: t.y, by: by ? by.id : 0, bx: by ? by.x : t.x, by2: by ? by.y : t.y, how: how, amt: eff, dead: t.hp <= 0, tick: st.tick, sk: how === 'hero' && TAG ? TAG.k || '' : '', hv: how === 'hero' && TAG && TAG.hv ? 1 : 0, nx: how === 'hero' && TAG && TAG.nx ? 1 : 0, f: how === 'hero' && TAG && TAG.f >= 0 ? TAG.f : -1, sg: how === 'hero' && TAG && TAG.sg || 0 });
    if (t.hp > 0) return;
    t.hp = 0;
    if (t.kind === 'ele') eleDead(st, t);
    if (isCamp(t)) { st.points[t.mi].left--; if (t.kind === 'camplord') st.points[t.mi].lord = 0; } else if (t.kind === 'patrol') st.patrols[t.pi].left--;
    var X = CFG.xp;
    if (t.kind === 'tower') {
      st.stats.towersLost[t.side]++;
      addReserve(st, t.side, CFG.reserve.towerLost, '失塔'); addXp(st, src, X.tower);
      addMorale(st, src, CFG.morale.tower); addMorale(st, t.side, -CFG.morale.towerLost);
    } else if (t.kind === 'base') {
      st.over = true; st.winner = 1 - t.side; st.endReason = 'base';
    } else if (t.kind === 'hero') {
      t.dead = true; t.respawnT = sec(CFG.hero.respawnBase + CFG.hero.respawnPerLv * t.lv); t.mvx = t.mvy = 0; t.recallT = 0;
      st.stats.heroDeaths[t.side]++; addMorale(st, t.side, -CFG.morale.heroKilled);
      if (src === NEU) return;
      st.stats.heroKills[src]++; addXp(st, src, X.heroBase + X.heroPerLv * t.lv); addMorale(st, src, CFG.morale.heroKill);
    } else {
      if (t.gd) st.stats.guardLost[t.side]++;
      if (isAlly(t)) { st.sides[t.side].ally = null; if (src !== NEU) addIron(st, src, CFG.iron.allyKill, '打倒援將'); }
      if (src === NEU) return;
      st.stats.kills[src]++;
      var eh = st.heroes[src];
      if (!eh.dead && d2(eh.x, eh.y, t.x, t.y) <= X.unitRange * X.unitRange) addXp(st, src, t.side === NEU || isCamp(t) ? X.camp : X.unit);
      if (how === 'hero') addMorale(st, src, CFG.morale.heroCut);
    }
  }
  function isCamp(u) { return u.kind === 'camp' || u.kind === 'campbow' || u.kind === 'camplord'; }
  function isAlly(u) { return u.kind === 'aguard' || u.kind === 'avan' || u.kind === 'ascout'; }
  // 中立和兵線：據點守軍和兩邊的兵線都互打；巡邏隊不理兵線
  var SEEK = null, NOELE = false;   // NOELE：電腦路過時不把坑裡的象王當目標
 
  function ignores(st, a, b) {
    // 坑裡的象王只和親衛（和武將）打；出征的象王和中立的互不理會
    if (a.kind === 'ele' || b.kind === 'ele') { var E = a.kind === 'ele' ? a : b, O = E === a ? b : a; return E.side === NEU ? !O.gd : O.side === NEU; }
    if ((isCamp(a) && b.kind === 'patrol') || (isCamp(b) && a.kind === 'patrol')) return true;   // 有主的守軍和巡邏隊互不相打
    var n = a.side === NEU ? a : b.side === NEU ? b : null; if (!n) return false;
    var o = n === a ? b : a; if (!(o.lane >= 0)) return false;
    return n.kind === 'patrol';
  }

  var NONE = [];
  // st 可以是真狀態或 view()。see：找的人自己的視野半徑，超出才問 visible；view 裡本來就只有看得到的，see 給 0
  // unitsOnly：只找兵和武將（中立守軍不打建築）
  function nearestEnemy(st, side, x, y, maxd, see, fx, fy, fmax, unitsOnly) {
    var see2 = see ? see * see : Infinity, best = null, bd = maxd * maxd, fm2 = fmax ? fmax * fmax : 0, i, u, dd;
    var g = st._grid, L, gx, gy, x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    if (g) {   // step 裡：只看附近格子（格子是這一步開始時建的，多留 30 給這一步的移動）
      var m = maxd + 30;
      x0 = Math.max(0, ((x - m) / GC) | 0); x1 = Math.min(GW - 1, ((x + m) / GC) | 0); y0 = Math.max(0, ((y - m) / GC) | 0); y1 = Math.min(GH - 1, ((y + m) / GC) | 0);
    }
    for (gx = x0; gx <= x1; gx++) for (gy = y0; gy <= y1; gy++) for (L = g ? g[gx * GH + gy] || NONE : st.units, i = 0; i < L.length; i++) {
      u = L[i]; if (u.side === side || u.hp <= 0 || (SEEK && ignores(st, SEEK, u)) || (NOELE && u.kind === 'ele' && u.side === NEU)) continue;
      dd = d2(x, y, u.x, u.y); if (dd >= bd) continue;
      if (fm2 && d2(fx, fy, u.x, u.y) > fm2) continue;
      if (dd > see2 && !visible(st, side, u)) continue;
      bd = dd; best = u;
    }
    for (i = 0; i < 2; i++) {
      var h = st.heroes[i]; if (i === side || !h || h.dead) continue;
      dd = d2(x, y, h.x, h.y); if (dd < bd && (!fm2 || d2(fx, fy, h.x, h.y) <= fm2) && (dd <= see2 || visible(st, side, h))) { bd = dd; best = h; }
    }
    if (unitsOnly) return best;
    var T = st.towers;
    for (i = 0; i < T.length; i++) {
      u = T[i]; if (u.side === side || !towerOpen(st, u)) continue;
      var dt = Math.sqrt(d2(x, y, u.x, u.y)) - u.r; if (dt < 0) dt = 0;
      if (dt * dt >= bd) continue;
      if (fm2 && d2(fx, fy, u.x, u.y) > fm2 + 2 * fmax * u.r + u.r * u.r) continue;
      if (dt * dt > see2 && !visible(st, side, u)) continue;
      bd = dt * dt; best = u;
    }
    var b = st.bases[1 - side];
    if (!baseOpen(st, 1 - side)) return best;
    var db = Math.sqrt(d2(x, y, b.x, b.y)) - b.r; if (db < 0) db = 0;
    if (db * db < bd && (!fm2 || d2(fx, fy, b.x, b.y) <= fm2 + 2 * fmax * b.r + b.r * b.r) && (db * db <= see2 || visible(st, side, b))) { best = b; }
    return best;
  }
  function byId(st, id) {
    if (id <= 2) return baseOpen(st, id - 1) ? st.bases[id - 1] : null;
    if (id <= 4) { var h = st.heroes[id - 3]; return h.dead ? null : h; }
    if (id < 30) { var t = st.towers[id - 5]; return t && towerOpen(st, t) ? t : null; }
    var L = st.units, a = 0, b = L.length - 1;   // units 永遠照 id 由小到大
    while (a <= b) { var m = (a + b) >> 1, k = L[m].id; if (k === id) return L[m].hp > 0 ? L[m] : null; if (k < id) a = m + 1; else b = m - 1; }
    return null;
  }
  function moveToward(u, tx, ty, speed) {
    var dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy), step = speed * DT;
    if (d <= step) { u.x = tx; u.y = ty; return true; }
    u.x += dx / d * step; u.y += dy / d * step; return false;
  }
  // 兵的攻擊／移速倍率：士氣 × 科技 × 號令 × 據點（馬場、要塞）
  function unitMult(st, u, what) {
    if (what === 'dmg' && isCamp(u) && weakOf(u.side, st.points[u.mi].k)) return weakOf(u.side, st.points[u.mi].k).dmg;
    if (u.side === NEU || isCamp(u)) return isCamp(u) && what === 'dmg' && st.points[u.mi].k === 'fort' ? CFG.point.fortMult : 1;
    var m = moraleMult(st, u.side) * (u.bT > 0 ? u.bM : 1);
    if (what === 'spd' && u.rf && (u.side ? CFG.map.w - u.x : u.x) < CFG.map.outerX - 100) m *= CFG.reinforce.march;   // 加派兵在自家外塔後面急行軍
    if (what === 'spd') return m * (1 + techSum(st, u.side, 'tSpd')) * stableMult(st, u.side);
    if (what === 'cd') return m;
    m *= fortMult(st, u.side); if (isAlly(u)) return m;
    return m * growMult(st, u) * (1 + techSum(st, u.side, 'tDmg') + (u.gd ? techSum(st, u.side, 'gDmg') : 0));
  }
  function stableMult(st, s) { return st.sides[s].own.stable ? 1 + CFG.point.stableSpd : 1; }
  function howOf(u) { return u.side === NEU || isCamp(u) ? 'camp' : u.gd ? 'guard' : isAlly(u) ? 'ally' : u.kind === 'siege' ? 'siege' : u.rf ? 'reinf' : 'lane'; }
  function engage(st, u, c, t) {
    var dist = Math.sqrt(d2(u.x, u.y, t.x, t.y)) - t.r - u.r, sm = unitMult(st, u, 'spd'), bd = t.kind === 'tower' || t.kind === 'base';
    u.fx = t.x; u.fy = t.y;
    if (dist > c.range) { moveToward(u, t.x, t.y, c.speed * sm); return; }
    if (u.cd > 0) return;
    var m = unitMult(st, u, 'dmg');
    u.cd = sec((isAlly(u) ? CFG.heroes[st.heroes[u.side].hk].atk.cd : c.cd) / unitMult(st, u, 'cd')); u.atkT = 3;
    if (isAlly(u)) {   // 援將和武將一樣一次掃一片
      if (bd) { damage(st, t, u.dm * m * CFG.hero.towerMult, u.side, 'ally', u); return; }
      var L = st.units, ax = u.x + (t.x - u.x) * 0.5, ay = u.y + (t.y - u.y) * 0.5;
      for (var i = 0; i < L.length; i++) if (L[i].side !== u.side && L[i].hp > 0 && d2(L[i].x, L[i].y, ax, ay) <= 70 * 70 && !ignores(st, u, L[i])) damage(st, L[i], u.dm * m, u.side, 'ally', u);
      if (t.kind === 'hero') damage(st, t, u.dm * m, u.side, 'ally', u);
      return;
    }
    if (bd) { m *= c.bMult || 1; if (u.kind === 'sapper' && u.gar < 0 && st.sides[u.side].squads[u.q].act > 0) m *= CFG.squad.skill.sapper.mult; }
    damage(st, t, c.dmg * m, u.side, howOf(u), u);
  }
  function nearestBuilding(st, side, x, y, maxd) {
    var best = null, bd = maxd; st.towers.concat(st.bases).forEach(function (t) {
      if (t.side === side || (t.kind === 'tower' ? !towerOpen(st, t) : !baseOpen(st, t.side))) return;
      var d = Math.sqrt(d2(x, y, t.x, t.y)) - t.r; if (d < bd && visible(st, side, t)) { bd = d; best = t; }
    }); return best;
  }
  function retarget(st, u, find) {
    if (u.tg === 0 || (st.tick + u.id) % 7 === 0 || !byId(st, u.tg)) { SEEK = u; var t = find(); SEEK = null; u.tg = t ? t.id : 0; }
    return u.tg ? byId(st, u.tg) : null;
  }
  function updateLaneUnit(st, u) {
    var c = CFG.units[u.kind];
    var tg = retarget(st, u, function () { return u.kind === 'siege' ? nearestBuilding(st, u.side, u.x, u.y, c.aggro) : nearestEnemy(st, u.side, u.x, u.y, c.aggro, CFG.vision.unit); });
    if (tg) { engage(st, u, c, tg); return; }
    var path = lanePath(u.side, u.lane), w = path[Math.min(u.wp, path.length - 1)], off = ((u.id % 7) - 3) * 6, tx = w[0], ty = w[1] + off;
    // 己方的塔就在路上：快撞到時往旁邊繞
    for (var i = 0; i < st.towers.length; i++) { var t = st.towers[i]; if (t.hp > 0 && t.side === u.side && t.lane === u.lane && d2(t.x, t.y, u.x, u.y) < 90 * 90 && (t.x - u.x) * (u.side ? -1 : 1) > 0) { tx = t.x; ty = t.y + (u.id % 2 ? 1 : -1) * 55; break; } }
    if (moveToward(u, tx, ty, c.speed * unitMult(st, u, 'spd')) && tx === w[0] && u.wp < path.length - 1) u.wp++;
  }
  function updateGuard(st, u) {
    var c = CFG.units[u.kind], Q = CFG.squad, h = st.heroes[u.side], b = st.bases[u.side], sq = u.gar < 0 ? st.sides[u.side].squads[u.q] : null, ax, ay, R, tg;
    if (u.chT > 0) {   // 槍衛衝陣：直直往前衝，撞到的人被推開
      var K = Q.skill.spear, L = st.units, v = K.dist / K.ticks; u.chT--; u.x += u.chx * v; u.y += u.chy * v;
      for (var i = 0; i < L.length; i++) if (L[i].side !== u.side && L[i].hp > 0 && d2(L[i].x, L[i].y, u.x, u.y) < 38 * 38) knock(st, u, L[i], K);
      var eh = st.heroes[1 - u.side]; if (!eh.dead && d2(eh.x, eh.y, u.x, u.y) < 42 * 42) knock(st, u, eh, K);
      return;
    }
    if (u.gar >= 0) { ax = st.points[u.gar].x; ay = st.points[u.gar].y; R = Q.garLeash; } else { ax = h.dead ? b.x : h.x; ay = h.dead ? b.y : h.y; R = Q.followFight; }
    if (sq && u.kind === 'sapper' && sq.act > 0 && !h.dead && (tg = nearestBuilding(st, u.side, h.x, h.y, Q.skill.sapper.r))) { engage(st, u, c, tg); return; }
    tg = retarget(st, u, function () { return nearestEnemy(st, u.side, u.x, u.y, c.aggro + 100, CFG.vision.unit, ax, ay, R); });
    if (tg && d2(tg.x, tg.y, ax, ay) <= (R + 60 + tg.r) * (R + 60 + tg.r)) { engage(st, u, c, tg); return; }
    u.tg = 0;
    var p = sq ? squadSpot(h.dead ? { x: ax, y: ay, side: u.side } : h, u.q, u.slot) : [ax + (u.slot % 2 ? 45 : -45), ay + (u.slot > 1 ? 45 : -45)];
    moveToward(u, p[0], p[1], c.speed * (1 + techSum(st, u.side, 'tSpd')) * stableMult(st, u.side));
  }
  function knock(st, u, t, K) {
    if (st.tick - t.kbI < 20) return;
    t.kbI = st.tick; if (t.kind !== 'ele') { t.kbF = 0; t.kbT = 6; } t.kbx = u.chx * K.push / 6; t.kby = u.chy * K.push / 6;
    damage(st, t, K.dmg * unitMult(st, u, 'dmg'), u.side, 'guard', u);
  }
  // 守軍（中立或佔領方的）：只打靠近據點的人；沒人來時走回站位、慢慢回血
  function updateCamp(st, u) {
    var c = CFG.units[u.kind], P = CFG.point, m = st.points[u.mi];
    // 弓手優先射站在據點附近的武將
    var tg = retarget(st, u, function () { if (u.kind === 'campbow') { for (var i = 0; i < 2; i++) { var h = st.heroes[(i + u.slot) % 2]; if (h.side !== u.side && !h.dead && d2(h.x, h.y, m.x, m.y) <= P.bowSee * P.bowSee) return h; } } return nearestEnemy(st, u.side, u.x, u.y, c.aggro, 0, m.x, m.y, P.leash + c.range, true); });
    if (tg) { engage(st, u, c, tg); leash(st, u); return; }
    if (!(m.hot[0] && u.side !== 0) && !(m.hot[1] && u.side !== 1) && u.hp < u.maxhp) u.hp = Math.min(u.maxhp, u.hp + u.maxhp * P.regen * DT);
    var q = campPos(m, u.slot); moveToward(u, q[0], q[1], c.speed);
  }
  function updatePatrol(st, u) {
    var c = CFG.units.patrol, p = st.patrols[u.pi];
    var tg = retarget(st, u, function () { return nearestEnemy(st, NEU, u.x, u.y, c.aggro, 0, p.x, p.y, CFG.patrol.leash + c.range, true); });
    if (tg) { engage(st, u, c, tg); leash(st, u); return; }
    moveToward(u, p.x + (u.slot % 2 ? 22 : -22), p.y + (u.slot > 1 ? 22 : -22), c.speed);
  }
  function movePatrols(st) {
    st.patrols.forEach(function (p, i) { if (p.left <= 0) return; var w = CFG.patrol.routes[i][p.wp]; if (moveToward(p, w[0], w[1], CFG.patrol.speed)) p.wp = 1 - p.wp; });
  }
  function leash(st, u) {
    var el = u.kind === 'ele', m = el ? st.ele : isCamp(u) ? st.points[u.mi] : st.patrols[u.pi], L = el ? CFG.elephant.leash : isCamp(u) ? CFG.point.leash : CFG.patrol.leash, dx = u.x - m.x, dy = u.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > L) { u.x = m.x + dx / d * L; u.y = m.y + dy / d * L; }
    if (u.kind === 'patrol') u.x = Math.max(CFG.patrol.xMin, Math.min(CFG.patrol.xMax, u.x));
  }


  function laneTower(st, side, l) { var r = null; for (var i = 0; i < st.towers.length; i++) { var t = st.towers[i]; if (t.side === side && t.lane === l && t.hp > 0 && (!r || t.tier === 'outer')) r = t; } return r; }
  function openLanes(st, side) { var o = []; for (var l = 0; l < LANES; l++) o.push(!!laneTower(st, side, l)); return o; }
  function eleWait(st) {   // 離場：換另一個坑，重新倒數
    var E = st.ele, p; E.ph = 'wait'; E.t = sec(CFG.elephant.every); E.pit = E.n % CFG.elephant.pits.length; p = CFG.elephant.pits[E.pit];
    E.x = p[0]; E.y = p[1]; E.id = 0; E.hs = -1; E.lane = -1; E.tw = 0; E.at = 0; E.ch = 0; E.rams = 0; E.prog = [0, 0];
  }
  function escorted(st, u) {   // 旁邊有沒有 4 名己方士兵（兵線、加派兵、親衛）
    var K = CFG.elephant, n = 0, L = st.units;
    for (var i = 0; i < L.length; i++) { var o = L[i]; if (o.side === u.side && o.hp > 0 && (o.gd || (o.lane >= 0 && !isAlly(o))) && d2(o.x, o.y, u.x, u.y) <= K.menR * K.menR && ++n >= K.menN) return true; }
    return false;
  }
  function eleDead(st, u) {
    var E = st.ele;
    if (u.side === NEU) { E.ph = 'horn'; E.t = sec(CFG.elephant.hornT); E.x = Math.round(u.x); E.y = Math.round(u.y); E.id = 0; E.prog = [0, 0]; return; }
    st.stats.ele.stop[1 - u.side]++; addIron(st, 1 - u.side, CFG.elephant.iron, '擋下象王'); eleWait(st);
  }
  function eleGo(st, lane) {   // 從這次的坑走最短路到那一路，再沿路往對方走
    var E = st.ele, s = E.hs, p = CFG.elephant.pits[E.pit], P = lanePath(s, lane), u = spawnUnit(st, s, 'ele', p[0], p[1], -1), bd = 1e18;
    u.hp = u.maxhp = CFG.elephant.marchHp; u.on = 0;
    for (var i = 1; i < P.length; i++) {
      var ax = P[i - 1][0], ay = P[i - 1][1], bx = P[i][0] - ax, by = P[i][1] - ay, f = Math.max(0, Math.min(1, ((p[0] - ax) * bx + (p[1] - ay) * by) / (bx * bx + by * by))), x = ax + bx * f, y = ay + by * f, d = d2(p[0], p[1], x, y);
      if (d < bd) { bd = d; u.hx = x; u.hy = y; u.wp = i; }
    }
    E.x = p[0]; E.y = p[1]; E.ph = 'march'; E.t = 0; E.lane = lane; E.id = u.id; E.tw = laneTower(st, 1 - s, lane).id; E.at = 0; E.ch = 0; E.rams = 0; st.stats.ele.march[s]++;
  }
  function eleIron(st, s) { st.stats.ele.iron[s]++; addIron(st, s, CFG.elephant.iron, '號角換鐵'); eleWait(st); }
  function stepEle(st) {
    var E = st.ele, K = CFG.elephant, s, l;
    if (E.ph === 'wait') {
      if (--E.t > 0) return;
      if (openLanes(st, 0).concat(openLanes(st, 1)).indexOf(true) < 0) { E.ph = 'off'; return; }
      E.ph = 'pit'; E.t = 0; E.n++; E.idle = 0; E.id = spawnUnit(st, NEU, 'ele', E.x, E.y, -1).id; st.stats.ele.spawn++;
    } else if (E.ph === 'horn') {
      var on = st.heroes.map(function (h) { return !h.dead && d2(h.x, h.y, E.x, E.y) <= K.hornR * K.hornR; });
      if (!(on[0] && on[1])) for (s = 0; s < 2; s++) E.prog[s] = on[s] ? E.prog[s] + 1 : 0;   // 雙方都在圈內：誰都不前進；走開就重算
      for (s = 0; s < 2; s++) if (E.prog[s] >= sec(K.take)) {
        st.stats.ele.horn[s]++; E.open = openLanes(st, 1 - s); E.prog = [0, 0];
        if (E.open.indexOf(true) < 0) { eleIron(st, s); return; }
        E.ph = 'hold'; E.hs = s; E.t = sec(K.hold); return;
      }
      if (--E.t <= 0) { st.stats.ele.lost++; eleWait(st); }
    } else if (E.ph === 'hold') {
      E.open = openLanes(st, 1 - E.hs);
      if (E.open.indexOf(true) < 0) { eleIron(st, E.hs); return; }   // 還沒選，對方路上的塔就全倒了
      if (--E.t > 0) return;
      l = 1; if (!E.open[1]) { l = E.open[0] ? 0 : 2; if (E.open[0] && E.open[2] && laneTower(st, 1 - E.hs, 2).hp < laneTower(st, 1 - E.hs, 0).hp) l = 2; }   // 中路沒塔：走塔血少的那一路
      eleGo(st, l);
    }
  }
  function updateEle(st, u) {
    var E = st.ele, K = CFG.elephant, c = CFG.units.ele, i, o, L = st.units, d;
    if (u.side === NEU) {
      var tg = retarget(st, u, function () { return nearestEnemy(st, NEU, u.x, u.y, c.aggro, 0, E.x, E.y, K.see, true); }), R2 = K.resetR * K.resetR, near = false;
      for (i = 0; i < 2 && !near; i++) { o = st.heroes[i]; near = !o.dead && d2(o.x, o.y, E.x, E.y) <= R2; }
      for (i = 0; i < L.length && !near; i++) { o = L[i]; near = !!o.gd && o.hp > 0 && d2(o.x, o.y, E.x, E.y) <= R2; }
      if (near) E.idle = 0; else if (++E.idle >= sec(K.resetT)) u.hp = u.maxhp;
      if (!tg) { moveToward(u, E.x, E.y, c.speed); return; }
      u.fx = tg.x; u.fy = tg.y; d = Math.sqrt(d2(u.x, u.y, tg.x, tg.y)) - tg.r - u.r;
      if (d > c.range) { moveToward(u, tg.x, tg.y, c.speed); leash(st, u); return; }
      if (u.cd > 0) return;
      u.cd = sec(c.cd); u.atkT = 3; var tx = tg.x, ty = tg.y;
      for (i = 0; i < L.length; i++) { o = L[i]; if (o.gd && o.hp > 0 && d2(o.x, o.y, tx, ty) <= K.stomp * K.stomp) damage(st, o, c.dmg, NEU, 'camp', u); }
      st.heroes.forEach(function (h) { if (!h.dead && d2(h.x, h.y, tx, ty) <= K.stomp * K.stomp) damage(st, h, c.dmg, NEU, 'camp', u); });
      return;
    }
    // 出征：只走路和撞塔，不打人
    var T = laneTower(st, 1 - u.side, E.lane);
    if (!T || E.rams >= K.rams) { u.hp = 0; eleWait(st); return; }   // 撞完、或這一路沒塔了：離場
    if (E.tw !== T.id) { E.tw = T.id; E.at = 0; E.ch = 0; }          // 目標塔先倒了：走去同一路的下一座
    d = Math.sqrt(d2(T.x, T.y, u.x, u.y));
    if (E.at || d - T.r - u.r <= 10) {
      if (!E.at) { E.at = 1; E.ch = sec(K.charge); }
      u.fx = T.x; u.fy = T.y;
      if (--E.ch > 0) return;
      E.rams++; u.atkT = 3; E.ch = sec(K.charge); st.stats.ele.ram[u.side]++;
      damage(st, T, T.maxhp * K.ram, u.side, 'ele', u); return;
    }
    var path = lanePath(u.side, E.lane), w = u.on ? path[Math.min(u.wp, path.length - 1)] : [u.hx, u.hy]; if (u.on && d < 260) w = [T.x, T.y];
    u.fx = w[0]; u.fy = w[1];
    if (moveToward(u, w[0], w[1], c.speed)) { if (!u.on) u.on = 1; else if (u.wp < path.length - 1) u.wp++; }
  }

  // ---- 援將 ----
  function allySpawn(st, s) {
    var A = st.sides[s].ally, h = st.heroes[s], t = null, x, y;
    st.towers.forEach(function (o) { if (o.side === s && o.lane === A.lane && o.hp > 0 && (!t || o.tier === 'outer')) t = o; });
    x = t ? t.x + (s ? -50 : 50) : st.bases[s].x + (s ? -90 : 90); y = t ? t.y : st.bases[s].y;
    var u = spawnUnit(st, s, 'a' + A.kind, x, y, A.kind === 'van' ? A.lane : -1);
    u.hp = u.maxhp = h.maxhp * CFG.ally.mult; u.dm = h.atk * CFG.ally.mult; u.hx = x; u.hy = y; u.hk = h.hk;
    if (A.kind === 'van') { var P = lanePath(s, A.lane); u.wp = P.length - 1; if (P.length > 2) u.wp = t && t.tier === 'outer' ? 2 : 1; }
    if (A.kind === 'scout') u.wp = A.lane === 2 ? 5 : 0;
    A.id = u.id; A.t = sec(CFG.ally.dur[A.kind]);
  }
  var SCY = CFG.map.h - 860, SCOUT = [[1950, 860], [2700, 860], [3400, 860], [3400, SCY], [2700, SCY], [1950, SCY]];
  function updateAlly(st, u) {
    var c = CFG.units[u.kind], tg, p;
    if (u.kind === 'avan') { updateLaneUnit(st, u); return; }
    if (u.kind === 'aguard') {
      tg = retarget(st, u, function () { return nearestEnemy(st, u.side, u.x, u.y, c.aggro, CFG.vision.unit, u.hx, u.hy, c.aggro); });
      if (tg) engage(st, u, c, tg); else moveToward(u, u.hx, u.hy, c.speed); return;
    }
    p = SCOUT[u.wp]; if (moveToward(u, u.side ? CFG.map.w - p[0] : p[0], p[1], c.speed * unitMult(st, u, 'spd'))) u.wp = (u.wp + 1) % SCOUT.length;
  }
  function stepAlly(st, s) {
    var sd = st.sides[s], A = sd.ally; if (sd.allyCd > 0) sd.allyCd--;
    if (!A || --A.t > 0) return;
    if (!A.id) { allySpawn(st, s); return; }
    st.units.forEach(function (u) { if (u.id === A.id) u.hp = 0; }); sd.ally = null;   // 時間到自己離開，不算被打倒
  }

  // ---- 警報：某路看得到的敵兵比我方多 8 名以上。只給哪一路、看得到幾名 ----
  function updateAlerts(st) {
    for (var s = 0; s < 2; s++) {
      var G = makeGrid(st.units, s), own = [0, 0, 0], foe = [0, 0, 0], i, u;
      var lead = [null, null, null], AR = CFG.alert.r * CFG.alert.r;
      for (i = 0; i < st.units.length; i++) { u = st.units[i]; if (u.hp > 0 && u.lane >= 0 && u.side !== s && visible(st, s, u, G)) { foe[u.lane]++; if (!lead[u.lane] || (s ? u.x > lead[u.lane].x : u.x < lead[u.lane].x)) lead[u.lane] = u; } }
      // 己方只算離最前面那名敵兵 AR 以內的，還在後面路上的不算
      for (i = 0; i < st.units.length; i++) { u = st.units[i]; if (u.hp > 0 && u.lane >= 0 && u.side === s && lead[u.lane] && d2(u.x, u.y, lead[u.lane].x, lead[u.lane].y) <= AR) own[u.lane]++; }
      for (i = 0; i < LANES; i++) { var old = st.sides[s].alerts[i]; st.sides[s].alerts[i] = foe[i] - own[i] >= CFG.alert.diff ? { lane: i, n: foe[i], t: old ? old.t : st.tick } : null; }
    }
  }

  // ---- 英雄打擊：test(t) 判斷目標在不在範圍內，一次打所有在範圍內的敵人 ----
  // 附近 300 內有沒有兵線、加派兵、投石車或工兵（其他親衛、援將不算）
  function backed(st, h) { var L = st.units, R2 = CFG.hero.aloneR * CFG.hero.aloneR; for (var i = 0; i < L.length; i++) { var u = L[i]; if (u.side === h.side && u.hp > 0 && ((u.lane >= 0 && !isAlly(u)) || u.kind === 'sapper') && d2(u.x, u.y, h.x, h.y) <= R2) return true; } return false; }

  // 建築、投石車、援將、據點守軍都不吃（守軍的後仰由畫面端照受擊事件播）；敵將只吃半擊退（被推時照樣能走）和半減速
  var TAG = null;
  function push(t, h, tag, kb) {
    var dx = tag.dx, dy = tag.dy, n = CFG.combo.kbTicks; if (dx === undefined) { dx = t.x - h.x; dy = t.y - h.y; }
    var d = Math.sqrt(dx * dx + dy * dy); if (d < 0.01) { dx = h.side ? -1 : 1; dy = 0; d = 1; }
    t.kbT = n; t.kbx = dx / d * kb / n; t.kby = dy / d * kb / n;
  }
  function slowDown(t, ticks, m) { if (t.slT <= 0 || m < t.slM) t.slM = m; t.slT = Math.max(t.slT, ticks); }
  function react(h, t, tag) {
    var CB = CFG.combo;
    if (t.kind === 'hero') { if (tag.kb) { push(t, h, tag, tag.kb * CB.heroKb); t.kbF = 1; } if (tag.slow) slowDown(t, sec(tag.slowT), 1 - tag.slow * CB.heroSlow); return; }
    if (t.hp <= 0 || t.kind === 'siege' || t.kind === 'ele' || isAlly(t) || isCamp(t)) return;
    if (tag.kb) push(t, h, tag, tag.kb);
    t.stunT = Math.max(t.stunT, sec(CB.lightStun));
    if (tag.launch) t.airT = Math.max(t.airT, sec(tag.launch));
    if (tag.stun) t.stunT = Math.max(t.stunT, sec(tag.stun));
    if (tag.slow) slowDown(t, sec(tag.slowT), 1 - tag.slow);
  }
  // 只有反應、沒有傷害（戰吼、治療、突進路上）
  function reactAll(st, h, test, tag) {
    st.units.forEach(function (u) { if (u.side !== h.side && u.hp > 0 && test(u)) { react(h, u, tag);
      if (EV && isCamp(u)) EV({ t: 'touch', to: u.id, kind: u.kind, side: u.side, x: u.x, y: u.y, by: h.id, bx: h.x, by2: h.y, how: 'hero', amt: 0, dead: false, tick: st.tick, sk: tag.k || 'w', hv: 0, nx: 1 }); } });   // 沒傷害的招碰到守軍：只通知畫面，不改局面
    var eh = st.heroes[1 - h.side]; if (!eh.dead && test(eh)) react(h, eh, tag);
  }
  function hitTest(st, h, test, dmg, tag) {
    TAG = tag || null; var n = hitAll(st, h, test, dmg, tag && !tag.quiet ? tag : null); TAG = null; return n;
  }
  function nearCut(st, h, test, n) {   // 收尾刀：範圍內離武將最近的 n 名兵吃全額，回傳全額名單（敵將一定全額，不佔名額）
    var A = st.units.filter(function (u) { return u.side !== h.side && u.hp > 0 && test(u); });
    return A.map(function (t, i) { return { t: t, i: i, d: (t.x - h.x) * (t.x - h.x) + (t.y - h.y) * (t.y - h.y) }; }).sort(function (a, b) { return a.d - b.d || a.i - b.i; }).slice(0, n).map(function (o) { return o.t; });
  }
  function hitAll(st, h, test, dmg, tag) {
    var n = 0, L = st.units, i, full = dmg && tag && tag.hv ? nearCut(st, h, test, CFG.combo.heavyNear) : null;
    function cut(t) { return !full || full.indexOf(t) >= 0 ? 1 : CFG.combo.heavyFar; }
    for (i = 0; i < L.length; i++) { var u = L[i]; if (u.side !== h.side && u.hp > 0 && test(u)) { if (dmg) { damage(st, u, dmg * cut(u), h.side, 'hero', h); if (tag) react(h, u, tag); } n++; } }
    var eh = st.heroes[1 - h.side];   // view() 裡看不到的敵將是 null
    if (eh && !eh.dead && test(eh)) { if (dmg) { damage(st, eh, dmg * CFG.hero.heroDmgMult, h.side, 'hero', h); if (tag && !eh.dead) react(h, eh, tag); } n += 3; }   // 敵將算 3 個（AI 判斷放不放技能用）
    for (i = 0; i < st.towers.length; i++) { var tw = st.towers[i]; if (tw.side !== h.side && towerOpen(st, tw) && test(tw)) { if (dmg) damage(st, tw, dmg * CFG.hero.towerMult * (backed(st, h) ? 1 : CFG.hero.alone), h.side, 'hero', h); n++; } }
    var eb = st.bases[1 - h.side];
    if (baseOpen(st, 1 - h.side) && test(eb)) { if (dmg) damage(st, eb, dmg * CFG.hero.buildingMult, h.side, 'hero', h); n++; }
    return n;
  }
  function fanTest(cx, cy, radius, fanDeg, ang) {
    var cosHalf = dcos(fanDeg / 2 * Math.PI / 180), fx = dcos(ang), fy = dsin(ang);
    return function (t) {
      var dx = t.x - cx, dy = t.y - cy, rr = radius + t.r, r2 = dx * dx + dy * dy;
      if (r2 > rr * rr) return false;
      if (fanDeg >= 360) return true;
      var d = Math.sqrt(r2); if (d < 1) return true;
      return (dx * fx + dy * fy) / d >= cosHalf;
    };
  }
  function lineTest(cx, cy, len, w, ang) {
    var fx = dcos(ang), fy = dsin(ang);
    return function (t) {
      var dx = t.x - cx, dy = t.y - cy, along = dx * fx + dy * fy, perp = Math.abs(-dx * fy + dy * fx);
      return along >= -t.r && along <= len + t.r && perp <= w / 2 + t.r;
    };
  }
  function heroAtkDmg(st, h) { return h.atk * (h.bAtkT > 0 ? h.bAtk : 1) * fortMult(st, h.side); }

  function chainMax(h) { var N = 0; CFG.combo.chain.forEach(function (c) { if (h.lv >= c[0]) N = c[1]; }); return N; }
  function heroAttack(st, h, ang) {
    if (st.tick - h.chainT > sec(CFG.combo.breakT) || h.chain >= chainMax(h)) h.chain = 0;   // 停手太久、或已到最後一段：從第 1 段重來
    h.chain++; h.chainT = st.tick;
    h.face = ang; h.swing = 4; h.recallT = 0;
    hitTest(st, h, fanTest(h.x, h.y, h.rad, h.fan, ang), heroAtkDmg(st, h), { hv: 0, kb: 0, sg: h.chain });
    var SW = CFG.heroes[h.hk].swings;
    h.acd = sec(SW[Math.min(h.chain, SW.length) - 1].gap / (h.aspd * (h.bSpdT > 0 ? h.bSpd : 1)));   // 每段自己的間隔
  }
  function heavyForm(st, h) {   // 現在出收尾刀會是第幾式：普攻 n 段後＝第 n 式；第 6 段後＝第 5 式強化
    var n = st.tick - h.chainT <= sec(CFG.combo.breakT) ? h.chain : 0;
    return { f: Math.min(n, 5), enh: n >= 6 };
  }
  function heavyTest(h, S, ang) {
    var c = dcos(ang), s = dsin(ang);
    if (S.shape === 'fan') return fanTest(h.x, h.y, S.r, S.fan, ang);
    if (S.shape === 'circle') return fanTest(h.x + c * (S.off || 0), h.y + s * (S.off || 0), S.r, 360, 0);
    if (S.shape === 'line' || S.len) return lineTest(h.x, h.y, S.len, S.w, ang);
    return lineTest(h.x - c * S.dist, h.y - s * S.dist, S.dist + 40, S.w, ang);   // 衝過去的路上
  }
  function heavyHit(st, h) {   // 收尾刀每一下（分幾下打的，最後一下才推開）
    var S = CFG.heroes[h.hk].heavy[h.form], n = S.hits || 1, last = h.hvN === 1;
    hitTest(st, h, heavyTest(h, S, h.hvA), heroAtkDmg(st, h) * S.mult * (h.enh ? CFG.combo.enhMult : 1), { k: 'h', hv: 1, f: h.enh ? 6 : h.form, kb: last ? S.kb || 0 : 0, launch: S.launch, stun: S.stun, nx: h.hvN < n ? 1 : 0 });
    h.hvN--; h.hvT = h.hvN > 0 ? 3 : 0;
  }
  function castHeavy(st, h, ang) {
    var F = heavyForm(st, h), S = CFG.heroes[h.hk].heavy[F.f], c = dcos(ang), s = dsin(ang);
    h.face = ang; h.recallT = 0; h.fxA = ang; h.fxX = h.x; h.fxY = h.y; h.fxT = 12; h.fxK = 'h'; h.swing = 6;
    h.form = F.f; h.enh = F.enh; h.chain = 0; h.chainT = st.tick;
    if (S.shape === 'dash') { h.x += c * S.dist; h.y += s * S.dist; clampMap(h); h.fxX = h.x; h.fxY = h.y; }
    if (S.shape === 'circle') { h.fxX = h.x + c * (S.off || 0); h.fxY = h.y + s * (S.off || 0); }
    h.hvA = ang; h.hvN = S.hits || 1; heavyHit(st, h);
    h.acd = sec(CFG.combo.heavyCd + (F.f >= 5 ? 0.2 : 0));
  }
  // 技能的打擊範圍（放技能、AI 估算共用）；buff 類回傳 null
  function skillArea(h, k, ang) {
    var S = CFG.heroes[h.hk].sk[k], c = dcos(ang), s = dsin(ang);
    switch (S.type) {
      case 'aoe': return fanTest(h.x + c * S.off, h.y + s * S.off, S.r, 360, 0);
      case 'fan': return fanTest(h.x, h.y, S.r, S.fan, ang);
      case 'dash': return fanTest(Math.max(20, Math.min(CFG.map.w - 20, h.x + c * S.dist)), Math.max(20, Math.min(CFG.map.h - 20, h.y + s * S.dist)), S.r, 360, 0);
      case 'back': return fanTest(h.x, h.y, S.r, 360, 0);
      case 'line': return lineTest(h.x, h.y, S.len, S.w, ang);
    }
    return null;
  }

  function addJob(st, h, k, dm, x, y, n, gap) { var j = { k: k, s: h.side, hk: h.hk, id: h.id, ox: h.x, oy: h.y, x: x, y: y, a: h.face, dm: dm, i: 0, n: n, t: 0, gap: gap, hit: [] }; st.jobs.push(j); return j; }
  function fireJob(st, j) {
    var S = CFG.heroes[j.hk].sk[j.k], h = { id: j.id, side: j.s, x: j.ox, y: j.oy }, last = j.i === j.n - 1, tag = { k: j.k, nx: j.i > 0 };
    if (S.hits) { tag.kb = last ? S.kb : 0; hitTest(st, h, fanTest(j.ox, j.oy, S.r, S.fan, j.a), j.dm / j.n, tag); }
    else if (S.waves) { tag.slow = S.slow; tag.slowT = S.slowT; hitTest(st, h, fanTest(j.x, j.y, S.r, 360, 0), j.dm / j.n, tag); }
    else if (S.burnN) { tag.quiet = j.i > 0; hitTest(st, h, fanTest(j.x, j.y, S.r, 360, 0), j.i ? j.dm * (1 - S.first) / S.burnN : j.dm * S.first, tag); }
    else if (S.wallT) {   // 火牆：前緣每步往前，掃到的打一次、往前推
      var c = dcos(j.a), s = dsin(j.a), step = S.len / j.n, f = step * (j.i + 1), line = lineTest(j.ox, j.oy, S.len, S.w, j.a), b = f - step;
      tag.dx = c; tag.dy = s; tag.kb = S.kb; tag.nx = 0;
      hitTest(st, h, function (t) {
        if (!line(t) || j.hit.indexOf(t.id) >= 0) return false;
        var al = (t.x - j.ox) * c + (t.y - j.oy) * s; if (al - t.r > f || (al + t.r < b && !last)) return false;
        j.hit.push(t.id); return true;
      }, j.dm, tag);
    }
    j.i++; j.t = j.gap;
  }
  function stepJobs(st, first) {
    for (var p = 0; p < 2; p++) for (var i = 0; i < st.jobs.length && !st.over; i++) { var j = st.jobs[i]; if (j.s === (p ? 1 - first : first) && j.i < j.n && --j.t <= 0) fireJob(st, j); }
    if (st.jobs.length) st.jobs = st.jobs.filter(function (j) { return j.i < j.n; });
    st.zones.forEach(function (z) {
      var S = CFG.heroes[z.hk].sk[z.k], t = fanTest(z.x, z.y, S.zoneR, 360, 0), eh = st.heroes[1 - z.s]; z.t--;
      st.units.forEach(function (u) { if (u.side !== z.s && u.hp > 0 && u.kind !== 'siege' && u.kind !== 'ele' && !isAlly(u) && !isCamp(u) && t(u)) slowDown(u, 2, 1 - S.slow); });
      if (!eh.dead && t(eh)) slowDown(eh, 2, 1 - S.slow * CFG.combo.heroSlow);
    });
    if (st.zones.length) st.zones = st.zones.filter(function (z) { return z.t > 0; });
  }
  function castSkill(st, h, k, ang) {
    var S = CFG.heroes[h.hk].sk[k], lv = h.sk[k], i = lv - 1, dm = S.dmg ? S.dmg[i] * CFG.hero.dmg * fortMult(st, h.side) : 0, c = dcos(ang), s = dsin(ang);
    h.face = ang; h.cd[k] = sec(S.cd); h.recallT = 0;
    h.fxK = k; h.fxT = 12; h.fxA = ang; h.fxX = h.x; h.fxY = h.y;
    var area = skillArea(h, k, ang), tag = { k: k, kb: S.kb, launch: S.launch, stun: S.stun };
    switch (S.type) {
      case 'aoe':
        h.fxX = h.x + c * S.off; h.fxY = h.y + s * S.off;
        if (S.waves) fireJob(st, addJob(st, h, k, dm, h.fxX, h.fxY, S.waves, sec(S.gap)));
        else if (S.burnN) fireJob(st, addJob(st, h, k, dm, h.fxX, h.fxY, S.burnT > 0 ? S.burnN + 1 : 1, sec(S.burnT / S.burnN)));
        else hitTest(st, h, area, dm, tag);
        break;
      case 'fan': fireJob(st, addJob(st, h, k, dm, h.x, h.y, S.hits, sec(S.gap))); break;
      case 'line': fireJob(st, addJob(st, h, k, dm, h.x, h.y, sec(S.wallT), 1)); break;
      case 'dash':
        h.x += c * S.dist; h.y += s * S.dist; clampMap(h); hitTest(st, h, area, dm, tag);
        var px = h.x - h.fxX, py = h.y - h.fxY; reactAll(st, h, lineTest(h.fxX, h.fxY, Math.sqrt(px * px + py * py), S.pathW, ang), { launch: S.launch });   // 路上的只挑飛，不加傷害
        h.fxX = h.x; h.fxY = h.y; break;
      case 'back': hitTest(st, h, area, dm, tag); st.zones.push({ s: h.side, hk: h.hk, k: k, x: h.x, y: h.y, t: sec(S.zoneT) }); h.x -= c * S.dist; h.y -= s * S.dist; clampMap(h); break;
      case 'buffAtk': h.bAtk = S.mult[i]; h.bAtkT = sec(S.dur); reactAll(st, h, fanTest(h.x, h.y, S.stunR, 360, 0), { stun: S.stun }); break;
      case 'buffSpd': h.bSpd = S.mult[i]; h.bSpdT = sec(S.dur); break;
      case 'heal': {
        h.hp = Math.min(h.maxhp, h.hp + h.maxhp * S.pct[i]);
        st.units.forEach(function (u) { if (u.side === h.side && u.gd && u.gar < 0) u.hp = Math.min(u.maxhp, u.hp + u.maxhp * S.pct[i] * 2); });
        reactAll(st, h, fanTest(h.x, h.y, S.pushR, 360, 0), { kb: S.kb });
        break;
      }
      case 'rally': {
        var R2 = S.r * S.r;
        st.units.forEach(function (u) { if (u.side === h.side && !isCamp(u) && d2(u.x, u.y, h.x, h.y) <= R2) { u.bT = sec(S.dur); u.bM = S.mult[i]; } });
        break;
      }
    }
    if (k === 'q' || k === 'r') h.sweep = 8;
  }

  function towerFire(st, t, R, dmg, cdSec, how) {
    var side = t.side, h = st.heroes[1 - side], hIn = !h.dead && d2(t.x, t.y, h.x, h.y) < (R + h.r) * (R + h.r);
    if (!hIn) t.hn = 0;
    if (t.cd > 0) { t.cd--; return; }
    var best = null, bd = (R + 12) * (R + 12), i, u, dd, L = st.units; hIn = hIn && visible(st, side, h);
    if (hIn && st.tick - h.aggT <= sec(CFG.tower.heroAggro)) best = h;   // 在射程內打己方武將：改打他
    else for (i = 0; i < L.length; i++) { u = L[i]; if (u.side === side || u.hp <= 0) continue; dd = d2(t.x, t.y, u.x, u.y); if (dd < bd && !(u.side === NEU) && visible(st, side, u)) { bd = dd; best = u; } }
    if (!best && hIn) best = h;
    if (!best) return;
    t.cd = sec(cdSec); t.shotT = st.tick; t.sx = Math.round(best.x); t.sy = Math.round(best.y); t.tgId = best.id;
    if (how === 'tower') { if (best === h) { dmg *= 1 + CFG.tower.ramp * t.hn; t.hn++; } else { t.hn = 0; dmg *= CFG.tower.troop; } }
    var g = shieldFor(st, 1 - side, best); if (g) { best = g; dmg *= CFG.squad.skill.shield.cut; t.tgId = g.id; t.sx = Math.round(g.x); t.sy = Math.round(g.y); }
    damage(st, best, dmg, side, how, t);
  }
  // 舉盾中的盾衛：170 內有人被塔打，由離他最近的盾衛擋下
  function shieldFor(st, s, tgt) {
    var sq = st.sides[s].squads, on = [], K = CFG.squad.skill.shield, best = null, bd = K.r * K.r, i, u, d; for (i = 0; i < sq.length; i++) on[i] = !!sq[i] && sq[i].k === 'shield' && sq[i].act > 0;
    if (!on[0] && !on[1] && !on[2]) return null;
    for (i = 0; i < st.units.length; i++) { u = st.units[i]; if (u.side === s && u.kind === 'shield' && u.gar < 0 && u.hp > 0 && on[u.q] && (d = d2(u.x, u.y, tgt.x, tgt.y)) < bd) { bd = d; best = u; } }
    return best;
  }
  var CELL = 40, SW = Math.ceil(CFG.map.w / CELL) + 3, SH = Math.ceil(CFG.map.h / CELL) + 3;
  function separate(st) {
    var L = st.units, n = L.length, g = new Array(SW * SH), i, j, u, v, k, key, arr, P = CFG.push;
    for (i = 0; i < n; i++) { u = L[i]; key = (((u.x / CELL) | 0) + 1) * SH + ((u.y / CELL) | 0) + 1; arr = g[key]; if (arr) arr.push(i); else g[key] = [i]; }
    for (i = 0; i < n; i++) {
      u = L[i]; var cx = (u.x / CELL) | 0, cy = (u.y / CELL) | 0;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        arr = g[(cx + ox + 1) * SH + cy + oy + 1]; if (!arr) continue;
        for (k = 0; k < arr.length; k++) {
          j = arr[k]; if (j <= i) continue; v = L[j];
          var dx = v.x - u.x, dy = v.y - u.y, rr = u.r + v.r, dd = dx * dx + dy * dy;
          if (dd >= rr * rr) continue;
          if (dd < 0.01) { u.x -= 0.5; v.x += 0.5; continue; }
          var d = Math.sqrt(dd), push = (rr - d) * P * 0.5 / d;
          if (u.kind === 'ele') { v.x += dx * push * 2; v.y += dy * push * 2; continue; }   // 象王推不動，旁邊的人讓開
          if (v.kind === 'ele') { u.x -= dx * push * 2; u.y -= dy * push * 2; continue; }
          u.x -= dx * push; u.y -= dy * push; v.x += dx * push; v.y += dy * push;
        }
      }
    }
    var obs = [];
    st.heroes.forEach(function (h) { if (!h.dead) obs.push(h); });
    st.towers.forEach(function (t) { if (t.hp > 0) obs.push(t); });
    st.bases.forEach(function (b) { obs.push(b); });
    for (i = 0; i < n; i++) {
      u = L[i];
      for (k = 0; k < obs.length; k++) {
        var o = obs[k]; if (u.kind === 'ele' && o.kind === 'hero') continue;   // 武將擋不住象王
        var ex = u.x - o.x, ey = u.y - o.y, r2 = u.r + o.r, e2 = ex * ex + ey * ey;
        if (e2 >= r2 * r2 || e2 < 0.01) continue;
        var e = Math.sqrt(e2); u.x = o.x + ex / e * r2; u.y = o.y + ey / e * r2;
      }
      if (u.x < 5) u.x = 5; if (u.x > CFG.map.w - 5) u.x = CFG.map.w - 5; if (u.y < 5) u.y = 5; if (u.y > CFG.map.h - 5) u.y = CFG.map.h - 5;
      if (u.side === NEU || isCamp(u)) leash(st, u);
    }
  }

  // ---- 套用 action ----
  // {s, t:'move',x,y} {t:'attack',a} {t:'cast',k,a} {t:'learn',k} {t:'research',k} {t:'muster',q:0～2,k:兵種} {t:'squadSkill',a,x,y} {t:'squadNext'}
  // {t:'garrison'} {t:'reinforce',lane} {t:'ally',kind,lane} {t:'potion'} {t:'recall',to:'base'|'barracks'} {t:'herald',lane:0～2}
  function apply(st, a) {
    var s = a.s; if (s !== 0 && s !== 1) return false;
    var sd = st.sides[s], h = st.heroes[s], i, n, q;
    switch (a.t) {
      case 'move': {
        if (h.dead) return false;
        var x = +a.x || 0, y = +a.y || 0, d = Math.sqrt(x * x + y * y);
        if (d > 0) { h.mvx = x / d; h.mvy = y / d; h.recallT = 0; } else { h.mvx = h.mvy = 0; }
        return true;
      }
      case 'attack':
        if (h.dead || h.acd > 0) return false;
        heroAttack(st, h, +a.a || 0); return true;
      case 'cast':
        if (a.k === 'h') { if (h.dead || h.acd > 0) return false; castHeavy(st, h, +a.a || 0); return true; }   // 收尾刀
        if (h.dead || SKEYS.indexOf(a.k) < 0 || h.sk[a.k] <= 0 || h.cd[a.k] > 0) return false;
        castSkill(st, h, a.k, +a.a || 0); return true;
      case 'learn':
        if (!canLearn(h, a.k)) return false;
        h.sk[a.k]++; h.sp--; return true;
      case 'squadNext':
        for (i = 1; i <= CFG.squad.max; i++) { q = (sd.cur + i) % CFG.squad.max; if (sd.squads[q]) { if (q === sd.cur) return false; sd.cur = q; return true; } }
        return false;
    }
    if (['research', 'muster', 'squadSkill', 'garrison', 'reinforce', 'ally', 'potion', 'recall', 'herald'].indexOf(a.t) < 0 || why(st, s, a)) return false;
    switch (a.t) {
      case 'research':
        addIron(st, s, -techCost(st, s, a.k), '科技'); sd.tech[a.k]++; techRecalc(sd); st.stats.research[s]++; recalc(st, s);
        refreshHp(st, s);
        break;
      case 'muster':
        q = sd.squads[a.q]; n = squadCount(st, s, a.q);
        if (q && q.k !== a.k && n > 0) { st.units = st.units.filter(function (u) { return !(u.gd && u.side === s && u.q === a.q && u.gar < 0); }); n = 0; }   // 換兵種：舊的解散，新的照扣
        if (!q || q.k !== a.k) sd.squads[a.q] = newSquad(a.k);
        if (!sd.squads[sd.cur]) sd.cur = a.q;
        n = Math.min(CFG.squad.size - n, sd.reserve); addReserve(st, s, -n, '補親衛'); fillSquad(st, s, a.q, n); break;
      case 'squadSkill': squadSkill(st, s, a); break;
      case 'garrison':
        i = ringOf(st, h); n = 0;
        st.units.forEach(function (u) { if (n < CFG.squad.garrison && u.gd && u.side === s && u.q === sd.cur && u.gar < 0 && u.hp > 0) { u.gar = i; u.slot = n++; u.tg = 0; } });
        st.log.push([st.tick, s, '兵', '留守', 0]); break;
      case 'reinforce': {
        addReserve(st, s, -CFG.reinforce.cost, '加派'); n = CFG.reinforce.heavy + CFG.reinforce.bolt;
        for (i = 0; i < n; i++) spawnUnit(st, s, i < CFG.reinforce.heavy ? 'heavy' : 'bolt', st.bases[s].x + (s ? -1 : 1) * (i < CFG.reinforce.heavy ? 60 : 30), st.bases[s].y + ((i % 4) - 1.5) * 16, a.lane | 0).rf = 1;
        break;
      }
      case 'ally': addIron(st, s, -CFG.ally.iron, '援將'); addReserve(st, s, -CFG.ally.reserve, '援將'); sd.ally = { kind: a.kind, lane: a.lane | 0, t: sec(CFG.ally.delay), id: 0 }; sd.allyCd = sec(CFG.ally.cd); break;
      case 'herald': eleGo(st, a.lane | 0); break;
      case 'potion': addIron(st, s, -CFG.potion.iron, '藥'); h.hp = Math.min(h.maxhp, h.hp + h.maxhp * CFG.potion.heal); break;
      case 'recall': h.recallT = sec(CFG.recall.sec); h.rcTo = a.to === 'barracks' ? ownBarracks(st, h) : -1; h.mvx = h.mvy = 0; break;
    }
    return true;
  }
  // 目前這一隊的招。a.a 方向（槍衛）、a.x/a.y 地點（弩衛）
  function squadSkill(st, s, a) {
    var sd = st.sides[s], h = st.heroes[s], sq = sd.squads[sd.cur], K = CFG.squad.skill[sq.k], ang = +a.a || 0, L = st.units, i, u, n = squadCount(st, s, sd.cur);
    sq.cd = sec(K.cd * (1 - techSum(st, s, 'skcd'))); sq.fx = st.tick; sq.fxA = ang; sq.fxX = h.x; sq.fxY = h.y; h.recallT = 0;
    if (K.dur) sq.act = sec(K.dur);
    if (sq.k === 'spear') { var c = dcos(ang), si = dsin(ang); for (i = 0; i < L.length; i++) { u = L[i]; if (u.gd && u.side === s && u.q === sd.cur && u.gar < 0) { u.chT = K.ticks; u.chx = c; u.chy = si; u.tg = 0; } } }
    if (sq.k === 'xbow') {
      var x = +a.x || h.x, y = +a.y || h.y, d = Math.sqrt(d2(x, y, h.x, h.y)), m = K.dmg * n / CFG.squad.size * troopMult(st, s) * fortMult(st, s) * moraleMult(st, s) * (1 + techSum(st, s, 'tDmg') + techSum(st, s, 'gDmg'));
      if (d > K.range) { x = h.x + (x - h.x) / d * K.range; y = h.y + (y - h.y) / d * K.range; }
      sq.fxX = x; sq.fxY = y;
      for (i = 0; i < L.length; i++) { u = L[i]; if (u.side !== s && u.hp > 0 && d2(u.x, u.y, x, y) <= (K.r + u.r) * (K.r + u.r)) damage(st, u, m, s, 'guard', h); }
      var eh = st.heroes[1 - s]; if (!eh.dead && d2(eh.x, eh.y, x, y) <= (K.r + eh.r) * (K.r + eh.r)) damage(st, eh, m, s, 'guard', h);
    }
  }

  function nearPoints(st) {
    var L = st.points, U = st.units, HT = CFG.point.hot, p, j, i, u, dx, dy;
    for (j = 0; j < L.length; j++) { p = L[j]; p.hot[0] = p.hot[1] = false; if (p.left > 0 || p.owner >= 0) for (i = 0; i < 2; i++) { u = st.heroes[i]; if (!u.dead && d2(u.x, u.y, p.x, p.y) <= HT * HT) p.hot[i] = true; } }
    for (i = 0; i < U.length; i++) { u = U[i]; if (!u.gd && !(u.lane >= 0)) continue; for (j = 0; j < L.length; j++) { p = L[j]; dx = u.x - p.x; dy = u.y - p.y; if ((p.left > 0 || p.owner >= 0) && dx < HT && dx > -HT && dx * dx + dy * dy <= HT * HT) p.hot[u.side] = true; } }
  }
  // ---- 一步 ----
  function step(st, actions) {
    if (st.over) return st;
    var i, s, P = CFG.point;
    var first = rnd(st) < 0.5 ? 1 : 0;
    owns(st);
    if (actions) for (var pass = 0; pass < 2; pass++) for (i = 0; i < actions.length; i++) if (actions[i].s === (pass ? 1 - first : first)) apply(st, actions[i]);
    // 誰靠近哪個據點（守軍還在或有人佔著的才要算，每 4 步一次）
    if (st.tick % 4 === 0) nearPoints(st);

    for (var hs = 0; hs < 2; hs++) {
      s = first ? 1 - hs : hs;
      var h = st.heroes[s], sd = st.sides[s];
      for (i = 0; i < CFG.squad.max; i++) if (sd.squads[i]) { if (sd.squads[i].cd > 0) sd.squads[i].cd--; if (sd.squads[i].act > 0) sd.squads[i].act--; }
      if (h.rcCd > 0) h.rcCd--;
      if (h.swing > 0) h.swing--; if (h.sweep > 0) h.sweep--; if (h.fxT > 0) h.fxT--;
      if (h.dead) {
        h.hvN = 0;
        if (--h.respawnT <= 0) { var b = st.bases[s]; h.dead = false; h.hp = h.maxhp; h.x = b.x + (s ? -80 : 80); h.y = b.y; h.acd = 0; h.kbT = 0; h.slT = 0; h.chain = 0; }
        continue;
      }
      if (h.acd > 0) h.acd--;
      if (h.hvN > 0 && --h.hvT <= 0) heavyHit(st, h);
      SKEYS.forEach(function (k) { if (h.cd[k] > 0) h.cd[k]--; });
      if (h.bAtkT > 0) h.bAtkT--; if (h.bSpdT > 0) h.bSpdT--;
      var heal = 0, ri = ringOf(st, h);
      if (inFountain(st, h)) heal = CFG.fountain.perSec; else if (ri >= 0 && st.points[ri].k === 'barr') heal = P.barrHeal;
      if (heal && h.hp < h.maxhp) h.hp = Math.min(h.maxhp, h.hp + h.maxhp * heal * DT);
      if (h.recallT > 0 && h.rcTo >= 0 && st.points[h.rcTo].owner !== s) h.recallT = 0;   // 兵營被搶走，回不去
      if (h.recallT > 0 && --h.recallT <= 0) {
        var to = h.rcTo >= 0 ? st.points[h.rcTo] : { x: st.bases[s].x + (s ? -80 : 80), y: st.bases[s].y }, ox = h.x, oy = h.y, R2 = CFG.recall.r * CFG.recall.r;
        h.x = to.x; h.y = to.y; h.mvx = h.mvy = 0; h.rcCd = sec(CFG.recall.cd); st.stats.recalls[s]++;
        st.units.forEach(function (u) { if (u.gd && u.side === s && u.gar < 0 && d2(u.x, u.y, ox, oy) <= R2) { var p = squadSpot(h, u.q, u.slot); u.x = p[0]; u.y = p[1]; u.tg = 0; } });
      }
      var held = h.kbT > 0 && !h.kbF, slow = h.slT > 0 ? h.slM : 1; if (h.slT > 0) h.slT--;
      if (h.kbT > 0) { h.kbT--; h.x += h.kbx; h.y += h.kby; clampMap(h); h.recallT = 0; }
      if (!held && (h.mvx || h.mvy)) { var sp = h.spd * stableMult(st, s) * slow; h.x += h.mvx * sp * DT; h.y += h.mvy * sp * DT; clampMap(h); }
      if (st.over) break;
    }
    movePatrols(st);
    stepJobs(st, first);
    var NU = st.units.length;
    st._grid = makeGrid(st.units);
    for (var ii = 0; ii < NU; ii++) {
      i = first ? NU - 1 - ii : ii;
      var u = st.units[i]; if (u.hp <= 0) continue;
      if (u.cd > 0) u.cd--; if (u.atkT > 0) u.atkT--; if (u.bT > 0) u.bT--;
      var sl = u.slT > 0 ? u.slM : 1, bx = u.x, by = u.y; if (u.slT > 0) u.slT--;
      if (u.kbT > 0 || u.airT > 0 || u.stunT > 0) {   // 被推、浮空、暈：不能走也不能打
        if (u.kbT > 0) { u.kbT--; u.x += u.kbx; u.y += u.kby; if (u.side === NEU || isCamp(u)) leash(st, u); }
        if (u.airT > 0) u.airT--; if (u.stunT > 0) u.stunT--;
        continue;
      }
      if (u.kind === 'ele') updateEle(st, u); else if (isCamp(u)) updateCamp(st, u); else if (u.kind === 'patrol') updatePatrol(st, u); else if (u.gd) updateGuard(st, u); else if (isAlly(u)) updateAlly(st, u); else updateLaneUnit(st, u);
      if (sl < 1) { u.x = bx + (u.x - bx) * sl; u.y = by + (u.y - by) * sl; }
      if (st.over) break;
    }
    st._grid = undefined;   // 不留在狀態裡（JSON、雜湊都不含）
    var NT = st.towers.length;
    for (ii = 0; ii < NT && !st.over; ii++) { var tw = st.towers[first ? NT - 1 - ii : ii]; if (tw.hp > 0) towerFire(st, tw, CFG.tower.range, CFG.tower.dmg, CFG.tower.cd, 'tower'); }
    for (ii = 0; ii < 2 && !st.over; ii++) towerFire(st, st.bases[first ? 1 - ii : ii], CFG.baseAtk.range, CFG.baseAtk.dmg, CFG.baseAtk.cd, 'base');
    if (!st.over) for (s = 0; s < 2; s++) stepAlly(st, s);
    st.units = st.units.filter(function (u) { return u.hp > 0; });
    separate(st);
    if (!st.over) stepEle(st);
    stepTimed(st);
    regrow(st);
    // 佔領：守軍清光後，圈內只有一方就往那一方走；中立或敵方的點都是 4 秒佔下
    var R3 = P.r * P.r, rate = 100 / P.secs * DT;
    st.points.forEach(function (p, i) {
      if (p.gap > 0 || (p.left > 0 && p.owner < 0)) return;   // 空檔中誰都不能佔
      var c = [0, 0, 0], was = p.owner, lost = -1;   // lost：這一拍真的被對方搶走的那一方
      for (var ci = 0; ci < st.units.length; ci++) { var cu = st.units[ci], cx = cu.x - p.x, cy = cu.y - p.y; if (cu.kind !== 'ele' && cx < P.r && cx > -P.r && cx * cx + cy * cy <= R3) c[cu.side]++; }
      st.heroes.forEach(function (h) { if (!h.dead && d2(h.x, h.y, p.x, p.y) <= R3) c[h.side]++; });
      var who = c[0] > 0 && c[1] === 0 ? 0 : c[1] > 0 && c[0] === 0 ? 1 : -1;
      if (who < 0 || (p.left > 0 && who !== p.owner)) return;   // 有主的守軍還在：只有佔領方自己能把進度補回來
      var dir = who ? -1 : 1, sp = p.prog * dir < 0 ? rate * 2 : p.owner === 1 - who || p.stole === who ? rate * 2 : rate;
      if (was === 1 - who) p.stole = who;
      if (p.lim && who !== was) p.mv = 1;
      p.prog = Math.max(-100, Math.min(100, p.prog + sp * dir));
      if (p.prog * dir >= 99.999) { p.prog = 100 * dir; if (was !== who && p.stole === who) lost = 1 - who; p.owner = who; p.stole = -1; }
      else if (p.owner === 1 - who && p.prog * dir >= 0) p.owner = -1;
      if (p.owner === was) return;
      p.gT = sec(P.regrowFrom);   // 換手：重新算
      if (p.owner >= 0 && P.timed[p.k]) p.lim = sec(P.hold);
      if (p.owner >= 0) capCamp(st, i);
      if (lost < 0 && was >= 0) lost = was;
      if (lost >= 0) { var M = st.seen[lost].points[i]; M.owner = p.owner; M.prog = p.prog; M.left = p.left; M.lord = p.lord; }   // 自己的點被搶走一定知道
      if (p.owner >= 0) st.stats.caps[p.owner]++;
      st.units.forEach(function (u) { if (u.gar === i && u.side !== p.owner && p.owner >= 0) u.hp = 0; });
    });
    owns(st);
    // 士氣、收入
    for (s = 0; s < 2; s++) {
      var D = st.sides[s];
      if (D.morale > 0) D.morale = Math.max(0, D.morale - CFG.morale.decay * DT); else if (D.morale < 0) D.morale = Math.min(0, D.morale + CFG.morale.decay * DT);
      D.rAcc += reserveRate(st, s); if (D.rAcc >= 60 * TPS) { D.rAcc -= 60 * TPS; addReserve(st, s, 1, '每分鐘'); }
      D.iAcc += ironRate(st, s); if (D.iAcc >= 60 * TPS) { D.iAcc -= 60 * TPS; addIron(st, s, 1, '產出'); }
      if (D.reserve <= 0 && ++D.zeroT >= sec(CFG.reserve.reliefSec)) { D.zeroT = 0; addReserve(st, s, CFG.reserve.reliefN, '救濟'); }   // 只在 0 名時計時
      if (D.own.siege) {   // 投石場：每 siegeEvery 秒，三路各 1 台投石車
        if (++D.siegeT >= sec(P.siegeEvery)) {
          D.siegeT = 0;
          for (i = 0; i < LANES; i++) spawnUnit(st, s, 'siege', st.bases[s].x + (s ? -70 : 70), st.bases[s].y + (i - 1) * 40, i).ex = 1;
        }
      } else D.siegeT = 0;
      if (st.tick % TPS === 0 && !st.heroes[s].dead) addXp(st, s, CFG.xp.perSec);
    }
    // 出兵：每路 inf＋成長＋關隘加兵＋科技、arc
    if (--st.waveT <= 0) {
      st.waveT = sec(CFG.wave.every); st.waves++;
      var W = CFG.wave, grow = Math.min(W.growMax, Math.floor(st.tick / sec(W.growEvery)));
      for (var s2 = 0; s2 < 2; s2++) for (var l = 0; l < LANES; l++) {
        s = (st.waves & 1) ? 1 - s2 : s2;
        var ex = 0; st.points.forEach(function (p) { if (p.k === 'pass' && p.lane === l && p.owner === s) ex += P.passInf; });
        var nInf = W.inf + grow + ex + techSum(st, s, 'wave'), n = nInf + W.arc;
        for (var k = 0; k < n; k++) { var bp = st.bases[s], J = W.jitter; spawnUnit(st, s, k < nInf ? 'inf' : 'arc', bp.x + (rnd(st) * 2 - 1) * J, bp.y + (rnd(st) * 2 - 1) * J, l).ex = k < ex ? 1 : 0; }   // ex：據點多給的兵，畫面換深色
      }
    }
    if (st.tick % TPS === 7) updateAlerts(st);
    updateSeen(st);
    st.tick++;
    // 終局：主堡持續掉血，據點少的掉得快
    if (!st.over && st.tick > sec(CFG.base.drainFrom * 60) && st.tick % TPS === 0) {
      var pc = [0, 0]; st.points.forEach(function (p) { if (p.owner === 0 || p.owner === 1) pc[p.owner]++; });
      st.bases.forEach(function (b, s) { b.hp -= CFG.base.drain * (1 + CFG.base.drainPt * Math.max(0, pc[1 - s] - pc[s])); });
      var h0 = st.bases[0].hp, h1 = st.bases[1].hp;
      if (h0 <= 0 || h1 <= 0) {
        var tw = [0, 0]; st.towers.forEach(function (t) { if (t.hp > 0) tw[t.side]++; });
        st.over = true; st.endReason = 'drain'; st.winner = h0 !== h1 ? (h0 > h1 ? 0 : 1) : tw[0] !== tw[1] ? (tw[0] > tw[1] ? 0 : 1) : -1;
        st.bases[0].hp = Math.max(0, h0); st.bases[1].hp = Math.max(0, h1);
      }
    }
    if (!st.over && st.tick >= sec(CFG.maxTime)) {
      st.over = true; st.endReason = 'timeout';
      var a0 = st.bases[0].hp, a1 = st.bases[1].hp;
      st.winner = a0 > a1 ? 0 : a1 > a0 ? 1 : -1;
    }
    return st;
  }

  // ---- 電腦武將：只透過 action；aiAct 第一行就把 st 換成 view()，之後只讀 view ----
  // 每次想的時候從現況重算一張價值表：去哪裡（佔點、回家、回防、推塔、打敵將）和花什麼（補親衛、加派、援將、科技、藥、留守）放在一起比。
  // 難度只差在 CFG.diff 的倍率。ai.why＝上次的決定、理由、第二名；ai.hist＝每次換決定的紀錄。
  function createAI(side, seed, diff) {
    return { side: side, diff: CFG.diff[diff] ? diff : 'normal', rs: ((seed >>> 0) ^ (side ? 0x27d4eb2f : 0x165667b1)) | 0, mvKey: '', goal: null, next: 0, es: null, why: null, hist: [], sqT: 0, ps: [] };
  }
  function nextTech(v, s, hk) {
    var T = v.sides[s].tech, c = { hero: 0, troop: 0, guard: 0 }, L = CFG.techOrder[hk];
    for (var i = 0; i < L.length; i++) if (++c[L[i]] > T[L[i]]) return L[i];
    return '';
  }
  function frontTower(v, side, l) { var r = null; v.towers.forEach(function (t) { if (t.side === side && t.lane === l && t.hp > 0 && (!r || t.tier === 'outer')) r = t; }); return r; }
  function aiThink(ai, v, out) {
    var s = ai.side, e = 1 - s, h = v.heroes[s], sd = v.sides[s], P = CFG.diff[ai.diff], A = CFG.ai, K = [], spend = [], dir = s ? -1 : 1;
    var men = guardCount(v, s), hpF = h.hp / h.maxhp, eh = v.heroes[e], B = v.bases[s], EB = v.bases[e], home = inFountain(v, h), must = !h.dead && canMuster(v, h);
    function dist(x, y) { return Math.sqrt(d2(h.x, h.y, x, y)); }
    function go(k, val, x, y, why, o) { if (ai.goal && ai.goal.key === k + (o && o.i !== undefined ? o.i : '')) val += 20; K.push(Object.assign({ key: k + (o && o.i !== undefined ? o.i : ''), k: k, v: val, x: x, y: y, why: why }, o || {})); }
    function buy(act, val, why, res, cost) { act.s = s; spend.push({ key: act.t + (act.lane !== undefined ? act.lane : act.k || ''), k: act.t, act: act, v: val, why: why, res: res, cost: cost }); }
    // 各路兵數：我方、看得到的敵方、我方最前面的兵
    var own = [0, 0, 0], foe = [0, 0, 0], head = [null, null, null], atBase = 0;
    v.units.forEach(function (u) {
      if (u.side === e && d2(u.x, u.y, B.x, B.y) < 800 * 800) atBase++;
      if (!(u.lane >= 0)) return;
      if (u.side === s) { own[u.lane]++; if (!head[u.lane] || (u.x - head[u.lane].x) * dir > 0) head[u.lane] = u; } else foe[u.lane]++;
    });
    var rfN = [0, 0, 0], press = [0, 0, 0], sgN = [0, 0, 0];   // rfN 已派出的加派兵；press 敵將看得到、正壓在我方最前面的塔；sgN 我方投石車
    v.units.forEach(function (u) { if (u.side === s && u.lane >= 0) { if (u.rf) rfN[u.lane]++; if (u.kind === 'siege') sgN[u.lane]++; } });
    if (eh) for (var pl = 0; pl < LANES; pl++) { var pt = frontTower(v, s, pl); if (pt && d2(pt.x, pt.y, eh.x, eh.y) < A.pressR * A.pressR) press[pl] = 1; }
    // 每一路的威脅：我方最前面的塔 thrR 內，看得到的敵軍強度 f 對我方兵加塔的強度 o（不算武將自己帶的）。重步、投石車算 2，武將和援將算 thrHero
    var thr = [null, null, null];
    if (P.defend) for (var hl = 0; hl < LANES; hl++) {
      var ht = frontTower(v, s, hl); if (!ht) continue; var hf = 0, ho = A.thrTower, hd = 1e9;
      v.units.concat(eh ? [eh] : []).forEach(function (u) {
        if (u.side === NEU || isCamp(u) || u.hp <= 0 || (u.side === s && u.gd)) return;
        if (u.lane >= 0 ? u.lane !== hl : Math.abs(u.y - ht.y) > 500) return;
        var x = Math.sqrt(d2(u.x, u.y, ht.x, ht.y)); if (x > A.thrR) return;
        var w = u.kind === 'hero' || isAlly(u) ? A.thrHero : u.kind === 'heavy' || u.kind === 'siege' ? 2 : 1;
        if (u.side === s) ho += w; else { hf += w; if (x < hd) hd = x; }
      });
      if (hf - ho < A.thrMin) continue;
      var tDie = Math.max(0, hd - 300) / CFG.units.inf.speed + ht.hp / (hf * A.thrDps), tMe = dist(ht.x, ht.y) / h.spd;
      var hold = Math.min(1.2, (ho + men + A.thrHero * hpF + Math.min(16, sd.reserve) * 1.5) / hf);
      thr[hl] = { f: hf, o: ho, hold: hold, late: tMe > tDie, v: (A.thrV + Math.min(60, A.thrGap * (hf - ho)) + 40 * (1 - ht.hp / ht.maxhp)) * hold * (tMe > tDie ? 0.3 : 1) };
    }
    var need = CFG.squad.size * CFG.squad.max - men, can = Math.min(need, sd.reserve), l, tk = nextTech(v, s, h.hk);
    // 象王：拿到號角就選敵塔血最低的一路
    var E = v.ele, EA = CFG.elephant.ai, eu = null, eDef = -1, eAtk = -1;
    v.units.forEach(function (u) { if (u.id === E.id && u.kind === 'ele') eu = u; });
    if (E.ph === 'march') { if (E.hs === s) eAtk = E.lane; else eDef = E.lane; }
    if (E.ph === 'hold' && E.hs === s) {
      var hl2 = -1, hv2 = 9;
      for (l = 0; l < LANES; l++) { var ht2 = E.open[l] && frontTower(v, e, l); if (ht2 && ht2.hp / ht2.maxhp < hv2) { hv2 = ht2.hp / ht2.maxhp; hl2 = l; } }
      if (hl2 >= 0) { out.push({ s: s, t: 'herald', lane: hl2 }); ai.hist.push([v.tick, 'herald' + hl2, Math.round(hv2 * 100), '敵塔血最低的一路', '']); }
    }
    // 先顧家底：自己已佔夠鐵礦和兵營（worthUp.mine、barr 座），投石場、馬場才用加價後的價值
    var WU = A.worthUp, nMine = 0, nBarr = 0; v.points.forEach(function (p) { if (p.owner === s) { if (p.k === 'mine') nMine++; else if (p.k === 'barr') nBarr++; } });
    var rich = nMine >= WU.mine && nBarr >= WU.barr, worthOf = function (k) { return rich && (k === 'siege' || k === 'stable') ? WU[k] : A.worth[k]; };
    // ---- 去哪裡 ----
    if (!h.dead) {
      var bi = ownBarracks(v, h), low = hpF < 0.35 ? 170 : hpF < 0.85 ? (1 - hpF) * 90 : 0, hx = B.x + dir * 60, hy = B.y;
      var vh = low + can * 5; if (home && (hpF < 0.9)) vh += 60;
      if (bi >= 0 && low < 60 && dist(v.points[bi].x, v.points[bi].y) < dist(hx, hy)) { hx = v.points[bi].x; hy = v.points[bi].y; }
      go('home', P.home * vh - dist(hx, hy) / 60, hx, hy, '血 ' + Math.round(hpF * 100) + '%、缺親衛 ' + need + '、後備兵 ' + sd.reserve, { to: hx === B.x + dir * 60 ? 'base' : 'barracks' });
      if (P.point) v.points.forEach(function (p, i) {
        if (p.vis || ai.ps[i] === undefined) ai.ps[i] = v.tick;
        if (p.owner === s || p.gap > sec(A.gapEarly) || (p.owner === e && p.lim > 0 && p.lim < sec(A.lateSkip))) return;
        // 守軍幾名：看得到就照看到的；敵方的點看不到時，從最後看到的那次起照長回速度估
        var gm = CFG.point.guards[p.k], lo = p.gap > 0 ? 1 : p.lord, gl = p.gap > 0 ? gm : p.vis || p.owner !== e ? p.left - lo : Math.min(gm, p.left + Math.floor((v.tick - ai.ps[i]) / sec(CFG.point.regrowEvery)));
        var gn = Math.max(5, (p.k === 'pass' ? 13 : 16) * gl / gm + A.lordMen * lo), f = Math.min(1.2, (men + hpF * 4) / (gn + 3));
        go('point', P.point * (worthOf(p.k) + (p.owner === e ? 25 : 0) + (gl + lo > 0 ? 0 : 20)) * (f < 0.8 || hpF < 0.45 ? 0.15 : f) - dist(p.x, p.y) / 25, p.x, p.y, p.k + ' 守軍 ' + gl + (lo ? '＋守將' : '') + '、我帶 ' + men, { i: i });
      });
      for (l = 0; l < LANES; l++) {
        if (P.lane !== undefined && l !== P.lane) continue;
        var mt = frontTower(v, s, l), et = frontTower(v, e, l), al = sd.alerts[l], tx = mt ? mt.x + dir * 60 : B.x + dir * 100, ty = mt ? mt.y : B.y;
        if (P.defend && al && !press[l] && !thr[l]) go('defend', P.defend * (50 + 5 * Math.min(16, al.n - own[l]) + (mt ? 50 * (1 - mt.hp / mt.maxhp) : 60)) - dist(tx, ty) / 30, tx, ty, '警報：看到 ' + al.n + ' 名', { i: l });
        if (thr[l]) go('defend', P.defend * thr[l].v * (hpF < 0.35 ? 0.4 : 1) - dist(tx, ty) / 30, tx - dir * 120, ty, '塔前敵軍 ' + thr[l].f + ' 對 ' + thr[l].o + (thr[l].late ? '，趕不到' : ''), { i: l });
        else if (P.defend && press[l]) go('defend', P.defend * (A.pressV + 60 * (1 - mt.hp / mt.maxhp)) - dist(tx, ty) / 30, tx - dir * 120, ty, '敵將在打塔，塔剩 ' + Math.round(mt.hp / mt.maxhp * 100) + '%', { i: l });
        if (P.push) {
          var T = baseOpen(v, e) && !et ? EB : et || EB, q = head[l] || { x: tx, y: ty }, sup = 0; v.units.forEach(function (u) { if (u.side === s && u.lane === l && d2(u.x, u.y, q.x, q.y) < 400 * 400) sup++; });
          var fin = T === EB ? 60 + 90 * (1 - EB.hp / EB.maxhp) : 0;
          go('push', P.push * (28 + 2.2 * Math.min(20, sup) + A.siegeV * Math.min(3, sgN[l]) + (P.ally && !sd.ally && sd.allyCd <= 0 && sd.iron >= CFG.ally.iron && sd.reserve >= CFG.ally.reserve ? A.vanPush : 0) + 45 * (1 - T.hp / T.maxhp) + fin + Math.min(A.pushMax, v.tick / TPS / 60 * A.pushT)) * (hpF < 0.45 ? 0.4 : 1) * (men < 6 ? 0.7 : 1) - dist(q.x, q.y) / 30, q.x - dir * 50, q.y, '有 ' + sup + ' 名兵一起推、塔剩 ' + Math.round(T.hp / T.maxhp * 100) + '%', { i: l, tid: T.id, sup: sup });
        }
      }
      if (P.point && (E.ph === 'pit' || (E.ph === 'wait' && E.t <= sec(EA.lead)))) {   // 人不夠不去；已經在打的，剩一半的人也打完
        var ing = E.ph === 'pit' && ai.goal && ai.goal.k === 'ele', okM = men >= (ing ? EA.men / 2 : EA.men) && hpF >= (ing ? 0.3 : 0.6);
        go('ele', P.point * EA.val * (okM ? 1 : 0.1) - dist(E.x, E.y) / 25, E.x, E.y, (E.ph === 'pit' ? '象王在坑裡' : '象王 ' + Math.ceil(E.t / TPS) + ' 秒後出現') + '、我帶 ' + men);
      }
      if (P.point && E.ph === 'horn' && dist(E.x, E.y) / h.spd < E.t / TPS) go('horn', P.point * EA.horn * (hpF < 0.3 ? 0.3 : 1) - dist(E.x, E.y) / 25, E.x, E.y, '號角在地上');
      if (eAtk >= 0 && P.push && eu) go('escort', P.push * EA.escort * (hpF < 0.35 ? 0.3 : 1) - dist(eu.x, eu.y) / 30, eu.x - dir * 60, eu.y, '跟著象王撞塔', { tid: E.tw });
      if (eDef >= 0 && P.defend) { var dt2 = findTarget(v, E.tw) || B, ex2 = eu ? eu.x : dt2.x + dir * 90, ey2 = eu ? eu.y : dt2.y; go('stopEle', P.defend * EA.stop * (hpF < 0.35 ? 0.3 : 1) - dist(ex2, ey2) / 30, ex2, ey2, '象王要撞這座塔', { tid: eu ? eu.id : 0 }); }
      if (P.defend && atBase > 3) go('defend', P.defend * (110 + 6 * Math.min(15, atBase)) - dist(B.x, B.y) / 40, B.x + dir * 80, B.y, '主堡旁有 ' + atBase + ' 名敵兵', { i: 9 });
      if (P.hunt && eh) { var em = 0; v.units.forEach(function (u) { if (u.side === e && u.gd && d2(u.x, u.y, eh.x, eh.y) < 300 * 300) em++; });
        go('hunt', P.hunt * (45 + 80 * (hpF - eh.hp / eh.maxhp) + 5 * (men - em)) - dist(eh.x, eh.y) / 12, eh.x, eh.y, '敵將血 ' + Math.round(eh.hp / eh.maxhp * 100) + '%、帶 ' + em, { tid: eh.id }); }
      if (!K.length || (K.length === 1 && K[0].v < 5)) go('wait', 5, B.x + dir * 300, B.y, '沒有別的事');
    }
    K.sort(function (a, b) { return b.v - a.v; });
    var G = K[0] || null;
    // ---- 花什麼 ----
    if (must) for (var q2 = 0; q2 < CFG.squad.max; q2++) { var sq = sd.squads[q2], kd = sq ? sq.k : A.squads[h.hk][q2], ms = CFG.squad.size - squadCount(v, s, q2); if (ms > 0) buy({ t: 'muster', q: q2, k: kd }, P.home * (70 + ms * 3), '第 ' + (q2 + 1) + ' 隊缺 ' + ms, 'r', 1); }
    var keep = must ? 0 : need * 1.6;   // 之後還要補親衛，先留著
    var side2 = G && G.k === 'point' && sd.reserve >= A.splitMin ? (G.y < B.y - 100 ? 0 : G.y > B.y + 100 ? 2 : 1) : -1;   // 武將去打據點時，旁邊那一路沒人帶
    for (l = 0; l < LANES; l++) if (P.reinf && (P.lane === undefined || l === P.lane)) {
      var a2 = sd.alerts[l], mt2 = frontTower(v, s, l), hot = P.defend && (a2 || press[l] || thr[l] || eDef === l);
      buy({ t: 'reinforce', lane: l }, P.reinf * (20 + (hot ? A.reinfHot + (mt2 ? 0 : 20) - 5 * Math.max(0, rfN[l] - Math.max(0, foe[l] - own[l] + rfN[l])) : 0) + ((G && G.k === 'push' && G.i === l) || eAtk === l ? 30 : 0) + (sd.reserve >= 44 ? 35 : 0) + (P.lane === l ? 40 : 0) - (hot ? 0 : side2 === l ? 5 * rfN[l] : Math.min(30, keep)) + (side2 === l && !hot ? A.splitV : 0)), hot ? '這一路被攻' : side2 === l ? '武將去打據點，派兵頂這一路' : '跟著推', 'r', CFG.reinforce.cost);
    }
    if (P.ally && !sd.ally && sd.allyCd <= 0) {
      for (l = 0; l < LANES; l++) if ((sd.alerts[l] || press[l] || thr[l]) && P.defend) buy({ t: 'ally', kind: 'guard', lane: l }, P.ally * (75 + (G && G.k === 'defend' && G.i === l ? -30 : 0)), '警報，武將不在', 'i', CFG.ally.iron);
      if (G && G.k === 'push') buy({ t: 'ally', kind: 'van', lane: G.i }, P.ally * (A.vanV + A.vanSup * (Math.min(10, G.sup) - 5)), '跟著推', 'i', CFG.ally.iron);
      else if (P.push && P.lane === undefined) { var bl = own[0] - foe[0] > own[2] - foe[2] ? 0 : 2; buy({ t: 'ally', kind: 'van', lane: bl }, P.ally * 40, '兵多的一路', 'i', CFG.ally.iron); }
      buy({ t: 'ally', kind: 'scout', lane: 0 }, P.ally * (ai.es ? 10 : 30), '沒看到敵將', 'i', CFG.ally.iron);
    }
    if (tk) buy({ t: 'research', k: tk }, P.tech * (56 + Math.min(20, v.tick / TPS / 60 * 1.5)), '照研究順序', 'i', techCost(v, s, tk));
    if (!h.dead && !home && P.potion) buy({ t: 'potion' }, P.potion * (hpF < 0.4 && (h.rcCd > 0 || eh) ? 40 + (0.4 - hpF) * 200 : 0), '血 ' + Math.round(hpF * 100) + '%', 'i', CFG.potion.iron);
    if (!h.dead && P.garr) { var ri = ringOf(v, h), gn2 = 0; if (ri >= 0) { v.units.forEach(function (u) { if (u.gar === ri && u.side === s) gn2++; }); var gp = v.points[ri], front = gp.k === 'barr' || (gp.k === 'mine' && men >= A.mineMen) || (gp.x - CFG.map.w / 2) * dir > -300 || (ai.es && d2(ai.es.x, ai.es.y, gp.x, gp.y) < 900 * 900); if (!gn2 && front && men + (must ? can : 0) >= A.garrMen && gp.k !== 'pass') buy({ t: 'garrison' }, P.garr * worthOf(v.points[ri].k) * 0.6, '剛佔下、沒人守', 'g', 0); } }
    if (spend.length && spend[spend.length - 1].k === 'garrison') { var sw = 0, cq = sd.cur; while (sw < CFG.squad.max && squadCount(v, s, cq) < CFG.squad.garrison) { do cq = (cq + 1) % CFG.squad.max; while (!sd.squads[cq]); sw++; } if (sw >= CFG.squad.max) spend.pop(); else if (sw) { while (sw--) out.push({ s: s, t: 'squadNext' }); out.push(spend.pop().act); } }   // 目前隊不到 4 名：換到夠的那隊再留守
    spend.sort(function (a, b) { return b.v - a.v; });
    var done = {};
    spend.forEach(function (o) {   // 每種資源只買最高的那一件；買不起就存著，不買次一等的
      if (o.v < 36 || done[o.res]) return; done[o.res] = 1;
      if (!why(v, s, o.act)) { out.push(o.act); ai.hist.push([v.tick, o.key, Math.round(o.v), o.why, spend[1] ? spend[1].key : '']); }
    });
    if (G && (!ai.goal || ai.goal.key !== G.key)) ai.hist.push([v.tick, G.key, Math.round(G.v), G.why, K[1] ? K[1].key + ' ' + Math.round(K[1].v) : '']);
    ai.goal = G; ai.why = { tick: v.tick, pick: G && G.key, v: G && G.v, why: G && G.why, second: K[1] ? K[1].key : '', v2: K[1] ? K[1].v : 0, table: K.concat(spend).slice(0, 12).map(function (o) { return [o.key, Math.round(o.v)]; }) };
  }
  function findTarget(v, id) {
    if (!id) return null;
    if (id <= 2) return v.bases[id - 1];
    if (id <= 4) { var h = v.heroes[id - 3]; return h && !h.dead ? h : null; }
    if (id < 30) return v.towers[id - 5].hp > 0 ? v.towers[id - 5] : null;
    for (var i = 0; i < v.units.length; i++) if (v.units[i].id === id) return v.units[i];
    return null;
  }
  function aiAct(ai, st) {
    if ((st.tick + ai.side) % 3) return [];   // 每 0.15 秒動一次手，不是每一步都動
    var v = view(st, ai.side); st = null; ai.n = (ai.n || 0) + 1;
    var out = [], s = ai.side, e = 1 - s, sd = v.sides[s], h = v.heroes[s], P = CFG.diff[ai.diff], A = CFG.ai, dir = s ? -1 : 1;
    if (v.over) return out;
    if (h.sp > 0) { var order = ['r', 'q', 'e', 'w']; for (var oi = 0; oi < 4; oi++) if (canLearn(h, order[oi])) { out.push({ s: s, t: 'learn', k: order[oi] }); break; } }
    var eh = v.heroes[e];
    if (eh) ai.es = { x: eh.x, y: eh.y, tk: v.tick }; else if (ai.es && v.tick - ai.es.tk > sec(CFG.lastSeen)) ai.es = null;
    if (v.tick >= ai.next) { ai.next = v.tick + sec(P.think); aiThink(ai, v, out); }
    if (h.dead) { ai.mvKey = ''; return out; }
    var g = ai.goal; if (!g) return out;
    NOELE = g.k !== 'ele';
    var R = h.rad, near = nearestEnemy(v, s, h.x, h.y, 420, 0), tg = null, gx = g.x, gy = g.y, i;
    // 回家：身邊沒敵人又遠，用回城；引導中不動
    if (h.recallT > 0) { if (g.k === 'home' && !near) { NOELE = false; return out; } }
    if (g.k === 'home') {
      if (d2(h.x, h.y, gx, gy) > 900 * 900 && !near && !why(v, s, { t: 'recall', to: g.to })) { out.push({ s: s, t: 'move', x: 0, y: 0 }, { s: s, t: 'recall', to: g.to }); ai.mvKey = 'n'; NOELE = false; return out; }
      if (near && Math.sqrt(d2(h.x, h.y, near.x, near.y)) - near.r <= R) tg = near;
    } else if (g.k === 'point') tg = nearestEnemy(v, s, h.x, h.y, 500, 0, g.x, g.y, 330, true) || (near && near.kind !== 'tower' && near.kind !== 'base' && d2(h.x, h.y, near.x, near.y) < 220 * 220 ? near : null);
    else if (g.k === 'hunt') tg = findTarget(v, g.tid) || near;
    else if (g.k === 'stopEle') { tg = findTarget(v, g.tid); if (tg) { gx = tg.x; gy = tg.y; if (d2(tg.x, tg.y, h.x, h.y) > 420 * 420) tg = null; } else tg = near && near.side === e ? near : null; }   // 看得到象王就直接去打牠，路上不停
    else if (g.k === 'escort') { var T1 = findTarget(v, g.tid); tg = near && !isCamp(near) && near.side !== NEU ? near : null; if (!tg && T1 && d2(T1.x, T1.y, h.x, h.y) < 420 * 420) tg = T1; }
    else if (g.k === 'ele' || g.k === 'horn') {   // 對方來搶就先打人；號角在地上就站著不動
      var EU = g.k === 'ele' ? findTarget(v, v.ele.id) : null;
      tg = eh && d2(eh.x, eh.y, h.x, h.y) < 260 * 260 ? eh : EU && d2(EU.x, EU.y, h.x, h.y) < 420 * 420 ? EU : null;
    }
    else if (g.k === 'defend' && near && (near.side === NEU || isCamp(near))) { tg = null; var nd = 420 * 420; v.units.forEach(function (u) { if (u.side !== e || isCamp(u) || u.hp <= 0) return; var x = d2(u.x, u.y, h.x, h.y); if (x < nd) { nd = x; tg = u; } }); if (!tg && eh && d2(eh.x, eh.y, h.x, h.y) < nd) tg = eh; }   // 回防不管中立兵
    else tg = near || null;
    NOELE = false;
    if (g.k === 'push' && !tg) { var T0 = findTarget(v, g.tid); if (T0 && d2(T0.x, T0.y, h.x, h.y) < 600 * 600) tg = T0; }
    // 塔下：射程內要有 3 名以上自己人先頂著，不然退開
    var danger = null;
    v.towers.forEach(function (t) {
      if (t.side !== e || t.hp <= 0 || d2(t.x, t.y, h.x, h.y) > 400 * 400) return; var c = 0;
      v.units.forEach(function (u) { if (u.side === s && d2(u.x, u.y, t.x, t.y) < 330 * 330) c++; });
      if (c < 4 || h.hp < h.maxhp * 0.3) danger = t; else if (tg && tg.kind === 'hero' && h.hp < h.maxhp * 0.6) tg = near;
    });
    if (danger) { if (tg && d2(tg.x, tg.y, danger.x, danger.y) < 380 * 380) tg = null; if (g.k !== 'home') { gx = h.x - dir * 200; gy = h.y + (B0(v, s).y - h.y) * 0.1; } }
    var mx = 0, my = 0;
    if (tg) {
      var dx = tg.x - h.x, dy = tg.y - h.y, d = Math.sqrt(dx * dx + dy * dy), ang = Math.round(datan2(dy, dx) * 1000) / 1000;
      if (g.k !== 'home' && g.k !== 'horn' && d - tg.r > R * 0.7) { mx = dx; my = dy; }
      if (d - tg.r <= R && h.acd <= 0) {
        var hf = heavyForm(v, h), live = hf.enh ? 6 : hf.f, S0 = CFG.heroes[h.hk].heavy[hf.f];
        if (live >= Math.min(P.chainTo, chainMax(h)) && !(danger && S0.shape === 'dash') && rnd(ai) < P.heavyChance) out.push({ s: s, t: 'cast', k: 'h', a: ang });
        else out.push({ s: s, t: 'attack', a: ang });
      }
      if (ai.n % 3 === 1) SKEYS.forEach(function (k) {
        if (h.sk[k] <= 0 || h.cd[k] > 0) return;
        if (rnd(ai) >= P.skill) return;
        var S = CFG.heroes[h.hk].sk[k], use = false, area = skillArea(h, k, ang);
        if (area) use = hitTest(v, h, area, 0) >= (k === 'r' ? 5 : A.skillMinHits);
        else if (S.type === 'heal') use = h.hp < h.maxhp * 0.6;
        else if (S.type === 'rally') { var ow = 0; v.units.forEach(function (u) { if (u.side === s && !isCamp(u) && d2(u.x, u.y, h.x, h.y) < S.r * S.r) ow++; }); use = ow >= 6 && d < 400; }
        else use = d - tg.r <= R + 30;
        if (S.type === 'back') use = use && h.hp < h.maxhp * 0.5;
        if (S.type === 'dash' && danger) use = false;
        if (use) out.push({ s: s, t: 'cast', k: k, a: ang });
      });
      // 親衛的招：目前這隊用不上就換下一隊
      if (ai.n % 3 === 2 && rnd(ai) < P.skill) {
        var q = sd.squads[sd.cur], use2 = false, a2 = { s: s, t: 'squadSkill', a: ang, x: Math.round(tg.x), y: Math.round(tg.y) };
        if (q && !why(v, s, a2)) {
          var cn = 0, KS = CFG.squad.skill[q.k]; v.units.forEach(function (u) { if (u.side !== s && d2(u.x, u.y, q.k === 'xbow' ? tg.x : h.x, q.k === 'xbow' ? tg.y : h.y) < (q.k === 'xbow' ? KS.r * KS.r : 220 * 220)) cn++; });
          if (q.k === 'xbow') use2 = cn >= 3 || tg.kind === 'hero' || tg.kind === 'ele'; else if (q.k === 'spear') use2 = d < 240 && (cn >= 3 || tg.kind === 'hero');
          else for (i = 0; i < v.towers.length; i++) { var t2 = v.towers[i]; if (t2.side === e && towerOpen(v, t2) && d2(t2.x, t2.y, h.x, h.y) < 360 * 360) use2 = true; }
          if (q.k === 'sapper' && tg.kind === 'base') use2 = true;
        }
        out.push(use2 ? a2 : { s: s, t: 'squadNext' });
      }
    }
    if (!mx && !my && !(tg && g.k !== 'home' && g.k !== 'horn')) { var ax = gx - h.x, ay = gy - h.y; if (ax * ax + ay * ay > 40 * 40) { mx = ax; my = ay; } }
    var key = 'n';
    if (mx || my) { var oc = Math.round(datan2(my, mx) / (Math.PI / 8)); key = String((oc + 16) % 16); mx = Math.round(dcos(oc * Math.PI / 8) * 1000) / 1000; my = Math.round(dsin(oc * Math.PI / 8) * 1000) / 1000; }
    if (key !== ai.mvKey) { ai.mvKey = key; out.push({ s: s, t: 'move', x: key === 'n' ? 0 : mx, y: key === 'n' ? 0 : my }); }
    return out;
  }
  function B0(v, s) { return v.bases[s]; }

  function hash(st) {
    var str = JSON.stringify(st), h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }

  // aiSides: [0,1]＝雙方都交給機器人；opts.diffs＝[玩家方機器人難度, 敵方難度]
  function runGame(seed, aiSides, maxTicks, opts) {
    opts = opts || {};
    var diffs = opts.diffs || ['hard', opts.diff || 'normal'];
    var st = create(seed, { heroes: opts.heroes, squads: opts.squads, diff: diffs[1] });
    var ais = aiSides.map(function (s) { return createAI(s, seed, diffs[s]); }), log = [];
    var lim = maxTicks || sec(CFG.maxTime) + 1;
    while (!st.over && st.tick < lim) {
      var acts = [];
      for (var j = 0; j < ais.length; j++) acts = acts.concat(aiAct(ais[j], st));
      for (j = 0; j < acts.length; j++) { var a = acts[j]; a.tk = st.tick; log.push(a); }
      step(st, acts);
    }
    return { st: st, ais: ais, replay: makeReplay(st, log) };
  }
  function makeReplay(st, log) {
    return { v: 4, seed: st.seed, opts: st.opts, actions: log, result: { tick: st.tick, winner: st.winner, hash: hash(st) } };
  }
  function replayRun(rep, onTick) {
    var st = create(rep.seed, rep.opts), i = 0, A = rep.actions;
    while (!st.over && st.tick < sec(CFG.maxTime) + 1) {
      var acts = [];
      while (i < A.length && A[i].tk === st.tick) acts.push(A[i++]);
      step(st, acts);
      if (onTick) onTick(st);
      if (rep.result && st.tick >= rep.result.tick && !st.over) break;
    }
    return st;
  }

  var Core = { troopLv: troopLv, troopMult: troopMult, unitHpMult: unitHpMult, CFG: CFG, TPS: TPS, HKEYS: HKEYS, SKEYS: SKEYS, create: create, step: step, apply: apply, createAI: createAI, aiAct: aiAct,
    hash: hash, chainMax: chainMax, heavyForm: heavyForm, towerOpen: towerOpen, baseOpen: baseOpen, moraleMult: moraleMult, runGame: runGame, makeReplay: makeReplay, replayRun: replayRun,
    sec: sec, canLearn: canLearn, inFountain: inFountain, xpNeed: xpNeed, skillArea: skillArea,
    NEU: NEU, TKEYS: TKEYS, visible: visible, view: view, sightCircles: sightCircles, techSum: techSum, techCost: techCost, ironRate: ironRate,
    why: why, guardCount: guardCount, squadCount: squadCount, reserveRate: reserveRate, canMuster: canMuster, ownBarracks: ownBarracks, ringOf: ringOf, backed: backed, isAlly: isAlly, isCamp: isCamp, lanePath: lanePath, laneTower: laneTower, openLanes: openLanes, escorted: escorted, onEvent: onEvent, unitMult: unitMult, stepJobs: stepJobs };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else root.Core = Core;
})(this);
