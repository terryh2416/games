// 匿名記錄遊玩次數和時間，用來改進遊戲。不記名字、信箱、位置和打的字。
// 遊戲列表頁可以按「不要記錄我」。
// 給遊戲用的三個：玩家紀錄.開始({遊戲,版本,模式,自訂})、玩家紀錄.進度({階段,自訂})、玩家紀錄.結束({結果})
// 結果：贏、輸、平手、離開。模式寫「練習」的不算進局數和勝率。
(function () {
  'use strict';
  var 收件 = "https://playlog.terryh2416.workers.dev/r";
  var 鍵 = { 不要: 'playlog.off', 編號: 'playlog.id', 自己人: 'playlog.me' };
  var 閒置 = 60000, 間隔 = 60000;
  var 局 = null, 錯數 = 0, 首錯 = '';

  function 安靜(f) { return function (x) { try { return f(x); } catch (e) { return undefined; } }; }
  function 不送() {
    if (!收件) return true;
    if (location.protocol === 'file:') return true;
    if (navigator.webdriver) return true;
    return localStorage.getItem(鍵.不要) === '1';
  }
  function 亂碼() { var a = new Uint8Array(16), s = ''; crypto.getRandomValues(a); for (var i = 0; i < 16; i++) s += (a[i] + 256).toString(16).slice(1); return s; }
  function 誰() { var v = localStorage.getItem(鍵.編號); if (!/^[0-9a-f]{32}$/.test(v || '')) { v = 亂碼(); localStorage.setItem(鍵.編號, v); } return v; }
  // 網址、檔案路徑、信箱、IP 先拿掉
  function 清(s, 長) {
    return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[a-z][a-z0-9+.-]*:\/\/[^\s]*/gi, '（網址）').replace(/[a-z]:[\\/][^\s]*/gi, '（路徑）')
      .replace(/(?:[\\/][^\s\\/:'"()]+){2,}[^\s]*/g, '（路徑）').replace(/[^\s@]+@[^\s@]+/g, '（信箱）').replace(/\d{1,3}(?:\.\d{1,3}){3}/g, '（位址）').slice(0, 長);
  }
  function 清自訂(o) {
    var r = {}, n = 0;
    for (var k in o || {}) { if (n >= 5) break; var v = o[k]; if (v === undefined || v === null) continue; r[清(k, 12)] = typeof v === 'number' && isFinite(v) && Math.abs(v) <= 1e9 ? v : 清(v, 24); n++; }
    return r;
  }

  // ---- 有在操作的時間：看得到畫面，而且最近 60 秒內有輸入 ----
  function 結算() {
    if (!局) return;
    var 今 = performance.now();
    if (局.看得到) 局.毫秒 += Math.max(0, Math.min(今, 局.輸入 + 閒置) - 局.上次);
    局.上次 = 今; 局.看得到 = document.visibilityState !== 'hidden';
  }
  function 有輸入() { if (!局) return; 結算(); 局.輸入 = performance.now(); }

  function 送(離頁) {
    if (!局 || 不送()) return;
    結算();
    var 秒 = Math.min(86400, Math.floor(局.毫秒 / 1000));
    var 樣 = JSON.stringify([秒, 局.結果, 局.階段, 局.自訂, 錯數]);
    if (樣 === 局.送過) return;
    局.送過 = 樣;
    var 文 = JSON.stringify({ id: 局.id, seq: ++局.序, player: 局.誰, game: 局.遊戲, version: 局.版本, mode: 局.模式, client_started: 局.開始, client_now: Date.now(),
      active_sec: 秒, result: 局.結果, stage: 局.階段, device: 局.裝置, me: 局.自己人, errors: Math.min(錯數, 100000), first_error: 首錯, custom: 局.自訂 });
    if (離頁 && navigator.sendBeacon && navigator.sendBeacon(收件, 文)) return;
    fetch(收件, { method: 'POST', body: 文, keepalive: true, credentials: 'omit', headers: { 'content-type': 'text/plain;charset=UTF-8' } }).then(function () {}, function () {});
  }

  function 開始(o) {
    if (局) 結束({ 結果: '離開' });
    if (不送()) return;
    var 今 = performance.now(), 粗 = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    局 = { id: 亂碼(), 序: 0, 誰: 誰(), 遊戲: String(o.遊戲), 版本: String(o.版本), 模式: 清(o.模式 || '一般', 12), 自訂: 清自訂(o.自訂), 階段: '', 結果: '', 開始: Date.now(),
      毫秒: 0, 輸入: 今, 上次: 今, 看得到: document.visibilityState !== 'hidden', 裝置: 粗 || /Mobi|Android/i.test(navigator.userAgent) ? '手機' : '電腦', 自己人: localStorage.getItem(鍵.自己人) === '1' ? 1 : 0, 送過: '' };
    送(false);
  }
  function 進度(o) {
    if (!局) return;
    if (o.階段 !== undefined) 局.階段 = 清(o.階段, 40);
    if (o.自訂) { var 合 = {}, k; for (k in 局.自訂) 合[k] = 局.自訂[k]; for (k in o.自訂) 合[k] = o.自訂[k]; 局.自訂 = 清自訂(合); }
  }
  function 結束(o) {
    if (!局) return;
    局.結果 = ['贏', '輸', '平手'].indexOf(o && o.結果) >= 0 ? o.結果 : '離開';
    送(true);
    局 = null; 錯數 = 0; 首錯 = '';
  }
  window.玩家紀錄 = { 開始: 安靜(開始), 進度: 安靜(進度), 結束: 安靜(結束) };

  安靜(function () {
    var m = /[?&]me=([01])(?:&|$)/.exec(location.search);
    if (m) { if (m[1] === '1') localStorage.setItem(鍵.自己人, '1'); else localStorage.removeItem(鍵.自己人); }
  })();
  function 記錯(e) { if (!e) return; 錯數++; if (!首錯) 首錯 = 清(e.message || (e.reason && (e.reason.message || e.reason)) || '不明', 120); }
  window.addEventListener('error', 安靜(記錯));
  window.addEventListener('unhandledrejection', 安靜(記錯));
  ['keydown', 'mousedown', 'mousemove', 'wheel', 'touchstart', 'touchmove'].forEach(function (n) { window.addEventListener(n, 安靜(有輸入), { capture: true, passive: true }); });
  document.addEventListener('visibilitychange', 安靜(function () { 結算(); if (document.visibilityState === 'hidden') 送(true); }));
  window.addEventListener('pagehide', 安靜(function () { 送(true); }));
  setInterval(安靜(結算), 1000);
  setInterval(安靜(function () { 送(false); }), 間隔);
})();
