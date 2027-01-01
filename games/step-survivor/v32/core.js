// R3 停步倖存者 規則核心（舊版 裝備版＝舊版 攻略版＋舊版 暗金裝）。純資料：不碰 DOM、時間、Math.random。
(function(g){
const RL=(()=>{const module={exports:{}};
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
return module.exports})();
const W=11,H=13,N=W*H,LEVELS=2,LAST=60; // W×H＝畫面看得到的範圍，規則只算這裡面。LAST 只剩換算用：怪種表的「第幾步加入」
const HUNT=240,NIGHT=320,CHASE=3; // 走到新的一排就從頭算；同一排起超過 HUNT 步開始冒追兵、之後每 CHASE 步一批；超過 NIGHT 步每 3 步扣 1 血（防止永遠拖著不打頭目）
// 舊版 大地圖：一關 33×80 格，3 欄 × 8 排共 24 區。畫面左上角在世界的 (s.cx, s.cy)；畫面座標＋cx、cy＝世界座標。
// 畫面外的怪和裝備收在 s.far（世界座標、分 24 區），停在原地；畫面移過去才拿出來
const WW=33,ROWS=8,ZW=11,ZH=10,WH=ROWS*ZH,ZN=ROWS*3,START=ZN-2,SX=16,SY=WH-4,VX=5,HOLD=6,WAKE=6,NEAR=[10,5],LOW=.3; // HOLD、VX＝沒碰到世界邊界時玩家站在畫面的第幾排、第幾欄；幾步內會醒、頭目預告、頭目剩幾成變臉
const DEN={camp:.17,chest:.17,empty:.05,boss:.6}; // 怪的密度：怪群區、強怪區（種類代號沿用 chest）、空地、頭目戰（乘 crowd）
const ZT={start:'起點',boss:'頭目',chest:'強怪',empty:'空地',camp:'怪群'},CHESTS=6,EMPTIES=4,ELITE=1.5; // CHESTS＝一章幾個強怪區；ELITE＝強怪的地段倍率再乘幾倍
const ROLL=10; // 兩次翻滾最少相隔幾步：第 k 步翻滾，第 k+ROLL 步才能再翻
// ───── 舊版 轉生版要調的數字，全放這裡 ─────
// z＝每章 8 排（下到上）的地段倍率，怪的血、攻擊都看它；b＝頭目的倍率
// U＝所有血和傷害一起放大幾倍（強弱不變，只是免得小數字四捨五入後看不出變強）；hp、at＝小怪的血、所有怪的攻擊再乘幾倍；bh＝頭目的血再乘幾倍；g＝這趟每升 1 級，傷害和最大血各乘 (1＋g)；wp＝招升級的傷害差距壓多平（1＝照武器表）；sv＝齊射加的點數乘幾倍
// 掉神器：ad 基本、ar 每高一排多幾成、ae 強怪幾倍、cm 綠黃紅區各幾倍、ab 頭目給幾個、gn 拆掉怪巢給幾個、fa 有隊形的那章小怪的神器再乘多少（怪種變貴，同樣隻數會掉比較多）、ah 首次獎勵幾個、mv 每種怪「招」那一份的權重（null＝照 ARTRAW 加總，沒有的給 mv0）、fav 這怪本來會掉的招權重幾倍
// up＝升級補最大血的幾成；drop、gb、gl、gr 是舊裝備的數字，現在沒有用到；gb、gl＝裝備加成＝gb＋gl×log2(地段倍率)；gr＝頭目掉的加成再乘；need＝升級門檻 [第 1 次, 第 2 次, 第 3 次, 之後每次多幾點]
// 卡住：sg 這趟至少撿幾個神器才提醒；sh 身邊的怪平均要打幾下；sb 頭目要打幾下；sl 血剩幾成
// 分區顏色：一般怪平均打幾下、最痛一下扣最大血幾成。綠＝不超過 gh 下而且不超過 gp；黃＝不超過 sh 下而且不超過 yp；其他紅。魔王的血不超過總傷害 bz 倍、一下不超過 bp＝打得了魔王
// cap＝同一步所有來源合計最多扣最大血幾成 [綠,黃,紅,魔王戰]（1＝不切）
// 暗金裝：gdr＝綠黃紅區的強怪掉一件的機率；gpt＝連續幾隻強怪沒掉就必掉；gpd＝重複拿到，保底加幾隻；gst＝星數 1／2／3 的權重 [第 1 章, 第 2 章]；gwt＝抽哪件的權重 [帶著那招, 不用招, 學會沒帶]；gbx＝頭目掉武器、頭盔、手套的權重再乘幾倍；lvx＝超過 4 級每級傷害多幾成；gon＝中途換裝走幾步才生效；gmax＝每隻怪每步最多吃幾下附加傷害；gcd＝間隔減到最少幾步（連段一段 6 步，不能少於 3，不然一段放不完）；sr＝站樁袍存著的雙放留幾步、用掉後隔幾步才又存得到
const TUNE={z:[[1,1.8,3.2,5.8,10,19,34,61],[72,106,160,245,370,560,850,1280]],b:[70,3000],U:10,hp:3.47,at:.21,bh:1.34,g:.02,wp:.4,sv:.0403,ad:.46,ar:.1,ae:2.5,cm:[1,2,3],ab:20,gn:4,fa:.9,ah:15,mv:120,mv0:20,fav:3,up:.121,drop:30,gb:.04,gl:.00913,gr:1,need:[3,4,6,1.9],sg:10,sh:3.23,sb:237,sl:.4,gh:1.92,gp:.0722,yp:.159,bz:40,bp:.2,cap:[.35,.35,.6,.6],gdr:[.06,.09,.12],gpt:20,gpd:5,gst:{kill:[[70,25,5],[50,35,15]],boss:[[50,35,15],[20,45,35]]},gwt:[4,2,1],gbx:2,lvx:.25,gon:5,gmax:2,gcd:3,sr:12};
const HP0=24,KITMAX=5,MAXMOVE=KITMAX,MAXLV=4,MAXSH=6,OFFER=3,LEARN_ROWS=[2,4],MAXN=9e15; // MAXLV＝招自己最高幾級，MAXSH＝加上裝備後範圍最多長到幾級；LEARN_ROWS：第 3、5 排各有 1 個學招點（從 0 數）
const R=x=>Math.max(1,Math.min(MAXN,Math.round(x))); // 所有乘完的數都過這裡：整數、最少 1、不超過 9×10¹⁵
const growOf=lv=>Math.pow(1+TUNE.g,lv-1); // 這趟升到 lv 級，傷害和最大血乘幾倍
const rowOf=(s,y)=>Math.max(0,Math.min(ROWS-1,ROWS-1-(((s.cy+y)/ZH)|0))); // 畫面第 y 列在哪一排區（0＝最下面）
const mulAt=(L,row)=>TUNE.z[L][row];
// 最多 3 位有效數字＋單位（往下取，不會把 999 萬寫成 1000 萬）；不到 1 萬照寫整數
const UNITS=[[16,'京'],[12,'兆'],[8,'億'],[4,'萬']];
function fmt(n){n=Math.floor(n);if(!(n>=0))return'0';const t=String(n);for(const[k,u]of UNITS)if(t.length>k){const w=t.length-k,d=t.slice(0,3);if(w>=3)return d+'0'.repeat(w-3)+' '+u;const f=d.slice(w).replace(/0+$/,'');return d.slice(0,w)+(f?'.'+f:'')+' '+u}return t}
const DX=[0,1,0,-1],DY=[-1,0,1,0]; // 0上 1右 2下 3左
const at=(x,y)=>y*W+x, inb=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const abs=Math.abs, cheb=(a,b,c,d)=>Math.max(abs(a-c),abs(b-d));

// ───── 武器形狀：[前, 右] 相對座標，隨面向旋轉 ─────
const box=r=>{const o=[];for(let a=r;a>=-r;a--)for(let b=-r;b<=r;b++)if(a||b)o.push([a,b]);return o};
const rect=(a0,a1,b0,b1)=>{const o=[];for(let a=a0;a<=a1;a++)for(let b=b0;b<=b1;b++)if(a||b)o.push([a,b]);return o};
const arc3=[[1,0],[1,-1],[1,1]],arc5=[...arc3,[0,-1],[0,1]],far=(r)=>[[r,0],[-r,0],[0,r],[0,-r]];
const ring20=box(2).filter(c=>Math.abs(c[0])+Math.abs(c[1])<4); // 兩圈去四角
const BIG=13;
// b 節拍；d 各級傷害；s 各級形狀；k 類型 hit/near/drop；tag 流派標籤
const WEAPONS={
 dagger:{n:'匕首',b:1,fit:'適合打頭目、血厚的怪',d:[2.8,6.4,6.8,7.2],s:[[[1,0]],[[1,0],[-1,0]],[[1,0],[-1,0],[0,1],[0,-1]],box(1)],k:'hit',sh:['正前方 1 格','前後各 1 格','前後左右各 1 格','身邊一圈 8 格']},
 sword:{n:'劍',b:2,d:[2,4,6,10],s:[arc3,arc5,[...box(1),[2,0],[-2,0]],[...box(1),...far(2)]],k:'hit',sh:['前方一排 3 格','前方 3 格＋左右','身邊一圈＋前後外 1 格','身邊一圈＋十字外 1 格']},
 trail:{n:'火',b:2,d:[1,4,5,7],life:[4,5,6,6],s:[[[-1,0]],[[-1,0],[-1,-1],[-1,1]],[[-1,0],[-1,-1],[-1,1]],[[-1,0],[-1,-1],[-1,1],[-1,-2],[-1,2]]],k:'drop',g:'fire',sh:['身後留 1 格火','身後留一排 3 格火','身後留一排 3 格火','身後留一排 5 格火']},
 spear:{n:'槍',b:3,d:[2,9,15,27],s:[rect(1,3,0,0),rect(-2,5,0,0),[...rect(-5,5,0,0),[0,-1],[0,1]],[...rect(-BIG,BIG,0,0),[0,-1],[0,1]]],k:'hit',sh:['前方直線 3 格','前方 5 格＋身後 2 格','前後各 5 格＋左右','前後打到底＋左右']},
 scythe:{n:'鐮刀',b:3,d:[2,4,6,12],s:[box(1),[...box(1),...far(2)],box(2),[...box(2),...far(3)]],k:'hit',sh:['身邊一圈 8 格','身邊一圈＋十字外 1 格','身邊兩圈 24 格','身邊兩圈＋十字外 1 格']},
 crossbow:{n:'弩',b:4,d:[2,7,9,14],s:[rect(0,0,-BIG,BIG),rect(0,0,-BIG,BIG),rect(0,1,-BIG,BIG),rect(-1,1,-BIG,BIG)],k:'hit',sh:['自己這排整條線','自己這排整條線','自己這排和前一排，兩條整線','自己這排和前後各一排，三條整線']},
 mine:{n:'地雷',b:4,d:[4,13,19,22],life:[20,20,20,20],s:[[[-1,0]],[[-1,-1],[-1,1]],[[-1,-1],[-1,1],[-1,0]],[[-1,-1],[-1,1],[-1,0],[-2,0]]],k:'drop',g:'mine',sh:['身後放 1 顆，踩到炸 3×3','身後放 2 顆，踩到炸 3×3','身後放 3 顆，踩到炸 3×3','身後放 4 顆，踩到炸 3×3']},
 bolt:{n:'雷',b:4,d:[2,6,10,15],c:[2,3,4,5],k:'near',sh:[2,3,4,5].map(n=>'前半場最近 '+n+' 隻，牆和石頭會擋住')},
 frost:{n:'冰',b:4,d:[1,3,13,20],z:2,s:[box(2).filter(c=>Math.max(abs(c[0]),abs(c[1]))===2),box(2),box(2),box(3)],k:'hit',sh:['外圈 16 格，凍 2 步','兩圈 24 格，凍 2 步','兩圈 24 格，凍 2 步','三圈 48 格，凍 2 步']},
 bombard:{n:'地',b:5,d:[5,14,30,40],s:[[[2,0],[3,0],[4,0],[3,1],[3,-1]],[...rect(2,4,-1,1),[1,0],[5,0],[3,2],[3,-2]],rect(1,5,-1,1).concat([[3,2],[3,-2]]),rect(1,5,-2,2)],k:'hit',sh:['前方第 3 格為中心十字','前方第 3 格為中心 3×3＋十字外 1 格','前方 5 排寬 3，第 3 排寬 5','前方 5×5']},
 poison:{n:'毒瓶',b:5,d:[1,4,8,12],life:[3,4,5,5],s:[rect(-3,-1,-1,1),rect(-3,-1,-1,1),rect(-4,-1,-1,1),rect(-4,-1,-2,2)],k:'drop',g:'cloud',sh:['身後 3×3 毒霧','身後 3×3 毒霧','身後 4×3 毒霧','身後 4×5 毒霧']},
 hammer:{n:'錘',b:6,d:[4,11,19,29],s:[ring20,box(2),[...box(2),...far(3)],box(3)],k:'hit',sh:['身邊兩圈去四角 20 格','身邊兩圈 24 格','身邊兩圈＋十字外 1 格','身邊三圈 48 格']},
 orb:{n:'魔彈',b:2,d:[1,1.25,1.5,1.75],c:[1,1,2,3],r:5,k:'near',sh:[1,1,2,3].map(n=>'不看方向，5 格內最近 '+n+' 隻，牆和石頭會擋住')}, // 基礎招：d 是第 1 級的幾倍，第 1 級多少看 orb0
 cannon:{n:'風',b:7,d:[4,11,28,42],s:[rect(1,BIG,-1,1),rect(-1,BIG,-1,1),rect(-2,BIG,-1,1),rect(-2,BIG,-2,2)],k:'hit',sh:['前方 3 格寬打到底','3 格寬：前方到底、同排、身後 1 排','3 格寬：前方到底、同排、身後 2 排','5 格寬：前方到底、同排、身後 2 排']},
};
// 範圍補到 6 級：5 級和 4 級一樣，6 級再大一次，之後不變（沒在用的招照 4 級）
{const S6={dagger:[[...box(1),...far(2)],'身邊一圈＋十字外 1 格'],sword:[ring20,'身邊兩圈去四角 20 格'],trail:[[...WEAPONS.trail.s[3],[-2,-1],[-2,0],[-2,1]],'身後留一排 5 格＋再一排 3 格火'],spear:[[...rect(-BIG,BIG,0,0),...box(1).filter(c=>c[1])],'前後打到底＋身邊一圈'],frost:[[...box(3),...far(4)],'三圈＋十字外 1 格，凍 2 步'],hammer:[[...box(3),...far(4)],'身邊三圈＋十字外 1 格'],
 crossbow:[rect(-1,2,-BIG,BIG),'自己這排、後 1 排、前 2 排，四條整線'],bombard:[[...rect(1,5,-2,2),[6,-1],[6,0],[6,1],[3,3],[3,-3]],'前方 5×5，再往前和兩側多 5 格'],cannon:[rect(-4,BIG,-2,2),'5 格寬：前方到底、同排、身後 4 排']};
 for(const id in WEAPONS){const d=WEAPONS[id],q=S6[id];for(const k of['s','sh','c','life'])if(d[k])d[k]=[...d[k],d[k][3],d[k][3]];if(q){d.s[5]=q[0];d.sh[5]=q[1]}}
 WEAPONS.bolt.c[5]=6;WEAPONS.bolt.sh[5]='前半場最近 6 隻，牆和石頭會擋住';WEAPONS.bolt.c[4]=5;for(const i of[4,5]){WEAPONS.orb.c[i]=i;WEAPONS.orb.sh[i]='不看方向，5 格內最近 '+i+' 隻，牆和石頭會擋住'}}
// 舊版 連段：上表的 b、life、z 是原本的間隔和步數，這裡換成 b＝6 步（原本 1～3 步）或 12 步（原本 4 步以上），原本的留在 b0。
// 傷害乘 b÷b0（gapOf）；留在地上的（火、毒）不乘傷害、改成多留 b÷b0 倍步數；地雷只炸一次，所以乘傷害、步數不變；凍住的步數也乘 b÷b0
const GAP=[6,12,3],ORB_AT=2; // 短間隔（也是隔幾步開一段連段）、長間隔、魔彈間隔；魔彈在每 3 步的第 2 步：連段從第 0 步排起，這樣每 12 步一定輪得到魔彈
for(const id in WEAPONS){const d=WEAPONS[id];d.b0=d.b;d.b=id==='orb'?GAP[2]:d.b0<=3?GAP[0]:GAP[1];const r=d.b/d.b0;d.stay=d.k==='drop'&&d.g!=='mine'?1:0;if(d.stay)d.life=d.life.map(n=>Math.round(n*r));if(d.z){const z=d.z;d.z=Math.round(z*r);d.sh=d.sh.map(t=>t.replace('凍 '+z+' 步','凍 '+d.z+' 步'))}}
const SPELLS=['frost','trail','bolt','cannon','bombard']; // 五系法術（怪的怕和耐只看這五系）
const MOVES=['dagger','sword','trail','spear','frost','bolt','crossbow','bombard','hammer','cannon']; // 舊版：開局挑 4 招的 10 招。狀態裡一律照這個順序排，挑的先後不影響結果
// 舊版：武器分三種傷害，法術各給一種狀態；對的武器打帶著對的狀態的怪，傷害 2 倍
const ARMS=['dagger','sword','spear','crossbow','hammer'];
const ORB='orb'; // 新局自帶的基礎招（不佔 MAXMOVE、不進 P.moves、不進抽選）
// 出現時機：每招最早什麼時候會出現在 3 選 1。0 開場｜1 第 1 章的學招點｜2 第 2 章的學招點。要改時機只改這張表
const WHEN={bolt:0,frost:0,hammer:0,cannon:0,sword:1,spear:1,crossbow:1,bombard:1,dagger:2,trail:2},WHEN_N=['開場','第 1 章學招點','第 2 章學招點'];
const NOFIRST=MOVES.filter(id=>WHEN[id]>0),whenOf=at=>at==='start'?0:1+ +at.split('-')[0]; // 開場不出的招；學招地點（start 或 章-排）是哪個時機
const KIND={dagger:'slash',sword:'slash',spear:'pierce',crossbow:'pierce',hammer:'smash'},KIND_N={slash:'斬',pierce:'刺',smash:'砸'};
const STATUS={pz:{n:'麻痺',by:'bolt',t:'還能走，下一次攻擊晚 1 步'},bn:{n:'灼燒',by:'trail',t:'每步扣血'},ic:{n:'結冰',by:'frost',t:'不能動'},ub:{n:'失衡',by:'cannon',t:'被吹退 1 格'},ck:{n:'裂甲',by:'bombard',t:'每一招打它都多 30%'}};
const ST_OF={bolt:'pz',trail:'bn',frost:'ic',cannon:'ub',bombard:'ck'},ST_KEYS=['pz','bn','ic','ub','ck'];
const LINK={pierce:['pz'],slash:['bn'],smash:['ic','ub']}; // 哪種傷害打哪種狀態 2 倍
const ST={steps:3,link:2,crack:1.3,burn:1,len:{}}; // 狀態留幾步（照原本的間隔定；len＝各招換成新間隔後實際留幾步，火一直在地上補，所以不變）；連動倍率；裂甲倍率；灼燒每步扣幾血（再乘玩家的傷害倍率）
for(const id in ST_OF){const d=WEAPONS[id];ST.len[id]=d.stay?ST.steps:Math.round(ST.steps*d.b/d.b0)}
// 每關怪量看 KNOB.many； 舊版：每關怪量的倍率（零星、三群、頭目戰都乘）
// 五類怪：每類只怕一系、耐一系
const TYPES={
 soft:{n:'軟黏',weak:'frost',res:'cannon',k:['slime','splitter','frog']},
 fur:{n:'毛皮',weak:'trail',res:'frost',k:['wolf','boar']},
 light:{n:'輕小',weak:'cannon',res:'bombard',k:['bat','bomber']},
 shell:{n:'硬殼',weak:'bombard',res:'bolt',k:['golem','shield','archer']},
 robe:{n:'穿袍',weak:'bolt',res:'trail',k:['mage','shaman']},
};
// 怕的怪被這一下打死時，效果落到周圍 8 格的怪
const SPILL={frost:'旁邊的怪凍 1 步',trail:'火撲向旁邊的怪',bolt:'打斷旁邊的怪',cannon:'把旁邊的怪吹開 1 格',bombard:'裂開旁邊硬殼怪的殼'};
const isDrop=id=>WEAPONS[id].k==='drop';

// ───── 暗金裝 ───── 一件＝GEAR 裡的一行：n 名字、slot 部位、need 要帶的招（每組帶其中一招就行）、lv 那些招多幾級（陣列＝1／2／3 星各多幾級）、v 1／2／3 星的數字、p／r／k 固定的數字、cd 那些招少等幾步、t 效果短句、m 數字句（{v}＝v，{%}＝v 換成百分比）
// 所有效果只准用 has() 問：穿著、等夠步數、要的招都帶著 → 回星數，不然 0
const SLOT=['wp','hd','bd','gl','ft','rg'],SLOT_N={wp:'武器',hd:'頭盔',bd:'衣服',gl:'手套',ft:'鞋子',rg:'戒指'};
const GEAR={
 chainrod:{n:'引雷杖',slot:'wp',need:[['bolt']],lv:{bolt:1},v:[2,3,4],p:.6,t:'雷打完，再打全畫面最近的怪',m:'多 {v} 隻，傷害 60%，麻痺'},
 crossbolt:{n:'十字弩',slot:'wp',need:[['crossbow']],lv:{crossbow:1},v:[.5,.65,.8],t:'弩發動時，自己前後整條直排也中箭',m:'傷害 {%}'},
 emberrod:{n:'燼尾杖',slot:'wp',need:[['trail']],lv:{trail:1},v:[0,3,6],t:'火再往後 2 格，多鋪一次同樣的形狀',m:'火多燒 {v} 步'},
 frostmaul:{n:'碎冰錘',slot:'wp',need:[['hammer'],['frost']],lv:{hammer:1},v:[.4,.55,.7],t:'錘砸到結冰的怪，旁邊 8 格的怪也受傷',m:'傷害 {%}'},
 siege:{n:'攻城炮',slot:'wp',need:[['bombard']],lv:{bombard:1},v:[.4,.55,.7],t:'地砸下後，同樣形狀往前 3 格再砸一次',m:'傷害 {%}'},
 twinorb:{n:'雙星杖',slot:'wp',need:[[ORB]],lv:{},v:[.4,.55,.7],k:2,t:'魔彈一次多打幾隻',m:'多 2 隻，傷害 {%}'},
 shadow:{n:'影刃',slot:'wp',need:[['dagger','sword']],lv:{},v:[.3,.4,.5],t:'離開一格時，那格旁邊 8 格的怪受傷，翻滾也算',m:'每隻受 {d} 傷害'},
 stormcrown:{n:'雷雨冠',slot:'hd',need:[['bolt','spear','crossbow']],lv:{bolt:2,spear:2,crossbow:2},v:[3,6,9],t:'麻痺留久一點',m:'多 {v} 步'},
 flamehorn:{n:'焰角盔',slot:'hd',need:[['trail','dagger','sword']],lv:{trail:1,dagger:1,sword:1},v:[1,2,3],t:'灼燒狀態留久一點，多的幾步不扣血',m:'多 {v} 步'},
 frosthelm:{n:'霜岩盔',slot:'hd',need:[['frost','hammer']],lv:{frost:2,hammer:1},v:[3,6,9],t:'結冰狀態留久一點，不能動的步數不變',m:'多 {v} 步'},
 siegehelm:{n:'攻城盔',slot:'hd',need:[['bombard','cannon']],lv:{bombard:2,cannon:2},v:[2,4,6],t:'裂甲、失衡留久一點',m:'多 {v} 步'},
 starcrown:{n:'星眼冠',slot:'hd',need:[[ORB]],lv:{[ORB]:2},v:[6,7,8],t:'魔彈打得更遠',m:'{v} 格內'},
 stillrobe:{n:'站樁袍',slot:'bd',need:[],lv:{},v:[.5,.65,.8],t:'原地等一步，12 步內下一招放兩次',m:'第二次傷害 {%}'},
 thornmail:{n:'反震甲',slot:'bd',need:[],lv:{},v:[2,2.5,3],t:'被怪碰到或射到，身邊 8 格的怪受傷，每步 1 次',m:'每隻受 {d} 傷害'},
 shadowcloak:{n:'影披風',slot:'bd',need:[],lv:{},v:[1,2,3],t:'翻滾落地，旁邊 8 格的怪停住，頭目除外',m:'停 {v} 步'},
 conductor:{n:'導電手套',slot:'gl',need:[['bolt'],['spear','crossbow']],lv:{},v:[1,2,3],p:.5,r:3,t:'槍、弩打到麻痺的怪，電跳到 3 格內的怪',m:'跳 {v} 隻，傷害 50%，麻痺'},
 emberheart:{n:'燃心手套',slot:'gl',need:[['trail']],lv:{},v:[.4,.55,.7],t:'鋪火時，外面多一圈火',m:'那圈傷害 {%}'},
 iceshard:{n:'冰裂手套',slot:'gl',need:[['frost']],lv:{},v:[.4,.55,.7],t:'結冰的怪死掉會碎開，旁邊 8 格受傷並結冰',m:'每隻受 {d} 傷害'},
 magnet:{n:'聚石手套',slot:'gl',need:[['bombard']],lv:{},v:[1,2,3],t:'地砸下前，把外面的怪往中間拉 1 格；頭目、大隻的拉不動',m:'{v} 格內'},
 ricochet:{n:'彈射手套',slot:'gl',need:[[ORB]],lv:{},v:[1,2,3],p:.5,r:3,t:'魔彈打中後，再彈到 3 格內的怪',m:'彈 {v} 隻，傷害 50%'},
 chainblade:{n:'連斬手套',slot:'gl',need:[['dagger','sword']],lv:{},v:[.4,.55,.7],t:'匕首或劍打死怪，馬上再揮一次，每步 1 次',m:'傷害 {%}'},
 firestep:{n:'火行靴',slot:'ft',need:[['trail']],lv:{},v:[3,4,5],t:'走一格，離開的那格留火',m:'燒 {v} 步'},
 swiftboot:{n:'疾風靴',slot:'ft',need:[],lv:{},v:[8,7,6],t:'翻滾更快好',m:'每 {v} 步一次'},
 charge:{n:'衝鋒靴',slot:'ft',need:[],lv:{},v:[.3,.45,.6],k:3,t:'同方向連走 3 格，下一段連招更痛（沒帶招就給魔彈）',m:'傷害 +{%}'},
 rootboot:{n:'穩根靴',slot:'ft',need:[],lv:{},v:[.6,.5,.4],t:'原地等的那一步，被怪打扣得少；連續等第 2 步起無效',m:'只扣 {%}'},
 quickbolt:{n:'急電戒',slot:'rg',need:[['bolt','spear','crossbow']],lv:{bolt:[0,1,2],spear:[0,1,2],crossbow:[0,1,2]},v:[0,1,2],cd:{bolt:3,crossbow:3,spear:2},t:'雷、槍、弩更快放',m:'雷、弩少等 3 步，槍少等 2 步，各多 {v} 級'},
 heavyring:{n:'重擊戒',slot:'rg',need:[['hammer','bombard','cannon']],lv:{hammer:[0,1,2],bombard:[0,1,2],cannon:[0,1,2]},v:[0,1,2],cd:{hammer:2,bombard:2,cannon:2},t:'錘、地、風更快放',m:'少等 2 步，各多 {v} 級'},
 greed:{n:'貪心戒',slot:'rg',need:[],lv:{},v:[.25,.35,.5],t:'掉暗金裝時，可能多掉 1 件',m:'機會 {%}'},
 orbring:{n:'連星戒',slot:'rg',need:[[ORB]],lv:{},v:[12,6,3],t:'魔彈在原本不發的那一步多發一次',m:'每 {v} 步多一次'},
 pyrering:{n:'引火戒',slot:'rg',need:[['trail'],['dagger','sword']],lv:{},v:[1,2,3],p:.3,r:3,t:'匕首、劍砍到灼燒的怪，火跳到 3 格內的怪',m:'跳 {v} 隻，每隻受 {d} 傷害，灼燒'},
};
// 六個流派：名字、六件（武器可能有兩種選法）、要的招。電腦玩家選裝和量測用
const BUILDS=[
 {k:'bolt',n:'連鎖雷',on:{wp:['chainrod','crossbolt'],hd:['stormcrown'],bd:['thornmail'],gl:['conductor'],ft:['charge'],rg:['quickbolt']},kit:['bolt','crossbow','spear']},
 {k:'fire',n:'火路刀',on:{wp:['emberrod'],hd:['flamehorn'],bd:['thornmail'],gl:['emberheart'],ft:['firestep'],rg:['pyrering']},kit:['trail','dagger','sword']},
 {k:'ice',n:'碎冰錘',on:{wp:['frostmaul'],hd:['frosthelm'],bd:['stillrobe'],gl:['iceshard'],ft:['rootboot'],rg:['heavyring']},kit:['frost','hammer']},
 {k:'siege',n:'重炮',on:{wp:['siege'],hd:['siegehelm'],bd:['stillrobe'],gl:['magnet'],ft:['rootboot'],rg:['heavyring']},kit:['bombard','cannon']},
 {k:'orb',n:'魔彈雨',on:{wp:['twinorb'],hd:['starcrown'],bd:['thornmail'],gl:['ricochet'],ft:['charge'],rg:['orbring']},kit:[]},
 {k:'shadow',n:'影步',on:{wp:['shadow'],hd:['flamehorn'],bd:['shadowcloak'],gl:['chainblade'],ft:['swiftboot'],rg:['pyrering']},kit:['dagger','sword','trail']},
];
const noGear=()=>({wp:null,hd:null,bd:null,gl:null,ft:null,rg:null}),noWait=()=>({wp:0,hd:0,bd:0,gl:0,ft:0,rg:0});
const CHK={on:0,max:0}; // 測試用：on＝1 時，同一隻怪同一步挨超過 TUNE.gmax 下附加傷害就丟錯
const needOk=(P,id)=>GEAR[id].need.every(q=>q.some(m=>m===ORB?P.orb:P.kit.includes(m)));
function has(s,id){const G=GEAR[id],P=s.P;return G&&P.on[G.slot]===id&&s.step>=s.gat[G.slot]&&needOk(P,id)?P.bag[id]||0:0}
// 身上生效的裝備，各招合計多幾級
function gearSum(s){const lv={};for(const k of SLOT){const id=s.P.on[k],n=id?has(s,id):0;if(n)for(const m in GEAR[id].lv){const x=GEAR[id].lv[m];lv[m]=(lv[m]||0)+(x.length?x[n-1]:x)}}return{lv}}
// 角色現在有多強：M 神器合計倍率、dm 傷害總倍率、mhp 最大血、weapons 加完裝備的招、dmg 每招打一下、part 每招的火力、total 全部招各打一下的合計、fire 火力合計（把打幾格、幾步打一次也算進去，用來比哪件好）。g＝gearSum 的結果，c＝看哪個局面的戒指（沒給＝沒戴）
function rate(M,g,spells,gw=1,c=null){const dm=M.atk*gw*TUNE.U,W2=orbFill(spells.map(p=>({id:p.id,lv:p.lv+(g.lv[p.id]||0),...(p.at?{at:p.at}:{})})),c),q={dm,M},dmg={},part={};let total=0,fire=0;
 for(const w of W2){const d=WEAPONS[w.id],l=shOf(w)-1,n=dmg[w.id]=fireDmg(q,w,0);total+=n;fire+=part[w.id]=n*Math.pow(d.k==='near'?d.c[l]:Math.min(40,d.s[l].length),.6)*(d.k==='drop'?Math.min(3,d.life[l]*d.b0/d.b/2):1)/(d.stay?d.b0:w.id===ORB?d.b/(1+orbMore(c)):c?beatOf(c,w.id):d.b)}
 return{M,atk:1,ghp:1,dm,mhp:R(HP0*TUNE.U*M.hp*gw),weapons:W2,dmg,part,total:Math.min(MAXN,total),fire}}
const statsOf=s=>rate(s.M,gearSum(s),s.spells,growOf(s.lv),s);
// 一套 on（{部位:id}）值多少＝火力×最大血×效果倍率。當作六格都已經生效
const only=(s,on,P=s.P)=>({...s,P:{...P,on:{...noGear(),...on}},step:0,gat:noWait()});
function worthOf(s,on){const q=only(s,on),r=rate(s.M,gearSum(q),s.spells,growOf(s.lv),q),sh=(...m)=>m.reduce((n,id)=>n+(r.part[id]||0),0)/(r.fire||1),cnt=id=>{const w=r.weapons.find(w=>w.id===id),d=WEAPONS[id];return w?d.k==='near'?d.c[shOf(w)-1]:d.s[shOf(w)-1].length:1};
 let x=r.fire*r.mhp;for(const k of SLOT){const id=q.P.on[k],n=id?has(q,id):0;if(n){const G=GEAR[id],v=G.v[n-1];x*=WORTH[id]?WORTH[id](v,sh,cnt,G):1}}return x}
// 多打的＝1＋多打的量×那招佔總火力幾成；要先有狀態才打得到的再 ×0.5；其他固定一個數
const WORTH={chainrod:(v,sh,c,G)=>1+v*G.p/c('bolt')*sh('bolt'),crossbolt:(v,sh,c)=>1+v*Math.min(1,W/c('crossbow')*2)*sh('crossbow'),siege:(v,sh)=>1+v*sh('bombard'),emberrod:(v,sh)=>1+sh('trail'),emberheart:(v,sh)=>1+v*sh('trail'),ricochet:(v,sh,c,G)=>1+v*G.p*sh(ORB),twinorb:(v,sh,c,G)=>1+v*G.k/c(ORB)*sh(ORB),
 frostmaul:(v,sh)=>1+v*.5*sh('hammer'),iceshard:(v,sh)=>1+v*.5*sh('frost'),conductor:(v,sh,c,G)=>1+v*G.p*.5*sh('spear','crossbow'),pyrering:(v,sh,c,G)=>1+v*G.p*.5*sh('dagger','sword'),
 stillrobe:()=>1.15,thornmail:()=>1.1,shadowcloak:()=>1.08,swiftboot:()=>1.05,charge:()=>1.12,rootboot:()=>1.05,shadow:()=>1.1,chainblade:()=>1.08,magnet:()=>1.08,
 stormcrown:v=>1.03**(v/3),flamehorn:v=>1.03**v,frosthelm:v=>1.03**(v/3),siegehelm:v=>1.03**(v/2),starcrown:v=>1.03**(v-5)};
// 身上的數字重算：血照原來的比例跟著變（往下取，所以來回換不會補血）
function refit(s){s.M=mulOf(s.P.art,s.got);const q=statsOf(s),o=s.mhp;s.dm=q.dm;s.weapons=q.weapons;s.mhp=q.mhp;if(s.hp>0&&o!==q.mhp)s.hp=Math.max(1,Math.min(q.mhp,Math.floor(s.hp/o*q.mhp)))}
// 穿 {t:'wear',id}、脫 {t:'off',k}：不花步數。一章還沒走就立刻生效，中途穿上要再走 TUNE.gon 步；脫下馬上失效。回 null＝可以
function gearWhy(s,a){const P=s.P;if(a.t==='off')return SLOT.includes(a.k)&&P.on[a.k]?null:'none';return!GEAR[a.id]||!P.bag[a.id]?'none':P.on[GEAR[a.id].slot]===a.id?'on':null}
function gearDo(s,a,ev){const off=a.t==='off',k=off?a.k:GEAR[a.id].slot,now=s.t===0;s.P={...s.P,on:{...s.P.on,[k]:off?null:a.id}};s.gat={...s.gat,[k]:off||now?0:s.step+TUNE.gon};if(k==='ft')setG(s,{run:0,chg:0,cT:-1});if(k==='bd')setG(s,{dbl:0});refit(s);if(!off&&now&&ev)ev.push({e:'gearOn',k,id:a.id})}
const setG=(s,o)=>{s.g={...s.g,...o}};
const rollOf=s=>{const v=has(s,'swiftboot');return v?GEAR.swiftboot.v[v-1]:ROLL}; // 翻滾幾步一次
// 拿到一件：星比手上的高就換成高的（穿著的直接變強，不用再等），一樣或比較低就不見、保底往前 TUNE.gpd 隻
function giveGear(s,id,star,ev,src='kill',x=s.x,y=s.y){const P=s.P,was=P.bag[id]||0,up=star>was;s.P=up?{...P,bag:{...P.bag,[id]:star}}:{...P,pity:P.pity+TUNE.gpd};if(up){s.found++;if(P.on[GEAR[id].slot]===id)refit(s)}ev&&ev.push({e:'gear',id,star,was,src,x,y});return up}
// 每一件現在的權重：要的招都帶著 4、不用招 2、學會了沒全帶 1、有沒學會的 0
function gearPick(s,boss){const o=[];for(const id in GEAR){const G=GEAR[id];let w=!G.need.length?TUNE.gwt[1]:needOk(s.P,id)?TUNE.gwt[0]:G.need.every(q=>q.some(m=>m===ORB?s.P.orb:s.P.moves.includes(m)))?TUNE.gwt[2]:0;if(boss&&(G.slot==='wp'||G.slot==='hd'||G.slot==='gl'))w*=TUNE.gbx;if(w)o.push([id,w])}return pickW(s,o)}
// 掉 1 件。src：kill 強怪、boss 頭目。穿著貪心戒再看要不要多 1 件
// 掉裝備的抽籤不動遊戲本身的亂數：從現在的亂數、步數和死掉的怪另外算一個種子，抽完放回去，這樣沒掉到裝備時後面全都和沒有裝備的版本一樣
const aside=(s,salt,f)=>{const keep=s.rng;s.rng=(Math.imul(keep^0x5bd1e995,0x9e3779b1)^Math.imul(salt*977+s.step*31+7,0x85ebca6b))|0;try{return f()}finally{s.rng=keep}};
function rollGear(cx,src,x,y){const{s,ev}=cx;if(s.ghost)return;aside(s,at(x,y)+500,()=>rollGear1(cx,src,x,y))}
function rollGear1(cx,src,x,y){const{s,ev}=cx;const one=from=>{let id=gearPick(s,src==='boss');if(s.P.bag[id])id=gearPick(s,src==='boss');const T=TUNE.gst[src][Math.min(s.L,1)];let r=RL.int(s,100),star=0;while(r>=T[star])r-=T[star++];giveGear(s,id,star+1,ev,from,x,y)};
 const g=has(s,'greed');one(src);if(g&&RL.int(s,1000)<GEAR.greed.v[g-1]*1000)one('more')}
// 一隻強怪死掉：看牠出生那排的顏色抽；連續沒掉到第 TUNE.gpt 隻必掉
function eliteGear(cx,e){const{s}=cx,c=Math.max(0,TUNE.cm.indexOf(e.cm)),hit=aside(s,e.i,()=>RL.int(s,10000))<TUNE.gdr[c]*10000,must=s.P.pity+1>=TUNE.gpt;s.P={...s.P,pity:hit||must?0:s.P.pity+1};if(hit||must)rollGear(cx,'kill',e.x,e.y)}
// 裝備讓這招多打到的格子：[{id,c:[格]}]。火的是多鋪的格；雷、魔彈的是多打的那幾隻站的格
const GEO=['chainrod','crossbolt','emberrod','emberheart','siege','twinorb'];
function shapeAt(id,l,x,y,f){const c=[];for(const[a,b]of WEAPONS[id].s[l-1]){const nx=x+a*DX[f]-b*DY[f],ny=y+a*DY[f]+b*DX[f];if(inb(nx,ny))c.push(at(nx,ny))}return c}
const ring8=(x,y)=>{const c=[];for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if((i!==x||j!==y)&&inb(i,j))c.push(at(i,j));return c};
// 從 (x,y) 起最近的 n 隻（距離一樣看編號），no 裡的不算；r＝幾格內、有給 r 的會被牆和石頭擋住
function closest(s,x,y,n,no,r,f){const o=s.en.filter(e=>e.hp>0&&!no.has(e)&&(!r||cheb(e.x,e.y,x,y)<=r&&!blocked(s.rocks,x,y,e.x,e.y))&&(!f||f(e)));o.sort((p,q)=>(abs(p.x-x)+abs(p.y-y))-(abs(q.x-x)+abs(q.y-y))||p.i-q.i);return o.slice(0,n)}
function gearCells(s,w,x=s.x,y=s.y,f=s.f){const on=s.P.on,o=[],id=w.id;if(!on.wp&&!on.gl)return o;const l=shOf(w),v=has2(s,on.wp),g=has2(s,on.gl);
 if(id==='bolt'&&v&&on.wp==='chainrod'){const no=new Set(nearTargets(s,w,x,y,f));o.push({id:'chainrod',c:closest(s,x,y,GEAR.chainrod.v[v-1],no).map(e=>at(e.x,e.y))})}
 else if(id===ORB&&v&&on.wp==='twinorb'){const no=new Set(nearTargets(s,w,x,y,f));o.push({id:'twinorb',c:nearTargets(s,w,x,y,f,GEAR.twinorb.k).filter(e=>!no.has(e)).map(e=>at(e.x,e.y))})}
 else if(id==='crossbow'&&v&&on.wp==='crossbolt'){const a=cellsOf(id,l,x,y,f),c=[];for(let k=-BIG;k<=BIG;k++){const i=x+k*DX[f],j=y+k*DY[f];if(k&&inb(i,j)&&!a.includes(at(i,j)))c.push(at(i,j))}o.push({id:'crossbolt',c})}
 else if(id==='bombard'&&v&&on.wp==='siege'){const a=cellsOf(id,l,x,y,f);o.push({id:'siege',c:shapeAt(id,l,x+3*DX[f],y+3*DY[f],f).filter(c=>!a.includes(c))})}
 else if(id==='trail'){let a=cellsOf(id,l,x,y,f);if(v&&on.wp==='emberrod'){const c=shapeAt(id,l,x-2*DX[f],y-2*DY[f],f).filter(c=>!a.includes(c)&&!s.rocks.includes(c));o.push({id:'emberrod',c});a=[...a,...c]}
  if(g&&on.gl==='emberheart'){const c=new Set();for(const q of a)if(!s.rocks.includes(q))for(let d=0;d<4;d++){const i=q%W+DX[d],j=((q/W)|0)+DY[d];if(inb(i,j)&&!a.includes(at(i,j))&&!s.rocks.includes(at(i,j)))c.add(at(i,j))}o.push({id:'emberheart',c:[...c]})}}
 return o.filter(q=>q.c.length)}
const has2=(s,id)=>id?has(s,id):0;
// ── 給畫面看的 ── 都不改 P、s。P＝永久狀態，s＝進行中的一趟（沒有給 null）
const fakeOf=(P,s)=>({M:mulOf(P.art,s&&!s.end?s.got:null),spells:s?s.spells:fresh(P),lv:s?s.lv:1,step:s?s.step:0,gat:s?s.gat:noWait(),P}),idN=m=>WEAPONS[m].n;
// 附加傷害的那四件寫現在真的會打多少，和 extra、thorns、shatter、gearHit 同一個算法（怪沒有弱點、不耐打時）
const gearDmg=(s,id,star)=>{const v=GEAR[id].v[star-1],u=m=>unitDmg(s,weaponOf(s,m)),cut=(s.P.kit.includes('dagger')||!s.P.kit.includes('sword'))?'dagger':'sword';
 return R(id==='shadow'?u(cut)*v:id==='iceshard'?u('frost')*v:id==='thornmail'?u(ORB)*v:u('trail')*gapOf(weaponOf(s,cut))*GEAR[id].p)};
const gearText=(id,star,s)=>{const v=GEAR[id].v[star-1],m=GEAR[id].m;return m.replace('{v}',v).replace('{%}',Math.round(v*100)+'%').replace('{d}',()=>s?fmt(gearDmg(s,id,star)):'一些')};
const ownPlus=q=>{const g=gearSum(q).lv,o={};for(const p of q.spells)o[p.id]={own:p.lv,plus:g[p.id]||0};return o};
// 裝備讓攻擊變幾倍：同樣的神器和招，穿著（已生效的）比全脫。沒穿＝1。數字用 worthOf 估的每步傷害
function gearK(s){const on=noGear();let n=0;for(const k of SLOT)if(s.P.on[k]&&s.gat[k]<=s.step){on[k]=s.P.on[k];n=1}if(!n)return 1;const a=worthOf(s,on),b=worthOf(s,noGear());return a>0&&b>0?Math.round(a/b*1e6)/1e6:1}
// 畫面寫的總倍率：神器 × 裝備（裝備不加血）
const mulAll=s=>{const M=mulOf(s.P.art,s.got);return{atk:M.atk*gearK(s),hp:M.hp}};
function gearView(P,s){const q=fakeOf(P,s),on={},bag=[];for(const k of SLOT){const id=P.on[k];on[k]=id?{id,left:Math.max(0,q.gat[k]-q.step)}:null}
 for(const id in GEAR){const star=P.bag[id];if(!star)continue;const G=GEAR[id],lv={},miss=G.need.filter(a=>!a.some(m=>m===ORB?P.orb:P.kit.includes(m))).map(a=>a.map(idN).join('或'));for(const m in G.lv){const x=G.lv[m],n=x.length?x[star-1]:x;if(n)lv[m]=n}
  let c0=null,c1=null;const mv={crossbolt:'crossbow',emberrod:'trail',emberheart:'trail',siege:'bombard'}[id];if(mv){const z={...only(q,{[G.slot]:id},{...P,kit:[mv]}),x:5,y:6,f:0,rocks:[],en:[]},w={id:mv,lv:mvLv(P,s&&!s.end?s.got:null,mv)};c0=cellsOf(mv,shOf(w),5,6,0);const w1={id:mv,lv:w.lv+(lv[mv]||0)};c1=[...new Set([...cellsOf(mv,shOf(w1),5,6,0),...gearCells(z,w1).flatMap(a=>a.c)])]}
  bag.push({id,n:G.n,k:G.slot,star,t:G.t,num:gearText(id,star,s&&!s.end?s:null),lv,need:G.need.map(a=>a.slice()),miss,ok:miss.length?0:1,c0,c1})}
 return{on,bag,mv:ownPlus(q),left:Object.keys(GEAR).length-bag.length}}
// 換上這件之後（當作已經生效）：mv 各招自己幾級＋裝備幾級，dmg 各招打一下變幾倍；why＝不能換的原因（none 沒有這件、on 已經穿著）
function gearTry(P,s,id){const why=gearWhy({P},{t:'wear',id});if(why==='none')return{mv:{},dmg:{},why};const q=fakeOf(P,s),a=only(q,P.on),b=only(q,{...P.on,[GEAR[id].slot]:id}),r=z=>rate(q.M,gearSum(z),q.spells,growOf(q.lv),z).dmg,x=r(a),y=r(b),dmg={};for(const m in y)dmg[m]=Math.round(y[m]/x[m]*100)/100;return{mv:ownPlus(b),dmg,why}}
// ───── 神器 ───── 每章一張表：n 名字、max 最多幾個、add 每個加多少。十招（含魔彈共 11）的神器 id 就是招的 id
const ADDS={hp:[100,.1],atk:[100,.1],xp:[50,.02],dr:[50,.01],df:[50,.003],hk:[50,.0002]},ARTLIM={xp:3,dr:3,df:.6,hk:.03}; // ARTLIM：經驗、掉寶、減傷、回血加到多少為止
const ART=[
 {hp:'史萊姆之心',atk:'蝙蝠利牙',orb:'泥怪魔珠',dagger:'盾兵短刃',sword:'盾兵劍柄',hammer:'盾兵錘頭',bombard:'盾兵碎石',trail:'跳蛙火囊',frost:'跳蛙冰囊',cannon:'跳蛙風囊',spear:'弓手槍尖',crossbow:'弓手弩機',bolt:'弓手雷箭',xp:'蝙蝠之眼',dr:'弓手錢袋'},
 {hp:'巨蛙之心',atk:'狼王利爪',orb:'沼泥魔珠',dagger:'狼牙匕',sword:'狼骨劍',trail:'狼火',frost:'寒蛙囊',cannon:'風蛙囊',spear:'骨槍尖',crossbow:'骨弩機',bolt:'骨雷箭',hammer:'雙頭錘',bombard:'雙頭岩',xp:'雙頭之眼',dr:'骨弓錢袋',df:'鐵盾殘片',hk:'吸血蝠牙'},
].map(o=>{for(const id in o){const[max,add]=ADDS[id]||[50,.02];o[id]={n:o[id],max,add}}return o});
// 哪種怪掉什麼（權重）。招的那幾項加起來是「招」那一份，實際掉哪招看帶了什麼
const ARTRAW=[
 {slime:{atk:45,hp:30,orb:25},bat:{atk:60,xp:40},frog:{hp:40,frost:20,cannon:20,trail:20},shield:{hp:40,sword:15,dagger:15,hammer:15,bombard:15},archer:{atk:40,dr:30,spear:10,crossbow:10,bolt:10}},
 {slime:{atk:35,hp:40,orb:25},bat:{hk:60,atk:40},frog:{hp:50,frost:25,cannon:25},shield:{df:50,hp:50},archer:{dr:40,spear:20,crossbow:20,bolt:20},wolf:{atk:45,dagger:15,sword:20,trail:20},splitter:{xp:40,hammer:30,bombard:30}}];
const isMv=id=>id in WEAPONS;
const ARTDROP=ARTRAW.map(T=>{const o={};for(const k in T){const q=o[k]={},m=Object.keys(T[k]).filter(isMv),sum=m.reduce((n,id)=>n+T[k][id],0);for(const id in T[k])if(!isMv(id))q[id]=T[k][id];Object.defineProperty(q,'mv',{enumerable:true,get:()=>TUNE.mv===null?sum||TUNE.mv0:TUNE.mv});q.fav=m}return o});
// 一共幾倍：攻擊、血、各招每章各自（1＋個數×每個加多少），兩章相乘；經驗、掉寶、減傷、回血是加幾成，兩章相加再卡上限。got＝這趟撿的，可以不給
const r6=x=>Math.round(x*1e6)/1e6;
const nIn=(a,L,id)=>a&&a[L]&&a[L][id]||0,artN=(P,got,L,id)=>nIn(P.art,L,id)+nIn(got,L,id);
function mulOf(art,got){const M={atk:1,hp:1,w:{},xp:0,dr:0,df:0,hk:0};for(let L=0;L<LEVELS;L++)for(const id in ART[L]){const v=(nIn(art,L,id)+nIn(got,L,id))*ART[L][id].add;if(!v)continue;if(id in ARTLIM)M[id]+=v;else if(isMv(id))M.w[id]=r6((M.w[id]||1)*(1+v));else M[id]=r6(M[id]*(1+v))}
 for(const k in ARTLIM)M[k]=Math.min(ARTLIM[k],r6(M[k]));return M}
// 招的等級：這招的神器兩章一共幾個（含這趟）→ 5、20、50 個升 2、3、4 級。升過不退（P.mlv 記到過的最高級）
const LVN=[5,20,50],lvBy=n=>1+LVN.filter(k=>n>=k).length;
const mvN=(P,got,id)=>{let n=0;for(let L=0;L<LEVELS;L++)n+=artN(P,got,L,id);return n};
const mvLv=(P,got,id)=>Math.max(P.mlv[id]||1,lvBy(mvN(P,got,id)));
const mvNext=(P,got,id)=>{const l=mvLv(P,got,id);return l>LVN.length?null:LVN[l-1]-mvN(P,got,id)};
const gotN=s=>{let n=0;for(const o of s.got)for(const id in o)n+=o[id];return n};
// 還能掉的：沒滿、而且是帶著的招或魔彈或不是招的
const roomOf=(s,L,id)=>ART[L][id].max-artN(s.P,s.got,L,id);
const lootIds=(s,L)=>Object.keys(ART[L]).filter(id=>(!isMv(id)||id===ORB||s.P.kit.includes(id))&&roomOf(s,L,id)>0);
function pickW(s,o){let n=0;for(const q of o)n+=q[1];if(!n)return null;let r=RL.int(s,n);for(const q of o)if((r-=q[1])<0)return q[0]}
const anyArt=(s,L)=>pickW(s,lootIds(s,L).map(id=>[id,roomOf(s,L,id)])); // 這章沒滿的，按還差幾個抽；全滿＝null
// 一隻怪掉哪一種：照牠的權重抽，抽到「招」再抽是哪一招；牠的都滿了就改抽這章沒滿的
function foeArt(s,L,k){const D=ARTDROP[L][k],ids=lootIds(s,L);if(!D)return anyArt(s,L);const mv=ids.filter(isMv),o=Object.keys(D).filter(id=>ids.includes(id)).map(id=>[id,D[id]]);if(mv.length)o.push(['mv',D.mv]);
 const id=pickW(s,o);return!id?anyArt(s,L):id==='mv'?pickW(s,mv.map(q=>[q,D.fav.includes(q)?TUNE.fav:1])):id}
const howMany=(s,x)=>{x=Math.round(x*1000);return Math.floor(x/1000)+(RL.int(s,1000)<x%1000?1:0)}; // 平均 x 個；零頭用抽的（零頭 0 也照抽，亂數順序才固定）
// 給 n 個，pick 每次抽一種。同一種合成一個事件。回傳真的給了幾個
function give(cx,L,n,pick,x,y,src){const{s,ev}=cx,o={};let k=0;for(;k<n;k++){const id=pick();if(!id)break;s.got[L][id]=(s.got[L][id]||0)+1;o[id]=(o[id]||0)+1;if(roomOf(s,L,id)<=0)cx.full.push({e:'artFull',L,id})}
 if(ev)for(const id in o)ev.push({e:'art',L,id,n:o[id],have:artN(s.P,s.got,L,id),max:ART[L][id].max,x,y,src});return k}
// 撿完：招升級、更新身上的數字、剛滿的
function gained(cx){const{s,ev}=cx;let ml=null;for(const p of s.spells){const to=mvLv(s.P,s.got,p.id);if(to>p.lv){ev&&ev.push({e:'mup',id:p.id,from:p.lv,to,n:mvN(s.P,s.got,p.id)});p.lv=to;(ml||(ml={...s.P.mlv}))[p.id]=to}}if(ml)s.P={...s.P,mlv:ml};refit(s);
 if(cx.full.length){if(ev){ev.push(...cx.full);for(const L of new Set(cx.full.map(q=>q.L)))if(!lootIds(s,L).length)ev.push({e:'artAll',L})}cx.full=[]}}
// 這一步死的怪掉神器，直接進帳；往前算的假局面不抽。g＝0 的（追兵、頭目戰的小怪、召喚、分裂）不掉，頭目在過關那裡給
// 一區清光，走進去那時是黃或紅區：那一排第一次給 TUNE.ah 個，每章每排只給一次
function drop(cx){const{s,ev}=cx,D=cx.dead.filter(e=>e.g);if(s.ghost||!D.length)return;const L=s.L,dr=1+s.M.dr;s.got=s.got.map(o=>({...o}));
 for(const e of D){if(e.k==='nest'){give(cx,L,howMany(s,TUNE.gn*dr),()=>anyArt(s,L),e.x,e.y,'gate');continue}const n=howMany(s,TUNE.ad*(STAGES[L].form?TUNE.fa:1)*ENEMIES[e.k].x*(1+TUNE.ar*zoneRow(e.g-1))*(e.el?TUNE.ae:1)*dr*(e.cm||1));give(cx,L,n,()=>foeArt(s,L,e.k),e.x,e.y,'kill')}
 for(const g of new Set(D.map(e=>e.g))){const z=g-1,row=zoneRow(z),lv=s.zc[z]===null&&z!==s.map.boss&&!s.map.lock?lvOf(s,row):s.zc[z],key=L+'-'+row;if(!lv||s.P.first.includes(key)||s.en.some(e=>e.g===g)||s.far&&s.far.en.some(a=>a.some(e=>e.g===g))||!lootIds(s,L).length)continue;
  s.P={...s.P,first:[...s.P.first,key]};const q=D.filter(e=>e.g===g).pop(),h={e:'hard',L,row,lv,n:0};ev&&ev.push(h);h.n=give(cx,L,TUNE.ah,()=>anyArt(s,L),q.x,q.y,'hard')}
 gained(cx);for(const e of D)if(e.el)eliteGear(cx,e)}
function bossArt(cx,x,y){const{s}=cx,L=s.L;if(s.ghost)return;s.got=s.got.map(o=>({...o}));give(cx,L,howMany(s,TUNE.ab*(1+s.M.dr)),()=>anyArt(s,L),x,y,'boss');gained(cx);rollGear(cx,'boss',x,y)}
// 站的這一排神器幾倍；這一章還拿得到首次獎勵的排
const dropMul=s=>s.boss||s.map.lock?1:TUNE.cm[lvOf(s,rowOf(s,s.y))];
function hardRows(s){const o=[],left=leftOf(s);for(let r=0;r<ROWS;r++){if(s.P.first.includes(s.L+'-'+r))continue;const c=lvOf(s,r);for(let z=(ROWS-1-r)*3,k=0;k<3;k++,z++)if(z!==s.map.boss&&z!==s.map.start&&left[z]!==0&&(s.zc[z]===null?c:s.zc[z])>0){o.push(r);break}}return o}
// 神器總表的一章。s＝進行中的一趟（沒有給 null；死掉之後 P 已經結算過，不再加這趟的）
function artView(P,s,L){const got=s&&!s.end?s.got:null;let have=0,cap=0;const rows=Object.keys(ART[L]).map(id=>{const A=ART[L][id],m=isMv(id),old=nIn(P.art,L,id),g=nIn(got,L,id),n=old+g,locked=m&&id!==ORB&&!P.moves.includes(id)?1:0;if(!locked){have+=n;cap+=A.max}
  return{id,name:A.n,from:Object.keys(ARTRAW[L]).filter(k=>ARTRAW[L][k][id]),max:A.max,old,got:g,n,add:A.add,total:r6(n*A.add),full:n>=A.max?1:0,locked,lv:m?mvLv(P,got,id):null,next:m?mvNext(P,got,id):null,kit:m?(id===ORB||P.kit.includes(id)?1:0):null}});
 return{have,cap,pct:Math.floor(have/cap*100),rows}}
const ENEMIES={
 slime:{n:'泥怪',hp:2,d:1,x:1,t:'每步走 1 格，貼到就打'},
 bat:{n:'蝙蝠',hp:1,d:1,x:1,t:'每 2 步斜飛 1 格，斜角也咬得到'},
 wolf:{n:'狼',hp:2,d:1,x:1,t:'每步跑 2 格，2 格內就咬得到'},
 archer:{n:'骷髏弓手',hp:2,d:1,x:2,t:'同一排就瞄準，1～4 步後射整條線'},
 bomber:{n:'炸彈怪',hp:2,d:2,x:2,t:'靠近後 2～4 步爆炸 3×3；先打死牠只炸別的怪'},
 splitter:{n:'雙頭泥怪',hp:4,d:1,x:2,t:'打死裂成 2 隻泥怪'},
 golem:{n:'石像兵',hp:9,d:2,x:3,t:'每 2 步走 1 格，很硬，會擋路'},
 boar:{n:'野豬',hp:4,d:2,x:2,t:'同一排就蓄力，1～4 步後衝過整條線'},
 mage:{n:'火法師',hp:3,d:2,x:3,t:'在你腳下畫圈，2～4 步後燒 3×3'},
 shaman:{n:'巫醫',hp:3,d:1,x:3,t:'每 3 步幫附近的怪補血'},
 frog:{n:'跳蛙',hp:3,d:1,x:2,t:'每 3 步跳一次，先標落點，最遠 2 格；你躲開，牠就發呆 1 步'},
 shield:{n:'盾兵',hp:3,d:2,x:2,t:'正面擋住，幾乎打不動；繞到側面或背後打。走路時才轉向'},
 nest:{n:'怪巢',hp:10,d:0,x:6,fix:1,t:'每 4 步生 2 隻怪，打掉門才開'}, // 舊版：不會動，凍不住、推不動
 // 頭目
 mudking:{n:'泥王',hp:160,d:2,x:12,boss:1,t:'拍地打兩圈；召喚泥怪'},
 marshal:{n:'骨弩將軍',hp:160,d:2,x:12,boss:1,t:'你和牠同排或同列時，射牠那整排整列；召喚弓手'},
 tusk:{n:'獠牙巨豬',hp:1250,d:3,x:12,boss:1,t:'衝撞 3 格寬的整條路'},
 pyre:{n:'焚火巫后',hp:1800,d:3,x:12,boss:1,t:'同時燒你腳下和你前方兩塊 3×3'},
 bell:{n:'午夜鐘魔',hp:7700,d:3,x:12,boss:1,t:'敲鐘震一半的格子（棋盤狀）；放震波；召喚狼'},
};
for(const y in TYPES)for(const k of TYPES[y].k)ENEMIES[k].ty=y;
const typeOf=k=>ENEMIES[k].ty?TYPES[ENEMIES[k].ty]:null;
const nameOf=k=>k==='night'?'漫長的夜':ENEMIES[k].n;
// 每章設定：[怪, 權重, 從第幾步開始]；first＝保證在第幾步出現一隻。血、攻擊的強弱全看地段倍率（TUNE.z）
const STAGES=[
 {n:'村口',add:1,r0:45,r1:90,mix:[['slime',10,0],['bat',4,8],['frog',4,14],['shield',3,32],['archer',3,44]],first:[['bat',8],['frog',14],['shield',32],['archer',44]],end:'boss',boss:['mudking'],form:1,more:['bomber','shaman','nest']},
 {n:'枯樹林',add:1,r0:75,r1:135,mix:[['slime',10,0],['bat',4,0],['wolf',4,10],['archer',3,15],['frog',3,0],['shield',3,20],['splitter',2,30]],end:'boss',boss:['marshal']},
];
const BOOM=4; // 炸彈怪炸到別的怪：4 × 那隻炸彈怪的地段倍率，剛好清掉泥怪和弓手
const CALM={k:'slime',w:4,q:.7}; // 沒有選路，固定用原本「小路」的怪量

// ───── 形狀展開快取：id|lv|面向|位置 → 格子 ─────
const cache=new Map();
function cellsOf(id,lv,x,y,f){const key=id+lv+'|'+(at(x,y)*4+f);let c=cache.get(key);if(c)return c;
 c=[];for(const[a,b]of WEAPONS[id].s[lv-1]){const nx=x+a*DX[f]-b*DY[f],ny=y+a*DY[f]+b*DX[f];if(inb(nx,ny))c.push(at(nx,ny))}
 cache.set(key,c);return c}
// 形狀等級和傷害等級都＝這招的級數；5 級的範圍照 4 級，超過 6 級照 6 級
const shOf=w=>Math.min(MAXSH,w.sh||w.lv), dlOf=w=>w.dl||w.lv;
// 每幾步放一次。減冷卻的戒指：ringOf＝第 T 步有效的那只；s.cdr＝這一段開始時有效的那只，穿脫只影響下一段，所以放到一半的連段不會漏招或重放
const ringOf=(s,T)=>{const r=s&&s.P&&s.P.on&&s.P.on.rg;return r&&GEAR[r].cd&&T>=s.gat.rg&&needOk(s.P,r)?r:null};
const beatBy=(r,id)=>{const b=WEAPONS[id].b,c=r&&GEAR[r].cd[id];return c?Math.max(Math.min(b,TUNE.gcd),b-c):b};
const beatOf=(s,id)=>beatBy(ringOf(s,s?s.step:0),id);
// 第 T 步開的那段，這招到期幾次（間隔不是 6 的倍數時，到期的併到下一段開頭；槍減到 4 步時，有的段放 2 次）
const dueAt=(s,id,T)=>{const b=beatBy(T<=s.step?s.cdr:ringOf(s,T),id);return Math.floor(T/b)-Math.floor((T-GAP[0])/b)};
// 連段：每 6 步開一段，那一步到期的招先法術後武器、各照格子順序，一步放一招；到期 2 次的排在最後再放一次。第 T 步開的段，第 i 招在第 T+i 步放（最多 5 招＋槍多 1 次＝6 步，下一段開始前一定放完）
// 整段都用步數算，不另外記排隊；at＝這招在第幾步加進來，已經開始的那段不算它（所以不會有招被擠掉或放兩次）
function chainAt(s,T){if(T%GAP[0])return[];const L=s.weapons.filter(w=>w.id!==ORB&&T>(w.at||0)&&dueAt(s,w.id,T)>0).sort((p,q)=>(KIND[p.id]?1:0)-(KIND[q.id]?1:0));return[...L,...L.filter(w=>dueAt(s,w.id,T)>1)]}
const castAt=(s,step)=>{const i=step%GAP[0],L=chainAt(s,step-i);return i<L.length?{w:L[i],i,L}:null};
// 連星戒：每 v 步多一發，排在原本不發的步（v＝3 排第 1 步，6、12 排第 4 步）
const ringOrb=s=>{const n=s&&s.P&&s.P.on?has(s,'orbring'):0;return n?GEAR.orbring.v[n-1]:0},orbMore=s=>{const v=ringOrb(s);return v?GAP[2]/v:0};
const orbAt=(s,step)=>{if(step%GAP[2]!==ORB_AT){const v=ringOrb(s);if(!v||step%v!==(v===GAP[2]?1:4))return false}return!castAt(s,step)};
const firesAt=(s,id,step)=>{if(id===ORB)return orbAt(s,step);const c=castAt(s,step);return!!c&&c.w.id===id};
// 還有幾步放（1＝下一步；算進排隊）。魔彈＝下一次輪到它、沒被連段擋掉的那一步。身上沒有這招回 0
function nextIn(s,id){if(!s.weapons.some(w=>w.id===id))return 0;for(let k=1;k<=GAP[1]*2+GAP[0];k++){if(id===ORB){if(orbAt(s,s.step+k))return k}else{const c=castAt(s,s.step+k);if(c&&c.w.id===id)return k}}return 0}
const countdown=nextIn;
// 間隔變長，每下傷害乘幾倍。火、毒改成多留，不乘；魔彈把被連段擋掉的次數也補回來（orbFill 算好放在 w.k）
const FILL=1.2; // 實戰補償：一下變重、次數變少，打死小怪時溢出的傷害變多，照比例乘還是比原本慢（普通玩家通關多 3 趟）；火、毒、地雷的總效果本來就一樣，不補
const gapOf=w=>{const d=WEAPONS[w.id];return d.stay?1:(w.id===ORB&&w.k||d.b/d.b0)*(w.id==='mine'?1:FILL)};
function orbFill(W,c){const o=W.find(w=>w.id===ORB);if(o){const g=c&&c.P&&c.P.on.rg,r=g&&has(c,g)?g:null,q={weapons:W.map(w=>({id:w.id})),step:0,gat:noWait(),P:{...(c?c.P:{}),on:{...noGear(),rg:r}}},m=r==='quickbolt'?36:r==='heavyring'?60:GAP[1]; // m＝幾步一輪
 let n=0;for(let k=1;k<=m;k++)if(orbAt(q,m+k))n++;o.k=m/WEAPONS[ORB].b0*(1+orbMore(q))/Math.max(1,n)}return W}
const frontOf=(f,x,y,ex,ey)=>(ex-x)*DX[f]+(ey-y)*DY[f];
function nearTargets(s,w,x,y,f,more=0){const o=[],sc=w.id===ORB?has(s,'starcrown'):0,r=sc?GEAR.starcrown.v[sc-1]:WEAPONS[w.id].r;for(const e of s.en)if(e.hp>0&&(r?cheb(e.x,e.y,x,y)<=r:frontOf(f,x,y,e.x,e.y)>=0))o.push(e);
 o.sort((p,q)=>(abs(p.x-x)+abs(p.y-y))-(abs(q.x-x)+abs(q.y-y))||p.i-q.i);const n=WEAPONS[w.id].c[shOf(w)-1]+more,t=[];for(const e of o){if(blocked(s.rocks,x,y,e.x,e.y))continue;t.push(e);if(t.length>=n)break}return t}
// 從 (x,y) 中心到 (a,b) 中心拉直線：線穿過任何一格牆、石頭＝擋住。只擦到角的不算；同一個角兩邊都是牆就算（鑽不過去）
function blocked(R,x,y,a,b){const dx=a-x,dy=b-y,ax=abs(dx),ay=abs(dy),sx=Math.sign(dx),sy=Math.sign(dy);if(ax+ay<2)return false;let P=null;for(const c of R){const i=(c%W-x)*(sx||1),j=(((c/W)|0)-y)*(sy||1);if(i<0||j<0||i>ax||j>ay||(!i&&!j)||(i===ax&&j===ay))continue;
  const v=2*(ax*j-ay*i);if(abs(v)<ax+ay)return true;if(abs(v)===ax+ay){const k=(i+j)*2+(v>0?1:0);P=P||[];if(P.includes(k^1))return true;P.push(k)}}return false}
// 給畫面用：某把武器在某位置、面向會打到哪些格
function footprint(s,w,x=s.x,y=s.y,f=s.f){const a=targetCells(s,w,x,y,f),G=gearCells(s,w,x,y,f),o=G.length?[...new Set([...a,...G.flatMap(q=>q.c)])]:a;return o.filter(c=>!s.rocks.includes(c)||WEAPONS[w.id].k!=='drop')}
// 開火會打到的格：最近幾隻型＝那幾隻站的格（爆炎再加周圍 8 格，每格只算一次，所以每隻怪最多受 1 次）
function targetCells(s,w,x,y,f){const d=WEAPONS[w.id];if(d.k!=='near')return cellsOf(w.id,shOf(w),x,y,f);const t=nearTargets(s,w,x,y,f);if(!d.splash)return t.map(e=>at(e.x,e.y));
 const o=new Set();for(const e of t)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(inb(e.x+i,e.y+j))o.add(at(e.x+i,e.y+j));return[...o]}
// 傷害＝（招本身＋齊射加成）×攻擊倍率（s.dm）×這招的神器倍率（s.M.w），乘完取整。超過 4 級：4 級的傷害 ×（1＋TUNE.lvx×超過幾級）
// 魔彈第 1 級：第 1 排的泥怪挨 2.5 下的血量（跟著 TUNE.hp 走，所以怎麼調都是 2～3 發倒）；升級照 d 的倍數加，不吃 wp
const orb0=()=>ENEMIES.slime.hp*HPK.all*HP_MUL*TUNE.hp/2.5;
const dOf=(id,lv)=>{const d=WEAPONS[id].d,l=Math.min(MAXLV,lv),up=1+TUNE.lvx*Math.max(0,lv-MAXLV);return id===ORB?orb0()*d[l-1]*up:!d[0]?0:d[0]*Math.pow(d[l-1]/d[0],TUNE.wp)*up};
const baseDmg=(s,id,lv)=>R(dOf(id,lv)*s.dm*(s.M.w[id]||1));
// 齊射：同一段連段有 2 招以上，每招都多加「這段所有招的齊射點數總和」。1～4 級算 1、3、5、7 點
const salvoLv=w=>2*Math.min(4,w.lv)-1;
const salvoOf=(s,fire)=>fire.length<2?0:TUNE.sv*fire.reduce((n,w)=>n+salvoLv(w),0);
// 一次開火每下多少（已經乘上間隔變長的倍率）。留在地上會跳很多次的（火），齊射只加三分之一
function fireDmg(s,w,add){const df=WEAPONS[w.id];return R((dOf(w.id,dlOf(w))+(df.k==='drop'&&df.g!=='mine'?add/3:add))*s.dm*(s.M.w[w.id]||1)*(w.m||1)*gapOf(w))}

// ───── 永久 P 和一趟 s ─────
// P（可存 JSON）：art 以前存的神器（每章一個物件）、moves 學會的招（照學到的先後，沒有上限，不含魔彈）、kit 帶的招（最多 KITMAX）、mlv 每招到過的最高級、first 拿過首次獎勵的「章-排」、orb 有沒有魔彈（只有測試會設 0）、open 打開到第幾章、runs 結束了幾趟、log 每趟紀錄、b1／won 第幾趟打倒第 1／第 2 章頭目；bag 有哪些暗金裝 {id:星}、on 六個部位穿哪件、pity 幾隻強怪沒掉暗金裝了
const newP=()=>({v:32,orb:1,art:Array.from({length:LEVELS},()=>({})),moves:[],kit:[],mlv:{},first:[],on:noGear(),bag:{},pity:0,open:1,runs:0,log:[],b1:0,won:0});
// 開一趟：同 P＋同章＋同種子，結果完全相同。s.P 一律整個換新的，不改舊的
function startRun(P,L,seed){
 const s={v:26,seed:seed|0,rng:(seed|0)^0x3b9aca07,phase:'play',step:0,L,L0:L,t:0,x:VX,y:HOLD,f:0,run:0,P,got:P.art.map(()=>({})),st:{n:P.moves.length,lv:Object.fromEntries([ORB,...P.moves].map(id=>[id,mvLv(P,null,id)]))},M:null,xpR:0,learnt:[],zc:[],dm:1,dm0:1,hp:0,mhp:0,found:0,deep:0,met:0,big:0,clr:[],lq:[],offer:null,end:null,rollT:0,gat:noWait(),cdr:null,g:{dbl:0,dblCd:0,run:0,rd:-1,chg:0,cT:-1,wait:0},
  xp:0,lv:1,need:need(1),xpAll:0,tot0:0,mhp0:0,lowAt:0,bossR:0,redT:0,stk:null,hpL:[],by:null,spells:fresh(P),weapons:[],en:[],nid:1,loot:[],traps:[],marks:[],haz:[],rocks:[],bud:0,
  kills:0,best:0,most:0,hurtBy:{},dmgBy:{},taken:0,lkD:0,lkN:0,res:null}; // gat 六個部位各從第幾步起生效；cdr 這一段連段開始時有效的減冷卻戒指；g 裝備的記號：dbl 存著的雙放用到第幾步、dblCd 第幾步起等才存得到、run／rd 同一個方向連走幾格／哪個方向、chg 衝鋒存了沒、cT 第幾步開的那段連段正在吃衝鋒加成、wait 連續等幾步了；got 這趟撿的神器；st 這趟開頭學會幾招、各招幾級；M 神器合計倍率；xpR 經驗零頭（百分之幾點）；learnt 這趟學過的學招點；zc 每區走進去那時的顏色；dm0 這趟開頭的攻擊；tot0 這趟開頭的總傷害；mhp0 這趟開頭的血；lowAt 第幾步起血低於四成；bossR 碰到魔王時牠的血是總傷害幾倍；redT 走進過太強的區；stk 卡住了沒 {why,at 第幾步}；hpL 最近 6 步的血比例；by 最後被誰打；L0 從哪一章開始；deep 走到最深＝章×8＋排；met 進過頭目區；big 最大一下；lq 等著要學的地點
 refit(s);s.hp=s.mhp;head(s);startLevel(s,L);if(!P.runs)opening(s);if(!P.moves.length){s.lq=['start'];next(s,null)}return s}
// 記下這趟開頭的數字
function head(s){s.tot0=statsOf(s).total;s.mhp0=s.mhp;s.dm0=s.dm;s.gk0=gearK(s)}
// 全新的一局。opts.pick＝起手招（可以給 1～5 招，測試用）；opts.P＝接著某個永久狀態；opts.L＝從哪一章
function newGame(seed,opts={}){const P=opts.P||newP();return startRun(opts.pick?{...P,moves:opts.pick.slice(),kit:opts.pick.slice(0,KITMAX)}:P,opts.L||0,seed)}
const nextSeed=s=>(Math.imul(s.seed^Math.imul(s.step+1,0x9E3779B1),1597334677)+s.P.runs)|0;
// 結算一趟。轉生（died=0）：撿到的神器全留。死掉：每種留一半（往上取）。招等級、學會的招都不退
const fresh=(P,got)=>[...(P.orb?[ORB]:[]),...P.kit].map(id=>({id,lv:mvLv(P,got,id)})); // 身上的招：魔彈在最前面
function settle(s,died){const P={...s.P},run=P.runs+1,got=s.got.map(o=>({...o})),kept=got.map(o=>{const q={};for(const id in o)q[id]=died?Math.ceil(o[id]/2):o[id];return q}),A=mulOf(P.art),N=s.M;
 P.art=P.art.map((a,L)=>{const q={...a};for(const id in kept[L])q[id]=(q[id]||0)+kept[L][id];return q});P.runs=run;const B=mulOf(P.art),atk=[A.atk,B.atk],hp=[A.hp,B.hp],gk=[s.gk0||1,gearK({...s,P,step:0,gat:noWait(),M:B,got:s.got.map(()=>({})),spells:fresh(P),lv:1})];
 P.log=[...P.log,{L:s.L0,deep:s.deep,met:s.met,clr:s.clr,steps:s.step,got,kept,atk,hp,gk,kills:s.kills,lv:s.lv,d0:s.tot0,d1:statsOf(s).total,stk:s.stk?s.stk.why:null,by:s.by,bossR:s.bossR,low:died&&s.lowAt?s.step-s.lowAt:0,end:died?'死掉':s.clr.length&&s.phase==='clear'?'打倒頭目':'轉生'}];
 const Q={P,step:0,gat:noWait()},q=rate(B,gearSum(Q),fresh(P),1,Q),peak={atk:N.atk,hp:N.hp};
 const ups=[ORB,...s.P.moves].map(id=>({id,from:s.st.lv[id]||1,to:mvLv(s.P,s.got,id)})).filter(q=>q.to>q.from),learned=s.P.moves.slice(s.st.n).map(id=>({id,kit:s.P.kit.includes(id)?1:0}));
 return{P,info:{died:died?1:0,run,got,kept,ups,learned,atk,hp,gk,peak,full:peak,d0:s.tot0,d1:q.total,h0:s.mhp0,h1:q.mhp,by:died?s.by:null,deep:s.deep,steps:s.step,kills:s.kills,big:s.big}}}
// 按轉生之前給畫面看：{got 撿到的, kept 留下的, atk,hp 神器倍率 [這趟開頭, 下一趟開頭], peak 結束前一刻的倍率, d0,d1 這趟和下一趟開頭的總傷害, h0,h1 血, by 被誰打死, deep 最深, …}。deadLook＝現在死掉會變怎樣。都不改 s
const rebornLook=s=>settle(s,0).info,deadLook=s=>settle(s,1).info;
// 卡住了沒：on＝這趟有沒有卡住過（變成 on 就保持到這趟結束）；why＝hit 打不動｜hp 撐不住；got＝這趟撿幾個神器；gain＝現在轉生，攻和血平均變幾倍。純讀，不改 s
const nowMul=s=>{const a=mulOf(s.P.art);return{atk:[a.atk,s.M.atk],hp:[a.hp,s.M.hp]}};
const gainOf=s=>{const{atk:a,hp:h}=nowMul(s);return Math.round(Math.sqrt(a[1]/a[0]*(h[1]/h[0]))*100)/100};
const stuck=s=>({on:!!s.stk,why:s.stk?s.stk.why:null,got:gotN(s),gain:gainOf(s),...nowMul(s),get dmg(){const q=settle(s,0).info;return q.d1/q.d0}});
// 一般打一下多少（oldSum 同樣：換回原本的間隔算，分區顏色、打不打得動才不會因為間隔變長就變）＝自選招各打一下的平均；魔彈是保底，不拉低平均（還沒選招時才用魔彈算）
function oneHit(q){let t=0,n=0;for(const w of q.weapons)if(w.id!==ORB){t+=q.dmg[w.id]/gapOf(w);n++}return n?t/n:q.weapons.length?oldSum(q):0}
function oldSum(q){let t=0;for(const w of q.weapons)t+=q.dmg[w.id]/gapOf(w);return t}
// 身邊 4 步內醒著的怪，平均要打幾下；頭目另外算
function hitsOf(s){const d=oneHit(statsOf(s));if(!d)return{foe:0,boss:0};let a=0,k=0,b=0;for(const e of s.en){if(e.hp<=0||e.k==='nest')continue;if(ENEMIES[e.k].boss)b=Math.max(b,e.hp/d);else if(!e.sl&&abs(e.x-s.x)+abs(e.y-s.y)<=4){a+=e.mh/d;k++}}return{foe:k?a/k:0,boss:b}}
// 每步算完看一次。最近 5 步內至少掉 2 次、而且比 5 步前少＝一直掉
function watch(s,ev){if(s.ghost)return;if(s.hp>=s.mhp*.4)s.lowAt=0;else if(!s.lowAt)s.lowAt=s.step;if(!s.redT&&!s.boss&&!s.map.lock&&lvOf(s,rowOf(s,s.y))>1){s.redT=s.step;ev&&ev.push({e:'red'})}
 s.hpL=[...s.hpL,s.hp/s.mhp].slice(-6);if(s.stk||s.phase!=='play'||gotN(s)<TUNE.sg)return;const L=s.hpL,h=hitsOf(s);let n=0;for(let i=1;i<L.length;i++)if(L[i]<L[i-1])n++;
 const why=h.foe>TUNE.sh||h.boss>TUNE.sb?'hit':s.hp<s.mhp*TUNE.sl&&n>=2&&L[L.length-1]<L[0]?'hp':null;if(!why)return;s.stk={why,at:s.step};ev&&ev.push({e:'stuck',why,got:gotN(s),gain:gainOf(s),...nowMul(s)})}
// ───── 去哪裡打 ─────
// 這一章第 row 排的一般怪：平均血、最痛一下（都已乘地段倍率）
const ROWK=new Map();function rowFoe(L,row){const mu=mulAt(L,row),t=row*LAST/(ROWS-1),st=STAGES[L],fm=st.form?formOf(L,row):[];let a=0,w=0,p=0;for(const[k,g,m]of fm.length?fm.map(k=>[k,1,0]):[...st.mix,[CALM.k,CALM.w,0]])if(t>=m){a+=hpOf(k,mu)*g;w+=g;p=Math.max(p,(ENEMIES[k].d+st.add)*mu*TUNE.U*TUNE.at)}return{hp:a/w,d:p}}
// 照現在的強度，那一排是 0 綠（輕鬆）1 黃（剛好）2 紅（太強）；k＝怪再強幾倍（強怪區）
function lvOf(s,row,q=statsOf(s),k=1){const n=oneHit(q);if(!n)return row?2:1;const f=rowFoe(s.L,row),h=f.hp*k/n,p=f.d*k*(1-s.M.df)/q.mhp;return h<=TUNE.gh&&p<=TUNE.gp?0:h<=TUNE.sh&&p<=TUNE.yp?1:2}
// 打得了魔王嗎；血是總傷害的幾倍
const bossX=(s,q=statsOf(s))=>hpOf(STAGES[s.L].boss[0],TUNE.b[s.L])/Math.max(1,oldSum(q));
const bossOk=(s,q=statsOf(s))=>bossX(s,q)<=TUNE.bz&&(ENEMIES[STAGES[s.L].boss[0]].d+STAGES[s.L].add)*TUNE.b[s.L]*TUNE.U*TUNE.at*(1-s.M.df)/q.mhp<=TUNE.bp;
const zoneRow=z=>ROWS-1-((z/3)|0);
// 走過的區還剩幾隻怪（沒走過＝null）。畫面看得到的才給
function leftOf(s){if(s.left)return s.left;const o=s.far?s.far.en.map(e=>e.length):new Array(ZN).fill(0);for(const e of s.en)if(!e.nx)o[zoneAt(e.x+s.cx,e.y+s.cy)]++;return o.map((n,z)=>s.seen[z]?n:null)}
const DIR8=['上','右上','右','右下','下','左下','左','左上'];
// 現在該去哪裡：zone 哪一區；to 世界座標的目標格；dir [右幾格,下幾格]＝照走得到的路先往哪邊；at 八個方向的字；why 理由；lv 那區 0 綠 1 黃 2 紅；boss 1＝指魔王。只用玩家看得到的東西，不改 s
// 這一章還沒學的學招點（這一章的招都會了就沒有；每趟重新算）；nextLearn＝下一招去哪拿 {n 第幾招, L, row}，從這一章找起
const learnPool=(s,L)=>MOVES.filter(id=>!s.P.moves.includes(id)&&WHEN[id]<=1+L); // 這一章的學招點還有哪些招可以學
const learnLeft=s=>learnPool(s,s.L).length?s.map.learn.filter(q=>!s.learnt.includes(s.L+'-'+q.row)):[];
function nextLearn(s){for(const L of[...Array(LEVELS).keys()].sort((a,b)=>(a!==s.L)-(b!==s.L)||a-b))if(learnPool(s,L).length)for(const row of LEARN_ROWS)if(!s.learnt.includes(L+'-'+row))return{n:s.P.moves.length+1,L,row};return null}
function guide(s){const m=s.map,q=statsOf(s),X=s.cx+s.x,Y=s.cy+s.y,row=rowOf(s,s.y),here=zoneAt(X,Y),lv=[...Array(ROWS)].map((_,r)=>lvOf(s,r,q)),g=m.g;let zone=m.boss,why='打得贏頭目了',boss=1,to=null;
 const el=m.z.map(k=>k==='chest'),ev=lv.map((_,r)=>lvOf(s,r,q,ELITE)),zl=z=>(el[z]?ev:lv)[zoneRow(z)],more=z=>['','，黃色區，神器 '+TUNE.cm[1]+' 倍','，紅色區，神器 '+TUNE.cm[2]+' 倍'][lv[zoneRow(z)]];
 if(s.boss)why='頭目就在這裡';else if(row>=6)why='頭目就在前面';else if(!bossOk(s,q)){boss=0;const lp=learnLeft(s).find(q=>lv[q.row]<2),left=leftOf(s),w=walkField(g,[wat(X,Y)]),far=z=>w[wat(...mid(m,z))],val=z=>el[z]&&left[z]!==0&&zl(z)===0?2.5:left[z]===null?1.5:left[z]>1?2:0;let b=-1,bv=-1e9;
  for(let z=0;z<ZN;z++){if(z===m.boss)continue;const r=zoneRow(z),k=val(z);if(!k||zl(z)>1)continue;const v=r*100+k*10-Math.min(80,far(z))*.4+(z===here&&k===2?9:0);if(v>bv){bv=v;b=z}}
  if(lp){b=lp.z;why='學第 '+(s.P.moves.length+1)+' 招';to=[lp.x,lp.y]}
  else if(b<0){for(let z=0;z<ZN;z++)if(z!==m.boss&&val(z)){const v=-zoneRow(z)*100-far(z)*.4+(z===here?9:0);if(v>bv){bv=v;b=z}}if(b<0)b=m.boss;why='下面清完了，往上試'+(b===m.boss?'':more(b))}
  else{const k=zl(b);why=(k?'打得動':'很輕鬆')+(el[b]&&!k?'，有強怪，掉得多':left[b]===null?'，還沒去過':'，還有 '+left[b]+' 隻怪')+more(b)}zone=b}
 const gt=s.boss?null:gateOf(s);if(gt&&(zoneRow(zone)>gt.row||zone===gt.z&&!to)){zone=gt.z;boss=0;to=[gt.x,gt.y];why='拆掉怪巢，門才會開'} // 舊版：要去的地方在門後面（或怪巢就在那區）→ 先去拆
 if(!to&&boss){const e=s.en.find(e=>e.m);to=e?[e.x+s.cx,e.y+s.cy]:[(ZX[zone%3][0]+ZX[zone%3][1])>>1,ZY[0][1]]}
 if(!to){let d=1e9;for(const e of s.en)if(e.hp>0&&zoneAt(e.x+s.cx,e.y+s.cy)===zone){const v=abs(e.x-s.x)+abs(e.y-s.y);if(v<d){d=v;to=[e.x+s.cx,e.y+s.cy]}}to=to||mid(m,zone)}
 const D=walkField(g,[wat(...to)]);let x=X,y=Y;for(let i=0;i<9&&(x!==to[0]||y!==to[1]);i++){let k=-1,v=D[wat(x,y)];for(let d=0;d<4;d++){const a=x+DX[d],c=y+DY[d];if(a>=0&&c>=0&&a<WW&&c<WH&&D[wat(a,c)]<v){v=D[wat(a,c)];k=d}}if(k<0){x=to[0];y=to[1];break}x+=DX[k];y+=DY[k]}
 const dx=x-X,dy=y-Y,n=dx||dy?DIR8[((Math.round(Math.atan2(dx,-dy)/(Math.PI/4))%8)+8)%8]:'這裡';return{zone,to,dir:[dx,dy],at:n,why,lv:boss?bossOk(s,q)?1:2:lv[zoneRow(zone)],boss,el:el[zone]?1:0}}
// 一區中間附近能站的格
function mid(m,z){const cx=(ZX[z%3][0]+ZX[z%3][1])>>1,cy=(ZY[(z/3)|0][0]+ZY[(z/3)|0][1])>>1;for(let r=0;r<4;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const c=m.g[wat(cx+i,cy+j)];if(c==='.'||c==='?')return[cx+i,cy+j]}return[cx,cy]}
const spLv=(s,id)=>{for(const p of s.spells)if(p.id===id)return p.lv;return 0};
const elsOf=(s,id)=>[id];
// 學一招：記進 P；帶的招沒滿就直接帶上、這趟馬上能用，滿了只收著。at＝在哪裡學的。回傳有沒有帶上
function take(s,id,at){const on=s.P.kit.length<KITMAX?1:0;s.P={...s.P,moves:[...s.P.moves,id],kit:on?[...s.P.kit,id]:s.P.kit};if(at!=='start')s.learnt=[...s.learnt,at];if(on){s.spells=[...s.spells,{id,lv:mvLv(s.P,s.got,id),at:s.step}];refit(s)}if(at==='start')head(s);if(!learnPool(s,s.L).length)s.map={...s.map,learn:[]};return on}/*起手招算進開頭*/
// 換招：整組換成 ids。只有這一章還沒走任何一步時可以。null＝可以
function kitWhy(s,ids){return s.phase!=='play'||s.t!==0?'time':!Array.isArray(ids)||ids.length>KITMAX||new Set(ids).size!==ids.length||ids.some(id=>!s.P.moves.includes(id))?'ids':null}
function kitDo(s,ids,ev){s.P={...s.P,kit:ids.slice()};s.spells=fresh(s.P,s.got).map(p=>({...p,at:s.step}));refit(s);if(!s.step)head(s);ev&&ev.push({e:'kit',ids:s.P.kit})}
// 這幾招裡有哪些連動：[法術, 武器, 1＝2 倍｜0＝裂甲多 30%]
function pairsOf(ids){const o=[];for(const a of MOVES)if(ST_OF[a]&&ids.includes(a))for(const b of MOVES)if(KIND[b]&&ids.includes(b)){if(a==='bombard')o.push([a,b,0]);else if(LINK[KIND[b]].includes(ST_OF[a]))o.push([a,b,1])}return o}
const ST_HAT={pz:'stormcrown',bn:'flamehorn',ic:'frosthelm',ck:'siegehelm',ub:'siegehelm'};
const stLen=(s,w)=>{const h=s&&s.P?ST_HAT[ST_OF[w]]:null,v=h?has(s,h):0;return(ST.len[w]||ST.steps)+(v?GEAR[h].v[v-1]:0)}; // 這一招給的狀態留幾步（頭盔會加長）
// 這一下吃不吃連動：武器的傷害種類對到怪身上的狀態＝2 倍，同時有兩種也只算一次
const linkOf=(s,e,w)=>{const k=KIND[w];return k&&LINK[k].some(q=>e[q]>0)?ST.link:1};
const statusOf=e=>ST_KEYS.filter(k=>e[k]>0).map(k=>({k,n:STATUS[k].n,left:e[k]}));
const namesOf=L=>L.map(id=>WEAPONS[id].n).join('、');
// 每招的說明：武器寫傷害種類和打誰 2 倍；法術寫給什麼狀態、誰打它 2 倍
function descOf(id,s){const k=KIND[id],q=ST_OF[id];
 if(k)return KIND_N[k]+'：打'+LINK[k].map(x=>STATUS[x].n).join('、')+'的怪 '+ST.link+' 倍（配'+namesOf(LINK[k].map(x=>STATUS[x].by))+'）';
 if(!q)return'';const n=stLen(s,id),A=ARMS.filter(a=>LINK[KIND[a]].includes(q));
 return'給'+STATUS[q].n+' '+n+' 步：'+STATUS[q].t+(A.length?'。'+namesOf(A)+'打它 '+ST.link+' 倍':'')}
// 這一章會出現的怪
function foesOf(L){const st=STAGES[L];return[...st.mix.map(m=>({k:m[0]})),...(st.more||[]).map(k=>({k})),...st.boss.map(k=>({k,boss:1}))]}
// 開場的怪：只有新的一局第 1 關。正前方 3 格一隻、右邊 4 格一隻；被石頭佔住就找離目標最近的空格（同距離取格子編號小的），不落在玩家 2 格內。不抽亂數
function opening(s){for(const[tx,ty,lo,hi]of[[s.x,s.y-3,3,99],[s.x+4,s.y,4,5]]){let b=-1,bd=1e9;for(let c=0;c<N;c++){const x=c%W,y=(c/W)|0,m=abs(x-s.x)+abs(y-s.y),d=abs(x-tx)+abs(y-ty);if(d>=bd||cheb(x,y,s.x,s.y)<=2||m<lo||m>hi||s.rocks.includes(c)||s.en.some(e=>e.x===x&&e.y===y))continue;b=c;bd=d}if(b>=0)s.en.push(mk(s,'slime',b%W,(b/W)|0))}}
const KNOB={many:1.9};
function need(l){const a=TUNE.need;return l<=3?a[l-1]:Math.round(a[2]+a[3]*(l-3))}
function dist(s){const d=new Int8Array(N).fill(-1),q=[at(s.x,s.y)];const R=s.rocks;for(let i=0;i<R.length;i++)d[R[i]]=-2;d[q[0]]=0;
 for(let h=0;h<q.length;h++){const c=q[h],x=c%W,y=(c/W)|0,v=d[c]+1;
  if(x>0&&d[c-1]===-1){d[c-1]=v;q.push(c-1)}if(x<W-1&&d[c+1]===-1){d[c+1]=v;q.push(c+1)}if(y>0&&d[c-W]===-1){d[c-W]=v;q.push(c-W)}if(y<H-1&&d[c+W]===-1){d[c+W]=v;q.push(c+W)}}
 d.n=q.length;return d}
// ───── 舊版 陣型（只有 STAGES 有 form 的那章） ─────
// 樣板：最下面一行朝玩家進來的缺口，可左右翻。s 泥怪 b 蝙蝠 f 跳蛙 S 盾兵 A 弓手 B 炸彈怪 M 巫醫 N 怪巢
const FK={s:'slime',b:'bat',f:'frog',S:'shield',A:'archer',B:'bomber',M:'shaman',N:'nest'},GUARD=['shield','archer','shaman']; // GUARD：守在原位不追人（hd）；盾兵被人貼到側面才離隊
const FORM=[
 [['....s....','..s.s.s..','.s.s.s.s.','....s.s..'],['.s.s.s.s.','..s...s..','.s.s.s.s.'],['..sss....','..sss....','.....sss.','......s..']], // 1 泥怪群：箭頭、方陣、兩團
 [['..f...f..','....f....','..f...f..'],['....f....','.f.....f.','...f.f...'],['.f.......','..f.f....','.....f.f.']], // 2 跳蛙坑
 [['..b...b..','.........','.s..b....'],['....b....','..b...s..','....b....'],['.b.....b.','....s....','....b....']], // 3 守巢的外圍
 [['..A.A.A..','..S.S.S..'],['...A.A...','..S...S..','...S.S...'],['.A.A.....','.S.S.A...','.....S...']], // 4 盾弓陣：一字、尖角、斜線
 [['..s.s.s..','...B.B...','..s.s.s..'],['.s.sss.s.','...B.B...','....s....'],['..ss.....','..sB.....','.....Bs..','.....ss..']], // 5 炸彈窩
 [['....M....','..b...b..','...s.s...'],['..b.M.b..','.........','....b....'],['.b..M....','.........','...b.b...']], // 6 巫醫帶隊
 [['...A.....','.f.....f.','...S.S...'],['....M....','..B......','..S.S.S..'],['..A...A..','...S.S...','....B....']], // 7 混合：盾弓＋跳蛙、盾＋巫醫＋炸彈、盾弓＋炸彈
];
const NESTF=[['...b.b...','....N....','..s...s..','..b...b..'],['...b.b...','....N....','..M...M..','..b...b..']]; // 兩道關口的怪巢區
const LASTN=4; // 第 8 排頭目區以外，每區照舊表隨機放幾隻
const GATES=[2,5],NEST={every:4,n:2,max:10,part:4,heal:.2,kinds:['slime','bat']}; // GATES：哪幾排有怪巢（從 0 數）；NEST：每幾步生幾隻、場上最多幾隻、每步最多掉血的幾分之一、巫醫一次補它幾成、輪流生哪幾種
const gateOf=s=>(s.map.gates||[]).find(q=>!q.open)||null; // 現在擋路的那道門
const formOf=(L,row)=>{const o=[],g=GATES.indexOf(row);if(row<FORM.length)for(const t of g<0?FORM[row]:[NESTF[g]])for(const ch of t.join(''))if(FK[ch])o.push(FK[ch]);return o}; // 那排有哪些怪，用來算難度顏色；有關口的排算怪巢那一區
// 一個樣板放進第 z 區：d 朝向（0上1右2下3左）、mi 左右翻；o 是還空著的格，位置被佔就挪到最近的空格。回傳 [怪, 世界格]
function layout(T,z,o,d,mi,at0){const X=ZX[z%3],Y=ZY[(z/3)|0];let ci=(T.length-1)>>1,cj=4,c0=[(X[0]+X[1])>>1,(Y[0]+Y[1])>>1];if(at0){ci=T.findIndex(t=>t.includes('N'));cj=T[ci].indexOf('N');c0=at0}const out=[],L=[];
 T.forEach((t,i)=>[...t].forEach((ch,j)=>{if(FK[ch])L.push([ch==='N'?0:1,i,j,FK[ch]])}));L.sort((p,q)=>p[0]-q[0]||p[1]-q[1]||p[2]-q[2]);
 for(const[,i,j,k]of L){const a=i-ci,b=(j-cj)*mi,x=c0[0]+DX[d]*a-DY[d]*b,y=c0[1]+DY[d]*a+DX[d]*b;let w=-1,v=1e9;for(let n=0;n<o.length;n++){const q=abs(o[n]%WW-x)+abs(((o[n]/WW)|0)-y);if(q<v){v=q;w=n}}if(w>=0)out.push([k,o.splice(w,1)[0]])}return out}
// 怪巢倒了：門開、它的怪全倒（照樣給經驗和神器）、掉一批神器
function gateFall(cx){const{s,ev}=cx;for(const e of cx.dead.slice()){if(e.k!=='nest'||!e.ns)continue;const q=(s.map.gates||[]).find(q=>q.n===e.ns);if(!q||q.open)continue;
  for(const o of s.en)if(o.ns===q.n&&o.hp>0){o.hp=0;o.b=o.bd=0;die(cx,o,'gate')}s.marks=s.marks.filter(m=>m.ns!==q.n);
  if(s.far){const gone=s.far.en.flat().filter(o=>o.ns===q.n);if(gone.length){s.far={...s.far,en:s.far.en.map(a=>a.filter(o=>o.ns!==q.n))};for(const o of gone)if(!o.nx){cx.xp+=ENEMIES[o.k].x;cx.dead.push({...o,hp:0,cm:e.cm,x:Math.max(0,Math.min(W-1,o.x-s.cx)),y:Math.max(0,Math.min(H-1,o.y-s.cy))})}}}
  const g=s.map.g.split('');for(const c of q.cells)g[c]='.';s.map={...s.map,g:g.join(''),gates:s.map.gates.map(p=>p===q?{...p,open:1}:p)};setRocks(s);ev&&ev.push({e:'gate',n:q.n,row:q.row,x:e.x,y:e.y,cells:q.cells})}}
// 怪巢生怪：先在旁邊標格子，下一步才冒出來。不抽亂數，往前算的假局面也照做
function brood(cx){const{s,occ,ev}=cx;for(const e of cx.brood||[]){if(e.hp<=0)continue;let n=s.marks.filter(m=>m.ns===e.ns).length;for(const o of s.en)if(o.ns===e.ns&&o.nx)n++;if(s.far)for(const a of s.far.en)for(const o of a)if(o.ns===e.ns&&o.nx)n++;
  const z=zoneAt(e.x+s.cx,e.y+s.cy),o=[];for(let r=1;r<3;r++){const a=[];for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const x=e.x+i,y=e.y+j,c=at(x,y);if(Math.max(abs(i),abs(j))!==r||!inb(x,y)||occ[c]||(x===s.x&&y===s.y)||s.rocks.includes(c)||!inRoom(z,x+s.cx,y+s.cy)||s.marks.some(m=>m.x===x&&m.y===y))continue;a.push([x,y])}const k=a.length?(s.step*5)%a.length:0;o.push(...a.slice(k),...a.slice(0,k))}
  const c=[];for(let i=0;i<NEST.n&&n<NEST.max&&o.length&&s.en.length+s.marks.length<62;i++,n++){const[x,y]=o.splice(i&&o.length>3?3:0,1)[0];s.marks.push({x,y,k:NEST.kinds[i%NEST.kinds.length],nx:1,ns:e.ns});c.push(at(x,y))}if(c.length)ev&&ev.push({e:'brood',id:e.i,x:e.x,y:e.y,cells:c})}}
// ───── 大地圖 ─────
const zoneAt=(X,Y)=>((Y/ZH)|0)*3+((X/ZW)|0), wat=(X,Y)=>Y*WW+X;
const ZX=[[0,10],[12,20],[22,32]],ZY=Array.from({length:ROWS},(_,i)=>[i?i*ZH+1:0,i*ZH+ZH-1]); // 每欄、每排扣掉牆以後的範圍。牆在 x＝11、21，y＝10、20…70
const inRoom=(z,X,Y)=>{const a=ZX[z%3],b=ZY[(z/3)|0];return X>=a[0]&&X<=a[1]&&Y>=b[0]&&Y<=b[1]};
// 這關的怪總量（照 舊版 的出怪速度 × 60 步），各區的怪都從這裡分
const crowd=s=>{const st=STAGES[s.L];return(st.r0+st.r1)/2*LAST/100*CALM.q*KNOB.many};
// 世界上每一格到最近的起點要幾步（只有牆、石頭擋路）；g 是 2640 個字的地圖，'?' 是沒看過，當作能走
function walkField(g,src){const d=new Int16Array(WW*WH).fill(999),q=new Int16Array(WW*WH);let n=0;for(const c of src)if(d[c]){d[c]=0;q[n++]=c}
 for(let i=0;i<n;i++){const c=q[i],x=c%WW,v=d[c]+1;for(let k=0;k<4;k++){if(k===3?x===0:k===1&&x===WW-1)continue;const m=c+(k===0?-WW:k===1?1:k===2?WW:-1);if(m<0||m>=WW*WH||d[m]<=v)continue;const ch=g.charCodeAt?g.charCodeAt(m):g[m].charCodeAt(0);if(ch!==46&&ch!==63)continue;d[m]=v;q[n++]=m}}return d}
// 起點到第 3 排至少 2 條不共用區的路，每條路上都有強怪區或怪群區
function forked(link,z){const P=[],go=p=>{const a=p[p.length-1];if(zoneRow(a)>=2){if(p.slice(1).some(i=>z[i]==='chest'||z[i]==='camp'))P.push(p.slice(1));return}for(const[x,y]of link){const b=x===a?y:y===a?x:-1;if(b>=0&&!p.includes(b))go([...p,b])}};go([START]);return P.some((a,i)=>P.some((b,j)=>j>i&&!a.some(c=>b.includes(c))))}
// 一關的地圖：g 每格一個字（. 地 # 牆 o 石頭）；z 每區種類；boss 頭目區；chests 一律空的（舊版 沒有寶箱）；doors 頭目區的缺口格；best 起點走到頭目區要幾步
function genMap(s){for(let tr=0;tr<4000;tr++){
  const g=new Array(WW*WH).fill('.');for(let y=0;y<WH;y++)g[wat(11,y)]=g[wat(21,y)]='#';for(let y=ZH;y<WH;y+=ZH)for(let x=0;x<WW;x++)g[wat(x,y)]='#';
  const boss=RL.int(s,3),start=START,link=[],E=[],up=[...Array(ZN).keys()],root=i=>up[i]===i?i:root(up[i]),gaps=[],doors=[];
  for(let z=0;z<ZN;z++){if(z%3<2)E.push([z,z+1]);if(z<ZN-3)E.push([z,z+3])}RL.shuffle(s,E);
  const isB=e=>e[0]===boss||e[1]===boss,GT=STAGES[s.L].form?GATES:[],over=e=>GT.some(r=>(zoneRow(e[0])>r)!==(zoneRow(e[1])>r));let any=0;
  // 先讓頭目區以外的 23 區連成一片，再替頭目區開 1 個以上的入口；多的牆六成開缺口
  for(const e of[...E.filter(e=>!isB(e)&&!over(e)),...E.filter(e=>!isB(e)&&over(e)),...E.filter(isB)]){ // 舊版：同一段（關口之間）的區先連成一片，門關著也走得到怪巢
   const[a,b]=e;let open=RL.int(s,5)<3;if(isB(e)){if(!any){any=1;open=true}}else if(root(a)!==root(b)){up[root(a)]=root(b);open=true}if(!open)continue;link.push(e);
   const side=b===a+1,R=side?ZY[(a/3)|0]:ZX[a%3],p=R[0]+1+RL.int(s,R[1]-R[0]-3),w=side?(a%3?21:11):((a/3)|0)*10+10;
   for(let i=0;i<3;i++){const c=side?wat(w,p+i):wat(p+i,w);g[c]='.';gaps.push(c);if(isB(e))doors.push(c)}}
  const S0=[SX,SY],nearGap=(x,y,r)=>gaps.some(c=>cheb(c%WW,(c/WW)|0,x,y)<=r),wallAt=(x,y)=>x<0||y<0||x>=WW||y>=WH||g[wat(x,y)]==='#';
  // 石頭：彼此不相鄰、離缺口 2 格以上，離牆剛好 1 格的不放（免得斜飛的蝙蝠卡住）
  for(let z=0;z<ZN;z++){if(z===boss)continue;const X=ZX[z%3],Y=ZY[(z/3)|0],n=s.L===0?6:5;
   for(let i=0;i<n;i++){const x=X[0]+RL.int(s,X[1]-X[0]+1),y=Y[0]+RL.int(s,Y[1]-Y[0]+1);let bad=nearGap(x,y,2)||cheb(x,y,S0[0],S0[1])<3;for(let d=0;d<4;d++)if(!wallAt(x+DX[d],y+DY[d])&&wallAt(x+DX[d]*2,y+DY[d]*2))bad=true;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)if(!wallAt(x+k,y+j)&&g[wat(x+k,y+j)]==='o')bad=true;if(!bad)g[wat(x,y)]='o'}}
  const room=[];for(let Y=ZY[0][0];Y<=ZY[0][1];Y++)for(let X=ZX[boss][0];X<=ZX[boss][1];X++)room.push(wat(X,Y));
  const ds=walkField(g,[wat(...S0)]),db=walkField(g,room),best=db[wat(...S0)],on=new Set();for(let c=0;c<WW*WH;c++)if(ds[c]+db[c]===best)on.add(zoneAt(c%WW,(c/WW)|0));
  const all=RL.shuffle(s,[...Array(ZN).keys()].filter(z=>z!==boss&&z!==start)),off=all.filter(z=>!on.has(z));if(best>=999||off.length<CHESTS-2||best<60)continue; // 至少 4 個強怪區不在最短路上
  const zs=off.slice(0,CHESTS-2);zs.push(...all.filter(z=>!zs.includes(z)).slice(0,2));const z=new Array(ZN).fill('camp');z[boss]='boss';z[start]='start';for(const i of zs)z[i]='chest';for(const i of all.filter(i=>!zs.includes(i)).slice(0,GT.length?0:EMPTIES))z[i]='empty';
  if(!forked(link,z))continue;
  // 學招點：第 3、5 排各 1 個，放在不是頭目區的一區，四周沒石頭、離缺口 2 格以上
  const learn=[];for(const r of LEARN_ROWS){const o=[];for(let q=0;q<3;q++){const i=(ROWS-1-r)*3+q;if(i===boss)continue;const X=ZX[q],Y=ZY[ROWS-1-r];for(let y=Y[0]+2;y<=Y[1]-2;y++)for(let x=X[0]+2;x<=X[1]-2;x++){let ok=!nearGap(x,y,2);for(let j=-1;j<=1&&ok;j++)for(let k=-1;k<=1;k++)if(g[wat(x+k,y+j)]!=='.')ok=false;if(ok)o.push([x,y,i])}}if(!o.length)break;const[x,y,i]=o[RL.int(s,o.length)];learn.push({x,y,z:i,row:r})}
  if(learn.length<LEARN_ROWS.length)continue;
  // 舊版 怪巢：那一排不是強怪區的一區，四周沒石頭、離缺口 2 格以上、離學招點 4 格以上，挑離區中間最近的格；先不選有學招點的區
  const gates=[];for(const r of GT){let p=null;for(const i of RL.shuffle(s,[0,1,2].map(q=>(ROWS-1-r)*3+q)).sort((a,b)=>learn.some(q=>q.z===a)-learn.some(q=>q.z===b))){if(z[i]==='chest')continue;const X=ZX[i%3],Y=ZY[(i/3)|0],mx=(X[0]+X[1])>>1,my=(Y[0]+Y[1])>>1;let v=1e9;for(let y=Y[0]+2;y<=Y[1]-2;y++)for(let x=X[0]+2;x<=X[1]-2;x++){const w=abs(x-mx)+abs(y-my);if(w>=v||nearGap(x,y,2)||learn.some(q=>cheb(q.x,q.y,x,y)<4))continue;let ok=true;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)if(g[wat(x+k,y+j)]!=='.')ok=false;if(ok){v=w;p=[x,y,i]}}if(p)break}
   if(!p)break;const wy=(ROWS-1-r)*ZH,cells=[];for(let x=0;x<WW;x++)if(g[wat(x,wy)]==='.')cells.push(wat(x,wy));gates.push({n:gates.length+1,row:r,z:p[2],x:p[0],y:p[1],cells,open:0})}
  if(gates.length<GT.length)continue;for(const q of gates)for(const c of q.cells)g[c]='#';
  return{g:g.join(''),z,boss,start,chests:[],learn,doors,best,shut:0,gates}}
 throw Error('排不出地圖')}
