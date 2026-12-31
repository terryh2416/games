// 即時對戰 — 無畫面跑局。雙方都由電腦武將下，電腦只看得到自己視野內的東西。
// node sim.js --seed 1 --ai-vs-ai [--diffs hard,normal] [--heroes meng,jun] [--out rep.json]   跑一局，印結果雜湊、可存重播檔
// node sim.js --replay rep.json                          重播，印雜湊並和檔內比對
// node sim.js --batch 27 [--seed 1] [--diff normal]      雙方同難度，9 種武將組合輪流，印局長、武將傷害占比、花兵、佔點
// node sim.js --balance 15 [--seed 1] [--diff normal]    3 名武將兩兩對打（6 種先後 × N 局），印各武將勝率；每名武將打 4N 局
// node sim.js --mirror 20 [--seed 1] [--diff normal] [--heroes meng]  同武將鏡像（預設 3 名 × N 局），印左方勝率
// node sim.js --versus hard,easy 40 [--seed 1]           兩種難度對打，左右輪流，印前者勝率（難度也可填測試策略 noNeutral、onlyLane、onlyDefend、onlyPoints）
// 都可加 --workers 1～4（預設 1）、--set 路徑=值,路徑=值（暫時改 config 試數值，如 --set tower.hp=5000）
// 所有批次用預設 1 個工人，全部最低優先。
var os = require('os');
try { os.setPriority(19); } catch (e) {}
var fs = require('fs'), path = require('path'), cp = require('child_process');
var Core = require('./core.js');

