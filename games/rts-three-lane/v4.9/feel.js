/* feel.js：打擊表現層（共用模組，單檔複製就能用）
 * 只收「命中事件」、只改畫面和聲音；不讀也不寫遊戲的模擬狀態。
 * 瀏覽器：window.Feel；node：require('./feel.js')（沒有 THREE、沒有聲音時照樣跑邏輯與紀錄）。
 * 時間單位＝秒，角度＝度，長度＝遊戲世界單位（基準：一個小兵高約 28）；2D 用的長度是「身高的比例」或「一格的比例」，看 FEEL.two。
 * 規則看全域 skill〈打擊感〉；哪些行為和舊版不同看 收回對照.md。 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(root); else root.Feel = factory(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  // ===================== 所有門檻數字都在這張表 =====================
  var FEEL = {
    level: {
      //        準備       揮下        收招          前傾     前踏      跳起    後仰     後仰全長(含停頓)  後退     踉蹌距離      踉蹌時間          停頓       閃白         火花       碎屑       星芒       衝擊環     震動(佔鏡距) 震動時間
      '普通': { windup: 0.12, swing: 0.05, recover: 0.16, bow: 9,  lunge: 5,  hop: 0,  lean: 16, leanTime: 0.18, push: 3,  stagger: 0,  staggerTime: 0,    stop: 0,    flash: 0.055, sparks: 8,  chips: 4,  star: 24, ring: 0,   shake: 0,     shakeTime: 0,    swish: '揮擊輕', hit: '輕擊', extra: null },
      '重擊': { windup: 0.22, swing: 0.06, recover: 0.26, bow: 17, lunge: 10, hop: 0,  lean: 32, leanTime: 0.2,  push: 7,  stagger: 24, staggerTime: 0.45, stop: 0.07, flash: 0.075, sparks: 20, chips: 9,  star: 46, ring: 42,  shake: 0,     shakeTime: 0,    swish: '揮擊重', hit: '重擊', extra: null },
      '必殺': { windup: 0.34, swing: 0.07, recover: 0.38, bow: 24, lunge: 16, hop: 24, lean: 46, leanTime: 0.2,  push: 12, stagger: 42, staggerTime: 0.6,  stop: 0.095, flash: 0.09, sparks: 40, chips: 16, star: 84, ring: 105, shake: 0.011, shakeTime: 0.12, swish: '揮擊重', hit: '重擊', extra: '必殺' }
    },
    building: {   // 建築和塔被打：晃一下（度、世界單位、秒）
      '普通': { tilt: 1.8, shift: 2.0, time: 0.26 }, '重擊': { tilt: 3.4, shift: 4, time: 0.34 }, '必殺': { tilt: 5, shift: 6, time: 0.42 },
      chipMult: 2.2, flashMax: 0.05,
      wearAt: [0.5, 0.2],           // 血量剩一半、剩兩成時換外觀
      wearColor: [0.74, 0.5],       // 兩個階段的明暗倍率
      wearTilt: [0, 3.2],           // 兩個階段的歪斜角度
      smokeEvery: 0.28,             // 第二階段冒煙間隔
      fall: 1.1, fallTilt: 11, ruinAt: 0.62, fallBurst: 0.11, shake: 0.013, shakeTime: 0.15   // 倒下
    },
    death: {      // 倒下過程：fall 倒地用時、dist 飛出距離、height 騰空高度、turns 多翻幾圈
      '普通': { fall: 0.42, dist: 7, height: 0, turns: 0 }, '重擊': { fall: 0.4, dist: 40, height: 12, turns: 0 }, '必殺': { fall: 0.58, dist: 74, height: 38, turns: 1 },
      angle: 86, rest: 0.55, sink: 0.45, thick: 4, bossShake: 0.013, bossShakeTime: 0.15
    },
    flash: { minGap: 0.25, perSec: 3, lit: [0.34, 0.2, 0.06] },   // 同一個目標兩次閃白至少隔多久、任何 1 秒最多幾次；lit＝建築變亮時加的紅綠藍
    shake: { hz: 26, minGap: 0.5 }, // 兩次震動至少隔多久
    jitter: { amp: 0.05, hz: 30 },  // 停頓時被打的抖：幅度（身高的比例，越抖越小）、每秒換向次數
    mine: { stop: [0.03, 0.05], shakeMax: 0.3, shakeTime: 0.065, shakeGap: 0.07 },   // 親手打中（預設都關）：輕擊停頓範圍、震動最多是必殺的幾成、震多久、至少隔多久
    air: { lean: 14, push: 4 },     // 被挑飛的人（ev.air）只頂一下
    fade: { rest: 0.15, fade: 0.5 },   // 死亡改淡出（death:'淡出'，2D 模型一律用這個）：躺多久、淡出多久
    group: { share: 0.05 },         // 小兵：同一個人同一級、這麼短時間內打中的，共用一個聲音和一團火花
    hurt: { time: 0.4 },            // 自己被打：方向提示多久淡掉
    /* 2D 模型。長度：單張圖、建築、小兵＝身高的比例，棋子＝一格的比例，像素＝幾個像素點；rot＝度；time＝停頓之後多久彈回（沒寫就用 leanTime 扣掉停頓） */
    two: {
      '單張圖': { rot: { '普通': 9.6, '重擊': 19.2, '必殺': 27.6 }, push: { '普通': 0, '重擊': 0, '必殺': 0 }, wide: 0.06, squash: 0.12 },
      '像素':   { px: { '普通': 1, '重擊': 2, '必殺': 2 }, time: { '普通': 0.16, '重擊': 0.16, '必殺': 0.16 } },   // 重擊那格＝停頓＋time，所以比普通久
      '建築':   { rot: { '普通': 1.8, '重擊': 3.4, '必殺': 5 }, push: { '普通': 0.033, '重擊': 0.067, '必殺': 0.1 }, time: { '普通': 0.26, '重擊': 0.34, '必殺': 0.42 } },   // 只動上半部
      '小兵':   { rot: { '普通': 7.2, '重擊': 14.4, '必殺': 20.7 }, push: { '普通': 0, '重擊': 0.48, '必殺': 0.85 }, time: { '普通': 0.18, '重擊': 0.45, '必殺': 0.6 } },
      '棋子':   { rot: { '普通': 0, '重擊': 0, '必殺': 0 }, push: { '普通': 0.08, '重擊': 0.15, '必殺': 0.2 }, time: { '普通': 0.18, '重擊': 0.24, '必殺': 0.3 }, half: 0.3 }   // half＝棋子半寬；退多遠＋half 不超過半格
    },
    fx: { maxSparks: 240, maxChips: 140, maxDust: 24, maxStar: 12, maxRing: 6, maxTrail: 12, maxCorpses: 8, sparkLife: [0.14, 0.3], chipLife: [0.22, 0.36], starLife: 0.13, ringLife: 0.28, trailLife: 0.12, gravity: 420 },
    material: {
      '肉':   { spark: 0xfff0cf, sparkMult: 0.6, chip: 0xcbb48c, chipMult: 1.0, dust: 0xd9c8a4, sound: '肉' },
      '盔甲': { spark: 0xffd257, sparkMult: 1.35, chip: 0xc9ced6, chipMult: 0.5, dust: 0xd9d2c0, sound: '盔甲' },
      '木石': { spark: 0xffe3ab, sparkMult: 0.5, chip: 0x99907e, chipMult: 1.6, dust: 0xb5ab98, sound: '木石' }
    },
    audio: { maxVoices: 12, maxSame: 3, pitchSpread: 0.07, pitchStep: 0.015, volume: 0.85, fadeOut: 0.012 },
    // 聲音：pri 優先（大的先）；layers 每層 [類型, 延遲, 長度, 起頻, 終頻, 音量, Q]，類型＝振盪波形，或 bp/lp/hp＝濾波雜訊
    sound: {
      '揮擊輕':   { pri: 1, layers: [['bp', 0, 0.10, 900, 2600, 0.20, 1.4]] },
      '揮擊重':   { pri: 2, layers: [['bp', 0, 0.17, 380, 1700, 0.40, 1.2], ['sine', 0, 0.15, 150, 70, 0.14]] },
      '輕擊肉':   { pri: 3, layers: [['sine', 0, 0.085, 210, 72, 0.75], ['lp', 0, 0.045, 1500, 380, 0.75, 0.7], ['hp', 0, 0.010, 2600, 2600, 0.22, 0.7]] },
      '輕擊盔甲': { pri: 3, layers: [['square', 0, 0.075, 1320, 1270, 0.10], ['triangle', 0, 0.12, 2090, 2030, 0.17], ['triangle', 0, 0.09, 3370, 3300, 0.11], ['bp', 0, 0.022, 4300, 3200, 0.55, 0.9], ['sine', 0, 0.05, 240, 110, 0.40]] },
      '輕擊木石': { pri: 3, layers: [['triangle', 0, 0.065, 430, 215, 0.55], ['bp', 0, 0.075, 760, 420, 0.95, 1.5], ['bp', 0.028, 0.05, 1500, 900, 0.32, 2.0]] },
      '重擊肉':   { pri: 5, layers: [['sine', 0, 0.21, 165, 40, 1.0], ['lp', 0, 0.09, 1300, 200, 1.1, 0.8], ['hp', 0, 0.014, 2200, 2200, 0.35, 0.7]] },
      '重擊盔甲': { pri: 5, layers: [['sine', 0, 0.18, 190, 48, 0.85], ['square', 0, 0.14, 890, 850, 0.13], ['triangle', 0, 0.25, 1490, 1440, 0.20], ['triangle', 0, 0.19, 2630, 2560, 0.14], ['bp', 0, 0.045, 3600, 1900, 0.85, 0.8]] },
      '重擊木石': { pri: 5, layers: [['sine', 0, 0.19, 140, 42, 0.95], ['triangle', 0, 0.09, 310, 130, 0.6], ['bp', 0, 0.16, 620, 230, 1.2, 1.1], ['bp', 0.05, 0.10, 1300, 600, 0.4, 1.6]] },
      '必殺':     { pri: 7, layers: [['sine', 0, 0.55, 96, 27, 1.15], ['lp', 0, 0.42, 2100, 90, 1.1, 0.7], ['sawtooth', 0, 0.12, 220, 50, 0.22]] },
      '死亡':     { pri: 4, layers: [['triangle', 0, 0.20, 270, 92, 0.34], ['bp', 0.02, 0.16, 720, 260, 0.38, 1.0]] },
      '打不動':   { pri: 3, layers: [['triangle', 0, 0.16, 1760, 1740, 0.30], ['square', 0, 0.05, 2640, 2600, 0.08]] },
      '倒地':     { pri: 2, layers: [['sine', 0, 0.11, 115, 46, 0.65], ['lp', 0, 0.10, 720, 170, 0.60, 0.7]] },
      '建築倒下': { pri: 7, layers: [['lp', 0, 1.15, 850, 90, 1.0, 0.7], ['sine', 0, 0.75, 72, 28, 0.9], ['bp', 0.10, 0.10, 640, 300, 0.9, 1.4], ['bp', 0.27, 0.10, 900, 380, 0.8, 1.4], ['bp', 0.45, 0.12, 560, 240, 0.9, 1.4], ['bp', 0.68, 0.11, 780, 300, 0.7, 1.4], ['sine', 0.88, 0.22, 100, 36, 0.9]] }
    },
    log: { max: 5000 }
  };
  // =================================================================

  var RAD = Math.PI / 180;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function outQ(x) { x = clamp(x, 0, 1); return 1 - (1 - x) * (1 - x); }
  function norm(d) { var l = Math.sqrt(d[0] * d[0] + d[1] * d[1]) || 1; return [d[0] / l, d[1] / l]; }
  function r1(x) { return Math.round(x * 10) / 10; }
  // ---------------- 聲音包（真錄音） ----------------
  // 聲音包＝{ 聲音名: [{ s: 秒, b64: mp3 }, …] }（聲音包/聲音包.js）。同一份只解碼一次，換關卡重建 Feel 也不重解。
  var PACKS = [];
  function loadPack(bank, ctx) {
    var P = PACKS.filter(function (p) { return p.bank === bank; })[0]; if (!P) { P = { bank: bank, left: 0, started: false, err: [], v: {} }; PACKS.push(P); }
    if (P.started) return P;
    var O = root.OfflineAudioContext || root.webkitOfflineAudioContext, c = O ? new O(1, 4410, 44100) : ctx; if (!c || !c.decodeAudioData) return P;
    P.started = true;   // 用離線的來解，不用等玩家點第一下
    Object.keys(bank).forEach(function (name) {
      P.v[name] = [];
      bank[name].forEach(function (x, k) {
        P.left++; var over = false, fail = function (e) { if (over) return; over = true; P.left--; P.err.push(name + '-' + (k + 1) + '：' + (e && e.message || e)); };
        var done = function (b) {   // 有的瀏覽器會在 mp3 前面留一小段空白，從真的有聲音的地方開始播
          if (over) return; over = true; P.left--; var d = b.getChannelData(0), m = 0, i; for (i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); for (i = 0; i < d.length && Math.abs(d[i]) < m * 0.03; i++);
          P.v[name][k] = { buf: b, off: i < d.length ? Math.max(0, i / b.sampleRate - 0.0015) : 0 };
        };
        try { var t = root.atob(x.b64), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); var r = c.decodeAudioData(a.buffer, done, fail); if (r && r.then) r.then(done, fail); } catch (e) { fail(e); }
      });
    });
    return P;
  }
  // 總輸出的限幅：接在最後面，不管同時幾個聲音，輸出都不會超過約 0.8（-2 dB）。回傳 { input, output }，遊戲有自己的總輸出（音樂＋音效）時也可以接在最後
  function limiter(ctx, soft) {
    var comp = ctx.createDynamicsCompressor(), last = comp, i;
    if (soft) { comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12; }   // 合成音沿用原本的壓縮
    else {
      comp.threshold.value = -6; comp.ratio.value = 20; if (comp.knee) comp.knee.value = 0; comp.attack.value = 0.001; comp.release.value = 0.08;
      var g = ctx.createGain(); g.gain.value = 0.6745; comp.connect(g); last = g;   // 瀏覽器的壓縮器會自己加大 3.42 dB，這裡扣回來
    }
    if (!ctx.createWaveShaper) return { input: comp, output: last };
    var w = ctx.createWaveShaper(), n = 2049, c = new Float32Array(n); for (i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a < 0.6 ? x : (x < 0 ? -1 : 1) * (0.6 + 0.2 * Math.tanh((a - 0.6) / 0.2)); }
    w.curve = c; w.oversample = '4x'; last.connect(w); return { input: comp, output: w };
  }

  function soundLen(name) { return FEEL.sound[name].layers.reduce(function (m, l) { return Math.max(m, l[1] + l[2]); }, 0); }

  // =================== 2D 反應（純函式：同樣的輸入一定得到同樣的輸出，不綁畫布、不改傳進來的東西） ===================
  var FRAMES = ['站', '準備', '揮下', '收招', '被打', '倒下'];
  /* 回傳 {x, y, rot, sx, sy, alpha, white, bright, frame, frameNo, part, done}
   * x、y＝位移（y 往下是正），單位看 FEEL.two；rot＝度，正的是順時針；支點一律在腳底中間；white＝換成白色、bright＝只變亮
   * part＝'上半部' 時底座照原樣畫，只有上半部套用（支點在上下半的交界）；frame／frameNo＝該用哪一格圖 */
  function still(model, frame) { return { x: 0, y: 0, rot: 0, sx: 1, sy: 1, alpha: 1, white: false, bright: false, frame: frame, frameNo: FRAMES.indexOf(frame), part: model === '建築' ? '上半部' : '全身', done: false }; }
  function side(d) { return d[0] < 0 ? -1 : 1; }
  function room(half) { return Math.max(0, 0.5 - (half === undefined ? FEEL.two['棋子'].half : half)); }   // 棋子離格子中心最多能走多遠（格）
  function fit(o, model, half) { if (model === '棋子') { var m = room(half), l = Math.sqrt(o.x * o.x + o.y * o.y); if (l > m) { o.x *= m / l; o.y *= m / l; } } return o; }
  function jit(t, stop) { return t >= 0 && t < stop ? (1 - t / stop) * (Math.floor(t * FEEL.jitter.hz) % 2 ? -1 : 1) : 0; }   // 停頓中的抖：1 → 0，每次換向
  function bounce(x) { return x < 0.18 ? 0.55 + 0.45 * x / 0.18 : 1 - smooth((x - 0.18) / 0.82); }   // 被打的一瞬間就有六成，頂到底再彈回 0
  function model2d(m) { if (!FEEL.two[m]) throw new Error('沒有這種 2D 模型：' + m + '（可用：' + Object.keys(FEEL.two).join('、') + '）'); return FEEL.two[m]; }
  // 被打：t＝打中之後幾秒。o.dir＝[x, y] 畫面方向，從打的人指向被打的人；o.stop＝這一下停多久（沒給就照級別）；o.half＝棋子半寬（格）
  function react2d(model, level, t, o) {
    o = o || {}; var T = model2d(model), L = FEEL.level[level], d = norm(o.dir || [1, 0]), stop = o.stop === undefined ? L.stop : o.stop, v = still(model, '站');
    var dur = T.time ? T.time[level] : L.leanTime - stop, x = clamp((t - stop) / dur, 0, 1), k = bounce(x), j = jit(t, stop), J = FEEL.jitter.amp;
    if (t < 0) return v;
    if (t - stop >= dur - 1e-9) { v.done = true; return v; }
    if (model === '建築') { v.bright = t < Math.min(L.flash, FEEL.building.flashMax); k = Math.pow(1 - x, 2) * Math.cos(x * Math.PI * 3); v.rot = side(d) * T.rot[level] * (k + j * 0.5); v.x = d[0] * T.push[level] * k; return v; }
    v.white = t < L.flash; v.frame = '被打'; v.frameNo = 4;
    if (model === '像素') { var n = Math.max(1, T.px[level] - (j < -0.5 ? 1 : 0)); if (Math.abs(d[0]) >= Math.abs(d[1])) v.x = side(d) * n; else v.y = (d[1] < 0 ? -1 : 1) * n; return v; }
    v.rot = side(d) * T.rot[level] * k; v.x = d[0] * T.push[level] * k; v.y = d[1] * T.push[level] * k;
    if (T.squash) { v.sx = 1 + T.wide * k; v.sy = 1 - T.squash * k; }
    if (model === '棋子') { v.x += d[0] * J * j; v.y += d[1] * J * j; } else v.rot += J / RAD * j;
    return fit(v, model, o.half);
  }
  // 出手：t＝開始舉手之後幾秒；打中在 windup + swing 那一刻。o.dir＝往哪邊打
  function attack2d(model, level, t, o) {
    o = o || {}; model2d(model); var L = FEEL.level[level], d = norm(o.dir || [1, 0]), v = still(model, '站'), k, a;
    if (t < 0) return v;
    if (t < L.windup) { k = outQ(t / (L.windup * 0.8)); v.frame = '準備'; a = -0.45 * k; }
    else if (t < L.windup + L.swing) { k = (t - L.windup) / L.swing; v.frame = '揮下'; a = -0.45 + 1.45 * k; }
    else if (t < L.windup + L.swing + L.recover) { k = smooth((t - L.windup - L.swing) / L.recover); v.frame = '收招'; a = 1 - k; }
    else { v.done = true; return v; }
    v.frameNo = FRAMES.indexOf(v.frame);
    if (model === '像素') { k = Math.round(a * FEEL.two['像素'].px[level]); if (Math.abs(d[0]) >= Math.abs(d[1])) v.x = side(d) * k || 0; else v.y = (d[1] < 0 ? -1 : 1) * k || 0; return v; }
    if (model === '建築') { v.x = d[0] * FEEL.two['建築'].push[level] * a; return v; }
    v.x = d[0] * L.lunge / 28 * a; v.y = d[1] * L.lunge / 28 * a; if (model !== '棋子') v.rot = side(d) * L.bow * a;
    return fit(v, model, o.half);
  }
  // 倒下再淡出：t＝開始倒之後幾秒。棋子不出格、像素不旋轉、建築往下垮
  function death2d(model, level, t, o) {
    o = o || {}; model2d(model); var D = FEEL.death[level], Z = FEEL.fade, d = norm(o.dir || [1, 0]), v = still(model, '倒下'), bld = model === '建築', fall = bld ? FEEL.building.fall : D.fall, x = clamp(t / fall, 0, 1);
    v.part = '全身'; v.alpha = 1 - clamp((t - fall - Z.rest) / Z.fade, 0, 1); v.done = t >= fall + Z.rest + Z.fade;
    if (bld) { v.rot = side(d) * FEEL.building.fallTilt * smooth(x); v.sy = 1 - 0.85 * x * x; return v; }
    if (model === '像素') { k2(2); return v; }
    v.rot = side(d) * FEEL.death.angle * (D.height ? x : x * x); v.x = d[0] * D.dist / 28 * outQ(x); v.y = d[1] * D.dist / 28 * outQ(x); fit(v, model, o.half); v.y -= D.height / 28 * 4 * x * (1 - x); return v;
    function k2(n) { if (Math.abs(d[0]) >= Math.abs(d[1])) v.x = side(d) * n; else v.y = (d[1] < 0 ? -1 : 1) * n; }
  }

  // ---- 合成一個聲音，接到 dest（即時和離線共用） ----
  function synth(ctx, dest, name, mult, when, noise, rnd) {
    var nodes = [];
    FEEL.sound[name].layers.forEach(function (L) {
      var t0 = when + L[1], dur = L[2], f0 = L[3] * mult, f1 = L[4] * mult, g = ctx.createGain(), src;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(L[5], t0 + Math.min(0.003, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
      if (L[0] === 'bp' || L[0] === 'lp' || L[0] === 'hp') {
        src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
        var f = ctx.createBiquadFilter(); f.type = { bp: 'bandpass', lp: 'lowpass', hp: 'highpass' }[L[0]]; f.Q.value = L[6] || 0.7;
        f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        src.connect(f); f.connect(g); src.start(t0, rnd() * 0.8);
      } else {
        src = ctx.createOscillator(); src.type = L[0];
        src.frequency.setValueAtTime(f0, t0); src.frequency.exponentialRampToValueAtTime(f1, t0 + dur); src.connect(g); src.start(t0);
      }
      g.connect(dest); src.stop(t0 + dur + 0.02); nodes.push(src);
    });
    return nodes;
  }
  function noiseBuffer(ctx, rnd) { var b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return b; }
  function prng(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function renderSound(name, mult) {
    var O = root.OfflineAudioContext || root.webkitOfflineAudioContext, sr = 44100, c = new O(1, Math.ceil(sr * (soundLen(name) + 0.05)), sr), rnd = prng(7);
    synth(c, c.destination, name, mult || 1, 0, noiseBuffer(c, rnd), rnd); return c.startRendering();
  }

  /* opts：THREE、scene（沒給就不畫）；onPose(id, 姿勢)、onContact(事件)、onGone(id)；log 陣列；autoUnlock（預設 true）；
   *       now() 真實秒、fakeAudio:true（沒有聲音裝置的測試環境，照樣跑配額）
   * 以下不給就和舊版一樣：
   *   me：玩家自己的 id，或 function(id) 回傳是不是自己（給了才有「親手打中」和「自己被打」）
   *   lightStop：親手打中的輕擊停幾秒（0.03～0.05）；myShake：親手打中的小震動，是必殺的幾成（最多 0.3）
   *   crowd：{number, spark, flash} 場上超過幾個單位就省跳數字／火花／閃白（要由少到多）；count() 自己數人數
   *   death:'淡出'（倒在原地淡出，讀 pose().fade）；ratio:true（位移照 height 的比例，基準 28）
   *   soundGain(who) 音量倍率，0＝不出聲；bank 聲音包（真錄音，用 聲音包/聲音包.js 的 FeelBank；沒給就播程式合成的測試音）；onSound(名稱, {pitch, vol, who}) 改播自己的錄音；audio：{ctx, dest} 或回傳它的函式，和音樂共用一個 AudioContext；prepare:true 載入後先把聲音準備好 */
  function create(opts) {
    opts = opts || {};
    var T3 = opts.THREE && opts.scene ? opts.THREE : null, rnd = prng(20261224), ents = {}, pend = [], vt = 0, seq = 0;
    var S = { enabled: true, sound: true, shake: true, flash: true };
    var log = opts.log || (root.__feelLog = root.__feelLog || []);
    var now = opts.now || function () { return (root.performance ? root.performance.now() : Date.now()) / 1000; };
    var shake = { t: 0, dur: 0, amp: 0, last: -9 }, stats = { shakes: 0, maxVoices: 0, maxSparks: 0, maxChips: 0 };
    var groups = {}, hurtNow = null, C = opts.crowd || null, lightStop = opts.lightStop ? clamp(opts.lightStop, FEEL.mine.stop[0], FEEL.mine.stop[1]) : 0, myShake = clamp(opts.myShake || 0, 0, FEEL.mine.shakeMax);
    if (C && !(C.number <= C.spark && C.spark <= C.flash)) throw new Error('crowd 要給 number ≤ spark ≤ flash 三個人數（先省跳數字、再省火花、再省閃白）');
    function isMe(id) { return id === undefined || id === null || opts.me === undefined || opts.me === null ? false : typeof opts.me === 'function' ? !!opts.me(id) : String(opts.me) === String(id); }
    function omit(ev) {   // 人多時這一下省什麼；必殺和打死的不省
      if (!C || ev.level === '必殺' || ev.lethal) return [];
      var n = 0; if (C.count) n = C.count(); else for (var k in ents) if (!ents[k].bld && !ents[k].dying) n++;
      return n > C.flash ? ['跳數字', '火花', '閃白'] : n > C.spark ? ['跳數字', '火花'] : n > C.number ? ['跳數字'] : [];
    }

    function note(rec) {
      var o = { i: seq++, t: r1(now() * 1000), vt: Math.round(vt * 1000) / 1000, sound: null, pitch: null, voices: voicesNow() };
      for (var k in rec) o[k] = rec[k];
      if (log.length >= FEEL.log.max) log.splice(0, 500);
      log.push(o); return o;
    }

    // ---------------- 聲音 ----------------
    var ctx = null, master = null, noise = null, voices = [], lastPitch = {}, lastVer = {}, vrnd = prng(20261231);   // 版本用自己的亂數，不動到音高和火花的順序
    if (opts.bank && !opts.fakeAudio && !opts.onSound) loadPack(opts.bank, null);
    function soundReady() { if (!opts.bank || opts.fakeAudio || opts.onSound) return true; var P = loadPack(opts.bank, ctx); return P.started && !P.left; }
    function voicesNow() { var n = now(); for (var i = voices.length - 1; i >= 0; i--) if (voices[i].end <= n) voices.splice(i, 1); return voices.length; }
    function prepare() {   // 建聲音要幾十毫秒，可以先做好；真的出聲還是要等 unlock
      if (opts.fakeAudio) return;
      var B = typeof opts.audio === 'function' ? opts.audio() : opts.audio, A = root.AudioContext || root.webkitAudioContext; if (!A && !B) return;
      if (!ctx) {
        ctx = B ? B.ctx : new A(); master = ctx.createGain(); master.gain.value = FEEL.audio.volume;
        noise = noiseBuffer(ctx, rnd);
        var lim = limiter(ctx, !opts.bank && !(B && B.dest)); master.connect(lim.input); lim.output.connect(B && B.dest || ctx.destination); if (opts.bank && !opts.onSound) loadPack(opts.bank, ctx);
      }
    }
    function unlock() { prepare(); if (ctx && ctx.state !== 'running') ctx.resume(); }   // 一定要在點擊／按鍵的事件裡呼叫（iOS 規定）
    if (opts.prepare && root.setTimeout) root.setTimeout(prepare, 60);
    if (opts.autoUnlock !== false && root.addEventListener) ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (e) { root.addEventListener(e, unlock, true); });
    // 回傳 {sound,pitch,hz,voices,skip}；配額：總數 12、同名 3，滿了先停掉優先最低的
    function play(name, who) {   // who：{attacker, target, pos}，給 soundGain 算遠近
      var D = FEEL.sound[name], A = FEEL.audio, out = { sound: name, pitch: null, hz: null, voices: voicesNow(), skip: null };
      if (!S.sound) { out.skip = '音效關'; return out; }
      if (!opts.fakeAudio && !ctx) { out.skip = '還沒點第一下'; return out; }
      var vol = opts.soundGain && who ? opts.soundGain(who) : 1; if (!(vol > 0)) { out.skip = '畫面外'; return out; }
      var recs = !opts.onSound && opts.bank && opts.bank[name], got = null; if (recs && !recs.length) recs = null;
      if (recs) {
        got = recs.map(function (x, k) { return k; });
        if (ctx) { var P = loadPack(opts.bank, ctx), pv = P.v[name] || []; got = got.filter(function (k) { return pv[k]; }); if (!got.length) { out.skip = P.started && !P.left ? '聲音包解不開' : '聲音還沒準備好'; return out; } }
      }
      var same = voices.filter(function (v) { return v.name === name; }).length;
      if (same >= A.maxSame) { out.skip = '同種已滿'; return out; }
      if (voices.length >= A.maxVoices) {
        var low = voices.reduce(function (m, v) { return !m || v.pri < m.pri || (v.pri === m.pri && v.end < m.end) ? v : m; }, null);
        if (low.pri >= D.pri) { out.skip = '總數已滿'; return out; }
        voices.splice(voices.indexOf(low), 1);
        if (low.g) { var tc = ctx.currentTime; low.g.gain.setValueAtTime(low.vol, tc); low.g.gain.linearRampToValueAtTime(0.0001, tc + A.fadeOut); (low.nodes || []).forEach(function (n) { try { n.stop(tc + A.fadeOut + 0.005); } catch (e) {} }); }
        out.stole = low.name;
      }
      var m, guard = 0; do { m = 1 + (rnd() * 2 - 1) * A.pitchSpread; } while (lastPitch[name] && Math.abs(m - lastPitch[name]) < A.pitchStep && guard++ < 20);
      lastPitch[name] = m;
      var len = soundLen(name), ver = 0;
      if (recs) { var pool = got.length > 1 ? got.filter(function (k) { return k !== lastVer[name]; }) : got; ver = pool[Math.floor(vrnd() * pool.length)]; lastVer[name] = ver; len = recs[ver].s / m; out.ver = ver + 1; out.len = Math.round(len * 1000) / 1000; }
      out.src = recs || opts.onSound ? '錄音' : '合成';
      var v = { name: name, vol: vol, pri: D.pri, end: now() + len + 0.02 };
      if (opts.onSound) opts.onSound(name, { pitch: m, vol: vol, who: who || null });
      else if (ctx) { v.g = ctx.createGain(); if (vol !== 1) v.g.gain.value = vol; v.g.connect(master);
        if (recs) { var bs = ctx.createBufferSource(), pb = pv[ver]; bs.buffer = pb.buf; bs.playbackRate.value = m; bs.connect(v.g); bs.start(ctx.currentTime, pb.off); v.nodes = [bs]; D.layers.forEach(function (l) { if (/^(bp|lp|hp)$/.test(l[0])) rnd(); }); }   // 合成音每層雜音會抽一次亂數，照抽才不會改到後面的火花和音高
        else v.nodes = synth(ctx, v.g, name, m, ctx.currentTime, noise, rnd); }
      voices.push(v); stats.maxVoices = Math.max(stats.maxVoices, voices.length);
      out.pitch = Math.round(m * 1000) / 1000; out.hz = Math.round(D.layers[0][3] * m); out.voices = voices.length;
      return out;
    }

    // ---------------- 特效（three.js） ----------------
    var fx = T3 ? makeFx(T3, opts.scene, rnd, stats) : null;

    // ---------------- 模型 ----------------
    /* b：root（模型最外層 Group，由遊戲擺位置）、body（root 下要被後仰的 Group）、material、height、reach、thick、big（大型建築）、boss、
     *    model：2D 才給，'單張圖'|'像素'|'建築'|'小兵'|'棋子'，之後讀 pose2d(id)；size＝身高（棋子＝一格、像素＝一個像素點）是畫面上幾個單位；half＝棋子半寬（格）
     *    cell：3D 格子遊戲給一格多長，位移換成格的比例，而且不會出格（half 同上）
     *    building:true、parts:[[第一階段掉的 mesh…],[第二階段掉的…]]、cracks:[{p:[x,y,z],ry,size}]、ruin（廢墟 Object3D） */
    function bind(id, b) {
      if (ents[id]) unbind(id);
      var e = ents[id] = { id: id, b: b || {}, bld: !!(b && (b.building || b.model === '建築')), two: null, flashes: [], stopDur: 0, jitter: false, swing: null, lean: null, stag: null, wob: null, dying: null, stop: 0, flash: 0, flashRec: null, flashLast: -9, wear: 0, smoke: 0, hidden: [], out: { lx: 0, lz: 0, dx: 0, dy: 0, dz: 0, spin: 0 } };
      if (e.b.model) model2d(e.b.model);
      if (T3 && e.b.root) {
        var body = e.b.body, jig = e.jig = new T3.Group(); body.parent.add(jig); jig.add(body);
        e.meshes = []; e.mats = [];
        body.traverse(function (o) { if (o.isMesh && !Array.isArray(o.material)) e.meshes.push(o); });
        if (e.meshes.some(function (o) { return o.isSkinnedMesh; })) fx.white.skinning = true;   // 骨架模型：閃白材質也要跟著骨頭動（three r128 以前要開）
        if (e.bld) {   // 建築：材質自己一份，變破時才不會影響別座
          var map = {}; e.meshes.forEach(function (o) { var u = o.material.uuid; if (!map[u]) { map[u] = o.material.clone(); map[u].userData.base = o.material.color.clone(); } o.material = map[u]; }); e.own = Object.keys(map).map(function (k) { return map[k]; });
          e.crack = new T3.Group(); jig.add(e.crack);
          (e.b.cracks || []).forEach(function (c, i) { var m = fx.crack(c); m.visible = false; m.userData.stage = i % 3 === 0 ? 1 : 2; e.crack.add(m); });
        }
      }
      return e;
    }
    // 建築被打只變亮，不換成白色；只動 bind 時每座自己一份的材質
    function lit(e, on) {
      (e.own || []).forEach(function (m) {
        var U = m.userData, A = FEEL.flash.lit;
        if (m.emissive) { if (on) { U.em = m.emissive.clone(); m.emissive.r += A[0]; m.emissive.g += A[1]; m.emissive.b += A[2]; } else if (U.em) { m.emissive.copy(U.em); U.em = null; } }
        else if (on) { m.color.r += A[0]; m.color.g += A[1]; m.color.b += A[2]; } else m.color.copy(U.base).multiplyScalar(e.wear ? FEEL.building.wearColor[e.wear - 1] : 1);
      });
    }
    function endFlash(e) {
      if (e.flash <= 0 && !e.flashOn) return;
      if (e.flashOn && e.bld) lit(e, false); else if (e.flashOn && e.meshes) e.meshes.forEach(function (m, i) { m.material = e.mats[i]; });
      if (e.flashRec) e.flashRec.flashDur = Math.round((vt - e.flashT0) * 1000) / 1000;
      e.flashOn = false; e.flash = 0; e.flashRec = null;
    }
    function unbind(id) { var e = ents[id]; if (!e) return; endFlash(e); unbake(e); delete ents[id]; }
    function reset(id) {   // 不給 id＝全部收掉（切場景時用）
      if (id === undefined) { pend = []; groups = {}; hurtNow = null; for (var k in ents) unbind(k); if (fx) fx.clear(); shake.t = 0; return; }
      var e = ents[id]; if (!e) return; endFlash(e); unbake(e); e.swing = e.lean = e.stag = e.wob = e.dying = e.two = null; e.stop = 0; setWear(id, 1); if (e.jig) { e.jig.visible = true; apply(e); } if (e.b.ruin) e.b.ruin.visible = false;
    }
    function setWear(id, frac, silent) {
      var e = ents[id]; if (!e || !e.bld) return 0;
      var B = FEEL.building, st = frac <= B.wearAt[1] ? 2 : frac <= B.wearAt[0] ? 1 : 0; if (st === e.wear) return st;
      var up = st > e.wear; e.wear = st;
      note({ type: '外觀變破', target: id, stage: st, hp: Math.round(frac * 1000) / 1000 });
      if (e.own) {
        e.own.forEach(function (m) { m.color.copy(m.userData.base).multiplyScalar(st ? B.wearColor[st - 1] : 1); });
        (e.b.parts || []).forEach(function (list, i) { list.forEach(function (o) { var hide = st > i; if (hide && o.visible && up && !silent) { var p = new T3.Vector3(); o.getWorldPosition(p); fx.chips([p.x, p.y, p.z], [rnd() - 0.5, rnd() - 0.5], 3, FEEL.material[e.b.material || '木石'].chip, 1.7, true); } o.visible = !hide; }); });
        e.crack.children.forEach(function (m) { m.visible = st >= m.userData.stage; });
      }
      return st;
    }

    // ---------------- 事件 ----------------
    /* strike({attacker, level, dir:[x,z], delay, ranged, tint, reach, trailA}, hits)：先做準備動作、揮下，碰到的那一刻才一起出閃白、聲音、火花。
     * hits：[{target, pos:[x,y,z], dir:[x,z], material, lethal, hp（打完後血量比例）, data}]
     * 選用：blocked（擋下、無敵、免疫）、armor（霸體：有命中但不後仰）、air（在空中，只頂一下）、tint（火花和揮擊弧的顏色）、mine（強制算或不算親手打中）、stop（親手輕擊這一下停幾秒）
     * ranged：箭、子彈、塔，停頓只停被打的。沒寫時，有 delay 的和建築打的都算 */
    function strike(s, hits) {
      var L = FEEL.level[s.level], e = ents[s.attacker], base; hits = hits || [];
      var dir = norm(s.dir || (hits[0] && hits[0].dir) || [1, 0]); base = { attacker: s.attacker, level: s.level, dir: dir };
      if (s.ranged !== undefined || s.delay > 0) base.ranged = s.ranged === undefined ? true : !!s.ranged;
      ['tint', 'mine', 'stop'].forEach(function (k) { if (s[k] !== undefined) base[k] = s[k]; });
      hits = hits.map(function (h) { return Object.assign({}, base, h); });
      if (!S.enabled) { hits.forEach(function (h) { hit(h); }); return 0; }
      if (e && e.swing) interrupt(e, true);
      var P = { at: vt + L.windup + L.swing + (s.delay || 0), swingAt: vt + L.windup, s: s, L: L, hits: hits, swished: false, dir: dir };
      pend.push(P); if (e && !e.dying) e.swing = { t: 0, L: L, level: s.level, dir: dir, P: P };
      note({ type: '出手', level: s.level, attacker: s.attacker, windup: L.windup, contactIn: Math.round((P.at - vt) * 1000) / 1000 });
      return P.at - vt;
    }
    function interrupt(e, flush) {   // 動作被打斷：還沒碰到的命中立刻結算，不會漏掉
      var sw = e.swing; e.swing = null; if (!sw) return;
      if (pend.indexOf(sw.P) >= 0) { if (flush) sw.P.at = vt; note({ type: '動作中斷', attacker: e.id, level: sw.level }); }
    }
    function react(e, ev, L) {
      var d = ev.dir;
      if (e.b.model) { var o = e.two, q = o && vt - o.t0; if (!o || L.lean >= o.lean || q > o.stop + (FEEL.level[o.level].leanTime - o.stop) * 0.5) e.two = { t0: vt, level: ev.level, lean: L.lean, stop: L.stop, d: d }; }
      if (e.bld) {
        var B = FEEL.building[ev.level]; e.wob = { t: 0, d: d, B: B };
        return;
      }
      if (ev.armor) return;
      if (ev.air) { e.lean = { t: 0, d: d, L: Object.assign({}, L, FEEL.air) }; e.stag = null; return; }
      var heavier = !e.lean || L.lean >= e.lean.L.lean || e.lean.t > e.lean.L.leanTime * 0.5;
      if (heavier) e.lean = { t: 0, d: d, L: L };
      if (L.stagger) { e.stag = { t: 0, d: d, L: L }; if (e.swing) interrupt(e, true); }
    }
    function hit(ev) {   // 立即命中（沒有準備動作的來源，例如塔的箭、火燒）；strike 到時間也走這裡
      ev = Object.assign({ level: '普通', material: '肉', dir: [1, 0], pos: [0, 0, 0], lethal: false }, ev); ev.dir = norm(ev.dir); if (ev.blocked) ev.lethal = false;
      if (!S.enabled) { if (opts.onContact) opts.onContact(ev); if (ev.lethal && opts.onGone) opts.onGone(ev.target, ev); return null; }
      var L = FEEL.level[ev.level], M = FEEL.material[ev.material], e = ents[ev.target], a = ents[ev.attacker], bld = !!(e && e.bld), who = { attacker: ev.attacker, target: ev.target, pos: ev.pos }, rec;
      if (ev.blocked) {   // 打不動：不閃白、不後仰、不停頓，換一個聲音
        rec = note(Object.assign({ type: '打不動', level: ev.level, attacker: ev.attacker, target: ev.target, dir: ev.dir, flash: false }, play('打不動', who)));
        if (fx) fx.block(ev.pos, ev.dir); if (opts.onContact) opts.onContact(ev, rec); return rec;
      }
      var mine = ev.mine === undefined ? isMe(ev.attacker) : !!ev.mine, far = ev.ranged === undefined ? !!(a && a.bld) : !!ev.ranged, off = omit(ev), lead = true, stop = L.stop;
      if (mine && ev.level === '普通' && lightStop) stop = ev.stop ? clamp(ev.stop, FEEL.mine.stop[0], FEEL.mine.stop[1]) : lightStop;
      if (e && e.b.model === '小兵') { var gk = ev.attacker + '|' + ev.level; lead = !(gk in groups) || vt - groups[gk] > FEEL.group.share; if (lead) groups[gk] = vt; }
      if (e && e.dying) { if (fx && typeof Edge38 === 'undefined') fx.hit(ev.pos, ev.dir, L, M, bld, S.flash, 0.4); if (opts.onContact) opts.onContact(ev); return null; }
      rec = note({ type: '命中', level: ev.level, material: ev.material, attacker: ev.attacker, target: ev.target, dir: ev.dir, lethal: !!ev.lethal, building: bld, lean: bld ? 0 : r1(L.lean * (ev.dir[0] < 0 ? -1 : 1)), stop: 0, shake: false, flash: false, tHit: r1(now() * 1000), tFlash: null, tSound: null });
      if (mine) rec.mine = true; if (far) rec.ranged = true;
      if (off.length) rec.omit = off; if (off.length || !lead) rec.number = false;   // number:false＝遊戲這一下不要跳數字
      // 閃白（建築只變亮）
      if (e && S.flash && off.indexOf('閃白') < 0 && vt - e.flashLast >= FEEL.flash.minGap && !(e.flashes.length >= FEEL.flash.perSec && vt - e.flashes[0] < 1 + 1e-9)) {
        e.flashes.push(vt); if (e.flashes.length > FEEL.flash.perSec) e.flashes.shift();
        endFlash(e); e.flash = bld ? Math.min(L.flash, FEEL.building.flashMax) : L.flash; e.flashT0 = e.flashLast = vt; e.flashPre = !stepped; e.flashRec = rec; rec.flash = true; e.flashOn = true;
        if (bld) lit(e, true); else if (e.meshes) e.meshes.forEach(function (m, i) { e.mats[i] = m.material; m.material = m.material.map === Brocade.kit ? Weave.flash(m.material) : fx.white; });
        rec.tFlash = r1(now() * 1000);
      }
      // 聲音
      var s = ev.sound38 ? ev.sound38 : lead ? play(L.hit + M.sound, who) : { sound: L.hit + M.sound, pitch: null, hz: null, voices: voicesNow(), skip: '共用' }; rec.sound = s.sound; rec.pitch = s.pitch; rec.hz = s.hz; rec.voices = s.voices; rec.skip = s.skip; if (s.stole) rec.stole = s.stole; if (s.src) rec.src = s.src; if (s.len) { rec.len = s.len; rec.ver = s.ver; }
      if (!s.skip) { rec.tSound = r1(now() * 1000); if (ctx) rec.audioLatencyMs = r1(((ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000); }
      if (!ev.sound38 && L.extra && !(ev._multi > 0)) note(Object.assign({ type: '聲音' }, play(L.extra, who)));
      // 模型反應、停頓、破損
      if (e) { react(e, ev, stop === L.stop ? L : Object.assign({}, L, { stop: stop })); if (ev.hp !== undefined) setWear(e.id, ev.hp); }
      if (stop) {
        rec.stop = stop; if (e) { e.stop = e.stopDur = stop; e.jitter = true; } if (a && !far && !(ev._multi > 0)) { a.stop = stop; a.jitter = false; }
        if (!(ev._multi > 0)) { var sr = note({ type: '停頓', level: ev.level, who: far ? [ev.target] : [ev.attacker, ev.target], dur: stop }); if (far) sr.ranged = true; if (mine) sr.mine = true; }
      }
      if (fx && typeof Edge38 === 'undefined' && lead && off.indexOf('火花') < 0) fx.hit(ev.pos, ev.dir, L, M, bld, S.flash, ev._multi > 2 ? 0.35 : 1, ev.tint);
      if (L.shake && !(ev._multi > 0)) rec.shake = doShake(L.shake, L.shakeTime, '必殺');
      else if (mine && myShake && !(ev._multi > 0)) rec.shake = doShake(FEEL.level['必殺'].shake * myShake, FEEL.mine.shakeTime, '親手打中', true);
      if (isMe(ev.target)) hurt(ev);
      if (ev.lethal) kill(ev.target, ev.dir, ev.level, ev.attacker);
      if (opts.onContact) opts.onContact(ev, rec);
      return rec;
    }
    // 自己被打：記下從哪一邊打來的；遊戲每格讀 hurtView() 在那一邊畫提示。沒有用 hit 的遊戲可以直接叫 hurt({dir, level})
    function hurt(ev) { var d = norm(ev.dir || [1, 0]); hurtNow = { t0: vt, from: [-d[0], -d[1]], level: ev.level || '普通' }; return note({ type: '自己被打', level: hurtNow.level, from: hurtNow.from, dur: FEEL.hurt.time }); }
    function hurtView() { if (!hurtNow) return null; var k = 1 - (vt - hurtNow.t0) / FEEL.hurt.time; if (k <= 0) { hurtNow = null; return null; } return { k: k, from: hurtNow.from.slice(), angle: Math.atan2(hurtNow.from[1], hurtNow.from[0]) / RAD, level: hurtNow.level }; }
    function kill(id, dir, level, by) {
      var e = ents[id]; if (!e || e.dying) return; dir = norm(dir || [1, 0]); level = level || '普通';
      if (e.swing) interrupt(e, true);
      e.lean = e.stag = e.two = null; var who = { attacker: by, target: id, pos: e.b.root ? e.b.root.position : null };
      if (e.bld) {
        e.dying = { t: 0, d: dir, bld: true, burst: 0 }; note(Object.assign({ type: '建築倒下', target: id, dur: FEEL.building.fall }, play('建築倒下', who)));
        if (e.b.big) doShake(FEEL.building.shake, FEEL.building.shakeTime, '建築倒下');
      } else {
        e.dying = { t: 0, d: dir, D: e.b.hero38 ? { fall: 0.58, dist: 12, height: 0, turns: 0 } : FEEL.death[level], level: level, landed: false, who: who }; note(Object.assign({ type: '死亡', target: id, level: level, dur: e.dying.D.fall }, play('死亡', who)));
        if (e.b.boss) doShake(FEEL.death.bossShake, FEEL.death.bossShakeTime, 'Boss 死亡');
      }
    }
    function doShake(amp, dur, why, small) {   // small＝親手打中的小震動：不佔大震動的間隔，也不蓋掉正在震的大震動
      if (!S.shake) { note({ type: '震動略過', why: why, skip: '震動關' }); return false; }
      if (small ? vt - (shake.small || -9) < FEEL.mine.shakeGap || (shake.t > 0 && shake.amp > amp) : vt - shake.last < FEEL.shake.minGap) return false;
      shake.t = shake.dur = dur; shake.amp = amp; if (small) shake.small = vt || 1e-9; else shake.last = vt; stats.shakes++; note({ type: '震動', why: why, dur: dur, amp: amp }); return true;
    }

    // ---------------- 每格更新 ----------------
    var stepped = false;   // 這一格 update 跑過了沒（跑過才打中的，第一次畫出來就是現在）
    function update(dt) {
      vt += dt; stepped = true;
      if (shake.t > 0) shake.t -= dt;
      for (var id in ents) step(ents[id], dt);
      // 先出揮擊聲，再結算到時間的命中（同一格內閃白、聲音、火花一起開始）
      for (var i = 0; i < pend.length; i++) {
        var P = pend[i];
        if (!P.swished && vt >= P.swingAt) { P.swished = true; note(Object.assign({ type: '揮擊', level: P.s.level, attacker: P.s.attacker }, play(P.L.swish, { attacker: P.s.attacker, pos: ents[P.s.attacker] && ents[P.s.attacker].b.root ? ents[P.s.attacker].b.root.position : null }))); var a = ents[P.s.attacker]; if (fx && a && a.b.root && a.b.trail !== false && a.swing) { var q = a.b.root.position; fx.trail([q.x, q.y + (a.b.height || 28) * 0.55, q.z], P.dir, P.s.reach || a.b.reach || 40, P.s.level, P.L.swing, P.s.tint, P.s.trailA); } }
        if (vt >= P.at - 1e-9) {
          pend.splice(i--, 1); var at = ents[P.s.attacker]; if (at && at.swing && at.swing.P === P && !P.s.delay) at.swing.t = P.L.windup + P.L.swing;
          P.hits.forEach(function (h, n) { h._multi = n; hit(h); });
          if (!P.hits.length) note({ type: '揮空', level: P.s.level, attacker: P.s.attacker });
        }
      }
      for (id in ents) apply(ents[id]);
      if (fx) fx.update(dt);
    }
    function step(e, dt) {

      if (e.flashOn && e.flashPre) { e.flashPre = false; e.flashT0 = vt; } else if (e.flashOn && vt - e.flashT0 + dt / 2 >= e.flash) endFlash(e);
      if (e.stop > 0) { e.stop -= dt; if (e.stop > 0) return; dt = -e.stop; e.stop = 0; }   // 停頓：這個模型的時間不走
      var o;
      if ((o = e.swing)) { o.t += dt; if (o.t >= o.L.windup + o.L.swing + o.L.recover) e.swing = null; }
      if ((o = e.lean)) { o.t += dt; if (o.t >= o.L.leanTime - o.L.stop) e.lean = null; }
      if ((o = e.stag)) { o.t += dt; if (o.t >= o.L.staggerTime) e.stag = null; }
      if ((o = e.wob)) { o.t += dt; if (o.t >= o.B.time) e.wob = null; }
      if (e.bld && e.wear === 2 && !e.dying && fx && e.b.root) { e.smoke -= dt; if (e.smoke <= 0) { e.smoke = FEEL.building.smokeEvery; var q = e.b.root.position; fx.dust([q.x + (rnd() - 0.5) * 24, q.y + (e.b.height || 60) * 0.8, q.z + (rnd() - 0.5) * 24], 0x4a4540, 16, 1.0, 26); } }
      if ((o = e.dying)) stepDying(e, o, dt);
    }
    // 倒地的人太多時，把一個人偶的所有零件併成一個模型再倒：二十幾次繪製變 1 次。只併單色材質，貼圖會變成單色
    function bake(e) {
      var body = e.b.body, inv = new T3.Matrix4(), m4 = new T3.Matrix4(), n3 = new T3.Matrix3(), v = new T3.Vector3(), P = [], N = [], C = [], I = [], cast = false;
      e.jig.updateMatrixWorld(true); inv.copy(e.jig.matrixWorld).invert();
      e.meshes.forEach(function (o) {
        var g = o.geometry, a = g.attributes && g.attributes.position, nr = a && g.attributes.normal, sk = o.isSkinnedMesh && g.attributes.skinIndex ? o.skeleton : null, bm = {}, bn = {}, M4, N3, b, vc = o.material.vertexColors && g.attributes.color, c = o.material.color, base = P.length / 3, i; if (!nr || !c || !o.visible || o.material.opacity < 1) return;
        cast = cast || o.castShadow; m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
        for (i = 0; i < a.count; i++) {
          M4 = m4; N3 = n3;
          if (sk) { b = g.attributes.skinIndex.getX(i); if (!bm[b]) { bm[b] = new T3.Matrix4().multiplyMatrices(inv, sk.bones[b].matrixWorld).multiply(sk.boneInverses[b]).multiply(o.bindMatrix); bn[b] = new T3.Matrix3().getNormalMatrix(bm[b]); } M4 = bm[b]; N3 = bn[b]; }   // 骨架模型：每個頂點只跟第一根骨頭（剛體）
          v.fromBufferAttribute(a, i).applyMatrix4(M4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(nr, i).applyMatrix3(N3).normalize(); N.push(v.x, v.y, v.z);
          if (vc) C.push(c.r * vc.getX(i), c.g * vc.getY(i), c.b * vc.getZ(i)); else C.push(c.r, c.g, c.b);   // 顏色寫在頂點上的，漏了會整具變白
        }
        if (g.index) for (i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (i = 0; i < a.count; i++) I.push(base + i);
      });
      var geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); geo.setIndex(I);
      e.baked = new T3.Mesh(geo, fx.corpse); e.baked.castShadow = cast; e.jig.add(e.baked); body.visible = false;
    }
    function unbake(e) { if (!e.baked) return; e.jig.remove(e.baked); e.baked.geometry.dispose(); e.baked = null; e.b.body.visible = true; }
    function crowd() { var n = 0; for (var k in ents) if (ents[k].dying && !ents[k].bld) n++; return n; }
    function fades(e) { return !!e.b.model || (e.b.death || opts.death) === '淡出'; }
    function scale(e) { return e.bld ? 1 : e.b.cell ? e.b.cell / 28 : opts.ratio ? (e.b.height || 28) / 28 : 1; }   // 位移乘多少（FEEL 的距離以 28 為準）
    function reach(e) { return e.b.cell ? room(e.b.half) * e.b.cell : Infinity; }                                        // 最多離原位多遠
    function stepDying(e, o, dt) {
      o.t += dt; var q = e.b.root ? e.b.root.position : null, H = e.b.height || 28;
      if (o.bld) {
        var B = FEEL.building; o.burst -= dt;
        if (o.t < B.fall && o.burst <= 0 && fx && q) { o.burst = B.fallBurst; var w = (e.b.width || 30), a = rnd() * 6.283; fx.chips([q.x + Math.cos(a) * w * 0.6, H * 0.45 * (1 - o.t / B.fall) + 6, q.z + Math.sin(a) * w * 0.6], [Math.cos(a), Math.sin(a)], 8, FEEL.material[e.b.material || '木石'].chip, 2.4, true); fx.dust([q.x + Math.cos(a) * w, 8, q.z + Math.sin(a) * w], FEEL.material['木石'].dust, w * 0.9, 1.0, 14); }
        if (o.t >= B.fall * B.ruinAt && e.b.ruin) e.b.ruin.visible = true;
        if (o.t >= B.fall && !o.gone) { o.gone = true; if (e.jig) e.jig.visible = false; if (opts.onGone) opts.onGone(e.id); }
        return;
      }
      var D = o.D, Z = fades(e) ? { rest: FEEL.fade.rest, sink: FEEL.fade.fade } : FEEL.death, far = Math.min(D.dist * scale(e), reach(e)) + H * 0.4;
      if (!e.b.hero38 && e.jig && !e.baked && !e.flashOn && crowd() > FEEL.fx.maxCorpses) bake(e);
      if (!o.landed && o.t >= D.fall) { o.landed = true; note(Object.assign({ type: '倒地', target: e.id }, play('倒地', o.who))); if (fx && q) fx.dust([q.x + o.d[0] * far, 4, q.z + o.d[1] * far], FEEL.material['肉'].dust, 18, 0.35, 8); }
      if (!e.b.hero38 && o.landed && !o.rushed && crowd() > FEEL.fx.maxCorpses) { o.rushed = true; o.t = Math.max(o.t, D.fall + Z.rest + (fades(e) ? 0 : Z.sink * 0.7)); }   // 屍體太多：倒完就沉，不躺
      if (o.t >= D.fall + Z.rest + Z.sink && !o.gone) { o.gone = true; if (e.jig) e.jig.visible = false; if (opts.onGone) opts.onGone(e.id); }
    }
    // 算出這一格的後仰、位移（世界方向），給 three 用，也給 pose() 用
    function compute(e) {
      var o = e.out, x, k, a; o.lx = o.lz = o.dx = o.dy = o.dz = o.spin = o.fade = 0;
      function lean(d, deg) { o.lx += d[0] * deg * RAD; o.lz += d[1] * deg * RAD; }
      function move(d, r) { o.dx += d[0] * r; o.dz += d[1] * r; }
      var ps = null, w = e.swing;
      if (w) {
        var L = w.L;
        if (w.t < L.windup) { k = outQ(w.t / (L.windup * 0.8)); ps = { phase: '準備', k: k }; lean(w.dir, -L.bow * 0.8 * k); move(w.dir, -L.lunge * 0.45 * k); o.dy += L.hop * outQ(w.t / L.windup); }
        else if (w.t < L.windup + L.swing) { k = (w.t - L.windup) / L.swing; ps = { phase: '揮下', k: k * k }; lean(w.dir, L.bow * (-0.8 + 1.8 * k)); move(w.dir, L.lunge * (-0.45 + 1.45 * k)); o.dy += L.hop * (1 - k * k); }
        else { k = smooth((w.t - L.windup - L.swing) / L.recover); ps = { phase: '收招', k: k }; lean(w.dir, L.bow * (1 - k)); move(w.dir, L.lunge * (1 - k)); }
        ps.level = w.level;
      }
      if (e.lean) { x = e.lean.t / Math.max(0.01, e.lean.L.leanTime - e.lean.L.stop); k = x < 0.18 ? 0.55 + 0.45 * x / 0.18 : 1 - smooth((x - 0.18) / 0.82); lean(e.lean.d, e.lean.L.lean * k); move(e.lean.d, e.lean.L.push * k); e.flail = k; } else e.flail = 0;
      if (e.stag) { x = e.stag.t / e.stag.L.staggerTime; k = x < 0.4 ? outQ(x / 0.4) : 1 - smooth((x - 0.4) / 0.6); move(e.stag.d, e.stag.L.stagger * k); a = Math.sin(x * Math.PI * 4) * (1 - x) * 11; lean([-e.stag.d[1], e.stag.d[0]], a); lean(e.stag.d, 8 * Math.sin(x * Math.PI)); o.dy += Math.abs(Math.sin(x * Math.PI * 3)) * 2 * (1 - x); }
      if (e.stop > 0 && e.jitter) { a = jit(e.stopDur - e.stop, e.stopDur); x = e.lean || e.wob; if (x) lean(x.d, a * (e.bld ? e.wob.B.tilt * 0.5 : FEEL.jitter.amp / RAD)); }   // 停住時被打的抖；用轉的，腳不滑
      if (e.bld) {
        if (e.wear === 2) lean([0.8, 0.6], FEEL.building.wearTilt[1]);
        if (e.wob) { x = e.wob.t / e.wob.B.time; k = Math.pow(1 - x, 2) * Math.cos(x * Math.PI * 3); lean(e.wob.d, e.wob.B.tilt * k); }   // 底座不動，只有傾斜
        if (e.dying) { x = clamp(e.dying.t / FEEL.building.fall, 0, 1); lean(e.dying.d, FEEL.building.fallTilt * smooth(x)); o.dy -= (e.b.height || 60) * 1.05 * x * x; move([Math.sin(e.dying.t * 70), Math.cos(e.dying.t * 57)], 1.4 * (1 - x)); }
      } else if (e.dying) {
        var D = e.dying.D, Z = FEEL.death, S1 = scale(e); x = clamp(e.dying.t / D.fall, 0, 1);
        k = D.height ? x : x * x;
        lean(e.dying.d, (Z.angle + 360 * D.turns) * k); move(e.dying.d, D.dist * outQ(x)); o.dy += D.height * 4 * x * (1 - x) + (e.b.thick ? e.b.thick / S1 : Z.thick) * x;
        if (fades(e)) o.fade = clamp((e.dying.t - D.fall - FEEL.fade.rest) / FEEL.fade.fade, 0, 1);   // 倒在原地不動，只淡出
        else if (e.dying.t > D.fall) { a = e.dying.t - D.fall; if (a < 0.14) o.dy += Math.sin(a / 0.14 * Math.PI) * 2.2; if (a > Z.rest) o.dy -= smooth((a - Z.rest) / Z.sink) * 16; }
      }
      k = scale(e); if (k !== 1) { o.dx *= k; o.dy *= k; o.dz *= k; }
      if (e.b.cell) { a = Math.sqrt(o.dx * o.dx + o.dz * o.dz); x = reach(e); if (a > x) { o.dx *= x / a; o.dz *= x / a; } }
      e.ps = ps; return o;
    }
    function apply(e) {
      var o = compute(e);
      if (e.jig) {
        var yaw = e.b.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), sc = e.b.root.scale.x || 1;
        var toL = function (x, z) { return [c * x - s * z, s * x + c * z]; };   // 世界方向轉成模型自己的方向
        var l = toL(o.lx, o.lz), m = toL(o.dx, o.dz), ang = Math.sqrt(l[0] * l[0] + l[1] * l[1]);
        e.jig.position.set(m[0] / sc, o.dy / sc, m[1] / sc);
        if (ang > 1e-5) e.jig.quaternion.setFromAxisAngle(fx.v.set(l[1] / ang, 0, -l[0] / ang), ang); else e.jig.quaternion.set(0, 0, 0, 1);
      }
      if (opts.onPose && (e.ps || e.flail || e.stag || e.dying)) opts.onPose(e.id, { swing: e.ps, flail: e.flail, stagger: e.stag ? e.stag.t / e.stag.L.staggerTime : 0, dying: e.dying ? clamp(e.dying.t / 0.4, 0, 1) : 0 });
    }

    // 2D 模型這一格怎麼畫：同 react2d 的欄位，x、y 已經乘上 size
    function pose2d(id) {
      var e = ents[id]; if (!e || !e.b.model) return null; var m = e.b.model, v, o = e.two, h = e.b.half, z = e.b.size || 1;
      if (e.dying) v = death2d(m, e.dying.level || '普通', e.dying.t, { dir: e.dying.d });
      else if (o && !(v = react2d(m, o.level, vt - o.t0, { dir: o.d, stop: o.stop, half: h })).done) ;
      else if (e.swing) v = attack2d(m, e.swing.level, e.swing.t, { dir: e.swing.dir, half: h });
      else v = still(m, '站');
      v.white = !!e.flashOn && !e.bld; v.bright = !!e.flashOn && e.bld; v.x *= z; v.y *= z; v.frozen = e.stop > 0; v.dying = !!e.dying; v.wear = e.wear; return v;
    }

    // 2D 用的鏡頭震動：回傳 {x, y}，單位＝畫面高度的比例，乘上畫面高度就是像素；沒在震是 0
    function shakeView() { if (!(shake.t > 0) || !S.shake) return { x: 0, y: 0 }; var k = shake.amp * shake.t / shake.dur, w = (shake.dur - shake.t) * FEEL.shake.hz * Math.PI * 2; return { x: k * Math.cos(w), y: k * 0.6 * Math.sin(w * 1.3) }; }

    return {
      shakeView: shakeView, pose2d: pose2d, hurt: hurt, hurtView: hurtView, prepare: prepare, bind: bind, unbind: unbind, reset: reset, strike: strike, hit: hit, kill: kill, setWear: setWear, update: update, unlock: unlock, play: play, soundReady: soundReady, note: note, log: log, stats: stats,
      has: function (id) { return !!ents[id]; },
      frozen: function (id) { var e = ents[id]; return !!(e && (e.stop > 0 || e.dying)); },   // true 時遊戲不要動這個模型的位置和動畫
      busy: function (id) { return pend.some(function (P) { return P.hits.some(function (h) { return String(h.target) === String(id); }); }); },
      pose: function (id) { var e = ents[id]; if (!e) return null; var o = compute(e); var p = { leanX: o.lx / RAD, leanZ: o.lz / RAD, dx: o.dx, dy: o.dy, dz: o.dz, white: !!e.flashOn, frozen: e.stop > 0, dying: !!e.dying, wear: e.wear, swing: e.ps }; if (fades(e)) p.fade = o.fade; return p; },   // 2D 或其他引擎自己畫時讀這個
      applyCamera: function (cam, dist) { stepped = false;   // 每格擺好鏡頭之後呼叫
        if (shake.t <= 0) return 0; var k = shake.t / shake.dur, A = shake.amp * (dist || 200) * k * k, x = Math.sin(vt * FEEL.shake.hz * 6.283) * A, y = Math.cos(vt * FEEL.shake.hz * 5.1) * A * 0.7;
        if (cam && cam.translateX) { cam.translateX(x); cam.translateY(y); } return [x, y];
      },
      set: function (o) { for (var k in o) if (k in S) S[k] = !!o[k]; if (o.flash === false) for (var id in ents) endFlash(ents[id]); if (o.sound === false && ctx) { voices.forEach(function (v) { v.nodes && v.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); }); voices = []; } return Object.assign({}, S); },
      get: function () { return Object.assign({}, S, { audio: ctx ? ctx.state : opts.fakeAudio ? 'fake' : 'none' }); },
      count: function () { return Object.assign({ voices: voicesNow(), pending: pend.length }, fx ? fx.count() : {}); }
    };
  }

  // =================== three.js 特效池 ===================
  function makeFx(T3, scene, rnd, stats) {
    var F = FEEL.fx, g = new T3.Group(); g.name = 'feel-fx'; scene.add(g);
    var X = new T3.Vector3(1, 0, 0), v = new T3.Vector3(), q = new T3.Quaternion(), p = new T3.Vector3(), s = new T3.Vector3(), m4 = new T3.Matrix4(), col = new T3.Color(), eul = new T3.Euler();
    function tex(w, fn) { var c = document.createElement('canvas'); c.width = c.height = w; fn(c.getContext('2d'), w); return new T3.CanvasTexture(c); }
    function inst(geo, mat, cap) { var m = new T3.InstancedMesh(geo, mat, cap); m.frustumCulled = false; for (var i = 0; i < cap; i++) m.setColorAt(i, col.set(0xffffff)); m.count = 0; g.add(m); return m;   /* 顏色表照當下的 count 配置，count 要最後才歸零 */ }
    var sparks = [], chips = [];
    var sMesh = inst(new T3.BoxGeometry(1, 1, 1), new T3.MeshBasicMaterial({ color: 0xffffff }), F.maxSparks), cMesh = inst(new T3.BoxGeometry(1, 1, 1), new T3.MeshLambertMaterial({ color: 0xffffff }), F.maxChips);
    var texStar = tex(128, function (c, w) {
      var h = w / 2, r = c.createRadialGradient(h, h, 0, h, h, h * 0.5); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); c.fillStyle = '#fff';
      for (var i = 0; i < 8; i++) { c.save(); c.translate(h, h); c.rotate(i * Math.PI / 4); var L = i % 2 ? h * 0.55 : h * 0.98, B = i % 2 ? 4 : 7; c.beginPath(); c.moveTo(0, -B); c.lineTo(L, 0); c.lineTo(0, B); c.fill(); c.restore(); }
    });
    var texDust = tex(64, function (c, w) { var r = c.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.6, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
    texStar = Brocade.cell(5); texDust = Brocade.cell(6);   // 專案：用專案貼圖
    var texCrack = tex(128, function (c, w) {
      c.strokeStyle = 'rgba(18,14,10,.95)'; c.lineCap = 'round'; var R = prng(5);
      function br(x, y, a, n, lw) { for (var i = 0; i < n; i++) { var nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11; c.lineWidth = lw * (1 - i / n) + 1; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny; a += (R() - 0.5) * 1.5; if (lw > 3 && R() < 0.45) br(x, y, a + (R() < 0.5 ? 1 : -1), 4, lw * 0.5); } }
      br(64, 64, -1.4, 6, 7); br(64, 64, 0.5, 5, 6); br(64, 64, 2.4, 6, 7); br(64, 64, 3.9, 4, 5);
    });
    var crackMat = new T3.MeshBasicMaterial({ map: texCrack, transparent: true, depthWrite: false, side: T3.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    function pool(n, make) { var a = []; for (var i = 0; i < n; i++) { var o = make(); o.visible = false; g.add(o); a.push({ o: o, t: 0, dur: 0 }); } return a; }
    function take(a) { var b = a[0]; for (var i = 0; i < a.length; i++) { if (!a[i].dur) return a[i]; if (a[i].t / a[i].dur > b.t / b.dur) b = a[i]; } return b; }
    function sprite(t, add) { return function () { var o = new T3.Sprite(new T3.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: !add, blending: add ? T3.AdditiveBlending : T3.NormalBlending })); o.renderOrder = add ? 8 : 6; return o; }; }
    var stars = pool(F.maxStar, sprite(texStar, true)), dusts = pool(F.maxDust, sprite(texDust, false));
    var ringG = new T3.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), trailG = new T3.RingGeometry(0.62, 1, 28, 1, -0.35, 1.9);
    function flat(geo) { return function () { var o = new T3.Mesh(geo, new T3.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending })); o.frustumCulled = false; return o; }; }
    var rings = pool(F.maxRing, flat(ringG)), trails = pool(F.maxTrail, flat(trailG));
    var all = [stars, dusts, rings, trails];

    function spray(list, cap, pos, dir, n, color, spd, life, size, up, big) {
      n = Math.round(n * clamp(1.4 - list.length / cap, 0, 1));   // 越滿放越少
      for (var i = 0; i < n && list.length < cap; i++) {
        var a = (rnd() - 0.5) * 2.2, c = Math.cos(a), k = Math.sin(a), sp = spd * (0.35 + rnd() * 0.9);
        list.push({ x: pos[0], y: pos[1], z: pos[2], vx: (dir[0] * c - dir[1] * k) * sp, vy: (rnd() * 1.1 - 0.15) * up, vz: (dir[1] * c + dir[0] * k) * sp, t: 0, dur: life[0] + rnd() * (life[1] - life[0]), s: size * (0.6 + rnd() * 0.8), c: color, r: rnd() * 6, w: (rnd() - 0.5) * 26, big: big });
      }
    }
    var api = {
      v: v, corpse: new T3.MeshLambertMaterial({ vertexColors: true }), white: new T3.MeshLambertMaterial({ color: 0xffffff, emissive: 0xd8d8d8 }),
      crack: function (c) { var m = new T3.Mesh(new T3.PlaneGeometry(c.size || 20, c.size || 20), crackMat); m.position.set(c.p[0], c.p[1], c.p[2]); m.rotation.y = c.ry || 0; m.renderOrder = 2; return m; },
      block: function (pos, dir) { spray(sparks, F.maxSparks, pos, [-dir[0], -dir[1]], 5, 0xb8c4d6, 120, F.sparkLife, 1.2, 90, false); },   // 打不動：幾點灰光彈回來
      hit: function (pos, dir, L, M, bld, flash, mult, tint) {
        spray(sparks, F.maxSparks, pos, dir, L.sparks * M.sparkMult * mult, tint || M.spark, 150 + L.sparks * 5, F.sparkLife, 1.1 + L.sparks * 0.022, 110 + L.sparks * 2, false);
        spray(chips, F.maxChips, pos, dir, L.chips * M.chipMult * (bld ? FEEL.building.chipMult : 1) * mult, M.chip, 90 + L.chips * 4, F.chipLife, bld ? 3.4 : 1.9, 130, false);
        if (flash && mult > 0.5) { var o = take(stars); o.t = 0; o.dur = F.starLife * (L.stop ? 1.5 : 1); o.R = L.star; o.o.position.set(pos[0], pos[1], pos[2]); o.o.material.rotation = rnd() * 6; o.o.material.color.set(tint || (L.shake ? 0xffb060 : L.stop ? 0xffe09a : 0xffffff)); }
        if (L.ring && mult > 0.9) { var r = take(rings); r.t = 0; r.dur = F.ringLife; r.R = L.ring; r.o.position.set(pos[0], 2, pos[2]); r.o.material.color.set(L.shake ? 0xff9a48 : 0xfff0c8); }
      },
      chips: function (pos, dir, n, color, size, long) { spray(chips, F.maxChips, pos, dir, n, color, 70, long ? [0.6, 1.1] : F.chipLife, size * 2.2, 120, !!long); },
      dust: function (pos, color, size, dur, rise) { var o = take(dusts); o.t = 0; o.dur = dur; o.R = size; o.rise = rise; o.y = pos[1]; o.o.position.set(pos[0], pos[1], pos[2]); o.o.material.color.set(color); },
      trail: function (pos, dir, reach, level, swing, tint, alpha) { var o = take(trails); o.t = 0; o.dur = swing + F.trailLife; o.sw = swing; o.R = reach; o.o.position.set(pos[0], pos[1], pos[2]); o.yaw = -Math.atan2(dir[1], dir[0]); o.a = alpha || (level === '普通' ? 0.34 : level === '重擊' ? 0.6 : 0.85); o.o.material.color.set(tint || (level === '普通' ? 0xffffff : level === '重擊' ? 0xffdf9a : 0xff8a40)); },
      clear: function () { sparks.length = chips.length = 0; all.forEach(function (a) { a.forEach(function (o) { o.dur = 0; o.o.visible = false; }); }); api.update(0); },
      count: function () { return { sparks: sparks.length, chips: chips.length, sprites: all.reduce(function (n, a) { return n + a.filter(function (o) { return o.dur > 0; }).length; }, 0) }; },
      update: function (dt) {
        stats.maxSparks = Math.max(stats.maxSparks, sparks.length); stats.maxChips = Math.max(stats.maxChips, chips.length);
        [[sparks, sMesh, 0], [chips, cMesh, 1]].forEach(function (L) {
          var a = L[0], m = L[1], n = 0;
          for (var i = a.length - 1; i >= 0; i--) { var b = a[i]; b.t += dt; if (b.t >= b.dur) { a[i] = a[a.length - 1]; a.pop(); } }
          for (i = 0; i < a.length; i++) {
            b = a[i]; b.vy -= F.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 1.2) { b.y = 1.2; b.vy = Math.abs(b.vy) * 0.35; b.vx *= 0.6; b.vz *= 0.6; }
            var k = 1 - b.t / b.dur; p.set(b.x, b.y, b.z);
            if (!L[2]) { v.set(b.vx, b.vy, b.vz); var sp = v.length() || 1; q.setFromUnitVectors(X, v.multiplyScalar(1 / sp)); s.set(b.s * (2 + sp * 0.03) * (0.35 + 0.65 * k), b.s * k + 0.15, b.s * k + 0.15); }
            else { b.r += b.w * dt; q.setFromEuler(eul.set(b.r, b.r * 0.7, b.r * 1.3)); var z = b.s * Math.min(1, k * 3); s.set(z * 1.2, z * 0.8, z); }
            m.setMatrixAt(n, m4.compose(p, q, s)); m.setColorAt(n, col.set(b.c)); n++;
          }
          m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
        });
        all.forEach(function (a, w) { a.forEach(function (o) {
          if (!o.dur) return; o.t += dt; var x = o.t / o.dur; if (x >= 1) { o.dur = 0; o.o.visible = false; return; } o.o.visible = true; var M = o.o.material;
          if (w === 0) { var z = o.R * (0.75 + 0.5 * outQ(x)); o.o.scale.set(z, z, 1); M.opacity = 1 - x * x; }
          else if (w === 1) { z = o.R * (0.6 + 1.1 * outQ(x)); o.o.scale.set(z, z, 1); o.o.position.y = o.y + o.rise * x; M.opacity = 0.75 * (1 - x) * Math.min(1, x * 8 + 0.3); }
          else if (w === 2) { z = o.R * (0.25 + 0.75 * outQ(x)); o.o.scale.set(z, 1, z); M.opacity = 0.85 * (1 - x); }
          else { o.o.scale.setScalar(o.R); o.o.rotation.set(0, o.yaw, 0.7 - 1.25 * outQ(o.t / o.sw)); M.opacity = o.a * (1 - smooth((o.t - o.sw * 0.5) / (o.dur - o.sw * 0.5))); }
        }); });
      }
    };
    return api;
  }

  return { limiter: limiter, FEEL: FEEL, create: create, renderSound: renderSound, soundLen: soundLen, react2d: react2d, attack2d: attack2d, death2d: death2d, FRAMES: FRAMES, MODELS: ['單張圖', '像素', '建築', '小兵', '棋子'], LEVELS: ['普通', '重擊', '必殺'], MATERIALS: ['肉', '盔甲', '木石'] };
});
