
// 正面＝本地 +X。碰撞沿用 core（主堡 r 60、塔 r 26），城牆外緣 54、塔基外緣 24 對著它做。
const 城樓=(()=>{
const T=THREE,{Shape,random}=HanKit
const C={brick:0xe6d8bd,brickLo:0xa8967a,course:0xf2e6cc,tile:0x8b9397,tileHi:0xa7afb1,ridge:0x6c7378,red:0xa93a25,redDk:0x74281b,wood:0x7a4e30,woodDk:0x4a2e1e,paper:0xf0d59a,gold:0xd6a441,iron:0x35302c,ash:0x3a302a}
const TEAM=[0x2f5fb4,0xb5301f],TEAM_DK=[0x21437f,0x84231a]
const mix=(a,b,t)=>{const f=s=>Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s;return f(16)|f(8)|f(0)}
const dim=(c,s)=>HanKit.shade(c,s)
const lerp=(a,b,t)=>a+(b-a)*t

// ---- 貼圖 ----
function tex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
let mats
function materials(){
 if(mats)return mats
 const r=random(4701)
 const brick=tex(512,512,(g,w,h)=>{   // 城磚：16 皮、錯縫，帶風化斑和夯土色
  g.fillStyle='#a99a80';g.fillRect(0,0,w,h)
  for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
   const x=i*64+(j%2)*32,y=j*32,v=206+r()*40,k=r()
   g.fillStyle=`rgb(${v|0},${(v-5-k*7)|0},${(v-15-k*17)|0})`;g.fillRect(x+1.5,y+1.5,61,29)
   g.fillStyle='rgba(255,250,235,.20)';g.fillRect(x+1.5,y+1.5,61,3);g.fillStyle='rgba(60,42,25,.16)';g.fillRect(x+1.5,y+26,61,4.5)
   if(k>.8){g.fillStyle='rgba(90,70,48,.16)';g.fillRect(x+8+r()*20,y+5,14+r()*20,12)}
  }
  for(let i=0;i<46;i++){g.fillStyle=`rgba(96,76,50,${.03+r()*.05})`;g.beginPath();g.ellipse(r()*w,r()*h,14+r()*50,10+r()*26,r()*3,0,7);g.fill()}
 })
 const tile=tex(128,128,(g,w,h)=>{    // 板瓦的橫向搭接；筒瓦的壟是真的幾何
  g.fillStyle='#d5d5d2';g.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=16){g.fillStyle='rgba(20,22,26,.42)';g.fillRect(0,y,w,3);g.fillStyle='rgba(255,255,255,.22)';g.fillRect(0,y+3,w,3)}
  for(let i=0;i<60;i++){g.fillStyle=`rgba(50,55,45,${r()*.16})`;g.fillRect(r()*w,((r()*8)|0)*16+3,6+r()*12,13)}
 })
 const lam=o=>new T.MeshLambertMaterial(Object.assign({color:0xffffff,vertexColors:true,side:T.DoubleSide},o))
 return mats={brick:lam({map:brick}),tile:lam({map:tile}),wood:lam({}),cloth:TEAM.map(c=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))}
}

