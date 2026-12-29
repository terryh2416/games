// R3 停步倖存者 規則核心。純資料：不碰 DOM、時間、Math.random。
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
const W=11,H=13,N=W*H,LEVELS=5,LAST=60,NIGHT=500; // 一關拖過 NIGHT 步，每 3 步扣 1 血（防止永遠拖著不打頭目）。LAST 只剩換算用：怪種表的「第幾步加入」＝前進排數 × LAST/ROWS
// v8 長地圖：畫面是 11×13 的視窗，s.row＝已前進幾排；格子的絕對排數＝s.row＋HOLD−y
const HOLD=7,ROWS=40,GATES=[10,20,30],GATE_OPEN=.3,WAKE=6,NEAR=[10,5],LOW=.3; // 玩家站的排、每關幾排、柵欄在第幾排、剩幾成開、幾步內會醒、頭目預告、頭目剩幾成變臉
const IDLE=10,CHASE=3,DEN={row:.75,gate:.17,grow:[.8,1,1.2],boss:.6}; // 幾步沒前進冒追兵、之後每幾步一批；怪的密度：每排零星、每群、三群比例、頭目戰
const ROLL=10; // 兩次翻滾最少相隔幾步：第 k 步翻滾，第 k+ROLL 步才能再翻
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
 dagger:{n:'匕首',b:1,d:[3,4,6,8],s:[[[1,0]],[[1,0],[-1,0]],[[1,0],[-1,0],[0,1],[0,-1]],box(1)],k:'hit',sh:['正前方 1 格','前後各 1 格','前後左右各 1 格','身邊一圈 8 格']},
 sword:{n:'短劍',b:2,d:[2,4,6,10],s:[arc3,arc5,[...box(1),[2,0],[-2,0]],[...box(1),...far(2)]],k:'hit',sh:['前方一排 3 格','前方 3 格＋左右','身邊一圈＋前後外 1 格','身邊一圈＋十字外 1 格']},
 trail:{n:'火',b:2,d:[1,4,6,8],life:[4,5,6,6],s:[[[-1,0]],[[-1,0],[-1,-1],[-1,1]],[[-1,0],[-1,-1],[-1,1]],[[-1,0],[-1,-1],[-1,1],[-1,-2],[-1,2]]],k:'drop',g:'fire',sh:['身後留 1 格火','身後留一排 3 格火','身後留一排 3 格火','身後留一排 5 格火']},
 spear:{n:'長槍',b:3,d:[2,9,15,27],s:[rect(1,3,0,0),rect(-2,5,0,0),[...rect(-5,5,0,0),[0,-1],[0,1]],[...rect(-BIG,BIG,0,0),[0,-1],[0,1]]],k:'hit',sh:['前方直線 3 格','前方 5 格＋身後 2 格','前後各 5 格＋左右','前後打到底＋左右']},
 scythe:{n:'鐮刀',b:3,d:[2,4,6,12],s:[box(1),[...box(1),...far(2)],box(2),[...box(2),...far(3)]],k:'hit',sh:['身邊一圈 8 格','身邊一圈＋十字外 1 格','身邊兩圈 24 格','身邊兩圈＋十字外 1 格']},
 crossbow:{n:'側弩',b:4,d:[2,7,9,14],s:[rect(0,0,-BIG,BIG),rect(0,0,-BIG,BIG),rect(0,1,-BIG,BIG),rect(-1,1,-BIG,BIG)],k:'hit',sh:['左右兩側整條線','左右兩側整條線','左右兩側 2 條線','左右兩側 3 條線']},
 mine:{n:'地雷',b:4,d:[4,13,19,22],life:[20,20,20,20],s:[[[-1,0]],[[-1,-1],[-1,1]],[[-1,-1],[-1,1],[-1,0]],[[-1,-1],[-1,1],[-1,0],[-2,0]]],k:'drop',g:'mine',sh:['身後放 1 顆，踩到炸 3×3','身後放 2 顆，踩到炸 3×3','身後放 3 顆，踩到炸 3×3','身後放 4 顆，踩到炸 3×3']},
 bolt:{n:'雷',b:4,d:[2,5,8,12],c:[3,6,10,15],k:'near',sh:['前半場最近 3 隻','前半場最近 6 隻','前半場最近 10 隻','前半場最近 15 隻']},
 frost:{n:'冰',b:4,d:[1,3,13,20],z:2,s:[box(2).filter(c=>Math.max(abs(c[0]),abs(c[1]))===2),box(2),box(2),box(3)],k:'hit',sh:['外圈 16 格，凍 2 步','兩圈 24 格，凍 2 步','兩圈 24 格，凍 2 步','三圈 48 格，凍 2 步']},
 bombard:{n:'地',b:5,d:[5,14,30,40],s:[[[2,0],[3,0],[4,0],[3,1],[3,-1]],[...rect(2,4,-1,1),[1,0],[5,0],[3,2],[3,-2]],rect(1,5,-1,1).concat([[3,2],[3,-2]]),rect(1,5,-2,2)],k:'hit',sh:['前方第 3 格為中心十字','前方 3×3＋十字外 1 格','前方大圓 17 格','前方 5×5']},
 poison:{n:'毒瓶',b:5,d:[1,4,8,12],life:[3,4,5,5],s:[rect(-3,-1,-1,1),rect(-3,-1,-1,1),rect(-4,-1,-1,1),rect(-4,-1,-2,2)],k:'drop',g:'cloud',sh:['身後 3×3 毒霧','身後 3×3 毒霧','身後 4×3 毒霧','身後 4×5 毒霧']},
 hammer:{n:'戰鎚',b:6,d:[4,11,19,29],s:[ring20,box(2),[...box(2),...far(3)],box(3)],k:'hit',sh:['身邊兩圈去四角 20 格','身邊兩圈 24 格','身邊兩圈＋十字外 1 格','身邊三圈 48 格']},
 cannon:{n:'風',b:7,d:[4,11,28,42],s:[rect(1,BIG,-1,1),rect(-1,BIG,-1,1),rect(-2,BIG,-1,1),rect(-2,BIG,-2,2)],k:'hit',sh:['前方 3 格寬打到底','前方 3 格寬到底＋身後 1 排','前方 3 格寬到底＋身後 2 排','前方 5 格寬到底＋身後 2 排']},
 // 舊合體（旋刃、貫城砲、火藥路、收割輪）資料留著給以後的職業，舊版 拿不到
 storm:{n:'旋刃',f:['dagger','sword'],b:1,d:[22,28,37],s:[[...box(1),...far(2)],[...box(1),...far(2)],box(2)],k:'hit',sh:['身邊一圈＋十字外 1 格','身邊一圈＋十字外 1 格','身邊兩圈 24 格']},
 lance:{n:'貫城砲',f:['spear','cannon'],b:4,d:[40,55,77],s:[rect(-BIG,BIG,-1,1),rect(-BIG,BIG,-1,1),rect(-BIG,BIG,-1,1)],k:'hit',sh:['前後 3 格寬都打到底','前後 3 格寬都打到底','前後 3 格寬都打到底']},
 // 十種法術合體（2 級）。push 往外推 1 格、pull 先往中心吸 1 格、mute 幾步不能攻擊、burn 打過的格子再留火
 glacier:{n:'暴風雪',f:['frost','cannon'],b:5,d:[112,151],z:2,s:[box(3),box(3)],k:'hit',sh:['身邊三圈 48 格，凍 2 步','身邊三圈 48 格，凍 2 步']},
 powder:{n:'火藥路',f:['trail','mine'],b:2,d:[66,82,106],life:[20,20,20],s:[[[-1,-1],[-1,1]],[[-1,-1],[-1,1],[-1,0]],[[-1,-1],[-1,1],[-1,0]]],k:'drop',g:'mine',sh:['身後放 2 顆地雷','身後放 3 顆地雷','身後放 3 顆地雷']},
 tempest:{n:'雷暴',f:['cannon','bolt'],b:3,d:[69,95],s:[rect(0,0,-BIG,BIG).concat(rect(-BIG,BIG,0,0)),rect(0,0,-BIG,BIG).concat(rect(-BIG,BIG,0,0))],k:'hit',sh:['整條直線＋整條橫線','整條直線＋整條橫線']},
 plague:{n:'火山',f:['trail','bombard'],b:4,d:[25,35],life:[5,5],s:[rect(1,5,-2,2),rect(1,5,-2,2)],k:'drop',g:'lava',sh:['前方 5×5 留下岩漿','前方 5×5 留下岩漿']},
 flare:{n:'爆炎',f:['bolt','trail'],b:4,d:[60,85],c:[6,9],splash:1,k:'near',sh:['前半場最近 6 隻，連周圍 8 格','前半場最近 9 隻，連周圍 8 格']},
 icicle:{n:'冰錐',f:['bombard','frost'],b:5,d:[100,140],z:2,s:[rect(1,3,-2,2),rect(1,3,-2,2)],k:'hit',sh:['前方 3 排、每排 5 格，凍 2 步','前方 3 排、每排 5 格，凍 2 步']},
 steam:{n:'蒸氣爆炸',f:['frost','trail'],b:4,d:[70,100],push:1,s:[box(2),box(2)],k:'hit',sh:['身邊兩圈 24 格，活著的往外推 1 格','身邊兩圈 24 格，活著的往外推 1 格']},
 coldbolt:{n:'冰封閃電',f:['frost','bolt'],b:4,d:[60,85],c:[8,12],z:2,k:'near',sh:['前半場最近 8 隻，凍 2 步','前半場最近 12 隻，凍 2 步']},
 firetwist:{n:'火龍捲',f:['trail','cannon'],b:5,d:[75,105],burn:[15,21],blife:3,s:[rect(1,BIG,-1,1),rect(1,BIG,-1,1)],k:'hit',sh:['前方 3 格寬打到底，留火 3 步','前方 3 格寬打到底，留火 3 步']},
 magstorm:{n:'磁暴',f:['bolt','bombard'],b:5,d:[100,140],pull:1,s:[rect(2,4,-1,1),rect(2,4,-1,1)],k:'hit',sh:['先吸近前方第 3 格，再打 3×3','先吸近前方第 3 格，再打 3×3']},
 sandstorm:{n:'沙塵暴',f:['cannon','bombard'],b:5,d:[60,85],mute:2,s:[rect(1,5,-2,2),rect(1,5,-2,2)],k:'hit',sh:['前方 5×5，活著的怪下一步不能攻擊','前方 5×5，活著的怪下一步不能攻擊']},
 reaper:{n:'收割輪',f:['scythe','hammer'],b:3,d:[72,99,135],s:[box(2),box(2),box(2)],k:'hit',sh:['身邊兩圈 24 格','身邊兩圈 24 格','身邊兩圈 24 格']},
};
const maxLv=id=>WEAPONS[id].f?2:4; // 資料表有幾級（舊版 的合體只用 1 級）
const SPELLS=['frost','trail','bolt','cannon','bombard']; // 冰火雷風地
const FUSIONS=['glacier','tempest','plague','flare','icicle','steam','coldbolt','firetwist','magstorm','sandstorm'], BASE=SPELLS;
const SLOTS=3,KEY_MAX=5,SIDE_MAX=3,KEY_FUSE=5,FUSE_AT=3; // 格數；關鍵系、其他系最高幾層；合體要關鍵系第 5 層＋另一系第 3 層
// 五類怪：每類只怕一系、耐一系
const TYPES={
 soft:{n:'軟黏',weak:'frost',res:'cannon',k:['slime','splitter','frog']},
 fur:{n:'毛皮',weak:'trail',res:'frost',k:['wolf','boar']},
 light:{n:'輕小',weak:'cannon',res:'bombard',k:['bat','rat','bomber']},
 shell:{n:'硬殼',weak:'bombard',res:'bolt',k:['golem','shield','archer']},
 robe:{n:'穿袍',weak:'bolt',res:'trail',k:['mage','shaman']},
};
const WIDE={frost:4,trail:4,bolt:3,cannon:3,bombard:3}; // 關鍵系第 3 層「廣」用第幾種形狀；冰、火的形狀 2 和 3 一樣大，所以用 4
const FASTER={cannon:2}; // 關鍵系第 3 層「快」節拍少幾步，沒寫的少 1
const WIDE_DMG=0.6,FAST_DMG=1.5; // 關鍵系第 3 層起的傷害倍率：廣打得多、每隻較輕；快格子少、打得重
const LINK={frost:'凍住牠',trail:'讓牠燒起來',bolt:'打斷牠的攻擊',cannon:'把牠吹遠',bombard:'裂開牠的殼'};
// 怕的怪被這一下打死時，效果落到周圍 8 格的怪
const SPILL={frost:'旁邊的怪凍 1 步',trail:'火撲向旁邊的怪',bolt:'打斷旁邊的怪',cannon:'把旁邊的怪吹開 1 格',bombard:'裂開旁邊硬殼怪的殼'};
const isDrop=id=>WEAPONS[id].k==='drop';

