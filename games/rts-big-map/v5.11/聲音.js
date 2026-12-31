
(function(root,make){const g=make(root);if(typeof module!=='undefined'&&module.exports)module.exports=g;else root.GameSound=g})(typeof window!=='undefined'?window:globalThis,root=>{
 'use strict'
 // 整體大小（量過實錄後調的）：master 總輸出、甲乙＝配樂各自的倍率
 const MIX={master:2.00,甲:0.53,乙:0.327}
 const SONG={甲:{擺兵:1.35},乙:{}}   // 個別曲加大：甲的擺兵開頭 12 秒比後面小約 7 dB
 const FINAL={hp:.5,towers:true}   // 快分勝負：任一方主堡血低於 hp，或（towers）主堡塔全倒
 // ---- 音效：級（1 最重要）、大小分級、命中類、最短間隔、音量 ----
 const T={}
 const add=(names,lv,級,o)=>names.split(' ').forEach(n=>T[n]=Object.assign({lv,級,vol:1},o))
 add('主堡被打 被搶',1,'大')
 add('佔下 武將陣亡 敵將倒 建築倒 落雷 爆火 震地 怒吼 工令',2,'大')
 add('出陣 塔被打 據點被打 守將 復活 升級 盾令 槍令 弩令',2,'一般')
 add('大揮 重箭 齊射 旋風 火燒 衝鋒 回血',3,'一般')
 add('刀揮 槍刺 弩放 雙箭 扇風 風刃 起火 後跳 刺中',3,'小')
 add('按鈕 還沒好',3,'按鈕',{gap:.12})
 add('快揮 放箭',4,'小',{vol:.86,gap:.08});add('倒地 小兵死 盔甲倒',4,'小',{vol:.86,gap:.15});add('打不動',4,'小')
 for(const m of ['肉','甲','木石']){
  add('輕'+m,4,'小',{hit:'輕',vol:.86});add('箭'+m,4,'小',{hit:'箭',vol:.86});add('砍'+m,3,'小',{hit:'砍'});add('術'+m,3,'小',{hit:'術'})
  add('重'+m,2,'一般',{hit:'重'});add('重箭'+m,2,'一般',{hit:'重箭'});add('重術'+m,2,'一般',{hit:'重術'});add('必殺'+m,2,'大',{hit:'必殺'})
 }
 // ---- 配樂：同一首分層同時播，換狀態只調各層大小 ----
 const F=(a,b)=>({平常:{底:a},開打:Object.assign({底:1,推:1},b),快分勝負:{底:1,推:1,緊:1}})
 const SETS={
  甲:{擺兵:{底:'擺兵'},對打甲:{底:'對打甲',緊:'危急甲'},對打乙:{底:'對打乙',緊:'危急乙'},冠軍:{底:'冠軍賽'}},
  乙:{擺兵:{底:'擺兵'},對打甲:{底:'對打甲',推:'推進甲',緊:'危急甲'},對打乙:{底:'對打乙',推:'推進乙',緊:'危急乙'},冠軍:{底:'冠軍對打',緊:'冠軍危急'}}}
 const states=set=>F(.9,set==='甲'?{緊:.4}:{})
 // ---- 換曲：同一首一局最多 5 次；播完換另一首交叉淡變，不留空白；平常播完停一下再起 ----
 const GROUP={準備:['擺兵'],平常:['擺兵','對打甲','對打乙'],開打:['對打甲','對打乙'],快分勝負:['冠軍','對打甲','對打乙']},FADE=1.5,REST=25,MAX=5
 function Director(len){
  let n,cur,at,quiet,fin
  function reset(){n={};cur=null;at=0;quiet=0;fin=false}
  function pick(s){
   // 對打乙留最後一次給快分勝負
   const lim=k=>s!=='快分勝負'&&k==='對打乙'?MAX-1:MAX,L=GROUP[s].filter(k=>k!==cur&&len[k]&&(n[k]||0)<lim(k))
   const b=L.sort((a,b)=>(n[a]||0)-(n[b]||0))[0]
   return b||(s==='開打'&&cur!=='擺兵'&&(n.擺兵||0)<MAX?'擺兵':null)   // 對打曲都用滿 5 次了，拿擺兵曲墊，少一點沒音樂
  }
  function go(k,t){cur=k;at=t;if(k)n[k]=(n[k]||0)+1}
  function step(t,s){
   if(!GROUP[s]){cur=null;return cur}
   const end=cur&&t-at>=len[cur]-FADE
   if(s==='快分勝負'&&!fin){fin=true;go('冠軍',t)}
   else if(end){const k=s==='平常'?null:pick(s);go(k,t);if(!k)quiet=t+(s==='平常'?REST:5)}
   else if(cur){if(s==='開打'&&cur==='擺兵'){const k=pick(s);if(k)go(k,t)}else if(s==='準備'&&cur!=='擺兵')go('擺兵',t)}
   else if(t>=quiet||s==='開打'){const k=pick(s);if(k)go(k,t)}
   return cur
  }
  reset();return{step,reset,get cur(){return cur},get counts(){return Object.assign({},n)}}
 }
 // 快分勝負：b0、b1 主堡血比例；t0、t1 主堡塔是否全倒
 const isFinal=(V,o)=>{o=o||FINAL;return V.bases.some(b=>b&&b.hp<b.maxhp*o.hp)||o.towers&&[0,1].some(s=>{const L=V.towers.filter(t=>t.side===s&&t.tier==='base');return L.length&&L.every(t=>t.hp<=0)})}

 let S=null,ctx=null,bus=null,lim=null,setName='',loading='',want={music:.74,sfx:.8,musicOn:true,sfxOn:true},D=null,playing=null,state='準備',mine=false,ended=false,lastFight=-99,seen={},ends=[],view={},gameAt=0,noMusic=''
 function audio(){
  if(!ctx){const A=root.AudioContext||root.webkitAudioContext;ctx=new A({latencyHint:'interactive'});bus=ctx.createGain();bus.gain.value=MIX.master;lim=root.Sound.limiter(ctx);bus.connect(lim.input);lim.output.connect(ctx.destination)}
  return{ctx,dest:bus,tap:lim.output}
 }
 function build(name){
  const data=(root.MUSIC_DATA||{})[name],sfx={},music={},stings={},len={},old=S,had=!!ctx
  for(const n in T){const o={lv:T[n].lv,vol:T[n].vol,files:(root.SFX_DATA[n]||[]).map(b64=>({b64}))};for(const k of ['gap','hit'])if(T[n][k])o[k]=T[n][k];sfx[n]=o}
  if(data){for(const k in SETS[name]){const L=SETS[name][k],lay={};for(const q in L)lay[q]={b64:data[L[q]].b64};const lp=data[L.底].loop;music[k]={layers:lay,loop:lp,vol:MIX[name]*(SONG[name][k]||1),states:Object.assign({準備:{底:.9}},states(name))};len[k]=lp[1]-lp[0]}
   stings.勝={b64:data.勝利.b64,vol:MIX[name]*1.25};stings.敗={b64:data.落敗.b64,vol:MIX[name]*1.25}}
  const s=root.Sound.create({sfx,music,stings,defaults:want,audio,autoUnlock:false,seed:20261231,cfg:{重播:99}})
  setName=name;loading=''
  if(had)s.unlock()
  S=s;playing=null
  const counts=D?D:null;D=Director(len);if(counts)counts.reset()
  s.state(state);if(ended)playing='停'
  if(old)s.ready().then(()=>{try{old.music(null);old.destroy()}catch(e){}})
  if(mine)s.pause()
 }
 function load(name){
  if(name===setName||name===loading)return;loading=name
  const go=()=>{if(loading===name)build(name)}
  if((root.MUSIC_DATA||{})[name])return go()
  const el=document.createElement('script');el.src='聲音/配樂'+name+'.js';el.onload=()=>{noMusic='';go()};el.onerror=()=>{noMusic='配樂檔讀不到';go()};document.head.append(el)
 }
 // ---- 大小跟距離、左右聲道 ----
 function place(pos){
  if(!pos||!view.tgt)return{}
  const dx=pos[0]-view.tgt.x,dz=pos[2]-view.tgt.z,d=Math.hypot(dx,dz),m=view.cam&&view.cam.matrixWorld.elements
  const side=m?dx*m[0]+dz*m[2]:0
  return{vol:Math.max(.2,Math.min(1,1-(d-160)/900)),pan:Math.max(-.75,Math.min(.75,side/480))}
 }
 const MAT={肉:'肉',盔甲:'甲',木石:'木石'},ALIAS={令shield:'盾令',令spear:'槍令',令xbow:'弩令',令sapper:'工令',點選:'按鈕',建築倒下:'建築倒',E收尾:'大揮',
  猛旋風:'旋風',猛戰吼:'怒吼',猛突進:'衝鋒',猛震地:'震地',弓連珠:'雙箭',弓鷹眼:'弩放',弓後撤:'後跳',弓箭雨:'齊射',軍火計:'爆火',軍治療:'回血',軍號令:'出陣',軍赤壁:'火燒'}
 function nameOf(name,ev){
  ev=ev||{}
  const hero=/^h[01]$/.test(ev.attacker||'')
  if(T[name]&&name!=='倒地')return name
  if(ALIAS[name])return ALIAS[name]
  const q=/^(輕擊|重擊)(肉|盔甲|木石)$/.exec(name)
  if(q){if(hero&&!ev.solo)return ['','武將招式已經出聲'];const m=MAT[q[2]];return ev.level==='必殺'?'必殺'+m:(ev.shoot?(q[1]==='重擊'?'重箭':'箭'):q[1][0])+m}
  if(name==='必殺')return ['','併進必殺命中聲']
  if(name==='揮擊輕'||name==='揮擊重')return ev.shoot?(/^[tb]/.test(ev.attacker||'')?'弩放':'放箭'):name==='揮擊輕'?'快揮':'大揮'
  if(/^h[01]$/.test(ev.target||'')&&/死亡|倒地/.test(name))return ['','武將陣亡另外出聲']
  if(name==='死亡')return ev.material==='盔甲'?'盔甲倒':'小兵死'
  if(name==='倒地')return '倒地'
  return ['','沒有這個聲音']
 }
 function voices(){const n=performance.now();ends=ends.filter(t=>t>n);return ends.length}
 function feel(name,ev){
  const k=nameOf(name,ev);if(Array.isArray(k))return{skip:k[1],voices:voices()}
  if(!S)return{sound:k,skip:'聲音還沒載好',voices:0}
  const o=ev&&ev.hero===view.me?{}:place(ev&&ev.pos),r=S.play(k,o)
  if(r&&r.類==='播')ends.push(performance.now()+(r.秒||.3)*1000)
  return{sound:k,pitch:r&&r.音高||null,voices:voices(),skip:!r||r.類==='播'?null:(r.原因||r.類)}
 }
 // 事件聲：不看距離（和畫面上的提示同時出）；同一處 5 秒內不重複
 const cool={}
 function event(name,key,wait){
  if(!S||!view.live)return
  if(key){const t=performance.now();if(cool[name+key]&&t-cool[name+key]<(wait||5000))return;cool[name+key]=t}
  return S.play(name)
 }
 // 遊戲的提示文字 → 聲音（提示本身只用看得到的資訊）
 function notice(k,txt){
  if(/被打！$/.test(txt)){if(k==='b')event('主堡被打',k);else if(k[0]==='t')event('塔被打',k);else if(k[0]==='p')event('據點被打',k)}
  else if(/我方佔下$/.test(txt))event('佔下',k);else if(/被搶走！$/.test(txt))event('被搶',k);else if(/秒後回來$/.test(txt))event('守將',k)
 }
 function newGame(){seen={};ended=false;lastFight=-99;for(const k in cool)delete cool[k];if(D)D.reset();playing=null;if(S&&S.info().曲)S.music(null);state='準備'}
 function over(r){ended=true;if(!S)return;if(mine){mine=false;S.resume()}playing='停';S.music(null);if(r)S.sting(r)}
 function fight(){lastFight=ctx?ctx.currentTime:0}
 // 每格叫一次
 function update(o){
  view=o
  if(!S)return
  const stop=!(o.pick||o.over||o.speed1)
  if(stop!==mine){mine=stop;stop?S.pause():S.resume()}
  const st=o.st,h=st.heroes[o.me],e=st.heroes[1-o.me]
  if(!o.pick&&!o.study&&!o.over){
   const was=seen.st===st?seen:null,vis=!!(o.figs['h'+(1-o.me)]&&o.figs['h'+(1-o.me)].visible)
   if(was&&o.live){
    if(h.dead&&!was.dead)event('武將陣亡');if(!h.dead&&was.dead)event('復活');if(h.lv>was.lv)event('升級')
    if(e.dead&&!was.edead&&(was.vis||vis))event('敵將倒')
   }
   seen={st,dead:h.dead,lv:h.lv,edead:e.dead,vis}
  }
  if(!ctx||ctx.state!=='running'||ended||stop)return
  const t=ctx.currentTime,s=o.pick||o.study?'準備':isFinal(o.V)||state==='快分勝負'?'快分勝負':t-lastFight<8?'開打':'平常'
  if(s!==state){state=s;S.state(s)}
  if(S.info().錯誤&&S.info().錯誤.length)noMusic='有聲音檔讀不出來'
  const k=D.step(t,s);if(k!==playing){playing=k;S.music(k)}
 }
 function set(o){
  want=Object.assign(want,o);if(S)S.set(want)
 }
 if(root.document)root.document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('button,[data-hk],[data-sq],[data-df],[data-ctl]')&&!e.target.closest('#btnGo')&&S)S.play('按鈕')})
 return{T,SETS,GROUP,MIX,FINAL,Director,isFinal,feel,nameOf,event,notice,newGame,over,fight,update,set,load,voices,unlock(){if(S)return S.unlock();const c=audio().ctx;if(c.state!=='running')c.resume()}/* 配樂還沒載完就點：先開裝置，載完 build 會接著播 */,get ctx(){return ctx},get S(){return S},get state(){return state},get song(){return playing},get setName(){return setName},get msg(){return noMusic},get counts(){return D?D.counts:{}}}
})