// ---- 幾何 ----
const UV={brick:30,tile:9,wood:20}
class Build{
 constructor(seed){this.b={};this.m=null;this.r=random(seed||7)}
 tri(k,a,b,c,ca,cb=ca,cc=ca){
  const o=this.b[k]||(this.b[k]={pos:[],col:[],uv:[]}),e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
  const n=[Math.abs(e[1]*f[2]-e[2]*f[1]),Math.abs(e[2]*f[0]-e[0]*f[2]),Math.abs(e[0]*f[1]-e[1]*f[0])],S=UV[k]||20
  for(const [p,q] of [[a,ca],[b,cb],[c,cc]]){
   let u,v
   if(k==='tile'){if(n[0]>n[2]){u=p[2];v=p[0]}else{u=p[0];v=p[2]}}
   else if(n[1]>n[0]&&n[1]>n[2]){u=p[0];v=p[2]}else if(n[0]>n[2]){u=p[2];v=p[1]}else{u=p[0];v=p[1]}
   o.uv.push(u/S,v/S)
   let w=p;if(this.m){const t=new T.Vector3(...p).applyMatrix4(this.m);w=[t.x,t.y,t.z]}
   o.pos.push(w[0],w[1],w[2]);o.col.push(((q>>16)&255)/255,((q>>8)&255)/255,(q&255)/255)
  }
 }
 quad(k,a,b,c,d,lo,hi=lo){this.tri(k,a,b,c,lo,lo,hi);this.tri(k,a,c,d,lo,hi,hi)}   // a,b 在下、c,d 在上
 // 收分方台：下半寬 x0,z0 → 上半寬 x1,z1
 frus(k,x,z,y0,y1,x0,z0,x1,z1,lo,hi=lo,caps=3){
  const p=[[-1,-1],[1,-1],[1,1],[-1,1]],A=p.map(q=>[x+q[0]*x0,y0,z+q[1]*z0]),B=p.map(q=>[x+q[0]*x1,y1,z+q[1]*z1])
  for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(k,A[i],A[j],B[j],B[i],lo,hi)}
  if(caps&1)this.quad(k,B[0],B[1],B[2],B[3],hi);if(caps&2)this.quad(k,A[0],A[1],A[2],A[3],lo)
 }
 box(k,x,y,z,w,h,d,c,c2=c){this.frus(k,x,z,y-h/2,y+h/2,w/2,d/2,w/2,d/2,c,c2)}
 cyl(k,x,z,y0,y1,r0,r1,n,c,c2=c){
  for(let i=0;i<n;i++){const a=i/n*6.28318,b=(i+1)/n*6.28318;this.quad(k,[x+r0*Math.cos(a),y0,z+r0*Math.sin(a)],[x+r0*Math.cos(b),y0,z+r0*Math.sin(b)],[x+r1*Math.cos(b),y1,z+r1*Math.sin(b)],[x+r1*Math.cos(a),y1,z+r1*Math.sin(a)],c,c2)
   this.tri(k,[x,y1,z],[x+r1*Math.cos(a),y1,z+r1*Math.sin(a)],[x+r1*Math.cos(b),y1,z+r1*Math.sin(b)],c2)}
 }
 ring(k,x,z,y,h,hx,hz,t,c){for(const s of [-1,1]){this.box(k,x+s*hx,y,z,t,h,hz*2+t,c);this.box(k,x,y,z+s*hz,hx*2-t,h,t,c)}}
 // 沿路徑的脊：左、上、右三面加兩頭
 spine(k,path,w,h,c){
  const L=[]
  path.forEach((p,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];let dx=b[0]-a[0],dz=b[2]-a[2];const d=Math.hypot(dx,dz)||1,W=Array.isArray(w)?w[i]:w,H=Array.isArray(h)?h[i]:h,nx=-dz/d*W/2,nz=dx/d*W/2
   L.push([[p[0]-nx,p[1]-.6,p[2]-nz],[p[0]-nx*.7,p[1]+H,p[2]-nz*.7],[p[0]+nx*.7,p[1]+H,p[2]+nz*.7],[p[0]+nx,p[1]-.6,p[2]+nz]])})
  for(let i=1;i<L.length;i++)for(let j=0;j<3;j++)this.quad(k,L[i-1][j],L[i][j],L[i][j+1],L[i-1][j+1],j===1?dim(c,1.15):c)
  for(const e of [L[0],L[L.length-1]])this.quad(k,e[0],e[3],e[2],e[1],c)
 }
 // ---- 屋頂：四坡，簷口翹角，坡面內凹；hx,hz 簷口半寬，tx,tz 收到的半寬 ----
 roof(o){
  const {x:X=0,z:Z=0,y:Y,hx,hz,tx,tz,rise,lift=4,step=3.1}=o
  const at=(face,a,v)=>{   // face 0:+x 1:-x 2:+z 3:-z；a＝沿簷口的位置
   const A0=face<2?hz:hx,A1=face<2?tz:tx,D0=face<2?hx:hz,D1=face<2?tx:tz,H=lerp(A0,A1,v)||1e-6,t=Math.min(1,Math.abs(a)/H),k=Math.pow(t,4)*(1-v)*(1-v),e=lift*.55*k
   const D=lerp(D0,D1,v)+e,L=a+Math.sign(a)*e,y=Y+rise*(.42*v+.58*v*v)+lift*k,s=face%2?-1:1
   return face<2?[X+s*D,y,Z+L]:[X+L,y,Z+s*D]
  }
  const down=(p,d)=>[p[0],p[1]-d,p[2]],nv=5
  for(let f=0;f<4;f++){
   const A0=f<2?hz:hx,A1=f<2?tz:tx,nu=14
   for(let i=0;i<nu;i++){
    const u0=i/nu*2-1,u1=(i+1)/nu*2-1,g=(u,v)=>at(f,u*lerp(A0,A1,v),v)
    for(let j=0;j<nv;j++){const v0=j/nv,v1=(j+1)/nv;this.quad('tile',g(u0,v0),g(u1,v0),g(u1,v1),g(u0,v1),dim(C.tile,.66),dim(C.tile,.84))}
    this.quad('wood',down(g(u0,0),1.7),down(g(u1,0),1.7),g(u1,0),g(u0,0),C.woodDk,C.wood)              // 封簷板
    this.quad('wood',down(g(u0,0),1.7),down(g(u1,0),1.7),down(g(u1,.45),2.2),down(g(u0,.45),2.2),C.redDk,dim(C.redDk,.6))   // 簷底
   }
   const n=Math.max(2,Math.round(A0*2/step)),st=A0*2/n
   for(let i=0;i<n;i++){                                    // 筒瓦壟＋瓦當
    const a=-A0+st*(i+.5),vm=Math.abs(a)<=A1?1:(A0-Math.abs(a))/(A0-A1),w=st*.27,h=1.05,c=dim(mix(C.tile,C.tileHi,this.r()),.93+this.r()*.12);let prev
    for(let j=0;j<=4;j++){const v=vm*j/4,q=[[-w,0],[-w*.55,h],[w*.55,h],[w,0]].map(([d,up])=>{const p=at(f,a+d,Math.min(v,.999));return[p[0],p[1]+up,p[2]]})
     if(prev)for(let m=0;m<3;m++)this.quad('tile',prev[m],prev[m+1],q[m+1],q[m],m===1?c:dim(c,.8))
     else this.quad('wood',[q[0][0],q[0][1]-1,q[0][2]],[q[3][0],q[3][1]-1,q[3][2]],q[2],q[1],dim(c,.72),c)
     prev=q}
    if(i%2===0){const p=at(f,a,.02),q=at(f,a*.985,.3),s=f<2?[0,0,.7]:[.7,0,0];for(const d of [-1,1])this.quad('wood',[p[0]+d*s[0],p[1]-3.1,p[2]+d*s[2]],[q[0]+d*s[0],q[1]-4,q[2]+d*s[2]],[q[0]+d*s[0],q[1]-2,q[2]+d*s[2]],[p[0]+d*s[0],p[1]-1.5,p[2]+d*s[2]],C.wood)
     this.quad('wood',[p[0]-s[0],p[1]-3.1,p[2]-s[2]],[p[0]+s[0],p[1]-3.1,p[2]+s[2]],[p[0]+s[0],p[1]-1.5,p[2]+s[2]],[p[0]-s[0],p[1]-1.5,p[2]-s[2]],C.gold)}   // 椽頭
   }
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){           // 戧脊，末端往上勾
   const p=[];for(let j=6;j>=0;j--){const q=at(sx>0?0:1,sz*lerp(hz,tz,j/6),j/6);p.push(q)}
   const e=p[p.length-1],q=p[p.length-2],l=Math.hypot(e[0]-q[0],e[2]-q[2])||1,dx=(e[0]-q[0])/l,dz=(e[2]-q[2])/l,k=Math.max(.6,Math.min(1,hx/26))
   p.push([e[0]+dx*1.8*k,e[1]+1.7*k,e[2]+dz*1.8*k],[e[0]+dx*2.9*k,e[1]+4.3*k,e[2]+dz*2.9*k])
   this.spine('tile',p,[2.2,2.2,2.2,2.2,2.2,2.1,2,1.6,.7].map(v=>v*k),[1.9,1.9,1.9,1.9,1.9,1.9,1.8,1.4,.6].map(v=>v*k),C.ridge)
  }
 }
 // 歇山上半：正脊沿 z，兩端山花、鴟吻
 gable({x:X=0,z:Z=0,y:Y,tx,tz,rise}){
  const W=tx+.6,L=tz+2.2,at=(s,v,z)=>[X+s*W*(1-v),Y+rise*(.72*v+.28*v*v),Z+z],n=Math.round(L*2/3.1),st=L*2/n
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)this.quad('tile',at(s,j/4,-L),at(s,j/4,L),at(s,(j+1)/4,L),at(s,(j+1)/4,-L),dim(C.tile,.7),dim(C.tile,.86))
   for(let i=0;i<n;i++){const z=-L+st*(i+.5),w=st*.27,c=dim(mix(C.tile,C.tileHi,this.r()),.93+this.r()*.12);let prev
    for(let j=0;j<=3;j++){const q=[[-w,0],[-w*.55,1.05],[w*.55,1.05],[w,0]].map(([d,u])=>{const p=at(s,j/3,z+d);return[p[0],p[1]+u,p[2]]});if(prev)for(let m=0;m<3;m++)this.quad('tile',prev[m],prev[m+1],q[m+1],q[m],m===1?c:dim(c,.8));prev=q}}
   for(const e of [-1,1]){
    this.spine('tile',[0,.33,.66,1].map(v=>at(s,v,e*(L-.8))),2.1,2,C.ridge)                                     // 垂脊
    for(let j=0;j<3;j++){const a=at(s,j/3,e*L),b=at(s,(j+1)/3,e*L);this.quad('wood',[a[0],a[1]-2.6,a[2]],[b[0],b[1]-2.6,b[2]],b,a,C.red,C.red)}   // 博風板
    this.tri('wood',[X,Y+.3,Z+e*(L-2)],[X+s*W*.96,Y+.3,Z+e*(L-2)],[X,Y+rise-1,Z+e*(L-2)],C.redDk,C.redDk,C.red)   // 山花
   }
  }
  for(const e of [-1,1]){this.box('wood',X,Y+rise*.5,Z+e*(L-.6),1.5,rise*.55,.7,C.gold);this.box('wood',X,Y+rise*.3,Z+e*(L-.6),4.4,1.3,.7,C.gold)}   // 懸魚
  const y=Y+rise;this.box('tile',X,y+1.4,Z,2.6,3.6,L*2-1,C.ridge,dim(C.ridge,1.2));this.box('tile',X,y+3.5,Z,3.4,.8,L*2,dim(C.ridge,1.25))
  for(const e of [-1,1])this.spine('tile',[[X,y+2,Z+e*(L-3.5)],[X,y+3,Z+e*(L-.6)],[X,y+5.6,Z+e*(L+.7)],[X,y+8.4,Z+e*(L-.5)],[X,y+9.8,Z+e*(L-2.8)]],[3.2,3.2,2.8,2,.8],[3,2.6,1.7,1.2,.5],dim(C.ridge,.9))   // 鴟吻
 }
 // ---- 木構一層：紅柱、檻牆、格子窗、彩帶、斗拱 ----
 storey({x=0,z=0,y,bx,bz,h,nx,nz,side,out=5}){
  this.frus('wood',x,z,y,y+h,bx-1.6,bz-1.6,bx-1.6,bz-1.6,C.redDk,C.woodDk,0)
  const low=h*.28,top=h-4.2,post=Math.max(1,h*.075)
  const wall=(n,half,put)=>{for(let i=0;i<n;i++){
    const w=half*2/n,c=-half+w*(i+.5),W=w-post*2-.4,mid=(low+top)/2,H=top-low
    put(c,low/2,W,low,.9,dim(C.red,.82));put(c,low,W+.6,.8,1.6,C.gold)
    put(c,mid,W,H,.5,C.paper);for(let j=0;j<=4;j++)put(c-W/2+W*j/4,mid,j%4?.45:.8,H,1.2,C.redDk);for(let j=1;j<4;j++)put(c,low+H*j/4,W,.45,1.1,C.redDk)}}
  for(const s of [-1,1]){
   wall(nz,bz,(a,b,w,hh,d,c)=>this.box('wood',x+s*(bx-.8),y+b,z+a,d,hh,w,c))
   wall(nx,bx,(a,b,w,hh,d,c)=>this.box('wood',x+a,y+b,z+s*(bz-.8),w,hh,d,c))
  }
  const posts=[];for(let i=0;i<=nz;i++)for(const s of [-1,1])posts.push([x+s*bx,z-bz+bz*2*i/nz,s,0]);for(let i=1;i<nx;i++)for(const s of [-1,1])posts.push([x-bx+bx*2*i/nx,z+s*bz,0,s])
  for(const [px,pz,sx,sz] of posts){
   this.cyl('wood',px,pz,y,y+h,post,post*.9,8,dim(C.red,.85),C.red);this.cyl('wood',px,pz,y,y+1.2,post*1.5,post*1.2,8,C.brickLo)
   for(let j=0;j<3;j++){const d=out*(.22+.2*j),q=1.1;this.box('wood',px+sx*d*.5,y+h-.5+j*1.3,pz+sz*d*.5,sx?d+2:1.5+j*1.9,q,sz?d+2:1.5+j*1.9,j%2?C.gold:C.wood)}   // 斗拱
  }
  this.ring('wood',x,z,y+h-2.6,2.4,bx,bz,1.5,TEAM_DK[side]);this.ring('wood',x,z,y+h-1.1,.6,bx,bz,1.9,C.gold);this.ring('wood',x,z,y+h-4.1,.6,bx,bz,1.9,C.gold)
 }
 rail(x,z,y,hx,hz,h,c=C.red){
  this.ring('wood',x,z,y+h,1.1,hx,hz,1.3,c);this.ring('wood',x,z,y+h*.5,.7,hx,hz,.8,dim(c,.8))
  const n=(a)=>Math.max(1,Math.round(a*2/7));for(const s of [-1,1]){for(let i=0;i<=n(hz);i++)this.box('wood',x+s*hx,y+h/2+.5,z-hz+hz*2*i/n(hz),1.2,h+1,1.2,c);for(let i=1;i<n(hx);i++)this.box('wood',x-hx+hx*2*i/n(hx),y+h/2+.5,z+s*hz,1.2,h+1,1.2,c)}
 }
 lantern(x,y,z,s,side){
  this.box('wood',x,y+4.2*s,z,.3,3*s,.3,C.iron);this.cyl('wood',x,z,y+2*s,y+2.8*s,1.5*s,1.1*s,8,C.gold)
  const c=TEAM[side];this.cyl('wood',x,z,y-2*s,y,1.3*s,2.3*s,8,dim(c,.95),dim(c,1.25));this.cyl('wood',x,z,y,y+2*s,2.3*s,1.4*s,8,dim(c,1.25),c);this.cyl('wood',x,z,y-2.7*s,y-2*s,1.1*s,1.4*s,8,C.gold);this.box('wood',x,y-4.4*s,z,.5*s,3.4*s,.5*s,C.gold)
 }
 // 城垛：方形，一圈；skip(x,z) 為真的地方不放
 merlons(hx,hz,y,skip){
  const put=(x,z,along)=>{if(skip&&skip(x,z))return;this.box('brick',x,y+3,z,along?3.2:6.6,6,along?6.6:3.2,C.brick,C.course);this.box('brick',x,y+6.5,z,along?4.2:7.4,1,along?7.4:4.2,dim(C.brickLo,1.02))}
  const line=(h,f)=>{const n=Math.round(h*2/10.4);for(let i=0;i<=n;i++)f(-h+h*2*i/n)}
  for(const s of [-1,1]){line(hz,a=>put(s*hx,a,true));line(hx,a=>{if(Math.abs(a)<hx-1)put(a,s*hz,false)})}
  for(const s of [-1,1]){this.box('brick',s*hx,y+1.1,0,2.6,2.2,hz*2,C.brick);this.box('brick',0,y+1.1,s*hz,hx*2,2.2,2.6,C.brick)}
 }
 out(parent,name,cast=true){
  const M=materials(),list=[]
  for(const k in this.b){const b=this.b[k],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();g.computeBoundingSphere();list.push([g,M[k]])}
  return list
 }
}
const cache=new Map()
function part(key,fn){if(!cache.has(key)){const b=new Build(key.length*31+7);fn(b);cache.set(key,b.out())}return cache.get(key)}
function put(parent,key,fn,chunk){for(const [g,m] of part(key,fn)){const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;if(chunk)o.userData.chunk=chunk;parent.add(o)}}

