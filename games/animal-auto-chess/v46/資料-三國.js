// 三國這一套的資料。錢、血、回合、池子、寶箱、升星的數字同動物版；欄位說明看 README〈資料包〉。
(function(g){
'use strict';
const PACK=()=>{
const CFG={hp:12,pool:4,income:5,mergeGold:2,chestStar:0,chestRounds:[3,6],per:2,perMax:3,lose:1,streak:1,streakFrom:2,cost:2,reroll:1,shop:3,bench:5,slots0:2,slotsMax:6,starMax:3,offer:8,
 tps:20,maxTick:600,rageTick:300,rageMul:2,windup:5,extraMax:3,shoveT:4,
 // 標籤用的：rush 衝鋒走一格幾格時間、chargePush 衝鋒撞退幾格、again 再打一次隔幾格時間、volley 每幾格時間齊射、volleyFly 箭落下要多久、burnNext 跳到旁邊的火是幾％、banner 戰旗最多疊幾次
 rush:3,chargePush:1,
 新鎖:true,見格:1,鎖加:2, // 鎖敵規則：見格＝草叢裡的人旁邊幾格看得到，鎖加＝鎖定範圍比射程多幾格。沒寫新鎖的（動物）照舊規則
 again:3,volley:80,volleyFly:8,burnNext:50,banner:5,
 // 每位角色的打法。hp、atk、cd＝兵種基礎值的幾％（沒寫＝100）；range＝射程；法＝core.js 的哪一種打法規則；其他是那種打法的參數（20 格時間＝1 秒）
 atk:{dianwei:{名:'雙戟橫掃',法:'橫掃',hp:100,atk:84},xuchu:{名:'重錘震地',法:'重錘',hp:102,atk:88,every:4,mul:150,stun:20},
  xiahoudun:{名:'血戰不退',法:'怒',hp:105,atk:85,max:70},zhangliao:{名:'追亡逐北',法:'追咬',hp:108,atk:101,leap:4},
  simayi:{名:'天雷落頂',法:'落雷',hp:122,atk:190,range:3},zhanghe:{名:'影爪連換',法:'換人',hp:115,atk:110,leap:4},
  zhangfei:{名:'當陽怒吼',法:'吼',hp:108,atk:110,push:2,wait:8},guanyu:{名:'青龍斬首',法:'處決',hp:100,atk:155,cd:160,th:25},
  zhaoyun:{名:'七進七出',法:'穿陣',hp:98,atk:92,every:3,len:4,pct:100,leap:5},huangzhong:{名:'百步穿楊',法:'狙擊',hp:97,atk:120,range:4},
  zhugeliang:{名:'羽扇旋風',法:'散射',hp:110,atk:68,n:3},weiyan:{名:'一擊即退',法:'打退',hp:118,atk:102,n:2,jump:2,leap:5},
  zhoutai:{名:'不屈再起',法:'站起',hp:76,atk:92,pct:40},sunce:{名:'小霸衝陣',法:'衝撞',hp:110,atk:100,rush:3,push:1},
  zhouyu:{名:'赤壁火球',法:'火球',hp:108,atk:112,pct:50},sunshangxiang:{名:'連弩急射',法:'連珠',hp:100,atk:70,cd:50},
  ganning:{名:'鈴響追命',法:'纏繞',hp:90,atk:95,per:10,max:50},lvmeng:{名:'白衣奇襲',法:'夾住',hp:100,atk:92,p:25,stun:20},
  huaxiong:{名:'舉盾不動',法:'縮殼',hp:100,atk:94,every:100,dur:20},menghuo:{名:'蠻族齊心',法:'同伴',hp:98,atk:95,per:15},
  lubu:{名:'畫戟挑飛',法:'挑飛',hp:108,atk:105,every:4,push:2},zhangjiao:{名:'黃天連雷',法:'連跳',hp:100,atk:87,n:3,far:3,pct:70},
  diaochan:{名:'舞扇迷心',法:'迷',hp:100,atk:95,p:30},zuoci:{名:'遁甲分身',法:'分身',hp:86,atk:84,pct:40}},
 // 寶箱、招式：同動物版（只留三國用得到的招）
 chest:{gold:8,roll:8,slot:1,copyGold:2,range:3,rangeAtk:20,speed:100,revive:100,inc:2,hp:4,shop:1},
 sk:{healPer:1,healGold:2,bombWait:60,bombRoll:2,bomb0:30,bombR:20,rageHp:0,rageGold:2,
  bombPct:60,lift:3,decoy0:40,decoyR:30,linkN:3,linkPct:30,trap:120}};
// 兵種：hp 血、atk 攻擊、cd 幾格時間打一下、range 射程、step 走一格幾格時間、fly 開場跳到後排、shot 丟東西
const JOB={步:{名:'步兵',打法:'站最前面扛',hp:180,atk:11,cd:22,range:1,step:8},騎:{名:'騎兵',打法:'跑得快，站前面打',hp:125,atk:16,cd:18,range:1,step:5},遠:{名:'遠程',打法:'站後面打遠的',hp:75,atk:16,cd:20,range:3,step:8,shot:2},刺:{名:'刺客',打法:'開場跳到對面後排',hp:95,atk:15,cd:15,range:1,step:7,fly:16}};
const KIND={魏:{名:'魏',hp:100,cd:100},蜀:{名:'蜀',hp:100,cd:100},吳:{名:'吳',hp:100,cd:100},群:{名:'群雄',hp:100,cd:100}};
const s=n=>n/CFG.tps;
// 打法說明（數字從 CFG.atk 拿）
const ATK={dianwei:()=>'打到身邊一整圈的敵人',xuchu:a=>`每第 ${a.every} 下重錘，傷害 ${a.mul/100} 倍，砸暈 ${s(a.stun)} 秒`,xiahoudun:a=>`自己的血越少打越痛，最多加 ${a.max}%`,zhangliao:()=>'打倒一人，馬上衝向下一人',simayi:a=>`射程 ${a.range} 格，落雷專打射程內血最多的`,zhanghe:()=>'每一下都換一個目標',
 zhangfei:a=>`第一次有敵人靠近時大吼，把身邊的敵人震退 ${a.push} 格`,guanyu:a=>`慢而重；敵人血低於 ${a.th}% 直接斬`,zhaoyun:a=>`第 1 下和之後每第 ${a.every} 下，直線穿過敵人，路上的都受傷`,huangzhong:a=>`射程 ${a.range} 格，專打射程內血最少的`,zhugeliang:a=>`旋風一次打 ${a.n} 人，每人較低`,weiyan:a=>`打 ${a.n} 下就退開 ${a.jump} 格，再衝回來`,
 zhoutai:a=>`每場第一次倒下，用 ${a.pct}% 血站起來`,sunce:a=>`開場衝鋒，把第一個敵人撞退 ${a.push} 格`,zhouyu:a=>`火球炸開一圈，旁邊的敵人受 ${a.pct}% 傷害`,sunshangxiang:()=>'出手最快，每下較低',ganning:a=>`咬住同一人，每打一下快 ${a.per}%，最多 ${a.max}%`,lvmeng:a=>`打中 ${a.p}% 機率讓對方停 ${s(a.stun)} 秒`,
 huaxiong:a=>`每 ${s(a.every)} 秒舉盾 ${s(a.dur)} 秒，這段時間不受傷`,menghuo:a=>`旁邊每多一個同伴，攻擊加 ${a.per}%`,lubu:a=>`每第 ${a.every} 下把敵人往後挑飛 ${a.push} 格`,zhangjiao:a=>`閃電連跳 ${a.n} 人，每跳一次剩 ${a.pct}% 傷害`,diaochan:a=>`打中 ${a.p}% 機率讓對方轉身打最近的自己人 1 下`,zuoci:a=>`開場多一個分身，血和攻擊是本人的 ${a.pct}%`};
const LT={dianwei:['典韋','魏','步'],xuchu:['許褚','魏','步'],xiahoudun:['夏侯惇','魏','騎'],zhangliao:['張遼','魏','騎'],simayi:['司馬懿','魏','遠'],zhanghe:['張郃','魏','刺'],zhangfei:['張飛','蜀','步'],guanyu:['關羽','蜀','騎'],zhaoyun:['趙雲','蜀','騎'],huangzhong:['黃忠','蜀','遠'],zhugeliang:['諸葛亮','蜀','遠'],weiyan:['魏延','蜀','刺'],
 zhoutai:['周泰','吳','步'],sunce:['孫策','吳','騎'],zhouyu:['周瑜','吳','遠'],sunshangxiang:['孫尚香','吳','遠'],ganning:['甘寧','吳','刺'],lvmeng:['呂蒙','吳','刺'],huaxiong:['華雄','群','步'],menghuo:['孟獲','群','步'],lubu:['呂布','群','騎'],zhangjiao:['張角','群','遠'],diaochan:['貂蟬','群','刺'],zuoci:['左慈','群','刺']};
const TR=['魏','蜀','吳','群','步','騎','遠','刺'];
// 每個標籤 [2 位, 4 位, 6 位]；CAPV＝指揮官帶這個陣營時改用的數值
const TV={魏:[15,32,60],蜀:[12,25,45],吳:[25,50,90],群:[15,30,50],步:[15,30,45],騎:[200,300,420],遠:[60,130,220],刺:[200,340,480]};
const CAPV={魏:[24,48,85],蜀:[26,50,85],吳:[35,65,115],群:[22,40,65],魏2:[24,48,85],蜀2:[26,50,85],吳2:[45,85,145],群2:[22,40,65]};
// 指揮官和陣營分開：屬＝加強哪個陣營，名＝叫什麼。兩位指揮官可以同一個陣營，數值各自寫在 CAPV
const 官={魏:{屬:'魏',名:'曹操'},蜀:{屬:'蜀',名:'劉備'},吳:{屬:'吳',名:'孫權'},群:{屬:'群',名:'董卓'},魏2:{屬:'魏',名:'曹丕'},蜀2:{屬:'蜀',名:'劉禪'},吳2:{屬:'吳',名:'陸遜'},群2:{屬:'群',名:'賈詡'}};
const TRAIT={魏:{類:'魏',句:'開打有護盾，是自己血量的 #%',短:'護盾 #%',將:'曹操'},蜀:{類:'蜀',句:'每倒下一位同伴，攻擊加 #%，最多 5 次',短:'倒一位 +#%',將:'劉備'},吳:{類:'吳',句:'打中後燒 3 秒，共扣那一下的 #%，旁邊 1 人也會燒到一半',短:'火再燒 #%',將:'孫權'},群:{類:'群雄',句:'每次出手有 #% 機率馬上再打一次',短:'#% 再打一次',將:'董卓'},
 步:{類:'步兵',句:'受傷少 #%',短:'受傷少 #%'},騎:{類:'騎兵',句:'開場衝鋒，第一下打 # 倍，撞退 1 格',短:'第一下 # 倍'},遠:{類:'遠程',句:'每 4 秒齊射一輪，每人多射一箭，傷害 #%',短:'齊射 #%'},刺:{類:'刺客',句:'第一下打 # 倍',短:'第一下 # 倍'}};
const SKILL={魏:{名:'招賢',主動:'牌',句:()=>'每回合可以免費拿走對手商店 1 位自己還沒有的武將'},蜀:{名:'犒賞',句:()=>`打贏時，場上每活著 ${CFG.sk.healPer} 位多拿 ${CFG.sk.healGold} 金`},吳:{名:'埋火',主動:'格',句:()=>`每回合埋 1 處火，敵人走到旁邊就爆，扣血 ${CFG.sk.bomb0}＋${CFG.sk.bombR}×回合，最少扣血量上限的 ${CFG.sk.bombPct}%；${s(CFG.sk.bombWait)} 秒沒人來，火自己燒過去`},群:{名:'搜刮',主動:'血',句:()=>`每回合 1 次，免費拿 ${CFG.sk.rageGold} 金`},
 魏2:{名:'封將',主動:'己',句:()=>`每回合點自己場上 1 位，這場高一星，打完變回來；最高 ${CFG.sk.lift} 星`},
 蜀2:{名:'阿斗上場',主動:'空格',句:()=>`每場多一位阿斗，不佔名額、不出手；敵人先打最近的，阿斗站得比別人近就會先被打；血 ${CFG.sk.decoy0}＋${CFG.sk.decoyR}×回合`},
 吳2:{名:'鐵索連環',主動:'標記',句:()=>`每回合點對手 1 位，和最近的 ${CFG.sk.linkN-1} 位鎖在一起；1 位受傷，另外 ${CFG.sk.linkN-1} 位各受 ${CFG.sk.linkPct}%`},
 群2:{名:'離間',主動:'標記',句:()=>`每回合點對手 1 位，開場 ${s(CFG.sk.trap)} 秒不能動，也不能出手`}};
const HPM=[100,190,360],ATM=[100,165,270]; // 各星等的倍率（％）
return{套:'三國',CFG,JOB,KIND,ATK,LT,TR,TV,CAPV,HEAL:60,PUP:50,TRAIT,SKILL,HPM,ATM,門檻:[2,4,6],事件:true,KS:['魏','蜀','吳','群'],
 效:{魏:'護盾',蜀:'戰旗',吳:'火燒',群:'再打',步:'減傷',騎:'衝鋒',遠:'齊射',刺:'偷襲'},
 將招:{魏:'偷牌',蜀:'療養',吳:'炸彈',群:'拚命',魏2:'封將',蜀2:'替身',吳2:'鐵索',群2:'困住'},官,
 詞:{隻:'位',動物:'武將',牠:'他',種類:'陣營',混血:'兩邊效力',炸彈:'火',差不多:'四位差不多',湊:''},
 AI:{STYLE:{
 穩:{merge:10,pair:3,body:6,spread:.2,tr:1,like:{魏:.25}},甲:{merge:10,pair:3,body:6,spread:-.3,tr:1,like:{蜀:.25}},
 乙:{merge:10,pair:3,body:6,spread:.3,tr:1,like:{吳:.25}},丙:{merge:10,pair:3,body:6,spread:-.2,tr:1,like:{群:.25}}},
  ROW:{步:0,騎:1,刺:2,遠:3},
  SPOT:{huangzhong:{row:3,w:1.5,why:'射程最長，站最後一排'},zhugeliang:{row:3,w:1.5,why:'一次打好幾人，站最後一排比較安全'},simayi:{row:3,w:1.5,why:'落雷專打血最多的，站後面比較安全'},zhangfei:{row:0,w:1.5,why:'要在最前面吼退敵人'},sunce:{row:0,w:1.5,why:'開場要衝撞，站最前排'},menghuo:{hug:.6,why:'旁邊有同伴攻擊才高，靠在一起'}},
  FIT:{range:{步:1,騎:1.5,刺:.6,遠:.2},speed:{步:.2,騎:1.5,刺:1.2,遠:1},revive:{步:1.5,騎:1.2,刺:.8,遠:.3}},
  // 湊到 0～6 種各值幾分：門檻 2、4、6，3 和 5 給一點「快到了」
  分:{種:[0,0,.5,.7,1.5,1.7,3],職:[0,0,.5,.7,1.5,1.7,3]},賞:{}}}};
if(typeof module!=='undefined'&&module.exports)module.exports=PACK;else(g.PACKS=g.PACKS||{}).三國=PACK;
})(typeof globalThis!=='undefined'?globalThis:this);
