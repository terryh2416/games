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
  const s=Forge.fire(a,b,null,{wait:t,dur:d,heavy:!e.light,source:e.shot&&(e.id<11||e.kind==='dv'&&e.form<4)?'h'+e.side:'',fan:true})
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
 // 光帶沿各招路徑展開，在接觸點畫完，再從起點收筆。座標為前、高、側。
 function flourish(e){
  const {hk,r,i,color:c,contact:t,S}=e,Q=e.kind==='dv',k=Q?e.form:e.id
  const fan=Q?S.fan*P/180:e.fan,life=e.n>1?.17:Q?.245:.275
  const L=(x,y,z=0)=>local(e,x,y,z),polar=(d,a,y)=>L(d*cos(a),y,d*sin(a))
  const src=L(14,35),p=L(S.off||0,2),twin=[-1,1]
  const silk=new T.Color(c).lerp(new T.Color(0xfff1ff),Q?.36:.59).getHex()
  // 取樣的寬向量隨兵器面轉動，弧形用徑向，直線預設側向。
  function stroke(fn,w=21,delay=.27,col=c,tilt=.55){
   const draw=t*(1-delay),span=Math.max(life,draw+.135)
   line(e,t*delay,span,col,(u,q)=>{
    const head=Math.min(1,(q*span+.012)/draw),tail=Math.max(0,(q*span-draw-.035)/(span-draw-.035))
    const v=tail+(head-tail)*u,[pt,a=0]=fn(v)
    return [pt,new V(cos(a+e.angle),tilt,sin(a+e.angle)).multiplyScalar(w*(.58+.57*u))]
   },1.19)
  }
  function slash(rad,sweep,y,dy,dir,w=28,delay=.26,off=0,col=c){
   stroke(v=>{
    let a=off+dir*(v-.5)*sweep
    return [polar(rad*(.87+.13*sin(P*v)),a,y+dy*(v-.5)),a]
   },w,delay,col,.35)
  }
  function thread(a,b,w=18,delay=.27,bow=0,z=0,col=c){
   stroke(v=>[a.clone().lerp(b,v).add(new V(-sin(e.angle)*z,bow,cos(e.angle)*z).multiplyScalar(sin(P*v))),P/2],w,delay,col)
  }
  function shoot(a,b,lift,delay=.39,scale=1){
   arrow(e,a.clone(),b,t*delay,t*(1-delay),lift,c,scale)
  }
  // 扇緣留細線，指示散射最外側與加成後的角度。
  function rim(){
   slash(r,fan,13,0,1,10,.44,0,silk)
  }
  if(e.spin){
   slash(r,2*P,29,16,1,34);ring(e,p,r,c,0,life,4);return
  }
  if(!Q){
   if(hk==='meng'){
    switch(k){
     case 0: // 右上至左下
      slash(r,fan,37,-58,-1);break
     case 1: // 左下挑回，鉤尾
      slash(r,fan,32,50,1,24)
      slash(r*.8,fan*.62,30,37,1,11,.44,fan*.16,silk);break
     case 2:
      slash(r,fan,32,0,-1,36);slash(.73*r,fan,24,0,-1,14,.41,0,silk);break
     case 3:
      stroke(v=>[L(21+(r-21)*sin(v*P/2),5+101*cos(v*P/2)),0],34,.22,c,1)
      for(let j of twin)thread(L(r*.71,4),polar(r,fan*j/2,6),14,.66)
      rim();break
     case 4:
      slash(r,2*P,34,-34,1,30);ring(e,p,r,c,.04,.24,6);break
     case 5:
      thread(src,L(r,29),32)
      for(let j of twin)thread(L(.55*r,28,S.w*j/2),L(r,29),12,.55,0,0,silk)
    }
   }else if(hk==='gong'){
    const shot=(a,h,bow,delay=.39,w=13,scale=1)=>{
     const b=polar(r,a,25),from=L(14,h)
     shoot(from,b,bow,delay,scale);thread(from,b,w,delay,bow)
    }
    switch(k){
     case 0:shot(0,36,1);rim();break
     case 1:for(let j of twin)shot(j*fan/2,43,12+j*8,.37+j*.07,16);break
     case 2:
      for(let j=-4;j<=4;j++)shot(j*fan/8,33,5+Math.abs(j)*2,.34+j*.039,12)
      rim();break
     case 3:
      shot(0,52,35,.53,31,1.65)
      for(let j of twin)thread(L(16,52),polar(r,j*fan/2,24),11,.54,31,0,silk)
      break
     case 4:
      for(let j=0;j<8;j++)shot(j*P/4,40,9,.12+j*.073,12)
      slash(r,2*P,22,12,1,20);break
     case 5:
      shot(0,26,0,.43,26,1.46)
      for(let j of twin)stroke(v=>[L(v*r,25+13*sin(v*4*P)*j,cos(v*4*P)*j*S.w*.42),P/2],12,.45,silk)
    }
   }else{
    switch(k){
     case 0:
      slash(r,fan,31,-27,-1,24)
      for(let j=0;j<4;j++)thread(src,polar(r,(j/3-.5)*fan,19),16,.22+j*.09,19,14)
      break
     case 1:
      for(let j=0;j<3;j++)slash(r*(1-j*.22),fan,35,45,1,27-j*6,.18+j*.14)
      break
     case 2:
      slash(r,fan,24,0,-1,34)
      stroke(v=>{let a=(.5-v)*fan;return [polar(r*.86,a,26+13*sin(v*P*6)),a]},20,.38,silk)
      break
     case 3:
      thread(src,L(r,30),20);rim()
      for(let j of twin){
       thread(L(.39*r,31),L(.61*r,31,j*.235*r),14,.33)
       thread(L(.61*r,31,j*.235*r),L(.85*r,31),14,.56)
      }break
     case 4:
      for(let j of twin)stroke(v=>{let a=v*P*2*j;return [polar(r*v,a,12+43*v),a]},25)
      ring(e,p,r,c,.03,life,3);break
     case 5:
      for(let j=-1;j<=1;j++)thread(L(14,31,10*j),L(r,31,j*S.w*.48),j?17:29,.25,0,0,j?c:silk)
    }
   }
   return
  }
  // Q 的 0～5 式各有獨立圖形。強化沿用第五式，加一圈起手光。
  if(e.enh)ring(e,L(0,4),46,c,.01,.18,1,8)
  if(hk==='meng'){
   switch(k){
    case 0: // 挑燕，兩翼從地面翻起
     for(let j of twin)stroke(v=>[polar(r*(.36+.64*sin(P*v*.61)),j*fan*v*v/2,5+v*v*102),j*v],26)
     thread(L(26,4),L(r,96),20,.21,-22,0,silk);break
    case 1: // 虎躍，爪印隨衝刺落地
     for(let j=-1;j<=1;j++)thread(L(0,18,j*8),L(S.dist+40,6,j*30),24,.15+.08*Math.abs(j),61-14*Math.abs(j))
     break
    case 2: // 踏雷，六道折地裂紋
     for(let j=0;j<6;j++)stroke(v=>{let a=j*P/3+.11*sin(v*6*P+j);return [polar(r*v,a,5+v**5*37),a+P/2]},24,.42)
     ring(e,p,r,c,t*.43,life);break
    case 3: // 連環斬，交替方向，收尾抬刀
     slash(r,fan,37,[-50,47,-8,62][i],i%2?1:-1,36,.07)
     // 斬弧內側扣三枚斜環，隨斬擊換向。
     for(let j=-1;j<=1;j++)stroke(v=>{
      let u=2*P*v,a=.44*j+.26*cos(u),h=sin(u)*(i%2?1:-1)
      return [polar(r*(.7+.09*h),a,35+14*h+6*j*cos(u)),a]
     },15,.17+.05*(1+(i%2?j:-j)),silk)
     if(e.last)slash(.79*r,fan,36,-48,-1,16,.23,0,silk)
     break
    case 4: // 三片回旋刃
     for(let j=0;j<3;j++)stroke(v=>{let a=j*P*2/3+v*2.6;return [polar(r*(.21+.79*v),a,12+54*sin(v*P)),a]},48,.1)
     ring(e,p,r,c,.042,.29);break
    case 5: // 斷流，上下兩刃相向剪合
     slash(r,fan,i?19:54,i?34:-34,i?1:-1,29,.08)
     for(let j of twin)thread(L(26,34),polar(r,j*.63,30),15,.36,0,-j*29,silk)
   }
  }else if(hk==='gong'){
   switch(k){
    case 0: // 穿楊，狹長箭身捲出螺紋
     shoot(src,L(r,32),0,.32,1.5);thread(src,L(r,32),25)
     stroke(v=>[L(r*v,32+18*sin(v*P*7),18*cos(v*P*7)),P/2],14,.32,silk);break
    case 1: // 流星矢，扇面高低錯落
     for(let j=-3;j<=3;j++){
      let b=polar(r,j*fan/6,13),lift=64-11*Math.abs(j),d=.2+.07*Math.abs(j)
      shoot(src,b,lift,d);thread(src,b,23,d,lift)
     }break
    case 2: // 追風矢，依序從兩側切入中線
     {let a=L(15,30+12*i,(i-1)*21),b=L(r,30)
      shoot(a,b,6,.2);thread(a,b,26,.2,6,(i-1)*11)
      for(let j of twin)thread(L(r*.58,29,j*24),L(.76*r,30),14,.42)}
     break
    case 3: // 燕返，跨步後由新位置發箭
     {let o={...e,x:e.tx,z:e.tz},a=local(o,12,44),b=local(o,S.len,27)
      for(let j of twin)thread(src,a,19,.12,51,j*55)
      shoot(a,b,0,.55,1.3);thread(a,b,30,.55)}
     break
    case 4: // 落星，五角星陣和垂直落矢
     for(let j=0;j<5;j++){
      const star=m=>L(S.off+r*cos(m*P*.8),5,r*sin(m*P*.8)),a=star(j)
      thread(a,star(j+1),23,.17)
      let top=a.clone().add(new V(-32,156,6))
      shoot(top,a,0,.24);thread(top,a,18,.24)
     }
     thread(p.clone().add(new V(0,197,0)),p,46,.33,0,0,silk);ring(e,p,r,c,.05,life);break
    case 5:
     slash(r,fan,21,31,-1,30)
     for(let j=-1;j<=1;j++)thread(L(12,11),polar(r,j*fan*.48,42),25,.34,-11)
   }
  }else{
   switch(k){
    case 0: // 疾風，三疊人字風刃
     for(let j=1;j<=3;j++)for(let sign of twin)thread(L(r*j/3-60,29,sign*40),L(r*j/3,34),26,.12*j,10)
     break
    case 1: // 引雷，菱形雷印
     for(let j=0;j<4;j++){
      const a=m=>L(S.off+r*cos(P*m/2),4,r*sin(P*m/2))
      thread(a(j),a(j+1),24,.19);thread(a(j),p,12,.4)
     }
     bolt(e,p,1,t*.55);bolt(e,p,-1,t*.44);break
    case 2:
     for(let j of twin)stroke(v=>{let a=v*P*3+j*P/2;return [L(S.off+r*v*cos(a),v*v*150,r*v*sin(a)),a]},33,.08)
     ring(e,p,r,c,.02,life);break
    case 3: // 八陣步，沿途三道八角符
     for(let m=0;m<3;m++){
      let x=28+m*69
      stroke(v=>{let f=v*8,j=Math.floor(f),a=j*P/4
       return [L(x+32*cos(a),5,32*sin(a)).lerp(L(x+32*cos(a+P/4),5,32*sin(a+P/4)),f-j),a]},18,.12+m*.18)
     }
     thread(src,L(S.dist+40,29),24,.17);break
    case 4: // 連珠火，交錯波峰與火珠
     stroke(v=>[L(r*v,31+19*sin(v*P*4+i*P/2),34*sin(v*P*2+i*P/2)),P/2],31,.08)
     ring(e,L((i+1)*r/4,25),32,c,.02,.14,1,18);break
    case 5: // 燎原，扇形火冠
     for(let j=-4;j<=4;j++){
      let a=fan*j/8,b=polar(r,a,6)
      thread(src,b,26,.14+Math.abs(j)*.06,0,9)
      thread(b,b.clone().add(new V(0,56+29*cos(j*3),0)),24,.56,0,j*4)
     }
     rim()
   }
  }
 }
 function fx(e){
  const {id:k,i,n,last,color:c,r,angle:a,contact:t}=e,dir=(k+i)%2?-1:1
  const p=local(e,0,0),tip=local(e,17,30),dest=at(e.tx,e.tz)
  const ground=(d,f=0)=>local(e,d,2,f)
  function rush(color){
   for(let j=-1;j<=1;j++)ray(e,local(e,0,17+12*j,j*13),dest.clone().add(new V(0,20+12*j,0)),j?color:0xfff8de,.012,23,.235,j*28)
   ring(e,dest,80,color,.128,.252)
  }
  if(e.kind==='dv'||e.light)return flourish(e)
  if(e.hk==='meng'){
   if(k===6){arc(e,dir,-.21,r,3.46,t*.37);arc(e,dir,.04,r*.81,2.82,t*.54,0xffedc8,.21,.1,17)}
   if(k===7){
    arc(e,1,1.9,r,.59,t*.32,c,.25,-.13,43)
    ray(e,local(e,36,4),local(e,r,103),0xffeea2,t*.51,21,.23)
   }
   if(k===11||k===12){
    arc(e,-1,.32,r,5.59,.047,c,.36,.2,21,3.9)
    Forge.spin(e.x,e.z,a,r,flags);ring(e,p,r,c,.096,.35,7)
     if(k===12){spiral(e,p,r*.74,96,0xffcf67,.045);arc(e,1,-.1,r*.86,5.3,.13,0xffbd6f,.38,1,45,5.7)}}
   if(k===8||k===13){
    rush(c)
    let d=k===8?205:294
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
   if(k===10)arc(e,-1,.2,61,4.9,0,c,.244,0,23,4)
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
   if(k===7){
    for(let j=-1;j<=1;j++)ray(e,tip,local(e,r,27+j*11,j*10),j?c:0xf7ffff,.03,27,.23,j*52)
    arc(e,1,1.48,r,.34,.036,c,.31,-.19,39)}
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
 // 三拍動作。前段蓄勢、接觸時穿過第二個姿勢、末段卸力。腰高和腳的落點反算膝角。
 function choreograph(a,e,b,w){
  const [l,r]=a.arms,[lf,rf]=a.legs,Q=e.kind==='dv',k=Q?e.form:e.id
  const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
  const t=e.contact,z=b/e.dur,v=b/t,drive=ease((v-.37)/.63),after=ease((b-t)/(e.dur-t))
  const weight=ease(v/.35)*(1-ease((after-.23)/.77))
  const sweep=(start,hit,end=hit)=>start+(hit-start)*drive+(end-hit)*after
  const mix=(o,key,x)=>o[key]+=(x-o[key])*weight
  const whirl=d=>{a.waist.rotation.y+=2*P*d*ease((z-.07)/.86)}
  function stance(yaw,lean,drop,front,back,lift=0){
   mix(a.torso.rotation,'y',yaw);mix(a.torso.rotation,'z',lean)
   mix(a.head.rotation,'y',-yaw*.62);mix(a.head.rotation,'z',-lean*.76)
   a.waist.position.y+=(lift-drop)*weight
   function plant(g,x){
    const y=11.82-drop,half=Math.acos(clamp(Math.hypot(x,y)/12.06))
    const hip=Math.atan2(x,y)+half
    mix(g.hip.rotation,'z',hip);mix(g.knee.rotation,'z',-2*half)
    mix(g.foot.rotation,'z',2*half-hip)
   }
   plant(lf,front);plant(rf,back)
  }
  function knee(g,hip,bend){
   mix(g.hip.rotation,'z',hip);mix(g.knee.rotation,'z',bend)
   mix(g.foot.rotation,'z',.18-hip-bend)
  }
  // 臂角從向下開始；手腕消掉上臂和肘的角度，讓刀尖、弓面和杖尖有獨立軌跡。
  function arm(g,raise,fold,spread,tip){
   mix(g.arm.rotation,'z',raise);mix(g.arm.rotation,'x',spread)
   mix(g.elbow.rotation,'z',fold);mix(g.hand.rotation,'z',tip-raise-fold)
  }
  function blade(pitch,azimuth,reach,guard,roll=.23){
   arm(r,reach,.42-.31*drive,-.36,0);arm(l,guard,.82,.46,-.3)
   const q=new T.Quaternion().setFromEuler(new T.Euler(roll,azimuth,pitch,'YZX'))
   const inv=a.torso.quaternion.clone().multiply(r.arm.quaternion).multiply(r.elbow.quaternion).invert()
   r.hand.quaternion.slerp(inv.multiply(q),weight)
  }
  a.swing04=w
  if(e.hk==='meng'){
   const cut=sweep(-1,0,1),flip=e.i%2?-1:1
   switch(k+(Q?6:0)){
    case 0: // 右肩拔刀，壓向左膝
     stance(sweep(-.88,.36,1),sweep(.14,-.32),2,6,-3)
     blade(sweep(.92,-.19,-.41),sweep(-1.23,.32,1.41),sweep(1.8,1.24),.28);break
    case 1: // 反步撈刀
     stance(sweep(.97,-.41,-1.1),sweep(-.39,.18),sweep(4,1.4),-4,5)
     blade(sweep(-.37,.26,.85),sweep(1.32,-.39,-1.24),sweep(.33,1.75),1.52,-.54);break
    case 2:
     stance(1.28*cut,-.13,3.2,7,-7)
     blade(.015,cut*1.75,1.47,sweep(1.44,-.62),1.42);break
    case 3:
     stance(.03,sweep(.34,-.51,-.25),sweep(.7,4.1),5,-3)
     blade(sweep(1.98,-.29,-.36),0,sweep(2.8,1.14),sweep(2.26,.96),0);break
    case 4:
     stance(-.63,.1,1.3,3,-4,4*sin(P*z));whirl(-1);knee(lf,1.53,-1.81)
     blade(sweep(.45,-.17),.43,1.26,-.89,1.28);break
    case 5:
     stance(-.21,sweep(.16,-.64,-.23),3.1,8,-7)
     blade(.025,0,sweep(-.58,2.1,.71),sweep(.5,1.93,.47));break
    case 6:
     stance(.48,sweep(-.51,.38),sweep(4,1),-3,4,5*sin(P*z))
     blade(sweep(-.31,.96,1.55),-.26,sweep(.25,2.41),-.51);break
    case 7:
     stance(-.73,-.68,1,5,-4,10*sin(P*z));knee(rf,1.96,-1.36);knee(lf,-.53,-.55)
     blade(sweep(1.15,.05),.1,2.21,-1.04);break
    case 8:
     stance(.3,sweep(.15,-.47),sweep(.4,5.3,2.1),4,-5,6*sin(P*clamp(v)))
     knee(lf,sweep(2.45,1.1),sweep(-1.89,-1.49))
     blade(1.35,-1,sweep(2.65,.32),sweep(1.12,-1.02));break
    case 9:
     stance(flip*cut,-.22,2.7,flip*6,-flip*5)
     blade(sweep(.39*flip,-.33*flip),flip*1.38*cut,1.33+.52*flip,-.2,flip*.66);break
    case 10:
     stance(.86,-.37,2,4,-3,8*sin(P*z));whirl(1)
     knee(rf,1.1,-2.27);blade(.58,-1.25,2.43,2.18,1.24);break
    case 11:
     stance(-flip*.9*cut,.12,4,6,-6)
     blade(.3*flip,-flip*cut*1.55,1.23+.79*flip,1.28-.63*flip,1.56)
   }
  }else if(e.hk==='gong'){
   const loose=ease((v-.39)/.25)
   function bow(up,bank,pull,elbow,open=.12){
    arm(l,up,.09,open,-a.torso.rotation.z)
    arm(r,pull-loose*.79,elbow,-.21-loose*.64,.6)
    // 持弓手翻腕，拉弦手放開後往肩後退。
    l.hand.rotateX(bank*weight)
   }
   a.swing04={...w,phase:v<.39?'準備':'揮下',k:v<.39?v/.39:loose}
   switch(k+(Q?6:0)){
    case 0:stance(-.77,.02,.8,4,-2);bow(1.47,0,.8,1.91);break
    case 1:stance(.21,.34,4.7,5,-5);bow(sweep(2.75,1.78),-.66,1.95,1.22);break
    case 2:stance(sweep(.94,-.83,-1.34),-.18,2.7,7,-6);bow(1.69,1.52,1.22,1.62,.52);break
    case 3:stance(-.31,.55,1.5,-4,5);bow(2.06,.21,-.36,2.54);break
    case 4:
     stance(.65,-.1,.7,3,-2,5*sin(P*z));whirl(1);knee(lf,1.69,-1.47)
     bow(1.36,-1.02,1.67,1.24);break
    case 5:
     stance(-.84,-.35,5.9,5,-4);knee(rf,.08,-1.73)
     bow(1.95,1.27,.37,2.11);break
    case 6:
     stance(.05,-.49,2.1,6,-5);bow(sweep(.83,2.05),-.24,2.23,.66);break
    case 7:
     stance(-.68,.29,1,2,-2,8*sin(P*z));knee(rf,1.87,-2.03)
     bow(2.37,1.45,1.64,1.88);break
    case 8:
     stance(.52-e.i*.42,-.19,3.5,5,-7)
     bow(.81+.57*e.i,-1.29+e.i,.31+e.i*.59,1.36);break
    case 9:
     stance(-.54,.38,1,3,-3,11*sin(P*z));whirl(-1)
     knee(lf,-.62,-.94);knee(rf,1.42,-1.36);bow(1.05,.76,2.13,1.27);break
    case 10:
     stance(.26,.26,3,-5,6);bow(2.94,-.45,2.54,.83);break
    case 11:
     a.swing04=null
     stance(.72,.54,1.2,-4,3,3*sin(P*z))
     knee(rf,sweep(2.38,1.64,.7),sweep(-2.4,-.09,-1.14))
     arm(l,-.63,.37,.7,-.71);arm(r,1.32,1.45,-.5,.53)
   }
  }else{
   const fan=(up,open,pitch,fold=.23)=>arm(l,up,fold,open,pitch)
   const rod=(up,pitch,fold=.36,open=-.23)=>arm(r,up,fold,open,pitch)
   switch(k+(Q?6:0)){
    case 0:
     stance(sweep(-1.12,.54,1.23),-.14,1.7,5,-3)
     fan(sweep(2.36,1.08),.82,sweep(.41,-.85));rod(.06,1.49);break
    case 1:
     stance(sweep(.96,-.68,-1.27),.24,2,-4,6)
     fan(sweep(.49,2.14),-.75,sweep(-1.25,.44));rod(-.43,.55,1.13);break
    case 2:
     stance(sweep(-.94,.83),-.36,4.3,7,-7)
     fan(1.86,1.21,-1.36);rod(1.8,-.24,.16,-1.15);break
    case 3:
     stance(.13,-.53,2.4,6,-4)
     fan(-.57,.43,-.78);rod(sweep(.49,2.07),.46,.04);break
    case 4:
     stance(.32,.21,1.1,2,-3,4*sin(P*z));whirl(-1);knee(lf,1.72,-1.76)
     fan(2.65,.9,.26);rod(.64,.65,.27,-1.31);break
    case 5:
     stance(0,-.27,4.1,-6,7)
     fan(sweep(.26,1.8),.18,-1.53);rod(sweep(.18,1.84),.25,.1);break
    case 6:
     stance(-1.16,-.42,1.8,5,-4)
     fan(sweep(2.91,1.82),.15,-1.15);rod(-.82,1.07);break
    case 7:
     stance(-.46,.36,.6,2,-3)
     fan(1.14,.13,-.49,1.66);rod(sweep(1.19,2.72),1.31,.1);break
    case 8:
     stance(sweep(.8,-.24),.13,1.4,3,-3,7*sin(P*z));knee(rf,1.64,-1.97)
     fan(sweep(.25,2.79),.49,.1);rod(sweep(.42,2.6),1.48);break
    case 9:
     stance(.98,-.61,2,5,-5,4*sin(P*z));knee(lf,2.06,-1.41)
     fan(-.77,.92,-.62);rod(.52,.72,1.73);break
    case 10:
     stance((e.i%2?1:-1)*.53,-.16,3.1,6,-5)
     fan(2.54,.98,.34);rod(sweep(.24,1.48),.17+.17*e.i,.26,-.57);break
    case 11:
     stance(.03,sweep(.22,-.52),sweep(.8,4.7),5,-6)
     fan(sweep(2.68,.37),1.31,-1);rod(sweep(2.76,.51),.4,.27,-1.35)
   }
  }
 }
 function pose(f,s){
  const u=f.userData,a=u.rig
  if(!a?.H)return
  a.swing04=null
  // 恢復直弓，避免上一招的翻腕殘留。
  if(a.hk==='gong')a.arms[0].hand.rotation.x=a.arms[0].hand.rotation.y=0
  let e=live.findLast(v=>v.side===s&&v.age<v.dur)
  if(!e)return
  const {id:k,i,dur:d,contact:t,hk}=e,b=Math.min(d,e.age+.015),z=Math.min(1,b/d),h=sin(z*P),v=b/t
  const w={phase:v<.53?'準備':v<1.28?'揮下':'收招',k:v<.53?v/.53:v<1.28?(v-.53)/.75:(b-t*1.28)/(d-t*1.28),level:e.level,color:e.color}
  if(e.light||e.kind==='dv')return choreograph(a,e,b,w)
  Army.pose(u,{swing:w});Forge.pose(u,w)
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