// 被動和戰旗的倍率（每個）
const PW={crown:.2,power:.25,horn:.5,quick:.7,heavy:.3,oil:.5,back:.8,rush:.4,stand:.6,combo:.5};
const PASSIVES={
 power:{n:'法力',m:3,t:['所有法術傷害 +25%','所有法術傷害再 +25%','所有法術傷害再 +25%']},
 armor:{n:'護盾',m:3,t:['每 12 步自動擋掉 1 次傷害','改成每 9 步擋 1 次','改成每 6 步擋 1 次']},
 heart:{n:'體力',m:3,t:['血量上限 +5，並補 5 血','血量上限再 +5，並補 5 血','血量上限再 +5，並補 5 血']},
 magnet:{n:'聚能',m:2,t:['撿經驗的距離 +3 格','撿經驗的距離再 +3 格']},
 book:{n:'筆記本',m:2,t:['經驗 +35%','經驗再 +35%']},
 horn:{n:'號角',m:3,t:['齊射加成多一半（同一步 2 把以上一起開火才有）','齊射加成變成原本的 2 倍','齊射加成變成原本的 2.5 倍']},
 quick:{n:'手套',m:2,t:['節拍 1～2 步的武器傷害 +70%','節拍 1～2 步的武器傷害再 +70%']},
 heavy:{n:'砝碼',m:3,t:['節拍 4 步以上的武器傷害 +30%','節拍 4 步以上的武器傷害再 +30%','節拍 4 步以上的武器傷害再 +30%']},
 hourglass:{n:'沙漏',m:1,t:['節拍 4 步以上的武器快 1 步']},
 oil:{n:'油壺',m:3,t:['火、毒、地雷傷害 +50%，多留 2 步','火、毒、地雷傷害再 +50%，再多留 2 步','火、毒、地雷傷害再 +50%，再多留 2 步']},
 fang:{n:'尖牙',m:3,t:['每殺 20 隻補 1 血','改成每殺 14 隻','改成每殺 9 隻']},
 thorn:{n:'仙人掌',m:2,t:['打到你的怪受 8 傷害，並凍住 1 步','改成 20 傷害，凍住 2 步']},
 slide:{n:'滑步鞋',m:3,t:['每 5 步一次：往怪身上走會和牠換位置','改成每 3 步一次','改成每 2 步一次']},
 back:{n:'手鏡',m:2,t:['打身後的怪傷害 +80%（留在地上的不算）','打身後的怪傷害再 +80%（留在地上的不算）']},
 rush:{n:'衝勁羽毛',m:2,t:['同方向連走 2 步以上：傷害 +40%','同方向連走 2 步以上：傷害再 +40%']},
 stand:{n:'專注',m:2,t:['原地等的那一步：傷害 +60%','原地等的那一步：傷害再 +60%']},
 combo:{n:'戰鼓',m:2,t:['一步殺 3 隻以上：下一步傷害 +50%','一步殺 3 隻以上：下一步傷害再 +50%']},
};
const TALENTS=['power','heart','armor','magnet','stand']; // 舊版 拿得到的五種被動；其他被動留給以後的職業
const talentMax=(id,s)=>SPELLS.includes(id)?(s&&s.key===id?KEY_MAX:SIDE_MAX):PASSIVES[id].m;
const ENEMIES={
 slime:{n:'泥怪',hp:2,d:1,x:1,t:'每步走 1 格，貼到就打'},
 bat:{n:'蝙蝠',hp:1,d:1,x:1,t:'每 2 步斜飛 1 格，斜角也咬得到'},
 wolf:{n:'狼',hp:2,d:1,x:1,t:'每步跑 2 格，2 格內就咬得到'},
 archer:{n:'骷髏弓手',hp:2,d:1,x:2,t:'同一排就瞄準，下一步射整條線'},
 bomber:{n:'炸彈怪',hp:2,d:3,x:2,t:'靠近後 2 步爆炸 3×3；先打死牠只炸別的怪'},
 splitter:{n:'雙頭泥怪',hp:4,d:1,x:2,t:'打死裂成 2 隻泥怪'},
 golem:{n:'石像兵',hp:9,d:2,x:3,t:'每 2 步走 1 格，很硬，會擋路'},
 boar:{n:'野豬',hp:4,d:2,x:2,t:'同一排就蓄力，下一步衝過整條線'},
 mage:{n:'火法師',hp:3,d:2,x:3,t:'在你腳下畫圈，2 步後燒 3×3'},
 shaman:{n:'巫醫',hp:4,d:1,x:3,t:'每 3 步幫附近的怪補血'},
 frog:{n:'跳蛙',hp:3,d:1,x:2,t:'每 3 步跳一次，先標落點，最遠 2 格；你躲開，牠就發呆 1 步'},
 shield:{n:'盾兵',hp:3,d:2,x:2,t:'正面擋住，最多只受 1；繞到側面或背後打。走路時才轉向'},
 rat:{n:'偷寶鼠',hp:2,d:0,x:1,t:'不打人，偷吃寶石就往外逃；殺掉吐出兩倍，逃掉就沒了'},
 // 頭目
 mudking:{n:'泥王',hp:45,d:2,x:12,boss:1,t:'拍地打兩圈；召喚泥怪'},
 marshal:{n:'骨弩將軍',hp:160,d:2,x:12,boss:1,t:'十字射整排整列；召喚弓手'},
 tusk:{n:'獠牙巨豬',hp:400,d:3,x:12,boss:1,t:'衝撞 3 格寬的整條路'},
 pyre:{n:'焚火巫后',hp:1000,d:3,x:12,boss:1,t:'同時燒你腳下和你前方兩塊 3×3'},
 bell:{n:'午夜鐘魔',hp:3350,d:3,x:12,boss:1,t:'敲鐘震一半的格子（棋盤狀）；放震波；召喚狼'},
};
for(const y in TYPES)for(const k of TYPES[y].k)ENEMIES[k].ty=y;
const typeOf=k=>ENEMIES[k].ty?TYPES[ENEMIES[k].ty]:null;
const nameOf=k=>k==='night'?'漫長的夜':ENEMIES[k].n;
// 每關設定：[怪, 權重, 從第幾步開始]；first＝保證在第幾步出現一隻（標記早 1 步放）
const STAGES=[
 {n:'村口',hp:1,mg:1,add:0,r0:45,r1:90,mix:[['slime',10,0],['bat',4,8],['frog',4,14],['rat',2,22],['shield',3,32],['archer',3,44]],first:[['bat',8],['frog',14],['rat',22],['shield',32],['archer',44]],end:'boss',boss:['mudking']},
 {n:'枯樹林',hp:3,mg:3,add:0,r0:75,r1:135,mix:[['slime',10,0],['bat',4,0],['wolf',4,10],['archer',3,15],['frog',3,0],['rat',2,8],['shield',3,20],['splitter',2,30]],end:'boss',boss:['marshal']},
 {n:'採石場',hp:9,mg:9,add:0,r0:120,r1:210,mix:[['slime',10,0],['wolf',4,0],['bomber',4,5],['golem',2,14],['archer',3,10],['shield',3,0],['frog',2,20],['rat',2,10],['splitter',3,20]],end:'boss',boss:['tusk']},
 {n:'荒廢神殿',hp:28.125,mg:22.5,add:2,r0:165,r1:290,mix:[['slime',10,0],['bat',4,0],['wolf',4,0],['boar',3,5],['mage',2,14],['golem',2,20],['bomber',3,0],['frog',3,0],['shield',3,10],['rat',2,10]],end:'boss',boss:['pyre']},
 {n:'鐘樓',hp:61.25,mg:49,add:3,r0:230,r1:400,mix:[['slime',12,0],['wolf',5,0],['bat',4,0],['archer',3,0],['boar',2,5],['mage',2,10],['shaman',2,10],['golem',2,10],['bomber',4,0],['splitter',3,0]],end:'boss',boss:['bell']},
];
const BOOM=4; // 炸彈怪炸到別的怪：4 × 該關血量倍率，剛好清掉泥怪和弓手
const MODS={
 bats:{n:'蝙蝠洞',k:'bat',w:22,q:1,lv:1,t:'多很多蝙蝠'},
 wolves:{n:'狼穴',k:'wolf',w:16,q:1,lv:2,t:'多很多狼'},
 arrows:{n:'箭塔',k:'archer',w:16,q:1,lv:2,t:'多很多弓手'},
 quarry:{n:'石像林',k:'golem',w:13,q:1,lv:2,t:'多很多石像兵'},
 powderhouse:{n:'火藥庫',k:'bomber',w:18,q:1,lv:1,t:'多很多炸彈怪'},
 pigs:{n:'豬圈',k:'boar',w:13,q:1,lv:3,t:'多很多野豬'},
 coven:{n:'法師營地',k:'mage',w:7,q:1,lv:3,t:'多很多火法師'},
 horde:{n:'大遷徙',k:'slime',w:10,q:1.5,lv:3,t:'怪的數量多 50%'},
 calm:{n:'小路',k:'slime',w:4,q:0.7,lv:0,t:'怪的數量少 30%'},
};
const REWARDS={
 heal:{n:'營火',v:1,t:'血補滿，血量上限 +6'},
 maxhp:{n:'生命果',v:2,t:'血量上限 +12，並補 12 血'},
 forge:{n:'鐵匠',v:3,t:'層數最低的 2 種其他系各往上 1 層'},
 tome:{n:'卷軸',v:3,t:'拿到 2 點天賦'},
 charm:{n:'護符',v:1,t:'下一關擋掉 8 次傷害'},
 crown:{n:'戰旗',v:3,t:'所有法術傷害永久 +20%，血量上限 −3'},
};

// ───── 形狀展開快取：id|lv|面向|位置 → 格子 ─────
const cache=new Map();
function cellsOf(id,lv,x,y,f){const key=id+lv+'|'+(at(x,y)*4+f);let c=cache.get(key);if(c)return c;
 c=[];for(const[a,b]of WEAPONS[id].s[lv-1]){const nx=x+a*DX[f]-b*DY[f],ny=y+a*DY[f]+b*DX[f];if(inb(nx,ny))c.push(at(nx,ny))}
 cache.set(key,c);return c}