// 放怪：全部睡著，一次放好，清完不再長。強怪區的怪比較強（el=1，地段倍率 ×ELITE）
function populate(s){const m=s.map,st=STAGES[s.L],md=CALM,E=[...Array(ZN)].map(()=>[]);
 const put=(z,k,o,to)=>{if(!o.length&&to===undefined)return;const c=to===undefined?o.splice(RL.int(s,o.length),1)[0]:to,e=mk(s,k,c%WW,(c/WW)|0);if(m.z[z]==='chest'){e.el=1;e.mu=r6(e.mu*ELITE);e.hp=e.mh=hpOf(k,e.mu)}e.sl=1;e.g=z+1;E[z].push(e);return e};
 const cells=z=>{const X=ZX[z%3],Y=ZY[(z/3)|0],o=[];for(let y=Y[0];y<=Y[1];y++)for(let x=X[0];x<=X[1];x++)if(m.g[wat(x,y)]==='.'&&!m.learn.some(q=>q.x===x&&q.y===y))o.push(wat(x,y));return o};
 if(st.form){const g=m.g.split('');for(const q of m.gates)for(const c of q.cells)g[c]='.';const D=walkField(g,[wat(SX,SY)]); // 每區面向「從起點過來最近的缺口」
  for(let r=0;r<ROWS;r++){const T=FORM[r]?RL.shuffle(s,[0,1,2]):null;for(let q=0;q<3;q++){const z=(ROWS-1-r)*3+q;if(z===m.boss||z===m.start)continue;const o=cells(z);if(!T){for(let i=0;i<LASTN;i++)put(z,roll(s,st,md,r*LAST/(ROWS-1)),o);continue}
   const X=ZX[q],Y=ZY[ROWS-1-r],gt=m.gates.find(p=>p.z===z);let d=2,v=999;const see=(x,y,k)=>{if(x<0||y<0||x>=WW||y>=WH||g[wat(x,y)]!=='.')return;if(D[wat(x,y)]<v){v=D[wat(x,y)];d=k}};for(let x=X[0];x<=X[1];x++){see(x,Y[1]+1,2);see(x,Y[0]-1,0)}for(let y=Y[0];y<=Y[1];y++){see(X[1]+1,y,1);see(X[0]-1,y,3)}
   layout(gt?NESTF[gt.n-1]:FORM[r][T[q]],z,o,d,RL.int(s,2)?1:-1,gt?[gt.x,gt.y]:null).forEach(([k,c],i)=>{const e=put(z,k,o,c);if(gt)e.ns=gt.n;if(GUARD.includes(k))e.hd=1;if(k==='shield')e.f=d;if(k==='frog')e.q=i%3})}}
  s.far={en:E,loot:[...Array(ZN)].map(()=>[])};return}
 const pool=[];for(let z=0;z<ZN;z++){const d=DEN[m.z[z]];if(!d||z===m.boss)continue;const o=cells(z),n=Math.min(45,Math.max(m.z[z]==='empty'?2:4,Math.round(crowd(s)*d)));
  for(let i=0;i<n;i++)put(z,roll(s,st,md,(ROWS-1-((z/3)|0))*LAST/(ROWS-1)),o);if(m.z[z]==='camp')pool.push([z,o])}
 pool.reverse();(st.first||[]).forEach(([k],i)=>{const[z,o]=pool[i%pool.length];put(z,k,o)}); // 第 1 關保證每種怪都有，近的怪群先放
 s.far={en:E,loot:[...Array(ZN)].map(()=>[])}}
