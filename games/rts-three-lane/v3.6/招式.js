const Sequence=(()=>{
 const T=THREE,V=T.Vector3,P=Math.PI,cos=Math.cos,sin=Math.sin,H=Valley.height
 const ink={
 meng:[0xff9431,0xffd38a,0xffbe32,0xff5524,0x67ccff,0xffead0,0xf88b17,0xffd346,0xc0faff,0xff5020,0xffba42,0xff7d15,0xff3926,0xffeb87,0xff882a],
 gong:[0xffcb72,0x6fe6ff,0x78ffce,0xff7636,0x5fbcff,0xe49eff,0xffa644,0x9aebff,0x81ffca,0x62cfff,0xffb254,0x88ceff,0xd197ff,0x74ffac,0xffc664],
 jun:[0x54f0cd,0x9bdcff,0x4cb9ff,0xffcc54,0x7effd7,0xdebaff,0xff5413,0x83eacf,0xb499ff,0x49c7ff,0xffde67,0xff670d,0xff3723,0x57ffc0,0xff5016]}
 let scene,feel,flags,over,slow=1
 const trace=[],live=[],next=[false,false]
 const at=(x,z,y=0)=>new V(x,H(x,z)+y,z)
 function reset(s,f){
  scene=s;feel=f;Forge.tune(Feel.FEEL);Forge.reset(s);Clash.reset(s)
  Brush.reset(s)
  live.length=trace.length=0;next.fill(false)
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
    if(n>1&&kind!=='dv')color=new T.Color(color).offsetHSL((i%2?-.042:.038)*i,0,last?.16:0).getHex()
    const hv=kind==='hv'||kind==='dv',start=hv&&S.shape==='dash'||id===13
    const e={tk:st.tick-1,hk:h.hk,name:ov?ov.name:S.name+(id===12?'・極':''),id,i,n,S,side,kind,last,light,shot,color,
     angle:light?h.face:hv?h.hvA:h.fxA,x:start?x:h.x,z:start?z:h.y,tx:h.x,tz:h.y,r:light?h.rad:S.r||S.len||S.dist,
     age:0,dur,contact,level:light||multi&&!last?'普通':id===12||id===14&&last?'必殺':'重擊',
     hits:[],spin:light&&h.sweep===7,done:false}
    if(kind==='dv'){
     e.form=h.form;e.enh=h.enh
     e.shot=h.hk==='gong'&&h.form!==5
    }
    // 對應 core.heroAttack 的半徑、角度加成，方天畫戟觸發時以整圈優先。
    if(light&&!e.spin){
     e.r=(S.r||S.len)*h.rad/K.atk.radius
     e.fan=Math.min(360,(S.fan||0)*h.fan/K.atk.fan)*P/180
    }
    if(id===13&&S.type==='back'){e.tx=x;e.tz=z}
    if(hv&&!i)next[side]=true
    let rec=e.rec={kind,r:e.r,fan:e.fan,name:e.name,id,hk:h.hk,i,n,tk:e.tk,side,hit:0,color,contact,geometry:0}
    trace.push(rec);if(trace.length>280)trace.shift()
    live.push(e)
   }
   if(h.atkN>a)add(Math.max(0,h.chain-1),'atk')
   const heavy=(h.fxK==='h'||h.fxK==='d')&&h.fxT===11
   if(heavy||left>h.hvN&&left>0&&h.hvT===(h.hvN?3:0)){
    if(h.hvK==='d'){
     const SD=K.derive[h.form],n=SD.hits||1
     add(15+h.form,'dv',n-h.hvN-1,n,{S:SD,name:SD.name+(h.enh?'・強化':''),color:parseInt(C.CFG.deriveColor[h.hk][h.enh?6:h.form].slice(1),16)})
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
  })
 }

 function pose(f,s){
  const u=f.userData,a=u.rig
  if(!a?.H)return
  a.swing04=null
  const e=live.findLast(v=>v.side===s&&v.age<v.dur)
  let b=0
  if(e){
   b=Math.min(e.dur,e.age+.015)
   const t=e.contact,d=e.dur,v=b/t
   const w={phase:v<.53?'準備':v<1.28?'揮下':'收招',k:v<.53?v/.53:v<1.28?(v-.53)/.75:(b-t*1.28)/(d-t*1.28),level:e.level,color:e.color}
   if(e.hk==='gong'){
    // 弓弦：預備段拉滿、命中前一瞬放開。踢擊、後撤步、蹬踏不拉弓。
    const kick=e.kind==='dv'?e.form===5:(e.id===6||e.id===13)
    if(!kick)a.swing04={...w,phase:v<.93?'準備':'揮下',k:v<.93?Math.min(1,v/.7):Math.min(1,(v-.93)/.12)}
   }else a.swing04=w
  }
  Motion.hero(u,e,b)
  if(e){e.poseTime=b;e.posed=true}
 }
 function frame(cam,dt,cmd,figs){
  flags=feel.get();over=cmd
  for(let e of live){
   if(!e.started){e.started=true;e.rec.launch=Timbre.play(e,feel)}
   e.age+=dt
   if(!e.done&&e.age>=e.contact)strike(e,figs)
  }
  for(let j=live.length-1;j>=0;j--)if(live[j].age>=live[j].dur+.025)live.splice(j,1)
  Clash.frame(cam,dt,cmd,flags,figs);Forge.frame(dt,cmd,flags,figs)
  Brush.frame(cam,cmd,flags,figs,live)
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
