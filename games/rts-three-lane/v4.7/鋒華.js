// 單一動態網格，所有頂點都在世界空間。沿真實武器兩點鋪面，命中星芒和裂痕共用同一批。
const Edge38=(()=>{
 const T=THREE,V=T.Vector3,Y=new V(0,1,0),X=new V(1,0,0),Z=new V(0,0,1),tau=2*Math.PI
 const cap=24576,g=new T.BufferGeometry(),color=new T.Color(),right=new V(),up=new V(),eye=new V()
 function attr(k,d){let b=new T.BufferAttribute(new Float32Array(cap*d),d).setUsage(T.DynamicDrawUsage);g.setAttribute(k,b);return b}
 const pos=attr('position',3),rgba=attr('ink',4)
 const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
 vertexShader:'attribute vec4 ink; varying vec4 v; void main(){v=ink;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec4 v; void main(){gl_FragColor=v;}'})
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=4
 let n=0,time=0,blows=[],casts=[]
 const sat=x=>Math.min(1,Math.max(0,x)),add=(p,d,s)=>p.clone().addScaledVector(d,s)
 const dir=a=>new V(Math.cos(a),0,Math.sin(a)),floor=(p,h=1.4)=>new V(p.x,Valley.height(p.x,p.z)+h,p.z)
 function reset(scene){scene.add(mesh);mesh.visible=false;blows=[];casts=[];time=0}
 function dot(p,a){pos.setXYZ(n,p.x,p.y,p.z);rgba.setXYZW(n++,color.r,color.g,color.b,a)}
 function quad(a,b,c,d,col,o,t=o){
  if(n+6>cap)return
  color.setHex(col);dot(a,o);dot(b,o);dot(c,t);dot(c,t);dot(b,o);dot(d,t)
 }
 function line(a,b,w,c,o,end=0,t=o){
  const u=b.clone().sub(a).cross(eye.clone().sub(a)).normalize()
  quad(add(a,u,w),add(a,u,-w),add(b,u,end),add(b,u,-end),c,o,t)
 }
 function arc(p,r,a,span,w,col,o,h=0,steps=30){
  let old,outer
  for(let i=0;i<=steps;i++){
   const t=i/steps,d=dir(a+t*span),q=add(add(p,d,r),Y,h*t),edge=add(q,d,w*(.07+Math.sin(t*Math.PI)))
   if(i)quad(old,outer,q,edge,col,o*sat(t*5),o*sat(t*6))
   old=q;outer=edge
  }
 }
 function impact(p,kind,e,hero,first){
  if(blows.length>=22)return
  const grade=e.level==='必殺'?2:e.level==='重擊'?1:0
  blows.push({p,kind,grade,born:time,scale:(hero?1:.54)*(first?1:.62),a:Math.atan2(e.dir[1],e.dir[0])})
 }
 function burst(b,t){
  const {p,kind,grade:k,a}=b,metal=kind==='metal'||kind==='shield',wood=kind==='wood'
  const q=t/[.148,.252,.365][k],s=b.scale*[1,1.48,1.95][k],fade=1-q
  const c=metal?0xffb333:wood?0xc8955a:0xe34f2a,core=metal?0xfff8ca:wood?0xffdea0:0xffb887
  const pulse=sat(1-q*2.8)+(k===2?.55*Math.exp(-((q-.43)**2)*145):0)
  for(let i=0;i<[4,8,12][k];i++){
   const r=i*tau/[4,8,12][k]+.41+q*.16
   const d=right.clone().multiplyScalar(Math.cos(r)).addScaledVector(up,Math.sin(r))
   const v=add(p,d,s*(i%2?9:19)*(.69+q))
   line(p,v,s*(i%2?2.2:3.1),metal?0x994619:0x722e18,pulse*.85)
   line(p,v,s*(i%2?1.32:2.3),c,pulse)
   line(p,v,s*1.04,core,pulse)
  }
  const count=metal?9:wood?6:5
  for(let i=0;i<count+k*3;i++){
   const d=dir(a+Math.sin(i*37)*2.3);d.y=Math.cos(i*41)*.86+.37
   const x=add(p,d,s*(5+q*(13+i%5*5)));x.y-=q*q*9
   const y=add(x,d,s*(metal?10:wood?4:6)*fade)
   line(x,y,s*(metal?.61:wood?1.64:1.16)*fade,i%3?c:core,fade,wood?fade:0)
  }
  if(k){
   for(let j=0;j<k+1;j++)arc(p,(8+q*30)*s,a+j*tau/(k+1)+q,4.6/(k+1),s*2*fade,core,fade*.72,4,15)
  }
 }
 // 修 1：握點和刀身方向各自走平滑曲線，轉多少度就補多少段，刀尖、刀跟畫出來都是弧線；最前端剛好在刀尖上。
 const cr=(a,b,c,d,k)=>{   // 三次 B 樣條：轉角會磨圓；頭尾兩端用外推點，剛好落在真正的位置
  a=a||b.clone().multiplyScalar(2).sub(c);d=d||c.clone().multiplyScalar(2).sub(b);const m=1-k
  return new V().addScaledVector(a,m*m*m/6).addScaledVector(b,(3*k*k*k-6*k*k+4)/6).addScaledVector(c,(3*m*m*m-6*m*m+4)/6).addScaledVector(d,k*k*k/6)
 }
 const own=new T.Color(),ember=new T.Color(0xff5a1e),cream=new T.Color(0xfff6cf)
 function ribbon(a,b,o){   // 橫切面 5 點：外緣淡出、刀尖白熱、招式色、火紅、內緣淡出；越靠尾巴越細、越淡、白熱先退掉
  const cut=[-.05,0,.12,.45,1]
  const side=x=>{const h=x.a,w=.86*Math.pow(h,.85)*o.w
   return {p:cut.map(l=>x.tip.clone().lerp(x.heel,l*w)),al:[0,Math.pow(h,1.3),Math.pow(h,1.2)*.92,h*h*.5,0].map(v=>v*o.a),hot:sat(h*1.6-.45)}}
  const A=a.cut||=side(a),B=b.cut||=side(b)
  const put=(x,j)=>{color.copy(ember);if(j<3)color.copy(own).lerp(cream,j===1?x.hot*.9:j===0?0:x.hot*.25);dot(x.p[j],x.al[j])}
  for(let j=0;j<4;j++){if(n+6>cap)return;put(A,j);put(A,j+1);put(B,j);put(B,j);put(A,j+1);put(B,j+1)}
 }
 function blade(e,u){
  u.wpn.updateWorldMatrix(true,false)
  const at=(x,y)=>new V(x,y,0).applyMatrix4(u.wpn.matrixWorld)
  const tip=at(40,5.665),heel=at(23,1.6),grip=at(0,0),v=e.poseTime/e.contact,t=e.age-e.contact,k=e.level==='必殺'?2:e.level==='普通'?0:1
  const arr=e.edge??=[],life=[.106,.162,.21][k]
  if(v>.31&&t<.1&&(!arr.length||tip.distanceToSquared(arr.at(-1).tip)>.3))arr.push({tip,heel,grip,time})
  while(arr.length&&time-arr[0].time>life)arr.shift()
  if(!arr.length)return
  own.setHex(e.color)
  const look={w:Q42.is(e)?(e.enh?1.36:1.14):.8+.1*k,a:sat(1-(t-.055)/life)},ray=(s,q)=>s[q].clone().sub(s.grip),age=s=>sat(1-(time-s)/life)
  let prev=null
  for(let i=0;i+1<arr.length;i++){
   const b=arr[i],c=arr[i+1],a=arr[i-1],d=arr[i+2],R={}
   for(const q of ['tip','heel'])R[q]=[a,b,c,d].map(s=>s&&ray(s,q))
   const steps=Math.min(16,Math.max(3,Math.ceil(R.tip[1].angleTo(R.tip[2])/.1)))
   for(let j=i?1:0;j<=steps;j++){
    const z=j/steps,g=cr(a?.grip,b.grip,c.grip,d?.grip,z),x={a:Math.min(age(b.time+(c.time-b.time)*z),Math.pow((i+z)/(arr.length-1),.7))}
    for(const q of ['tip','heel']){const r=R[q],len=r[1].length()+(r[2].length()-r[1].length())*z;x[q]=cr(...r,z).setLength(len).add(g)}
    if(prev)ribbon(prev,x,look)
    prev=x
   }
  }
  if(e.done&&!e.rec.anchor)e.rec.anchor={part:'刀尖',point:tip.toArray(),at:e.age}
  line(heel,tip,1.18,0xffedaf,sat(1-t/life),.35)
  if([5,8,13,16,20].includes(e.id)&&t>=0)line(tip,add(tip,tip.clone().sub(heel),1.45),2,e.color,sat(1-t/life))
 }
 // 修 1：無雙不再罩整個畫面，改成腳下兩圈反向轉的光和身邊往上飄的火星
 let glow=[],near=[90,150]
 function aura(f){
  const p=new V(f.position.x,f.position.y+2.5,f.position.z)
  for(let i=0;i<3;i++){arc(p,29,time*3.2+i*tau/3,1.75,9,0xff7828,.8,0,16);arc(p,23,-time*4.1+i*tau/3,1.2,3.4,0xffe08a,.85,0,12)}
  for(let i=0;i<12;i++){
   const k=(time*1.15+i*.381)%1,q=add(add(p,dir(i*2.4+time*.8),17+5*Math.sin(i*3)),Y,k*64)
   line(q,add(q,Y,13*(1-k)+3),2*(1-k)+.5,i%2?0xff8a30:0xffdf86,sat(k*6)*(1-k)*.95,.2,0)
  }
 }
 function skill(e,t){
  const p=floor(new V(e.x,0,e.z)),a=e.angle,r=e.r,c=e.color,k=e.id,ult=e.level==='必殺',q=sat(t/.39),fade=1-q
  if(e.hk==='meng'&&([4,11,12,14,19].includes(k)||e.spin)){
   const range=Math.min(r||120,240),rad=range*(.26+.74*(1-(1-q)**3))
   for(let i=0;i<(ult?4:2);i++){
    const start=a+i*tau/(ult?4:2)+q*3.8,base=add(p,Y,9+i*6)
    arc(base,rad-i*5-1.6,start,Math.PI*1.11,11+i*2,0x953013,fade*.51,8)
    arc(base,rad-i*5,start,Math.PI*1.11,8+i*2,c,fade*.68,8)
    arc(base,rad-i*5,start+.1,3.2,2.1,0xfff5b9,fade,8)
   }
  }
  const f=dir(a),side=dir(a+Math.PI/2),center=floor(add(p,f,e.S.off||0))
  if(Q42.is(e)){
   // 接續實刃拖尾的扇面，左右往返。強化沿挑起和下劈兩個斜面收尖。
   const v=sat(t/(e.contact*(e.enh?1.39:1.16))),alpha=(1-v)**1.4
   if(!alpha)return
   if(e.hk==='gong'){
    // 踢開方向向前，正蹬用外擴的短弧，側踢用分叉的氣流
    const toe=e.boot||add(add(p,f,24),Y,21),o=e.hits.length?new V(...e.hits[0].pos):add(toe,f,r*.43)
    if(!e.enh){
     for(let j=0;j<2;j++){
      const l=r*(.52+.39*v)-j*9,start=add(p,Y,18+j*4)
      arc(start,l,a-.92,1.84,5-j*2,c,alpha*.85)
      arc(start,l,a-.92,1.84,1.6,0xfff1ca,alpha)
     }
    }else{
     for(let j=-2;j<=2;j++){
      const d=dir(a+j*.39),from=add(toe,d,5+v*19)
      const tip=add(add(p,d,r*(.73+.25*v)),Y,27+j*9)
      line(from,tip,4,c,.69*alpha);line(from,tip,1.4,0xfff5ce,alpha)
     }
    }
    for(let j=0;j<(e.enh?9:5);j++){
     const path=dir(a+Math.sin(j*11)*.98);path.y=.92*Math.cos(j*14)
     line(add(o,path,3+v*19),add(o,path,(j%2?17:28)*(1+v)),1.9,j%2?c:0xffebbe,alpha)
    }
    return
   }
   const sign=e.i?1:-1,span=e.S.fan*Math.PI/180
   const reach=r*(.66+.28*(1-(1-v)**3))
   let prev
   for(let j=0;j<=24;j++){
    const u=j/24,bell=Math.sin(u*Math.PI),d=dir(a+sign*span*(u-.5))
    const h=e.enh?(e.i?82-76*u:6+60*u):29+sign*(u-.5)*20
    const q=add(add(p,Y,h),d,reach),w=(e.enh?6:4.7)*bell
    if(prev){
     line(prev,q,w,0x862917,.6*alpha,w*.9)
     line(prev,q,w*.69,c,.9*alpha,w*.65)
     line(prev,q,w*.3,0xfff2cc,alpha,w*.25)
     if(e.enh)line(add(prev,Y,-7),add(q,Y,-7),w*.18,c,.74*alpha,w*.14)
    }
    prev=q
   }
   const hit=e.hits[0]
   if(hit){
    const o=new V(...hit.pos)
    for(let j=-2;j<=2;j++){
     const d=side.clone().multiplyScalar(sign).addScaledVector(Y,(e.enh?-sign:.23)+j*.33).normalize()
     line(add(o,d,v*17),add(o,d,(j===0?41:24)*(1+v)),j===0?2.7:1.3,j===0?0xfff7d2:c,alpha)
    }
   }
   return
  }
  const u=e.kind==='dv'?e.form+15:k
  if(e.hk==='meng'&&[9,17].includes(k)){
   for(let i=0;i<11;i++){
    const angle=a+i*tau/11,reach=(e.r||145)*(.77+.21*Math.cos(9*i))*Math.sqrt(q)
    let from=p
    for(let j=1;j<=5;j++){
     const end=floor(add(p,dir(angle+.09*Math.sin(i+j*5)),j*reach/5))
     line(from,end,3.4*fade,0x562e17,fade,1.8*fade)
     line(from,end,1.45*fade,0xffb340,fade,.54*fade)
     if(j===3)line(end,add(end,dir(angle+.63),23*q),1.25,0x522b1c,fade)
     from=end
    }
    const rock=add(from,Y,Math.sin(q*Math.PI)*(11+(i%4)*6))
    line(rock,add(rock,dir(angle),8*fade),4*fade,0x664530,fade,2*fade)
    arc(p,reach,angle,.5,5,c,fade*.72,0,6)
   }
  }
  if(e.hk==='gong'&&e.shot){
   const rain=[11,12,14,19].includes(u),circle=u===4||e.spin
   const number=rain?(ult?36:24):circle?14:[1,2,7,1,1,1,0,1,9,1,3,0,0,0,0,1,7,1,3][u]||1
   const span=e.fan||((e.S.fan||10)*Math.PI/180)
   e.rec.arrows=number;if(circle&&!e.rec.directions)e.rec.directions=Array.from({length:number},(_,i)=>a+i*tau/number)
   for(let i=0;i<number;i++){
    const angle=a+(circle?i*tau/number:number===1?0:(i/(number-1)-.5)*span)
    let d=dir(angle),tip,opacity,travel
    if(rain){
     const l=sat((t+e.lead-(i%6)*.027)/e.lead)
     const dest=floor(add(center,dir(i*2.4+a+e.i),Math.sqrt((i+.4)/number)*r*.97))
     d=add(new V(0,-1,0),f,.19).normalize()
     tip=add(dest,d,-(1-l)*(162+i%4*22));opacity=sat((.46-t)/.14)*sat(l*8);travel=l
    }else{
     const at=circle?.68:e.flight
     travel=t<=0?at*sat(1+t/e.lead):at+(1-at)*sat(t/.135)
     opacity=sat((.24-t)/.13)*sat(travel*9)
     let src=circle?add(p,Y,30):e.release||add(p,Y,30)
     const dst=add(add(circle?p:floor(new V(e.tx,0,e.tz)),d,r||180),Y,22)
     tip=src.clone().lerp(dst,.08+.92*travel)
     tip.y+=Math.sin(travel*Math.PI)*(circle?6:3)
     d=dst.sub(src).normalize()
    }
    opacity*=sat((Math.min(eye.distanceTo(tip),eye.distanceTo(add(tip,d,-(rain?44:61))))-near[0])/(near[1]-near[0]))   // 修 1：離鏡頭近的箭淡掉，飛行和判定不變
    if(opacity<=0)continue
    const tail=add(tip,d,-29),end=add(tip,d,-7),normal=d.clone().cross(eye.clone().sub(tip)).normalize()
    line(tip,add(tip,d,-(rain?44:61)),2.8,c,opacity*.84,0,0)
    line(tail,tip,.99,0x502616,opacity,.77)
    line(add(tail,normal,.78),add(tip,normal,.78),.38,0xffed99,opacity,.5)
    line(end,tip,2.65,0x2e4651,opacity)
    line(add(end,normal,1),tip,1.24,0xffffde,opacity)
    for(let sign of [-1,1])line(add(tail,normal,sign*2),add(tail,d,8),1.26,0xb83120,opacity)
    if(rain&&travel===1)line(tip,add(tip,Y,7),1.6,0xffcf61,opacity)
   }
   if(circle&&t>0)for(let j=0;j<7;j++)arc(p,r*sat(t/.135),a+j*tau/7,.78,3.6,c,.76*fade,0,10)
  }
  if(e.hk==='jun'){
   if(u===13)for(let j=0;j<8;j++){
    const a=j*tau/8+q,rad=r*.44*Math.sqrt(q)
    arc(p,rad,a,.65,5,0x58ebc8,fade,6,12)
    const v=add(p,dir(a),rad)
    line(v,add(v,Y,25+q*34),3,0xfff0a2,fade)
   }
   if([8,16].includes(u)){
    for(let j=0;j<3;j++){
     const v=sat((t-j*.051)/.18)
     if(!v||v===1)continue
     const foot=add(center,dir(j*2.1),j*21)
     let from=foot
     for(let i=1;i<=11;i++){
      const next=add(add(foot,Y,i*17),dir(i*43+j*6),i===11?0:7+i*.84)
      line(from,next,4,0x523bc0,1-v,3);line(from,next,1.72,0xdfffff,1-v*v,1.24)
      if(i%3===0)line(from,add(add(from,side,36*Math.sin(i)),Y,-25),1.39,0x8ddfff,1-v)
      from=next
     }
    }
    arc(center,r*.8*q,a+q*3,tau,7,0x98ecff,fade)
   }
   if([9,17].includes(u)){
    for(let i=0;i<5;i++){
     const y=i*15,radius=(.19+.101*i)*r*(.58+.42*Math.sin(Math.PI*q)),angle=a+i*2+q*8
     arc(add(center,Y,y),radius,angle,4.6,8,c,fade*.89,27)
     arc(add(center,Y,y+2),radius+1,angle,4.3,2.3,0xe2ffff,fade,27)
     for(let j=0;j<4;j++){
      let v=angle+j*1.4,b=add(add(center,Y,y+7*j),dir(v),radius*1.22)
      line(b,add(b,dir(v+1.6),10),2,0x926a40,fade)
     }
    }
   }
   if(u===11||u===12||u===19){
    const head=sat(t/.285),len=e.S.len||420
    function spine(x){
     const l=head-x*.49
     return add(add(add(p,f,Math.max(0,l)*len),Y,32+13*Math.sin(l*12+e.i)),side,18*Math.sin(l*9+e.i*2))
    }
    let from=spine(0)
    for(let j=1;j<=26;j++){
     let x=j/26,next=spine(x),w=(1-x)*14+1
     line(from,next,w*1.3,0xa51c0c,fade*.77,w*.93)
     line(from,next,w,0xff7514,fade,w*.8)
     line(from,next,w*.37,0xffed89,fade,w*.29)
     line(next,add(add(next,Y,w*1.61),f,-w),w*.42,0xffb51c,fade)
     from=next
    }
    const jaw=spine(0)
    for(let sign of [-1,1]){
     const brow=add(jaw,side,sign*8)
     line(brow,add(add(brow,Y,24),f,-19),4,0xffdf61,fade)
     line(brow,add(add(brow,f,17),Y,2),6,0xc63509,fade,3)
     line(add(brow,Y,5),add(add(brow,Y,6),f,9),2.5,0xfffacc,fade)
     line(brow,add(add(brow,side,sign*19),f,-33),2,0xffba44,fade)
    }
   }
   if([6,20].includes(u)||u===14){
    const ring=u===14,span=ring?tau:(e.S.fan||140)*Math.PI/180
    for(let i=0;i<19;i++){
     const ray=dir(a+e.i*.61+span*(i/19-.5)),base=floor(add(p,ray,r*(.25+.74*Math.sqrt(q))))
     const end=add(add(base,Y,fade*(18+(i%5)*11)),ray,12)
     line(base,end,9*fade,0xc8320c,fade);line(base,end,4*fade,0xffcc43,fade)
    }
   }
  }
  if(t>=0&&(k===14||k===12&&e.hk==='jun')){
   for(let j=0;j<6;j++){
    const spin=a+j*tau/6+q*1.4
    arc(p,(r||185)*(.29+.66*q),spin,.88,ult?8:4,0xffdb78,fade*.8)
    if(ult)arc(add(p,Y,3),(r||185)*(.3+.68*q),spin,.92,4,c,fade*.88,21)
   }
  }
 }
 // 起手的光：大迴旋只有一圈橘光收進身體；極是白金色光線從四周吸進來，加一道往上長的光柱
 function charge(e,f){
  const v=sat(e.poseTime/e.contact),p=new V(f.position.x,f.position.y+2,f.position.z),o=sat(v*4)*(1-sat((v-.92)/.08)*.4)
  if(e.id===11){arc(p,62-38*v,v*5,tau*.8,7,e.color,o*.85,0,24);return}
  for(let i=0;i<16;i++){
   const d=dir(i*tau/16+.2),k=(v*1.7+i*.37)%1,far=96*(1-k)+12,q=add(add(p,d,far),Y,8+(i%4)*13+k*16)
   line(q,add(q,d,44*(1-k)+10),5.4,0xe0561a,o*(.35+.65*k),.6,0);line(q,add(q,d,34*(1-k)+8),2.8,i%2?0xffffff:0xffe27a,o,.3,0)
  }
  arc(p,92-60*v,v*7,tau*.47,11,0xffe9a0,o,0,20);arc(p,92-60*v,v*7+P2,tau*.47,11,0xff5a24,o,0,20)
  line(p,add(p,Y,40+130*v),15*v+3,0xff8a2a,o*.75,2,0);line(p,add(p,Y,30+120*v),6*v+1.5,0xffffff,o,.6,0)
 }
 // 極的落點：地裂、碎石往上噴、兩道先後的衝擊波、中央光柱。全部畫在真正打得到的圓裡（R＝規則半徑）
 function ultimate(e,t){
  if(t<0||e.hk==='jun')return
  const o=floor(add(new V(e.x,0,e.z),dir(e.angle),e.S.off||0),2),R=e.r,out=x=>1-(1-sat(x))**3,left=1-sat((t-.3)/.55),hot=1-sat(t/.42)
  for(let i=0;i<13;i++){                       // 地裂：留到 0.85 秒
   const a=i*tau/13+.17*Math.sin(i*7),len=R*(.72+.25*Math.abs(Math.sin(i*5)))*out(t/.13);let from=o
   for(let j=1;j<=6;j++){
    const end=floor(add(o,dir(a+.12*Math.sin(i*3+j*4)),len*j/6),2.2),w=(7-j)*.95+.6
    line(from,end,w*1.7,0x2b140c,left*.92,w*1.35);line(from,end,w*.62,hot>.35?0xfff0b0:0xff6a1e,left*(.35+.65*hot),w*.4)
    if(j===3||j===5)line(end,floor(add(end,dir(a+(i%2?.8:-.8)),R*.09*out(t/.16)),2.2),2.6,0x2b140c,left*.85,.5)
    from=end
   }
  }
  for(let i=0;i<26;i++){                       // 碎石和碎屑往上噴再落下
   const life=.5+(i%5)*.075,s=t/life;if(s>=1)continue
   const d=dir(i*2.399),r=R*(.12+.62*((i*.618)%1))*(1+.16*s),h=(70+(i*47%90))*4*s*(1-s),q=add(floor(add(o,d,r),3),Y,h),z=(i%3?5:9)*(1-s*.45)
   line(q,add(add(q,Y,z*1.3),d,z*.7),z*.72,0x3d2a1e,1,z*.42);line(add(q,Y,z*.5),add(add(q,Y,z*1.5),d,z*.6),z*.36,0xc79a62,.95,z*.2)
   if(s<.45)line(q,add(q,Y,-24*(1-s)),1.5,0xffb23a,.8*(1-s*2),.2,0)
  }
  for(let j=0;j<2;j++){                        // 第一道立刻，第二道晚 0.13 秒、比較高；兩道都停在 R
   const k=sat((t-j*.13)/.3);if(!k||k===1)continue
   const w=(j?20:13)*(1-k*.55),r=(R-w*1.1)*out(k),fade=1-k*k
   for(let n=0;n<4;n++){arc(add(o,Y,2+j*7),r,n*tau/4+j*.5,1.62,w,j?e.color:0xffffff,fade*.85,0,16)
    if(j)arc(add(o,Y,14),Math.max(0,r-9),n*tau/4+.9,1.5,w*.55,0xfff0b8,fade,16,16)}
  }
  arc(o,R-5,0,tau,4,0xffc04a,left*.55*sat(t/.2),0,48)   // 打得到的邊界
  if(hot>0){line(o,add(o,Y,235*out(t/.1)),24*hot,e.hk==='gong'?0x58c8ff:0xff6a22,hot*.55,7*hot,0);line(o,add(o,Y,215*out(t/.1)),9*hot,0xffffff,hot,2*hot,0)}
 }
 const P2=Math.PI
 function frame(cam,dt,flags,figs,live,cmd){
  mesh.visible=false;time+=dt;n=0
  if(!flags.enabled||!flags.flash){blows.length=casts.length=0;return}
  eye.copy(cam.position);right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1)
  for(let e of live){
   const f=figs['h'+e.side]
   if(!f?.visible||!e.poseTime)continue
   let before=n
   if((e.id===11||e.id===12)&&e.kind==='hv'&&!e.done&&e.posed)charge(e,f)
   if(!cmd&&e.hk==='meng'&&e.posed)blade(e,f.userData)
   if(Q42.is(e)&&e.hk==='gong'&&e.posed){
    const boot=f.userData.rig.legs[e.enh?0:1].foot
    e.boot=boot.localToWorld(new V(2,0,0))
   }
   if(e.shot&&e.posed){
    const bow=f.userData.off
    bow.updateWorldMatrix(true,false)
    if(!e.release||!e.started)e.release=new V().setFromMatrixPosition(bow.matrixWorld)
    if(e.done&&!e.rec.anchor)e.rec.anchor={part:'弓',point:e.release.toArray(),at:e.age}
   }
   if((e.done||e.shot&&e.started)&&!e.emitted){
    e.emitted=true
    if(e.shot){
     const first=e.hits[0]
     e.flight=first?Math.min(.94,Math.max(.26,Math.hypot(first.pos[0]-e.tx,first.pos[2]-e.tz)/(e.r||180))):Math.max(.26,Math.min(.94,(e.aim||e.r*.76)/e.r))
    }
    casts.push({e,born:time+(e.shot?e.contact-e.age:0)})
   }
   e.rec.geometry=Math.max(e.rec.geometry,(n-before)/6)
  }
  for(const id of glow)if(figs[id]?.visible)aura(figs[id])
  for(let i=casts.length-1;i>=0;i--){
   let {e,born}=casts[i],t=time-born
   if(t>(e.id===12?.86:.48)){casts.splice(i,1);continue}
   let before=n;skill(e,t);if(e.id===12)ultimate(e,t);e.rec.geometry=Math.max(e.rec.geometry,(n-before)/6)
  }
  for(let i=blows.length-1;i>=0;i--){
   const b=blows[i],t=time-b.born
   if(t>=[.148,.252,.365][b.grade])blows.splice(i,1);else burst(b,t)
  }
  if(n){for(let a of [pos,rgba]){a.updateRange.count=n*a.itemSize;a.needsUpdate=true}g.setDrawRange(0,n);mesh.visible=true}
 }
 return {frame,reset,impact,near,set glow(v){glow=v},get count(){return n},get blows(){return blows}}
})()