const camOf=(s,X,Y)=>s.map.lock?[s.cx,s.cy]:s.boss||inRoom(s.map.boss,X,Y)?[s.map.boss*ZW,0]:[Math.max(0,Math.min(WW-W,X-VX)),Math.max(0,Math.min(WH-H,Y-HOLD))]; // 頭目戰鎖在頭目區
let RKg='',RK=new Map();function setRocks(s){const o=[],g=s.map.g,k=s.cx*WH+s.cy;if(g!==RKg){RKg=g;RK=new Map()}const h=RK.get(k);if(h){s.rocks=h.slice();return}for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=g[wat(s.cx+x,s.cy+y)];if(c!=='.'&&c!=='?')o.push(at(x,y))}RK.set(k,o);s.rocks=o.slice()}
const isWall=(s,x,y)=>s.map.g[wat(s.cx+x,s.cy+y)]==='#';
// 把畫面裡、但還收在 far 的拿出來。只看和畫面重疊的區
function load(s){if(!s.far)return;let en=s.far.en,gm=s.far.loot;const inV=o=>o.x>=s.cx&&o.y>=s.cy&&o.x<s.cx+W&&o.y<s.cy+H;
 for(let r=(s.cy/ZH)|0;r<=((s.cy+H-1)/ZH|0);r++)for(let c=(s.cx/ZW)|0;c<=((s.cx+W-1)/ZW|0);c++){const z=r*3+c;
  if(en[z].some(inV)){if(en===s.far.en)en=en.slice();for(const e of en[z])if(inV(e))s.en.push({...e,x:e.x-s.cx,y:e.y-s.cy});en[z]=en[z].filter(e=>!inV(e))}
  if(gm[z].some(inV)){if(gm===s.far.loot)gm=gm.slice();for(const q of gm[z])if(inV(q))s.loot.push({...q,x:q.x-s.cx,y:q.y-s.cy});gm[z]=gm[z].filter(q=>!inV(q))}}
 if(en!==s.far.en||gm!==s.far.loot)s.far={en,loot:gm}}
