// 以同一關節為單位合併三角形，讓所有同型士兵共用網格
const HanKit=(()=>{
const T=THREE, Pi=Math.PI,V=T.Vector3, geometry=new Map(),colors=new Map(),blue=0x235488,red=0xb53221
const shade=(c,s)=>((Math.min(255,((c>>16)&255)*s)<<16)|(Math.min(255,((c>>8)&255)*s)<<8)|Math.min(255,(c&255)*s))
function rgb(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)}
const group=(p,x=0,y=0,z=0)=>{let a=new T.Group();p.add(a);a.position.set(x,y,z);return a}
const colorMat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:16,specular:0x0b0c0e})
class Shape{
 constructor(){this.pos=[];this.col=[]}
 tri(a,b,c,k,l=k,m=k){this.pos.push(...a,...b,...c);for(let i of [k,l,m]){const v=rgb(i);this.col.push(v.r,v.g,v.b)}}
 face(a,b,c,d,k,l=k){this.tri(a,b,c,k,k,l);this.tri(a,c,d,k,l,l)}
 rings(rows,n,col){
  let prev
  for(let [y,xr,zr=xr,x=0,z=0,c=col] of rows){
   let now=[]
   for(let i=0;i<n;i++){let a=2*Pi*(i+.5)/n;now.push([x+xr*Math.cos(a),y,z+zr*Math.sin(a)])}
   if(prev)for(let i=0;i<n;i++){let j=(i+1)%n;this.face(prev[i],now[i],now[j],prev[j],c)}
   prev=now
  }
 }
 ball(x,y,z,a,b,d,c,n=8,h=5){
  const rows=[]
  for(let i=0;i<=h;i++){let t=Pi*(i/h-.5);rows.push([y+b*Math.sin(t),a*Math.cos(t),d*Math.cos(t),x,z,shade(c,.82+.21*i/h)])}
  this.rings(rows,n,c)
 }
 bar(x,y,z,w,h,d,c){this.rings([[y-h/2,0,0,x,z],[y-h/2,w*.7071,d*.7071,x,z],[y+h/2,w*.7071,d*.7071,x,z],[y+h/2,0,0,x,z]],4,c)}
 line(a,b,r,c,s=r,n=6){
  const axis=new V().subVectors(new V(...b),new V(...a)).normalize(),u=new V().crossVectors(axis,Math.abs(axis.y)>.94?new V(1,0,0):new V(0,1,0)).normalize(),v=new V().crossVectors(axis,u)
  let A=[],B=[]
  for(let j=0;j<n;j++){let t=j*2*Pi/n;let f=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));A.push(new V(...a).addScaledVector(f,r).toArray());B.push(new V(...b).addScaledVector(f,s).toArray())}
  for(let j=0;j<n;j++){let k=(j+1)%n;this.face(A[j],A[k],B[k],B[j],c);this.tri(b,B[j],B[k],c);this.tri(a,A[k],A[j],c)}
 }
 strip(path,r,c,n=6){
  for(let i=1;i<path.length;i++)this.line(path[i-1],path[i],Array.isArray(r)?r[i-1]:r,c,Array.isArray(r)?r[i]:r,n)
 }
 finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));g.computeVertexNormals();g.computeBoundingSphere();return g
 }
}
function geo(key,fn){if(!geometry.has(key)){const b=new Shape;fn(b);geometry.set(key,b.finish())}return geometry.get(key)}
function piece(p,key,fn,x=0,y=0,z=0,mat=colorMat){
 let m=new T.Mesh(geo(key,fn),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m
}
function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
return {T,Pi,Shape,V,group,geo,piece,shade,random,colorMat,blue,red}
})()
