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
const W=11,H=13,N=W*H,LEVELS=5,LAST=60,NIGHT=120; // 一關拖過 NIGHT 步，每 3 步扣 1 血（防止永遠拖著不打頭目）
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
 trail:{n:'火腳印',b:2,d:[1,4,6,8],life:[4,5,6,6],s:[[[-1,0]],[[-1,0],[-1,-1],[-1,1]],[[-1,0],[-1,-1],[-1,1]],[[-1,0],[-1,-1],[-1,1],[-1,-2],[-1,2]]],k:'drop',g:'fire',sh:['身後留 1 格火','身後留一排 3 格火','身後留一排 3 格火','身後留一排 5 格火']},
 spear:{n:'長槍',b:3,d:[2,9,15,27],s:[rect(1,3,0,0),rect(-2,5,0,0),[...rect(-5,5,0,0),[0,-1],[0,1]],[...rect(-BIG,BIG,0,0),[0,-1],[0,1]]],k:'hit',sh:['前方直線 3 格','前方 5 格＋身後 2 格','前後各 5 格＋左右','前後打到底＋左右']},
 scythe:{n:'鐮刀',b:3,d:[2,4,6,12],s:[box(1),[...box(1),...far(2)],box(2),[...box(2),...far(3)]],k:'hit',sh:['身邊一圈 8 格','身邊一圈＋十字外 1 格','身邊兩圈 24 格','身邊兩圈＋十字外 1 格']},
 crossbow:{n:'側弩',b:4,d:[2,7,9,14],s:[rect(0,0,-BIG,BIG),rect(0,0,-BIG,BIG),rect(0,1,-BIG,BIG),rect(-1,1,-BIG,BIG)],k:'hit',sh:['左右兩側整條線','左右兩側整條線','左右兩側 2 條線','左右兩側 3 條線']},
 mine:{n:'地雷',b:4,d:[4,13,19,22],life:[20,20,20,20],s:[[[-1,0]],[[-1,-1],[-1,1]],[[-1,-1],[-1,1],[-1,0]],[[-1,-1],[-1,1],[-1,0],[-2,0]]],k:'drop',g:'mine',sh:['身後放 1 顆，踩到炸 3×3','身後放 2 顆，踩到炸 3×3','身後放 3 顆，踩到炸 3×3','身後放 4 顆，踩到炸 3×3']},
 bolt:{n:'雷杖',b:4,d:[2,5,8,12],c:[3,6,10,15],k:'near',sh:['前半場最近 3 隻','前半場最近 6 隻','前半場最近 10 隻','前半場最近 15 隻']},
 frost:{n:'冰環',b:4,d:[1,3,13,20],z:2,s:[box(2).filter(c=>Math.max(abs(c[0]),abs(c[1]))===2),box(2),box(2),box(3)],k:'hit',sh:['外圈 16 格，凍 2 步','兩圈 24 格，凍 2 步','兩圈 24 格，凍 2 步','三圈 48 格，凍 2 步']},
 bombard:{n:'投石器',b:5,d:[5,14,30,40],s:[[[2,0],[3,0],[4,0],[3,1],[3,-1]],[...rect(2,4,-1,1),[1,0],[5,0],[3,2],[3,-2]],rect(1,5,-1,1).concat([[3,2],[3,-2]]),rect(1,5,-2,2)],k:'hit',sh:['前方第 3 格為中心十字','前方 3×3＋十字外 1 格','前方大圓 17 格','前方 5×5']},
 poison:{n:'毒瓶',b:5,d:[1,4,8,12],life:[3,4,5,5],s:[rect(-3,-1,-1,1),rect(-3,-1,-1,1),rect(-4,-1,-1,1),rect(-4,-1,-2,2)],k:'drop',g:'cloud',sh:['身後 3×3 毒霧','身後 3×3 毒霧','身後 4×3 毒霧','身後 4×5 毒霧']},
 hammer:{n:'戰鎚',b:6,d:[4,11,19,29],s:[ring20,box(2),[...box(2),...far(3)],box(3)],k:'hit',sh:['身邊兩圈去四角 20 格','身邊兩圈 24 格','身邊兩圈＋十字外 1 格','身邊三圈 48 格']},
 cannon:{n:'大砲',b:7,d:[4,11,28,42],s:[rect(1,BIG,-1,1),rect(-1,BIG,-1,1),rect(-2,BIG,-1,1),rect(-2,BIG,-2,2)],k:'hit',sh:['前方 3 格寬打到底','前方 3 格寬到底＋身後 1 排','前方 3 格寬到底＋身後 2 排','前方 5 格寬到底＋身後 2 排']},
 // 合體武器（最高 3 級）
 storm:{n:'旋刃',f:['dagger','sword'],b:1,d:[22,28,37],s:[[...box(1),...far(2)],[...box(1),...far(2)],box(2)],k:'hit',sh:['身邊一圈＋十字外 1 格','身邊一圈＋十字外 1 格','身邊兩圈 24 格']},
 lance:{n:'貫城砲',f:['spear','cannon'],b:4,d:[40,55,77],s:[rect(-BIG,BIG,-1,1),rect(-BIG,BIG,-1,1),rect(-BIG,BIG,-1,1)],k:'hit',sh:['前後 3 格寬都打到底','前後 3 格寬都打到底','前後 3 格寬都打到底']},
 glacier:{n:'冰崩',f:['hammer','frost'],b:5,d:[112,151,208],z:2,s:[box(3),box(3),box(3)],k:'hit',sh:['身邊三圈 48 格，凍 2 步','身邊三圈 48 格，凍 2 步','身邊三圈 48 格，凍 2 步']},
 powder:{n:'火藥路',f:['trail','mine'],b:2,d:[66,82,106],life:[20,20,20],s:[[[-1,-1],[-1,1]],[[-1,-1],[-1,1],[-1,0]],[[-1,-1],[-1,1],[-1,0]]],k:'drop',g:'mine',sh:['身後放 2 顆地雷','身後放 3 顆地雷','身後放 3 顆地雷']},
 tempest:{n:'雷弩陣',f:['crossbow','bolt'],b:3,d:[69,95,129],s:[rect(0,0,-BIG,BIG).concat(rect(-BIG,BIG,0,0)),rect(0,0,-BIG,BIG).concat(rect(-BIG,BIG,0,0)),rect(0,0,-BIG,BIG).concat(rect(-BIG,BIG,0,0))],k:'hit',sh:['整條直線＋整條橫線','整條直線＋整條橫線','整條直線＋整條橫線']},
 plague:{n:'瘟疫砲',f:['poison','bombard'],b:4,d:[25,35,49],life:[5,5,6],s:[rect(1,5,-2,2),rect(1,5,-2,2),rect(1,5,-2,2)],k:'drop',g:'cloud',sh:['前方 5×5 毒霧','前方 5×5 毒霧','前方 5×5 毒霧']},
 reaper:{n:'收割輪',f:['scythe','hammer'],b:3,d:[72,99,135],s:[box(2),box(2),box(2)],k:'hit',sh:['身邊兩圈 24 格','身邊兩圈 24 格','身邊兩圈 24 格']},
};
const maxLv=id=>WEAPONS[id].f?3:4;
const FUSIONS=Object.keys(WEAPONS).filter(i=>WEAPONS[i].f), BASE=Object.keys(WEAPONS).filter(i=>!WEAPONS[i].f);
const STARTERS=['dagger','sword','spear','scythe','crossbow','trail','bolt','bombard'];
const isDrop=id=>WEAPONS[id].k==='drop';

