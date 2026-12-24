// 即時對戰 v3（大地圖＋迷霧＋中立精鐵點＋科技）— 所有數值。時間單位：秒；距離單位：世界座標（地圖 3600x1800）。
// 每個數旁寫一行理由。改數值只改這裡。
(function (root) {
  var CFG = {
    tps: 20,                 // 每秒 20 tick
    maxTime: 40 * 60,        // 超過 40 分強制結束（主堡 HP 高者勝）：防僵局卡住模擬

    map: { // 地圖大小、主堡、三路和據點的座標
      w: 3600, h: 1800,
      base: [[225, 900], [3375, 900]], // 左（玩家 side0）右（敵方 side1）主堡
      baseR: 60,
      lanes: [
        [[225, 900], [600, 270], [3000, 270], [3375, 900]],    // 上路
        [[225, 900], [3375, 900]],                              // 中路
        [[225, 900], [600, 1530], [3000, 1530], [3375, 900]]    // 下路
      ],
      points: [[1800, 270], [1800, 900], [1800, 1530]] // 每路中段 1 個據點
    },

    // 迷霧：每方只看得到己方這些東西周圍的圓。半徑都大於各兵種索敵距離，所以自動索敵不會因迷霧漏打。
    vision: { hero: 480, unit: 300, tower: 420, base: 600, point: 350 },
    lastSeen: 10,            // 電腦記得敵將最後位置 10 秒，超過當不知道

    // 中立精鐵點：在三路之間兩條野地帶，對地圖中心點對稱（也左右對稱，兩邊一樣遠）
    mines: {
      at: [ // rich：中央，守軍多、產量 2 倍
        { x: 1000, y: 585 }, { x: 1000, y: 1215 },
        { x: 1800, y: 585, rich: 1 }, { x: 1800, y: 1215, rich: 1 },
        { x: 2600, y: 585 }, { x: 2600, y: 1215 }
      ],
      r: 130,                // 佔領圈和路上據點一樣大
      guards: 4, richGuards: 7,
      iron: 1, richIron: 2,  // 每秒產的精鐵
      leash: 250,            // 守軍離點不超過 250
      ring: 60               // 守軍站位圈
    },

    base: { hp: 28000, siegeMin: 0.5, siegeFullMin: 16 }, // 主堡血量；受傷倍率 max(0.5, 分鐘/16)，越晚越好拆

    point: {
      r: 130, rate: 25,      // 佔領圈半徑 130、每秒進度 25（4 秒佔中立點）
      extraInf: 2,           // 佔下後，該路我方每波多出 2 名步兵
      gold: 2                // 每個據點每秒 +2 金
    },

    gold: {
      start: 300,            // 開局 300：夠叫 2 批兵
      perSec: 2,             // 每秒自然收入 2
      heroCut: 4,            // 英雄（或親衛）擊殺一名敵兵 +4：切菜是主要財源
      unitKill: 2,           // 其他方式（小兵、塔）殺兵 +2
      tower: 150,            // 拆一座塔 +150
      hero: 200,             // 擊敗敵將 +200
      camp: 8                // 清中立守軍每名 +8：比小兵硬，給多一點
    },

    xp: {
      perSec: 1,             // 每秒自然經驗 1：掛機的英雄也會慢慢升級
      unit: 5,               // 600 內有敵兵死亡 +5（15 時 6 分鐘就滿 18 級）
      unitRange: 600,
      camp: 12,              // 清中立守軍每名 +12（同樣要在 600 內）
      tower: 80,             // 拆塔全隊 +80
      heroBase: 100, heroPerLv: 20, // 擊敗敵將 100＋20×對方等級
      needBase: 60, needPerLv: 60,  // 升下一級要 60＋60×目前等級（1→2 要 120，17→18 要 1080）
      maxLv: 18,
      hpPerLv: 80, atkPerLv: 3      // 每升一級 +80 血、+3 攻擊
    },

    wave: {
      every: 25,             // 每 25 秒一波
      inf: 5, arc: 2,        // 每路每波 5 步兵＋2 弓兵（切菜：兵多血少）
      jitter: 30,
      growEvery: 240, growMax: 4 // 每 4 分鐘每波 +1 步兵，最多 +4
    },

    tower: { hp: 6000, r: 26, range: 230, dmg: 34, cd: 1.1, outerAt: 0.34, innerAt: 0.19, off: 72 }, // off＝塔離路中線的距離；range＝射程
    baseAtk: { range: 280, dmg: 20, cd: 1.0 },
    morale: { max: 50, decay: 1.0, heroKill: 25, heroKilled: 15, tower: 15, towerLost: 10, heroCut: 0.4, effect: 0.005 },
    push: 0.5,
    fountain: { r: 300, perSec: 0.10 }, // 主堡 300 內是溫泉：每秒回 10% 血；叫兵也只在這範圍內
    recall: 8,               // 按 B 站著引導 8 秒回主堡；移動、攻擊、放技能、受傷都會中斷
    guardRefill: 15,         // 每 15 秒補 1 名親衛

    units: { // 各兵種：血量、傷害、射程、攻擊間隔、移速
      inf:   { name: '步兵', hp: 45, dmg: 7, range: 28, cd: 1.0, speed: 54, aggro: 200, r: 9 },   // 血少：英雄 1～2 下倒
      arc:   { name: '弓兵', hp: 30, dmg: 6, range: 160, cd: 1.2, speed: 50, aggro: 220, r: 8 },
      guard: { name: '親衛', hp: 120, dmg: 12, range: 30, cd: 0.9, speed: 144, aggro: 160, r: 10 },
      heavy: { name: '重步兵', hp: 220, dmg: 16, range: 30, cd: 1.0, speed: 50, aggro: 200, r: 12 }, // 叫兵用：耐打，拿來推塔
      xbow:  { name: '弩兵', hp: 90, dmg: 15, range: 200, cd: 1.3, speed: 50, aggro: 240, r: 9 },    // 叫兵用：射程比塔短一點，清兵快
      camp:  { name: '守軍', hp: 260, dmg: 14, range: 32, cd: 1.0, speed: 100, aggro: 260, r: 12 }  // 中立守軍：1 級武將帶親衛約 6～12 秒清掉一處
    },
    unitBuildingMult: 1,

    summon: { // 回城叫兵：在溫泉內花錢，從選的那一路出一隊，或編進自己的親衛隊（lane: 'self'）
      heavy: { name: '重步兵隊', n: 6, cost: 150 },
      xbow:  { name: '弩兵隊', n: 6, cost: 150 }
    },

    hero: { r: 16, buildingMult: 0.25, towerMult: 0.5, heroDmgMult: 1.0, respawnBase: 10, respawnPerLv: 2 }, // 復活 10＋2×等級 秒

    // 三名武將。atk：普攻 dmg、radius 半徑、fan 扇形角度、cd 秒。
    // 技能 type：aoe（off 前方距離的圓）、fan（扇形）、buffAtk、buffSpd（攻速）、dash（往前衝並在終點打一圈）、
    // back（原地打一圈後往後跳）、heal、rally（附近我方兵加攻加速）、line（前方長條）。dmg／mult 依技能等級取值。
    heroes: {
      meng: { name: '猛將', desc: '近戰大範圍，血厚', hp: 1880, speed: 126, atk: { dmg: 42, radius: 100, fan: 140, cd: 0.45 },
        sk: {
          q: { name: '旋風斬', type: 'aoe', off: 0, r: 150, dmg: [70, 110, 150, 190], cd: 7 },
          w: { name: '戰吼', type: 'buffAtk', mult: [1.3, 1.4, 1.5, 1.6], dur: 6, cd: 16 },
          e: { name: '突進', type: 'dash', dist: 260, r: 90, dmg: [50, 80, 110, 140], cd: 10 },
          r: { name: '無雙亂舞', type: 'aoe', off: 0, r: 240, dmg: [250, 400, 550], cd: 60 }
        } },
      gong: { name: '弓將', desc: '遠程穿透，血薄', hp: 1250, speed: 131, atk: { dmg: 30, radius: 230, fan: 40, cd: 0.4 },
        sk: {
          q: { name: '連珠箭', type: 'fan', r: 330, fan: 60, dmg: [60, 95, 130, 165], cd: 6 },
          w: { name: '鷹眼', type: 'buffSpd', mult: [1.4, 1.6, 1.8, 2.0], dur: 6, cd: 16 },
          e: { name: '後撤步', type: 'back', dist: 220, r: 100, dmg: [40, 60, 80, 100], cd: 10 },
          r: { name: '箭雨', type: 'aoe', off: 260, r: 220, dmg: [220, 350, 480], cd: 60 }
        } },
      jun: { name: '軍師', desc: '中距離，會補血、帶兵', hp: 1560, speed: 126, atk: { dmg: 36, radius: 180, fan: 100, cd: 0.45 },
        sk: {
          q: { name: '火計', type: 'aoe', off: 180, r: 140, dmg: [80, 120, 160, 200], cd: 8 },
          w: { name: '治療', type: 'heal', pct: [0.15, 0.2, 0.25, 0.3], cd: 14 },
          e: { name: '號令', type: 'rally', r: 450, mult: [1.3, 1.4, 1.5, 1.6], dur: 8, cd: 18 },
          r: { name: '赤壁', type: 'line', len: 520, w: 110, dmg: [260, 400, 540], cd: 60 }
        } }
    },
    skillMax: { q: 4, w: 4, e: 4, r: 3 },
    rNeed: [6, 11, 16],      // R 要英雄 6／11／16 級才能點第 1／2／3 級
    // QWE 每項最高等級＝ceil(英雄等級/2)（2 級才能點到 Q 第 2 級），避免 3 級就把一招點滿

    // 科技：花精鐵，三條線各 3 級、照順序，任何地方（陣亡也行）都能研究，立刻生效。
    // 三條全滿的加成（攻 +74、血 +850、減傷 0.3、攻速 0.25、兵攻 0.2、兵速 0.15、每波 +2、親衛 +0.4）。
    // atk 攻擊、hp 血、armor 減傷、aspd 攻速；tDmg／tHp／tSpd 所有兵（含親衛）傷害／血量／移速、wave 每路每波多出步兵；
    // gDmg／gHp 親衛再加的傷害／血量、refill 每次免費補員多幾名、cap 親衛上限多幾名
    techCost: [300, 550, 1000],
    tech: {
      hero:  { name: '武將', lv: [{ atk: 20, hp: 250 }, { atk: 25, hp: 300, armor: 0.1 }, { atk: 30, hp: 300, armor: 0.15, aspd: 0.25 }] },
      troop: { name: '部隊', lv: [{ tDmg: 0.1, tHp: 0.1 }, { tDmg: 0.1, tHp: 0.1, tSpd: 0.1, wave: 1 }, { tDmg: 0.15, tHp: 0.15, tSpd: 0.05, wave: 1 }] },
      guard: { name: '親衛', lv: [{ gDmg: 0.2, gHp: 0.2, refill: 1 }, { gDmg: 0.2, gHp: 0.2, cap: 6 }, { gDmg: 0.3, gHp: 0.3, refill: 1 }] }
    },

    guards: { count: 10, ring: 55, ring2: 100, followFight: 260, cap: 22 }, // 內圈 10 名會免費補；派給自己的站外圈、不補；全部最多 22（研究親衛到第 2 級變 28）

    // 難度。電腦只透過 action 操作，只看得到自己的視野。mineEvery：打下（或放棄）一個精鐵點後隔幾秒再找下一個
    diff: {
      easy:   { name: '簡單', recall: false, summon: false, retreatAt: 0.15, retarget: 0.75, skillChance: 0.3, hunt: 500, mineEvery: 120 },
      normal: { name: '普通', recall: false, summon: true,  retreatAt: 0.3,  retarget: 0.4,  skillChance: 0.7, hunt: 800, mineEvery: 40 },
      hard:   { name: '困難', recall: true,  summon: true,  retreatAt: 0.35, retarget: 0.25, skillChance: 1.0, hunt: 900, mineEvery: 15 }
    },
    ai: { backAt: 0.9, skillMinHits: 3, goHomeGold: 600, mineHp: 0.6, mineGiveUp: 60, mineFar: 1700, finishAt: 0.4 }, // 回滿 90% 再出門；範圍技能至少打 3 個才放；困難存到 600 金回城叫兵；血 60% 以上才去打精鐵點、60 秒沒佔到就放棄、太遠不去；敵方主堡剩 40% 以下就專心拆主堡
    techOrder: { // 電腦研究順序：猛將、弓將先強化自己，軍師先強化兵
      meng: ['hero', 'guard', 'hero', 'troop', 'hero', 'guard', 'troop', 'guard', 'troop'],
      gong: ['hero', 'hero', 'troop', 'hero', 'guard', 'troop', 'guard', 'troop', 'guard'],
      jun:  ['guard', 'troop', 'guard', 'troop', 'hero', 'troop', 'guard', 'hero', 'hero']
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CFG; else root.CFG = CFG;
})(this);
