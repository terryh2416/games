// 兵器在 Motion.hero 與弓弦更新後才取樣。每次出手自行保存世界座標，換招不接前一招。
const Brush=(()=>{
 const T=THREE,V=T.Vector3,up=new V(0,1,0),col=new T.Color()
 const add=(p,d,t)=>p.clone().addScaledVector(d,t),axis=(a,b)=>b.clone().sub(a).normalize()
 const clamp=x=>Math.min(1,Math.max(0,x)),ground=p=>new V(p.x,Valley.height(p.x,p.z)+1.6,p.z)
 const cap=2048,g=new T.BufferGeometry()
 const buf=(name,d)=>{const a=new T.BufferAttribute(new Float32Array(cap*d),d).setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a}
 const pos=buf('position',3),uv=buf('uv',2),tint=buf('tint',4)
 const idx=new T.BufferAttribute(new Uint16Array(cap*3),1).setUsage(T.DynamicDrawUsage)
 g.setIndex(idx)
 const body=[new T.Vector4(),new T.Vector4()]
 const mat=new T.ShaderMaterial({
  uniforms:{body:{value:body},sheet:{value:Brocade.fx}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute vec4 tint; varying vec2 st; varying vec4 paint; varying vec2 screen;
   void main(){st=uv;paint=tint;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);screen=gl_Position.xy/gl_Position.w;}`,
  fragmentShader:`uniform sampler2D sheet; varying vec2 st; varying vec4 paint;
   uniform vec4 body[2];varying vec2 screen;
   void main(){
    vec4 c=texture2D(sheet,st);
    float keep=1.;
    for(int i=0;i<2;i++){
     float r=length((screen-body[i].xy)*body[i].zw);
     keep=min(keep,.24+.76*smoothstep(.55,1.24,r));
    }
    gl_FragColor=vec4(c.rgb*paint.rgb,c.a*paint.a*keep);
   }`
 })
 const mesh=new T.Mesh(g,mat),right=new V(),top=new V()
 mesh.name='兵器筆勢';mesh.frustumCulled=false;mesh.renderOrder=3
 let count=0,n=0,eye
 const arrows=[],unit=new V(1,0,0)
 function reset(s){
  if(mesh.parent!==s)s.add(mesh)
  mesh.visible=false
  for(const o of arrows)if(o){
   o.visible=false
   if(o.parent!==s)s.add(o)
  }
 }
 function arrow(side,tip,dir){
  if(!arrows[side]){
   const o=arrows[side]=Forge.shaft()
   mesh.parent.add(o);o.scale.setScalar(.74)
  }
  const o=arrows[side];o.visible=true;o.position.copy(tip)
  o.quaternion.setFromUnitVectors(unit,dir)
 }
 function vertex(p,cell,x,y,a){
  pos.setXYZ(n,p.x,p.y,p.z)
  uv.setXY(n,(cell%3+.012+x*.976)/3,1-(Math.floor(cell/3)+.012+y*.976)/3)
  tint.setXYZW(n++,col.r,col.g,col.b,clamp(a))
 }
 function connect(){
  const j=n-4
  idx.array[count++]=j;idx.array[count++]=j+1;idx.array[count++]=j+2
  idx.array[count++]=j+2;idx.array[count++]=j+1;idx.array[count++]=j+3
 }
 function stamp(cell,p,size,c,a,rot=0,flat=false){
  if(a<=0||n+4>cap)return
  const d=flat?new V(1,0,0):right,b=flat?new V(0,0,1):top
  const x=Math.cos(rot)*size*.5,y=Math.sin(rot)*size*.5
  const u=d.clone().multiplyScalar(x).addScaledVector(b,y),v=b.clone().multiplyScalar(x).addScaledVector(d,-y)
  col.setHex(c)
  for(let i of [0,1])for(let j of [0,1])vertex(add(add(p,u,i*2-1),v,1-j*2),cell,i,j,a)
  connect()
 }
 // 以相鄰的真實樣本作切線，UV 依弧長，左右邊同向以免翻折。
 function ribbon(cell,path,width,c,alpha){
  if(alpha<=0||path.length<2||n+path.length*2>cap)return
  const len=[0],end=path.length-1
  for(let i=1;i<=end;i++)len.push(len[i-1]+path[i].distanceTo(path[i-1]))
  if(len[end]<.1)return
  col.setHex(c)
  let last
  for(let i=0;i<=end;i++){
   const p=path[i],t=len[i]/len[end],d=axis(path[Math.max(0,i-1)],path[Math.min(end,i+1)])
   const b=d.cross(axis(p,eye))
   if(b.lengthSq()<.0001)b.copy(last||top)
   if(last&&last.dot(b)<0)b.negate()
   last=b.normalize()
   const w=width*(cell===0?.44+.56*t:1)
   // 圖集刀筆的墨心在格高 54%，只取中間 32%。
   const y=cell===0?.54:.5,h=cell===0?.16:cell===7?.22:.46
   vertex(add(p,b,-w*.5),cell,t,y-h,alpha)
   vertex(add(p,b,w*.5),cell,t,y+h,alpha)
   if(i)connect()
  }
 }
 function sample(e,key,p){
  const arr=e[key]??=[]
  while(arr.length&&(e.age-arr[0].t>.126||arr.length>=18))arr.shift()
  if(!arr.length||arr.at(-1).p.distanceToSquared(p)>.01)arr.push({t:e.age,p})
  const path=arr.map(v=>v.p)
  if(path.length<3)return path
  // 向心 Catmull–Rom 通過每個取樣點，補足轉彎處，保留頭尾與實測弧線。
  return new T.CatmullRomCurve3(path).getPoints(3*(path.length-1))
 }
 function draw(e,f){
  const u=f.userData,k=e.kind==='dv'&&e.enh?21:e.id,c=e.color
  const v=e.poseTime/e.contact,after=e.age-e.contact,hit=e.done
  const power=clamp((v-.34)*1.7)*clamp(1-Math.max(0,after-.035)/.16)
  if(power<=0)return
  // r128 的 localToWorld 只讀快取。受擊停頓或抬身之後，掛點須先同步父層矩陣。
  const pt=(o,x=0,y=0)=>{
   o.updateWorldMatrix(true,false)
   return o.localToWorld(new V(x,y,0))
  }
  const hand=pt(u.wpn),off=pt(u.off),big=e.level!=='普通',q=clamp(after/.145),fwd=new V(Math.cos(e.angle),0,Math.sin(e.angle))
  const foot=e.hk==='gong'&&[6,13,20,21].includes(k)
  let p,d,kind
  if(e.hk==='meng'){
   p=pt(u.wpn,40,5.665);d=axis(hand,p);kind='刀尖'
  }else if(foot){
   const legs=u.rig.legs.map(l=>pt(l.foot,2))
   p=legs[0].dot(fwd)>legs[1].dot(fwd)?legs[0]:legs[1]
   d=axis(f.position,p);kind='靴尖'
  }else if(e.hk==='gong'){
   p=off;kind='弓'
   const a=u.rig
   // 與鋒鏑.js 正在弦上的箭同軸，弦完全回彈時用兩手的拉弓軸。
   d=a.nock?.visible?axis(u.off.localToWorld(new V().fromBufferAttribute(a.line.geometry.attributes.position,1)),p):axis(hand,p)
  }else{
   const fan=pt(u.off,0,14),rod=pt(u.wpn,24)
   const wind=[0,1,2,4,5,6,7,9,10,11,12,14,15,17,20,21].includes(k)
   p=wind?fan:rod;d=axis(wind?off:hand,p);kind=wind?'扇尖':'杖尖'
   if([2,5,6,7,9,11,12,13,14,15,17,19,20,21].includes(k)){
    const other=wind?rod:fan
    ribbon(1,sample(e,'aux',other),13,c,power*.67)
    stamp(5,other,12,c,power*.8)
   }
  }
  const path=sample(e,'trail',p)
  if(hit&&!e.cast){
   e.cast={p,d}
   e.rec.anchor={part:kind,point:p.toArray(),dir:d.toArray(),samples:path.length,at:e.age}
  }
  const start=e.cast?.p||p,dir=e.cast?.d||d
  const point=(l)=>add(start,dir,l),glow=power*clamp((v-.6)*3)
  const localRing=(center,size,cell=8,a=.55)=>{
   const gp=ground(center)
   stamp(cell,gp,size*(.77+q*.58),c,glow*a,Math.atan2(dir.z,dir.x)+q, true)
  }
  const spark=(where,size)=>stamp(5,where,size,c,glow,Math.atan2(d.dot(top),d.dot(right)))
  if(kind==='刀尖'){
   const stab=[5,8,13,16,20,21].includes(k)
   // 淡金在黃昏逆光下容易消失，沿同一筆跡壓一層深色底墨。
   if(k===1){
    const shade=col.setHex(c).multiplyScalar(.36).getHex()
    ribbon(0,path,28,shade,power*.9)
    stamp(5,p,39,shade,glow*.87)
    ribbon(0,path,17,c,power)
   }
   ribbon(0,path,big?20:15,c,power*.85)
   ribbon(0,path,3.2,0xfff2cf,power*.9)
   spark(p,big?29:22)
   ribbon(0,[pt(u.wpn,25,2),pt(u.wpn,34,3),p],6,c,glow*.64)
   if(stab){
    ribbon(0,[add(p,d,-19),p,add(p,d,(12+q*30)*glow)],9,c,glow*.78)
    ribbon(7,[p,add(p,d,33+q*30)],11,c,glow)
   }
   if([9,17].includes(k)){
    const gp=ground(start)
    ribbon(k===17?3:2,[start,gp],18,c,glow)
    localRing(start,82);stamp(6,gp,35,c,glow*.53)
   }
   if([4,11,12,14,19].includes(k)||e.spin)ribbon(1,path,k===12?34:26,c,power*.64)
   if(p.y<ground(p).y+3){localRing(p,31);stamp(6,ground(p),23,c,glow*.69)}
  }else if(foot){
   ribbon(1,path,20,c,power);spark(p,20)
   localRing(start,k===13?34:52)
   stamp(6,ground(p),25,c,glow*.66)
   if(k!==13)ribbon(0,[p,add(p,d,20)],9,c,glow)
  }else if(kind==='弓'){
   spark(p,big?23:16)
   if(v<.5&&!hit)return
   const rain=[11,12,14,19].includes(k)
   const m=[1,2,5,1,1,1,0,1,9,1,3,5,7,0,7,1,5,1,3,5][k]||1
   const span=m===1?0:k===8?.75:m===2?.07:rain?.32:.29
   const normal=axis(pt(u.off,-1.8,-18),pt(u.off,-1.8,18))
   if(!hit){
    const fly=(e.aim||120)*clamp((v-.5)*2)
    for(let j=0;j<m;j++){const vec=dir.clone().applyAxisAngle(normal,(m===1?0:j/(m-1)*2-1)*span),b=add(start,vec,fly);arrow(e.side,b,vec);ribbon(7,[add(b,vec,-Math.min(fly,45)),b],8,c,power*.7)}
    return
   }
   const length=big?56:49
   for(let j=0;j<m;j++){
    const t=m===1?0:j/(m-1)*2-1,vec=dir.clone().applyAxisAngle(normal,t*span)
    const a=add(start,vec,q*q*62),b=add(start,vec,length*(1-.17*Math.abs(t))+q*102)
    if(k===0){
     ribbon(7,[a,b],26,col.setHex(c).multiplyScalar(.38).getHex(),power)
     ribbon(7,[a,b],19,c,power)
    }
    ribbon(7,[a,b],m>2?10:15,c,power*(1-.29*Math.abs(t)))
    if(Math.abs(t)<.1)ribbon(7,[a,b],4,0xfff7dc,power)
   }
   if(rain&&hit){
    const dest=add(new V(e.x,0,e.z),fwd,e.S.off??(k===14?0:220))
    localRing(dest,Math.min(170,e.r||120),8,.4)
    for(let i=0;i<m;i++){
     const at=ground(add(dest,new V(-fwd.z,0,fwd.x),(i-(m-1)*.5)*18))
     ribbon(7,[add(at,up,112-q*60+i%3*13),add(at,up,35*(1-q))],12,c,power*.78)
    }
   }
  }else{
   const fire=[6,11,12,14,19,20,21].includes(k),bolt=k===8||k===16,seal=[3,13,18].includes(k)
   const cell=fire?2:bolt?3:1,tornado=[4,9,17].includes(k)
   ribbon(cell,path,fire?24:18,c,power*.85)
   spark(p,17)
   if(seal||bolt||tornado)stamp(tornado?8:4,p,seal?32:24,c,glow*.89,e.age*4)
   const reach=(big?51:36)*clamp((v-.52)*2.1)+q*53
   const out=point(reach)
   if(out.y<ground(out).y){out.y=ground(out).y;localRing(out,42,fire?8:4)}
   ribbon(cell,[start,start.clone().lerp(out,.5),out],fire?36:bolt?32:25,c,glow)
   if(fire||k===7||k===15)ribbon(cell,[start,out],12,0xffedcc,glow*.72)
   if(seal)localRing(start,54,4)
   if(k===13||k===14)localRing(start,123,k===13?4:8)
   if(hit&&e.S.off){
    const land=ground(add(new V(e.x,0,e.z),fwd,e.S.off))
    const end=add(land,up,bolt?6:28)
    ribbon(cell,[start,point(25),add(end,up,24),end],25,c,glow*.76)
    localRing(land,101,bolt?4:8)
    if(bolt)ribbon(3,[add(end,up,144),end],60,c,glow)
    else stamp(8,end,58,c,glow*.77,q*4)
   }
  }
  if(e.S.shape==='dash'||k===13&&e.hk!=='jun'){
   const line=path.map(ground)
   ribbon(6,line,19,c,power*.64)
  }
 }
 function frame(camera,cmd,flags,figs,live){
  mesh.visible=false
  for(const o of arrows)if(o)o.visible=false
  if(cmd||!flags.enabled||!flags.flash||!live.length){for(const e of live)e.posed=false;return}
  eye=camera.position;camera.updateMatrixWorld()
  right.setFromMatrixColumn(camera.matrixWorld,0);top.setFromMatrixColumn(camera.matrixWorld,1)
  // 在兩位武將軀幹投影附近減淡前景筆觸。原來的深度測試仍遮住後方筆觸。
  for(let i=0;i<2;i++){
   const f=figs['h'+i],m=body[i].set(10,10,1,1)
   if(!f?.visible)continue
   const p=f.userData.rig.torso.getWorldPosition(new V()).applyMatrix4(camera.matrixWorldInverse)
   if(p.z>=-1)continue
   const depth=-p.z,proj=camera.projectionMatrix
   p.applyMatrix4(proj)
   m.set(p.x,p.y,depth/(proj.elements[0]*12),depth/(proj.elements[5]*19))
  }
  count=n=0
  for(const e of live){
   const f=figs['h'+e.side]
   if(!e.posed||!f?.visible)continue
   e.posed=false
   const base=count
   draw(e,f)
   e.rec.geometry=Math.max(e.rec.geometry,(count-base)/6)
  }
  if(!count)return
  for(const a of [pos,uv,tint,idx]){a.updateRange.count=a===idx?count:n*a.itemSize;a.needsUpdate=true}
  g.setDrawRange(0,count);mesh.visible=true
 }
 return {reset,frame}
})()