// ---- 旗：每面 8×3 格，照時間起伏；同一種共用一份幾何 ----
const cloths=new Map()
function cloth(key,flags){   // flags：{x,y,z,w,h,ax,az,amp} ax,az＝旗面往哪邊展開；hang＝上緣固定直垂
 if(cloths.has(key))return cloths.get(key).g
 const pos=[],base=[],idx=[]
 for(const f of flags){const o=pos.length/3,nx=8,ny=5
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny,cut=f.hang?(v===1?-Math.abs(u-.5)*6+1:0):(f.tail?-u*f.h*.18*(1-v*2):0);pos.push(f.x+f.ax*f.w*(f.hang?u-.5:u),f.y-f.h*v+cut,f.z+f.az*f.w*(f.hang?u-.5:u));base.push({f,u,v})}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=o+j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
 cloths.set(key,{g,base,rest:pos.slice()});return g
}
let lastWave=-1e9
function frame(now){
 if(now>=lastWave&&now-lastWave<33)return;lastWave=now
 for(const {g,base,rest} of cloths.values()){
  const p=g.attributes.position,t=now/1000
  base.forEach(({f,u,v},i)=>{const k=f.hang?v*v*.9:u*2.6*(f.amp||1),s=f.hang?Math.abs(Math.sin(t*1.5+v*2+f.z)):Math.sin(t*4.2-u*5+f.z+v*.7);p.array[i*3]=rest[i*3]+(f.hang?f.dx*k*s:f.az*k*s);p.array[i*3+2]=rest[i*3+2]+(f.hang?0:f.ax*k*s)})
  p.needsUpdate=true;g.computeVertexNormals()
 }
}