// 被動和戰旗的倍率（每個）
const PW={crown:.2,power:.25,horn:.5,quick:.7,heavy:.3,oil:.5,back:.8,rush:.4,stand:.6,combo:.5};
const nq=(s,f)=>s.weapons.filter(f).length; // 只有派得上用場才會出現：至少 2 把，或手上一半以上
const half=(s,f)=>{const n=nq(s,f);return n>=2||n>0&&n*2>=s.weapons.length};
const PASSIVES={
 power:{n:'啞鈴',m:3,t:['所有武器傷害 +25%','所有武器傷害再 +25%','所有武器傷害再 +25%']},
 armor:{n:'鐵甲',m:3,t:['每 12 步自動擋掉 1 次傷害','改成每 9 步擋 1 次','改成每 6 步擋 1 次']},
 heart:{n:'紅心',m:3,t:['血量上限 +5，並補 5 血','血量上限再 +5，並補 5 血','血量上限再 +5，並補 5 血']},
 magnet:{n:'磁鐵',m:2,t:['撿經驗的距離 +3 格','撿經驗的距離再 +3 格']},
 book:{n:'筆記本',m:2,t:['經驗 +35%','經驗再 +35%']},
 horn:{n:'號角',m:3,need:s=>s.weapons.length>=2,t:['齊射加成多一半（同一步 2 把以上一起開火才有）','齊射加成變成原本的 2 倍','齊射加成變成原本的 2.5 倍']},
 quick:{n:'手套',m:2,need:s=>half(s,w=>beatOf(s,w.id)<=2),t:['節拍 1～2 步的武器傷害 +70%','節拍 1～2 步的武器傷害再 +70%']},
 heavy:{n:'砝碼',m:3,need:s=>half(s,w=>WEAPONS[w.id].b>=4),t:['節拍 4 步以上的武器傷害 +30%','節拍 4 步以上的武器傷害再 +30%','節拍 4 步以上的武器傷害再 +30%']},
 hourglass:{n:'沙漏',m:1,need:s=>half(s,w=>WEAPONS[w.id].b>=4),t:['節拍 4 步以上的武器快 1 步']},
 oil:{n:'油壺',m:3,need:s=>half(s,w=>isDrop(w.id)),t:['火、毒、地雷傷害 +50%，多留 2 步','火、毒、地雷傷害再 +50%，再多留 2 步','火、毒、地雷傷害再 +50%，再多留 2 步']},
 fang:{n:'尖牙',m:3,t:['每殺 20 隻補 1 血','改成每殺 14 隻','改成每殺 9 隻']},
 thorn:{n:'仙人掌',m:2,t:['打到你的怪受 8 傷害，並凍住 1 步','改成 20 傷害，凍住 2 步']},
 slide:{n:'滑步鞋',m:3,t:['每 5 步一次：往怪身上走會和牠換位置','改成每 3 步一次','改成每 2 步一次']},
 back:{n:'手鏡',m:2,need:s=>half(s,w=>!isDrop(w.id)),t:['打身後的怪傷害 +80%（留在地上的不算）','打身後的怪傷害再 +80%（留在地上的不算）']},
 rush:{n:'衝勁羽毛',m:2,t:['同方向連走 2 步以上：傷害 +40%','同方向連走 2 步以上：傷害再 +40%']},
 stand:{n:'船錨',m:2,t:['原地等的那一步：傷害 +60%','原地等的那一步：傷害再 +60%']},
 combo:{n:'戰鼓',m:2,t:['一步殺 3 隻以上：下一步傷害 +50%','一步殺 3 隻以上：下一步傷害再 +50%']},
};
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
 mudking:{n:'泥王',hp:100,d:2,x:12,boss:1,t:'拍地打兩圈；召喚泥怪'},
 marshal:{n:'骨弩將軍',hp:105,d:2,x:12,boss:1,t:'十字射整排整列；召喚弓手'},
 tusk:{n:'獠牙巨豬',hp:590,d:3,x:12,boss:1,t:'衝撞 3 格寬的整條路'},
 pyre:{n:'焚火巫后',hp:540,d:3,x:12,boss:1,t:'同時燒你腳下和你前方兩塊 3×3'},
 bell:{n:'午夜鐘魔',hp:3350,d:3,x:12,boss:1,t:'敲鐘震一半的格子（棋盤狀）；放震波；召喚狼'},
};
const nameOf=k=>k==='night'?'漫長的夜':ENEMIES[k].n;
// 每關設定：[怪, 權重, 從第幾步開始]；first＝保證在第幾步出現一隻（標記早 1 步放）
const STAGES=[
 {n:'村口',hp:1,add:0,r0:45,r1:90,mix:[['slime',10,0],['bat',4,8],['frog',4,14],['rat',2,22],['shield',3,32],['archer',3,44]],first:[['bat',8],['frog',14],['rat',22],['shield',32],['archer',44]],end:'surge',num:12},
 {n:'枯樹林',hp:3,add:0,r0:75,r1:135,mix:[['slime',10,0],['bat',4,0],['wolf',4,10],['archer',3,15],['frog',3,0],['rat',2,8],['shield',3,20],['splitter',2,30]],end:'boss',boss:['mudking','marshal']},
 {n:'採石場',hp:9,add:0,r0:120,r1:210,mix:[['slime',10,0],['wolf',4,0],['bomber',4,5],['golem',2,14],['archer',3,10],['shield',3,0],['frog',2,20],['rat',2,10],['splitter',3,20]],end:'surge',num:30},
 {n:'荒廢神殿',hp:22.5,add:2,r0:165,r1:290,mix:[['slime',10,0],['bat',4,0],['wolf',4,0],['boar',3,5],['mage',2,14],['golem',2,20],['bomber',3,0],['frog',3,0],['shield',3,10],['rat',2,10]],end:'boss',boss:['tusk','pyre']},
 {n:'鐘樓',hp:49,add:3,r0:230,r1:400,mix:[['slime',12,0],['wolf',5,0],['bat',4,0],['archer',3,0],['boar',2,5],['mage',2,10],['shaman',2,10],['golem',2,10],['bomber',4,0],['splitter',3,0]],end:'boss',boss:['bell']},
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
 forge:{n:'鐵匠',v:3,t:'等級最低的兩把武器各 +1 級'},
 tome:{n:'卷軸',v:3,t:'立刻升 2 級（選兩次）'},
 charm:{n:'護符',v:1,t:'下一關擋掉 8 次傷害'},
 crown:{n:'戰旗',v:3,t:'所有武器傷害永久 +20%，血量上限 −3'},
};

