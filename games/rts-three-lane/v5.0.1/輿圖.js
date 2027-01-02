
// 只讀 st，不改對局資料。座標：core 的 (x, y) 直接對到小地圖的 (左→右, 上→下)。
window.輿圖 = (function () {
  'use strict';
  var US = '#4a8cff', FOE = '#ff4b38', NEU = '#efe3c4', INK = '#120c0a', TAU = Math.PI * 2, EVERY = 64;
  var cv, g, ground, lane, trees = [], MW = 1, MH = 1, base = null, dots = [], lastSt = null, lastT = -1e9, W = 0, H = 0, R = 1, k = 1;
  function side(s) { return s === 0 ? US : s === 1 ? FOE : NEU; }
  function sheet(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function init(canvas, mw, mh) { cv = canvas; g = cv.getContext('2d'); MW = mw; MH = mh; }
  // 每局建好地面後叫一次：地面貼圖的 canvas、樹的位置 [x, y, 大小]、算離路多遠的函式
  function land(img, list, laneDist) { ground = img; lane = laneDist; trees = list.filter(function (t) { return t[0] > 0 && t[1] > 0 && t[0] < MW && t[1] < MH; }); base = null; lastSt = null; }

  function paintBase() {
    var w = cv.width, h = cv.height, c = (base = sheet(w, h)).getContext('2d', { willReadFrequently: true }), s = w / MW;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(ground, 0, 0, w, h);
    var im = c.getImageData(0, 0, w, h), d = im.data, e = 14, i, j;
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) {   // 左上打光的山坡明暗，同時降飽和、壓暗；路提亮一點才看得出來
      var x = (i + 0.5) / s, y = (j + 0.5) / s, z = Valley.height(x, y);
      var sl = ((Valley.height(x + e, y) - Valley.height(x - e, y)) + (Valley.height(x, y + e) - Valley.height(x, y - e))) / (2 * e);
      var lit = Math.max(0.6, Math.min(1.4, 1 + sl * 0.8)) * (0.66 + Math.min(0.1, z * 0.0016)) * (1 + 0.55 * Math.max(0, Math.min(1, (44 - lane(x, y)) / 12))), o = (j * w + i) * 4;
      var l = d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11;
      for (var q = o; q < o + 3; q++) d[q] = (l + (d[q] - l) * 0.7) * lit;
    }
    c.putImageData(im, 0, 0);
    [[7, 9, 30, 'rgba(8,10,6,.45)'], [0, 0, 29, 'rgba(33,48,32,.92)'], [-7, -8, 17, 'rgba(66,84,50,.75)']].forEach(function (a) {   // 樹林：影、樹冠、受光面
      c.fillStyle = a[3]; c.beginPath();
      trees.forEach(function (t) { var X = (t[0] + a[0]) * s, Y = (t[1] + a[1]) * s, r = a[2] * t[2] * s; c.moveTo(X + r, Y); c.arc(X, Y, r, 0, TAU); });
      c.fill();
    });
    var v = c.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.6); v.addColorStop(0, 'rgba(12,8,6,0)'); v.addColorStop(1, 'rgba(12,8,6,.5)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  }
  function paintDots() {   // 兵的圓點先畫好，密集時每顆都有自己的深色邊
    dots = [0, 1].map(function (s) {
      var r = Math.max(1.5, 2 * k), n = Math.ceil((r + 1.2) * 2 * R), c = sheet(n, n), q = c.getContext('2d');
      q.translate(n / 2, n / 2); q.scale(R, R);
      q.fillStyle = INK; q.beginPath(); q.arc(0, 0, r + 0.9, 0, TAU); q.fill();
      q.fillStyle = s ? '#ff8a78' : '#8fbcff'; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill();
      return c;
    });
  }
  function fit() {   // 畫布解析度跟著顯示大小和 devicePixelRatio（至少 2 倍）
    var w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false;
    var r = Math.max(2, window.devicePixelRatio || 1), pw = Math.round(w * r), ph = Math.round(h * r);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; base = null; }
    if (!base) { W = w; H = h; R = pw / w; k = Math.max(0.62, w / 300); paintBase(); paintDots(); lastT = -1e9; }
    return true;
  }

  function poly(a) { g.beginPath(); for (var i = 0; i < a.length; i += 2) g[i ? 'lineTo' : 'moveTo'](a[i], a[i + 1]); g.closePath(); }
  function ink(fill, lw, edge) { g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = edge || INK; g.stroke(); g.fillStyle = fill; g.fill(); }
  function at(o, fn) { g.save(); g.translate(o.x / MW * W, o.y / MH * H); g.scale(k, k); fn(); g.restore(); }

  function keep(b) {   // 主堡＝城樓：飛簷屋頂＋城牆＋門
    at(b, function () {
      var c = side(b.side);
      poly([-9, 9, -9, -1, -6.5, -1, -6.5, 1, -3, 1, -3, -1, 3, -1, 3, 1, 6.5, 1, 6.5, -1, 9, -1, 9, 9]); ink(c, 2.6);
      poly([-11, -2, -7, -4.5, -4, -10, 4, -10, 7, -4.5, 11, -2]); ink(c, 2.6);
      g.strokeStyle = 'rgba(255,240,205,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-4, -9.6); g.lineTo(4, -9.6); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.moveTo(-2.4, 9); g.lineTo(-2.4, 5.6); g.arc(0, 5.6, 2.4, Math.PI, 0); g.lineTo(2.4, 9); g.fill();
    });
  }
  function tower(t) {
    at(t, function () {
      if (t.hp <= 0) { poly([-5, 4.5, -4, 0.5, -1.6, 2, -0.2, -1.4, 1.8, 1.6, 4, 0.6, 5, 4.5]); ink('#8b857b', 2); return; }   // 倒了＝灰色殘樁
      poly([-3.4, 6, -2.6, -2, -4.4, -2, -4.4, -7, -2.2, -7, -2.2, -5.2, -1.1, -5.2, -1.1, -7, 1.1, -7, 1.1, -5.2, 2.2, -5.2, 2.2, -7, 4.4, -7, 4.4, -2, 2.6, -2, 3.4, 6]); ink(side(t.side), 2.4);
      g.fillStyle = 'rgba(18,12,10,.75)'; g.fillRect(-0.9, 0, 1.8, 3);
    });
  }
  function point(p) {   // 據點＝圓環＋旗：旗的顏色＝佔領方，環上的亮弧＝佔領進度（顏色是正在往哪一方走）
    at(p, function () {
      var ring = function (w, c, f) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 10, -Math.PI / 2, -Math.PI / 2 + TAU * f); g.stroke(); };
      g.fillStyle = 'rgba(18,12,10,.55)'; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill();
      ring(4.6, INK, 1); ring(2.4, 'rgba(239,227,196,.5)', 1);
      if (p.prog) ring(2.8, side(p.prog > 0 ? 0 : 1), Math.min(1, Math.abs(p.prog) / 100));
      poly([-2.6, -6, 5, -3.3, -2.6, -0.4]); ink(side(p.owner), 1.8);
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-3, -6.4); g.lineTo(-3, 6); g.stroke();
      g.strokeStyle = NEU; g.lineWidth = 1.4; g.stroke();
    });
  }
  function hero(h, me, yaw) {   // 靠地圖邊時往內收一點，圖示才不會被切掉
    var mx = 12 * k / W * MW, my = 12 * k / H * MH;
    at({ x: Math.max(mx, Math.min(MW - mx, h.x)), y: Math.max(my, Math.min(MH - my, h.y)) }, function () {
      if (me) { g.rotate(yaw); poly([10.5, 0, -7, 7, -3.4, 0, -7, -7]); } else poly([0, -8, 7, 0, 0, 8, -7, 0]);   // 自己＝朝鏡頭方向的箭頭；敵將＝菱形
      g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
      ink(side(h.side), 2.3, me ? '#fff6dc' : '#ffe2a8');
      if (!me) { g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 2, 0, TAU); g.fill(); }
    });
  }
  function sight(h, yaw, fov) {
    var x = h.x / MW * W, y = h.y / MH * H, r = 560 / MW * W, q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, 'rgba(255,244,210,.42)'); q.addColorStop(1, 'rgba(255,244,210,0)');
    g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, yaw - fov / 2, yaw + fov / 2); g.closePath(); g.fill();
  }
  // now＝毫秒；yaw＝鏡頭朝向；fov＝左右視角（弧度）
  function draw(st, ME, yaw, fov, now) {
    if (!ground || !fit()) return;
    if (st === lastSt && now >= lastT && now - lastT < EVERY) return;
    lastSt = st; lastT = now;
    var me = st.heroes[ME];
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(R, 0, 0, R, 0, 0);
    if (!me.dead) sight(me, yaw, fov);
    st.points.forEach(point);
    st.units.forEach(function (u) { var c = dots[u.side], n = c.width / R; g.drawImage(c, u.x / MW * W - n / 2, u.y / MH * H - n / 2, n, n); });
    st.towers.forEach(tower); st.bases.forEach(keep);   // 塔和主堡畫在兵上面，兵多時才不會被蓋掉
    st.heroes.forEach(function (h, i) { if (i !== ME && !h.dead) hero(h, false, 0); });
    if (!me.dead) hero(me, true, yaw);
  }
  return { init: init, land: land, draw: draw };
})();