function startLevel(s,L){
 s.L=L;s.t=0;if(SLOT.some(k=>s.gat[k]>s.step)){s.gat=noWait();refit(s)}s.run=0;s.en=[];s.loot=[];s.traps=[];s.marks=[];s.haz=[];s.bud=0;
 s.idle=0;s.bt=0;s.boss=null;s.nr=0;s.far=null; // idle＝幾步沒進新的區、沒殺怪；bt 頭目戰第幾步；boss 頭目是誰；nr 頭目預告過幾次
 s.map=genMap(s);s.seen=new Array(ZN).fill(0);s.open=[];s.zc=new Array(ZN).fill(null); // seen 走過的區；zc 走進去那時的顏色
 s.cx=s.cy=0;s.x=SX;s.y=SY;if(!learnPool(s,L).length)s.map.learn=[];populate(s);const[a,b]=camOf(s,SX,SY);s.cx=a;s.cy=b;s.x-=a;s.y-=b;setRocks(s);load(s);s.seen[s.map.start]=1;
 s.phase='play'}
// 測試用的空場：地圖全空、畫面鎖住不動、不冒追兵也不碰頭目區。改傳入的 state
const NODOOR=[];function flat(s,cx=11,cy=0){s.map={g:'.'.repeat(WW*WH),z:new Array(ZN).fill('empty'),boss:1,start:START,chests:[],learn:[],doors:NODOOR,best:0,shut:0,gates:[],lock:1};s.cx=cx;s.cy=cy;s.far=null;s.seen=new Array(ZN).fill(1);s.open=[];s.zc=new Array(ZN).fill(null);s.nr=NEAR.length;s.rocks=[];return s}
// 到頭目區邊上還有幾格
const bossDist=s=>{const X=s.cx+s.x,Y=s.cy+s.y,a=ZX[s.map.boss],b=ZY[0];return Math.max(0,a[0]-X,X-a[1])+Math.max(0,Y-b[1])};
// 找路的進度（畫面和 AI 共用）：舊版 加 row 第幾排（1～8）；gate1、gate2 兩道關口破了沒（1／0，沒有關口的章 null）；bossDown 這章頭目倒了沒；nest 現在要拆的怪巢在哪（世界座標，dir 離玩家幾格），沒有＝null。zone 現在在哪區；zones 走過的區的種類（沒走過是 null，頭目區和強怪區一開始就知道）；dir 頭目在哪個方向（格數）；boss 離頭目區幾格；hunt 再幾步冒追兵
function progress(s){const X=s.cx+s.x,Y=s.cy+s.y,m=s.map,a=ZX[m.boss];return{zone:zoneAt(X,Y),px:X,py:Y,zones:m.z.map((k,z)=>s.seen[z]||z===m.boss||k==='chest'?k:null),seen:s.seen,bossZone:m.boss,dir:[(a[0]+a[1])/2-X,4.5-Y],boss:bossDist(s),k:STAGES[s.L].boss[0],arena:!!s.boss,hunt:HUNT-s.t,idle:s.idle,row:rowOf(s,s.y)+1,gate1:(m.gates||[])[0]?m.gates[0].open:null,gate2:(m.gates||[])[1]?m.gates[1].open:null,bossDown:s.clr.includes(s.L)?1:0,nest:(q=>q&&{n:q.n,x:q.x,y:q.y,dir:[q.x-X,q.y-Y]})(gateOf(s))}}
// 玩家移動後：畫面跟過去。畫面座標全部平移；出畫面的怪和裝備收進 far（地上的火、地雷、出怪標記出了畫面就沒了）
function follow(cx){const{s,occ,ev}=cx,X=s.cx+s.x,Y=s.cy+s.y,was=bossDist(s),[a,b]=camOf(s,X,Y),dx=a-s.cx,dy=b-s.cy;
 if(dx||dy){const on=o=>inb(o.x,o.y),gone=[];cx.dx=dx;cx.dy=dy;s.cx=a;s.cy=b;s.x-=dx;s.y-=dy;
  for(const e of s.en){e.x-=dx;e.y-=dy;if(!on(e))gone.push(e)}
  const sh=o=>o.map(q=>({...q,x:q.x-dx,y:q.y-dy})),lo=sh(s.loot),out=lo.filter(q=>!on(q));
  if(s.far&&(gone.length||out.length)){const en=s.far.en.slice(),gm=s.far.loot.slice();
   for(const e of gone){const x=e.x+a,y=e.y+b,z=zoneAt(x,y);if(e.k==='bomber'||e.k==='boar'||e.k==='frog')e.a=0;en[z]=en[z].concat({...e,x,y})}
   for(const q of out){const x=q.x+a,y=q.y+b,z=zoneAt(x,y);gm[z]=gm[z].concat({...q,x,y})}s.far={en,loot:gm}}
  if(gone.length)s.en=s.en.filter(on);s.loot=lo.filter(on);s.traps=sh(s.traps).filter(on);s.marks=sh(s.marks).filter(on);
  const cs=c=>{const o=[];for(const q of c){const x=q%W-dx,y=((q/W)|0)-dy;if(inb(x,y))o.push(at(x,y))}return o};
  s.haz=s.haz.filter(h=>!gone.some(e=>e.i===h.id)).map(h=>{const o={...h,c:cs(h.c)};if(h.p)o.p=cs(h.p);return o}).filter(h=>h.c.length);
  load(s);setRocks(s);occ.fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
  ev&&ev.push({e:'cam',dx,dy,gone:gone.map(e=>e.i)})}
 const z=zoneAt(X,Y);if(s.zc[z]===null&&!s.ghost&&!s.map.lock&&z!==s.map.boss){s.zc=s.zc.slice();s.zc[z]=lvOf(s,zoneRow(z))}if(!s.seen[z]){s.seen=s.seen.slice();s.seen[z]=1;s.idle=0;ev&&ev.push({e:'zone',z,k:s.map.z[z]})}
 if(!s.map.lock){const r=rowOf(s,s.y),k=s.L+'-'+r;if(s.L*ROWS+r>s.deep){s.deep=s.L*ROWS+r;s.t=Math.min(s.t,1)}if(s.map.learn.some(q=>q.x===X&&q.y===Y)&&learnPool(s,s.L).length&&!s.learnt.includes(k)&&!s.lq.includes(k))s.lq=[...s.lq,k]} // 走到學招點那一格：這一步算完就停下來學招
 const d=bossDist(s);while(s.nr<NEAR.length&&d<=NEAR[s.nr]){ev&&ev.push({e:'near',n:NEAR[s.nr],k:STAGES[s.L].boss[0]});s.nr++}}