// ───── 形狀展開快取：id|lv|面向|位置 → 格子 ─────
const cache=new Map();
function cellsOf(id,lv,x,y,f){const key=id+lv+'|'+(at(x,y)*4+f);let c=cache.get(key);if(c)return c;
 c=[];for(const[a,b]of WEAPONS[id].s[lv-1]){const nx=x+a*DX[f]-b*DY[f],ny=y+a*DY[f]+b*DX[f];if(inb(nx,ny))c.push(at(nx,ny))}
 cache.set(key,c);return c}
const lvP=(s,id)=>s.pas[id]||0;
function beatOf(s,id){const b=WEAPONS[id].b;return b>=4?Math.max(3,b-lvP(s,'hourglass')):b}
const countdown=(s,id)=>{const b=beatOf(s,id);return b-s.step%b};
const frontOf=(f,x,y,ex,ey)=>(ex-x)*DX[f]+(ey-y)*DY[f];
function nearTargets(s,w,x,y,f){const o=[];for(const e of s.en)if(e.hp>0&&frontOf(f,x,y,e.x,e.y)>=0)o.push(e);
 o.sort((p,q)=>(abs(p.x-x)+abs(p.y-y))-(abs(q.x-x)+abs(q.y-y))||p.i-q.i);return o.slice(0,WEAPONS[w.id].c[w.lv-1])}
// 給畫面用：某把武器在某位置、面向會打到哪些格
function footprint(s,w,x=s.x,y=s.y,f=s.f){return WEAPONS[w.id].k==='near'?nearTargets(s,w,x,y,f).map(e=>at(e.x,e.y)):cellsOf(w.id,w.lv,x,y,f).filter(c=>!s.rocks.includes(c)||WEAPONS[w.id].k!=='drop')}
// 傷害 ＝（武器本身＋齊射加成）× 倍率。常駐倍率：戰旗、啞鈴、手套、砝碼、油壺，互相乘
function multOf(s,id){const w=WEAPONS[id],b=beatOf(s,id);let m=(1+PW.crown*s.might)*(1+PW.power*lvP(s,'power'));
 if(b<=2)m*=1+PW.quick*lvP(s,'quick');if(w.b>=4)m*=1+PW.heavy*lvP(s,'heavy');if(w.k==='drop')m*=1+PW.oil*lvP(s,'oil');return m}
const rnd=x=>Math.max(1,Math.floor(x+0.5+1e-9));
function baseDmg(s,id,lv){return rnd(WEAPONS[id].d[lv-1]*multOf(s,id))}
// 齊射：同一步 2 把以上一起開火，每把都多加「一起開火的武器齊射點數總和」。1～4 級算 1、3、5、7 點，合體武器算 18、23、28 點
const salvoLv=w=>WEAPONS[w.id].f?13+5*w.lv:2*w.lv-1;
const salvoOf=(s,fire)=>fire.length<2?0:Math.round(fire.reduce((n,w)=>n+salvoLv(w),0)*(1+PW.horn*lvP(s,'horn')));
// 這一步才成立的倍率：衝勁羽毛、船錨、戰鼓
function nowMult(s,wait){return(s.run>=2?1+PW.rush*lvP(s,'rush'):1)*(wait?1+PW.stand*lvP(s,'stand'):1)*(s.rushOn?1+PW.combo*lvP(s,'combo'):1)}
const backDmg=(s,d)=>lvP(s,'back')?rnd(d*PW.back*lvP(s,'back')):0; // 打身後的怪多幾點
// 一次開火每下多少。留在地上會跳很多次的（火、毒），齊射只加三分之一
function fireDmg(s,w,add,now){const df=WEAPONS[w.id];return rnd((df.d[w.lv-1]+(df.k==='drop'&&df.g!=='mine'?add/3:add))*multOf(s,w.id)*now)}

// ───── 開局 ─────
function newGame(seed,opts){
 const s={v:1,seed:seed|0,rng:(seed|0)^0x3b9aca07,phase:'level',step:0,L:0,t:0,x:5,y:6,f:0,run:0,hp:24,mhp:24,armorT:0,slideT:0,guard:0,rushOn:0,might:0,
  xp:0,lv:1,need:need(1),pend:0,weapons:[],pas:{},en:[],nid:1,gems:[],traps:[],marks:[],haz:[],rocks:[],bud:0,mod:'calm',choices:null,routes:null,
  leech:0,kills:0,best:0,most:0,hurtBy:{},dmgBy:{},taken:0,stolen:0,res:null,first:1};
 startLevel(s,0,'calm');
 const o=RL.shuffle(s,STARTERS.slice()).slice(0,3);s.choices=o.map(id=>({k:'new',id}));s.phase='level';return s}
function need(l){return 4+l*2+Math.floor(l*l/14)}
function dist(s){const d=new Int8Array(N).fill(-1),q=[at(s.x,s.y)];const R=s.rocks;for(let i=0;i<R.length;i++)d[R[i]]=-2;d[q[0]]=0;
 for(let h=0;h<q.length;h++){const c=q[h],x=c%W,y=(c/W)|0,v=d[c]+1;
  if(x>0&&d[c-1]===-1){d[c-1]=v;q.push(c-1)}if(x<W-1&&d[c+1]===-1){d[c+1]=v;q.push(c+1)}if(y>0&&d[c-W]===-1){d[c-W]=v;q.push(c-W)}if(y<H-1&&d[c+W]===-1){d[c+W]=v;q.push(c+W)}}
 d.n=q.length;return d}
