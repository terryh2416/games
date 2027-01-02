// 只讀可見命中與渲染位置。單次多目標攻擊只推鏡一次。
const Clash=(()=>{
 const {T,random,Pi}=HanKit
 let group,r,ember,dust=[],events=[],kick=0,power=0,cool=0,side=1,foot=0,t=0
 let last=-1,stats={}
 function build(scene){
  group=new T.Group();scene.add(group)
  const tex=Brocade.cell(6)
  for(let i=0;i<6;i++){
   const o=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));group.add(o);dust.push(o)
  }
 }
 function reset(scene){
  if(!group)build(scene)
  r=random(421);events=[];kick=cool=power=foot=t=0;last=-1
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
  Edge38.impact(new T.Vector3(x,y,z),kind,e,hero,first)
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
 }
 return {reset,frame,hit,get stats(){return {...stats}},get events(){return events}}
})()