const lvP=(s,id)=>s.pas[id]||0;
// 一把法術的形狀等級 sh 和傷害等級 dl（由層數推出來）；測試直接塞 {id,lv} 的就都用 lv
const shOf=w=>w.sh||w.lv, dlOf=w=>w.dl||w.lv;
function tier(s,id,lv,fork=s.fork){if(id!==s.key)return{id,lv,sh:lv>=3?3:1,dl:Math.min(3,lv)};return{id,lv,sh:lv<3?lv:fork===1?2:WIDE[id],dl:Math.min(4,lv),m:lv<3?1:fork===1?FAST_DMG:WIDE_DMG}}
function beatOf(s,id){let b=WEAPONS[id].b;if(id===s.key&&s.fork===1)b-=FASTER[id]||1;return b>=4&&lvP(s,'hourglass')?Math.max(3,b-1):b}
const countdown=(s,id)=>{const b=beatOf(s,id);return b-s.step%b};
const frontOf=(f,x,y,ex,ey)=>(ex-x)*DX[f]+(ey-y)*DY[f];
function nearTargets(s,w,x,y,f){const o=[];for(const e of s.en)if(e.hp>0&&frontOf(f,x,y,e.x,e.y)>=0)o.push(e);
 o.sort((p,q)=>(abs(p.x-x)+abs(p.y-y))-(abs(q.x-x)+abs(q.y-y))||p.i-q.i);return o.slice(0,WEAPONS[w.id].c[shOf(w)-1])}
// 給畫面用：某把武器在某位置、面向會打到哪些格
function footprint(s,w,x=s.x,y=s.y,f=s.f){return targetCells(s,w,x,y,f).filter(c=>!s.rocks.includes(c)||WEAPONS[w.id].k!=='drop')}
// 開火會打到的格：最近幾隻型＝那幾隻站的格（爆炎再加周圍 8 格，每格只算一次，所以每隻怪最多受 1 次）
function targetCells(s,w,x,y,f){const d=WEAPONS[w.id];if(d.k!=='near')return cellsOf(w.id,shOf(w),x,y,f);const t=nearTargets(s,w,x,y,f);if(!d.splash)return t.map(e=>at(e.x,e.y));
 const o=new Set();for(const e of t)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(inb(e.x+i,e.y+j))o.add(at(e.x+i,e.y+j));return[...o]}
// 傷害 ＝（武器本身＋齊射加成）× 倍率。常駐倍率：戰旗、啞鈴、手套、砝碼、油壺，互相乘
function multOf(s,id){const w=WEAPONS[id],b=beatOf(s,id);let m=(1+PW.crown*s.might)*(1+PW.power*lvP(s,'power'));
 if(b<=2)m*=1+PW.quick*lvP(s,'quick');if(w.b>=4)m*=1+PW.heavy*lvP(s,'heavy');if(w.k==='drop')m*=1+PW.oil*lvP(s,'oil');return m}
const rnd=x=>Math.max(1,Math.floor(x+0.5+1e-9));
function baseDmg(s,id,lv){return rnd(WEAPONS[id].d[lv-1]*multOf(s,id))}
// 齊射：同一步 2 把以上一起開火，每把都多加「一起開火的武器齊射點數總和」。1～4 級算 1、3、5、7 點，合體算 18、23 點
const salvoLv=w=>WEAPONS[w.id].f?13+5*w.lv:2*Math.min(4,w.lv)-1; // 第 5 層同第 4 層
const salvoOf=(s,fire)=>fire.length<2?0:Math.round(fire.reduce((n,w)=>n+salvoLv(w),0)*(1+PW.horn*lvP(s,'horn')));
// 這一步才成立的倍率：衝勁羽毛、船錨、戰鼓
function nowMult(s,wait){return(s.run>=2?1+PW.rush*lvP(s,'rush'):1)*(wait?1+PW.stand*lvP(s,'stand'):1)*(s.rushOn?1+PW.combo*lvP(s,'combo'):1)}
const backDmg=(s,d)=>lvP(s,'back')?rnd(d*PW.back*lvP(s,'back')):0; // 打身後的怪多幾點
// 一次開火每下多少。留在地上會跳很多次的（火、毒），齊射只加三分之一
function fireDmg(s,w,add,now){const df=WEAPONS[w.id];return rnd((df.d[dlOf(w)-1]+(df.k==='drop'&&df.g!=='mine'?add/3:add))*multOf(s,w.id)*(w.m||1)*now)}

// ───── 開局 ─────
function newGame(seed,opts){
 const s={v:8,key:null,fork:null,seed:seed|0,rng:(seed|0)^0x3b9aca07,phase:'play',step:0,L:0,t:0,x:5,y:HOLD,f:0,run:0,hp:24,mhp:24,armorT:0,slideT:0,rollT:0,guard:0,rushOn:0,might:0,
  xp:0,lv:1,need:need(1),pts:0,up:0,spells:[],slots:[null,null,null],fuse:null,weapons:[],pas:{},en:[],nid:1,gems:[],traps:[],marks:[],haz:[],rocks:[],bud:0,mod:'calm',routes:null,go:null,
  leech:0,kills:0,best:0,most:0,hurtBy:{},dmgBy:{},taken:0,stolen:0,res:null};
 startLevel(s,0,'calm');opening(s);s.phase='key';if(opts&&opts.key)setKey(s,opts.key);return s}
// 關鍵技能：開局選一系，一局不換，固定在第 1 格。newGame(seed,{key}) 給測試和模擬直接指定，結果和操作 {t:'key',id} 一樣
function setKey(s,id){s.key=id;s.spells=[{id,lv:1}];s.slots=[id,null,null];sync(s);s.phase='play'}
// 聯動：其他系點到第 2 層就開，不必裝在格子裡
const linksOf=s=>s.spells.filter(p=>p.id!==s.key&&p.lv>=2).map(p=>p.id);
const elsOf=(s,id)=>WEAPONS[id].f?WEAPONS[id].f:id===s.key?[id,...linksOf(s)]:[id];
// 這一系的關鍵技能要先破防才用得到這個聯動嗎（怕 id 的那類怪正好耐 key）
const breaks=(key,id)=>Object.values(TYPES).some(y=>y.res===key&&y.weak===id);
const linkText=(key,id)=>WEAPONS[key].n+'打到怕'+WEAPONS[id].n+'的怪會'+LINK[id]+(breaks(key,id)?'；牠耐'+WEAPONS[key].n+'，第 1 下先破防':'');
// ───── 法術和格子 ─────
const spLv=(s,id)=>{for(const p of s.spells)if(p.id===id)return p.lv;return 0};
// weapons＝正在裝備的，由 spells、slots、fuse 推出來；只在那三項變動時重算
function sync(s){s.weapons=s.slots.filter(Boolean).map(id=>tier(s,id,spLv(s,id)));if(s.fuse)s.weapons.push({id:s.fuse,lv:1})}
const fuseAt=(s,q)=>q===s.key?KEY_FUSE:FUSE_AT;
const keyFusions=s=>FUSIONS.filter(id=>WEAPONS[id].f.includes(s.key)); // 這局可能用到的 4 種
// 合體還缺什麼；空陣列＝可以用
function fuseWhy(s,id){const o=[];if(!WEAPONS[id].f.includes(s.key))o.push('不含關鍵技能');for(const q of WEAPONS[id].f){const l=spLv(s,q),n=WEAPONS[q].n,m=fuseAt(s,q);if(!l)o.push('還沒學'+n);else{if(l<m)o.push(n+'還差 '+(m-l)+' 層');if(!s.slots.includes(q))o.push(n+'沒裝上')}}return o}
const fusable=s=>FUSIONS.filter(id=>!fuseWhy(s,id).length);
function fixFuse(s){const a=fusable(s);if(!a.includes(s.fuse))s.fuse=a[0]||null;sync(s)}
const canPt=s=>[...SPELLS.filter(id=>spLv(s,id)<talentMax(id,s)),...TALENTS.filter(id=>lvP(s,id)<PASSIVES[id].m)];
// 點 1 點天賦（不扣點，cardInfo 也用這個算前後差別）
function learn(s,id,ev,i){if(SPELLS.includes(id)){const p=s.spells.find(q=>q.id===id);if(p){p.lv++;if(id===s.key&&p.lv===3)s.fork=i===1?1:0}else{s.spells.push({id,lv:1});const i=s.slots.indexOf(null);if(i>=0)s.slots[i]=id}fixFuse(s)}
 else{s.pas[id]=lvP(s,id)+1;if(id==='heart'){s.mhp+=5;heal(s,5,ev)}}}
// 全部點滿以後，每 1 點自動換成回血和血量上限
function spare(s,ev){if(s.pts>0&&!canPt(s).length){const n=s.pts;s.pts=0;for(let i=0;i<n;i++){s.mhp+=MEAL.max;heal(s,MEAL.hp,ev)}ev&&ev.push({e:'meal',n})}}
const talentActions=s=>s.pts>0&&(s.phase==='play'||s.phase==='prep'||s.phase==='level')?canPt(s).flatMap(id=>id===s.key&&spLv(s,id)===2?[{t:'pt',id,i:0},{t:'pt',id,i:1}]:[{t:'pt',id}]):[]; // 關鍵系第 3 層二選一：i 0 廣、1 快
function prepActions(s){const o=[],out=s.spells.filter(p=>!s.slots.includes(p.id)),n=s.slots.filter(Boolean).length;
 for(let i=1;i<SLOTS;i++){for(const p of out)o.push({t:'slot',i,id:p.id});for(const id of s.slots)if(id&&id!==s.key&&id!==s.slots[i])o.push({t:'slot',i,id});if(s.slots[i]&&n>1&&s.spells.length<SLOTS)o.push({t:'slot',i,id:null})}
 for(const id of fusable(s))if(id!==s.fuse)o.push({t:'fuse',id});
 if(n>=(s.spells.length<SLOTS?1:SLOTS))o.push({t:'go'});return o} // 選到已裝在別格的＝兩格對調；開始一定在最後
// 下一關會出現的怪：這關的表＋路線加的＋頭目（兩隻頭目的關卡只會來其中一隻）
function foesOf(L,mod){const st=STAGES[L],o=st.mix.map(m=>({k:m[0]})),k=MODS[mod].k,h=o.find(q=>q.k===k);if(mod!=='calm'){if(h)h.more=1;else o.push({k,more:1})}for(const b of st.boss||[])o.push({k:b,boss:1});return o}
// 開場的怪：只有新的一局第 1 關。正前方 3 格一隻、右邊 4 格一隻；被石頭佔住就找離目標最近的空格（同距離取格子編號小的），不落在玩家 2 格內。不抽亂數
function opening(s){for(const[tx,ty,lo,hi]of[[5,HOLD-3,3,99],[9,HOLD,4,5]]){let b=-1,bd=1e9;for(let c=0;c<N;c++){const x=c%W,y=(c/W)|0,m=abs(x-s.x)+abs(y-s.y),d=abs(x-tx)+abs(y-ty);if(d>=bd||cheb(x,y,s.x,s.y)<=2||m<lo||m>hi||s.rocks.includes(c)||s.en.some(e=>e.x===x&&e.y===y))continue;b=c;bd=d}if(b>=0)s.en.push(mk(s,'slime',b%W,(b/W)|0))}}
function need(l){return 4+l*2+Math.floor(l*l/14)}
function dist(s){const d=new Int8Array(N).fill(-1),q=[at(s.x,s.y)];const R=s.rocks;for(let i=0;i<R.length;i++)d[R[i]]=-2;d[q[0]]=0;
 for(let h=0;h<q.length;h++){const c=q[h],x=c%W,y=(c/W)|0,v=d[c]+1;
  if(x>0&&d[c-1]===-1){d[c-1]=v;q.push(c-1)}if(x<W-1&&d[c+1]===-1){d[c+1]=v;q.push(c+1)}if(y>0&&d[c-W]===-1){d[c-W]=v;q.push(c-W)}if(y<H-1&&d[c+W]===-1){d[c+W]=v;q.push(c+W)}}
 d.n=q.length;return d}