// 從一群格子往外算幾步到（只有石頭擋路）；edgeOf＝到場邊幾步
function flood(R,src){const d=new Int8Array(N).fill(99),q=src.slice();for(const c of q)d[c]=0;for(let h=0;h<q.length;h++){const c=q[h],x=c%W,y=(c/W)|0;for(let k=0;k<4;k++){const X=x+DX[k],Y=y+DY[k],n=at(X,Y);if(inb(X,Y)&&d[n]===99&&!R.includes(n)){d[n]=d[c]+1;q.push(n)}}}return d}
const edges=new WeakMap();function edgeOf(R){let d=edges.get(R);if(!d){const o=[];for(let c=0;c<N;c++){const x=c%W,y=(c/W)|0;if((x===0||y===0||x===W-1||y===H-1)&&!R.includes(c))o.push(c)}edges.set(R,d=flood(R,o))}return d}
function startLevel(s,L,mod){
 s.L=L;s.t=0;s.x=5;s.y=6;s.run=0;s.en=[];s.gems=[];s.traps=[];s.marks=[];s.haz=[];s.bud=250;s.mod=mod;
 const nr=L===0?3:mod==='quarry'?9:4+RL.int(s,4);
 for(let tr=0;tr<40;tr++){s.rocks=[];while(s.rocks.length<nr){const c=RL.int(s,N),x=c%W,y=(c/W)|0;if(cheb(x,y,5,6)<2||s.rocks.includes(c)||x===0||y===0||x===W-1||y===H-1||((x===1||x===W-2)&&(y===1||y===H-2)))continue;s.rocks.push(c)}
  if(dist(s).n===N-nr)break;s.rocks=[]}
 s.phase='play'}

// ───── 複製（手寫，比 JSON 快） ─────
function clone(s){const o={...s};o.weapons=s.weapons.map(w=>({...w}));o.pas={...s.pas};o.en=s.en.map(e=>({i:e.i,k:e.k,x:e.x,y:e.y,hp:e.hp,mh:e.mh,a:e.a,z:e.z,m:e.m,f:e.f||0,v:e.v||0})); // f＝盾兵面向，v＝偷寶鼠肚子裡的經驗
 o.gems=s.gems.slice();o.traps=s.traps.map(e=>({...e}));o.marks=s.marks.map(e=>({...e}));o.haz=s.haz.map(e=>({...e}));o.hurtBy={...s.hurtBy};o.dmgBy={...s.dmgBy};return o}

function legalActions(s){if(s.phase==='over')return[];
 if(s.phase==='level')return s.choices.map((c,i)=>({t:'c',i}));
 if(s.phase==='route')return s.routes.map((c,i)=>({t:'r',i}));
 const o=[];for(let d=0;d<4;d++){const x=s.x+DX[d],y=s.y+DY[d];if(inb(x,y)&&!s.rocks.includes(at(x,y)))o.push({t:'m',d})}o.push({t:'w'});return o}
function step(s,a){const L=legalActions(s);if(!a||!L.some(b=>b.t===a.t&&b.d===a.d&&b.i===a.i))throw Error('不合法的操作 '+JSON.stringify(a));
 const o=clone(s),ev=[];apply(o,a,ev);return{state:o,events:ev}}

// ───── 主流程：直接改 s（AI 往前算也用這個） ─────
function apply(s,a,ev){
 if(a.t==='c'){pickChoice(s,s.choices[a.i],ev);return}
 if(a.t==='r'){pickRoute(s,s.routes[a.i],ev);return}
 const occ=new Array(N).fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
 const cx={s,ev,occ,dead:[],kills:0,hurt:0};
 s.step++;s.t++;if(s.armorT>0)s.armorT--;if(s.slideT>0)s.slideT--;
 // 1 玩家
 if(a.t==='m'){const nx=s.x+DX[a.d],ny=s.y+DY[a.d],o=occ[at(nx,ny)];
  s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;
  if(o){if(lvP(s,'slide')&&s.slideT<=0&&!ENEMIES[o.k].boss){occ[at(nx,ny)]=null;occ[at(s.x,s.y)]=o;o.x=s.x;o.y=s.y;s.x=nx;s.y=ny;s.slideT=UTIL.slide[lvP(s,'slide')-1];ev&&ev.push({e:'swap'})}
   else{s.run=0;ev&&ev.push({e:'bump',x:nx,y:ny});hit(cx,o,1,'bump')}}
  else{s.x=nx;s.y=ny}}
 else s.run=0;
 pickup(s,ev);
 // 2 武器
 const fire=[];for(const w of s.weapons)if(s.step%beatOf(s,w.id)===0)fire.push(w);
 if(fire.length){
  const add=salvoOf(s,fire),now=nowMult(s,a.t==='w');
  if(ev&&fire.length>1)ev.push({e:'salvo',n:fire.length,add});
  for(const w of fire){const df=WEAPONS[w.id],d=fireDmg(s,w,add,now),bk=backDmg(s,d);
   if(df.k==='drop'){const cs=cellsOf(w.id,w.lv,s.x,s.y,s.f),life=df.life[w.lv-1]+2*lvP(s,'oil');
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,life});
    for(const c of cs){if(s.rocks.includes(c))continue;const ox=c%W,oy=(c/W)|0;let q=null;for(const t of s.traps)if(t.x===ox&&t.y===oy&&t.g===df.g){q=t;break}
     if(q){if(d>=q.d){q.d=d;q.w=w.id}q.t=Math.max(q.t,life)}else s.traps.push({x:ox,y:oy,g:df.g,d,t:life,w:w.id})}
   }else{const cs=df.k==='near'?nearTargets(s,w,s.x,s.y,s.f).map(e=>at(e.x,e.y)):cellsOf(w.id,w.lv,s.x,s.y,s.f);
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,bk});
    for(let i=0;i<cs.length;i++){const e=occ[cs[i]];if(e&&e.hp>0){strike(cx,e,d+(bk&&frontOf(s.f,s.x,s.y,e.x,e.y)<0?bk:0),w.id);if(df.z&&e.hp>0&&!ENEMIES[e.k].boss)freeze(s,e,df.z)}}}}
 }
 // 3 地上的東西
 for(const t of s.traps){if(t.g==='mine'){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}else{const e=occ[at(t.x,t.y)];if(e&&e.hp>0)hit(cx,e,t.d,t.w)}t.t--}
 // 4 預告的攻擊落地
 resolveHaz(cx);
 // 5 敵人
 if(s.hp>0)enemies(cx);
 if(s.hp>0&&s.t>NIGHT&&s.t%3===0){s.hp--;s.taken++;cx.last=nameOf('night');s.hurtBy.night=(s.hurtBy.night||0)+1;ev&&ev.push({e:'hurt',n:1,k:'night',x:s.x,y:s.y})}
 for(const t of s.traps)if(t.g==='mine'&&t.t>0){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}
 s.traps=s.traps.filter(t=>t.t>0);
 s.en=s.en.filter(e=>e.hp>0);
 s.rushOn=cx.kills>=3?1:0;if(cx.kills>s.best)s.best=cx.kills;if(s.en.length>s.most)s.most=s.en.length;
 if(s.hp<=0){s.hp=0;s.phase='over';s.res={win:false,reason:'被'+cx.last+(cx.last===nameOf('night')?'拖死':'打死'),stage:s.L+1};ev&&ev.push({e:'over'});return}
 // 6 出怪
 spawn(s,occ,ev);
 // 7 過關
 if(s.t>LAST+1&&!s.en.some(e=>e.m)&&!s.marks.some(m=>m.m)){let v=0;for(const q of s.gems)v+=q.v;s.gems=[];addXp(s,v,ev);
  for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.haz=[];s.marks=[];s.traps=[];
  ev&&ev.push({e:'clear',L:s.L});
  if(s.L===LEVELS-1){s.phase='over';s.res={win:true,reason:'敲碎午夜鐘魔',stage:LEVELS};s.pend=0;return}
  s.guard=0;heal(s,Math.ceil(s.mhp*0.35),ev);s.wait=1}
 next(s,ev)}
