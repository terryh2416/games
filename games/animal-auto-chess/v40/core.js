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
function make(D){
const{CFG,JOB,KIND,ATK,LT,TR,TV,CAPV,HEAL,PUP,TRAIT,SKILL,HPM,ATM,KS,效,將招,門檻,詞:Z}=D;
// 指揮官代號 → 所屬陣營、名字。資料包沒寫「官」的（動物）一個陣營一位，代號就是陣營
const 官=D.官||Object.fromEntries(Object.keys(將招).map(t=>[t,{屬:t,名:TRAIT[t].將}])),屬=c=>官[c]?官[c].屬:c,將名=c=>官[c]?官[c].名:'',旗下=t=>Object.keys(將招).filter(c=>屬(c)===t);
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
const KEYS=Object.keys(LINES),W=5,H=8,N=40,BENCH=20;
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
function fight(A,B,seed,ca,cb,xa,xb){
 // 封將：指定的那位這場高一星；沒指定＝升一星後「血×攻」多最多的
 const 升的=[null,null],升=(L,c,x,s)=>{if(!x||將招[c]!=='封將')return L;const z=(u,n)=>{const q=stat(u.line,n);return q.hp*q.atk},E=L.filter(u=>u.star<CFG.sk.lift),b=E.find(u=>u.id===x.mark)||E.sort((p,q)=>z(q,q.star+1)-z(q,q.star)-z(p,p.star+1)+z(p,p.star))[0];if(!b)return L;升的[s]=b.id;return L.map(u=>u===b?{...u,star:u.star+1}:u)};A=升(A,ca,xa,0);B=升(B,cb,xb,1);const 結=[null,null];
 const C=CFG,AK=C.atk,o={rng:mix(seed,77)|0},ev=[],occ=new Array(N).fill(-1),U=[];
 // k＝用哪一種打法（CFG.plain＝true 時全部關掉，只給特性檢查用）；n 出手幾次、hits 小貓打中幾下、stun 定身到什麼時候、last 麻雀上一個目標、wt/wrap 小蛇纏誰纏幾下、back 小貓要撲回去、rush 開場衝刺中、ram 小豬那一撞還沒用
 const add=(L,s)=>L.slice().sort((a,b)=>a.cell-b.cell).forEach(x=>{const z=stat(x.line,x.star),k=C.plain?'':AK[x.line].法;U.push({i:U.length,id:x.id,s,line:x.line,k,A:AK[x.line],star:x.star,L:LINES[x.line],b:x.b,ks:kinds(x),R:LINES[x.line].range+(x.b&&x.b.rg||0),cd:Math.max(4,Math.round(LINES[x.line].cd*100/(100+(x.b&&x.b.sp||0)))),rv:!!(x.b&&x.b.rv),pos:toBoard(s,x.cell),hp:z.hp,max:z.hp,atk:Math.floor(z.atk*(100+(x.b&&x.b.at||0)+(C.試攻&&C.試攻[s?cb:ca]||0))/100),at:0,busy:0,tar:-1,dead:false,n:0,hits:0,stun:0,last:-1,wt:-1,wrap:0,back:false,rush:k==='衝撞'||k==='滑冰',ram:k==='衝撞',sh:0,ban:0,chg:false,roar:false,rise:k==='站起'?AK[x.line].pct:0})});
 add(A,0);add(B,1);
 const TT=[tiers(A),tiers(B)],CP=[ca,cb],SP=[將招[ca],將招[cb]],YM=特.幼獸;let t=0;
 // 第二段的特效、聲音靠這兩種：cast＝角色自己的打法，tag＝標籤加成。i 誰、j 對誰（-1＝沒有）、c 哪一格
 const cast=(u,j,c)=>{if(D.事件)ev.push({t,k:'cast',i:u.i,j,m:u.line,c:c===undefined?j>=0?U[j].pos:u.pos:c})},tag=(效名,i,j,m,c)=>{if(D.事件)ev.push({t,k:'tag',tag:特[效名],i,j,m,c:c===undefined?U[j>=0?j:i].pos:c})};
 // 哺乳類：開打時在最強的哺乳類旁邊生幼獸（找最近的空格，只在自己半邊）
 const pups=[0,0];for(const s of [0,1]){const k=YM?tv(TT[s],YM,CP[s]):0;if(!k)continue;const M=U.filter(u=>u.s===s&&u.ks.includes(YM)).sort((x,y)=>y.star-x.star||y.max*y.atk-x.max*x.atk||x.i-y.i)[0];
  for(let q=0;q<k;q++){let b=-1,bd=99;for(let c=s?0:20;c<(s?20:40);c++)if(!U.some(u=>u.pos===c)&&DIST[c][M.pos]<bd){bd=DIST[c][M.pos];b=c}
   if(b<0)break;const h=Math.max(1,Math.floor(M.max*PUP/100));U.push({...M,i:U.length,id:-1-q,pup:true,rv:false,b:undefined,ks:[YM],R:M.L.range,cd:M.L.cd,pos:b,hp:h,max:h,atk:Math.max(1,Math.floor(M.atk*PUP/100))});pups[s]++}}
 // 分身：旁邊最近的空格（只在自己半邊）多一個，血和攻擊是本人的幾％，沒有打法，不算剩下的人數
 const 留=[xa,xb].map((x,s)=>x&&SP[s]==='替身'&&x.to>=0?toBoard(s,x.to):-1); // 阿斗指定的那格先留著，分身不去占
 for(const M of U.filter(u=>u.k==='分身')){let b=-1,bd=99;for(let c=M.s?0:20;c<(M.s?20:40);c++)if(c!==留[M.s]&&!U.some(u=>u.pos===c)&&DIST[c][M.pos]<bd){bd=DIST[c][M.pos];b=c}
  if(b<0)continue;const h=Math.max(1,Math.floor(M.max*M.A.pct/100));U.push({...M,i:U.length,id:-9-M.id,pup:true,clone:true,k:'',rv:false,pos:b,hp:h,max:h,atk:Math.max(1,Math.floor(M.atk*M.A.pct/100))});pups[M.s]++;cast(M,-1,b)}
for(const u of U){u.T={};for(const k of KS)u.T[效[k]]=u.ks.includes(k)?tv(TT[u.s],k,CP[u.s]):0;u.J=tv(TT[u.s],u.L.職,CP[u.s]);u.stk=0;u.E=u.J>0?效[u.L.職]:'';u.amb=u.E==='偷襲';if(u.E==='衝鋒')u.rush=u.chg=true;if(u.T.護盾){u.sh=Math.floor(u.max*u.T.護盾/100);tag('護盾',u.i,-1,u.sh)}}
 // 替身（阿斗）：不出手、不算人數；沒指定、那格有人＝自己最前排中間附近
 [xa,xb].forEach((x,s)=>{if(!x)return;if(SP[s]==='替身'){const M=U.find(u=>u.s===s&&!u.pup);if(!M)return;let b=留[s],bd=99;if(b<0||U.some(u=>u.pos===b)){b=-1;for(let c=s?0:20;c<(s?20:40);c++)if(!U.some(u=>u.pos===c)){const d=DIST[c][toBoard(s,2)];if(d<bd){bd=d;b=c}}}if(b<0)return;const h=x.斗;U.push({...M,i:U.length,id:-99,pup:true,斗:true,k:'',rv:false,b:undefined,L:{...M.L,fly:0,shot:0},rise:0,E:'',J:0,T:{},sh:0,amb:false,chg:false,rush:false,pos:b,hp:h,max:h,atk:0,busy:1e9})}
  const E=U.filter(u=>u.s!==s&&!u.pup),指=E.find(u=>u.id===x.mark);
  // 離間：沒指定＝血×攻最大的。鐵索：沒指定＝血最多的，再加離那位最近的
  if(SP[s]==='困住'){const v=指||E.sort((a,b)=>b.max*b.atk-a.max*a.atk||a.i-b.i)[0];if(v&&C.sk.trap){v.stun=v.困=C.sk.trap;ev.push({t:0,k:'stun',i:v.i,by:-1,d:C.sk.trap,why:'離間'})}}
  if(SP[s]==='鐵索'){const v=指||E.sort((a,b)=>b.max-a.max||a.i-b.i)[0];if(v){結[1-s]=[v,...E.filter(u=>u!==v).sort((a,b)=>DIST[a.pos][v.pos]-DIST[b.pos][v.pos]||a.i-b.i).slice(0,C.sk.linkN-1)].map(u=>u.i);ev.push({t:0,k:'chain',s,i:v.i,L:結[1-s].slice()})}}});
 const init=U.map(u=>({i:u.i,id:u.id,s:u.s,line:u.line,star:u.star,pos:u.pos,max:u.max,pup:!!u.pup,b:u.b,clone:u.clone,sh:u.sh||undefined,斗:u.斗,升:!u.pup&&升的[u.s]===u.id||undefined}));
 // 招式：下毒開打先扣血、懸賞先記下是誰。指定的那隻沒上場就換成最強的
 const X=[xa,xb],goal=[-1,-1],paid=[0,0],bombs=[];for(const s of[0,1]){const x=X[s];if(!x)continue;if(SP[s]==='下毒'||SP[s]==='懸賞'){const E=U.filter(u=>u.s!==s&&!u.pup),v=E.find(u=>u.id===x.mark)||E.sort((a,b)=>b.star-a.star||b.max*b.atk-a.max*a.atk||a.i-b.i)[0];if(!v)continue;goal[s]=v.i;if(SP[s]==='下毒'){const m=Math.min(v.hp-1,Math.floor(v.hp*C.sk.poison/100));v.hp-=m;ev.push({t:0,k:'curse',s,i:v.i,m,hp:v.hp})}else ev.push({t:0,k:'want',s,i:v.i})}
  if(SP[s]==='炸彈'){bombs.push({s,c:toBoard(s,x.bomb),m:x.m,to:-1,at:0});ev.push({t:0,k:'mine',s,c:toBoard(s,x.bomb)})}}
 for(const u of U)occ[u.pos]=u.i;
 const persp=(s,c)=>s?39-c:c,row=(s,c)=>s?7-(c/5|0):(c/5|0); // row 越大越靠自己半邊的後面
 let dm=[];const chase=[],hop=[];
 // 縮殼中：不受傷、不出手
 const shell=(u,t)=>u.k==='縮殼'&&t%u.A.every>=u.A.every-u.A.dur;
 // 扣血：先扣護盾，破了記一筆。回護盾擋掉多少（沒有護盾＝undefined）
 const lose=(v,m)=>{let a;if(v.sh>0&&m>0){a=Math.min(v.sh,m);v.sh-=a;m-=a;if(!v.sh)ev.push({t,k:'break',i:v.i,c:v.pos})}v.hp-=m;return a};
 const put=(v,to)=>{occ[v.pos]=-1;occ[to]=v.i;v.pos=to};
 // 離 to 最近的空格（一樣近：離 far 近的、再來是自己看過去號碼小的）；ok＝還要符合的條件。沒有回 -1
 const free=(to,far,s,ok)=>{let b=-1,bd=99,bf=99,bp=99;for(let c=0;c<N;c++)if(occ[c]<0&&(!ok||ok(c))){const d=DIST[to][c],f=far<0?0:DIST[far][c],q=persp(s,c);if(d<bd||d===bd&&(f<bf||f===bf&&q<bp)){bd=d;bf=f;bp=q;b=c}}return b};
 const nearE=u=>{let b=null,bd=99,bp=99;for(const v of U)if(!v.dead&&v.s!==u.s){const d=DIST[u.pos][v.pos],q=persp(u.s,v.pos);if(d<bd||d===bd&&q<bp){bd=d;bp=q;b=v}}return b};
 // 位移：把 v 從 by 那邊往外推 k 格（到邊就停）；目的格被占改最近的空格，沒有空格就不動。被位移的重選目標
 const shove=(v,by,k,why)=>{let c=v.pos;for(let n=0;n<k;n++){let b=-1,bd=DIST[by.pos][c],bp=99;for(const x of NB[0][c]){const d=DIST[by.pos][x],q=persp(by.s,x);if(d>bd||b>=0&&d===bd&&q<bp){bd=d;bp=q;b=x}}if(b<0)break;c=b}
  if(c===v.pos)return false;if(occ[c]>=0)c=free(c,-1,by.s);if(c<0)return false;ev.push({t,k:'shove',i:v.i,from:v.pos,to:c,d:C.shoveT,by:by.i,why});put(v,c);v.tar=-1;return true};
 // 青蛙：拉到自己面前最近的空格（要比原本近才拉）
 const pull=(v,by)=>{const c=free(by.pos,v.pos,by.s);if(c<0||DIST[by.pos][c]>=DIST[by.pos][v.pos])return false;ev.push({t,k:'shove',i:v.i,from:v.pos,to:c,d:C.shoveT,by:by.i,why:'pull'});put(v,c);v.tar=-1;return true};
 // 飛魚：從 a 飛到 b，路上的敵人都受傷
 const pierce=(u,a,b)=>{let m=Math.floor(u.atk*u.A.pct/100),j=-1;if(t>=C.rageTick)m*=C.rageMul;for(const c of between(a,b)){const w=occ[c]>=0?U[occ[c]]:null;if(w&&w.s!==u.s&&!w.dead){dm.push({i:u.i,j:w.i,m,sub:true,pierce:true});if(j<0)j=w.i}}if(j>=0)ev.push({t,k:'atk',i:u.i,j,at:t,rel:t,sp:'pierce'})};
 // 撲到 e 旁邊最近的空格（已經在旁邊、或沒有空格就不撲）
 const leap=(u,e,d,why)=>{if(DIST[u.pos][e.pos]<=1)return false;const c=free(u.pos,-1,u.s,c=>DIST[c][e.pos]===1);if(c<0)return false;const from=u.pos;ev.push({t,k:'leap',i:u.i,from,to:c,d,why,j:e.i});put(u,c);u.busy=t+d;u.tar=e.i;if(why==='dash')pierce(u,from,c);return true};
 // 飛行：先全部離地，再各自落到敵人後排（同一欄優先，滿了往前一排）
 const fl=U.filter(u=>u.L.fly&&!u.困);for(const u of fl)occ[u.pos]=-1;
 for(const u of fl){const col=persp(u.s,u.pos)%5;let best=-1;
  for(let r=0;r<8&&best<0;r++){let bd=99;for(let c=0;c<5;c++){const real=persp(u.s,r*5+c),d=Math.abs(c-col)*2+(c>col?1:0);if(occ[real]<0&&d<bd){bd=d;best=real}}}
  ev.push({t:0,k:'fly',i:u.i,from:u.pos,to:best,d:u.L.fly});if(u.k==='穿刺')pierce(u,u.pos,best);u.pos=best;occ[best]=u.i;u.busy=u.L.fly}
 const pend=[],poi=[],alive=[A.length+pups[0],B.length+pups[1]];
 const inR=(u,c,R)=>{let b=-1,bd=99,bp=99;for(const v of U)if(!v.dead&&v.s!==u.s){const d=DIST[c][v.pos];if(d<=R){const q=persp(u.s,v.pos);if(d<bd||d===bd&&q<bp){bd=d;bp=q;b=v.i}}}return b};
 // 找最近的敵人：從自己出發走空格，第一個「打得到人」的格子；回要走的第一步
 const path=(u,R)=>{const prev=new Array(N).fill(-2),q=[u.pos];prev[u.pos]=-1;for(let h=0;h<q.length;h++){const c=q[h];if(c!==u.pos&&inR(u,c,R)>=0){let x=c;while(prev[x]!==u.pos)x=prev[x];return x}for(const n of NB[u.s][c])if(prev[n]===-2&&occ[n]<0){prev[n]=c;q.push(n)}}return -1};
 while(t<C.maxTick&&alive[0]&&alive[1]){
  if(t===C.rageTick)ev.push({t,k:'rage'});
  for(const u of U)if(!u.dead&&u.k==='縮殼'&&t%u.A.every===u.A.every-u.A.dur){ev.push({t,k:'shell',i:u.i,d:u.A.dur});cast(u,-1)}
  const first=next(o)&1,ord=[],a=U.filter(u=>!u.dead&&u.s===first),b=U.filter(u=>!u.dead&&u.s!==first);for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])ord.push(a[i]);if(b[i])ord.push(b[i])}
  for(const u of ord){if(u.busy>t||u.stun>t||shell(u,t))continue;
   // 小貓：跳開之後撲回最近的敵人
   // 大吼：第一次有敵人站到身邊，把身邊的全部震退
   if(u.k==='吼'&&!u.roar){const E=U.filter(w=>!w.dead&&w.s!==u.s&&DIST[u.pos][w.pos]===1);if(E.length){u.roar=true;u.rush=false;cast(u,E[0].i,u.pos);for(const w of E)shove(w,u,u.A.push,'roar');u.busy=t+u.A.wait;continue}}
   if(u.back){u.back=false;const e=nearE(u);if(e&&leap(u,e,u.A.leap,'pounce'))continue}
   let R=u.R,v=-1;
   // 蜜蜂：射程內血最少的。麻雀：輪到出手時換另一隻（射程內沒有就撲過去；只剩一隻就打同一隻）
   // 打得到阿斗的先打阿斗
   if(SP[1-u.s]==='替身'){const w=U.find(w=>w.斗&&!w.dead&&w.s!==u.s&&DIST[u.pos][w.pos]<=R);if(w)v=w.i}
   if(v>=0);else if(u.k==='落雷'){let bh=-1,bd=99;for(const w of U)if(!w.dead&&w.s!==u.s){const d=DIST[u.pos][w.pos];if(d<=R&&(w.hp>bh||w.hp===bh&&d<bd)){bh=w.hp;bd=d;v=w.i}}}
   else if(u.k==='狙擊'){let bh=1e9,bd=99;for(const w of U)if(!w.dead&&w.s!==u.s){const d=DIST[u.pos][w.pos];if(d<=R&&(w.hp<bh||w.hp===bh&&d<bd)){bh=w.hp;bd=d;v=w.i}}}
   else if(u.k==='換人'&&u.last>=0&&u.at<=t){const E=U.filter(w=>!w.dead&&w.s!==u.s&&w.i!==u.last).sort((x,y)=>DIST[u.pos][x.pos]-DIST[u.pos][y.pos]||x.i-y.i),e=E.find(w=>DIST[u.pos][w.pos]<=R);if(e)v=e.i;else if(E.some(w=>leap(u,w,u.A.leap,'dive')))continue}
   if(v<0)v=u.tar>=0&&!U[u.tar].dead&&DIST[u.pos][U[u.tar].pos]<=R?u.tar:inR(u,u.pos,R);
   if(v<0){
    // 飛魚：打不到人就直線飛過去，路上的都受傷
    if(u.k==='穿刺'){const e=nearE(u);if(e&&leap(u,e,u.A.leap,'dash'))continue}
    let st=path(u,R);
    // 能打的位子全被站滿：隔著同伴跳過去打（多 1 格），不站著發呆
    while(st<0&&R<9){R++;v=inR(u,u.pos,R);if(v>=0)break;st=path(u,R)}
    if(v<0){if(st<0)continue;const d=u.rush?u.A.rush||C.rush:u.L.step;ev.push({t,k:'move',i:u.i,from:u.pos,to:st,d,rush:u.rush});occ[u.pos]=-1;occ[st]=u.i;u.pos=st;u.busy=t+d;u.tar=-1;continue}}
   // 小豬、小企鵝：碰到第一個敵人，開場的衝刺就結束；小企鵝把身邊的敵人撞停
   if(u.rush){u.rush=false;if(u.k==='滑冰')for(const w of U)if(!w.dead&&w.s!==u.s&&DIST[u.pos][w.pos]===1){w.stun=Math.max(w.stun,t+u.A.stun);ev.push({t,k:'stun',i:w.i,by:u.i,d:u.A.stun,why:'slide'})}}
   if(u.at>t)continue;
   u.tar=v;u.n++;let sp;
   // 穿陣：第 1 下和之後每第 N 下，直線穿過眼前的敵人，停在後面的空格，路上的都受傷。後面沒有空格就照常打
   if(u.k==='穿陣'&&(u.n-1)%u.A.every===0){let b=-1,bn=0,bd=0,bl=null;for(let c=0;c<N;c++)if(occ[c]<0){const d=DIST[u.pos][c];if(d<2||d>u.A.len)continue;const P=between(u.pos,c);if(!P.includes(U[v].pos))continue;const H=P.filter(x=>occ[x]>=0&&U[occ[x]].s!==u.s).map(x=>occ[x]);if(H.length>bn||H.length===bn&&d>bd){bn=H.length;bd=d;b=c;bl=H}}
    if(b>=0){ev.push({t,k:'leap',i:u.i,from:u.pos,to:b,d:u.A.leap,why:'through',j:v});cast(u,v,b);for(const j of bl){pend.push({t,rel:t,i:u.i,j,shot:false,sp:'through',n:u.n});ev.push({t,k:'atk',i:u.i,j,at:t,rel:t,sp:'through'})}put(u,b);u.tar=-1;u.at=t+u.cd;u.busy=t+u.A.leap;continue}}
   // 青蛙：每第 N 下改吐舌頭，拉最遠的那隻
   if(u.k==='吐舌'&&u.n%u.A.every===0){let b=null,bd=-1;for(const w of U)if(!w.dead&&w.s!==u.s){const d=DIST[u.pos][w.pos];if(d>bd){bd=d;b=w}}v=b.i;sp='pull'}
   const fire=(j,dl,sp)=>{const d=DIST[u.pos][U[j].pos],rel=t+C.windup+dl,hit=rel+(u.L.shot?u.L.shot*d:0);pend.push({t:hit,rel,i:u.i,j,shot:!!u.L.shot,sp,n:u.n});ev.push({t,k:'atk',i:u.i,j,at:hit,rel,sp})};
   fire(v,0,sp);let more=0;
   if(u.k==='連啄')for(let q=1;q<u.A.n;q++){fire(v,q*u.A.gap,'peck');more=q*u.A.gap}
   if(u.k==='散射')for(const w of U.filter(w=>!w.dead&&w.s!==u.s&&w.i!==v&&DIST[u.pos][w.pos]<=R).sort((x,y)=>DIST[u.pos][x.pos]-DIST[u.pos][y.pos]||x.i-y.i).slice(0,u.A.n-1))fire(w.i,0,'ink');
   if('橫掃連珠狙擊落雷散射換人'.includes(u.k)&&u.k&&(u.k!=='換人'||u.last>=0&&u.last!==v))cast(u,v,u.k==='橫掃'?u.pos:undefined);
   // 群雄：有機率馬上再打同一個人一次
   if(u.T.再打&&rint(o,100)<u.T.再打){more+=C.again;fire(v,more,'again');tag('再打',u.i,v)}
   let cd=u.cd;
   // 小蛇：同一隻越打越快，換目標歸零
   if(u.k==='纏繞'){if(u.wt===v)u.wrap++;else{u.wt=v;u.wrap=0}const f=Math.min(u.A.max,u.A.per*u.wrap);cd=Math.max(4,Math.round(cd*(100-f)/100));if(f){ev[ev.length-1].fast=f;cast(u,v)}}
   if(u.k==='換人')u.last=v;
   u.at=t+cd;u.busy=t+C.windup+1+more}
  // 同一格時間打中的一起算，先後順序不影響
  for(let n=0;n<pend.length;n++){const p=pend[n];if(p.t!==t)continue;pend.splice(n--,1);const u=U[p.i],v=U[p.j],K=u.A,fx={};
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
   if(u.k==='同伴'&&!u.dead){let c=0;for(const w of U)if(!w.dead&&w.s===u.s&&w!==u&&DIST[w.pos][u.pos]===1)c++;up=K.per*c;if(up)cast(u,v.i,u.pos)}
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
   let ex=null;if(u.E==='分射'&&p.sp!=='ink'){let bd=99;for(const w of U)if(!w.dead&&w!==v&&w.s===v.s&&DIST[w.pos][v.pos]<bd&&DIST[w.pos][v.pos]<=3){bd=DIST[w.pos][v.pos];ex=w}}
   dm.push({i:u.i,j:v.i,m,stk,amb,fx,up,ink:p.sp==='ink',sp:p.sp==='again'||p.sp==='through'?p.sp:undefined,chg:chg||undefined});if(ex)dm.push({i:u.i,j:ex.i,m:Math.floor(m*u.J/100),sub:true});
   // 壁虎：身邊一整圈都打到
   if(u.k==='火球'){cast(u,v.i);for(const w of U)if(!w.dead&&w.s===v.s&&w!==v&&DIST[w.pos][v.pos]===1)dm.push({i:u.i,j:w.i,m:Math.floor(m*K.pct/100),sub:true,sp:'splash'})}
   // 閃電連跳：從打中的人跳到 far 格內最近、還沒跳過的人，每跳一次傷害剩 pct％
   if(u.k==='連跳'){cast(u,v.i);const got=[v];let q=v,z=m;while(got.length<K.n){let b=null,bd=99;for(const w of U)if(!w.dead&&w.s===v.s&&!got.includes(w)&&DIST[w.pos][q.pos]<=K.far&&DIST[w.pos][q.pos]<bd){bd=DIST[w.pos][q.pos];b=w}if(!b)break;z=Math.floor(z*K.pct/100);dm.push({i:u.i,j:b.i,m:z,sub:true,sp:'chain',from:q.i});got.push(b);q=b}}
   if(u.k==='橫掃')for(const w of U)if(!w.dead&&w.s!==u.s&&w!==v&&DIST[w.pos][u.pos]===1)dm.push({i:u.i,j:w.i,m,stk,sweep:true})}
  for(let n=0;n<poi.length;n++){const p=poi[n];if((t-p.t0)%10||t===p.t0)continue;{const h=(t-p.t0)/10,m=Math.floor(p.m*h/6)-Math.floor(p.m*(h-1)/6);if(m>0&&!U[p.j].dead)dm.push({i:p.i,j:p.j,m,psn:true,burn:p.burn})};if(t-p.t0>=60)poi.splice(n--,1)}
  for(const d of dm){const v=U[d.j],a=U[d.i],was=v.hp>0,fx=d.fx||{};
   if(shell(v,t)){ev.push({t,k:'block',i:d.i,j:d.j,psn:!!d.psn});continue}
   // 鳥類閃躲：每一下各自用這場的種子亂數抽，機率就是畫面寫的那個數字
   if(!d.psn){if(v.T.閃躲&&rint(o,100)<v.T.閃躲){ev.push({t,k:'dodge',i:d.i,j:d.j});continue}if(v.E==='減傷'){d.hard=true;tag('減傷',v.i,d.i,v.J,v.pos);d.m=Math.max(1,Math.floor(d.m*(100-v.J)/100))}if(a.T.中毒){const pm=Math.max(1,Math.round(d.m*a.T.中毒/100));poi.push({i:a.i,j:v.i,m:pm,t0:t})}
    // 吳：燒 3 秒，火還會跳到旁邊 1 個人身上（少一點）
    if(a.T.火燒&&d.sp!=='charm'){const pm=Math.max(1,Math.round(d.m*a.T.火燒/100));poi.push({i:a.i,j:v.i,m:pm,t0:t,burn:1});tag('火燒',a.i,v.i,pm);const w=U.find(w=>!w.dead&&w.hp>0&&w.s===v.s&&w!==v&&DIST[w.pos][v.pos]===1);if(w){const q=Math.max(1,Math.floor(pm*C.burnNext/100));poi.push({i:a.i,j:w.i,m:q,t0:t,burn:2});tag('火燒',a.i,w.i,q)}}}
   // 螳螂處決：這一下打下去之前血低於門檻，直接打倒
   let exe=false;if(fx.exe&&v.hp>0&&v.hp*100<v.max*fx.exe){d.m=Math.max(d.m,v.hp+v.sh);exe=true;cast(a,v.i)}
   // 鐵索：鎖住的一位受傷，另外幾位各受 linkPct％，傳過去的不再傳
   if(!d.link&&was&&結[v.s]&&結[v.s].includes(v.i))for(const j of 結[v.s])if(j!==v.i&&!U[j].dead){const m=Math.floor(d.m*C.sk.linkPct/100);if(m)dm.push({i:d.i,j,m,sub:true,psn:true,link:true})}
   const ab=lose(v,d.m);ev.push({t,k:'hit',i:d.i,j:d.j,m:d.m,hp:Math.max(0,v.hp),die:was&&v.hp<=0,sub:!!d.sub,psn:!!d.psn,hard:!!d.hard,amb:!!d.amb,stk:d.stk||0,exe,crit:fx.why==='knock',up:d.up||0,ink:!!d.ink,pierce:!!d.pierce,sweep:!!d.sweep,sp:d.sp,chg:d.chg,burn:d.burn,from:d.from,sh:ab,link:d.link});
   if(was&&v.hp<=0&&a.k==='追咬'&&!d.psn&&d.sp!=='charm'&&d.sp!=='volley'&&!chase.includes(a))chase.push(a);
   if(v.hp>0){if(fx.stun){v.stun=Math.max(v.stun,t+fx.stun);ev.push({t,k:'stun',i:v.i,by:a.i,d:fx.stun,why:fx.sw||'pinch'})}if(fx.push)shove(v,a,fx.push,fx.why);if(fx.pull)pull(v,a);
    // 迷住：馬上轉身打射程內最近的自己人 1 下；旁邊沒有自己人就沒事
    if(fx.charm&&!v.斗&&!(v.困>t)){let b=null,bd=99;for(const w of U)if(!w.dead&&w.hp>0&&w.s===v.s&&w!==v&&DIST[w.pos][v.pos]<=v.R&&DIST[w.pos][v.pos]<bd){bd=DIST[w.pos][v.pos];b=w}if(b){cast(a,v.i);const rel=t+C.windup,at=rel+(v.L.shot?v.L.shot*bd:0);pend.push({t:at,rel,i:v.i,j:b.i,shot:!!v.L.shot,sp:'charm',n:0});ev.push({t,k:'atk',i:v.i,j:b.i,at,rel,sp:'charm'});v.busy=Math.max(v.busy,rel+1);v.at=Math.max(v.at,t+v.cd)}}}}
  dm=[];
  // 炸彈：敵人在旁邊 1 格就炸；等太久就滾向最近的敵人，滾到了在牠腳下炸（牠先倒了就換最近的一隻）。閃不掉，坦克照樣少受傷；縮殼中的炸不到
  for(let n=0;n<bombs.length;n++){const b=bombs[n],E=()=>U.filter(u=>!u.dead&&u.s!==b.s&&u.hp>0),near=()=>E().sort((x,y)=>DIST[b.c][x.pos]-DIST[b.c][y.pos]||x.i-y.i)[0];let go=false;
   if(b.to<0){if(E().some(u=>!(u.L.fly&&t<u.L.fly)&&DIST[b.c][u.pos]<=1))go=true;else if(t>=C.sk.bombWait){const v=near();if(!v)continue;const d=Math.max(4,DIST[b.c][v.pos]*C.sk.bombRoll);b.to=v.i;b.at=t+d;ev.push({t,k:'roll',s:b.s,from:b.c,j:v.i,to:v.pos,d})}}
   else if(t>=b.at){let v=U[b.to];if(v.dead||v.hp<=0)v=near();if(!v)continue;b.c=v.pos;go=true}
   if(!go)continue;bombs.splice(n--,1);ev.push({t,k:'bomb',s:b.s,c:b.c,m:b.m});for(const w of E())if(DIST[w.pos][b.c]<=1){if(shell(w,t)){ev.push({t,k:'block',i:-1,j:w.i,bomb:true});continue}const hard=w.E==='減傷',bm=Math.max(b.m,Math.floor(w.max*(C.sk.bombPct||0)/100)),m=hard?Math.max(1,Math.floor(bm*(100-w.J)/100)):bm;const ab=lose(w,m);ev.push({t,k:'hit',i:-1,j:w.i,m,hp:Math.max(0,w.hp),die:w.hp<=0,sub:false,psn:false,boom:true,bomb:true,hard,amb:false,stk:0,sh:ab})}}
  // 倒下的一批一批算：同一批一起倒，昆蟲再一起炸，炸倒的是下一批（連鎖）。爆炸不是攻擊：閃不掉、不加倍，坦克照樣少受傷
  for(;;){const gone=U.filter(v=>!v.dead&&v.hp<=0);if(!gone.length)break;
   for(const v of gone){v.dead=true;occ[v.pos]=-1;if(!v.斗)alive[v.s]--;
    // 還沒出手的動作取消；已經丟出去的東西照樣飛到
    for(let n=pend.length-1;n>=0;n--)if(pend[n].i===v.i&&(!pend[n].shot||pend[n].rel>t)){ev.push({t,k:'cancel',i:v.i,at:pend[n].t});pend.splice(n,1)}}
   for(const v of gone)for(const s of[0,1])if(SP[s]==='懸賞'&&goal[s]===v.i&&!paid[s]){paid[s]=1;ev.push({t,k:'paid',s,i:v.i,m:C.sk.bounty})}
   for(const v of gone)if(v.T.爆炸&&!v.pup&&!v.bang){v.bang=true;const full=Math.floor(v.max*v.T.爆炸/100);ev.push({t,k:'boom',i:v.i,m:full});
    for(const w of U)if(!w.dead&&w.s!==v.s&&DIST[w.pos][v.pos]===1){if(shell(w,t)){ev.push({t,k:'block',i:v.i,j:w.i,boom:true});continue}const hard=w.E==='減傷',m=hard?Math.max(1,Math.floor(full*(100-w.J)/100)):full,was=w.hp>0,ab=lose(w,m);ev.push({t,k:'hit',i:v.i,j:w.i,m,hp:Math.max(0,w.hp),die:was&&w.hp<=0,sub:false,psn:false,boom:true,hard,amb:false,stk:0,sh:ab})}}
   // 會站起來的：這一批炸完，原地用一部分血站起來，毒也沒了
   for(const v of gone){const pct=v.rv?C.chest.revive:v.rise;if(!pct)continue;if(v.rv)v.rv=false;else{v.rise=0;cast(v,-1)}v.dead=false;v.hp=Math.max(1,Math.floor(v.max*pct/100));occ[v.pos]=v.i;alive[v.s]++;v.busy=t+10;v.tar=-1;for(let n=poi.length-1;n>=0;n--)if(poi[n].j===v.i)poi.splice(n,1);ev.push({t,k:'revive',i:v.i,hp:v.hp})}
   // 蜀：同伴真的倒下（分身不算），還站著的蜀將攻擊升高
   for(const v of gone)if(v.dead&&!v.pup)for(const u of U)if(!u.dead&&u.hp>0&&u.s===v.s&&u.T.戰旗&&u.ban<C.banner){u.ban++;tag('戰旗',u.i,v.i,u.T.戰旗*u.ban,u.pos)}}
  // 小狗：打倒一隻，馬上撲向最近的敵人，下一次出手不用等。小貓：打夠幾下，往自己半邊跳開，下一步再撲回去
  for(const u of chase)if(!u.dead){u.at=0;const e=nearE(u);if(e&&DIST[u.pos][e.pos]>u.R&&leap(u,e,u.A.leap,'chase'))cast(u,e.i)}
  for(const u of hop)if(!u.dead){let b=-1,bg=0,bd=0,bp=99;for(let c=0;c<N;c++)if(occ[c]<0){const d=DIST[u.pos][c],g=row(u.s,c)-row(u.s,u.pos),q=persp(u.s,c);if(d<1||d>u.A.jump||g<1)continue;if(g>bg||g===bg&&(d>bd||d===bd&&q<bp)){bg=g;bd=d;bp=q;b=c}}
   if(b>=0){ev.push({t,k:'leap',i:u.i,from:u.pos,to:b,d:u.A.leap,why:'hop',j:-1});cast(u,-1,b);put(u,b);u.busy=t+u.A.leap;u.tar=-1;u.back=true}}
  chase.length=0;hop.length=0;
  // 水族每 3 秒補血，不超過上限；滿血的不補
  if(t&&t%HEAL===0)for(const v of U)if(!v.dead&&v.T.補血&&v.hp<v.max){const m=Math.min(v.max-v.hp,Math.max(1,Math.floor(v.max*v.T.補血/100)));v.hp+=m;ev.push({t,k:'heal',i:v.i,m,hp:v.hp})}
  // 遠：每隔幾秒，每個遠兵各多射一箭，輪流落在不同敵人頭上，不管多遠
  if(t&&t%C.volley===0)for(const s of[0,1]){const E=U.filter(w=>!w.dead&&w.s!==s);let q=0;if(E.length)for(const u of U)if(!u.dead&&u.s===s&&u.E==='齊射'&&u.stun<=t){const w=E[q++%E.length];pend.push({t:t+C.volleyFly,rel:t,i:u.i,j:w.i,shot:true,sp:'volley',n:0});tag('齊射',u.i,w.i,u.J)}}
  t++}
 const win=alive[0]&&!alive[1]?0:alive[1]&&!alive[0]?1:-1,hpLeft=[0,0];for(const u of U)if(!u.dead&&!u.斗)hpLeft[u.s]+=u.hp;
 ev.push({t,k:'end',win});return{win,left:[0,1].map(s=>U.filter(u=>u.s===s&&!u.dead&&!u.pup).length),hpLeft,paid,goal,ticks:t,ev,u:init}}
