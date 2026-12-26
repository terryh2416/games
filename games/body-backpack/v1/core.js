// R4c 背包就是身體・新傷口版：規則核心（五件防具各有專長）。純資料，不碰 DOM、時間、Math.random。
// 只有一套規則 brawl（從 R4b 版本一改來）；對外介面和 R4b 相同，工具才能共用。
(function(g){
const T=(typeof module!=='undefined'&&module.exports)?(()=>{const module={exports:{}};
// 每款核心共用：固定種子亂數與狀態雜湊。build 時內嵌進網頁；核心不可用 Math.random、Date。
(function(g){
 // 亂數狀態放在遊戲 state 裡（一個整數），state 可直接 JSON 存檔
 function next(s){s.rng=(s.rng+0x6D2B79F5)|0;let t=Math.imul(s.rng^(s.rng>>>15),1|s.rng);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
 const int=(s,n)=>Math.floor(next(s)*n);
 const pick=(s,a)=>a[int(s,a.length)];
 function shuffle(s,a){for(let i=a.length-1;i>0;i--){const j=int(s,i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 const stable=v=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v===undefined?null:v);
 function hash(v){const t=stable(v);let a=0x811c9dc5,b=0x1000193;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b)}return(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}
 const T={next,int,pick,shuffle,hash,stable};
 if(typeof module!=='undefined'&&module.exports)module.exports=T;else g.RL=T;
})(typeof globalThis!=='undefined'?globalThis:this);
return module.exports})():g.RL;
const N=6, C=36;                       // 背包最大 6×6
// ───── 兩個版本 ─────
const ex=k=>[0,2,3,4,3,4,4,5,4,5,5,6,6].map(x=>Math.round(x*k)); // 每關額外格數 × 倍率
const MODES={
 brawl:{no:'新傷口＋新防具版',n:'',d:'六種傷口、五件防具，各有各的用處。盾不花體力。'}};
// half 被壓住時效果倍率；slamCost 擋 1 格重砸花幾點格擋；freeGuard 主動防具不花體力、每回合一次、搬動也不能再用；
// bashKeep 盾錐用完格擋剩幾成；breakQ 已停用（舊版的破招，固定 0）
const RULES={
 brawl:{half:0.5,slamCost:2,freeGuard:1,bashKeep:0.5,breakQ:0,
  P:{hpAll:1.3,bossHp:0.5,extra:[0,3,4,3,2,3,3,4,5,5,3,2,3],bossX:4,rageTurn:40,hpMul:[1,1.2,1.4,1.4,1,1.6,1.6,1.8,1,2.2,1.8,6.7,1]},
  // block 每回合給幾點格擋；cap 塔盾最多存幾點；rip 小圓盾反擊傷害。頭盔、胸甲的數字在道具表
  items:{shield:{block:5,u:{block:1}},tower:{block:4,cap:16,u:{block:1,cap:4}},buckler:{rip:2,u:{rip:2}}}}};
// ───── 形狀 ─────
const SH={dot:[[0,0]],I2:[[0,0],[0,1]],I3:[[0,0],[0,1],[0,2]],I4:[[0,0],[0,1],[0,2],[0,3]],L3:[[0,0],[0,1],[1,1]],
 L4:[[0,0],[1,0],[0,1],[0,2]],T4:[[0,0],[1,0],[2,0],[1,1]],O4:[[0,0],[1,0],[0,1],[1,1]],S4:[[1,0],[1,1],[0,1],[0,2]],P6:[[0,0],[1,0],[0,1],[1,1],[0,2],[1,2]]};
const ROT={},CELLS={},ADJ={};
const NB=[];for(let c=0;c<C;c++){const x=c%N,y=c/N|0,a=[];if(y>0)a.push(c-N);if(x>0)a.push(c-1);if(x<N-1)a.push(c+1);if(y<N-1)a.push(c+N);NB.push(a)}
const NEAR=[];for(let c=0;c<C;c++){const x=c%N,y=c/N|0;NEAR.push([...Array(C).keys()].filter(d=>d!==c).map(d=>[Math.abs(d%N-x)+Math.abs((d/N|0)-y),d]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(a=>a[1]))}
for(const k in SH){let cur=SH[k];const seen=new Set();ROT[k]=[];
 for(let r=0;r<4;r++){const mx=Math.min(...cur.map(p=>p[0])),my=Math.min(...cur.map(p=>p[1]));
  const nm=cur.map(p=>[p[0]-mx,p[1]-my]);const key=nm.map(p=>p.join()).sort().join(';');
  if(!seen.has(key)){seen.add(key);ROT[k].push(nm)}
  cur=cur.map(([x,y])=>[-y,x])}
 CELLS[k]=ROT[k].map(cs=>{const a=[];for(let p=0;p<C;p++){const x=p%N,y=p/N|0,l=cs.map(q=>[q[0]+x,q[1]+y]);a.push(l.every(q=>q[0]<N&&q[1]<N)?l.map(q=>q[1]*N+q[0]):null)}return a});
 ADJ[k]=CELLS[k].map(a=>a.map(cs=>cs&&[...new Set(cs.flatMap(c=>NB[c]))].filter(c=>!cs.includes(c))))}
// ───── 一套規則 ─────
function make(mode,tune){
const RU={...RULES[mode],...tune};
// ───── 可調參數 ─────
const P={ap:3,hpAll:1.0,bossHp:1.6,elite2:1.2,aim:10,free:1,bossX:2,rows:4,cols:5,heals:{fight:8,elite:5},punch:2,rageTurn:8,gold:[8,18],price:[7,10,15],priceHeal:6,priceGrow:9,skip:5,eliteGrow:2,heavy:0.3,
 hpMul:[1,0.9,0.85,0.85,1,1.05,1,1.2,1,1.27,1,1.6,1], extra:ex(1),...RULES[mode].P,...(tune&&tune.P)};
// ───── 傷口 ─────
const W=[null,
 {id:'cut',n:'割傷',d:'佔一格，壓住下面的道具：武器和盾效果剩一半（小圓盾只有反擊減半），其他道具停用（寫明「被壓住也有效」的除外）。'},
 {id:'bleed',n:'流血',k:2,d:'每回合結束在最近的空格多長一格割傷，長兩次就停。花 1 體力按住就止血，變成割傷。'},
 {id:'burn',n:'燒傷',k:2,d:'兩回合後自己好，但那時還壓著的道具會燒壞，這場戰鬥不能再用。先把道具搬走就沒事。'},
 {id:'curse',n:'詛咒',d:'壓到的道具不能搬。打死下咒的敵人，就變成割傷。繃帶治不掉，可以丟出去或用聖水。'},
 {id:'frost',n:'凍傷',k:2,d:'旁邊和壓到的道具，下一次使用多花 1 體力，用完冰就碎掉。兩回合後自己融化。不花體力的道具沒影響。'},
 {id:'venom',n:'毒瘡',d:'旁邊和壓到的武器照打全額，但每用一次，自己多一格割傷。'}];
const WI={};W.forEach((w,i)=>{if(w)WI[w.id]=i});
// ───── 道具 ───── r 稀有度0起始1普通2少見3稀有；f 流派；c 體力；u 強化加值
const ITEMS={
 dagger:{n:'短刀',sh:'I2',r:0,c:1,w:1,dmg:7,u:{dmg:3}},
 sword:{n:'長劍',sh:'I3',r:1,c:1,w:1,dmg:10,u:{dmg:4}},
 axe:{n:'戰斧',sh:'L4',r:1,c:2,w:1,dmg:17,u:{dmg:7}},
 hammer:{n:'大錘',sh:'T4',r:2,c:2,w:1,dmg:10,stun:2,u:{dmg:4,stun:1}},
 spear:{n:'長槍',sh:'I4',r:1,c:1,w:1,dmg:8,two:1,u:{dmg:3}},
 bow:{n:'獵弓',sh:'I3',r:1,c:1,w:1,back:1,dmg:6,top:5,u:{dmg:2,top:2}},
 crossbow:{n:'連弩',sh:'T4',r:2,c:1,w:1,back:1,dmg:3,hits:3,u:{hits:1}},
 scythe:{n:'鐮刀',sh:'S4',r:2,c:2,w:1,dmg:14,all:1,u:{dmg:4}},
 torch:{n:'火把',sh:'I2',r:1,c:1,w:1,dmg:3,burn:3,u:{burn:2}},
 // 小件快攻
 dart:{n:'飛鏢',sh:'dot',r:0,f:'fast',c:1,w:1,back:1,dmg:5,u:{dmg:3}},
 knives:{n:'飛刀',sh:'dot',r:1,f:'fast',c:1,w:1,back:1,dmg:2,perU:2,u:{dmg:3}},
 whip:{n:'短鞭',sh:'I2',r:2,f:'fast',c:1,w:1,dmg:3,perU:2,u:{perU:1}},
 glove:{n:'快手套',sh:'I2',r:2,f:'fast',glove:3,u:{glove:-1}},
 hourglass:{n:'沙漏',sh:'I2',r:2,f:'fast',c:0,ap:2,once:1,u:{ap:1}},
 bell:{n:'銅鈴',sh:'dot',r:2,f:'fast',bell:2,u:{bell:1}},
 smoke:{n:'煙霧彈',sh:'dot',r:1,f:'fast',c:1,smoke:1,once:1,u:{c:-1}},
 // 護甲擋格
 shield:{n:'木盾',sh:'O4',r:0,f:'guard',c:0,pool:'temp',block:5,u:{block:1}},
 tower:{n:'塔盾',sh:'P6',r:2,f:'guard',c:0,pool:'store',block:3,cap:12,u:{block:1,cap:4}},
 buckler:{n:'小圓盾',sh:'dot',r:1,f:'guard',c:0,pool:'buck',block:1,rip:8,u:{rip:4}},
 helmet:{n:'頭盔',sh:'I2',r:1,f:'guard',helm:2,tough:1,u:{helm:1}},
 plate:{n:'胸甲',sh:'T4',r:2,f:'guard',lid:4,tough:1,u:{lid:-1}},
 bash:{n:'盾錐',sh:'I2',r:1,f:'guard',c:1,w:1,dmg:3,perB:3,u:{perB:1}},
 thorn:{n:'荊棘藤',sh:'L3',r:2,f:'guard',thorn:8,u:{thorn:3}},
 // 滿版相鄰
 whet:{n:'磨刀石',sh:'dot',r:1,f:'full',aw:2,u:{aw:1}},
 banner:{n:'軍旗',sh:'I3',r:2,f:'full',aw:2,ab:1,u:{aw:1}},
 gear:{n:'齒輪組',sh:'L3',r:1,f:'full',c:1,w:1,dmg:2,perI:2,u:{perI:1}},
 grim:{n:'魔典',sh:'O4',r:3,f:'full',c:2,w:1,dmg:2,perBag:1,all:1,u:{dmg:4}},
 mirror:{n:'鏡子',sh:'I2',r:3,f:'full',c:1,mirror:1,u:{c:-1}},
 crystal:{n:'水晶',sh:'dot',r:2,f:'full',cry:1,u:{cryNeed:-1},cryNeed:4},
 strap:{n:'束帶',sh:'I2',r:2,f:'full',strap:2,u:{strap:1}},
 oil:{n:'火油瓶',sh:'dot',r:1,f:'full',aburn:2,u:{aburn:1}},
 // 傷口換火力
 blood:{n:'血刃',sh:'I3',r:1,f:'wound',c:1,w:1,dmg:7,perW:3,u:{perW:1}},
 pliers:{n:'拔傷鉗',sh:'I2',r:1,f:'wound',c:1,w:1,dmg:0,thr:13,thrN:1,u:{thr:4}},
 sling:{n:'彈弓',sh:'L3',r:2,f:'wound',c:2,w:1,back:1,dmg:0,thr:7,thrN:4,u:{thr:2}},
 mask:{n:'痛覺面具',sh:'O4',r:2,f:'wound',mask:3,u:{mask:1}},
 skull:{n:'怒骨',sh:'dot',r:2,f:'wound',rage:1,tough:1,u:{rage:1}},
 scab:{n:'痂盾',sh:'O4',r:1,f:'wound',c:0,pool:'temp',block:1,perWb:1,u:{block:1}},
 spike:{n:'骨刺',sh:'dot',r:1,f:'wound',scar:6,tough:1,u:{scar:3}},
 // 治療與雜項
 bandage:{n:'繃帶',sh:'I2',r:0,c:1,heal:2,u:{heal:1}},
 leech:{n:'水蛭罐',sh:'I2',r:1,c:0,healAdj:2,u:{healAdj:1}},
 cauldron:{n:'藥鍋',sh:'O4',r:2,cook:2,u:{cook:1}},
 medkit:{n:'急救箱',sh:'O4',r:2,c:1,healAny:4,once:1,u:{healAny:2}},
 holy:{n:'聖水',sh:'dot',r:1,c:1,holy:2,once:1,u:{holy:1}},
 boots:{n:'快靴',sh:'L3',r:1,boots:2,u:{boots:1}},
 decoy:{n:'稻草人',sh:'T4',r:1,f:'guard',decoy:2,u:{decoy:1}}
};
for(const src of [RULES[mode].items,tune&&tune.items])for(const k in src||{})ITEMS[k]={...ITEMS[k],...src[k]};
for(const k in ITEMS)ITEMS[k].id=k;
const V=(it,f)=>{const d=ITEMS[it.id],b=d[f]||0;return it.up&&d.u[f]?b+d.u[f]:b};
const RN=['起始','普通','少見','稀有'],FN={fast:'快攻',guard:'擋格',full:'相鄰',wound:'傷口'};
function desc(id,up){const it={id,up:up?1:0},d=ITEMS[id],v=f=>V(it,f),o=[];
 if(d.dmg||d.perI||d.perB){let s=(d.all?'打全部敵人 ':d.two?'打前兩隻 ':d.back?'打最後一隻 ':'傷害 ')+v('dmg');if(d.hits)s+='，打 '+v('hits')+' 下';o.push(s+'。')}
 if(d.top)o.push('任何一格放在背包最上面那排，就 +'+v('top')+'。');
 if(d.perU)o.push('這回合每用過 1 件道具 +'+v('perU')+'。');
 if(d.perB)o.push('每 1 點格擋 +'+v('perB')+'。'+(RU.bashKeep<1?'用完格擋剩一半（三種盾的格擋分開算，各自去掉小數）。':''));
 if(d.perI)o.push('旁邊每 1 件道具 +'+v('perI')+'。');
 if(d.perBag)o.push('背包裡每 1 件道具 +'+v('perBag')+'。');
 if(d.perW)o.push('旁邊每 1 格傷口 +'+v('perW')+'。');
 if(d.burn)o.push('點燃 '+v('burn')+'。');
 if(d.stun)o.push('敵人這回合少塞 '+v('stun')+' 格。');
 if(d.thr)o.push('把旁邊'+(v('thrN')>1?'最多 '+v('thrN')+' 格傷口全':' 1 格傷口')+(d.back?'丟向最後一隻':'丟向最前面那隻')+'，每格傷害 '+v('thr')+'。');
 if(d.block)o.push('格擋 '+v('block')+(d.perWb?'，旁邊每 1 格傷口再 +'+v('perWb')+'（最多算 4 格）':'')+'，'+(d.rip?'擋到就反擊那隻敵人 '+v('rip'):d.pool==='store'?'沒用完會存著，最多存 '+v('cap'):'這回合沒用完就消失')+'。');
 if(d.helm)o.push('每回合前 '+v('helm')+' 個落下的特殊傷口（流血、燒傷、凍傷、毒瘡、詛咒）直接取消。');
 if(d.lid)o.push('每隻敵人一次最多打進 '+v('lid')+' 格，超過的取消。先扣格擋，再算這個上限。');
 if(d.heal)o.push('治好你指定的'+(v('heal')>1?'傷口，再多治 '+(v('heal')-1)+' 格':' 1 格傷口')+'。');
 if(d.healAdj)o.push('治好旁邊最多 '+v('healAdj')+' 格傷口（詛咒除外）。');
 if(d.healAny)o.push('治好最多 '+v('healAny')+' 格傷口（詛咒除外）。');
 if(d.holy)o.push('治好最多 '+v('holy')+' 格傷口，先治詛咒。');
 if(d.ap)o.push('體力 +'+v('ap')+'。');
 if(d.smoke)o.push('取消塞最多傷口那隻敵人這回合的動作。');
 if(d.mirror)o.push('旁邊最強的武器再打一次（丟傷口的武器除外）。');
 if(d.once)o.push('每場一次。');
 if(d.cd)o.push('每 '+d.cd+' 回合可用一次。');
 if(d.aw)o.push('旁邊的武器傷害 +'+v('aw')+'（丟傷口的武器不加）。');
 if(d.ab)o.push('旁邊的盾格擋 +'+v('ab')+'（小圓盾多擋的不反擊）。');
 if(d.aburn)o.push('旁邊的武器打中會點燃 '+v('aburn')+'。');
 if(d.strap)o.push('背包沒有空格時，所有武器 +'+v('strap')+'（丟傷口的武器不加）。');
 if(d.cry)o.push('至少 '+v('cryNeed')+' 邊貼著道具時，每回合體力 +1。');
 if(d.glove)o.push('每回合用到第 '+v('glove')+' 件道具時，體力 +1。');
 if(d.bell)o.push('每用 1 件別的道具，全部敵人受 '+v('bell')+' 傷害（每回合最多 3 次）。');
 if(d.rage)o.push('傷口佔滿三成格子時，每回合體力 +'+v('rage')+'。');
 if(d.scar)o.push('自己被傷口壓住時，旁邊的武器 +'+v('scar')+'（丟傷口的武器不加）。');
 if(d.mask)o.push('每被塞 1 格傷口，全部敵人受 '+v('mask')+' 傷害（流血蔓延、毒瘡反噬不算）。');
 if(d.cook)o.push('每回合結束治好旁邊 '+v('cook')+' 格傷口（詛咒除外）。');
 if(d.thorn)o.push('傷口落在它身上時，反刺 '+v('thorn')+'（流血蔓延、毒瘡反噬不算）。');
 if(d.decoy)o.push('每回合前 '+v('decoy')+' 格傷口改落在它身上（流血蔓延、毒瘡反噬不算）。');
 if(d.boots)o.push('每回合多 '+v('boots')+' 次免費搬動。');
 if(d.block&&RU.freeGuard)o.push('不花體力，每回合一次。');
 if(d.tough||d.decoy)o.push('被壓住也有效。');
 if(up&&d.u&&d.u.c)o.push(v('c')>0?'體力 '+d.c+' 降到 '+v('c')+'。':'不花體力。');
 return o.join('')}
// ───── 敵人 ───── hp、mv 循環出招 {w 傷口,p 落點形狀,n 格數} 或 {k:'guard'|'wait'|'call'}
const EN={
 rat:{n:'大老鼠',hp:11,mv:[{w:1,p:'rand',n:1},{w:1,p:'rand',n:2}]},
 boar:{n:'野豬',hp:22,mv:[{w:1,p:'row',n:3},{k:'wait'},{w:1,p:'row',n:4}]},
 bat:{n:'吸血蝠',hp:11,mv:[{w:2,p:'rand',n:1},{w:1,p:'rand',n:1}]},
 imp:{n:'火靈',hp:17,mv:[{w:3,p:'box',n:4},{w:3,p:'rand',n:2}]},
 spider:{n:'冰蛛',hp:18,mv:[{w:5,p:'diag',n:3},{w:1,p:'rand',n:2}]},
 doll:{n:'咒偶',hp:16,mv:[{w:4,p:'item',n:1},{w:1,p:'item',n:2}]},
 shroom:{n:'毒菇',hp:18,mv:[{w:6,p:'rand',n:2},{w:6,p:'box',n:1}]},
 beetle:{n:'鐵甲蟲',hp:18,arm:2,mv:[{w:1,p:'col',n:2},{k:'guard',n:5},{w:1,p:'col',n:3}]},
 archer:{n:'骷髏弓手',hp:15,mv:[{w:1,p:'item',n:2},{w:1,p:'col',n:3}]},
 golem:{n:'石像',hp:38,arm:1,mv:[{k:'wait'},{w:1,p:'box',n:6}]},
 witch:{n:'沼澤女巫',hp:20,mv:[{w:4,p:'rand',n:1},{k:'guard',n:6},{w:6,p:'diag',n:3}]},
 thief:{n:'剃刀強盜',hp:20,mv:[{w:2,p:'item',n:1},{w:1,p:'diag',n:3}]},
 butcher:{n:'屠夫',hp:52,elite:1,mv:[{w:2,p:'row',n:2},{w:1,p:'box',n:4},{w:1,p:'row',n:4}]},
 hexer:{n:'縛咒師',hp:44,elite:1,mv:[{w:4,p:'item',n:2},{k:'call',id:'doll'},{w:5,p:'diag',n:4}]},
 magma:{n:'熔岩獸',hp:50,elite:1,arm:1,mv:[{w:3,p:'box',n:6},{w:3,p:'row',n:4},{w:1,p:'rand',n:3}]},
 giant:{n:'縫合巨人',hp:178,boss:1,arm:1,mv:[{w:1,p:'row',n:5,slam:1},{w:2,p:'rand',n:2},{k:'wait'},{w:1,p:'box',n:8,slam:1}],tip:'蓄力一回合後砸下 '+(8+P.bossX)+' 格。'},
 moth:{n:'夜蛾女王',hp:180,boss:1,mv:[{w:4,p:'item',n:2},{w:6,p:'diag',n:4,slam:1},{k:'call',id:'bat'},{w:3,p:'box',n:6,slam:1}],tip:'會叫吸血蝠，還會下詛咒。'}
};
for(const k in EN)EN[k].id=k;
const GROUPS=[null,
 [['rat','rat'],['boar'],['bat','rat'],['shroom']],
 [['bat','bat'],['boar','rat'],['imp'],['spider'],['archer','rat'],['shroom','rat']],
 [['imp','rat'],['doll','archer'],['beetle','rat'],['spider','bat'],['thief','rat'],['golem']],
 [['witch','rat'],['golem','bat'],['imp','archer'],['thief','bat'],['beetle','spider'],['doll','shroom']],
 [['thief','imp'],['witch','beetle'],['golem','archer'],['spider','doll'],['shroom','thief'],['archer','archer','rat']]];
const TIER=[0,1,2,0,0,3,0,3,0,4,0,5,0];
const KIND=['','f','f','s','e','f','g','f','e','f','s','f','b']; // f 戰鬥 s 商店 e 菁英 g 鐵匠 b 頭目
const GROWORDER=[];(()=>{for(const x of [4,5])for(let y=0;y<4;y++)GROWORDER.push(y*N+x);for(let r=4;r<6;r++)for(let x=0;x<N;x++)GROWORDER.push(r*N+x)})();
// ───── 狀態工具 ─────
const cpI=i=>({u:i.u,id:i.id,up:i.up,r:i.r,p:i.p,n:i.n,brn:i.brn,spent:i.spent});
const cpE=e=>({q:e.q,id:e.id,hp:e.hp,mhp:e.mhp,sh:e.sh,burn:e.burn,brk:e.brk,i:e.i,it:e.it.cells?{k:e.it.k,w:e.it.w,slam:e.it.slam,cells:e.it.cells.slice(),ws:e.it.ws.slice()}:e.it});
function clone(s){const f=s.fight,it=s.items,ni=new Array(it.length);for(let k=0;k<it.length;k++)ni[k]=cpI(it[k]);const c=Object.assign({},s);c.open=s.dry?s.open:s.open.slice();c.wt=s.wt.slice();c.wk=s.wk.slice();c.wo=s.wo.slice();c.items=ni;
 if(!s.dry)c.stat={...s.stat,by:{...s.stat.by},hurt:{...s.stat.hurt}};
 if(f){const en=new Array(f.en.length);for(let k=0;k<en.length;k++)en[k]=cpE(f.en[k]);c.fight={turn:f.turn,ap:f.ap,temp:f.temp,buck:f.buck.slice(),store:f.store,used:f.used,mv:f.mv,gold:f.gold,en}}return c}
const cellsOf=i=>CELLS[ITEMS[i.id].sh][i.r][i.p], adjOf=i=>ADJ[ITEMS[i.id].sh][i.r][i.p];
const EMPTY=Array(C).fill(-1);
function occ(s){const o=EMPTY.slice();for(let k=0;k<s.items.length;k++){const i=s.items[k];if(i.p>=0){const cs=cellsOf(i);for(let j=0;j<cs.length;j++)o[cs[j]]=k}}return o}
const nOpen=s=>{let n=0;for(let c=0;c<C;c++)n+=s.open[c];return n}, nWound=s=>{let n=0;for(let c=0;c<C;c++)if(s.wt[c])n++;return n};
const pressed=(s,i)=>{const cs=cellsOf(i);for(let j=0;j<cs.length;j++)if(s.wt[cs[j]])return true;return false};
// ───── 格擋分三池 ───── temp 木盾、痂盾（這回合有效）；buck 小圓盾（一格一個反擊傷害，由大到小）；store 塔盾存量
const guard=s=>s.fight?s.fight.temp+s.fight.buck.length+s.fight.store:0; // 三池總和
const storeCap=s=>{let n=0;for(const i of s.items)if(i.p>=0&&!i.brn&&ITEMS[i.id].cap)n+=V(i,'cap');return n}; // 背包裡每面塔盾的上限相加，燒壞的不算；已經存著的不會因此變少
// 花 n 點：小圓盾 → 木盾 → 塔盾，可以跨池湊；不夠就不扣，回傳 null。rip＝這格用到小圓盾時的反擊傷害
function spend(x,n){if(x.temp+x.buck.length+x.store<n)return null;let rip=0;while(n>0&&x.buck.length){rip=Math.max(rip,x.buck.shift());n--}const a=Math.min(n,x.temp);x.temp-=a;x.store-=n-a;return{rip}}
const helmN=s=>{let n=0;for(const i of s.items)if(i.p>=0&&!i.brn&&ITEMS[i.id].helm)n+=V(i,'helm');return n}; // 頭盔：這回合取消前幾個會落下的特殊傷口，多頂相加
const lidOf=s=>{let n=99;for(const i of s.items)if(i.p>=0&&!i.brn&&ITEMS[i.id].lid)n=Math.min(n,V(i,'lid'));return n}; // 胸甲：一隻敵人一次最多打進幾格，多件取最低
// 武器和主動防具被壓住還能用，只是效果減半；武器只被毒瘡壓住時照打全額（代價是反噬）；燒壞的全停
const softy=i=>RU.half>0&&!!(ITEMS[i.id].w||ITEMS[i.id].block);
const works=(s,i)=>i.p>=0&&!i.brn&&(ITEMS[i.id].tough||softy(i)||!pressed(s,i));
const weak=(s,i)=>{if(i.p<0||i.brn||!softy(i))return false;const w=ITEMS[i.id].w;return cellsOf(i).some(c=>s.wt[c]&&!(w&&s.wt[c]===6))};
const cut=(s,i,n)=>weak(s,i)?Math.floor(n*RU.half):n; // 傷害、丟傷口、點燃、少塞格數、格擋都過這一支
const locked=(s,i)=>{for(const c of cellsOf(i))if(s.wt[c]===4)return true;return false};
const near=(s,i,w)=>{const a=[];for(const c of cellsOf(i))if(s.wt[c]===w)a.push(c);for(const c of adjOf(i))if(s.wt[c]===w)a.push(c);return a}; // 緊鄰或壓到它的某種傷口
const baseCost=i=>{const c=ITEMS[i.id].c;return c===undefined?99:RU.freeGuard&&ITEMS[i.id].block?0:Math.max(0,V(i,'c'))};
const paid=i=>{const c=baseCost(i);return c>0&&c<99}; // 使用要花體力的道具
const iceOn=(s,i)=>{if(i.p<0||!paid(i))return[];return near(s,i,5)}; // 這次使用會多收 1 點、用完會碎的冰
const venomOn=(s,i)=>{if(i.p<0||!ITEMS[i.id].w)return[];return near(s,i,6)}; // 會反噬這件武器的毒瘡
const noRoom=s=>{for(let c=0;c<C;c++)if(s.open[c]&&!s.wt[c])return false;return true};
// 離這幾格最近、沒傷口的格子（被丟走的那格自己也算）
function nearestFree(s,cs){let b=-1,bd=99;for(const c of cs)for(let q=0;q<C;q++)if(s.open[q]&&!s.wt[q]){const d=Math.abs(q%N-c%N)+Math.abs((q/N|0)-(c/N|0));if(d<bd||d===bd&&q<b){bd=d;b=q}}return b}
// 甲的說明：揮拳、燃燒、小圓盾反擊在 hit() 裡走 pure，不扣甲
const armText=id=>{const a=EN[id].arm;return a?'甲 '+a+'：每次受傷少 '+a+'，最少受 1。揮拳、燃燒、小圓盾反擊不減。':''};
const canPlace=(s,o,k,sh,r,p)=>{const l=CELLS[sh][r]&&CELLS[sh][r][p];if(!l)return false;for(let j=0;j<l.length;j++){const c=l[j];if(!s.open[c]||s.wt[c]||(o[c]!==-1&&o[c]!==k))return false}return true};
const adjItems=(s,o,i)=>{const a=[];for(const c of adjOf(i)){const k=o[c];if(k>=0&&!a.includes(k))a.push(k)}return a};
const adjW=(s,i)=>{let n=0;for(const c of adjOf(i))if(s.wt[c])n++;return n};
const isFull=(s,o)=>{for(let c=0;c<C;c++)if(s.open[c]&&!s.wt[c]&&o[c]<0)return false;return true};
function costOf(s,i){const c=baseCost(i);return c<99&&iceOn(s,i).length?c+1:c}
// 算出這件武器現在打一下多少（UI 預覽和實際結算同一支）
function power(s,o,i,parts){const d=ITEMS[i.id];let n=V(i,'dmg');const add=(v,t)=>{if(v){n+=v;if(parts)parts.push([t,v])}};
 if(parts)parts.push(['本身',n]);
 if(!d.w)return 0;
 if(d.top&&cellsOf(i).some(c=>c<N))add(V(i,'top'),'最上排');
 if(d.perU)add(V(i,'perU')*(s.fight?s.fight.used:0),'已用道具');
 if(d.perB)add(V(i,'perB')*guard(s),'格擋');
 const ai=adjItems(s,o,i);
 if(d.perI)add(V(i,'perI')*ai.length,'旁邊道具');
 if(d.perBag){let b=0;for(const j of s.items)if(j.p>=0)b++;add(V(i,'perBag')*b,'背包道具')}
 if(d.perW)add(V(i,'perW')*adjW(s,i),'旁邊傷口');
 if(d.dmg||d.perI){for(const k of ai){const j=s.items[k],e=ITEMS[j.id];if(e.aw&&works(s,j))add(V(j,'aw'),e.n);if(e.scar&&!j.brn&&pressed(s,j))add(V(j,'scar'),e.n)}
  let st=0;for(const j of s.items)if(ITEMS[j.id].strap&&works(s,j))st+=V(j,'strap');if(st&&isFull(s,o))add(st,'束帶')}
 n=Math.max(0,n);if(weak(s,i)){const h=cut(s,i,n);if(parts)parts.push(['被壓住減半',h-n]);n=h}
 return n}
// 現在舉起來會給什麼：小圓盾固定 1 點（被壓住只減反擊），軍旗給它的加成進 temp、不反擊
function gives(s,o,i){const d=ITEMS[i.id],g={temp:0,buck:0,rip:0,store:0};if(!d.block)return g;let n=V(i,'block'),b=0;if(d.perWb)n+=V(i,'perWb')*Math.min(4,adjW(s,i));
 for(const k of adjItems(s,o,i)){const j=s.items[k];if(ITEMS[j.id].ab&&works(s,j))b+=V(j,'ab')}
 if(d.pool==='buck'){g.buck=n;g.rip=cut(s,i,V(i,'rip'));g.temp=cut(s,i,b)}else g[d.pool]=cut(s,i,n+b);return g}
const blockOf=(s,o,i)=>{const g=gives(s,o,i);return g.temp+g.buck+g.store};
// ───── 新局 ─────
function newGame(seed,opts){const s={v:1,mode,seed:seed|0,rng:seed|0,stage:0,phase:'pick',gold:6,open:Array(C).fill(0),wt:Array(C).fill(0),wk:Array(C).fill(0),wo:Array(C).fill(0),eq:1,items:[],uid:1,opts:[],why:'start',fight:null,boss:null,over:null,
  stat:{by:{},hurt:{},turns:0,maxW:0,heavy:0,kills:0,sold:0}};
 for(let y=0;y<P.rows;y++)for(let x=0;x<P.cols;x++)s.open[y*N+x]=1;
 T.next(s);s.boss=T.pick(s,['giant','moth']);
 for(const [id,r,p] of [['dagger',0,1],['shield',0,14],['bandage',0,3],['dart',0,0]])s.items.push({u:s.uid++,id,up:0,r,p});
 const st=T.shuffle(s,[T.pick(s,['blood','pliers']),T.pick(s,['bash','buckler']),T.pick(s,['gear','whet']),T.pick(s,['knives','smoke'])]).slice(0,3);
 s.opts=st;return s}
function rollItems(s,n,minR){const own={};for(const i of s.items)own[i.id]=(own[i.id]||0)+1;const out=[];let g0=0;
 while(out.length<n&&g0++<200){const x=T.next(s),st=s.stage;let r=x<0.60-st*0.025?1:x<0.95-st*0.012?2:3;{const m=minR&&minR[out.length];if(m&&r<m)r=m}
  const pool=Object.keys(ITEMS).filter(k=>ITEMS[k].r===r&&!out.includes(k)&&(own[k]||0)<2);if(!pool.length)continue;out.push(T.pick(s,pool))}return out}
function openMap(s){s.phase='map';s.stage++;const k=KIND[s.stage],o=[];
 if(k==='f'){const gs=T.shuffle(s,GROUPS[TIER[s.stage]].map(g=>T.shuffle(s,g.slice())));o.push({k:'fight',en:gs[0],gold:P.gold[0]})}
 else if(k==='e'){const e=T.shuffle(s,['butcher','hexer','magma']);if(s.stage===8&&s.lastElite)e.splice(e.indexOf(s.lastElite),1);o.push({k:'elite',en:[e[0]],gold:P.gold[1]})}
 else if(k==='b')o.push({k:'boss',en:[s.boss],gold:0});
 else o.push({k:k==='s'?'shop':'forge'});
 s.opts=o}
const hpOf=(s,id)=>{const d=EN[id];let h=d.hp*P.hpAll*(d.boss?P.bossHp:d.elite?(s.stage>4?P.elite2:1):P.hpMul[s.stage]);return Math.round(h)};
const mkEn=(s,id)=>{const h=hpOf(s,id);return{q:s.eq++,id,hp:h,mhp:h,sh:0,burn:0,brk:0,i:T.int(s,EN[id].mv.length),it:{k:'wait'}}};
function startFight(s,o){let g=0;s.items=s.items.filter(i=>{if(i.p>=0)return true;g+=1+ITEMS[i.id].r;return false});s.gold+=g;s.stat.sold+=g;
 s.phase='fight';s.node=o.k;if(o.k==='elite')s.lastElite=o.en[0];
 s.fight={turn:0,ap:0,temp:0,buck:[],store:0,used:0,mv:0,gold:o.gold,en:o.en.map(id=>mkEn(s,id))};
 for(const e of s.fight.en)if(EN[e.id].boss)e.i=0;
 for(const i of s.items){i.spent=0;i.n=0;i.brn=0}newTurn(s,[])}
// 敵人瞄準裝備：丟幾次落點，挑蓋到最多道具的那次
function pattern(s,p,n){if(p==='rand'||p==='item'||P.aim<2)return pat1(s,p,n);const o=occ(s);let b=null,bv=-1;for(let t=0;t<P.aim;t++){const a=pat1(s,p,n);let v=0;for(const c of a)if(!s.wt[c]&&o[c]>=0)v++;if(v>bv){bv=v;b=a}}return b}
function pat1(s,p,n){const op=[];for(let c=0;c<C;c++)if(s.open[c])op.push(c);const out=[];const push=c=>{if(c>=0&&c<C&&s.open[c]&&!out.includes(c)&&out.length<n)out.push(c)};
 if(p==='row'||p==='col'){const st=T.pick(s,op),x=st%N,y=st/N|0,line=[];for(let i=0;i<N;i++){const c=p==='row'?y*N+i:i*N+x;if(s.open[c])line.push(c)}const o=T.int(s,Math.max(1,line.length-n+1));for(let i=0;i<n&&o+i<line.length;i++)push(line[o+i])}
 else if(p==='box'){const w=n>=8?4:n>=6?3:2,h=Math.ceil(n/w);let best=[];for(let t=0;t<6;t++){const v=T.next(s)<0.5&&n>=6,ww=v?h:w,hh=v?w:h,st=T.pick(s,op),l=[];for(let j=0;j<hh;j++)for(let i=0;i<ww;i++){const x=st%N+i,y=(st/N|0)+j;if(x<N&&y<N&&s.open[y*N+x])l.push(y*N+x)}if(l.length>best.length)best=l}best.forEach(push)}
 else if(p==='diag'){const st=T.pick(s,op),d=T.next(s)<0.5?1:-1;for(const m of [0,1,-1,2,-2,3,-3,4]){const x=st%N+m*d,y=(st/N|0)+m;if(x>=0&&x<N&&y>=0&&y<N)push(y*N+x)}}
 else if(p==='item'){const a=s.items.filter(i=>i.p>=0&&!pressed(s,i)&&ITEMS[i.id].w);const b=a.length?a:s.items.filter(i=>i.p>=0&&!pressed(s,i));if(b.length)T.shuffle(s,cellsOf(T.pick(s,b)).slice()).forEach(push)}
 let g0=0;while(out.length<n&&out.length<op.length&&g0++<99)push(T.pick(s,op));return out}
// 特殊傷口的瞄準：同一種形狀的所有候選位置裡，挑有效格最多的（同分用種子亂數）；不夠的格先補有效格。選完仍無效的那格改成割傷
// 有效：燒傷、詛咒＝壓到道具；凍傷＝緊鄰或壓到要花體力的道具；毒瘡＝緊鄰或壓到武器。已有傷口的格、只碰到燒壞道具的格都不算；重砸還要那格壓著道具（空格會砸空）
function goodCells(s,w,slam){const g=Array(C).fill(false);for(const i of s.items){if(i.p<0||i.brn||w===5&&!paid(i)||w===6&&!ITEMS[i.id].w)continue;for(const c of cellsOf(i))g[c]=true;if(w>=5)for(const c of adjOf(i))g[c]=true}const o=slam?occ(s):null;for(let c=0;c<C;c++)if(s.wt[c]||slam&&o[c]<0)g[c]=false;return g}
function spots(s,p,n){const op=[],L=[];for(let c=0;c<C;c++)if(s.open[c])op.push(c);
 if(p==='row'||p==='col')for(let k=0;k<N;k++){const line=[];for(let i=0;i<N;i++){const c=p==='row'?k*N+i:i*N+k;if(s.open[c])line.push(c)}if(line.length)for(let o=0;o<Math.max(1,line.length-n+1);o++)L.push(line.slice(o,o+n))}
 else if(p==='box'){const w=n>=8?4:n>=6?3:2,h=Math.ceil(n/w);for(const v of n>=6&&w!==h?[0,1]:[0]){const ww=v?h:w,hh=v?w:h;for(const st of op){const l=[];for(let j=0;j<hh;j++)for(let i=0;i<ww;i++){const x=st%N+i,y=(st/N|0)+j;if(x<N&&y<N&&s.open[y*N+x])l.push(y*N+x)}L.push(l.slice(0,n))}}}
 else if(p==='diag')for(const st of op)for(const d of [1,-1]){const l=[];for(const m of [0,1,-1,2,-2,3,-3,4]){const x=st%N+m*d,y=(st/N|0)+m;if(x>=0&&x<N&&y>=0&&y<N&&s.open[y*N+x])l.push(y*N+x)}L.push(l.slice(0,n))}
 else if(p==='item'){const a=s.items.filter(i=>i.p>=0&&!pressed(s,i)&&ITEMS[i.id].w);for(const i of a.length?a:s.items.filter(i=>i.p>=0&&!pressed(s,i)))L.push(T.shuffle(s,cellsOf(i).slice()).slice(0,n))}
 return L}
function aimed(s,w,p,n,slam){const g=goodCells(s,w,slam);let b=[[]],bv=-1;for(const l of spots(s,p,n)){let v=0;for(const c of l)if(g[c])v++;if(v>bv){bv=v;b=[l]}else if(v===bv)b.push(l)}
 const out=T.pick(s,b).slice();while(out.length<n){let a=[];for(let c=0;c<C;c++)if(s.open[c]&&!out.includes(c))a.push(c);if(!a.length)break;const q=a.filter(c=>g[c]);out.push(T.pick(s,q.length?q:a))}
 return{cells:out,ws:out.map(c=>g[c]?w:1)}}
function newTurn(s,ev){const f=s.fight;f.turn++;f.ap=P.ap;f.used=0;f.mv=P.free;s.stat.turns++;const o=occ(s);
 for(const i of s.items){i.n=0;const d=ITEMS[i.id];if(d.cd&&i.spent>0)i.spent--;if(!works(s,i))continue;
  if(d.boots)f.mv+=V(i,'boots');
  if(d.rage&&nWound(s)>=P.heavy*nOpen(s)){const n=V(i,'rage');f.ap+=n;ev.push({k:'ap',n,u:i.u})}
  if(d.cry&&adjOf(i).filter(c=>o[c]>=0).length>=V(i,'cryNeed')){f.ap++;ev.push({k:'ap',n:1,u:i.u})}}
 for(const e of f.en)e.brk=0;
 if(s.dry)return; // AI 往前算時不需要下一回合的出招
 for(const e of f.en)if(e.hp>0){const m=EN[e.id].mv[e.i%EN[e.id].mv.length];e.i++;
  if(m.k)e.it=m.k==='call'&&f.en.filter(x=>x.hp>0).length>=3?{k:'guard',n:6}:{...m};
  else{let n=m.n+(EN[e.id].boss?P.bossX:(P.extra[s.stage]&&m.n>1?P.extra[s.stage]:0))+Math.max(0,f.turn-P.rageTurn);e.it={k:'hit',w:m.w,slam:m.slam||m.p==='box'?1:0};if(m.w>2)Object.assign(e.it,aimed(s,m.w,m.p,n,e.it.slam));else{e.it.cells=pattern(s,m.p,n);e.it.ws=e.it.cells.map(()=>m.w)}}}
 ev.push({k:'turn',n:f.turn})}
// ───── 傷口落地 ─────
// 規則：格擋先抵 → 稻草人引走 → 已有傷口就滑到最近的沒傷格 → 找不到就死
// 胸甲：這隻敵人這次已經打進上限格數，後面的格直接取消，不扣格擋。頭盔：前幾個本來會落下的特殊傷口直接取消（被擋、砸空、胸甲取消的不算次數；取消的不算進胸甲的格數）
// 重砸（slam）：砸在沒有道具的格子就沒事；格擋擋 1 格要花 slamCost 點
function landing(s,o,c,ctx,slam,w){if(slam&&o[c]<0)return{r:'miss',c};const b=spend(ctx,slam?RU.slamCost:1);if(b)return{r:'block',c,rip:b.rip};if(w>1&&ctx.hel>0){ctx.hel--;return{r:'helm',c}}
 for(const i of s.items)if(ITEMS[i.id].decoy&&i.p>=0&&!i.brn){const used=ctx.dec[i.u]||0;if(used<V(i,'decoy')){const t=cellsOf(i).find(q=>!ctx.wt[q]);if(t!==undefined){ctx.dec[i.u]=used+1;c=t;break}}}
 if(ctx.wt[c]){const t=NEAR[c].find(q=>s.open[q]&&!ctx.wt[q]);if(t===undefined)return{r:'dead',c};ctx.wt[t]=1;return{r:'land',c:t,from:c}}
 ctx.wt[c]=1;return{r:'land',c}}
// 預告：照現在的格擋和擺法，每一格傷口最後會怎樣（UI、AI、實際結算同一套規則）
function tickPlan(s,wt){const a=[];for(let c=0;c<C;c++)if(s.wt[c]===2&&wt[c]&&s.wk[c]>0){const t=NEAR[c].find(q=>s.open[q]&&!wt[q]);if(t!==undefined)wt[t]=1;a.push({c,t})}return a}
// 預告直接拿副本跑一次「回合結束」，所以一定和實際相同。r：land 落下、helm 頭盔取消、block 擋下（rip 反擊多少）、miss 砸空、lid 胸甲取消、dead 塞不下、burn 燒壞道具 u
function forecast(s){if(!s.fight)return[];const d=clone(s),ev=[],out=[];d.dry=1;apply(d,{t:'end'},ev);
 for(const e of ev){if(e.k==='wound')out.push({r:'land',c:e.c,w:e.w,e:e.e,from:e.from,aim:e.aim});else if(e.k==='stop')out.push({r:e.by,c:e.c,w:e.w,e:e.e,aim:e.c,rip:e.rip});else if(e.k==='dead')out.push({r:'dead',c:e.c,w:e.w,e:e.e,aim:e.c});else if(e.k==='broke')out.push({r:'burn',c:e.c,w:3,e:-1,u:e.u})}return out}
function cookPlan(s,o){const a=[];for(const i of s.items)if(ITEMS[i.id].cook&&works(s,i)){let n=V(i,'cook');for(const c of adjOf(i))if(n&&s.wt[c]&&s.wt[c]!==4&&!a.some(q=>q.c===c)){a.push({c,u:i.u});n--}}return a}
// ───── 傷害 ─────
// 版本二的破招：頭目和菁英這回合每掉 breakQ 點血，預告就少最後 1 格；0 格就取消。只在玩家出手時算，敵人動手後不再變
let enemyTurn=false;
const canCrack=e=>!!(RU.breakQ&&e.hp>0&&e.it.cells&&(EN[e.id].boss||EN[e.id].elite));
const crackLeft=e=>canCrack(e)?RU.breakQ-e.brk:0; // 再掉幾點血就少 1 格
function crack(e,k,d,ev){if(!canCrack(e))return;e.brk+=d;let n=0;while(e.brk>=RU.breakQ&&e.it.cells){e.brk-=RU.breakQ;e.it.cells.pop();n++;if(!e.it.cells.length)e.it={k:'wait',broke:1}}if(n)ev.push({k:'crack',e:k,n,off:e.it.cells?0:1})}
function hit(s,k,n,src,ev,pure){const e=s.fight.en[k];if(!e||e.hp<=0||n<=0)return;const a=pure?0:(EN[e.id].arm||0);let d=Math.max(1,n-a);const ab=Math.min(e.sh,d);e.sh-=ab;d-=ab;d=Math.min(d,e.hp);e.hp-=d;if(RU.breakQ&&!enemyTurn)crack(e,k,d,ev);s.stat.by[src]=(s.stat.by[src]||0)+d;ev.push({k:'dmg',e:k,n:d,ab,src});
 if(e.hp<=0){s.stat.kills++;e.it={k:'wait'};ev.push({k:'kill',e:k,src});
  for(let c=0;c<C;c++)if(s.wt[c]===4&&s.wo[c]===e.q){s.wt[c]=1;s.wo[c]=0;ev.push({k:'uncurse',c,e:k})}}}
function heal(s,c,ev,u){if(!s.wt[c])return;ev.push({k:'heal',c,w:s.wt[c],u});s.wt[c]=0;s.wk[c]=0;s.wo[c]=0}
const healOrder=(s,o,curse)=>{const a=[];for(let c=0;c<C;c++)if(s.wt[c]&&(curse||s.wt[c]!==4))a.push(c);const pr=c=>(curse&&s.wt[c]===4?100:0)+(s.wt[c]===2?20:0)+(o[c]>=0?10:0)+(s.wt[c]===6?3:0)-(s.wt[c]===3||s.wt[c]===5?5:0);return a.sort((x,y)=>pr(y)-pr(x)||x-y)};
function checkWin(s,ev){if(s.fight.en.some(e=>e.hp>0))return false;const g=s.fight.gold;ev.push({k:'win'});
 if(s.node==='boss'){s.phase='over';s.over={win:true,reason:'打倒了'+EN[s.boss].n,stage:s.stage};s.fight=null;return true}
 for(let c=0;c<C;c++){if(s.wt[c]===3||s.wt[c]===5)s.wt[c]=0;if(s.wt[c]===2||s.wt[c]===6)s.wt[c]=1;s.wk[c]=0;s.wo[c]=0}
 healOrder(s,occ(s)).slice(0,P.heals[s.node]).forEach(c=>heal(s,c,ev));
 s.gold+=g;const n=s.node;s.fight=null;if(n==='elite')grow(s,P.eliteGrow,ev);
 for(const i of s.items){delete i.n;delete i.brn;delete i.spent}
 s.phase='pick';s.why=n;s.opts=rollItems(s,3,n==='elite'?[2,2,2]:[]);s.got=g;return true}
function grow(s,n,ev){s.open=s.open.slice();/* 推演用的副本和原局面共用 open，改之前先拆開 */for(const c of GROWORDER)if(n&&!s.open[c]){s.open[c]=1;n--;ev&&ev.push({k:'grow',c})}}
function strike(s,o,i,t,ev){const d=ITEMS[i.id],f=s.fight;const n=power(s,o,i);let ab=cut(s,i,V(i,'burn'));for(const k of adjItems(s,o,i)){const j=s.items[k];if(ITEMS[j.id].aburn&&works(s,j))ab+=V(j,'aburn')}
 let ts=[t];const alive=f.en.map((e,k)=>k).filter(k=>f.en[k].hp>0);if(d.all)ts=alive;else if(d.two)ts=[t,...alive.filter(k=>k!==t)].slice(0,2);
 for(const k of ts){for(let h=0;h<(V(i,'hits')||1);h++)hit(s,k,n,d.n,ev);const e=f.en[k];if(ab&&e.hp>0&&(n>0||d.thr)){e.burn+=ab;ev.push({k:'burn',e:k,n:ab})}
  const sn=d.stun?cut(s,i,V(i,'stun')):0;if(sn&&e.hp>0&&e.it.cells){e.it.cells.splice(-sn);e.it.ws.splice(-sn);ev.push({k:'stun',e:k});if(!e.it.cells.length)e.it={k:'wait'}}}
 if(d.thr){let m=V(i,'thrN');const td=cut(s,i,V(i,'thr'));for(const c of adjOf(i))if(m&&s.wt[c]){m--;ev.push({k:'throw',c,w:s.wt[c],e:t});s.wt[c]=0;s.wk[c]=0;s.wo[c]=0;hit(s,t,td,d.n,ev);if(f.en[t].hp<=0){const q=d.back?rear(s):front(s);if(q<0)break;t=q}}}}
// 目標是固定的，不用選：近身武器打最前面（最左）那隻，遠程打最後一隻，煙霧彈對塞最多傷口的那隻
const front=s=>s.fight.en.findIndex(e=>e.hp>0),rear=s=>{for(let k=s.fight.en.length-1;k>=0;k--)if(s.fight.en[k].hp>0)return k;return -1};
function targetOf(s,i){const d=ITEMS[i.id];if(d.smoke){let b=-1,v=-1;s.fight.en.forEach((e,k)=>{if(e.hp<=0||e.it.k==='wait')return;const n=e.it.cells?e.it.cells.length:0.5;if(n>v){v=n;b=k}});return b}return d.back?rear(s):front(s)}
const needs=(s,o,i)=>ITEMS[i.id].heal?'c':'';
function usable(s,o,i){const d=ITEMS[i.id];if(d.c===undefined||!works(s,i)||i.n>=(d.uses||1)||i.spent||costOf(s,i)>s.fight.ap||noRoom(s)&&venomOn(s,i).length)return false;
 if(d.thr)return adjW(s,i)>0;if(d.heal){for(let c=0;c<C;c++)if(s.wt[c]&&s.wt[c]!==4)return true;return false}
 if(d.healAdj)return adjOf(i).some(c=>s.wt[c]&&s.wt[c]!==4);if(d.healAny)return s.wt.some(t=>t&&t!==4);if(d.holy)return nWound(s)>0;
 if(d.smoke)return s.fight.en.some(e=>e.hp>0&&e.it.k!=='wait');
 if(d.mirror)return adjItems(s,o,i).some(k=>ITEMS[s.items[k].id].w&&works(s,s.items[k])&&power(s,o,s.items[k])>0);return true}
// 這件現在為什麼不能用（給畫面顯示；'' ＝可以用）
function whyNot(s,o,i){const d=ITEMS[i.id];if(d.c===undefined||usable(s,o,i))return'';if(i.p<0)return'還沒放進背包';if(i.brn)return'燒壞了，這場戰鬥不能用';if(!works(s,i))return'被傷口壓住，停用中';if(i.spent)return d.cd?'還要等 '+i.spent+' 回合':'這場用過了';if(i.n>=(d.uses||1))return'這回合用過了';
 if(noRoom(s)&&venomOn(s,i).length)return'旁邊有毒瘡，每一格都有傷口了，沒地方再多一格割傷';if(costOf(s,i)>s.fight.ap)return iceOn(s,i).length?'體力不夠（凍傷多收 1 點）':'體力不夠';return'現在沒有對象'}
const canStanch=(s,c)=>!!(s.fight&&s.fight.ap>=1&&s.wt[c]===2&&s.wk[c]>0); // 還在流的才需要按
const moveCost=s=>s.fight.mv>0?0:1; // mv＝這回合還剩幾次不用再付體力的搬動
// ───── 合法操作 ─────
function placements(s,o,k,a,t){const i=s.items[k],sh=ITEMS[i.id].sh;for(let r=0;r<CELLS[sh].length;r++)for(let p=0;p<C;p++)if(!(i.p===p&&i.r===r)&&canPlace(s,o,k,sh,r,p))a.push({t,u:i.u,r,p})}
// 整理背包：不在戰鬥時（整理、挑道具、商店）都能做，不花錢也不離開目前階段
function tidyActs(s,o,a){s.items.forEach((i,k)=>{placements(s,o,k,a,'put');if(i.p>=0)a.push({t:'off',u:i.u})});
 for(let c=0;c<C;c++)if(s.wt[c])for(let d=0;d<C;d++)if(s.open[d]&&!s.wt[d]&&o[d]<0)a.push({t:'wound',a:c,b:d})}
function legalActions(s){const a=[];if(s.over)return a;const o=occ(s);
 if(s.phase==='pick'){s.opts.forEach((_,i)=>a.push({t:'take',i}));a.push({t:'skip'});tidyActs(s,o,a)}
 else if(s.phase==='map'){s.opts.forEach((_,i)=>a.push({t:'go',i}));tidyActs(s,o,a)}
 else if(s.phase==='fight'){const f=s.fight;
  s.items.forEach((i,k)=>{if(usable(s,o,i)){const n=needs(s,o,i);
    if(n==='c'){for(let c=0;c<C;c++)if(s.wt[c]&&s.wt[c]!==4)a.push({t:'use',u:i.u,c})}
    else a.push({t:'use',u:i.u})}
   if(f.ap>=moveCost(s)&&!locked(s,i))placements(s,o,k,a,'move')});
  for(let c=0;c<C;c++)if(canStanch(s,c))a.push({t:'stanch',c});
  if(f.ap>=1)a.push({t:'punch'});a.push({t:'end'})}
 else if(s.phase==='shop'){s.opts.forEach((x,i)=>{if(!x.sold&&x.cost<=s.gold&&!(x.k==='heal'&&!nWound(s))&&!(x.k==='grow'&&nOpen(s)>=C))a.push({t:'buy',i})});a.push({t:'leave'});tidyActs(s,o,a)}
 else if(s.phase==='forge'){for(const i of s.items)if(!i.up)a.push({t:'up',u:i.u});a.push({t:'leave'})}
 return a}
// ───── 執行 ─────
const bad=m=>{throw Error('不合法：'+m)};
const TIDY={put:1,off:1,wound:1};
function apply(s,a,ev){enemyTurn=a.t==='end';if(s.over)bad('已結束');const o=occ(s),byU=u=>{const k=s.items.findIndex(i=>i.u===u);if(k<0)bad('沒有這件道具');return k};
 if(TIDY[a.t]&&(s.phase==='map'||s.phase==='pick'||s.phase==='shop')){
  if(a.t==='put'){const k=byU(a.u),i=s.items[k];if(!canPlace(s,o,k,ITEMS[i.id].sh,a.r,a.p))bad('放不下');i.r=a.r;i.p=a.p}
  else if(a.t==='off'){const i=s.items[byU(a.u)];if(i.p<0)bad('已在外面');i.p=-1}
  else{if(!s.wt[a.a]||!s.open[a.b]||s.wt[a.b]||o[a.b]>=0)bad('傷口');s.wt[a.b]=s.wt[a.a];s.wk[a.b]=s.wk[a.a];s.wo[a.b]=s.wo[a.a];s.wt[a.a]=0;s.wk[a.a]=0;s.wo[a.a]=0}
  return}
 if(s.phase==='pick'){if(a.t==='take'){const id=s.opts[a.i];if(!id)bad('選項');s.items.push({u:s.uid++,id,up:0,r:0,p:-1});ev.push({k:'take',id});}
  else if(a.t==='skip')s.gold+=P.skip;else bad(a.t);openMap(s);return}
 if(s.phase==='map'){
  if(a.t==='go'){const p=s.opts[a.i];if(!p)bad('路線');
   if(p.en){startFight(s,p);ev.push({k:'fight'})}
   else{s.phase=p.k;s.opts=[];if(p.k==='shop'){s.opts=rollItems(s,4).map(id=>({k:'item',id,cost:P.price[ITEMS[id].r-1]}));s.opts.push({k:'heal',n:4,cost:P.priceHeal},{k:'grow',n:2,cost:P.priceGrow})}}}
  else bad(a.t);return}
 if(s.phase==='shop'){if(a.t==='leave'){openMap(s);return}const x=s.opts[a.i];if(a.t!=='buy'||!x||x.sold||x.cost>s.gold)bad('買不起');if(x.k==='heal'&&!nWound(s)||x.k==='grow'&&nOpen(s)>=C)bad('用不到');s.gold-=x.cost;s.opts=s.opts.map(q=>q===x?{...q,sold:1}:q);
  if(x.k==='item'){s.items.push({u:s.uid++,id:x.id,up:0,r:0,p:-1});ev.push({k:'take',id:x.id})}else if(x.k==='heal')healOrder(s,o,true).slice(0,x.n).forEach(c=>heal(s,c,ev));else grow(s,x.n,ev);return}
 if(s.phase==='forge'){if(a.t==='up'){const i=s.items[byU(a.u)];if(i.up)bad('已強化');i.up=1;ev.push({k:'up',u:i.u})}else if(a.t!=='leave')bad(a.t);openMap(s);return}
 // 戰鬥
 const f=s.fight;
 if(a.t==='use'){const k=byU(a.u),i=s.items[k],d=ITEMS[i.id];if(!usable(s,o,i))bad('不能用');const nd=needs(s,o,i);if(nd==='c'&&!(s.wt[a.c]&&s.wt[a.c]!==4))bad('傷口');
  const ice=iceOn(s,i),ven=venomOn(s,i);f.ap-=costOf(s,i);i.n++;if(d.once)i.spent=1;if(d.cd)i.spent=d.cd;const tg=targetOf(s,i);ev.push({k:'use',u:i.u,e:tg});
  if(d.block){const g=gives(s,o,i),was=f.store;f.temp+=g.temp;if(g.store)f.store=Math.max(was,Math.min(storeCap(s),was+g.store));for(let q=0;q<g.buck;q++)f.buck.push(g.rip);f.buck.sort((a,b)=>b-a);ev.push({k:'block+',n:g.temp+g.buck+f.store-was,full:g.store&&f.store-was<g.store?1:0})}
  if(d.w)strike(s,o,i,tg,ev);
  if(d.perB&&RU.bashKeep<1){f.temp=Math.floor(f.temp*RU.bashKeep);f.store=Math.floor(f.store*RU.bashKeep);f.buck.length=Math.floor(f.buck.length*RU.bashKeep)}
  if(d.mirror){let b=null,bv=0;for(const q of adjItems(s,o,i)){const j=s.items[q];if(ITEMS[j.id].w&&works(s,j)){const v=power(s,o,j)*(V(j,'hits')||1);if(v>bv){bv=v;b=j}}}if(b)strike(s,o,b,targetOf(s,b),ev)}
  if(d.heal){heal(s,a.c,ev,i.u);const m=V(i,'heal')-1;if(m)healOrder(s,o).slice(0,m).forEach(c=>heal(s,c,ev,i.u))}
  if(d.healAdj){let m=V(i,'healAdj');for(const c of healOrder(s,o))if(m&&adjOf(i).includes(c)){heal(s,c,ev,i.u);m--}}
  if(d.healAny)healOrder(s,o).slice(0,V(i,'healAny')).forEach(c=>heal(s,c,ev,i.u));
  if(d.holy)healOrder(s,o,true).slice(0,V(i,'holy')).forEach(c=>heal(s,c,ev,i.u));
  if(d.ap){f.ap+=V(i,'ap');ev.push({k:'ap',n:V(i,'ap'),u:i.u})}
  if(d.smoke){f.en[tg].it={k:'wait',smoke:1};ev.push({k:'smoke',e:tg})}
  for(const c of ice)if(s.wt[c]===5){s.wt[c]=0;s.wk[c]=0;ev.push({k:'shatter',c,u:i.u})}
  if(ven.length){const c=nearestFree(s,ven);if(c>=0){s.wt[c]=1;s.wk[c]=0;s.stat.hurt['毒瘡']=(s.stat.hurt['毒瘡']||0)+1;ev.push({k:'wound',c,w:1,e:-1,from:ven[0],by:'venom'})}}
  f.used++;
  for(const j of s.items)if(j!==i&&works(s,j)){const q=ITEMS[j.id];if(q.glove&&f.used===V(j,'glove')){f.ap++;ev.push({k:'ap',n:1,u:j.u})}if(q.bell&&f.used<=3)f.en.forEach((e,z)=>hit(s,z,V(j,'bell'),q.n,ev))}
  checkWin(s,ev);return}
 if(a.t==='move'){const k=byU(a.u),i=s.items[k],mc=moveCost(s);if(f.ap<mc||locked(s,i)||(i.p===a.p&&i.r===a.r)||!canPlace(s,o,k,ITEMS[i.id].sh,a.r,a.p))bad('不能搬');f.ap-=mc;if(!mc)f.mv--;i.r=a.r;i.p=a.p;if(i.n&&!(RU.freeGuard&&ITEMS[i.id].block)){i.n=0;ev.push({k:'ready',u:i.u})}ev.push({k:'move',u:i.u});return}
 if(a.t==='stanch'){if(!canStanch(s,a.c))bad('止血');f.ap--;s.wt[a.c]=1;s.wk[a.c]=0;ev.push({k:'stanch',c:a.c});return}
 if(a.t==='punch'){if(f.ap<1)bad('揮拳');f.ap--;hit(s,front(s),P.punch,'拳頭',ev,true);checkWin(s,ev);return}
 if(a.t!=='end')bad(a.t);
 // 回合結束：藥鍋 → 流血擴散、燒傷凍傷倒數 → 敵人塞傷口 → 敵人燃燒
 for(const g of cookPlan(s,o))heal(s,g.c,ev,g.u);
 const die=(why,who,c,w,e)=>{s.over={win:false,reason:why,stage:s.stage,by:who};s.phase='over';ev.push({k:'dead',c,w,e})};
 const plan=tickPlan(s,s.wt.slice());
 for(const g of plan){if(g.t===undefined){die('流血止不住，每一格都有傷口了','流血',g.c,1,-1);return}s.wt[g.t]=1;s.wk[g.t]=0;s.stat.hurt['流血']=(s.stat.hurt['流血']||0)+1;ev.push({k:'wound',c:g.t,w:1,e:-1,from:g.c});s.wk[g.c]--}
 for(let c=0;c<C;c++)if((s.wt[c]===3||s.wt[c]===5)&&--s.wk[c]<=0){const j=s.wt[c]===3&&o[c]>=0?s.items[o[c]]:null;ev.push({k:'fade',c,w:s.wt[c]});s.wt[c]=0;s.wk[c]=0;if(j&&!j.brn){j.brn=1;ev.push({k:'broke',c,u:j.u})}}
 const ctx={temp:f.temp,buck:f.buck,store:f.store,dec:{},wt:s.wt,hel:helmN(s)},lid=lidOf(s);
 const calls=[];
 for(let k=0;k<f.en.length;k++){const e=f.en[k];if(e.hp<=0)continue;const it=e.it,nm=EN[e.id].n;let got=0;
  if(it.k==='hit'){for(let z=0;z<it.cells.length;z++){const c=it.cells[z],w=it.ws[z];if(got>=lid){ev.push({k:'stop',c,by:'lid',w,e:k});continue}const keep=s.wt.slice(),free=j=>!j.brn&&!cellsOf(j).some(q=>keep[q]);const L=landing(s,o,c,ctx,it.slam,w);
    if(L.r==='dead'){die(nm+'的'+W[w].n+'塞不進去了，每一格都有傷口了',nm,c,w,k);return}
    if(L.r==='land'){got++;s.wt[L.c]=w;s.wk[L.c]=W[w].k||0;s.wo[L.c]=w===4?e.q:0;s.stat.hurt[nm]=(s.stat.hurt[nm]||0)+1;ev.push({k:'wound',c:L.c,w,e:k,from:L.from,aim:c});
     for(const j of s.items){const d=ITEMS[j.id];if(d.mask&&j.p>=0&&free(j))f.en.forEach((x,z)=>hit(s,z,V(j,'mask'),d.n,ev))}}
    else{ev.push({k:'stop',c:L.c,by:L.r,w,e:k,rip:L.rip||undefined});if(L.rip)hit(s,k,L.rip,'反擊',ev,true)}
    if(L.r==='land'&&o[L.c]>=0){const j=s.items[o[L.c]];if(ITEMS[j.id].thorn&&free(j))hit(s,k,V(j,'thorn'),'荊棘藤',ev)}
    if(e.hp<=0)break}}
  else if(it.k==='guard'){for(const x of f.en)if(x.hp>0)x.sh+=it.n;ev.push({k:'guard',e:k,n:it.n})}
  else if(it.k==='call')calls.push([k,it.id])}
 f.temp=0;f.buck=[];f.store=ctx.store; // 只有塔盾的存量留到之後
 f.en.forEach((e,k)=>{if(e.hp>0&&e.burn>0){hit(s,k,e.burn,'燃燒',ev,true);e.burn--}});
 for(const [k,id] of calls)if(f.en[k].hp>0){const q=mkEn(s,id);q.hp=q.mhp=Math.round(EN[id].hp*(s.stage>=8?1.5:1));f.en=f.en.filter(x=>x.hp>0);f.en.push(q);ev.push({k:'call',e:k,id})}
 const w=nWound(s);if(w>s.stat.maxW)s.stat.maxW=w;if(!s.stat.heavy&&w>=P.heavy*nOpen(s))s.stat.heavy=s.stage;
 if(checkWin(s,ev))return;newTurn(s,ev)}
function step(state,action){const s=clone(state),events=[];apply(s,action,events);return{state:s,events}}
// 看得到的資訊：只列畫面上有的欄位（白名單），新加的內部欄位不會自己漏出來。頭目是誰，要到第 12 關的出發卡才出現在 opts
function observe(s){const f=s.fight,o={mode:s.mode,stage:s.stage,phase:s.phase,gold:s.gold,open:s.open,wt:s.wt,wk:s.wk,wo:s.wo,opts:s.opts,over:s.over,
  items:s.items.map(i=>({u:i.u,id:i.id,up:i.up,r:i.r,p:i.p,...(f?{n:i.n,spent:i.spent,brn:i.brn}:{})})),
  fight:f?{turn:f.turn,ap:f.ap,temp:f.temp,buck:f.buck,store:f.store,used:f.used,mv:f.mv,en:f.en.map(e=>({q:e.q,id:e.id,hp:e.hp,mhp:e.mhp,sh:e.sh,burn:e.burn,brk:e.brk,it:e.it}))}:null};
 if(s.phase==='pick'){o.why=s.why;if(s.why!=='start')o.got=s.got}
 return JSON.parse(JSON.stringify(o))}
// 給會往前算的 AI：用看得到的資訊重建一個假局面，亂數是假的
function imagine(obs,fake){const kind={f:'fight',e:'elite',b:'boss'}[KIND[obs.stage]];
 const s=clone({v:1,why:'',...obs,stat:{by:{},hurt:{},turns:0,maxW:0,heavy:0,kills:0,sold:0}});s.rng=fake|0;s.seed=0;s.uid=1+Math.max(0,...s.items.map(i=>i.u));s.node=kind;s.eq=1+Math.max(0,...(s.fight?s.fight.en:[]).map(e=>e.q));s.lastElite=null;s.boss=null;
 if(s.fight){s.fight.gold=kind==='elite'?P.gold[1]:kind==='boss'?0:P.gold[0];for(const e of s.fight.en){e.i=0;if(EN[e.id].boss)s.boss=e.id}}
 if(!s.boss)s.boss=T.pick(s,['giant','moth']); // 還沒看到頭目就用猜的
 return s}
const result=s=>s.over?{win:s.over.win,reason:s.over.reason,stage:s.over.stage}:null;
const hash=s=>T.hash(s);
return{mode,RU,weak,cut,canCrack,crackLeft,newGame,legalActions,step,observe,result,hash,imagine,apply,clone,P,ITEMS,EN,W,WI,SH,ROT,CELLS,ADJ,N,C,RN,FN,KIND,V,desc,armText,occ,cellsOf,adjOf,adjItems,adjW,pressed,works,locked,canPlace,power,blockOf,costOf,baseCost,paid,guard,storeCap,helmN,lidOf,gives,iceOn,venomOn,noRoom,goodCells,whyNot,canStanch,usable,needs,moveCost,targetOf,front,rear,forecast,nOpen,nWound,isFull,hpOf,landing}}
// ───── 對外 ─────
const SET={brawl:make('brawl')};
const of=m=>{const r=SET[m||'brawl'];if(!r)throw Error('沒有這個版本：'+m);return r};
const API={MODES,RULES,of,make,tune:(m,t)=>SET[m]=make(m,t), // tune 只給試數值用
 newGame:(seed,opts)=>of(opts&&opts.mode).newGame(seed,opts),imagine:(obs,fake)=>of(obs.mode).imagine(obs,fake),
 SH,ROT,CELLS,ADJ,N,C};
// 第一個參數是局面的函式：看 s.mode 用那一版
for(const k of ['legalActions','step','observe','result','hash','apply','clone','occ','pressed','works','weak','locked','canPlace','power','blockOf','costOf','guard','storeCap','helmN','lidOf','gives','iceOn','venomOn','noRoom','goodCells','whyNot','canStanch','usable','needs','moveCost','targetOf','front','rear','forecast','nOpen','nWound','isFull','hpOf','landing','adjItems','adjW'])API[k]=(s,...a)=>of(s.mode)[k](s,...a);
if(typeof module!=='undefined'&&module.exports)module.exports=API;else g.Core=API;
})(typeof globalThis!=='undefined'?globalThis:this);