// 從一群格子往外算幾步到（只有石頭擋路）；edgeOf＝到場邊幾步
function flood(R,src){const d=new Int8Array(N).fill(99),q=src.slice();for(const c of q)d[c]=0;for(let h=0;h<q.length;h++){const c=q[h],x=c%W,y=(c/W)|0;for(let k=0;k<4;k++){const X=x+DX[k],Y=y+DY[k],n=at(X,Y);if(inb(X,Y)&&d[n]===99&&!R.includes(n)){d[n]=d[c]+1;q.push(n)}}}return d}
const edges=new WeakMap();function edgeOf(R){let d=edges.get(R);if(!d){const o=[];for(let c=0;c<N;c++){const x=c%W,y=(c/W)|0;if((x===0||y===0||x===W-1||y===H-1)&&!R.includes(c))o.push(c)}edges.set(R,d=flood(R,o))}return d}
function startLevel(s,L,mod){
 s.L=L;s.t=0;s.x=5;s.y=HOLD;s.run=0;s.en=[];s.gems=[];s.traps=[];s.marks=[];s.haz=[];s.rocks=[];s.bud=0;s.mod=mod;
 s.row=0;s.gi=0;s.shut=0;s.gn=0;s.idle=0;s.bt=0;s.boss=null; // 前進幾排、開過幾道柵欄、柵欄關著、這群原本幾隻、幾步沒前進、頭目戰第幾步、頭目是誰
 const occ=new Array(N).fill(null);for(let y=H-1;y>=0;y--)genRow(s,occ,y,L===0||y>HOLD-3);
 s.phase='play'}

// ───── 長地圖 ─────
// 視窗最多能捲到第幾排：下一道還沒開的柵欄，或頭目場
const lockRow=s=>s.gi<GATES.length?GATES[s.gi]:ROWS;
// 這關的怪總量（照 舊版 的出怪速度 × 60 步），零星和三群怪都從這裡分
const crowd=s=>{const st=STAGES[s.L];return(st.r0+st.r1)/2*LAST/100*MODS[s.mod].q};
const groupLeft=s=>{let n=0;for(const e of s.en)if(e.g===s.gi+1&&e.hp>0)n++;return n};
// 進度（畫面和 AI 共用）：gate、boss＝離下一道柵欄、離頭目還有幾排；left、open＝這群還剩幾隻、剩幾隻就開
function progress(s){return{row:s.row,rows:ROWS,gates:GATES,opened:s.gi,shut:!!s.shut,gate:s.gi<GATES.length?GATES[s.gi]-s.row:null,boss:ROWS-s.row,k:STAGES[s.L].boss[0],arena:s.row>=ROWS,left:groupLeft(s),total:s.gn,open:Math.floor(s.gn*GATE_OPEN),idle:s.idle}}
// 產生視窗第 y 排（絕對第 s.row＋HOLD−y 排）。石頭：上下左右斜角都不相鄰，所以圍不出死路；x=1、x=9 不放，免得斜飛的蝙蝠卡在邊上
function genRow(s,occ,y,quiet){const st=STAGES[s.L],md=MODS[s.mod],ab=s.row+HOLD-y,r=ab-HOLD,tt=Math.max(0,r)*LAST/ROWS;
 const g=GATES.findIndex(v=>v+HOLD===ab),gr=GATES.findIndex(v=>ab>=v+3&&ab<v+HOLD),me=c=>c===at(s.x,s.y);
 const nr=s.L===0?(RL.int(s,3)?0:1):s.mod==='quarry'?RL.int(s,3):RL.int(s,2);
 if(g<0&&ab<ROWS+4)for(let i=0;i<nr;i++){const x=RL.int(s,W),c=at(x,y);if(x===1||x===W-2||occ[c]||cheb(x,y,s.x,s.y)<2||s.gems.some(q=>q.x===x&&q.y===y)||s.marks.some(q=>q.x===x&&q.y===y)||s.rocks.some(q=>cheb(q%W,(q/W)|0,x,y)<2))continue;s.rocks=s.rocks.concat(c);s.traps=s.traps.filter(t=>t.x!==x||t.y!==y)}
 if(quiet||g>=0||ab>=ROWS+4)return;
 const put=(k,gi)=>{const o=[];for(let x=0;x<W;x++){const c=at(x,y);if(!occ[c]&&!me(c)&&!s.rocks.includes(c))o.push(x)}if(!o.length||s.en.length>=62)return;const e=mk(s,k,o[RL.int(s,o.length)],y);e.sl=1;if(gi>=0){e.g=gi+1;s.gn++}s.en.push(e);occ[at(e.x,e.y)]=e};
 if(st.first)for(const[k,t]of st.first)if(Math.round(t*ROWS/LAST)===r)put(k,-1);
 if(gr>=0){const n=Math.max(4,Math.round(crowd(s)*DEN.gate*DEN.grow[gr])),i=ab-GATES[gr]-3;for(let q=Math.floor(n*i/4);q<Math.floor(n*(i+1)/4);q++)put(roll(s,st,md,tt),gr);return}
 s.bud+=Math.round((st.r0+(st.r1-st.r0)*Math.min(1,tt/LAST))*md.q*DEN.row);while(s.bud>=100){s.bud-=100;put(roll(s,st,md,tt),-1)}}
// 往前走超過第 HOLD 排：整個視窗往前捲。平常 1 排；柵欄剛開時人站得比較前面，每步多捲 1 排，直到人回到第 HOLD 排。回傳捲了幾排
function advance(cx,k){const{s,occ,ev}=cx;if(s.f!==0||s.y>=HOLD)return 0;const n=Math.min(HOLD-s.y,k+1,lockRow(s)-s.row);if(n<=0)return 0;
 const was=ROWS-s.row,gone=[],on=o=>o.y<H;s.row+=n;s.y+=n;s.idle=0;cx.up=n;
 for(const e of s.en){e.y+=n;if(!on(e))gone.push(e.i)}s.en=s.en.filter(on);occ.fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
 const sh=a=>a.map(o=>({...o,y:o.y+n})).filter(on),cs=a=>a.map(c=>c+n*W).filter(c=>c<N);
 s.gems=sh(s.gems);s.traps=sh(s.traps);s.marks=sh(s.marks);s.rocks=cs(s.rocks);
 s.haz=s.haz.filter(h=>!gone.includes(h.id)).map(h=>{const o={...h,c:cs(h.c)};if(h.p)o.p=cs(h.p);return o}).filter(h=>h.c.length);
 if(ev){ev.push({e:'row',n,row:s.row,gate:s.gi<GATES.length?GATES[s.gi]-s.row:null,boss:ROWS-s.row,gone});for(const q of NEAR)if(was>q&&ROWS-s.row<=q)ev.push({e:'near',n:q,k:STAGES[s.L].boss[0]})}
 return n}
// 柵欄、頭目場：不抽亂數，往前算的假局面也照做
function march(cx){const{s,occ,ev,up}=cx;
 if(up&&s.gi<GATES.length&&s.row===GATES[s.gi]){s.shut=1; // 柵欄＝最上面一整排石頭；站在那排的怪往下擠到最近的空格
  for(const e of s.en.filter(e=>e.y===0)){let b=-1,bd=1e9;for(let c=W;c<N;c++){const d=abs(c%W-e.x)+((c/W)|0);if(d<bd&&!occ[c]&&!s.rocks.includes(c)&&c!==at(s.x,s.y)){b=c;bd=d}}occ[at(e.x,0)]=null;e.x=b%W;e.y=(b/W)|0;occ[b]=e}
  s.rocks=s.rocks.filter(c=>c>=W);for(let x=0;x<W;x++)s.rocks.push(x);s.traps=s.traps.filter(t=>t.y>0);s.marks=s.marks.filter(m=>m.y>0);
  ev&&ev.push({e:'shut',i:s.gi,left:groupLeft(s),total:s.gn,open:Math.floor(s.gn*GATE_OPEN)});return}
 if(s.shut&&groupLeft(s)<=s.gn*GATE_OPEN){s.shut=0;s.rocks=s.rocks.filter(c=>c>=W);ev&&ev.push({e:'open',i:s.gi});s.gi++;s.gn=0;s.idle=0}
 if(up&&s.row===ROWS){for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.rocks=[];s.marks=[];s.haz=[];occ.fill(null);s.bud=0;
  s.boss=STAGES[s.L].boss[0];const e=mk(s,s.boss,5,2);e.m=1;e.z=1;s.en.push(e);occ[at(5,2)]=e;ev&&ev.push({e:'boss',k:s.boss,id:e.i,x:5,y:2})}}

// ───── 複製（手寫，比 JSON 快） ─────
function clone(s){const o={...s};o.spells=s.spells.map(p=>({...p}));o.slots=s.slots.slice();o.weapons=s.weapons.map(w=>({...w}));o.pas={...s.pas};o.en=s.en.map(e=>({i:e.i,k:e.k,x:e.x,y:e.y,hp:e.hp,mh:e.mh,a:e.a,z:e.z,m:e.m,f:e.f||0,v:e.v||0,q:e.q||0,b:e.b||0,bd:e.bd||0,bw:e.bw||0,c:e.c||0,sl:e.sl||0,g:e.g||0,nx:e.nx||0})); // b＝還會燒幾步、bd 每步幾點、bw 哪招點的，c＝破防了（硬殼怪是殼裂），f＝盾兵面向，v＝偷寶鼠肚子裡的經驗，q＝還有幾步不能攻擊，sl＝睡著，g＝第幾道柵欄的怪，nx＝追兵（不給經驗）
 o.gems=s.gems.slice();o.traps=s.traps.map(e=>({...e}));o.marks=s.marks.map(e=>({...e}));o.haz=s.haz.map(e=>({...e}));o.hurtBy={...s.hurtBy};o.dmgBy={...s.dmgBy};return o}

// 翻滾落點：2 格外在場內、不是石頭、沒有怪；中間那格不是石頭（可以有怪）。回傳 null＝可以翻，不然是原因
function rollBlock(s,d){const x=s.x+DX[d]*2,y=s.y+DY[d]*2;if(!inb(x,y))return'out';if(s.rocks.includes(at(x-DX[d],y-DY[d]))||s.rocks.includes(at(x,y)))return'rock';return s.en.some(e=>e.hp>0&&e.x===x&&e.y===y)?'foe':null}
function legalActions(s){if(s.phase==='over')return[];
 if(s.phase==='key')return SPELLS.map(id=>({t:'key',id}));
 if(s.phase==='level')return[...talentActions(s),{t:'keep'}];
 if(s.phase==='prep')return prepActions(s);
 if(s.phase==='route')return s.routes.map((c,i)=>({t:'r',i}));
 const o=[];for(let d=0;d<4;d++){const x=s.x+DX[d],y=s.y+DY[d];if(inb(x,y)&&!s.rocks.includes(at(x,y)))o.push({t:'m',d})}if(s.rollT<=0)for(let d=0;d<4;d++)if(!rollBlock(s,d))o.push({t:'d',d});o.push({t:'w'});return o} // 等一定在最後
