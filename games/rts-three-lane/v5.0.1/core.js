
// 同一種子＋同一組開局選擇（opts）＋同一串 action → 結果完全相同。node 與瀏覽器共用。

(function (root) {
  'use strict';
  var CFG = (typeof module !== 'undefined' && module.exports) ? require('./config.js') : root.CFG;
  var TPS = CFG.tps, DT = 1 / TPS;
  var LANES = CFG.map.lanes.length;
  var HKEYS = ['meng', 'gong'],
     SKEYS = ['q', 'h', 'r'];


  var PI2 = Math.PI / 2, PI4 = Math.PI / 4;
  function sinS(x) { var z = x * x; return x * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z / 6227020800)))))); }   // |x| ≤ π/4
  function cosS(x) { var z = x * x; return 1 + z * (-1 / 2 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600 - z / 87178291200)))))); }
  function quarter(x, k) { var q = Math.floor(x / PI2 + 0.5), r = x - q * PI2; k = (((q + k) % 4) + 4) % 4; return k === 0 ? sinS(r) : k === 1 ? cosS(r) : k === 2 ? -sinS(r) : -cosS(r); }
  function sin(x) { return quarter(x, 0); }
  function cos(x) { return quarter(x, 1); }
  function atan2(y, x) {
    var ax = Math.abs(x), ay = Math.abs(y); if (!ax && !ay) return 0;
    var t = ax > ay ? ay / ax : ax / ay, add = 0;
    if (t > 0.41421356) { t = (t - 1) / (t + 1); add = PI4; }   // 縮到 |t| ≤ tan(π/8)
    var z = t * t, s = 0; for (var i = 27; i >= 1; i -= 2) s = (i % 4 === 1 ? 1 : -1) / i + z * s;
    var a = add + t * s; if (ay >= ax) a = PI2 - a; if (x < 0) a = Math.PI - a; return y < 0 ? -a : a;
  }

  function rnd(o) {
    var s = o.rs = (o.rs + 0x6D2B79F5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function sec(x) { return Math.round(x * TPS); }
  function d2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function lanePath(side, i) { var p = CFG.map.lanes[i]; return side === 0 ? p : p.slice().reverse(); }
  function clampMap(h) { h.x = Math.max(20, Math.min(CFG.map.w - 20, h.x)); h.y = Math.max(20, Math.min(CFG.map.h - 20, h.y)); }

  // 開局選擇：opts.heroes = [玩家武將, 敵方武將]；沒給就依種子輪換
  function normOpts(seed, opts) {
    opts = opts || {};
    var hs = opts.heroes || [];
    var h0 = HKEYS.indexOf(hs[0]) >= 0 ? hs[0] : HKEYS[seed % HKEYS.length];
    var h1 = HKEYS.indexOf(hs[1]) >= 0 ? hs[1] : HKEYS[(seed + 1) % HKEYS.length];
    return { heroes: [h0, h1], diff: opts.diff || 'normal' };
  }

  function create(seed, opts) {
    seed = seed >>> 0;
    var o = normOpts(seed, opts);
    var st = {
      seed: seed, opts: o, tick: 0, rs: seed ^ 0x5bd1e995, nid: 30,
      over: false, winner: -1, endReason: '',
      bases: [], heroes: [], units: [], points: [], towers: [],
      sides: [], waveT: sec(3), waves: 0,
      ev: [], evN: 0,
      stats: { kills: [0, 0], heroDeaths: [0, 0], heroKills: [0, 0], spawned: [0, 0], towerDmg: [0, 0], baseDmg: [0, 0], towersLost: [0, 0], goldEarned: [0, 0], summons: [0, 0], recalls: [0, 0], buys: [0, 0] }
    };
    for (var s = 0; s < 2; s++) {
      var bp = CFG.map.base[s], HC = CFG.heroes[o.heroes[s]];
      st.bases.push({ id: 1 + s, kind: 'base', side: s, x: bp[0], y: bp[1], r: CFG.map.baseR, hp: CFG.base.hp, maxhp: CFG.base.hp, cd: 0, shotT: -99, sx: 0, sy: 0 });
      var h = { id: 3 + s, kind: 'hero', hk: o.heroes[s], side: s, x: bp[0] + (s ? -80 : 80), y: bp[1], r: CFG.hero.r,
        hp: HC.hp, maxhp: HC.hp, dead: false, respawnT: 0, mvx: 0, mvy: 0, face: s ? Math.PI : 0, acd: 0, swing: 0, sweep: 0,
        lv: 1, xp: 0, sp: 0, sk: { q: 1, h: 1, r: 1 }, cd: { q: 0, h: 0, r: 1, d: 0 }, hvK: 'h',
        chain: 0, chainT: -99999, form: -1, enh: false, hvN: 0, hvT: 0, hvA: 0, ltT: 0, ltA: 0, ltS: 0, ltO: false, kpT: 0, kpX: 0, kpY: 0, muT: 0, canc: 0, kbN: 0, musou: 0, musT: 0, hitN: 0, hitT: -99999, kbx: 0, kby: 0, kbT: 0, prT: 0,
        bAtk: 1, bAtkT: 0, bSpd: 1, bSpdT: 0, cbT: -1, items: [], recallT: 0, fxK: '', fxT: 0, fxX: 0, fxY: 0, fxA: 0,
        atk: 0, aspd: 1, spd: 0, armor: 0, regen: 0, rad: 0, fan: 0,
        atkN: 0, zgId: 0, zgN: 0, mgT: 0, mgCd: 0, idleT: 0, camp: 0, hitHeroT: -99999 };
      recalc(h);
      h.hp = h.maxhp;
      st.heroes.push(h);
      st.sides.push({ gold: CFG.gold.start, morale: 0, gRefT: sec(CFG.guardRefill), gMult: 0, sqLeft: 0, sqBackT: -1 });
    }
    CFG.map.points.forEach(function (p) { st.points.push({ x: p[0], y: p[1], prog: 0, owner: -1 }); });
    var TW = CFG.tower, tid = 5;
    for (s = 0; s < 2; s++) for (var l = 0; l < LANES; l++) {
      [['inner', TW.innerAt], ['outer', TW.outerAt]].forEach(function (pr) {
        var p = pointAlong(lanePath(0, l), pr[1]), px = Math.round(p.x + p.nx * TW.off);
        st.towers.push({ id: tid++, kind: 'tower', tier: pr[0], side: s, lane: l, x: s ? CFG.map.w - px : px, y: Math.round(p.y + p.ny * TW.off),
          r: TW.r, hp: TW.hp, maxhp: TW.hp, cd: 0, shotT: -99, sx: 0, sy: 0, fId: 0, fN: 0, fT: -99999 });
      });
    }

    for (s = 0; s < 2; s++) for (var bt = -1; bt <= 1; bt += 2) {
      var tb = CFG.map.base[s], thp = TW.hp * TW.baseHp;
      st.towers.push({ id: tid++, kind: 'tower', tier: 'base', side: s, lane: -1, x: tb[0] + (s ? -1 : 1) * TW.baseAt[0], y: tb[1] + bt * TW.baseAt[1],
        r: TW.r, hp: thp, maxhp: thp, cd: 0, shotT: -99, sx: 0, sy: 0, fId: 0, fN: 0, fT: -99999 });
    }
    for (s = 0; s < 2; s++) refillGuards(st, s);
    return st;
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
    if (t.tier === 'base') return baseOpen(st, t.side);
    for (var i = 0; i < st.towers.length; i++) { var o = st.towers[i]; if (o.side === t.side && o.lane === t.lane && o.tier === 'outer') return o.hp <= 0; }
    return true;
  }
  function baseOpen(st, side) {
    for (var i = 0; i < st.towers.length; i++) { var o = st.towers[i]; if (o.side === side && o.tier === 'inner' && o.hp <= 0) return true; }
    return false;
  }

  // ---- 英雄數值：等級＋裝備重算（買裝備、升級時呼叫） ----
  function recalc(h) {
    var HC = CFG.heroes[h.hk], X = CFG.xp, lvAdd = h.lv - 1;
    var hp = HC.hp + X.hpPerLv * lvAdd, atk = HC.atk.dmg + X.atkPerLv * lvAdd, aspd = 1, spd = HC.speed, armor = 0, regen = 0, rad = HC.atk.radius, fan = HC.atk.fan;
    h.items.forEach(function (k) {
      var it = CFG.items[k];
      hp += it.hp || 0; atk += it.atk || 0; aspd += it.aspd || 0; spd += it.spd || 0; armor += it.armor || 0; regen += it.regen || 0; rad += it.rad || 0; fan += it.fan || 0;
    });
    var old = h.maxhp || hp;
    h.maxhp = hp; if (h.hp > 0) h.hp = Math.min(hp, h.hp + Math.max(0, hp - old));
    h.atk = atk; h.aspd = aspd; h.spd = spd; h.armor = Math.min(0.6, armor); h.regen = regen; h.rad = rad; h.fan = Math.min(360, fan);
  }
  function troopRecalc(st, s) {
    var sd = st.sides[s], g = 0;
    st.heroes[s].items.forEach(function (k) { g += CFG.items[k].gMult || 0; });
    sd.gMult = g;
  }

  function campMult(h, what) { return 1 + CFG.camp[what] * h.camp; }
  function campUp(st, s) {   // 升一級：場上的兵滿血和現血同比例放大
    var h = st.heroes[s], old = campMult(h, 'hp'); h.camp++;
    var k = campMult(h, 'hp') / old;
    st.units.forEach(function (u) { if (u.side === s && u.kind !== 'guard') { u.maxhp *= k; u.hp *= k; } });
  }
  function squad(st, s) { return st.units.filter(function (u) { return u.side === s && u.summoned && u.hp > 0; }); }   // 場上叫的兵

  function fx(h, kind) {
    for (var i = 0; i < h.items.length; i++) { var f = CFG.items[h.items[i]].fx; if (f && f.kind === kind) return f; }
    return null;
  }
  function heroAspd(h) { var z = fx(h, 'focus'); return h.aspd * (h.bSpdT > 0 ? h.bSpd : 1) * (z ? 1 + Math.min(z.max, h.zgN * z.per) : 1); }
  function heroSpd(h) { var g = fx(h, 'gallop'); return h.spd * (g && h.idleT >= sec(g.idle) ? 1 + g.spdMult : 1); }
  function heroDmgTaken(h) { var m = fx(h, 'guard'); return (1 - h.armor) * (m && h.mgT > 0 ? m.mult : 1); }

  function bigKeys() { return Object.keys(CFG.items).filter(function (k) { return !!CFG.items[k].parts; }); }
  function hasAll(list, parts) { var c = list.slice(); for (var i = 0; i < parts.length; i++) { var j = c.indexOf(parts[i]); if (j < 0) return false; c.splice(j, 1); } return true; }
  function takeParts(list, parts) { parts.forEach(function (p) { var j = list.indexOf(p); if (j >= 0) list.splice(j, 1); }); }
  // 買 k 要多少錢、買完身上變怎樣；不能買回 null。gold 省略＝不看錢（給畫面算「還差 X 金」）
  function buyPlan(h, k, gold) {
    if (k === 'camp') {
      var cc = CFG.camp.cost[h.camp]; if (cc === undefined) return null;
      return { cost: cc, items: h.items, short: Math.max(0, cc - (gold || 0)), ok: gold === undefined || gold >= cc, miss: [], camp: h.camp + 1 };
    }
    var it = CFG.items[k]; if (!it) return null;
    var items = h.items.slice(), cost, B = bigKeys();
    if (it.parts) {
      var miss = it.parts.slice(), have = items.slice();
      it.parts.forEach(function (p) { var j = have.indexOf(p); if (j >= 0) { have.splice(j, 1); miss.splice(miss.indexOf(p), 1); } });
      cost = miss.reduce(function (a, p) { return a + CFG.items[p].cost; }, 0) + it.fee;
      takeParts(items, it.parts); items.push(k);
      if (items.length > CFG.itemSlots) return null;
      return { cost: cost, items: items, short: Math.max(0, cost - (gold || 0)), ok: gold === undefined || gold >= cost, miss: miss };
    }
    cost = it.cost; items.push(k);
    if (items.length > CFG.itemSlots) {   // 格子滿：買的這件能和身上零件立刻合成才行
      var bk = null;
      for (var i = 0; i < B.length; i++) { var P = CFG.items[B[i]].parts; if (P.indexOf(k) >= 0 && hasAll(items, P)) { bk = B[i]; break; } }
      if (!bk) return null;
      cost += CFG.items[bk].fee; takeParts(items, CFG.items[bk].parts); items.push(bk);
    }
    return { cost: cost, items: items, short: Math.max(0, cost - (gold || 0)), ok: gold === undefined || gold >= cost, miss: [] };
  }
  // 身上有一件大裝的全部零件、錢夠合成費 → 自動合成（照 CFG.items 的順序）
  function autoCombine(st, s) {
    var h = st.heroes[s], sd = st.sides[s], B = bigKeys(), did = false, again = true;
    while (again) {
      again = false;
      for (var i = 0; i < B.length; i++) { var it = CFG.items[B[i]];
        if (hasAll(h.items, it.parts) && sd.gold >= it.fee) { sd.gold -= it.fee; takeParts(h.items, it.parts); h.items.push(B[i]); did = again = true; break; } }
    }
    if (did) { recalc(h); troopRecalc(st, s); }
    return did;
  }

  function heroStats(st, h) {
    var ticks = sec(CFG.heroes[h.hk].atk.cd / heroAspd(h)) || 1, z = fx(h, 'focus'), g = fx(h, 'gallop'), m = fx(h, 'guard');
    return { name: CFG.heroes[h.hk].name, atk: heroAtkDmg(h), aps: TPS / ticks, hp: h.hp, maxhp: h.maxhp, armor: 1 - heroDmgTaken(h), spd: heroSpd(h),
      on: { focus: !!(z && h.zgN > 0), gallop: !!(g && h.idleT >= sec(g.idle)), guard: !!(m && h.mgT > 0), buffAtk: h.bAtkT > 0, buffSpd: h.bSpdT > 0 } };
  }
  function unitStats(st, u) {
    var c = CFG.units[u.kind];
    return { name: c.name, atk: c.dmg * unitMult(st, u, 'dmg'), aps: 1 / (c.cd / unitMult(st, u, 'spd')), hp: u.hp, maxhp: u.maxhp, armor: 0, spd: c.speed * unitMult(st, u, 'spd') };
  }
  function xpNeed(lv) { return CFG.xp.needBase + CFG.xp.needPerLv * lv; }
  function addXp(st, s, v) {
    var h = st.heroes[s], X = CFG.xp;
    if (h.lv >= X.maxLv) return;
    h.xp += v;
    while (h.lv < X.maxLv && h.xp >= xpNeed(h.lv)) { h.xp -= xpNeed(h.lv); h.lv++; recalc(h); }
    if (h.lv >= X.maxLv) h.xp = 0;
  }
  function addGold(st, s, v) { st.sides[s].gold += v; st.stats.goldEarned[s] += v; }
  function inFountain(st, h) { var b = st.bases[h.side], R = CFG.fountain.r; return !h.dead && d2(h.x, h.y, b.x, b.y) <= R * R; }
  function canLearn(h, k) {
    return false;
    if (h.sp <= 0 || SKEYS.indexOf(k) < 0) return false;
    var cur = h.sk[k];
    if (cur >= CFG.skillMax[k]) return false;
    if (k === 'r') return h.lv >= CFG.rNeed[cur];
    return cur < Math.ceil(h.lv / 2);
  }

  function spawnUnit(st, side, type, x, y, lane) {
    var c = CFG.units[type];
    var u = { id: st.nid++, kind: type, side: side, x: x, y: y, r: c.r, hp: c.hp, maxhp: c.hp, lane: lane, wp: 1, cd: 0, tg: 0, slot: 0, bT: 0, bM: 1, stunT: 0, airT: 0, kbx: 0, kby: 0, kbT: 0 };
    if (type === 'guard') { var gm = 1 + st.sides[side].gMult; u.hp = u.maxhp = c.hp * gm; }
    else if (st.heroes[side].camp) u.hp = u.maxhp = c.hp * campMult(st.heroes[side], 'hp');
    st.units.push(u); st.stats.spawned[side]++;
    return u;
  }
  function refillGuards(st, side) {
    var have = {};
    st.units.forEach(function (u) { if (u.kind === 'guard' && u.side === side && u.hp > 0) have[u.slot] = 1; });
    var h = st.heroes[side];
    for (var i = 0; i < CFG.guards.count; i++) if (!have[i]) {
      var g = spawnUnit(st, side, 'guard', h.x, h.y, -1); g.slot = i; st.stats.spawned[side]--;
    }
  }

  function moraleMult(st, s) { return 1 + CFG.morale.effect * st.sides[s].morale; }
  function addMorale(st, s, v) { var M = CFG.morale.max, sd = st.sides[s]; sd.morale = Math.max(-M, Math.min(M, sd.morale + v)); }

  // ---- 傷害 ----  how：'tower'／'base'／'hero'／'guard'（記統計、給錢、士氣用）
  function damage(st, t, amt, src, how) {
    if (t.hp <= 0 || (t.kind === 'hero' && t.dead)) return;
    if (t.kind === 'hero' && t.musT > 0) return 0;
    if (t.kind === 'hero') { amt *= heroDmgTaken(t); t.recallT = 0; t.idleT = 0; }
    if (t.kind === 'hero' && how === 'hero') st.heroes[src].hitHeroT = st.tick;
    if (t.kind === 'base') amt *= Math.max(CFG.base.siegeMin, st.tick / TPS / 60 / CFG.base.siegeFullMin);
    if (how === 'hero' && t.summoned) amt *= CFG.summon.heroTaken;
    if (how === 'squad') {
      var SQ = st.sides[src]; amt = Math.min(amt, SQ.sqLeft); SQ.sqLeft -= Math.min(amt, t.hp);
      if (SQ.sqLeft <= 0) { SQ.sqLeft = 0; if (SQ.sqBackT < 0) SQ.sqBackT = st.tick; }
      if (!(amt > 0)) return 0;
    }
    var applied = Math.min(amt, t.hp);
    if (how === 'tower') st.stats.towerDmg[src] += applied;
    else if (how === 'base') st.stats.baseDmg[src] += applied;
    t.hp -= amt;
    if (t.kind === 'hero' && t.hp > 0) { var MG = fx(t, 'guard'); if (MG && t.mgCd <= 0 && t.hp < t.maxhp * MG.below) { t.mgT = sec(MG.dur); t.mgCd = sec(MG.cd); } }
    if (t.hp > 0) return applied;
    t.hp = 0;
    var G = CFG.gold, X = CFG.xp;
    if (t.kind === 'tower') {
      st.stats.towersLost[t.side]++;
      addGold(st, src, G.tower); addXp(st, src, X.tower);
      addMorale(st, src, CFG.morale.tower); addMorale(st, t.side, -CFG.morale.towerLost);
    } else if (t.kind === 'base') {
      st.over = true; st.winner = 1 - t.side; st.endReason = 'base';
    } else if (t.kind === 'hero') {
      t.dead = true; t.respawnT = sec(CFG.hero.respawnBase + CFG.hero.respawnPerLv * t.lv); t.mvx = t.mvy = 0; t.recallT = 0;
      st.stats.heroDeaths[t.side]++; st.stats.heroKills[src]++;
      addGold(st, src, G.hero); addXp(st, src, X.heroBase + X.heroPerLv * t.lv);
      addMorale(st, src, CFG.morale.heroKill); addMorale(st, t.side, -CFG.morale.heroKilled);
    } else {
      st.stats.kills[src]++;
      if (how === 'hero' && t.summoned) addGold(st, src, CFG.summon.bounty / CFG.summon[t.kind].n);
      else addGold(st, src, ((how === 'hero' || how === 'guard') ? G.heroCut : G.unitKill) * (CFG.units[t.kind].goldMult || 1));
      var eh = st.heroes[src];
      if (!eh.dead && d2(eh.x, eh.y, t.x, t.y) <= X.unitRange * X.unitRange) addXp(st, src, X.unit);
      if (how === 'hero') addMorale(st, src, CFG.morale.heroCut);
    }
    return applied;
  }

  function nearestEnemy(st, side, x, y, maxd, fx, fy, fmax) {
    var best = null, bd = maxd * maxd, fm2 = fmax ? fmax * fmax : 0, i, u, dd;
    var L = st.units;
    for (i = 0; i < L.length; i++) {
      u = L[i]; if (u.side === side || u.hp <= 0) continue;
      dd = d2(x, y, u.x, u.y); if (dd >= bd) continue;
      if (fm2 && d2(fx, fy, u.x, u.y) > fm2) continue;
      bd = dd; best = u;
    }
    var h = st.heroes[1 - side];
    if (!h.dead) { dd = d2(x, y, h.x, h.y); if (dd < bd && (!fm2 || d2(fx, fy, h.x, h.y) <= fm2)) { bd = dd; best = h; } }
    var T = st.towers;
    for (i = 0; i < T.length; i++) {
      u = T[i]; if (u.side === side || !towerOpen(st, u)) continue;
      var dt = Math.sqrt(d2(x, y, u.x, u.y)) - u.r; if (dt < 0) dt = 0;
      if (dt * dt >= bd) continue;
      if (fm2 && d2(fx, fy, u.x, u.y) > fm2 + 2 * fmax * u.r + u.r * u.r) continue;
      bd = dt * dt; best = u;
    }
    var b = st.bases[1 - side];
    if (!baseOpen(st, 1 - side)) return best;
    var db = Math.sqrt(d2(x, y, b.x, b.y)) - b.r; if (db < 0) db = 0;
    if (db * db < bd && (!fm2 || d2(fx, fy, b.x, b.y) <= fm2 + 2 * fmax * b.r + b.r * b.r)) { best = b; }
    return best;
  }
  function byId(st, id) {
    if (id <= 2) return baseOpen(st, id - 1) ? st.bases[id - 1] : null;
    if (id <= 4) { var h = st.heroes[id - 3]; return h.dead ? null : h; }
    if (id < 30) { var t = st.towers[id - 5]; return t && towerOpen(st, t) ? t : null; }
    var u = st._map[id]; return u && u.hp > 0 ? u : null;
  }
  function moveToward(u, tx, ty, speed) {
    var dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy), step = speed * DT;
    if (d <= step) { u.x = tx; u.y = ty; return true; }
    u.x += dx / d * step; u.y += dy / d * step; return false;
  }
  // 兵的攻擊／移速倍率：士氣 × 軍營（親衛是親衛令）× 號令
  function unitMult(st, u, what) {
    var sd = st.sides[u.side], m = moraleMult(st, u.side) * (u.bT > 0 ? u.bM : 1);
    if (u.kind === 'guard') return what === 'dmg' ? m * (1 + sd.gMult) : m;
    return what === 'dmg' ? m * campMult(st.heroes[u.side], 'atk') : m;
  }
  function engage(st, u, c, t) {
    var dist = Math.sqrt(d2(u.x, u.y, t.x, t.y)) - t.r - u.r, sm = unitMult(st, u, 'spd');
    u.fx = t.x; u.fy = t.y;
    if (dist <= c.range) {
      if (u.cd <= 0) {
        var bld = t.kind === 'tower' || t.kind === 'base', sq = bld && u.summoned;
        damage(st, t, c.dmg * unitMult(st, u, 'dmg') * (t.kind === 'base' ? CFG.unitBuildingMult : 1) * (sq ? CFG.summon.buildMult : 1), u.side, sq ? 'squad' : u.kind === 'guard' ? 'guard' : '');
        u.cd = sec(c.cd / sm); u.atkT = 3;
      }
    } else moveToward(u, t.x, t.y, c.speed * sm);
  }
  var WP_REACH = 30;
  function updateLaneUnit(st, u) {
    var c = CFG.units[u.kind];
    if (u.summoned && st.sides[u.side].sqBackT >= 0) { squadBack(st, u, c); return; }
    if (u.tg === 0 || (st.tick + u.id) % 5 === 0 || !byId(st, u.tg)) {
      var t = nearestEnemy(st, u.side, u.x, u.y, c.aggro);
      u.tg = t ? t.id : 0;
    }
    var tg = u.tg ? byId(st, u.tg) : null;
    if (tg) { engage(st, u, c, tg); return; }
    u.tg = 0;
    var path = lanePath(u.side, u.lane);
    var w = path[Math.min(u.wp, path.length - 1)], wy = w[1] + ((u.id % 7) - 3) * 6;

    var got = moveToward(u, w[0], wy, c.speed * unitMult(st, u, 'spd')) || d2(u.x, u.y, w[0], wy) <= WP_REACH * WP_REACH;
    if (got && u.wp < path.length - 1) u.wp++;
  }

  function squadBack(st, u, c) {
    u.tg = 0;
    if (!u.back) { u.back = 1; u.wp = Math.max(0, u.wp - 1); }
    var path = lanePath(u.side, u.lane), b = st.bases[u.side], w = path[u.wp], wy = w[1] + ((u.id % 7) - 3) * 6, out = CFG.map.baseR + 60;
    u.fx = w[0]; u.fy = wy;
    var got = moveToward(u, w[0], wy, c.speed * unitMult(st, u, 'spd')) || d2(u.x, u.y, w[0], wy) <= WP_REACH * WP_REACH;
    if (d2(u.x, u.y, b.x, b.y) <= out * out) { u.hp = 0; u.gone = 1; return; }
    if (got && u.wp > 0) u.wp--;
  }
  function updateGuard(st, u) {
    var c = CFG.units.guard, G = CFG.guards, h = st.heroes[u.side], b = st.bases[u.side];
    var ax = h.dead ? b.x : h.x, ay = h.dead ? b.y : h.y;
    if (u.tg === 0 || (st.tick + u.id) % 5 === 0 || !byId(st, u.tg)) {
      var t = nearestEnemy(st, u.side, u.x, u.y, c.aggro + 100, ax, ay, G.followFight);
      u.tg = t ? t.id : 0;
    }
    var tg = u.tg ? byId(st, u.tg) : null;
    if (tg && d2(tg.x, tg.y, ax, ay) <= (G.followFight + 60) * (G.followFight + 60)) { engage(st, u, c, tg); return; }
    u.tg = 0;
    var a = u.slot * Math.PI * 2 / G.count;
    moveToward(u, ax + cos(a) * G.ring, ay + sin(a) * G.ring, c.speed);
  }

  // ---- 英雄打擊：test(t) 判斷目標在不在範圍內，一次打所有在範圍內的敵人 ----
  // tag：{k:'atk'|技能鍵, hits:[]}（真的出手才給；AI 估算不給）→ 算招式配合倍率、記傷害事件、收集打中的目標
  function hitTest(st, h, test, dmg, tag) {
    var n = 0, L = st.units, i;
    function hit(t, base) {
      var v = damage(st, t, base, h.side, 'hero') || 0, bld = t.kind === 'tower' || t.kind === 'base';
      if (tag && v > 0 && !bld) h.idleT = 0;
      if (tag) {
        if (v > 0) {
          hitEv(st, t, v, tag.k === 'atk' ? 'atk' : tag.k === 'h' ? 'hv' : tag.k === 'd' ? 'dv' : tag.k === 'r' ? 'mu' : 'sk', h.side, h, tag);
          h.hitN++; h.hitT = st.tick;   // 連擊數：每打中一個目標 +1
          if (!bld && h.musT <= 0) { var MU = CFG.musou; h.musou = Math.min(MU.max, h.musou + MU.hit + (t.hp <= 0 ? MU.kill : 0)); }
          if (!bld && t.hp > 0) react(st, h, t, tag);
        }
        tag.hits.push(t);
      }
    }
    for (i = 0; i < L.length; i++) { var u = L[i]; if (u.side !== h.side && u.hp > 0 && test(u)) { if (dmg) hit(u, dmg); n++; } }
    var eh = st.heroes[1 - h.side];
    if (!eh.dead && test(eh)) { if (dmg) hit(eh, dmg * CFG.hero.heroDmgMult); n += 3; }   // 敵將算 3 個（AI 判斷放不放技能用）
    for (i = 0; i < st.towers.length; i++) { var tw = st.towers[i]; if (tw.side !== h.side && towerOpen(st, tw) && test(tw)) { if (dmg) hit(tw, dmg * CFG.hero.towerMult); n++; } }
    var eb = st.bases[1 - h.side];
    if (baseOpen(st, 1 - h.side) && test(eb)) { if (dmg) hit(eb, dmg * CFG.hero.buildingMult); n++; }
    return n;
  }


  function kbTicks(kb) {
    var T = CFG.combo.kbTime, i = 0;
    if (kb <= T[0][0]) return sec(T[0][1]);
    for (i = 1; i < T.length; i++) if (kb <= T[i][0]) return Math.max(1, sec(T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (kb - T[i - 1][0]) / (T[i][0] - T[i - 1][0])));
    return sec(T[T.length - 1][1]);
  }
  function kbStep(o) { var q = (2 * o.kbT - 1) / (o.kbN * o.kbN); o.x += o.kbx * q; o.y += o.kby * q; o.kbT--; }
  function react(st, h, t, tag) {
    var CB = CFG.combo, S = tag.S || {}, ax = t.x - h.x, ay = t.y - h.y, d = Math.sqrt(ax * ax + ay * ay) || 1;
    var mid = tag.last === false, kb = (mid ? 0 : (S.kb || 0)), isHero = t.kind === 'hero', armor = !isHero && CFG.units[t.kind] && CFG.units[t.kind].superArmor;
    if (kb > 0) { if (isHero) kb *= CB.heroKb; t.kbN = t.kbT = kbTicks(kb); t.kbx = ax / d * kb; t.kby = ay / d * kb; }
    if (isHero) {

      if ((tag.k !== 'h' && tag.k !== 'd') || t.airT > 0 || t.stunT > 0 || t.prT > 0) return;
      if (mid) return;
      var hs = S.stun;
      if (S.launch) { t.airT = sec(S.launch); t.air0 = t.airT; }
      if (hs) { t.stunT = sec(hs); t.stunH = 1; }
      return;
    }
    if (tag.k === 'atk' || tag.k === 'h') { if (!armor) t.stunT = Math.max(t.stunT, sec(CB.lightStun)); return; }
    if (!mid && S.launch && sec(S.launch) > t.airT) { t.airT = sec(S.launch); t.air0 = t.airT; }
    if (!mid && S.stun) { t.stunT = Math.max(t.stunT, sec(S.stun)); t.stunH = 1; }
    t.stunT = Math.max(t.stunT, sec(CB.lightStun));
  }
  function hitEv(st, t, v, c, s, h, tag) {
    st.ev.push({ s: s, n: ++st.evN, tk: st.tick, id: t.id, x: Math.round(t.x), y: Math.round(t.y), v: Math.round(v), c: c, a: h ? h.id : 0, f: tag && tag.f !== undefined ? tag.f : -1, k: t.hp <= 0 ? 1 : 0 });
  }
  function fanTest(cx, cy, radius, fanDeg, ang) {
    var cosHalf = cos(fanDeg / 2 * Math.PI / 180), fx = cos(ang), fy = sin(ang);
    return function (t) {
      var dx = t.x - cx, dy = t.y - cy, rr = radius + t.r, r2 = dx * dx + dy * dy;
      if (r2 > rr * rr) return false;
      if (fanDeg >= 360) return true;
      var d = Math.sqrt(r2); if (d < 1) return true;
      return (dx * fx + dy * fy) / d >= cosHalf;
    };
  }
  function lineTest(cx, cy, len, w, ang) {
    var fx = cos(ang), fy = sin(ang);
    return function (t) {
      var dx = t.x - cx, dy = t.y - cy, along = dx * fx + dy * fy, perp = Math.abs(-dx * fy + dy * fx);
      return along >= -t.r && along <= len + t.r && perp <= w / 2 + t.r;
    };
  }
  function heroAtkDmg(h) { return h.atk * (h.bAtkT > 0 ? h.bAtk : 1); }
  function chainMax(h) { var N = 0; CFG.combo.chain.forEach(function (c) { if (h.lv >= c[0]) N = c[1]; }); return N; }
  function heroAttack(st, h, ang) {
    if (st.tick - h.chainT > sec(CFG.combo.breakT) || h.chain >= chainMax(h)) h.chain = 0;   // 斷連或已到最後一段 → 從第 1 段重來
    h.chain++; h.chainT = st.tick;
    h.face = ang; h.swing = 4; h.recallT = 0; h.atkN++;
    var SP = fx(h, 'spin'), spin = !!(SP && h.atkN % SP.every === 0);
    if (spin) h.sweep = 8;
    var SW = CFG.heroes[h.hk].swings, sg = SW && SW[Math.min(h.chain, SW.length) - 1];
    h.acd = sec((sg ? sg.gap : CFG.heroes[h.hk].atk.cd) / heroAspd(h));

    h.ltT = Math.max(0, Math.min(sec(sg ? sg.wind : 0.1), h.acd - 1)) + 1; h.ltA = ang; h.ltS = h.chain; h.ltO = spin; h.canc = 0;
  }
  function lightHit(st, h) {
    var ang = h.ltA, spin = h.ltO, tag = { k: 'atk', hits: [] };
    h.ltT = 0; h.canc = 1;

    var HA = CFG.heroes[h.hk].atk, SW0 = CFG.heroes[h.hk].swings, sw0 = SW0 && SW0[Math.min(h.ltS, SW0.length) - 1], test;
    if (spin || !sw0 || !sw0.shape) test = fanTest(h.x, h.y, h.rad, spin ? 360 : h.fan, ang);
    else { var rk = h.rad / HA.radius; test = shapeTest(h, { shape: sw0.shape, r: (sw0.r || 0) * rk, fan: Math.min(360, (sw0.fan || 0) * h.fan / HA.fan), len: (sw0.len || 0) * rk, w: sw0.w }, ang, h.x, h.y); }
    hitTest(st, h, test, heroAtkDmg(h), tag);
    if (fx(h, 'focus')) {
      var pm = null, pd = 1e18;
      tag.hits.forEach(function (t) { if (t.kind === 'tower' || t.kind === 'base') return; var dd = d2(h.x, h.y, t.x, t.y); if (dd < pd) { pd = dd; pm = t; } });
      if (pm && pm.id === h.zgId) h.zgN = Math.min(Math.round(fx(h, 'focus').max / fx(h, 'focus').per), h.zgN + 1); else { h.zgN = 0; h.zgId = pm ? pm.id : 0; }
    }
  }

  function canAct(st, h, k) {
    if (h.dead || h.airT > 0 || h.stunT > 0 || h.musT > 0) return false;
    if (k === 'q') return h.cd.q <= 0;
    if (k === 'r') return h.musou >= CFG.musou.max;
    if (k === 'h') return h.acd <= 0 || h.canc > 0;                       // canc＝這一下輕擊已經判定過，E／Q 可以打斷剩下的間隔
    if (k === 'd') return (h.acd <= 0 || h.canc > 0) && h.cd.d <= 0;
    return h.acd <= 0;
  }

  function cancelMove(h) { h.ltT = h.hvN = h.hvT = h.kpT = h.muT = 0; }
  function resolveMoves(st, h) {
    if (h.ltT > 0 && --h.ltT <= 0) lightHit(st, h);
    if (h.hvN > 0 && --h.hvT <= 0) heavyHit(st, h);
    if (h.kpT > 0 && --h.kpT <= 0) keepHit(st, h);
    if (h.muT > 0 && --h.muT <= 0) musouHit(st, h);
  }
  function hitNow(st, h) { var n = 99; while (n-- && (h.ltT > 0 || h.hvN > 0 || h.kpT > 0 || h.muT > 0)) resolveMoves(st, h); }   // 測試程式用：把還沒判定的馬上判完

  function heavyForm(st, h) {   // 現在按重擊會出第幾式：輕擊 n 段後＝第 n 式；第 6 段後＝第 5 式強化版
    var n = st.tick - h.chainT <= sec(CFG.combo.breakT) ? h.chain : 0;
    return { f: Math.min(n, 5), enh: n >= 6 };
  }
  function shapeTest(h, S, ang, x, y) {
    var c = cos(ang), s = sin(ang);
    switch (S.shape || S.type) {
      case 'fan': return fanTest(x, y, S.r, S.fan, ang);
      case 'circle': return fanTest(x + c * (S.off || 0), y + s * (S.off || 0), S.r, 360, 0);
      case 'line': return lineTest(x, y, S.len, S.w, ang);
      case 'back': return fanTest(x, y, S.r, 360, 0);
    }
    return null;
  }
  // 招式範圍（AI 估算用）：k＝'h' 重擊（照目前段數）、'q' 保留技能、'r' 無雙
  function skillArea(h, k, ang, st) {
    var HC = CFG.heroes[h.hk];
    if (k === 'r') return fanTest(h.x, h.y, HC.musou.r, 360, 0);
    if (k === 'q') { var K = HC.keep; if (K.type === 'dash') { var c = cos(ang), s = sin(ang); return fanTest(Math.max(20, Math.min(CFG.map.w - 20, h.x + c * K.dist)), Math.max(20, Math.min(CFG.map.h - 20, h.y + s * K.dist)), K.r, 360, 0); } return shapeTest(h, K, ang, h.x, h.y); }
    var F = st ? heavyForm(st, h) : { f: 0 }, S = (k === 'd' ? HC.derive : HC.heavy)[F.f];
    return shapeTest(h, S, ang, h.x, h.y);
  }
  function foes(st, s, test) {
    var n = 0, L = st.units, eh = st.heroes[1 - s];
    for (var i = 0; i < L.length; i++) if (L[i].side !== s && L[i].hp > 0 && test(L[i])) n++;
    return n + (!eh.dead && test(eh) ? 1 : 0);
  }
  function heavyHit(st, h) {   // 重擊每一下（連打型分幾下打，最後一下才擊退）
    var HC = CFG.heroes[h.hk], dv = h.hvK === 'd', S = (dv ? HC.derive : HC.heavy)[h.form], n = S.hits || 1, last = h.hvN === 1;
    var tag = { k: dv ? 'd' : 'h', hits: [], S: S, f: h.enh ? 6 : h.form, last: n === 1 || last };
    hitTest(st, h, shapeTest(h, S, h.hvA, h.x, h.y), heroAtkDmg(h) * S.mult * (h.enh ? (tag.k === 'd' ? CFG.combo.enhMult : CFG.combo.enhMultE) : 1), tag);
    h.hvN--; h.hvT = h.hvN > 0 ? sec(S.every) : 0;
  }
  function castSkill(st, h, k, ang) {
    var HC = CFG.heroes[h.hk], c = cos(ang), s = sin(ang), CB = CFG.combo;
    h.face = ang; h.recallT = 0; h.fxA = ang; h.fxX = h.x; h.fxY = h.y; h.fxT = 12;
    if (k === 'h') {
      var F = heavyForm(st, h), S = HC.heavy[F.f];
      h.form = F.f; h.enh = F.enh; h.chain = 0; h.chainT = st.tick; h.fxK = 'h'; h.swing = 6;
      if (S.shape === 'circle') { h.fxX = h.x + c * (S.off || 0); h.fxY = h.y + s * (S.off || 0); }
      h.hvA = ang; h.hvK = 'h'; h.hvN = S.hits || 1; h.hvT = sec(S.wind) + 1;
      h.acd = sec(S.acd); h.cd.h = h.acd; h.canc = 0;
      return;
    }
    if (k === 'd') {

      var FD = heavyForm(st, h), SD = HC.derive[FD.f];
      h.form = FD.f; h.enh = FD.enh; h.chainT = st.tick; h.fxK = 'd'; h.swing = 6;
      if (SD.shape === 'circle') { h.fxX = h.x + c * (SD.off || 0); h.fxY = h.y + s * (SD.off || 0); }
      h.hvA = ang; h.hvK = 'd'; h.hvN = SD.hits || 1; h.hvT = sec(SD.wind) + 1;
      h.acd = sec(SD.acd); h.cd.h = h.acd; h.canc = 0; h.cd.d = sec(CB.deriveCd);
      return;
    }
    if (k === 'r') {   // 無雙：dur 秒無敵，每 every 秒打一波
      h.musou = 0; h.musT = sec(CFG.musou.dur); h.fxK = 'r'; h.fxT = h.musT; h.sweep = 8; h.chain = 0; h.cd.r = 1;
      musouWave(st, h); return;
    }
    var K = HC.keep, L = h.lv - 1;
    h.cd.q = sec(K.cd); h.fxK = 'q';
    switch (K.type) {
      case 'dash': h.x += c * K.dist; h.y += s * K.dist; clampMap(h); h.fxX = h.x; h.fxY = h.y; h.kpT = sec(K.wind) + 1; break;
      case 'back': h.kpX = h.x; h.kpY = h.y; h.kpT = sec(K.wind) + 1; h.x -= c * K.dist; h.y -= s * K.dist; clampMap(h); break;
      case 'rally': {
        var R2 = K.r * K.r, m = Math.min(K.maxMult, K.mult + K.per * L);
        st.units.forEach(function (u) { if (u.side === h.side && d2(u.x, u.y, h.x, h.y) <= R2) { u.bT = sec(K.dur); u.bM = m; } });
        break;
      }
    }
  }
  function keepHit(st, h) {
    var K = CFG.heroes[h.hk].keep, B = K.type === 'back';
    hitTest(st, h, fanTest(B ? h.kpX : h.x, B ? h.kpY : h.y, K.r, 360, 0), K.dmg + K.per * (h.lv - 1), { k: 'q', hits: [], S: K });
  }
  function musouWave(st, h) { h.muT = sec(CFG.musou.wind) + 1; h.fxX = h.x; h.fxY = h.y; h.sweep = 8; }
  function musouHit(st, h) {
    var M = CFG.heroes[h.hk].musou;
    hitTest(st, h, fanTest(h.x, h.y, M.r, 360, 0), heroAtkDmg(h) * M.mult, { k: 'r', hits: [], S: { kb: M.kb, launch: 0.5 }, f: 7, last: true });
  }

  function towerFire(st, t, R, dmg, cdSec, how) {
    if (t.cd > 0) { t.cd--; return; }
    var side = t.side, best = null, bd = (R + 12) * (R + 12), i, u, dd, L = st.units;
    for (i = 0; i < L.length; i++) { u = L[i]; if (u.side === side || u.hp <= 0) continue; dd = d2(t.x, t.y, u.x, u.y); if (dd < bd) { bd = dd; best = u; } }
    var h = st.heroes[1 - side], TF = CFG.towerFocus, inR = !h.dead && d2(t.x, t.y, h.x, h.y) < (R + h.r) * (R + h.r);
    if (!best && inR) best = h;
    if (how === 'tower' && inR && st.tick - h.hitHeroT <= sec(TF.aggroWin)) best = h;
    if (!best) return;
    t.cd = sec(cdSec); t.shotT = st.tick; t.sx = Math.round(best.x); t.sy = Math.round(best.y); t.tgId = best.id;
    if (how === 'tower') {
      if (best.kind === 'hero') { t.fN = (t.fId === best.id && st.tick - t.fT <= sec(TF.reset)) ? t.fN + 1 : 0; t.fId = best.id; t.fT = st.tick; dmg *= Math.min(TF.max, 1 + TF.step * t.fN) * (CFG.towerHeroMult || 1); }
      else { t.fId = 0; t.fN = 0; }
    }
    damage(st, best, dmg, side, how);
  }
  function separate(st) {
    var L = st.units, n = L.length, CELL = 40, g = {}, i, j, u, v, k, key, arr, P = CFG.push;
    for (i = 0; i < n; i++) { u = L[i]; key = ((u.x / CELL) | 0) * 4096 + ((u.y / CELL) | 0); arr = g[key]; if (arr) arr.push(i); else g[key] = [i]; }
    for (i = 0; i < n; i++) {
      u = L[i]; var cx = (u.x / CELL) | 0, cy = (u.y / CELL) | 0;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        arr = g[(cx + ox) * 4096 + cy + oy]; if (!arr) continue;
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
    }
  }

  // ---- 套用 action ----
  // {s, t:'move',x,y} {t:'attack',a} {t:'cast',k,a} {t:'learn',k} {t:'buy',k} {t:'summon',k,lane} {t:'recall'}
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
        if (!canAct(st, h, 'attack')) return false;
        heroAttack(st, h, +a.a || 0); h.cd.h = h.acd; return true;
      case 'cast':
        if ((SKEYS.indexOf(a.k) < 0 && a.k !== 'd') || !canAct(st, h, a.k)) return false;
        castSkill(st, h, a.k, +a.a || 0); return true;
      case 'buy': {
        if (!(inFountain(st, h) || h.dead)) return false;
        var pl = buyPlan(h, a.k, sd.gold);
        if (!pl || !pl.ok) return false;
        if (pl.camp) { sd.gold -= pl.cost; campUp(st, s); st.stats.buys[s]++; return true; }
        sd.gold -= pl.cost; h.items = pl.items; recalc(h); troopRecalc(st, s); st.stats.buys[s]++;
        autoCombine(st, s);
        return true;
      }
      case 'summon': {
        var sm = CFG.summon[a.k], ln = a.lane | 0;
        if (!sm || !sm.n || squad(st, s).length || ln < 0 || ln >= LANES || !(inFountain(st, h) || h.dead) || sd.gold < sm.cost) return false;
        sd.gold -= sm.cost; st.stats.summons[s]++;
        sd.sqLeft = CFG.tower.hp * CFG.summon.buildCap; sd.sqBackT = -1;
        var bp = st.bases[s], lvM = 1 + CFG.summon.hpPerLv * (h.lv - 1);
        for (var i = 0; i < sm.n; i++) { var u = spawnUnit(st, s, a.k, bp.x + (s ? -40 : 40), bp.y + (i - sm.n / 2) * 14, ln); u.summoned = 1; u.maxhp *= lvM; u.hp = u.maxhp; }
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
    if (st.ev.length) st.ev = st.ev.filter(function (e) { return st.tick - e.tk < TPS; });
    st._map = {};
    for (i = 0; i < st.units.length; i++) st._map[st.units[i].id] = st.units[i];
    var first = rnd(st) < 0.5 ? 1 : 0;
    if (actions) for (var pass = 0; pass < 2; pass++) for (i = 0; i < actions.length; i++) if (actions[i].s === (pass ? 1 - first : first)) apply(st, actions[i]);

    for (var hs = 0; hs < 2; hs++) {
      s = first ? 1 - hs : hs;
      var h = st.heroes[s];
      if (h.swing > 0) h.swing--; if (h.sweep > 0) h.sweep--; if (h.fxT > 0) h.fxT--;
      if (h.dead) {
        cancelMove(h);
        autoCombine(st, s);
        if (--h.respawnT <= 0) {
          var b = st.bases[s];
          h.dead = false; h.hp = h.maxhp; h.x = b.x + (s ? -80 : 80); h.y = b.y; h.acd = 0; h.airT = h.stunT = h.stunH = h.prT = 0;
          refillGuards(st, s);
        }
        continue;
      }
      if (h.acd > 0) h.acd--;
      if (h.mgT > 0) h.mgT--; if (h.mgCd > 0) h.mgCd--; h.idleT++;
      if (inFountain(st, h)) autoCombine(st, s);
      if (h.cd.q > 0) h.cd.q--; if (h.cd.d > 0) h.cd.d--;
      if (h.musT > 0) { h.musT--; if (h.musT > 0 && h.musT % sec(CFG.musou.every) === 0) musouWave(st, h); }
      if (h.airT > 0 || h.stunT > 0) cancelMove(h); else resolveMoves(st, h);
      if (st.over) break;
      if (st.tick - h.hitT > sec(CFG.combo.breakT)) h.hitN = 0;   // 連擊數斷掉
      if (h.kbT > 0) { kbStep(h); clampMap(h); }
      var ccd = false;
      if (h.prT > 0) h.prT--;
      if (h.airT > 0) { h.airT--; ccd = true; } else if (h.stunT > 0) { if (--h.stunT <= 0) h.stunH = 0; ccd = true; }
      if (ccd && !(h.airT > 0) && !(h.stunT > 0)) h.prT = sec(CFG.combo.guardT);
      h.cd.h = h.canc ? 0 : h.acd; h.cd.r = (h.musou >= CFG.musou.max && h.musT <= 0) ? 0 : 1;   // 給「能不能按」用的鏡射
      if (h.bAtkT > 0) h.bAtkT--; if (h.bSpdT > 0) h.bSpdT--;
      if (h.regen && h.hp < h.maxhp) h.hp = Math.min(h.maxhp, h.hp + h.maxhp * h.regen * DT);
      if (inFountain(st, h) && h.hp < h.maxhp) h.hp = Math.min(h.maxhp, h.hp + h.maxhp * CFG.fountain.perSec * DT);
      if (h.recallT > 0 && --h.recallT <= 0) {
        var hb = st.bases[s]; h.x = hb.x + (s ? -80 : 80); h.y = hb.y; h.mvx = h.mvy = 0; st.stats.recalls[s]++;
        st.units.forEach(function (u) { if (u.kind === 'guard' && u.side === s) { u.x = h.x; u.y = h.y; u.tg = 0; } });
      }
      if ((h.mvx || h.mvy) && !ccd) {
        h.x += h.mvx * heroSpd(h) * DT; h.y += h.mvy * heroSpd(h) * DT; clampMap(h);
      }
      if (st.over) break;
    }
    var NU = st.units.length;
    for (var ii = 0; ii < NU; ii++) {
      i = first ? NU - 1 - ii : ii;
      var u = st.units[i]; if (u.hp <= 0) continue;
      if (u.cd > 0) u.cd--; if (u.atkT > 0) u.atkT--; if (u.bT > 0) u.bT--;
      if (u.kbT > 0) { kbStep(u); u.x = Math.max(10, Math.min(CFG.map.w - 10, u.x)); u.y = Math.max(10, Math.min(CFG.map.h - 10, u.y)); }
      if (u.airT > 0) { u.airT--; continue; }
      if (u.stunT > 0) { if (--u.stunT <= 0) u.stunH = 0; continue; }
      if (u.kind === 'guard') updateGuard(st, u); else updateLaneUnit(st, u);
      if (st.over) break;
    }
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
        var have = {}, gn = 0;
        st.units.forEach(function (u) { if (u.kind === 'guard' && u.side === s) { have[u.slot] = 1; gn++; } });
        if (gn < CFG.guards.count) for (var gi = 0; gi < CFG.guards.count; gi++) if (!have[gi]) {
          var bb = st.bases[s], ng = spawnUnit(st, s, 'guard', bb.x + (s ? -70 : 70), bb.y, -1); ng.slot = gi; st.stats.spawned[s]--; break;
        }
      }
    }
    var R2 = CFG.point.r * CFG.point.r, rate = CFG.point.rate * DT;
    st.points.forEach(function (p) {
      var c = [0, 0];
      st.units.forEach(function (u) { if (d2(u.x, u.y, p.x, p.y) <= R2) c[u.side]++; });
      st.heroes.forEach(function (h) { if (!h.dead && d2(h.x, h.y, p.x, p.y) <= R2) c[h.side]++; });
      if (c[0] > 0 && c[1] === 0) p.prog = Math.min(100, p.prog + rate);
      else if (c[1] > 0 && c[0] === 0) p.prog = Math.max(-100, p.prog - rate);
      if (p.prog >= 100) p.owner = 0; else if (p.prog <= -100) p.owner = 1;
      else if ((p.owner === 0 && p.prog <= 0) || (p.owner === 1 && p.prog >= 0)) p.owner = -1;
    });
    // 收入與經驗（每秒結算一次，避免小數金錢）
    if (st.tick % TPS === 0) for (s = 0; s < 2; s++) {
      var owned = 0;
      st.points.forEach(function (p) { if (p.owner === s) owned++; });
      addGold(st, s, CFG.gold.perSec + owned * CFG.point.gold);
      if (!st.heroes[s].dead) addXp(st, s, CFG.xp.perSec);
    }
    // 出兵：每路 inf＋成長＋據點加兵、arc
    if (--st.waveT <= 0) {
      st.waveT = sec(CFG.wave.every); st.waves++;
      var W = CFG.wave, grow = Math.min(W.growMax, Math.floor(st.tick / sec(W.growEvery)));
      for (var s2 = 0; s2 < 2; s2++) for (var l = 0; l < LANES; l++) {
        s = (st.waves & 1) ? 1 - s2 : s2;
        var nInf = W.inf + grow + (st.points[l].owner === s ? CFG.point.extraInf : 0), n = nInf + W.arc;
        for (var k = 0; k < n; k++) {
          var bp = st.bases[s], J = W.jitter;
          spawnUnit(st, s, k < nInf ? 'inf' : 'arc', bp.x + (rnd(st) * 2 - 1) * J, bp.y + (rnd(st) * 2 - 1) * J, l);
        }
        for (k = 0; k < (W.cap || 0); k++) { var bc = st.bases[s]; spawnUnit(st, s, 'cap', bc.x + (rnd(st) * 2 - 1) * W.jitter, bc.y + (rnd(st) * 2 - 1) * W.jitter, l); }
      }
    }
    st.tick++;
    if (!st.over && st.tick >= sec(CFG.maxTime)) {
      st.over = true; st.endReason = 'timeout';
      var a0 = st.bases[0].hp, a1 = st.bases[1].hp;
      st.winner = a0 > a1 ? 0 : a1 > a0 ? 1 : -1;
    }
    delete st._map;
    return st;
  }

  // ---- 英雄機器人（電腦敵將＋sim 裡替玩家方下）：只透過 action，自帶 PRNG ----
  // diff：easy／normal／hard（CFG.diff）。只用畫面上看得到的資訊（位置、血量、塔、據點）。
  function createAI(side, seed, diff) {
    return { side: side, diff: CFG.diff[diff] ? diff : 'normal', rs: ((seed >>> 0) ^ (side ? 0x27d4eb2f : 0x165667b1)) | 0,
      mvKey: '', tgId: 0, goal: null, retreat: 0, lane: side, sumK: 0, escT: 0 };
  }
  function findTarget(st, id) {
    if (!id) return null;
    if (id <= 2) return st.bases[id - 1];
    if (id <= 4) return st.heroes[id - 3].dead ? null : st.heroes[id - 3];
    if (id < 30) return st.towers[id - 5].hp > 0 ? st.towers[id - 5] : null;
    for (var i = 0; i < st.units.length; i++) if (st.units[i].id === id) return st.units[i];
    return null;
  }

  function nextBuild(h) {
    var bl = CFG.build[h.hk] || [], have = h.items.slice(), done = bl.map(function () { return false; }), i, cn = h.camp;
    for (i = 0; i < bl.length; i++) if (bl[i] === 'camp' && cn > 0) { done[i] = true; cn--; }
    for (i = 0; i < bl.length; i++) { var it = CFG.items[bl[i]]; if (!it || !it.parts) continue; var j = have.indexOf(bl[i]); if (j < 0) continue;
      have.splice(j, 1); done[i] = true;
      it.parts.forEach(function (p) { for (var q = i - 1; q >= 0; q--) if (!done[q] && bl[q] === p) { done[q] = true; break; } }); }
    for (i = 0; i < bl.length; i++) if (!done[i] && bl[i] !== 'camp' && !CFG.items[bl[i]].parts) { var j2 = have.indexOf(bl[i]); if (j2 >= 0) { have.splice(j2, 1); done[i] = true; } }
    for (i = 0; i < bl.length; i++) if (!done[i]) return bl[i];
    return null;
  }

  function invader(st, s, h) {
    if (st.sides[1 - s].sqBackT >= 0) return null;
    var best = null, bd = 1e18, R = CFG.tower.range + CFG.ai.defend;
    squad(st, 1 - s).forEach(function (u) {
      var hit = baseOpen(st, s) && d2(u.x, u.y, st.bases[s].x, st.bases[s].y) <= R * R;
      for (var i = 0; i < st.towers.length && !hit; i++) { var t = st.towers[i]; hit = t.side === s && towerOpen(st, t) && d2(u.x, u.y, t.x, t.y) <= R * R; }
      var dd = d2(u.x, u.y, h.x, h.y); if (hit && dd < bd) { bd = dd; best = u; }
    });
    return best;
  }
  function aiAct(ai, st) {
    var out = [], s = ai.side, sd = st.sides[s], h = st.heroes[s], D = CFG.diff[ai.diff], A = CFG.ai, e = 1 - s;
    if (st.over) return out;
    // 點技能：R 優先，其次 Q、E、W
    if (h.dead) { ai.mvKey = ''; ai.retreat = 0; return out; }
    var home = inFountain(st, h);
    var buyOk = D.buy && (s === 0 || st.tick >= sec(D.buyAfter || 0));
    // 在溫泉：買裝備、叫兵
    if (home && st.tick % 10 === s) {
      var nx = nextBuild(h), npl = nx ? buyPlan(h, nx, sd.gold) : null;
      if (buyOk && npl && npl.ok) out.push({ s: s, t: 'buy', k: nx });
      else if (D.summon && !squad(st, s).length && sd.gold >= CFG.summon.heavy.cost + (npl ? npl.cost : A.summonReserve)) {
        // 叫到我方兵最少的那一路
        var cnt = [0, 0, 0];
        st.units.forEach(function (u) { if (u.side === s && u.lane >= 0) cnt[u.lane]++; });
        var best = 0; for (var l = 1; l < LANES; l++) if (cnt[l] < cnt[best]) best = l;
        out.push({ s: s, t: 'summon', k: ai.sumK ? 'xbow' : 'heavy', lane: best }); ai.sumK = 1 - ai.sumK;
      }
    }
    var eh = st.heroes[e];
    if (h.hp < h.maxhp * D.retreatAt) ai.retreat = 1;
    else if (h.hp >= h.maxhp * A.backAt) ai.retreat = 0;
    // 困難：錢夠買下一件、身邊沒敵人 → 也回城買
    if (!ai.retreat && buyOk && D.recall) { var nx2 = nextBuild(h), pl2 = nx2 ? buyPlan(h, nx2, sd.gold) : null; if (pl2 && sd.gold >= pl2.cost + 200) ai.retreat = 2; }
    if (ai.retreat === 2 && home) ai.retreat = 0;
    if (ai.retreat) {
      ai.tgId = 0;
      var near = nearestEnemy(st, s, h.x, h.y, 450);

      if (ai.retreat === 1 && D.escDash && !home && !eh.dead && CFG.heroes[h.hk].keep.type === 'dash' && canAct(st, h, 'q') && d2(h.x, h.y, eh.x, eh.y) < D.escDash * D.escDash)
        out.push({ s: s, t: 'cast', k: 'q', a: Math.round(atan2(st.bases[s].y - h.y, st.bases[s].x + (s ? -60 : 60) - h.x) * 1000) / 1000 });
      if (D.recall && !near && !home) {
        if (h.recallT <= 0) out.push({ s: s, t: 'recall' });
        if (ai.mvKey !== 'n') { ai.mvKey = 'n'; out.push({ s: s, t: 'move', x: 0, y: 0 }); }
        return out;
      }
      ai.goal = [st.bases[s].x + (s ? -60 : 60), st.bases[s].y];
    } else if (st.tick % sec(D.retarget) === 0 || !ai.tgId) {
      ai.tgId = 0; ai.goal = null;

      var HU = Math.min(D.hunt, CFG.heroes[h.hk].aiHunt || D.hunt);
      var inv = invader(st, s, h);
      if (inv) ai.tgId = inv.id;
      else if (!eh.dead && h.hp > h.maxhp * 0.4 && d2(h.x, h.y, eh.x, eh.y) < HU * HU) ai.tgId = eh.id;
      else {
        var t = nearestEnemy(st, s, h.x, h.y, 700);
        if (t) ai.tgId = t.id;
        else {
          var bp = null, bd = 1e18;
          st.points.forEach(function (p) { if (p.owner !== s) { var dd = d2(h.x, h.y, p.x, p.y); if (dd < bd) { bd = dd; bp = p; } } });
          ai.goal = bp ? [bp.x, bp.y] : [st.bases[e].x, st.bases[e].y];
        }
      }
    }

    var AT = CFG.aiTower, esc = null;
    for (var ti = 0; ti < st.towers.length && !esc; ti++) {
      var tw = st.towers[ti]; if (tw.side === s || tw.hp <= 0 || !towerOpen(st, tw)) continue;
      var ER = CFG.tower.range + h.r; if (d2(h.x, h.y, tw.x, tw.y) >= ER * ER) continue;
      var low = h.hp < h.maxhp * AT.lowHp, mine = false;
      if (!low && tw.tgId === h.id) { var TR = CFG.tower.range * CFG.tower.range; for (var ui = 0; ui < st.units.length; ui++) { var uu = st.units[ui]; if (uu.side === s && uu.lane >= 0 && d2(uu.x, uu.y, tw.x, tw.y) <= TR) { mine = true; break; } } }
      if (low || (tw.tgId === h.id && !mine)) esc = tw;
    }
    if (esc) ai.escT = esc.id;
    if (ai.escT) {   // 一路退到射程外 out 才放手
      var et = st.towers[ai.escT - 5], EO = CFG.tower.range + h.r + AT.out;
      if (!et || et.hp <= 0 || d2(h.x, h.y, et.x, et.y) >= EO * EO) ai.escT = 0;
      else { ai.tgId = 0; ai.goal = [st.bases[s].x + (s ? -60 : 60), st.bases[s].y]; }
    }
    var tg = (ai.retreat || ai.escT) ? null : findTarget(st, ai.tgId);
    if (!tg) ai.tgId = 0;
    var mx = 0, my = 0, R = h.rad;
    if (tg) {
      var dx = tg.x - h.x, dy = tg.y - h.y, d = Math.sqrt(dx * dx + dy * dy), ang = Math.round(atan2(dy, dx) * 1000) / 1000;
      if (d - tg.r > R * 0.7) { mx = dx; my = dy; }

      var kite = CFG.heroes[h.hk].aiKite && D.kite && tg === eh && d < R * D.kite;
      if (kite) { mx = -dx; my = -dy; }


      var near = d - tg.r <= R, canH = canAct(st, h, 'h'), canA = canAct(st, h, 'attack');
      if (canA || canH) {
        var want = Math.min(D.chainTo, chainMax(h)), live = st.tick - h.chainT <= sec(CFG.combo.breakT) ? h.chain : 0;
        if (ai.rK !== h.chainT) { ai.rK = h.chainT; ai.rD = ai.rH = -1; }
        var ex = eh.x - h.x, ey = eh.y - h.y, held = !eh.dead && (eh.airT > 0 || eh.stunT > 0 || eh.kbT > 0);
        var flee = !eh.dead && !held && eh.mvx * ex + eh.mvy * ey > 0.5 * Math.sqrt(ex * ex + ey * ey);   // 敵將正往遠離自己的方向走
        var ready = near && live >= want, useQ = false, useE = false;
        if ((flee || ready) && !held && canAct(st, h, 'd') && D.deriveChance > 0 && ai.rD !== 0) {
          var qT = skillArea(h, 'd', ang, st), qS = CFG.heroes[h.hk].derive[heavyForm(st, h).f], qH = !eh.dead && qT(eh) && (eh.prT <= 0 || qS.kb > 0);   // 控制保護中只有擊退推得動
          if (qH ? (flee || ready) : (ready && foes(st, s, qT) >= 2)) { if (ai.rD < 0) ai.rD = rnd(ai) < D.deriveChance ? 1 : 0; useQ = ai.rD === 1; }
        }
        if (!useQ && canH && (held || ready) && ai.rH !== 0) {
          var eT = skillArea(h, 'h', ang, st), nf = foes(st, s, eT);
          if ((held && eT(eh)) || (ready && (nf >= 2 || hitTest(st, h, eT, 0) > nf + (!eh.dead && eT(eh) ? 2 : 0)))) { if (ai.rH < 0) ai.rH = rnd(ai) < D.heavyChance ? 1 : 0; useE = ai.rH === 1; }   // hitTest 敵將算 3，多出來的就是建築
        }
        if (useQ) out.push({ s: s, t: 'cast', k: 'd', a: ang });
        else if (useE) out.push({ s: s, t: 'cast', k: 'h', a: ang });
        else if (near && canA) out.push({ s: s, t: 'attack', a: ang });
      }
      // 無雙、保留技能：每 0.5 秒評估一次
      if (st.tick % 10 === 5 + s) {
        if (h.musou >= CFG.musou.max && h.musT <= 0 && hitTest(st, h, skillArea(h, 'r', ang), 0) >= D.musouMin) out.push({ s: s, t: 'cast', k: 'r', a: ang });
        else if (h.cd.q <= 0 && h.musT <= 0 && rnd(ai) < D.skillChance) {
          var K = CFG.heroes[h.hk].keep, use = false;
          if (K.type === 'rally') { var own = 0; st.units.forEach(function (u) { if (u.side === s && d2(u.x, u.y, h.x, h.y) < K.r * K.r) own++; }); use = own >= 6 && d < 400; }
          else use = hitTest(st, h, skillArea(h, 'q', ang), 0) >= A.skillMinHits;
          if (K.type === 'back') use = use && h.hp < h.maxhp * (kite ? Math.max(D.backHp, D.kiteBack || 0) : D.backHp);   // 後撤步門檻在難度表（要高於 retreatAt，否則撤退中永遠用不到）
          if (use) out.push({ s: s, t: 'cast', k: 'q', a: ang });
        }
      }
    } else if (ai.goal) {
      var gx = ai.goal[0] - h.x, gy = ai.goal[1] - h.y;
      if (gx * gx + gy * gy > 40 * 40) { mx = gx; my = gy; }
    }
    var key = 'n';
    if (mx || my) { var oc = Math.round(atan2(my, mx) / (Math.PI / 4)); key = String((oc + 8) % 8); mx = Math.round(cos(oc * Math.PI / 4) * 1000) / 1000; my = Math.round(sin(oc * Math.PI / 4) * 1000) / 1000; }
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

  var REPLAY_V = 10;
  function replayBad(rep) {   // 能播回空字串，不能播回一句中文
    if (!rep || typeof rep !== 'object' || !Array.isArray(rep.actions)) return '這個檔案不是即時對戰的重播檔。';
    if (rep.v !== REPLAY_V) return (rep.v > REPLAY_V ? '這個重播是比較新的版本錄的' : '這個重播是舊版錄的') + '，規則和現在的 v5.0.1 不同，不能播放。請用錄製時的版本開。';
    return '';
  }
  function makeReplay(st, log) {
    return { v: REPLAY_V, ver: 'v5.0.1', seed: st.seed, opts: st.opts, actions: log, result: { tick: st.tick, winner: st.winner, hash: hash(st) } };
  }
  function replayRun(rep, onTick) {
    var bad = replayBad(rep); if (bad) throw new Error(bad);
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
    sec: sec, canLearn: canLearn, chainMax: chainMax, heavyForm: heavyForm, castSkill: castSkill, heroAttack: heroAttack, buyPlan: buyPlan, autoCombine: autoCombine, nextBuild: nextBuild, heroStats: heroStats, unitStats: unitStats, fx: fx, recalc: recalc, squad: squad, campMult: campMult, inFountain: inFountain, xpNeed: xpNeed, skillArea: skillArea, canAct: canAct, hitNow: hitNow, replayBad: replayBad };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else root.Core = Core;
})(this);