function next(s,ev){if(s.pend>0){s.pend--;s.choices=offer(s);s.phase='level';return}
 s.choices=null;if(s.wait){makeRoutes(s);s.phase='route';return}s.phase='play'}
const UTIL={book:35,magnet:3,slide:[5,3,2]}; // 筆記本經驗加成 %、磁鐵每級多撿幾格、滑步鞋每幾步一次
function pickup(s,ev){const r=1+lvP(s,'magnet')*UTIL.magnet;let v=0,hit=0;for(const q of s.gems)if(cheb(q.x,q.y,s.x,s.y)<=r){v+=q.v;hit=1}
 if(hit){s.gems=s.gems.filter(q=>cheb(q.x,q.y,s.x,s.y)>r);addXp(s,v,ev)}}
function addXp(s,v,ev){if(!v)return;v=v*(1+UTIL.book/100*lvP(s,'book'));s.xp=Math.round((s.xp+v)*10)/10;ev&&ev.push({e:'xp',n:v});
 while(s.xp>=s.need){s.xp=Math.round((s.xp-s.need)*10)/10;s.lv++;s.need=need(s.lv);s.pend++}}
function heal(s,n,ev){const o=s.hp;s.hp=Math.min(s.mhp,s.hp+n);if(ev&&s.hp>o)ev.push({e:'heal',n:s.hp-o})}
function freeze(s,e,z){e.z=Math.max(e.z,z);s.haz=s.haz.filter(h=>h.id!==e.i);if(e.k==='bomber'||e.k==='boar'||e.k==='frog')e.a=0}
// 盾兵：玩家在牠面向的那一側（往前的距離比往旁邊的大；剛好 45 度算側面）
const shielded=(s,e)=>e.k==='shield'&&frontOf(e.f,e.x,e.y,s.x,s.y)>abs((s.x-e.x)*DY[e.f]+(s.y-e.y)*DX[e.f]);
// 從玩家身上打出去的（武器、尖刺）會被盾擋；地上的火、毒、地雷和爆炸沒有方向，不擋
function strike(cx,e,n,w){if(n>1&&shielded(cx.s,e)){cx.ev&&cx.ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=1}hit(cx,e,n,w)}
const faceTo=(s,e,tie)=>{const dx=s.x-e.x,dy=s.y-e.y;return abs(dx)>abs(dy)?(dx>0?1:3):abs(dy)>abs(dx)?(dy>0?2:0):tie===undefined?(dy>0?2:0):tie};

function hit(cx,e,n,w){const{s,ev}=cx;const o=Math.min(n,e.hp);e.hp-=n;s.dmgBy[w]=(s.dmgBy[w]||0)+o;ev&&ev.push({e:'hit',id:e.i,x:e.x,y:e.y,n,w});if(e.hp<=0)die(cx,e,w)}
function die(cx,e,w){const{s,ev,occ}=cx,c=at(e.x,e.y);if(occ[c]===e)occ[c]=null;s.kills++;cx.kills++;
 ev&&ev.push({e:'die',id:e.i,x:e.x,y:e.y,k:e.k,w});
 const v=ENEMIES[e.k].x+(e.v||0)*2;if(e.v&&ev)ev.push({e:'spit',id:e.i,x:e.x,y:e.y,n:e.v*2});let q=s.gems.length-1;while(q>=0&&(s.gems[q].x!==e.x||s.gems[q].y!==e.y))q--;if(q>=0)s.gems[q]={x:e.x,y:e.y,v:v+s.gems[q].v};else s.gems.push({x:e.x,y:e.y,v});
 if(s.haz.length)s.haz=s.haz.filter(h=>h.id!==e.i);
 const fg=lvP(s,'fang');if(fg&&++s.leech>=[20,14,9][fg-1]){s.leech=0;heal(s,1,ev)}
 if(e.k==='splitter')for(let k=0,d=0;d<4&&k<2;d++){const x=e.x+DX[d],y=e.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){k++;const b=mk(s,'slime',x,y);b.z=1;s.en.push(b);occ[at(x,y)]=b}}
 if(e.k==='bomber'){ev&&ev.push({e:'boom',x:e.x,y:e.y,by:'you'});area(cx,e.x,e.y,1,Math.round(BOOM*STAGES[s.L].hp),w)}}
