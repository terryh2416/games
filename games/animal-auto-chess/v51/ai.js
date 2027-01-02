// 三個電腦：同一個評分函式，只有偏好權重不同。只吃 CORE.view(S,座位)（玩家畫面上也看得到的資訊）。
// AI.think(view,偏好) → {a:動作,why:理由,score,second:{a,why,score}}；每次從現況重算，把所有動作放在同一張表比分數。
(function(g){
'use strict';
const CORE=typeof require!=='undefined'?require('./core.js'):g.CORE;
function make(C){
const Z=C.Z,X=C.將招,{STYLE,SPOT,FIT,分,賞}=C.D.AI;
// 偏好：merge 合成、pair 湊對、body 填滿場上、spread 站開（正）或站一起（負）、tr 多看重特性、like 特別喜歡的種類或職業，選指揮官也看它
// 花錢：看＝看情況（預設）、光＝有想要的就花光、滿＝先存到利息最多，場上有空位才花
for(const k in STYLE)STYLE[k].花='看';
// 寶箱每個選項值多少（起點照模擬 寶箱 的冠軍率排），點誰再另外加分
const CV={gold:6,roll:4,slot:9,pick:0,copy:6,range:5,speed:6,revive:6,inc:4,hp:3,shop:5,kind:3,vault:.25,vroll:2,vtill:3};
const SEAT=['穩','甲','乙','丙'];
const VAL=[1,2.2,4.8];
// 每種動物喜歡站第幾排（0 最前）
const ROW={};for(const k of C.ALL)ROW[k]=C.D.AI.ROW[C.LINES[k].職];
const TRS=C.TR,LID={},LM=C.ALL.map((k,i)=>{LID[k]=i;return 1<<TRS.indexOf(C.LINES[k].種)|1<<TRS.indexOf(C.LINES[k].職)}),NT=TRS.length,BIG=TRS.map(t=>C.KS.includes(t)?分.種:分.職),CNT=new Int8Array(NT),LI=new Int8Array(40),WO=new Float64Array(40),MA=new Int32Array(40);
// 打法：這幾種動物站哪裡另外算。row 想站第幾排（0 最前）、w 多在意、hug 旁邊每有 1 隻同伴加幾分、why 理由
const place=(u,cell,W,mine)=>{if(新())return 新位(u,cell,W,mine);const r=cell/5|0,c=cell%5,P=SPOT[u.line]||{};let s=-Math.abs(r-ROW[u.line])*1.2-Math.abs(c-2)*.12-(P.w?Math.abs(r-P.row)*P.w:0);
 for(const v of mine)if(v.id!==u.id&&v.pos<20){const d=C.DIST[20+cell][20+v.pos];if(d===1){s-=W.spread;if(P.hug)s+=P.hug}}return MP?s+地(u,cell,mine):s};
// 場地站位：MP＝這次 think 看到的場地和主公（平地是 null，分數和以前一樣）
let MP=null;
const 地=(u,cell,mine)=>{const L=C.LINES[u.line],pos=20+cell,m=MP;let s=0;
 if(m.牆.length&&!L.shot&&!L.fly&&(cell%5===1||cell%5===3))s+=.8; // 對著門
 if(m.倉.includes(pos)&&!L.shot)s+=4;                             // 站糧倉
 if(m.草.includes(pos)&&!新())s+=L.shot||L.fly?1.6:.5;                    // 躲草叢
 if(m.火欄.length&&m.火欄.indexOf(cell%5)<2)s-=.7;                 // 先燒的兩欄少站
 if(m.主>=0&&C.DIST[pos][20+m.主]===1)s+=L.shot?.3:.8;             // 護著主公
 return s};
// 新鎖敵（只有三國開）：射程、鎖定、落點都跟規則拿（C.看、C.落點），不寫死。看場＝這次 think 看到的地圖、天氣和對手上回合的陣形
const 新=()=>!!((C.CFG.新鎖||C.D.新鎖)&&C.看);
let 看場={場:{},圖:'',敵:[],記:{}};
const 設看場=V=>{看場={場:{圖:V.圖,天:V.場&&V.場.天||undefined,寶:V.遠征?[V.遠征.寶||[],[]]:undefined,s:0},圖:V.圖,敵:V.opp>=0&&V.players[V.opp]?V.players[V.opp].shown:[],記:{}}};
const 記住=(k,f)=>k in 看場.記?看場.記[k]:看場.記[k]=f();
const 看=(u,s=0)=>記住(s+u.line+u.star+JSON.stringify(u.b||0),()=>C.看({line:u.line,star:u.star,b:u.b},{...看場.場,s}));
// 落在對手哪一格（整盤座標）；不飛的回 -1
const 落=(u,cell)=>記住('落'+u.line+cell,()=>{const x=C.落點([{id:1,line:u.line,star:u.star,cell}],看場.敵.map((e,i)=>({...e,id:i+2})),看場.圖)[1];return x===undefined?-1:x});
const 新位=(u,cell,W,mine)=>{const L=C.LINES[u.line],P=SPOT[u.line]||{},r=cell/5|0,c=cell%5,pos=20+cell,草=MP?MP.草:[],飛=L.fly?落(u,cell):-1,敵=看場.敵;let s=-Math.abs(c-2)*.12;
 if(飛>=0){ // 刺客：站哪一直排決定落點。看過對手就落在遠程旁邊；自己站哪排沒差，讓出前面
  s-=(3-r)*.4;const d=敵.filter(e=>C.LINES[e.line].shot).map(e=>C.DIST[飛][19-e.cell]);if(d.length)s+=Math.max(0,4-Math.min(...d))*.6}
 else if(L.shot){ // 遠程：站在「射程剛好打到對手第 1 排」那一排；躲草叢、看過對手的再加減
  const R=看(u).射;s-=Math.abs(r-Math.max(0,Math.min(3,R-1)))*1.2;if(草.includes(pos))s+=1.6;
  let 打=0,被=0;for(const e of 敵){const d=C.DIST[pos][19-e.cell];if(!C.LINES[e.line].fly&&d<=R)打++;if(C.LINES[e.line].shot&&d<=看(e,1).射&&!草.includes(pos))被++}s+=Math.min(3,打)*.2-被*.15}
 else{s-=Math.abs(r-ROW[u.line])*1.2+(P.w?Math.abs(r-P.row)*P.w:0);
  if(草.length)for(const v of mine)if(v.id!==u.id&&v.pos<20&&C.LINES[v.line].shot&&草.includes(20+v.pos)&&C.DIST[pos][20+v.pos]===1)s+=.3} // 擋住草叢旁邊的格子
 for(const v of mine)if(v.id!==u.id&&v.pos<20&&C.DIST[pos][20+v.pos]===1){s-=W.spread;if(P.hug)s+=P.hug}
 return MP?s+地(u,cell,mine):s};
const 站因=u=>{const L=C.LINES[u.line];if(!新()||!L.shot&&!L.fly)return SPOT[u.line]?SPOT[u.line].why:'';if(L.shot)return SPOT[u.line]&&SPOT[u.line].hug?SPOT[u.line].why:`射程 ${看(u).射} 格，站這裡開場就打得到前排`;return 落(u,0)<0?SPOT[u.line]?SPOT[u.line].why:'':'這一直排飛過去，落在對手後排旁邊'};
// 記住算過的陣容分：同一批動物、同樣的喜好，答案一定一樣（只為了快，不影響結果）
let MEM=new Map();
function hold4(V,W,U){let k=V.slots+V.me.cap+W.tr;for(const t in W.like)k+=t+W.like[t];for(const u of U){k+='|'+u.line+u.star;if(u.b)k+=JSON.stringify(u.b)}let o=MEM.get(k);if(!o){if(MEM.size>3000)MEM=new Map();MEM.set(k,o={})}return o}
function think(V,W){MP=V.場||V.主公?{牆:[],草:[],倉:[],火欄:[],...(V.場||{}),主:V.主公?V.主公.cell:-1}:null;if(新())設看場(V);if(V.遠征&&V.遠征.待.length)return 選路(V,W);const me=V.me,U=me.units,F=U.filter(u=>u.pos<20),B=U.filter(u=>u.pos>=20),nm=(k,s)=>C.LINES[k].名[s-1],c=[],add=(a,score,why)=>c.push({a,score,why});
 // 開局選指揮官：喜歡的種類、職業優先，再看商店這 3 張有幾張對得上
 /* 同陣營有兩位：看商店名字的長度單雙挑一位（同種子一定一樣） */if(!me.cap){me.offer.forEach((t,i)=>{const n=me.shop.filter(k=>k&&(C.LINES[k].種===C.屬(t)||C.LINES[k].職===C.屬(t))).length,屬=C.屬(t),同=C.旗下(屬),籤=同.length>1&&同.indexOf(t)===me.shop.join('').length%同.length?.05:0;add({t:'cap',i},(W.like[屬]||0)*2+n*.3-i*.01+籤,`選${C.將名(t)}：${W.like[屬]?'本來就喜歡'+C.TRAIT[屬].類:n?'商店有 '+n+' 張'+C.TRAIT[屬].類:Z.差不多}`)});c.sort((a,b)=>b.score-a.score);return{...c[0],second:c[1]}}
 const worth=u=>VAL[u.star-1]+(u.b?.8*((u.b.rg?1:0)+(u.b.sp?1:0)+(u.b.rv?1:0)+(u.b.k?1:0)):0);
 const Q=C.CFG,sk=me.sk,on=t=>X[me.cap]===t&&!sk.off,cap=sk.off?'':me.cap,int=g=>C.interest(g,cap);
 // 存錢：花這筆下回合少幾金利息 × 多在乎利息。快出局、快打完時不在乎
 const care=W.花==='光'?0:W.花==='滿'?(U.length<V.slots?0:30):V.stage==='冠軍賽'?(me.hp<=5?0:2):me.hp<=3?0:me.hp<=6?2:4;
 const wg=(g,w)=>{const x=int(g),y=Math.min(x,Q.perMax);return y+(V.round<=CV.vtill?(x-y)*w:0)},lost=(c,w=CV.vault)=>(wg(me.gold,w)-wg(Math.max(0,me.gold-c),w))*care; // 金庫超過別人上限的那幾金，只在乎 CV.vault 成
 const freeR=me.free>0;
 const like=k=>(W.like[C.LINES[k].種]||0)+(W.like[C.LINES[k].職]||0);
 // 陣容分：星等＋特性（2 隻、3 隻）；場上怎麼換、要不要買新的一種都看這個
 // 每隻先換成「哪一種」和「算哪幾類」的位元；拿掉一隻時只扣牠獨有的類，不用整隊重數
 const MU=TRS.map(t=>(1+(W.like[t]||0))*W.tr),CI=TRS.indexOf(C.屬(me.cap));
 const sum=(s,n)=>{const avg=s/Math.max(1,n);let r=s;for(let t=0;t<NT;t++){const c=CNT[t];if(c>1){const z=MU[t]*avg*(CI===t?1.5:1);r+=z*BIG[t][Math.min(c,BIG[t].length-1)]}}return r};
 const load=L=>{CNT.fill(0);for(let i=0;i<L.length;i++){const u=L[i];LI[i]=LID[u.line];WO[i]=worth(u);let m=LM[LI[i]];if(u.b&&u.b.k)for(const k of u.b.k)m|=1<<TRS.indexOf(k);MA[i]=m}for(let i=0;i<L.length;i++){let had=0;for(let j=0;j<i;j++)if(LI[j]===LI[i])had|=MA[j];const m=MA[i]&~had;for(let t=0;t<NT;t++)if(m>>t&1)CNT[t]++}return L.length};
 const team=L=>{const n=load(L);let s=0;for(let i=0;i<n;i++)s+=WO[i];return sum(s,n)};
 const only=(i,n)=>{let o=0;for(let j=0;j<n;j++)if(j!==i&&LI[j]===LI[i])o|=MA[j];return MA[i]&~o};
 const best=L=>{let n=load(L);while(n>V.slots){let bi=0,bv=-1;for(let i=0;i<n;i++){const m=only(i,n);let s=0;for(let j=0;j<n;j++)if(j!==i)s+=WO[j];for(let t=0;t<NT;t++)if(m>>t&1)CNT[t]--;const v=sum(s,n-1);for(let t=0;t<NT;t++)if(m>>t&1)CNT[t]++;if(v>bv){bv=v;bi=i}}const m=only(bi,n);for(let t=0;t<NT;t++)if(m>>t&1)CNT[t]--;for(let j=bi;j<n-1;j++){LI[j]=LI[j+1];WO[j]=WO[j+1];MA[j]=MA[j+1]}n--}let s=0;for(let i=0;i<n;i++)s+=WO[i];return sum(s,n)};
 // 買
 const memo={},H=hold4(V,W,U),add1=k=>H[k]===undefined?H[k]=best(U.concat({line:k,star:1})):H[k],base=H._===undefined?H._=best(U):H._,buyScore=k=>memo[k]||(memo[k]=buyRaw(k)),buyRaw=k=>{const own=[1,2].map(s=>U.some(u=>u.line===k&&u.star===s));let s=like(k)*2,why='';s+=2.2*(add1(k)-base);const hv=U.filter(u=>u.line===k).reduce((n,u)=>n+C.copies(u.star),0);if(hv&&hv+V.pool[k]+1<4)s-=2;
  if(own[0]){let n=1;while(n<2&&own[n])n++;s+=W.merge+W.pair*(n-1);why=`能合成${nm(k,n+1)}`}
  else{const have=U.filter(u=>u.line===k).reduce((n,u)=>n+C.copies(u.star),0),room=U.length<V.slots;s+=(room?W.body:0)+(have?W.pair*(1+.35*have)*(V.pool[k]>0?1:.3):.6)+.08*V.pool[k];why=room?`場上還有空位，買${nm(k,1)}補上`:have?`手上有${C.LINES[k].名[0]}${C.Z.湊}，繼續湊`:`先買${nm(k,1)}放著等湊對`}return[s,why]};
 const full=B.length>=V.bench;let want=null,hold=false;
 me.shop.forEach((k,i)=>{if(!k||me.gold<V.cost)return;let[s,why]=buyScore(k);const l=lost(V.cost);if(l&&s>1.2&&s-l<=1.2)hold=true;s-=l;if(freeR&&s<6)s-=4;if(full&&!U.some(u=>u.line===k&&u.star===1)){if(!want||s>want[0])want=[s,k];return}if(s>1.2)add({t:'buy',i},s+20,why)});
 // 賣：備戰區滿了又有更想要的
 if(want)for(const u of B){const kin=U.some(v=>v!==u&&v.line===u.line),s=want[0]-(best(U)-best(U.filter(v=>v!==u)))*3-worth(u)-(kin?2.5:0)-like(u.line);if(s>0)add({t:'sell',id:u.id},s,`備戰區滿了，賣${nm(u.line,u.star)}換${nm(want[1],1)}`)}
 // 上場、換人
 const used=new Set(F.map(u=>u.pos)),cells=[];if(MP){for(const c of MP.牆)used.add(c-20);if(MP.主>=0)used.add(MP.主)}for(let i=0;i<20;i++)if(!used.has(i))cells.push(i);
 const bestCell=(u,M)=>{let b=-1,bs=-99;for(const x of cells){const s=place(u,x,W,M);if(s>bs){bs=s;b=x}}return[b,bs]};
 if(F.length<V.slots)for(const u of B)add({t:'move',id:u.id,to:bestCell(u,F)[0]},15+worth(u),`還能多放 1 ${Z.隻}，派${nm(u.line,u.star)}上場`);
 else{const w=H['換'+U.map(u=>u.pos<20?1:0).join('')]||(H['換'+U.map(u=>u.pos<20?1:0).join('')]=(t=>B.map(u=>F.map(v=>team(F.map(x=>x===v?u:x))-t)))(team(F)));B.forEach((u,q)=>F.forEach((v,z)=>{const d=w[q][z];if(d>.15)add({t:'move',id:u.id,to:v.pos},8+d,`${nm(u.line,u.star)}比${nm(v.line,v.star)}強，換上去`)}))}
 // 站位
 for(const u of F){const now=place(u,u.pos,W,F),[x,s]=bestCell(u,F);if(s-now>.45)add({t:'move',id:u.id,to:x},Math.min(5,s-now),`${nm(u.line,u.star)}換到比較合適的位置${站因(u)?'（'+站因(u)+'）':''}`);else if(x>=0)add({t:'move',id:u.id,to:x},Math.min(0,s-now-.45),`${nm(u.line,u.star)}換位置，好處不夠`);
  for(const v of F)if(v.id>u.id){const pu=u.pos,pv=v.pos;let d;u.pos=pv;v.pos=pu;const x1=place(u,pv,W,F),x2=place(v,pu,W,F);u.pos=pu;v.pos=pv;d=x1+x2-now-place(v,pv,W,F);if(d>.45)add({t:'move',id:u.id,to:v.pos},Math.min(5,d),`${nm(u.line,u.star)}和${nm(v.line,v.star)}交換位置`)}}
 // 長坂坡：備戰區最強的那位排第 1 格，第 8 秒會進場
 if(V.場&&V.場.門.length&&B.length){const u=B.slice().sort((a,b)=>worth(b)-worth(a)||a.pos-b.pos)[0],w=B.find(x=>x.pos===20);if(u.pos!==20&&(!w||worth(u)>worth(w)+.01))add({t:'move',id:u.id,to:20},4,nm(u.line,u.star)+'排備戰區第 1 格，第 8 秒進場幫忙')}
 // 同盟：隊友湊得到、自己湊不到的送過去
 if(V.隊友&&!V.隊友.送過&&!V.隊友.full){const M=V.隊友.units,n=(L,k)=>L.filter(x=>x.line===k).reduce((n,x)=>n+C.copies(x.star),0);for(const u of B){const a=n(M,u.line),b=n(U,u.line)-C.copies(u.star);if(M.some(x=>x.line===u.line&&x.star===u.star)&&a>b)add({t:'gift',id:u.id},10+a,'送'+nm(u.line,u.star)+'給隊友，他能合成');else if(M.length<V.slots&&U.length>V.slots)add({t:'gift',id:u.id},5+worth(u),'隊友場上有空位，送'+nm(u.line,u.star)+'過去')}}
 const buying=c.some(x=>x.a.t==='buy');
 const 可換=Object.keys(V.pool).some(k=>V.pool[k]>0&&!me.shop.includes(k));
 if(可換&&freeR&&!buying&&(me.gold>=V.cost||me.wind>0))add({t:'roll'},3,'這幾張都不想買，換牌免費，換一批');
 else if(可換&&!freeR&&V.round>1&&!buying&&me.gold>=V.reroll+V.cost&&lost(V.reroll+V.cost,CV.vroll)<=(U.length<V.slots?6:4))add({t:'roll'},3,'這幾張都不想買，錢還夠，換一批');
 // 寶箱：每個選項挑最好的目標，一起比
 if(me.chest.n){const G=Q.chest,B4=c.length;me.chest.o.forEach((o,i)=>{if(!me.chest.ok[i])return;const Y=C.CHEST[o],t='寶箱選'+Y.名+'：';let v=CV[o];
   if(o==='pick'){let b=null;for(const k in V.pool)if(V.pool[k]>0&&(!full||U.some(u=>u.line===k&&u.star===1))){const[z]=buyScore(k);if(!b||z>b[0])b=[z,k]}if(b)add({t:'chest',i,line:b[1]},40+v+b[0]*.6,t+'拿'+nm(b[1],1));return}
   if(o==='copy'){let b=null;for(const u of U)if(u.star===1&&V.pool[u.line]>0){const[z]=buyScore(u.line);if(!b||z>b[0])b=[z,u]}if(b)add({t:'chest',i,id:b[1].id},40+v*.5+b[0]*.6,t+'複製'+nm(b[1].line,1));return}
   if(o==='kind'){const T=best(U);let b=null;for(const u of U)for(const k of C.KS)if(!C.kinds(u).includes(k)){const z=best(U.map(w=>w===u?{...w,b:C.blend(w.b,{k:[k]})}:w))-T+.2*worth(u);if(!b||z>b[0])b=[z,u,k]}if(b)add({t:'chest',i,id:b[1].id,k:b[2]},40+v+b[0]*2,t+nm(b[1].line,b[1].star)+'多算'+C.TRAIT[b[2]].類);return}
   if(Y.要){let b=null;for(const u of U){if(o==='revive'&&u.b&&u.b.rv)continue;const z=worth(u)*(1+.5*FIT[o][C.LINES[u.line].職])+(u.pos<20?.8:0);if(!b||z>b[0])b=[z,u]}if(b)add({t:'chest',i,id:b[1].id},40+v+b[0]*.8,t+'給'+nm(b[1].line,b[1].star));return}
   if(o==='hp')v+=(Q.hp-me.hp)*.8;if(o==='inc'||o==='shop')v-=Math.max(0,V.round-3)*.5;add({t:'chest',i},40+v,t+Y.句())});
  if(c.length===B4){const u=B.slice().sort((a,b)=>worth(a)-worth(b))[0];if(u)add({t:'sell',id:u.id},40,`備戰區滿了，賣一${Z.隻}才拿得了寶箱的${Z.動物}`)}}
 // 招式
 const drop=u=>(base-best(U.filter(v=>v!==u)))*3+worth(u)+(U.some(v=>v!==u&&v.line===u.line)?3:0)+like(u.line);
 if(on('倒賣')&&!sk.used){let b=null;for(const u of U)if(u.star===1){const z=drop(u);if(!b||z<b[0])b=[z,u]}
  if(b&&U.length>V.slots&&b[0]<6)add({t:'sell',id:b[1].id},6-b[0],`倒賣${nm(b[1].line,1)}，多拿 ${Q.sk.sell} 金`);
  else if(!buying&&!full&&me.gold>=V.cost){let w=null;me.shop.forEach((k,i)=>{if(k){const[z]=buyScore(k);if(!w||z>w[0])w=[z,i,k]}});if(w)add({t:'buy',i:w[1]},4,`買${nm(w[2],1)}來倒賣，賣掉比買還多`)}}
 if(!sk.why){const t=me.cap;
  if(X[t]==='拚命')add({t:'skill'},30,`${C.SKILL[t].名}，免費拿 ${Q.sk.rageGold} 金`);
  if(X[t]==='偷牌'&&V.oppShop)V.oppShop.forEach((k,i)=>{if(!k||full||U.some(u=>u.line===k))return;const[s]=buyScore(k);add({t:'skill',i},s+21,'偷對手的'+nm(k,1)+'，不用錢')});
  const E=V.opp>=0?V.players[V.opp].shown:[],z=u=>C.stat(u.line,u.star);
  if(X[t]==='下毒')for(const u of E)add({t:'skill',id:u.id},.5+z(u).hp*z(u).atk/1e5,'對'+nm(u.line,u.star)+'下毒，'+Z.牠+'最難打');
  if(X[t]==='懸賞')for(const u of E)add({t:'skill',id:u.id},.5+50/(z(u).hp*(賞[C.LINES[u.line].職]||1)),'懸賞'+nm(u.line,u.star)+'，'+Z.牠+'最快倒');
  if(X[t]==='炸彈'){const fly=E.filter(u=>C.LINES[u.line].fly).length;add({t:'skill',to:fly>1?17:2},.6,fly>1?'對手刺客多，'+Z.炸彈+'埋後排':Z.炸彈+'埋最前排中間')}
  // 新招
  const 高=(L,f)=>L.slice().sort((a,b)=>f(b)-f(a)||a.id-b.id)[0],牆=c=>!!MP&&MP.牆.includes(c);
  if(X[t]==='號令'&&E.length){const u=高(E,u=>(C.LINES[u.line].fly?1e6:C.LINES[u.line].shot?0:1e3)+z(u).atk/z(u).hp);add({t:'skill',id:u.id},.3,'號令全隊先打'+nm(u.line,u.star))}
  if(X[t]==='借箭'&&F.length){const n=[0,1,2,3,4].map(c=>F.filter(u=>u.pos%5===c).reduce((s,u)=>s+z(u).hp,0)),b=n.indexOf(Math.max(...n));add({t:'skill',to:b},.3,'草船擋第 '+(b+1)+' 欄，這一欄的人最多')}
  if(X[t]==='放獸'){const to=[7,6,8,12,2].find(c=>!牆(c));add({t:'skill',to},.3,'野獸放進對手陣中')}
  if(X[t]==='駐守'&&F.length){const u=高(F,u=>z(u).hp);add({t:'skill',to:u.pos},.3,'讓'+nm(u.line,u.star)+'站穩')}
  if(X[t]==='繞後'&&F.length){const L=F.filter(u=>!C.LINES[u.line].shot),u=高(L.length?L:F,u=>-z(u).hp*z(u).atk);add({t:'skill',id:u.id},.3,nm(u.line,u.star)+'繞到後排，前面留強的撐住')}
  if(X[t]==='觀星'){const n=L=>L.filter(u=>C.LINES[u.line].shot).length,d=n(E)-n(F),強=L=>Math.max(0,...L.map(u=>z(u).hp)),天=d>=0?'雨':強(E)>=強(F)?'雷':'晴';add({t:'skill',天},.3,{雨:'對手遠程不比自己少，叫雨',雷:'對手有最耐打的，叫雷劈他',晴:'自己遠程多，叫晴天'}[天])}
  if(X[t]==='結凍'){const to=[17,16,18].find(c=>!牆(c));add({t:'skill',to},.3,'在對手第一排前面結冰')}
  if(X[t]==='繃帶'&&F.length){const u=高(F,u=>z(u).hp);add({t:'skill',id:u.id},.3,nm(u.line,u.star)+'最耐打，包上繃帶')}}
 add({t:'ready'},.1,hold?`留 ${me.gold} 金，下回合多拿 ${int(me.gold)} 金利息`:me.gold>=V.cost?'剩下的牌都不划算，留著錢開打':'錢用完了，站位也好了，開打');
 c.sort((a,b)=>b.score-a.score);return{a:c[0].a,score:c[0].score,why:c[0].why,second:c[1]||null}}
// 遠征選路：人不夠先補人，夠了拿寶物；隊伍明顯比較強才挑強敵
const 寶序=['金牌','玉璽','虎符','兵糧','華佗','玄甲','八陣','木牛','青囊','連弩'];
function 選路(V,W){const Y=V.遠征,U=V.me.units,c=[],add=(a,score,why)=>c.push({a,score,why}),val=(k,s)=>VAL[s-1]+(U.some(u=>u.line===k&&u.star===s)?2:0)+(W.like[C.LINES[k].種]||0)*.3,滿=U.filter(u=>u.pos>=20).length>=V.bench;
 const 力=L=>L.reduce((n,u)=>n+VAL[u.star-1],0),岔=Y.待[0]==='岔';
 if(Y.待[0]!=='寶')Y.貨.補.forEach(([k,s],i)=>{if(!滿||U.some(u=>u.line===k&&u.star===s))add({t:'go',路:'補',i},(U.length<V.slots+1?8:3)+val(k,s),'補'+C.LINES[k].名[s-1])});
 if(Y.待[0]!=='補')Y.貨.寶.forEach((x,i)=>add({t:'go',路:'寶',i},6-寶序.indexOf(x)*.1,'拿'+C.D.寶物[x].名));
 if(岔&&Y.可強&&Y.命>1&&U.length>=V.slots&&力(U)>力(Y.敵)*2.2)add({t:'go',路:'強'},9.5,'隊伍比對手強很多，打強敵多拿一份');
 if(!c.length){const u=U.filter(u=>u.pos>=20).sort((a,b)=>VAL[a.star-1]-VAL[b.star-1])[0];add({t:'sell',id:u.id},1,'備戰區滿了，放走一位')}
 c.sort((a,b)=>b.score-a.score);return{a:c[0].a,score:c[0].score,why:c[0].why,second:c[1]||null}}
// 亂買亂擺（只用來比較）
function dumb(V,rnd){const me=V.me,L=[];if(V.遠征&&V.遠征.待.length){const Y=V.遠征,w=Y.待[0],滿=me.units.filter(u=>u.pos>=20).length>=V.bench;if(w!=='寶'&&!滿)Y.貨.補.forEach((x,i)=>L.push({t:'go',路:'補',i}));if(w!=='補')Y.貨.寶.forEach((x,i)=>L.push({t:'go',路:'寶',i}));if(w==='岔'&&Y.可強)L.push({t:'go',路:'強'});return{a:L.length?L[rnd(L.length)]:{t:'sell',id:me.units.find(u=>u.pos>=20).id},why:'亂選',score:0,second:null}}if(!me.cap)return{a:{t:'cap',i:rnd(me.offer.length)},why:'亂選',score:0,second:null};if(me.chest.n){for(let i=0;i<3;i++){const o=me.chest.o[i],X=C.CHEST[o];if(!o||!me.chest.ok[i])continue;if(!X.要)L.push({t:'chest',i});else if(X.要==='池'){if(me.units.filter(u=>u.pos>=20).length<V.bench)for(const k in V.pool)if(V.pool[k])L.push({t:'chest',i,line:k})}else for(const u of me.units){if(o==='copy'&&!(u.star===1&&V.pool[u.line])||o==='revive'&&u.b&&u.b.rv)continue;const k=C.KS.find(k=>!C.kinds(u).includes(k));if(X.要==='我種'&&!k)continue;L.push({t:'chest',i,id:u.id,k})}}return{a:L.length?L[rnd(L.length)]:{t:'sell',id:me.units.find(u=>u.pos>=20).id},why:'亂選',score:0,second:null}}me.shop.forEach((k,i)=>{if(k&&me.gold>=V.cost&&(me.units.filter(u=>u.pos>=20).length<V.bench||me.units.some(u=>u.line===k&&u.star===1)))L.push({t:'buy',i})});
 const F=me.units.filter(u=>u.pos<20),used=new Set(F.map(u=>u.pos).concat(V.場?V.場.牆.map(c=>c-20):[],V.主公?[V.主公.cell]:[])),cell=()=>{let x;do x=rnd(20);while(used.has(x));return x};
 if(F.length<V.slots)for(const u of me.units)if(u.pos>=20)L.push({t:'move',id:u.id,to:cell()});
 return{a:L.length?L[rnd(L.length)]:{t:'ready'},why:'亂選',score:0,second:null}}
// bots[座位]＝null（人）｜'穩'『甲』『乙』『丙』｜'亂'
const CAP=60;
function act(S,p,kind,log,n){const V=C.view(S,p);let r;if(kind==='亂'){const o={rng:C.mix(S.seed,S.round,p,n,S.nid)|0};r=dumb(V,m=>C.rint(o,m))}else r=think(V,STYLE[kind]);
 if(n>=CAP&&!V.me.chest.n&&!(V.遠征&&V.遠征.待.length))r={a:{t:'ready'},why:'這回合動作夠多了，開打',score:0,second:null};
 const round=S.round,x=C.apply(S,p,r.a);if(!x.ok)throw Error('電腦做了不合規則的動作：'+x.why+JSON.stringify(r.a));if(log)log.push([p,r.a]);return{p,round,...r,ev:x.ev}}
// 還沒按開打的電腦照固定順序（每回合輪一個先）各做一個動作；回做了哪些。人每做一個成功的動作就叫一次
function around(S,bots,log,cnt){const out=[],rd=S.round;for(let i=0;i<4;i++){const p=(i+rd-1)%4;if(!bots[p]||S.players[p].out||S.players[p].ready)continue;cnt[p]=(cnt[p]||0)+1;out.push(act(S,p,bots[p],log,cnt[p]));if(S.over||S.round!==rd)break}return out}
// 電腦把這一回合剩的做完（人已經按開打或出局）
function finish(S,bots,log,cnt,on){const rd=S.round;cnt=cnt||{};while(!S.over&&S.round===rd){const o=around(S,bots,log,cnt);if(on)o.forEach(on);if(!o.length)throw Error('沒有人能動')}}
function game(seed,bots,{on,each,圖,玩,題}={}){const S=C.create(seed,圖||玩?{圖,玩,題}:undefined),log=[];if(S.players.length<4)bots=[bots[0]||'穩'];while(!S.over){finish(S,bots,log,{},on);if(each)each(S);if(S.round>200)throw Error('打不完')}return{S,log}}
return{CV,STYLE,SEAT,VAL,think,dumb,act,around,finish,game};
}
const SET={};for(const k in CORE.PACKS)SET[k]=make(CORE.of(k));
const of=k=>SET[k||'動物'];
// 看 V.套、S.套 選；其他欄位＝動物那一套
const AI={...SET.動物,make,of,think:(V,W)=>of(V.套).think(V,W),dumb:(V,r)=>of(V.套).dumb(V,r),game:(seed,bots,o={})=>of(o.套).game(seed,bots,o)};
for(const f of['act','around','finish'])AI[f]=(S,...a)=>of(S.套)[f](S,...a);
if(typeof module!=='undefined'&&module.exports)module.exports=AI;else g.AI=AI;
})(typeof globalThis!=='undefined'?globalThis:this);
