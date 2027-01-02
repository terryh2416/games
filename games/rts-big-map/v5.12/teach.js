// 所有遊戲共用的新手教學。單一檔、無相依。
// 流程固定：怎麼算贏 → 操作 3～5 步 → 連起來 1 步 → 概念 0～3 個 → 接下來先做什麼 → 開局
(function (g, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else g.Teach = f(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KIND = ['操作', '連起來', '概念'], HOLD = 1;   // HOLD：概念步出招後，至少這麼多秒才再加速
  const DOC = typeof document !== 'undefined' ? document : null;

  function create(cfg) {
    if (!cfg || !Array.isArray(cfg.steps) || typeof cfg.start !== 'function') throw Error('teach：要給 steps（陣列）和 start（開局函式）');
    for (const s of cfg.steps) if (!KIND.includes(s.kind)) throw Error('teach：kind 只能是 ' + KIND.join('／') + '，收到 ' + s.kind);
    const steps = KIND.flatMap(k => cfg.steps.filter(s => s.kind === k));
    const now = cfg.now || (() => performance.now() / 1000), rate = cfg.rate || 2, redo = cfg.redo || 10, log = [];
    let phase = '', i = -1, who = '', cur = 1, run = 0, again = false, paused = false, away = false, last = now();
    let token = 0, demoRun = null, demoOver = false, demos = 0, ev = {}, armed = false, idle = 0, hold = 0, fast = false;
    const put = (k, o) => { log.push({ t: Math.round(now() * 1000) / 1000, run, i, k, ...o }); };
    const keys = s => s.key === undefined || s.key === null ? [] : [].concat(s.key);
    const speed = (x, force) => { if (x === cur && !force) return; cur = x; put('速度', { x }); if (cfg.speed) cfg.speed(x); };
    const waiting = s => !!(s.wait && s.wait());
    const seen = () => { try { return !!cfg.key && !!localStorage.getItem(cfg.key); } catch { return false; } };
    const guard = fn => { try { return fn(); } catch (e) { fail(e); } };
    const C = { count: n => ev[n] ? ev[n].length : 0, last: n => ev[n] && ev[n][ev[n].length - 1] };

    // ---------- 流程 ----------
    function begin(re) {
      if (phase && phase !== '開始畫面') { token++; speed(1, true); put('重來'); if (cfg.leave) cfg.leave(); }
      run++; i = -1; again = !!re; paused = false; last = now(); put('先教我', { 重看: again });
      if (cfg.enter) cfg.enter({ again });
      phase = '怎麼算贏'; put(phase); draw();
    }
    function next() {
      i++; demos = 0;
      if (i >= steps.length) { i = -1; who = ''; speed(1); phase = '接下來'; put(phase); return draw(); }
      put('步開始', { 種類: steps[i].kind }); prep(steps[i].demo ? '示範' : '玩家');
    }
    // 擺好場面 → 等待（加速）→ 示範或換玩家
    function prep(w) {
      const s = steps[i]; who = w; token++; demoRun = null;
      if (s.ready) s.ready({ who: w, again: demos > 0 });
      if (!(w === '玩家' && s.kind === '概念') && waiting(s)) { phase = '等待'; put('等待'); speed(rate); draw(); } else go();
    }
    function go() {
      const s = steps[i]; speed(1);
      if (who === '示範') {
        phase = '示範'; demoOver = false; put('示範', { 次: ++demos });
        const tk = ++token, r = s.demo({ live: () => tk === token });
        if (r && typeof r.then === 'function') r.then(() => { if (tk === token) demoOver = true; }, e => { if (tk === token) fail(e); });
        else if (typeof r === 'function') demoRun = r;
        else throw Error('demo 要回傳 Promise，或每格會被叫一次、演完回 true 的函式');
      } else {
        phase = '玩家'; ev = {}; idle = hold = 0; fast = false; put('玩家');
        armed = !s.done(C); if (!armed) put('起始就成立');   // 示範留下的狀態不算；要先變回沒做到，再做到才算
      }
      draw();
    }
    function tick() { guard(() => {
      const t = now(), dt = Math.min(1, Math.max(0, t - last)); last = t;
      const h = !!(DOC && DOC.hidden); if (h !== away) { away = h; if (phase && !paused) put(h ? '暫停' : '繼續', { 切走: true }); return; }
      if (!phase || paused || away) return;
      const s = steps[i];
      if (phase === '等待') { if (!waiting(s)) go(); }
      else if (phase === '示範') { if (demoOver || (demoRun && demoRun())) { if (phase !== '示範') return; token++; put('示範完'); prep('玩家'); } }
      else if (phase === '玩家') {
        const d = !!s.done(C);
        if (d && armed) { const 看到 = {}; for (const n in ev) 看到[n] = ev[n].length; speed(1); fast = false; put('做到', { 看到 }); return next(); }
        if (!d) armed = true;
        if (s.kind === '概念') {
          hold = Math.max(0, hold - dt); const w = !hold && waiting(s);
          if (w !== fast) { fast = w; if (w) { put('等待'); speed(rate); } else { speed(1); put('等完'); } }
        }
        if (!fast) idle += dt;
        if (idle >= redo && s.demo) { put('沒做到'); return prep('示範'); }
      }
      draw();
    }); }
    function end(how) {
      token++; phase = ''; fast = false; paused = false;
      try { speed(1, true); } catch (e) { put('出錯', { 說: '還原速度：' + e }); report(e); }
      put(how); i = -1;
      if (how !== '出錯') try { if (cfg.key) localStorage.setItem(cfg.key, how); } catch { }
      draw();
      try { if (cfg.leave) cfg.leave(); } catch (e) { put('出錯', { 說: 'leave：' + e }); report(e); }
      open(how);
    }
    function open(how) { put('開局', { 由: how }); try { cfg.start({ how, again }); } catch (e) { put('出錯', { 說: 'start：' + e }); report(e); } }
    const report = e => { if (typeof console !== 'undefined') console.error('teach', e); };
    function fail(e) { report(e); put('出錯', { 說: String(e && e.message || e) }); if (phase) end('出錯'); }
    const active = () => !!phase && phase !== '開始畫面';

    // ---------- 畫面 ----------
    let U = null, shownKey = '', spot = '', corner = '', bw = 0, bh = 0;
    const el = (c, p, tag, txt) => { const e = DOC.createElement(tag || 'div'); e.className = 'tch-' + c; if (txt) e.textContent = txt; if (p) p.appendChild(e); return e; };
    const btn = (c, p, txt, fn) => { const b = el(c, p, 'button', txt); b.type = 'button'; for (const n of ['pointerdown', 'mousedown', 'touchstart']) b.addEventListener(n, e => e.stopPropagation()); b.addEventListener('click', e => { e.stopPropagation(); b.blur(); fn(); }); return b; };
    function ui() {
      if (U || !DOC) return U;
      if (!DOC.getElementById('tch-css')) { const c = DOC.createElement('style'); c.id = 'tch-css'; c.textContent = CSS; DOC.head.appendChild(c); }
      const root = el('root', cfg.root || DOC.body); for (const k in cfg.theme || {}) root.style.setProperty('--t-' + k, cfg.theme[k]);
      U = { root, ring: el('ring', root), fast: el('fast', root, 'div', '加速中'), box: el('box', root), title: null };
      U.tag = el('tag', U.box); U.keys = el('keys', U.box); U.text = el('text', U.box); U.go = btn('go', U.box, '', () => guard(phase === '怎麼算贏' ? next : () => end('做完'))); U.skip = btn('skip', U.box, '跳過教學', api.skip);
      return U;
    }
    // 圈和方塊都用畫面座標（CSS 像素）
    function target() {
      const s = steps[i], a = s && s.at && s.at(); if (!a) return null;
      const r = a.getBoundingClientRect ? a.getBoundingClientRect() : a, box = r.width !== undefined, W = innerWidth, H = innerHeight;
      const x = box ? r.left + r.width / 2 : r.x, y = box ? r.top + r.height / 2 : r.y, R = box ? Math.max(r.width, r.height) / 2 + 8 : r.r || 40;
      const cx = Math.min(W - 28, Math.max(28, x)), cy = Math.min(H - 28, Math.max(28, y)), far = Math.abs(cx - x) > R || Math.abs(cy - y) > R;
      return far ? { x: cx, y: cy, r: 22, far } : { x, y, r: R, far };
    }
    const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    // avoid 收 {x,y,w,h} 和 DOMRect；缺數字的那一塊略過，不影響其他塊
    const rects = l => l.map(a => a && { x: a.x, y: a.y, w: a.w === undefined ? a.width : a.w, h: a.h === undefined ? a.height : a.h }).filter(a => a && [a.x, a.y, a.w, a.h].every(Number.isFinite));
    function place(list, w, h, avoid, old) {   // 原位沒蓋到東西就不動；都會蓋到時選蓋最少的
      let best = null; for (const [n, x, y] of (old ? list.slice().sort((a, b) => (b[0] === old) - (a[0] === old)) : list)) { const q = { n, x, y, w, h }, c = avoid.reduce((s, a) => s + hit(q, a), 0); if (!c) return q; if (!best || c < best.c) { best = q; q.c = c; } } return best;
    }
    function draw() {
      if (!DOC || (!U && !active())) return; ui();
      const on = active(), s = steps[i], W = innerWidth, H = innerHeight, m = 16; U.box.hidden = !on; if (!on) { U.ring.hidden = U.fast.hidden = true; shownKey = ''; return; }
      const card = phase === '怎麼算贏' || phase === '接下來', k = [phase, i, W, H].join();
      if (k !== shownKey) {
        shownKey = k; U.box.classList.toggle('tch-card', card); U.go.hidden = !card; U.tag.hidden = card; U.box.dataset.phase = phase;
        U.go.textContent = phase === '怎麼算贏' ? '開始練習' : '開始玩'; U.tag.textContent = { 等待: '等一下', 示範: '看示範', 玩家: '換你' }[phase] || '';
        U.text.textContent = card ? (phase === '怎麼算贏' ? cfg.win : cfg.next) || '' : s.text; U.keys.textContent = ''; if (!card) for (const q of keys(s)) keyPic(q, U.keys); U.keys.hidden = !U.keys.firstChild;
        bw = U.box.offsetWidth; bh = U.box.offsetHeight;
      }
      const T = card ? null : target(), av = rects(cfg.avoid ? cfg.avoid() || [] : []), hole = T ? [{ x: T.x - T.r - 12, y: T.y - T.r - 12, w: 2 * T.r + 24, h: 2 * T.r + 24 }] : [];
      U.ring.hidden = !T; if (T) { U.ring.style.cssText = `width:${2 * T.r}px;height:${2 * T.r}px;left:${T.x - T.r}px;top:${T.y - T.r}px`; U.ring.classList.toggle('tch-far', T.far); }
      const cx = (W - bw) / 2, cy = (H - bh) / 2, L = [['上', cx, m], ['下', cx, H - bh - m], ['左', m, cy], ['右', W - bw - m, cy], ['左上', m, m], ['右上', W - bw - m, m], ['左下', m, H - bh - m], ['右下', W - bw - m, H - bh - m]];
      const p = card ? { n: '', x: cx, y: cy } : place(L, bw, bh, [...hole, ...av], spot); spot = p.n; U.box.style.left = Math.round(p.x) + 'px'; U.box.style.top = Math.round(p.y) + 'px';
      U.fast.hidden = !(cur > 1); if (cur > 1) { const w = U.fast.offsetWidth, h = U.fast.offsetHeight, f = place([['左上', m, m], ['右上', W - w - m, m], ['左下', m, H - h - m], ['右下', W - w - m, H - h - m]], w, h, [...hole, ...av, { x: p.x, y: p.y, w: bw, h: bh }], corner); corner = f.n; U.fast.style.left = f.x + 'px'; U.fast.style.top = f.y + 'px'; }
    }
    // 按鍵圖：滑鼠和手勢畫滑鼠，其他畫鍵帽
    function keyPic(q, p) {
      const g = { 滑鼠左鍵: 'L', 滑鼠右鍵: 'R', 輕點: 'L', 按住: 'L', 上滑: 'L', 下滑: 'L', 左滑: 'L', 右滑: 'L' }[q]; if (!g) return el('cap', p, 'kbd', q);
      const e = el('mouse', p), dir = { 上滑: 0, 右滑: 90, 下滑: 180, 左滑: 270 }[q];
      e.innerHTML = `<svg viewBox="0 0 ${dir === undefined ? 32 : 60} 44" height="40" aria-hidden="true"><path class="tch-on" d="${g === 'L' ? 'M16 2A13 13 0 0 0 3 15v4h13z' : 'M16 2a13 13 0 0 1 13 13v4H16z'}"/><rect x="3" y="2" width="26" height="40" rx="13"/><path d="M3 19h26M16 2v17"/>${dir === undefined ? '' : `<path transform="rotate(${dir} 46 22)" d="M46 34V11M39 18l7-8 7 8"/>`}</svg>`; el('cap2', e, 'span', q);
    }

    const api = {
      // 開始畫面：兩顆一樣大的按鈕。給 into 就放進遊戲自己的開始畫面
      title(into) {
        phase = '開始畫面'; put(phase); if (!DOC) return; ui(); if (U.title) U.title.remove();
        const t = U.title = el('title' + (into ? ' tch-in' : ''), into || U.root); for (const k in into && cfg.theme || {}) t.style.setProperty('--t-' + k, cfg.theme[k]);
        if (cfg.name && !into) el('name', t, 'div', cfg.name); const r = el('row', t), shut = fn => () => { t.remove(); U.title = null; fn(); };
        btn('pick', r, '先教我', shut(api.teach)); btn('pick', r, '直接開始', shut(api.direct)); draw();
      },
      teach() { guard(() => begin(false)); },
      direct() { put('直接開始'); phase = ''; again = false; draw(); open('直接開始'); },
      replay() { if (U && U.title) { U.title.remove(); U.title = null; } guard(() => begin(true)); },   // 選單的「重看教學」
      skip() { if (active()) end('跳過'); },
      ok() { if (phase === '怎麼算贏') guard(next); else if (phase === '接下來') end('做完'); },       // 等於按卡片上的按鈕
      emit(n, d) { if (phase !== '玩家' || paused) return false; (ev[n] = ev[n] || []).push(d); return true; },
      act() { if (phase !== '玩家') return; hold = HOLD; if (fast) guard(() => { fast = false; speed(1); put('出招'); }); },
      pause(p) { if (!!p === paused || !active()) return; paused = !!p; last = now(); put(paused ? '暫停' : '繼續'); },
      tick, seen, phase: () => phase, step: () => i, speed: () => cur,
      sheet: () => ({ 怎麼算贏: cfg.win || '', 接下來: cfg.next || '', 步: steps.map(s => ({ 種類: s.kind, 一句話: s.text || '', 鍵: keys(s), 有目標: !!s.at, 有示範: typeof s.demo === 'function', 有判定: typeof s.done === 'function', 有等待: typeof s.wait === 'function' })) }),
      log: () => log.map(o => ({ ...o })), exportLog: () => JSON.stringify({ 步驟表: api.sheet(), 倍率: rate, 再示範秒: redo, 紀錄: log }),
    };
    if (DOC && cfg.auto !== false) { const f = () => { tick(); requestAnimationFrame(f); }; requestAnimationFrame(f); }
    if (DOC) DOC.addEventListener('visibilitychange', tick);
    return api;
  }

  const CSS = `.tch-root,.tch-title{--t-accent:#ffcf4a;--t-bg:#1b2028;--t-ink:#fff;--t-font:system-ui,"Microsoft JhengHei",sans-serif;font-family:var(--t-font);color:var(--t-ink)}
.tch-root{position:fixed;inset:0;pointer-events:none;z-index:99999;overflow:hidden}.tch-root [hidden]{display:none!important}
.tch-box{position:absolute;display:flex;align-items:center;gap:14px;max-width:min(760px,calc(100vw - 32px));box-sizing:border-box;padding:12px 14px 12px 18px;border-radius:10px;background:var(--t-bg);box-shadow:0 6px 24px #0007}
.tch-text{font-size:20px;line-height:1.45;font-weight:600;text-wrap:balance}.tch-tag{flex:none;font-size:15px;font-weight:700;color:var(--t-accent)}
.tch-card{flex-direction:column;padding:28px 36px;gap:20px;text-align:center}.tch-card .tch-text{font-size:26px}
.tch-keys{flex:none;display:flex;gap:5px;align-items:center}.tch-cap{font:700 18px/1 var(--t-font);min-width:18px;text-align:center;padding:9px 9px 11px;border-radius:7px;color:var(--t-bg);background:var(--t-ink);box-shadow:inset 0 -4px 0 #0003}
.tch-mouse{display:flex;align-items:center;gap:6px;font-size:15px}.tch-mouse svg{fill:none;stroke:var(--t-ink);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}.tch-mouse .tch-on{fill:var(--t-accent);stroke:none}
.tch-root button,.tch-title button{pointer-events:auto;cursor:pointer;font-family:inherit;color:inherit;border-radius:8px}.tch-root button:focus-visible,.tch-title button:focus-visible{outline:3px solid var(--t-accent);outline-offset:2px}
.tch-skip{flex:none;font-size:15px;padding:8px 12px;background:none;border:1px solid currentColor}.tch-root .tch-go{font-size:19px;font-weight:700;padding:12px 28px;border:0;background:var(--t-accent);color:var(--t-bg)}
.tch-ring{position:absolute;box-sizing:border-box;border:4px solid var(--t-accent);border-radius:50%;box-shadow:0 0 0 3px #000a,0 0 22px 4px var(--t-accent);animation:tch 1.1s ease-in-out infinite alternate}.tch-far{border-style:dashed}
.tch-fast{position:absolute;padding:8px 14px;border-radius:8px;font-size:17px;font-weight:700;background:var(--t-accent);color:var(--t-bg)}
.tch-title{position:absolute;inset:0;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;background:var(--t-bg)}.tch-in{position:static;background:none}
.tch-name{font-size:40px;font-weight:800}.tch-row{display:grid;grid-template-columns:1fr 1fr;gap:16px;width:min(440px,calc(100vw - 32px))}
.tch-row .tch-pick{font-size:22px;font-weight:700;padding:18px 0;border:2px solid var(--t-accent);background:none}.tch-row .tch-pick:hover{background:var(--t-accent);color:var(--t-bg)}
@keyframes tch{to{opacity:.55}}@media(prefers-reduced-motion:reduce){.tch-ring{animation:none}}`;
  return { create };
});
