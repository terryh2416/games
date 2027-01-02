// 高度網格與模型共用相同三角面內插，保持原有平面通行規則。
const Valley=(()=>{
 const {T,Pi,random,geo,shade}=HanKit
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
 let groundGeo,alt,cols,rows,dx,dz,wind={value:0},focus={value:new T.Vector3()},cover={value:0},stats={}
 function land(w,h,map,towers,dist){
  if(groundGeo)return groundGeo
  cols=Math.round(w/12);rows=Math.round(h/12);dx=w/cols;dz=h/rows
  groundGeo=new T.PlaneGeometry(w,h,cols,rows).rotateX(-Pi/2)
  const p=groundGeo.attributes.position
  alt=new Float32Array(p.count)
  let high=0
  const keep=[...map.points.map(q=>[q.x,q.y,120]),...towers.map(q=>[q.x,q.y,55]),...map.base.map(q=>[...q,186])]
  for(let j=0;j<p.count;j++){
   const x=p.getX(j)+w/2,z=p.getZ(j)+h/2,d=dist(x,z)
   let k=smooth((d-43)/115)*smooth(Math.min(x,z,w-x,h-z)/80)
   for(let [a,b,r] of keep)k*=smooth((Math.hypot(x-a,z-b)-r)/70)
   const s=Math.sin(x*.013+z*.018)+.61*Math.sin(z*.034-x*.017)+.27*Math.cos(x*.054+z*.046)
   const hill=(.5+.5*Math.sin(x*.006+Math.sin(z*.01))*Math.sin(z*.0054))
   const y=k*(13+6.25*s+hill*hill*43)+smooth((d-32)/26)*(1-smooth((d-60)/90))*k*3.3
   alt[j]=y;p.setY(j,y);high=Math.max(high,y)
  }
  stats.maxHeight=high;groundGeo.computeVertexNormals();return groundGeo
 }
 function height(x,z){
  if(!alt||x<0||z<0||x>=dx*cols||z>=dz*rows)return 0
  let i=Math.floor(x/dx),j=Math.floor(z/dz),u=x/dx-i,v=z/dz-j,a=j*(cols+1)+i,b=a+cols+1
  return u+v<=1?alt[a]*(1-u-v)+alt[a+1]*u+alt[b]*v:alt[b+1]*(u+v-1)+alt[a+1]*(1-v)+alt[b]*(1-u)
 }
 function aim(ray,p){
  if(ray.direction.y>=-.001)return
  let step=7,far=Math.min(8800,(ray.origin.y+2)/-ray.direction.y),t=Math.max(0,(ray.origin.y-78)/-ray.direction.y)
  const gap=s=>{ray.at(s,p);return p.y-height(p.x,p.z)}
  for(;t<far+step;t+=step){
   if(gap(t)>0)continue
   let a=Math.max(0,t-step),b=t
   for(let i=0;i<12;i++){let m=(a+b)*.5;if(gap(m)>0)a=m;else b=m}
   ray.at(b,p);return {x:p.x,y:p.z}
  }
 }
 // 以枝條為中心散佈薄葉，樹冠由數層不同仰角的枝片組合。
 const textures={}
 function leaves(kind){
  if(textures[kind])return textures[kind]
  const c=document.createElement('canvas');c.width=c.height=256
  const g=c.getContext('2d'),r=random(kind?472:327)
  const stroke=(x,y,u,v,w,color)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=w;g.strokeStyle=color;g.stroke()}
  for(let n=0;n<35;n++){
   const a=r()*6.28,d=108*Math.sqrt(r()),x=127+d*Math.cos(a),y=131+d*Math.sin(a)*.79
   stroke(126,192,x,y,1.8,'#6e6044')
   for(let i=0;i<42;i++){
    const t=r()*6.28,rr=Math.sqrt(r())*32,X=x+rr*Math.cos(t),Y=y+rr*Math.sin(t)*.87
    const lum=Math.floor(Math.min(255,107+(.9-Y/256)*82+r()*83))
    g.fillStyle='rgb('+lum+','+lum+','+(lum*.91)+')'
    g.beginPath();g.ellipse(X,Y,3.4+r()*6,1.9+3*r(),t*.54,0,7);g.fill()
   }
  }
  const tex=textures[kind]=new T.CanvasTexture(c);tex.anisotropy=4;return tex
 }
 function crown(pine){
  const g=new T.BufferGeometry(),p=[],u=[],co=[],r=random(737+pine)
  function quad(x,y,z,a,b,w,h,c){
   for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
    p.push(x+s*w*Math.cos(a)-t*h*Math.sin(a)*Math.cos(b),y+t*h*Math.sin(b),z+s*w*Math.sin(a)+t*h*Math.cos(a)*Math.cos(b))
    u.push(.5+.5*s,.5+.5*t);let f=c*(1+.19*t);co.push(f,f,f)
   }
  }
  for(let i=0;i<(pine?21:15);i++){
   const t=i/(pine?21:15),a=i*2.4,rad=(pine?8:13)*(1-t*.88),x=Math.cos(a)*rad,z=Math.sin(a)*rad,y=20+t*(pine?39:21)+2*r()
   const w=(pine?10:10.7)*(1-t*(pine?.65:.18))*(.85+r()*.34)
   for(let k=0;k<3;k++)quad(x,y,z,a+k*2.09,k===2?.25:.92+r()*.63,w,w*(pine?.48:.79),.71+t*.52+.11*r())
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(co,3));g.computeVertexNormals()
  return g
 }
 const crowns=[]
 function forest(world,trees,map,dist,fogged){
  Veil.reset()
  const r=random(3874),obj=new T.Object3D(),oak=[],pine=[],grass=[],rocks=[],bush=[],fall=[]
  const trim=(x,z)=>map.points.every(q=>Math.hypot(x-q.x,z-q.y)>140)&&map.base.every(q=>Math.hypot(x-q[0],z-q[1])>172)&&map.towers.every(q=>Math.hypot(x-q.x,z-q.y)>38)
  function plant(x,z,s,t){if(map.study&&x>1010&&x<1900&&z>359&&z<855)return
   let f=Math.sin(x*.009+z*.014)+Math.sin(z*.007-x*.004)+r()*.77
   let conifer=r()<.25||f<-.65
   if(!conifer&&z>1800&&z<1980)f+=.64
   const color=conifer?(r()>.5?0x284d43:0x466553):f>1.46?0xcb4e1b:f>.91?0xda8127:f>.33?0xe2ad40:f>-.25?0x889440:0x486744
   ;(conifer?pine:oak).push([x,z,s,t,color,.82+.4*r()])
  }
  for(let [x,z,s,t] of trees)plant(x,z,s*(.78+r()*.56),t)
  for(let lane of map.lanes)for(let i=1;i<lane.length;i++){
   const [x,z]=lane[i-1],X=lane[i][0]-x,Z=lane[i][1]-z,D=Math.hypot(X,Z)
   for(let j=0;j<D;j+=2.2){
    let sign=r()>.5?1:-1,off=sign*(36+r()**2*140),a=x+(X*j-Z*off)/D,b=z+(Z*j+X*off)/D
    if(dist(a,b)<32||!trim(a,b))continue
    grass.push([a,b,.38+r()**2*1.31,r()*6.28,r()<.5?0xb2ab55:0xd4ab61,.6+r()*.93])
    if(r()<.22)bush.push([a,b,.13+r()*.28,r()*6.28,r()<.4?0xc86a1f:0x768739])
    if(r()<.105&&Math.abs(off)>86&&dist(a,b)>82)plant(a,b,.87+r()*1.12,r()*6.28)
    if(r()<.106&&Math.abs(off)>72){
     const s=.47+r()**2*2.1
     rocks.push([a,b,s,r()*1.1,0xb2a592,.58+r()*.74])
    }
    if(r()<.4)fall.push([a-sign*33,b-sign*(25+r()*25),.73+r(),r()*6.28,r()<.5?0xd67b21:0x9b491c])
   }
  }

  function skin(mat,tree,leaf,hide,veil){
   const base=fogged(mat).onBeforeCompile
   mat.onBeforeCompile=shader=>{
    base(shader)
    if(veil){
     shader.vertexShader='attribute float veil;varying float vVeil;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvVeil=veil;')
     shader.fragmentShader='varying float vVeil;\n'+shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*.9,vVeil);')
    }else if(leaf)shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a='+Film.LEAF+';')
    if(!tree)return
    Object.assign(shader.uniforms,{wind,focus,cover})
    shader.vertexShader='uniform float wind,cover; uniform vec3 focus;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 P=instanceMatrix[3].xyz;
     float branch=smoothstep(15.,55.,position.y);
     transformed.xz+=vec2(1.,.51)*branch*(sin(P.x*.18+wind*1.7+position.z*.09)+.46*sin(P.z+wind*2.7));`+(hide?`
     vec2 eye=cameraPosition.xz-focus.xz;
     float d=clamp(dot(P.xz-focus.xz,eye)/max(dot(eye,eye),1.),0.,1.);
     float width=length(P.xz-focus.xz-eye*d);
     transformed*=1.-cover*(1.-smoothstep(21.,52.,width));`:''))
   }
   mat.customProgramCacheKey=()=>'v45'+[tree,leaf,hide,veil].map(Number).join('')
   return mat
  }
  function batch(g,list,mat,sh=false,tree=false,leaf=null,kind=null){
   const a=new T.InstancedMesh(g,mat,list.length)
   a.frustumCulled=false;a.castShadow=sh;a.receiveShadow=true
   list.forEach(([x,z,s,t,c,h],i)=>{
    obj.position.set(x,height(x,z)-.04-(list===hedge?s*8:0),z);obj.rotation.y=t;obj.scale.set(s,s*(h||1),s);obj.updateMatrix()
    a.setMatrixAt(i,obj.matrix);a.setColorAt(i,new T.Color(c))
   })
   skin(mat,tree,!!leaf,tree&&!kind,false)
   world.add(a)
   if(kind)Veil.add(kind,world,a,ink=>{const m=(leaf||lit)();m.transparent=true;m.colorWrite=ink;m.depthWrite=!ink;return skin(m,tree,false,false,true)})
  }
  const lit=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const leafy=k=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:leaves(k),alphaTest:.41})
  const hedge=bush.map(v=>[...v,.49])
  for(const [i,list] of [oak,pine].entries()){
   const kind=Veil.kind(list,([x,z,s,,,h])=>{const y=height(x,z),k=s*(h||1);return {x,z,r:s*(i?16:20),lo:y+(i?13:14)*k,hi:y+(i?66:53)*k,tr:s*2.6+2}})
   batch(geo('幹03'+i,b=>{
    b.strip([[0,-3,0],[-1,10,0],[1,22,0],[0,32,1],[.4,i?58:40,0]],[2.66,1.73,1.27,.9,.17],0x604332,6)
    for(let k=0;k<9;k++){
     let a=k*2.4,d=(i?8:13)*(1-k*.066),x=Math.cos(a)*d,z=Math.sin(a)*d,y=21+k*(i?3.8:2.13)
     b.strip([[0,y-7,0],[x*.58,y-3,z*.6],[x,y,z]],[1,.68,.16],0x624430,4)
     if(k<5)b.line([0,4,0],[x*.53,-.5,z*.53],1.5,0x604332,.37,4)
    }
   }),list.map(v=>[...v.slice(0,4),0xffffff,v[5]]),lit(),true,true,null,kind)
   batch(crowns[i]??=crown(i),list,leafy(i),true,true,()=>leafy(i),kind)
  }
  batch(crowns[0],hedge,leafy(0),false,true,()=>leafy(0))
  const bank=Veil.kind(rocks,([x,z,s,,,h])=>({x,z,r:s*15,lo:height(x,z)-9,hi:height(x,z)+11*s*(h||1)}));bank.solid=true
  batch(geo('層岩03',b=>{
   for(let i=0;i<4;i++){
    let x=i*5-7,z=i%2*4,w=13-i*1.9,h=10-i*1.4
    b.rings([[-7,w,w*.85,x,z],[h*.48,w*.91,w*.71,x+1,z,0x615e5d],[h*.58,w*.93,w*.7,x+1,z,0x968d7f],[h,w*.8,w*.53,x+2,z,0x756f69],[h+.7,w*.74,w*.45,x+2,z,0xd1ba94],[h+1.1,0,0,x+2,z,0xaaa473]],7,0x6c6355)
   }
  }),rocks,lit(),true,false,null,bank)
  batch(geo('野芒03',b=>{
   for(let i=0;i<17;i++){
    let x=r()*13-6,z=r()*12-6,h=1.7+r()*7,q=1+r()*3
    b.tri([x-.41,-.7,z],[x+.46,-.7,z+.32],[x+q,h,z+.72],0x665332,0x736038,0xfff3c9)
    if(i<3)b.tri([x+q*.6,h*.68,z+.35],[x+q*1.1,h,z+.86],[x+q+1,h+1.39,z+.63],0xf7d3a7)
   }
  }),grass,lit())
  batch(geo('碎葉03',b=>{for(let i=0;i<7;i++){const x=r()*12,z=r()*16;b.tri([x,.24,z],[x+.46,.26,z+1],[x+1.55,.37,z+.18],0xecc983)}}),fall,lit())
  Object.assign(stats,{oak:oak.length,pine:pine.length,banks:rocks.length})
 }
 function frame(ms,h,overview){wind.value=ms*.001;cover.value=h&&!overview?1:0;if(h)focus.value.copy(h)}
 return {land,height,aim,forest,frame,stats}
})()