function step(s,a){const L=a&&a.t==='pt'?talentActions(s):legalActions(s);if(!a||!L.some(b=>b.t===a.t&&b.d===a.d&&b.i===a.i&&(b.id||null)===(a.id||null)))throw Error('不合法的操作 '+JSON.stringify(a));
 const o=clone(s),ev=[];apply(o,a,ev);return{state:o,events:ev}}

// ───── 主流程：直接改 s（AI 往前算也用這個） ─────
function apply(s,a,ev){
 if(a.t==='key'){setKey(s,a.id);ev&&ev.push({e:'key',id:a.id});return}
 if(a.t==='pt'){s.pts--;learn(s,a.id,ev,a.i);ev&&ev.push({e:'pick',id:a.id});spare(s,ev);if(s.phase==='level'&&s.pts<=0)next(s,ev);return} // 戰鬥中和關前點天賦都不算 1 步
 if(a.t==='keep'){s.up=0;next(s,ev);return}
 if(a.t==='slot'){const j=a.id?s.slots.indexOf(a.id):-1;if(j>=0)s.slots[j]=s.slots[a.i];s.slots[a.i]=a.id||null;fixFuse(s);return}
 if(a.t==='fuse'){s.fuse=a.id;sync(s);return}
 if(a.t==='go'){const m=s.go;s.go=null;startLevel(s,s.L+1,m);ev&&ev.push({e:'go'});return}
 if(a.t==='r'){pickRoute(s,s.routes[a.i],ev);return}
 const occ=new Array(N).fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
 const cx={s,ev,occ,dead:[],kills:0,hurt:0,up:0};
 s.step++;s.t++;if(s.armorT>0)s.armorT--;if(s.slideT>0)s.slideT--;if(s.rollT>0)s.rollT--;
 // 1 玩家
 if(a.t==='m'){const nx=s.x+DX[a.d],ny=s.y+DY[a.d],o=occ[at(nx,ny)];
  s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;
  if(o){if(lvP(s,'slide')&&s.slideT<=0&&!ENEMIES[o.k].boss){occ[at(nx,ny)]=null;occ[at(s.x,s.y)]=o;o.x=s.x;o.y=s.y;s.x=nx;s.y=ny;s.slideT=UTIL.slide[lvP(s,'slide')-1];advance(cx,1);ev&&ev.push({e:'swap'})}
   else{s.run=0;ev&&ev.push({e:'bump',x:nx,y:ny});hit(cx,o,1,'bump')}}
  else{s.x=nx;s.y=ny;advance(cx,1)}}
 else if(a.t==='d'){ // 翻滾：移 2 格，這一步怪打不到
  const x=s.x,y=s.y,o=occ[at(x+DX[a.d],y+DY[a.d])];s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;s.x=x+DX[a.d]*2;s.y=y+DY[a.d]*2;s.rollT=ROLL-1;cx.roll=1;const up=advance(cx,2);
  ev&&ev.push({e:'roll',x,y:y+up,tx:s.x,ty:s.y,over:o?o.i:null})}
 else s.run=0;
 pickup(s,ev);
 // 2 身上在燒的先燒一下（這一步才點著的從下一步算起），再開火
 for(const e of s.en.filter(e=>e.b>0))if(e.b>0&&e.hp>0){e.b--;ev&&ev.push({e:'burn',id:e.i,x:e.x,y:e.y,n:e.bd,left:e.b});hit(cx,e,e.bd,e.bw,{dot:1});if(e.hp>0&&!e.b)e.bd=0}
 const fire=[];for(const w of s.weapons)if(s.step%beatOf(s,w.id)===0)fire.push(w);
 if(fire.length){
  const add=salvoOf(s,fire),now=nowMult(s,a.t==='w');
  if(ev&&fire.length>1)ev.push({e:'salvo',n:fire.length,add});
  for(const w of fire){const df=WEAPONS[w.id],els=elsOf(s,w.id),d=fireDmg(s,w,add,now),bk=backDmg(s,d);
   if(df.k==='drop'){const cs=cellsOf(w.id,shOf(w),s.x,s.y,s.f),life=df.life[shOf(w)-1]+2*lvP(s,'oil');
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,life,els});
    for(const c of cs){if(s.rocks.includes(c))continue;const ox=c%W,oy=(c/W)|0;let q=null;for(const t of s.traps)if(t.x===ox&&t.y===oy&&t.g===df.g){q=t;break}
     if(q){if(d>=q.d){q.d=d;q.w=w.id;q.els=els}q.t=Math.max(q.t,life)}else s.traps.push({x:ox,y:oy,g:df.g,d,t:life,w:w.id,els})}
   }else{const cs=targetCells(s,w,s.x,s.y,s.f);
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,bk,els});
    if(df.pull)shove(cx,s.x+3*DX[s.f],s.y+3*DY[s.f],-1,s.en.filter(e=>cheb(e.x,e.y,s.x+3*DX[s.f],s.y+3*DY[s.f])<=2));
    for(let i=0;i<cs.length;i++){const e=occ[cs[i]];if(e&&e.hp>0){cast(cx,e,d+(bk&&frontOf(s.f,s.x,s.y,e.x,e.y)<0?bk:0),w.id,els,1);if(e.hp>0&&!ENEMIES[e.k].boss){if(df.mute){freeze(s,e,0);e.q=Math.max(e.q||0,df.mute)}}}}
    blow(cx);
    if(df.push)shove(cx,s.x,s.y,1,cs.map(c=>occ[c]).filter(Boolean));
    if(df.burn){const b=rnd((df.burn[w.lv-1]+add/3)*multOf(s,w.id)*now);for(const c of cs){if(s.rocks.includes(c))continue;const ox=c%W,oy=(c/W)|0,q=s.traps.find(t=>t.x===ox&&t.y===oy&&t.g==='lava');if(q){if(b>=q.d){q.d=b;q.w=w.id;q.els=els}q.t=Math.max(q.t,df.blife)}else s.traps.push({x:ox,y:oy,g:'lava',d:b,t:df.blife,w:w.id,els})}}}}
 }
 // 3 地上的東西
 for(const t of s.traps){if(t.g==='mine'){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}else{const e=occ[at(t.x,t.y)];if(e&&e.hp>0){if(t.els)cast(cx,e,t.d,t.w,t.els);else hit(cx,e,t.d,t.w)}}t.t--}
 blow(cx);
 // 4 預告的攻擊落地
 resolveHaz(cx);
 // 5 敵人
 if(s.hp>0)enemies(cx);
 if(s.hp>0&&s.t>NIGHT&&s.t%3===0){s.hp--;s.taken++;cx.last=nameOf('night');s.hurtBy.night=(s.hurtBy.night||0)+1;ev&&ev.push({e:'hurt',n:1,k:'night',x:s.x,y:s.y})}
 for(const t of s.traps)if(t.g==='mine'&&t.t>0){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}
 s.traps=s.traps.filter(t=>t.t>0);
 const down=s.en.find(e=>e.m&&e.hp<=0);if(down)ev&&ev.push({e:'down',k:down.k,id:down.i,x:down.x,y:down.y});
 s.en=s.en.filter(e=>e.hp>0);
 s.rushOn=cx.kills>=3?1:0;if(cx.kills>s.best)s.best=cx.kills;if(s.en.length>s.most)s.most=s.en.length;
 if(s.hp<=0){s.hp=0;s.phase='over';s.res={win:false,reason:'被'+cx.last+(cx.last===nameOf('night')?'拖死':'打死'),stage:s.L+1};ev&&ev.push({e:'over'});return}
 // 6 出怪
 spawn(cx);
 // 7 過關
 if(s.boss&&!s.en.some(e=>e.m)){let v=0;for(const q of s.gems)v+=q.v;s.gems=[];addXp(s,v,ev);
  for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.haz=[];s.marks=[];s.traps=[];
  ev&&ev.push({e:'clear',L:s.L});
  if(s.L===LEVELS-1){s.phase='over';s.res={win:true,reason:'敲碎午夜鐘魔',stage:LEVELS};return}
  s.guard=0;heal(s,Math.ceil(s.mhp*0.35),ev);s.wait=1}
 next(s,ev)}
// 過關：選路 → 點天賦（還有點數才停）→ 關前
function next(s,ev){spare(s,ev);if(s.wait){makeRoutes(s);s.phase='route';return}
 if(s.up&&s.pts>0){s.phase='level';return}s.up=0;s.phase=s.go?'prep':'play'}
// 推（dir 1）或吸（dir −1）：以 (cx0,cy0) 為中心移 1 格；後面有東西、出界、石頭、玩家就不動。頭目不動
function shove(cx,x0,y0,dir,list){const{s,occ,ev}=cx,m=e=>cheb(e.x,e.y,x0,y0);
 for(const e of list.filter(e=>e.hp>0&&!ENEMIES[e.k].boss).sort((a,b)=>dir*(m(b)-m(a))||a.i-b.i)){const dx=e.x-x0,dy=e.y-y0,r=Math.max(abs(dx),abs(dy));if(!r)continue;
  const x=e.x+dir*(abs(dx)===r||dir<0?Math.sign(dx):0),y=e.y+dir*(abs(dy)===r||dir<0?Math.sign(dy):0),c=at(x,y);if(!inb(x,y)||occ[c]||s.rocks.includes(c)||(x===s.x&&y===s.y))continue;
  ev&&ev.push({e:'shove',id:e.i,x:e.x,y:e.y,tx:x,ty:y});occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[c]=e;
  if(e.k==='shield')s.haz=s.haz.filter(h=>h.id!==e.i); // 被移開就打不到了
  if(e.k==='bomber')for(const h of s.haz)if(h.id===e.i){h.c=[];for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if(inb(i,j))h.c.push(at(i,j))}}} // 炸的範圍跟著牠走
const UTIL={book:35,magnet:3,slide:[5,3,2]}; // 筆記本經驗加成 %、磁鐵每級多撿幾格、滑步鞋每幾步一次
function pickup(s,ev){const r=1+lvP(s,'magnet')*UTIL.magnet;let v=0,hit=0;for(const q of s.gems)if(cheb(q.x,q.y,s.x,s.y)<=r){v+=q.v;hit=1}
 if(hit){s.gems=s.gems.filter(q=>cheb(q.x,q.y,s.x,s.y)>r);addXp(s,v,ev)}}
function addXp(s,v,ev){if(!v)return;v=v*(1+UTIL.book/100*lvP(s,'book'));s.xp=Math.round((s.xp+v)*10)/10;ev&&ev.push({e:'xp',n:v});
 while(s.xp>=s.need){s.xp=Math.round((s.xp-s.need)*10)/10;s.lv++;s.need=need(s.lv);s.pts++;s.up=1}}