function area(cx,x,y,r,n,w){for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j)){const e=cx.occ[at(i,j)];if(e&&e.hp>0)hit(cx,e,n,w)}}
function boom(cx,t){t.t=0;cx.ev&&cx.ev.push({e:'boom',x:t.x,y:t.y,by:'you'});area(cx,t.x,t.y,1,t.d,t.w)}
function mk(s,k,x,y){const st=STAGES[s.L],hp=ENEMIES[k].boss?ENEMIES[k].hp:Math.max(1,Math.round(ENEMIES[k].hp*st.hp));const e={i:s.nid++,k,x,y,hp,mh:hp,a:0,z:0,m:0,f:0,v:0};if(k==='shield')e.f=faceTo(s,e);return e}
function hurt(cx,n,k,x,y){const{s,ev}=cx;if(s.hp<=0)return;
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
   src.a=on?2:1;src.z=1;ev&&ev.push({e:'hop',id:src.i,x:ox,y:oy,tx:src.x,ty:src.y,hit:on?1:0});if(!on&&ev)ev.push({e:'daze',id:src.i,x:src.x,y:src.y})}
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
 const atk=e=>{const n=dmgOf(s,e.k);hurt(cx,n,e.k,e.x,e.y);const th=lvP(s,'thorn');if(th){strike(cx,e,[8,20][th-1],'thorn');if(e.hp>0&&!ENEMIES[e.k].boss)e.z=th}};
 const sight=e=>{if(e.x!==px&&e.y!==py)return-1;const d=e.x===px?(py<e.y?0:2):(px>e.x?1:3);let x=e.x,y=e.y;for(let k=0;k<BIG;k++){x+=DX[d];y+=DY[d];if(x===px&&y===py)return d;if(D[at(x,y)]===-2)return-1}return-1};
 const lane=(e,d)=>{const c=[];let x=e.x+DX[d],y=e.y+DY[d];while(inb(x,y)&&D[at(x,y)]!==-2){c.push(at(x,y));x+=DX[d];y+=DY[d]}return c};
 const block=(x,y,r)=>{const c=[];for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j))c.push(at(i,j));return c};
 const warn=(e,c,t,p)=>{const h={id:e.i,k:e.k,c,t,d:dmgOf(s,e.k)};if(p)h.p=p;s.haz.push(h)};
 for(const e of list){if(e.hp<=0||s.hp<=0)continue;if(e.z>0){e.z--;continue}
  const d=D[at(e.x,e.y)];
  switch(e.k){
  case'slime':case'splitter':if(adj(e))atk(e);else walk(e);break;
  case'wolf':if(adj(e)){atk(e);break}walk(e);if(adj(e))atk(e);else walk(e);break;
  case'golem':e.a^=1;if(e.a)break;if(adj(e))atk(e);else walk(e);break;
  case'bat':{e.a^=1;if(e.a)break;if(cheb(e.x,e.y,px,py)===1){atk(e);break}let bs=1e9,bx=-1,by;for(let k=0;k<4;k++){const x=e.x+((k&1)?1:-1),y=e.y+((k&2)?1:-1);if(!free(x,y))continue;const v=cheb(x,y,px,py)*10+abs(x-px)+abs(y-py);if(v<bs){bs=v;bx=x;by=y}}if(bx>=0)go(e,bx,by);break}
  case'archer':{if(e.a>0)e.a--;const q=sight(e);if(q>=0&&d<=7&&e.a<=0){warn(e,lane(e,q),1);e.a=3}else if(d>3)walk(e);break}
  case'boar':{if(s.haz.some(h=>h.id===e.i))break;if(e.a>0)e.a--;const q=sight(e);if(q>=0&&d>1&&d<=7&&e.a<=0){const c=lane(e,q);warn(e,c,1,c)}else if(adj(e))atk(e);else walk(e);break}
  case'bomber':if(e.a)break;if(d<=2){e.a=1;warn(e,block(e.x,e.y,1),2)}else walk(e);break;
  case'mage':if(e.a>0)e.a--;if(d<=7&&e.a<=0){warn(e,block(px,py,1),2);e.a=6}else if(d>4&&s.step&1)walk(e);break;
  case'shaman':if(++e.a>=3){e.a=0;let n=0;for(const o of s.en)if(o!==e&&o.hp>0&&o.hp<o.mh&&!ENEMIES[o.k].boss&&cheb(o.x,o.y,e.x,e.y)<=2){o.hp=Math.min(o.mh,o.hp+2+s.L);n++}if(n&&ev)ev.push({e:'mend',x:e.x,y:e.y})}else if(d>4)walk(e);else if(adj(e))atk(e);break;
  case'frog':{if(s.haz.some(h=>h.id===e.i))break;if(e.a===1){e.a=0;break}const t=e.a===2?2:1;e.a=0; // 1＝撲空後發呆；2＝踩中後提早標下一跳（橘），一樣每 3 步跳一次
   let c=-1;if(cheb(e.x,e.y,px,py)<=2)c=at(px,py);else{let b=1e9;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const x=e.x+i,y=e.y+j;if(!free(x,y)||s.haz.some(h=>h.k==='frog'&&h.c[0]===at(x,y)))continue;const v=(abs(x-px)+abs(y-py))*10+abs(abs(x-px)-abs(y-py));if(v<b){b=v;c=at(x,y)}}}
   if(c>=0)warn(e,[c],t);break}
  case'shield':{const ox=e.x,oy=e.y;if(adj(e)){if(e.f===faceTo(s,e)){warn(e,[at(px,py)],1);break} // 面對你才出手；你在側面或背後，牠要走一步才轉得過來
    for(let k=0;k<4;k++){const d=(k+e.i)&3;if(free(e.x+DX[d],e.y+DY[d])){go(e,e.x+DX[d],e.y+DY[d]);break}}}else walk(e);
   if(e.x!==ox||e.y!==oy)e.f=faceTo(s,e,e.x>ox?1:e.x<ox?3:e.y>oy?2:0);break}
  case'rat':{const eat=()=>{let v=0;for(const q of s.gems)if(q.x===e.x&&q.y===e.y)v+=q.v;if(!v)return false;s.gems=s.gems.filter(q=>q.x!==e.x||q.y!==e.y);e.v=v;e.a=1;ev&&ev.push({e:'eat',id:e.i,x:e.x,y:e.y,n:v});return true};
   const run=F=>{const h=F[at(e.x,e.y)];let bx=-1,by,b=-1;for(let d=0;d<4;d++){const x=e.x+DX[d],y=e.y+DY[d];if(!free(x,y)||F[at(x,y)]>=h)continue;const v=abs(x-px)+abs(y-py);if(v>b){b=v;bx=x;by=y}}if(bx>=0)go(e,bx,by)};
   if(!e.v){if(eat())break;let g=null,b=1e9;for(const q of s.gems){const v=abs(q.x-e.x)+abs(q.y-e.y);if(v<b){b=v;g=q}}if(g){e.a=0;run(flood(s.rocks,[at(g.x,g.y)]));eat();break}if(++e.a<=6)break} // 場上沒寶石：等 6 步就空手走
   else if(e.a>0){e.a--;break} // 嚼 1 步
   const E=edgeOf(s.rocks);if(E[at(e.x,e.y)]>0){run(E);break}
   occ[at(e.x,e.y)]=null;e.hp=0;s.stolen+=e.v;ev&&ev.push({e:'escape',id:e.i,x:e.x,y:e.y,n:e.v});break}
  default:boss(e,d)}}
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

