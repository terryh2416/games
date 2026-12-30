// 軍陣合併網格時依零件的局部座標鋪圖，不變更骨架、權重或動作。
const Weave=(()=>{
 const rows=[0,.11,.15,.28,.43,.58,.72,.83,.85,.94,.975,1]
 const clamp=x=>Math.max(0,Math.min(1,x))
 function dress(mat,hk){
  mat.map=Brocade.kit
  mat.userData.role=['meng','gong','jun'].indexOf(hk)
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
    #include <color_fragment>
    if(vUv.x>=0.){
     vec3 ink=texture2D(map,vUv).rgb;
     if(vUv.y>.5 && vUv.y<.75){
      float crest=smoothstep(.595,.795,ink.r);
      diffuseColor.rgb=mix(diffuseColor.rgb*ink*1.72,vec3(1.31,1.08,.73)*ink,crest*.92);
     }else diffuseColor.rgb*=ink;
    }`)
  }
 }
 function paint(role,id,p,i,uv,c,k){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),m=k*3
  const color=(Math.round(c[m]*255)<<16)|(Math.round(c[m+1]*255)<<8)|Math.round(c[m+2]*255)
  const tile=(cell,u,v,light=1,white=false)=>{
   uv[k*2]=(cell%3+.035+.93*clamp(u))/3
   uv[k*2+1]=1-(Math.floor(cell/3)+.035+.93*clamp(v))/4
   for(let j=m;j<m+3;j++)c[j]=(white?1:c[j])*light
  }
  uv[k*2]=-1
  if(id==='披風'){
   const j=Math.floor(i/66),r=Math.floor(i%66/6),a=i%6
   const U=(j+Number(a===2||a===4||a===5))/24,V=rows[r+Number(a===1||a===2||a===4)]
   if(color!==0xf5c477)tile(3+role,U,V,1.25)
   return
  }
  if(id==='頭盔'||id==='頸'){
   if(id==='頸'||[0xc9814f,0xd9935f,0xe0a273].includes(color)){
    tile(9+role,.5+z/4.3,(4.6-y)/6,role===0?1.35:1.15,true);return
   }
   if([0x231925,0x241a16,0x65402d,0x603d30,0xf2e9d6].includes(color)){
    tile(6,.5+z*.22,(2.5-y)*.14,1.44);return
   }
  }
  if(id==='羽扇'&&color!==0xb9803b){tile(8,.5+x/17,1-y/15,1.17,true);return}
  if(id==='長弓'||id==='節杖'||id==='兵器'){
   if(id==='兵器'&&(color===0x67808b||color===0xffe6b2)){
    tile(6,(x-21)/19,(5.8-y)/7.3,color===0x67808b?1.24:1.62,true)
   }else if(id==='長弓'||color===0x432824||color===0x4f241b){
    tile(7,id==='長弓'?.5+x/7:(x+14)/37,id==='長弓'?.5-y/37:.5+y/1.4,1.1,true)
   }else if(id==='節杖')tile(6,(x-16)/8,.5+y/4,1.4)
   return
  }
  if(id==='腿'||id.startsWith('鎖骨')){
   tile(2,.5+z/5,.25-y/9,1.18);return
  }
  const armor=id.endsWith('甲')
  if([0x263749,0x354a5c,0x596477,0x425162].includes(color)||role===2&&armor&&[0x235488,0xb53221].includes(color)&&y>1.6){
   const w=armor?10:5.6
   tile(role,.5+(Math.abs(x)>Math.abs(z)||armor?z:x)/w,armor?(y>0?(8.7-y)/7.1:-y/5):id==='頭盔'?(7.8-y)/8.5:(2.6-y)/8.6,[1.55,1.24,1.13][role],true)
  }else if(color===0x432824||color===0x703b26)tile(7,.5+z/5,.4-y/10,1.93)
 }
 // 原時長的受擊亮色仍保留貼圖與輪廓。
 const highlights=new WeakMap()
 function flash(mat){
  if(!highlights.has(mat)){
   const m=mat.clone()
   m.onBeforeCompile=mat.onBeforeCompile
   m.emissive.setRGB(.41,.32,.22)
   highlights.set(mat,m)
  }
  return highlights.get(mat)
 }
 return {dress,paint,flash}
})()