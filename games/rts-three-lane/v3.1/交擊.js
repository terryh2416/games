// 只讀可見命中與渲染位置。單次多目標攻擊只推鏡一次。
const Clash=(()=>{
 const {T,random,Pi}=HanKit
 let group,r,ember,dust=[],events=[],kick=0,power=0,cool=0,side=1,foot=0,t=0
 const n=272,active=[],tmp=new T.Object3D(),axis=new T.Vector3(0,1,0),dir=new T.Vector3()
 let last=-1,stats={}
 function build(scene){
  group=new T.Group();scene.add(group)
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d'),rd=random(853)
  for(let i=0;i<52;i++){
   let a=rd()*6.28,q=rd()*37,x=64+Math.cos(a)*q,y=64+Math.sin(a)*q,s=12+rd()*18
   const grad=g.createRadialGradient(x,y,0,x,y,s)
   grad.addColorStop(0,'#fff9ec40');grad.addColorStop(1,'#f9e0be00');g.fillStyle=grad;g.fillRect(x-s,y-s,s*2,s*2)
  }
  const tex=new T.CanvasTexture(c)
  for(let i=0;i<62;i++){
   const o=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));group.add(o);dust.push(o)
  }
  ember=new T.InstancedMesh(new T.OctahedronGeometry(1).scale(.58,1,.58),new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false}),n)
  for(let i=0;i<n;i++)ember.setColorAt(i,new T.Color(0xffffff))
  ember.frustumCulled=false;group.add(ember)

 }
 function reset(scene){
  if(!group)build(scene)
  r=random(421);active.length=0;events=[];kick=cool=power=foot=t=0;last=-1;ember.count=0
  stats={contacts:0,metal:0,shield:0,wood:0,soft:0,kicks:0,slashes:0,heavy:0,peak:0}
  for(let o of dust)o.visible=false
 }
 function cloud(x,y,z,s,d,op,col,vx=0,vz=0){
  const o=dust.find(v=>!v.visible)
  if(!o)return
  o.visible=true;o.position.set(x,y,z);o.material.color.setHex(col);o.material.rotation=6*r()
  o.userData={t:0,d,s,op,vx,vz}
 }
 function hit(e,flags,figs){
  if(!flags.enabled||!e.data?.amt||!e.pos)return
  let [x,y,z]=e.pos,me=figs.h0
  if(!me?.visible||Math.hypot(me.position.x-x,me.position.z-z)>415)return
  const mine=e.attacker==='h0',hurt=e.target==='h0',big=e.level!=='普通',hero=mine||hurt
  const metal=e.material==='盔甲',wood=e.material==='木石',shield=e.data.kind==='shield'||figs[e.target]?.userData?.rig?.guard
  const kind=shield?'shield':metal?'metal':wood?'wood':'soft'
  stats.contacts++;stats[kind]++;if(big)stats.heavy++
  const [u,v]=e.dir,first=!(e._multi>0),strength=hero?(big?1.38:1):.61
  if(events.length<120)events.push([+t.toFixed(3),kind,e.level,mine,hurt])
  const target=figs[e.target]
  if(target?.visible){x=target.position.x-u*8;z=target.position.z-v*8;y=target.position.y+(target.userData.rig?.H?31:17)}
  if(hero&&first&&cool<=0&&flags.shake&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   kick=.14;power=(hurt?1.46:1.24)*strength;cool=big?.23:.19;side=r()>.5?1:-1;stats.kicks++
  }
  if(!flags.flash)return
  if(mine&&t-last>.18&&me.userData.rig?.hk==='meng'){last=t;stats.slashes++}
  Forge.contact(x,y,z,u,v,kind,big,hero,first)
  const colors=shield?[0x7ddaff,0xb2faff,0xffd276]:metal?[0xff8a21,0xffd45e,0xffedc7]:wood?[0xffac44,0xe97519]:[0xff4d0d,0xffa137]
  const count=Math.floor((hero?15:4)*(first?1:.29)*(big?1.44:1)*(shield||metal?1.3:1))
  for(let j=0;j<count&&active.length<n;j++){
   let a=Math.atan2(v,u)+(r()-.5)*(shield?2.1:4.8)+(shield||r()<.3?Pi:0),speed=(65+148*r())*strength
   active.push({x,y,z,vx:Math.cos(a)*speed,vy:(r()*178-51)*strength,vz:Math.sin(a)*speed,d:(.119+r()*.245)*strength,age:0,col:new T.Color(colors[j%colors.length]),size:(.42+r()*.67)*strength})
  }
  if(first||wood)cloud(x,y-4,z,wood?42:25,.39,.46,wood?0xc59567:0xf2c696,u*23,v*23)
  if(hero&&first){
   const n=big?13:6
   for(let j=0;j<n;j++){
    const a=6.28*j/n,q=big?66:33,X=x+Math.cos(a)*9,Z=z+Math.sin(a)*9
    cloud(X,Valley.height(X,Z)+2,Z,14+r()*16,.37+r()*.22,.53,0xd4a472,Math.cos(a)*q,Math.sin(a)*q)
   }
  }
 }
 // 受擊沿用原本的時間窗。每人有一份獨立的頂點色材質，保留甲片紋理。
 function tint(figs){
  for(const id in figs){
   const u=figs[id].userData,e=u.hitView
   if(!u.rig||!e||!e.meshes)continue
   if(e.flashOn){
    for(let i=0;i<e.meshes.length;i++)e.meshes[i].material=e.mats[i]
    const a=u.rig.H?.43:.32
    u.mats[0].emissive.setRGB(a,a*.45,a*.14)
    u.tinted=true
   }else if(u.tinted){
    u.mats[0].emissive.setScalar(0);u.tinted=false
   }
  }
 }
 function frame(cam,dt,overview,flags,figs){
  tint(figs)
  t+=dt;cool-=dt;foot-=dt;kick=Math.max(0,kick-dt)
  group.visible=!overview&&flags.enabled&&flags.flash
  const me=figs.h0
  if(group.visible&&me?.visible&&me.userData.rig.walk>.72&&foot<=0){
   let p=me.position
   cloud(p.x+r()*6-3,p.y+1,p.z+r()*6-3,13,.42,.46,0xdebc8b);foot=.122
  }
  if(kick>0&&flags.shake&&flags.enabled&&!overview){
   const a=kick/.14,q=(1-a)*6.28
   cam.translateZ(power*a*a*Math.sin(q)*2.55)
   cam.translateY(-power*a*a*Math.sin(q*1.55))
   cam.translateX(side*power*a*a*Math.sin(q*.93)*.8)
  }
  for(let o of dust)if(o.visible){
   let d=o.userData,k=(d.t+=dt)/d.d
   o.visible=k<1;o.position.x+=d.vx*dt;o.position.z+=d.vz*dt;o.position.y+=dt*12
   o.scale.setScalar(d.s*(.46+1.17*k));o.material.opacity=d.op*(1-k)
  }
  for(let j=active.length-1;j>=0;j--){
   let a=active[j]
   if((a.age+=dt)>a.d){active.splice(j,1);continue}
   a.vy-=dt*312;a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt
  }
  for(let j=0;j<active.length;j++){
   const a=active[j],f=1-a.age/a.d
   tmp.position.set(a.x,a.y,a.z);tmp.quaternion.setFromUnitVectors(axis,dir.set(a.vx,a.vy,a.vz).normalize())
   tmp.scale.set(a.size*f*.67,a.size*(1+12*f),a.size*f*.67);tmp.updateMatrix();ember.setMatrixAt(j,tmp.matrix);ember.setColorAt(j,a.col)
  }
  ember.count=active.length;ember.instanceMatrix.needsUpdate=true;ember.instanceColor.needsUpdate=true;stats.peak=Math.max(stats.peak,ember.count)
 }
 return {reset,frame,hit,get stats(){return {...stats}},get events(){return events}}
})()
