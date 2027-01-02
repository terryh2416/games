
// node sim.js --seed 1 --ai-vs-ai [--diff easy|normal|hard] [--out rep.json]   跑一局，印結果雜湊、可存重播檔
// node sim.js --replay rep.json                                              重播，印雜湊並和檔內比對
// node sim.js --batch 20 [--seed 1] [--diff easy|normal|hard]               沒給 --diff：三種難度各跑 N 局；給了只跑該難度
// node sim.js --balance 20 [--seed 1]                                        3 武將兩兩對打（6 種先後組合×N 種子，雙方 hard），印各武將總勝率與最大差
try { require('os').setPriority(19); } catch (e) {}
var fs = require('fs'), path = require('path');
// node sim.js --measure N [--seed 1] [--diff normal] [--core 另一版資料夾]      量測：敵將到 18 級時間、敵將 6:00 累計賺金、雙方第一座塔倒的時間（--core 可量舊版當基準）
var Core = require(process.argv.indexOf('--core') >= 0 ? require('path').resolve(process.argv[process.argv.indexOf('--core') + 1], 'core.js') : './core.js');
var args = process.argv.slice(2);
function opt(name, def) { var i = args.indexOf(name); return i >= 0 && args[i + 1] !== undefined && args[i + 1].slice(0, 2) !== '--' ? args[i + 1] : (i >= 0 ? true : def); }
function fmt(t) { var s = Math.round(t / Core.TPS); return Math.floor(s / 60) + '分' + ('0' + s % 60).slice(-2) + '秒'; }
function summary(st) {
  return { tick: st.tick, time: fmt(st.tick), winner: st.winner, reason: st.endReason, opts: st.opts, baseHp: st.bases.map(function (b) { return Math.round(b.hp); }),
    heroLv: st.heroes.map(function (h) { return h.lv; }), items: st.heroes.map(function (h) { return h.items.length; }), kills: st.stats.kills, heroDeaths: st.stats.heroDeaths,
    towerDmg: st.stats.towerDmg.map(Math.round), baseDmg: st.stats.baseDmg.map(Math.round), towersLost: st.stats.towersLost,
    gold: st.stats.goldEarned.map(Math.round), recalls: st.stats.recalls, summons: st.stats.summons, buys: st.stats.buys, hash: Core.hash(st) };
}
var DIFFS = ['easy', 'normal', 'hard'], DN = { easy: '簡單', normal: '普通', hard: '困難' };
var diffArg = opt('--diff'); if (diffArg !== undefined && DIFFS.indexOf(diffArg) < 0) { console.log('--diff 要是 easy|normal|hard'); process.exit(2); }

