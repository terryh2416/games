const Sequence=(()=>{
 const T=THREE,V=T.Vector3,P=Math.PI,cos=Math.cos,sin=Math.sin,H=Valley.height
 const ink={
 meng:[0xff9431,0xffd38a,0xffbe32,0xff5524,0x67ccff,0xffead0,0xf88b17,0xffd346,0xc0faff,0xff5020,0xffba42,0xff7d15,0xff3926,0xffeb87,0xff882a],
 gong:[0xffcb72,0x6fe6ff,0x78ffce,0xff7636,0x5fbcff,0xe49eff,0xffa644,0x9aebff,0x81ffca,0x62cfff,0xffb254,0x88ceff,0xd197ff,0x74ffac,0xffc664],
 jun:[0x54f0cd,0x9bdcff,0x4cb9ff,0xffcc54,0x7effd7,0xdebaff,0xff5413,0x83eacf,0xb499ff,0x49c7ff,0xffde67,0xff670d,0xff3723,0x57ffc0,0xff5016]}
 let tick=0,tps=20,scene,feel,flags,over,slow=1
 const casts={},trace=[],live=[],arrows=[],batches=[],pool=[],next=[false,false]
 const at=(x,z,y=0)=>new V(x,H(x,z)+y,z)
 function reset(s,f){
  Six.reset();scene=s;feel=f;Forge.reset(s);Clash.reset(s)
  for(let o of pool)o.visible=false
  live.length=arrows.length=batches.length=trace.length=0;next.fill(false);for(const k in casts)delete casts[k]
 }
 // 大地圖轉接：只比對 C.step 前後的狀態，不改局面。六招另依武將、欄位與收尾式辨認
 const SK={meng:{q:11,w:14,e:8,r:9},gong:{q:2,w:0,e:13,r:14},jun:{q:14,w:9,e:13,r:11}}
 function add(st,C,h,side,id,kind,i,n,key,b,j){
  const K=C.CFG.heroes[h.hk],light=kind==='atk',sk=kind==='sk',S=light?K.swings[id]:sk?K.sk[key]:K.heavy[Math.min(5,id-6)]
  const last=i===n-1,multi=n>1&&id!==14,shot=h.hk==='gong'&&id!==6&&id!==13
  let dur=multi?.144:light?Math.min(.42,Math.max(.155,(h.acd+1)/C.TPS)):id===14?.39:.51
  let contact=multi?.085:light?dur*(shot?.55:.39):id===14?.14:.166
  let color=ink[h.hk][id];if(n>1)color=new T.Color(color).offsetHSL((i%2?-.042:.038)*i,0,last?.16:0).getHex()
  const dash=S.shape==='dash'||S.type==='dash'||S.type==='back',mid=h.hk==='meng'&&(S.shape==='circle'||S.type==='aoe')
  const wall=!!S.wallT,wx=wall?S.len*i/n:0
  const e={tk:st.tick-1,wall,hk:h.hk,name:S.name+(id===12?'・極':''),id,i,n,S,side,kind,key,last,light,shot,color,
   angle:light?h.face:sk?(j?j.a:h.fxA):h.hvA,x:j?j.ox+cos(j.a)*wx:mid?h.fxX:dash?b.x:h.x,z:j?j.oy+sin(j.a)*wx:mid?h.fxY:dash?b.y:h.y,tx:h.x,tz:h.y,
   r:light?h.rad:wall?S.len/n:S.r||S.stunR||S.pushR||S.len||S.dist,off:S.off||0,fan:light?h.fan:S.shape==='fan'||S.type==='fan'?S.fan:0,
   reach:sk?(S.dist||0)+(S.r||0):(S.dist||0)+40,endR:sk?80:40,age:0,dur,contact,
   level:light||multi&&!last?'普通':id===12||key==='r'&&last?'必殺':'重擊',hits:[],spin:false,done:false}
  Six.prepare(e,h,b)
  if(kind==='hv'&&!i)next[side]=true
  const rec=e.rec={name:e.name,id,key,kind,hk:h.hk,i,n,tk:e.tk,side,hit:0,color:e.color,contact:e.contact,geometry:0}
  trace.push(rec);if(trace.length>280)trace.shift()
  live.push(e);if(wall||S.burnN)casts[side+key]=e
 }
 function step(st,acts,C,on=true){
  tick=st.tick+1;tps=C.TPS
  if(!on){C.step(st,acts);return}
  const before=st.heroes.map(h=>({boost:h.bSpdT,ct:h.chainT,hv:h.hvN,x:h.x,y:h.y,cd:{...h.cd}})),jobs=new Map((st.jobs||[]).map(j=>[j,j.i]))
  C.step(st,acts)
  st.heroes.forEach((h,side)=>{
   if(h.dead)return
   const b=before[side],K=C.CFG.heroes[h.hk],n=(K.heavy[h.form]||{}).hits||1,hid=h.enh?12:h.form+6
   if(h.chainT!==b.ct&&st.tick-h.chainT<=1){
    if(h.chain>0)add(st,C,h,side,Math.min(5,h.chain-1),'atk',0,1,'',b)
    else if(h.fxK==='h'&&h.fxT>=10)add(st,C,h,side,hid,'hv',0,n,'h',b)
   }else if(b.hv>0&&h.hvN<b.hv)add(st,C,h,side,hid,'hv',n-h.hvN-1,n,'h',b)
   for(const k of ['q','w','e','r']){const S=K.sk[k],id=SK[h.hk][k]
    if(h.cd[k]>(b.cd[k]||0)&&id!==undefined&&!(S.hits||S.waves||S.burnN||S.wallT))add(st,C,h,side,id,'sk',0,1,k,b)}
  })
  for(const j of new Set([...jobs.keys(),...(st.jobs||[])])){
   if(j.i===(jobs.get(j)||0))continue
   if(C.CFG.heroes[j.hk].sk[j.k].wallT){   // 同一面牆，後續接觸各自掛回該次施放
    if(!jobs.has(j))add(st,C,st.heroes[j.s],j.s,SK[j.hk][j.k],'sk',0,1,j.k,before[j.s],j)
    continue
   }
   const S=C.CFG.heroes[j.hk].sk[j.k],h=st.heroes[j.s],many=!!(S.hits||S.waves)
   if(many||!jobs.has(j))add(st,C,h,j.s,SK[j.hk][j.k],'sk',many?j.i-1:0,many?j.n:1,j.k,before[j.s],j)
  }
 }
 function hits(o,list){
  const e=live.findLast(v=>!v.done&&v.side===o.s&&v.kind===o.c&&(o.c!=='sk'||v.key===o.k)&&(v.wall||Math.abs(v.tk-o.tk)<=1))
  if(e){Six.contact(e,list);e.hits.push(...list);return true}
  // 火牆、燒地的後續傷害：招式已經演過接觸點，另外補一次撞擊（有特效、有聲音，不重演出招）
  const c=o.c==='sk'&&casts[o.s+o.k];if(!c||!list.length)return false
  Six.contact(c,list)
  live.push({...c,hits:[...list],age:0,contact:.01,dur:.12,level:'普通',late:true,started:true,done:false});return true
 }
 function strike(e,figs){
  e.done=true;e.rec.hit+=e.hits.length
  if(!e.hits.length)return
  let closest=e.hits.slice().sort((a,b)=>Math.hypot(a.pos[0]-e.x,a.pos[2]-e.z)-Math.hypot(b.pos[0]-e.x,b.pos[2]-e.z))
  e.rec.impact=Timbre.play(e,feel,closest[0])
  closest.forEach((h,j)=>{
   const f=figs[h.target]
   if(f?.visible){const p=f.position;h.pos=[p.x,p.y+(f.userData.rig?.H?32:16),p.z]}
   h._multi=j;h.attacker='h'+e.side;h.level=e.level;h.data.col='#'+e.color.toString(16).padStart(6,'0')
   h.data.h=(h.data.h||34)+(e.i%3)*4
   f?.userData.rig&&(f.userData.tintColor=e.color)
   // 只在這次同步接觸時選定停頓與後仰，免得同幀的敵我互擊共用上一次設定。
   const table=Feel.FEEL.level,L=table[e.level],load=e.light?[.64,.78,.9,1.34,1.05,1.29][e.id]:e.n>1&&!e.last?.81:e.id===12?1.41:1.08
   const stop=e.light?[.012,.016,.019,.042,.024,.033][e.id]:!e.last?.022:e.level==='必殺'?.093:.065
   table[e.level]={...L,stop,lean:L.lean*load,push:L.push*load,flash:Math.min(.084,L.flash*load)}
   try{feel.hit(h)}finally{table[e.level]=L}
   if(!j&&flags.flash&&!over&&!e.move)impact(e,new V(...h.pos))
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
  // 刀光外緣和掃過的角度都不超過實際範圍 1.1 倍
  const W=Math.min(e.light?24:38,r*.22),lim=e.fan&&e.fan<300?e.fan*P/180*1.1:0
  r=(1.1*r-1.28*W)/1.05;if(lim){sweep=Math.min(sweep,Math.max(.3,lim-.35));spin=.35;off=0}
  line(e,t,l,c,(u,q)=>{
   const a=e.angle+off+dir*((u-.5)*sweep+q*(spin||.65)-(lim?.175:.12)),v=(u-.5)*tilt*dir
   const d=new V(cos(a),v*.58,sin(a)),b=r*(.61+.32*Math.min(1,q*3)+.12*u)
   let p=at(e.x+d.x*b,e.z+d.z*b,Math.max(4,y+v*55+q*7))
   return [p,d.multiplyScalar((.28+u)*W)]
  },1.16)
 }
 function ring(e,p,r,c=e.color,t=0,l=.34,y=2,lean=0){
  line(e,t,l,c,(u,q)=>{
   let a=P*2*u+q*1.84,d=new V(cos(a),0,sin(a)),v=p.clone().addScaledVector(d,r*(1-(1-q)**3))
   v.y=Math.max(v.y,H(v.x,v.z))+y+sin(a)*lean
   return [v,d.multiplyScalar(r<60?13+r*.079:Math.min(13+r*.079,r*.1))]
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
  Object.assign(s,{arc,color:e.gold?0xffc12d:c||e.color,scale:e.gold?scale*1.65:scale,gold:e.gold});arrows.push(s);e.rec.geometry++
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
  if(e.move){Six.start(scene,e);return}
  const {id:k,i,n,last,color:c,r,angle:a,contact:t}=e,dir=(k+i)%2?-1:1
  const p=local(e,0,0),tip=local(e,17,30),dest=at(e.tx,e.tz)
  const ground=(d,f=0)=>local(e,d,2,f)
  function rush(color){
   for(let j=-1;j<=1;j++)ray(e,local(e,0,17+12*j,j*13),dest.clone().add(new V(0,20+12*j,0)),j?color:0xfff8de,.012,23,.235,j*28)
   ring(e,dest,e.endR,color,.128,.252)
  }
  if(e.spin)ring(e,p,r,c,0,.24,28,10)
  if(e.hk==='meng'){
   if(k<3||k===6){arc(e,dir,[-.91,.86,.06,0,0,0,-.21][k],r,k===6?3.46:k===2?2.96:2.16,t*.37)
    if(k===6||k===2)arc(e,dir,.04,r*.81,2.82,t*.54,0xffedc8,.21,.1,17)}
   if(k===3||k===7){let up=k===7
    arc(e,1,up?1.9:-1.65,r,.59,t*.32,c,.25,-.13,43)
    ray(e,local(e,up?36:17,up?4:94),local(e,r,up?103:2),0xffeea2,t*.51,21,.23)
    if(!up)ring(e,ground(r*.8),r*.27,c,t)}
   if(k===4||k===11||k===12){let big=k!==4
    arc(e,-1,.32,r,5.59,.047,c,.36,.2,21,3.9)
    if(big){Forge.spin(e.x,e.z,a,r,flags);ring(e,p,r,c,.096,.35,7)
     if(k===12){spiral(e,p,r*.74,96,0xffcf67,.045);arc(e,1,-.1,r*.86,5.3,.13,0xffbd6f,.38,1,45,5.7)}}}
   if(k===5||k===8||k===13){
    if(k!==5)rush(c)
    let d=k===5?r:e.reach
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
    if(k===13){ring(e,p,r,c,.075);ray(e,p,ground(-(e.S.dist||220)),c,.052,30,.27,15)}return}
   if(k>=11){
    const center=ground(e.off),count=k===12?26:k===14?9+i*2:16
    ring(e,center,r,c,.01,.39)
    if(k!==14)arrow(e,tip,local(e,64,210),0,.112,24,c,1.4)
    rain(e,center,r,count,i)
    if(k===12||k===14&&last){ring(e,center,r*.7,0xffd990,.096,.35,8,9);spiral(e,center,r*.57,97,c)}
    return
   }
   if(k===10)rush(c)
   const org=k===10?{...e,x:e.tx,z:e.tz}:e,d=k===10?e.S.len||200:r
   const m=[1,2,5,1,1,1,0,1,11,1,3][k],spread=[0,.09,e.fan?e.fan*P/180:.63,0,0,0,0,0,(e.fan||70)*P/180,0,.32][k]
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
   const center=ground(e.off)
   if(k<3){arc(e,-dir,[-.55,.74,-.07][k],r,1.79,.038,c,.26,0,28)
    for(let j=-k;j<=k;j++)ray(e,tip,local(e,r*.86,19+j*6,j*39),j?c:0xd8ffff,.032,11,.22,dir*19)}
   if(k===3){for(let j=0;j<4;j++){let z=j*P*.5
    ray(e,local(e,94,34+cos(z)*28,28*sin(z)),local(e,94,34-sin(z)*28,28*cos(z)),c,.025,12,.225)}
    ray(e,tip,local(e,r,32),0xffea96,.064,21)}
   if(k===4){spiral(e,ground(r*.5),r*.42,63,c,.025,0,.28);arc(e,1,.42,r,2,.06,c)}
   if(k===5||k===7){for(let j=-1;j<=1;j++)ray(e,tip,local(e,r,27+j*11,j*(k===5?r*.3:10)),j?c:0xf7ffff,.03,27,.23,j*(k===5?19:52))
    if(k===7)arc(e,1,1.48,r,.34,.036,c,.31,-.19,39)}
   if(k===6){arc(e,1,.2,r,2.39,.083,c)
    for(let j=-4;j<=4;j++){let b=j*(e.fan||100)*P/180/8
     ray(e,tip,local(e,cos(b)*r,16+14*cos(j*7),sin(b)*r),j%2?0xffb033:c,.048+Math.abs(j)*.009,39,.3,24)}}
   if(k===8){ring(e,center,r,c,.03)
    for(let j=-1;j<=1;j++)bolt(e,center,j,.102+Math.abs(j)*.047)}
   if(k===9||k===13){ring(e,center,r,c,.058,.47)
    for(let j=0;j<3;j++)spiral(e,center,k===9?r*.86:60,k===9?160:117,j?c:0xffedaa,.036,j*2,.49)
    if(k===13)ring(e,p,r*.42,0xf4e7a5,.102,.54,12,11)}
   if(k===10){rush(c);for(let j of [-1,1])ray(e,tip,local(e,e.reach,33,j*35),c,.08,28,.31,j*35)}
   if(k===11||k===12){
    for(let j=0;j<(k===12?5:3);j++)line(e,.009*j,.237,j%2?0xffd564:c,(u,q)=>{
     let x=u*.4+q*.62,ang=x*13+i*1.57+j*2.4,d=16+9*j
     return [local(e,x*r,38+sin(ang)*d,cos(ang)*d),new V(7,24+u*10,24*cos(ang))]
    },1.34)
    ray(e,tip,local(e,r,30),0xffbc43,.026,38,.18,dir*22)
    if(last)spiral(e,ground(r*.8),e.wall?55:85,103,c,.054)
   }
   if(k===14){ring(e,center,r,c,.033,.37)
    for(let j=0;j<6;j++){let b=j*P/3+i*.72,d=r*.6
     let f=ground(e.off+cos(b)*d,sin(b)*d)
     ray(e,f.clone().add(new V(-86,142,j*11)),f,j%2?c:0xffab36,.019*j,46,.315,18)
     spiral(e,f,34,last?116:58,c,.107+.011*j,b,.31)}
    if(last)spiral(e,center,r*.85,180,0xffb43a,.036)}
  }
 }
 function pose(f,s){
  const u=f.userData,a=u.rig
  if(!a?.H)return
  a.swing04=null
  if(a.flipActive){a.waist.rotation.z=0;a.flipActive=false}
  let e=live.findLast(v=>v.side===s&&v.age>=0&&v.age<v.dur&&!v.late)
  if(!e)return
  const {id:k,i,dur:d,contact:t,hk}=e,b=Math.min(d,e.age+.015),z=Math.min(1,b/d),h=sin(z*P),v=b/t
  const w={phase:v<.53?'準備':v<1.28?'揮下':'收招',k:v<.53?v/.53:v<1.28?(v-.53)/.75:(b-t*1.28)/(d-t*1.28),level:e.level,color:e.color}
  if(e.move)Six.pose(e,a,b,w)
  Army.pose(u,{swing:w});Forge.pose(u,w)
  if(e.move==='gongh'){a.flipActive=true;return}
  if(e.move==='gonge'){a.torso.rotation.z+=.33*h;a.swing04=null;return}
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
   if(k===4)a.waist.rotation.y+=P*2*z
   if(k>=11&&k!==13)a.torso.rotation.z+=.74*h
   if(k===3||k===7)a.torso.rotation.z+=.25*h
   if(k===13)a.waist.position.y+=h*6
  }else{
   a.torso.rotation.y*=sign;r.arm.rotation.z+=h*(k===8||k===13||k===14?1.46:.35)
   r.hand.rotation.z+=h*sin(z*P*2)*1.3
   if(k===4||k===9)a.waist.rotation.y+=P*2*z
  }
 }
 function frame(cam,dt,cmd,figs,sees){
  flags=feel.get();over=cmd
  for(let e of live){
   if(e.age<0){e.age+=dt;if(e.age<1e-6){if(e.age>-1e-6)e.age=0;continue}e.age=0}
   if(!e.started){e.started=true;const F=figs["h"+e.side];const ground=e.move==='gonge'&&sees?.(e.x,e.z)   // 人跳進迷霧，減速圈留在看得到的地上，照樣要畫
    if(!F||!F.visible&&!ground||F.position.distanceTo(cam.position)>1500&&!cmd&&!ground)e.mute=true;if(!e.mute)e.rec.launch=Timbre.play(e,feel);if(flags.enabled&&flags.flash&&(!over||e.move)&&!e.mute)fx(e)}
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
  Six.frame(dt,cam,figs,flags.flash&&flags.enabled,tick,tps)   // 俯瞰（陣亡時）也畫，減速圈和燒地才看得到
  Clash.frame(cam,dt,cmd,flags,figs);Forge.frame(dt,cmd,flags,figs)
 }
 // 命中畫面到之前，被打的武將先停在原地，再補上位移（只改畫面座標）
 function visual(key,p){
  const dash=live.findLast(v=>(v.move==='gonge'||v.move==='gongh')&&key==='h'+v.side)
  if(dash)Six.travel(dash,p)
  const e=live.findLast(v=>v.age<v.contact+.15&&v.hits.some(t=>t.target===key));if(!e)return
  const d=e.hits.find(v=>v.target===key).data,u=Math.max(0,(e.age-e.contact)/.15)
  p[0]=d.x*(1-u)+p[0]*u;p[1]=d.y*(1-u)+p[1]*u
 }
 return {reset,visual,clear(){reset(scene,feel)},step,hits,pose,frame,trace,pop(i){let v=next[i];next[i]=false;return v}}
})()
