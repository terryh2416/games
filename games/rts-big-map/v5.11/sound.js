/* 共用播放器：音效＋音樂＋設定＋紀錄。單一檔、無相依。
 * 瀏覽器：<script src="sound.js"> 之後用 Sound.create({...})；node：require('./sound.js').create({...})（沒有聲音裝置，只記紀錄）。 */
(function (root, make) {
  var api = make(root);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Sound = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  var CFG = {
    合併: 0.05,                 // 同類命中多近算同一聲（秒）
    每秒: 12, 同時: 12, 同名: 3,
    留位: { 2: 1, 3: 2, 4: 3 },  // 打鬥中每秒名額：這一級最多用到 每秒－留位，剩的留給更重要的（已經播出去的收不回，只能先留）。第 1 級不受限
    音高: 0.05, 音高上限: 0.10,
    壓低dB: 6, 壓低: 0.08, 回來: 0.4,   // 重要聲音停了之後 0.4 秒回到原本大小
    淡變: 1.5, 重播: 3, 靜音: 15,       // 同段播滿 3 次，靜 15 秒再回來
    收尾: 0.012,
    打鬥狀態: ['開打', '快分勝負']
  };
  function assign(a) { for (var i = 1; i < arguments.length; i++) for (var k in arguments[i]) if (arguments[i][k] !== undefined) a[k] = arguments[i][k]; return a; }
  function prng(s) { s = s >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  // 和 feel.js 的 Feel.limiter 同一組數字；頁面有載入 feel.js 就直接用它的
  function limiter(ctx) {
    if (root.Feel && root.Feel.limiter) return root.Feel.limiter(ctx);
    var comp = ctx.createDynamicsCompressor(), g = ctx.createGain(), w, n = 2049, c = new Float32Array(n), i;
    comp.threshold.value = -6; comp.ratio.value = 20; comp.knee.value = 0; comp.attack.value = 0.001; comp.release.value = 0.08;
    g.gain.value = 0.6745; comp.connect(g); if (!ctx.createWaveShaper) return { input: comp, output: g };
    w = ctx.createWaveShaper(); for (i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a < 0.6 ? x : (x < 0 ? -1 : 1) * (0.6 + 0.2 * Math.tanh((a - 0.6) / 0.2)); }
    w.curve = c; w.oversample = '4x'; g.connect(w); return { input: comp, output: w };
  }

  function wav(ch, rate) {   // 32 位元浮點 wav，超過 0 dB 也不會被削掉
    var n = ch[0].length, k = ch.length, b = new ArrayBuffer(44 + n * k * 4), v = new DataView(b), o = 44;
    var s = function (p, t) { for (var i = 0; i < t.length; i++) v.setUint8(p + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + n * k * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, k, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * k * 4, true); v.setUint16(32, k * 4, true); v.setUint16(34, 32, true); s(36, 'data'); v.setUint32(40, n * k * 4, true);
    for (var i = 0; i < n; i++) for (var c = 0; c < k; c++, o += 4) v.setFloat32(o, ch[c][i], true);
    return b;
  }

  /* opts：
   *  sfx   { 名: { lv: 1～4, vol, gap, hit: '類'｜true, tone, pitch, pan, duck, files: [{ b64｜url｜buffer, s }] } }
   *  music { 名: { layers: { 層: { b64｜url｜buffer, s } }, states: { 狀態: { 層: 音量 } }, loop: [起, 迄], vol } }
   *  stings{ 名: { b64｜url｜buffer, s, vol } }
   *  key   localStorage 的鍵名；defaults { music, sfx, musicOn, sfxOn }；seed 自己的亂數種子
   *  audio { ctx, dest, tap }（或回傳它的函式）：接既有的聲音裝置。有 dest＝接到遊戲的總輸出，由遊戲在最後限幅，這裡不再限幅；tap＝限幅後的節點，錄「總」用
   *  cfg   改 CFG 的數字；now 自己給時鐘（秒，測試用）；autoUnlock、autoPause 設 false 可關 */
  function create(opts) {
    opts = opts || {};
    var C = assign({}, CFG, opts.cfg), SFX = opts.sfx || {}, MUSIC = opts.music || {}, STING = opts.stings || {};
    var AC = root.AudioContext || root.webkitAudioContext, device = !!(opts.audio || AC), rnd = prng(opts.seed || 20261231);
    var log = [], state = '準備', ctx = null, N = null, doc = root.document, timer = null, dead = false;
    var pausedAt = null, pausedSum = 0, raw = opts.now || function () { return (root.performance ? root.performance.now() : Date.now()) / 1000; }, t00 = raw();
    function clock() { return (pausedAt === null ? raw() : pausedAt) - t00 - pausedSum; }
    function T() { return ctx ? ctx.currentTime : clock(); }
    function note(o) { o.t = Math.round(clock() * 10000) / 10000; log.push(o); return o; }
    Object.keys(SFX).forEach(function (n) { var l = SFX[n].lv; if (!(l >= 1 && l <= 4)) throw new Error('音效「' + n + '」的 lv 要是 1～4'); });

    // ---------- 設定 ----------
    var set = assign({ music: 1, sfx: 1, musicOn: true, sfxOn: true }, opts.defaults);
    function take(o) { if (!o || typeof o !== 'object') return; ['music', 'sfx'].forEach(function (k) { if (typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 1) set[k] = o[k]; if (typeof o[k + 'On'] === 'boolean') set[k + 'On'] = o[k + 'On']; }); }
    try { if (opts.key) take(JSON.parse(root.localStorage.getItem(opts.key))); } catch (e) {}
    function level(k) { return set[k + 'On'] ? set[k] : 0; }
    function setting(o) {
      take(o); try { if (opts.key) root.localStorage.setItem(opts.key, JSON.stringify(set)); } catch (e) {}
      if (N) { ramp(N.music.gain, level('music'), 0.05); ramp(N.sfx.gain, level('sfx'), 0.05); }
      return assign({}, set);
    }

    // ---------- 讀檔 ----------
    var bufs = [], left = 0, waiters = [], errors = [], odc = null;
    function each(f) {
      var k, l; for (k in SFX) (SFX[k].files || []).forEach(function (x, i) { f(x, k + '-' + (i + 1), true); });
      for (k in MUSIC) for (l in MUSIC[k].layers) f(MUSIC[k].layers[l], k + '／' + l, false);
      for (k in STING) f(STING[k], k, true);
    }
    function find(x) { for (var i = 0; i < bufs.length; i++) if (bufs[i].x === x) return bufs[i]; return null; }
    function got(x) { var r = find(x); return r && r.buf ? r : null; }
    function decode(x, name, trim) {
      if (find(x)) return; var r = { x: x, buf: null, off: 0 }, over = false; bufs.push(r); left++;
      function end(b, e) {
        if (over) return; over = true; left--;
        if (!b) { errors.push(name + '：' + (e && e.message || e || '解不開')); note({ 類: '錯誤', 名: name, 原因: '檔案讀不到或解不開' }); }
        else {
          r.buf = b;   // 音效從真的有聲音的地方開始播；音樂不動，免得各層對不齊
          if (trim) { var d = b.getChannelData(0), m = 0, i; for (i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); for (i = 0; i < d.length && Math.abs(d[i]) < m * 0.03; i++); r.off = i < d.length ? Math.max(0, i / b.sampleRate - 0.0015) : 0; }
        }
        if (!left) { waiters.splice(0).forEach(function (f) { f(errors.slice()); }); tick(); }
      }
      function run(ab) { try { var p = odc.decodeAudioData(ab, function (b) { end(b); }, function (e) { end(null, e); }); if (p && p.then) p.then(function (b) { end(b); }, function (e) { end(null, e); }); } catch (e) { end(null, e); } }
      if (x.buffer && x.buffer.getChannelData) end(x.buffer);
      else if (x.b64) { try { var s = root.atob(x.b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); run(a.buffer); } catch (e) { end(null, e); } }
      else if (x.url && root.fetch) root.fetch(x.url).then(function (q) { if (!q.ok) throw new Error(q.status); return q.arrayBuffer(); }).then(run).catch(function (e) { end(null, e); });
      else end(null, '沒有 b64、url 或 buffer');
    }
    function load() { if (!device) return; var O = root.OfflineAudioContext || root.webkitOfflineAudioContext; odc = odc || (O ? new O(1, 4410, 44100) : ctx); if (odc) each(decode); }
    function ready() { return new Promise(function (ok) { if (!left) ok(errors.slice()); else waiters.push(ok); }); }

    // ---------- 出口：音樂（可壓低）＋音效 → 限幅 → 喇叭 ----------
    function ramp(p, v, t) { var n = ctx.currentTime; p.cancelScheduledValues(n); p.setValueAtTime(p.value, n); p.linearRampToValueAtTime(v, n + t); }
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
    function build() {
      if (ctx || !device || dead) return;
      var B = typeof opts.audio === 'function' ? opts.audio() : opts.audio; ctx = B && B.ctx || new AC({ latencyHint: 'interactive' });
      var end, tap; if (B && B.dest) { end = B.dest; tap = B.tap || null; } else { var L = limiter(ctx); L.output.connect(ctx.destination); end = L.input; tap = L.output; }
      N = { end: end, tap: tap }; N.music = gain(level('music'), end); N.sfx = gain(level('sfx'), end); N.duck = gain(1, N.music);
      load();
    }
    function hidden() { return !!(doc && doc.hidden); }
    function unlock() {
      if (dead) return; build(); if (pausedAt !== null) { if (byVis && !hidden()) resume(); else return; }   // 遊戲自己按的暫停，點畫面不會解開
      if (ctx && ctx.state !== 'running' && !(opts.autoPause !== false && hidden())) { var p = ctx.resume(); if (p && p.then) p.then(tick, function () {}); } tick();
    }   // 一定要在點擊、按鍵的事件裡第一次呼叫（iOS 規定）

    // 切走暫停、回來恢復。切走時的第 1 級聲音先記著，回來再播（同名只留最後一個）
    var pend = {}, byVis = false;
    function pause(vis) { if (pausedAt !== null) return; byVis = vis === true; pausedAt = raw(); note({ 類: '暫停' }); if (ctx && ctx.suspend) ctx.suspend(); }
    function resume() {
      if (pausedAt === null) return; pausedSum += raw() - pausedAt; pausedAt = null; note({ 類: '恢復' });
      if (ctx) { var p = ctx.resume(); if (p && p.then) p.then(null, function () {}); }
      var q = pend; pend = {}; Object.keys(q).forEach(function (n) { play(n, q[n]); }); tick();
    }
    function onVis() { if (hidden()) pause(true); else if (byVis) resume(); }

    // ---------- 音效 ----------
    var voices = [], lastAt = {}, lastHit = {}, lastVer = {}, starts = [], combat = null;
    function fighting() { return combat === null ? C.打鬥狀態.indexOf(state) >= 0 : combat; }
    function alive() { var n = clock(); voices = voices.filter(function (v) { return v.end > n; }); return voices.length; }
    function kill(v) {
      v.rec.停 = Math.round(clock() * 10000) / 10000; voices.splice(voices.indexOf(v), 1); note({ 類: '丟', 名: v.name, 級: v.lv, 版本: v.rec.版本, 音高: v.rec.音高, 原因: '讓位給更重要的' });
      if (v.src) try { ramp(v.g.gain, 0, C.收尾); v.src.stop(ctx.currentTime + C.收尾); } catch (e) {}
    }
    function play(name, o) {
      o = o || {}; var d = SFX[name], now = clock(), lv = d && d.lv, kind = d && d.hit ? (d.hit === true ? name : d.hit) : null;
      function no(k, why) { return note({ 類: k, 名: name, 級: lv || null, 命中: kind || undefined, 版本: null, 音高: null, 原因: why }); }
      if (!d) return no('丟', '音效表沒有這個聲音');
      if (level('sfx') <= 0) return no('跳過', '音效關或音量 0');
      if (pausedAt !== null) { if (lv === 1) { pend[name] = o; return no('延後', '切走中，回來再播'); } return no('跳過', '切走中'); }
      if (device && !ctx) return no('跳過', '還沒點第一下');
      var F = d.files && d.files.length ? d.files : [{}], pool = F.map(function (x, i) { return i; }); if (device) pool = pool.filter(function (i) { return got(F[i]); });
      if (!pool.length) return no('丟', left ? '還沒解碼好' : '檔案讀不到');
      alive();
      if (lv !== 1) {   // 第 1 級（輸贏、輪到你、警告）不經過下面任何一關
        if (kind && lastHit[kind] !== undefined && now - lastHit[kind] < C.合併) return no('合併', '同類 ' + C.合併 + ' 秒內');
        if (d.gap && lastAt[name] !== undefined && now - lastAt[name] < d.gap) return no('丟', '同名間隔太短');
        starts = starts.filter(function (t) { return now - t < 1; });
        if (fighting() && starts.length >= C.每秒 - (C.留位[lv] || 0)) return no('丟', '這一秒名額已滿');
        if (voices.filter(function (v) { return v.name === name; }).length >= C.同名) return no('丟', '同一種已滿');
      }
      if (voices.length >= C.同時) {
        var w = voices.filter(function (v) { return v.lv !== 1; }).sort(function (a, b) { return b.lv - a.lv || a.end - b.end; })[0];
        if (w && w.lv >= lv) kill(w); else if (lv !== 1) return no('丟', '同時總數已滿');
      }
      var c = pool.filter(function (i) { return i !== lastVer[name]; }); if (!c.length) c = pool;
      var i = c[Math.floor(rnd() * c.length)], r = rnd() * 2 - 1, rate = d.tone ? 1 : 1 + r * Math.min(C.音高上限, d.pitch === undefined ? C.音高 : d.pitch);
      var b = device ? got(F[i]) : null, len = (b ? b.buf.duration - b.off : F[i].s || 0.3) / rate;
      var rec = note({ 類: '播', 名: name, 級: lv, 命中: kind || undefined, 有音調: d.tone ? true : undefined, 打鬥: fighting() || undefined, 版本: i + 1, 版本數: F.length, 音高: Math.round(rate * 10000) / 10000, 秒: Math.round(len * 1000) / 1000, 原因: null });
      var v = { name: name, lv: lv, end: now + len, rec: rec };
      if (b) {
        var src = ctx.createBufferSource(), g = ctx.createGain(), pan = o.pan === undefined ? d.pan : o.pan; src.buffer = b.buf; src.playbackRate.value = rate;
        g.gain.value = (d.vol === undefined ? 1 : d.vol) * (o.vol === undefined ? 1 : o.vol); src.connect(g);
        if (pan && ctx.createStereoPanner) { var s = ctx.createStereoPanner(); s.pan.value = pan; g.connect(s); s.connect(N.sfx); } else g.connect(N.sfx);
        src.start(ctx.currentTime, b.off); v.src = src; v.g = g;
      }
      voices.push(v); lastVer[name] = i; lastAt[name] = now; starts.push(now); if (kind) lastHit[kind] = now;
      if (lv === 1 || d.duck) duck(len);
      return rec;
    }
    var duckEnd = 0;
    function duck(len) {
      note({ 類: '壓低', dB: C.壓低dB, 秒: Math.round(len * 1000) / 1000 }); if (!ctx) return;
      var p = N.duck.gain, n = ctx.currentTime, low = Math.pow(10, -C.壓低dB / 20); duckEnd = Math.max(duckEnd, n + len, n + C.壓低);
      p.cancelScheduledValues(n); p.setValueAtTime(p.value, n); p.linearRampToValueAtTime(low, n + C.壓低); p.setValueAtTime(low, duckEnd); p.linearRampToValueAtTime(1, duckEnd + C.回來);
    }

    // ---------- 音樂 ----------
    var want = null, turn = 0, cur = null, quietTo = null;   // want＝要輪流播的曲名；cur＝正在播的
    function weights(m) { return m.states && (m.states[state] || m.states[Object.keys(m.states)[0]]) || null; }
    function startMusic() {
      var name = want[turn % want.length], m = MUSIC[name], ls = Object.keys(m.layers), w = weights(m), a, b, t0;
      if (device && (!ctx || ctx.state !== 'running' || !ls.every(function (l) { return got(m.layers[l]); }))) return;
      var first = m.layers[ls[0]], dur = device ? got(first).buf.duration : first.s || 100; a = m.loop ? m.loop[0] : 0; b = m.loop ? m.loop[1] : dur;
      t0 = T() + (ctx ? 0.05 : 0); cur = { name: name, t0: t0, a: a, b: b, n: 1, layers: {} };
      if (ctx) {
        cur.out = gain(m.vol === undefined ? 1 : m.vol, N.duck); cur.fade = gain(0, cur.out); cur.fade.gain.setValueAtTime(0, t0); cur.fade.gain.linearRampToValueAtTime(1, t0 + C.淡變);
        ls.forEach(function (l) { var s = ctx.createBufferSource(), g = gain(w ? w[l] || 0 : 1, cur.fade); s.buffer = got(m.layers[l]).buf; s.loop = true; s.loopStart = a; s.loopEnd = b; s.connect(g); s.start(t0); cur.layers[l] = { src: s, g: g }; });
      }
      note({ 類: '音樂', 曲: name, 第幾次: 1, 狀態: state, 層: ls, 起播: Math.round(t0 * 10000) / 10000 });
    }
    function stopMusic(fade) {
      if (!cur) return; var c = cur; cur = null; if (!ctx) return; ramp(c.fade.gain, 0, fade);
      Object.keys(c.layers).forEach(function (l) { try { c.layers[l].src.stop(ctx.currentTime + fade + 0.05); } catch (e) {} });
    }
    function tick() {
      if (dead || !want || pausedAt !== null) return;
      if (quietTo !== null) { if (T() < quietTo) return; quietTo = null; }
      if (!cur) { startMusic(); if (!cur) return; }
      while (cur && T() >= cur.t0 + cur.b + (cur.n - 1) * (cur.b - cur.a)) {
        if (cur.n >= C.重播) { note({ 類: '音樂靜音', 曲: cur.name, 原因: '播滿 ' + C.重播 + ' 次', 秒: C.靜音 }); stopMusic(C.淡變); turn++; quietTo = T() + C.淡變 + C.靜音; return; }
        cur.n++; note({ 類: '音樂', 曲: cur.name, 第幾次: cur.n, 狀態: state });
      }
    }
    function music(name) {   // 曲名、曲名陣列（靜音段之後換下一首），或 null 停
      if (name === null || name === undefined) { want = null; quietTo = null; stopMusic(C.淡變); note({ 類: '音樂停' }); return; }
      var q = [].concat(name); q.forEach(function (n) { if (!MUSIC[n]) throw new Error('沒有這首音樂：' + n); });
      if (want && want.join('|') === q.join('|')) return; stopMusic(C.淡變); want = q; turn = 0; quietTo = null; tick();
    }
    function setState(s, fade) {   // 準備／開打／快分勝負；淡變限制在 1～2 秒
      if (s === state) return; fade = Math.max(1, Math.min(2, fade || C.淡變)); state = s; note({ 類: '狀態', 狀態: s, 淡變: fade });
      if (quietTo !== null) { quietTo = null; tick(); return; }   // 靜音段裡戰況變了就馬上回來
      if (cur && ctx) { var w = weights(MUSIC[cur.name]); if (w) Object.keys(cur.layers).forEach(function (l) { ramp(cur.layers[l].g.gain, w[l] || 0, fade); }); }
    }
    function sting(name) {   // 勝、敗短曲：背景音樂退場，只播這段；走音樂的音量
      var d = STING[name]; if (!d) throw new Error('沒有這段短曲：' + name);
      want = null; quietTo = null; stopMusic(0.3); var b = got(d), ok = !device || (ctx && b);
      if (!ok) return note({ 類: '丟', 名: name, 級: 1, 短曲: true, 版本: null, 音高: null, 原因: ctx ? '還沒解碼好' : '還沒點第一下' });
      if (ctx) { var s = ctx.createBufferSource(); s.buffer = b.buf; s.connect(gain(d.vol === undefined ? 1 : d.vol, N.music)); s.start(ctx.currentTime, b.off); }
      return note({ 類: '短曲', 名: name, 級: 1, 秒: b ? Math.round(b.buf.duration * 1000) / 1000 : d.s || null });
    }

    // ---------- 錄音：總（限幅後）、音樂、音效三條同時錄 ----------
    var rec = null;
    function record() {
      if (!ctx || rec) return false; var tr = [['音樂', N.music], ['音效', N.sfx]].concat(N.tap ? [['總', N.tap]] : []), k = tr.length * 2, m = ctx.createChannelMerger(k), sp = ctx.createScriptProcessor(16384, k, 1), data = [], links = [];
      tr.forEach(function (x, i) { var g = ctx.createGain(), s = ctx.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; x[1].connect(g); g.connect(s); s.connect(m, 0, i * 2); s.connect(m, 1, i * 2 + 1); links.push([x[1], g]); });
      for (var i = 0; i < k; i++) data.push([]);
      sp.onaudioprocess = function (e) { for (var i = 0; i < k; i++) data[i].push(new Float32Array(e.inputBuffer.getChannelData(i))); };
      m.connect(sp); sp.connect(ctx.destination); rec = { tr: tr, data: data, sp: sp, m: m, links: links }; note({ 類: '錄音開始' }); return true;
    }
    function stopRecord() {   // 回傳 { 音樂, 音效, 總 }，每個都是 wav 的 ArrayBuffer
      if (!rec) return null; var r = rec, out = {}; rec = null; r.sp.onaudioprocess = null; r.links.forEach(function (l) { l[0].disconnect(l[1]); }); r.m.disconnect(); r.sp.disconnect();
      r.tr.forEach(function (x, i) { out[x[0]] = wav([0, 1].map(function (c) { var q = r.data[i * 2 + c], n = 0, a; q.forEach(function (b) { n += b.length; }); a = new Float32Array(n); n = 0; q.forEach(function (b) { a.set(b, n); n += b.length; }); return a; }), ctx.sampleRate); });
      note({ 類: '錄音結束' }); return out;
    }
    function save(name, data) { var u = root.URL.createObjectURL(new root.Blob([data])), a = doc.createElement('a'); a.href = u; a.download = name; a.click(); root.setTimeout(function () { root.URL.revokeObjectURL(u); }, 5000); }
    function exportLog() { return JSON.stringify({ 版: 1, 長: Math.round(clock() * 1000) / 1000, 規則: C, 紀錄: log }); }

    // ---------- 和 feel.js 共用 ----------
    // Feel.create(Object.assign(S.feel(), {...}))：打擊聲交給這裡播，一起算密度、一起記、只在最後限幅一次。feel 的聲音名要在 sfx 表裡
    function feel() { return { audio: function () { build(); return ctx ? { ctx: ctx, dest: N.sfx } : null; }, onSound: function (name, o) { play(name, { vol: o && o.vol }); } }; }

    var EV = ['pointerdown', 'touchend', 'click', 'keydown'], useVis = doc && doc.addEventListener && opts.autoPause !== false;
    if (opts.autoUnlock !== false && doc && root.addEventListener) EV.forEach(function (e) { root.addEventListener(e, unlock, true); });
    if (useVis) { doc.addEventListener('visibilitychange', onVis); if (hidden()) pause(true); }
    if (doc && root.setInterval) timer = root.setInterval(tick, 100);
    load();
    return {
      play: play, music: music, state: setState, sting: sting, combat: function (v) { combat = v === undefined ? null : v; }, set: setting, settings: function () { return assign({}, set); },
      unlock: unlock, ready: ready, tick: tick, pause: pause, resume: resume, log: log, exportLog: exportLog, clearLog: function () { log.length = 0; }, record: record, stopRecord: stopRecord, save: save, feel: feel,
      info: function () { return { 狀態: state, 曲: cur && cur.name, 第幾次: cur ? cur.n : 0, 靜音中: quietTo !== null, 同時: alive(), 裝置: device, 已解鎖: !device || !!(ctx && ctx.state === 'running'), 錯誤: errors.slice(), 壓低: N ? N.duck.gain.value : 1, 層: cur ? Object.keys(cur.layers).reduce(function (o, l) { o[l] = cur.layers[l].g.gain.value; return o; }, {}) : {} }; },
      nodes: function () { return ctx ? { ctx: ctx, music: N.music, sfx: N.sfx, end: N.end } : null; },
      destroy: function () { dead = true; want = null; if (ctx) stopMusic(0.05); if (timer) root.clearInterval(timer); if (root.removeEventListener) EV.forEach(function (e) { root.removeEventListener(e, unlock, true); }); if (useVis) doc.removeEventListener('visibilitychange', onVis); }
    };
  }
  return { create: create, CFG: CFG, limiter: limiter, wav: wav };
});