// 走進頭目區：關入口、開打。不抽亂數，往前算的假局面也照做
function enter(cx){const{s,occ,ev}=cx;if(s.boss||s.map.lock||!inRoom(s.map.boss,s.cx+s.x,s.cy+s.y))return;
 for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.marks=[];s.haz=[];occ.fill(null);s.bud=0;s.far=s.far&&{en:s.far.en.map(()=>[]),loot:s.far.loot.map(()=>[])};
 const g=s.map.g.split('');for(const c of s.map.doors)g[c]='#';s.map={...s.map,g:g.join(''),shut:1};setRocks(s);s.traps=s.traps.filter(t=>!s.rocks.includes(at(t.x,t.y)));s.loot=s.loot.filter(t=>!s.rocks.includes(at(t.x,t.y)));
 s.met=1;s.bossR=Math.round(bossX(s)*10)/10;s.boss=STAGES[s.L].boss[0];const e=mk(s,s.boss,5,3);e.m=1;e.z=1;s.en.push(e);occ[at(5,3)]=e;ev&&ev.push({e:'shut'},{e:'boss',k:s.boss,id:e.i,x:5,y:3})}

// ───── 複製（手寫，比 JSON 快） ─────
function clone(s){const o={...s};o.spells=s.spells.map(p=>({...p}));o.weapons=s.weapons.map(w=>({...w}));o.en=s.en.map(e=>({i:e.i,k:e.k,mu:e.mu||1,x:e.x,y:e.y,hp:e.hp,mh:e.mh,a:e.a,z:e.z,m:e.m,f:e.f||0,q:e.q||0,b:e.b||0,bd:e.bd||0,bw:e.bw||0,c:e.c||0,sl:e.sl||0,g:e.g||0,el:e.el||0,nx:e.nx||0,hd:e.hd||0,ns:e.ns||0,pz:e.pz||0,bn:e.bn||0,ic:e.ic||0,ub:e.ub||0,ck:e.ck||0,pd:e.pd||0})); // pz 麻痺、bn 灼燒、ic 結冰、ub 失衡、ck 裂甲：各還剩幾步；pd＝麻痺還欠一次「攻擊晚 1 步」 // b＝還會燒幾步、bd 每步幾點、bw 哪招點的，c＝破防了（硬殼怪是殼裂），f＝盾兵面向，mu＝地段倍率（出生在哪一排），q＝還有幾步不能攻擊，sl＝睡著，g＝第幾區的怪（從 1 起；0＝不掉神器），el＝強怪，nx＝追兵和怪巢生的（不給經驗），hd＝守陣不追人，ns＝第幾道關口的怪（怪巢倒了跟著倒）
 o.loot=s.loot.slice();o.traps=s.traps.map(e=>({...e}));o.marks=s.marks.map(e=>({...e}));o.haz=s.haz.map(e=>({...e}));o.hurtBy={...s.hurtBy};o.dmgBy={...s.dmgBy};return o}