function heal(s,n,ev){const o=s.hp;s.hp=Math.min(s.mhp,s.hp+n);if(ev&&s.hp>o)ev.push({e:'heal',n:s.hp-o})}
function freeze(s,e,z){e.z=Math.max(e.z,z);s.haz=s.haz.filter(h=>h.id!==e.i);if(e.k==='bomber'||e.k==='boar'||e.k==='frog')e.a=0}
// ───── 怕和耐 ─────
// els＝這一下帶哪幾系。單系法術：本身那系是牠耐的＝耐，聯動繞不過；不然有一個是牠怕的＝怕。合體：有一系是牠怕的＝怕。頭目都不算；破防（c）以後不再算耐
function relOf(e,w,els){const y=typeOf(e.k);if(!y)return null;if(w===y.res&&!e.c)return'resist';return els.includes(y.weak)?'weak':null}
// 怕：傷害不變，活著就出效果，被這一下打死就讓周圍 8 格的怪出效果。耐：減半、沒有效果；聯動裡有牠怕的，這一下同時破防。
// 法術打中一隻怪。direct＝從玩家身上打出去的（會被盾擋）；留在地上的火不是
function cast(cx,e,n,w,els,direct){const{s,ev}=cx,rel=relOf(e,w,els),wk=rel==='weak'?typeOf(e.k).weak:null,z=direct&&rel!=='resist'&&WEAPONS[w].z||0,cr=wk==='bombard'&&!e.c;
 if(rel==='resist')n=rnd(n/2);
 if(cr)e.c=1; // 先裂殼再算盾，盾擋不住這一下
 if(wk==='trail')ignite(cx,e,rnd(n/2),w);
 if(direct&&n>1&&shielded(s,e)){ev&&ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=1}
 hit(cx,e,n,w,{rel,els});if(e.hp<=0){if(wk&&wk!=='trail')(cx.spill||(cx.spill=[])).push({k:wk,x:e.x,y:e.y,id:e.i});return} // 火在 die 裡撲開
 if(ENEMIES[e.k].boss)return;
 if(cr||(rel==='resist'&&els.includes(typeOf(e.k).weak))){e.c=1;ev&&ev.push({e:'crack',id:e.i,x:e.x,y:e.y,brk:cr?0:1})}
 if(z||wk==='frost'){freeze(s,e,z+(wk==='frost'?z?1:2:0));ev&&ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}
 if(wk==='bolt'){const had=s.haz.some(h=>h.id===e.i);s.haz=s.haz.filter(h=>h.id!==e.i);e.a=e.k==='mage'?6:0;ev&&ev.push({e:'stop',id:e.i,x:e.x,y:e.y,had:had?1:0})}
 if(wk==='cannon')(cx.blow||(cx.blow=[])).push(e)}
function ignite(cx,e,d,w){e.b=2;if(d>=e.bd){e.bd=d;e.bw=w}cx.ev&&cx.ev.push({e:'ignite',id:e.i,x:e.x,y:e.y,d:e.bd})}
// 吹走：同一招全部打完才推，免得同一隻被推進別格又挨一次。最多 2 格，被擋就停
function blow(cx){const P=spillOver(cx),L=cx.blow||[];cx.blow=null;const{s,ev}=cx,q={...cx,ev:null},m=e=>cheb(e.x,e.y,s.x,s.y);
 for(const{e,d}of P){if(L.includes(e))continue;const x=e.x,y=e.y;shove(q,d.x,d.y,1,[e]);ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y,from:d.id})}
 for(const e of L.filter(e=>e.hp>0).sort((a,b)=>m(b)-m(a)||a.i-b.i)){const x=e.x,y=e.y;shove(q,s.x,s.y,1,[e]);if(e.x!==x||e.y!==y)shove(q,s.x,s.y,1,[e]);ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y})}}
// 怕的怪被打死，效果落到周圍 8 格。也等同一招全部打完才算，只落在還活著的怪身上：不扣血、不連鎖、頭目沒事；同一招裡同一隻同一種只受一次。回傳要被風推的
function spillOver(cx){const D=cx.spill,P=[];if(!D)return P;cx.spill=null;const{s,ev,occ}=cx,seen=new Set();
 for(const d of D)for(let j=d.y-1;j<=d.y+1;j++)for(let i=d.x-1;i<=d.x+1;i++){const e=inb(i,j)&&occ[at(i,j)];if(!e||e.hp<=0||ENEMIES[e.k].boss||seen.has(d.k+e.i))continue;seen.add(d.k+e.i);
  if(d.k==='frost'){freeze(s,e,1);ev&&ev.push({e:'ice',id:e.i,x:i,y:j,z:e.z,from:d.id})}
  else if(d.k==='bolt'){const had=s.haz.some(h=>h.id===e.i);if(had)freeze(s,e,0);if(e.k==='mage')e.a=6;else if(e.k==='shaman')e.a=0;ev&&ev.push({e:'stop',id:e.i,x:i,y:j,had:had?1:0,from:d.id})}
  else if(d.k==='cannon')P.push({e,d});
  else if(d.k==='bombard'&&ENEMIES[e.k].ty==='shell'&&!e.c){e.c=1;ev&&ev.push({e:'crack',id:e.i,x:i,y:j,from:d.id})}}
 return P}
// 盾兵：玩家在牠面向的那一側（往前的距離比往旁邊的大；剛好 45 度算側面）
const shielded=(s,e)=>e.k==='shield'&&!e.c&&frontOf(e.f,e.x,e.y,s.x,s.y)>abs((s.x-e.x)*DY[e.f]+(s.y-e.y)*DX[e.f]);
// 從玩家身上打出去的（武器、尖刺）會被盾擋；地上的火、毒、地雷和爆炸沒有方向，不擋
function strike(cx,e,n,w){if(n>1&&shielded(cx.s,e)){cx.ev&&cx.ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=1}hit(cx,e,n,w)}
const faceTo=(s,e,tie)=>{const dx=s.x-e.x,dy=s.y-e.y;return abs(dx)>abs(dy)?(dx>0?1:3):abs(dy)>abs(dx)?(dy>0?2:0):tie===undefined?(dy>0?2:0):tie};

function hit(cx,e,n,w,m={}){const{s,ev}=cx;const o=Math.min(n,e.hp);e.hp-=n;s.dmgBy[w]=(s.dmgBy[w]||0)+o;if(ev){const h={e:'hit',id:e.i,x:e.x,y:e.y,n,w,rel:m.rel||null,els:m.els||[]};if(m.dot)h.dot=1;ev.push(h)}if(ev&&ENEMIES[e.k].boss&&e.hp>0&&e.hp<=e.mh*LOW&&e.hp+n>e.mh*LOW)ev.push({e:'low',id:e.i,k:e.k,x:e.x,y:e.y});if(e.sl){e.sl=0;ev&&e.hp>0&&ev.push({e:'wake',id:e.i,k:e.k,x:e.x,y:e.y,by:'hit'})}if(e.hp<=0)die(cx,e,w)}
function die(cx,e,w){const{s,ev,occ}=cx,c=at(e.x,e.y);if(occ[c]===e)occ[c]=null;s.kills++;cx.kills++;
 ev&&ev.push({e:'die',id:e.i,x:e.x,y:e.y,k:e.k,w});
 const v=e.nx?0:ENEMIES[e.k].x+(e.v||0)*2;if(e.v&&ev)ev.push({e:'spit',id:e.i,x:e.x,y:e.y,n:e.v*2});let q=s.gems.length-1;while(q>=0&&(s.gems[q].x!==e.x||s.gems[q].y!==e.y))q--;if(q>=0)s.gems[q]={x:e.x,y:e.y,v:v+s.gems[q].v};else if(v)s.gems.push({x:e.x,y:e.y,v});
 if(s.haz.length)s.haz=s.haz.filter(h=>h.id!==e.i);
 const fg=lvP(s,'fang');if(fg&&++s.leech>=[20,14,9][fg-1]){s.leech=0;heal(s,1,ev)}
 if(e.b>0||e.bd>0){const d=e.bd,by=e.bw;e.b=e.bd=0;ev&&ev.push({e:'flame',id:e.i,x:e.x,y:e.y,n:d}); // 燒死：往周圍 8 格撲出去，毛皮怪跟著燒
  for(let j=e.y-1;j<=e.y+1;j++)for(let i=e.x-1;i<=e.x+1;i++)if(inb(i,j)){const q=occ[at(i,j)];if(q&&q!==e&&q.hp>0){if(ENEMIES[q.k].ty==='fur')ignite(cx,q,rnd(d/2),by);hit(cx,q,d,by,{dot:1})}}}
 if(e.k==='splitter')for(let k=0,d=0;d<4&&k<2;d++){const x=e.x+DX[d],y=e.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){k++;const b=mk(s,'slime',x,y);b.z=1;s.en.push(b);occ[at(x,y)]=b}}
 if(e.k==='bomber'){ev&&ev.push({e:'boom',x:e.x,y:e.y,by:'you'});area(cx,e.x,e.y,1,Math.round(BOOM*STAGES[s.L].hp),w)}}
function area(cx,x,y,r,n,w){for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j)){const e=cx.occ[at(i,j)];if(e&&e.hp>0)hit(cx,e,n,w)}}
function boom(cx,t){t.t=0;cx.ev&&cx.ev.push({e:'boom',x:t.x,y:t.y,by:'you'});area(cx,t.x,t.y,1,t.d,t.w)}
// 怪在第 L 關的實際血量：頭目固定；火法師用 mg（難度調整不准動到牠），其他怪用 hp
const hpOf=(L,k)=>{const E=ENEMIES[k],st=STAGES[L];return E.boss?E.hp:Math.max(1,Math.round(E.hp*(k==='mage'?st.mg:st.hp)))};
function mk(s,k,x,y){const hp=hpOf(s.L,k);const e={i:s.nid++,k,x,y,hp,mh:hp,a:0,z:0,m:0,f:0,v:0,q:0,b:0,bd:0,bw:0,c:0,sl:0,g:0,nx:0};if(k==='shield')e.f=faceTo(s,e);return e}
function hurt(cx,n,k,x,y){const{s,ev}=cx;if(s.hp<=0)return;
 if(cx.roll){ev&&ev.push({e:'dodge',k,x,y,n});return} // 翻滾那一步：不扣血，也不用掉護盾和鐵甲
 if(s.guard>0){s.guard--;ev&&ev.push({e:'block',k,x,y});return}
 if(lvP(s,'armor')&&s.armorT<=0){s.armorT=[12,9,6][lvP(s,'armor')-1];ev&&ev.push({e:'block',k,x,y});return}
 s.hp-=n;s.taken+=n;cx.hurt+=n;cx.last=nameOf(k);s.hurtBy[k]=(s.hurtBy[k]||0)+n;ev&&ev.push({e:'hurt',n,k,x,y})}
const dmgOf=(s,k)=>ENEMIES[k].d?ENEMIES[k].d+STAGES[s.L].add:0;

function resolveHaz(cx){const{s,occ,ev}=cx;if(!s.haz.length)return;const now=[];const keep=[];for(const h of s.haz){h.t--;(h.t<=0?now:keep).push(h)}s.haz=keep;const me=at(s.x,s.y);
 for(const h of now){const src=s.en.find(e=>e.i===h.id);if(!src||src.hp<=0)continue;
  ev&&ev.push({e:'blast',k:h.k,c:h.c,x:src.x,y:src.y});
  const on=h.c.includes(me);if(on)hurt(cx,h.d,h.k,src.x,src.y);
  if(h.k==='bomber'){src.hp=0;occ[at(src.x,src.y)]=null;ev&&ev.push({e:'boom',x:src.x,y:src.y,by:'foe'});area(cx,src.x,src.y,1,Math.round(BOOM*STAGES[s.L].hp),'bump');
   s.gems.push({x:src.x,y:src.y,v:1})}
  if(h.k==='shield')src.z=1; // 出手的那步不走也不轉
  if(h.k==='frog'){const c=h.c[0],ox=src.x,oy=src.y;let to=on?-1:c;if(on){let b=1e9;for(let d=0;d<4;d++){const x=s.x+DX[d],y=s.y+DY[d],q=at(x,y),v=abs(x-ox)+abs(y-oy);if(inb(x,y)&&(!occ[q]||occ[q]===src)&&!s.rocks.includes(q)&&v<b){b=v;to=q}}}
   if(to>=0&&!occ[to]&&to!==me){occ[at(ox,oy)]=null;src.x=to%W;src.y=(to/W)|0;occ[to]=src}
   const got=on&&!cx.roll;src.a=got?2:1;src.z=1;ev&&ev.push({e:'hop',id:src.i,x:ox,y:oy,tx:src.x,ty:src.y,hit:got?1:0});if(!got&&ev)ev.push({e:'daze',id:src.i,x:src.x,y:src.y})}
  if(h.k==='boar'||h.k==='tusk'){let to=-1;for(const c of h.p){if(c===me)break;if(!occ[c])to=c}
   if(to>=0){occ[at(src.x,src.y)]=null;src.x=to%W;src.y=(to/W)|0;occ[to]=src}src.a=h.k==='boar'?3:0;src.z=1}}}

