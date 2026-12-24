// 即時對戰 v3 — 純核心（2D 平面邏輯 x,y；3D 只是畫面）。不碰 DOM、不用 Math.random / Date。
// 同一種子＋同一組開局選擇（opts）＋同一串 action → 結果完全相同。node 與瀏覽器共用。
// 三路自動出兵、金錢、經驗升級（上限 18）、QWER、溫泉、回城、叫兵（三路或派給自己）、據點加兵、三名武將、難度。
// v3：每方各自的視野（visible／view）、中立精鐵點（st.mines，守軍 side＝2）、科技（research）。
(function (root) {
  'use strict';
  var CFG = (typeof module !== 'undefined' && module.exports) ? require('./config.js') : root.CFG;
  var TPS = CFG.tps, DT = 1 / TPS;
  var LANES = CFG.map.lanes.length;
  var HKEYS = ['meng', 'gong', 'jun'], SKEYS = ['q', 'w', 'e', 'r'], TKEYS = ['hero', 'troop', 'guard'];
  var NEU = 2;   // 中立方（精鐵點守軍）的 side；st.sides、st.heroes、st.bases 都只有 0、1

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
    return { heroes: [h0, h1], diff: opts.diff || 'normal' };
  }

  function create(seed, opts) {
    seed = seed >>> 0;
    var o = normOpts(seed, opts);
    var st = {
      seed: seed, opts: o, tick: 0, rs: seed ^ 0x5bd1e995, nid: 30,
      over: false, winner: -1, endReason: '', _grid: undefined,
      bases: [], heroes: [], units: [], points: [], mines: [], towers: [],
      sides: [], waveT: sec(3), waves: 0,
      stats: { kills: [0, 0], heroDeaths: [0, 0], heroKills: [0, 0], spawned: [0, 0], towerDmg: [0, 0], baseDmg: [0, 0], towersLost: [0, 0], goldEarned: [0, 0], summons: [0, 0], selfSummons: [0, 0], recalls: [0, 0], research: [0, 0], ironEarned: [0, 0], mineCaps: [0, 0] }
    };
    for (var s = 0; s < 2; s++) {
      var bp = CFG.map.base[s], HC = CFG.heroes[o.heroes[s]];
      st.bases.push({ id: 1 + s, kind: 'base', side: s, x: bp[0], y: bp[1], r: CFG.map.baseR, hp: CFG.base.hp, maxhp: CFG.base.hp, cd: 0, shotT: -99, sx: 0, sy: 0 });
      var h = { id: 3 + s, kind: 'hero', hk: o.heroes[s], side: s, x: bp[0] + (s ? -80 : 80), y: bp[1], r: CFG.hero.r,
        hp: HC.hp, maxhp: HC.hp, dead: false, respawnT: 0, mvx: 0, mvy: 0, face: s ? Math.PI : 0, acd: 0, swing: 0, sweep: 0,
        lv: 1, xp: 0, sp: 1, sk: { q: 0, w: 0, e: 0, r: 0 }, cd: { q: 0, w: 0, e: 0, r: 0 },
        bAtk: 1, bAtkT: 0, bSpd: 1, bSpdT: 0, recallT: 0, fxK: '', fxT: 0, fxX: 0, fxY: 0, fxA: 0,
        atk: 0, aspd: 1, spd: 0, armor: 0, rad: 0, fan: 0 };
      st.heroes.push(h);
      st.sides.push({ gold: CFG.gold.start, iron: 0, tech: { hero: 0, troop: 0, guard: 0 }, tm: {}, morale: 0, gRefT: sec(CFG.guardRefill) });
      recalc(st, s);
      h.hp = h.maxhp;
    }
    CFG.map.points.forEach(function (p) { st.points.push({ x: p[0], y: p[1], prog: 0, owner: -1 }); });
    var TW = CFG.tower, tid = 5;
    for (s = 0; s < 2; s++) for (var l = 0; l < LANES; l++) {
      [['inner', TW.innerAt], ['outer', TW.outerAt]].forEach(function (pr) {
        var p = pointAlong(lanePath(0, l), pr[1]), px = Math.round(p.x + p.nx * TW.off);
        st.towers.push({ id: tid++, kind: 'tower', tier: pr[0], side: s, lane: l, x: s ? CFG.map.w - px : px, y: Math.round(p.y + p.ny * TW.off),
          r: TW.r, hp: TW.hp, maxhp: TW.hp, cd: 0, shotT: -99, sx: 0, sy: 0 });
      });
    }
    for (s = 0; s < 2; s++) refillGuards(st, s);
    CFG.mines.at.forEach(function (m, mi) {
      var n = m.rich ? CFG.mines.richGuards : CFG.mines.guards;
      st.mines.push({ x: m.x, y: m.y, rich: m.rich ? 1 : 0, prog: 0, owner: -1, left: n });
      for (var k = 0; k < n; k++) {
        var a = campAngle(m, k, n), u = spawnUnit(st, NEU, 'camp', m.x + dcos(a) * CFG.mines.ring, m.y + dsin(a) * CFG.mines.ring, -1);
        u.mi = mi; u.slot = k;
      }
    });
    // 每方記住敵塔、敵本營、據點、精鐵點「最後看到」的樣子
    st.seen = [0, 1].map(function () {
      return { bases: st.bases.map(function (b) { return b.hp; }), towers: st.towers.map(function (t) { return t.hp; }),
        points: st.points.map(function () { return { prog: 0, owner: -1 }; }), mines: st.mines.map(function (m) { return { prog: 0, owner: -1, left: m.left }; }) };
    });
    updateSeen(st);
    return st;
  }
  // 守軍站位：左右兩半鏡像，兩邊打起來一樣
  function campAngle(m, k, n) { var a = k * Math.PI * 2 / n; return m.x > CFG.map.w / 2 ? Math.PI - a : a; }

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
    L = st.points; for (i = 0; i < L.length; i++) { o = L[i]; if (o.owner === side && d2(o.x, o.y, x, y) <= r2) return true; }
    L = st.mines; for (i = 0; i < L.length; i++) { o = L[i]; if (o.owner === side && d2(o.x, o.y, x, y) <= r2) return true; }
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
    st.points.concat(st.mines).forEach(function (p) { if (p.owner === side) out.push([p.x, p.y, V.point]); });
    st.units.forEach(function (u) { if (u.side === side && u.hp > 0) out.push([u.x, u.y, V.unit]); });
    return out;
  }
  function updateSeen(st) {
    for (var s = 0; s < 2; s++) {
      var M = st.seen[s], i, o, e = 1 - s, G = makeGrid(st.units, s);
      if (M.bases[e] !== st.bases[e].hp && seesPoint(st, s, st.bases[e].x, st.bases[e].y, G)) M.bases[e] = st.bases[e].hp;
      M.bases[s] = st.bases[s].hp;
      for (i = 0; i < st.towers.length; i++) { o = st.towers[i]; if (M.towers[i] !== o.hp && (o.side === s || seesPoint(st, s, o.x, o.y, G))) M.towers[i] = o.hp; }
      for (i = 0; i < st.points.length; i++) { o = st.points[i]; var a = M.points[i]; if ((a.prog !== o.prog || a.owner !== o.owner) && seesPoint(st, s, o.x, o.y, G)) { a.prog = o.prog; a.owner = o.owner; } }
      for (i = 0; i < st.mines.length; i++) { o = st.mines[i]; var b = M.mines[i]; if ((b.prog !== o.prog || b.owner !== o.owner || b.left !== o.left) && seesPoint(st, s, o.x, o.y, G)) { b.prog = o.prog; b.owner = o.owner; b.left = o.left; } }
    }
  }
  // side 這一方知道的全部東西。形狀和 st 一樣，看不到的敵將是 null、看不到的兵不在 units 裡、
  // 敵塔／敵本營／據點／精鐵點位置一直在，看不到時數值是最後看到的（vis: false）。敵方的金、精鐵、科技不給。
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
    v.points = st.points.map(function (p, i) { var vis = seesPoint(st, side, p.x, p.y, G), o = vis ? p : M.points[i]; return { x: p.x, y: p.y, prog: o.prog, owner: o.owner, vis: vis }; });
    v.mines = st.mines.map(function (p, i) { var vis = seesPoint(st, side, p.x, p.y, G), o = vis ? p : M.mines[i]; return { x: p.x, y: p.y, rich: p.rich, prog: o.prog, owner: o.owner, left: o.left, vis: vis }; });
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
  function ironRate(st, s) { var n = 0; st.mines.forEach(function (m) { if (m.owner === s) n += m.rich ? CFG.mines.richIron : CFG.mines.iron; }); return n; }
  // 不能叫兵的原因（''＝可以）。畫面的按鈕提示和 core 用同一份
  function summonBlock(st, s, k, lane) {
    var h = st.heroes[s];
    if (lane !== 'self' && !(lane >= 0 && lane < LANES)) return '沒有這一路';
    if (h.dead) return '陣亡中';
    if (!inFountain(st, h)) return '要在主堡溫泉裡';
    if (st.sides[s].gold < CFG.summon[k].cost) return '金不夠';
    if (lane === 'self' && guardCount(st, s) + CFG.summon[k].n > guardCap(st, s)) return '親衛滿了（' + guardCount(st, s) + '／' + guardCap(st, s) + '），放不下 ' + CFG.summon[k].n + ' 名';
    return '';
  }

  // ---- 英雄數值：等級＋科技重算（研究、升級時呼叫） ----
  function recalc(st, s) {
    var h = st.heroes[s], HC = CFG.heroes[h.hk], X = CFG.xp, lvAdd = h.lv - 1;
    var hp = HC.hp + X.hpPerLv * lvAdd + techSum(st, s, 'hp'), old = h.maxhp || hp;
    h.maxhp = hp; if (h.hp > 0) h.hp = Math.min(hp, h.hp + Math.max(0, hp - old));
    h.atk = HC.atk.dmg + X.atkPerLv * lvAdd + techSum(st, s, 'atk');
    h.aspd = 1 + techSum(st, s, 'aspd'); h.spd = HC.speed; h.armor = Math.min(0.6, techSum(st, s, 'armor')); h.rad = HC.atk.radius; h.fan = HC.atk.fan;
  }
  function xpNeed(lv) { return CFG.xp.needBase + CFG.xp.needPerLv * lv; }
  function addXp(st, s, v) {
    var h = st.heroes[s], X = CFG.xp;
    if (h.lv >= X.maxLv) return;
    h.xp += v;
    while (h.lv < X.maxLv && h.xp >= xpNeed(h.lv)) { h.xp -= xpNeed(h.lv); h.lv++; h.sp++; recalc(st, s); }
    if (h.lv >= X.maxLv) h.xp = 0;
  }
  function addGold(st, s, v) { st.sides[s].gold += v; st.stats.goldEarned[s] += v; }
  function inFountain(st, h) { var b = st.bases[h.side], R = CFG.fountain.r; return !h.dead && d2(h.x, h.y, b.x, b.y) <= R * R; }
  function canLearn(h, k) {
    if (h.sp <= 0 || SKEYS.indexOf(k) < 0) return false;
    var cur = h.sk[k];
    if (cur >= CFG.skillMax[k]) return false;
    if (k === 'r') return h.lv >= CFG.rNeed[cur];
    return cur < Math.ceil(h.lv / 2);
  }

  function spawnUnit(st, side, type, x, y, lane) {
    var c = CFG.units[type];
    var u = { id: st.nid++, kind: type, side: side, x: x, y: y, r: c.r, hp: c.hp, maxhp: c.hp, gd: type === 'guard' ? 1 : 0, lane: lane, wp: 1, cd: 0, tg: 0, slot: 0, bT: 0, bM: 1 };
    if (side !== NEU) { u.hp = u.maxhp = c.hp * unitHpMult(st, u); st.stats.spawned[side]++; }
    st.units.push(u);
    return u;
  }
  // 科技加的兵血倍率：所有兵吃部隊線，親衛隊（gd）再吃親衛線
  function unitHpMult(st, u) { return 1 + techSum(st, u.side, 'tHp') + (u.gd ? techSum(st, u.side, 'gHp') : 0); }
  function guardCap(st, side) { return CFG.guards.cap + techSum(st, side, 'cap'); }
  function guardCount(st, side) { var n = 0; st.units.forEach(function (u) { if (u.gd && u.side === side && u.hp > 0) n++; }); return n; }
  function refillGuards(st, side) {
    var have = {};
    st.units.forEach(function (u) { if (u.kind === 'guard' && u.side === side && u.hp > 0) have[u.slot] = 1; });
    var h = st.heroes[side], room = guardCap(st, side) - guardCount(st, side);
    for (var i = 0; i < CFG.guards.count; i++) if (!have[i] && room-- > 0) {
      var g = spawnUnit(st, side, 'guard', h.x, h.y, -1); g.slot = i; st.stats.spawned[side]--;
    }
  }

  function moraleMult(st, s) { return s === NEU ? 1 : 1 + CFG.morale.effect * st.sides[s].morale; }
  function addMorale(st, s, v) { var M = CFG.morale.max, sd = st.sides[s]; sd.morale = Math.max(-M, Math.min(M, sd.morale + v)); }

  // ---- 傷害 ----  how：'tower'／'base'／'hero'／'guard'（記統計、給錢、士氣用）
  function damage(st, t, amt, src, how) {   // src：0／1，或 2＝中立守軍打的（不記統計、不給錢）
    if (t.hp <= 0 || (t.kind === 'hero' && t.dead)) return;
    if (t.kind === 'hero') { amt *= 1 - t.armor; t.recallT = 0; }   // 受傷中斷回城
    if (t.kind === 'base') amt *= Math.max(CFG.base.siegeMin, st.tick / TPS / 60 / CFG.base.siegeFullMin);
    if (how === 'tower') st.stats.towerDmg[src] += Math.min(amt, t.hp);
    else if (how === 'base') st.stats.baseDmg[src] += Math.min(amt, t.hp);
    t.hp -= amt;
    if (t.hp > 0) return;
    t.hp = 0;
    if (t.side === NEU) st.mines[t.mi].left--;
    var G = CFG.gold, X = CFG.xp;
    if (t.kind === 'tower') {
      st.stats.towersLost[t.side]++;
      addGold(st, src, G.tower); addXp(st, src, X.tower);
      addMorale(st, src, CFG.morale.tower); addMorale(st, t.side, -CFG.morale.towerLost);
    } else if (t.kind === 'base') {
      st.over = true; st.winner = 1 - t.side; st.endReason = 'base';
    } else if (t.kind === 'hero') {
      t.dead = true; t.respawnT = sec(CFG.hero.respawnBase + CFG.hero.respawnPerLv * t.lv); t.mvx = t.mvy = 0; t.recallT = 0;
      st.stats.heroDeaths[t.side]++; addMorale(st, t.side, -CFG.morale.heroKilled);
      if (src === NEU) return;
      st.stats.heroKills[src]++;
      addGold(st, src, G.hero); addXp(st, src, X.heroBase + X.heroPerLv * t.lv);
      addMorale(st, src, CFG.morale.heroKill);
    } else if (src !== NEU) {
      var camp = t.side === NEU;
      st.stats.kills[src]++;
      addGold(st, src, camp ? G.camp : (how === 'hero' || how === 'guard') ? G.heroCut : G.unitKill);
      var eh = st.heroes[src];
      if (!eh.dead && d2(eh.x, eh.y, t.x, t.y) <= X.unitRange * X.unitRange) addXp(st, src, camp ? X.camp : X.unit);
      if (how === 'hero') addMorale(st, src, CFG.morale.heroCut);
    }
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
      u = L[i]; if (u.side === side || u.hp <= 0) continue;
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
  // 兵的攻擊／移速倍率：士氣 × 科技 × 號令
  function unitMult(st, u, what) {
    if (u.side === NEU) return 1;
    var m = moraleMult(st, u.side) * (u.bT > 0 ? u.bM : 1);
    if (what === 'spd') return m * (1 + techSum(st, u.side, 'tSpd'));
    if (what === 'cd') return m;   // 攻速只吃士氣和號令，科技的移速不算進來
    return m * (1 + techSum(st, u.side, 'tDmg') + (u.gd ? techSum(st, u.side, 'gDmg') : 0));
  }
  function engage(st, u, c, t) {
    var dist = Math.sqrt(d2(u.x, u.y, t.x, t.y)) - t.r - u.r, sm = unitMult(st, u, 'spd');
    u.fx = t.x; u.fy = t.y;
    if (dist <= c.range) {
      if (u.cd <= 0) {
        damage(st, t, c.dmg * unitMult(st, u, 'dmg') * (t.kind === 'base' ? CFG.unitBuildingMult : 1), u.side, u.gd ? 'guard' : '');
        u.cd = sec(c.cd / unitMult(st, u, 'cd')); u.atkT = 3;
      }
    } else moveToward(u, t.x, t.y, (u.gd ? CFG.units.guard.speed : c.speed) * sm);   // 派給自己的重步／弩兵用親衛的腳程
  }
  function updateLaneUnit(st, u) {
    var c = CFG.units[u.kind];
    if (u.tg === 0 || (st.tick + u.id) % 5 === 0 || !byId(st, u.tg)) {
      var t = nearestEnemy(st, u.side, u.x, u.y, c.aggro, CFG.vision.unit);
      u.tg = t ? t.id : 0;
    }
    var tg = u.tg ? byId(st, u.tg) : null;
    if (tg) { engage(st, u, c, tg); return; }
    u.tg = 0;
    var path = lanePath(u.side, u.lane);
    var w = path[Math.min(u.wp, path.length - 1)];
    if (moveToward(u, w[0], w[1] + ((u.id % 7) - 3) * 6, c.speed * unitMult(st, u, 'spd')) && u.wp < path.length - 1) u.wp++;
  }
  function updateGuard(st, u) {
    var c = CFG.units[u.kind], G = CFG.guards, h = st.heroes[u.side], b = st.bases[u.side];
    var ax = h.dead ? b.x : h.x, ay = h.dead ? b.y : h.y;
    if (u.tg === 0 || (st.tick + u.id) % 5 === 0 || !byId(st, u.tg)) {
      var t = nearestEnemy(st, u.side, u.x, u.y, c.aggro + 100, CFG.vision.unit, ax, ay, G.followFight);
      u.tg = t ? t.id : 0;
    }
    var tg = u.tg ? byId(st, u.tg) : null;
    if (tg && d2(tg.x, tg.y, ax, ay) <= (G.followFight + 60) * (G.followFight + 60)) { engage(st, u, c, tg); return; }
    u.tg = 0;
    var inner = u.slot < G.count, a = inner ? u.slot * Math.PI * 2 / G.count : (u.slot - G.count) * Math.PI * 2 / 12 + (u.slot >= G.count + 12 ? 0.26 : 0), rg = inner ? G.ring : u.slot >= G.count + 12 ? G.ring2 + 35 : G.ring2;
    moveToward(u, ax + (u.side ? -1 : 1) * dcos(a) * rg, ay + dsin(a) * rg, CFG.units.guard.speed * (1 + techSum(st, u.side, 'tSpd')));
  }
  // 中立守軍：只打靠近精鐵點的人，沒目標就走回站位；離點最遠 leash
  function updateCamp(st, u) {
    var c = CFG.units.camp, M = CFG.mines, m = st.mines[u.mi];
    if (u.tg === 0 || (st.tick + u.id) % 5 === 0 || !byId(st, u.tg)) {
      var t = nearestEnemy(st, NEU, u.x, u.y, c.aggro, 0, m.x, m.y, M.leash + c.range, true);
      u.tg = t ? t.id : 0;
    }
    var tg = u.tg ? byId(st, u.tg) : null;
    if (tg) { engage(st, u, c, tg); leash(m, u); return; }
    var a = campAngle(m, u.slot, m.rich ? M.richGuards : M.guards);
    moveToward(u, m.x + dcos(a) * M.ring, m.y + dsin(a) * M.ring, c.speed);
  }
  function leash(m, u) {
    var dx = u.x - m.x, dy = u.y - m.y, d = Math.sqrt(dx * dx + dy * dy), L = CFG.mines.leash;
    if (d > L) { u.x = m.x + dx / d * L; u.y = m.y + dy / d * L; }
  }

  // ---- 英雄打擊：test(t) 判斷目標在不在範圍內，一次打所有在範圍內的敵人 ----
  function hitTest(st, h, test, dmg) {
    var n = 0, L = st.units, i;
    for (i = 0; i < L.length; i++) { var u = L[i]; if (u.side !== h.side && u.hp > 0 && test(u)) { if (dmg) damage(st, u, dmg, h.side, 'hero'); n++; } }
    var eh = st.heroes[1 - h.side];   // view() 裡看不到的敵將是 null
    if (eh && !eh.dead && test(eh)) { if (dmg) damage(st, eh, dmg * CFG.hero.heroDmgMult, h.side, 'hero'); n += 3; }   // 敵將算 3 個（AI 判斷放不放技能用）
    for (i = 0; i < st.towers.length; i++) { var tw = st.towers[i]; if (tw.side !== h.side && towerOpen(st, tw) && test(tw)) { if (dmg) damage(st, tw, dmg * CFG.hero.towerMult, h.side, 'hero'); n++; } }
    var eb = st.bases[1 - h.side];
    if (baseOpen(st, 1 - h.side) && test(eb)) { if (dmg) damage(st, eb, dmg * CFG.hero.buildingMult, h.side, 'hero'); n++; }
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
  function heroAtkDmg(h) { return h.atk * (h.bAtkT > 0 ? h.bAtk : 1); }
  function heroAttack(st, h, ang) {
    h.face = ang; h.acd = sec(CFG.heroes[h.hk].atk.cd / (h.aspd * (h.bSpdT > 0 ? h.bSpd : 1))); h.swing = 4; h.recallT = 0;
    hitTest(st, h, fanTest(h.x, h.y, h.rad, h.fan, ang), heroAtkDmg(h));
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
  function castSkill(st, h, k, ang) {
    var S = CFG.heroes[h.hk].sk[k], lv = h.sk[k], i = lv - 1, c = dcos(ang), s = dsin(ang);
    h.face = ang; h.cd[k] = sec(S.cd); h.recallT = 0;
    h.fxK = k; h.fxT = 12; h.fxA = ang; h.fxX = h.x; h.fxY = h.y;
    var area = skillArea(h, k, ang);
    switch (S.type) {
      case 'aoe': h.fxX = h.x + c * S.off; h.fxY = h.y + s * S.off; hitTest(st, h, area, S.dmg[i]); break;
      case 'fan': case 'line': hitTest(st, h, area, S.dmg[i]); break;
      case 'dash': h.x += c * S.dist; h.y += s * S.dist; clampMap(h); h.fxX = h.x; h.fxY = h.y; hitTest(st, h, area, S.dmg[i]); break;
      case 'back': hitTest(st, h, area, S.dmg[i]); h.x -= c * S.dist; h.y -= s * S.dist; clampMap(h); break;
      case 'buffAtk': h.bAtk = S.mult[i]; h.bAtkT = sec(S.dur); break;
      case 'buffSpd': h.bSpd = S.mult[i]; h.bSpdT = sec(S.dur); break;
      case 'heal': {
        h.hp = Math.min(h.maxhp, h.hp + h.maxhp * S.pct[i]);
        st.units.forEach(function (u) { if (u.side === h.side && u.gd) u.hp = Math.min(u.maxhp, u.hp + u.maxhp * S.pct[i] * 2); });
        break;
      }
      case 'rally': {
        var R2 = S.r * S.r;
        st.units.forEach(function (u) { if (u.side === h.side && d2(u.x, u.y, h.x, h.y) <= R2) { u.bT = sec(S.dur); u.bM = S.mult[i]; } });
        break;
      }
    }
    if (k === 'q' || k === 'r') h.sweep = 8;
  }

  function towerFire(st, t, R, dmg, cdSec, how) {
    if (t.cd > 0) { t.cd--; return; }
    var side = t.side, best = null, bd = (R + 12) * (R + 12), i, u, dd, L = st.units;
    for (i = 0; i < L.length; i++) { u = L[i]; if (u.side === side || u.hp <= 0) continue; dd = d2(t.x, t.y, u.x, u.y); if (dd < bd && visible(st, side, u)) { bd = dd; best = u; } }
    var h = st.heroes[1 - side];
    if (!best && !h.dead) { dd = d2(t.x, t.y, h.x, h.y); if (dd < (R + h.r) * (R + h.r) && visible(st, side, h)) best = h; }
    if (!best) return;
    t.cd = sec(cdSec); t.shotT = st.tick; t.sx = Math.round(best.x); t.sy = Math.round(best.y); t.tgId = best.id;
    damage(st, best, dmg, side, how);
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
        var o = obs[k], ex = u.x - o.x, ey = u.y - o.y, r2 = u.r + o.r, e2 = ex * ex + ey * ey;
        if (e2 >= r2 * r2 || e2 < 0.01) continue;
        var e = Math.sqrt(e2); u.x = o.x + ex / e * r2; u.y = o.y + ey / e * r2;
      }
      if (u.x < 5) u.x = 5; if (u.x > CFG.map.w - 5) u.x = CFG.map.w - 5; if (u.y < 5) u.y = 5; if (u.y > CFG.map.h - 5) u.y = CFG.map.h - 5;
      if (u.side === NEU) leash(st.mines[u.mi], u);
    }
  }

  // ---- 套用 action ----
  // {s, t:'move',x,y} {t:'attack',a} {t:'cast',k,a} {t:'learn',k} {t:'research',k:'hero'|'troop'|'guard'} {t:'summon',k,lane:0|1|2|'self'} {t:'recall'}
  function apply(st, a) {
    var s = a.s; if (s !== 0 && s !== 1) return false;
    var sd = st.sides[s], h = st.heroes[s];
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
        if (h.dead || SKEYS.indexOf(a.k) < 0 || h.sk[a.k] <= 0 || h.cd[a.k] > 0) return false;
        castSkill(st, h, a.k, +a.a || 0); return true;
      case 'learn':
        if (!canLearn(h, a.k)) return false;
        h.sk[a.k]++; h.sp--; return true;
      case 'research': {   // 任何地方、陣亡時都能研究
        if (TKEYS.indexOf(a.k) < 0) return false;
        var tc = techCost(st, s, a.k);
        if (!tc || sd.iron < tc) return false;
        sd.iron -= tc; sd.tech[a.k]++; techRecalc(sd); st.stats.research[s]++;
        recalc(st, s);
        st.units.forEach(function (u) { if (u.side !== s || u.hp <= 0) return; var m = CFG.units[u.kind].hp * unitHpMult(st, u); u.hp += m - u.maxhp; u.maxhp = m; });
        return true;
      }
      case 'summon': {
        var sm = CFG.summon[a.k], self = a.lane === 'self', ln = a.lane | 0;
        if (!sm || summonBlock(st, s, a.k, a.lane)) return false;
        sd.gold -= sm.cost; st.stats.summons[s]++;
        if (self) {   // 派給自己：編進親衛隊外圈，死了不免費補
          var used = {}, sl = CFG.guards.count, got = 0;
          st.stats.selfSummons[s]++;
          st.units.forEach(function (u) { if (u.gd && u.side === s && u.hp > 0) used[u.slot] = 1; });
          for (; got < sm.n; sl++) if (!used[sl]) {
            var an = got * Math.PI * 2 / sm.n, g = spawnUnit(st, s, a.k, h.x + dcos(an) * CFG.guards.ring2, h.y + dsin(an) * CFG.guards.ring2, -1);
            g.gd = 1; g.summoned = 1; g.slot = sl; g.hp = g.maxhp = CFG.units[a.k].hp * unitHpMult(st, g); got++;
          }
          return true;
        }
        var bp = st.bases[s];
        for (var i = 0; i < sm.n; i++) { var u = spawnUnit(st, s, a.k, bp.x + (s ? -40 : 40), bp.y + (i - sm.n / 2) * 14, ln); u.summoned = 1; }
        return true;
      }
      case 'recall':
        if (h.dead || h.recallT > 0 || inFountain(st, h)) return false;
        h.recallT = sec(CFG.recall); h.mvx = h.mvy = 0; return true;
    }
    return false;
  }

  // ---- 一步 ----
  function step(st, actions) {
    if (st.over) return st;
    var i, s;
    var first = rnd(st) < 0.5 ? 1 : 0;
    if (actions) for (var pass = 0; pass < 2; pass++) for (i = 0; i < actions.length; i++) if (actions[i].s === (pass ? 1 - first : first)) apply(st, actions[i]);

    for (var hs = 0; hs < 2; hs++) {
      s = first ? 1 - hs : hs;
      var h = st.heroes[s];
      if (h.swing > 0) h.swing--; if (h.sweep > 0) h.sweep--; if (h.fxT > 0) h.fxT--;
      if (h.dead) {
        if (--h.respawnT <= 0) {
          var b = st.bases[s];
          h.dead = false; h.hp = h.maxhp; h.x = b.x + (s ? -80 : 80); h.y = b.y; h.acd = 0;
          refillGuards(st, s);
        }
        continue;
      }
      if (h.acd > 0) h.acd--;
      SKEYS.forEach(function (k) { if (h.cd[k] > 0) h.cd[k]--; });
      if (h.bAtkT > 0) h.bAtkT--; if (h.bSpdT > 0) h.bSpdT--;
      if (inFountain(st, h) && h.hp < h.maxhp) h.hp = Math.min(h.maxhp, h.hp + h.maxhp * CFG.fountain.perSec * DT);
      if (h.recallT > 0 && --h.recallT <= 0) {
        var hb = st.bases[s]; h.x = hb.x + (s ? -80 : 80); h.y = hb.y; h.mvx = h.mvy = 0; st.stats.recalls[s]++;
        st.units.forEach(function (u) { if (u.gd && u.side === s) { u.x = h.x; u.y = h.y; u.tg = 0; } });
      }
      if (h.mvx || h.mvy) {
        h.x += h.mvx * h.spd * DT; h.y += h.mvy * h.spd * DT; clampMap(h);
      }
      if (st.over) break;
    }
    var NU = st.units.length;
    st._grid = makeGrid(st.units);
    for (var ii = 0; ii < NU; ii++) {
      i = first ? NU - 1 - ii : ii;
      var u = st.units[i]; if (u.hp <= 0) continue;
      if (u.cd > 0) u.cd--; if (u.atkT > 0) u.atkT--; if (u.bT > 0) u.bT--;
      if (u.side === NEU) updateCamp(st, u); else if (u.gd) updateGuard(st, u); else updateLaneUnit(st, u);
      if (st.over) break;
    }
    st._grid = undefined;   // 不留在狀態裡（JSON、雜湊都不含）
    var NT = st.towers.length;
    for (ii = 0; ii < NT && !st.over; ii++) { var tw = st.towers[first ? NT - 1 - ii : ii]; if (tw.hp > 0) towerFire(st, tw, CFG.tower.range, CFG.tower.dmg, CFG.tower.cd, 'tower'); }
    for (ii = 0; ii < 2 && !st.over; ii++) towerFire(st, st.bases[first ? 1 - ii : ii], CFG.baseAtk.range, CFG.baseAtk.dmg, CFG.baseAtk.cd, 'base');
    st.units = st.units.filter(function (u) { return u.hp > 0; });
    separate(st);
    for (s = 0; s < 2; s++) {
      var sdm = st.sides[s];
      if (sdm.morale > 0) sdm.morale = Math.max(0, sdm.morale - CFG.morale.decay * DT); else if (sdm.morale < 0) sdm.morale = Math.min(0, sdm.morale + CFG.morale.decay * DT);
      if (!st.heroes[s].dead && --sdm.gRefT <= 0) {
        sdm.gRefT = sec(CFG.guardRefill);
        var have = {}, room = Math.min(1 + techSum(st, s, 'refill'), guardCap(st, s) - guardCount(st, s));
        st.units.forEach(function (u) { if (u.kind === 'guard' && u.side === s) have[u.slot] = 1; });
        for (var gi = 0; gi < CFG.guards.count && room > 0; gi++) if (!have[gi]) {
          var bb = st.bases[s], ng = spawnUnit(st, s, 'guard', bb.x + (s ? -70 : 70), bb.y, -1); ng.slot = gi; st.stats.spawned[s]--; room--;
        }
      }
    }
    var R2 = CFG.point.r * CFG.point.r, rate = CFG.point.rate * DT;
    st.points.forEach(function (p, i) { capture(p, i, 'points'); });
    st.mines.forEach(function (p, i) { if (p.left <= 0) capture(p, i, 'mines'); });   // 守軍清光才佔得動
    function capture(p, i, list) {
      var c = [0, 0, 0], was = p.owner;   // 第 3 格是中立方，不參與佔領
      st.units.forEach(function (u) { if (d2(u.x, u.y, p.x, p.y) <= R2) c[u.side]++; });
      st.heroes.forEach(function (h) { if (!h.dead && d2(h.x, h.y, p.x, p.y) <= R2) c[h.side]++; });
      if (c[0] > 0 && c[1] === 0) p.prog = Math.min(100, p.prog + rate);
      else if (c[1] > 0 && c[0] === 0) p.prog = Math.max(-100, p.prog - rate);
      if (p.prog >= 100) p.owner = 0; else if (p.prog <= -100) p.owner = 1;
      else if ((p.owner === 0 && p.prog <= 0) || (p.owner === 1 && p.prog >= 0)) p.owner = -1;
      if (p.owner === was) return;
      if (was >= 0) { st.seen[was][list][i].owner = p.owner; st.seen[was][list][i].prog = p.prog; }   // 自己的點被搶走一定知道
      if (list === 'mines' && p.owner >= 0) st.stats.mineCaps[p.owner]++;
    }
    // 收入與經驗（每秒結算一次，避免小數金錢）
    if (st.tick % TPS === 0) for (s = 0; s < 2; s++) {
      var owned = 0;
      st.points.forEach(function (p) { if (p.owner === s) owned++; });
      addGold(st, s, CFG.gold.perSec + owned * CFG.point.gold);
      if (!st.heroes[s].dead) addXp(st, s, CFG.xp.perSec);
      var fe = ironRate(st, s); st.sides[s].iron += fe; st.stats.ironEarned[s] += fe;   // 精鐵唯一來源
    }
    // 出兵：每路 inf＋成長＋據點加兵＋科技、arc
    if (--st.waveT <= 0) {
      st.waveT = sec(CFG.wave.every); st.waves++;
      var W = CFG.wave, grow = Math.min(W.growMax, Math.floor(st.tick / sec(W.growEvery)));
      for (var s2 = 0; s2 < 2; s2++) for (var l = 0; l < LANES; l++) {
        s = (st.waves & 1) ? 1 - s2 : s2;
        var nInf = W.inf + grow + (st.points[l].owner === s ? CFG.point.extraInf : 0) + techSum(st, s, 'wave'), n = nInf + W.arc;
        for (var k = 0; k < n; k++) {
          var bp = st.bases[s], J = W.jitter;
          spawnUnit(st, s, k < nInf ? 'inf' : 'arc', bp.x + (rnd(st) * 2 - 1) * J, bp.y + (rnd(st) * 2 - 1) * J, l);
        }
      }
    }
    updateSeen(st);
    st.tick++;
    if (!st.over && st.tick >= sec(CFG.maxTime)) {
      st.over = true; st.endReason = 'timeout';
      var a0 = st.bases[0].hp, a1 = st.bases[1].hp;
      st.winner = a0 > a1 ? 0 : a1 > a0 ? 1 : -1;
    }
    return st;
  }

  // ---- 英雄機器人（電腦敵將＋sim 裡替玩家方下）：只透過 action，自帶 PRNG ----
  // diff：easy／normal／hard（CFG.diff）。aiAct 第一行就把 st 換成 view()，之後只讀 view：看不到的敵人它也不知道。
  function createAI(side, seed, diff) {
    return { side: side, diff: CFG.diff[diff] ? diff : 'normal', rs: ((seed >>> 0) ^ (side ? 0x27d4eb2f : 0x165667b1)) | 0,
      mvKey: '', tgId: 0, goal: null, retreat: 0, sumK: 0, mi: -1, miT: 0, miNext: sec(5), es: null };   // mi：正在打的精鐵點；es：敵將最後看到的位置
  }
  function findTarget(v, id) {
    if (!id) return null;
    if (id <= 2) return v.bases[id - 1];
    if (id <= 4) { var h = v.heroes[id - 3]; return h && !h.dead ? h : null; }
    if (id < 30) return v.towers[id - 5].hp > 0 ? v.towers[id - 5] : null;
    for (var i = 0; i < v.units.length; i++) if (v.units[i].id === id) return v.units[i];
    return null;
  }
  // 選精鐵點：近的優先，中央（2 倍產量）和敵人手上的加分
  function pickMine(v, s, h) {
    var best = -1, bs = CFG.ai.mineFar;
    v.mines.forEach(function (m, i) {
      if (m.owner === s) return;
      var sc = Math.sqrt(d2(h.x, h.y, m.x, m.y)) - (m.rich ? 250 : 0) - (m.owner === 1 - s ? 200 : 0);
      if (sc < bs) { bs = sc; best = i; }
    });
    return best;
  }
  function nextTech(v, s, hk) {
    var T = v.sides[s].tech, c = { hero: 0, troop: 0, guard: 0 }, L = CFG.techOrder[hk];
    for (var i = 0; i < L.length; i++) if (++c[L[i]] > T[L[i]]) return L[i];
    return '';
  }
  function aiAct(ai, st) {
    var v = view(st, ai.side); st = null;
    var out = [], s = ai.side, sd = v.sides[s], h = v.heroes[s], D = CFG.diff[ai.diff], A = CFG.ai, e = 1 - s;
    if (v.over) return out;
    // 點技能：R 優先，其次 Q、E、W
    if (h.sp > 0) { var order = ['r', 'q', 'e', 'w']; for (var oi = 0; oi < 4; oi++) if (canLearn(h, order[oi])) { out.push({ s: s, t: 'learn', k: order[oi] }); break; } }
    // 研究：照武將的順序，精鐵夠就研究（陣亡也行）
    if (v.tick % 20 === 10) { var tk = nextTech(v, s, h.hk); if (tk && sd.iron >= techCost(v, s, tk)) out.push({ s: s, t: 'research', k: tk }); }
    var eh = v.heroes[e];
    if (eh) ai.es = { x: eh.x, y: eh.y, tk: v.tick, hp: eh.hp / eh.maxhp };
    else if (ai.es && v.tick - ai.es.tk > sec(CFG.lastSeen)) ai.es = null;
    if (h.dead) { ai.mvKey = ''; ai.retreat = 0; ai.mi = -1; return out; }
    var home = inFountain(v, h);
    // 在溫泉：叫兵。親衛隊放得下就先派給自己（出門打精鐵點、打架用），放不下叫到我方兵最少的那一路
    if (home && D.summon && v.tick % 10 === 0 && sd.gold >= CFG.summon.heavy.cost) {
      var sk = ai.sumK ? 'xbow' : 'heavy', dest = 'self';
      if (summonBlock(v, s, sk, 'self')) {
        var cnt = [0, 0, 0]; dest = 0;
        v.units.forEach(function (u) { if (u.side === s && u.lane >= 0) cnt[u.lane]++; });
        for (var l = 1; l < LANES; l++) if (cnt[l] < cnt[dest]) dest = l;
      }
      out.push({ s: s, t: 'summon', k: sk, lane: dest }); ai.sumK = 1 - ai.sumK;
    }
    if (h.hp < h.maxhp * D.retreatAt) ai.retreat = 1;
    else if (h.hp >= h.maxhp * A.backAt) ai.retreat = 0;
    // 困難：存夠錢、身邊沒敵人 → 回城叫兵
    if (!ai.retreat && D.recall && !home && ai.mi < 0 && sd.gold >= A.goHomeGold && !nearestEnemy(v, s, h.x, h.y, 450)) ai.retreat = 2;
    if (ai.retreat === 2 && home) ai.retreat = 0;
    // 精鐵點任務：沒任務時每隔 mineEvery 秒挑一個；佔到、太久、要撤退就結束
    if (ai.mi >= 0 && (ai.retreat || v.mines[ai.mi].owner === s || v.tick - ai.miT > sec(A.mineGiveUp))) { ai.mi = -1; ai.miNext = v.tick + sec(D.mineEvery); ai.tgId = 0; }
    // 收尾：敵方主堡打得到、最後看到的血不多 → 不去打點，直接去拆主堡
    var fin = baseOpen(v, e) && v.bases[e].hp < v.bases[e].maxhp * A.finishAt;
    if (fin && ai.mi >= 0) { ai.mi = -1; ai.tgId = 0; }
    if (ai.mi < 0 && !fin && !ai.retreat && v.tick >= ai.miNext && v.tick % 20 === 0 && h.hp >= h.maxhp * A.mineHp) { ai.mi = pickMine(v, s, h); ai.miT = v.tick; ai.tgId = 0; }
    if (ai.retreat) {
      ai.tgId = 0;
      var near = nearestEnemy(v, s, h.x, h.y, 450);
      if (D.recall && !near && !home) {
        if (h.recallT <= 0) out.push({ s: s, t: 'recall' });
        if (ai.mvKey !== 'n') { ai.mvKey = 'n'; out.push({ s: s, t: 'move', x: 0, y: 0 }); }
        return out;
      }
      ai.goal = [v.bases[s].x + (s ? -60 : 60), v.bases[s].y];
    } else if (v.tick % sec(D.retarget) === 0 || !ai.tgId) {
      ai.tgId = 0; ai.goal = null;
      var brave = h.hp > h.maxhp * 0.4, t, m = ai.mi >= 0 ? v.mines[ai.mi] : null;
      if (eh && brave && d2(h.x, h.y, eh.x, eh.y) < (m ? 350 * 350 : D.hunt * D.hunt)) ai.tgId = eh.id;
      else if (m) {   // 先清守軍（和站在點上的敵兵），再站上去
        t = nearestEnemy(v, s, h.x, h.y, 500, 0, m.x, m.y, CFG.mines.leash, true);
        if (t) ai.tgId = t.id; else ai.goal = [m.x, m.y];
      } else if (fin) {
        if (d2(h.x, h.y, v.bases[e].x, v.bases[e].y) < 350 * 350) ai.tgId = v.bases[e].id; else ai.goal = [v.bases[e].x, v.bases[e].y];
      } else {
        t = nearestEnemy(v, s, h.x, h.y, 700);
        if (t) ai.tgId = t.id;
        else if (ai.es && brave && ai.es.hp < 0.5 && d2(h.x, h.y, ai.es.x, ai.es.y) > 80 * 80 && d2(h.x, h.y, ai.es.x, ai.es.y) < D.hunt * D.hunt) ai.goal = [ai.es.x, ai.es.y];   // 殘血敵將剛跑進迷霧：追到最後看到的地方
        else {
          var bp = null, bd = 1e18;
          v.points.forEach(function (p) { if (p.owner !== s) { var dd = d2(h.x, h.y, p.x, p.y); if (dd < bd) { bd = dd; bp = p; } } });
          ai.goal = bp ? [bp.x, bp.y] : [v.bases[e].x, v.bases[e].y];
        }
      }
    }
    var tg = ai.retreat ? null : findTarget(v, ai.tgId);
    if (!tg) ai.tgId = 0;
    var mx = 0, my = 0, R = h.rad;
    if (tg) {
      var dx = tg.x - h.x, dy = tg.y - h.y, d = Math.sqrt(dx * dx + dy * dy), ang = Math.round(datan2(dy, dx) * 1000) / 1000;
      if (d - tg.r > R * 0.7) { mx = dx; my = dy; }
      if (d - tg.r <= R && h.acd <= 0) out.push({ s: s, t: 'attack', a: ang });
      // 技能：每 0.5 秒評估一次
      if (v.tick % 10 === 5) SKEYS.forEach(function (k) {
        if (h.sk[k] <= 0 || h.cd[k] > 0) return;
        if (rnd(ai) >= D.skillChance) return;
        var S = CFG.heroes[h.hk].sk[k], use = false, area = skillArea(h, k, ang);
        if (area) use = hitTest(v, h, area, 0) >= (k === 'r' ? 5 : A.skillMinHits);
        else if (S.type === 'heal') use = h.hp < h.maxhp * 0.6;
        else if (S.type === 'rally') { var own = 0; v.units.forEach(function (u) { if (u.side === s && d2(u.x, u.y, h.x, h.y) < S.r * S.r) own++; }); use = own >= 6 && d < 400; }
        else use = d - tg.r <= R + 30;   // buff：目標在身邊才開
        if (S.type === 'back') use = use && h.hp < h.maxhp * 0.5;
        if (use) out.push({ s: s, t: 'cast', k: k, a: ang });
      });
    } else if (ai.goal) {
      var gx = ai.goal[0] - h.x, gy = ai.goal[1] - h.y;
      if (gx * gx + gy * gy > 40 * 40) { mx = gx; my = gy; }
    }
    var key = 'n';
    if (mx || my) { var oc = Math.round(datan2(my, mx) / (Math.PI / 4)); key = String((oc + 8) % 8); mx = Math.round(dcos(oc * Math.PI / 4) * 1000) / 1000; my = Math.round(dsin(oc * Math.PI / 4) * 1000) / 1000; }
    if (key !== ai.mvKey) { ai.mvKey = key; out.push({ s: s, t: 'move', x: key === 'n' ? 0 : mx, y: key === 'n' ? 0 : my }); }
    return out;
  }

  function hash(st) {
    var str = JSON.stringify(st), h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }

  // aiSides: [0,1]＝雙方都交給機器人；opts.diffs＝[玩家方機器人難度, 敵方難度]
  function runGame(seed, aiSides, maxTicks, opts) {
    opts = opts || {};
    var diffs = opts.diffs || ['hard', opts.diff || 'normal'];
    var st = create(seed, { heroes: opts.heroes, diff: diffs[1] });
    var ais = aiSides.map(function (s) { return createAI(s, seed, diffs[s]); }), log = [];
    var lim = maxTicks || sec(CFG.maxTime) + 1;
    while (!st.over && st.tick < lim) {
      var acts = [];
      for (var j = 0; j < ais.length; j++) acts = acts.concat(aiAct(ais[j], st));
      for (j = 0; j < acts.length; j++) { var a = acts[j]; a.tk = st.tick; log.push(a); }
      step(st, acts);
    }
    return { st: st, replay: makeReplay(st, log) };
  }
  function makeReplay(st, log) {
    return { v: 3, seed: st.seed, opts: st.opts, actions: log, result: { tick: st.tick, winner: st.winner, hash: hash(st) } };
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

  var Core = { CFG: CFG, TPS: TPS, HKEYS: HKEYS, SKEYS: SKEYS, create: create, step: step, apply: apply, createAI: createAI, aiAct: aiAct,
    hash: hash, towerOpen: towerOpen, baseOpen: baseOpen, moraleMult: moraleMult, runGame: runGame, makeReplay: makeReplay, replayRun: replayRun,
    sec: sec, canLearn: canLearn, inFountain: inFountain, xpNeed: xpNeed, skillArea: skillArea,
    NEU: NEU, TKEYS: TKEYS, visible: visible, view: view, sightCircles: sightCircles, techSum: techSum, techCost: techCost, ironRate: ironRate,
    summonBlock: summonBlock, guardCap: guardCap, guardCount: guardCount };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else root.Core = Core;
})(this);
