
// 全部的兵合成一次繪製（instancing），兩百多人只多 1 次 draw call。武將、守將、象王、塔、主堡原本就有自己的血條，不重畫。
var HpBars = (function () {
  var MAX = 1024, mesh = null, pos, dat, col, U;
  var COL = [[0.33, 0.86, 0.36], [1, 0.27, 0.2], [0.98, 0.76, 0.25]];   // 我方、敵方、中立
  var TALL = { siege: 44 }, SKIP = { camplord: 1, ele: 1 };
  var api = { shown: 0, frame: frame };
  function make(scene) {
    var T = THREE, g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    function at(n, k) { var a = new T.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }
    pos = at('iPos', 3); dat = at('iDat', 2); col = at('iCol', 3);
    U = { res: { value: new T.Vector2(1, 1) }, pr: { value: 1 } };
    mesh = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: U, transparent: true, depthTest: false, depthWrite: false,
      // 寬度跟著遠近縮放，但最窄 22、最寬 60 個畫面像素，遠的看得到、近的不擋人
      vertexShader: 'attribute vec3 iPos; attribute vec2 iDat; attribute vec3 iCol; uniform vec2 res; uniform float pr; varying vec2 vP; varying vec2 vS; varying float vF; varying vec3 vC;' +
        'void main(){ vec4 c = projectionMatrix * viewMatrix * vec4(iPos, 1.0); float hw = clamp(iDat.y * projectionMatrix[1][1] / max(c.w, 1.0) * res.y * 0.5, 11.0 * pr, 30.0 * pr);' +
        'vS = vec2(hw, max(2.5 * pr, hw * 0.16)); vP = position.xy * vS; vF = iDat.x; vC = iCol; c.xy += vP / res * 2.0 * c.w; gl_Position = c; }',
      fragmentShader: 'uniform float pr; varying vec2 vP; varying vec2 vS; varying float vF; varying vec3 vC;' +
        'void main(){ vec2 b = vS - pr; if (abs(vP.x) > b.x || abs(vP.y) > b.y) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.85); return; }' +
        'float x = (vP.x + b.x) / (2.0 * b.x); gl_FragColor = x <= vF ? vec4(vC, 1.0) : vec4(0.12, 0.1, 0.1, 0.8); }'
    }));
    mesh.name = '兵血條'; mesh.frustumCulled = false; mesh.renderOrder = 8; scene.add(mesh);
  }
  function frame(scene, renderer, units, figs, me) {
    if (!mesh) make(scene);
    var n = 0, i, u, f, s, c;
    for (i = 0; i < units.length && n < MAX; i++) {
      u = units[i]; f = figs[u.id]; if (SKIP[u.kind] || !(u.hp > 0) || !f || !f.visible) continue;
      s = f.scale.x; c = COL[u.side > 1 ? 2 : u.side === me ? 0 : 1];
      pos.setXYZ(n, f.position.x, f.position.y + (u.hk ? 62 : TALL[u.kind] || 37) * s, f.position.z);
      dat.setXY(n, Math.max(0.04, Math.min(1, u.hp / u.maxhp)), 9 * s); col.setXYZ(n, c[0], c[1], c[2]); n++;
    }
    mesh.geometry.instanceCount = n; mesh.visible = n > 0; api.shown = n;
    pos.needsUpdate = dat.needsUpdate = col.needsUpdate = true;
    renderer.getDrawingBufferSize(U.res.value); U.pr.value = renderer.getPixelRatio();
  }
  return api;
})();
