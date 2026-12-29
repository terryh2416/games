
window.Elephant = function (X) {
  'use strict';
  var T = X.THREE, CFG = X.CFG, TPS = X.TPS, MAT = X.MAT, mesh = X.mesh, box = X.box, K = CFG.elephant, LN = X.LN, PIT = ['上坑', '下坑'];
  var skin = new T.MeshLambertMaterial({ color: 0x7d7570 }), skinD = new T.MeshLambertMaterial({ color: 0x5f5854 }), ivory = new T.MeshLambertMaterial({ color: 0xf0e6c8 });
  var S = null, last = null, COL = [0x4a8cff, 0xff4a38, 0xffd860];
  function sec(t) { return Math.max(0, Math.ceil(t / TPS)); }
  function mmss(t) { var s = sec(t); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function find(V) { var E = V.ele; if (E.ph !== 'pit' && E.ph !== 'march') return null; for (var i = 0; i < V.units.length; i++) if (V.units[i].id === E.id && V.units[i].kind === 'ele') return V.units[i]; return null; }
  function tower(V) { for (var i = 0; i < V.towers.length; i++) if (V.towers[i].id === V.ele.tw) return V.towers[i]; return null; }
  function tn(t) { return LN[t.lane] + (t.tier === 'outer' ? '外塔' : '內塔'); }

  // ---- 戰象：前方＝+X ----
  function ball(p, mat, x, y, z, a, b, c) { var m = mesh(new T.SphereGeometry(1, 14, 10), mat, x, y, z, p, true); m.scale.set(a, b, c); return m; }
  function fig(side) {
    var f = new T.Group(), b = new T.Group(), d = function () { return new T.Group(); }, legs = [];
    f.add(b); mesh(X.blob, MAT.shadow, 0, 0.3, 0, f).scale.setScalar(40);
    ball(b, skin, -6, 46, 0, 35, 21, 21); ball(b, skin, 16, 50, 0, 20, 19, 18); mesh(box(2, 22, 2), skinD, -41, 38, 0, b, true).rotation.z = -0.2;
    [[19, 11], [-24, -11], [19, -11], [-24, 11]].forEach(function (q) {   // 前左、後右一組，前右、後左一組
      var g = new T.Group(); g.position.set(q[0], 34, q[1]); b.add(g); legs.push(g);
      mesh(new T.CylinderGeometry(7.5, 6.5, 34, 10), skin, 0, -17, 0, g, true); mesh(new T.CylinderGeometry(7.4, 7.8, 5, 10), MAT.metal, 0, -26, 0, g); X.merge(g, [], true);
    });
    // 披毯、金邊、戰樓、旗
    var cl = mesh(new T.CylinderGeometry(22.5, 22.5, 34, 18, 1, true, -0.1, Math.PI + 0.2), MAT.flag[side], -6, 47, 0, b, true); cl.rotation.set(0, 0, Math.PI / 2); cl.rotation.order = 'ZYX';
    [-23, 11].forEach(function (x) { mesh(box(2.4, 3, 46), MAT.gold, x, 48, 0, b); });
    mesh(box(32, 4, 28), MAT.wood, -6, 69, 0, b, true); [[9, 13], [9, -13], [-21, 13], [-21, -13]].forEach(function (q) { mesh(box(2.4, 26, 2.4), MAT.wood, q[0], 83, q[1], b, true); });
    [[-6, 14, 30, 1.6], [-6, -14, 30, 1.6]].forEach(function (q) { mesh(box(q[2], 9, q[3]), MAT.leather, q[0], 75, q[1], b, true); }); mesh(box(1.6, 9, 28), MAT.leather, 9, 75, 0, b, true);
    var rf = mesh(new T.ConeGeometry(27, 13, 4), MAT.teamDk[side], -6, 102, 0, b, true); rf.rotation.y = Math.PI / 4; mesh(new T.SphereGeometry(3, 8, 6), MAT.gold, -6, 110, 0, b);
    mesh(box(1.4, 34, 1.4), MAT.wood, -22, 104, 0, b); mesh(new T.PlaneGeometry(20, 14), MAT.flag[side], -32, 114, 0, b);
    // 頭、耳、牙、鼻
    var hd = new T.Group(); hd.position.set(34, 56, 0); b.add(hd);
    ball(hd, skin, 6, 0, 0, 15, 16, 13); [1, -1].forEach(function (s) {
      var e = ball(hd, skinD, -2, 1, s * 17, 9, 14, 2.4); e.rotation.y = s * 0.5; ball(hd, MAT.dark, 17, 4, s * 8, 1.6, 1.6, 1.6);
      var tk = mesh(new T.TorusGeometry(16, 2, 6, 12, 1.7), ivory, 18, 3, s * 7.5, hd, true); tk.rotation.z = -Math.PI * 0.55;
    });
    mesh(box(4, 16, 13), MAT.metal, 17, 8, 0, hd, true).rotation.z = 0.35; mesh(box(4.4, 5, 5), MAT.gold, 18.4, 9, 0, hd).rotation.z = 0.35;
    var arm = new T.Group(), tr = new T.Group(); arm.position.set(19, -4, 0); hd.add(arm); arm.add(tr); tr.rotation.z = -0.5;
    for (var i = 0; i < 6; i++) { var sg = mesh(new T.CylinderGeometry(5 - i * 0.6, 4.6 - i * 0.6, 8.5, 8), skin, 2 + i * i * 0.35, -3 - i * 7, 0, tr, true); sg.rotation.z = i * 0.09; }
    X.merge(tr, [], true); X.merge(hd, [], true); X.merge(b, [], true); arm.rotation.z = 0.5;
    // 材質每隻一份（變半透明不影響別的東西）；戰樓柱子之間補一塊看不見的，點空隙也算點到
    var own = {}, L = [], ms = []; b.traverse(function (o) { if (o.isMesh) { var u = o.material.uuid; if (!own[u]) L.push(own[u] = o.material.clone()); o.material = o.userData.own = own[u]; ms.push(o); } });
    var pk = new T.Mesh(box(32, 30, 28), L[0]); pk.position.set(-6, 86, 0); pk.visible = false; pk.userData.own = L[0]; b.add(pk);
    f.userData = { own: L, ms: ms, body: b, legs: [d(), d()], legs4: legs, head: hd, armL: d(), armR: d(), wpn: d(), arm: arm, mats: [], kind: 'ele', phase: 0, flash: 0, atk: 0, dying: -1, face: side === 1 ? Math.PI : 0, hp: -1 };
    return f;
  }
  function walk(f, dt, moving, atkStart) {
    var U = f.userData, a, sw; if (atkStart) U.atk = 0.5; if (U.atk > 0) U.atk -= dt; if (moving) U.phase += dt * 5;
    sw = moving ? Math.sin(U.phase) * 0.38 : 0; U.legs4.forEach(function (g, i) { g.rotation.z = i < 2 ? sw : -sw; });
    a = U.atk > 0 ? Math.sin((0.5 - U.atk) / 0.5 * Math.PI) : 0; U.body.position.y = moving ? Math.abs(Math.cos(U.phase)) * 1.4 : 0; U.body.position.x = a * 22;
    U.head.rotation.z = -a * 0.45 + (U.chg ? 0.18 + Math.sin(performance.now() / 90) * 0.05 : 0); U.arm.rotation.z = 0.5 + (moving ? Math.sin(U.phase * 0.5) * 0.12 : 0) + a * 0.9;
  }

  // ---- 點選：射線打到看得見的象身、頭、樓都算 ----
  function pick(ray, f) { var h = ray.intersectObject(f, true), i; for (i = 0; i < h.length; i++) if (h[i].object.userData.own) return h[i].distance; return -1; }
  // ---- 象王夾在鏡頭和自己的武將之間：變半透明，離開 0.2 秒後恢復 ----
  var GW = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  function ghost(cam, hf, figs, now) {   // hf：武將位置；俯瞰、陣亡時給 null
    for (var id in figs) {
      var f = figs[id], U = f.userData, hit = false, i, k; if (U.kind !== 'ele') continue;
      if (hf && f.visible) { var c = Math.cos(U.face), s = Math.sin(U.face), dy = hf.y + 30 - cam.y;
        for (i = 0; i < 24 && !hit; i++) { k = i / 24; var x = cam.x + (hf.x - cam.x) * k - f.position.x, z = cam.z + (hf.z - cam.z) * k - f.position.z, y = cam.y + dy * k - f.position.y, lx = x * c + z * s; hit = lx > -50 && lx < 66 && Math.abs(z * c - x * s) < 36 && y < 118; } }
      if (hit) U.ghT = now + 200; var on = U.ghT > now;
      if (on !== !!U.gh) { U.gh = on; U.own.forEach(function (m) { m.transparent = on; m.opacity = on ? 0.25 : 1; m.depthWrite = !on; m.needsUpdate = true; }); }
      if (on) U.ms.forEach(function (o) { if (o.material !== o.userData.own) o.material = GW; });   // 受擊閃白也用半透明的
    }
  }

  // ---- 地上的東西 ----
  function flat(geo, col, op) { return new T.Mesh(geo.rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide })); }
  function put(o, x, y, h) { o.position.set(x, X.hgt(x, y) + h, y); }
  function scene(world) {
    if (S) S.labs.forEach(function (l) { l.material.map.dispose(); l.material.dispose(); });
    S = { labs: [] }; last = null;
    function lab() { var l = X.label(384, 64, 17); l.visible = false; world.add(l); S.labs.push(l); return l; }
    S.pits = K.pits.map(function (p) {
      var r = flat(new T.RingGeometry(K.leash - 7, K.leash, 64), 0xffd860, 0.5), d = flat(new T.CircleGeometry(K.leash, 48), 0x6b5230, 0.28); put(r, p[0], p[1], 2); put(d, p[0], p[1], 1.4); world.add(r); world.add(d);
      for (var i = 0; i < 10; i++) { var a = i * 0.6283 + 0.3, x = p[0] + Math.cos(a) * (K.leash + 16), y = p[1] + Math.sin(a) * (K.leash + 16), s = mesh(new T.DodecahedronGeometry(9 + i % 3 * 3, 0), MAT.stoneDk, 0, 0, 0, world, true); put(s, x, y, 4); s.rotation.set(i, i * 2, 0); }
      return { r: r, d: d };
    });
    var h = S.horn = new T.Group(), hb = new T.Group(); h.add(hb); hb.position.y = 24; hb.scale.setScalar(1.25); world.add(h);
    for (var i = 0; i < 9; i++) { var a = i / 8 * 2.3, m = mesh(new T.CylinderGeometry(1.2 + i * 0.65, 0.8 + i * 0.6, 6, 10), i % 3 === 2 ? MAT.gold : ivory, Math.cos(a) * 18, Math.sin(a) * 18 - 8, 0, hb, true); m.rotation.z = a; }
    S.hornB = hb; S.hornR = flat(new T.RingGeometry(K.hornR - 5, K.hornR, 48), 0xffd860, 0.85); S.hornF = flat(new T.CircleGeometry(K.hornR, 40), 0xffd860, 0.3); world.add(S.hornR); world.add(S.hornF);
    S.chR = flat(new T.RingGeometry(114, 120, 56), 0xffffff, 0.9); S.chF = flat(new T.CircleGeometry(120, 48), 0xffffff, 0.32); S.men = flat(new T.RingGeometry(K.menR - 4, K.menR, 64), 0xffffff, 0.4); S.tw = flat(new T.RingGeometry(62, 74, 40), 0xffffff, 0.9);
    [S.chR, S.chF, S.men, S.tw].forEach(function (o) { world.add(o); });
    S.lab = lab(); S.twLab = lab();
  }
  function say(l, on, txt, frac, col, x, y, h, cmd) {
    l.visible = !!on; if (!on) return; var s = cmd ? 80 : 17; l.scale.set(s * 6, s, 1); put(l, x, y, h); X.draw(l, txt, frac, col);
  }
  function frame(V, now, cmd, figs) {
    if (!S || !V.ele) return; var E = V.ele, u = find(V), t = E.ph === 'march' ? tower(V) : null, i, f = u && figs[u.id], c;
    S.pits.forEach(function (p, i) { var on = E.pit === i && E.ph !== 'off'; p.r.material.opacity = on ? 0.75 : 0.22; });
    if (f) { f.userData.chg = E.at === 1; if (E.rams >= K.rams) f.userData.leave = 1; }
    var hn = E.ph === 'horn'; S.horn.visible = S.hornR.visible = S.hornF.visible = hn;
    if (hn) {
      put(S.horn, E.x, E.y, 0); put(S.hornR, E.x, E.y, 2.4); put(S.hornF, E.x, E.y, 2.2); S.hornB.rotation.y = now / 700; S.horn.scale.setScalar(cmd ? 3 : 1);
      i = E.prog[1] > E.prog[0] ? 1 : 0; c = E.prog[i] / (K.take * TPS); S.hornF.scale.setScalar(Math.max(0.01, c)); S.hornF.material.color.setHex(COL[i]);
      say(S.lab, 1, (both(V) ? '雙方都在圈內，暫停' : c > 0 ? (i ? '敵方' : '我方') + '正在拿號角' : '號角・站 ' + K.take + ' 秒拿走') + '（' + sec(E.t) + ' 秒後消失）', c, '#ffe08a', E.x, E.y, cmd ? 240 : 87, cmd);
    } else if (u && f && f.visible) {
      var es = u.side !== 2 && X.C.escorted(V, u);
      say(S.lab, 1, u.side === 2 ? '象王' : (u.side ? '敵方' : '我方') + '象王' + (E.at === 1 ? '・' + sec(E.ch) + ' 秒後撞塔' : '') + (es ? '・受傷減半' : ''), u.hp / u.maxhp, u.side === 2 ? '#ffe08a' : u.side ? '#ffb0a5' : '#b5d0ff', f.position.x, f.position.z, cmd ? 300 : 78, cmd);
    } else say(S.lab, E.ph === 'wait' || E.ph === 'pit', E.ph === 'pit' ? '象王在這裡' : '象王 ' + mmss(E.t) + ' 後出現', E.ph === 'pit' ? 1 : 1 - Math.min(1, E.t / (K.every * TPS)), '#ffe08a', K.pits[E.pit][0], K.pits[E.pit][1], cmd ? 240 : 60, cmd);
    var ch = f && f.visible && E.ph === 'march'; S.men.visible = !!ch; S.chR.visible = S.chF.visible = !!(ch && E.at === 1);
    if (ch) {
      put(S.men, f.position.x, f.position.z, 2); S.men.material.color.setHex(COL[u.side]);
      if (E.at === 1) { put(S.chR, f.position.x, f.position.z, 3); put(S.chF, f.position.x, f.position.z, 2.6); S.chF.scale.setScalar(Math.max(0.01, 1 - E.ch / (K.charge * TPS))); S.chR.material.color.setHex(COL[u.side]); S.chF.material.color.setHex(COL[u.side]); }
    }
    S.tw.visible = !!(t && t.hp > 0); if (S.tw.visible) { put(S.tw, t.x, t.y, 3); S.tw.material.color.setHex(COL[1 - t.side]); S.tw.scale.setScalar((cmd ? 1.8 : 1) * (1 + Math.sin(now / 180) * 0.12)); }
    say(S.twLab, S.tw.visible, '象王目標' + (E.at === 1 ? '・' + sec(E.ch) + ' 秒後第 ' + (E.rams + 1) + ' 撞' : ''), E.at === 1 ? E.ch / (K.charge * TPS) : 1, '#ffe08a', t ? t.x : 0, t ? t.y : 0, cmd ? 420 : 118, cmd);
  }
  function both(V) { var E = V.ele; return V.heroes.every(function (h) { return h && !h.dead && Math.hypot(h.x - E.x, h.y - E.y) <= K.hornR; }); }

  // ---- 提示（右上）：只在狀態改變時跳 ----
  function notes(V, note) {
    var E = V.ele, P = last, me = X.me(); if (!E) return; last = { ph: E.ph, t: E.t, hs: E.hs, rams: E.rams, lane: E.lane, x: E.x, y: E.y, tw: E.tw }; if (!P) return;
    var pit = { x: K.pits[E.pit][0], y: K.pits[E.pit][1] }, N = K.notice * TPS;
    function n(txt, o, red, s) { note('ele', txt, o, red, s || 8); }
    if (E.ph === 'wait' && P.ph === 'wait' && P.t > N && E.t <= N) n('象王 ' + sec(E.t) + ' 秒後在' + PIT[E.pit] + '出現', pit, 0);
    if (E.ph === P.ph) return;
    if (E.ph === 'pit') n('象王在' + PIT[E.pit] + '出現了', pit, 0);
    else if (E.ph === 'horn') n('象王倒了，去撿號角', E, 0);
    else if (E.ph === 'hold') n(E.hs === me ? '我方拿到號角！按 H 選路' : '敵方拿到號角！', E, E.hs === me ? 0 : 1);
    else if (E.ph === 'march') { var t = tower(V); n((E.hs === me ? '我方' : '敵方') + '象王出征：' + (t ? tn(t) : LN[E.lane]), t || E, E.hs === me ? 0 : 1); }
    else if (E.ph === 'wait') {
      if (P.ph === 'horn') n(P.t > 3 * TPS ? '對面沒有路上的塔，號角換 ' + K.iron + ' 精鐵' : '沒人撿，號角消失了', P, 0);
      else if (P.ph === 'hold') n('對面沒有路上的塔，號角換 ' + K.iron + ' 精鐵', P, 0);
      else if (P.ph === 'march') { var left = V.towers.some(function (t) { return t.side === 1 - P.hs && t.lane === P.lane && t.hp > 0; }), w = P.hs === me ? '我方' : '敵方';
        n(stopped(V, P) ? w + '象王被擋下，' + (P.hs === me ? '敵方' : '我方') + ' +' + K.iron + ' 精鐵' : left ? w + '象王撞完離場' : '這一路沒塔了，象王離場', pit, 0); }
    }
  }
  function stopped(V, P) { return X.stops(1 - P.hs) !== (S.stops || [0, 0])[1 - P.hs]; }
  function mark() { if (S) S.stops = [X.stops(0), X.stops(1)]; }

  // ---- 上方一行狀態、選路選單 ----
  function mine(V) { return V.ele && V.ele.ph === 'hold' && V.ele.hs === X.me(); }
  function bar(V) {
    var E = V.ele, me = X.me(), t; if (!E) return '';
    if (E.ph === 'wait') return '象王 ' + mmss(E.t) + ' 後在' + PIT[E.pit] + '出現';
    if (E.ph === 'pit') return '象王在' + PIT[E.pit] + '：打倒牠搶號角';
    if (E.ph === 'horn') return '號角在地上：武將站進圈 ' + K.take + ' 秒拿走（剩 ' + sec(E.t) + ' 秒）';
    if (E.ph === 'hold') return E.hs === me ? '號角在我方：' + sec(E.t) + ' 秒內選一路，不選走' + (E.open[1] ? '中路' : '塔血最少的一路') : '號角在敵方：' + sec(E.t) + ' 秒內會派出象王';
    if (E.ph === 'march') { t = tower(V); return (E.hs === me ? '我方' : '敵方') + '象王 → ' + (t ? tn(t) : LN[E.lane]) + (E.at === 1 ? '：' + sec(E.ch) + ' 秒後第 ' + (E.rams + 1) + ' 撞（共 ' + K.rams + ' 撞）' : '：走過去中') + (E.hs === me ? '，帶兵護送' : '，打倒牠 +' + K.iron + ' 精鐵'); }
    return '象王不再出現';
  }
  function menu(V, aBtn) {
    return '<b>號角</b>：選象王走哪一路，撞最前面的塔 ' + K.rams + ' 下　<button data-menu="h">關閉</button><div>' + LN.map(function (n, i) {
      var a = V.towers.filter(function (t) { return t.side !== X.me() && t.lane === i && t.hp > 0; }), o = a.filter(function (t) { return t.tier === 'outer'; })[0] || a[0];
      return aBtn({ t: 'herald', lane: i }, n + (o ? '（' + (o.tier === 'outer' ? '外塔' : '內塔') + ' ' + Math.round(o.hp / o.maxhp * 100) + '%）' : ''));
    }).join('') + '</div><small>' + K.menN + ' 名以上小兵跟著，象王受傷減半。不選的話時間到走' + (V.ele.open[1] ? '中路' : '塔血最少的一路') + '。</small>';
  }

  // ---- 小地圖 ----
  function mini(g, sx, sy, V) {
    var E = V.ele, u = find(V), now = performance.now(), t; if (!E) return;
    function dot(x, y, r, bg, fg, txt) { g.fillStyle = bg; g.strokeStyle = '#111'; g.lineWidth = 1.5; g.beginPath(); g.arc(x * sx, y * sy, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = fg; g.font = 'bold 12px "Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.fillText(txt, x * sx, y * sy + 4.5); }
    K.pits.forEach(function (p, i) {
      var on = E.pit === i && (E.ph === 'wait' || E.ph === 'pit'); g.globalAlpha = on ? 1 : 0.4; dot(p[0], p[1], 9, on && E.ph === 'pit' ? '#ffd21f' : '#6b5230', on && E.ph === 'pit' ? '#222' : '#ffe9b0', '象'); g.globalAlpha = 1;
      if (on && E.ph === 'wait') { g.font = 'bold 11px sans-serif'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(mmss(E.t), p[0] * sx, p[1] * sy + 20); g.fillStyle = '#ffe08a'; g.fillText(mmss(E.t), p[0] * sx, p[1] * sy + 20); }
    });
    if (E.ph === 'horn') dot(E.x, E.y, 9, now % 600 < 360 ? '#ffd21f' : '#fff3b0', '#222', '號');
    if (E.ph !== 'march') return;
    t = tower(V); if (t && t.hp > 0) {
      g.strokeStyle = '#ffd21f'; g.lineWidth = 3; g.beginPath(); g.arc(t.x * sx, t.y * sy, 9 + Math.sin(now / 180) * 2, 0, 7); g.stroke();
      if (E.at === 1) { g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.strokeStyle = '#000'; g.strokeText(sec(E.ch), t.x * sx, t.y * sy - 13); g.fillStyle = '#ffe08a'; g.fillText(sec(E.ch), t.x * sx, t.y * sy - 13); }
    }
    if (u) dot(u.x, u.y, 8, u.side ? '#c8352b' : '#2f62d0', '#fff', '象');
  }
  return { pick: pick, ghost: ghost, fig: fig, walk: walk, scene: scene, frame: frame, notes: function (V, note) { notes(V, note); mark(); }, bar: bar, mine: mine, menu: menu, mini: mini };
};