function applySet(txt) {
  if (!txt || txt === true) return;
  txt.split(',').forEach(function (kv) {
    var p = kv.split('=')[0].split('.'), o = Core.CFG, k = p.pop();
    p.forEach(function (x) { o = o[x]; });
    if (!o || !(k in o)) throw new Error('config 沒有 ' + kv);
    o[k] = JSON.parse(kv.split('=')[1].replace(/;/g, ','));
  });
}
function fmt(t) { var s = Math.round(t / Core.TPS); return Math.floor(s / 60) + '分' + ('0' + s % 60).slice(-2) + '秒'; }
function spent(st, s) { var o = {}; st.log.forEach(function (e) { if (e[1] === s && e[2] === '兵' && e[4] < 0) o[e[3]] = (o[e[3]] || 0) - e[4]; }); return o; }
function summary(st) {
  var S = st.stats;
  return { tick: st.tick, time: fmt(st.tick), winner: st.winner, reason: st.endReason, opts: st.opts, baseHp: st.bases.map(function (b) { return Math.round(b.hp); }),
    heroLv: st.heroes.map(function (h) { return h.lv; }), tech: st.sides.map(function (d) { return d.tech; }), research: S.research, reserve: st.sides.map(function (d) { return d.reserve; }), iron: st.sides.map(function (d) { return d.iron; }), spent: [spent(st, 0), spent(st, 1)], caps: S.caps,
    kills: S.kills, heroKills: S.heroKills, heroDeaths: S.heroDeaths, towersLost: S.towersLost, dealt: S.dealt, actions: undefined, hash: Core.hash(st) };
}
// 武將親手傷害占我方對兵、塔、守軍總傷害的比例
function heroShare(st) { var a = 0, t = 0; st.stats.dealt.forEach(function (d) { for (var k in d) { t += d[k]; if (k === 'hero') a += d[k]; } }); return a / t * 100; }
function runJob(j) {
  var t = Date.now(), g = Core.runGame(j.seed, [0, 1], 0, { diffs: j.diffs, heroes: j.heroes }), st = g.st, S = st.stats, k5 = [{}, {}];
  st.log.forEach(function (e) { if (e[2] === '兵' && e[0] <= 300 * Core.TPS && (e[4] < 0 || e[3] === '留守')) k5[e[1]][e[3]] = 1; });
  return { seed: j.seed, heroes: j.heroes, diffs: j.diffs, w: st.winner, why: st.endReason, min: st.tick / Core.TPS / 60, share: heroShare(st), dealt: S.dealt, spent: [spent(st, 0), spent(st, 1)], kinds5: k5.map(function (o) { return Object.keys(o); }),
    research: S.research, caps: S.caps, deaths: S.heroDeaths, hk: S.heroKills, gl: S.guardLost, tl: S.towersLost, lv: st.heroes.map(function (h) { return h.lv; }), hash: Core.hash(st), ms: Date.now() - t };
}
// 平行跑：開 n 個子行程，誰有空誰拿下一局；結果照原順序排
function runJobs(jobs, n, setTxt, onDone) {   // onDone(做完幾局, 總局數)
  n = Math.max(1, Math.min(4, n || 4, jobs.length));
  return new Promise(function (res, rej) {
    var out = [], next = 0, done = 0;
    for (var i = 0; i < n; i++) (function () {
      var c = cp.fork(__filename, ['--worker'].concat(setTxt ? ['--set', setTxt] : []));
      function feed() { if (next < jobs.length) { c.send({ i: next, j: jobs[next] }); next++; } else c.disconnect(); }
      c.on('message', function (m) { out[m.i] = m.r; done++; if (onDone) onDone(done, jobs.length); if (done === jobs.length) res(out); feed(); });
      c.on('exit', function (code) { if (code) rej(new Error('子行程結束碼 ' + code)); });
      feed();
    })();
  });
}
var HK = Core.HKEYS, HN = {}; HK.forEach(function (k) { HN[k] = Core.CFG.heroes[k].name; });
function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
var jobsOf = {
  batch: function (n, s0, d) { var L = []; for (var i = 0; i < n; i++) L.push({ seed: s0 + i, heroes: [HK[i % 3], HK[((i / 3) | 0) % 3]], diffs: [d, d] }); return L; },
  balance: function (n, s0, d) { var L = []; HK.forEach(function (a) { HK.forEach(function (b) { if (a !== b) for (var i = 0; i < n; i++) L.push({ seed: s0 + i, heroes: [a, b], diffs: [d, d] }); }); }); return L; },
  mirror: function (n, s0, d, hs) { var L = []; (hs || HK).forEach(function (a) { for (var i = 0; i < n; i++) L.push({ seed: s0 + i, heroes: [a, a], diffs: [d, d] }); }); return L; },
  versus: function (n, s0, a, b) { var L = []; for (var i = 0; i < n; i++) { var k = (i / 2) | 0, hs = [HK[k % 3], HK[((k / 3) | 0) % 3]]; L.push({ seed: s0 + k, heroes: i & 1 ? [hs[1], hs[0]] : hs, diffs: i & 1 ? [b, a] : [a, b] }); } return L; }
};
// 統計：總覽、各武將勝率（平手算 0.5）、左方勝率、前者難度勝率
function overview(R) {
  var m = R.map(function (r) { return r.min; }), two = function (k) { return avg(R.map(function (r) { return (r[k][0] + r[k][1]) / 2; })); }, sp = {}, dl = {};
  R.forEach(function (r) { [0, 1].forEach(function (s) { var k; for (k in r.spent[s]) sp[k] = (sp[k] || 0) + r.spent[s][k] / R.length / 2; for (k in r.dealt[s]) dl[k] = (dl[k] || 0) + r.dealt[s][k] / R.length / 2; }); });
  return { n: R.length, avg: avg(m), min: Math.min.apply(0, m), max: Math.max.apply(0, m), timeout: R.filter(function (r) { return r.why === 'timeout'; }).length, share: avg(R.map(function (r) { return r.share; })),
    research: two('research'), caps: two('caps'), deaths: two('deaths'), tl: two('tl'), lv: two('lv'), spent: sp, dealt: dl, ms: avg(R.map(function (r) { return r.ms; })) };
}
function heroRates(R) { var o = {}; HK.forEach(function (k) { o[k] = { w: 0, n: 0 }; }); R.forEach(function (r) { [0, 1].forEach(function (s) { var x = o[r.heroes[s]]; x.n++; x.w += r.w === s ? 1 : r.w < 0 ? 0.5 : 0; }); }); HK.forEach(function (k) { o[k].rate = o[k].w / o[k].n * 100; }); return o; }
function leftRate(R) { return avg(R.map(function (r) { return r.w === 0 ? 1 : r.w < 0 ? 0.5 : 0; })) * 100; }
function diffRate(R, a) { return avg(R.map(function (r) { return r.w < 0 ? 0.5 : r.diffs[r.w] === a ? 1 : 0; })) * 100; }
function ovText(o) {
  var kv = function (x) { return Object.keys(x).map(function (k) { return k + ' ' + Math.round(x[k]); }).join('、'); };
  return '== ' + o.n + ' 局：平均 ' + o.avg.toFixed(1) + ' 分（' + o.min.toFixed(1) + '～' + o.max.toFixed(1) + '）｜逾時 ' + o.timeout + '｜武將親手傷害占 ' + o.share.toFixed(1) + '%' +
    '｜每方平均：倒塔 ' + o.tl.toFixed(1) + '、研究 ' + o.research.toFixed(1) + ' 級、佔據點 ' + o.caps.toFixed(1) + ' 次、陣亡 ' + o.deaths.toFixed(1) + '、等級 ' + o.lv.toFixed(1) + '｜花兵：' + kv(o.spent) + '｜傷害：' + kv(o.dealt) + '｜單局 ' + Math.round(o.ms) + 'ms';
}
module.exports = { Core: Core, runJobs: runJobs, jobsOf: jobsOf, overview: overview, heroRates: heroRates, leftRate: leftRate, diffRate: diffRate, ovText: ovText, summary: summary, runJob: runJob, applySet: applySet, HN: HN };
if (require.main !== module) return;