function spawn(s,occ,ev){
 const st=STAGES[s.L],keep=[];
 for(const m of s.marks){const c=at(m.x,m.y);if(occ[c]||(m.x===s.x&&m.y===s.y)){m.w=(m.w||0)+1;if(m.w<6||m.m){let ok=0;if(m.w>1)for(let d=0;d<4&&!ok;d++){const x=m.x+DX[d],y=m.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){m.x=x;m.y=y;ok=1}}keep.push(m)}continue}
  const e=mk(s,m.k,m.x,m.y);if(m.m)e.m=1;s.en.push(e);occ[c]=e;ev&&ev.push({e:'spawn',id:e.i})}
 s.marks=keep;
 const md=MODS[s.mod],over=Math.max(0,s.t-LAST);
 if(s.t===LAST){if(st.end==='boss'){const k=st.boss[RL.int(s,st.boss.length)];place(s,occ,k,1,RL.int(s,4),1);ev&&ev.push({e:'boss',k})}
  else{for(let q=0;q<4;q++){for(let i=0;i<Math.round(st.num/4);i++)place(s,occ,roll(s,st,md),1,q,1)}ev&&ev.push({e:'surge'})}return}
 if(s.ghost)return; // 往前算的假局面不出新的一波
 if(st.first)for(const[k,t]of st.first)if(s.t===t-1)place(s,occ,k,1,RL.int(s,4),0);
 let r=over?st.r0*0.6*(1+Math.floor(over/12)*0.4):st.r0+(st.r1-st.r0)*s.t/LAST;s.bud+=Math.round(r*md.q);
 if(s.t%4===0&&s.t!==LAST-0){let n=Math.floor(s.bud/100);s.bud-=n*100;n=Math.min(n,62-s.en.length-s.marks.length);const q=RL.int(s,4);for(let i=0;i<n;i++)place(s,occ,roll(s,st,md),1,(s.L>=2&&i%3===2)?(q+2)&3:q,0)}}
function roll(s,st,md){let sum=0;for(const m of st.mix)if(s.t>=m[2])sum+=m[1];sum+=md.w;let r=RL.int(s,sum);for(const m of st.mix)if(s.t>=m[2]&&(r-=m[1])<0)return m[0];return md.k}
function place(s,occ,k,n,side,m){for(let tr=0;tr<30;tr++){const dp=tr<15?RL.int(s,2):RL.int(s,4);let x,y;if(side===0){x=RL.int(s,W);y=dp}else if(side===1){x=W-1-dp;y=RL.int(s,H)}else if(side===2){x=RL.int(s,W);y=H-1-dp}else{x=dp;y=RL.int(s,H)}
  if(tr>20){x=RL.int(s,W);y=RL.int(s,H)}
  const c=at(x,y);if(occ[c]||s.rocks.includes(c)||abs(x-s.x)+abs(y-s.y)<4||s.marks.some(q=>q.x===x&&q.y===y))continue;const o={x,y,k};if(m)o.m=1;s.marks.push(o);return}
 if(m)s.marks.push({x:side===1?W-1:0,y:side===2?H-1:0,k,m:1})}

// ───── 升級、選路 ─────
function fusable(s){const o=[];for(const id of FUSIONS){const[a,b]=WEAPONS[id].f,p=s.weapons.find(w=>w.id===a),q=s.weapons.find(w=>w.id===b);if(p&&q&&p.lv>=3&&q.lv>=3)o.push(id)}return o}
const kindOf=c=>c.k==='new'?'新武器':c.k==='pas'?'被動':c.k==='heal'?'補血':'升級'; // 合體、精煉算升級
function offer(s){let pool=[];
 const fu=RL.shuffle(s,fusable(s)).slice(0,1).map(id=>({k:'fuse',id}));if(fu.length&&WEAPONS[fu[0].id].f.some(id=>s.weapons.find(w=>w.id===id).lv<4))fu.push({k:'refine',id:fu[0].id});
 for(const w of s.weapons)if(w.lv<maxLv(w.id))pool.push([3,{k:'up',id:w.id}]);
 if(s.weapons.length<4)for(const id of BASE)if(!s.weapons.some(w=>w.id===id||(WEAPONS[w.id].f||[]).includes(id))){
   const mate=s.weapons.some(w=>FUSIONS.some(f=>WEAPONS[f].f.includes(id)&&WEAPONS[f].f.includes(w.id)));pool.push([mate?2.4:1,{k:'new',id}])}
 for(const id in PASSIVES){const p=PASSIVES[id],l=lvP(s,id);if(l<p.m&&(!p.need||p.need(s)))pool.push([l?1.3:0.9,{k:'pas',id}])}
 const out=fu;while(out.length<3){
  // 前兩張同一類，第三張只從別類抽；別類都沒了就給帶骨肉
  if(out.length===2&&kindOf(out[0])===kindOf(out[1]))pool=pool.filter(p=>kindOf(p[1])!==kindOf(out[0]));if(!pool.length)break;
  let sum=0;for(const p of pool)sum+=p[0];let r=RL.next(s)*sum,i=0;while(i<pool.length-1&&(r-=pool[i][0])>=0)i++;out.push(pool[i][1]);pool.splice(i,1)}
 while(out.length<3)out.push({k:'heal',id:'meal'});return out}
const MEAL={hp:8,max:4}; // 帶骨肉：回血、血量上限
function pickChoice(s,c,ev){
 if(c.k==='new')s.weapons.push({id:c.id,lv:1});
 else if(c.k==='up')s.weapons.find(w=>w.id===c.id).lv++;
 else if(c.k==='fuse'){const f=WEAPONS[c.id].f;s.weapons=s.weapons.filter(w=>!f.includes(w.id));s.weapons.push({id:c.id,lv:1})}
 else if(c.k==='refine'){for(const w of s.weapons)if(WEAPONS[c.id].f.includes(w.id)&&w.lv<4)w.lv++;s.pend++}
 else if(c.k==='pas'){s.pas[c.id]=(s.pas[c.id]||0)+1;if(c.id==='heart'){s.mhp+=5;heal(s,5,ev)}}
 else{s.mhp+=MEAL.max;heal(s,MEAL.hp,ev)}
 s.first=0;ev&&ev.push({e:'pick',c});next(s,ev)}
