// 只處理視聽，沒有 core 狀態或隨機數引用
const Pass=(()=>{
 const $=id=>document.getElementById(id), T=window.THREE
 const marks={
  meng:'M4 28L22 10M16 10L22 16M19 9L23 5L29 3L27 10L23 13Z M7 16L15 24M5 18L13 26',
  gong:'M5 5Q13 7 16 13Q22 17 27 27L5 5ZM6 26L28 4M21 5L28 4L27 11M5 21L6 26L11 27',
  jun:'M14 23L3 14L6 8L12 12L12 5L18 3L19 11L25 6L29 12L18 23ZM16 29L16 21M7 10L16 22L25 9M16 5L16 21'
 }
 function pick(o){
  const {selHero:k,selSq:q,selDiff:d,ctl:c,CFG,C,SQN,SQD,DIFF_N,DIFF_D,CTL_D,OPT,feelSet}=o
  const h=CFG.heroes[k],btn=(a,id,active,txt,title='')=>'<button data-'+a+'="'+id+'" aria-pressed="'+(id===active)+'" title="'+title+'" class="'+(id===active?'on':'')+'">'+txt+'</button>'
  $('pickCards').innerHTML=C.HKEYS.map(id=>btn('hk',id,k,'<svg aria-hidden="true" viewBox="0 0 32 32"><path d="'+marks[id]+'"/></svg>'+CFG.heroes[id].name,CFG.heroes[id].desc)).join('')
  $('tactics').innerHTML='<b>'+h.desc+'</b><small>血 '+h.hp+'　普攻 '+h.atk.dmg+'　範圍 '+h.atk.radius+'　'+h.atk.fan+'°</small><div class="moves">'+C.SKEYS.map((s,i)=>'<span title="'+h.sk[s].txt+'"><i>'+(c==='B'?i+1:s.toUpperCase())+'</i>'+h.sk[s].name+'</span>').join('')+'</div>'
  $('pickSq').innerHTML=Object.keys(SQN).map(id=>btn('sq',id,q,SQN[id],SQD[id])).join('')
  $('pickDiff').innerHTML=Object.keys(DIFF_N).map(id=>btn('df',id,d,DIFF_N[id],DIFF_D[id])).join('')
  $('pickCtl').innerHTML=btn('ctl','B',c,'跟隨視角',CTL_D.B)+btn('ctl','A',c,'右鍵指揮',CTL_D.A)
  $('sqText').textContent='開局 8 名　／　'+SQD[q]
  $('dfText').textContent=DIFF_D[d]
  $('ctlText').textContent=CTL_D[c]
  soundState(OPT,feelSet)
 }
 function soundState(o,s){$('mus').textContent='音樂　'+(o.music?'開':'關');$('sfx').textContent='音效　'+(s.sound?'開':'關')}
 function initAudio(feel,set){
  // 沿用原有混音、聲部上限與音量開關
  const mix=Feel.FEEL
  mix.audio.volume=.62
  for (const [name,sound] of Object.entries(mix.sound)) {
   const gain=name.startsWith('輕擊')?.23:name.startsWith('重擊')?.48:name.startsWith('揮擊')?.48:1
   if (gain!==1) for (const layer of sound.layers) layer[5]*=gain
  }
  // 大隊近身時以低頻碰撞為主，縮短金屬泛音
  mix.sound['輕擊盔甲'].layers=[['sine',0,.085,210,73,.153],['bp',0,.085,1750,600,.2,1.1],['triangle',.003,.083,1150,932,.031],['triangle',0,.064,2840,2400,.009],['hp',0,.021,3200,1700,.082,.8]]
  const bank={
   點選:[['bp',0,.07,1840,540,.52,2],['sine',.006,.10,474,302,.15]],
   出陣:[['sine',0,.59,142,51,.8],['bp',0,.55,570,87,.9,.6],['triangle',.035,.68,478,370,.10],['hp',.04,.68,3200,800,.15,.5]],
   令shield:[['bp',0,.14,350,95,1,.9],['sine',0,.24,161,61,.62],['triangle',.024,.42,995,911,.12],['hp',.11,.16,2800,1510,.29,.7],['sine',.11,.34,175,56,.58]],
   令spear:[['bp',0,.4,420,2610,.83,.85],['hp',.09,.23,680,3020,.35,.6],['sine',.19,.25,180,49,.61],['triangle',.18,.32,1570,852,.09]],
   令xbow:[0,.057,.116].flatMap(t=>[['bp',t,.19,2400,390,.62,2],['triangle',t,.085,713,176,.27],['hp',t,.1,5200,2000,.18,.7]]),
   令sapper:[['lp',0,.45,870,56,.9,1],['sine',0,.5,115,37,.8],['bp',.11,.42,1710,120,.9,.7],['bp',.22,.29,820,140,.7,.7]]
  }
  for(const [key,layers] of Object.entries(bank))Feel.FEEL.sound[key]={pri:key==='點選'?1:6,layers}
  $('pick').addEventListener('click',e=>{if(e.target.closest('[data-hk],[data-sq],[data-df],[data-ctl]')&&set.sound)feel.play('點選')})
  const el=document.createElement('div'); el.id='orderFx';$('view').append(el)
 }
 function callout(txt){let el=$('orderFx');if(!el)return;el.className='';el.textContent=txt;if(txt){void el.offsetWidth;el.className='show'}}
 // 環形遠景。相機平移只移動天空，不覆蓋可遊玩的地形及迷霧
 let dome,cloth,leaves
 function texture(w,h,paint){
  let c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
  let t=new T.CanvasTexture(c);t.anisotropy=4;return t
 }
 function sky(scene){
  const map=texture(4096,1024,(g,w,h)=>{
   let grad=g.createLinearGradient(0,0,0,556)
   for(let [i,c] of [[0,'#225266'],[.48,'#517e85'],[.69,'#9aada0'],[.84,'#ffdaa0'],[.92,'#ffe9b9'],[1,'#ebd2a2']])grad.addColorStop(i,c)
   g.fillStyle=grad;g.fillRect(0,0,w,h)
   let halo=g.createRadialGradient(2240,438,22,2240,438,175)
   halo.addColorStop(0,'#fff8c9');halo.addColorStop(.04,'#ffdd81a6');halo.addColorStop(1,'#ffbb5500')
   g.fillStyle=halo;g.fillRect(2020,230,440,440)
   for(let k=0;k<4;k++){
    let y=395+k*29
    let f=g.createLinearGradient(0,y-36,0,y+52); f.addColorStop(0,['#b08665','#a58b71','#697c72','#426165'][k]);f.addColorStop(1,'#e9d4ae');g.fillStyle=f;g.beginPath();g.moveTo(0,h)
    for(let x=0;x<=w;x+=4){let u=x*2*Math.PI/w;g.lineTo(x,y+20*Math.sin(u*11+k*9)+12*Math.sin(u*24+k*4)+8*Math.sin(u*47+k)+4*Math.sin(u*109+2*k)+2*Math.sin(u*209))}
    g.lineTo(w,h);g.fill()
   }
  })
  dome=new T.Mesh(new T.SphereGeometry(7600,64,36),new T.MeshBasicMaterial({map,side:T.BackSide,fog:false,depthWrite:false}))
  dome.renderOrder=-20;scene.add(dome)
  const leaf=new T.OctahedronGeometry(1);leaf.scale(1.8,.14,.85)
  leaves=new T.InstancedMesh(leaf,new T.MeshBasicMaterial({color:0xe58232,transparent:true,opacity:.76,depthWrite:false}),80)
  leaves.frustumCulled=false
  for(let i=0;i<80;i++)leaves.setColorAt(i,new T.Color(i%3?0xffe6b8:0xed6745))
  scene.add(leaves)
 }
 function wind(camera,ms,overview){
  dome.position.copy(camera.position);dome.visible=!overview
  leaves.visible=!overview
  if(!overview){
   let o=new T.Object3D(),t=ms*.001
   leaves.position.set(camera.position.x,0,camera.position.z)
   for(let i=0;i<80;i++){
    let x=(20000+i*457+24*t+7*Math.cos(i+t)-leaves.position.x)%1000-500,y=8+(180+i*137-(t*12)%180)%180,z=(20000+i*667+14*t-leaves.position.z)%1000-500
    let fade=Math.max(0,Math.min(1,(500-Math.max(Math.abs(x),Math.abs(z)))/80,y/30,(188-y)/35,(Math.hypot(x,z,y-camera.position.y)-45)/50))
    o.position.set(x,y,z);o.rotation.set(i+t*2,t*1.5+i*.2,Math.sin(i+t*3));o.scale.setScalar(fade*(.45+i%5*.15));o.updateMatrix();leaves.setMatrixAt(i,o.matrix)
   }
   leaves.instanceMatrix.needsUpdate=true
  }
  if(cloth){let a=cloth.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.sin(ms*.004+a.getX(i)*.57+a.getY(i)*.12)*.42);a.needsUpdate=true}
 }
 function foliage(a,b,i,t){
  const r=Math.sin(t[0]*.006)+Math.cos(t[1]*.009)+.6*Math.sin(i*32)
  const c=r>1.4?[0x963d22,0xd67032]:r>.6?[0x8e6129,0xd89c40]:r>-.36?[0x28534c,0x507b62]:[0x1c4244,0x35645a]
  a.setColorAt(i,new T.Color(c[0]));b.setColorAt(i,new T.Color(c[1]))
 }
 function road(g,map,S,w,h){
  let state=283
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  for(let lane of map.lanes){
   for(let i=1;i<lane.length;i++){
    let [x,y]=lane[i-1],dx=lane[i][0]-x,dy=lane[i][1]-y,D=Math.hypot(dx,dy)
    g.save();g.translate(x*S,y*S);g.rotate(Math.atan2(dy,dx));g.scale(S,S)
    for(let j of [-1,1]){
     g.fillStyle='#55352433';g.fillRect(0,15*j,D,2)
     for(let a=0;a<D;a+=11+rand()*12){
      g.fillStyle=rand()<.5?'#ded0a744':'#49382b42';g.fillRect(a,j*(31+rand()*11),5+rand()*14,1+rand()*4)
     }
    }g.restore()
   }
  }
  for(let i=0;i<36000;i++){
   let x=rand()*w,y=rand()*h;g.fillStyle=i%2?'#172d2e1c':'#ffebaa23';g.fillRect(x,y,rand()*3+1,1)
  }
 }
 const materials=new Map()
 function patch(key,w,h,draw){
  if(!materials.has(key))materials.set(key,new T.MeshBasicMaterial({map:texture(w,h,draw),side:T.DoubleSide}))
  return materials.get(key)
 }
 function crest(g,w,h,side,sign,bg){
  let grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,side?'#c23824':'#235ca7');grad.addColorStop(1,side?'#691917':'#102c52')
  g.fillStyle=bg||grad;g.fillRect(0,0,w,h)
  g.lineWidth=w*.055;g.strokeStyle='#e5b86d';g.strokeRect(4,4,w-8,h-8)
  g.fillStyle='#ffdfa2';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.round(.75*w)+'px DFKai-SB,serif'
  g.fillText(sign,w*.5,h*.48)
  g.beginPath();g.moveTo(.14*w,h*.74);g.lineTo(.5*w,h*.83);g.lineTo(.86*w,h*.74);g.stroke()
 }
 function banner(o,side,hk,s){
  cloth=o.geometry
  o.material=patch('flag'+side+hk,96,208,(g,w,h)=>crest(g,w,h,side,{jun:'策',meng:'武',gong:'弓'}[hk]))
  // 背面閱讀方向
  o.rotation.y=-Math.PI/2
 }
 const plate=new T.PlaneGeometry(1,1),plume=new T.SphereGeometry(1,9,6),red=new T.MeshLambertMaterial({color:0xb32512})
 function armor(body,head,cape,side,hk,M,G){
  cape.material=patch('cape'+side,160,256,(g,w,h)=>crest(g,w,h,side,'◆'))
  cape.scale.set(1.15,1.05,1)
  const p=new T.Mesh(plume,red);p.position.set(-3,6.1,0);p.scale.set(5.3,1.45,1.1);p.rotation.z=.24;head.add(p)
  const tail=new T.Mesh(plume,red);tail.position.set(-7,5,1.3);tail.scale.set(4.6,.86,.9);tail.rotation.set(.2,.48,.46);head.add(tail)
  for(let k of [-1,1]){
   const pad=new T.Mesh(G.pad,M.gold);pad.position.set(0,19.9,5.65*k);pad.scale.set(1.24,.84,1.26);pad.rotation.x=-k*.24;body.add(pad)
  }
 }
 function escort(u,side,kind){
  const m=patch('guard'+side+kind,112,136,(g,w,h)=>crest(g,w,h,side,{shield:'盾',spear:'槍',xbow:'弩',sapper:'工'}[kind]))
  let tag=new T.Mesh(plate,m);tag.rotation.y=-Math.PI/2;tag.scale.set(6.4,7.8,1);tag.position.set(-3.3,15.8,0);u.body.add(tag)
 }
 return {sky,wind,banner,armor,escort,foliage,road,pick,initAudio,callout,soundState}
})()
