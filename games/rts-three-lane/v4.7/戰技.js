// 只持有畫面事件。秒數自按下起算，連段的 dur 是該拍到下一拍的可用時間。
const Combat38=(()=>{
 const timing={
  stop:{light:[.03,.033,.04,.04,.035,.05],heavy:.09,series:.08,finish:.10},
  light:[.10,.10,.15,.10,.10,.15],擊退:[.15,.55],衝刺:[.15,.45],挑飛:[.20,.65],
  範圍:[.20,.60],震地:[.25,.80],連打收尾:[.15,.85],第五式:[.30,.95],
  Q:[.15,.35],interval:.15,tail:.05,keep:{meng:[.16,.48],gong:[.15,.43],jun:[.22,.62]},musou:.15
 }
 function clock(e,h,C){
  const t=timing,S=e.S
  let [first,total]=e.light?[t.light[e.id],h.acd>0?(h.acd+1)/C.TPS:S.gap]:
   e.kind==='dv'?t.Q:e.id===13?t.keep[e.hk]:e.id===14?[t.musou,C.CFG.musou.every]:
   e.id>=11?t.第五式:t[S.tag]
  let period=e.id===14?total:t.interval
  if(e.kind==='dv'&&e.n>1)total=first+period*(e.n-1)+t.tail
  if(e.shot)e.lead=Math.min(e.i?period*.42:first*.42,.118)
  const contact=e.i&&e.id!==14?period:first
  const dur=e.id===14?period:!e.last?contact:total-(e.i?first+(e.i-1)*period:0)
  // 規則首拍所在 tick 已扣一格。其後各拍以首拍的實際播放時間對齊。
  const stop=t.stop
  e.stop=e.light?stop.light[e.id]:!e.last?stop.series:e.id===12||e.id===14?stop.finish:stop.heavy
  Object.assign(e,{contact,dur:Math.max(contact,dur),total,offset:e.id===14?period*e.i:e.i?first+(e.i-1)*period:0})
  if(!e.light)e.level=e.id===12||e.id===14&&e.last?'必殺':'重擊'
 }
 // 先轉髖，再由肩帶到腕。出力的末段加速，接觸後保留一小段定勢。
 const profiles={
 gong:[[.55,.07,.84],[.51,-.11,.9],[.42,.16,1.1],[.66,-.12,1.23],[.48,.31,1.11],[.63,-.17,1.16],
 [.43,.32,1.24],[.66,-.2,1.2],[.52,.15,1.16],[.49,-.09,.81],[.36,.33,1.2],[.67,-.19,1.34],[.62,.24,1.51],[.32,.16,.96],[.51,-.16,1.26],
 [.62,-.14,1.07],[.5,.16,1.1],[.47,-.08,.86],[.36,.22,1.1],[.57,-.16,1.21],[.44,.26,1.16],[.53,-.24,1.28]],
 jun:[[.39,.17,.91],[.44,-.2,.95],[.47,.25,1.12],[.56,-.09,.92],[.41,.26,1],[.61,-.14,1.21],
 [.56,.28,1.24],[.51,-.23,1.12],[.69,.13,1.34],[.49,.32,1.33],[.43,-.19,1.14],[.64,.21,1.47],[.68,-.27,1.58],[.7,.15,.88],[.54,-.26,1.29],
 [.45,-.19,1.06],[.64,.12,1.11],[.46,.23,1.22],[.38,-.14,1],[.48,.22,1.2],[.54,-.23,1.26],[.59,.25,1.34]],
 meng:[[.46,.16,1],[.42,-.21,1],[.52,.29,1.2],[.57,-.15,1.28],[.39,.32,1],[.55,-.12,1.12],
 [.52,.34,1.22],[.61,-.28,1.5],[.47,-.17,1.05],[.63,.16,1.66],[.41,.2,.88],[.58,.43,1.41],[.65,-.38,1.62],[.46,.15,1.16],[.44,.36,1.34],
 [.51,-.22,1.23],[.4,.18,1.12],[.56,-.13,1.45],[.39,.24,.91],[.49,.35,1.25],[.45,-.28,1],[.57,.31,1.32]]}
 const sat=v=>Math.min(1,Math.max(0,v)),ease=v=>(v=sat(v),v*v*(3-2*v))
 const profile=e=>(profiles[e.hk]||profiles.meng)[e.kind==='dv'&&e.enh?21:e.id]
 function warp(c,e,b,last,hip=false){
  const [hold,turn,load]=profile(e),x=b/e.contact,s=hold-(hip?.14:0)
  if(x<s)return c.s*ease(x/s)
  if(x<1){let k=(x-s)/(1-s);return c.s+(c.c-c.s)*(hip?ease(k):k*k*(1.55-.55*k))}
  const v=sat((b-e.contact)/Math.max(.001,e.dur-e.contact)),p=Math.min(.56,(e.hits?.length?e.stop:0)/Math.max(.001,e.dur-e.contact))
  return c.c+(c.dur-c.c)*(last?1:.35)*ease((v-p)/(1-p))
 }
 function drive(a,e,b,w){
  if(!e||!e.hk)return
  const [hold,twist,load]=profile(e),x=b/e.contact
  const coil=ease(x/hold)*(1-ease((x-hold)/(1-hold))),unwind=ease((x-hold)/(1-hold))*(1-ease((b-e.contact)/(e.dur-e.contact||1)))
  const torque=twist*(e.i%2?-1:1)*w
  a.waist.rotateY(torque*(coil-.36*unwind))
  a.spine.rotateY(torque*(.47*coil-.24*unwind))
  a.torso.rotateZ(-w*load*(.09*coil+.044*unwind))
  a.waist.position.y-=load*coil*w*(e.light?.38:1.07)*(1-a.walk)
 }
 // 站定時鎖低腳踝，換支撐腳或離地即重取錨。位移技保留原步法。
 function plant(a,e,m,root,v){
  if(!e||a.walk>.08||e.S?.shape==='dash'||e.id===13){m.pin=null;return}
  let pin=m.pin
  const foot=i=>{v.setFromMatrixPosition(a.legs[i].foot.matrixWorld);return root.worldToLocal(v)}
  const l=foot(0).y,r=foot(1).y
  if(Math.min(l,r)>2.2){m.pin=null;return}
  if(!pin||pin.e!==e||(pin.i?r:l)>2.6){
   const i=l<r?0:1;m.pin={e,i,p:foot(i).clone()};return
  }
  foot(pin.i)
  const dx=pin.p.x-v.x,dz=pin.p.z-v.z
  if(dx*dx+dz*dz>36){m.pin=null;return}
  let k=1-ease((btime(e)-.72)/.28)
  a.waist.position.x+=dx*k;a.waist.position.z+=dz*k
 }
 const btime=e=>(e.age||0)/e.dur
 // 倒下的根節點由 feel 接管，局部關節從最後活著的姿勢混入屈膝、鬆手和垂頭。
 function fall(u,dt){
  const a=u.rig
  if(!a?.mo)return
  const state=u.fall38??={t:0,bones:a.mo.J.map(j=>j.quaternion.clone()),y:a.waist.position.y}
  const t=state.t+=dt,s=ease(t/.28),drop=ease((t-.08)/.38)
  for(let j=0;j<a.mo.J.length;j++)a.mo.J[j].quaternion.copy(state.bones[j])
  a.waist.position.y=state.y-3*s+2*drop
  a.spine.rotateZ(.22*s-.32*drop);a.head.rotateZ(.23*drop)
  for(let i=0;i<2;i++){
   const leg=a.legs[i],arm=a.arms[i]
   leg.hip.rotateZ((i?.58:.36)*s-.26*drop);leg.knee.rotateZ(-(i?.92:.67)*s+.52*drop)
   arm.arm.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(i?.44:-.51,0,.14)),drop)
   arm.elbow.rotateZ(-.32*s);arm.hand.rotateY((i?.59:-.51)*drop)
  }
 }
 // 先在世界座標放平兵器長軸，再回推握柄關節。隨跌倒逐漸放鬆。
 function settle(u){
  const s=u.fall38
  if(!s||s.t<.13)return
  const bow=u.rig.hk==='gong',hand=bow?u.off:u.wpn
  const w=hand.getWorldQuaternion(new THREE.Quaternion())
  const axis=new THREE.Vector3(bow?0:1,bow?1:0,0).applyQuaternion(w)
  const flat=axis.clone().setY(0)
  if(flat.lengthSq()<.0001)flat.set(0,0,1)
  flat.normalize()
  const rot=new THREE.Quaternion().setFromUnitVectors(axis,flat)
  const inv=hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert()
  hand.quaternion.slerp(inv.multiply(rot).multiply(w),ease((s.t-.13)/.42))
 }
 return {clock,timing,warp,drive,plant,fall,settle}
})()
