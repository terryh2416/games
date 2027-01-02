// 省幀：只減少每幀的重複計算，不改畫面、不碰規則。包住 Army.fit、Film.draw，放在 軍陣.js、修片.js、山林.js 之後載入。
// 1 人：不在鏡頭內（連影子也照不進鏡頭）的兵，這一幀不算關節、不畫；武將不套用
// 2 骨：兵的關節矩陣攤平成一條迴圈，直接由轉角算；關節樹不再被繪圖和陰影各走一遍
// 3 靜：位置、轉角、大小和父層都沒變的物件不重組矩陣
// 4 材：同樣外觀的兵，畫的那一刻共用一份材質；正在發亮、淡出的照用自己的
const Thrift=(()=>{
const T=THREE,ON={人:1,骨:1,靜:1,材:0}
const P3=T.Object3D.prototype

if(ON.靜){
 const old=P3.updateMatrix
 P3.updateMatrix=function(){
  const p=this.position,q=this.quaternion,s=this.scale,c=this._still
  if(c&&c[0]===p.x&&c[1]===p.y&&c[2]===p.z&&c[3]===q._x&&c[4]===q._y&&c[5]===q._z&&c[6]===q._w&&c[7]===s.x&&c[8]===s.y&&c[9]===s.z&&c[10]===this.parent)return
  const k=c||(this._still=new Array(11))
  k[0]=p.x;k[1]=p.y;k[2]=p.z;k[3]=q._x;k[4]=q._y;k[5]=q._z;k[6]=q._w;k[7]=s.x;k[8]=s.y;k[9]=s.z;k[10]=this.parent
  old.call(this)
 }
}

const nop=()=>{}
function syncMatrix(){this.quaternion.setFromEuler(this.rotation,false);P3.updateMatrix.call(this)}
function flatten(body){
 const list=[]
 for(const top of body.children){
  let plain=true;top.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints||o.isSprite||o.isLight||o.rotation.order!=='XYZ')plain=false})
  if(!plain)continue
  top.traverse(o=>list.push(o));top.visible=false;top._flat=true
 }
 if(!list.length)return
 for(const o of list){o.rotation._onChange(nop);o.updateMatrix=syncMatrix}
 const skels=new Set();body.children.forEach(o=>{if(o.isSkinnedMesh)skels.add(o.skeleton)})
 for(const k of skels){
  k.stale=true
  k.update=function(){   // 軍陣.js 的骨頭反矩陣都是單位矩陣，骨頭矩陣就是關節的世界矩陣
   if(!this.stale)return
   this.stale=false
   const out=this.boneMatrices,b=this.bones
   for(let i=0,k=0;i<b.length;i++){const e=b[i].matrixWorld.elements;out[k]=e[0];out[k+1]=e[1];out[k+2]=e[2];out[k+4]=e[4];out[k+5]=e[5];out[k+6]=e[6];out[k+8]=e[8];out[k+9]=e[9];out[k+10]=e[10];out[k+12]=e[12];out[k+13]=e[13];out[k+14]=e[14];out[k+15]=1;k+=16}
   if(this.boneTexture)this.boneTexture.needsUpdate=true
  }
 }
 body.updateMatrixWorld=function(force){
  if(this.matrixAutoUpdate)this.updateMatrix()
  if(this.matrixWorldNeedsUpdate||force){this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=false;force=true}
  for(let n=0;n<list.length;n++){
   const o=list[n],p=o.position,r=o.rotation,s=o.scale,w=o.parent.matrixWorld.elements,m=o.matrixWorld.elements
   const x=r._x,y=r._y,z=r._z,a=x?Math.cos(x):1,b=x?Math.sin(x):0,c=y?Math.cos(y):1,d=y?Math.sin(y):0,e=z?Math.cos(z):1,f=z?Math.sin(z):0
   const X=s.x,Y=s.y,Z=s.z
   const l0=c*e*X,l1=(a*f+b*e*d)*X,l2=(b*f-a*e*d)*X,l4=-c*f*Y,l5=(a*e-b*f*d)*Y,l6=(b*e+a*f*d)*Y,l8=d*Z,l9=-b*c*Z,lA=a*c*Z,u=p.x,v=p.y,t=p.z
   const w0=w[0],w1=w[1],w2=w[2],w4=w[4],w5=w[5],w6=w[6],w8=w[8],w9=w[9],wA=w[10]
   m[0]=w0*l0+w4*l1+w8*l2;m[1]=w1*l0+w5*l1+w9*l2;m[2]=w2*l0+w6*l1+wA*l2
   m[4]=w0*l4+w4*l5+w8*l6;m[5]=w1*l4+w5*l5+w9*l6;m[6]=w2*l4+w6*l5+wA*l6
   m[8]=w0*l8+w4*l9+w8*lA;m[9]=w1*l8+w5*l9+w9*lA;m[10]=w2*l8+w6*l9+wA*lA
   m[12]=w0*u+w4*v+w8*t+w[12];m[13]=w1*u+w5*v+w9*t+w[13];m[14]=w2*u+w6*v+wA*t+w[14]
  }
  for(const k of skels)k.stale=true
  const ch=this.children;for(let i=0;i<ch.length;i++)if(!ch[i]._flat)ch[i].updateMatrixWorld(force)
 }
}