function enemies(cx){const{s,occ,ev}=cx;const D=dist(s),px=s.x,py=s.y,rock=s.rocks;
 const bk=[];for(const e of s.en)if(e.hp>0){const q=D[at(e.x,e.y)]+1;(bk[q]||(bk[q]=[])).push(e)}const list=[];for(let q=0;q<bk.length;q++){const b=bk[q];if(b){for(let i=1;i<b.length;i++){const e=b[i];let j=i-1;while(j>=0&&b[j].i>e.i){b[j+1]=b[j];j--}b[j+1]=e}for(const e of b)list.push(e)}}
 const free=(x,y)=>inb(x,y)&&!occ[at(x,y)]&&!(x===px&&y===py)&&D[at(x,y)]!==-2;
 const go=(e,x,y)=>{occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[at(x,y)]=e};
 const adj=e=>abs(e.x-px)+abs(e.y-py)===1;
 const walk=e=>{const d0=D[at(e.x,e.y)];let bx=-1,by,bs=1e9;for(let k=0;k<4;k++){const d=(k+e.i)&3,x=e.x+DX[d],y=e.y+DY[d];if(!free(x,y))continue;const v=D[at(x,y)];
   if(v>d0)continue; // 只前進；平移（同距離）在格子圖不會發生
   const sc=v*4+(abs(abs(x-px)-abs(y-py))>3?1:0);if(sc<bs){bs=sc;bx=x;by=y}}
  if(bx>=0){go(e,bx,by);return true}
  // 前面塞住：繞側邊
  if(d0>2)for(let k=0;k<4;k++){const d=(k+e.i+s.step)&3,x=e.x+DX[d],y=e.y+DY[d];if(free(x,y)&&D[at(x,y)]===d0+1&&((e.i+s.step)%3===0)){go(e,x,y);return true}}
  return false};
 const atk=e=>{if(e.q)return;const n=dmgOf(s,e.k);hurt(cx,n,e.k,e.x,e.y);const th=lvP(s,'thorn');if(th&&!cx.roll){strike(cx,e,[8,20][th-1],'thorn');if(e.hp>0&&!ENEMIES[e.k].boss)e.z=th}};
 const sight=e=>{if(e.q)return-1;if(e.x!==px&&e.y!==py)return-1;const d=e.x===px?(py<e.y?0:2):(px>e.x?1:3);let x=e.x,y=e.y;for(let k=0;k<BIG;k++){x+=DX[d];y+=DY[d];if(x===px&&y===py)return d;if(D[at(x,y)]===-2)return-1}return-1};
 const lane=(e,d)=>{const c=[];let x=e.x+DX[d],y=e.y+DY[d];while(inb(x,y)&&D[at(x,y)]!==-2){c.push(at(x,y));x+=DX[d];y+=DY[d]}return c};
 const block=(x,y,r)=>{const c=[];for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j))c.push(at(i,j));return c};
 const warn=(e,c,t,p)=>{const h={id:e.i,k:e.k,c,t,d:dmgOf(s,e.k)};if(p)h.p=p;s.haz.push(h)};
 for(const e of list){if(e.hp<=0||s.hp<=0)continue;if(e.sl){if(abs(e.x-px)+abs(e.y-py)<=WAKE){e.sl=0;ev&&ev.push({e:'wake',id:e.i,k:e.k,x:e.x,y:e.y,by:'near'})}continue}if(e.z>0){e.z--;if(e.q)e.q--;continue}
  const d=D[at(e.x,e.y)];
  switch(e.k){
  case'slime':case'splitter':if(adj(e))atk(e);else walk(e);break;
  case'wolf':if(adj(e)){atk(e);break}walk(e);if(adj(e))atk(e);else walk(e);break;
  case'golem':e.a^=1;if(e.a)break;if(adj(e))atk(e);else walk(e);break;
  case'bat':{e.a^=1;if(e.a)break;if(cheb(e.x,e.y,px,py)===1){atk(e);break}let bs=1e9,bx=-1,by;for(let k=0;k<4;k++){const x=e.x+((k&1)?1:-1),y=e.y+((k&2)?1:-1);if(!free(x,y))continue;const v=cheb(x,y,px,py)*10+abs(x-px)+abs(y-py);if(v<bs){bs=v;bx=x;by=y}}if(bx>=0)go(e,bx,by);break}
  case'archer':{if(e.a>0)e.a--;const q=sight(e);if(q>=0&&d<=7&&e.a<=0){warn(e,lane(e,q),1);e.a=3}else if(d>3)walk(e);break}
  case'boar':{if(s.haz.some(h=>h.id===e.i))break;if(e.a>0)e.a--;const q=sight(e);if(q>=0&&d>1&&d<=7&&e.a<=0){const c=lane(e,q);warn(e,c,1,c)}else if(adj(e))atk(e);else walk(e);break}
  case'bomber':if(e.a)break;if(d<=2&&!e.q){e.a=1;warn(e,block(e.x,e.y,1),2)}else walk(e);break;
  case'mage':if(e.a>0)e.a--;if(d<=7&&e.a<=0&&!e.q){warn(e,block(px,py,1),2);e.a=6}else if(d>4&&s.step&1)walk(e);break;
  case'shaman':if(++e.a>=3){e.a=0;let n=0;for(const o of s.en)if(o!==e&&o.hp>0&&o.hp<o.mh&&!ENEMIES[o.k].boss&&cheb(o.x,o.y,e.x,e.y)<=2){o.hp=Math.min(o.mh,o.hp+2+s.L);n++}if(n&&ev)ev.push({e:'mend',x:e.x,y:e.y})}else if(d>4)walk(e);else if(adj(e))atk(e);break;
  case'frog':{if(e.q||s.haz.some(h=>h.id===e.i))break;if(e.a===1){e.a=0;break}const t=e.a===2?2:1;e.a=0; // 1＝撲空後發呆；2＝踩中後提早標下一跳（橘），一樣每 3 步跳一次
   let c=-1;if(cheb(e.x,e.y,px,py)<=2)c=at(px,py);else{let b=1e9;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const x=e.x+i,y=e.y+j;if(!free(x,y)||s.haz.some(h=>h.k==='frog'&&h.c[0]===at(x,y)))continue;const v=(abs(x-px)+abs(y-py))*10+abs(abs(x-px)-abs(y-py));if(v<b){b=v;c=at(x,y)}}}
   if(c>=0)warn(e,[c],t);break}
  case'shield':{const ox=e.x,oy=e.y;if(adj(e)){if(e.f===faceTo(s,e)){if(!e.q)warn(e,[at(px,py)],1);break} // 面對你才出手；你在側面或背後，牠要走一步才轉得過來
    for(let k=0;k<4;k++){const d=(k+e.i)&3;if(free(e.x+DX[d],e.y+DY[d])){go(e,e.x+DX[d],e.y+DY[d]);break}}}else walk(e);
   if(e.x!==ox||e.y!==oy)e.f=faceTo(s,e,e.x>ox?1:e.x<ox?3:e.y>oy?2:0);break}
  case'rat':{const eat=()=>{let v=0;for(const q of s.gems)if(q.x===e.x&&q.y===e.y)v+=q.v;if(!v)return false;s.gems=s.gems.filter(q=>q.x!==e.x||q.y!==e.y);e.v=v;e.a=1;ev&&ev.push({e:'eat',id:e.i,x:e.x,y:e.y,n:v});return true};
   const run=F=>{const h=F[at(e.x,e.y)];let bx=-1,by,b=-1;for(let d=0;d<4;d++){const x=e.x+DX[d],y=e.y+DY[d];if(!free(x,y)||F[at(x,y)]>=h)continue;const v=abs(x-px)+abs(y-py);if(v>b){b=v;bx=x;by=y}}if(bx>=0)go(e,bx,by)};
   if(!e.v){if(eat())break;let g=null,b=1e9;for(const q of s.gems){const v=abs(q.x-e.x)+abs(q.y-e.y);if(v<b){b=v;g=q}}if(g){e.a=0;run(flood(s.rocks,[at(g.x,g.y)]));eat();break}if(++e.a<=6)break} // 場上沒寶石：等 6 步就空手走
   else if(e.a>0){e.a--;break} // 嚼 1 步
   const E=edgeOf(s.rocks);if(E[at(e.x,e.y)]>0){run(E);break}
   occ[at(e.x,e.y)]=null;e.hp=0;s.stolen+=e.v;ev&&ev.push({e:'escape',id:e.i,x:e.x,y:e.y,n:e.v});break}
  default:boss(e,d)}if(e.q)e.q--}
 function call(e,k,n){const cs=[];for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(free(e.x+i,e.y+j)&&cheb(e.x+i,e.y+j,px,py)>2)cs.push([e.x+i,e.y+j]);RL.shuffle(s,cs);for(const c of cs.slice(0,n))s.marks.push({x:c[0],y:c[1],k});ev&&ev.push({e:'call',x:e.x,y:e.y})}
 function boss(e,d){e.a++;const busy=s.haz.some(h=>h.id===e.i);if(busy)return;const a=e.a;
  if(e.k==='mudking'){if(a%4===0&&d<=3){warn(e,block(e.x,e.y,2),1);return}if(a%7===0){call(e,'slime',3);return}}
  if(e.k==='marshal'){if(a%4===0){const c=[];for(let i=0;i<W;i++)c.push(at(i,py));for(let j=0;j<H;j++)if(j!==py)c.push(at(px,j));warn(e,c,1);return}if(a%9===0){call(e,'archer',2);return}}
  if(e.k==='tusk'){if(a>=4&&(e.x===px||e.y===py)&&d>1){const q=e.x===px?(py<e.y?0:2):(px>e.x?1:3),p=lane(e,q),c=[];for(const z of p)for(let b=-1;b<=1;b++){const x=z%W+b*DY[q],y=((z/W)|0)+b*DX[q];if(inb(x,y))c.push(at(x,y))}if(p.length){warn(e,c,1,p);e.a=0;return}}if(a%8===7){call(e,'boar',1);return}}
  if(e.k==='pyre'){if(a%4===0){const fx=Math.max(1,Math.min(W-2,px+3*DX[s.f])),fy=Math.max(1,Math.min(H-2,py+3*DY[s.f]));warn(e,[...new Set([...block(px,py,1),...block(fx,fy,1)])],2);return}if(a%10===9){call(e,'mage',1);return}}
  if(e.k==='bell'){const m=a%12;
   if(m===3||m===4){const pr=(px+py+(m===3?0:1))&1,c=[];for(let z=0;z<N;z++)if(((z%W+((z/W)|0))&1)===pr)c.push(z);warn(e,c,1);return}
   if(m===7){const c=[];for(let z=0;z<N;z++){const r=cheb(z%W,(z/W)|0,e.x,e.y);if(r===1||r===2||r===5||r===6)c.push(z)}warn(e,c,2);return}
   if(m===10){call(e,'wolf',4);return}}
  if(adj(e))atk(e);else if(s.step&1||e.k==='tusk')walk(e)}
}

