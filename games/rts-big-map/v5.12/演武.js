const Arena=(()=>{
 let g,hk='meng',id=10,chain=false,repeat=true,slow=false,back=false,start=true,queue=[],wait=0,dist,X=0,Z=0
 let box,cap,read,tag,hold=8
 const $=s=>box.querySelector(s)
 const names=()=>{let K=Core.CFG.heroes[hk];return [...K.swings,...K.heavy,K.heavy[5],K.sk.q,K.sk.w,K.sk.e,K.sk.r].map((x,j)=>x.name+(j===12?'・極':''))}
 const num='一二三四五六'
 const hint=k=>k<6?'輕擊 '+num[k]:k<13?(k===6?'直接重擊':num[k-7]+'輕接重'):'第 '+(k-12)+' 招'
 function choose(hero,k,full=chain){
  const change=hero!==g.st.heroes[0].hk
  hk=hero;id=k;chain=full
  if(change){g.pick(hero);hold=8}
  start=true;wait=0
  let list=names()
  box.querySelectorAll('[data-h]').forEach(b=>b.classList.toggle('on',b.dataset.h===hero))
  box.querySelectorAll('[data-id]').forEach((b,j)=>{b.classList.toggle('on',j===k);b.innerHTML='<small>'+(j<6?num[j]:j<13?(j===6?'重':j-6+'＋重'):'第 '+(j-12)+' 招')+'</small>'+list[j]})
  $('#whole').textContent=chain?'切回單招':'看完整連段'
  $('#whole').classList.toggle('on',chain)
  $('#whole').disabled=k===0||k===6||k>=13
  if($('#whole').disabled)$('#whole').textContent='獨立起手'
  tag.textContent=Core.CFG.heroes[hero].name+'　／　'+hint(k)+(chain&&k>0&&k<13&&k!==6?'　連段':'')
  cap.textContent=list[k]
  read.textContent='起手'
 }
 function camera(){
  let big=id>=11,off=hk==='gong'&&id===15?-73:0
  let yaw=back?.04:1.24
  window.__camOverride={x:X+(dist*.5+off)-40*Math.cos(yaw),y:Z-40*Math.sin(yaw),yaw,p:back?.32:big?.46:.237,d:back?185:big?(id===16&&hk==='jun'?470:380):id===10&&hk!=='meng'||id===8&&hk==='meng'?276:hk==='meng'?166:202}
  window.__snapCam=true
 }
 function init(game){
  g=game
  const bl=g.st.towers.concat(g.st.points||[],g.st.bases,g.st.units.filter(u=>u.side===2));let far=-1
  for(let x=500;x<Core.CFG.map.w-500;x+=100)for(let y=500;y<Core.CFG.map.h-500;y+=100){const d=Math.min(...bl.map(o=>Math.hypot(o.x-x,o.y-y)));if(d>far){far=d;X=x;Z=y}}
  if(box){choose(g.st.heroes[0].hk,id);return}
  box=document.createElement('aside');box.id='training'
  let buttons=(a,b)=>Array.from({length:b-a},(_,j)=>'<button data-id="'+(j+a)+'"></button>').join('')
  box.innerHTML=`<header><b>武</b><span>百戰演武<small>大 地 圖　／　招 式 錄</small></span></header>
   <nav><button data-h="meng">猛將</button><button data-h="gong">弓將</button><button data-h="jun">軍師</button></nav>
   <h4>輕擊 <i>六段</i></h4><section>${buttons(0,6)}</section>
   <h4>重擊 <i>依前置輕擊段數變招</i></h4><section>${buttons(6,13)}</section>
   <h4>絕技</h4><section>${buttons(13,17)}</section>
   <footer><p>點招式試聽　空白鍵重播</p><section><button id="whole"></button><button id="again">重播此招</button></section>
   <a href="#" id="leave">回選將　→</a></footer>`
  document.body.append(box)
  let stage=document.createElement('article');stage.id='demo'
  stage.innerHTML=`<div><small></small><strong></strong><span></span></div><nav><button id="repeat">循環開</button><button id="slow">原速</button><button id="angle">側視</button><button id="vol">音效開</button></nav>`
  document.body.append(stage)
  tag=stage.querySelector('small');cap=stage.querySelector('strong');read=stage.querySelector('span')
  box.onclick=ev=>{
   if(ev.target.id==='leave'){ev.preventDefault();g.leave();return}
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
   if(b.id==='vol'){g.feelSet.sound=!g.feelSet.sound;g.feel.set({sound:g.feelSet.sound});GameSound.set({sfxOn:g.feelSet.sound});b.textContent=g.feelSet.sound?'音效開':'音效關';choose(hk,id)}
  }
  choose(g.st.heroes[0].hk,id)
 }
 function tick(st,C){
  let [h,m]=st.heroes,first=start
  if(start){
   if(st.tick>C.TPS*1800){st.tick=1;st.ev=[]}
   Sequence.clear();g.feel.reset('h0');g.feel.reset('h1')
   dist=id>=13?{meng:[71,71,260,120],gong:[200,148,64,260],jun:[180,90,114,260]}[hk][id-13]:hk==='meng'?71:hk==='gong'?(id===6?64:id===10?220:148):114
   for(let v of [h,m])Object.assign(v,{x:X+(v===h?0:dist),y:Z,hp:1e6,maxhp:1e6,chain:0,chainT:st.tick-1,acd:0,stunT:0,airT:0,kbT:0,dead:false,hvN:0,musT:0,fxT:0,face:v===h?0:Math.PI,hitN:0,bAtkT:0,bSpdT:0,sweep:0,swing:0})
   h.lv=11;if(C.recalc)C.recalc(h);for(let k of ['q','w','e','r']){h.sk[k]=1;h.cd[k]=0}h.form=0;h.enh=false;st.jobs=[];st.zones=[];st.waveT=1e9;(st.patrols||[]).forEach(p=>p.left=0)
   let n=id<6?id:id<=12?id-6:0
   h.chain=chain?0:n
   queue=chain?Array.from({length:n},(_,i)=>i):[]
   queue.push(id);start=false;camera()
  }
  st.units.length=0
  let acts=[]
  if(hold>0)hold--   // 換武將後等鏡頭和人物就位再出招，不然第一下的命中會被當成離鏡頭太遠
  else if(queue.length&&!h.acd){
   let k=queue.shift()
   acts=[k<6?{s:0,t:'attack',a:0}:{s:0,t:'cast',k:k<13?'h':'qwer'[k-13],a:0}]
   if(!queue.length)wait=k>=13?50:36
  }
  Sequence.step(st,acts,C)
  st.units.length=0
  const tr=Sequence.trace,tail=tr.at(-1)
  if(tail){
   cap.textContent=tail.name
   let count=tr.reduce((v,a)=>v+a.hit,0)
   read.textContent=(tail.n>1?'第 '+(tail.i+1)+' / '+tail.n+' 擊　':'')+(hk==='jun'&&id===15?'強化友軍':hk==='jun'&&id===14?'補血':count?'命中 '+count+' 次':'出招')
  }
  if(!queue.length&&--wait<=0&&repeat)start=true
  return first
 }
 return {get at(){return [X,Z]},init,tick,choose,again(){g.feel.unlock();choose(hk,id)},get speed(){return slow?.5:1}}
})()
