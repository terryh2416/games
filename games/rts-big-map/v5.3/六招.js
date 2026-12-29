// 演出只持有招式的顯示資料。每段合批一個網格，結束時連材質一併回收。
const Six=(()=>{
 const T=THREE,V=T.Vector3,{sin,cos,PI}=Math,TAU=PI*2,H=Valley.height
 const sat=x=>Math.min(1,Math.max(0,x)),ease=x=>sat(x)**2*(3-2*sat(x))
 const gold=0xffc664,ivory=0xfff8d5,ember=0xff5413,hot=0xffcc54
 const active=[],pushes=new Map()
 function prepare(e,h,b){
  if(e.hk==='gong'&&e.light)e.gold=b.boost>0
  const id=e.hk+e.key
  if(id==='gongh'&&e.id!==10)return
  const time={gongq:[e.last?.21:.14,.077],gongw:[.41,.29],gonge:[.39,.048],gongh:[.56,.39],junq:[.43,.145],junr:[.33,.01]}[id]
  if(!time)return
  e.move=id;e.dur=time[0];e.contact=time[1]
  if(id==='gongw'){e.shot=true;e.color=gold}
  if(id==='gongq'&&e.i)e.age=-.05 // core 在出招當步就遞減首段間隔，演出補齊兩拍各 150ms
  if(id==='gongq')e.color=[0x78ffce,0x6fe6ff,0x74ffac][e.i]
  if(id==='gonge'){e.x=h.fxX;e.z=h.fxY}
 }
 function drop(o){
  o.mesh.parent?.remove(o.mesh);o.mesh.geometry.dispose();o.mesh.material.dispose()
 }
 function reset(){
  active.forEach(drop);active.length=0;pushes.clear()
 }
 function start(scene,e){
  const span={gongw:e.S.dur,gonge:e.S.zoneT,junq:e.S.burnT,junr:e.S.wallT+.66}[e.move]||e.dur
  const cap=e.move==='junq'?16000:e.wall?12000:6000
  const g=new T.BufferGeometry()
  for(const [key,size] of [['position',3],['rgba',4]])g.setAttribute(key,new T.BufferAttribute(new Float32Array(cap*size),size).setUsage(T.DynamicDrawUsage))
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
   vertexShader:'attribute vec4 rgba; varying vec4 dye; void main(){dye=rgba;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec4 dye; void main(){gl_FragColor=dye;}',
   transparent:true,depthWrite:false,side:T.DoubleSide
  }))
  mesh.name=e.S.name;mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh)
  active.push({e,mesh,span,age:0});e.rec.geometry++
 }
 function frame(dt,cam,figs,enabled,tick,tps){
  for(let i=active.length-1;i>=0;i--){
   const o=active[i],{e,mesh,span}=o
   // 多個模擬步落在同一影格時，長效範圍仍跟著對局秒數。
   o.age=span>=3?Math.max(o.age+dt,(tick-1-e.tk)/tps):o.age+dt
   if(o.age>=span-1e-6){drop(o);active.splice(i,1);continue}
   const f=figs['h'+e.side]
   mesh.visible=enabled&&(e.move!=='gongw'||!!f?.visible)
   if(e.wall)e.frontAge=o.age
   if(mesh.visible)draw(o,cam,f)
  }
  for(const [key,p] of pushes)if((p.age+=dt)>.27)pushes.delete(key)
 }
 function contact(e,hits){
  if(!e.wall&&!(e.move==='gongq'&&e.last))return
  for(const h of hits)if(/^\d+$/.test(h.target)&&!h.lethal&&h.data.movable!==false){
   const {x,y}=h.data
   pushes.set(h.target,{x,y,age:Math.min(0,e.age),e})
  }
 }
 function unit(key,p){
  const q=pushes.get(key);if(!q)return false
  const {age,e,x,y}=q
  if(e.wall){
   // 前緣到達才帶動兵，最多跟行一次擊退距離，接回原本的位置。
   const c=cos(e.angle),s=sin(e.angle),d=(x-e.x)*c+(y-e.z)*s
   const front=Math.min(1,(e.frontAge||0)/e.S.wallT)*e.S.len
   const travel=Math.min(e.S.kb,Math.max(0,front-d+10)),k=ease((age-.17)/.09)
   p[0]=p[0]*k+(x+c*travel)*(1-k);p[1]=p[1]*k+(y+s*travel)*(1-k)
  }else{
   const k=ease((age-e.contact)/.13)
   p[0]=x+(p[0]-x)*k;p[1]=y+(p[1]-y)*k
  }
  return true
 }
 function travel(e,p){
  const q=ease(e.age/(e.move==='gonge'?.32:.26))
  if(q<1){
   p[0]=e.x+(e.tx-e.x)*q+(p[0]-e.tx)*q
   p[1]=e.z+(e.tz-e.z)*q+(p[1]-e.tz)*q
  }
 }
 function pose(e,a,b,w){
  if(e.move==='gongw'){
   w.phase=b<.28?'準備':'揮下';w.k=b<.28?ease(b/.21):ease((b-.28)/.13)
  }else if(e.move==='gongh'){
   const q=sat(b/.272),lift=sin(PI*q)
   a.waist.rotation.z=-TAU*ease(q)
   a.waist.position.y=12.8+4.9*lift**2
   for(const l of a.legs){l.hip.rotation.z+=lift*(1.45+l.s*.32);l.knee.rotation.z-=lift*1.42}
   w.phase=b<.31?'準備':'揮下';w.k=b<.31?ease((b-.21)/.1):ease((b-.31)/.15)
  }else if(e.move==='gonge'){
   const h=sin(PI*sat(b/.32))
   a.waist.position.y=12.8+8*h
   for(const l of a.legs){l.hip.rotation.z+=h*(.95+l.s*.54);l.knee.rotation.z-=h}
  }
 }
 function draw(o,cam,f){
  const {mesh,e,age:t,span}=o,{S,move,color:c}=e
  const g=mesh.geometry,{position,rgba}=g.attributes
  const C=cos(e.angle),D=sin(e.angle),team=e.side?0xff4652:0x59dfff
  let n=0,opacity=1
  const world=(x,y,z=0)=>{
   const X=e.x+x*C-z*D,Z=e.z+x*D+z*C
   return new V(X,H(X,Z)+y,Z)
  }
  function point(p,col,a){
   position.setXYZ(n,p.x,p.y,p.z);rgba.setXYZW(n++,(col>>16)/255,((col>>8)&255)/255,(col&255)/255,a*opacity)
  }
  function tri(a,b,d,col,k=1,end=col,fade=k){
   point(a,col,k);point(b,col,k);point(d,end,fade)
  }
  function quad(a,b,d,h,col,k=1,end=col,fade=k){
   tri(a,b,d,col,k,end,fade);tri(d,h,a,end,fade,col,k)
  }
  function rod(a,b,w,col,k=1,w2=w){
   const r=b.clone().sub(a).cross(cam.position.clone().sub(a)).normalize()
   quad(a.clone().addScaledVector(r,w),a.clone().addScaledVector(r,-w),b.clone().addScaledVector(r,-w2),b.clone().addScaledVector(r,w2),col,k)
  }
  function flare(p,w,col,k){
   const x=new V().setFromMatrixColumn(cam.matrixWorld,0),y=new V().setFromMatrixColumn(cam.matrixWorld,1)
   let prev=p.clone().addScaledVector(x,w)
   for(let j=1;j<=12;j++){
    const a=TAU*j/12,v=p.clone().addScaledVector(x,cos(a)*w).addScaledVector(y,sin(a)*w)
    tri(prev,v,p,col,0,col,k);prev=v
   }
  }
  function rim(x,r,width,col,k,phase=0,sweep=TAU,count=96){
   const pt=(a,d)=>world(x+d*cos(a),1.45,d*sin(a))
   for(let i=0;i<count;i++){
    const a=phase+i*sweep/count,b=a+sweep/count
    quad(pt(a,r),pt(b,r),pt(b,r-width),pt(a,r-width),col,k,col,k*.18)
   }
  }
  function field(x,r,col,k){
   // 兩條邊逐點取高度，內圈分層三角化，坡面沒有水平圓片。
   for(let i=0;i<64;i++){
    const at=(j,d)=>world(x+r*d*cos(j*TAU/64),.84,r*d*sin(j*TAU/64))
    for(let l=0;l<8;l++)quad(at(i,l/8),at(i+1,l/8),at(i+1,(l+1)/8),at(i,(l+1)/8),col,k*(.74+.24*sin(i*29+l*5+t*8)))
   }
   rim(x,r,9,col,.74);rim(x,r,2.2,team,.96)
  }
  function focus(){
   opacity=sat(span-t)
   f.updateMatrixWorld(true)
   const {off,wpn}=f.userData
   const p=(x,y,z=0)=>off.localToWorld(new V(x,y,z))
   const pulse=.88+.12*sin(t*11)
   for(const s of [-1,1]){
    let a=p(0,0)
    for(const [x,y] of [[1,7],[-.4,12],[-2.8,16],[-1.8,18]]){
     const b=p(x,y*s)
     rod(a,b,4,gold,.27*pulse);rod(a,b,1.25,hot,.98);rod(a,b,.43,ivory);a=b
    }
    flare(a,9,gold,.84)
   }
   for(const a of [p(0,0),wpn.getWorldPosition(new V())]){
    flare(a,21,gold,.84*pulse);flare(a,8,ivory,.96)
    for(let j=0;j<6;j++){
     const b=j*TAU/6+t*3,r=9+20*(1-sat(t/.25))
     const v=a.clone().add(new V(r*cos(b),r*sin(b),4*sin(b*2)))
     rod(v,v.clone().add(new V(0,2.7,0)),1.1,j===0?team:gold,.95,.06)
    }
   }
  }
  function volley(flip){
   const u=flip?(t-.292)/.234:t/(e.last?.177:.136),w=flip?1.48:e.last?1.78:1
   if(u<0)return
   opacity=sat((1.13-u)*5)
   const dist=flip?S.len:S.r,base=flip?S.dist:0
   const pt=v=>world(base+dist*v,flip?49+49*sin(PI*v):48+sin(PI*v)*(32+6*e.i)+e.i*5,
     flip?-15*(1-v*v):[1,-1,0][e.i]*Math.min(v*140,34)*(1-v*.6))
   const q=sat(u),tip=pt(q),tint=flip?c:e.last?gold:c
   for(let j=0;j<15;j++){
    const v=q-Math.min(q,.62)*j/15,r=1-j/15
    const a=pt(v),b=pt(v-Math.min(q,.62)/15)
    rod(a,b,10*w*r,c,.25*r);rod(a,b,3.6*w*r,tint,.96*r);rod(a,b,1.32*w*r,ivory,r)
   }
   flare(tip,flip?17:19*w,tint,.94)
   for(const s of [-1,1]){
    const wing=pt(Math.max(0,q-.115)).add(new V(-D*s*11*w,2,C*s*11*w))
    tri(tip,wing,pt(Math.max(0,q-.063)),tint,1,ivory)
    rod(tip,wing,1.6*w,ivory,1,.35)
    const angle=flip?0:s*S.fan*PI/360
    const edge=v=>world(base+v*dist*cos(angle),flip?33:19,flip?s*S.w/2:v*dist*sin(angle))
    rod(edge(Math.max(0,q-.51)),edge(q),.28,c,.8,2.1*w)
    rod(edge(Math.max(0,q-.19)),edge(q),.26,team,.93,.95*w)
   }
   if(!flip)rim(0,q*dist,6*w,c,.81,-S.fan*PI/360,S.fan*PI/180,32)
  }
  function retreat(){
   opacity=sat((span-t)*2)
   field(0,S.zoneR,c,.27)
   for(let i=0;i<18;i++){
    const a=i*2.39996,r=88*Math.sqrt((i+.5)/18)
    const x=r*cos(a),z=r*sin(a),h=17+6*cos(i*34)
    const base=world(x,0,z),tip=world(x-7,h+34*(1-sat(t/.17)),z+3)
    rod(base,tip,1.22,0x184739);rod(base,tip,.6,c)
    for(const s of [-1,1])tri(tip,tip.clone().add(new V(2,-7,0)),tip.clone().add(new V(1,-2,4*s)),c,.97,ivory)
    flare(base,8,c,.73)
   }
   for(let j=0;j<3;j++)rim(0,72+6*sin(t*6+j),4,ivory,.76,t*2+j*TAU/3,1.12,23)
   if(t<.36)for(const s of [-1,1])for(let j=0;j<14;j++){
    const p=q=>world(-q*S.dist,4+34*sin(q*PI),s*(9+14*sin(q*PI)))
    const q=sat(t/.32)*(j/14)
    rod(p(q),p(sat(t/.32)*(j+1)/14),.25+2.3*sin(j*PI/14),c,sat((.36-t)*8))
   }
  }
  // 共用火舌：彎折的外焰、偏移的內芯與捲起的餘燼。
  function flame(x,z,y,w,h,a,k=1){
   const sway=sin(a+t*15),v=cos(a+t*19)
   const pt=(dx,dy)=>world(x+dx*sin(a)*.47,y+dy*h,z+dx*cos(a))
   const l=pt(-w,0),r=pt(w,0),m=pt((sway*.57-.61)*w,.47),n=pt((sway*.57+.61)*w,.47)
   quad(l,r,n,m,ember,k,0xff8b16,k*.9)
   tri(m,n,pt(w*(sway*.72+v*.48),1),0xff8b16,k*.9,0xff3512,.39*k)
   tri(pt(-w*.6,.01),pt(w*.64,.01),pt(w*sway*.67,.63),ivory,k,hot,.7*k)
  }
  function fire(){
   const x=S.off,r=S.r,interval=S.burnT/S.burnN
   const phase=(t+.055)%interval,jump=Math.exp(-13*phase),ignite=ease(t/.144)
   if(t<.31)for(let i=0;i<7;i++){
    const a=i*2.4,d=r*.75*Math.sqrt(i/7),q=sat((t-i*.009)/.151)
    const at=v=>world(x+d*cos(a)-44*(1-v)+20*sin(v*PI),4+153*(1-v),d*sin(a)+16*sin(v*PI))
    const b=at(q),tail=at(Math.max(0,q-.44))
    opacity=sat((.31-t)*8)
    rod(tail,b,1,ember,.86,9);rod(tail,b,.5,hot,.96,4)
    flame(x+d*cos(a)-44*(1-q)+20*sin(q*PI),d*sin(a)+16*sin(q*PI),3+153*(1-q),8,21,a)
   }
   opacity=ignite
   field(x,r,c,.36+jump*.26)
   rim(x,r-3,4,hot,.75)
   for(let j=0;j<133;j++){
    const a=j*2.39996,d=(r-10)*Math.sqrt((j+.5)/133),h=5+2.7*sin(j*53+t*16)+3.2*jump
    const X=x+d*cos(a),Z=d*sin(a)
    flame(X,Z,.45,7+sin(a+t*9)*2,h,a)
    if(j%4===0)flare(world(X,4,Z),6,ember,.52)
   }
  }
  function wall(){
   const q=sat(t/S.wallT),front=q*S.len,w=S.w/2
   opacity=sat((span-t)/.66)
   for(let j=0;j<36;j++)for(let l=0;l<8;l++){
    const p=(i,k)=>world(i*front/36,.85,w*(k/4-1)*(.89+.09*sin(i*7+k*4)))
    quad(p(j,l),p(j,l+1),p(j+1,l+1),p(j+1,l),0x371e19,.23+.12*sin(j*42+l*7)+.09*cos(l*17-j))
   }
   if(t>S.wallT+1e-6)return
   opacity=1
   for(let i=0;i<20;i++){
    const z=(i/10-1)*w,Z=z+w/10
    const top=j=>52+7*sin(j*.9+t*18)+4*cos(j*2-t*21)
    for(const s of [-1,1]){
     const x=front+s*5
     quad(world(x,0,z),world(x,0,Z),world(x-9,top(i+1),Z),world(x-9,top(i),z),hot,.95,c,.69)
     quad(world(x+s,1,z),world(x+s,1,Z),world(x-3,17,Z),world(x-3,19,z),ivory,.98,hot,.52)
    }
    flame(front-10,z+2.75,26,i===0||i===19?2.3:5.8,45+14*sin(i*7+t*19),i*2.4)
    flame(front-12,z+2.75,3,i===0||i===19?2.3:6.7,36+15*sin(i*6+t*23),i*2.4+.7)
    const v=(i*.61+t*3)%1,a=world(front-18-33*v,37+54*v,z)
    rod(a,a.clone().add(new V(4*C,6,4*D)),1.45,hot,1-v,0)
    if(i%3===0)flare(world(front-13,33,z),Math.min(29,w-Math.abs(z)+3),ember,.54)
   }
   for(let s of [-1,1])rod(world(front,1,s*w),world(front-11,56,s*w),2,team,.94,.57)
  }
  switch(move){
   case 'gongw':focus();break
   case 'gongq':volley(false);break
   case 'gongh':volley(true);break
   case 'gonge':retreat();break
   case 'junq':fire();break
   case 'junr':wall();break
  }
  g.setDrawRange(0,n);position.needsUpdate=rgba.needsUpdate=true
 }
 return {reset,prepare,start,frame,travel,pose,unit,contact}
})()
