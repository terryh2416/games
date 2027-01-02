
// 合批的樹和岩石：擋住的那幾棵從大批移到小批（每棵一個透明度），大批那格縮成 0。單件的塔、旗：共用的半透明材質，分 8 級，不每格 clone。
const Veil=(()=>{
 const T=THREE,MIN=.3,SEC=.15,CAP=24,LEVEL=8,DIM=.9,zero=new T.Matrix4().makeScale(0,0,0),m4=new T.Matrix4(),col=new T.Color()
 let kinds=[],warm=3,pull=1
 const A=new T.Vector3(),head=new T.Vector3(),chest=new T.Vector3()
 const next=(op,hit,dt)=>hit?Math.max(MIN,op-dt*(1-MIN)/SEC):Math.min(1,op+dt*(1-MIN)/SEC)
 // 線段 A→b 有沒有穿過直立圓柱（水平半徑 r、高 lo～hi）
 function cross(b,x,z,r,lo,hi){
  const dx=b.x-A.x,dz=b.z-A.z,fx=A.x-x,fz=A.z-z,a=dx*dx+dz*dz||1e-6,h=fx*dx+fz*dz,c=fx*fx+fz*fz-r*r,q=h*h-a*c
  if(q<0)return false
  const s=Math.sqrt(q),t0=Math.max(0,(-h-s)/a),t1=Math.min(1,(-h+s)/a);if(t0>=t1)return false
  const y0=A.y+(b.y-A.y)*t0,y1=A.y+(b.y-A.y)*t1
  return Math.max(y0,y1)>lo&&Math.min(y0,y1)<hi
 }
 const seen=(x,z,r,lo,hi)=>cross(head,x,z,r,lo,hi)||cross(chest,x,z,r,lo,hi)
 // ---- 合批 ----
 function reset(){kinds=[];warm=3;pull=1}
 function kind(list,shape){
  const k={items:list.map((v,i)=>({i,op:1,hit:false,...shape(v)})),sets:[]};kinds.push(k);return k
 }
 function add(k,world,main,material){   // material(色版?)：和大批同造型、多一個逐實例透明度
  const g=new T.BufferGeometry(),src=main.geometry
  for(const n in src.attributes)g.setAttribute(n,src.attributes[n])
  if(src.index)g.setIndex(src.index)
  const fade=new T.InstancedBufferAttribute(new Float32Array(CAP),1).setUsage(T.DynamicDrawUsage);g.setAttribute('veil',fade)
  const make=(order,ink)=>{const o=new T.InstancedMesh(g,material(ink),CAP);o.frustumCulled=false;o.renderOrder=order;o.count=0;o.receiveShadow=main.receiveShadow;world.add(o);return o}
  const pre=make(8.4,false),show=make(8.5,true);show.castShadow=main.castShadow
  show.instanceColor=new T.InstancedBufferAttribute(new Float32Array(CAP*3).fill(1),3)
  pre.instanceMatrix=show.instanceMatrix;pre.instanceColor=show.instanceColor
  k.sets.push({main,pre,show,fade,keep:new Map()})
 }
 function plants(full,dt){
  for(const k of kinds){
   let n=0,swap=false;const act=[]
   for(const o of k.items){
    o.hit=!full&&Math.abs(o.x-head.x)<330&&Math.abs(o.z-head.z)<330&&(seen(o.x,o.z,o.r*(o.hit?1.15:1),o.lo,o.hi)||!!o.tr&&seen(o.x,o.z,o.tr*(o.hit?1.3:1),o.lo-90,o.lo+4))
    if(!o.hit&&o.op===1)continue
    o.op=full?1:next(o.op,o.hit,dt)
    const use=o.op<1&&n<CAP
    if(use){n++;act.push(o)}
    if(use!==!!o.out){o.out=use;swap=true
     for(const s of k.sets){if(use){s.main.getMatrixAt(o.i,m4);s.keep.set(o.i,m4.clone());s.main.setMatrixAt(o.i,zero)}else{s.main.setMatrixAt(o.i,s.keep.get(o.i));s.keep.delete(o.i)}}}
   }
   for(const s of k.sets){
    if(swap)s.main.instanceMatrix.needsUpdate=true
    act.forEach((o,j)=>{s.show.setMatrixAt(j,s.keep.get(o.i));s.main.getColorAt(o.i,col);s.show.setColorAt(j,col);s.fade.array[j]=o.op})
    if(n){s.show.instanceMatrix.needsUpdate=s.show.instanceColor.needsUpdate=s.fade.needsUpdate=true}
    s.pre.count=s.show.count=n;s.pre.visible=s.show.visible=n>0||warm>0   // 頭幾格空畫一次，先把材質編好，第一次淡出不會卡
   }
  }
  if(warm>0)warm--
 }
 // ---- 單件 ----
 const table=new WeakMap(),mine=new WeakSet(),preMat=new T.MeshBasicMaterial({colorWrite:false,transparent:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2})
 function variant(src,op){
  let a=table.get(src);if(!a)table.set(src,a=[])
  const l=Math.round((op-MIN)/(1-MIN)*(LEVEL-1));let m=a[l]
  if(!m){m=a[l]=src.clone();m.onBeforeCompile=src.onBeforeCompile;m.customProgramCacheKey=src.customProgramCacheKey;m.transparent=true;m.depthWrite=false;m.opacity=MIN+(1-MIN)*l/(LEVEL-1);mine.add(m)}
  if(src.color)m.color.copy(src.color).multiplyScalar(DIM)
  return m
 }
 function object(root,hit,dt,full){
  const u=root.userData,s=u.veil||(u.veil={op:1,list:null})
  if(!hit&&s.op===1)return
  s.op=full?1:next(s.op,hit,dt)
  if(!s.list){s.list=[];root.traverse(o=>{if(o.isMesh&&!o.material.transparent&&!o.userData.veilPre)s.list.push({o,src:o.material,order:o.renderOrder,pre:null})})
   for(const e of s.list){const p=e.pre=new T.Mesh(e.o.geometry,preMat);p.userData.veilPre=true;p.renderOrder=8.4;p.raycast=()=>{};e.o.add(p)}}
  for(const e of s.list){
   if(!mine.has(e.o.material))e.src=e.o.material
   const off=s.op===1;e.o.material=off?e.src:variant(e.src,s.op);e.o.renderOrder=off?e.order:8.5;e.pre.visible=!off
  }
 }
 // ---- 鏡頭會鑽進去的實心物：只看鏡頭所在的點 ----
 function inBase(b,x,y,z,m){
  const X=x-b.grp.position.x,Z=Math.abs(z-b.grp.position.z),aX=Math.abs(X)
  if(aX>90||Z>90||y>122+m)return false

  if(y<50+m&&aX<53+m&&Z<53+m)return true
  if(y<73+m&&Math.abs(aX-41)<13+m&&Math.abs(Z-41)<13+m)return true
  return y<83+m?aX<30+m&&Z<41+m:aX<24+m&&Z<34+m
 }
 const stuck=(x,y,z,m,towers,bases)=>towers.some(t=>!t.ruin.visible&&y<124+m&&Math.hypot(x-t.grp.position.x,z-t.grp.position.z)<30+m)||bases.some(b=>inBase(b,x,y,z,m))
  ||kinds.some(k=>k.solid&&k.items.some(o=>y<o.hi+m&&Math.hypot(x-o.x,z-o.z)<o.r+m))
 function camera(pos,tgt,towers,bases,dt){   // 直接改 pos；拉近快、放回慢
  let want=1;if(bases.some(b=>inBase(b,tgt.x,Math.min(tgt.y,40),tgt.z,0)))bases=[]
  const m=pull<.98?12:7
  for(let j=20;j>=6;j--){want=j/20;if(!stuck(tgt.x+(pos.x-tgt.x)*want,tgt.y+(pos.y-tgt.y)*want,tgt.z+(pos.z-tgt.z)*want,m,towers,bases))break}
  pull+=(want-pull)*Math.min(1,dt*(want<pull?22:2.4));if(want===1&&pull>.999)pull=1
  if(pull<1){pos.sub(tgt).multiplyScalar(pull).add(tgt)}
 }
 function frame(cam,hero,full,towers,points,dt){
  if(!hero)return
  A.copy(cam.position);head.set(hero.x,hero.y+50,hero.z);chest.set(hero.x,hero.y+30,hero.z)
  plants(full,dt)
  for(const v of towers){const p=v.grp.position,s=v.grp.userData.veil;object(v.grp,!full&&seen(p.x,p.z,s&&s.op<1?34:29,0,v.ruin.visible?26:126),dt,full)}
  for(const v of points){const p=v.grp.position,s=v.grp.userData.veil;object(v.grp,!full&&seen(p.x,p.z,s&&s.op<1?16:12,0,54),dt,full)}
 }
 return {reset,kind,add,frame,object,camera,MIN,get pull(){return pull},get kinds(){return kinds}}
})()