// ---- 主堡 ----
const H=44
function wall(b){
 const X0=52,X1=47,GW=12.5,SP=15,x=y=>lerp(X0,X1,y/H),lo=C.brickLo,hi=C.brick,at=y=>mix(lo,hi,Math.min(1,.25+y/H*.95))
 // 三面實牆，分三段做出由深到淺
 for(let j=0;j<3;j++){const y0=H*j/3,y1=H*(j+1)/3,a=x(y0),c=x(y1);for(const s of [-1,1])b.quad('brick',[-a,y0,s*a],[a,y0,s*a],[c,y1,s*c],[-c,y1,s*c],at(y0),at(y1));b.quad('brick',[-a,y0,-a],[-a,y0,a],[-c,y1,c],[-c,y1,-c],at(y0),at(y1))
  for(const s of [-1,1])b.quad('brick',[a,y0,s*GW],[a,y0,s*a],[c,y1,s*c],[c,y1,s*GW],at(y0),at(y1))}
 // 正面拱門
 const N=12,arch=i=>{const a=Math.PI*i/N;return[-GW*Math.cos(a),SP+GW*Math.sin(a)]},IN=9
 for(let i=0;i<N;i++){const [z0,y0]=arch(i),[z1,y1]=arch(i+1);b.quad('brick',[x(y0),y0,z0],[x(y1),y1,z1],[x(H),H,z1],[x(H),H,z0],at(22),at(H));b.quad('brick',[x(y0),y0,z0],[x(y1),y1,z1],[x(y1)-IN,y1,z1],[x(y0)-IN,y0,z0],dim(lo,.8),dim(lo,.5))
  const k=1.3,O=([z,y])=>[z*k,SP+(y-SP)*k],[a0,b0]=O([z0,y0]),[a1,b1]=O([z1,y1]),c=dim(C.brickLo,i%2?.98:.84),e=1.4   // 拱券石
  b.quad('brick',[x(y0)+e,y0,z0],[x(y1)+e,y1,z1],[x(b1)+e,b1,a1],[x(b0)+e,b0,a0],c);b.quad('brick',[x(b0),b0,a0],[x(b1),b1,a1],[x(b1)+e,b1,a1],[x(b0)+e,b0,a0],dim(c,.8));b.quad('brick',[x(y0)+e,y0,z0],[x(y1)+e,y1,z1],[x(y1)-1,y1,z1],[x(y0)-1,y0,z0],dim(c,.7))}
 for(const s of [-1,1]){b.quad('brick',[X0,0,s*GW],[X0-IN-1,0,s*GW],[x(SP)-IN-1,SP,s*GW],[x(SP),SP,s*GW],dim(lo,.7));for(let j=0;j<3;j++)b.box('brick',x(j*5+2.5)+.2,j*5+2.5,s*GW*1.15,2,4.6,GW*.3,dim(C.brickLo,j%2?.98:.84))}
 // 厚木門：兩扇、門釘、鐵箍、門環
 const D=X0-IN+1.2
 for(const s of [-1,1]){for(let i=0;i<3;i++)b.box('wood',D,13.8,s*(2.15+i*4.05),2.4,27.6,3.8,i%2?dim(C.redDk,1.18):C.redDk)
  for(let j=0;j<5;j++)for(let i=0;i<3;i++)b.box('wood',D+1.5,4.5+j*4.4,s*(2.3+i*3.7),1,1.25,1.25,C.gold)
  for(const y of [2,24.2])b.box('wood',D+1.2,y,s*6.2,.7,1.6,12,C.iron);b.box('wood',D+1.8,11,s*1.9,1,2.6,1.6,C.gold)}
 b.box('wood',D-1.3,14,0,.6,28,25,C.iron)
 b.box('brick',X0+1,.7,0,8,1.4,27,C.course)                                                                   // 門檻石
 // 勒腳、腰線、簷口線、女牆
 for(const s of [-1,1]){b.box('brick',0,2,s*X0,X0*2+2,4,2.4,lo);b.box('brick',s*X0,2,s>0?-33:0,2.4,4,s>0?38:X0*2+2,lo);if(s>0)b.box('brick',X0,2,33,2.4,4,38,lo)}
 b.ring('brick',0,0,H-1.2,2.4,X1+.4,X1+.4,2.6,C.course);b.ring('brick',0,0,H-4.4,1.2,X1+.6,X1+.6,1.2,dim(C.course,.9))
 b.quad('brick',[-X1,H,-X1],[X1,H,-X1],[X1,H,X1],[-X1,H,X1],dim(C.brick,.86))
 b.merlons(X1,X1,H,(x,z)=>Math.abs(x)>27&&Math.abs(z)>27)
 // 角樓的磚台（馬面）
 for(const sx of [-1,1])for(const sz of [-1,1]){const cx=sx*41,cz=sz*41;b.frus('brick',cx,cz,0,16,13.6,13.6,12.6,12.6,lo,at(16),0);b.frus('brick',cx,cz,16,47,12.6,12.6,11,11,at(16),C.brick,1);b.ring('brick',cx,cz,46.2,2.2,11,11,2,C.course);b.ring('brick',cx,cz,2,4,13.4,13.4,1.6,lo)}
 // 燈籠掛在門兩側的挑桿
 for(const s of [-1,1]){b.box('wood',x(31)+3,33,s*20,7,.9,.9,C.woodDk);b.lantern(x(31)+5.6,26.4,s*20,1.25,b.side)}
}
function hall(b){
 const s=b.side
 b.frus('brick',0,0,H,H+5,26,37,25,36,dim(C.brick,.8),C.course);b.rail(0,0,H+5,24,35,4.5)
 b.storey({y:H+5,bx:20,bz:30,h:21,nx:3,nz:5,side:s,out:7})
 b.roof({y:H+28,hx:33,hz:44,tx:16,tz:26,rise:9.5,lift:5})
 const y2=H+37.4;b.frus('wood',0,0,y2-2,y2+1.6,17.5,27.5,18.5,28.5,C.woodDk,C.wood);b.rail(0,0,y2+1.6,17.6,27.6,4)
 b.storey({y:y2+1.6,bx:14,bz:23,h:17.5,nx:2,nz:5,side:s,out:6})
 b.roof({y:y2+21.2,hx:26.5,hz:36.5,tx:12,tz:22,rise:8,lift:5});b.gable({y:y2+29.2,tx:12,tz:22,rise:11})
 for(const a of [-1,1])for(const c of [-1,1])b.lantern(a*30,H+20.5,c*24,1,s)
}
function corner(b){
 b.rail(0,0,47,10.4,10.4,3.4);b.storey({y:47,bx:7.6,bz:7.6,h:12.5,nx:1,nz:1,side:b.side,out:3.5})
 b.roof({y:61,hx:14.5,hz:14.5,tx:1.2,tz:1.2,rise:11.5,lift:3.6,step:2.9});b.cyl('tile',0,0,72,74.4,1.8,1.3,8,C.ridge);b.cyl('wood',0,0,74.2,77.6,1.5,.3,8,C.gold)
}
function base(side){
 const g=new T.Group(),M=materials(),k=side+'|',S=fn=>b=>{b.side=side;fn(b)}
 put(g,k+'wall',S(wall),'wall');put(g,k+'hall',S(hall),'hall')
 ;[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,c],i)=>{const q=new T.Group();q.position.set(a*41,0,c*41);g.add(q);put(q,k+'corner',S(corner),'corner'+i)})
 put(g,k+'poles',S(b=>{for(const z of [-28,28])for(const x of [44,-44]){b.cyl('wood',x,z,H,111,1,.7,6,C.woodDk,C.wood);b.cyl('wood',x,z,111,115,1.5,.2,6,C.gold)}}),'pole')
 const fl=[];for(const s of [-1,1]){for(const x of [44,-44])fl.push({x,y:108,z:s*28,w:21,h:15,ax:0,az:s,tail:1});fl.push({x:53.4,y:H-7,z:s*31.5,w:0,h:0,ax:0,az:1,hang:1,dx:0})}
 const f=new T.Mesh(cloth('base',fl.filter(q=>q.w)),M.cloth[side]);f.castShadow=true;f.userData.chunk='flag';g.add(f)
 return {g,flag:f}
}

