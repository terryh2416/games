const Sequence=(()=>{
 const T=THREE,V=T.Vector3,P=Math.PI,cos=Math.cos,sin=Math.sin,H=Valley.height

 const ink={
 meng:[0xff9431,0xffd38a,0xffbe32,0xff5524,0x67ccff,0xffead0,0xff9a3c,0xff8a2e,0xffa843,0xff8030,0xffb040,0xff7420,0xffcc66,0xffeb87,0xff882a],
 gong:[0xffcb72,0x6fe6ff,0x78ffce,0xff7636,0x5fbcff,0xe49eff,0xff9a3c,0xff8a2e,0xffa843,0xff8030,0xffb040,0xff7420,0xffcc66,0x74ffac,0xffc664],
 jun:[0x54f0cd,0x9bdcff,0x4cb9ff,0xffcc54,0x7effd7,0xdebaff,0xff9a3c,0xff8a2e,0xffa843,0xff8030,0xffb040,0xff7420,0xffcc66,0x57ffc0,0xff5016]}
 let scene,feel,flags,over,slow=1
 const trace=[],live=[],next=[false,false]
 const at=(x,z,y=0)=>new V(x,H(x,z)+y,z)
 function reset(s,f){
  scene=s;feel=f;Forge.tune(Feel.FEEL);Forge.reset(s);Clash.reset(s)
  Brush.reset(s);Edge38.reset(s)
  live.length=trace.length=0;next.fill(false)
 }
 function step(st,acts,C){
  const before=st.heroes.map(h=>[h.atkN,h.hvN,h.x,h.y,h.musT,h.cd.q])
  C.step(st,acts)

  for(let j=live.length-1;j>=0;j--){
   const e=live[j],h=st.heroes[e.side]
   if(e.res)continue
   if(st.tick-1>=e.hitTk){e.res=true;e.age=Math.max(e.age,e.contact)}
   else if(h.dead||h.airT>0||h.stunT>0)live.splice(j,1)
  }
  st.heroes.forEach((h,side)=>{
   const [a,left,x,z,mt,q]=before[side],K=C.CFG.heroes[h.hk],gap=Math.round(C.CFG.musou.every*C.TPS)
   function add(id,kind,w,i=0,n=1,ov){   // w＝還有幾個 tick 判定（讀 core 的倒數，不另訂）
    const S=ov?ov.S:id<6?K.swings[id]:id<=12?K.heavy[Math.min(5,id-6)]:id===13?K.keep:K.musou
    const last=i===n-1, multi=n>1&&id!==14,light=id<6,shot=h.hk==='gong'&&id!==6&&id!==13
    let contact=Math.max(.01,w/C.TPS),dur=contact+(multi&&!last?.06:light?Math.min(.3,Math.max(.1,(h.acd+1)/C.TPS-contact)):id===14?.25:Math.max(.3,Math.min(.45,h.acd/C.TPS-contact)))
    let color=ov?.color??ink[h.hk][id]
    if(n>1&&kind!=='dv'&&kind!=='hv')color=new T.Color(color).offsetHSL((i%2?-.042:.038)*i,0,last?.16:0).getHex()
    const hv=kind==='hv'||kind==='dv',start=id===13
    const e={tk:st.tick-1,hitTk:st.tick-1+w,res:w<=0,start,hk:h.hk,name:ov?.name??S.name+(id===12?'・極':''),id,i,n,S,side,kind,last,light,shot,color,
     angle:light?h.face:hv?h.hvA:h.fxA,x:start?x:h.x,z:start?z:h.y,tx:h.x,tz:h.y,r:light?h.rad:S.r||S.len||S.dist,
     age:0,dur,contact,level:light||multi&&!last?'普通':id===12||id===14&&last?'必殺':'重擊',
     hits:[],spin:light&&h.sweep===7,done:false}
    if(kind==='dv'){
     e.form=S.art;e.enh=h.enh
     e.shot=h.hk==='gong'&&S.art!==5
    }
    // 對應 core.heroAttack 的半徑、角度加成，方天畫戟觸發時以整圈優先。
    if(light&&!e.spin){
     e.r=(S.r||S.len)*h.rad/K.atk.radius
     e.fan=Math.min(360,(S.fan||0)*h.fan/K.atk.fan)*P/180
    }
    if(id===13&&S.type==='back'){e.tx=x;e.tz=z;e.back=true}
    if(e.shot){   // 箭要在判定那一刻飛到主要目標：量按下時正前方最近的敵人有多遠（只給畫面）
     e.aim=e.r*.8;let best=1e9
     for(const t of [...st.units,...st.heroes])if(t.side!==side&&!t.dead&&t.hp>0){
      const dx=t.x-h.x,dz=t.y-h.y,dd=Math.hypot(dx,dz)
      if(dd<e.r+t.r&&dd<best&&dx*cos(e.angle)+dz*sin(e.angle)>dd*.7){best=dd;e.aim=dd}
     }
    }

    const lv=e.level;Combat38.clock(e,h,C);e.level=lv
    e.contact=contact
    e.stop=e.light?[.030,.033,.036,.040,.045,.050][e.id]:e.n>1&&!e.last&&e.id!==14?.03:e.level==='必殺'?.10:e.id===11||e.id===20?.09:.08
    e.total=S.acd??e.total
    e.dur=dur=Math.max(contact+.05,id===14?C.CFG.musou.every:id===13?e.total:multi&&!last?contact+.06:(h.acd+1)/C.TPS)
    if(e.shot)e.lead=Math.min(contact*.42,.118)
    if(hv&&!i)next[side]=true
    let rec=e.rec={kind,r:e.r,fan:e.fan,name:e.name,id,hk:h.hk,i,n,tk:e.tk,side,hit:0,color,contact,hitTk:e.hitTk,dur,total:e.total,geometry:0}
    trace.push(rec);if(trace.length>280)trace.shift()
    live.push(e)
   }
   if(h.atkN>a)add(Math.max(0,h.ltS-1),'atk',h.ltT)
   const heavy=(h.fxK==='h'||h.fxK==='d')&&h.fxT===11
   if(h.hvN>0&&(heavy||left>h.hvN)){   // 按下＝第 1 下；多段的下一下從上一下打中時開始
    if(h.hvK==='d'){
     const SD=K.derive[h.form],n=SD.hits||1
     add(15+SD.art,'dv',h.hvT,n-h.hvN,n,{S:SD,name:SD.name+(h.enh?'・強化':''),color:parseInt(C.CFG.deriveColor[h.hk][h.enh?6:SD.art].slice(1),16)})
    }else{const SH=K.heavy[h.form],n=SH.hits||1;add(h.enh?12:SH.art+6,'hv',h.hvT,n-h.hvN,n,{S:SH,name:SH.name+(h.enh?'・極':''),color:parseInt(C.CFG.formColor[h.enh?6:SH.art].slice(1),16)})}
   }
   if(h.cd.q>q)add(13,'sk',h.kpT||3)
   if(h.musT>0&&(h.musT>mt||h.musT%gap===0)){
    const n=Math.round(C.CFG.musou.dur*C.TPS/gap);add(14,'mu',h.muT||3,n-Math.ceil(h.musT/gap),n)
   }
  })
 }
 function hits(o,list,f){
  const e=live.find(v=>v.hitTk===o.tk&&v.side===o.s&&v.kind===o.c)
  if(e){e.hits.push(...list);return}
  list.forEach((v,i)=>{v._multi=i;v.attacker='h'+o.s;v.level=o.c==='atk'?'普通':'重擊';f.hit(v)})
 }
 function strike(e,figs){
  if(e.level==='普通'&&!e.hits[0]?.mine)e.stop=0   // 修 1：普通攻擊只有玩家親手打的才停；電腦操作的武將不停
  e.rec.at=e.age+e.offset;e.rec.stop=e.stop;e.done=true;e.rec.hit=e.hits.length
  if(!e.hits.length)return
  let closest=e.hits.slice().sort((a,b)=>Math.hypot(a.pos[0]-e.x,a.pos[2]-e.z)-Math.hypot(b.pos[0]-e.x,b.pos[2]-e.z))
  const snd=War38.action(e,feel,closest[0]);e.rec.impact=snd.skip||snd.sound
  closest.forEach((h,j)=>{
   const f=figs[h.target]
   if(f?.visible){const p=f.position;h.pos=[p.x,p.y+(f.userData.rig?.H?32:16),p.z]}
   h.sound38=j?{sound:snd.sound,pitch:null,skip:'共用'}:snd;h._multi=j;h.attacker='h'+e.side;h.level=e.level;h.data.col='#'+e.color.toString(16).padStart(6,'0')
   h.data.y=h.pos[1]+18+(e.i%3)*4
   f?.userData.rig&&(f.userData.tintColor=e.color)
   // 只在這次同步接觸時選定停頓與後仰，免得同幀的敵我互擊共用上一次設定。
   const table=Feel.FEEL.level,L=table[e.level],load=e.light?[.64,.78,.9,1.34,1.05,1.29][e.id]:e.n>1&&!e.last?.81:e.id===12?1.41:1.08
   const stop=e.stop
   if(e.light&&!j)e.lean=(e.id%2?1:-1)*(e.spin?1.2:e.S.shape==='line'?.35:.95)
   if(e.light){const c=cos(e.lean),s=sin(e.lean),[x,z]=h.dir;h.dir=[x*c-z*s,x*s+z*c]}   // 左揮、右揮把人帶往相反邊
   table[e.level]={...L,stop,lean:L.lean*load,push:L.push*load,flash:Math.min(.084,L.flash*load)}
   try{feel.hit(h)}finally{table[e.level]=L}
  })
 }

 let frameDelta=1/60
 function pose(f,s,dt=frameDelta){
  const u=f.userData,a=u.rig
  if(!a?.H)return
  a.swing04=null
  const e=feel.get().enabled&&(live.find(v=>v.side===s&&v.res&&!v.done)||live.findLast(v=>v.side===s&&v.age<v.dur))
  let b=0
  if(e){
   b=e.res?e.done?Math.min(e.dur,e.age+dt):e.contact:Math.min(e.contact*.97,e.age+dt)
   const t=e.contact,d=e.dur,v=b/t
   const w={phase:v<.53?'準備':v<1.28?'揮下':'收招',k:v<.53?v/.53:v<1.28?(v-.53)/.75:(b-t*1.28)/Math.max(.001,d-t*1.28),level:e.level,color:e.color}
   if(e.hk==='gong'){
    // 弓弦：預備段拉滿、命中前一瞬放開。踢擊、後撤步、蹬踏不拉弓。
    const kick=e.kind==='dv'?e.form===5:(e.id===6||e.id===13)
    if(!kick){
     const release=1-e.lead/t
     a.swing04={...w,phase:v<release?'準備':'揮下',k:v<release?Math.min(1,v/(release*.89)):Math.min(1,(v-release)/.12)}
    }
   }else a.swing04=w
  }
  // 被擊停時保留最後一格，已進入下一拍或接新招時仍可混入新姿勢。
  if(feel.frozen('h'+s)&&a.mo?.key===(e||'base'))return
  Motion.hero(u,e,b)
  if(e){e.poseTime=b;e.posed=true;e.rec.pose=b;if(!e.done&&b>=e.contact)e.rec.contactPose=b}
 }
 function frame(cam,dt,cmd,figs){
  frameDelta=dt;flags=feel.get();over=cmd
  for(let e of live){
   if(!e.drawn){e.drawn=true;War38.draw(e,feel)}
   if(!e.started&&(e.res||e.age+dt>=e.contact-(e.shot?e.lead:e.light?.09:.14))){e.started=true;const r=War38.action(e,feel);e.rec.launch=r.skip||r.sound}
   if(!e.res||e.done)e.age+=dt
   if(!e.res)e.age=Math.min(e.age,e.contact*.97)
   if(!e.done&&e.res)strike(e,figs)
  }
  for(let j=live.length-1;j>=0;j--)if(live[j].age>=live[j].dur+.025)live.splice(j,1)
  Clash.frame(cam,dt,cmd,flags,figs);Forge.frame(dt,cmd,flags,figs)
  Edge38.frame(cam,dt,flags,figs,live,cmd)
  Brush.frame(cam,cmd,flags,figs,live.filter(e=>e.hk!=="meng"&&!e.shot))
  for(const e of live)e.posed=false
 }
 function visual(key,p,h){
  const e=live.findLast(v=>v.start&&'h'+v.side===key)
  if(!e)return h
  const t=e.back?(e.res?(e.age-e.contact)/.15:0):e.res?1:e.age/e.contact
  if(t<1){const k=1-(1-t)*(1-t);p[0]=e.x+(h.x-e.x)*k;p[1]=e.z+(h.y-e.z)*k}
  return h
 }
 return {reset,visual,clear(){reset(scene,feel)},step,hits,pose,frame,trace,pop(i){let v=next[i];next[i]=false;return v}}
})()