function spawn(cx){const{s,occ,ev}=cx;
 const st=STAGES[s.L],keep=[];
 for(const m of s.marks){const c=at(m.x,m.y);if(occ[c]||(m.x===s.x&&m.y===s.y)){m.w=(m.w||0)+1;if(m.w<6||m.m){let ok=0;if(m.w>1)for(let d=0;d<4&&!ok;d++){const x=m.x+DX[d],y=m.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){m.x=x;m.y=y;ok=1}}keep.push(m)}continue}
  const e=mk(s,m.k,m.x,m.y);if(m.m)e.m=1;if(m.nx)e.nx=1;s.en.push(e);occ[c]=e;ev&&ev.push({e:'spawn',id:e.i})}
 s.marks=keep;
 const md=MODS[s.mod];
 if(!s.ghost)for(let y=cx.up-1;y>=0;y--)genRow(s,occ,y); // 往前算的假局面不知道新的一排有什麼，留空
 march(cx);
 if(s.boss)s.bt++;if(!cx.up)s.idle++; // 柵欄關著、頭目戰也數，但只有下面的條件才冒追兵
 if(s.ghost)return;
 // 追兵：連續 IDLE 步沒前進，從最後面兩排冒出來，越拖越多
 if(!s.boss&&!s.shut&&s.row<ROWS&&s.idle>=IDLE&&(s.idle-IDLE)%CHASE===0){const o=[];for(let c=(H-2)*W;c<N;c++){const x=c%W,y=(c/W)|0;if(!occ[c]&&!s.rocks.includes(c)&&abs(x-s.x)+abs(y-s.y)>=4&&!s.marks.some(q=>q.x===x&&q.y===y))o.push([x,y])}RL.shuffle(s,o);
  const n=Math.min(o.length,2+(s.L>>1)+Math.floor((s.idle-IDLE)/12),62-s.en.length-s.marks.length);for(let i=0;i<n;i++)s.marks.push({x:o[i][0],y:o[i][1],k:s.L?'wolf':'slime',nx:1});if(n>0)ev&&ev.push({e:'chase',n})}
 // 頭目戰：照 舊版，四邊繼續來怪，拖越久越多
 if(s.boss){s.bud+=Math.round(st.r0*DEN.boss*(1+Math.floor(s.bt/12)*0.4)*md.q);if(s.bt%4===0){let n=Math.floor(s.bud/100);s.bud-=n*100;n=Math.min(n,62-s.en.length-s.marks.length);const q=RL.int(s,4);for(let i=0;i<n;i++)place(s,occ,roll(s,st,md,LAST),1,(s.L>=2&&i%3===2)?(q+2)&3:q,0)}}}
function roll(s,st,md,t){let sum=0;for(const m of st.mix)if(t>=m[2])sum+=m[1];sum+=md.w;let r=RL.int(s,sum);for(const m of st.mix)if(t>=m[2]&&(r-=m[1])<0)return m[0];return md.k}
function place(s,occ,k,n,side,m){for(let tr=0;tr<30;tr++){const dp=tr<15?RL.int(s,2):RL.int(s,4);let x,y;if(side===0){x=RL.int(s,W);y=dp}else if(side===1){x=W-1-dp;y=RL.int(s,H)}else if(side===2){x=RL.int(s,W);y=H-1-dp}else{x=dp;y=RL.int(s,H)}
  if(tr>20){x=RL.int(s,W);y=RL.int(s,H)}
  const c=at(x,y);if(occ[c]||s.rocks.includes(c)||abs(x-s.x)+abs(y-s.y)<4||s.marks.some(q=>q.x===x&&q.y===y))continue;const o={x,y,k};if(m)o.m=1;s.marks.push(o);return}
 if(m)s.marks.push({x:side===1?W-1:0,y:side===2?H-1:0,k,m:1})}

// ───── 天賦、選路 ─────
const MEAL={hp:8,max:4}; // 天賦全滿後 1 點換：回血、血量上限
// 天賦視窗上的前後差別：真的點一次再比，回傳 [標籤, 前, 後]（新學的沒有「前」）。畫面和測試共用這一份
function cardInfo(s,a){const id=a.id,n=clone(s);learn(n,id,null,a.i);const o=[],put=(t,x,y)=>{if(x!==y)o.push([t,x,y])};
 if(SPELLS.includes(id)){const d=WEAPONS[id],nl=spLv(n,id),p=nl>1,w0=p?tier(s,id,nl-1):null,w1=tier(n,id,nl),g=(t,f)=>p?put(t,f(s,w0),f(n,w1)):o.push([t,null,f(n,w1)]);
  if(id!==s.key&&nl===2)o.push(['聯動',null,linkText(s.key,id)]);
  g(d.k==='drop'?'每步傷害':'傷害',(q,w)=>fireDmg(q,w,0,1));
  if(d.k==='near')g('打到',(q,w)=>d.c[shOf(w)-1]+' 隻');else{const far=d.s[shOf(w1)-1].some(c=>abs(c[0])>6);g('範圍',(q,w)=>far?d.sh[shOf(w)-1]:d.s[shOf(w)-1].length+' 格')}
  g('每幾步出手',q=>beatOf(q,id)+' 步');
  if(d.k==='drop')g('留在地上',(q,w)=>d.life[shOf(w)-1]+2*lvP(q,'oil')+' 步');
  if(d.z&&!p)o.push(['凍住',null,d.z+' 步']);
  g('齊射點數',(q,w)=>salvoLv(w));
  const can=(q,f)=>WEAPONS[f].f.includes(q.key)&&WEAPONS[f].f.every(e=>spLv(q,e)>=fuseAt(q,e));
  for(const f of FUSIONS)if(WEAPONS[f].f.includes(id)&&can(n,f)&&!can(s,f))o.push(['合體',null,WEAPONS[f].n]);
  if(id===s.key&&nl===KEY_FUSE&&!o.some(q=>q[0]==='合體'))o.push(['合體',null,'另一系到 '+FUSE_AT+' 層、裝進格子就能合體'])}
 else if(id==='heart')put('血量上限',s.mhp,n.mhp);
 else if(id==='magnet')put('撿經驗的距離',1+UTIL.magnet*lvP(s,id)+' 格',1+UTIL.magnet*lvP(n,id)+' 格');
 else if(id==='armor'){const T=['每 12 步','每 9 步','每 6 步'],l=lvP(s,id);put('擋掉 1 次',l?T[l-1]:null,T[l])}
 else{if(id==='power'||id==='stand'){const l=lvP(s,id),f=l=>'+'+Math.round(PW[id]*100*l)+'%';put(id==='stand'?'原地等那步的傷害':'所有法術傷害',l?f(l):null,f(l+1))}
  for(const w of s.weapons)put(WEAPONS[w.id].n,id==='stand'?fireDmg(s,w,0,1+PW.stand*lvP(s,id)):fireDmg(s,w,0,1),id==='stand'?fireDmg(n,w,0,1+PW.stand*lvP(n,id)):fireDmg(n,w,0,1))}
 return o}
function makeRoutes(s){const L=s.L+1,ms=RL.shuffle(s,Object.keys(MODS).filter(m=>m!=='calm'));const strong=RL.shuffle(s,Object.keys(REWARDS).filter(r=>REWARDS[r].v>=2)),weak=RL.shuffle(s,['heal','charm']);
 const hard=ms.filter(m=>MODS[m].lv>=2),easy=ms.filter(m=>MODS[m].lv<2);
 const rs=RL.shuffle(s,[strong[0],RL.int(s,2)?strong[1]:weak[1],weak[0]]);s.routes=RL.shuffle(s,[hard[0],easy[0],'calm'].map((m,i)=>({m,r:rs[i]})))}
function pickRoute(s,r,ev){const k=r.r;
 if(k==='heal'){s.mhp+=6;heal(s,999,ev)}if(k==='maxhp'){s.mhp+=12;heal(s,12,ev)}
 if(k==='forge'){const w=s.spells.filter(w=>w.id!==s.key&&w.lv<SIDE_MAX).sort((a,b)=>a.lv-b.lv).slice(0,2);for(const q of w)q.lv++;if(!w.length)s.pts++;fixFuse(s)}
 if(k==='crown'){s.might++;s.mhp=Math.max(5,s.mhp-3);s.hp=Math.min(s.hp,s.mhp)}if(k==='charm')s.guard=8;if(k==='tome')s.pts+=2;s.up=s.pts>0?1:0; // 看過下一關才點，先存著的點數也在這裡用
 s.routes=null;delete s.wait;s.go=r.m;ev&&ev.push({e:'route',r});next(s,ev)} // go＝下一關的路線；先點天賦，再到關前配法術

// 玩家看得到的：除了亂數種子以外全部（出怪已用標記預告 1 步）
function observe(s){const o=clone(s);delete o.rng;delete o.seed;delete o.bud;return o}
const result=s=>s.res;
const hash=s=>RL.hash(s);
// 用 observe 重建一個換掉亂數的假局面，給往前算用
function imagine(obs,rng){const o=clone(obs);o.seed=0;o.rng=rng|0;o.bud=0;o.ghost=1;return o}
// 這一步走下去會怎樣（1 步內沒有隱藏亂數，準確）
function preview(s,a){const o=imagine(observe(s),1),ev=[];const k=s.kills;apply(o,a,ev);const rel={};for(const e of ev)if(e.e==='hit'&&e.rel&&rel[e.id]!=='weak')rel[e.id]=e.rel;const up=o.row-s.row,R=s.rocks.map(c=>c+up*W);return{up,rel,hurt:o.taken-s.taken,kills:o.kills-k,dead:!!(o.res&&!o.res.win),block:ev.filter(e=>e.e==='block').length,dodge:ev.filter(e=>e.e==='dodge').length,guard:ev.filter(e=>e.e==='guard').length,stolen:o.stolen-s.stolen,by:ev.filter(e=>e.e==='hurt').map(e=>({k:e.k,n:e.n})),fires:ev.filter(e=>e.e==='fire').map(e=>e.w),
 at:[o.x,o.y,o.f],fire:ev.filter(e=>e.e==='fire').map(e=>({w:e.w,cells:WEAPONS[e.w].k==='drop'?e.cells.filter(c=>!R.includes(c)):e.cells}))}} // up＝這步視窗捲幾排，at 和 fire 的格子都是捲完以後的座標。fire＝照實際結算順序真的會打到的格
const C={startLevel,HOLD,ROWS,GATES,IDLE,WAKE,DEN,progress,ROLL,rollBlock,hpOf,W,H,N,LEVELS,LAST,NIGHT,nameOf,DX,DY,WEAPONS,FUSIONS,BASE,PASSIVES,ENEMIES,STAGES,MODS,REWARDS,maxLv,beatOf,countdown,footprint,baseDmg,multOf,salvoOf,salvoLv,PW,SPELLS,TALENTS,SLOTS,FUSE_AT,talentMax,talentActions,spLv,TYPES,typeOf,relOf,linksOf,elsOf,linkText,breaks,SPILL,WIDE_DMG,FAST_DMG,keyFusions,tier,shOf,dlOf,KEY_MAX,SIDE_MAX,fuseWhy,fixFuse,learn,sync,foesOf,cardInfo,MEAL,UTIL,fireDmg,backDmg,cellsOf,fusable,need,
 newGame,legalActions,step,observe,result,hash,apply,clone,imagine,preview,shielded};
if(typeof module!=='undefined'&&module.exports)module.exports=C;else g.CORE=C;
})(typeof globalThis!=='undefined'?globalThis:this);