const CARD={armor:['擋掉 1 次','每 12 步','每 9 步','每 6 步'],fang:['補 1 血','每殺 20 隻','每殺 14 隻','每殺 9 隻'],thorn:['打到你的怪受','8 傷害','20 傷害'],slide:['換位置','每 5 步一次','每 3 步一次','每 2 步一次']};
// 卡片上的前後差別：真的套用一次再比，回傳 [標籤, 前, 後]（新拿的沒有「前」）。畫面和測試共用這一份
function cardInfo(s,c){const n=clone(s);n.pend=0;pickChoice(n,c,null);if(c.k==='heal')return[['血',s.hp,n.hp],['血量上限',s.mhp,n.mhp]];const o=[],put=(t,a,b)=>{if(a!==b)o.push([t,a,b])},find=(q,id)=>q.weapons.find(w=>w.id===id),N=id=>WEAPONS[id].n;
 const each=f=>{for(const w of s.weapons){const v=find(n,w.id);if(v)put(N(w.id),f(s,w),f(n,v))}},dmg=(q,w)=>baseDmg(q,w.id,w.lv);
 if(c.k==='up'||c.k==='new'||c.k==='fuse'){const w=find(n,c.id),p=find(s,c.id),d=WEAPONS[c.id],l=w.lv-1,L=l-1,g=(t,f)=>p?put(t,f(s,p),f(n,w)):o.push([t,null,f(n,w)]);
  g(d.k==='drop'&&d.g!=='mine'?'每步傷害':'傷害',dmg);
  if(d.k==='near'){if(p)put('打到',d.c[L]+' 隻',d.c[l]+' 隻')}else if(p&&d.s[l].length!==d.s[L].length){if(d.g==='mine')put('地雷',d.s[L].length+' 顆',d.s[l].length+' 顆');else if(!d.s[l].some(q=>abs(q[0])>6||abs(q[1])>6))put('範圍',d.s[L].length+' 格',d.s[l].length+' 格')}
  if(d.k==='drop')g('留在地上',(q,v)=>WEAPONS[v.id].life[v.lv-1]+2*lvP(q,'oil')+' 步');
  if(d.z&&!p)o.push(['凍住',null,d.z+' 步']);
  g('齊射點數',(q,v)=>salvoLv(v))}
 else if(c.k==='refine')each(dmg);
 else if(c.k==='pas'){const id=c.id,l=lvP(s,id);
  if(id==='horn')put('手上全部一起開火，每把','+'+salvoOf(s,s.weapons),'+'+salvoOf(n,n.weapons));
  else if(id==='hourglass')each((q,w)=>'每 '+beatOf(q,w.id)+' 步');
  else if(id==='rush'||id==='stand'||id==='combo')each((q,w)=>fireDmg(q,w,0,1+PW[id]*lvP(q,id)));
  else if(id==='back')each((q,w)=>dmg(q,w)+(WEAPONS[w.id].k==='drop'?0:backDmg(q,dmg(q,w)))); // 留在地上的不吃身後加成
  else if(CARD[id])put(...[CARD[id][0],l?CARD[id][l]:null,CARD[id][l+1]]);
  else{each(dmg);if(id==='heart')put('血量上限',s.mhp,n.mhp);if(id==='magnet')put('撿經驗的距離',1+UTIL.magnet*l+' 格',1+UTIL.magnet*(l+1)+' 格');if(id==='book')put('經驗加成',UTIL.book*l+'%',UTIL.book*(l+1)+'%')}}
 return o}
function makeRoutes(s){const L=s.L+1,ms=RL.shuffle(s,Object.keys(MODS).filter(m=>m!=='calm'));const strong=RL.shuffle(s,Object.keys(REWARDS).filter(r=>REWARDS[r].v>=2)),weak=RL.shuffle(s,['heal','charm']);
 const hard=ms.filter(m=>MODS[m].lv>=2),easy=ms.filter(m=>MODS[m].lv<2);
 const rs=RL.shuffle(s,[strong[0],RL.int(s,2)?strong[1]:weak[1],weak[0]]);s.routes=RL.shuffle(s,[hard[0],easy[0],'calm'].map((m,i)=>({m,r:rs[i]})))}
function pickRoute(s,r,ev){const k=r.r;
 if(k==='heal'){s.mhp+=6;heal(s,999,ev)}if(k==='maxhp'){s.mhp+=12;heal(s,12,ev)}
 if(k==='forge'){const w=s.weapons.filter(w=>w.lv<maxLv(w.id)).sort((a,b)=>a.lv-b.lv).slice(0,2);for(const q of w)q.lv++;if(!w.length)heal(s,5,ev)}
 if(k==='crown'){s.might++;s.mhp=Math.max(5,s.mhp-3);s.hp=Math.min(s.hp,s.mhp)}if(k==='charm')s.guard=8;if(k==='tome')s.pend+=2;
 s.routes=null;delete s.wait;ev&&ev.push({e:'route',r});startLevel(s,s.L+1,r.m);
 if(s.pend>0){s.pend--;s.choices=offer(s);s.phase='level'}}

// 玩家看得到的：除了亂數種子以外全部（出怪已用標記預告 1 步）
function observe(s){const o=clone(s);delete o.rng;delete o.seed;delete o.bud;return o}
const result=s=>s.res;
const hash=s=>RL.hash(s);
// 用 observe 重建一個換掉亂數的假局面，給往前算用
function imagine(obs,rng){const o=clone(obs);o.seed=0;o.rng=rng|0;o.bud=0;o.ghost=1;return o}
// 這一步走下去會怎樣（1 步內沒有隱藏亂數，準確）
function preview(s,a){const o=imagine(observe(s),1),ev=[];const h=s.hp,k=s.kills;apply(o,a,ev);return{hurt:o.taken-s.taken,kills:o.kills-k,dead:!!(o.res&&!o.res.win),block:ev.filter(e=>e.e==='block').length,guard:ev.filter(e=>e.e==='guard').length,stolen:o.stolen-s.stolen,by:ev.filter(e=>e.e==='hurt').map(e=>({k:e.k,n:e.n})),fires:ev.filter(e=>e.e==='fire').map(e=>e.w),
 at:[o.x,o.y,o.f],fire:ev.filter(e=>e.e==='fire').map(e=>({w:e.w,cells:WEAPONS[e.w].k==='drop'?e.cells.filter(c=>!s.rocks.includes(c)):e.cells}))}} // fire＝照實際結算順序真的會打到的格
const C={W,H,N,LEVELS,LAST,NIGHT,nameOf,DX,DY,WEAPONS,FUSIONS,BASE,PASSIVES,ENEMIES,STAGES,MODS,REWARDS,maxLv,beatOf,countdown,footprint,baseDmg,multOf,salvoOf,salvoLv,PW,kindOf,cardInfo,pickChoice,MEAL,UTIL,fireDmg,backDmg,cellsOf,fusable,need,
 newGame,legalActions,step,observe,result,hash,apply,clone,imagine,preview,shielded};
if(typeof module!=='undefined'&&module.exports)module.exports=C;else g.CORE=C;
})(typeof globalThis!=='undefined'?globalThis:this);