// 翻滾落點：2 格外在場內、不是石頭、沒有怪；中間那格不是石頭（可以有怪）。回傳 null＝可以翻，不然是原因
function rollBlock(s,d){const x=s.x+DX[d]*2,y=s.y+DY[d]*2;if(!inb(x,y))return'out';if(s.rocks.includes(at(x-DX[d],y-DY[d]))||s.rocks.includes(at(x,y)))return'rock';return s.en.some(e=>e.hp>0&&e.x===x&&e.y===y)?'foe':null}
// 抽 n 招沒學過、照 WHEN 這時候可以出的；不夠 n 招就有幾招出幾招。往前算的假局面不抽（不能偷看）
const deal=(s,n)=>s.ghost?[]:RL.shuffle(s,MOVES.filter(id=>!s.P.moves.includes(id)&&WHEN[id]<=whenOf(s.lq[0]))).slice(0,n);
const opens=(s,t)=>Array.from({length:s.P.open},(_,L)=>({t,L}));
// 不花步數、隨時能做的：轉生（play、clear）、穿、脫。不放進 legalActions；step 都收。換招 {t:'kit',ids} 組合太多，這裡也不列，用 kitWhy 問
const freeActions=s=>[...(s.phase==='play'?opens(s,'re'):[]),...[...Object.keys(s.P.bag).map(id=>({t:'wear',id})),...SLOT.map(k=>({t:'off',k}))].filter(a=>!gearWhy(s,a))];
function legalActions(s){
 if(s.phase==='learn')return s.offer.map(id=>({t:'key',id}));
 if(s.phase==='dead')return opens(s,'go');
 if(s.phase==='clear')return[...(s.L<LEVELS-1?[{t:'next'}]:[]),...opens(s,'re')]; // 打倒頭目：接著走進下一章，或轉生
 const o=[];for(let d=0;d<4;d++){const x=s.x+DX[d],y=s.y+DY[d];if(inb(x,y)&&!s.rocks.includes(at(x,y)))o.push({t:'m',d})}if(s.rollT<=0)for(let d=0;d<4;d++)if(!rollBlock(s,d))o.push({t:'d',d});o.push({t:'w'});return o} // 等一定在最後
const GEAR_A=['wear','off'];
function can(s,a){if(!a)return false;if(a.t==='kit')return!kitWhy(s,a.ids);if(GEAR_A.includes(a.t))return!gearWhy(s,a);if(a.t==='re')return(s.phase==='play'||s.phase==='clear')&&a.L>=0&&a.L<s.P.open&&a.L%1===0;return legalActions(s).some(b=>b.t===a.t&&b.d===a.d&&b.L===a.L&&b.id===a.id)}
function step(s,a){if(!can(s,a))throw Error('不合法的操作 '+JSON.stringify(a));
 const o=clone(s),ev=[];apply(o,a,ev);return{state:o,events:ev}}

// ───── 主流程：直接改 s（AI 往前算也用這個） ─────
function apply(s,a,ev){
 if(a.t==='key'){const at=s.lq[0];s.lq=s.lq.slice(1);const kit=take(s,a.id,at);s.offer=null;ev&&ev.push({e:'key',id:a.id,at,kit});next(s,ev);return}
 if(a.t==='kit'){kitDo(s,a.ids,ev);return}
 if(GEAR_A.includes(a.t)){gearDo(s,a,ev);return}
 if(a.t==='re'||a.t==='go'){const q=a.t==='re'?settle(s,0):{P:s.P,info:s.end},n=startRun(q.P,a.L,nextSeed(s));for(const k of Object.keys(s))delete s[k];Object.assign(s,n);ev&&ev.push({e:'reborn',L:a.L,info:q.info});return}
 if(a.t==='next'){startLevel(s,s.L+1);s.deep=Math.max(s.deep,s.L*ROWS);ev&&ev.push({e:'go',L:s.L});return}
 const occ=new Array(N).fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
 const cx={s,ev,occ,dead:[],kills:0,hurt:0,dx:0,dy:0,xp:0,full:[],xn:new Map(),dm:{},G:SLOT.some(k=>s.P.on[k])},M0=s.M;
 s.step++;s.t++;if(s.rollT>0)s.rollT--;if(s.step%GAP[0]===0)s.cdr=ringOf(s,s.step);
 if(cx.G)for(const k of SLOT)if(s.P.on[k]&&s.gat[k]===s.step){refit(s);ev&&ev.push({e:'gearOn',k,id:s.P.on[k]})} // 換上去走夠步數了
 // 1 玩家
 if(a.t==='m'){const nx=s.x+DX[a.d],ny=s.y+DY[a.d],o=occ[at(nx,ny)];
  s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;
  if(o){s.run=0;walked(cx,-1,a.d);ev&&ev.push({e:'bump',x:nx,y:ny});hit(cx,o,R(s.dm),'bump')}
  else{const x=s.x,y=s.y;s.x=nx;s.y=ny;follow(cx);walked(cx,1,a.d,x-cx.dx,y-cx.dy)}}
 else if(a.t==='d'){ // 翻滾：移 2 格，這一步怪直接打不到；落地那格是紅的照樣扣
  const x=s.x,y=s.y,o=occ[at(x+DX[a.d],y+DY[a.d])];s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;s.x=x+DX[a.d]*2;s.y=y+DY[a.d]*2;s.rollT=rollOf(s)-1;cx.roll=1;follow(cx);
  ev&&ev.push({e:'roll',x:x-cx.dx,y:y-cx.dy,tx:s.x,ty:s.y,over:o?o.i:null});if(has(s,'swiftboot'))glow(cx,'swiftboot');walked(cx,2,a.d,x-cx.dx,y-cx.dy)}
 else{s.run=0;walked(cx,0)}
 // 2 身上在燒的先燒一下（這一步才點著的從下一步算起），再開火
 for(const e of s.en.filter(e=>e.b>0))if(e.b>0&&e.hp>0){e.b--;ev&&ev.push({e:'burn',id:e.i,x:e.x,y:e.y,n:e.bd,left:e.b});hit(cx,e,e.bd,e.bw,{dot:1});if(e.hp>0&&!e.b)e.bd=0}
 const now=castAt(s,s.step),orb=orbAt(s,s.step)?s.weapons.find(w=>w.id===ORB):null;
 // 衝鋒靴：存著的話，這一段連段從現在起剩下的招全部加成（g.cT＝哪一段在加成）；落單的魔彈不吃；一招都沒帶時才給下一發魔彈。站樁袍：存著的話，下一招放兩次（魔彈不算）
 const T0=now?s.step-now.i:-1,cv=cx.G&&(now?s.g.chg||s.g.cT===T0:s.g.chg&&s.weapons.every(w=>w.id===ORB))?has(s,'charge'):0,cm=cv?1+GEAR.charge.v[cv-1]:1,up=w=>cm>1?{...w,m:cm}:w;let used=0;
 const shoot=(w,cs,d,els)=>{const T=[];cx.dm[w.id]=d;for(const c of cs){const e=occ[c];if(e&&e.hp>0){if(cx.G)T.push({e,x:e.x,y:e.y,pz:e.pz>0,ic:e.ic>0,bn:e.bn>0});cast(cx,e,d,w.id,els,1)}}return T};
 // 魔彈：這一步有連段的招就不打；不參加齊射（不加別人、也不被加），chain 的 n 是 0；沒有目標就不出手，也不記事件
 if(orb){const cs=targetCells(s,orb,s.x,s.y,s.f);if(cs.length){const d=fireDmg(s,up(orb),0),more=cx.G?gearCells(s,orb):[];used=1;ev&&ev.push({e:'fire',w:ORB,cells:cs,d,els:[ORB],chain:{i:0,n:0}});const T=shoot(orb,cs,d,[ORB]);if(cx.G)gearHit(cx,orb,T,cs,more,0);blow(cx)}}
 if(now){ // 一步最多一招；chain＝這段的第 i 招、共 n 招（從 1 數）
  const w=now.w,add=salvoOf(s,[...new Set(now.L)]),chain={i:now.i+1,n:now.L.length},dv=cx.G&&s.g.dbl>=s.step?has(s,'stillrobe'):0,dbl=dv?GEAR.stillrobe.v[dv-1]:0;used=1;
  if(ev&&!now.i&&chain.n>1)ev.push({e:'salvo',n:chain.n,add});
  {const df=WEAPONS[w.id],els=elsOf(s,w.id),d=fireDmg(s,up(w),add);
   if(dbl)setG(s,{dbl:0,dblCd:s.step+TUNE.sr});
   if(df.k==='drop'){const er=w.id==='trail'&&cx.G?has(s,'emberrod'):0,cs=cellsOf(w.id,shOf(w),s.x,s.y,s.f),life=df.life[shOf(w)-1]+(er?GEAR.emberrod.v[er-1]:0);cx.dm[w.id]=d;
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,life,els,chain});
    for(const c of cs)lay(s,c,{g:df.g,d,t:life,w:w.id,els});
    if(cx.G){for(const q of gearCells(s,w)){const k=q.id==='emberheart'?GEAR.emberheart.v[has(s,'emberheart')-1]:1;for(const c of q.c)lay(s,c,{g:df.g,d:R(d*k),t:life,w:w.id,els},k<1);proc(cx,q.id,q.c,null,w.id)}
     if(dbl)twice(cx,w,cs.map(c=>occ[c]),cs,dbl)}
   }else{const more=cx.G?gearCells(s,w):[];if(cx.G&&w.id==='bombard')pull(cx,w);const cs=targetCells(s,w,s.x,s.y,s.f);
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,els,chain});
    const T=shoot(w,cs,d,els);if(cx.G)gearHit(cx,w,T,cs,more,dbl);
    blow(cx);
    }}
 }
 if(cv&&used){if(s.g.chg)setG(s,{chg:0,run:0,cT:T0});proc(cx,'charge',[at(s.x,s.y)],null)}
 // 3 地上的東西
 for(const t of s.traps){if(t.g==='mine'){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}else{const e=occ[at(t.x,t.y)];if(e&&e.hp>0){if(t.els)cast(cx,e,t.d,t.w,t.els,0,t.ex);else hit(cx,e,t.d,t.w)}}t.t--}
 blow(cx);shatter(cx);again(cx); // 冰裂、連斬：這一步各處理一次
 // 4 預告的攻擊落地
 resolveHaz(cx);
 // 5 敵人
 sear(cx); // 灼燒：輪到怪的時候先扣血
 if(s.hp>0)enemies(cx);
 shatter(cx);wear(s); // 怪的回合過完，身上的狀態各少 1 步
 if(s.hp>0&&s.t>NIGHT&&s.t%3===0){const n=R(s.mhp/HP0),real=Math.min(n,s.hp);s.hp-=n;s.taken+=n;cx.last=nameOf('night');s.by='night';s.hurtBy.night=(s.hurtBy.night||0)+n;ev&&ev.push({e:'hurt',n,real,k:'night',x:s.x,y:s.y})}
 for(const t of s.traps)if(t.g==='mine'&&t.t>0){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}
 s.traps=s.traps.filter(t=>t.t>0);
 const down=s.en.find(e=>e.m&&e.hp<=0);if(down)ev&&ev.push({e:'down',k:down.k,id:down.i,x:down.x,y:down.y});
 gateFall(cx);s.en=s.en.filter(e=>e.hp>0);if(a.t==='w'&&s.hp>0&&s.step>=s.g.dblCd&&has(s,'stillrobe'))setG(s,{dbl:s.step+TUNE.sr}); // 站樁袍：等完這一步才存
 if(s.hp>0){if(cx.kills&&s.M.hk)heal(s,Math.floor(s.mhp*s.M.hk*cx.kills),ev,'hk');if(cx.xp){const v=cx.xp*(100+Math.round(s.M.xp*100))+s.xpR;s.xpR=v%100;addXp(s,Math.floor(v/100),ev)}}
 drop(cx);const stat=()=>{const a=M0,b=s.M;if(ev&&(a.atk!==b.atk||a.hp!==b.hp))ev.push({e:'stat',atk:[a.atk,b.atk],hp:[a.hp,b.hp]})}; // 神器：死掉的那一步也算
 if(cx.kills>s.best)s.best=cx.kills;if(s.en.length>s.most)s.most=s.en.length;
 if(s.hp<=0){stat();s.hp=0;s.phase='dead';s.res={win:false,reason:'被'+cx.last+(cx.last===nameOf('night')?'拖死':'打死'),stage:s.L+1};if(!s.ghost){const q=settle(s,1);s.P=q.P;s.end=q.info}ev&&ev.push({e:'over',info:s.end});return}
 // 6 出怪
 spawn(cx);
 // 7 過關
 if(s.boss&&!s.en.some(e=>e.m)){const L=s.L;s.loot=[];
  for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.haz=[];s.marks=[];s.traps=[];s.clr=[...s.clr,L];s.lq=[];
  const run=s.P.runs+1,first=L?!s.P.won:!s.P.b1;s.P={...s.P,open:Math.max(s.P.open,Math.min(LEVELS,L+2)),b1:s.P.b1||(L===0?run:0),won:s.P.won||(L===LEVELS-1?run:0)};
  bossArt(cx,down?down.x:s.x,down?down.y:s.y);ev&&ev.push({e:'clear',L,first:first?1:0,won:L===LEVELS-1?1:0});heal(s,Math.ceil(s.mhp*.35),ev);stat();s.phase='clear';return}
 stat();next(s,ev);if(!s.ghost)watch(s,ev)}
// 有等著要學的地點就停下來 3 選 1，不然繼續走
function next(s,ev){if(s.lq.length&&MOVES.some(id=>!s.P.moves.includes(id)&&WHEN[id]<=whenOf(s.lq[0]))){s.offer=deal(s,OFFER);s.phase='learn';ev&&ev.push({e:'learn',at:s.lq[0],offer:s.offer,kit:s.P.kit.length<KITMAX?1:0});return}s.lq=[];s.phase='play'}
// 推（dir 1）或吸（dir −1）：以 (cx0,cy0) 為中心移 1 格；後面有東西、出界、石頭、玩家就不動。頭目不動
// 怪被推開、吸走、換位置之後，牠放的紅格：盾兵的取消，炸彈怪的跟著牠走
function hazFollow(s,e){if(e.k==='shield')s.haz=s.haz.filter(h=>h.id!==e.i);
 if(e.k==='bomber')for(const h of s.haz)if(h.id===e.i){h.c=[];for(let j=e.y-1;j<=e.y+1;j++)for(let i=e.x-1;i<=e.x+1;i++)if(inb(i,j))h.c.push(at(i,j))}}
function shove(cx,x0,y0,dir,list){const{s,occ,ev}=cx,m=e=>cheb(e.x,e.y,x0,y0);
 for(const e of list.filter(e=>e.hp>0&&!ENEMIES[e.k].boss&&!ENEMIES[e.k].fix).sort((a,b)=>dir*(m(b)-m(a))||a.i-b.i)){const dx=e.x-x0,dy=e.y-y0,r=Math.max(abs(dx),abs(dy));if(!r)continue;
  const x=e.x+dir*(abs(dx)===r||dir<0?Math.sign(dx):0),y=e.y+dir*(abs(dy)===r||dir<0?Math.sign(dy):0),c=at(x,y);if(!inb(x,y)||occ[c]||s.rocks.includes(c)||(x===s.x&&y===s.y))continue;
  ev&&ev.push({e:'shove',id:e.i,x:e.x,y:e.y,tx:x,ty:y});occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[c]=e;
  hazFollow(s,e)}}
// 趟內升級全自動：攻擊和最大血各乘 (1＋g)，補血；不加招的等級，不停下來
function addXp(s,v,ev){if(!v)return;s.xp+=v;s.xpAll+=v;ev&&ev.push({e:'xp',n:v});
 while(s.xp>=s.need){s.xp-=s.need;const was=ev&&statsOf(s);s.lv++;s.need=need(s.lv);refit(s);if(ev){const q=statsOf(s);ev.push({e:'up',lv:s.lv,d0:was.total,d1:q.total,h0:was.mhp,h1:q.mhp})}heal(s,Math.ceil(s.mhp*TUNE.up),ev)}}
function heal(s,n,ev,src){const o=s.hp;s.hp=Math.min(s.mhp,s.hp+n);if(ev&&s.hp>o){const q={e:'heal',n:s.hp-o};if(src)q.src=src;ev.push(q)}}
function freeze(s,e,z){if(ENEMIES[e.k].fix)return;e.z=Math.max(e.z,z);s.haz=s.haz.filter(h=>h.id!==e.i);if(e.k==='bomber'||e.k==='boar'||e.k==='frog')e.a=0}
// ───── 怕和耐 ─────
// els＝這一下帶哪幾系（舊版 每招只有自己一系）。本身那系是牠耐的＝耐；是牠怕的＝怕。頭目都不算；破防（c）以後不再算耐
function relOf(e,w,els){const y=typeOf(e.k);if(!y)return null;if(w===y.res&&!e.c)return'resist';return els.includes(y.weak)?'weak':null}
// 怕：傷害不變，活著就出效果，被這一下打死就讓周圍 8 格的怪出效果。耐：傷害減半。
// 舊版 傷害＝基礎 ×（連動 2 倍，只算一次）×（裂甲 1.3）×（耐 0.5），全部乘完才四捨五入一次（最少 1）。
// 法術打中還活著的怪就給狀態（頭目也中；耐那一系的怪不中）；這一下自己不吃自己剛給的狀態
// 法術打中一隻怪。direct＝從玩家身上打出去的（會被盾擋）；留在地上的火不是
function cast(cx,e,n,w,els,direct,gg){const{s,ev}=cx,rel=relOf(e,w,els),wk=rel==='weak'?typeOf(e.k).weak:null,z=direct&&rel!=='resist'&&WEAPONS[w].z||0,cr=wk==='bombard'&&!e.c,sk=rel!=='resist'&&ST_OF[w]; // 耐的怪照 舊版：傷害減半、不出效果（所以也不中狀態）
 const lk=linkOf(s,e,w),ck=e.ck>0?ST.crack:1; // 裂甲：任何武器和法術都多 30%，耐那一系的也吃（耐只管減半和不中狀態）
 if(rel==='resist'||lk>1||ck>1)n=R(n*lk*ck*(rel==='resist'?.5:1));
 if(cr)e.c=1; // 先裂殼再算盾，盾擋不住這一下
 if(wk==='trail')ignite(cx,e,R(n/2),w);
 const g1=R(s.dm*gapOf(s.weapons.find(q=>q.id===w)||{id:w}));if(direct&&n>g1&&shielded(s,e)){ev&&ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=g1}
 if(direct&&KIND[w]){const c=(s.lkW||{})[w]||[0,0];s.lkW={...s.lkW,[w]:[c[0]+1,c[1]+(lk>1?1:0)]}} /* 每把武器打中幾下、其中幾下吃到 2 倍（量連動接不接得上用） */hit(cx,e,n,w,{rel,els,lk:lk>1?lk:0,ck:ck>1?1:0,g:gg?1:0});if(lk>1&&ev)ev.push({e:'link',id:e.i,x:e.x,y:e.y,w,lk}); /* 連動命中：畫面的爆點和音效用 */if(e.hp<=0){if(wk&&wk!=='trail')(cx.spill||(cx.spill=[])).push({k:wk,x:e.x,y:e.y,id:e.i});return} // 火在 die 裡撲開
 if(sk)afflict(cx,e,sk,w);
 if(ENEMIES[e.k].boss||ENEMIES[e.k].fix)return; // 頭目（和怪巢）中狀態、吃加成，但不會被凍住、不會被吹退
 if(cr||(rel==='resist'&&els.includes(typeOf(e.k).weak))){e.c=1;ev&&ev.push({e:'crack',id:e.i,x:e.x,y:e.y,brk:cr?0:1})}
 if(z||wk==='frost'){freeze(s,e,z+(wk==='frost'?z?1:2:0));ev&&ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}
 if(wk==='bolt'){const had=s.haz.some(h=>h.id===e.i);s.haz=s.haz.filter(h=>h.id!==e.i);e.a=e.k==='mage'?6:0;ev&&ev.push({e:'stop',id:e.i,x:e.x,y:e.y,had:had?1:0})}
 if(w==='cannon'&&sk)(wk?(cx.blow||(cx.blow=[])):(cx.puff||(cx.puff=[]))).push(e)} // 怕風的吹 2 格（舊版），其他的失衡吹退 1 格
