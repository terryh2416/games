const Arena=(()=>{
 let g,hk='meng',id=10,chain=false,repeat=true,slow=false,back=false,start=true,queue=[],wait=0,dist,X=1420,Z=780
 let box,cap,read,tag
 const $=s=>box.querySelector(s)
 const names=()=>{let K=Core.CFG.heroes[hk];return [...K.swings,...K.heavy,K.heavy[5],K.keep,K.musou,...K.derive,K.derive[5]].map((x,j)=>x.name+(j===12?'・極':''))}
 const num='一二三四五六'
 const hint=k=>k>=15?k===15?'直接 Q':num[k-16]+'輕接 Q':k<6?'輕擊 '+num[k]:k<13?(k===6?'直接 E':num[k-7]+'輕接 E'):k===13?'專屬技':'無雙'
 function choose(hero,k,full=chain){
  const change=hero!==g.st.heroes[0].hk
  hk=hero;id=k;chain=full
  if(change)g.pick(hero)
  start=true;wait=0
  let list=names()
  box.querySelectorAll('[data-h]').forEach(b=>b.classList.toggle('on',b.dataset.h===hero))
  box.querySelectorAll('[data-id]').forEach(b=>{let j=+b.dataset.id;b.classList.toggle('on',j===k);b.innerHTML='<small>'+(j>=15?'Q'+(j-15):j<6?num[j]:j<13?'E'+(j-6):j===13?'技':'無雙')+'</small>'+list[j]})
  $('#whole').textContent=chain?'切回單招':'看完整連段'
  $('#whole').classList.toggle('on',chain)
  $('#whole').disabled=k===0||k===6||k>=13&&k<=15
  if($('#whole').disabled)$('#whole').textContent='獨立起手'
  tag.textContent=Core.CFG.heroes[hero].name+'　／　'+hint(k)+(chain&&(k>0&&k<13&&k!==6||k>15)?'　連段':'')
  cap.textContent=list[k]+(k>=15?'・'+Core.CFG.heroes[hero].derive[Math.min(5,k-15)].tag:k>=6&&k<13?'・傷害':'')
  read.textContent='起手'
 }
 // 按鈕 id 是第幾式；取景、站位看的是哪一招，先換成招式固定編號 art
 const art=()=>{const K=Core.CFG.heroes[hk];return id>=6&&id<12?6+K.heavy[id-6].art:id>=15&&id<21?15+K.derive[id-15].art:id}
 function camera(){
  let big=id>=11&&id!==13,off=hk==='gong'&&id===13?-73:0
  const yaw=back?.04:1.24
  // 以招式中心取景，補足大範圍和偏心落點的側視留白。
  let d=big?325:id===13||art()===10&&hk!=='meng'||art()===8&&hk==='meng'?276:hk==='meng'?166:202
  let center=dist*.5+off,pitch=big?.46:.237
  if(id>=15||id<6){
   const n=id>=15?Math.min(5,id-15):id,H=Core.CFG.heroes[hk],S=id>=15?H.derive[n]:H.swings[n]
   const reach=S.len||S.r
   if(S.shape==='circle'){
    center=S.off||0;d=Math.max(190,S.r*1.87,center*1.96);pitch=.58
   }else{
    center=reach*.42;d=Math.max(166,reach*(S.fan>=140?1.76:S.fan>=90?1.19:.85))
    pitch=S.fan>=90?.44:.32
   }
  }
  if(back){center=dist*.5+off;pitch=.32;d=185}
  window.__camOverride={x:X+center-40*Math.cos(yaw),y:Z-40*Math.sin(yaw),yaw,p:pitch,d}
  window.__snapCam=true
 }
 function init(game){
  g=game
  box=document.createElement('aside');box.id='training'
  let buttons=(a,b)=>Array.from({length:b-a},(_,j)=>'<button data-id="'+(j+a)+'"></button>').join('')
  box.innerHTML=`<header><b>武</b><span>百戰演武<small>即 時 對 戰　／　招 式 錄</small></span></header>
   <nav><button data-h="meng">猛將</button><button data-h="gong">弓將</button></nav>
   <h4>輕擊 <i>六段</i></h4><section>${buttons(0,6)}</section>
   <h4>Q <i>控制，不斷連段</i></h4><section class="derive">${buttons(15,22)}</section>
   <h4>E <i>傷害，打完連段結束</i></h4><section>${buttons(6,13)}</section>
   <h4>F 位移、R 無雙</h4><section>${buttons(13,15)}</section>
   <footer><p>點招式試聽　空白鍵重播</p><section><button id="whole"></button><button id="again">重播此招</button></section>
   <a href="index.html">進入實戰　→</a></footer>`
  document.body.append(box)
  let stage=document.createElement('article');stage.id='demo'
  stage.innerHTML=`<div><small></small><strong></strong><span></span></div><nav><button id="repeat">循環開</button><button id="slow">原速</button><button id="angle">側視</button><button id="vol">音效開</button><button id="snd">音量</button></nav>`
  document.body.append(stage)
  tag=stage.querySelector('small');cap=stage.querySelector('strong');read=stage.querySelector('span')
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();g.feel.unlock();choose(hk,id)}})
  box.onclick=ev=>{
   let b=ev.target.closest('button');if(!b)return
   g.feel.unlock()
   if(b.dataset.h)choose(b.dataset.h,id)
   if(b.dataset.id!=null)choose(hk,+b.dataset.id)
   if(b.id==='whole')choose(hk,id,!chain)
   if(b.id==='again')choose(hk,id)
  }
  stage.onclick=ev=>{
   let b=ev.target;g.feel.unlock()
   if(b.id==='repeat'){repeat=!repeat;b.textContent=repeat?'循環開':'循環關';if(repeat)choose(hk,id)}
   if(b.id==='slow'){slow=!slow;b.textContent=slow?'半速':'原速';choose(hk,id)}
   if(b.id==='angle'){back=!back;b.textContent=back?'背視':'側視';camera()}
   if(b.id==='vol'){g.setSnd({sfxOn:!g.OPT.sound});choose(hk,id)}
   if(b.id==='snd')g.openSnd()
  }
  choose(g.st.heroes[0].hk,id)
 }
 function tick(st,C){
  let [h,m]=st.heroes,first=start
  if(start){
   if(st.tick>C.TPS*1800){st.tick=1;st.ev=[]}
   Sequence.clear();g.feel.reset('h0');g.feel.reset('h1')
   dist=hk==='meng'?(id===13?252:71):hk==='gong'?([6,13].includes(id)?64:art()===10?220:148):114
   if(id>=15)dist=hk==='meng'?71:hk==='gong'?(art()===18?220:id>=20?60:148):114
   for(let v of [h,m])Object.assign(v,{x:X+(v===h?0:dist),y:Z,hp:1e6,maxhp:1e6,chain:0,chainT:st.tick,acd:0,stunT:0,airT:0,kbT:0,prT:0,dead:false,hvN:0,hvT:0,ltT:0,kpT:0,muT:0,canc:0,musT:0,fxT:0,face:v===h?0:Math.PI,hitN:0,bAtkT:0,bSpdT:0,sweep:0,swing:0})
   h.lv=11;C.recalc(h);h.cd.d=h.cd.h=h.cd.q=0;h.musou=C.CFG.musou.max
   let n=id>=15?id-15:id<6?id:id<=12?id-6:0
   h.chain=chain?0:n
   queue=chain?Array.from({length:n},(_,i)=>i):[]
   queue.push(id);start=false;camera()
  }
  st.units.length=0
  let acts=[]
  if(queue.length&&!h.acd){
   let k=queue.shift()
   acts=[k<6?{s:0,t:'attack',a:0}:{s:0,t:'cast',k:k>=15?'d':k<13?'h':k===13?'q':'r',a:0}]
   if(!queue.length)wait=k===14?56:36
  }
  // 演武場陪練每波擊退後滑回，實戰不套用。
  const back=(h.musT+Math.round(C.CFG.musou.wind*C.TPS))%8
  if(id===14&&h.musT>0&&back<=4&&back>0){
   m.kbT=0;m.x+=(X+dist-m.x)/back;m.y=Z
  }
  Sequence.step(st,acts,C)
  st.units.length=0
  const tr=Sequence.trace,tail=tr.at(-1)
  if(tail){
   cap.textContent=tail.name+(id>=15?'・'+C.CFG.heroes[hk].derive[Math.min(5,id-15)].tag:id>=6&&id<13?'・傷害':'')
   let count=tr.reduce((v,a)=>v+a.hit,0)
   read.textContent=(tail.n>1?'第 '+(tail.i+1)+' / '+tail.n+' 擊　':'')+(hk==='jun'&&id===13?'強化友軍':count?'命中 '+count+' 次':'出招')
  }
  if(!queue.length&&--wait<=0&&repeat)start=true
  return first
 }
 return {init,tick,choose,get speed(){return slow?.5:1}}
})()