// ---- 箭樓 ----
function tower(b){
 const s=b.side,at=y=>mix(C.brickLo,C.brick,Math.min(1,.25+y/46)),hw=y=>lerp(23,16.5,y/46)
 b.frus('brick',0,0,0,4,24.5,24.5,24.2,24.2,C.brickLo)
 for(let j=0;j<3;j++){const a=46*j/3,c=46*(j+1)/3;b.frus('brick',0,0,a,c,hw(a),hw(a),hw(c),hw(c),at(a),at(c),j===2?1:0)}
 b.ring('brick',0,0,45,2.6,16.8,16.8,2.4,C.course);b.ring('brick',0,0,20,1.4,hw(20)+.2,hw(20)+.2,1,dim(C.course,.9))
 for(const q of [-1,1]){   // 前後小門和箭孔
  b.box('wood',q*(hw(7)+.3),7.5,0,1.6,13,9.5,C.redDk);b.box('brick',q*(hw(14.5)+.4),15,0,2.2,2.2,13,C.course);for(const z of [-5.8,5.8])b.box('brick',q*(hw(7)+.5),7,z,2,14,2,C.course)
  for(const z of [-3,0,3])for(const y of [5,9.5])b.box('wood',q*(hw(y)+1.2),y,z,.9,1,1,C.gold)
  for(const a of [-7,7]){b.box('wood',q*(hw(33)+.1),33,a,.8,7,1.8,C.iron);b.box('wood',a,33,q*(hw(33)+.1),1.8,7,.8,C.iron)}
 }
 b.storey({y:46,bx:14,bz:14,h:20,nx:2,nz:2,side:s,out:9})
 // 射箭台：斜撐、台板、欄杆、四柱
 for(const sx of [-1,1])for(const sz of [-1,1]){b.spine('wood',[[sx*14,60,sz*14],[sx*20,71.5,sz*20]],1.8,1.8,C.woodDk);b.cyl('wood',sx*17.5,sz*17.5,76,106,1.45,1.3,8,dim(C.red,.85),C.red)
  b.box('wood',sx*17.5,104,sz*14.5,1.4,1.4,5,C.gold);b.box('wood',sx*14.5,104,sz*17.5,5,1.4,1.4,C.gold)}
 b.frus('wood',0,0,70,72.5,16,16,20,20,C.woodDk,C.wood);b.box('wood',0,74.3,0,41,3.8,41,C.wood,dim(C.wood,1.2));b.ring('wood',0,0,74.3,2.2,20.4,20.4,.8,TEAM_DK[s]);b.ring('wood',0,0,75.9,.6,20.5,20.5,1,C.gold)
 b.rail(0,0,76.2,18.8,18.8,6.2)
 b.ring('wood',0,0,106.2,2.2,17.5,17.5,1.6,TEAM_DK[s])
 b.roof({y:108,hx:25.5,hz:25.5,tx:1.6,tz:1.6,rise:15,lift:5});b.cyl('tile',0,0,122.5,125.4,2.4,1.7,8,C.ridge);b.cyl('wood',0,0,125.2,136,.7,.6,6,C.wood);b.cyl('wood',0,0,136,139,1.3,.2,6,C.gold)
 for(const q of [-1,1])for(const z of [-21,21])b.lantern(q*21,99,z,1,s)
}
function ruin(b){
 const r=b.r,top=[]
 b.frus('brick',0,0,0,4,24.5,24.5,24.2,24.2,C.brickLo)
 // 殘牆：四邊高低不齊
 const P=[];for(let f=0;f<4;f++)for(let i=0;i<6;i++){const a=-22.5+45*i/6;P.push(f===0?[22.5,a]:f===1?[-a,22.5]:f===2?[-22.5,-a]:[a,-22.5])}
 const h=P.map((p,i)=>9+r()*9+(i<5||i>20?8:0))
 P.forEach((p,i)=>{const j=(i+1)%P.length,q=P[j],k=(v,y)=>v*(1-y*.006),I=.76,c=mix(C.brickLo,C.brick,.55),A=[p[0],3,p[1]],B=[q[0],3,q[1]],D=[k(q[0],h[j]),h[j],k(q[1],h[j])],E=[k(p[0],h[i]),h[i],k(p[1],h[i])],in_=v=>[v[0]*I,v[1]-1.5,v[2]*I]
  b.quad('brick',A,B,D,E,C.brickLo,c);b.quad('brick',E,D,in_(D),in_(E),C.course);b.quad('brick',[A[0]*I,3,A[2]*I],[B[0]*I,3,B[2]*I],in_(D),in_(E),dim(C.brickLo,.55),dim(C.brickLo,.8))})
 b.quad('brick',[-20,7,-20],[20,7,-20],[20,7,20],[-20,7,20],dim(C.brickLo,.62))
 const turn=(x,y,z,a,c,d,fn)=>{b.m=new T.Matrix4().makeRotationFromEuler(new T.Euler(a,c,d)).setPosition(x,y,z);fn();b.m=null}
 // 斷柱、燒黑的樑
 for(const [x,z,a,d,l,c] of [[14,-13,.25,.1,17,C.red],[-13,12,-.3,.35,13,C.red],[-14,-12,.1,-.2,9,C.ash]])turn(x,7,z,a,0,d,()=>{b.cyl('wood',0,0,0,l,1.6,1.5,8,c,C.ash);b.cyl('wood',0,0,l,l+2.5,1.5,.3,5,C.ash)})
 for(const [x,y,z,ry,rz,l] of [[2,13,4,.5,.55,38],[-5,11,-5,2.1,.35,34],[10,8,14,1.3,.5,30]])turn(x,y,z,0,ry,rz,()=>{b.box('wood',0,0,0,l,2.4,2.4,C.woodDk,C.ash);b.box('wood',l*.3,0,0,2,3,3,C.gold)})
 // 塌下來的半片屋頂，斜靠殘牆
 turn(-9,7,13,.42,.35,.3,()=>b.roof({y:0,hx:17,hz:13,tx:2,tz:1.5,rise:8,lift:3.5}))
 for(let i=0;i<22;i++){const a=r()*6.28,d=17+r()*19,w=2.5+r()*4.5;turn(Math.cos(a)*d,1.2+r()*1.2,Math.sin(a)*d,r()*.7,r()*3,r()*.7,()=>i%3?b.box('brick',0,0,0,w*1.5,w*.8,w,C.brickLo,C.brick):b.box('tile',0,0,0,w*1.5,1.2,w,dim(C.tile,.8),C.tileHi))}
}
function makeTower(side){
 const M=materials(),up=new T.Group(),down=new T.Group(),S=fn=>b=>{b.side=side;fn(b)}
 put(up,side+'|tower',S(tower));put(down,'ruin',ruin)
 const flag=new T.Mesh(cloth('tower',[{x:0,y:134.5,z:0,w:16,h:8.5,ax:1,az:0,tail:1,amp:.6}]),M.cloth[side]);flag.castShadow=true;up.add(flag)
 const hang=new T.Mesh(cloth('hang',[-1,1].map(s=>({x:s*21.2,y:72.5,z:0,w:9,h:25,ax:0,az:1,hang:1,dx:s*1.6}))),M.cloth[side]);hang.castShadow=true;up.add(hang)
 return {up,ruin:down,flag}
}
return {base,tower:makeTower,frame,TOP:{base:150,tower:148}}
})()