// 給狀態：留 stLen 步（short＝裝備自己觸發的，只留 ST.steps 步），再中一次重新算。麻痺：已經預告的攻擊晚 1 步落地，還沒預告的記在 pd，下一次要出手時晚 1 步
// 只給畫面：這件裝備剛剛有作用（右欄那格亮一下），不改局面
const glow=(cx,id)=>{if(cx.ev&&!cx.ev.some(v=>v.e==='proc'&&v.id===id))cx.ev.push({e:'proc',id,cells:[],from:null,w:null})};
function afflict(cx,e,k,w,short){const{s,ev}=cx,n=short?ST.steps:stLen(s,STATUS[k].by);e[k]=n;ev&&ev.push({e:'st',id:e.i,x:e.x,y:e.y,k,n});if(!short&&has(s,ST_HAT[k]||''))glow(cx,ST_HAT[k]);
 if(k==='pz'){const h=s.haz.find(h=>h.id===e.i);if(h){h.t++;e.pd=0;ev&&ev.push({e:'late',id:e.i,x:e.x,y:e.y})}else e.pd=1}}
// 灼燒每步扣 1×玩家傷害倍率（算火的傷害，燒死照樣給經驗、掉神器）；wear＝怪的回合過完，狀態各少 1 步
function sear(cx){const{s,ev}=cx,n=R(ST.burn*s.dm*(s.M.w.trail||1)),more=stLen(s,'trail')-ST.steps;for(const e of s.en.filter(e=>e.bn>more&&e.hp>0))if(e.hp>0){ev&&ev.push({e:'sear',id:e.i,x:e.x,y:e.y,n,left:e.bn-1});hit(cx,e,n,'trail',{dot:1})}} // 焰角盔只讓灼燒狀態留久一點，多出來的那幾步不扣血
function wear(s){for(const e of s.en)if(e.hp>0)for(const k of ST_KEYS)if(e[k]>0&&!--e[k]&&k==='pz')e.pd=0}
function ignite(cx,e,d,w){e.b=2;if(d>=e.bd){e.bd=d;e.bw=w}cx.ev&&cx.ev.push({e:'ignite',id:e.i,x:e.x,y:e.y,d:e.bd})}
// 吹走：同一招全部打完才推，免得同一隻被推進別格又挨一次。最多 2 格，被擋就停
function blow(cx){const P=spillOver(cx),L=cx.blow||[];cx.blow=null;const{s,ev}=cx,q={...cx,ev:null},m=e=>cheb(e.x,e.y,s.x,s.y);
 for(const{e,d}of P){if(L.includes(e))continue;const x=e.x,y=e.y;shove(q,d.x,d.y,1,[e]);ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y,from:d.id})}
 for(const e of L.filter(e=>e.hp>0).sort((a,b)=>m(b)-m(a)||a.i-b.i)){const x=e.x,y=e.y;shove(q,s.x,s.y,1,[e]);if(e.x!==x||e.y!==y)shove(q,s.x,s.y,1,[e]);ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y})}
 const F=cx.puff||[];cx.puff=null; // 失衡：吹退 1 格，被牆、石頭或別的怪擋住就不退
 for(const e of F.filter(e=>e.hp>0&&!L.includes(e)).sort((a,b)=>m(b)-m(a)||a.i-b.i)){const x=e.x,y=e.y;shove(q,s.x,s.y,1,[e]);if(e.x!==x||e.y!==y)ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y,st:1})}}
// 怕的怪被打死，效果落到周圍 8 格。也等同一招全部打完才算，只落在還活著的怪身上：不扣血、不連鎖、頭目沒事；同一招裡同一隻同一種只受一次。回傳要被風推的
function spillOver(cx){const D=cx.spill,P=[];if(!D)return P;cx.spill=null;const{s,ev,occ}=cx,seen=new Set();
 for(const d of D)for(let j=d.y-1;j<=d.y+1;j++)for(let i=d.x-1;i<=d.x+1;i++){const e=inb(i,j)&&occ[at(i,j)];if(!e||e.hp<=0||seen.has(d.k+e.i))continue;if(ENEMIES[e.k].boss||ENEMIES[e.k].fix)continue;seen.add(d.k+e.i);
  if(d.k==='frost'){freeze(s,e,1);e.ic=ST.steps;ev&&ev.push({e:'st',id:e.i,x:i,y:j,k:'ic',n:e.ic},{e:'ice',id:e.i,x:i,y:j,z:e.z,from:d.id})}
  else if(d.k==='bolt'){const had=s.haz.some(h=>h.id===e.i);if(had)freeze(s,e,0);if(e.k==='mage')e.a=6;else if(e.k==='shaman')e.a=0;ev&&ev.push({e:'stop',id:e.i,x:i,y:j,had:had?1:0,from:d.id})}
  else if(d.k==='cannon')P.push({e,d});
  else if(d.k==='bombard'&&ENEMIES[e.k].ty==='shell'&&!e.c){e.c=1;ev&&ev.push({e:'crack',id:e.i,x:i,y:j,from:d.id})}}
 return P}
// 盾兵：玩家在牠面向的那一側（往前的距離比往旁邊的大；剛好 45 度算側面）
const shielded=(s,e)=>e.k==='shield'&&!e.c&&frontOf(e.f,e.x,e.y,s.x,s.y)>abs((s.x-e.x)*DY[e.f]+(s.y-e.y)*DX[e.f]);
const faceTo=(s,e,tie)=>{const dx=s.x-e.x,dy=s.y-e.y;return abs(dx)>abs(dy)?(dx>0?1:3):abs(dy)>abs(dx)?(dy>0?2:0):tie===undefined?(dy>0?2:0):tie};
// ───── 暗金裝的附加傷害 ───── 全部走 extra：吃裂甲 1.3 倍、耐減半、盾照擋、撲火照舊，不吃連動 2 倍；打死的照樣給經驗和掉落，但不會再觸發任何裝備（g＝1）；每隻怪每步最多 TUNE.gmax 下
const weaponOf=(s,id)=>s.weapons.find(w=>w.id===id)||{id,lv:1};
const proc=(cx,id,cells,from,w)=>{if(cx.ev&&cells.length)cx.ev.push({e:'proc',id,cells,from:from===undefined?null:from,w:w||null})};
// e 怪、w 算哪一招的傷害、p 幾成、st 給什麼狀態、d 指定基礎傷害（沒給＝那招這一步的傷害，這一步沒發動就現算）；one＝不是出招帶出來的（反震、影刃、冰裂），照原本間隔的傷害和狀態步數算，不然會多好幾倍
const unitDmg=(s,w)=>fireDmg(s,w,0)/gapOf(w); // 換回原本間隔的一下多少
function extra(cx,e,w,p,st,d,one){if(!e||e.hp<=0)return 0;const{s,ev,xn}=cx,c=xn.get(e.i)||0;if(c>=TUNE.gmax)return 0;xn.set(e.i,c+1);const rel=relOf(e,w,[w]),no=rel==='resist',ck=e.ck>0;
 let n=R((one?unitDmg(s,weaponOf(s,w)):d||cx.dm[w]||fireDmg(s,weaponOf(s,w),0))*p*(ck?ST.crack:1)*(no?.5:1));if(rel==='weak'&&w==='trail')ignite(cx,e,R(n/2),w);
 const g1=R(s.dm*(one?1:gapOf(weaponOf(s,w))));if(n>g1&&shielded(s,e)){ev&&ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=g1}
 hit(cx,e,n,w,{rel:no||w==='trail'?rel:null,els:[w],ck:ck?1:0,g:1,x:1});if(e.hp<=0||no||!st)return 1;afflict(cx,e,st,w,one);if(ENEMIES[e.k].boss||ENEMIES[e.k].fix)return 1;
 if(st==='ic'){freeze(s,e,one?2:WEAPONS.frost.z);ev&&ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}
 if(st==='ub'){const q=cx.puff||(cx.puff=[]);if(!q.includes(e))q.push(e)}return 1}
// 打一串怪，回傳真的打到的那幾隻站的格
const extras=(cx,L,w,p,st,d,one)=>{const c=[];for(const e of L){if(!e||e.hp<=0)continue;const k=at(e.x,e.y);if(extra(cx,e,w,p,st,d,one))c.push(k)}return c};
// 一招打完之後：武器 → 手套、戒指 → 站樁袍再放一次。T＝這招打到的怪和打到那時的狀態，more＝gearCells（開火前算的）
function gearHit(cx,w,T,cs,more,dbl){const{s,occ}=cx,id=w.id,got=new Set(T.map(t=>t.e)),me=at(s.x,s.y),v=k=>{const n=has(s,k);return n?GEAR[k].v[n-1]:0};
 for(const q of more){const G=GEAR[q.id],p=G.p||v(q.id),L=q.c.map(c=>occ[c]).filter(e=>e&&e.hp>0);extras(cx,L,id,p,q.id==='chainrod'?'pz':null);for(const e of L)got.add(e);proc(cx,q.id,q.c,me,id)}
 if(id==='hammer'&&v('frostmaul')){const no=new Set();for(const t of T)if(t.ic){const L=ring8(t.x,t.y).map(c=>occ[c]).filter(e=>e&&e.hp>0&&!no.has(e));for(const e of L)no.add(e);proc(cx,'frostmaul',extras(cx,L,id,v('frostmaul')),at(t.x,t.y),id)}}
 // 從 t 那隻跳到旁邊 r 格內的幾隻
 const jump=(k,t,w2,st,f,d)=>{const L=closest(s,t.x,t.y,v(k),got,GEAR[k].r,f);for(const e of L)got.add(e);proc(cx,k,extras(cx,L,w2,GEAR[k].p,st,d),at(t.x,t.y),id)},near=f=>T.filter(f).sort((a,b)=>(abs(a.x-s.x)+abs(a.y-s.y))-(abs(b.x-s.x)+abs(b.y-s.y))||a.e.i-b.e.i)[0];
 if(KIND[id]==='pierce'&&v('conductor')){const t=near(t=>t.pz);if(t)jump('conductor',t,id,'pz')}
 if(id===ORB&&v('ricochet'))for(const t of T)jump('ricochet',t,id,null);
 if(KIND[id]==='slash'&&v('pyrering')){const t=near(t=>t.bn);if(t){got.clear();got.add(t.e);jump('pyrering',t,'trail','bn',e=>!(e.bn>0),unitDmg(s,weaponOf(s,'trail'))*gapOf(w))}}
 if(dbl)twice(cx,w,WEAPONS[id].k==='near'?T.map(t=>t.e):cs.map(c=>occ[c]),cs,dbl)}
function twice(cx,w,L,cs,p){extras(cx,L,w.id,p,ST_OF[w.id]||null);proc(cx,'stillrobe',cs,at(cx.s.x,cx.s.y),w.id)}
// 鋪一格火（或地雷）：那格已經有同樣的，傷害取大的、時間取長的。weak＝燃心手套多的那圈，燒死怪不觸發裝備；long＝只延長時間
function lay(s,c,o,weak,long){if(s.rocks.includes(c))return;const x=c%W,y=(c/W)|0;let q=null;for(const t of s.traps)if(t.x===x&&t.y===y&&t.g===o.g){q=t;break}
 if(!q){q={x,y,...o};if(weak)q.ex=1;s.traps.push(q);return}if(!long&&o.d>=q.d){q.d=o.d;q.w=o.w;q.els=o.els;if(weak)q.ex=1;else delete q.ex}q.t=Math.max(q.t,o.t)}
// 聚石手套：地砸下前，形狀外幾格內的怪往形狀中心（前方第 3 格）移 1 格。頭目、石像、強怪不動
function pull(cx,w){const{s}=cx,n=has(s,'magnet');if(!n)return;const a=cellsOf(w.id,shOf(w),s.x,s.y,s.f),r=GEAR.magnet.v[n-1],x=s.x+3*DX[s.f],y=s.y+3*DY[s.f],L=s.en.filter(e=>e.hp>0&&!e.el&&e.k!=='golem'&&!ENEMIES[e.k].boss&&!a.includes(at(e.x,e.y))&&a.some(c=>cheb(c%W,(c/W)|0,e.x,e.y)<=r)),was=L.map(e=>at(e.x,e.y));
 shove(cx,x,y,-1,L);proc(cx,'magnet',L.filter((e,i)=>at(e.x,e.y)!==was[i]).map(e=>at(e.x,e.y)),inb(x,y)?at(x,y):null,w.id)}
// 冰裂手套：結冰的怪死掉碎開；碎冰打死的不會再碎
function shatter(cx){const D=cx.ice;if(!D)return;cx.ice=null;const{s,occ}=cx,n=has(s,'iceshard');if(n)for(const d of D)proc(cx,'iceshard',extras(cx,ring8(d.x,d.y).map(c=>occ[c]),'frost',GEAR.iceshard.v[n-1],'ic',0,1),at(d.x,d.y),'frost')}
// 連斬手套：匕首或劍打死怪，同一招再揮一次，每步 1 次
function again(cx){const{s,occ}=cx,n=cx.cut&&!cx.cutd?has(s,'chainblade'):0;if(!n)return;cx.cutd=1;const cs=cellsOf(cx.cut,shOf(weaponOf(s,cx.cut)),s.x,s.y,s.f);extras(cx,cs.map(c=>occ[c]),cx.cut,GEAR.chainblade.v[n-1]);proc(cx,'chainblade',cs,at(s.x,s.y),cx.cut)}
// 反震甲：被怪直接打到、或被弓手和元帥的箭射到而扣血，身邊 8 格的怪挨幾發魔彈；每步 1 次
const SHOT=['archer','marshal'];
function thorns(cx){const{s,occ}=cx,n=has(s,'thornmail');if(!n)return;cx.thorn=1;extras(cx,ring8(s.x,s.y).map(c=>occ[c]),ORB,GEAR.thornmail.v[n-1],null,0,1);proc(cx,'thornmail',ring8(s.x,s.y),at(s.x,s.y),ORB)}
// 這一步怎麼動的：how 1 走一格、2 翻滾、0 等、−1 撞怪（(x,y)＝離開的那格，已換成現在的畫面座標）。算衝鋒、站樁的記號，順便做離開那格的效果
function walked(cx,how,d,x,y){const{s,occ}=cx,g=s.g;if(!cx.G){if(how>0&&(g.wait||g.run))setG(s,{wait:0,run:0});if(how===0)setG(s,{wait:g.wait+1});return}
 const c=how===1&&has(s,'charge'),run=c?Math.min(GEAR.charge.k,g.rd===d&&g.run>0?g.run+1:1):0;setG(s,{run,rd:d===undefined?-1:d,chg:run>=GEAR.charge.k?1:g.chg,wait:how===0?g.wait+1:how>0?0:g.wait});
 if(how===0){const n=s.g.wait===1?has(s,'rootboot'):0;cx.root=n?GEAR.rootboot.v[n-1]:0}
 if(how<1)return;let n=has(s,'shadow');
 if(n){const w=s.P.kit.includes('dagger')?'dagger':'sword';extras(cx,ring8(x,y).map(c=>occ[c]),w,GEAR.shadow.v[n-1],null,0,1);proc(cx,'shadow',ring8(x,y),inb(x,y)?at(x,y):null,w)}
 if(how===1&&(n=has(s,'firestep'))&&inb(x,y)){const w=weaponOf(s,'trail');lay(s,at(x,y),{g:'fire',d:fireDmg(s,w,0),t:GEAR.firestep.v[n-1],w:'trail',els:['trail']},0,1);proc(cx,'firestep',[at(x,y)],null,'trail')}
 if(how===2&&(n=has(s,'shadowcloak'))){const c=[];for(const k of ring8(s.x,s.y)){const e=occ[k];if(e&&e.hp>0&&!ENEMIES[e.k].boss&&!ENEMIES[e.k].fix){freeze(s,e,GEAR.shadowcloak.v[n-1]);c.push(k);cx.ev&&cx.ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}}proc(cx,'shadowcloak',c,at(s.x,s.y))}}

function hit(cx,e,n,w,m={}){const{s,ev}=cx;if(m.x&&CHK.on){const k=cx.xc||(cx.xc=new Map()),n=(k.get(e.i)||0)+1;k.set(e.i,n);CHK.max=Math.max(CHK.max,n);if(n>TUNE.gmax)throw Error('附加傷害超過上限')}if(e.k==='nest'){const N=cx.nh||(cx.nh={}),left=Math.max(1,Math.floor(e.mh/NEST.part))-(N[e.i]||0);if(left<=0)return;n=Math.min(n,left);N[e.i]=(N[e.i]||0)+Math.min(n,e.hp)}/* 怪巢：每步掉的血有上限 */const o=Math.min(n,e.hp);e.hp-=n;s.dmgBy[w]=Math.min(MAXN,(s.dmgBy[w]||0)+o);if(o>s.big&&!m.chain)s.big=o;if(ev){const h={e:'hit',id:e.i,x:e.x,y:e.y,n,real:o,chain:m.chain?1:0,w,rel:m.rel||null,els:m.els||[]};if(m.dot)h.dot=1;if(m.lk)h.lk=m.lk;if(m.ck)h.ck=1;if(m.g)h.g=1;ev.push(h)}if(m.lk){s.lkD=Math.min(MAXN,s.lkD+o);s.lkN++}if(ev&&ENEMIES[e.k].boss&&e.hp>0&&e.hp<=e.mh*LOW&&e.hp+n>e.mh*LOW)ev.push({e:'low',id:e.i,k:e.k,x:e.x,y:e.y});if(e.sl){e.sl=0;ev&&e.hp>0&&ev.push({e:'wake',id:e.i,k:e.k,x:e.x,y:e.y,by:'hit'})}if(e.hp<=0)die(cx,e,w,m)}
function die(cx,e,w,m={}){const{s,ev,occ}=cx,c=at(e.x,e.y);if(occ[c]===e)occ[c]=null;if(!m.g&&cx.G){if(e.ic>0&&has(s,'iceshard'))(cx.ice||(cx.ice=[])).push({x:e.x,y:e.y});if(KIND[w]==='slash'&&!m.dot&&!m.chain&&!cx.cut)cx.cut=w}s.kills++;cx.kills++;
 ev&&ev.push({e:'die',id:e.i,x:e.x,y:e.y,k:e.k,w});
 if(!e.nx)cx.xp+=ENEMIES[e.k].x;if(e.g&&!s.ghost){const r=zoneRow(e.g-1),c=cx.cm||(cx.cm={});e.cm=c[r]||(c[r]=s.map.lock?1:TUNE.cm[lvOf(s,r)])}cx.dead.push(e); // 經驗和神器這一步就進來；神器的顏色倍數看死的當下
 if(s.haz.length)s.haz=s.haz.filter(h=>h.id!==e.i);
 if(e.b>0||e.bd>0){const d=e.bd,by=e.bw;e.b=e.bd=0;ev&&ev.push({e:'flame',id:e.i,x:e.x,y:e.y,n:d}); // 燒死：往周圍 8 格撲出去，毛皮怪跟著燒
  for(let j=e.y-1;j<=e.y+1;j++)for(let i=e.x-1;i<=e.x+1;i++)if(inb(i,j)){const q=occ[at(i,j)];if(q&&q!==e&&q.hp>0){if(ENEMIES[q.k].ty==='fur')ignite(cx,q,R(d/2),by);hit(cx,q,d,by,{dot:1,g:m.g})}}}
 if(e.k==='splitter')for(let k=0,d=0;d<4&&k<2;d++){const x=e.x+DX[d],y=e.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){k++;const b=mk(s,'slime',x,y);b.z=1;s.en.push(b);occ[at(x,y)]=b}}
 if(e.k==='bomber'){ev&&ev.push({e:'boom',x:e.x,y:e.y,by:'you'});area(cx,e.x,e.y,1,R(BOOM*TUNE.U*TUNE.hp*e.mu),w,{chain:1,g:m.g})}}
function area(cx,x,y,r,n,w,m){ // m.chain＝炸彈怪炸的，不算玩家的「最大一下」
 for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j)){const e=cx.occ[at(i,j)];if(e&&e.hp>0)hit(cx,e,n,w,m)}}
function boom(cx,t){t.t=0;cx.ev&&cx.ev.push({e:'boom',x:t.x,y:t.y,by:'you'});area(cx,t.x,t.y,1,t.d,t.w)}
// 怪的實際血量＝本身的血×地段倍率
const HP_MUL=.7; // 舊版：小怪的血倍率（頭目、火法師不乘）
const HPK={all:.56}, // 舊版：所有怪（小怪、火法師、頭目）的血再乘這個。合體拿掉後火力少一截，用它補回來
hpOf=(k,mu)=>{const E=ENEMIES[k];const v=E.hp*HPK.all*(E.boss?TUNE.bh:TUNE.hp*(k==='mage'?1:HP_MUL))*mu*TUNE.U;return k==='nest'?R(v/NEST.part)*NEST.part:R(v)};
function mk(s,k,x,y){const mu=ENEMIES[k].boss?TUNE.b[s.L]:mulAt(s.L,rowOf(s,y)),hp=hpOf(k,mu),e={i:s.nid++,k,mu,x,y,hp,mh:hp,a:0,z:0,m:0,f:0,q:0,b:0,bd:0,bw:0,c:0,sl:0,g:0,nx:0,hd:0,ns:0,pz:0,bn:0,ic:0,ub:0,ck:0,pd:0};if(k==='shield')e.f=faceTo(s,e);return e}
function hurt(cx,n,k,x,y,red){const{s,ev}=cx;if(s.hp<=0)return;
 if(cx.roll&&!red){ev&&ev.push({e:'dodge',k,x,y,n});return} // 翻滾那一步：直接打的不扣血；落地在紅格（red）照扣
 if(cx.root&&!red)n=Math.max(1,Math.round(n*cx.root)); // 穩根靴
 const cap=s.map.lock?1:TUNE.cap[s.boss?3:lvOf(s,rowOf(s,s.y))];if(cap<1)n=Math.min(n,Math.max(0,Math.floor(s.mhp*cap)-cx.hurt));if(n<=0)return;
 const real=Math.min(n,s.hp);s.hp-=n;s.taken+=n;cx.hurt+=n;cx.last=nameOf(k);s.by=k;s.hurtBy[k]=(s.hurtBy[k]||0)+n;ev&&ev.push({e:'hurt',n,real,k,x,y});if(cx.G&&s.hp>0&&!cx.thorn&&(!red||SHOT.includes(k)))thorns(cx)}
const dmgOf=(s,e)=>{const E=ENEMIES[e.k];return E.d?R((E.d+STAGES[s.L].add)*e.mu*TUNE.U*TUNE.at*(1-s.M.df)):0}; // 這隻怪打一下扣幾血

const MAXT=4; // 紅格預告最多幾步
function resolveHaz(cx){const{s,occ,ev}=cx;if(!s.haz.length)return;const now=[];const keep=[];for(const h of s.haz){h.t--;(h.t<=0?now:keep).push(h)}s.haz=keep;const me=at(s.x,s.y);
 for(const h of now){const src=s.en.find(e=>e.i===h.id);if(!src||src.hp<=0)continue;
  ev&&ev.push({e:'blast',k:h.k,c:h.c,x:src.x,y:src.y});
  const on=h.c.includes(me);if(on)hurt(cx,h.d,h.k,src.x,src.y,1);
  if(h.k==='bomber'){src.hp=0;occ[at(src.x,src.y)]=null;ev&&ev.push({e:'boom',x:src.x,y:src.y,by:'foe'});area(cx,src.x,src.y,1,R(BOOM*TUNE.U*TUNE.hp*src.mu),'bump',{chain:1});
   if(!src.nx)cx.xp+=1}
  if(h.k==='shield')src.z=1; // 出手的那步不走也不轉
  if(h.k==='frog'){const c=h.c[0],ox=src.x,oy=src.y;let to=on?-1:c;if(on){let b=1e9;for(let d=0;d<4;d++){const x=s.x+DX[d],y=s.y+DY[d],q=at(x,y),v=abs(x-ox)+abs(y-oy);if(inb(x,y)&&(!occ[q]||occ[q]===src)&&!s.rocks.includes(q)&&v<b){b=v;to=q}}}
   if(to>=0&&!occ[to]&&to!==me&&!s.rocks.includes(to)){occ[at(ox,oy)]=null;src.x=to%W;src.y=(to/W)|0;occ[to]=src}
   const got=on;src.a=got?2:1;src.z=1;ev&&ev.push({e:'hop',id:src.i,x:ox,y:oy,tx:src.x,ty:src.y,hit:got?1:0});if(!got&&ev)ev.push({e:'daze',id:src.i,x:src.x,y:src.y})}
  if(h.k==='boar'||h.k==='tusk'){let to=-1;for(const c of h.p){if(c===me||s.rocks.includes(c))break;if(!occ[c])to=c} // 路上有石頭（含剛關上的柵欄）就停在石頭前
   if(to>=0){occ[at(src.x,src.y)]=null;src.x=to%W;src.y=(to/W)|0;occ[to]=src}src.a=h.k==='boar'?3:0;src.z=1}}}