// ===== 打完的統計和一句原因 =====（只讀紀錄，不影響對打）
// report(f,座位,[自己叫什麼,對面叫什麼])：f＝S.last.fights 的一場（沒有 ev 就用同一個種子重算）。回
//   {贏:1|0|-1, 秒, 單:[自己每位,對面每位], 隊傷:[自己,對面], 招式:[自己,對面], 高:[兩邊傷害最高的], 先:自己最先倒的|null, 候:[成立的原因], 因:選中的, 句}
//   每位＝{i,id,line,star,傷害,承受,倒:第幾秒|null, 被:{i,line,我:是不是自己人}|{招式:true}|null}。傷害照畫面跳的數字（含護盾擋掉的），歸給出手的人；小兵、分身併回本人；站起來過的看最後一次倒下
// 剋＝誰剋誰（同兵種 4 位對打勝率 59% 以上的組，三國：工具/剋制34.cjs，動物：同樣量法 工具/原因35.cjs --剋）。序＝成立好幾個時先說哪個：
// 照「把它拿掉，輸家勝率多幾％」由大到小（工具/原因35.cjs --排 --場 1200，種子 1000 起，數字寫在後面）
const REPORT={三國:{剋:[['騎','遠'],['騎','刺'],['刺','遠'],['遠','步'],['步','騎']],序:['高60%以上'/*79*/,'多人多'/*69*/,'營第3級'/*67*/,'多星多2以上'/*56*/,'高40%以上'/*49*/,'多星多1'/*43*/,'營第2級'/*33*/,'剋2'/*27*/,'剋3以上'/*25*/,'刺後排'/*22*/]},
 動物:{剋:[['戰','守'],['戰','刺'],['守','刺'],['射','守'],['射','戰'],['射','刺']],序:['高60%以上'/*71*/,'多人多'/*65*/,'營第3級'/*59*/,'多星多2以上'/*54*/,'高40%以上'/*48*/,'剋3以上'/*40*/,'多星多1'/*34*/,'剋2'/*33*/,'營第2級'/*25*/,'刺後排'/*14*/]}}[D.套];