// 材質外觀完全一樣才共用
const shared=new Map()
function look(m){
 const out=[m.type,m.onBeforeCompile.toString(),m.customProgramCacheKey()]
 for(const k of Object.keys(m).sort()){
  const v=m[k];if(k==='uuid'||k==='id'||k==='version'||k==='name'||k==='_listeners'||typeof v==='function')continue
  out.push(k+'='+(v&&v.isTexture?v.uuid:JSON.stringify(v)))
 }
 return out.join('|')
}
function share(m){
 const key=look(m);let s=shared.get(key)
 if(!s){s=m.clone();s.onBeforeCompile=m.onBeforeCompile;s.customProgramCacheKey=m.customProgramCacheKey;s.skinning=m.skinning;shared.set(key,s)}
 return s
}

const fit=Army.fit
Army.fit=function(root){
 const out=fit.apply(this,arguments),u=root.userData
 if(u.rig&&!u.rig.H){
  if(ON.骨)flatten(u.body)
  root.updateMatrixWorld=function(force){if(!this._off)P3.updateMatrixWorld.call(this,force)}
  root._skins=u.body.children.filter(o=>o.isSkinnedMesh&&!Array.isArray(o.material)).map(o=>({o,own:o.material,pub:null}))
 }
 return out
}

const view=new T.Frustum(),pv=new T.Matrix4(),ball=new T.Sphere(),hid=[],lent=[],stats={off:0,shown:0}
const draw=Film.draw
Film.draw=function(r,scene,cam){
 cam.updateMatrixWorld();view.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 hid.length=lent.length=0;stats.shown=0
 for(const g of scene.children.slice()){
  const still=g.position.lengthSq()===0&&g.scale.x===1&&g.quaternion._w===1
  for(const f of g.children){
   if(!f._skins)continue
   if(ON.人&&still&&f.visible){   // 球把人、被打飛的高度和影子落點都包進去
    ball.center.copy(f.position);ball.center.y+=30;ball.radius=170*Math.max(1,f.scale.x)+3*Math.abs(f.userData.body.position.y)
    if(!view.intersectsSphere(ball)){f._off=true;f.visible=false;hid.push(f);continue}
   }
   stats.shown++
   if(ON.材)for(const k of f._skins){
    const m=k.own,e=m.emissive
    if(k.o.material!==m||m.transparent||m.opacity!==1||e&&(e.r||e.g||e.b))continue
    if(!k.pub)k.pub=share(m)
    if(!k.pub.color.equals(m.color))continue
    k.o.material=k.pub;lent.push(k)
   }
  }
 }
 stats.off=hid.length
 try{return draw.apply(this,arguments)}
 finally{
  for(const f of hid){f._off=false;f.visible=true}
  for(const k of lent)k.o.material=k.own
 }
}
return {stats,ON}
})()
