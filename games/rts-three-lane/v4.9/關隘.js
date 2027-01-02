const HanLand=(()=>{
const {T,Pi,group,piece,shade,random,red,blue,geo}=HanKit
let sky
function horizon(scene){
 const previous=scene.children.find(o=>o.geometry?.type==='SphereGeometry'&&o.geometry.parameters.radius===7600)
 if(previous)scene.remove(previous)
 const skyTex=new T.TextureLoader().load(dawn02)
 skyTex.wrapS=T.MirroredRepeatWrapping
 const g=new T.SphereGeometry(7000,120,56),pos=g.attributes.position
 const uv=g.attributes.uv
 for(let i=0;i<uv.count;i++){
  const y=Math.asin(Math.max(-1,Math.min(1,pos.getY(i)/7000)))
  uv.setXY(i,(uv.getX(i)-.5)*4+.52,.201+y*1.61)
 }
 sky=new T.Mesh(g,new T.MeshBasicMaterial({map:skyTex,side:T.BackSide,depthWrite:false,fog:false}))
 sky.renderOrder=-30;scene.add(sky)
}

const FADE=.15,FADE_SEC=.2
const ray=new T.Raycaster(),hitAt=new T.Vector3(),aim=new T.Vector2(0,.08)   // 準心在畫面高 46%
function fadeBases(camera,bases,h,full,dt){
 const lines=[]
 if(!full){
  camera.updateMatrixWorld()
  const c=camera.position
  let x=h.x-c.x,z=h.z-c.z,d=Math.hypot(x,z)||1
  for(const side of [-14,-7,0,7,14])for(const y of [6,22,38,54]){
   const to=new T.Vector3(h.x-z/d*side,h.y+y,h.z+x/d*side),len=c.distanceTo(to)
   lines.push([new T.Ray(c,to.sub(c).normalize()),len-12])
  }
  ray.setFromCamera(aim,camera);lines.push([ray.ray,c.distanceTo(h)])
 }
 for(const v of bases){
  if(!v.parts){
   v.parts=[];v.grp.updateMatrixWorld(true)
   v.grp.traverse(o=>{
    if(!o.isMesh)return
    const p=o.geometry.attributes.position,box=new T.Box3(),q=new T.Vector3()
    for(let i=0;i<p.count;i++)box.expandByPoint(q.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))
    v.parts.push({o,box,op:1,hit:false})
   })

   const sum={};for(const p of v.parts){const c=p.o.userData.chunk;if(c)p.box=sum[c]?sum[c].union(p.box):(sum[c]=p.box)}
  }
  for(const part of v.parts){
   if(full){part.hit=false;part.op=1}
   else{
    const box=part.box.clone().expandByScalar(part.hit?8:3)   // 進出用不同寬度，邊界不閃
    part.hit=lines.some(([r,len])=>r.intersectBox(box,hitAt)&&r.origin.distanceTo(hitAt)<len)
    const step=dt*(1-FADE)/FADE_SEC
    part.op=part.hit?Math.max(FADE,part.op-step):Math.min(1,part.op+step)
   }
   const m=part.o.material,see=part.op<1
   if(m.transparent!==see){m.transparent=see;m.depthWrite=!see;m.needsUpdate=true}
   m.opacity=part.op
  }
 }
}
function frame(camera,ms,overview,hero,world,figs,custom,towers,points,bases,dt){
 sky.position.copy(camera.position);sky.visible=!overview
 const h=figs.h0?.position
 if(!h)return
 fadeBases(camera,bases,h,overview||custom,dt)
 let x=h.x-camera.position.x,z=h.z-camera.position.z,d=Math.hypot(x,z)||1
 x/=d;z/=d
 Veil.frame(camera,h,overview||custom,towers,points,dt)
 for(const f of Object.values(figs)){
  const a=f.userData.rig
  if(!a||a.H||!f.visible)continue
  const dx=f.position.x-h.x,dz=f.position.z-h.z
  const behind=-(dx*x+dz*z)
  const dim=!custom&&!overview&&a.dye===blue&&behind>-3&&behind<d&&Math.abs(dx*z-dz*x)<16


  const k=f.userData.deco
  if(k){const full=custom||overview;k.visible=true;Veil.object(k,!full&&behind>-3&&behind<d+24&&Math.abs(dx*z-dz*x)<(k.userData.veil?.op<1?46:40),dt,full)}
  const m=f.userData.mats[0]
  if(m.transparent!==dim){m.transparent=dim;m.opacity=dim?.09:1;m.depthWrite=true;m.needsUpdate=true}
 }
}
let soilTex
function paint(g,map,S,w,h){
 const rand=random(601)
 g.fillStyle='#766a44';g.fillRect(0,0,w,h)
 for(let i=0;i<4600;i++){
  const x=rand()*w,y=rand()*h,r=13+rand()*93
  const c=['#85764c','#58634a','#838151','#aa894f','#514932','#486047'][i%6]
  let grd=g.createRadialGradient(x,y,0,x,y,r);grd.addColorStop(0,c+'af');grd.addColorStop(1,c+'00');g.fillStyle=grd;g.fillRect(x-r,y-r,r*2,r*2)
 }
 g.save();g.scale(S,S);g.lineCap='round';g.lineJoin='round'
 for(const l of map.lanes){
  for(let [width,c] of [[122,'#8a6b4544'],[99,'#b3986655'],[88,'#b4996e77'],[72,'#ae9165'],[61,'#b89970']]){
   g.strokeStyle=c;g.lineWidth=width;g.beginPath();for(let [x,z] of l)g.lineTo(x,z);g.stroke()
  }
  for(let i=1;i<l.length;i++){
   let [x,z]=l[i-1],dx=l[i][0]-x,dz=l[i][1]-z,d=Math.hypot(dx,dz)
   g.save();g.translate(x,z);g.rotate(Math.atan2(dz,dx))
   for(let s of [-1,1]){
    for(let v=0;v<d;v+=2){
     let t=s*(35+rand()*23),q=s*(16+2.11*Math.sin(v/48)+.74*rand())
     g.fillStyle=rand()<.5?'#62452757':'#d1ad756b'
     g.beginPath();g.ellipse(v,t,rand()*12+1,rand()*6+.3,rand()*.6,0,7);g.fill()
     g.fillStyle='#6d523538';g.fillRect(v,q,3+rand()*5,.9+rand()*1.61)
     g.fillStyle='#e2c98c6b';g.fillRect(v,q+2.4,3+rand()*6,1)
    }
   }
   for(let j=0;j<d*1.12;j++){
    let v=rand()*d,t=(rand()-.5)*94
    g.fillStyle=j%2?'#6b523537':'#ffe0b130';g.beginPath();g.ellipse(v,t,rand()*6,rand()*1.9,rand()*.5,0,7);g.fill()
   }
   g.restore()
  }
 }
 g.restore()
}
function soil(m){
 if(!soilTex){
  let c=document.createElement('canvas');c.width=c.height=512
  const g=c.getContext('2d'),rd=random(734)
  g.fillStyle='#aa9988';g.fillRect(0,0,512,512)
  for(let i=0;i<57500;i++){
   let x=rd()*512,y=rd()*512
   g.fillStyle=(i%3?'#674e38':'#fff4bf')+(i%5?'58':'34')
   g.fillRect(x,y,rd()*(i%6?2:7)+.34,rd()*2.74)
  }
  soilTex=new T.CanvasTexture(c);soilTex.wrapS=soilTex.wrapT=T.RepeatWrapping;soilTex.anisotropy=8
 }
 const old=m.onBeforeCompile
 m.onBeforeCompile=function(s){
  old(s);s.uniforms.dirt={value:soilTex}
  s.fragmentShader='uniform sampler2D dirt;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=0.52+texture2D(dirt,vUv*vec2(43.2,28.8)).rrr*0.75+0.19*(texture2D(dirt,vUv*vec2(9.,6.)).rrr-0.7);')
 }
 m.customProgramCacheKey=()=> 'ground02'
}
function forest(world,trees,map,dist,fogged){
 const rand=random(4532),obj=new T.Object3D()
 const color=fogged(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 function batch(name,list,fn,shadow=false,mat=color){
  const a=new T.InstancedMesh(geo('land'+name,fn),mat,list.length)
  a.castShadow=shadow;a.receiveShadow=true;a.frustumCulled=false
  list.forEach(([x,z,s,ang,c,scale],i)=>{
   obj.position.set(x,0,z);obj.rotation.set(0,ang,0);obj.scale.set(s,s*(scale||1),s);obj.updateMatrix()
   a.setMatrixAt(i,obj.matrix);a.setColorAt(i,new T.Color(c??0xffffff))
  });world.add(a)
 }
 const tr=[],tufts=[],small=[],copse=[]
 const tint=(x,z)=>{const y=Math.sin(x*.005)+Math.cos(z*.009)+rand()*.78
 return y>1.61?0xcb5827:y>.82?0xd49435:y>.23?0x948947:y>-.41?0x4c6a50:0x305849}
 for(let [x,z,s,t] of trees){
  const sz=s*(.8+rand()*.76)
  tr.push([x,z,sz,t,undefined,.8+rand()*.49])
  copse.push([x,z,sz,t,tint(x,z),tr.at(-1)[5]])
 }
 // 路兩側的林帶留出城門與箭塔視線
 for(let lane of map.lanes)for(let i=1;i<lane.length;i++){
  let [x,z]=lane[i-1],dx=lane[i][0]-x,dz=lane[i][1]-z,d=Math.hypot(dx,dz)
  for(let j=0;j<d;j+=3.4){
   let s=rand()<.5?-1:1,off=s*(43+Math.pow(rand(),1.52)*88)
   let u=x+(dx*j-dz*off)/d,v=z+(dz*j+dx*off)/d
   if(dist(u,v)<42)continue
   tufts.push([u,v,.48+rand()*.92,rand()*6,[0xccaa61,0x9e9849,0x857839,0xb0954e][j%4|0]])
   if(rand()<.11)small.push([u,v,.24+rand()*.68,rand()*6,tint(u,v)])
   if(Math.abs(off)>105&&rand()<.17&&map.points.every(p=>Math.hypot(p.x-u,p.y-v)>170)){
    let st=1+rand()*1.04,aa=rand()*6
    tr.push([u,v,st,aa]);copse.push([u,v,st,aa,tint(u,v)])
   }
  }
 }
 batch('幹',tr,b=>{
  b.strip([[0,-1,0],[-1,14,0],[1,25,0],[0,41,1]],[2.43,1.62,1.02,.3],0x513426,5)
  for(let i=0;i<6;i++){let t=i*2.38,r=12-i,y=23+i*2.1
   b.line([-.3,y-9,0],[r*Math.cos(t),y,r*Math.sin(t)],1.04,0x513426,.31,4)}
 },true)
 batch('樹冠',copse,b=>{
  const r=random(617)
  for(let i=0;i<8;i++){
   let t=i*2.38,d=13-i*1.55,y=23+i*2.67,x=Math.cos(t)*d,z=Math.sin(t)*d
   let v=8+r()*4
   b.ball(x,y,z,v,5+r()*3,v*.81,shade(0xbabbba,.77+i*.048),6,3)
   for(let j=0;j<19;j++){
    let ph=r()*Pi*2,h=r()*1.65-1,rad=v*Math.cos(h)
    let u=x+rad*Math.cos(ph),w=z+rad*Math.sin(ph)*.91,Y=y+6.5*Math.sin(h)
    let col=shade(0xd6d5c9,.73+r()*.47+h*.21),s=.9+r()*2.48
    b.tri([u-s,Y,w],[u+s,Y+.7,w-1],[u+.3,Y+2.7,w+2],col)
   }
  }
 },true)
 batch('灌叢',small,b=>{
  for(let j=0;j<5;j++){const f=j*2.28;b.ball(j*Math.cos(f)*2,6-j*.68,j*Math.sin(f)*2,6-j*.52,6-j*.75,5,shade(0xffffff,.95-j*.1),5,3)}
 })
 batch('草穗',tufts,b=>{
  const r=random(293)
  for(let i=0;i<17;i++){
   const x=r()*10-5,z=r()*8-4,h=1.2+r()*6.35
   b.tri([x-1,-.24,z],[x+1,-.24,z+.55],[x+1.7+r()*2,h,z+1.5-r()*3],0x735c39,0x8b7749,0xfff6d3)
  }
 })
}
// 按四面生成曲面瓦頂、角脊、飛簷與木構
const tile=0x263c46,wood=0x743929,beams=0x432724,verm=0x9d4226,brass=0xc3944f,cream=0xffdb92
function roof(b,x,y,z,r,high){
 const rot=(i,u,h,v)=>[[x+u,y+h,z+v],[x-v,y+h,z+u],[x-u,y+h,z-v],[x+v,y+h,z-u]][i]
 for(let i=0;i<4;i++){
  const p=(f,t)=>rot(i,(1-t*.94)*f*r,high*(.11*t+.89*t*t+.26*Math.pow(Math.abs(f),4)*(1-t)),r*(1-t*.94))
  for(let j=-8;j<8;j++){
   let f=j/8,g=(j+1)/8
   for(let n=0;n<4;n++){
    let t=n/4,w=(n+1)/4
    b.face(p(f,t),p(g,t),p(g,w),p(f,w),shade(tile,j%2===0?1.18:.96))
    if(n===0)b.line(p(f,t),p(g,t),r*.029,brass,r*.029,4)
   }
   if(j%2===0)for(let n=0;n<3;n++)b.line(p(f,n/3),p(f,(n+1)/3),r*.014,0x4c5c59,r*.01,4)
  }
  b.face(p(-1,0),p(1,0),rot(i,.66*r,-.156*r,.66*r),rot(i,-.66*r,-.156*r,.66*r),beams)
  b.strip([p(1,1),p(1,.63),p(1,.33),p(1,0),rot(i,r*1.07,high*.53,r*1.07)],[.6,.96,1.24,1.1,.16].map(v=>v*r/28),0x987441,5)
  const [xx,yy,zz]=rot(i,.87*r,0,.87*r)
  b.line([xx,yy,zz],[xx,yy-.24*r,zz],.36,brass)
  b.ball(xx,yy-.245*r,zz,r*.06,r*.092,r*.06,0xe45b25,6,4)
  b.line([xx,yy-.31*r,zz],[xx,yy-.42*r,zz],r*.018,0xf7b253)
 }
 b.line([x,y+high*.91,z],[x,y+high*1.28,z],r*.06,brass,.16)
}
function hall(b,x,y,z,r,h,side,open){
 let c=side===0?blue:side===1?red:0x854825
 b.bar(x,y,z,r*1.85,h*.12,r*1.85,beams)
 if(!open)b.bar(x,y+h*.41,z,r*1.27,h*.77,r*1.27,0xb19a76)
 for(let s of [-1,1]){
  for(let i=-2;i<=2;i++){
   for(let d=0;d<2;d++){
    const u=x+(d?s*.76:i*.38)*r,v=z+(d?i*.38:s*.76)*r
    b.line([u,y,v],[u,y+.9*h,v],r*.051,wood,r*.046,6)
    b.bar(u,y+.69*h,v,r*.13,h*.12,r*.13,brass)
    b.bar(u,y+.8*h,v,r*.27,h*.13,r*.27,verm)
    if(!open&&Math.abs(i)<2){
     let X=x+(d?s*.65:i*.38)*r,Z=z+(d?i*.38:s*.65)*r
     b.bar(X,y+h*.39,Z,r*(d?.055:.29),h*.4,r*(d?.29:.055),beams)
     for(let k=-1;k<=1;k++)b.bar(X+(d?0:k*r*.071),y+h*.4,Z+(d?k*r*.071:0),r*(d?.09:.033),h*.33,r*(d?.033:.09),brass)
    }
   }
  }
  for(let j=-4;j<=4;j++){
   b.bar(x+r*.92*s,y+.15*h,z+j*r*.23,1.1,h*.32,1.1,wood)
   b.bar(x+j*r*.23,y+.15*h,z+r*.92*s,1.1,h*.32,1.1,wood)
  }
  for(let [t,l] of [[.28,verm],[.7,c],[.89,beams],[.99,wood]]){
   const w=t>.8?2.04:1.93
   b.bar(x+r*.918*s,y+t*h,z,r*.062,h*(t===.7?.13:.066),w*r,l)
   b.bar(x,y+t*h,z+r*.918*s,w*r,h*(t===.7?.13:.066),r*.062,l)
  }
 }
 roof(b,x,y+h,z,1.27*r,r*.53)
}
function stone(b,x,y,z,r,h){
 const rand=random(23)
 b.rings([[0,r*1.52,r*1.52,x,z],[h,r*1.27,r*1.27,x,z],[h,0,0,x,z]],4,0x665b4c)
 for(let i=0;i<Math.ceil(h/5);i++){
  const hh=h/Math.ceil(h/5),d=y+(i+.5)*hh,w=r*(1.08-.18*(i+.5)*hh/h)
  for(let s of [-1,1])for(let j=0;j<5;j++){
   let a=w*((j+.5)*.4-1)
   const c=shade(0x8a8172,.78+.33*rand())
   b.bar(x+a,d,z+s*w,w*.395,hh*.96,1.32,c)
   b.bar(x+s*w,d,z+a,1.32,hh*.96,w*.395,c)
  }
 }
 for(let s of [-1,1])for(let i of [-1,0,1])for(let j of [.38,.68]){
  b.bar(x+s*r*(1.091-.18*j),y+h*j,z+r*.55*i,r*.15,5.8,1.66,0x2e2826)
  b.bar(x+r*.55*i,y+h*j,z+s*r*(1.091-.18*j),1.66,5.8,r*.15,0x2e2826)
 }
 b.bar(x,y+h,z,2.04*r,3,2.04*r,0x4d473d)
 b.bar(x,y+1.7+h,z,2.06*r,1.1,2.06*r,brass)
}
const flags=new Map()
function pennant(p,x,y,z,side,w,h,rot,txt){
 const id=side+txt
 if(!flags.has(id)){
  let c=document.createElement('canvas');c.width=128;c.height=320
  const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,128,0)
  const color=side===0?'#1a4e77':side===1?'#ab311d':'#472620'
  for(let [u,v] of [[0,'#1b1616'],[.19,color],[.32,'#281c1b'],[.6,color],[.92,color],[1,'#1d1414']])gr.addColorStop(u,v)
  g.fillStyle=gr;g.fillRect(0,0,128,320);g.lineWidth=6;g.strokeStyle='#e3b467';g.strokeRect(6,6,116,308)
  g.fillStyle='#ffde9d';g.font='bold 96px DFKai-SB,serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,64,137)
  g.beginPath();g.moveTo(20,221);g.lineTo(64,259);g.lineTo(108,221);g.stroke()
  const map=new T.CanvasTexture(c);map.anisotropy=4
  flags.set(id,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
 }
 let o=new T.Mesh(new T.PlaneGeometry(w,h),flags.get(id));o.rotation.y=rot;o.position.set(x,y,z);p.add(o);return o
}
function watch(p,side,parts,cracks){
 piece(p,'哨樓'+side,b=>{
  stone(b,0,0,0,23,60)
  hall(b,0,63,0,25,28,side,true)
  for(let s of [-1,1])b.bar(0,60,24*s,26,3,4,wood)
  b.line([0,104,0],[0,131,0],.69,brass)
 })
 for(let s of [-1,1])for(let j of [-1,1]){
  const o=piece(p,'角垛',b=>{b.bar(0,0,0,6,6,6,0x695d4e);b.bar(0,3,0,7,1.3,7,brass)},s*21,65,j*21)
  parts[j===1?0:1].push(o)
  cracks.push({p:[s*23,31,j*11],ry:s*Pi/2,size:17})
  pennant(p,s*25.2,45,j*12,side,10,31,s*Pi/2,side?'炎':'雲')
 }
 return pennant(p,0,118,0,side,9,23,-Pi/2,side?'炎':'雲')
}
function fort(p){
 piece(p,'中軍樓',b=>{
  stone(b,0,0,0,27,40)
  hall(b,0,42,0,37,32,2,false)
  hall(b,0,89,0,24,26,2,false)
  for(let s of [-1,1])for(let j of [-1,1]){
   stone(b,s*73,0,j*73,13.6,31)
   hall(b,s*73,33,j*73,16.5,21,2,true)
   b.bar(s*46,10.4,j*74,34,20,6,0x766451)
   b.bar(s*46,20.8,j*74,36,2,7,beams)
   for(let i=0;i<4;i++)b.bar(s*(33+8*i),23,j*74,4.75,6,6,0x8f806e)
   b.line([s*63,0,j*51],[s*63,76,j*51],.89,beams)
   b.bar(s*63,73,j*51,1.9,1.8,19,brass)
   b.line([s*63,75,j*51],[s*63,82,j*51],1.67,brass,0)
  }
 })
 for(let s of [-1,1]){
  pennant(p,27*s,54,0,2,15,36,s*Pi/2,'關')
  for(let j of [-1,1])pennant(p,s*63,54,j*51,2,15,37,s*Pi/2,'鎮')
 }
}
function palace(p,s,fl){
 p.clear()
 piece(p,'主城牆'+s,b=>{
  for(let j of [-1,1]){
   b.bar(0,13,j*74,154,26,8,0x796c57)
   b.bar(0,26,j*74,154,2,9,beams)
   for(let n=-8;n<=8;n++)b.bar(n*8,29,j*74,4.82,6,7,0x98886f)
   for(let t of [-1,1]){
    b.bar(74*t,13,j*49,8,26,56,0x7d705f)
    stone(b,73*t,0,j*73,14.3,29);hall(b,73*t,31,j*73,19,21,s,true)
   }
  }
 })
 const main=piece(p,'主城'+s,b=>{
  stone(b,0,0,0,36,18);hall(b,0,20,0,44,32,s,false);hall(b,0,69,0,28,28,s,false)
  hall(b,73,35,0,22,21,s,true)
  b.bar(74,31,0,15,8,61,wood)
  b.line([0,110,0],[0,145,0],.91,brass)
 })
 main.userData.roof=true
 fl.position.set(0,134,14);p.add(fl)
}
function point(p,k){
 if(k==='pass')piece(p,'關隘',b=>{hall(b,0,80,0,28,23,2,true);for(let j of [-1,1])roof(b,0,81,52*j,21,13)})
 if(k==='barr'||k==='stable'||k==='siege'||k==='mine'){
  piece(p,'營'+k,b=>{for(let s of [-1,1]){b.line([0,0,s*72],[0,63,s*72],1.2,beams);b.bar(0,58,s*72,1.4,1.7,19,brass)
   for(let i=0;i<16;i++){const v=i*5-38;b.line([v,0,s*69],[v,18+i%3,s*69],2.1,wood,1.25);b.line([v,18+i%3,s*69],[v,23+i%3,s*69],1.5,brass,0)}
   b.bar(0,14,s*68,82,2,4,beams)
  }})
  for(let s of [-1,1])pennant(p,-1,42,s*72,2,14,31,-Pi/2,{barr:'營',stable:'馬',siege:'械',mine:'礦'}[k])
 }
}
return {horizon,frame,paint,forest,soil,fort,palace,point,watch}
})()

