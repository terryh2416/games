// 動物這一套的資料。每次呼叫回一份新的，改壞測試才不會互相影響。欄位說明看 README〈資料包〉。
(function(g){
'use strict';
const PACK=()=>{
const CFG={hp:12,pool:4,income:5,mergeGold:2,chestStar:0,chestRounds:[3,6],per:2,perMax:3,lose:1,streak:1,streakFrom:2,cost:2,reroll:1,shop:3,bench:5,slots0:2,slotsMax:6,starMax:3,offer:3,
 tps:20,maxTick:600,rageTick:400,rageMul:2,windup:5,extraMax:3,shoveT:4,
 // 每種動物自己的打法，一種一筆。名＝打法名；hp、atk、cd＝這一種的血、攻擊、出手間隔是定位基礎值的幾％（沒寫＝100）；range＝射程（沒寫＝照定位）
 // p 機率％、push 推幾格、mul 傷害幾倍、every 每幾下（縮殼是每幾格時間）、n 幾下或幾隻、stun 定身幾格時間、dur 縮殼幾格時間、rush 開場衝刺走一格幾格時間、
 // leap 撲過去花幾格時間、gap 兩下隔幾格時間、max 最多加幾％、per 每次加幾％、jump 跳開幾格、pct 路上的受幾％、th 血低於幾％處決。打法參數不隨星等變
 atk:{monkey:{名:'丟大香蕉',hp:96,atk:133,cd:160,p:25,push:2,mul:2},parrot:{名:'連珠砲',hp:94,atk:55,cd:50},frog:{名:'吐舌頭',hp:99,atk:99,every:3},octo:{名:'噴墨散射',hp:106,atk:62,n:3},bee:{名:'狙擊針',hp:95,atk:97,range:7},
  pig:{名:'衝撞',hp:108,atk:99,rush:3,push:1},peng:{名:'滑冰',hp:92,atk:124,rush:3,stun:20},turtle:{名:'縮殼',hp:106,atk:94,every:100,dur:20},crab:{名:'夾住',hp:85,atk:91,p:30,stun:20},beetle:{名:'挑飛',hp:111,atk:91,every:4,push:2},
  dog:{名:'追咬',hp:111,atk:101,leap:4},cock:{名:'連啄',hp:97,atk:58,n:2,gap:3},liz:{名:'甩尾',hp:82,atk:118},shark:{名:'嗜血',hp:100,atk:75,max:60},ant:{名:'搬援兵',hp:108,atk:93,per:15},
  cat:{名:'打了就跑',hp:119,atk:92,n:2,jump:2,leap:5},bird:{名:'俯衝',hp:120,atk:110,leap:4},snake:{名:'纏繞',hp:92,atk:104,per:10,max:50},fish:{名:'穿刺',hp:86,atk:116,pct:50,leap:5},mantis:{名:'處決',hp:98,atk:150,cd:160,th:25}},
 // 寶箱：gold 馬上拿幾金、roll 免費換牌、copyGold 複製附的金幣、range 射程加幾格、rangeAtk 同時攻擊加％、speed 攻速加％、revive 站起來剩％、inc 每回合幾金、hp 回幾滴、shop 多幾張牌、slot 多幾個位子
 chest:{gold:8,roll:8,slot:1,copyGold:2,range:3,rangeAtk:20,speed:100,revive:100,inc:2,hp:4,shop:1},
 // 招式：sell 倒賣、roll 順風、poison 下毒扣％、healPer 每活幾隻拿 healGold 金、bombWait 等幾格時間、bomb0＋bombR×回合＝炸彈傷害、vault 金庫上限、gper 石巨人每留幾金多 1 金、rageGold 拚命每回合拿幾金（rageHp 要扣幾滴血，0＝不扣）、bounty 懸賞
 sk:{sell:4,roll:5,poison:60,healPer:1,healGold:3,bombWait:60,bombRoll:2,bomb0:30,bombR:20,vault:4,gper:1,rageHp:0,rageGold:2,bounty:3}};
// hp 血、atk 攻擊、cd 幾格時間打一下（20＝1 秒）、range 打多遠（格）、step 走一格幾格時間、fly 開場跳到後排、shot 丟東西
// 種：m 哺乳類 b 鳥類 r 爬蟲兩棲 w 水族 i 昆蟲（體質倍率％）；職：守 戰 刺 射（怎麼打）。20 種動物＝5 種 × 4 職，每格剛好一種
const JOB={守:{名:'坦克',打法:'站最前面扛',hp:190,atk:10,cd:22,range:1,step:8},戰:{名:'近戰',打法:'站前面打',hp:125,atk:16,cd:18,range:1,step:7},刺:{名:'刺客',打法:'開場跳到對面後排',hp:95,atk:15,cd:15,range:1,step:7,fly:16},射:{名:'遠攻',打法:'站後面打遠的',hp:75,atk:16,cd:20,range:4,step:8,shot:2}};
const KIND={m:{名:'哺乳類',hp:100,cd:100},b:{名:'鳥類',hp:90,cd:90},r:{名:'爬蟲兩棲',hp:112,cd:112},w:{名:'水族',hp:128,cd:97},i:{名:'昆蟲',hp:103,cd:95}};
// 每一種用哪一種打法規則（core.js 認這個名字）
const 法={monkey:'打飛',parrot:'連珠',frog:'吐舌',octo:'散射',bee:'狙擊',pig:'衝撞',peng:'滑冰',turtle:'縮殼',crab:'夾住',beetle:'挑飛',dog:'追咬',cock:'連啄',liz:'橫掃',shark:'嗜血',ant:'同伴',cat:'打退',bird:'換人',snake:'纏繞',fish:'穿刺',mantis:'處決'};for(const k in 法)CFG.atk[k].法=法[k];
// 每種打法的一句話（數字從 CFG.atk 拿）
const ATK={monkey:a=>`出手慢，每下 ${a.p}% 機率打飛 ${a.push} 格、傷害 ${a.mul} 倍`,parrot:()=>'出手最快，每下較低',frog:a=>`每第 ${a.every} 下把最遠的敵人拉到面前`,octo:a=>`一次打 ${a.n} 隻，每隻較低`,bee:a=>`射程 ${a.range} 格，專打血最少的`,
 pig:a=>`開場衝出去，把第一個敵人撞退 ${a.push} 格`,peng:a=>`開場滑到最前面，撞到的停 ${a.stun/CFG.tps} 秒`,turtle:a=>`每 ${a.every/CFG.tps} 秒縮殼 ${a.dur/CFG.tps} 秒，這段時間不受傷`,crab:a=>`打中 ${a.p}% 機率夾住 ${a.stun/CFG.tps} 秒，不能動`,beetle:a=>`每第 ${a.every} 下把敵人往後挑 ${a.push} 格`,
 dog:()=>'打倒一隻，馬上撲向下一隻',cock:a=>`一次出手啄 ${a.n} 下`,liz:()=>'打到身邊一整圈的敵人',shark:a=>`敵人的血越少咬得越痛，最多加 ${a.max}%`,ant:a=>`旁邊每多一隻同伴，攻擊加 ${a.per}%`,
 cat:a=>`打 ${a.n} 下就跳開 ${a.jump} 格，再撲回來`,bird:()=>'每一下都換一個目標',snake:a=>`纏住同一隻，每打一下快 ${a.per}%，最多 ${a.max}%`,fish:a=>`飛過去時，路上的敵人受 ${a.pct}% 傷害`,mantis:a=>`慢而重；敵人血低於 ${a.th}% 直接打倒`};
const LT={pig:['小豬','m','守'],dog:['小狗','m','戰'],cat:['小貓','m','刺'],monkey:['小猴','m','射'],peng:['小企鵝','b','守'],cock:['小雞','b','戰'],bird:['麻雀','b','刺'],parrot:['鸚鵡','b','射'],turtle:['小烏龜','r','守'],liz:['壁虎','r','戰'],snake:['小蛇','r','刺'],frog:['青蛙','r','射'],crab:['螃蟹','w','守'],shark:['鯊魚','w','戰'],fish:['飛魚','w','刺'],octo:['章魚','w','射'],beetle:['甲蟲','i','守'],ant:['螞蟻','i','戰'],mantis:['螳螂','i','刺'],bee:['蜜蜂','i','射']};
const TR=['m','b','r','w','i','守','戰','刺','射'];
// 每個特性 [2 隻, 3 隻, 4 隻]；職業有 5 種動物，5 隻以上和 4 隻一樣。CAPV＝指揮官帶這個特性時改用的數值
const TV={m:[1,2,3],b:[20,33,50],r:[30,65,140],w:[4,7,11],i:[15,25,40],守:[18,40,50],戰:[6,18,32],刺:[200,360,500],射:[45,120,200]};
const CAPV={m:[2,3,4],b:[30,45,62],r:[45,95,200],w:[16,26,38],i:[22,36,55],守:[32,62,72],戰:[7,21,37],刺:[260,480,660],射:[70,180,250]};
const HEAL=60; // 水族幾格時間補一次血（60＝3 秒）
const PUP=50; // 幼獸的血和攻擊是最強哺乳類的幾％
// 特性的名字和一行說明（#＝數值）、對到的指揮官
const TRAIT={m:{類:'哺乳類',句:'開打生 # 隻幼獸',短:'生 # 隻幼獸',將:'哥布林'},b:{類:'鳥類',句:'閃掉 #% 的攻擊',短:'閃掉 #%',將:'風精靈'},r:{類:'爬蟲兩棲',句:'打中後 3 秒內，再扣那一下的 #%',短:'毒再扣 #%',將:'毒女巫'},
 w:{類:'水族',句:'每 3 秒補自己 #% 的血',短:'3 秒補血 #%',將:'治療精靈'},i:{類:'昆蟲',句:'倒下時炸旁邊 1 格的敵人，傷害是自己血量上限的 #%',短:'倒下炸 #%',將:'炸彈兵'},
 守:{類:'坦克',句:'受傷少 #%',短:'受傷少 #%',將:'石巨人'},戰:{類:'近戰',句:'每出手一次，攻擊加 #%，最多 10 次',短:'每下加 #%',將:'狂戰士'},刺:{類:'刺客',句:'第一下打 # 倍',短:'第一下 # 倍',將:'忍者'},射:{類:'遠攻',句:'多打 3 格內另一隻，#% 的傷害',短:'多打 #%',將:'精靈弓手'}};
// 招式：主動＝要按（標記＝選對手一隻，格＝選自己一格，牌＝選對手一張牌，血＝直接按）；空的＝自己會觸發。字裡的數字都從 CFG 拿
const SKILL={m:{名:'倒賣',句:()=>`每回合第 1 隻賣掉的動物，多拿 ${CFG.sk.sell} 金`},b:{名:'順風',句:()=>`每回合前 ${CFG.sk.roll} 次換牌免費`},r:{名:'下毒',主動:'標記',句:()=>`每回合指定對手一隻，開打先扣 ${CFG.sk.poison}% 血`},
 w:{名:'療養',句:()=>`打贏時，場上每活著 ${CFG.sk.healPer} 隻多拿 ${CFG.sk.healGold} 金`},i:{名:'埋炸彈',主動:'格',句:()=>`每回合埋 1 顆，敵人走到旁邊就炸；${CFG.sk.bombWait/CFG.tps} 秒沒人來，自己滾過去炸`},守:{名:'金庫',句:()=>`每留 ${CFG.sk.gper} 金，下回合多 1 金，最多 ${CFG.sk.vault} 金（別人每 ${CFG.per} 金多 1 金，最多 ${CFG.perMax} 金）`},
 戰:{名:'拚命',主動:'血',句:()=>`每回合 1 次，免費拿 ${CFG.sk.rageGold} 金`},刺:{名:'偷牌',主動:'牌',句:()=>'每回合可以免費拿走對手商店 1 張自己還沒有的牌'},射:{名:'懸賞',主動:'標記',句:()=>`每回合指定對手一隻，打倒牠拿 ${CFG.sk.bounty} 金`}};
const HPM=[100,190,360],ATM=[100,165,270]; // 各星等的倍率（％）
return{套:'動物',CFG,JOB,KIND,ATK,LT,TR,TV,CAPV,HEAL,PUP,TRAIT,SKILL,HPM,ATM,門檻:[2,3,4],事件:false,KS:['m','b','r','w','i'],
 // 特性的效果、指揮官的招（core.js 認這些名字）
 效:{m:'幼獸',b:'閃躲',r:'中毒',w:'補血',i:'爆炸',守:'減傷',戰:'越打越痛',刺:'偷襲',射:'分射'},
 將招:{m:'倒賣',b:'順風',r:'下毒',w:'療養',i:'炸彈',守:'金庫',戰:'拚命',刺:'偷牌',射:'懸賞'},
 詞:{隻:'隻',動物:'動物',牠:'牠',種類:'種類',混血:'混血',炸彈:'炸彈',差不多:'三位差不多',湊:'這一家'},
 // 電腦：STYLE 偏好、ROW 站第幾排、SPOT 特別的站位、FIT 寶箱給哪個定位、分 湊到幾種值幾分、賞 懸賞挑誰
 AI:{STYLE:{
 穩:{merge:10,pair:3,body:6,spread:.2,tr:1,like:{m:.5}},甲:{merge:10,pair:3,body:6,spread:-.3,tr:1,like:{r:.5}},
 乙:{merge:10,pair:3,body:6,spread:.3,tr:1,like:{b:.5}},丙:{merge:10,pair:3,body:6,spread:-.2,tr:1,like:{w:.5,i:.5}}},
  ROW:{守:0,戰:0,刺:2,射:3},
  SPOT:{bee:{row:3,w:1.5,why:'射程最長，站最後一排'},octo:{row:3,w:1.5,why:'一次打好幾隻，站最後一排比較安全'},pig:{row:0,w:1.5,why:'開場要衝撞，站最前排'},peng:{row:0,w:1.5,why:'開場要滑出去，站最前排'},ant:{hug:.6,why:'旁邊有同伴攻擊才高，靠在一起'}},
  FIT:{range:{守:1,戰:1.5,刺:.6,射:.2},speed:{守:.2,戰:1.5,刺:1.2,射:1},revive:{守:1.5,戰:1.2,刺:.8,射:.3}},
  分:{種:[0,0,.5,1.1,2.2],職:[0,0,.5,1.3,2.2]},賞:{守:1.3,射:1.6}}}};
if(typeof module!=='undefined'&&module.exports)module.exports=PACK;else(g.PACKS=g.PACKS||{}).動物=PACK;
})(typeof globalThis!=='undefined'?globalThis:this);
