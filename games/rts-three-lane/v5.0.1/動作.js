
// 取樣、時間對位（預備／出力／收招各自縮放，命中格對 e.contact）、進出混合、上下半身組合、邊走邊打、猛將左手貼柄。
const Motion=(()=>{
 const L=MotionLib,NJ=L.joints.length,FPS=L.fps,PO=NJ*4,SZ=PO+4
 const WAIST=0,LEG0=13,ARM_L=6,FLOOR=1.2
 const dec=new Map()
 const bin=x=>{const r=atob(x),u=new Uint8Array(r.length);for(let i=0;i<r.length;i++)u[i]=r.charCodeAt(i);return new Int16Array(u.buffer)}
 function clip(name){
  let c=dec.get(name);if(c)return c
  const s=L.clips[name];if(!s)return null
  c={name,n:s.n,dur:s.dur,s:s.s,c:s.c,lg:s.lg,loop:s.loop,q:bin(s.q),p:bin(s.p)};dec.set(name,c);return c
 }
 // 取某一秒的姿勢：19 個關節的局部四元數＋骨盆位置＋左手握點
 function sample(c,t,o){
  const m=c.n-1;let f=t*FPS
  f=c.loop?((f%m)+m)%m:Math.max(0,Math.min(m,f))
  const i=Math.min(c.n-2,Math.floor(f)),k=f-i,A=i*PO,B=A+PO,q=c.q
  for(let j=0;j<PO;j+=4){
   const ax=q[A+j],ay=q[A+j+1],az=q[A+j+2],aw=q[A+j+3];let bx=q[B+j],by=q[B+j+1],bz=q[B+j+2],bw=q[B+j+3]
   if(ax*bx+ay*by+az*bz+aw*bw<0){bx=-bx;by=-by;bz=-bz;bw=-bw}
   const x=ax+(bx-ax)*k,y=ay+(by-ay)*k,z=az+(bz-az)*k,w=aw+(bw-aw)*k,l=1/(Math.hypot(x,y,z,w)||1)
   o[j]=x*l;o[j+1]=y*l;o[j+2]=z*l;o[j+3]=w*l
  }
  for(let d=0;d<3;d++)o[PO+d]=(c.p[i*3+d]+(c.p[i*3+3+d]-c.p[i*3+d])*k)/100
  o[PO+3]=c.lg
  return o
 }
 // a→b 混 k，寫到 o；只處理 j0…j1 的關節，pos 決定要不要連骨盆位置一起混
 function mix(a,b,k,o,j0,j1,pos){
  for(let j=j0*4;j<j1*4;j+=4){
   const ax=a[j],ay=a[j+1],az=a[j+2],aw=a[j+3];let bx=b[j],by=b[j+1],bz=b[j+2],bw=b[j+3]
   if(ax*bx+ay*by+az*bz+aw*bw<0){bx=-bx;by=-by;bz=-bz;bw=-bw}
   const x=ax+(bx-ax)*k,y=ay+(by-ay)*k,z=az+(bz-az)*k,w=aw+(bw-aw)*k,l=1/(Math.hypot(x,y,z,w)||1)
   o[j]=x*l;o[j+1]=y*l;o[j+2]=z*l;o[j+3]=w*l
  }
  if(pos)for(let d=PO;d<SZ;d++)o[d]=a[d]+(b[d]-a[d])*k
 }
 const A=new Float32Array(SZ),B=new Float32Array(SZ),T=new Float32Array(SZ)
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 function joints(a){
  const l=a.arms[0],r=a.arms[1],p=a.legs[0],q=a.legs[1]
  return [a.waist,a.spine,a.torso,a.neck,a.head,a.clav[0],l.arm,l.elbow,l.hand,a.clav[1],r.arm,r.elbow,r.hand,p.hip,p.knee,p.foot,q.hip,q.knee,q.foot]
 }
 function index(e){let k=e.kind==='dv'?(e.enh?21:15+(e.form||0)):e.id;return Math.max(0,Math.min(21,k|0))}
 // 猛將：左手兩骨 IK 貼到長柄上（握點在右手握把座標的 x=lg）
 const V=typeof THREE!=='undefined'?[0,1,2,3,4,5].map(()=>new THREE.Vector3()):[],Q1=V.length?new THREE.Quaternion():null,Q2=V.length?new THREE.Quaternion():null
 function gripLeft(a,lg){
  const L1=4.64,L2=4.59,l=a.arms[0],r=a.arms[1],[tg,dir,up,pole,el,f]=V
  a.waist.updateMatrixWorld(true)
  tg.set(lg,0,0);r.hand.localToWorld(tg);l.arm.parent.worldToLocal(tg);tg.sub(l.arm.position)
  let d=tg.length();const mx=L1+L2-.1;if(d<1.2)return;if(d>mx){tg.multiplyScalar(mx/d);d=mx}
  dir.copy(tg).divideScalar(d);up.set(0,-1,0).applyQuaternion(l.arm.quaternion)
  const ca=Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d))),sa=Math.sqrt(1-ca*ca)
  pole.copy(up).addScaledVector(dir,-up.dot(dir));if(pole.lengthSq()<1e-5)pole.set(-.3,-1,0).addScaledVector(dir,-pole.dot(dir));pole.normalize()
  el.copy(dir).multiplyScalar(ca).addScaledVector(pole,sa)
  Q1.setFromUnitVectors(up,el);l.arm.quaternion.premultiply(Q1)
  f.copy(tg).addScaledVector(el,-L1).normalize().applyQuaternion(Q2.copy(l.arm.quaternion).invert())
  up.set(0,-1,0).applyQuaternion(l.elbow.quaternion)
  Q1.setFromUnitVectors(up,f);l.elbow.quaternion.premultiply(Q1)
 }
 // 每幀每位武將呼叫一次：e＝正在放的招（沒有就 null）、b＝這招播到第幾秒
 function hero(u,e,b){
  const a=u.rig,hk=a.hk,base=L.base[hk],moves=L.moves[hk]
  if(!base||!a.spine)return
  const m=a.mo||(a.mo={J:joints(a),out:new Float32Array(SZ),from:new Float32Array(SZ),key:0,t0:-9,bl:0,init:0,flash:0,hitT:-9})
  const now=a.time,wk=smooth(a.walk),idle=clip(base.idle),run=clip(base.run)
  sample(idle,now,T);sample(run,(u.phase||0)/(Math.PI*2)*run.dur,B);mix(T,B,wk,T,0,NJ,true)
  let key='base',bl=.12
  if((u.flash||0)>m.flash+.02)m.hitT=now
  // 截圖檢查用：Motion.hold={hk,id,ph,i} 把指定武將定格在某一招的 預備(0)／命中(1)／收招(2)，走和實戰同一條對位、組合流程
  const H=api.hold
  if(H&&H.hk===hk){
   if(!H.e||H.e.id!==H.id||H.e.i!==(H.i||0))H.e={hk:H.hk,id:H.id,kind:'hold',dur:.51,contact:.166,i:H.i||0,n:H.n||1}
   e=H.e;b=[.066,.166,.3][H.ph||0]
  }
  m.flash=u.flash||0
  if(e){
   const mv=moves[index(e)],n=e.n||1,i=e.i||0,c=clip(mv.seq?mv.seq[i%mv.seq.length]:mv.clip)
   sample(c,Combat38.warp(c,e,b,i>=n-1),A)
   if(!mv.lower){
    sample(c,Combat38.warp(c,e,b,i>=n-1,true),B)
    mix(A,B,1,A,0,1,true);mix(A,B,1,A,LEG0,NJ,false)
   }
   if(mv.lower){const lc=clip(mv.lower);sample(lc,mv.lw?Combat38.warp(lc,e,b,true,true):(b/e.dur)*lc.dur,B)/* 第四輪：lw＝下半身也對到命中時間（弓步、下沉、翻滾起身在放箭那一刻到位） */;mix(A,B,1,A,WAIST,WAIST+1,false);mix(A,B,1,A,LEG0,NJ,false);for(let d=PO;d<PO+3;d++)A[d]=B[d]}
   // 邊走邊打：下半身換成跑步，骨盆一半跟跑步
   if(wk>.05){mix(A,T,wk*.9,A,LEG0,NJ,false);mix(A,T,wk*.5,A,WAIST,WAIST+1,false);for(let d=PO;d<PO+3;d++)A[d]+=(T[d]-A[d])*wk*.9}
   T.set(A);key=e;bl=Math.min(.094,e.contact*.47)
  }else{
   const hc=clip(base.hit),ht=now-m.hitT
   if(hc&&ht>=0&&ht<hc.dur){sample(hc,ht,B);const w=Math.sin(Math.PI*Math.min(1,ht/hc.dur))*.85;mix(T,B,w,T,WAIST+1,LEG0,false)}
  }
  if(key!==m.key){m.from.set(m.out);m.key=key;m.t0=now;m.bl=m.init?bl:0;m.init=1}
  const k=m.bl>0?smooth((now-m.t0)/m.bl):1,o=m.out
  mix(m.from,T,k,o,0,NJ,true)
  // 第三輪：①骨盆高度限速（上升 75、下降 150 單位／秒），預備段被壓得很短的跳躍招不會一格從地面到半空
  //        ②猛將握柄手的轉速上限 40 rad／秒，連段換 clip 時兵器繞柄軸翻面改成約 0.08 秒轉過去，不再一格翻完
  const dt=Math.max(0,Math.min(.05,now-(m.lt==null?now:m.lt)));m.lt=now
  if(m.py!=null&&dt>0)o[PO+1]=Math.max(m.py-150*dt,Math.min(m.py+75*dt,o[PO+1]))
  m.py=o[PO+1]
  if(hk==='meng'){
   const h=48,p=m.ph||(m.ph=new Float32Array(4))
   if(m.phOk&&dt>0){
    let d=p[0]*o[h]+p[1]*o[h+1]+p[2]*o[h+2]+p[3]*o[h+3];const sgn=d<0?-1:1;d=Math.min(1,Math.abs(d))
    const ang=2*Math.acos(d),lim=40*dt
    if(ang>lim){const th=ang/2,s=Math.sin(th),f=lim/ang,wa=Math.sin((1-f)*th)/s,wb=Math.sin(f*th)/s*sgn
     for(let x=0;x<4;x++)o[h+x]=p[x]*wa+o[h+x]*wb}
   }
   for(let x=0;x<4;x++)p[x]=o[h+x];m.phOk=1
  }
  for(let j=0;j<NJ;j++)m.J[j].quaternion.set(o[j*4],o[j*4+1],o[j*4+2],o[j*4+3])
  a.waist.position.set(o[PO],o[PO+1]+(u.lift||0),o[PO+2])
  // 第六輪：最低腳踝不低於地面（FLOOR＝轉檔後 clip 腳踝最低約 1.21）。上面的骨盆上升限速 75／秒追不上「落地蹲低後快速站直」時，腿已伸直、骨盆還在低處，腳會沒入地面；這裡只往上補，補的量記回 m.py
  Combat38.drive(a,e,b,k)
  if(V.length){
   a.waist.updateMatrixWorld(true);const P=a.waist.parent,v=V[5];let lo=1e9
   for(const l of a.legs){v.setFromMatrixPosition(l.foot.matrixWorld);P.worldToLocal(v);if(v.y<lo)lo=v.y}
   const need=FLOOR+(u.lift||0)-lo
   Combat38.plant(a,e,m,P,v)
   if(need>0&&need<30){a.waist.position.y+=need;m.py+=need}
  }
  let plantQ
  if(Q42.is(e))plantQ=Q42.pose(a,e,b,u.lift||0)
  else if(hk==='meng')gripLeft(a,o[PO+3])
  // 實際姿勢包含扣地與手臂 IK。截招時連同這些修正一起接到下一招。

  if((e?.kind==='hv'||e?.kind==='dv')&&!Q42.is(e))for(const x of ['x','z'])a.waist.position[x]=3*Math.tanh(a.waist.position[x]/3)
  if(m.drawn&&m.drawn.key!==key){
   m.carry=m.drawn; m.drawn=null
  }
  if(m.carry&&k<1){
   for(let j=0;j<NJ;j++)m.J[j].quaternion.slerp(m.carry.q[j],1-k)
   a.waist.position.lerp(m.carry.p,1-k)
  }else m.carry=null
  if(plantQ)plantQ()
  if(!m.drawn)m.drawn={key,q:m.J.map(j=>j.quaternion.clone()),p:a.waist.position.clone()}
  else{
   for(let j=0;j<NJ;j++)m.drawn.q[j].copy(m.J[j].quaternion)
   m.drawn.p.copy(a.waist.position)
  }
 }
 const api={hero,clip,sample,lib:L,hold:null}
 return api
})()