function enemies(cx){const{s,occ,ev}=cx;const D=dist(s),px=s.x,py=s.y,rock=s.rocks;
 const bk=[];for(const e of s.en)if(e.hp>0){const q=D[at(e.x,e.y)]+1;(bk[q]||(bk[q]=[])).push(e)}const list=[];for(let q=0;q<bk.length;q++){const b=bk[q];if(b){for(let i=1;i<b.length;i++){const e=b[i];let j=i-1;while(j>=0&&b[j].i>e.i){b[j+1]=b[j];j--}b[j+1]=e}for(const e of b)list.push(e)}}
 const free=(x,y)=>inb(x,y)&&!occ[at(x,y)]&&!(x===px&&y===py)&&D[at(x,y)]!==-2;
 const go=(e,x,y)=>{occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[at(x,y)]=e};
 const hop=(e,x,y)=>{const mx=(e.x+x)/2,my=(e.y+y)/2;return isWall(s,Math.floor(mx),Math.floor(my))||isWall(s,Math.ceil(mx),Math.ceil(my))}; // 跳不過牆
 const adj=e=>abs(e.x-px)+abs(e.y-py)===1;
 const walk=e=>{const d0=D[at(e.x,e.y)];if(d0<0)return false;let bx=-1,by,bs=1e9;for(let k=0;k<4;k++){const d=(k+e.i)&3,x=e.x+DX[d],y=e.y+DY[d];if(!free(x,y))continue;const v=D[at(x,y)];
   if(v>d0)continue; // 只前進；平移（同距離）在格子圖不會發生
   const sc=v*4+(abs(abs(x-px)-abs(y-py))>3?1:0);if(sc<bs){bs=sc;bx=x;by=y}}
  if(bx>=0){go(e,bx,by);return true}
  // 前面塞住：繞側邊
  if(d0>2)for(let k=0;k<4;k++){const d=(k+e.i+s.step)&3,x=e.x+DX[d],y=e.y+DY[d];if(free(x,y)&&D[at(x,y)]===d0+1&&((e.i+s.step)%3===0)){go(e,x,y);return true}}
  return false};
 const late=e=>{if(!e.pd)return false;e.pd=0;if(e.k==='golem'||e.k==='bat')e.a=1;ev&&ev.push({e:'late',id:e.i,x:e.x,y:e.y});return true}; // 麻痺：這一次不出手，下一步才出（石像、蝙蝠隔步才動，把節拍撥回去）
 const atk=e=>{if(e.q||late(e))return;const n=dmgOf(s,e);hurt(cx,n,e.k,e.x,e.y);};
 const sight=e=>{if(e.q)return-1;if(e.x!==px&&e.y!==py)return-1;const d=e.x===px?(py<e.y?0:2):(px>e.x?1:3);let x=e.x,y=e.y;for(let k=0;k<BIG;k++){x+=DX[d];y+=DY[d];if(x===px&&y===py)return d;if(D[at(x,y)]===-2)return-1}return-1};
 const lane=(e,d)=>{const c=[];let x=e.x+DX[d],y=e.y+DY[d];while(inb(x,y)&&D[at(x,y)]!==-2){c.push(at(x,y));x+=DX[d];y+=DY[d]}return c};
 const block=(x,y,r)=>{const c=[];for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j))c.push(at(i,j));return c};
 // 舊版：放這招（紅格 c、T 步後落地）之後，玩家有沒有一條走法全躲掉：第 k 步站的格子不能在第 k 步落地的紅格裡（含別招還沒落地的），看到全部落地為止。原地等也算一步；牆和石頭擋，怪不算
 const out=(c,T)=>{const all=[...s.haz,{c,t:T}];let end=0;for(const h of all)end=Math.max(end,h.t);let q=[at(px,py)];for(let k=1;k<=end;k++){const red=new Uint8Array(N),nx=[];for(const h of all)if(h.t===k)for(const z of h.c)red[z]=1;
   for(const z of q)for(let m=0;m<5;m++){const x=z%W+(m<4?DX[m]:0),y=((z/W)|0)+(m<4?DY[m]:0),o=at(x,y);if(inb(x,y)&&D[o]!==-2&&!red[o]){red[o]=1;nx.push(o)}}if(!nx.length)return false;q=nx}return true};
 const warn=(e,c,t,p)=>{let T=t+(e.pd?1:0);while(T<=MAXT&&!out(c,T))T++;if(T>MAXT)return false;late(e);const h={id:e.i,k:e.k,c,t:T,d:dmgOf(s,e)};if(p)h.p=p;s.haz.push(h);return true}; // 從原本的預告（麻痺多 1 步）試到 MAXT 步，第一個躲得掉的就用；都不行這一拍不放（回 false），照沒放時的動作走
 for(const e of list){if(e.hp<=0||s.hp<=0)continue;if(e.sl){if(abs(e.x-px)+abs(e.y-py)<=WAKE){e.sl=0;ev&&ev.push({e:'wake',id:e.i,k:e.k,x:e.x,y:e.y,by:'near'})}continue}if(e.z>0){e.z--;if(e.q)e.q--;continue}
  const d=D[at(e.x,e.y)]<0?99:D[at(e.x,e.y)]; // 畫面內走不到（隔著牆）當作很遠
  switch(e.k){
  case'slime':case'splitter':if(adj(e))atk(e);else walk(e);break;
  case'wolf':if(adj(e)){atk(e);break}walk(e);if(adj(e))atk(e);else walk(e);break;
  case'golem':e.a^=1;if(e.a)break;if(adj(e))atk(e);else walk(e);break;
  case'bat':{e.a^=1;if(e.a)break;if(cheb(e.x,e.y,px,py)===1){atk(e);break}let bs=1e9,bx=-1,by;for(let k=0;k<4;k++){const x=e.x+((k&1)?1:-1),y=e.y+((k&2)?1:-1);if(!free(x,y))continue;const v=cheb(x,y,px,py)*10+abs(x-px)+abs(y-py);if(v<bs){bs=v;bx=x;by=y}}if(bx>=0)go(e,bx,by);break}
  case'archer':{if(e.a>0)e.a--;const q=sight(e);if(q>=0&&d<=7&&e.a<=0&&warn(e,lane(e,q),1))e.a=3;else if(d>3&&!e.hd)walk(e);break}
  case'nest':if(++e.a%NEST.every===0)(cx.brood||(cx.brood=[])).push(e);break;
  case'boar':{if(s.haz.some(h=>h.id===e.i))break;if(e.a>0)e.a--;const q=sight(e),c=q>=0&&d>1&&d<=7&&e.a<=0?lane(e,q):null;if(c&&warn(e,c,1,c));else if(adj(e))atk(e);else walk(e);break}
  case'bomber':if(e.a)break;if(d<=2&&!e.q&&warn(e,block(e.x,e.y,1),2))e.a=1;else walk(e);break;
  case'mage':if(e.a>0)e.a--;if(d<=7&&e.a<=0&&!e.q&&warn(e,block(px,py,1),2))e.a=6;else if(d>4&&s.step&1)walk(e);break;
  case'shaman':if(++e.a>=3){e.a=0;let n=0;const got=[];for(const o of s.en)if(o!==e&&o.hp>0&&o.hp<o.mh&&!ENEMIES[o.k].boss&&cheb(o.x,o.y,e.x,e.y)<=2){const h0=o.hp;o.hp=Math.min(o.mh,o.hp+R(o.k==='nest'?o.mh*NEST.heal:2*TUNE.U*TUNE.hp*o.mu));got.push([o.i,o.hp-h0]);n++}if(n&&ev)ev.push({e:'mend',x:e.x,y:e.y,got})}else if(d>4){if(!e.hd)walk(e)}else if(adj(e))atk(e);break;
  case'frog':{if(e.q||s.haz.some(h=>h.id===e.i))break;if(e.a===1){e.a=0;break}const t=e.a===2?2:1;e.a=0; // 1＝撲空後發呆；2＝踩中後提早標下一跳（橘），一樣每 3 步跳一次
   let c=-1;if(cheb(e.x,e.y,px,py)<=2&&!hop(e,px,py))c=at(px,py);else{let b=1e9;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const x=e.x+i,y=e.y+j;if(!free(x,y)||hop(e,x,y)||s.haz.some(h=>h.k==='frog'&&h.c[0]===at(x,y)))continue;const v=(abs(x-px)+abs(y-py))*10+abs(abs(x-px)-abs(y-py));if(v<b){b=v;c=at(x,y)}}}
   if(c>=0)warn(e,[c],t);break}
  case'shield':{const ox=e.x,oy=e.y;if(adj(e)){if(e.f===faceTo(s,e)){if(!e.q&&!s.haz.some(h=>h.id===e.i))warn(e,[at(px,py)],1);break} // 面對你才出手；你在側面或背後，牠要走一步才轉得過來
    e.hd=0;for(let k=0;k<4;k++){const d=(k+e.i)&3;if(free(e.x+DX[d],e.y+DY[d])){go(e,e.x+DX[d],e.y+DY[d]);break}}}else if(!e.hd)walk(e);
   if(e.x!==ox||e.y!==oy)e.f=faceTo(s,e,e.x>ox?1:e.x<ox?3:e.y>oy?2:0);break}
  default:boss(e,d)}if(e.q)e.q--}
 function call(e,k,n){const cs=[];for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(free(e.x+i,e.y+j)&&D[at(e.x+i,e.y+j)]>0&&cheb(e.x+i,e.y+j,px,py)>2)cs.push([e.x+i,e.y+j]);RL.shuffle(s,cs);for(const c of cs.slice(0,n))s.marks.push({x:c[0],y:c[1],k});ev&&ev.push({e:'call',x:e.x,y:e.y})}
 function boss(e,d){e.a++;const busy=s.haz.some(h=>h.id===e.i);if(busy)return;const a=e.a;
  if(e.k==='mudking'){if(a%4===0&&d<=3&&warn(e,block(e.x,e.y,2),2))return;if(a%7===0){call(e,'slime',3);return}}
  if(e.k==='marshal'){if(a%4===0){if(e.x===px||e.y===py){const c=[];for(let i=0;i<W;i++)if(D[at(i,e.y)]>=0)c.push(at(i,e.y));for(let j=0;j<H;j++)if(j!==e.y&&D[at(e.x,j)]>=0)c.push(at(e.x,j));if(warn(e,c,1))return}}else if(a%9===0){call(e,'archer',2);return}} // 十字以牠自己為中心；你跟牠同排或同列才放，不在就照常走
  if(e.k==='tusk'){if(a>=4&&(e.x===px||e.y===py)&&d>1){const q=e.x===px?(py<e.y?0:2):(px>e.x?1:3),p=lane(e,q),c=[];for(const z of p)for(let b=-1;b<=1;b++){const x=z%W+b*DY[q],y=((z/W)|0)+b*DX[q];if(inb(x,y))c.push(at(x,y))}if(p.length&&warn(e,c,2,p)){e.a=0;return}}if(a%8===7){call(e,'boar',1);return}}
  if(e.k==='pyre'){if(a%4===0){const fx=Math.max(1,Math.min(W-2,px+3*DX[s.f])),fy=Math.max(1,Math.min(H-2,py+3*DY[s.f]));if(warn(e,[...new Set([...block(px,py,1),...block(fx,fy,1)])],2))return}if(a%10===9){call(e,'mage',1);return}}
  if(e.k==='bell'){const m=a%12;
   if(m===3||m===4){const pr=(px+py+(m===3?0:1))&1,c=[];for(let z=0;z<N;z++)if(D[z]>=0&&((z%W+((z/W)|0))&1)===pr)c.push(z);if(warn(e,c,1))return}
   if(m===7){const c=[];for(let z=0;z<N;z++){const r=cheb(z%W,(z/W)|0,e.x,e.y);if(D[z]>=0&&(r===1||r===2||r===5||r===6))c.push(z)}if(warn(e,c,2))return}
   if(m===10){call(e,'wolf',4);return}}
  if(adj(e))atk(e);else if(s.step&1||e.k==='tusk')walk(e)}
}

function spawn(cx){const{s,occ,ev}=cx;
 const st=STAGES[s.L],keep=[];
 for(const m of s.marks){const c=at(m.x,m.y);if(occ[c]||(m.x===s.x&&m.y===s.y)){m.w=(m.w||0)+1;if(m.w<6||m.m){let ok=0;if(m.w>1)for(let d=0;d<4&&!ok;d++){const x=m.x+DX[d],y=m.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){m.x=x;m.y=y;ok=1}}keep.push(m)}continue}
  const e=mk(s,m.k,m.x,m.y);if(m.m)e.m=1;if(m.nx)e.nx=1;if(m.ns)e.ns=m.ns;s.en.push(e);occ[c]=e;ev&&ev.push({e:'spawn',id:e.i})}
 s.marks=keep;
 const md=CALM;
 enter(cx);
 if(s.boss)s.bt++;if(cx.kills)s.idle=0;else s.idle++;
 brood(cx);if(s.ghost)return;
 // 追兵：同一關走超過 HUNT 步，從畫面邊上冒出來，越拖越多。只從走得到玩家的格子出來
 if(!s.boss&&s.t>HUNT&&(s.t-HUNT)%CHASE===0){const o=[],D=dist(s);for(let c=0;c<N;c++){const x=c%W,y=(c/W)|0;if((x<1||y<1||x>W-2||y>H-2)&&D[c]>=4&&!occ[c]&&!s.marks.some(q=>q.x===x&&q.y===y))o.push([x,y])}RL.shuffle(s,o);
  const n=Math.min(o.length,2+(s.L>>1)+Math.floor((s.t-HUNT)/20),62-s.en.length-s.marks.length);for(let i=0;i<n;i++)s.marks.push({x:o[i][0],y:o[i][1],k:s.L?'wolf':'slime',nx:1});if(n>0)ev&&ev.push({e:'chase',n})}
 // 頭目戰：照 舊版，四邊繼續來怪，拖越久越多
 if(s.boss){s.bud+=Math.round(st.r0*DEN.boss*(1+Math.floor(s.bt/12)*0.4)*md.q*KNOB.many);if(s.bt%4===0){let n=Math.floor(s.bud/100);s.bud-=n*100;n=Math.min(n,62-s.en.length-s.marks.length);const q=RL.int(s,4);for(let i=0;i<n;i++)place(s,occ,roll(s,st,md,LAST),1,(s.L>=2&&i%3===2)?(q+2)&3:q,0)}}}
function roll(s,st,md,t){let sum=0;for(const m of st.mix)if(t>=m[2])sum+=m[1];sum+=md.w;let r=RL.int(s,sum);for(const m of st.mix)if(t>=m[2]&&(r-=m[1])<0)return m[0];return md.k}
// 頭目戰的小怪：從頭目區的四邊出來
function place(s,occ,k,n,side,m){const x0=s.map.boss===1?1:0,x1=W-1-x0,y1=ZY[0][1],w=x1-x0+1,h=y1+1;for(let tr=0;tr<30;tr++){const dp=tr<15?RL.int(s,2):RL.int(s,4);let x,y;if(side===0){x=x0+RL.int(s,w);y=dp}else if(side===1){x=x1-dp;y=RL.int(s,h)}else if(side===2){x=x0+RL.int(s,w);y=y1-dp}else{x=x0+dp;y=RL.int(s,h)}
  if(tr>20){x=x0+RL.int(s,w);y=RL.int(s,h)}
  const c=at(x,y);if(occ[c]||s.rocks.includes(c)||abs(x-s.x)+abs(y-s.y)<4||s.marks.some(q=>q.x===x&&q.y===y))continue;s.marks.push({x,y,k});return}}


// 玩家看得到的：除了亂數種子、畫面外的怪、沒走過的區以外全部（出怪已用標記預告 1 步）。
// 地圖只給走過的區（含外圍的牆）和現在畫面上的，其他是 '?'；沒走過的區種類是 null（頭目區、強怪區除外）
const maskOf=new WeakMap();
function observe(s){const o=clone(s);if(!('seed'in s)&&s.far===null)return o; // 已經是看得到的局面，不用再遮一次
 delete o.rng;delete o.seed;delete o.bud;o.left=leftOf(s);o.far=null;const m=s.map;let R=maskOf.get(s.seen);
 if(!R||R.g!==m.g){R=[];R.g=m.g;for(let y=0;y<WH;y++){let t='';for(let x=0;x<WW;x++){let k=0;for(let z=0;z<ZN&&!k;z++)if(s.seen[z]){const a=ZX[z%3],b=ZY[(z/3)|0];k=x>=a[0]-1&&x<=a[1]+1&&y>=b[0]-1&&y<=b[1]+1}t+=k?m.g[wat(x,y)]:'?'}R.push(t)}maskOf.set(s.seen,R)}
 let g='';const shut=new Set((m.gates||[]).filter(q=>!q.open).map(q=>(ROWS-1-q.row)*ZH));for(let y=0;y<WH;y++)g+=shut.has(y)?'#'.repeat(WW):y>=s.cy&&y<s.cy+H?R[y].slice(0,s.cx)+m.g.slice(wat(s.cx,y),wat(s.cx+W-1,y)+1)+R[y].slice(s.cx+W):R[y];
 o.map={g,z:m.z.map((k,z)=>s.seen[z]||z===m.boss||k==='chest'?k:null),boss:m.boss,start:m.start,shut:m.shut,lock:m.lock,doors:m.doors.filter(c=>g[c]!=='?'),gates:m.gates||[],learn:m.learn,chests:[]};return o}
const result=s=>s.res;
const hash=s=>RL.hash(s);
// 用 observe 重建一個換掉亂數的假局面，給往前算用
function imagine(obs,rng){const o=clone(obs);o.seed=0;o.rng=rng|0;o.bud=0;o.ghost=1;delete o.left;return o}
// 這一步走下去會怎樣（1 步內沒有隱藏亂數，準確）
function preview(s,a){const o=imagine(observe(s),1),ev=[];const k=s.kills;apply(o,a,ev);const rel={};for(const e of ev)if(e.e==='hit'&&e.rel&&rel[e.id]!=='weak')rel[e.id]=e.rel;const dx=o.cx-s.cx,dy=o.cy-s.cy,rk=o.rocks;return{dx,dy,rel,hurt:o.taken-s.taken,kills:o.kills-k,dead:o.phase==='dead',dodge:ev.filter(e=>e.e==='dodge').length,guard:ev.filter(e=>e.e==='guard').length,by:ev.filter(e=>e.e==='hurt').map(e=>({k:e.k,n:e.n})),fires:ev.filter(e=>e.e==='fire').map(e=>e.w),
 at:[o.x,o.y,o.f],fire:ev.filter(e=>e.e==='fire').map(e=>{const p=ev.filter(q=>q.e==='proc'&&q.w===e.w&&GEO.includes(q.id)),c=p.length?[...new Set([...e.cells,...p.flatMap(q=>q.cells)])]:e.cells;return{w:e.w,cells:WEAPONS[e.w].k==='drop'?c.filter(c=>!rk.includes(c)):c}})}} // dx、dy＝這步畫面移幾格，at 和 fire 的格子都是移完以後的座標。fire＝照實際結算順序真的會打到的格
// 存檔：整個局面（含 P）＋檢查碼。內容被改過、壞掉、版本不同都回 null，由畫面開新的
const save=s=>JSON.stringify({v:32,h:RL.hash(s),s});
function restore(t){try{const o=JSON.parse(t);return o&&o.v===32&&o.s&&o.s.P&&RL.hash(o.s)===o.h?o.s:null}catch{return null}}
// 舊版 的存檔接過來：神器、招都帶著，正在打的那趟撿到的照轉生全留，從那一章的起點重開。不是 舊版 的、壞的回 null
function from28(t){try{const o=JSON.parse(t);if(!o||o.v!==28||!o.s||!o.s.P||RL.hash(o.s)!==o.h)return null;const s=o.s,{nid,...Q}=s.P,P={...Q,v:32,on:noGear(),bag:{},pity:0};if(s.phase!=='dead')P.art=P.art.map((a,L)=>{const q={...a};for(const id in s.got[L])q[id]=(q[id]||0)+s.got[L][id];return q});return startRun(P,s.L,s.seed)}catch{return null}}

// 舊版 的存檔接過來：規則同源，中途的局面原樣接上；裝備從空的開始、掉落計數 0。舊版 的（沒有怪巢和門）、壞的回 null
function from31(t){try{const o=JSON.parse(t);if(!o||o.v!==28||!o.s||!o.s.P||RL.hash(o.s)!==o.h)return null;const{nid,...Q}=o.s.P,b=newGame(1),s={...o.s,P:{...Q,v:32,on:noGear(),bag:{},pity:0},gat:noWait(),cdr:null,g:b.g,gk0:1};
 if(Object.keys(b).some(k=>!(k in s))||!s.map||!Array.isArray(s.map.gates)||!(s.L>=0&&s.L<LEVELS)||s.en.some(e=>!ENEMIES[e.k])||s.weapons.some(w=>!WEAPONS[w.id]))return null;if(s.end)s.end={...s.end,gk:[1,1]};legalActions(s);statsOf(s);return s}catch{return null}}

const C={ORB,next,WHEN,WHEN_N,whenOf,NOFIRST,orb0,oneHit,nearTargets,guide,learnLeft,nextLearn,lvOf,rowFoe,bossX,bossOk,zoneRow,leftOf,DIR8,forked,TUNE,ROWS,CHESTS,START,SX,SY,ART,ARTDROP,ARTLIM,LVN,KITMAX,ELITE,mulOf,gotN,artN,artView,lvBy,mvLv,mvNext,mvN,dropMul,hardRows,lootIds,learnPool,kitWhy,growOf,gainOf,stuck,hitsOf,fresh,HP0,MAXMOVE,MAXLV,MAXSH,OFFER,LEARN_ROWS,MAXN,rowOf,mulAt,fmt,GEAR,SLOT,SLOT_N,BUILDS,CHK,has,gearSum,gearCells,rollGear,giveGear,gearView,gearTry,gearK,mulAll,firesAt,rollOf,from28,from31,noWait,rate,statsOf,worthOf,refit,gearWhy,newP,startRun,settle,rebornLook,deadLook,freeActions,can,save,restore,dOf,blocked,KNOB,dmgOf,startLevel,flat,HOLD,VX,WW,WH,ZW,ZH,ZN,ZX,ZY,ZT,HUNT,WAKE,DEN,progress,zoneAt,inRoom,walkField,isWall,ROLL,rollBlock,hpOf,HPK,W,H,N,LEVELS,LAST,NIGHT,nameOf,DX,DY,WEAPONS,MOVES,ARMS,KIND,KIND_N,STATUS,ST_OF,ST_KEYS,LINK,ST,get MANY(){return KNOB.many},ENEMIES,STAGES,beatOf,countdown,footprint,baseDmg,salvoOf,salvoLv,SPELLS,spLv,TYPES,typeOf,relOf,elsOf,SPILL,shOf,dlOf,pairsOf,stLen,linkOf,statusOf,descOf,foesOf,fireDmg,cellsOf,need,targetCells,gateOf,GATES,NEST,FORM,NESTF,FK,formOf,layout,nextIn,chainAt,castAt,gapOf,GAP,FILL,ringOf,dueAt,orbAt,orbMore,unitDmg,
 newGame,legalActions,step,observe,result,hash,apply,clone,imagine,preview,shielded};
if(typeof module!=='undefined'&&module.exports)module.exports=C;else g.CORE=C;
})(typeof globalThis!=='undefined'?globalThis:this);