if (opt('--replay')) {
  var rep = JSON.parse(fs.readFileSync(opt('--replay'), 'utf8'));
  if (Core.replayBad(rep)) { console.log(Core.replayBad(rep)); process.exit(2); }
  var t0 = process.hrtime.bigint(), st = Core.replayRun(rep), ms = Number(process.hrtime.bigint() - t0) / 1e6, sm = summary(st);
  console.log(JSON.stringify(sm));
  console.log('重播雜湊 ' + sm.hash + '｜檔內雜湊 ' + (rep.result && rep.result.hash) + '｜' + (rep.result && rep.result.hash === sm.hash ? '一致' : '不一致') + '｜耗時 ' + ms.toFixed(0) + 'ms');
  process.exit(rep.result && rep.result.hash === sm.hash ? 0 : 1);
} else if (opt('--balance')) {
  // 3 名武將兩兩對打（不含同名，6 種先後組合），每組 N 個種子（從 --seed 起），雙方都用 hard 電腦
  var nb = +opt('--balance'), sb = +opt('--seed', 1), HK = Core.HKEYS, HN = {}, win = {}, games = {};
  HK.forEach(function (k) { HN[k] = Core.CFG.heroes[k].name; win[k] = 0; games[k] = 0; });
  HK.forEach(function (a) { HK.forEach(function (b) {
    if (a === b) return;
    var pw = [0, 0, 0];
    for (var i = 0; i < nb; i++) {
      var r = Core.runGame(sb + i, [0, 1], 0, { heroes: [a, b], diffs: ['hard', 'hard'] }), w = r.st.winner;
      games[a]++; games[b]++;
      if (w === 0) { win[a] += 1; pw[0]++; } else if (w === 1) { win[b] += 1; pw[1]++; } else { win[a] += 0.5; win[b] += 0.5; pw[2]++; }
    }
    console.log('[' + HN[a] + '（左）vs ' + HN[b] + '（右）] ' + nb + ' 局：左勝 ' + pw[0] + '／右勝 ' + pw[1] + '／平 ' + pw[2]);
  }); });
  var rates = HK.map(function (k) { return win[k] / games[k] * 100; });
  HK.forEach(function (k, i) { console.log('== ' + HN[k] + '（' + k + '）總勝率 ' + rates[i].toFixed(1) + '%（' + win[k] + '／' + games[k] + '）'); });
  console.log('== 最大差 ' + (Math.max.apply(0, rates) - Math.min.apply(0, rates)).toFixed(1) + ' 個百分點');
} else if (opt('--kill-test')) {

  var U = Core.CFG.units, lvs = [1, 6, 11], allOk = true;
  var scene = function (hk, lv) {
    var st = Core.create(1, { heroes: [hk, hk === 'meng' ? 'gong' : 'meng'] }), h = st.heroes[0], eh = st.heroes[1];
    st.units = []; eh.dead = true; eh.respawnT = 99999; h.x = 1200; h.y = 900; h.lv = lv; Core.recalc(h); h.hp = h.maxhp;
    return st;
  };
  var put = function (st, kind, hp) { var c = U[kind]; var t = { id: 999, kind: kind, side: 1, x: 1270, y: 900, r: c.r, hp: hp || c.hp, maxhp: hp || c.hp, lane: 1, wp: 1, cd: 0, tg: 0, slot: 0, bT: 0, bM: 1, stunT: 0, airT: 0, kbx: 0, kby: 0, kbT: 0 }; st.units.push(t); return t; };
  console.log('【輕擊幾下倒】（每下之間 0.45 秒，打不到算 99）');
  Core.HKEYS.forEach(function (hk) {
    var row = [];
    lvs.forEach(function (lv) {
      ['inf', 'arc', 'cap'].forEach(function (kind) {
        var st = scene(hk, lv), h = st.heroes[0], t = put(st, kind), n = 0;
        while (t.hp > 0 && n < 99) { st.tick += 9; t.x = 1270; t.y = 900; Core.heroAttack(st, h, 0); Core.hitNow(st, h); n++; }
        row.push(lv + '級打' + U[kind].name + ' ' + n + ' 下');
        if (lv === 1 && kind !== 'cap' && (n < 1 || n > 3)) allOk = false;
      });
    });
    console.log(Core.CFG.heroes[hk].name + '：' + row.join('｜'));
  });
  console.log('【重擊表實測】（1 級、打一個血很厚的靶；輕擊 n 段後接重擊＝第 n 式）');
  Core.HKEYS.forEach(function (hk) {
    var H = Core.CFG.heroes[hk], tags = [];
    for (var f = 0; f <= 6; f++) {
      var st = scene(hk, f === 6 ? 11 : 1), h = st.heroes[0], t = put(st, 'cap', 1e7);
      var S = H.heavy[Math.min(f, 5)];
      t.x = S.shape === 'circle' && S.off ? 1200 + S.off : S.shape === 'dash' ? 1200 + S.dist + 30 : 1270;
      h.chain = f; h.chainT = st.tick;
      var hp0 = t.hp; Core.castSkill(st, h, 'h', 0);
      for (var k = 0; k < 20 && h.hvN > 0; k++) Core.step(st, []);
      tags.push((f === 6 ? '第5式強化' : '第' + f + '式') + S.name + '（' + S.tag + '）' + Math.round(hp0 - t.hp));
      if (f < 6) { if (tags.slice(0, f).some(function (x) { return x.indexOf('（' + S.tag + '）') >= 0; })) allOk = false; }
      if (!(hp0 - t.hp > 0)) allOk = false;
    }
    console.log(H.name + '：' + tags.join('｜'));
  });
  console.log(allOk ? '幾下倒／重擊表測試：對' : '幾下倒／重擊表測試：有不對');
  process.exit(allOk ? 0 : 1);
} else if (opt('--xbow-test')) {
  // 一隊弩兵（敵方）單獨打玩家方中路第一座滿血塔：沒有兵線、雙方英雄都不在場
  var st = Core.create(+opt('--seed', 1), {}), C = Core.CFG, sm = C.summon.xbow;
  st.units = []; st.waveT = 1e9; st.heroes.forEach(function (h) { h.dead = true; h.respawnT = 1e9; });
  var tw = st.towers.filter(function (t) { return t.side === 0 && t.lane === 1; }).sort(function (a, b) { return b.x - a.x; })[0];
  var xs = [];
  for (var xi = 0; xi < sm.n; xi++) { st.units.push({ id: 5000 + xi, kind: 'xbow', side: 1, x: tw.x + 300 + xi * 12, y: tw.y + (xi % 2 ? 10 : -10), r: C.units.xbow.r, hp: C.units.xbow.hp, maxhp: C.units.xbow.hp, lane: 1, wp: 1, cd: 0, tg: 0, slot: 0, bT: 0, bM: 1 }); xs.push(st.units[st.units.length - 1]); }
  var alive = function () { return xs.filter(function (u) { return u.hp > 0 && st.units.indexOf(u) >= 0; }).length; };
  while (st.tick < Core.sec(180) && tw.hp > 0 && alive() > 0) Core.step(st, []);
  var ok2 = tw.hp > 0 && alive() === 0;
  console.log('弩兵隊 ' + sm.n + ' 名（每名 血' + C.units.xbow.hp + ' 攻' + C.units.xbow.dmg + '）打滿血塔（血' + C.tower.hp + ' 攻' + C.tower.dmg + '）：' + fmt(st.tick) + ' 後 塔剩 ' + Math.round(tw.hp) + ' 血、弩兵剩 ' + alive() + ' 名｜' + (ok2 ? '塔沒倒、整隊死光：對' : '不對'));
  process.exit(ok2 ? 0 : 1);
} else if (opt('--measure')) {
  var mn = +opt('--measure'), ms0 = +opt('--seed', 1), mdf = diffArg || 'normal', T = Core.TPS, mrows = [];
  for (var mi = 0; mi < mn; mi++) {
    var mseed = ms0 + mi, mst = Core.create(mseed, { diff: mdf }), mais = [Core.createAI(0, mseed, 'hard'), Core.createAI(1, mseed, mdf)];
    var lv18 = null, g6 = null, ft = null, mlim = Core.sec(Core.CFG.maxTime) + 1;
    while (!mst.over && mst.tick < mlim) {
      Core.step(mst, Core.aiAct(mais[0], mst).concat(Core.aiAct(mais[1], mst)));
      if (lv18 === null && mst.heroes[1].lv >= 18) lv18 = mst.tick / T / 60;
      if (g6 === null && mst.tick >= 360 * T) { g6 = mst.stats.goldEarned[1]; var lv6 = mst.heroes[1].lv; }
      if (ft === null && mst.towers.some(function (t) { return t.hp <= 0; })) ft = mst.tick / T / 60;
    }
    mrows.push({ seed: mseed, heroes: mst.opts.heroes.join('/'), lv18: lv18, gold600: g6, firstTower: ft, lv6: lv6, lvEnd: mst.heroes[1].lv, end: mst.tick / T / 60, winner: mst.winner });
  }
  var mavg = function (k) { var v = mrows.map(function (r) { return r[k]; }).filter(function (x) { return x !== null; }); return v.length ? (v.reduce(function (a, b) { return a + b; }, 0) / v.length).toFixed(2) + (v.length < mrows.length ? '（' + v.length + '/' + mrows.length + ' 局有值）' : '') : '無'; };
  mrows.forEach(function (r) { console.log(JSON.stringify(r, function (k, v) { return typeof v === 'number' ? +v.toFixed(2) : v; })); });
  console.log('平均（' + mdf + '）敵將18級(分)=' + mavg('lv18') + '  敵將6:00賺金=' + mavg('gold600') + '  第一座塔倒(分)=' + mavg('firstTower') + '  局長(分)=' + mavg('end'));
} else if (opt('--batch')) {
  var n = +opt('--batch'), s0 = +opt('--seed', 1), rows = [], list = diffArg ? [diffArg] : DIFFS;
  list.forEach(function (df) {
    for (var i = 0; i < n; i++) {
      var t1 = process.hrtime.bigint(), r = Core.runGame(s0 + i, [0, 1], 0, { diffs: ['hard', df] });
      var ms2 = Number(process.hrtime.bigint() - t1) / 1e6, sm2 = summary(r.st);
      rows.push({ df: df, seed: s0 + i, sec: r.st.tick / Core.TPS, w: r.st.winner, why: r.st.endReason, ms: ms2, td: r.st.stats.towerDmg[0] + r.st.stats.towerDmg[1], tl: r.st.stats.towersLost[0] + r.st.stats.towersLost[1] });
      console.log('[' + DN[df] + '] seed ' + (s0 + i) + '：' + sm2.time + '｜勝方 ' + sm2.winner + '｜' + sm2.reason + '｜武將 ' + sm2.opts.heroes + '｜等級 ' + sm2.heroLv + '｜裝備 ' + sm2.items + '｜英雄陣亡 ' + sm2.heroDeaths + '｜回城 ' + sm2.recalls + '｜叫兵 ' + sm2.summons + '｜塔倒 ' + sm2.towersLost + '｜賺金 ' + sm2.gold + '｜' + ms2.toFixed(0) + 'ms');
    }
  });
  var N = rows.length, secs = rows.map(function (r) { return r.sec; }), avg = secs.reduce(function (a, b) { return a + b; }, 0) / N;
  var to = rows.filter(function (r) { return r.why === 'timeout'; }).length;
  var tdSum = rows.reduce(function (a, r) { return a + r.td; }, 0), tlSum = rows.reduce(function (a, r) { return a + r.tl; }, 0);
  var msAvg = rows.reduce(function (a, r) { return a + r.ms; }, 0) / N;
  console.log('== 塔造成的總傷害 ' + Math.round(tdSum) + '（每局平均 ' + Math.round(tdSum / N) + '）｜每局平均倒塔 ' + (tlSum / N).toFixed(1) + ' 座');
  console.log('== 全部 ' + N + ' 局：平均 ' + (avg / 60).toFixed(1) + ' 分，範圍 ' + (Math.min.apply(0, secs) / 60).toFixed(1) + '～' + (Math.max.apply(0, secs) / 60).toFixed(1) + ' 分｜逾時 ' + to + '｜單局平均 ' + msAvg.toFixed(0) + 'ms');
  list.forEach(function (df) {
    var R = rows.filter(function (r) { return r.df === df; }), w = [0, 0, 0];
    R.forEach(function (r) { w[r.w === -1 ? 2 : r.w]++; });
    var a2 = R.reduce(function (a, r) { return a + r.sec; }, 0) / R.length / 60;
    console.log('== 難度 ' + DN[df] + '（' + R.length + ' 局）：玩家方勝率 ' + Math.round(w[0] / R.length * 100) + '%（勝 ' + w[0] + '／敗 ' + w[1] + '／平 ' + w[2] + '）｜局長 ' + a2.toFixed(1) + ' 分');
  });
} else {
  var seed = +opt('--seed', 1);
  if (!opt('--ai-vs-ai')) { console.log('用法：node sim.js --seed S --ai-vs-ai [--diff D] [--out 檔]｜--replay 檔｜--batch N [--diff D]'); process.exit(2); }
  var t2 = process.hrtime.bigint(), g = Core.runGame(seed, [0, 1], 0, { diffs: ['hard', diffArg || 'normal'] });
  var ms3 = Number(process.hrtime.bigint() - t2) / 1e6;
  console.log(JSON.stringify(summary(g.st)));
  console.log('action 數 ' + g.replay.actions.length + '｜耗時 ' + ms3.toFixed(0) + 'ms');
  var out = opt('--out'); if (out && out !== true) { fs.writeFileSync(out, JSON.stringify(g.replay)); console.log('重播檔 → ' + path.resolve(out)); }
}
