// 04 兵器表現。世界單位，+X 為箭頭方向。只讀姿勢和接觸事件，不改模擬。
const Forge=(()=>{
 const {T,Pi,V,geo}=HanKit,unit=new V(1,0,0),up=new V(0,1,0)
 let points=[],lastBright=-1
 let root,clock=0,stats,rand
 const bins={},lanes=[],glints=[],tints=[0xffa642,0x62daff,0xff6031]
 function tune(table){
  Object.values(table.level).forEach((l,i)=>Object.assign(l,{star:[7,12,16][i],sparks:[2,5,9][i],chips:[1,2,4][i],ring:0}))
 }
 function reset(scene){
  if(!root){root=new T.Group();scene.add(root)}
  for(const o of root.children)o.visible=false
  points=[];lastBright=-1
  lanes.length=glints.length=clock=0;rand=HanKit.random(6474)
  stats={release:0,fan:0,lands:0,draws:0,swings:0,spins:0,hits:0,glints:0,peak:0}
 }
 function take(k,make){
  const bin=bins[k]??=[];let o=bin.find(i=>!i.visible)
  if(!o){o=make();root.add(o);bin.push(o)}
  o.visible=true;return o
 }
 const vert='varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
 const frag=`varying vec2 v; uniform sampler2D inkMap; uniform vec3 dye;uniform float alpha;
 void main(){vec4 px=texture2D(inkMap,vec2(.01+v.x*.313,1.-(.38+v.y*.32)/3.));gl_FragColor=vec4(px.rgb*dye,px.a*alpha);}`
 function strip(n){
  let g=new T.BufferGeometry(),uv=[],idx=[]
  for(let i=0;i<=n;i++){
   uv.push(i/n,0,i/n,1)
   if(i){let j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1)}
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array((n+1)*6),3).setUsage(T.DynamicDrawUsage))
  const m=new T.ShaderMaterial({uniforms:{inkMap:{value:Brocade.fx},alpha:{value:1},dye:{value:new T.Color()},phase:{value:0}},transparent:true,blending:T.NormalBlending,side:T.DoubleSide,depthWrite:false,vertexShader:vert,fragmentShader:frag})
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=3;return o
 }
 function brush(o,color,opacity,phase,sample){
  const u=o.material.uniforms,at=o.geometry.attributes.position,n=at.count/2-1
  u.dye.value.set(color);u.alpha.value=opacity;u.phase.value=phase
  for(let i=0;i<=n;i++){
   const [p,w]=sample(i/n)
   at.setXYZ(i*2,p.x-.7*w.x,p.y-.7*w.y,p.z-.7*w.z)
   at.setXYZ(i*2+1,p.x+.3*w.x,p.y+.3*w.y,p.z+.3*w.z)
  }
  at.needsUpdate=true
 }
 const arrowMat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0xe6cda1,shininess:54})
 function shaft(){
  return new T.Mesh(geo('雕翎04',b=>{
   b.line([-29,0,0],[-4,0,0],.49,0x642917,.36,8)
   for(let x of [-28,-27,-20,-19,-7,-6,-5])b.line([x,0,0],[x+.63,0,0],.57,x===-6?0x212638:0xffc366,.57,8)
   for(let i=0;i<3;i++){
    let a=i*2*Pi/3,p=(x,d)=>[x,Math.cos(a)*d,Math.sin(a)*d]
    b.face(p(-29,.3),p(-27.2,2.33),p(-21,1.26),p(-18,.24),0xdf4730,0xfee9b0)
    for(let k=0;k<5;k++)b.line(p(-27+k*1.32,.4),p(-27.9+k*1.32,2.21-k*.23),.11,0xfbe1a5,.06,3)
   }
   for(let s of [-1,1])for(let t of [-1,1]){
    b.tri([0,0,0],[-6.6,s*2.27,0],[-4.7,0,.81*t],0xfff7bf,s>0?0xbdeaff:0x829eb7,0x213443)
    b.line([0,0,0],[-6.6,s*2.27,0],.12,0xf4ffff,.16,3)
   }
  }),arrowMat)
 }
 function sprite(star){
  const o=new T.Sprite(new T.SpriteMaterial({map:Brocade.cell(5),depthWrite:false,blending:T.AdditiveBlending,transparent:true}))
  o.renderOrder=4;return o
 }
 function blink(p,col,size,life,angle,star,elong=1){
  const o=take(star?'burst':'glow',()=>sprite(star))
  o.position.copy(p);o.material.color.set(col);o.material.rotation=angle
  glints.push({o,size,life,elong,age:0})
 }
 function contact(x,y,z,u,v,kind,big,hero,first){
  stats.hits++
  if(!hero&&!first||glints.length>30)return
  points=points.filter(q=>clock-q.t<.095)
  if(points.some(q=>Math.hypot(q.x-x,q.z-z)<35&&(!hero||q.hero)))return
  points.push({x,z,t:clock,hero})
  if(hero&&first&&clock-lastBright<.08)first=false
  if(hero&&first)lastBright=clock
  const p=new V(x,y,z),c=kind==='shield'?0x5ed5ff:kind==='metal'?0xffaf38:0xff6423
  const r=(hero?1:.56)*(big?1.36:1)*(first?1:.64)
  blink(p,c,32*r,.18,.15,true)
  if(hero&&first){
   blink(p,0xffe8bd,66*r,.102,(v>0?1:-1)*.42,true,.14)
   blink(p,c,38*r,.235,0,false)
   stats.glints++
   if(kind==='shield'||big){
    const o=take('shock',()=>strip(42)),normal=new V(u,.19,v).normalize(),side=new V(-v,0,u)
    lanes.push({o,p,normal,side,r,c,age:0})
   }
  }
 }
 function pose(u,w){
  const a=u.rig
  if(!w||!a.H)return
  a.swing04=w
  if(a.hk!=='meng')return
  const [l,r]=a.arms,f=w.phase==='準備'?0:w.phase==='揮下'?Math.sqrt(w.k):1
  const k=w.phase==='準備'?w.k:w.phase==='收招'?1-w.k:1
  const big=w.level!=='普通'
  // 由上身帶動肩肘，手腕補角使長刀從右上斜掃到左前。
  a.torso.rotation.y=k*(-.66+1.26*f)
  r.arm.rotation.z=r.arm.rotation.z*(1-k)+k*(1.37+.39*f)
  r.arm.rotation.x=-.14-.25*k
  r.elbow.rotation.z=.69*(1-k)+k*(.84-.59*f)
  const target=new T.Quaternion().setFromEuler(new T.Euler(.27,-1.27+f*2.15,(big?.64:.41)-f*(big?.87:.56),'YZX'))
  const inv=a.torso.quaternion.clone().multiply(r.arm.quaternion).multiply(r.elbow.quaternion).invert()
  r.hand.quaternion.slerp(inv.multiply(target),k)
 }
 function bow(f,a,w){
  const u=f.userData,base=u.off
  if(!a.line){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(9),3))
   a.line=new T.Line(g,new T.LineBasicMaterial({color:0xffe7b1}));a.line.frustumCulled=false;base.add(a.line)
   a.nock=shaft();base.add(a.nock);a.nock.scale.setScalar(.61)
  }
  const pos=a.line.geometry.attributes.position
  const pull=w?(w.phase==='準備'?w.k:w.phase==='揮下'?1-w.k:0):0
  const hand=base.worldToLocal(u.wpn.getWorldPosition(new V()))
  const n=new V(-4.6,0,0).lerp(hand,pull)
  pos.setXYZ(0,-1.8,18,0);pos.setXYZ(1,n.x,n.y,n.z);pos.setXYZ(2,-1.8,-18,0);pos.needsUpdate=true
  a.nock.visible=pull>.055
  if(a.nock.visible){
   const dir=n.clone().negate().normalize()
   a.nock.position.copy(n).addScaledVector(dir,17.7)
   a.nock.quaternion.setFromUnitVectors(unit,dir)
   if(!a.pulled)stats.draws++
  }
  a.pulled=a.nock.visible
 }
 function frame(dt,overview,flags,figs){
  clock+=dt
  const show=flags.enabled&&flags.flash&&!overview
  for(const id of ['h0','h1']){
   const f=figs[id],a=f?.userData.rig
   if(!f?.visible||!a)continue
   let w=a.swing04;a.swing04=null
   if(a.hk==='gong')bow(f,a,w)
  }
  for(let list of [glints,lanes])for(let i=list.length-1;i>=0;i--){
   let e=list[i],o=e.o,life=e.life||.227,q=(e.age+=dt)/life
   if(!show||q>=1){o.visible=false;list.splice(i,1);continue}
   if(list===glints){
    o.material.opacity=(1-q)**1.54
    const k=e.size*(.59+Math.min(1,5*q)*.44+q*.21)
    o.scale.set(k,k*e.elong,1)
   }else{
    brush(o,e.c,(1-q)**1.46*1.14,6*q,x=>{
     let t=x*2*Pi+.82,ray=e.side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up,Math.sin(t))
     const p=e.p.clone().addScaledVector(ray,e.r*(6+21*(1-(1-q)**3))).addScaledVector(e.normal,-q*6)
     return [p,ray.multiplyScalar(9)]
    })
   }
  }
  stats.peak=Math.max(stats.peak,lanes.length+glints.length)
 }
 return {strip,brush,reset,frame,contact,pose,tune,shaft,get stats(){return {...stats}}}
})()


