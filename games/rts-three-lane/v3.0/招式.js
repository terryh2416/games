const Sequence=(()=>{
 const T=THREE,V=T.Vector3,P=Math.PI,cos=Math.cos,sin=Math.sin,H=Valley.height
 const ink={
 meng:[0xff9431,0xffd38a,0xffbe32,0xff5524,0x67ccff,0xffead0,0xf88b17,0xffd346,0xc0faff,0xff5020,0xffba42,0xff7d15,0xff3926,0xffeb87,0xff882a],
 gong:[0xffcb72,0x6fe6ff,0x78ffce,0xff7636,0x5fbcff,0xe49eff,0xffa644,0x9aebff,0x81ffca,0x62cfff,0xffb254,0x88ceff,0xd197ff,0x74ffac,0xffc664],
 jun:[0x54f0cd,0x9bdcff,0x4cb9ff,0xffcc54,0x7effd7,0xdebaff,0xff5413,0x83eacf,0xb499ff,0x49c7ff,0xffde67,0xff670d,0xff3723,0x57ffc0,0xff5016]}
 let scene,feel,flags,over,slow=1
 const trace=[],live=[],arrows=[],batches=[],pool=[],next=[false,false]
 const at=(x,z,y=0)=>new V(x,H(x,z)+y,z)
 function reset(s,f){
  scene=s;feel=f;Forge.tune(Feel.FEEL);Forge.reset(s);Clash.reset(s)
  for(let o of pool)o.visible=false
  live.length=arrows.length=batches.length=trace.length=0;next.fill(false)
 }
 function step(st,acts,C){
  const before=st.heroes.map(h=>[h.atkN,h.hvN,h.x,h.y,h.musT,h.cd.q,h.cd.h])
  C.step(st,acts)
  st.heroes.forEach((h,side)=>{
   const [a,left,x,z,mt,q]=before[side],K=C.CFG.heroes[h.hk],gap=Math.round(C.CFG.musou.every*C.TPS)
   function add(id,kind,i=0,n=1,ov){
    const S=ov?ov.S:id<6?K.swings[id]:id<=12?K.heavy[Math.min(5,id-6)]:id===13?K.keep:K.musou
    const last=i===n-1, multi=n>1&&id!==14,light=id<6,shot=h.hk==='gong'&&id!==6&&id!==13
    let dur=multi?.144:light?Math.min(.42,Math.max(.155,(h.acd+1)*.05)):id===14?.39:.51
    let contact=multi?.085:light?dur*(shot?.55:.39):id===14?.14:.166
    let color=ov?ov.color:ink[h.hk][id]
    if(n>1)color=new T.Color(color).offsetHSL(kind==='dv'?0:(i%2?-.042:.038)*i,0,last?.16:0).getHex()
    const hv=kind==='hv'||kind==='dv',start=hv&&S.shape==='dash'||id===13
    const e={tk:st.tick-1,hk:h.hk,name:ov?ov.name:S.name+(id===12?'・極':''),id,i,n,S,side,kind,last,light,shot,color,
     angle:light?h.face:hv?h.hvA:h.fxA,x:start?x:h.x,z:start?z:h.y,tx:h.x,tz:h.y,r:light?h.rad:S.r||S.len||S.dist,
     age:0,dur,contact,level:light||multi&&!last?'普通':id===12||id===14&&last?'必殺':'重擊',
     hits:[],spin:light&&h.sweep===7,done:false}
    if(id===13&&S.type==='back'){e.tx=x;e.tz=z}
    if(hv&&!i)next[side]=true
    let rec=e.rec={name:e.name,id,hk:h.hk,i,n,tk:e.tk,side,hit:0,color,contact,geometry:0}
    trace.push(rec);if(trace.length>280)trace.shift()
    live.push(e)
   }
   if(h.atkN>a)add(Math.max(0,h.chain-1),'atk')
   const heavy=(h.fxK==='h'||h.fxK==='d')&&h.fxT===11
   if(heavy||left>h.hvN&&left>0&&h.hvT===(h.hvN?3:0)){
    if(h.hvK==='d'){
     const SD=K.derive[h.form],n=SD.hits||1
     add((h.form+1)%6+6,'dv',n-h.hvN-1,n,{S:SD,name:SD.name+(h.enh?'・強化':''),color:parseInt(C.CFG.deriveColor[h.hk][h.enh?6:h.form].slice(1),16)})
    }else{const n=K.heavy[h.form].hits||1;add(h.enh?12:h.form+6,'hv',n-h.hvN-1,n)}
   }
   if(h.cd.q>q)add(13,'sk')
   if(h.musT>0&&(h.musT>mt||h.musT%gap===0)){
    const n=Math.round(C.CFG.musou.dur*C.TPS/gap);add(14,'mu',n-Math.ceil(h.musT/gap),n)
   }
  })
 }
 function hits(o,list,f){
  const e=live.find(v=>v.tk===o.tk&&v.side===o.s&&v.kind===o.c)
  if(e){e.hits.push(...list);return}
  list.forEach((v,i)=>{v._multi=i;v.attacker='h'+o.s;v.level=o.c==='atk'?'普通':'重擊';f.hit(v)})
 }
 function strike(e,figs){
  e.done=true;e.rec.hit=e.hits.length
  if(!e.hits.length)return
  let closest=e.hits.slice().sort((a,b)=>Math.hypot(a.pos[0]-e.x,a.pos[2]-e.z)-Math.hypot(b.pos[0]-e.x,b.pos[2]-e.z))
  e.rec.impact=Timbre.play(e,feel,closest[0])
  closest.forEach((h,j)=>{
   const f=figs[h.target]
   if(f?.visible){const p=f.position;h.pos=[p.x,p.y+(f.userData.rig?.H?32:16),p.z]}
   h._multi=j;h.attacker='h'+e.side;h.level=e.level;h.data.col='#'+e.color.toString(16).padStart(6,'0')
   h.data.y=h.pos[1]+18+(e.i%3)*4
   f?.userData.rig&&(f.userData.tintColor=e.color)
   // 只在這次同步接觸時選定停頓與後仰，免得同幀的敵我互擊共用上一次設定。
   const table=Feel.FEEL.level,L=table[e.level],load=e.light?[.64,.78,.9,1.34,1.05,1.29][e.id]:e.n>1&&!e.last?.81:e.id===12?1.41:1.08
   const stop=e.light?[.012,.016,.019,.042,.024,.033][e.id]:!e.last?.022:e.level==='必殺'?.093:.065
   table[e.level]={...L,stop,lean:L.lean*load,push:L.push*load,flash:Math.min(.084,L.flash*load)}
   try{feel.hit(h)}finally{table[e.level]=L}
   if(!j&&flags.flash&&!over)impact(e,new V(...h.pos))
  })
 }
 // 所有光帶使用上一版的刀鋒截面。點和寬度都在世界座標取樣。
 function line(e,delay,life,color,fn,strength=1){
  if(!flags.flash||!flags.enabled||over||batches.length>146)return
  let o=pool.find(x=>!x.visible)
  if(!o){o=Forge.strip(42);scene.add(o);pool.push(o)}
  o.visible=true;o.material.uniforms.alpha.value=0
  batches.push({o,age:-delay,life,fn,color,strength});e.rec.geometry++
 }
 function local(e,x,y,z=0){
  const a=e.angle
  return at(e.x+x*cos(a)-z*sin(a),e.z+x*sin(a)+z*cos(a),y)
 }
 function arc(e,dir=1,tilt=0,r=98,sweep=2.65,t=.07,c=e.color,l=.28,off=0,y=26,spin=0){
  line(e,t,l,c,(u,q)=>{
   const a=e.angle+off+dir*((u-.5)*sweep+q*(spin||.65)-.12),v=(u-.5)*tilt*dir
   const d=new V(cos(a),v*.58,sin(a)),b=r*(.61+.32*Math.min(1,q*3)+.12*u)
   let p=at(e.x+d.x*b,e.z+d.z*b,Math.max(4,y+v*55+q*7))
   return [p,d.multiplyScalar((.28+u)*(e.light?24:38))]
  },1.16)
 }
 function ring(e,p,r,c=e.color,t=0,l=.34,y=2,lean=0){
  line(e,t,l,c,(u,q)=>{
   let a=P*2*u+q*1.84,d=new V(cos(a),0,sin(a)),v=p.clone().addScaledVector(d,r*(1-(1-q)**3))
   v.y=Math.max(v.y,H(v.x,v.z))+y+sin(a)*lean
   return [v,d.multiplyScalar(13+r*.079)]
  },.95)
 }
 function ray(e,a,b,c=e.color,t=.046,w=15,l=.22,curve=0){
  let d=b.clone().sub(a).normalize(),side=new V(-d.z,0,d.x).normalize()
  if(side.length()<.1)side.set(1,0,0)
  line(e,t,l,c,(u,q)=>{
   const k=q*.75+u*(1-q*.75),v=a.clone().lerp(b,k).addScaledVector(side,curve*sin(k*P))
   return [v,side.clone().multiplyScalar(w*(1.4-u)).add(new V(0,w*.42,0))]
  })
 }
 function impact(e,p){
  const strong=e.level!=='普通',fin=e.n>1&&e.last,up=e.S.launch
  let rays=fin?9:strong?6:3+e.id%2
  for(let j=0;j<rays;j++){
   let a=j*2*P/rays+e.id*1.81+e.i,d=(strong?51:29)*(.5+.45*Math.abs(sin(j*21+e.id))) 
   let v=p.clone().add(new V(cos(a)*d,up?d*1.75:sin(a*3.4)*d*.88,sin(a)*d))
   ray(e,p,v,j%3?e.color:0xffeed4,0,strong?10:6,strong?.146:.092)
  }
  if(strong)ring(e,p,fin?56:36,e.color,0,.175,1,up?21:5)
 }
 function arrow(e,a,b,t,d,arc,c,scale=1){
  if(arrows.length>85)return
  const s=Forge.fire(a,b,null,{wait:t,dur:d,heavy:!e.light,source:e.shot&&e.id<11?'h'+e.side:'',fan:true})
  Object.assign(s,{arc,color:c||e.color,scale});arrows.push(s);e.rec.geometry++
 }
 function rain(e,p,r,n,wave){
  for(let j=0;j<n;j++){
   let a=j*2.39996+wave,d=r*Math.sqrt(j/n),b=at(p.x+d*cos(a),p.z+d*sin(a),6)
   if(!j&&e.hits[0])b=at(e.hits[0].pos[0],e.hits[0].pos[2],22)
   let start=b.clone().add(new V(-64,173+32*sin(a),25))
   arrow(e,start,b,.009*j,.15,0,j%4?e.color:0xffd679,.98)
  }
 }
 function bolt(e,p,k,t){
  const points=Array.from({length:13},(_,j)=>p.clone().add(new V(j?sin(j*19+k*13)*15+k*j:0,j*15,j?sin(j*41+k)*12:0)))
  line(e,t,.197,k?e.color:0xffedff,(u,q)=>{
   let x=u*11.999,j=Math.floor(x)
   return [points[j].clone().lerp(points[j+1],x-j),new V(15*(1-q),3,12)]
  },1.82)
 }
 function spiral(e,p,r,high,c,t=0,off=0,life=.4){
  line(e,t,life,c,(u,q)=>{
   const a=off+q*7+u*10,d=new V(cos(a),0,sin(a)),v=p.clone().addScaledVector(d,r*(.23+u*.68))
   v.y+=high*u+q*15
   return [v,d.multiplyScalar(19+u*11).add(new V(0,19,0))]
  },1.14)
 }
 function fx(e){
  const {id:k,i,n,last,color:c,r,angle:a,contact:t}=e,dir=(k+i)%2?-1:1
  const p=local(e,0,0),tip=local(e,17,30),dest=at(e.tx,e.tz)
  const ground=(d,f=0)=>local(e,d,2,f)
  function rush(color){
   for(let j=-1;j<=1;j++)ray(e,local(e,0,17+12*j,j*13),dest.clone().add(new V(0,20+12*j,0)),j?color:0xfff8de,.012,23,.235,j*28)
   ring(e,dest,80,color,.128,.252)
  }
  if(e.spin)ring(e,p,r,c,0,.24,28,10)
  if(e.hk==='meng'){
   if(k<3||k===6){arc(e,dir,[-.91,.86,.06,0,0,0,-.21][k],r,k===6?3.46:k===2?2.96:2.16,t*.37)
    if(k===6||k===2)arc(e,dir,.04,r*.81,2.82,t*.54,0xffedc8,.21,.1,17)}
   if(k===3||k===7){let up=k===7
    arc(e,1,up?1.9:-1.65,r,.59,t*.32,c,.25,-.13,43)
    ray(e,local(e,up?36:17,up?4:94),local(e,r,up?103:2),0xffeea2,t*.51,21,.23)
    if(!up)ring(e,ground(r*.8),42,c,t)}
   if(k===4||k===11||k===12){let big=k!==4
    arc(e,-1,.32,r,5.59,.047,c,.36,.2,21,3.9)
    if(big){Forge.spin(e.x,e.z,a,r,flags);ring(e,p,r,c,.096,.35,7)
     if(k===12){spiral(e,p,r*.74,96,0xffcf67,.045);arc(e,1,-.1,r*.86,5.3,.13,0xffbd6f,.38,1,45,5.7)}}}
   if(k===5||k===8||k===13){
    if(k!==5)rush(c)
    let d=k===5?r:k===8?205:294
    ray(e,tip,local(e,d,30),c,.024,32,.24)
    for(let j of [-1,1])ray(e,local(e,4,19,j*19),local(e,d,31),0xffebc7,.046,7,.16,j*10)
    if(k===13)arc({...e,x:e.tx,z:e.tz},1,-.33,90,4,.125,c)}
   if(k===9){ray(e,local(e,8,120),ground(26),0xffdb91,.04,36)
    ring(e,p,r,c,.12,.37);ring(e,p,r*.64,0xffc959,.17,.39,3)
    for(let j=0;j<10;j++){let b=j*.628;ray(e,p,ground(cos(b)*r,sin(b)*r),j%2?c:0xffdeb0,.125+(j%3)*.018,16,.32,11)}}
   if(k===10||k===14){
    arc(e,dir,[-1,1.2,.07,-1.5,.2][i],r,k===14?5.46:2.24,.02,c,k===14?.34:.169,i*.12,33,k===14?3.7:1)
    if(k===14)arc(e,-dir,.61,r*.69,4.48,.083,0xffde88,.32,i*1.24,33,3.8)
    if(last){ring(e,p,r,c,t*.6,.34);spiral(e,p,r*.54,90,0xffdf86,t*.54)}}
  }else if(e.hk==='gong'){
   if(k===6||k===13){arc(e,-1,k===6?1.05:-.26,r,k===6?1.82:5.96,.067,c,.22,0,19)
    if(k===13){ring(e,p,r,c,.075);ray(e,p,ground(-220),c,.052,30,.27,15)}return}
   if(k>=11){
    const center=ground(k===14?0:220),count=k===12?26:k===14?9+i*2:16
    ring(e,center,r,c,.01,.39)
    if(k!==14)arrow(e,tip,local(e,64,210),0,.112,24,c,1.4)
    rain(e,center,r,count,i)
    if(k===12||k===14&&last){ring(e,center,r*.7,0xffd990,.096,.35,8,9);spiral(e,center,r*.57,97,c)}
    return
   }
   if(k===10)rush(c)
   const org=k===10?{...e,x:e.tx,z:e.tz}:e,d=k===10?200:r
   const m=[1,2,5,1,1,1,0,1,11,1,3][k],spread=[0,.09,.63,0,0,0,0,0,1.73,0,.32][k]
   const src=local(org,17,k===10?51:31,k===9?(i-1)*9:0)
   if(k===4||k===10)arc(e,-1,.2,61,4.9,0,c,.244,0,23,4)
   const heavy=[3,5,7].includes(k)||k===9&&last
   const b=e.hits[0]?.pos
   for(let j=0;j<m;j++){
    let f=j-(m-1)*.5,beta=f*spread/Math.max(1,m-1),v=local(org,d*cos(beta),k===4?22:27,d*sin(beta))
    const center=Math.abs(f)<1
    if(center&&b&&k!==5&&k!==7)v=at(b[0],b[2],30+f*8)
    let delay=t*(heavy?.45:.36)+Math.abs(f)*.004
    let flight=Math.max(.046,t-delay)*src.distanceTo(v)/Math.max(38,b?src.distanceTo(at(b[0],b[2],30)):d-17)
    arrow(e,src.clone(),v,delay,Math.min(.31,flight),k===3?22:k===7?0:4+Math.abs(f)*3,j%2&&m>2?0xffedc6:c,heavy?1.47:1)
    if(heavy||k===9)ray(e,src,v,c,delay,heavy?23:9,.22,(i-1)*7)
   }
   if(heavy)ring(e,src,k===7?46:28,c,.018,.16,0,21)
   if(k===5||k===7)for(let j of [-1,1])ray(e,src,local(org,d,27),0xfff5d7,.038,10,.225,j*27)
  }else{
   const center=ground(e.S.off||0)
   if(k<3){arc(e,-dir,[-.55,.74,-.07][k],r,1.79,.038,c,.26,0,28)
    for(let j=-k;j<=k;j++)ray(e,tip,local(e,r*.86,19+j*6,j*39),j?c:0xd8ffff,.032,11,.22,dir*19)}
   if(k===3){for(let j=0;j<4;j++){let z=j*P*.5
    ray(e,local(e,94,34+cos(z)*28,28*sin(z)),local(e,94,34-sin(z)*28,28*cos(z)),c,.025,12,.225)}
    ray(e,tip,local(e,r,32),0xffea96,.064,21)}
   if(k===4){spiral(e,ground(78),76,63,c,.025,0,.28);arc(e,1,.42,r,2,.06,c)}
   if(k===5||k===7){for(let j=-1;j<=1;j++)ray(e,tip,local(e,r,27+j*11,j*(k===5?44:10)),j?c:0xf7ffff,.03,27,.23,j*(k===5?19:52))
    if(k===7)arc(e,1,1.48,r,.34,.036,c,.31,-.19,39)}
   if(k===6){arc(e,1,.2,r,2.39,.083,c)
    for(let j=-4;j<=4;j++){let b=j*.28
     ray(e,tip,local(e,cos(b)*r,16+14*cos(j*7),sin(b)*r),j%2?0xffb033:c,.048+Math.abs(j)*.009,39,.3,24)}}
   if(k===8){ring(e,center,r,c,.03)
    for(let j=-1;j<=1;j++)bolt(e,center,j,.102+Math.abs(j)*.047)}
   if(k===9||k===13){ring(e,center,r,c,.058,.47)
    for(let j=0;j<3;j++)spiral(e,center,k===9?r*.86:60,k===9?160:117,j?c:0xffedaa,.036,j*2,.49)
    if(k===13)ring(e,p,r*.42,0xf4e7a5,.102,.54,12,11)}
   if(k===10){rush(c);for(let j of [-1,1])ray(e,tip,local(e,209,33,j*52),c,.08,28,.31,j*63)}
   if(k===11||k===12){
    for(let j=0;j<(k===12?5:3);j++)line(e,.009*j,.237,j%2?0xffd564:c,(u,q)=>{
     let x=u*.48+q*.68,ang=x*13+i*1.57+j*2.4,d=16+9*j
     return [local(e,x*r,38+sin(ang)*d,cos(ang)*d),new V(7,24+u*10,24*cos(ang))]
    },1.34)
    ray(e,tip,local(e,r,30),0xffbc43,.026,38,.18,dir*22)
    if(last)spiral(e,ground(r*.8),85,103,c,.054)
   }
   if(k===14){ring(e,p,r,c,.033,.37)
    for(let j=0;j<6;j++){let b=j*P/3+i*.72,d=83+i*31
     let f=ground(cos(b)*d,sin(b)*d)
     ray(e,f.clone().add(new V(-86,142,j*11)),f,j%2?c:0xffab36,.019*j,46,.315,18)
     spiral(e,f,34,last?116:58,c,.107+.011*j,b,.31)}
    if(last)spiral(e,p,166,180,0xffb43a,.036)}
  }
 }
 function pose(f,s){
  const u=f.userData,a=u.rig
  if(!a?.H)return
  a.swing04=null
  let e=live.findLast(v=>v.side===s&&v.age<v.dur)
  if(!e)return
  const {id:k,i,dur:d,contact:t,hk}=e,b=Math.min(d,e.age+.015),z=Math.min(1,b/d),h=sin(z*P),v=b/t
  const w={phase:v<.53?'準備':v<1.28?'揮下':'收招',k:v<.53?v/.53:v<1.28?(v-.53)/.75:(b-t*1.28)/(d-t*1.28),level:e.level,color:e.color}
  Army.pose(u,{swing:w});Forge.pose(u,w)
  if(e.light&&k<6){
   const AMP=[.75,.95,1.35,1.15,1,1.5][k],STEP=[4,8,16,12,2,26][k],fp=f.position
   a.torso.rotation.y*=AMP;a.arms[1].arm.rotation.z*=AMP
   if(u._sx!==undefined&&fp.x===u._px&&fp.z===u._pz){fp.x-=u._sx;fp.z-=u._sz}
   u._sx=cos(e.angle)*STEP*h;u._sz=sin(e.angle)*STEP*h;fp.x+=u._sx;fp.z+=u._sz;u._px=fp.x;u._pz=fp.z
  }

  if(hk==='gong'&&!e.shot)a.swing04=null
  const r=a.arms[1],sign=(i+k)%2?-1:1
  if(hk==='meng'){
   if(k===1||k===10&&i%2||k===14&&i%2){a.torso.rotation.y*=-1;r.hand.rotation.y*=-1}
   if([2,6,11,12].includes(k))r.hand.rotation.z*=.14
   if(k===3||k===7||k===9){a.torso.rotation.y*=.15;r.arm.rotation.z+=(k===7?-1:1)*cos(z*P)*h*1.82;r.hand.rotation.z+=h*(k===7?-.63:.75)}
   if([5,8,13].includes(k)){a.torso.rotation.y*=.13;r.hand.rotation.y*=.05;r.elbow.rotation.z*=1-h;a.torso.rotation.z-=h*.41}
   if([4,11,12,14].includes(k))a.waist.rotation.y+=sign*P*2*z
  }else if(hk==='gong'){
   if(k===6){a.legs[1].hip.rotation.z+=h*1.72;a.torso.rotation.z+=.38*h}
   if(k===4||k===10)a.waist.rotation.y+=P*2*z
   if(k>=11&&k!==13)a.torso.rotation.z+=.74*h
   if(k===3||k===7)a.torso.rotation.z+=.25*h
   if(k===13||k===10)a.waist.position.y+=h*(k===10?16:6)
  }else{
   a.torso.rotation.y*=sign;r.arm.rotation.z+=h*(k===8||k===13||k===14?1.46:.35)
   r.hand.rotation.z+=h*sin(z*P*2)*1.3
   if(k===4||k===9)a.waist.rotation.y+=P*2*z
  }
  if(e.light&&(hk==='gong'&&(k===2||k===3||k===5)||hk==='jun'&&k===2)){
   const mix=(o,p,to)=>{o[p]+=(to-o[p])*h},l=a.arms[0],[f0,f1]=a.legs
   if(hk==='gong'&&k===2){   // 散射：弓橫放、上身由左掃到右
    a.waist.position.y-=2*h;mix(a.torso.rotation,'y',-1.1*cos(z*P));mix(a.torso.rotation,'z',-.15)
    mix(l.arm.rotation,'z',1.55);mix(l.arm.rotation,'x',1.45);mix(l.elbow.rotation,'z',.05);mix(l.hand.rotation,'z',-1.5)
    mix(r.arm.rotation,'z',1.2);mix(r.arm.rotation,'x',1.1);mix(r.elbow.rotation,'z',1.8)
    mix(f0.hip.rotation,'z',.75);mix(f1.hip.rotation,'z',-.45)
   }else if(hk==='gong'&&k===3){   // 拉滿：後仰、弓舉高、拉弦手拉到肩後
    mix(a.torso.rotation,'y',-.35);mix(a.torso.rotation,'z',.6)
    mix(l.arm.rotation,'z',2.25);mix(l.elbow.rotation,'z',0);mix(l.hand.rotation,'z',-2.2)
    mix(r.arm.rotation,'z',-.5);mix(r.arm.rotation,'x',-.3);mix(r.elbow.rotation,'z',2.6)
    mix(f0.hip.rotation,'z',.55);mix(f1.hip.rotation,'z',-.75);mix(f0.knee.rotation,'z',-.1)
   }else if(hk==='gong'&&k===5){   // 穿雲：單膝跪地、弓朝天仰射
    a.waist.position.y-=7*h;mix(a.torso.rotation,'y',-.9);mix(a.torso.rotation,'z',.25)
    mix(l.arm.rotation,'z',3.0);mix(l.arm.rotation,'x',-.5);mix(l.elbow.rotation,'z',0);mix(l.hand.rotation,'z',-2.6)
    mix(r.arm.rotation,'z',2.2);mix(r.elbow.rotation,'z',1.4)
    mix(f0.hip.rotation,'z',1.5);mix(f0.knee.rotation,'z',-1.6);mix(f1.hip.rotation,'z',-.2);mix(f1.knee.rotation,'z',-2.3)
   }else if(hk==='jun'){   // 橫江：雙手平推、壓低身子由右往左大橫抹
    a.waist.position.y-=3*h;mix(a.torso.rotation,'y',-1.2*cos(z*P));mix(a.torso.rotation,'z',-.3)
    mix(r.arm.rotation,'z',1.45);mix(r.arm.rotation,'x',.9);mix(r.elbow.rotation,'z',.2)
    mix(l.arm.rotation,'z',1.45);mix(l.arm.rotation,'x',-.9);mix(l.elbow.rotation,'z',.2)
    mix(f0.hip.rotation,'z',.8);mix(f1.hip.rotation,'z',-.6);mix(f0.knee.rotation,'z',-.7)
   }
  }
  if(e.light&&(hk==='gong'&&k<2||hk==='jun'&&(k===1||k===3))){
   const mix=(o,p,to)=>{o[p]+=(to-o[p])*h},l=a.arms[0],[f0,f1]=a.legs
   const lunge=(front,back,bend)=>{mix(f0.hip.rotation,'z',front);mix(f1.hip.rotation,'z',back);mix(f0.knee.rotation,'z',bend);mix(f1.knee.rotation,'z',bend*.4)}
   if(hk==='gong'&&k===0){   // 點射：側身直立、持弓手平舉
    mix(a.torso.rotation,'y',-1.05);mix(a.torso.rotation,'z',0)
    mix(l.arm.rotation,'z',1.5);mix(l.elbow.rotation,'z',.05);mix(l.hand.rotation,'z',-1.55)
    mix(r.arm.rotation,'z',.9);mix(r.elbow.rotation,'z',2.1)
   }else if(hk==='gong'){   // 雙矢：蹲低後仰、弓舉過頭斜射
    a.waist.position.y-=5*h;mix(a.torso.rotation,'y',.55);mix(a.torso.rotation,'z',.45)
    mix(l.arm.rotation,'z',2.6);mix(l.elbow.rotation,'z',.1);mix(l.hand.rotation,'z',-1.9)
    mix(r.arm.rotation,'z',1.9);mix(r.arm.rotation,'x',-.7);mix(r.elbow.rotation,'z',1.2)
    lunge(1.15,-.7,-1.2)
   }else if(k===1){   // 羽扇右：手臂打直伸向右側，轉身大橫掃
    mix(a.torso.rotation,'y',1.25*cos(z*P));mix(a.torso.rotation,'z',0)
    mix(r.arm.rotation,'x',-1.4);mix(r.arm.rotation,'z',.9);mix(r.elbow.rotation,'z',.15);mix(r.hand.rotation,'z',.3)
    mix(l.arm.rotation,'z',-.2);mix(l.arm.rotation,'x',.5)
   }else{   // 點符：弓步前傾、手直指前方，另一手往後
    a.waist.position.y-=3*h;mix(a.torso.rotation,'y',0);mix(a.torso.rotation,'z',-.45)
    mix(r.arm.rotation,'x',0);mix(r.arm.rotation,'z',1.9);mix(r.elbow.rotation,'z',0);mix(r.hand.rotation,'z',-.3)
    mix(l.arm.rotation,'z',-.9);mix(l.elbow.rotation,'z',.2)
    lunge(1.0,-.8,-.9)
   }
  }
 }
 function frame(cam,dt,cmd,figs){
  flags=feel.get();over=cmd
  for(let e of live){
   if(!e.started){e.started=true;e.rec.launch=Timbre.play(e,feel);if(flags.enabled&&flags.flash&&!over)fx(e)}
   e.age+=dt
   if(!e.done&&e.age>=e.contact)strike(e,figs)
  }
  for(let j=live.length-1;j>=0;j--)if(live[j].age>=live[j].dur+.025)live.splice(j,1)
  for(let j=arrows.length-1;j>=0;j--)if(Forge.fly(arrows[j],dt,cam,flags,over,figs))arrows.splice(j,1)
  for(let j=batches.length-1;j>=0;j--){
   const b=batches[j],q=(b.age+=dt)/b.life
   if(q>=1||!flags.flash||over){b.o.visible=false;batches.splice(j,1);continue}
   if(q>=0)Forge.brush(b.o,b.color,b.strength*Math.min(1,(1-q)*1.55),q*9,u=>b.fn(u,q))
  }
  Clash.frame(cam,dt,cmd,flags,figs);Forge.frame(dt,cmd,flags,figs)
 }
 function visual(key,p,h){
  const e=live.findLast(v=>v.hits.some(hit=>hit.target===key)&&(h.airT||h.kbT||h.stunH))
  if(!e||e.age>=e.contact+.15)return h
  const a=e.hits.find(v=>v.target===key),u=Math.max(0,(e.age-e.contact)/.15)
  a.base??=[a.pos[0],a.pos[2]]
  p[0]=a.base[0]*(1-u)+p[0]*u;p[1]=a.base[1]*(1-u)+p[1]*u
  return {...h,kbT:u?h.kbT:0,airT:h.airT?Math.round(h.air0*(1-u)+h.airT*u):0,stunH:u?h.stunH:0}
 }
 return {reset,visual,clear(){reset(scene,feel)},step,hits,pose,frame,trace,pop(i){let v=next[i];next[i]=false;return v}}
})()