var args = process.argv.slice(2);
function opt(name, def) { var i = args.indexOf(name); return i >= 0 ? (args[i + 1] !== undefined && args[i + 1].slice(0, 2) !== '--' ? args[i + 1] : true) : def; }
var setTxt = opt('--set', ''); applySet(setTxt);
if (args[0] === '--worker') { process.on('message', function (m) { process.send({ i: m.i, r: runJob(m.j) }); }); return; }
var DIFFS = Object.keys(Core.CFG.diff), s0 = +opt('--seed', 1), df = opt('--diff', 'normal'), W = +opt('--workers', 1);
function chk(list, all, what) { list.forEach(function (x) { if (all.indexOf(x) < 0) { console.log(what + ' 要是 ' + all.join('|')); process.exit(2); } }); return list; }
chk([df], DIFFS, '難度');
(async function () {
  var R, n;
  if (opt('--replay')) {
    var rep = JSON.parse(fs.readFileSync(opt('--replay'), 'utf8')), st = Core.replayRun(rep), sm = summary(st), same = !!rep.result && rep.result.hash === sm.hash;
    console.log(JSON.stringify(sm));
    console.log('重播雜湊 ' + sm.hash + '｜檔內雜湊 ' + (rep.result && rep.result.hash) + '｜' + (same ? '一致' : '不一致'));
    process.exit(same ? 0 : 1);
  } else if ((n = +opt('--batch', 0))) {
    R = await runJobs(jobsOf.batch(n, s0, df), W, setTxt);
    R.forEach(function (r) { console.log('seed ' + r.seed + '｜' + HN[r.heroes[0]] + ' 對 ' + HN[r.heroes[1]] + '｜' + r.min.toFixed(1) + ' 分｜勝方 ' + ['左', '右'][r.w] + '｜研究 ' + r.research + '｜佔點 ' + r.caps + '｜陣亡 ' + r.deaths + '｜武將占 ' + r.share.toFixed(0) + '%'); });
    console.log(ovText(overview(R)));
  } else if ((n = +opt('--balance', 0))) {
    R = await runJobs(jobsOf.balance(n, s0, df), W, setTxt);
    HK.forEach(function (a) { HK.forEach(function (b) { if (a !== b) { var Q = R.filter(function (r) { return r.heroes[0] === a && r.heroes[1] === b; }); console.log(HN[a] + '（左）對 ' + HN[b] + '（右）：左勝率 ' + leftRate(Q).toFixed(0) + '%'); } }); });
    var hr = heroRates(R); HK.forEach(function (k) { console.log('== ' + HN[k] + ' 勝率 ' + hr[k].rate.toFixed(1) + '%（' + hr[k].n + ' 局）'); });
    console.log(ovText(overview(R)));
  } else if ((n = +opt('--mirror', 0))) {
    var mh = opt('--heroes') ? chk(String(opt('--heroes')).split(','), HK, '武將') : HK;
    R = await runJobs(jobsOf.mirror(n, s0, df, mh), W, setTxt);
    mh.forEach(function (k) { console.log(HN[k] + ' 鏡像：左方勝率 ' + leftRate(R.filter(function (r) { return r.heroes[0] === k; })).toFixed(1) + '%'); });
    console.log('== 鏡像左方勝率 ' + leftRate(R).toFixed(1) + '%（' + R.length + ' 局）'); console.log(ovText(overview(R)));
  } else if (opt('--versus')) {
    var ab = chk(String(opt('--versus')).split(','), DIFFS, '難度'); n = +args[args.indexOf('--versus') + 2] || 40;
    R = await runJobs(jobsOf.versus(n, s0, ab[0], ab[1]), W, setTxt);
    console.log('== ' + Core.CFG.diff[ab[0]].name + ' 對 ' + Core.CFG.diff[ab[1]].name + '：前者勝率 ' + diffRate(R, ab[0]).toFixed(1) + '%（' + n + ' 局）'); console.log(ovText(overview(R)));
  } else if (opt('--ai-vs-ai')) {
    var ds = chk(String(opt('--diffs', 'hard,normal')).split(','), DIFFS, '難度'), hs = opt('--heroes'), g = Core.runGame(s0, [0, 1], 0, { diffs: ds, heroes: hs ? chk(hs.split(','), HK, '武將') : undefined });
    console.log(JSON.stringify(summary(g.st))); console.log('action 數 ' + g.replay.actions.length);
    var out = opt('--out'); if (out && out !== true) { fs.writeFileSync(out, JSON.stringify(g.replay)); console.log('重播檔 → ' + path.resolve(out)); }
  } else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 11).join('\n')); process.exit(2); }
})();