function report(f,座位,叫=['你','對面']){const r=f.ev?f:fight(f.A,f.B,f.seed,f.ca,f.cb,f.xa,f.xb),me=f.b===座位?1:0,caps=[f.ca,f.cb],U=r.u,YM=特.幼獸;
 const 主=U.map(u=>{if(!u.pup||u.斗)return u.i;const m=U.filter(v=>!v.pup&&v.s===u.s&&(u.clone?v.id===-9-u.id:v.line===u.line&&v.star===u.star&&kinds(v).includes(YM))).sort((a,b)=>(b.b&&b.b.at||0)-(a.b&&a.b.at||0)||a.i-b.i)[0];return m?m.i:u.i});
 const R=U.map(u=>({i:u.i,id:u.id,s:u.s,line:u.line,star:u.star,pos:u.pos,傷害:0,承受:0,倒:null,被:null})),招=[0,0];
 for(const e of r.ev){
  if(e.k==='curse'){招[e.s]+=e.m;R[e.i].承受+=e.m}
  else if(e.k==='hit'){const v=R[主[e.j]];v.承受+=e.m;if(e.i<0||e.link)招[1-v.s]+=e.m;else R[主[e.i]].傷害+=e.m;
   if(e.die&&!U[e.j].pup){v.倒=Math.round(e.t/2)/10;v.t=e.t;v.被=e.i<0||e.link?{招式:true}:{i:主[e.i],line:U[e.i].line,我:U[e.i].s===v.s}}}
  else if(e.k==='revive'){const v=R[e.i];v.倒=null;v.被=null}}
 const 隊=[0,1].map(s=>R.filter(x=>x.s===s&&!U[x.i].pup)),和=[0,1].map(s=>隊[s].reduce((a,x)=>a+x.傷害,招[s])),大=s=>隊[s].slice().sort((a,b)=>b.傷害-a.傷害||a.i-b.i)[0]||null,先倒=s=>隊[s].filter(x=>x.倒!==null).sort((a,b)=>a.t-b.t||a.i-b.i)[0]||null;
 // 原因：從輸的那邊看，贏的那邊占了什麼便宜。門檻寫在每一行後面
 const 候=[],w=r.win,名=x=>LINES[x.line].名[x.star-1],稱=s=>s===me?叫[0]:叫[1],職=x=>LINES[x.line].職;
 if(w>=0){const l=1-w,W=隊[w],L=隊[l],甲=稱(w),乙=稱(l),星=A=>A.reduce((a,x)=>a+x.star,0);
  const 先=先倒(l),排=先?(l?19-先.pos:先.pos-20)/5|0:0;
  if(先&&先.被&&先.被.i>=0&&!先.被.我&&排>=2&&LINES[先.被.line].fly)候.push({種:'刺',級:'後排',秒:先.倒,誰:先.i,被:先.被.i,句:`${乙}的後排${名(先)}第 ${先.倒} 秒最先倒，是${甲}的刺客${名(R[先.被.i])}打的`}); // 最先倒的站在後兩排，而且是刺客打倒的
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
const offer=(seed,p)=>{const o={rng:mix(seed,p,55)|0},L=Object.keys(將招),r=[];if(L.length<=CFG.offer)return L;while(r.length<CFG.offer)r.push(L.splice(rint(o,L.length),1)[0]);return r};
function create(seed){const S={v:39,套:D.套,seed:seed>>>0,rng:mix(seed,1)|0,round:0,stage:'分組賽',pool:{},nid:1,players:[],pairs:[[0,1],[2,3]],extra:[0,0],last:null,over:false,champ:-1};
 for(const k of KEYS)S.pool[k]=CFG.pool;
 for(let p=0;p<4;p++)S.players.push({cap:'',offer:offer(S.seed,p),hp:CFG.hp,gold:0,shop:[],units:[],out:false,ready:false,rolled:0,rank:0,win:false,shown:[],str:0,next:{},inc:{},free:0,wind:0,sk:{used:false,mark:0,to:-1,i:-1},did:[],chest:[],nch:0,x:{slot:0,inc:0,shop:0}});
 begin(S);return S}
const slots=(S,p)=>Math.min(CFG.slotsMax,CFG.slots0+S.round-1)+(p>=0?S.players[p].x.slot:0);
const skOn=(P,t)=>將招[P.cap]===t&&!P.off; // off 只給量測用：招式關掉
// 拿到錢都走這裡，明細 inc 記這回合從哪裡來：固定、利息、輸贏、招式、寶箱、升星、賣
const earn=(P,從,n)=>{if(n>0){P.gold+=n;P.inc[從]=(P.inc[從]||0)+n}};
const interest=(gold,cap)=>Math.min(將招[cap]==='金庫'?CFG.sk.vault:CFG.perMax,Math.floor(gold/(將招[cap]==='金庫'?CFG.sk.gper:CFG.per)));
// 這個選項現在能不能用；不能用的不出
const usable=(S,P,c)=>{const n=S.pool;switch(c){case'slot':return !P.x.slot;case'shop':return !P.x.shop;case'hp':return P.hp<CFG.hp;case'pick':return KEYS.some(k=>n[k]>0);case'copy':return P.units.some(u=>u.star===1&&n[u.line]>0);case'range':case'speed':return P.units.length>0;case'revive':return P.units.some(u=>!(u.b&&u.b.rv));case'kind':return P.units.some(u=>kinds(u).length<5);default:return true}};
// 最前面那個寶箱才決定 3 個選項（看種子、座位、第幾個）；3 個後來都不能用了就重出，不會卡死
function lid(S){S.players.forEach((P,p)=>{const c=P.chest[0];if(!c||P.out||c.o&&c.o.some(k=>usable(S,P,k)))return;const o={rng:mix(S.seed,p,c.n,31+(c.o?c.re=(c.re||0)+1:0))|0},L=CK.filter(k=>usable(S,P,k));c.o=[];while(c.o.length<3&&L.length)c.o.push(L.splice(rint(o,L.length),1)[0]);if(P.fx&&usable(S,P,P.fx)){c.o=[P.fx];c.fx=1}})}
const addChest=(P,why)=>P.chest.push({n:P.nch++,why});
const field=P=>P.units.filter(u=>u.pos<BENCH);
// 抽 1 張給這一排：排裡已經有的種類不抽（同一排不重複）；池子只剩重複的就給空格 null
function draw(S,row){let n=0;for(const k of KEYS)if(!row.includes(k))n+=S.pool[k];if(!n)return null;let r=rint(S,n);for(const k of KEYS){if(row.includes(k))continue;r-=S.pool[k];if(r<0){S.pool[k]--;return k}}}
const back=(S,P)=>{P.shop.forEach(k=>{if(k)S.pool[k]++});P.shop=[]};
// 新回合：商店留著上回合的，只補空格
function begin(S){S.round++;
 const live=[];for(let i=0;i<4;i++){const p=(i+S.round-1)%4;if(!S.players[p].out)live.push(p)}
 for(const p of live){const P=S.players[p];P.ready=false;P.rolled=0;P.inc={};P.did=[];P.sk={used:false,mark:0,to:-1,i:-1};P.wind=skOn(P,'順風')?CFG.sk.roll:0;earn(P,'固定',CFG.income);for(const k in P.next)earn(P,k,P.next[k]);P.next={};earn(P,'寶箱',P.x.inc);P.start={...P.inc};if(CFG.chestRounds.includes(S.round))addChest(P,'第 '+S.round+' 回合')}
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
function skWhy(S,p){const P=S.players[p],t=P.cap;if(!t||!SKILL[t].主動)return '這一招會自己觸發，不用按';if(P.off)return '招式關著';if(P.sk.used)return '這回合用過了';if(將招[t]==='拚命')return P.hp<=CFG.sk.rageHp?'只剩 '+P.hp+' 滴血，不能用':'';const e=foeOf(S,p);if(e<0)return '這回合沒有對手';if(SKILL[t].主動==='標記'&&!S.players[e].shown.length)return '還沒看過對手，這回合自動挑'+(將招[t]==='鐵索'?'血最多':'最強')+'的';return ''}
function skill(S,p,a){const P=S.players[p],t=P.cap,w=skWhy(S,p),ev=[];if(w)return no(w);const e=foeOf(S,p),E=S.players[e];
 if(將招[t]==='拚命'){P.hp-=CFG.sk.rageHp;earn(P,'招式',CFG.sk.rageGold);ev.push({k:'skill',cap:t,gold:CFG.sk.rageGold})}
 else if(將招[t]==='炸彈'){if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH)return no('只能埋在自己這邊');P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else if(將招[t]==='偷牌'){const k=E.shop[a.i];if(!k)return no('對手沒有這張牌');if(P.units.some(u=>u.line===k))return no('已經有這一'+Z.隻);const pos=spot(P,k);if(pos<0)return no(FULL);E.shop[a.i]=null;E.shop[a.i]=draw(S,E.shop);P.sk.i=a.i;P.sk.line=k;ev.push({k:'skill',cap:t,line:k,i:a.i,from:e});gain(S,P,k,pos,ev,{k:'buy',steal:true,i:a.i})}
 else if(將招[t]==='封將'){const u=P.units.find(u=>u.id===a.id);if(!u)return no('點自己場上的一'+Z.隻);if(u.pos>=BENCH)return no('備戰區的不能封，要先上場');if(u.star>=CFG.sk.lift)return no(CFG.sk.lift+' 星已經最高，不能再封');P.sk.mark=u.id;P.sk.line=u.line;ev.push({k:'skill',cap:t,id:u.id,line:u.line})}
 else if(將招[t]==='替身'){if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH)return no('只能放在自己這邊');if(P.units.some(u=>u.pos===a.to))return no('那一格有人了，點空格');P.sk.to=a.to;ev.push({k:'skill',cap:t,to:a.to})}
 else{const u=E.shown.find(u=>u.id===a.id);if(!u)return no('對手上回合沒有這一'+Z.隻);P.sk.mark=u.id;P.sk.line=u.line;ev.push({k:'skill',cap:t,id:u.id,line:u.line})}
 P.sk.used=true;P.did.push({k:'skill',cap:t,line:P.sk.line});return{ok:true,ev}}
function chest(S,p,a){const P=S.players[p],c=P.chest[0],ev=[],G=CFG.chest;if(!c)return no('現在沒有寶箱');const o=c.o[a.i];if(!o)return no('沒有這個選項');if(!usable(S,P,o))return no('這個現在不能用，換一個');
 const need=CHEST[o].要,u=need&&need!=='池'?P.units.find(u=>u.id===a.id):null;if(need&&need!=='池'&&!u)return no('先選自己的一'+Z.隻+Z.動物);let line=u?u.line:null;const buff=x=>{u.b=blend(u.b,x)};
 if(o==='pick'||o==='copy'){if(o==='pick')line=a.line;else if(u.star!==1)return no('只能複製一星的');if(!(S.pool[line]>0))return no('池子裡沒有這一種了');const pos=spot(P,line);if(pos<0)return no(FULL);S.pool[line]--;P.chest.shift();ev.push({k:'chest',c:o,line});gain(S,P,line,pos,ev,{k:'gain'});if(o==='copy')earn(P,'寶箱',G.copyGold)}
 else{if(o==='revive'&&u.b&&u.b.rv)return no(Z.牠+'已經會站起來了');if(o==='kind'&&(!KS.includes(a.k)||kinds(u).includes(a.k)))return no('選一個'+Z.牠+'還沒有的'+Z.種類);P.chest.shift();ev.push({k:'chest',c:o,id:u?u.id:0,line,kind:a.k});
  if(o==='gold')earn(P,'寶箱',G.gold);if(o==='roll')P.free+=G.roll;if(o==='slot')P.x.slot+=G.slot;if(o==='inc')P.x.inc+=G.inc;if(o==='hp')P.hp=Math.min(CFG.hp,P.hp+G.hp);if(o==='shop'){P.x.shop+=G.shop;for(let i=0;i<G.shop;i++)P.shop.push(draw(S,P.shop))}
  if(o==='range')buff({rg:G.range,at:G.rangeAtk});if(o==='speed')buff({sp:G.speed});if(o==='revive')buff({rv:1});if(o==='kind')buff({k:[a.k]})}
 if(c.fx)P.fx='';P.did.push({k:'chest',c:o,line,kind:o==='kind'?a.k:undefined});return{ok:true,ev}}
function apply(S,p,a){const r=doIt(S,p,a);if(r.ok&&!S.over)lid(S);return r}
function doIt(S,p,a){const C=CFG,P=S.players[p],ev=[];
 if(S.over)return no('這一局打完了');if(!P||P.out)return no('已經出局');if(P.ready)return no('已經按開打了');
 if(a.t==='cap'){if(P.cap)return no('已經選過指揮官了');const t=P.offer[a.i];if(!t)return no('沒有這一位');P.cap=t;if(skOn(P,'順風'))P.wind=C.sk.roll;ev.push({k:'cap',cap:t});return{ok:true,ev}}
 if(!P.cap)return no('先選一位指揮官');
 if(a.t==='buy'){const k=P.shop[a.i];if(!k)return no('被拿光了');if(P.gold<C.cost)return no(`錢不夠，要 ${C.cost} 個金幣`);
  const pos=spot(P,k);if(pos<0)return no(FULL);P.gold-=C.cost;P.shop[a.i]=null;P.shop[a.i]=draw(S,P.shop);gain(S,P,k,pos,ev,{k:'buy',i:a.i});return{ok:true,ev}}
 if(a.t==='chest'){return chest(S,p,a)}
 if(a.t==='skill'){return skill(S,p,a)}
 if(a.t==='roll'){let 免='';if(P.wind>0){P.wind--;免='順風'}else if(P.free>0){P.free--;免='寶箱'}else{if(P.gold<C.reroll)return no(`錢不夠，要 ${C.reroll} 個金幣`);P.gold-=C.reroll}P.rolled++;back(S,P);for(let i=0;i<shopN(P);i++)P.shop.push(draw(S,P.shop));ev.push({k:'roll',free:免});return{ok:true,ev}}
 if(a.t==='sell'){const i=P.units.findIndex(u=>u.id===a.id);if(i<0)return no('找不到這'+Z.隻);const u=P.units[i],n=copies(u.star),m=Math.floor(C.cost*n/2);P.units.splice(i,1);earn(P,'賣',m);let plus=0;if(skOn(P,'倒賣')&&!P.sk.used){P.sk.used=true;plus=C.sk.sell;earn(P,'招式',plus);P.did.push({k:'skill',cap:P.cap,line:u.line})}S.pool[u.line]+=n;ev.push({k:'sell',plus,id:u.id,line:u.line,star:u.star,gold:m,pos:u.pos});return{ok:true,ev}}
 if(a.t==='move'){const u=P.units.find(u=>u.id===a.id);if(!u)return no('找不到這'+Z.隻);if(!Number.isInteger(a.to)||a.to<0||a.to>=BENCH+C.bench)return no('只能放在自己這邊');if(u.pos===a.to)return no('本來就在這裡');
  const w=P.units.find(x=>x.pos===a.to);if(!w&&u.pos>=BENCH&&a.to<BENCH&&field(P).length>=slots(S,p))return no(`場上滿了，這回合最多 ${slots(S,p)} ${Z.隻}`);
  ev.push({k:'move',id:u.id,from:u.pos,to:a.to,swap:w?w.id:0});if(w)w.pos=u.pos;u.pos=a.to;return{ok:true,ev}}
 if(a.t==='ready'){if(P.chest.length)return no(`還有 ${P.chest.length} 個寶箱沒開，開完才能開打`);P.ready=true;ev.push({k:'ready'});if(S.players.every(q=>q.out||q.ready))resolve(S);return{ok:true,ev}}
 return no('沒有這個動作')}
function elim(S,p,rank){const P=S.players[p];P.out=true;P.rank=rank;back(S,P);for(const u of P.units)S.pool[u.line]+=copies(u.star);P.units=[];P.gold=0;P.chest=[];P.ready=true}
const snap=P=>field(P).map(u=>({id:u.id,line:u.line,star:u.star,cell:u.pos,...(u.b?{b:u.b}:{})}));
const bombDmg=r=>CFG.sk.bomb0+CFG.sk.bombR*r;
const decoyHp=r=>CFG.sk.decoy0+CFG.sk.decoyR*r; // 阿斗的血
const BOMB0=2; // 沒選就埋最前排中間
const play=(S,P)=>P.off?null:{mark:P.sk.mark,bomb:P.sk.to<0?BOMB0:P.sk.to,m:bombDmg(S.round),...(將招[P.cap]==='替身'?{to:P.sk.to,斗:decoyHp(S.round)}:{})};
function resolve(S){const L={round:S.round,stage:S.stage,fights:[],did:S.players.map(P=>P.did)};
 for(const P of S.players)if(!P.out)P.next={利息:interest(P.gold,P.off?'':P.cap),輸贏:0,招式:0};
 S.pairs.forEach((q,n)=>{const[a,b]=q,A=S.players[a],B=S.players[b];if(A.out||B.out)return;
  const fa=snap(A),fb=snap(B),seed=mix(S.seed,S.round,n,9),xa=play(S,A),xb=play(S,B),r=fight(fa,fb,seed,A.cap,B.cap,xa,xb),hp0=[A.hp,B.hp],hurt=r.win<0?[1,1]:r.win===0?[0,1+r.left[0]]:[1+r.left[1],0];
  A.hp=Math.max(0,A.hp-hurt[0]);B.hp=Math.max(0,B.hp-hurt[1]);let extra=0,tie='';
  // 兩邊同時扣完：各留 1 滴，下回合加賽；加賽 3 次還分不出，比場上剩的血，再一樣就用種子抽
  if(!A.hp&&!B.hp){if(S.extra[n]<CFG.extraMax){A.hp=B.hp=1;extra=++S.extra[n]}
   else{const[x,y]=r.hpLeft,w=x!==y?(x>y?0:1):mix(seed,5)&1;tie=x!==y?'比剩下的血':'抽籤';(w?B:A).hp=1}}
  const got=[0,0];[A,B].forEach((P,s)=>{if(r.win<0)P.str=0;else if(r.win===s){P.str++;if(P.str>=CFG.streakFrom)P.next.輸贏=CFG.streak;if(skOn(P,'療養'))got[s]=Math.floor(r.left[s]/CFG.sk.healPer)*CFG.sk.healGold}else{P.str=0;P.next.輸贏=CFG.lose}if(skOn(P,'懸賞')&&r.paid[s])got[s]=CFG.sk.bounty;P.next.招式=got[s]});
  A.shown=fa;B.shown=fb;L.fights.push({a,b,xa,xb,got,A:fa,B:fb,ca:A.cap,cb:B.cap,seed,win:r.win,left:r.left,hpLeft:r.hpLeft,ticks:r.ticks,hurt,hp0,hp:[A.hp,B.hp],extra,tie,out:!A.hp?a:!B.hp?b:-1})});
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
 return{套:D.套,seat:p,round:S.round,stage:S.stage,slots:slots(S,p),cost:CFG.cost,reroll:CFG.reroll,bench:CFG.bench,pool:{...S.pool},me:{cap:P.cap,offer:P.offer.slice(),hp:P.hp,gold:P.gold,shop:P.shop.slice(),units:P.units.map(u=>({...u})),out:P.out,ready:P.ready,rolled:P.rolled,inc:{...P.inc},start:{...P.start},str:P.str,free:P.wind+P.free,wind:P.wind,x:{...P.x},chest:{n:P.chest.length,o:P.chest[0]?P.chest[0].o.slice():[],ok:P.chest[0]?P.chest[0].o.map(k=>usable(S,P,k)):[],why:P.chest[0]?P.chest[0].why:''},sk:{...P.sk,off:!!P.off,why:P.cap?skWhy(S,p):'先選一位指揮官'}},opp,
  oppShop:skOn(P,'偷牌')&&opp>=0?S.players[opp].shop.slice():null, // 只有會偷牌的看得到
 
  players:S.players.map((x,i)=>({name:NAMES[i],cap:x.cap,took:x.units.reduce((o,u)=>(o[u.line]=(o[u.line]||0)+copies(u.star),o),{}),hp:x.hp,out:x.out,win:x.win,rank:x.rank,shown:x.shown.map(u=>({...u}))}))}}
// 每種加起來：池子＋商店＋手上
function count(S){const n={...S.pool};for(const P of S.players){for(const k of P.shop)if(k)n[k]++;for(const u of P.units)n[u.line]+=copies(u.star)}return n}
const hash=x=>{const s=typeof x==='string'?x:JSON.stringify(x);let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16).padStart(8,'0')};
// 重播：檔＝{v:39,套,seed,log:[[座位,動作],…]}，log 含電腦的動作
function replay(f,on){const S=create(f.seed);for(const[p,a]of f.log){const r=apply(S,p,a);if(!r.ok)throw Error('重播對不上：'+r.why);if(on)on(S,p,a,r)}return S}
return{套:D.套,D,Z,效,將招,特,門檻,lv,ATK,atkSay,tune,between,SKILL,CHEST,CK,KS,kinds,blend,interest,bombDmg,decoyHp,官,屬,將名,旗下,BOMB0,skWhy,TR,TV,CAPV,TRAIT,PUP,HEAL,JOB,KIND,says,capSay,tiers,tv,CFG,LINES,HPM,ATM,KEYS,NAMES,W,H,BENCH,DIST,NB,toBoard,stat,copies,mix,next,rint,fight,report,REPORT,offer,create,apply,step,clone,peak,view,count,slots,field,hash,replay};
}
const SET={};for(const k in PACKS)SET[k]=make(PACKS[k]());
const of=k=>{const C=SET[k||'動物'];if(!C)throw Error('沒有這一套：'+k);return C};
// 看 S.套（重播看檔裡的 套）選規則；其他欄位＝動物那一套
const CORE={...SET.動物,PACKS,make,of,create:(seed,k)=>of(k).create(seed),replay:(f,on)=>of(f.套).replay(f,on)};
for(const f of['apply','step','view','count','slots','skWhy'])CORE[f]=(S,...a)=>of(S.套)[f](S,...a);
if(typeof module!=='undefined'&&module.exports)module.exports=CORE;else g.CORE=CORE;
})(typeof globalThis!=='undefined'?globalThis:this);
