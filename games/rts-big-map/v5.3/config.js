
// 每個數旁寫一行理由。改數值只改這裡。
(function (root) {
  var CFG = {
    tps: 20,                 // 每秒 20 tick
    maxTime: 40 * 60,        // 超過 40 分強制結束（主堡 HP 高者勝）：防僵局卡住模擬

    music: { pick: 'music/lotus_pond.mp3', battle: 'music/dragon_dance.mp3', vol: 0.45 },
    map: {
      w: 5400, h: 4400,
      base: [[340, 2200], [5060, 2200]], // 左（玩家 side0）右（敵方 side1）主堡
      baseR: 60,
      lanes: [
        [[340, 2200], [900, 540], [4500, 540], [5060, 2200]],    // 上路
        [[340, 2200], [5060, 2200]],                              // 中路
        [[340, 2200], [900, 3860], [4500, 3860], [5060, 2200]]   // 下路
      ],
      outerX: 1840,          // 外塔就在路上，x＝1840／3560
      // 9 個據點。k 種類：mine 鐵礦、barr 兵營、siege 投石場、stable 馬場、pass 關隘（lane 是管哪一路）、fort 中央要塞
      points: [
        { k: 'mine', x: 1500, y: 1170 }, { k: 'mine', x: 3900, y: 1170 },
        { k: 'barr', x: 1500, y: 3230 }, { k: 'barr', x: 3900, y: 3230 },
        { k: 'siege', x: 2700, y: 1170 }, { k: 'stable', x: 2700, y: 3230 },
        { k: 'pass', x: 2700, y: 540, lane: 0 }, { k: 'pass', x: 2700, y: 3860, lane: 2 },
        { k: 'fort', x: 2700, y: 2200 }
      ]
    },

    // 迷霧：每方只看得到己方這些東西周圍的圓
    vision: { hero: 480, unit: 300, tower: 420, base: 600, point: 350, pass: 600, scout: 750 }, // pass 己方關隘看得遠；scout 斥候的大視野
    lastSeen: 10,            // 電腦記得敵將最後位置 10 秒，超過當不知道

    reserve: { start: 40, perMin: 6, max: 60, towerLost: 8, reliefN: 8, reliefSec: 60 }, // 後備兵：5 分鐘共 70 名；失塔方 +8；0 名時主堡每 60 秒給 8 名
    iron: { basePerMin: 40, allyKill: 50 },

    point: { r: 130, secs: 4, leash: 250, bowSee: 330, ring: 60, hot: 420, regen: 0.05,
      mineIron: 120, barrReserve: 2, barrHeal: 0.015,
      siegeEvery: 20,
      stableSpd: 0.35, passInf: 2, fortDmg: 0.15,
      guards: { mine: 9, barr: 9, siege: 9, stable: 9, pass: 6, fort: 9 },
      capGuards: 0.5,
      regrowFrom: 15, regrowEvery: 8,
      fortMult: 1.2,
      timed: { siege: 1, stable: 1 }, hold: 300, gap: 60, notice: 30,
      lordCut: 0.3 },
    patrol: { n: 4, speed: 55, leash: 260, xMin: 1880, xMax: 3520,           // 野地巡邏隊：走固定路線來回，不進外塔（1840／3560）後方
      routes: [ [[2000, 860], [2420, 1460]], [[3400, 860], [2980, 1460]], [[2000, 3540], [2420, 2940]], [[3400, 3540], [2980, 2940]] ] },


    elephant: {
      pits: [[2700, 1700], [2700, 2700]],   // 上坑、下坑：在中央要塞上下各 500，離投石場、馬場 530，輪流出
      first: 480, every: 300, notice: 60,   // 8:00 第一隻；離場、被打倒、號角消失或換成精鐵後 5 分鐘，換另一個坑；出現前 60 秒通知雙方
      heroCut: 0.3,                         // 武將打牠只算 30%（坑裡、出征都一樣）：要帶兵才快
      leash: 200, see: 320, stomp: 45,      // 只在坑邊 200 內活動；打坑邊 320 內的武將和親衛；一腳踩到目標旁 45 內（80 時一腳踩掉整隊槍衛）
      resetR: 420, resetT: 10,              // 坑邊 420 內沒有人 10 秒，血回滿（不能分幾趟慢慢磨）
      hornT: 30, hornR: 90, take: 4,        // 號角 30 秒沒人拿就消失；武將站在 90 內 4 秒拿到
      hold: 90,                             // 拿到後 90 秒沒選路就自動走中路
      marchHp: 15000,                       // 出征時的血：沒有護衛時，守方武將＋兩隊親衛＋塔要能在 45 秒內打倒
      charge: 15,                           // 每撞一下前都停 15 秒蓄力，給防守方時間趕來
      ram: 0.12, rams: 3,                   // 每撞扣塔最大血量 12%，最多 3 下＝36%，滿血的塔剩 64%
      menR: 250, menN: 4, menCut: 0.5,      // 250 內有 4 名己方士兵，象王受到的傷害減半
      iron: 200,                            // 擋下象王的一方 +200 精鐵；對方已經沒有路上的塔時，拿到號角改給 200
      ai: { lead: 30, men: 10, val: 190, horn: 190, escort: 135, stop: 165 }   // 電腦：提早 30 秒過去、至少帶 10 名親衛（一隊多）；後四個是價值表底分，比據點（50～110）高、和推快倒的塔（約 170）差不多，讓雙方會來搶
    },

    base: { drainFrom: 30, drain: 11, drainPt: 0.25, hp: 28000, siegeMin: 0.5, siegeFullMin: 16 }, // 受傷倍率 max(0.5, 分鐘/16)

    xp: {
      perSec: 1,             // 每秒自然經驗 1：掛機的英雄也會慢慢升級
      unit: 5,               // 600 內有敵兵死亡 +5（15 時 6 分鐘就滿 18 級）
      unitRange: 600,
      camp: 12,              // 清中立守軍、巡邏兵每名 +12
      tower: 80,             // 拆塔全隊 +80
      heroBase: 100, heroPerLv: 20, // 擊敗敵將 100＋20×對方等級
      needBase: 60, needPerLv: 60,  // 升下一級要 60＋60×目前等級（1→2 要 120，17→18 要 1080）
      maxLv: 18,
      hpPerLv: 40, atkPerLv: 1.5, troopPerLv: 0.04, troopGap: 2
    },

    wave: {
      every: 25,             // 每 25 秒一波
      inf: 5, arc: 2,        // 每路每波 5 步兵＋2 弓兵（切菜：兵多血少）
      jitter: 30,
      growEvery: 240, growMax: 4 // 每 4 分鐘每波 +1 步兵，最多 +4
    },

    tower: { hp: 5000, r: 26, range: 320, dmg: 60, ramp: 0.5, troop: 0.3, cd: 1.0, innerAt: 0.19, off: 72, baseX: 500, baseDy: 160, heroAggro: 2 },
    baseAtk: { range: 280, dmg: 20, cd: 1.0 },
    morale: { max: 50, decay: 1.0, heroKill: 25, heroKilled: 15, tower: 15, towerLost: 10, heroCut: 0.4, effect: 0.005 },
    push: 0.5,
    fountain: { r: 300, perSec: 0.10 },
    recall: { sec: 8, cd: 90, r: 260 }, // 引導 8 秒、成功後冷卻 90 秒、只帶走 260 內的親衛
    potion: { iron: 60, heal: 0.4 },    // 藥：60 精鐵回 40% 最大血，不能回親衛

    units: {
      inf:   { name: '步兵', hp: 130, dmg: 20, range: 28, cd: 1.0, speed: 54, aggro: 200, r: 9 },   // 血少：英雄 1～2 下倒
      arc:   { name: '弓兵', hp: 70, dmg: 14, range: 160, cd: 1.2, speed: 50, aggro: 220, r: 8 },
      // 加派的混編隊
      heavy: { name: '重步兵', hp: 330, dmg: 26, range: 30, cd: 1.0, speed: 54, aggro: 200, r: 12 },
      bolt:  { name: '弩兵', hp: 140, dmg: 24, range: 200, cd: 1.3, speed: 54, aggro: 240, r: 9 },
      siege: { name: '投石車', hp: 840, dmg: 12, range: 380, cd: 3.0, speed: 46, aggro: 420, r: 18, bMult: 14 },   // 射程比塔（320）長；專打塔和建築
      // 四種親衛（bMult＝對塔和建築的倍率）
      shield: { name: '盾衛', hp: 300, dmg: 8, range: 30, cd: 1.0, speed: 144, aggro: 160, r: 11, bMult: 0.6 },
      spear:  { name: '槍衛', hp: 170, dmg: 15, range: 48, cd: 1.0, speed: 148, aggro: 190, r: 10, bMult: 0.6 },
      xbow:   { name: '弩衛', hp: 110, dmg: 13, range: 190, cd: 1.2, speed: 144, aggro: 230, r: 9, bMult: 0.5 },
      sapper: { name: '工兵', hp: 160, dmg: 3, range: 30, cd: 1.0, speed: 144, aggro: 160, r: 10, bMult: 10 },
      camp:   { name: '守軍', hp: 1750, dmg: 28, range: 34, cd: 1.0, speed: 100, aggro: 300, r: 12 },
      campbow: { name: '守軍弓手', hp: 900, dmg: 9, range: 230, cd: 1.0, speed: 100, aggro: 320, r: 11 },   // 每 3 名守軍有 1 名弓手，優先射武將
      camplord: { name: '守將', hp: 3000, dmg: 40, range: 40, cd: 1.2, speed: 100, aggro: 300, r: 16 },
      patrol: { name: '巡邏兵', hp: 260, dmg: 18, range: 34, cd: 1.0, speed: 135, aggro: 300, r: 12 },
      ele:    { name: '象王', hp: 9800, dmg: 24, range: 34, cd: 1.6, speed: 54, aggro: 420, r: 34 },
      // 援將：血和攻擊在叫出時照同等級己方武將 ×0.6
      aguard: { name: '守將', hp: 1, dmg: 1, range: 60, cd: 0.5, speed: 126, aggro: 350, r: 16 },
      avan:   { name: '先鋒', hp: 1, dmg: 1, range: 60, cd: 0.5, speed: 60, aggro: 260, r: 16 },
      ascout: { name: '斥候', hp: 1, dmg: 1, range: 60, cd: 0.5, speed: 170, aggro: 120, r: 16 }
    },

    // 親衛隊：3 隊、每隊 8 名。招：skill cd 冷卻秒數
    squad: { max: 3, size: 8, rings: [58, 92, 126], followFight: 260, garrison: 4, garLeash: 220, swapPerMan: 1,   // swapPerMan：換兵種時，新兵每名扣幾名後備兵
      skill: {
        shield: { name: '舉盾', cd: 24, dur: 8, r: 170, cut: 0.5 },                 // 8 秒內，170 內的武將和兵的塔箭改由盾衛承受，盾衛只吃一半
        spear:  { name: '衝陣', cd: 14, dist: 220, ticks: 8, dmg: 40, push: 100 },  // 往前衝 220，把人撞開 100
        xbow:   { name: '齊射', cd: 12, range: 420, r: 120, dmg: 35 },              // 8 名齊射；人少照比例變弱
        sapper: { name: '拆牆', cd: 20, dur: 6, r: 380, mult: 2 }                   // 6 秒內去拆 380 內的塔或建築，傷害 2 倍
      } },
    reinforce: { cost: 8, heavy: 4, bolt: 4, march: 2.5 },   // 加派：扣 8 名後備兵，重步 4＋弩兵 4
    ally: { iron: 200, reserve: 8, delay: 5, cd: 120, mult: 0.6, dur: { guard: 60, van: 30, scout: 45 }, names: { guard: '守將', van: '先鋒', scout: '斥候' } },
    alert: { diff: 8, r: 420 },                       // 看得到的敵兵比我方多 8 名就發警報

    hero: { troopCap: 1 / 6, r: 16, buildingMult: 0.25, towerMult: 0.5, heroDmgMult: 1.0, dmg: 0.8, alone: 0.3, aloneR: 300, respawnBase: 10, respawnPerLv: 2 },


    // 技能 type：aoe（off 前方距離的圓）、fan（扇形）、buffAtk、buffSpd（攻速）、dash（往前衝並在終點打一圈）、
    // back（原地打一圈後往後跳）、heal、rally（附近我方兵加攻加速）、line（前方長條）。dmg／mult 依技能等級取值。
    heroes: {
      meng: { name: '猛將', desc: '近戰大範圍，血厚', hp: 1880, speed: 126, atk: { dmg: 42, radius: 100, fan: 140, cd: 0.45 },
        sk: {
          q: { name: '旋風斬', type: 'aoe', off: 0, r: 150, dmg: [70, 110, 150, 190], cd: 7 },
          w: { name: '戰吼', type: 'buffAtk', mult: [1.3, 1.4, 1.5, 1.6], dur: 6, cd: 16 },
          e: { name: '突進', type: 'dash', dist: 260, r: 90, dmg: [50, 80, 110, 140], cd: 10 },
          r: { name: '震地', type: 'aoe', off: 0, r: 240, dmg: [250, 400, 550], cd: 60 }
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

    // atk 攻擊、hp 血、armor 減傷、aspd 攻速；tDmg／tHp／tSpd 所有兵（含親衛）傷害／血量／移速、wave 每路每波多出步兵；
    // gDmg／gHp 親衛再加的傷害／血量、fresh 新補的親衛血再多幾成、skcd 親衛招式冷卻縮短幾成
    techCost: [300, 550, 1000],
    tech: {
      hero:  { name: '武將', lv: [{ atk: 10, hp: 125 }, { atk: 12.5, hp: 150, armor: 0.1 }, { atk: 15, hp: 150, armor: 0.15, aspd: 0.25 }] },
      troop: { name: '部隊', lv: [{ tDmg: 0.1, tHp: 0.1 }, { tDmg: 0.1, tHp: 0.1, tSpd: 0.1, wave: 1 }, { tDmg: 0.15, tHp: 0.15, tSpd: 0.05, wave: 1 }] },
      guard: { name: '親衛', lv: [{ gDmg: 0.2, gHp: 0.2, fresh: 0.15 }, { gDmg: 0.2, gHp: 0.2, skcd: 0.2 }, { gDmg: 0.3, gHp: 0.3, fresh: 0.15 }] }
    },

    // 電腦：難度差別只有這張分數表（每一種做法的價值要乘幾倍），沒有加收入、不偷看。
    // point 佔據點、home 回家補兵補血、defend 回防、push 推塔、hunt 打敵將、reinf 加派、ally 援將、tech 科技、potion 藥、skill 放招機率、garr 留守、chainTo 普攻連幾段後出收尾刀、heavyChance 到段數時真的出的機率、think 幾秒想一次
    diff: {
      easy:   { name: '簡單', point: 0.45, home: 0.6, defend: 0.4, push: 0.8, hunt: 0.5, reinf: 0.35, ally: 0, tech: 0.5, potion: 0, garr: 0, skill: 0.25, chainTo: 1, heavyChance: 0.3, think: 2.0 },
      normal: { name: '普通', point: 1, home: 1, defend: 1, push: 1, hunt: 1, reinf: 1, ally: 1, tech: 1, potion: 1, garr: 1, skill: 0.7, chainTo: 3, heavyChance: 0.6, think: 1.0 },
      hard:   { name: '困難', point: 1.15, home: 1.1, defend: 1.2, push: 1, hunt: 1.1, reinf: 1.1, ally: 1.1, tech: 1.1, potion: 1.1, garr: 1, skill: 1, chainTo: 6, heavyChance: 1, think: 0.5 },
      // 以下只給模擬測試用，畫面上選不到
      noNeutral:  { name: '不打中立', test: 1, point: 0, home: 1, defend: 1, push: 1, hunt: 1, reinf: 1, ally: 1, tech: 1, potion: 1, garr: 0, skill: 0.7, chainTo: 3, heavyChance: 0.6, think: 1.0 },
      onlyLane:   { name: '只推一路', test: 1, lane: 1, point: 0, home: 1, defend: 0, push: 1, hunt: 0, reinf: 1, ally: 1, tech: 1, potion: 1, garr: 0, skill: 0.7, chainTo: 3, heavyChance: 0.6, think: 1.0 },
      onlyDefend: { name: '只守家', test: 1, point: 0, home: 1, defend: 1, push: 0, hunt: 0, reinf: 1, ally: 1, tech: 1, potion: 1, garr: 0, skill: 0.7, chainTo: 3, heavyChance: 0.6, think: 1.0 },
      onlyPoints: { name: '只佔據點', test: 1, point: 1, home: 1, defend: 0, push: 0, hunt: 0, reinf: 0, ally: 0, tech: 1, potion: 1, garr: 1, skill: 0.7, chainTo: 3, heavyChance: 0.6, think: 1.0 }
    },
    // 價值表的底分（全部難度共用）
    ai: { pushT: 3, pushMax: 40, vanPush: 15, mineMen: 14, vanV: 62, vanSup: 1, thrR: 1300, thrV: 90, thrGap: 2, thrMin: 4, thrHero: 8, thrTower: 8, thrDps: 5, skillMinHits: 3, pressR: 650, pressV: 95, reinfHot: 60, siegeV: 8, garrMen: 10, lordMen: 3, lateSkip: 0, gapEarly: 15, splitMin: 20, splitV: 30, worth: { mine: 100, barr: 90, siege: 110, stable: 75, pass: 50, fort: 85 }, worthUp: { mine: 1, barr: 1, siege: 160, stable: 140 }, squads: { meng: ['shield', 'xbow', 'sapper'], gong: ['spear', 'shield', 'sapper'], jun: ['shield', 'spear', 'xbow'] } },
    techOrder: {
      meng: ['troop', 'guard', 'guard', 'troop', 'hero', 'troop', 'guard', 'hero', 'hero'],
      gong: ['troop', 'guard', 'guard', 'troop', 'hero', 'troop', 'guard', 'hero', 'hero'],
      jun:  ['troop', 'guard', 'guard', 'troop', 'hero', 'troop', 'guard', 'hero', 'hero']
    }
  };

  CFG.units.inf.hp = 150;
  CFG.units.inf.dmg = 24;
  CFG.units.arc.hp = 80;
  CFG.units.arc.dmg = 17;
  CFG.tower.hp = 9500;
  CFG.base.hp = 5000;
  CFG.heroes.jun.sk.e.mult = [1.24,1.32,1.4,1.48];
  CFG.heroes.jun.sk.w.pct = [0.12,0.16,0.2,0.24];
  CFG.heroes.jun.sk.w.cd = 20;
  CFG.heroes.jun.sk.e.cd = 30;
  CFG.heroes.meng.sk.q.cd = 5.5;
  CFG.heroes.meng.sk.e.cd = 7;
  CFG.ai.squads.meng = ["spear","shield","xbow"];
  CFG.units.shield.hp = 360; CFG.units.spear.hp = 204; CFG.units.xbow.hp = 132; CFG.units.sapper.hp = 192;
  CFG.heroes.jun.atk.radius = 130;
  CFG.heroes.jun.atk.fan = 80;

  CFG.base.siegeFullMin = 8;
  CFG.units.siege.bMult = 28;
  CFG.heroes.jun.atk.dmg = 36;
  CFG.heroes.gong.atk.dmg = 30;
  CFG.heroes.meng.atk.dmg = 43.5;
  CFG.heroes.jun.sk.q.dmg = [76,114,152,190];
  CFG.heroes.jun.sk.r.dmg = [250,380,515];
  CFG.heroes.jun.sk.q.cd = 9;

  CFG.techCost = [300, 350, 500];
  for (const i of [0, 1]) { CFG.tech.troop.lv[i].tDmg = 0.2; CFG.tech.troop.lv[i].tHp = 0.2; }
  Object.assign(CFG.ai, { thrV: 120, thrMin: 4, vanV: 75, vanPush: 20, pushT: 5, pushMax: 70 });   // 回防、請先鋒、推塔的分數

  // lightStun 後仰、breakT 停手多久連段斷掉、kbTicks 幾步推完
  // heroKb 敵將吃幾成擊退、heroSlow 敵將吃幾成減速
  CFG.combo = { lightStun: 0.25, breakT: 0.8, kbTicks: 4, heroKb: 0.5, heroSlow: 0.5, chain: [[1,4],[6,5],[11,6]], heavyCd: 0.7, enhMult: 1.3, heavyNear: 3, heavyFar: 0.4 };

  CFG.formColor = ['#ffffff', '#7fd0ff', '#8dff8d', '#ffd860', '#ff9a2e', '#ff4fd8', '#ffc0f4'];   // 收尾刀第 0～5 式、強化式的顏色
  // swings＝普攻六段：gap 這一段到下一下的秒數（再除以攻速）、style 姿勢、color 段色、snd 揮擊音高
  // heavy＝收尾刀六式：連幾段就出第幾式；mult＝普攻傷害的倍數、kb 推開、launch 挑飛秒數、stun 暈秒數、hits 分幾下
  CFG.heroes.meng.swings = [
    { name: '起手斬', gap: 0.38, style: '右斜劈', color: '#ff5a4a', snd: 520 },
    { name: '返身斬', gap: 0.38, style: '左斜劈', color: '#ffa23a', snd: 600 },
    { name: '千軍掃', gap: 0.55, style: '橫掃', color: '#ffe14a', snd: 430 },
    { name: '劈山', gap: 0.4, style: '下劈', color: '#6cff7a', snd: 360 },
    { name: '迴龍斬', gap: 0.42, style: '回身斬', color: '#4ac8ff', snd: 680 },
    { name: '破陣刺', gap: 0.6, style: '突刺', color: '#c07aff', snd: 780 }
  ];
  CFG.heroes.meng.heavy = [
    { name: '橫掃', tag: '擊退', shape: 'fan', r: 120, fan: 160, mult: 1.6, kb: 70 },   // 來源 1.6
    { name: '上挑', tag: '挑飛', shape: 'fan', r: 110, fan: 90, mult: 1.8, launch: 0.9 },
    { name: '突刺', tag: '衝刺', shape: 'dash', dist: 108, w: 70, mult: 2, kb: 18 },   // 來源 2、dist 180、kb 30
    { name: '震地', tag: '震地', shape: 'circle', off: 0, r: 150, mult: 2.2, stun: 0.8 },   // 來源 2.2
    { name: '亂打', tag: '連打收尾', shape: 'fan', r: 120, fan: 120, mult: 0.7, hits: 4, kb: 50 },
    { name: '大迴旋', tag: '範圍', shape: 'circle', off: 0, r: 190, mult: 3, kb: 54 }   // 來源 3、kb 90
  ];
  CFG.heroes.gong.swings = [
    { name: '點射', gap: 0.32, style: '點射', color: '#ff5a4a', snd: 820 },
    { name: '雙矢', gap: 0.32, style: '雙矢', color: '#ffa23a', snd: 900 },
    { name: '散射', gap: 0.5, style: '散射', color: '#ffe14a', snd: 700 },
    { name: '拉滿', gap: 0.36, style: '拉滿', color: '#6cff7a', snd: 600 },
    { name: '回身射', gap: 0.38, style: '回身射', color: '#4ac8ff', snd: 980 },
    { name: '穿雲', gap: 0.55, style: '貫射', color: '#c07aff', snd: 1100 }
  ];
  CFG.heroes.gong.heavy = [
    { name: '踢擊', tag: '擊退', shape: 'fan', r: 90, fan: 120, mult: 1.5, kb: 90 },
    { name: '破甲箭', tag: '挑飛', shape: 'line', len: 320, w: 40, mult: 1.8, launch: 0.8 },
    { name: '扇射', tag: '範圍', shape: 'fan', r: 300, fan: 70, mult: 1.9 },   // 來源 1.9
    { name: '連矢', tag: '連打收尾', shape: 'line', len: 340, w: 50, mult: 0.85, hits: 3, kb: 40 },
    { name: '翻身射', tag: '衝刺', shape: 'dash', dist: 90, w: 60, len: 200, mult: 2.4 },   // 來源 2.4、dist 150
    { name: '箭雨', tag: '震地', shape: 'circle', off: 220, r: 170, mult: 3, stun: 0.8 }
  ];
  CFG.heroes.jun.swings = [
    { name: '羽扇左', gap: 0.4, style: '左揮扇', color: '#ff5a4a', snd: 480 },
    { name: '羽扇右', gap: 0.4, style: '右揮扇', color: '#ffa23a', snd: 540 },
    { name: '橫江', gap: 0.58, style: '橫揮', color: '#ffe14a', snd: 400 },
    { name: '點符', gap: 0.38, style: '點符', color: '#6cff7a', snd: 720 },
    { name: '旋扇', gap: 0.42, style: '旋身', color: '#4ac8ff', snd: 640 },
    { name: '氣勁', gap: 0.6, style: '氣勁', color: '#c07aff', snd: 340 }
  ];
  CFG.heroes.jun.heavy = [
    { name: '火扇', tag: '範圍', shape: 'fan', r: 200, fan: 100, mult: 1.5 },   // 來源 1.5
    { name: '風刃', tag: '擊退', shape: 'line', len: 260, w: 80, mult: 1.8, kb: 100 },   // 來源 1.8
    { name: '落雷', tag: '震地', shape: 'circle', off: 150, r: 120, mult: 2.1, stun: 0.9 },   // 來源 2.1
    { name: '旋風', tag: '挑飛', shape: 'circle', off: 120, r: 110, mult: 2.3, launch: 1 },   // 來源 2.3
    { name: '奔襲', tag: '衝刺', shape: 'dash', dist: 102, w: 70, mult: 2.4, kb: 24 },   // 來源 2.4、dist 170、kb 40
    { name: '火龍', tag: '連打收尾', shape: 'line', len: 420, w: 90, mult: 0.85, hits: 4, kb: 70 }   // 來源 0.85
  ];
  var K = CFG.heroes.meng.sk;
  Object.assign(K.q, { kb: 70, txt: '周圍的兵往外推開' });
  Object.assign(K.w, { stun: 0.6, stunR: 150, txt: '旁邊敵兵暈 0.6 秒，攻擊提高 6 秒' });
  Object.assign(K.e, { launch: 0.9, pathW: 70, txt: '往前衝，路上和終點的兵挑飛' });
  Object.assign(K.r, { launch: 0.9, txt: '大範圍的兵全部震上天再落地' });
  K = CFG.heroes.gong.sk;
  Object.assign(K.q, { hits: 3, gap: 0.15, kb: 40, txt: '連射 3 箭穿透整排，最後一箭推開' });
  Object.assign(K.w, { txt: '攻速提高 6 秒，箭變粗變金色' });
  Object.assign(K.e, { zoneR: 100, zoneT: 3, slow: 0.4, txt: '往後跳，原地留 3 秒減速圈（慢 40%）' });
  Object.assign(K.r, { waves: 4, gap: 0.4, slow: 0.4, slowT: 1, txt: '箭雨落 4 波，被打中慢 40% 1 秒' });
  K = CFG.heroes.jun.sk;
  Object.assign(K.q, { burnT: 3, burnN: 6, first: 0.5, txt: '落地先燒一半，再燒地 3 秒' });
  Object.assign(K.w, { pushR: 150, kb: 50, txt: '自己和親衛回血，把旁邊敵兵推開' });
  Object.assign(K.e, { txt: '附近我方兵發光，攻擊和速度提高 8 秒' });
  Object.assign(K.r, { wallT: 0.6, kb: 80, txt: '火牆往前推，把整排兵推走' });
  if (typeof module !== 'undefined' && module.exports) module.exports = CFG; else root.CFG = CFG;
})(this);
