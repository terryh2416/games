// 自走棋核心：一份規則，兩套資料（動物、三國）。純資料、沒有畫面、整數計時、同種子＋同操作結果完全相同。Node 和瀏覽器共用。
// 用法：S=CORE.create(種子,'三國')（沒給第二個＝動物，存在 S.套）；CORE.apply／step／view／count 看 S.套 自己選規則。
//   要讀某一套的數值、名字：CORE.of('三國').LINES、.CFG…；直接寫 CORE.LINES 是動物。數值全在 資料-動物.js、資料-三國.js。
// CORE.apply(S,座位,動作) 直接改 S；CORE.step(S,座位,動作) 回新的 S。動作：
//   {t:'cap',i}（開局從 view.me.offer 選 1 位指揮官，沒選不能做別的，整局不換）
//   {t:'buy',i:第幾張}  {t:'sell',id}  {t:'move',id,to}（to 0～19＝自己的格子，0～4 最前排；20～24＝備戰區）
//   {t:'roll'}（花 CFG.reroll 金幣，有免費次數先用免費的；整排放回池子再抽。沒換的牌留到下回合）  {t:'ready'}
//   {t:'chest',i:第幾個選項,id:自己哪一個,line:拿哪一種,k:哪個種類}（後三個看選項要什麼；欠著寶箱不能 ready）
//   {t:'skill',id:對手哪一個｜to:埋在自己哪一格｜i:偷對手第幾張}（直接拿錢的不用帶東西；每回合 1 次）
// 還在打的人全部 ready 就馬上算完這回合的對打，結果放 S.last，S 已經是下一回合。
// 座位：0＝你（玩家），1＝電腦甲（同組），2＝電腦乙，3＝電腦丙（另一組）。
(function(g){
'use strict';
const PACKS=typeof require!=='undefined'?{動物:require('./資料-動物.js'),三國:require('./資料-三國.js')}:g.PACKS;
const 新包=typeof require!=='undefined'?require('./資料-新.js'):g.新包,題庫=typeof require!=='undefined'?require('./資料-殘局.js'):g.殘局題||[];
function make(D){
if(!D.圖)新包(D); // 地圖、新角色、新指揮官、玩法
const{CFG,JOB,KIND,ATK,LT,TR,TV,CAPV,HEAL,PUP,TRAIT,SKILL,HPM,ATM,KS,效,將招,門檻,詞:Z}=D;
// 指揮官代號 → 所屬陣營、名字。資料包沒寫「官」的（動物）一個陣營一位，代號就是陣營
const 官=D.官||Object.fromEntries(Object.keys(將招).map(t=>[t,{屬:t,名:TRAIT[t].將}])),屬=c=>官[c]?官[c].屬:c,將名=c=>官[c]?官[c].名:'',旗下=t=>D.原將.filter(c=>屬(c)===t);
const 特={};for(const t in 效)特[效[t]]=t; // 效果 → 哪個特性
const atkSay=(k,短)=>短?CFG.atk[k].名:CFG.atk[k].名+'：'+ATK[k](CFG.atk[k]);
const pc=(v,p)=>Math.round(v*(p||100)/100);
const mk=k=>{const[名,種,職]=LT[k],J=JOB[職],K=KIND[種],A=CFG.atk[k];return{...J,名:[名,名,名],種,職,招:A.名,hp:pc(Math.round(J.hp*K.hp/100),A.hp),atk:pc(J.atk,A.atk),cd:pc(Math.round(J.cd*K.cd/100),A.cd),range:A.range||J.range}};
const LINES={};for(const k in LT)LINES[k]=mk(k);
// 量測時臨時改一種的打法數字（血、攻擊、間隔、射程跟著重算）
const tune=(k,o)=>{Object.assign(CFG.atk[k],o);Object.assign(LINES[k],mk(k))};
// 寶箱 12 個選項。要＝選了還要點什麼：我＝自己一隻、一星＝自己一隻一星、池＝池子一種、我種＝自己一隻＋一個種類
const CHEST={gold:{名:'一袋金幣',句:()=>`馬上拿 ${CFG.chest.gold} 金`},roll:{名:'換牌券',句:()=>`免費換牌 ${CFG.chest.roll} 次`},slot:{名:'加一個位子',句:()=>`本局多 ${CFG.chest.slot} 個上場位`},pick:{名:'任選一'+Z.隻,要:'池',句:()=>'從池子裡選 1 '+Z.隻+Z.動物},
 copy:{名:'複製',要:'一星',句:()=>`複製手上 1 ${Z.隻}一星${Z.動物}，再拿 ${CFG.chest.copyGold} 金`},range:{名:'長手',要:'我',句:()=>`一${Z.隻}${Z.動物}本局射程加 ${CFG.chest.range} 格，攻擊加 ${CFG.chest.rangeAtk}%`},speed:{名:'快手',要:'我',句:()=>`一${Z.隻}${Z.動物}本局攻速加 ${CFG.chest.speed}%`},revive:{名:'再站起來',要:'我',句:()=>`一${Z.隻}${Z.動物}每場第一次倒下，用 ${CFG.chest.revive}% 血站起來`},
 inc:{名:'零用錢',句:()=>`本局每回合多 ${CFG.chest.inc} 金`},hp:{名:'補血',句:()=>`回 ${CFG.chest.hp} 滴血`},shop:{名:'大商店',句:()=>`本局商店多 ${CFG.chest.shop} 張牌`},kind:{名:Z.混血,要:'我種',句:()=>`一${Z.隻}${Z.動物}多算 1 種你選的${Z.種類}`}};
const CK=Object.keys(CHEST);
// 一隻動物身上的加成 b：{rg 射程加幾格, at 攻擊加幾％, sp 攻速加幾％, rv 會站起來, k:[多算的種類]}
const kinds=u=>u.b&&u.b.k?[LINES[u.line].種,...u.b.k]:[LINES[u.line].種];
const blend=(x,y)=>{if(!x||!y)return x||y;const o={};if(x.rg||y.rg)o.rg=(x.rg||0)+(y.rg||0);if(x.at||y.at)o.at=(x.at||0)+(y.at||0);if(x.sp||y.sp)o.sp=(x.sp||0)+(y.sp||0);if(x.rv||y.rv)o.rv=1;const k=[...new Set([...(x.k||[]),...(y.k||[])])];if(k.length)o.k=k;return o};
// 指揮官的特性一句話：2 隻的寫完整句，後面兩級只寫數字；每個數字都是「一般 → 選他」
const capSay=c=>{const t=屬(c),z=效[t]==='偷襲'||效[t]==='衝鋒'?100:1,對=i=>TV[t][i]/z+' → '+CAPV[c][i]/z,尾=TRAIT[t].句.includes('#%')?'%':'';return`${門檻[0]} ${Z.隻}${TRAIT[t].類}：${TRAIT[t].句.replace('#',對(0))}`+門檻.slice(1).map((g,i)=>`；${g} ${Z.隻}：${對(i+1)}${尾}`).join('')};
const says=(t,v,短)=>TRAIT[t][短?'短':'句'].replace('#',效[t]==='偷襲'||效[t]==='衝鋒'?v/100:v);
// 場上每個特性有幾種動物（同一種重複只算 1 隻）；tv＝這個特性現在的數值，沒到 2 隻是 0
const tiers=L=>{const n={};for(const t of TR)n[t]=0;
 for(let i=0;i<L.length;i++){const u=L[i],x=LINES[u.line];let first=true;for(let j=0;j<i;j++)if(L[j].line===u.line){first=false;break}
  if(first){n[x.種]++;n[x.職]++}
  if(u.b&&u.b.k)for(const k of u.b.k){let had=false;for(let j=0;j<i;j++)if(L[j].line===u.line&&L[j].b&&L[j].b.k&&L[j].b.k.includes(k)){had=true;break}if(!had)n[k]++}}
 return n};
const lv=n=>{let q=0;while(q<門檻.length&&n>=門檻[q])q++;return q}; // 湊到第幾級，0＝沒有；cap 寫「關:標籤」＝量測用，把那個標籤關掉
const tv=(n,t,cap)=>{const q=cap==='關:'+t?0:lv(n[t]);return q?(屬(cap)===t?CAPV[cap]:TV[t])[q-1]:0};
const KEYS=D.原,ALL=Object.keys(LINES),名單=圖=>{const x=D.圖[圖];return x?KEYS.map(k=>x.換[k]||k):KEYS},線=k=>LINES[k]||{名:[D.物[k].名,D.物[k].名,D.物[k].名],種:'',職:'',fly:0},W=5,H=8,N=40,BENCH=20;
const stat=(k,s)=>{const L=LINES[k];return{hp:Math.floor(L.hp*HPM[s-1]/100),atk:Math.floor(L.atk*ATM[s-1]/100)}};
const copies=s=>1<<(s-1);
// ===== 亂數 =====
const mix=(...a)=>{let h=2166136261;for(const v of a){h^=v|0;h=Math.imul(h,16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15}return h>>>0};
const next=o=>{o.rng=(o.rng+0x6D2B79F5)|0;let t=Math.imul(o.rng^o.rng>>>15,1|o.rng);t=t+Math.imul(t^t>>>7,61|t)^t;return(t^t>>>14)>>>0};
const rint=(o,n)=>next(o)%n;
// ===== 六角格（尖角朝上，單數排往右半格）；i＝排*5＋欄，轉 180 度＝39-i =====
const cube=i=>{const r=i/5|0,q=i%5-(r-(r&1))/2;return[q,r]};
const DIST=[];for(let a=0;a<N;a++){DIST.push([]);for(let b=0;b<N;b++){const[p,q]=cube(a),[u,v]=cube(b),x=p-u,z=q-v;DIST[a].push((Math.abs(x)+Math.abs(z)+Math.abs(x+z))/2)}}
const NB=[[],[]];for(let i=0;i<N;i++){const r=i/5|0,c=i%5,o=r&1,L=[[r-1,c-1+o],[r-1,c+o],[r,c-1],[r,c+1],[r+1,c-1+o],[r+1,c+o]].filter(([y,x])=>y>=0&&y<H&&x>=0&&x<W).map(([y,x])=>y*5+x);NB[0].push(L)}
for(let i=0;i<N;i++)NB[1].push(NB[0][39-i].map(j=>39-j));
const toBoard=(side,cell)=>side===0?20+cell:19-cell; // 自己的 0～19 → 整盤 0～39
// ===== 對打 =====
// A、B：[{id,line,star,cell}]，ca、cb＝兩邊指揮官的特性（TR 裡的字）。A 在下面。left 不算幼獸。
// xa、xb＝兩邊的招式：{mark:對手哪隻 id（0＝自動挑最強）, bomb:自己哪一格, m:炸彈傷害}，沒給＝沒有招式。回 {win:0|1|-1,left:[a,b],hpLeft:[a,b],ticks,ev,u}；ev 只給畫面和檢查用
// 兩格之間直線經過的格子（不含頭尾）：飛魚穿刺用
const AXI={};for(let i=0;i<N;i++)AXI[cube(i).join()]=i;
const between=(a,b)=>{const n=DIST[a][b],[q1,r1]=cube(a),[q2,r2]=cube(b),L=[];for(let k=1;k<n;k++){const fq=q1+(q2-q1)*k/n+1e-6,fr=r1+(r2-r1)*k/n+1e-6,fs=-fq-fr;let x=Math.round(fq),z=Math.round(fr);const y=Math.round(fs),dx=Math.abs(x-fq),dz=Math.abs(z-fr),dy=Math.abs(y-fs);if(dx>dy&&dx>dz)x=-y-z;else if(dz>dy)z=-x-y;const i=AXI[x+','+z];if(i!==undefined)L.push(i)}return L};
// 招式：封將 x.mark＝自己哪位 id，替身 x.to＝自己哪一格（-1＝自動）、x.斗＝血，鐵索和困住 x.mark＝對手哪位 id。沒指定、那位不在場就自動挑
// g＝場面（平地的四人對戰沒有）：{圖,風:1 往右|-1 往左（A 在下面看）,天,援:[A 的援軍,B 的],主:[{cell,hp,atk},…],寶:[[寶物代號],[]],魔:{hp,atk}}
function fight(A,B,seed,ca,cb,xa,xb,g){
 // 封將：指定的那位這場高一星；沒指定＝升一星後「血×攻」多最多的
 const 升的=[null,null],升=(L,c,x,s)=>{if(!x||將招[c]!=='封將')return L;const z=(u,n)=>{const q=stat(u.line,n);return q.hp*q.atk},E=L.filter(u=>u.star<CFG.sk.lift),b=E.find(u=>u.id===x.mark)||E.sort((p,q)=>z(q,q.star+1)-z(q,q.star)-z(p,p.star+1)+z(p,p.star))[0];if(!b)return L;升的[s]=b.id;return L.map(u=>u===b?{...u,star:u.star+1}:u)};A=升(A,ca,xa,0);B=升(B,cb,xb,1);const 結=[null,null];
 const 大招=CFG.大&&D.大招,C=CFG,AK=C.atk,新=!!C.新鎖,o={rng:mix(seed,77)|0},ev=[],occ=new Array(N).fill(-1),U=[];
 const g0=g||{},F=C.場,圖=D.圖[g0.圖]||{},牆=圖.牆||[],草=圖.草||[],倉=圖.倉||[],冰=圖.冰||[],天=g0.天||'晴',寶=g0.寶||[[],[]],有寶=(s,k)=>s<2&&寶[s].includes(k),寶值=k=>D.寶物[k].v;for(const c of 牆)occ[c]=-2;
 const 空=c=>!牆.includes(c)&&!U.some(u=>u.pos===c&&!u.off),在=u=>!u.dead&&!u.hid,鎖記=[];
 // k＝用哪一種打法（CFG.plain＝true 時全部關掉，只給特性檢查用）；n 出手幾次、hits 小貓打中幾下、stun 定身到什麼時候、last 麻雀上一個目標、wt/wrap 小蛇纏誰纏幾下、back 小貓要撲回去、rush 開場衝刺中、ram 小豬那一撞還沒用
 const add=(L,s)=>L.slice().sort((a,b)=>a.cell-b.cell).forEach(x=>{const z=stat(x.line,x.star),基=z.atk;let 快=0,遠=0;if(s<2&&寶[s].length){const sh=LINES[x.line].shot;if(有寶(s,'虎符'))z.atk=Math.floor(z.atk*(100+寶值('虎符'))/100);if(有寶(s,'兵糧'))z.hp=Math.floor(z.hp*(100+寶值('兵糧'))/100);if(有寶(s,'木牛'))快=寶值('木牛');if(sh&&有寶(s,'連弩')){遠=1;z.atk=Math.floor(z.atk*(100+寶值('連弩'))/100)}}const k=C.plain?'':AK[x.line].法;U.push({i:U.length,id:x.id,s,line:x.line,k,A:AK[x.line],star:x.star,L:LINES[x.line],b:x.b,ks:kinds(x),R:LINES[x.line].range+(x.b&&x.b.rg||0)+遠,atk0:基,cd:Math.max(4,Math.round(LINES[x.line].cd*100/(100+(x.b&&x.b.sp||0)+快))),rv:!!(x.b&&x.b.rv),pos:toBoard(s,x.cell),hp:z.hp,max:z.hp,atk:Math.floor(z.atk*(100+(x.b&&x.b.at||0)+(C.試攻&&C.試攻[s?cb:ca]||0))/100),at:0,busy:0,tar:-1,dead:false,n:0,hits:0,stun:0,last:-1,wt:-1,wrap:0,back:false,rush:k==='衝撞'||k==='滑冰',ram:k==='衝撞',sh:0,ban:0,chg:false,roar:false,rise:k==='站起'?AK[x.line].pct:0})});
 add(A,0);add(B,1);
 // 不是角色的東西：主公、野獸、矮牆、木乃伊、董卓。無＝倒下不影響勝負的人數；定＝不會走也推不動；重＝推不動
 const 造=(w,s,pos,hp,atk,z)=>{const L={...D.物[w],種:'',職:'',fly:0,shot:0},u={i:U.length,id:-100-U.length,s,line:w,k:'',star:1,A:{},L,b:undefined,ks:[],R:L.range,cd:L.cd,rv:false,pos,hp,max:hp,atk,atk0:atk,at:0,busy:0,tar:-1,dead:false,n:0,hits:0,stun:0,last:-1,wt:-1,wrap:0,back:false,rush:false,ram:false,sh:0,ban:0,chg:false,roar:false,rise:0,pup:true,無:true,物:w,T:{},J:0,E:'',...z};U.push(u);return u};
 // 離場：不在棋盤上，打不到也選不到（dead 和 off 一起是 true）；回＝什麼時候回來
 const 離=(u,when,why)=>{u.off=u.dead=true;u.回=when;u.因=why};
 if(g0.魔)造('boss',1,7,g0.魔.hp,g0.魔.atk,{無:false,重:true});
 // 變色龍：學對面星等最高、同星攻擊最高的
 const 學=(u,v)=>{u.k=v.k===u.k||C.plain?'':v.k;u.A=v.A;if(v.A.range)u.R=v.A.range+(u.b&&u.b.rg||0);u.rise=u.k==='站起'?v.A.pct:0;u.ram=u.k==='衝撞';ev.push({t,k:'learn',i:u.i,j:v.i,m:v.line})};
 // 繞後：沒指定＝近戰裡最弱的（帶最強的走，前面會先垮）
 const 自己=(s,x,比)=>{const E=U.filter(u=>u.s===s&&!u.pup&&!u.off);return E.find(u=>u.id===x.mark)||E.sort((a,b)=>比(b)-比(a)||a.i-b.i)[0]};
 const TT=[tiers(A),tiers(B)],CP=[ca,cb],SP=[將招[ca],將招[cb]],YM=特.幼獸;let t=0;
 for(const u of U.filter(u=>u.k==='模仿')){const v=U.filter(w=>w.s!==u.s&&!w.pup).sort((a,b)=>b.star-a.star||b.atk0-a.atk0||a.i-b.i)[0];if(v){學(u,v.k==='模仿'||v.line===u.line?{...v,k:'',A:{}}:v);u.rush=u.k==='衝撞'||u.k==='滑冰'}}
 for(const u of U)if(u.k==='偷渡')離(u,u.A.wait,'偷渡');
 [xa,xb].forEach((x,s)=>{if(x&&SP[s]==='繞後'){const v=自己(s,x,u=>(u.R<2?1e9:0)-u.max*u.atk);if(v)離(v,C.sk.sneak,'繞後')}});
 // 第二段的特效、聲音靠這兩種：cast＝角色自己的打法，tag＝標籤加成。i 誰、j 對誰（-1＝沒有）、c 哪一格
 const cast=(u,j,c)=>{if(D.事件)ev.push({t,k:'cast',i:u.i,j,m:u.line,c:c===undefined?j>=0?U[j].pos:u.pos:c})},tag=(效名,i,j,m,c)=>{if(D.事件)ev.push({t,k:'tag',tag:特[效名],i,j,m,c:c===undefined?U[j>=0?j:i].pos:c})};
 // 哺乳類：開打時在最強的哺乳類旁邊生幼獸（找最近的空格，只在自己半邊）
 const pups=[0,0];for(const s of [0,1]){const k=YM?tv(TT[s],YM,CP[s]):0;if(!k)continue;const M=U.filter(u=>u.s===s&&u.ks.includes(YM)).sort((x,y)=>y.star-x.star||y.max*y.atk-x.max*x.atk||x.i-y.i)[0];
  for(let q=0;q<k;q++){let b=-1,bd=99;for(let c=s?0:20;c<(s?20:40);c++)if(空(c)&&DIST[c][M.pos]<bd){bd=DIST[c][M.pos];b=c}
   if(b<0)break;const h=Math.max(1,Math.floor(M.max*PUP/100));U.push({...M,i:U.length,id:-1-q,pup:true,rv:false,b:undefined,ks:[YM],R:M.L.range,cd:M.L.cd,pos:b,hp:h,max:h,atk:Math.max(1,Math.floor(M.atk*PUP/100))});pups[s]++}}
 // 分身：旁邊最近的空格（只在自己半邊）多一個，血和攻擊是本人的幾％，沒有打法，不算剩下的人數
 const 留=[xa,xb].map((x,s)=>x&&SP[s]==='替身'&&x.to>=0?toBoard(s,x.to):-1); // 阿斗指定的那格先留著，分身不去占
 for(const M of U.filter(u=>u.k==='分身')){let b=-1,bd=99;for(let c=M.s?0:20;c<(M.s?20:40);c++)if(c!==留[M.s]&&空(c)&&DIST[c][M.pos]<bd){bd=DIST[c][M.pos];b=c}
  if(b<0)continue;const h=Math.max(1,Math.floor(M.max*M.A.pct/100));U.push({...M,i:U.length,id:-9-M.id,pup:true,clone:true,k:'',rv:false,pos:b,hp:h,max:h,atk:Math.max(1,Math.floor(M.atk*M.A.pct/100))});pups[M.s]++;cast(M,-1,b)}
 // 長坂坡的援軍：先記在場外，不算標籤的人數
 if(g0.援)g0.援.forEach((x,s)=>{if(!x)return;add([{...x,cell:0}],s);const u=U[U.length-1];u.援=true;離(u,F.helpAt,'援軍');pups[s]++});
for(const u of U){u.T={};for(const k of KS)u.T[效[k]]=u.ks.includes(k)?tv(TT[u.s],k,CP[u.s]):0;u.J=tv(TT[u.s],u.L.職,CP[u.s]);u.stk=0;u.E=u.J>0?效[u.L.職]:'';u.amb=u.E==='偷襲';if(u.E==='衝鋒')u.rush=u.chg=true;if(u.T.護盾){u.sh=Math.floor(u.max*u.T.護盾/100);if(!u.off)tag('護盾',u.i,-1,u.sh)}if(!u.物&&有寶(u.s,'玄甲'))u.sh+=Math.floor(u.max*寶值('玄甲')/100);
  if(u.k==='伏斬')u.伏=true;if(!新&&草.includes(u.pos)&&!u.off&&!u.L.fly)u.hid=true}
 // 荀彧：站在那一格的人整場推不動、暈不了、迷不了
 [xa,xb].forEach((x,s)=>{if(!x||SP[s]!=='駐守')return;const v=U.find(u=>u.s===s&&!u.off&&!u.物&&x.to>=0&&u.pos===toBoard(s,x.to))||自己(s,{},u=>u.max);if(v){v.駐=true;ev.push({t:0,k:'post',s,i:v.i})}});
 // 替身（阿斗）：不出手、不算人數；沒指定、那格有人＝自己最前排中間附近
 [xa,xb].forEach((x,s)=>{if(!x)return;if(SP[s]==='替身'){const M=U.find(u=>u.s===s&&!u.pup);if(!M)return;let b=留[s],bd=99;if(b<0||!空(b)){b=-1;for(let c=s?0:20;c<(s?20:40);c++)if(空(c)&&c!==(g0.主?toBoard(s,g0.主[s].cell):-1)){const d=DIST[c][toBoard(s,2)];if(d<bd){bd=d;b=c}}}if(b<0)return;const h=x.斗;U.push({...M,i:U.length,id:-99,pup:true,斗:true,k:'',rv:false,b:undefined,L:{...M.L,fly:0,shot:0},rise:0,E:'',J:0,T:{},sh:0,amb:false,chg:false,rush:false,pos:b,hp:h,max:h,atk:0,busy:1e9})}
  const E=U.filter(u=>u.s!==s&&(!u.pup||u.物==='boss')),指=E.find(u=>u.id===x.mark);
  // 離間：沒指定＝血×攻最大的。鐵索：沒指定＝血最多的，再加離那位最近的
  if(SP[s]==='困住'){const v=指||E.sort((a,b)=>b.max*b.atk-a.max*a.atk||a.i-b.i)[0];if(v&&v.駐)ev.push({t:0,k:'firm',i:v.i});else if(v&&C.sk.trap){const d=v.物?Math.floor(C.sk.trap*F.bossTrap/100):C.sk.trap;v.stun=v.困=d;ev.push({t:0,k:'stun',i:v.i,by:-1,d,why:'離間'})}}
  if(SP[s]==='鐵索'){const v=指||E.sort((a,b)=>b.max-a.max||a.i-b.i)[0];if(v){結[1-s]=[v,...E.filter(u=>u!==v).sort((a,b)=>DIST[a.pos][v.pos]-DIST[b.pos][v.pos]||a.i-b.i).slice(0,C.sk.linkN-1)].map(u=>u.i);ev.push({t:0,k:'chain',s,i:v.i,L:結[1-s].slice()})}}});
 // 主公、野獸、矮牆、木乃伊都在這裡先造好，還沒出現的放場外，畫面一開始就拿得到名單
 if(g0.主)g0.主.forEach((x,s)=>造('lord',s,toBoard(s,x.cell),x.hp,x.atk,{定:true}));
 const 近空=(p,s,半)=>{let b=-1,bd=99,bq=99;for(let c=0;c<N;c++)if(空(c)&&(!半||(s?c<20:c>=20))){const d=DIST[p][c],q=s?39-c:c;if(d<bd||d===bd&&q<bq){bd=d;bq=q;b=c}}return b};
 [xa,xb].forEach((x,s)=>{if(!x)return;
  if(SP[s]==='放獸'){const c=近空(s?39-(x.to<0?2:x.to):x.to<0?2:x.to,s);if(c>=0){const u=造('beast',2,c,x.野[0],x.野[1],{主人:s});ev.push({t:0,k:'beast',s,i:u.i,c})}}
  if(SP[s]==='繃帶'){const v=自己(s,x,u=>u.max);if(v){const h=Math.max(1,Math.floor(v.max*C.sk.mummyHp/100));v.繃=造('mummy',s,v.pos,h,0,{off:true,dead:true,定:true,busy:1e9}).i;ev.push({t:0,k:'wrapped',s,i:v.i})}}});
 // 築壘：正前方那一格（被占就另一個前面的格子）；沒空格就沒有牆。繼志的先備一份，學到才放
 const 前格=(u)=>{const e=u.s?39-u.pos:u.pos,L=NB[0][e].filter(c=>(c/5|0)<(e/5|0)).sort((a,b)=>(b===e-5)-(a===e-5));return L.map(c=>u.s?39-c:c)};
 for(const u of U.slice()){const 有=k=>U.some(w=>w.s===u.s&&!w.pup&&w.k===k);
  if(u.k==='築壘'||u.k==='繼志'&&有('築壘')){const A=AK.lukang,w=造('wall',u.s,u.pos,Math.max(1,Math.floor(u.max*A.pct/100)),0,{off:true,dead:true,定:true,busy:1e9});u.壘=w.i}
  if(u.k==='繼志'&&有('分身')){const h=Math.max(1,Math.floor(u.max*AK.zuoci.pct/100));U.push({...u,i:U.length,id:-9-u.id,pup:true,clone:true,k:'',rv:false,off:true,dead:true,hp:h,max:h,atk:Math.max(1,Math.floor(u.atk*AK.zuoci.pct/100))});u.影=U.length-1}
  // 左慈的大招分身：先造好放場外，放大招才進場
  const 分=大招&&!u.pup&&!u.物&&大招[u.line]&&大招[u.line].分身;if(分){const h=Math.max(1,Math.floor(u.max*分/100));U.push({...u,i:U.length,id:-50-u.id,pup:true,clone:true,待:true,援:undefined,回:undefined,駐:undefined,stun:0,困:0,k:'',rv:false,off:true,dead:true,hp:h,max:h,sh:Math.floor(u.sh*分/100),atk:Math.max(1,Math.floor(u.atk*分/100))});u.大影=U.length-1}}
 // 有大招的：武將本人（分身、阿斗、矮牆、木乃伊、頭目、野獸都沒有）
 if(大招)for(const u of U)if(!u.pup&&!u.物&&!u.斗&&大招[u.line]){u.大=大招[u.line];u.氣=0}
 const 苦=u=>{const m=Math.min(u.hp-1,Math.floor(u.max*u.A.cut/100));u.hp-=m;u.atk=Math.floor(u.atk*(100+u.A.up)/100);ev.push({t,k:'cut',i:u.i,m,hp:u.hp});cast(u,-1)};
 const 築=(u,放)=>{for(const c of 前格(u))if(放?occ[c]===-1:空(c)){const w=U[u.壘];w.off=w.dead=false;w.pos=c;if(放)occ[c]=w.i;ev.push({t,k:'wall',i:u.i,j:w.i,c});cast(u,-1,c);return}};
 for(const u of U){if(u.k==='苦肉')苦(u);if(u.k==='築壘'&&!u.off)築(u)}
 // 開場會飛的（被離間的、埋伏的、還沒進場的不飛）
 const 會飛=u=>!!u.L.fly&&!u.困&&!u.off&&!u.伏;
 if(新)for(const u of U)u.hid=!u.off&&!會飛(u)&&草.includes(u.pos);
 const init=U.map(u=>({i:u.i,id:u.id,s:u.s,line:u.line,star:u.star,pos:u.pos,max:u.max,pup:!!u.pup,b:u.b,clone:u.clone,sh:u.sh||undefined,斗:u.斗,升:!u.pup&&升的[u.s]===u.id||undefined,物:u.物,off:u.off,援:u.援,hid:u.hid,主人:u.主人,駐:u.駐,...(大招?{氣:u.大?0:undefined}:{})}));
 // 招式：下毒開打先扣血、懸賞先記下是誰。指定的那隻沒上場就換成最強的
 const X=[xa,xb],goal=[-1,-1],paid=[0,0],bombs=[],冰坑=[];[xa,xb].forEach((x,s)=>{if(!x)return;if(SP[s]==='號令'){const E=U.filter(u=>u.s===1-s&&(!u.pup||u.物==='boss')),v=E.find(u=>u.id===x.mark)||E.sort((a,b)=>急殺(b)-急殺(a)||a.i-b.i)[0];if(v){goal[s]=v.i;ev.push({t:0,k:'order',s,i:v.i})}}
  if(SP[s]==='借箭')ev.push({t:0,k:'straw',s,c:x.to<0?自動欄(U,s):x.to,d:C.sk.arrow});
  if(SP[s]==='結凍'){const c=x.to<0?17:x.to;冰坑.push({s,c:s?39-c:c});ev.push({t:0,k:'frost',s,c:s?39-c:c})}});const 草船=[xa,xb].map((x,s)=>x&&SP[s]==='借箭'?(x.to<0?自動欄(U,s):x.to):-1);for(const s of[0,1]){const x=X[s];if(!x)continue;if(SP[s]==='下毒'||SP[s]==='懸賞'){const E=U.filter(u=>u.s!==s&&!u.pup),v=E.find(u=>u.id===x.mark)||E.sort((a,b)=>b.star-a.star||b.max*b.atk-a.max*a.atk||a.i-b.i)[0];if(!v)continue;goal[s]=v.i;if(SP[s]==='下毒'){const m=Math.min(v.hp-1,Math.floor(v.hp*C.sk.poison/100));v.hp-=m;ev.push({t:0,k:'curse',s,i:v.i,m,hp:v.hp})}else ev.push({t:0,k:'want',s,i:v.i})}
  if(SP[s]==='炸彈'){bombs.push({s,c:toBoard(s,x.bomb),m:x.m,to:-1,at:0});ev.push({t:0,k:'mine',s,c:toBoard(s,x.bomb)})}}
 for(const u of U)if(!u.off)occ[u.pos]=u.i;
 const persp=(s,c)=>s?39-c:c,row=(s,c)=>s?7-(c/5|0):(c/5|0); // row 越大越靠自己半邊的後面
 let dm=[];const chase=[],hop=[];
 // 縮殼中：不受傷、不出手
 const shell=(u,t)=>u.k==='縮殼'&&t%u.A.every>=u.A.every-u.A.dur;
 // 扣血：先扣護盾，破了記一筆。回護盾擋掉多少（沒有護盾＝undefined）
 const 比=v=>v.物==='boss'?F.bossPct:v.max; // 照血量上限算的傷害，董卓用固定的數字算
 const 閒=()=>t-動>=F.idle,獨=u=>!U.some(w=>w!==u&&!w.dead&&w.s===u.s&&!w.無&&!w.斗&&w.k!=='撥琴');let 動=0,看到=0,倉主=-1,倒主=[false,false];const 佔=[0,0],華佗=[false,false];
 const 現=u=>{if(!新&&u.hid){u.hid=false;ev.push({t,k:'seen',i:u.i})}};
 // 現在打得到幾格：天氣、天黑
 const 射=u=>{let r=u.R;if(u.L.shot){if(天==='雨')r=Math.max(Math.min(r,F.rainMin),r-F.rainR);if(圖.夜)r=t<F.dayEnd?r+F.dayR:Math.min(r,F.nightR)}if(天==='霧')r=Math.min(r,F.fogR);return r};
 // 走一格幾格時間（不算開場衝刺）
 const 步=u=>u.L.職==='刺'&&圖.夜&&t>=F.dayEnd?Math.max(2,Math.round(u.L.step*F.nightStep/100)):u.L.step;
 // 鎖定範圍：舊規則（動物）只認射程內
 const 鎖=u=>射(u)+(新&&!u.定?鎖加:0);
 // 新鎖：還在空中的選不到、打不到；草叢裡的人要在 見格 以內才看得到，各看各的
 const 飛中=v=>新&&v.飛>t;
 const 見=(u,v)=>!v.dead&&(新?!飛中(v)&&(!草.includes(v.pos)||DIST[u.pos][v.pos]<=見格):!v.hid);
 // 近的在前；一樣近：同一直排（欄差小）、左邊、前面（都從自己那邊看）
 const 序=(u,v)=>{const p=persp(u.s,u.pos),q=persp(u.s,v.pos);return DIST[u.pos][v.pos]*1e4+Math.abs(q%5-p%5)*1e3+q%5*100+(q/5|0)};
 const 可見=u=>U.filter(w=>w.s!==u.s&&見(u,w)).sort((a,b)=>序(u,a)-序(u,b));
 const 標=u=>{const w=u.tar>=0?U[u.tar]:null;return w&&w.s!==u.s&&見(u,w)&&DIST[u.pos][w.pos]<=鎖(u)?w:null};
 // 換目標都走這裡，留一筆理由（檢查用，不進 ev；n＝當時 ev 有幾筆）
 const 鎖上=(u,w,why)=>{if(u.tar===w.i)return;if(!why){const o=u.tar>=0?U[u.tar]:null;why=!o?'開始':o.off?'離場':o.dead?'倒下':!見(u,o)?'看不到':'離開'}鎖記.push({t,n:ev.length,i:u.i,j:w.i,舊:u.tar,c:u.pos,d:DIST[u.pos][w.pos],鎖:鎖(u),why});u.tar=w.i};
 // 這一格要做什麼：{v} 打誰、{st} 走到哪一格、null 等著
 const 挑=(u,R)=>{const L=可見(u),遠=w=>DIST[u.pos][w.pos],範=鎖(u);let T=標(u),st;
  if(!T){T=L.find(w=>遠(w)<=範);if(T)鎖上(u,T)}
  if(T&&遠(T)<=R)return{v:T.i};if(u.定)return null;
  // 遠程：鎖住的人打不到了，射程內有別人就改打最近的，不丟下旁邊的人去追（近戰照舊追）
  if(T&&R>1){const w=L.find(w=>遠(w)<=R);if(w){鎖上(u,w,'打不到');return{v:w.i}}}
  // 看不到任何人：有人還在天上就等；全躲在草叢就朝最近的走過去找
  if(!L.length){const H=U.filter(w=>!w.dead&&w.s!==u.s).sort((a,b)=>序(u,a)-序(u,b));if(!H.length||H.some(飛中))return null;
   for(const w of H)if((st=path(u,Math.min(R,見格),w))>=0)return{st};for(let r=2;r<9&&遠(H[0])>r;r++)if((st=path(u,r,H[0]))>=0)return{st};return null}
  const 鎖內=T?[T,...L.filter(w=>w!==T&&遠(w)<=範)]:L;
  for(const w of 鎖內){if(遠(w)<=R){鎖上(u,w,'走不到');return{v:w.i}}if((st=path(u,R,w))>=0){if(T)鎖上(u,w,'走不到');return{st}}}
  // 都走不到：有城牆的先隔 1 格打或排隊；其他近戰隔著同伴多 1 格打。遠程不超過射程，鎖定範圍外的只靠近，都不打（全場停太久才打，防卡住）
  if(牆.length&&R<2&&!閒()){const w=鎖內.find(w=>遠(w)<=2&&NB[0][u.pos].some(x=>DIST[x][w.pos]===1&&!牆.includes(x)));if(w){鎖上(u,w,'走不到');return{v:w.i}}st=擠(u);return st>=0?{st}:null}
  for(let r=R+1;r<=9;r++){if(遠(鎖內[0])<=r)return 閒()||(T&&R<2&&r===2)?{v:鎖內[0].i}:null;if((st=path(u,r,鎖內[0]))>=0)return{st}}return null};
 // 傷害加減：類＝打（一般攻擊）｜火｜毒｜爆
 const 調=(v,m,類)=>{const m0=m;if(類==='火'&&天==='雨')m=m*F.rainFire/100;if(v.k==='藤甲'){if(類==='火')m=m*v.A.fire/100;else if(類==='打')m=m*(100-v.A.cut)/100}
  if(v.k==='陷陣'&&類!=='毒'){let c=0;for(const w of U)if(!w.dead&&!飛中(w)&&w.s!==v.s&&DIST[w.pos][v.pos]===1)c++;m=m*(100-Math.min(v.A.max,v.A.per*c))/100}
  if(v.駐)m=m*(100-C.sk.guard)/100;if(v.破>t)m=m*(100+C.atk.guojia.up)/100;if(!v.物&&t<100&&有寶(v.s,'八陣'))m=m*(100-寶值('八陣'))/100;return m===m0?m:Math.max(1,Math.floor(m+1e-9))};
 // 鐵壁：正前方那一格站著曹仁的，一半改由他承受。回曹仁
 const 替=v=>{const f=v.s===1?v.pos+5:v.pos-5;if(v.s>1||f<0||f>=N||occ[f]<0)return null;const w=U[occ[f]];return w.s===v.s&&w.k==='鐵壁'&&!w.dead&&w.hp>0?w:null};
 const 傷後=v=>{if(v.k==='冬眠'&&!v.眠&&v.hp>0&&v.hp*100<v.max*v.A.th){v.眠=t+v.A.dur;v.stun=Math.max(v.stun,v.眠);ev.push({t,k:'sleep',i:v.i,d:v.A.dur})}};
 // 場地的傷害（火、雷）：不歸誰
 const 環=(v,m,env)=>{if(飛中(v))return;const 打=(w,m,guard)=>{const was=w.hp>0,ab=lose(w,m);ev.push({t,k:'hit',i:-1,j:w.i,m,hp:Math.max(0,w.hp),die:was&&w.hp<=0,sub:true,psn:false,env,burn:env==='fire'?1:undefined,sh:ab,guard});傷後(w)};if(shell(v,t)){ev.push({t,k:'block',i:-1,j:v.i,env});return}m=調(v,m,env==='fire'?'火':'雷');const w=替(v);if(w){const h=Math.floor(m*w.A.pct/100);m-=h;if(h)打(w,h,true)}if(m>0)打(v,m)};
 const lose=(v,m)=>{let a;if(v.sh>0&&m>0){a=Math.min(v.sh,m);v.sh-=a;m-=a;if(!v.sh)ev.push({t,k:'break',i:v.i,c:v.pos})}v.hp-=m;return a};
 const put=(v,to)=>{現(v);occ[v.pos]=-1;occ[to]=v.i;v.pos=to};
 // 離 to 最近的空格（一樣近：離 far 近的、再來是自己看過去號碼小的）；ok＝還要符合的條件。沒有回 -1
 const 離地=(u,d)=>{u.空=Math.max(u.空||0,t+d)}; // 被推、跳、進場的幾刻裡不能放大招
 const free=(to,far,s,ok)=>{let b=-1,bd=99,bf=99,bp=99;for(let c=0;c<N;c++)if(occ[c]===-1&&(!ok||ok(c))){const d=DIST[to][c],f=far<0?0:DIST[far][c],q=persp(s,c);if(d<bd||d===bd&&(f<bf||f===bf&&q<bp)){bd=d;bf=f;bp=q;b=c}}return b};
 const nearE=u=>{let b=null,bd=99,bp=99;for(const v of U)if(!v.dead&&!v.hid&&v.s!==u.s){const d=DIST[u.pos][v.pos],q=persp(u.s,v.pos);if(d<bd||d===bd&&q<bp){bd=d;bp=q;b=v}}return b};
 // 位移：把 v 從 by 那邊往外推 k 格（到邊就停）；目的格被占改最近的空格，沒有空格就不動。被位移的重選目標
 const 滑=(a,n)=>{if(!冰.includes(n))return n;const[p,s]=cube(a),[q,r]=cube(n);let c=n;while(冰.includes(c)&&!冰坑.some(z=>z.c===c)){const[x,y]=cube(c),m=AXI[(x+q-p)+','+(y+r-s)];if(m===undefined||occ[m]!==-1)break;c=m}return c};
 const shove=(v,by,k,why)=>{if(v.定||v.駐||v.重){if(v.駐)ev.push({t,k:'firm',i:v.i});return false}let c=v.pos,前=c;for(let n=0;n<k;n++){let b=-1,bd=DIST[by.pos][c],bp=99;for(const x of NB[0][c]){const d=DIST[by.pos][x],q=persp(by.s,x);if(d>bd||b>=0&&d===bd&&q<bp){bd=d;bp=q;b=x}}if(b<0||牆.includes(b))break;前=c;c=b}
  if(c===v.pos)return false;if(occ[c]>=0)c=free(c,-1,by.s);else if(冰.length)c=滑(前,c);if(c<0)return false;ev.push({t,k:'shove',i:v.i,from:v.pos,to:c,d:C.shoveT,by:by.i,why});離地(v,C.shoveT);put(v,c);if(!新)v.tar=-1;return true};
 // 青蛙：拉到自己面前最近的空格（要比原本近才拉）
 const pull=(v,by)=>{if(v.定||v.駐||v.重){if(v.駐)ev.push({t,k:'firm',i:v.i});return false}const c=free(by.pos,v.pos,by.s);if(c<0||DIST[by.pos][c]>=DIST[by.pos][v.pos])return false;ev.push({t,k:'shove',i:v.i,from:v.pos,to:c,d:C.shoveT,by:by.i,why:'pull'});離地(v,C.shoveT);put(v,c);if(!新)v.tar=-1;return true};
 // 飛魚：從 a 飛到 b，路上的敵人都受傷
 const pierce=(u,a,b)=>{let m=Math.floor(u.atk*u.A.pct/100),j=-1;if(t>=C.rageTick)m*=C.rageMul;for(const c of between(a,b)){const w=occ[c]>=0?U[occ[c]]:null;if(w&&w.s!==u.s&&!w.dead){dm.push({i:u.i,j:w.i,m,sub:true,pierce:true});if(j<0)j=w.i}}if(j>=0)ev.push({t,k:'atk',i:u.i,j,at:t,rel:t,sp:'pierce'})};
 // 撲到 e 旁邊最近的空格（已經在旁邊、或沒有空格就不撲）
 const leap=(u,e,d,why)=>{if(DIST[u.pos][e.pos]<=1)return false;const c=free(u.pos,-1,u.s,c=>DIST[c][e.pos]===1);if(c<0)return false;if(新)鎖上(u,e,why==='dive'?'招':undefined);const from=u.pos;ev.push({t,k:'leap',i:u.i,from,to:c,d,why,j:e.i});離地(u,d);put(u,c);u.busy=t+d;if(!新)u.tar=e.i;if(why==='dash')pierce(u,from,c);return true};
 // 飛行：先全部離地，再各自落到敵人後排（同一欄優先，滿了往前一排）
 const 後排=u=>{const col=persp(u.s,u.pos)%5;let best=-1;for(let r=0;r<8&&best<0;r++){let bd=99;for(let c=0;c<5;c++){const real=persp(u.s,r*5+c),d=Math.abs(c-col)*2+(c>col?1:0);if(occ[real]===-1&&d<bd){bd=d;best=real}}}return best};
 const fl=U.filter(會飛);for(const u of fl)occ[u.pos]=-1;
 for(const u of fl){const best=後排(u);
  ev.push({t:0,k:'fly',i:u.i,from:u.pos,to:best,d:u.L.fly});if(u.k==='穿刺')pierce(u,u.pos,best);u.pos=best;occ[best]=u.i;u.busy=u.L.fly;離地(u,u.L.fly);if(新)u.飛=u.L.fly}
 const 實=u=>{const 呆=u.busy>=1e9;return{血:u.hp,攻:u.atk,攻秒:呆?0:u.cd/C.tps,射:呆?0:射(u),鎖:呆?0:鎖(u),步秒:呆||u.定?0:步(u)/C.tps,飛秒:fl.includes(u)?u.L.fly/C.tps:0,盾:u.sh||0}}; // 呆＝阿斗、矮牆、木乃伊：不動也不出手
 if(g0.只)return{u:U,實,ev}; // 只要開場：C.看、C.落點 用，和真的對打同一段程式
 if(新)for(const x of init)x.實=實(U[x.i]);
 const pend=[],poi=[],alive=[A.length+pups[0],B.length+pups[1]+(g0.魔?1:0)];
 const inR=(u,c,R,ok,全)=>{let b=-1,bd=99,bp=99;for(const v of U)if(!v.dead&&(全||(新?見(u,v):!v.hid))&&v.s!==u.s&&(!ok||ok(v))){const d=DIST[c][v.pos];if(d<=R){const q=persp(u.s,v.pos);if(d<bd||d===bd&&q<bp){bd=d;bp=q;b=v.i}}}return b};
 // 找最近的敵人：從自己出發走空格，第一個「打得到人」的格子；回要走的第一步
 const path=(u,R,z,全)=>{const prev=new Array(N).fill(-2),q=[u.pos];prev[u.pos]=-1;for(let h=0;h<q.length;h++){const c=q[h];if(c!==u.pos&&(z?DIST[c][z.pos]<=R:inR(u,c,R,null,全)>=0)){let x=c;while(prev[x]!==u.pos)x=prev[x];return x}for(const n of NB[u.s&1][c])if(occ[n]===-1){const m=冰.length?滑(c,n):n;if(prev[m]===-2){prev[m]=c;q.push(m)}}}return -1};
 // 走一步；冰上一路滑到底，多滑一格多 2 格時間
 const 走=(u,st)=>{現(u);const n=DIST[u.pos][st],d=(u.rush?u.A.rush||C.rush:步(u))+(n-1)*F.slide;ev.push({t,k:'move',i:u.i,from:u.pos,to:st,d,rush:u.rush,slide:n>1?n-1:undefined});occ[u.pos]=-1;occ[st]=u.i;u.pos=st;u.busy=t+d;if(!新)u.tar=-1;u.路=(u.路||0)+n};
 // 虎牢關的門口被自己人擋住：只看牆、不看人，往敵人靠一步；前面有人就等
 const 擠=u=>{const prev=new Array(N).fill(-2),q=[u.pos];prev[u.pos]=-1;for(let h=0;h<q.length;h++){const c=q[h];if(c!==u.pos&&inR(u,c,1)>=0){let x=c;while(prev[x]!==u.pos)x=prev[x];return occ[x]===-1?x:-1}for(const n of NB[u.s&1][c])if(prev[n]===-2&&occ[n]!==-2){prev[n]=c;q.push(n)}}return -1};
 // 只追一個人：號令（開場一段時間）、虎豹騎（追到倒下）
 const 追=u=>{if(SP[u.s]==='號令'&&t<C.sk.order&&goal[u.s]>=0&&見(u,U[goal[u.s]]))return U[goal[u.s]];if(u.k!=='虎豹')return null;if(u.獵===undefined||!見(u,U[u.獵])){const e=U.filter(w=>見(u,w)&&w.s!==u.s).sort((a,b)=>a.hp-b.hp||DIST[u.pos][a.pos]-DIST[u.pos][b.pos]||a.i-b.i)[0];if(!e)return null;u.獵=e.i;cast(u,e.i)}return U[u.獵]};
 const 進場=u=>{const 援=u.因==='援軍',沙=u.因==='鑽沙',g=F.gate[u.s],c=援?occ[g]===-1?g:free(g,-1,u.s):沙?free(u.pos,-1,u.s,c=>c!==u.pos):後排(u);if(c<0)return;u.off=u.dead=false;u.pos=c;occ[c]=u.i;u.tar=-1;u.回=undefined;u.busy=t+(沙?2:10);離地(u,沙?2:10);ev.push({t,k:'enter',i:u.i,to:c,d:沙?2:10,why:u.因});if(u.k==='築壘'&&U[u.壘].off&&U[u.壘].hp===U[u.壘].max)築(u,true)};
 // 迴旋飛刀：穿過目標的直線，最遠到射程，去回各打一次
 const 飛刀=(u,v)=>{const R=Math.max(DIST[u.pos][v.pos],u.A.range);let e=v.pos,bn=0;for(let c=0;c<N;c++)if(DIST[u.pos][c]===R){const P=between(u.pos,c).concat(c);if(!P.includes(v.pos))continue;const n=P.filter(x=>occ[x]>=0&&U[occ[x]].s!==u.s&&(!新||見(u,U[occ[x]]))).length;if(n>bn){bn=n;e=c}}
  const L=between(u.pos,e).concat(e),D2=DIST[u.pos][e],rel=t+C.windup;ev.push({t,k:'blade',i:u.i,from:u.pos,to:e,rel,d:4*D2});cast(u,v.i);for(const c of L){if(occ[c]<0)continue;const w=U[occ[c]];if(w.s===u.s||飛中(w))continue;const d=DIST[u.pos][c];for(const at of[rel+2*d,rel+2*(2*D2-d)+1]){pend.push({t:at,rel,i:u.i,j:w.i,shot:true,sp:'blade',n:u.n});ev.push({t,k:'atk',i:u.i,j:w.i,at,rel,sp:'blade'})}}};
 // 迷住：轉身打 b 這個自己人 n 下
 const 轉打=(v,b,bd,n)=>{for(let q=0;q<n;q++){const rel=t+C.windup+q*v.cd,at=rel+(v.L.shot?v.L.shot*bd:0);pend.push({t:at,rel,i:v.i,j:b.i,shot:!!v.L.shot,sp:'charm',n:0});ev.push({t,k:'atk',i:v.i,j:b.i,at,rel,sp:'charm'});v.busy=Math.max(v.busy,rel+1);v.at=Math.max(v.at,t+(q+1)*v.cd)}};
 // 大招。末＝兩隊各自、合起來上一次放是什麼時候；先放＝同一刻兩隊都能放時哪一隊先（整場固定，由種子決定）
 const 末=[-999,-999,-999],先放=mix(seed,4701)&1,放數=[0,0],加氣=(u,n)=>{if(!u.大||u.放過||u.氣>=C.大.滿)return;u.氣=Math.min(C.大.滿,u.氣+n);if(u.氣>=C.大.滿)u.滿刻=t};
 // 放一次：沒有合法目標回 false、氣留著。ult 事件先記，傷害和效果都在它後面
 const 放大招=u=>{const a=u.大,近=可見(u),活=w=>!w.dead&&w.hp>0&&!飛中(w),敵=U.filter(w=>活(w)&&w.s!==u.s),距=w=>DIST[u.pos][w.pos],圈=(c,r)=>敵.filter(w=>DIST[c][w.pos]<=r);
  const 標的=()=>{const w=標(u),r=Math.max(射(u),a.長||0);return w&&距(w)<=r?w:近.find(w=>距(w)<=r)};
  let 打=[],j=-1,c=u.pos,撲=null,後=null;
  if(a.類==='掃')打=圈(u.pos,a.半).sort((x,y)=>序(u,x)-序(u,y));
  else if(a.類==='震'){const T=標的();if(T){打=[T,...圈(T.pos,1).filter(w=>w!==T)];c=T.pos}}
  else if(a.類==='線'){const T=標的();if(T){let bn=0,bd=-1;for(let e=0;e<N;e++){const d=DIST[u.pos][e];if(d<距(T)||d>a.長)continue;const P=between(u.pos,e).concat(e);if(!P.includes(T.pos))continue;const H=敵.filter(w=>P.includes(w.pos));if(H.length>bn||H.length===bn&&d>bd){bn=H.length;bd=d;打=H;c=e}}打.sort((x,y)=>距(x)-距(y)||x.i-y.i)}}
  else if(a.類==='落')打=近.slice().sort((x,y)=>(a.挑==='近'?0:a.挑==='多'?y.hp-x.hp:x.hp-y.hp)||序(u,x)-序(u,y)).slice(0,a.n);
  else if(a.類==='斬'){if(a.跳){const E=近.filter(w=>距(w)<=a.跳&&(距(w)<=1||free(u.pos,-1,u.s,c=>DIST[c][w.pos]===1)>=0)).sort((x,y)=>x.hp-y.hp||序(u,x)-序(u,y));if(E[0]){打=[E[0]];if(距(E[0])>1)撲=E[0]}}else{const T=標的();if(T)打=[T]}if(打[0])c=打[0].pos}
  else if(a.類==='護'){if(!近.length)return false;const 友=U.filter(w=>活(w)&&w.s===u.s&&!w.無&&!w.斗),L=a.誰==='己'?[u]:a.誰==='邊'?友.filter(w=>距(w)<=1):a.誰==='隊'?友:友.sort((x,y)=>x.hp/x.max-y.hp/y.max||x.i-y.i).slice(0,a.n);
   後=()=>{for(const w of L){if(a.補&&w.hp<w.max){const m=Math.min(w.max-w.hp,Math.floor(u.max*a.補/100));w.hp+=m;ev.push({t,k:'heal',i:w.i,m,hp:w.hp,by:u.i,大:1})}if(a.盾){const m=Math.floor(u.max*a.盾/100);w.sh+=m;ev.push({t,k:'ward',i:w.i,by:u.i,m,sh:w.sh})}}}}
  else if(a.類==='擾'){const 能=w=>!w.物&&!w.斗,伴=w=>{let b=null,bd=99;for(const x of U)if(活(x)&&x.s===w.s&&x!==w&&見(w,x)&&DIST[x.pos][w.pos]<=射(w)&&DIST[x.pos][w.pos]<bd){bd=DIST[x.pos][w.pos];b=x}return b&&[b,bd]};
   const L=近.filter(w=>a.迷?能(w)&&!w.駐&&!(w.困>t)&&伴(w):a.暈&&!a.拆?!w.駐:true).slice(0,a.n);if(!L.length)return false;j=L[0].i;c=L[0].pos;
   後=()=>{for(const w of L){if(a.迷){const[b,bd]=伴(w);轉打(w,b,bd,a.迷)}
    if(a.拆&&(w.sh>0||w.atk>w.atk0||w.ban||w.stk||w.k==='紮營')){ev.push({t,k:'strip',i:w.i,by:u.i,sh:w.sh});w.sh=0;w.atk=Math.min(w.atk,w.atk0);w.ban=0;w.stk=0;w.停=t}
    if(a.破){w.破=Math.max(w.破||0,t+a.破);ev.push({t,k:'expose',i:w.i,by:u.i,d:a.破})}
    if(a.暈){if(w.駐)ev.push({t,k:'firm',i:w.i});else{w.stun=Math.max(w.stun,t+a.暈);ev.push({t,k:'stun',i:w.i,by:u.i,d:a.暈,why:'大招'})}}}}}
  else if(a.分身){const w=U[u.大影],q=free(u.pos,-1,u.s);if(!近.length||q<0)return false;c=q;後=()=>{w.off=w.dead=w.待=false;w.pos=q;occ[q]=w.i;w.busy=t+10;離地(w,10);alive[w.s]++;ev.push({t,k:'enter',i:w.i,to:q,d:10,why:'分身'})}}
  else{const L=U.filter(w=>w!==u&&活(w)&&w.s===u.s&&!w.無&&!w.斗);if(!近.length||!L.length)return false;L.push(u);後=()=>{for(const w of L){w.快至=t+a.dur;w.快率=a.快;if(w!==u)w.急=t+20}ev.push({t,k:'tune',i:u.i,L:L.filter(w=>w!==u).map(w=>w.i),大:1,d:a.dur})}}
  if(!後&&!打.length)return false;if(打[0])j=打[0].i;
  u.放過=true;u.氣=0;ev.push({t,k:'ult',i:u.i,j,c});現(u);
  if(撲)leap(u,撲,C.shoveT,'dive');u.busy=Math.max(u.busy,t+C.windup+1);if(後)後();
  if(打.length){ev.push({t,k:'atk',i:u.i,j,at:t,rel:t,sp:'ult'});let m=Math.floor(Math.floor(u.atk*(100+(u.T.戰旗||0)*u.ban)/100)*a.mul/100);if(t>=C.rageTick)m*=C.rageMul;
   for(const w of 打)dm.push({i:u.i,j:w.i,m,sub:w!==打[0],sp:'ult',類:a.火?'火':'招',fx:{stun:a.stun,sw:'大招',push:a.push,why:a.push?'flip':undefined,exe:a.th}})}
  return true};
 while(t<C.maxTick&&(g0.主?!倒主[0]&&!倒主[1]&&(alive[0]||alive[1]):alive[0]&&alive[1])){
  // 場外的人：時間到、或自己這邊場上沒人了就進場
  for(const u of U)if(u.off&&u.回!==undefined&&(t>=u.回||u.因!=='鑽沙'&&!U.some(w=>!w.dead&&w.s===u.s&&!w.無&&!w.斗)))進場(u);
  for(const u of U){if(!新&&u.hid&&t>=F.grass)現(u);if((u.k==='紮營'||u.k==='鎖定')&&u.格!==u.pos){u.格=u.pos;u.停=t}}
  for(const z of 冰坑)if(!z.用&&occ[z.c]>=0&&!U[occ[z.c]].定&&!飛中(U[occ[z.c]])){const v=U[occ[z.c]];z.用=true;if(v.駐)ev.push({t,k:'firm',i:v.i});else{v.stun=Math.max(v.stun,t+C.sk.freeze);ev.push({t,k:'freeze',s:z.s,i:v.i,c:z.c,d:C.sk.freeze})}}for(let n=冰坑.length-1;n>=0;n--)if(冰坑[n].用)冰坑.splice(n,1);
  if(圖.夜&&t===F.dayEnd)ev.push({t,k:'night'});
  if(t===C.rageTick)ev.push({t,k:'rage'});
  for(const u of U)if(!u.dead&&u.k==='縮殼'&&t%u.A.every===u.A.every-u.A.dur){ev.push({t,k:'shell',i:u.i,d:u.A.dur});cast(u,-1)}
  const first=next(o)&1,ord=[],a=U.filter(u=>!u.dead&&u.s===first),b=U.filter(u=>!u.dead&&u.s!==first);for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])ord.push(a[i]);if(b[i])ord.push(b[i])}
  // 大招：集滿的排隊，星數高→先集滿→編號小；這位現在沒有合法目標就輪下一位
  if(大招&&t>=C.大.始&&t-末[2]>=C.大.異隔)for(const s of[先放,1-先放]){if(放數[s]>=C.大.場||t-末[s]<C.大.同隔)continue;
   const L=ord.filter(u=>u.s===s&&u.大&&!u.放過&&u.氣>=C.大.滿&&u.hp>0&&u.stun<=t&&!飛中(u)&&!(u.空>t)&&!u.伏&&!shell(u,t)).sort((a,b)=>b.star-a.star||a.滿刻-b.滿刻||a.i-b.i);
   if(L.some(放大招)){放數[s]++;末[s]=末[2]=t;break}}
  for(const u of ord){if(u.busy>t||u.stun>t||shell(u,t))continue;
   // 馬岱埋伏：敵人進到 2 格內才跳出來
   if(u.伏){const e=新?(可見(u).find(w=>DIST[u.pos][w.pos]<=u.A.near)||{i:-1}).i:inR(u,u.pos,u.A.near);if(e<0&&t<u.A.wait&&!閒())continue;u.伏=false;if(e>=0){cast(u,e);if(leap(u,U[e],u.A.leap,'ambush'))continue}}
   // 小喬：有同伴時不打人，身邊沒人就走去找同伴
   if(u.k==='撥琴'&&!獨(u)){const L=U.filter(w=>w!==u&&!w.dead&&!飛中(w)&&w.s===u.s&&!w.無).sort((a,b)=>DIST[u.pos][a.pos]-DIST[u.pos][b.pos]||a.i-b.i);if(L.length&&DIST[u.pos][L[0].pos]>1){const st=path(u,1,L[0]);if(st>=0)走(u,st)}continue}
   // 小貓：跳開之後撲回最近的敵人
   // 大吼：第一次有敵人站到身邊，把身邊的全部震退
   if(u.k==='吼'&&!u.roar){const E=U.filter(w=>!w.dead&&!飛中(w)&&w.s!==u.s&&DIST[u.pos][w.pos]===1);if(E.length){if(新&&!標(u))鎖上(u,可見(u)[0]);u.roar=true;u.rush=false;cast(u,E[0].i,u.pos);for(const w of E)shove(w,u,u.A.push,'roar');u.busy=t+u.A.wait;continue}}
   if(u.back){u.back=false;const e=新?標(u)||可見(u)[0]:nearE(u);if(e&&leap(u,e,u.A.leap,'pounce'))continue}
   let R=射(u),v=-1;if(u.定&&!新){v=inR(u,u.pos,R);if(v<0)continue}
   // 蜜蜂：射程內血最少的。麻雀：輪到出手時換另一隻（射程內沒有就撲過去；只剩一隻就打同一隻）
   // 舊規則：打得到阿斗的先打阿斗
   if(!新&&SP[1-u.s]==='替身'){const w=U.find(w=>w.斗&&!w.dead&&w.s!==u.s&&DIST[u.pos][w.pos]<=R);if(w)v=w.i}
   if(v<0){const z=追(u);if(z){if(DIST[u.pos][z.pos]<=R)v=z.i;else{const st=path(u,R,z);if(st>=0){走(u,st);continue}}}}
   if(v>=0);else if(u.k==='落雷'){let bh=-1,bd=99;for(const w of U)if(見(u,w)&&w.s!==u.s){const d=DIST[u.pos][w.pos];if(d<=R&&(w.hp>bh||w.hp===bh&&d<bd)){bh=w.hp;bd=d;v=w.i}}}
   else if(u.k==='狙擊'){let bh=1e9,bd=99;for(const w of U)if(見(u,w)&&w.s!==u.s){const d=DIST[u.pos][w.pos];if(d<=R&&(w.hp<bh||w.hp===bh&&d<bd)){bh=w.hp;bd=d;v=w.i}}}
   else if(u.k==='換人'&&u.last>=0&&u.at<=t){const E=新?可見(u).filter(w=>w.i!==u.last):U.filter(w=>在(w)&&w.s!==u.s&&w.i!==u.last).sort((x,y)=>DIST[u.pos][x.pos]-DIST[u.pos][y.pos]||x.i-y.i),e=E.find(w=>DIST[u.pos][w.pos]<=R);if(e)v=e.i;else if(E.some(w=>leap(u,w,u.A.leap,'dive')))continue}
   if(v<0&&新){const q=挑(u,R);if(!q)continue;if(q.st>=0){走(u,q.st);continue}v=q.v}
   if(v<0)v=u.tar>=0&&在(U[u.tar])&&DIST[u.pos][U[u.tar].pos]<=R?u.tar:inR(u,u.pos,R);
   if(v<0){
    // 飛魚：打不到人就直線飛過去，路上的都受傷
    if(u.k==='穿刺'){const e=nearE(u);if(e&&leap(u,e,u.A.leap,'dash'))continue}
    // 對面全躲在草裡看不到：照樣往前走
    if(草.length&&!U.some(w=>在(w)&&w.s!==u.s)){if(inR(u,u.pos,R,null,1)<0){const st=path(u,R,null,1);if(st>=0)走(u,st)}continue}
    let st=path(u,R);
    if(st<0&&牆.length&&R<2&&!閒()){v=inR(u,u.pos,2,w=>NB[0][u.pos].some(x=>DIST[x][w.pos]===1&&!牆.includes(x)));if(v<0){const s2=擠(u);if(s2>=0)走(u,s2);continue}st=0}
    // 能打的位子全被站滿：隔著同伴跳過去打（多 1 格），不站著發呆
    while(st<0&&R<9){R++;v=inR(u,u.pos,R);if(v>=0)break;st=path(u,R)}
    if(v<0){if(st<0)continue;走(u,st);continue}}
   // 小豬、小企鵝：碰到第一個敵人，開場的衝刺就結束；小企鵝把身邊的敵人撞停
   if(u.rush){u.rush=false;if(u.k==='滑冰')for(const w of U)if(!w.dead&&!w.駐&&w.s!==u.s&&DIST[u.pos][w.pos]===1){w.stun=Math.max(w.stun,t+u.A.stun);ev.push({t,k:'stun',i:w.i,by:u.i,d:u.A.stun,why:'slide'})}}
   const 舊=u.at,急=舊>t&&u.急>=t;if(舊>t&&!急)continue;u.急=-1;現(u);
   if(新)鎖上(u,U[v],'招');else u.tar=v;u.n++;let sp;
   // 穿陣：第 1 下和之後每第 N 下，直線穿過眼前的敵人，停在後面的空格，路上的都受傷。後面沒有空格就照常打
   if(u.k==='穿陣'&&(u.n-1)%u.A.every===0){let b=-1,bn=0,bd=0,bl=null;for(let c=0;c<N;c++)if(occ[c]===-1){const d=DIST[u.pos][c];if(d<2||d>u.A.len)continue;const P=between(u.pos,c);if(!P.includes(U[v].pos))continue;const H=P.filter(x=>occ[x]>=0&&U[occ[x]].s!==u.s&&!飛中(U[occ[x]])).map(x=>occ[x]);if(H.length>bn||H.length===bn&&d>bd){bn=H.length;bd=d;b=c;bl=H}}
    if(b>=0){ev.push({t,k:'leap',i:u.i,from:u.pos,to:b,d:u.A.leap,why:'through',j:v});cast(u,v,b);for(const j of bl){pend.push({t,rel:t,i:u.i,j,shot:false,sp:'through',n:u.n});ev.push({t,k:'atk',i:u.i,j,at:t,rel:t,sp:'through'})}離地(u,u.A.leap);put(u,b);if(!新)u.tar=-1;u.at=t+u.cd;u.busy=t+u.A.leap;continue}}
   // 青蛙：每第 N 下改吐舌頭，拉最遠的那隻
   if(u.k==='吐舌'&&u.n%u.A.every===0){let b=null,bd=-1;for(const w of U)if(在(w)&&w.s!==u.s){const d=DIST[u.pos][w.pos];if(d>bd){bd=d;b=w}}v=b.i;sp='pull'}
   const fire=(j,dl,sp)=>{const d=DIST[u.pos][U[j].pos],rel=t+C.windup+dl,hit=rel+(u.L.shot?u.L.shot*d:0);pend.push({t:hit,rel,i:u.i,j,shot:!!u.L.shot,sp,n:u.n});ev.push({t,k:'atk',i:u.i,j,at:hit,rel,sp})};
   if(u.k==='飛刀')飛刀(u,U[v]);else fire(v,0,sp);let more=0;if(u.k==='鎖定'){const n=Math.min(u.A.max,u.A.per*Math.floor((t-u.停)/u.A.every));if(n){pend[pend.length-1].蓄=n;ev[ev.length-1].aim=n}u.停=t}
   if(u.k==='連啄')for(let q=1;q<u.A.n;q++){fire(v,q*u.A.gap,'peck');more=q*u.A.gap}
   if(u.k==='散射')for(const w of U.filter(w=>見(u,w)&&w.s!==u.s&&w.i!==v&&DIST[u.pos][w.pos]<=R).sort((x,y)=>DIST[u.pos][x.pos]-DIST[u.pos][y.pos]||x.i-y.i).slice(0,u.A.n-1))fire(w.i,0,'ink');
   if('橫掃連珠狙擊落雷散射換人'.includes(u.k)&&u.k&&(u.k!=='換人'||u.last>=0&&u.last!==v))cast(u,v,u.k==='橫掃'?u.pos:undefined);
   // 群雄：有機率馬上再打同一個人一次
   if(u.T.再打&&rint(o,100)<u.T.再打){more+=C.again;fire(v,more,'again');tag('再打',u.i,v)}
   let cd=u.cd;
   // 小蛇：同一隻越打越快，換目標歸零
   if(u.k==='纏繞'){if(u.wt===v)u.wrap++;else{u.wt=v;u.wrap=0}const f=Math.min(u.A.max,u.A.per*u.wrap);cd=Math.max(4,Math.round(cd*(100-f)/100));if(f){ev[ev.length-1].fast=f;cast(u,v)}}
   if(u.k==='換人')u.last=v;
   if(倉主===u.s&&u.s<2)cd=Math.max(4,Math.round(cd*100/(100+F.grainPct)));if(u.快至>t)cd=Math.max(4,Math.round(cd*100/(100+u.快率)));u.at=急?舊:t+cd;u.busy=t+C.windup+1+more}
  // 同一格時間打中的一起算，先後順序不影響
  for(let n=0;n<pend.length;n++){const p=pend[n];if(p.t!==t)continue;pend.splice(n--,1);const u=U[p.i],v=U[p.j],K=u.A,fx={};
   if(p.shot&&p.sp!=='charm'&&v.s<2&&草船[v.s]>=0&&t<C.sk.arrow&&!v.dead&&persp(v.s,v.pos)%5===草船[v.s]&&u.s!==v.s&&u.L.shot){ev.push({t,k:'arrow',i:u.i,j:v.i});continue}
   // 被迷住打自己人、箭雨：只有單純的傷害，不帶打法
   if(p.sp==='charm'||p.sp==='volley'){if(v.dead)ev.push({t,k:'miss',i:u.i,j:v.i});else dm.push({i:u.i,j:v.i,m:Math.floor(u.atk*(p.sp==='volley'?u.J:100)/100)*(t>=C.rageTick?C.rageMul:1),sp:p.sp,sub:true});continue}
   let m=u.atk,stk=0,amb=false,up=0;if(u.E==='越打越痛'){stk=Math.min(Math.max(0,u.stk-(p.sp==='peck'?1:0)),10);m=Math.floor(m*(100+u.J*stk)/100);if(p.sp!=='peck')u.stk++}if(u.amb){m=Math.floor(m*u.J/100);u.amb=false;amb=true}
   if(v.dead){ev.push({t,k:'miss',i:u.i,j:v.i});continue}
   // 鯊魚：敵人掉越多血越痛。螞蟻：身邊每隻同伴加一成半
   if(amb)tag('偷襲',u.i,v.i,u.J);
   if(u.ban)m=Math.floor(m*(100+u.T.戰旗*u.ban)/100);
   if(p.sp==='through')m=Math.floor(m*K.pct/100);
   if(u.k==='怒'){up=Math.floor(K.max*(u.max-Math.max(0,u.hp))/u.max);if(up)cast(u,v.i)}
   if(u.k==='重錘'&&p.n%K.every===0&&p.sp!=='again'){m=Math.floor(m*K.mul/100);fx.stun=K.stun;fx.sw='slam';cast(u,v.i)}
   if(u.k==='迷'&&rint(o,100)<K.p)fx.charm=1;
   if(u.k==='嗜血')up=Math.floor(K.max*(v.max-Math.max(0,v.hp))/v.max);
   if(u.k==='同伴'&&!u.dead){let c=0;for(const w of U)if(!w.dead&&!飛中(w)&&w.s===u.s&&w!==u&&DIST[w.pos][u.pos]===1)c++;up=K.per*c;if(up)cast(u,v.i,u.pos)}
   if(u.k==='單挑'){let c=0;for(const w of U)if(!w.dead&&!飛中(w)&&w.s!==u.s&&DIST[w.pos][u.pos]===1)c++;if(c===1){up=K.up;cast(u,v.i)}}
   if(u.k==='紮營'){up=Math.min(K.max,K.per*Math.floor((t-u.停)/K.every));if(up)cast(u,v.i,u.pos)}
   if(p.蓄){up=p.蓄;cast(u,v.i)}
   if(u.k==='長驅'&&!u.馳){u.馳=true;up=K.per*Math.min(K.max,u.路||0);if(up)cast(u,v.i)}
   if(u.k==='伏斬'&&!u.斬){u.斬=true;m=Math.floor(m*K.mul/100);cast(u,v.i)}
   if(p.sp==='blade')m=Math.floor(m*K.pct/100);
   if(u.k==='頂球'&&p.n%K.every===0&&p.sp!=='again')fx.over=1;
   if(up)m=Math.floor(m*(100+up)/100);
   if(u.k==='打飛'&&rint(o,100)<K.p){m*=K.mul;fx.push=K.push;fx.why='knock'}
   if(u.k==='夾住'&&rint(o,100)<K.p){fx.stun=K.stun;cast(u,v.i)}
   if(u.k==='挑飛'&&p.n%K.every===0&&p.sp!=='again'){cast(u,v.i);fx.push=K.push;fx.why='flip'}
   if(u.k==='衝撞'&&u.ram){cast(u,v.i);u.ram=false;fx.push=K.push;fx.why='ram'}
   if(u.k==='處決')fx.exe=K.th;
   let chg=false;if(u.chg){u.chg=false;chg=true;m=Math.floor(m*u.J/100);fx.push=(fx.push||0)+C.chargePush;fx.why=fx.why||'charge';tag('衝鋒',u.i,v.i,u.J)}
   if(p.sp==='pull')fx.pull=1;
   if(u.k==='打退'&&!u.dead&&++u.hits>=K.n){u.hits=0;hop.push(u)}
   if(t>=C.rageTick)m*=C.rageMul;
   let ex=null;if(u.E==='分射'&&p.sp!=='ink'){let bd=99;for(const w of U)if(!w.dead&&!飛中(w)&&w!==v&&w.s===v.s&&DIST[w.pos][v.pos]<bd&&DIST[w.pos][v.pos]<=3){bd=DIST[w.pos][v.pos];ex=w}}
   dm.push({i:u.i,j:v.i,m,stk,amb,fx,up,ink:p.sp==='ink',sp:p.sp==='again'||p.sp==='through'||p.sp==='blade'?p.sp:undefined,chg:chg||undefined});if(ex)dm.push({i:u.i,j:ex.i,m:Math.floor(m*u.J/100),sub:true});
   // 壁虎：身邊一整圈都打到
   if(u.k==='火球'){cast(u,v.i);for(const w of U)if(!w.dead&&!飛中(w)&&w.s===v.s&&w!==v&&DIST[w.pos][v.pos]===1)dm.push({i:u.i,j:w.i,m:Math.floor(m*K.pct/100),sub:true,sp:'splash'})}
   // 閃電連跳：從打中的人跳到 far 格內最近、還沒跳過的人，每跳一次傷害剩 pct％
   if(u.k==='連跳'){cast(u,v.i);const got=[v];let q=v,z=m;while(got.length<K.n){let b=null,bd=99;for(const w of U)if(!w.dead&&!飛中(w)&&w.s===v.s&&!got.includes(w)&&DIST[w.pos][q.pos]<=K.far&&DIST[w.pos][q.pos]<bd){bd=DIST[w.pos][q.pos];b=w}if(!b)break;z=Math.floor(z*K.pct/100);dm.push({i:u.i,j:b.i,m:z,sub:true,sp:'chain',from:q.i});got.push(b);q=b}}
   if(u.k==='橫掃')for(const w of U)if(!w.dead&&!飛中(w)&&w.s!==u.s&&w!==v&&DIST[w.pos][u.pos]===1)dm.push({i:u.i,j:w.i,m,stk,sweep:true})}
  for(let n=0;n<poi.length;n++){const p=poi[n];if((t-p.t0)%10||t===p.t0)continue;{const h=(t-p.t0)/10,m=Math.floor(p.m*h/6)-Math.floor(p.m*(h-1)/6);if(m>0&&!U[p.j].dead)dm.push({i:p.i,j:p.j,m,psn:true,burn:p.burn})};if(t-p.t0>=60)poi.splice(n--,1)}
  // 董卓的兩招，前 1 秒先提示；落雷在提示時就鎖定最遠的人
  for(const u of U)if(u.物==='boss'&&!u.dead){const E=U.filter(w=>!w.dead&&w.s!==u.s);
   if(t%F.slamEvery===F.slamEvery-F.warn)ev.push({t,k:'warn',what:'slam',i:u.i,c:u.pos,d:F.warn});
   if(t%F.zapEvery===F.zapEvery-F.warn&&E.length){const w=E.filter(w=>!新||見(u,w)).sort((a,b)=>DIST[u.pos][b.pos]-DIST[u.pos][a.pos]||a.i-b.i)[0];if(w){u.雷=w.i;ev.push({t,k:'warn',what:'zap',i:u.i,j:w.i,c:w.pos,d:F.warn})}}
   if(t&&t%F.slamEvery===0&&u.stun<=t){ev.push({t,k:'slam',i:u.i,c:u.pos});for(const w of E)if(DIST[u.pos][w.pos]===1)dm.push({i:u.i,j:w.i,m:Math.floor(u.atk*F.slamMul/100),sub:true,sp:'slam',fx:{push:F.slamPush,why:'slam'}})}
   if(t&&t%F.zapEvery===0&&u.雷>=0){const w=U[u.雷];u.雷=-1;if(!w.dead&&u.stun<=t){ev.push({t,k:'zap',i:u.i,j:w.i,c:w.pos});dm.push({i:u.i,j:w.i,m:Math.floor(u.atk*F.zapMul/100),sub:true,sp:'zap'})}}}
  // 照時間發動的打法
  if(t)for(const u of U){if(u.dead||u.stun>t)continue;const K=u.A;
   if(u.k==='撥琴'&&t%K.every===0&&!獨(u)){const L=U.filter(w=>w!==u&&!w.dead&&w.s===u.s&&!w.無&&!w.斗&&w.k!=='撥琴'&&DIST[w.pos][u.pos]===1);if(L.length){for(const w of L)w.急=t+20;if(大招)加氣(u,C.大.打);ev.push({t,k:'tune',i:u.i,L:L.map(w=>w.i),...(大招?{氣:u.氣}:{})});cast(u,-1)}}
   if(u.k==='移花'&&t%K.every===0){const E=U.filter(w=>見(u,w)&&w.s!==u.s&&!w.定&&!w.駐&&!w.重).sort((a,b)=>新?序(u,a)-序(u,b):DIST[u.pos][a.pos]-DIST[u.pos][b.pos]||a.i-b.i);if(E.length>1){const a=E[0],b=E[E.length-1],p=a.pos,q=b.pos;現(a);現(b);a.pos=q;b.pos=p;occ[q]=a.i;occ[p]=b.i;if(!新)a.tar=b.tar=-1;ev.push({t,k:'swap',by:u.i,i:a.i,j:b.i,from:p,to:q,d:C.shoveT});離地(a,C.shoveT);離地(b,C.shoveT);cast(u,a.i)}}
   if(u.k==='援護'&&t%K.every===0){const w=U.filter(w=>w!==u&&!w.dead&&w.s===u.s&&!w.無&&!w.斗).sort((a,b)=>a.hp/a.max-b.hp/b.max||a.i-b.i)[0];if(w){w.擋=u.i;ev.push({t,k:'cover',i:u.i,j:w.i});cast(u,w.i)}}
   if(u.k==='分水'&&t%K.every===0)for(const w of U)if(w!==u&&!w.dead&&w.s===u.s&&w.hp>0&&w.hp<w.max&&DIST[w.pos][u.pos]===1){const m=Math.min(w.max-w.hp,Math.max(1,Math.floor(u.max*K.pct/100)));w.hp+=m;ev.push({t,k:'heal',i:w.i,m,hp:w.hp,by:u.i})}}
  for(const d of dm){const v=U[d.j],a=U[d.i],was=v.hp>0,fx=d.fx||{};
   if(v.off){ev.push({t,k:'miss',i:d.i,j:d.j});continue}
   if(飛中(v))continue; // 還在空中：鐵索傳過來的、還沒想到的，都不算
   if(v.擋!==undefined&&!d.psn){ev.push({t,k:'guard',i:v.擋,j:v.i,by:d.i});v.擋=undefined;continue}
   if(!d.link&&!d.轉)d.m=調(v,d.m,d.psn?d.burn?'火':'毒':d.類?d.類:a.k==='火球'&&(!d.sp||d.sp==='splash'||d.sp==='again')?'火':'打');
   if(shell(v,t)){ev.push({t,k:'block',i:d.i,j:d.j,psn:!!d.psn});continue}
   // 鳥類閃躲：每一下各自用這場的種子亂數抽，機率就是畫面寫的那個數字
   if(!d.psn){if(v.T.閃躲&&rint(o,100)<v.T.閃躲){ev.push({t,k:'dodge',i:d.i,j:d.j});continue}if(v.E==='減傷'){d.hard=true;tag('減傷',v.i,d.i,v.J,v.pos);d.m=Math.max(1,Math.floor(d.m*(100-v.J)/100))}if(a.T.中毒){const pm=Math.max(1,Math.round(d.m*a.T.中毒/100));poi.push({i:a.i,j:v.i,m:pm,t0:t})}
    // 吳：燒 3 秒，火還會跳到旁邊 1 個人身上（少一點）
    if(a.T.火燒&&d.sp!=='charm'){const pm=Math.max(1,Math.round(d.m*a.T.火燒/100));poi.push({i:a.i,j:v.i,m:pm,t0:t,burn:1});tag('火燒',a.i,v.i,pm);const w=U.find(w=>!w.dead&&!飛中(w)&&w.hp>0&&w.s===v.s&&w!==v&&DIST[w.pos][v.pos]===1);if(w){const q=Math.max(1,Math.floor(pm*C.burnNext/100));poi.push({i:a.i,j:w.i,m:q,t0:t,burn:2});tag('火燒',a.i,w.i,q)}}}
   // 螳螂處決：這一下打下去之前血低於門檻，直接打倒
   let exe=false;if(fx.exe&&v.物!=='boss'&&v.hp>0&&v.hp*100<v.max*fx.exe){d.m=Math.max(d.m,v.hp+v.sh);exe=true;cast(a,v.i)}
   // 鐵索：鎖住的一位受傷，另外幾位各受 linkPct％，傳過去的不再傳
   if(!d.link&&was&&結[v.s]&&結[v.s].includes(v.i))for(const j of 結[v.s])if(j!==v.i&&!U[j].dead){const m=Math.floor(d.m*C.sk.linkPct/100);if(m)dm.push({i:d.i,j,m,sub:true,psn:true,link:true})}
   if(!d.link&&!d.轉&&was){const w=替(v),h=w?Math.floor(d.m*w.A.pct/100):0;if(h){d.m-=h;dm.push({i:d.i,j:w.i,m:h,sub:true,psn:true,轉:true})}}
   if(大招&&!d.psn){加氣(v,C.大.挨);if(!d.sub&&d.sp!=='ult'&&a.s!==v.s)加氣(a,a.大&&a.大.打||C.大.打)}
   const ab=lose(v,d.m);ev.push({t,k:'hit',i:d.i,j:d.j,m:d.m,...(大招?{氣:[a.氣,v.氣]}:{}),hp:Math.max(0,v.hp),die:was&&v.hp<=0,sub:!!d.sub,psn:!!d.psn,hard:!!d.hard,amb:!!d.amb,stk:d.stk||0,exe,crit:fx.why==='knock',up:d.up||0,ink:!!d.ink,pierce:!!d.pierce,sweep:!!d.sweep,sp:d.sp,chg:d.chg,burn:d.burn,from:d.from,sh:ab,link:d.link,guard:d.轉});傷後(v);
   if(was&&v.hp<=0&&a.k==='追咬'&&!d.psn&&d.sp!=='charm'&&d.sp!=='volley'&&!chase.includes(a))chase.push(a);
   if(v.hp>0){if(!d.psn&&a.k==='看破'&&a.s!==v.s){v.破=t+a.A.dur;ev.push({t,k:'expose',i:v.i,by:a.i,d:a.A.dur});cast(a,v.i)}
    if(!d.psn&&a.k==='破陣'&&a.s!==v.s&&(v.sh>0||v.atk>v.atk0||v.ban||v.stk||v.k==='紮營'&&t-v.停>=v.A.every)){ev.push({t,k:'strip',i:v.i,by:a.i,sh:v.sh});cast(a,v.i);v.sh=0;v.atk=Math.min(v.atk,v.atk0);v.ban=0;v.stk=0;v.停=t}
    if(fx.over&&!v.定&&!v.駐&&!v.重&&!a.dead){const e=a.s?39-a.pos:a.pos,c=NB[0][e].filter(c=>(c/5|0)>(e/5|0)).sort((x,y)=>(y===e+5)-(x===e+5)).map(c=>a.s?39-c:c).find(c=>occ[c]===-1);if(c!==undefined){ev.push({t,k:'shove',i:v.i,from:v.pos,to:c,d:C.shoveT,by:a.i,why:'over'});離地(v,C.shoveT);put(v,c);if(!新)v.tar=-1}}
    if(fx.stun&&v.駐)ev.push({t,k:'firm',i:v.i});else if(fx.stun){v.stun=Math.max(v.stun,t+fx.stun);ev.push({t,k:'stun',i:v.i,by:a.i,d:fx.stun,why:fx.sw||'pinch'})}if(fx.push)shove(v,a,fx.push,fx.why);if(fx.pull)pull(v,a);
    // 迷住：馬上轉身打射程內最近的自己人 1 下；旁邊沒有自己人就沒事
    if(fx.charm&&!v.斗&&!v.物&&!v.駐&&!(v.困>t)){let b=null,bd=99;for(const w of U)if(!w.dead&&w.hp>0&&w.s===v.s&&w!==v&&(!新||見(v,w))&&DIST[w.pos][v.pos]<=射(v)&&DIST[w.pos][v.pos]<bd){bd=DIST[w.pos][v.pos];b=w}if(b){cast(a,v.i);轉打(v,b,bd,1)}}
    // 跳鼠：被打到就鑽進沙裡
    if(v.k==='鑽沙'&&!d.psn&&t>=(v.沙||0)&&!(v.stun>t)){v.沙=t+v.A.every;occ[v.pos]=-1;離(v,t+v.A.dur,'鑽沙');for(let n=pend.length-1;n>=0;n--)if(pend[n].i===v.i&&!pend[n].shot){ev.push({t,k:'cancel',i:v.i,at:pend[n].t});pend.splice(n,1)}ev.push({t,k:'dig',i:v.i,c:v.pos,d:v.A.dur})}}}
  dm=[];
  // 場地：赤壁的火、五丈原的雷、官渡的糧倉
  if(圖.風&&t>=F.fireAt&&t<F.fireAt+5*F.fireStep){const n=Math.floor((t-F.fireAt)/F.fireStep),c=g0.風>0?n:4-n;if((t-F.fireAt)%F.fireStep===0)ev.push({t,k:'fire',c,next:n<4?c+(g0.風>0?1:-1):-1,d:F.fireStep});if((t-F.fireAt)%F.firePer===0)for(const u of U)if(!u.dead&&u.hp>0&&u.pos%5===c)環(u,Math.max(1,Math.floor(比(u)*F.firePct/100)),'fire')}
  if(天==='雷'&&t===F.boltAt){const L=[0,1].map(s=>U.filter(u=>!u.dead&&u.hp>0&&u.s===s&&(!u.pup||u.物==='boss')).sort((a,b)=>b.hp-a.hp||a.i-b.i)[0]).filter(Boolean);for(const u of L){ev.push({t,k:'bolt',i:u.i,c:u.pos});環(u,Math.max(1,Math.floor(比(u)*F.boltPct/100)),'bolt')}}
  if(倉.length){const 站=[0,1].map(s=>倉.some(c=>occ[c]>=0&&U[occ[c]].s===s&&!U[occ[c]].無&&!U[occ[c]].dead)),s=站[0]!==站[1]?站[0]?0:1:-1;for(const q of[0,1]){if(q===s&&倉主!==q){if(!佔[q]++)ev.push({t,k:'claim',s:q,d:F.grain})}else{if(佔[q]&&倉主!==q)ev.push({t,k:'claim',s:-1});佔[q]=0}}if(s>=0&&佔[s]>=F.grain){倉主=s;佔[s]=0;ev.push({t,k:'grain',s})}}
  for(const u of U)if(u.眠&&t>=u.眠&&!u.醒&&!u.dead&&u.hp>0){u.醒=true;const m=Math.min(u.max-u.hp,Math.floor(u.max*u.A.heal/100));if(m>0){u.hp+=m;ev.push({t,k:'heal',i:u.i,m,hp:u.hp,wake:true})}}
  if(t&&t%60===0)for(const s of[0,1])if(有寶(s,'青囊'))for(const u of U)if(!u.dead&&u.s===s&&!u.物&&u.hp>0&&u.hp<u.max){const m=Math.min(u.max-u.hp,Math.max(1,Math.floor(u.max*寶值('青囊')/100)));u.hp+=m;ev.push({t,k:'heal',i:u.i,m,hp:u.hp,relic:true})}
  for(const u of U)if(u.盡&&t>=u.盡&&!u.dead){u.dead=true;occ[u.pos]=-1;ev.push({t,k:'gone',i:u.i})}
  // 炸彈：敵人在旁邊 1 格就炸；等太久就滾向最近的敵人，滾到了在牠腳下炸（牠先倒了就換最近的一隻）。閃不掉，坦克照樣少受傷；縮殼中的炸不到
  for(let n=0;n<bombs.length;n++){const b=bombs[n],E=()=>U.filter(u=>!u.dead&&!飛中(u)&&u.s!==b.s&&u.hp>0),near=()=>E().sort((x,y)=>DIST[b.c][x.pos]-DIST[b.c][y.pos]||x.i-y.i)[0];let go=false;
   if(b.to<0){if(E().some(u=>!(u.L.fly&&t<u.L.fly)&&DIST[b.c][u.pos]<=1))go=true;else if(t>=C.sk.bombWait){const v=near();if(!v)continue;const d=Math.max(4,DIST[b.c][v.pos]*C.sk.bombRoll);b.to=v.i;b.at=t+d;ev.push({t,k:'roll',s:b.s,from:b.c,j:v.i,to:v.pos,d})}}
   else if(t>=b.at){let v=U[b.to];if(v.dead||v.hp<=0)v=near();if(!v)continue;b.c=v.pos;go=true}
   if(!go)continue;bombs.splice(n--,1);ev.push({t,k:'bomb',s:b.s,c:b.c,m:b.m});for(const w of E())if(DIST[w.pos][b.c]<=1){if(shell(w,t)){ev.push({t,k:'block',i:-1,j:w.i,bomb:true});continue}const hard=w.E==='減傷',bm=Math.max(b.m,Math.floor(比(w)*(C.sk.bombPct||0)/100)),m=調(w,hard?Math.max(1,Math.floor(bm*(100-w.J)/100)):bm,'火');const ab=lose(w,m);ev.push({t,k:'hit',i:-1,j:w.i,m,hp:Math.max(0,w.hp),die:w.hp<=0,sub:false,psn:false,boom:true,bomb:true,hard,amb:false,stk:0,sh:ab});傷後(w)}}
  // 倒下的一批一批算：同一批一起倒，昆蟲再一起炸，炸倒的是下一批（連鎖）。爆炸不是攻擊：閃不掉、不加倍，坦克照樣少受傷
  for(;;){const gone=U.filter(v=>!v.dead&&v.hp<=0);if(!gone.length)break;
   for(const v of gone){v.dead=true;occ[v.pos]=-1;if(!v.斗&&!v.無)alive[v.s]--;if(v.物==='lord'){倒主[v.s]=true;ev.push({t,k:'lorddown',s:v.s,i:v.i})}
    // 還沒出手的動作取消；已經丟出去的東西照樣飛到
    for(let n=pend.length-1;n>=0;n--)if(pend[n].i===v.i&&(!pend[n].shot||pend[n].rel>t)){ev.push({t,k:'cancel',i:v.i,at:pend[n].t});pend.splice(n,1)}}
   for(const v of gone)for(const s of[0,1])if(SP[s]==='懸賞'&&goal[s]===v.i&&!paid[s]){paid[s]=1;ev.push({t,k:'paid',s,i:v.i,m:C.sk.bounty})}
   for(const v of gone)if(v.T.爆炸&&!v.pup&&!v.bang){v.bang=true;const full=Math.floor(v.max*v.T.爆炸/100);ev.push({t,k:'boom',i:v.i,m:full});
    for(const w of U)if(!w.dead&&!飛中(w)&&w.s!==v.s&&DIST[w.pos][v.pos]===1){if(shell(w,t)){ev.push({t,k:'block',i:v.i,j:w.i,boom:true});continue}const hard=w.E==='減傷',m=調(w,hard?Math.max(1,Math.floor(full*(100-w.J)/100)):full,'爆'),was=w.hp>0,ab=lose(w,m);ev.push({t,k:'hit',i:v.i,j:w.i,m,hp:Math.max(0,w.hp),die:was&&w.hp<=0,sub:false,psn:false,boom:true,hard,amb:false,stk:0,sh:ab});傷後(w)}}
   // 會站起來的：這一批炸完，原地用一部分血站起來，毒也沒了
   for(const v of gone){let pct=v.rv?C.chest.revive:v.rise,佗=false;if(!pct&&!v.pup&&有寶(v.s,'華佗')&&!華佗[v.s]){華佗[v.s]=佗=true;pct=寶值('華佗')}if(!pct)continue;if(佗);else if(v.rv)v.rv=false;else{v.rise=0;cast(v,-1)}v.dead=false;v.hp=Math.max(1,Math.floor(v.max*pct/100));occ[v.pos]=v.i;alive[v.s]++;v.busy=t+10;離地(v,10);if(!新)v.tar=-1;for(let n=poi.length-1;n>=0;n--)if(poi[n].j===v.i)poi.splice(n,1);ev.push({t,k:'revive',i:v.i,hp:v.hp})}
   // 繃帶：倒下的原地留一具木乃伊。繼志：學第一位倒下同伴的打法
   for(const v of gone)if(v.dead&&v.繃!==undefined&&occ[v.pos]===-1){const w=U[v.繃];v.繃=undefined;w.off=w.dead=false;w.pos=v.pos;occ[v.pos]=w.i;w.盡=t+C.sk.mummy;ev.push({t,k:'mummy',i:w.i,j:v.i,c:v.pos,d:C.sk.mummy})}
   for(const v of gone)if(v.dead&&!v.pup)for(const u of U)if(!u.dead&&u.hp>0&&u!==v&&u.s===v.s&&u.k==='繼志'){學(u,v);if(u.k==='苦肉')苦(u);if(u.k==='築壘'&&u.壘!==undefined)築(u,true);if(u.k==='偷渡'){occ[u.pos]=-1;離(u,t+u.A.wait,'偷渡')}
    if(u.k==='分身'&&u.影!==undefined){const c=free(u.pos,-1,u.s);if(c>=0){const w=U[u.影];w.off=w.dead=false;w.pos=c;occ[c]=w.i;w.busy=t+10;alive[w.s]++;ev.push({t,k:'enter',i:w.i,to:c,d:10,why:'分身'})}}}
   // 蜀：同伴真的倒下（分身不算），還站著的蜀將攻擊升高
   for(const v of gone)if(v.dead&&!v.pup)for(const u of U)if(!u.dead&&u.hp>0&&u.s===v.s&&u.T.戰旗&&u.ban<C.banner){u.ban++;tag('戰旗',u.i,v.i,u.T.戰旗*u.ban,u.pos)}}
  // 小狗：打倒一隻，馬上撲向最近的敵人，下一次出手不用等。小貓：打夠幾下，往自己半邊跳開，下一步再撲回去
  for(const u of chase)if(!u.dead){u.at=0;const e=新?標(u)||可見(u)[0]:nearE(u);if(e&&DIST[u.pos][e.pos]>u.R&&leap(u,e,u.A.leap,'chase'))cast(u,e.i)}
  for(const u of hop)if(!u.dead){let b=-1,bg=0,bd=0,bp=99;for(let c=0;c<N;c++)if(occ[c]===-1){const d=DIST[u.pos][c],g=row(u.s,c)-row(u.s,u.pos),q=persp(u.s,c);if(d<1||d>u.A.jump||g<1)continue;if(g>bg||g===bg&&(d>bd||d===bd&&q<bp)){bg=g;bd=d;bp=q;b=c}}
   if(b>=0){ev.push({t,k:'leap',i:u.i,from:u.pos,to:b,d:u.A.leap,why:'hop',j:-1});離地(u,u.A.leap);cast(u,-1,b);put(u,b);u.busy=t+u.A.leap;if(!新)u.tar=-1;u.back=true}}
  chase.length=0;hop.length=0;
  // 水族每 3 秒補血，不超過上限；滿血的不補
  if(t&&t%HEAL===0)for(const v of U)if(!v.dead&&v.T.補血&&v.hp<v.max){const m=Math.min(v.max-v.hp,Math.max(1,Math.floor(v.max*v.T.補血/100)));v.hp+=m;ev.push({t,k:'heal',i:v.i,m,hp:v.hp})}
  // 遠：每隔幾秒，每個遠兵各多射一箭，輪流落在不同敵人頭上，不管多遠
  if(t&&t%C.volley===0)for(const s of[0,1]){const E0=U.filter(w=>在(w)&&w.s!==s);let q=0;if(新||E0.length)for(const u of U)if(!u.dead&&u.s===s&&u.E==='齊射'&&u.stun<=t&&(u.k!=='撥琴'||獨(u))){const E=新?U.filter(w=>w.s!==s&&見(u,w)):E0;if(!E.length)continue;const w=E[q++%E.length];pend.push({t:t+C.volleyFly,rel:t,i:u.i,j:w.i,shot:true,sp:'volley',n:0});tag('齊射',u.i,w.i,u.J)}}
  // 走進、走出草叢：給畫面用
  if(新&&草.length)for(const u of U)if(!u.dead&&!飛中(u)){const h=草.includes(u.pos);if(h!==!!u.hid){u.hid=h;ev.push({t,k:h?'hide':'seen',i:u.i})}}
  for(;看到<ev.length;看到++)if('move hit leap shove swap enter dig'.split(' ').includes(ev[看到].k))動=t;
  t++}
 const 主比=s=>{const u=U.find(u=>u.物==='lord'&&u.s===s);return u.dead?0:u.hp/u.max},還=u=>!u.dead||u.off&&!u.援&&!u.待;
 const win=g0.主?倒主[0]!==倒主[1]?倒主[0]?1:0:倒主[0]||alive[0]||alive[1]||主比(0)===主比(1)?-1:主比(0)>主比(1)?0:1:alive[0]&&!alive[1]?0:alive[1]&&!alive[0]?1:-1,hpLeft=[0,0];for(const u of U)if(還(u)&&!u.斗&&!u.無)hpLeft[u.s]+=u.hp;
 ev.push({t,k:'end',win});return{win,left:[0,1].map(s=>U.filter(u=>u.s===s&&還(u)&&!u.pup).length),hpLeft,paid,goal,ticks:t,ev,u:init,...(新?{鎖記}:{}),...(g0.魔?{魔傷:g0.魔.hp-Math.max(0,U.find(u=>u.物==='boss').hp)}:{})}}
// ===== 打之前就看得到的資料 =====（跑 fight 的開場那一段，數字不另外抄）
const 見格=CFG.見格||1,鎖加=CFG.鎖加||2;
// 怎麼選目標的一句話。v＝看 的數字
const 找句=(k,v)=>{const A=CFG.atk[k],法=A.法,秒=n=>n/CFG.tps;
 if(!CFG.新鎖)return 法==='狙擊'?'打射程內血最少的；射程內沒人就走向最近的':LINES[k].fly?'跳到對手後排，再打最近的':'打射程內最近的；沒人就走向最近的';
 const 般=`鎖住 ${v.鎖} 格內最近的敵人，打到他倒下或離開才換${v.射>1?`；他跑出射程時，先打射程 ${v.射} 格內最近的`:''}`,同='一樣近先選同一直排，再選左邊';
 const 特={落雷:`先打射程 ${v.射} 格內血最多的；射程內沒人，才鎖住 ${v.鎖} 格內最近的走過去；${v.鎖} 格內也沒人，就走向最近的`,狙擊:`先打射程 ${v.射} 格內血最少的；射程內沒人，才鎖住 ${v.鎖} 格內最近的走過去；${v.鎖} 格內也沒人，就走向最近的`,換人:'落地後每打一下就換成另一位最近的，離太遠就撲過去；只剩一位才一直打他',虎豹:'追全場看得到、血最少的敵人，追到他倒下才換',
  撥琴:`有同伴時不打人，走到最近的同伴身邊；只剩自己時，鎖住 ${v.鎖} 格內最近的敵人`,伏斬:`先埋伏，敵人進到 ${A.near} 格內就撲過去；${秒(A.wait)} 秒沒人來就出發。之後${般}`,偷渡:`第 ${秒(A.wait)} 秒從對手最後一排出現，${般}`}[法];
 return 特||(v.飛秒?'落地後':'')+般+'；'+同};
// 不是武將的東西：[怎麼找目標, 做什麼]。v＝看 的數字
const 物句=(w,v)=>{const F=CFG.場||{},秒=n=>n/CFG.tps;return{
 阿斗:['不出手，也不會走','沒有優先被打：敵人照樣先打最近的，阿斗離敵人近才會先被打；會被推開，不算剩下的人數'],
 分身:[`${v.飛秒?'落地後':''}${CFG.新鎖?`鎖住 ${v.鎖} 格內最近的敵人`:'打最近的敵人'}`,'沒有技能，不算剩下的人數'],
 lord:[`站著不動，只打 ${v.射} 格內最近的敵人`,'主公倒下，這一場馬上輸；推不動'],
 boss:[CFG.新鎖?`鎖住 ${v.鎖} 格內最近的敵人，打到他倒下或離開才換`:'打最近的敵人',`每 ${秒(F.slamEvery)} 秒震退身邊的人，每 ${秒(F.zapEvery)} 秒對看得到的最遠那位落雷；推不動`],
 beast:['兩邊的人都打，先打最近的','不算剩下的人數'],
 wall:['不出手，也不會走','擋路用：推不動，不算剩下的人數'],
 mummy:['不出手，也不會走','本人倒下後留在原地擋路，推不動，不算剩下的人數']}[w]};
// 看(u,場) → {血,攻,攻秒,射,鎖,步秒,飛秒,盾,找,招}，全部是 fight 開場的數字
//   u＝武將 {line,star,b?}（有帶 隊 時要多帶 id）；或 {物:'阿斗'|'分身'|'lord'|'boss'|'beast'|'wall'|'mummy',hp?,atk?,star?,line?}。hp、atk 有給就用給的；沒給：阿斗、主公、野獸、董卓照 場.回 算，分身、矮牆、木乃伊照本人（line,star）算
//   場＝{圖?,天?,寶?,s?,回?,隊?,將?,招?,敵?}。隊＝同 fight 的整隊輸入、將＝指揮官、招＝fight 的 xa（封將要有這個才會升星）、敵＝對面整隊（算會模仿的才用得到）
const 看=(u,場)=>{const o=場||{},物=u.物,s=物==='boss'||o.s?1:0,回=o.回||1,借=CFG.場||{},主={cell:17,hp:主力(回).hp,atk:主力(回).atk},招找=k=>Object.keys(將招).find(c=>將招[c]===k);
 if(物&&!物句(物,{}))throw Error('看：沒有這種東西 '+物);
 let L=o.隊?o.隊.slice():物?[]:[{...u,id:1,cell:0}],將=o.將||'',x=o.招||null;const id=o.隊?u.id:1,g={圖:o.圖,天:o.天,寶:o.寶,只:1};
 const 本=物==='分身'?'zuoci':物==='wall'?'lukang':物==='mummy'||物==='阿斗'?u.line||KEYS[0]:'';if(本&&!(物==='阿斗'&&L.length))L=[{id:1,line:LINES[u.line]?u.line:本,star:u.star||1,b:u.b,cell:0}];
 if(物==='lord')g.主=[主,主];if(物==='boss')g.魔={hp:借.bossHp,atk:借.bossA0+借.bossAR*回};
 const 用=物==='阿斗'?'替身':物==='beast'?'放獸':物==='mummy'?'繃帶':'';if(用){將=招找(用)||'';x={mark:0,to:-1,bomb:0,m:0,斗:decoyHp(回),野:獸力(回)}}
 const E=o.敵||[],r=fight(s?E:L,s?L:E,0,s?'':將,s?將:'',s?null:x,s?x:null,g),w=r.u.find(z=>物==='阿斗'?z.斗&&z.s===s:物==='分身'?z.clone&&z.s===s:物?z.物===物&&(z.s===s||z.s===2):z.id===id&&z.s===s&&!z.pup);
 if(!w)throw Error(物?'看：這一套沒有 '+物:'看：隊 裡找不到 id '+id);
 if(物){if(u.hp!==undefined)w.hp=u.hp;if(u.atk!==undefined)w.atk=u.atk}const v=r.實(w);
 if(物){const[找,招]=物句(物,v);return{...v,找,招}}
 const A=CFG.atk[u.line];return{...v,找:找句(u.line,v),招:A.名+'：'+ATK[u.line](A.range?{...A,range:v.射}:A),...(CFG.大?{大:大說(u.line)}:{})}};
// 大招的說明：三國才有；動物回空字、空陣列
const 大說=k=>D.大說?D.大說(k):'',氣說=()=>D.氣說?D.氣說():[];
// 刺客開場落在哪一格（我方在 20～39）；不會飛的沒有
const 落點=(我隊,敵隊,圖)=>{const r=fight(我隊,敵隊||[],0,'','',null,null,{圖,只:1}),o={};for(const e of r.ev)if(e.k==='fly'){const u=r.u[e.i];if(u.s===0&&!u.clone)o[u.id]=e.to}return o};
const 急殺=u=>(u.L.fly?1e6:u.L.shot?0:1e3)+u.atk/u.max; // 號令沒指定：先收刺客，再來是攻擊高、血少的近戰（追後排會一直走路）
const 自動欄=(U,s)=>{const n=[0,0,0,0,0];for(const u of U)if(u.s===s&&!u.off&&!u.物)n[(s?39-u.pos:u.pos)%5]+=u.max;let b=2;for(let c=0;c<5;c++)if(n[c]>n[b])b=c;return b}; // 草船沒指定：自己血最多的那一欄
// ===== 打完的統計和一句原因 =====（只讀紀錄，不影響對打）
// report(f,座位,[自己叫什麼,對面叫什麼])：f＝S.last.fights 的一場（沒有 ev 就用同一個種子重算）。回
//   {贏:1|0|-1, 秒, 單:[自己每位,對面每位], 隊傷:[自己,對面], 招式:[自己,對面], 高:[兩邊傷害最高的], 先:自己最先倒的|null, 候:[成立的原因], 因:選中的, 句}
//   每位＝{i,id,line,star,傷害,承受,倒:第幾秒|null, 被:{i,line,我:是不是自己人}|{招式:true}|null}。傷害照畫面跳的數字（含護盾擋掉的），歸給出手的人；小兵、分身併回本人；站起來過的看最後一次倒下
// 剋＝誰剋誰（同兵種 4 位對打勝率 59% 以上的組，三國：工具/剋制34.cjs，動物：同樣量法 工具/原因35.cjs --剋）。序＝成立好幾個時先說哪個：
// 照「把它拿掉，輸家勝率多幾％」由大到小（工具/原因35.cjs --排 --場 1200，種子 1000 起，數字寫在後面）
const REPORT={三國:{剋:[['騎','遠'],['騎','刺'],['刺','遠'],['遠','步'],['步','騎']],序:['高60%以上'/*79*/,'多人多'/*69*/,'營第3級'/*67*/,'多星多2以上'/*56*/,'高40%以上'/*49*/,'多星多1'/*43*/,'營第2級'/*33*/,'剋2'/*27*/,'剋3以上'/*25*/,'刺後排'/*22*/]},
 動物:{剋:[['戰','守'],['戰','刺'],['守','刺'],['射','守'],['射','戰'],['射','刺']],序:['高60%以上'/*71*/,'多人多'/*65*/,'營第3級'/*59*/,'多星多2以上'/*54*/,'高40%以上'/*48*/,'剋3以上'/*40*/,'多星多1'/*34*/,'剋2'/*33*/,'營第2級'/*25*/,'刺後排'/*14*/]}}[D.套];
function report(f,座位,叫=['你','對面']){const r=f.ev?f:fight(f.A,f.B,f.seed,f.ca,f.cb,f.xa,f.xb,f.G),me=f.b===座位?1:0,caps=[f.ca,f.cb],U=r.u,YM=特.幼獸;
 const 主=U.map(u=>{if(!u.pup||u.斗||u.物)return u.i;const m=U.filter(v=>!v.pup&&v.s===u.s&&(u.clone?v.id===-9-u.id:v.line===u.line&&v.star===u.star&&kinds(v).includes(YM))).sort((a,b)=>(b.b&&b.b.at||0)-(a.b&&a.b.at||0)||a.i-b.i)[0];return m?m.i:u.i});
 const R=U.map(u=>({i:u.i,id:u.id,s:u.s,line:u.line,star:u.star,pos:u.pos,傷害:0,承受:0,倒:null,被:null})),招=[0,0];
 for(const e of r.ev){
  if(e.k==='curse'){招[e.s]+=e.m;R[e.i].承受+=e.m}
  else if(e.k==='hit'){const v=R[主[e.j]];v.承受+=e.m;const 獸=e.i>=0&&U[e.i].物==='beast';if(e.env||v.s>1);else if(獸){if(U[e.i].主人!==v.s)招[1-v.s]+=e.m}else if(e.i<0||e.link)招[1-v.s]+=e.m;else R[主[e.i]].傷害+=e.m;
   if(e.die&&!U[e.j].pup){v.倒=Math.round(e.t/2)/10;v.t=e.t;v.被=e.env?{場地:e.env}:e.i<0||e.link||獸?{招式:true}:{i:主[e.i],line:U[e.i].line,我:U[e.i].s===v.s}}}
  else if(e.k==='revive'){const v=R[e.i];v.倒=null;v.被=null}}
 const 隊=[0,1].map(s=>R.filter(x=>x.s===s&&!U[x.i].pup)),和=[0,1].map(s=>隊[s].reduce((a,x)=>a+x.傷害,招[s])),大=s=>隊[s].slice().sort((a,b)=>b.傷害-a.傷害||a.i-b.i)[0]||null,先倒=s=>隊[s].filter(x=>x.倒!==null).sort((a,b)=>a.t-b.t||a.i-b.i)[0]||null;
 // 原因：從輸的那邊看，贏的那邊占了什麼便宜。門檻寫在每一行後面
 const 候=[],w=r.win,名=x=>線(x.line).名[x.star-1],稱=s=>s===me?叫[0]:叫[1],職=x=>線(x.line).職;
 if(w>=0){const l=1-w,W=隊[w],L=隊[l],甲=稱(w),乙=稱(l),星=A=>A.reduce((a,x)=>a+x.star,0);
  const 先=先倒(l),排=先?(l?19-先.pos:先.pos-20)/5|0:0;
  if(先&&先.被&&先.被.i>=0&&!先.被.我&&排>=2&&線(先.被.line).fly)候.push({種:'刺',級:'後排',秒:先.倒,誰:先.i,被:先.被.i,句:`${乙}的後排${名(先)}第 ${先.倒} 秒最先倒，是${甲}的刺客${名(R[先.被.i])}打的`}); // 最先倒的站在後兩排，而且是刺客打倒的
  const 高=大(w),比=高&&和[w]?Math.round(高.傷害*100/和[w]):0;
  if(W.length>1&&比>=Math.max(40,Math.round(160/W.length)))候.push({種:'高',級:比>=60?'60%以上':'40%以上',誰:高.i,傷害:高.傷害,比,句:`${甲}的${名(高)}一${Z.隻}打了 ${高.傷害}，佔全隊傷害 ${比}%`}); // 40% 以上；只有 2、3 位時要平均的 1.6 倍（80%、53%）
  const 人=W.length-L.length,差=星(W)-星(L);
  if(人>=1&&差>=0||差>=1&&人>=0)候.push({種:'多',級:人?'人多':差>1?'星多2以上':'星多1',人:[W.length,L.length],星:[星(W),星(L)],句:`${甲}上場 ${W.length} ${Z.隻}共 ${星(W)} 顆星，${乙} ${L.length} ${Z.隻}共 ${星(L)} 顆星`}); // 人數或星數多，另一樣不比人少
  const 剋=REPORT.剋.map(([a,b])=>({a,b,n:W.filter(x=>職(x)===a).length,倒:L.filter(x=>職(x)===b&&x.被&&x.被.i>=0&&!x.被.我&&職(R[x.被.i])===a).length})).filter(x=>x.倒>=2).sort((x,y)=>y.倒-x.倒)[0];
  if(剋)候.push({種:'剋',級:剋.倒>2?'3以上':'2',...剋,句:`${甲}的 ${剋.n} ${Z.隻}${TRAIT[剋.a].類}打倒${乙} ${剋.倒} ${Z.隻}${TRAIT[剋.b].類}`}); // 剋人的兵種親手打倒 2 位以上被剋的
  const nW=tiers(W.map(x=>U[x.i])),nL=tiers(L.map(x=>U[x.i])),營=KS.filter(t=>lv(nW[t])>=2&&lv(nW[t])>lv(nL[t])).sort((a,b)=>lv(nW[b])-lv(nW[a])||nW[b]-nW[a])[0];
  if(營){const v=tv(nW,營,caps[w]);候.push({種:'營',級:'第'+lv(nW[營])+'級',標:營,n:nW[營],值:v,句:`${甲}湊滿 ${nW[營]} ${Z.隻}${TRAIT[營].類}：${says(營,v,1)}`})}} // 湊到第 2 級以上，而且級數比另一邊高
 候.sort((a,b)=>REPORT.序.indexOf(a.種+a.級)-REPORT.序.indexOf(b.種+b.級));const 因=候[0]||{種:'平',句:w<0?'這場沒分出輸贏':`看不出單一原因，${稱(w)}打完還剩 ${隊[w].filter(x=>!x.被).length} ${Z.隻}站著`};
 return{贏:w<0?-1:w===me?1:0,邊:me,秒:Math.round(r.ticks/2)/10,單:[隊[me],隊[1-me]],隊傷:[和[me],和[1-me]],招式:[招[me],招[1-me]],高:[大(me),大(1-me)],先:先倒(me),候,因,句:因.句}}
// ===== 一局 =====
const NAMES=['你','電腦甲','電腦乙','電腦丙'];
// 開局給座位 p 選的幾位：只看種子，不動商店的亂數；總數不夠抽就全部給
const offer=(seed,p,圖)=>{const x=D.圖[圖],o={rng:mix(seed,p,55)|0},L=D.原將.slice(),r=[];if(L.length<=CFG.offer)return x?[x.將,...D.新將.filter(c=>c!==x.將),...L]:L;while(r.length<CFG.offer)r.push(L.splice(rint(o,L.length),1)[0]);if(x)r.push(x.將);return r};
const 新人=(offer)=>({cap:'',offer,hp:CFG.hp,gold:0,shop:[],units:[],out:false,ready:false,rolled:0,rank:0,win:false,shown:[],str:0,next:{},inc:{},free:0,wind:0,sk:{used:false,mark:0,to:-1,i:-1},did:[],chest:[],nch:0,x:{slot:0,inc:0,shop:0}});
// opt＝{圖,玩,題}；都沒給＝四人對戰、平地，和 v40.1 完全一樣
function create(seed,opt){const{圖,玩,題}=opt||{};if(圖&&!D.圖[圖])throw Error('沒有這張地圖：'+圖);if(玩&&!D.玩法[玩])throw Error('沒有這種玩法：'+玩);if(玩==='殘局')return 開殘局(題||0);if(玩==='遠征')return 開遠征(seed);const S={v:39,套:D.套,seed:seed>>>0,rng:mix(seed,1)|0,round:0,stage:'分組賽',pool:{},nid:1,players:[],pairs:[[0,1],[2,3]],extra:[0,0],last:null,over:false,champ:-1};
 if(圖){S.v=41;S.圖=圖}if(玩&&玩!=='四人'){S.v=41;S.玩=玩}
 for(const k of 名單(圖))S.pool[k]=CFG.pool;
 for(let p=0;p<4;p++)S.players.push(新人(offer(S.seed,p,圖)));
 if(S.玩==='護主')for(const P of S.players)P.lord=CFG.場.lord;
 if(S.玩==='討伐'){S.stage='討伐';S.pairs=[];S.魔={hp:CFG.場.bossHp,max:CFG.場.bossHp};S.傷=[0,0,0,0];S.末=-1}
 if(S.玩==='同盟'){S.stage='同盟';S.extra=[0];S.隊血=[CFG.場.teamHp,CFG.場.teamHp];for(const P of S.players)P.hp=CFG.場.teamHp}
 begin(S);return S}
const slots=(S,p)=>S.玩==='殘局'?S.players[p].units.length-(D.圖[S.圖]&&D.圖[S.圖].援?1:0):S.玩==='遠征'?D.遠征.位[S.關]+(p===0&&S.寶.includes('玉璽')?D.寶物.玉璽.v:0):Math.min(CFG.slotsMax,CFG.slots0+S.round-1)+(p>=0?S.players[p].x.slot:0);
const skOn=(P,t)=>將招[P.cap]===t&&!P.off; // off 只給量測用：招式關掉
// 拿到錢都走這裡，明細 inc 記這回合從哪裡來：固定、利息、輸贏、招式、寶箱、升星、賣
const earn=(P,從,n)=>{if(n>0){P.gold+=n;P.inc[從]=(P.inc[從]||0)+n}};
const interest=(gold,cap)=>Math.min(將招[cap]==='金庫'?CFG.sk.vault:CFG.perMax,Math.floor(gold/(將招[cap]==='金庫'?CFG.sk.gper:CFG.per)));
// 這個選項現在能不能用；不能用的不出
const 滿血=S=>S.玩==='同盟'?CFG.場.teamHp:CFG.hp;
const usable=(S,P,c)=>{const n=S.pool;switch(c){case'slot':return !P.x.slot;case'shop':return !P.x.shop;case'hp':return P.hp<滿血(S);case'pick':return Object.keys(n).some(k=>n[k]>0);case'copy':return P.units.some(u=>u.star===1&&n[u.line]>0);case'range':case'speed':return P.units.length>0;case'revive':return P.units.some(u=>!(u.b&&u.b.rv));case'kind':return P.units.some(u=>kinds(u).length<5);default:return true}};
// 最前面那個寶箱才決定 3 個選項（看種子、座位、第幾個）；3 個後來都不能用了就重出，不會卡死
function lid(S){S.players.forEach((P,p)=>{const c=P.chest[0];if(!c||P.out||c.o&&c.o.some(k=>usable(S,P,k)))return;const o={rng:mix(S.seed,p,c.n,31+(c.o?c.re=(c.re||0)+1:0))|0},L=CK.filter(k=>usable(S,P,k));c.o=[];while(c.o.length<3&&L.length)c.o.push(L.splice(rint(o,L.length),1)[0]);if(P.fx&&usable(S,P,P.fx)){c.o=[P.fx];c.fx=1}})}
const addChest=(P,why)=>P.chest.push({n:P.nch++,why});
const field=P=>P.units.filter(u=>u.pos<BENCH);
// 抽 1 張給這一排：排裡已經有的種類不抽（同一排不重複）；池子只剩重複的就給空格 null
function draw(S,row){const KK=Object.keys(S.pool);let n=0;for(const k of KK)if(!row.includes(k))n+=S.pool[k];if(!n)return null;let r=rint(S,n);for(const k of KK){if(row.includes(k))continue;r-=S.pool[k];if(r<0){S.pool[k]--;return k}}}
const back=(S,P)=>{P.shop.forEach(k=>{if(k)S.pool[k]++});P.shop=[]};
// 換一批要換得出不一樣的：牌池裡還有這一排沒有的牌才換
const 牌組=row=>row.filter(Boolean).sort().join(),能換=(S,P)=>Object.keys(S.pool).some(k=>S.pool[k]>0&&!P.shop.includes(k));
// 新回合：商店留著上回合的，只補空格
function begin(S){S.round++;if(S.玩==='同盟')S.pairs=S.round&1?[[0,2],[1,3]]:[[0,3],[1,2]];
 const live=[];for(let i=0;i<4;i++){const p=(i+S.round-1)%4;if(!S.players[p].out)live.push(p)}
 for(const p of live){const P=S.players[p];P.ready=false;P.rolled=0;P.inc={};P.did=[];P.sk={used:false,mark:0,to:-1,i:-1};if(S.玩==='同盟')P.禮=false;P.wind=skOn(P,'順風')?CFG.sk.roll:0;earn(P,'固定',CFG.income);for(const k in P.next)earn(P,k,P.next[k]);P.next={};earn(P,'寶箱',P.x.inc);P.start={...P.inc};if(CFG.chestRounds.includes(S.round))addChest(P,'第 '+S.round+' 回合')}
 for(let c=0;c<CFG.shop+CFG.chest.shop;c++)for(const p of live){const s=S.players[p].shop;if(c<shopN(S.players[p])&&!s[c])s[c]=draw(S,s)}lid(S)}
const shopN=P=>CFG.shop+P.x.shop;
function merge(P,ev){for(;;){let hit=null;for(const a of P.units){if(a.star>=CFG.starMax)continue;const b=P.units.find(b=>b!==a&&b.line===a.line&&b.star===a.star);if(b){hit=[a,b];break}}
  if(!hit)return;let[a,b]=hit;if(b.pos<a.pos)[a,b]=[b,a]; // 場上的位置優先（格子號碼小於備戰區）
  P.units.splice(P.units.indexOf(b),1);a.star++;const nb=blend(a.b,b.b);if(nb)a.b=nb;earn(P,'升星',CFG.mergeGold);if(a.star===CFG.chestStar&&P.chest)addChest(P,'升三星');ev.push({k:'merge',gold:CFG.mergeGold,chest:a.star===CFG.chestStar,id:a.id,gone:b.id,from:b.pos,pos:a.pos,line:a.line,star:a.star})}}
// 再拿一隻 line（star 星）後連鎖合成，那一隻最後變幾星（最高 3）；走真的 merge，不改 units
function peak(units,line,star=1){const u={id:-1,line,star,pos:99},ev=[];merge({units:[...units.map(x=>({...x})),u],gold:0,inc:{}},ev);let id=-1,s=star;for(const e of ev)if(e.id===id||e.gone===id){id=e.id;s=e.star}return s}
const no=why=>({ok:false,why,ev:[]});
// 拿一隻一星進手上（買、任選、複製、偷共用）：先找備戰區空位，滿了只有馬上合得起來才行。回放哪一格，-1＝放不下
const spot=(P,k)=>{const used=new Set(P.units.map(u=>u.pos));for(let i=0;i<CFG.bench;i++)if(!used.has(BENCH+i))return BENCH+i;return P.units.some(u=>u.line===k&&u.star===1)?99:-1};
const gain=(S,P,line,pos,ev,o)=>{const u={id:S.nid++,line,star:1,pos};P.units.push(u);ev.push({...o,id:u.id,line,pos});merge(P,ev)};
const FULL=`備戰區滿了，先賣一${Z.隻}或拖到場上`;
const foeOf=(S,p)=>{const q=S.pairs.find(q=>q.includes(p)),e=q?q[0]===p?q[1]:q[0]:-1;return e>=0&&!S.players[e].out?e:-1};
// 招式現在能不能用；不能用回原因
function skWhy(S,p){const P=S.players[p],t=P.cap;if(!t||!SKILL[t].主動)return '這一招會自己觸發，不用按';if(P.off)return '招式關著';if(P.sk.used)return '這回合用過了';if(將招[t]==='拚命')return P.hp<=CFG.sk.rageHp?'只剩 '+P.hp+' 滴血，不能用':'';if(S.玩==='討伐')return SKILL[t].主動==='標記'?'打董卓時會自動用在他身上，不用按':'';const e=foeOf(S,p);if(e<0)return '這回合沒有對手';if(SKILL[t].主動==='標記'&&!S.players[e].shown.length)return '還沒看過對手，這回合自動挑'+(將招[t]==='鐵索'?'血最多':'最強')+'的';return ''}
const 牆格=(S,c)=>c<BENCH&&((D.圖[S.圖]||{}).牆||[]).includes(20+c);
function skill(S,p,a){const P=S.players[p],t=P.cap,w=skWhy(S,p),ev=[];if(w)return no(w);const e=S.玩==='討伐'?(p+1)%4:foeOf(S,p),E=S.players[e],要格=(lo,hi,話)=>Number.isInteger(a.to)&&a.to>=lo&&a.to<hi?'':話;
 if(將招[t]==='拚命'){P.hp-=CFG.sk.rageHp;earn(P,'招式',CFG.sk.rageGold);ev.push({k:'skill',cap:t,gold:CFG.sk.rageGold})}
 else if(將招[t]==='炸彈'){if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH)return no('只能埋在自己這邊');if(牆格(S,a.to))return no('城牆上不能埋');P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else if(將招[t]==='偷牌'){const k=E.shop[a.i];if(!k)return no('對手沒有這張牌');if(P.units.some(u=>u.line===k))return no('已經有這一'+Z.隻);const pos=spot(P,k);if(pos<0)return no(FULL);E.shop[a.i]=null;E.shop[a.i]=draw(S,E.shop);P.sk.i=a.i;P.sk.line=k;ev.push({k:'skill',cap:t,line:k,i:a.i,from:e});gain(S,P,k,pos,ev,{k:'buy',steal:true,i:a.i})}
 else if(將招[t]==='封將'){const u=P.units.find(u=>u.id===a.id);if(!u)return no('點自己場上的一'+Z.隻);if(u.pos>=BENCH)return no('備戰區的不能封，要先上場');if(u.star>=CFG.sk.lift)return no(CFG.sk.lift+' 星已經最高，不能再封');P.sk.mark=u.id;P.sk.line=u.line;ev.push({k:'skill',cap:t,id:u.id,line:u.line})}
 else if(將招[t]==='繞後'||將招[t]==='繃帶'){const u=P.units.find(u=>u.id===a.id);if(!u||u.pos>=BENCH)return no('點自己場上的一'+Z.隻);P.sk.mark=u.id;P.sk.line=u.line;ev.push({k:'skill',cap:t,id:u.id,line:u.line})}
 else if(將招[t]==='借箭'){const w=要格(0,5,'選自己的一欄');if(w)return no(w);P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else if(將招[t]==='駐守'){const w=要格(0,BENCH,'選自己這邊的一格')||(牆格(S,a.to)?'城牆上不能站':'');if(w)return no(w);P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else if(將招[t]==='放獸'||將招[t]==='結凍'){const w=要格(0,N,'選棋盤上的一格')||((D.圖[S.圖]||{}).牆||[]).includes(a.to)&&'城牆上不能放'||(將招[t]==='放獸'&&a.to>=20&&P.units.some(u=>u.pos===a.to-20)?'那一格有人了，點空格':'');if(w)return no(w);P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else if(將招[t]==='觀星'){if(!D.天[a.天])return no('選晴、雨、霧、雷');P.sk.天=a.天;ev.push({k:'skill',cap:t,天:a.天})}
 else if(將招[t]==='替身'){if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH)return no('只能放在自己這邊');if(P.units.some(u=>u.pos===a.to)||P.lord===a.to)return no('那一格有人了，點空格');if(牆格(S,a.to))return no('城牆上不能站');P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else{const u=E.shown.find(u=>u.id===a.id);if(!u)return no('對手上回合沒有這一'+Z.隻);P.sk.mark=u.id;P.sk.line=u.line;ev.push({k:'skill',cap:t,id:u.id,line:u.line})}
 P.sk.used=true;P.did.push({k:'skill',cap:t,line:P.sk.line});return{ok:true,ev}}
function chest(S,p,a){const P=S.players[p],c=P.chest[0],ev=[],G=CFG.chest;if(!c)return no('現在沒有寶箱');const o=c.o[a.i];if(!o)return no('沒有這個選項');if(!usable(S,P,o))return no('這個現在不能用，換一個');
 const need=CHEST[o].要,u=need&&need!=='池'?P.units.find(u=>u.id===a.id):null;if(need&&need!=='池'&&!u)return no('先選自己的一'+Z.隻+Z.動物);let line=u?u.line:null;const buff=x=>{u.b=blend(u.b,x)};
 if(o==='pick'||o==='copy'){if(o==='pick')line=a.line;else if(u.star!==1)return no('只能複製一星的');if(!(S.pool[line]>0))return no('池子裡沒有這一種了');const pos=spot(P,line);if(pos<0)return no(FULL);S.pool[line]--;P.chest.shift();ev.push({k:'chest',c:o,line});gain(S,P,line,pos,ev,{k:'gain'});if(o==='copy')earn(P,'寶箱',G.copyGold)}
 else{if(o==='revive'&&u.b&&u.b.rv)return no(Z.牠+'已經會站起來了');if(o==='kind'&&(!KS.includes(a.k)||kinds(u).includes(a.k)))return no('選一個'+Z.牠+'還沒有的'+Z.種類);P.chest.shift();ev.push({k:'chest',c:o,id:u?u.id:0,line,kind:a.k});
  if(o==='gold')earn(P,'寶箱',G.gold);if(o==='roll')P.free+=G.roll;if(o==='slot')P.x.slot+=G.slot;if(o==='inc')P.x.inc+=G.inc;if(o==='hp'){P.hp=Math.min(滿血(S),P.hp+G.hp);if(S.隊血){S.隊血[p>>1]=P.hp;S.players[p^1].hp=P.hp}}if(o==='shop'){P.x.shop+=G.shop;for(let i=0;i<G.shop;i++)P.shop.push(draw(S,P.shop))}
  if(o==='range')buff({rg:G.range,at:G.rangeAtk});if(o==='speed')buff({sp:G.speed});if(o==='revive')buff({rv:1});if(o==='kind')buff({k:[a.k]})}
 if(c.fx)P.fx='';P.did.push({k:'chest',c:o,line,kind:o==='kind'?a.k:undefined});return{ok:true,ev}}
function apply(S,p,a){const r=doIt(S,p,a);if(r.ok&&!S.over)lid(S);return r}
function doIt(S,p,a){const C=CFG,P=S.players[p],ev=[];
 if(S.over)return no('這一局打完了');if(!P||P.out)return no('已經出局');if(P.ready)return no('已經按開打了');
 if(a.t==='cap'){if(P.cap)return no('已經選過指揮官了');const t=P.offer[a.i];if(!t)return no('沒有這一位');P.cap=t;if(skOn(P,'順風'))P.wind=C.sk.roll;ev.push({k:'cap',cap:t});if(S.玩==='遠征')起隊(S,ev);return{ok:true,ev}}
 if(!P.cap)return no('先選一位指揮官');
 if(S.玩==='遠征'){if(a.t==='go')return 選路(S,a);if(S.待.length&&a.t!=='sell'&&a.t!=='move')return no('先選要拿什麼、走哪條路');if(a.t==='sell'){const i=P.units.findIndex(u=>u.id===a.id);if(i<0)return no('找不到這位');if(P.units.length<2)return no('至少要留 1 位');const u=P.units.splice(i,1)[0];ev.push({k:'sell',plus:0,id:u.id,line:u.line,star:u.star,gold:0,pos:u.pos});return{ok:true,ev}}}
 if(S.玩==='殘局'&&!['move','skill','ready'].includes(a.t))return no('殘局只能擺位置、用招式');
 if(a.t==='gift')return 送(S,p,a);
 if(a.t==='lord'){if(P.lord===undefined)return no('這個玩法沒有主公');if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH)return no('主公只能站在自己這邊');if(牆格(S,a.to))return no('城牆上不能站');if(a.to===P.lord)return no('本來就在這裡');const w=P.units.find(u=>u.pos===a.to);if(w)w.pos=P.lord;ev.push({k:'lord',from:P.lord,to:a.to,swap:w?w.id:0});P.lord=a.to;return{ok:true,ev}}
 if(a.t==='buy'){const k=P.shop[a.i];if(!k)return no('被拿光了');if(P.gold<C.cost)return no(`錢不夠，要 ${C.cost} 個金幣`);
  const pos=spot(P,k);if(pos<0)return no(FULL);P.gold-=C.cost;P.shop[a.i]=null;P.shop[a.i]=draw(S,P.shop);gain(S,P,k,pos,ev,{k:'buy',i:a.i});return{ok:true,ev}}
 if(a.t==='chest'){return chest(S,p,a)}
 if(a.t==='skill'){return skill(S,p,a)}
 if(a.t==='roll'){if(!能換(S,P))return no('牌池裡沒有別的牌了，換了也一樣，這次不扣錢');let 免='';if(P.wind>0){P.wind--;免='順風'}else if(P.free>0){P.free--;免='寶箱'}else{if(P.gold<C.reroll)return no(`錢不夠，要 ${C.reroll} 個金幣`);P.gold-=C.reroll}P.rolled++;const 舊=牌組(P.shop);do{back(S,P);for(let i=0;i<shopN(P);i++)P.shop.push(draw(S,P.shop))}while(牌組(P.shop)===舊);/* 和換之前同一批就重抽 */ev.push({k:'roll',free:免});return{ok:true,ev}}
 if(a.t==='sell'){const i=P.units.findIndex(u=>u.id===a.id);if(i<0)return no('找不到這'+Z.隻);const u=P.units[i],n=copies(u.star),m=Math.floor(C.cost*n/2);P.units.splice(i,1);earn(P,'賣',m);let plus=0;if(skOn(P,'倒賣')&&!P.sk.used){P.sk.used=true;plus=C.sk.sell;earn(P,'招式',plus);P.did.push({k:'skill',cap:P.cap,line:u.line})}S.pool[u.line]+=n;ev.push({k:'sell',plus,id:u.id,line:u.line,star:u.star,gold:m,pos:u.pos});return{ok:true,ev}}
 if(a.t==='move'){const u=P.units.find(u=>u.id===a.id);if(!u)return no('找不到這'+Z.隻);if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH+C.bench)return no('只能放在自己這邊');if(u.pos===a.to)return no('本來就在這裡');if(牆格(S,a.to))return no('城牆上不能站');if(P.lord===a.to)return no('主公站在這裡，先把主公移開');
  const w=P.units.find(x=>x.pos===a.to);if(!w&&u.pos>=BENCH&&a.to<BENCH&&field(P).length>=slots(S,p))return no(`場上滿了，這回合最多 ${slots(S,p)} ${Z.隻}`);
  ev.push({k:'move',id:u.id,from:u.pos,to:a.to,swap:w?w.id:0});if(w)w.pos=u.pos;u.pos=a.to;return{ok:true,ev}}
 if(a.t==='ready'){if(P.chest.length)return no(`還有 ${P.chest.length} 個寶箱沒開，開完才能開打`);if((S.玩==='殘局'||S.玩==='遠征')&&!field(P).length)return no('先把'+Z.動物+'放到場上');P.ready=true;ev.push({k:'ready'});if(S.players.every(q=>q.out||q.ready))resolve(S);return{ok:true,ev}}
 return no('沒有這個動作')}
function elim(S,p,rank){const P=S.players[p];P.out=true;P.rank=rank;back(S,P);for(const u of P.units)S.pool[u.line]+=copies(u.star);P.units=[];P.gold=0;P.chest=[];P.ready=true}
const snap=P=>field(P).map(u=>({id:u.id,line:u.line,star:u.star,cell:u.pos,...(u.b?{b:u.b}:{})}));
const bombDmg=r=>CFG.sk.bomb0+CFG.sk.bombR*r;
const decoyHp=r=>CFG.sk.decoy0+CFG.sk.decoyR*r; // 阿斗的血
const 新招=['借箭','放獸','駐守','結凍'],獸力=r=>[CFG.sk.beast0+CFG.sk.beastR*r,CFG.sk.beastA0+CFG.sk.beastAR*r]; // 野獸的 [血,攻擊]
const BOMB0=2; // 沒選就埋最前排中間
const play=(S,P)=>P.off?null:{mark:P.sk.mark,bomb:P.sk.to<0?牆格(S,BOMB0)?1:BOMB0:P.sk.to,m:bombDmg(S.round),...(將招[P.cap]==='替身'?{to:P.sk.to,斗:decoyHp(S.round)}:新招.includes(將招[P.cap])?{to:P.sk.to}:{}),...(將招[P.cap]==='放獸'?{野:獸力(S.round)}:{})};
// ===== 地圖和玩法 =====
// 這回合的天氣、風向：只看種子和回合，不動商店的亂數。風在＝A（下面那邊）看到的方向，1 往右、-1 往左
const 天在=S=>{const x=D.圖[S.圖];return x&&x.天?x.天[mix(S.seed,S.round,61)%x.天.length]:'晴'},風在=S=>{const x=D.圖[S.圖];return x&&x.風?mix(S.seed,S.round,62)&1?1:-1:0};
// 譙周沒選：對手上回合的遠程比自己多就叫霧，不然叫晴
const 自動天=(S,p)=>{const e=foeOf(S,p),n=L=>L.filter(u=>LINES[u.line].shot).length;return e>=0&&n(S.players[e].shown)>n(field(S.players[p]))?'霧':'晴'};
// 這一場要帶進 fight 的場面。平地的四人對戰回 undefined
function 場面(S,a,b){const x=D.圖[S.圖],g={},L=[a,b].filter(p=>p>=0);if(x){g.圖=S.圖;if(x.風)g.風=風在(S);if(x.天)g.天=天在(S)}
 for(const p of L.slice().sort((a,b)=>a-b)){const P=S.players[p];if(skOn(P,'觀星'))g.天=P.sk.天||自動天(S,p)}
 if(x&&x.援)g.援=[0,1].map(s=>{const P=S.players[L[s]],u=P&&P.units.find(u=>u.pos===BENCH);return u?{id:u.id,line:u.line,star:u.star,...(u.b?{b:u.b}:{})}:null});
 if(S.玩==='護主')g.主=L.map(p=>({cell:S.players[p].lord,...主力(S.round)}));
 if(S.玩==='遠征'&&S.寶.length)g.寶=[S.寶.slice(),[]];
 if(S.玩==='討伐')g.魔={hp:S.魔.hp,atk:CFG.場.bossA0+CFG.場.bossAR*S.round};
 return Object.keys(g).length?g:undefined}
const 主力=r=>({hp:CFG.場.lord0+CFG.場.lordR*r,atk:CFG.場.lordA0+CFG.場.lordAR*r}); // 主公的血和攻擊
// 下回合的錢：利息、連勝、招式
const 下錢=(S,P,s,贏,r)=>{P.next={利息:interest(P.gold,P.off?'':P.cap),輸贏:0,招式:0};if(贏<0)P.str=0;else if(贏){P.str++;if(P.str>=CFG.streakFrom)P.next.輸贏=CFG.streak;if(skOn(P,'療養'))P.next.招式=Math.floor(r.left[s]/CFG.sk.healPer)*CFG.sk.healGold}else{P.str=0;P.next.輸贏=CFG.lose}if(skOn(P,'懸賞')&&r.paid[s])P.next.招式=CFG.sk.bounty;return P.next.招式};
const 記=(S,L,a,b,seed)=>{const A=S.players[a],B=b>=0?S.players[b]:null,fa=snap(A),fb=B?snap(B):[],xa=play(S,A),xb=B?play(S,B):null,cb=B?B.cap:'',G=場面(S,a,b),r=fight(fa,fb,seed,A.cap,cb,xa,xb,G),f={a,b,xa,xb,got:[0,0],A:fa,B:fb,ca:A.cap,cb,seed,win:r.win,left:r.left,hpLeft:r.hpLeft,ticks:r.ticks,hurt:[0,0],hp0:[A.hp,B?B.hp:0],hp:[A.hp,B?B.hp:0],extra:0,tie:'',out:-1,...(G?{G}:{})};A.shown=fa;if(B&&S.玩==='同盟')B.shown=fb;L.fights.push(f);return[f,r]};
const 結算={
 // 四個人這回合都從同一個血量打起；照輪流的順序累加，扣到 0 的那位是最後一擊
 討伐(S){const L={round:S.round,stage:S.stage,fights:[],did:S.players.map(P=>P.did)};S.last=L;let hp=S.魔.hp;L.魔0=hp;
  for(let i=0;i<4;i++){const p=(i+S.round-1)%4,P=S.players[p],[f,r]=記(S,L,p,-1,mix(S.seed,S.round,p,9));f.傷=r.魔傷;S.傷[p]+=r.魔傷;f.got[0]=下錢(S,P,0,r.win===1?0:1,r);if(hp>0&&r.魔傷>=hp)S.末=p;hp-=r.魔傷}
  S.魔.hp=Math.max(0,hp);L.魔=S.魔.hp;
  if(S.魔.hp<=0||S.round>=CFG.場.bossRounds){S.分=S.傷.map((x,p)=>Math.floor(x*(100+(p===S.末?CFG.場.lastHit:0))/100));const q=[0,1,2,3].sort((a,b)=>S.分[b]-S.分[a]||a-b);q.forEach((p,i)=>{S.players[p].rank=i+1});S.champ=q[0];S.over=true;return}
  begin(S)},
 同盟(S){const L={round:S.round,stage:S.stage,fights:[],did:S.players.map(P=>P.did)};S.last=L;L.隊0=S.隊血.slice();const 剩=[0,0];
  S.pairs.forEach(([a,b],n)=>{const[f,r]=記(S,L,a,b,mix(S.seed,S.round,n,9));f.hurt=r.win<0?[1,1]:r.win===0?[0,1+r.left[0]]:[1+r.left[1],0];[a,b].forEach((p,s)=>{f.got[s]=下錢(S,S.players[p],s,r.win<0?-1:r.win===s?1:0,r);S.隊血[p>>1]-=f.hurt[s];剩[p>>1]+=r.hpLeft[s]})});
  // 兩隊同時扣完：各留 1 滴加賽；加賽 3 次還分不出，比這回合場上剩的血，再一樣就用種子抽
  if(S.隊血[0]<=0&&S.隊血[1]<=0){if(S.extra[0]<CFG.extraMax){S.隊血=[1,1];L.加賽=++S.extra[0]}else{const w=剩[0]!==剩[1]?剩[0]>剩[1]?0:1:mix(S.seed,S.round,5)&1;S.隊血[w]=1;S.隊血[1-w]=0;L.tie=剩[0]!==剩[1]?'比剩下的血':'抽籤'}}
  S.隊血=S.隊血.map(x=>Math.max(0,x));L.隊=S.隊血.slice();S.players.forEach((P,p)=>{P.hp=S.隊血[p>>1]});for(const f of L.fights)f.hp=[S.players[f.a].hp,S.players[f.b].hp];
  const 輸=S.隊血.indexOf(0);if(輸>=0){S.勝隊=1-輸;S.champ=(1-輸)*2;S.players.forEach((P,p)=>{P.rank=p>>1===輸?2:1});S.over=true;return}
  begin(S)},
 殘局(S){const L={round:S.round,stage:S.stage,fights:[],did:[S.players[0].did]};S.last=L;const[f]=記(S,L,0,1,S.seed);S.over=true;S.champ=f.win===0?0:1;S.players[0].rank=f.win===0?1:2},
 遠征(S){const P=S.players[0],L={round:S.round,stage:S.stage,關:S.關,圖:S.圖,fights:[],did:[P.did]};S.last=L;const[f]=記(S,L,0,1,mix(S.seed,S.關,S.試,9));P.did=[];P.ready=false;P.sk={used:false,mark:0,to:-1,i:-1};
  if(f.win!==0){S.命--;S.試++;L.命=S.命;if(S.命<=0){S.over=true;S.champ=1;P.rank=2}return}
  L.命=S.命;const 強=S.強;S.過++;if(S.關===D.遠征.路.length-1){S.over=true;S.champ=0;P.rank=1;return}
  S.關++;S.round=S.關+1;S.圖=D.遠征.路[S.關];S.強=false;S.試=0;S.待=強?['補','寶','岔']:['岔'];進貨(S);佈敵(S)}};
// ===== 送隊友 =====
function 送(S,p,a){const P=S.players[p],M=S.players[p^1];if(S.玩!=='同盟')return no('這個玩法沒有隊友');if(P.禮)return no('這回合送過了');const u=P.units.find(u=>u.id===a.id);if(!u)return no('找不到這'+Z.隻);if(u.pos<BENCH)return no('只能送備戰區的');
 const used=new Set(M.units.map(u=>u.pos));let to=-1;for(let i=0;i<CFG.bench&&to<0;i++)if(!used.has(BENCH+i))to=BENCH+i;if(to<0&&M.units.some(v=>v.line===u.line&&v.star===u.star&&u.star<CFG.starMax))to=99;if(to<0)return no('隊友的備戰區滿了，不能送');
 P.units.splice(P.units.indexOf(u),1);P.禮=true;M.units.push(u);u.pos=to;const ev=[{k:'gift',id:u.id,line:u.line,star:u.star,to:p^1,pos:to}];merge(M,ev);P.did.push({k:'gift',line:u.line,star:u.star,to:p^1});return{ok:true,ev}}
// ===== 殘局 =====
function 開殘局(n){const q=題庫.filter(q=>q.套===D.套)[n];if(!q)throw Error('沒有這一題：'+n);const S={v:41,套:D.套,seed:q.seed,rng:1,round:q.回,stage:'殘局',pool:{},nid:1,players:[新人([q.ca]),新人([q.cb])],pairs:[[0,1]],extra:[0],last:null,over:false,champ:-1,玩:'殘局',題:n,...(q.圖?{圖:q.圖}:{})};const[P,E]=S.players;P.cap=q.ca;E.cap=q.cb;
 q.我.forEach(([line,star],i)=>P.units.push({id:S.nid++,line,star,pos:BENCH+i}));q.敵.forEach(([line,star,pos])=>E.units.push({id:S.nid++,line,star,pos}));E.shown=snap(E);E.ready=true;return S}
// ===== 遠征 =====
function 開遠征(seed){const S={v:41,套:D.套,seed:seed>>>0,rng:mix(seed,1)|0,round:1,stage:'遠征',pool:{},nid:1,players:[],pairs:[[0,1]],extra:[0],last:null,over:false,champ:-1,玩:'遠征',圖:D.遠征.路[0],關:0,命:D.遠征.命,試:0,過:0,強:false,寶:[],待:[],貨:{}};S.players=[新人(offer(S.seed,0,S.圖)),新人([])];佈敵(S);return S}
const 抽幾=(S,L,n)=>{L=L.slice();const r=[];while(r.length<n&&L.length)r.push(L.splice(rint(S,L.length),1)[0]);return r};
// 開頭 3 位：一位步兵、一位遠程、一位隨機
function 起隊(S,ev){const K=名單(S.圖),L=[抽幾(S,K.filter(k=>LINES[k].職==='步'),1)[0],抽幾(S,K.filter(k=>LINES[k].職==='遠'),1)[0]];L.push(抽幾(S,K.filter(k=>!L.includes(k)),1)[0]);for(const k of L)gain(S,S.players[0],k,spot(S.players[0],k),ev,{k:'gain'})}
// 補人從下一關地圖的名單抽 3 位；寶物抽 3 個還沒有的
function 進貨(S){const n=S.待[0],star=D.遠征.補星[S.關];S.貨={補:抽幾(S,名單(S.圖),3).map(k=>[k,star]),寶:抽幾(S,Object.keys(D.寶物).filter(k=>!S.寶.includes(k)),3)}}
function 選路(S,a){const P=S.players[0],w=S.待[0],ev=[];if(!w)return no('現在沒有路要選');if(!['補','寶','強'].includes(a.路))return no('選補人、寶物或強敵');if(w!=='岔'&&a.路!==w)return no(w==='補'?'先選 1 位':'先選 1 個寶物');
 if(a.路==='強'){if(S.關>=D.遠征.路.length-1)return no('最後一關沒有強敵');S.強=true;佈敵(S);ev.push({k:'go',路:'強'})}
 else if(a.路==='補'){const x=S.貨.補[a.i];if(!x)return no('沒有這一位');const used=new Set(P.units.map(u=>u.pos));let pos=-1;for(let i=0;i<CFG.bench&&pos<0;i++)if(!used.has(BENCH+i))pos=BENCH+i;if(pos<0&&P.units.some(u=>u.line===x[0]&&u.star===x[1]))pos=99;if(pos<0)return no('備戰區滿了，先放走一位或拖到場上');ev.push({k:'go',路:'補',line:x[0],star:x[1]});const u={id:S.nid++,line:x[0],star:x[1],pos};P.units.push(u);ev.push({k:'gain',id:u.id,line:u.line,star:u.star,pos});merge(P,ev)}
 else{const x=S.貨.寶[a.i];if(!x)return no('沒有這個寶物');S.寶.push(x);if(x==='金牌')S.命+=D.寶物.金牌.v;ev.push({k:'go',路:'寶',寶:x})}
 S.待.shift();if(S.待.length)進貨(S);else S.貨={};return{ok:true,ev}}
// 敵人：這張圖的名單抽不重複的幾位，照兵種站前後排；最前面的幾位二星。指揮官＝這張圖的新指揮官
function 佈敵(S){const o={rng:mix(S.seed,S.關,77,S.強?1:0)|0},[n0,s0]=D.遠征.敵[S.關],n=Math.min(CFG.slotsMax,n0+(S.強?D.遠征.強[0]:0)),二=s0+(S.強?D.遠征.強[1]:0),L=抽幾(o,名單(S.圖),n+1),E=S.players[1],used=new Set();E.units=[];E.cap=D.圖[S.圖].將;E.sk={used:false,mark:0,to:-1,i:-1};
 L.slice(0,n).forEach((line,i)=>{const r=D.AI.ROW[LINES[line].職];let b=0,bs=99;for(let c=0;c<BENCH;c++)if(!used.has(c)&&!牆格(S,c)){const d=Math.abs((c/5|0)-r)*3+Math.abs(c%5-2)+(rint(o,10)/10);if(d<bs){bs=d;b=c}}used.add(b);E.units.push({id:1000*(S.關+1)+i,line,star:i<二?2:1,pos:b})});
 if(D.圖[S.圖].援)E.units.push({id:1000*(S.關+1)+n,line:L[n],star:1,pos:BENCH});E.shown=snap(E);E.ready=true}
// view 多帶的：沒有地圖、一般玩法時全部是 undefined
function 多看(S,p){const x=D.圖[S.圖],i=S.pairs.findIndex(q=>q.includes(p)),邊=i>=0&&S.pairs[i][1]===p?1:0,P=S.players[p],r={圖:S.圖,玩:S.玩};
 if(x)r.場={風:風在(S)*(邊?-1:1)||0,天:天在(S),牆:(x.牆||[]).slice(),草:(x.草||[]).slice(),倉:(x.倉||[]).slice(),冰:(x.冰||[]).slice(),門:x.援?CFG.場.gate.slice():[],火欄:x.風?[0,1,2,3,4].map(n=>(風在(S)*(邊?-1:1)>0?n:4-n)):[]};
 if(x&&x.援){const u=P.units.find(u=>u.pos===BENCH);r.援軍=u?{...u}:null}
 if(S.玩==='護主')r.主公={cell:P.lord,...主力(S.round)};
 if(S.玩==='同盟'){const M=S.players[p^1];r.隊血=[S.隊血[p>>1],S.隊血[1-(p>>1)]];r.隊友={seat:p^1,cap:M.cap,ready:M.ready,gold:M.gold,units:M.units.map(u=>({...u})),full:M.units.filter(u=>u.pos>=BENCH).length>=CFG.bench,送過:!!P.禮}}
 if(S.玩==='討伐')r.魔={hp:S.魔.hp,max:S.魔.max,atk:CFG.場.bossA0+CFG.場.bossAR*S.round,傷:S.傷.slice(),分:S.分?S.分.slice():null,末:S.末,回:[S.round,CFG.場.bossRounds]};
 if(S.玩==='遠征')r.遠征={關:S.關,路:D.遠征.路.slice(),命:S.命,過:S.過,強:S.強,寶:S.寶.slice(),待:S.待.slice(),貨:{補:(S.貨.補||[]).map(x=>x.slice()),寶:(S.貨.寶||[]).slice()},可強:S.關<D.遠征.路.length-1,敵:S.players[1].units.map(u=>({...u}))};
 if(S.玩==='殘局')r.題={號:S.題,援:!!(x&&x.援)};
 return r}
function resolve(S){if(S.玩&&S.玩!=='護主')return 結算[S.玩](S);const L={round:S.round,stage:S.stage,fights:[],did:S.players.map(P=>P.did)};
 for(const P of S.players)if(!P.out)P.next={利息:interest(P.gold,P.off?'':P.cap),輸贏:0,招式:0};
 S.pairs.forEach((q,n)=>{const[a,b]=q,A=S.players[a],B=S.players[b];if(A.out||B.out)return;
  const fa=snap(A),fb=snap(B),seed=mix(S.seed,S.round,n,9),xa=play(S,A),xb=play(S,B),G=場面(S,a,b),r=fight(fa,fb,seed,A.cap,B.cap,xa,xb,G),hp0=[A.hp,B.hp],hurt=r.win<0?[1,1]:r.win===0?[0,1+r.left[0]]:[1+r.left[1],0];
  A.hp=Math.max(0,A.hp-hurt[0]);B.hp=Math.max(0,B.hp-hurt[1]);let extra=0,tie='';
  // 兩邊同時扣完：各留 1 滴，下回合加賽；加賽 3 次還分不出，比場上剩的血，再一樣就用種子抽
  if(!A.hp&&!B.hp){if(S.extra[n]<CFG.extraMax){A.hp=B.hp=1;extra=++S.extra[n]}
   else{const[x,y]=r.hpLeft,w=x!==y?(x>y?0:1):mix(seed,5)&1;tie=x!==y?'比剩下的血':'抽籤';(w?B:A).hp=1}}
  const got=[0,0];[A,B].forEach((P,s)=>{if(r.win<0)P.str=0;else if(r.win===s){P.str++;if(P.str>=CFG.streakFrom)P.next.輸贏=CFG.streak;if(skOn(P,'療養'))got[s]=Math.floor(r.left[s]/CFG.sk.healPer)*CFG.sk.healGold}else{P.str=0;P.next.輸贏=CFG.lose}if(skOn(P,'懸賞')&&r.paid[s])got[s]=CFG.sk.bounty;P.next.招式=got[s]});
  A.shown=fa;B.shown=fb;L.fights.push({a,b,xa,xb,got,A:fa,B:fb,ca:A.cap,cb:B.cap,seed,win:r.win,left:r.left,hpLeft:r.hpLeft,ticks:r.ticks,hurt,hp0,hp:[A.hp,B.hp],extra,tie,out:!A.hp?a:!B.hp?b:-1,...(G?{G}:{})})});
 S.last=L;
 for(const f of L.fights)if(f.out>=0){const w=f.out===f.a?f.b:f.a;if(S.stage==='冠軍賽'){elim(S,f.out,2);S.players[w].rank=1;S.champ=w;S.over=true}else{elim(S,f.out,3);S.players[w].win=true}}
 if(S.over)return;
 if(S.stage==='分組賽'&&S.players.filter(P=>P.win).length===2){const q=[0,1,2,3].filter(i=>S.players[i].win);S.stage='冠軍賽';S.pairs=[q];S.extra=[0]} // 血不補，帶著分組賽剩的打
 begin(S)}
const clone=S=>JSON.parse(JSON.stringify(S));
const step=(S,p,a)=>{const o=clone(S);const r=apply(o,p,a);return{S:o,...r}};
// 每個人的指揮官、手上每種拿走幾隻（took，一星算 1、二星 2、三星 4）大家都看得到。
// 座位 p 看得到的東西：畫面和電腦都只用這一份。對手陣形＝上回合開打時的樣子（第 1 回合是空的）
function view(S,p){const P=S.players[p],opp=foeOf(S,p);
 return{...多看(S,p),套:D.套,seat:p,round:S.round,stage:S.stage,slots:slots(S,p),cost:CFG.cost,reroll:CFG.reroll,bench:CFG.bench,pool:{...S.pool},me:{cap:P.cap,offer:P.offer.slice(),hp:P.hp,gold:P.gold,shop:P.shop.slice(),units:P.units.map(u=>({...u})),out:P.out,ready:P.ready,rolled:P.rolled,inc:{...P.inc},start:{...P.start},str:P.str,free:P.wind+P.free,wind:P.wind,x:{...P.x},chest:{n:P.chest.length,o:P.chest[0]?P.chest[0].o.slice():[],ok:P.chest[0]?P.chest[0].o.map(k=>usable(S,P,k)):[],why:P.chest[0]?P.chest[0].why:''},sk:{...P.sk,off:!!P.off,why:P.cap?skWhy(S,p):'先選一位指揮官'}},opp,
  oppShop:!skOn(P,'偷牌')?null:S.玩==='討伐'?S.players[(p+1)%4].shop.slice():opp>=0?S.players[opp].shop.slice():null, // 只有會偷牌的看得到
 
  players:S.players.map((x,i)=>({name:S.玩==='殘局'||S.玩==='遠征'?['你','對手'][i]:NAMES[i],cap:x.cap,took:x.units.reduce((o,u)=>(o[u.line]=(o[u.line]||0)+copies(u.star),o),{}),hp:x.hp,out:x.out,win:x.win,rank:x.rank,shown:x.shown.map(u=>({...u}))}))}}
// 每種加起來：池子＋商店＋手上
function count(S){const n={...S.pool};for(const P of S.players){for(const k of P.shop)if(k)n[k]++;for(const u of P.units)n[u.line]+=copies(u.star)}return n}
const hash=x=>{const s=typeof x==='string'?x:JSON.stringify(x);let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16).padStart(8,'0')};
// 重播：檔＝{v:39,套,seed,log:[[座位,動作],…]}，log 含電腦的動作
function replay(f,on){const S=create(f.seed,{圖:f.圖,玩:f.玩,題:f.題});for(const[p,a]of f.log){const r=apply(S,p,a);if(!r.ok)throw Error('重播對不上：'+r.why);if(on)on(S,p,a,r)}return S}
return{看,大說,氣說,落點,見格,鎖加,套:D.套,D,Z,ALL,名單,線,天在,風在,場面,play,獸力,滿血,牆格,cube,between,題庫:題庫.filter(q=>q.套===D.套),佈敵,效,將招,特,門檻,lv,ATK,atkSay,tune,SKILL,CHEST,CK,KS,kinds,blend,interest,bombDmg,decoyHp,官,屬,將名,旗下,BOMB0,skWhy,TR,TV,CAPV,TRAIT,PUP,HEAL,JOB,KIND,says,capSay,tiers,tv,CFG,LINES,HPM,ATM,KEYS,NAMES,W,H,BENCH,DIST,NB,toBoard,stat,copies,mix,next,rint,fight,report,REPORT,offer,create,apply,step,clone,peak,view,count,slots,field,hash,replay};
}
const SET={};for(const k in PACKS)SET[k]=make(PACKS[k]());
const of=k=>{const C=SET[k||'動物'];if(!C)throw Error('沒有這一套：'+k);return C};
// 看 S.套（重播看檔裡的 套）選規則；其他欄位＝動物那一套
const CORE={...SET.動物,PACKS,make,of,create:(seed,k,opt)=>of(k).create(seed,opt),replay:(f,on)=>of(f.套).replay(f,on)};
for(const f of['apply','step','view','count','slots','skWhy'])CORE[f]=(S,...a)=>of(S.套)[f](S,...a);
if(typeof module!=='undefined'&&module.exports)module.exports=CORE;else g.CORE=CORE;
})(typeof globalThis!=='undefined'?globalThis:this);
