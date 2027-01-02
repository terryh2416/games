
// 每個數旁寫一行理由。改數值只改這裡。
(function (root) {
  var CFG = {
    tps: 20,                 // 每秒 20 tick
    maxTime: 40 * 60,        // 超過 40 分強制結束（主堡 HP 高者勝）：防僵局卡住模擬

    map: {
      w: 3120, h: 1560,
      base: [[195, 780], [2925, 780]], // 左（玩家 side0）右（敵方 side1）主堡
      baseR: 60,
      lanes: [
        [[195, 780], [520, 234], [2600, 234], [2925, 780]],   // 上路
        [[195, 780], [2925, 780]],                             // 中路
        [[195, 780], [520, 1326], [2600, 1326], [2925, 780]]   // 下路
      ],
      points: [[1560, 234], [1560, 780], [1560, 1326]] // 每路中段 1 個據點
    },

    base: { hp: 8000, siegeMin: 0.5, siegeFullMin: 12 },

    point: {
      r: 130, rate: 25,      // 佔領圈半徑 130、每秒進度 25（4 秒佔中立點）
      extraInf: 2,
      gold: 2                // 每個據點每秒 +2 金
    },

    gold: {
      start: 300,            // 開局 300：夠買一件 300 元小裝
      perSec: 8,
      heroCut: 6,

      unitKill: 2,           // 其他方式（小兵、塔）殺兵 +2
      tower: 150,            // 拆一座塔 +150
      hero: 200              // 擊敗敵將 +200
    },

    xp: {
      perSec: 3,
      unit: 7,
      unitRange: 600,
      tower: 80,             // 拆塔全隊 +80
      heroBase: 100, heroPerLv: 20, // 擊敗敵將 100＋20×對方等級
      needBase: 30, needPerLv: 34,
      maxLv: 18,
      hpPerLv: 80, atkPerLv: 3      // 每升一級 +80 血、+3 攻擊
    },

    wave: {
      every: 25,             // 每 25 秒一波
      inf: 12, arc: 5, cap: 1,
      jitter: 30,
      growEvery: 240, growMax: 4 // 每 4 分鐘每波 +1 步兵，最多 +4
    },

    tower: { hp: 8800, r: 26, range: 230, dmg: 45, cd: 1.1, outerAt: 0.34, innerAt: 0.19, off: 48, baseAt: [150, 87], baseHp: 0.5 },


    //   aggroWin：塔下敵英雄在 aggroWin 秒內打過我方英雄 → 塔改打它（暫定 2 秒）
    towerFocus: { step: 0.25, max: 2.5, reset: 3, aggroWin: 2 },
    towerHeroMult: 3.1,

    aiTower: { lowHp: 0.85, out: 60 },
    baseAtk: { range: 280, dmg: 20, cd: 1.0 },
    morale: { max: 50, decay: 1.0, heroKill: 25, heroKilled: 15, tower: 15, towerLost: 10, heroCut: 0.4, effect: 0.005 },
    push: 0.5,
    fountain: { r: 300, perSec: 0.10 },
    recall: 8,               // 按 B 站著引導 8 秒回主堡；移動、攻擊、放技能、受傷都會中斷
    guardRefill: 15,         // 每 15 秒補 1 名親衛

    units: {


      inf:   { name: '步兵', hp: 90, dmg: 5, range: 28, cd: 1.0, speed: 60, aggro: 200, r: 9, goldMult: 0.5, mat: '盔甲' },
      arc:   { name: '弓兵', hp: 70, dmg: 4, range: 160, cd: 1.2, speed: 55, aggro: 220, r: 8, goldMult: 0.5, mat: '肉' },

      cap:   { name: '小隊長', hp: 600, dmg: 12, range: 30, cd: 1.0, speed: 58, aggro: 200, r: 12, goldMult: 3, superArmor: true, mat: '盔甲' },
      guard: { name: '親衛', hp: 120, dmg: 12, range: 30, cd: 0.9, speed: 160, aggro: 160, r: 10, mat: '盔甲' },
      heavy: { name: '重步兵', hp: 220, dmg: 16, range: 30, cd: 1.0, speed: 55, aggro: 200, r: 12, mat: '盔甲' }, // 叫兵用：耐打，拿來推塔
      xbow:  { name: '弩兵', hp: 90, dmg: 10, range: 200, cd: 1.3, speed: 55, aggro: 240, r: 9, mat: '肉' }     // 叫兵用：射程比塔短一點，清兵快
    },
    unitBuildingMult: 1,

    summon: {
      heavy: { name: '重步兵隊', n: 6, cost: 150 },
      xbow:  { name: '弩兵隊', n: 4, cost: 150 }
    },

    hero: { r: 16, buildingMult: 0.25, towerMult: 0.5, heroDmgMult: 1.0, respawnBase: 10, respawnPerLv: 2 }, // 復活 10＋2×等級 秒


    // 三名武將：hp、speed、atk＝輕擊（dmg 每下傷害、radius 半徑、fan 角度、cd 兩下輕擊間隔秒）
    // heavy：重擊表，第 0～5 式（輕擊 n 段後按重擊＝第 n 式）。shape：fan 扇形／circle 圓（off＝前方距離）／line 直線／dash 往前衝 dist 再打 line。
    //   mult＝每下傷害 ×輕擊傷害；hits＝連打幾下；kb＝擊退距離；launch＝挑飛秒數；stun＝暈秒數；tag＝效果標籤（同一武將 6 式不重複）
    // keep：保留技能（Q），數值隨等級：base＋per×(等級−1)
    // musou：無雙（R）r 半徑、mult 每波傷害 ×輕擊傷害、kb 擊退
    heroes: {
      meng: { name: '猛將', desc: '近戰大範圍，血厚', hp: 2600, speed: 140, atk: { dmg: 42, radius: 100, fan: 140, cd: 0.45 },

        swings: [
          { name: '起手斬', wind: 0.10, gap: 0.38, style: '右斜劈', shape: 'fan', r: 100, fan: 140, color: '#ff5a4a', snd: 520 },
          { name: '返身斬', wind: 0.10, gap: 0.38, style: '左斜劈', shape: 'fan', r: 100, fan: 140, color: '#ffa23a', snd: 600 },
          { name: '千軍掃', wind: 0.15, gap: 0.55, style: '橫掃', shape: 'fan', r: 100, fan: 200,   color: '#ffe14a', snd: 430 },
          { name: '劈山',   wind: 0.10, gap: 0.40, style: '下劈', shape: 'fan', r: 125, fan: 70,   color: '#6cff7a', snd: 360 },
          { name: '迴龍斬', wind: 0.10, gap: 0.42, style: '回身斬', shape: 'circle', r: 80, color: '#4ac8ff', snd: 680 },
          { name: '破陣刺', wind: 0.15, gap: 0.60, style: '突刺', shape: 'line', len: 170, w: 50,   color: '#c07aff', snd: 780 }
        ],
        heavy: [
          { art: 0, name: '橫掃', wind: 0.15, acd: 0.55, tag: '擊退', shape: 'fan', r: 120, fan: 160, mult: 1.6, kb: 220 },
          { art: 2, name: '突刺', wind: 0.15, acd: 0.45, tag: '衝刺', shape: 'dash', dist: 180, w: 70, mult: 2.0, kb: 30 },
          { art: 4, name: '亂打', wind: 0.15, acd: 0.85, every: 0.15, tag: '連打收尾', shape: 'fan', r: 120, fan: 120, mult: 0.7, hits: 4, kb: 50 },
          { art: 3, name: '震地', wind: 0.25, acd: 0.80, tag: '震地', shape: 'circle', off: 0, r: 150, mult: 2.2, stun: 1.8 },
          { art: 1, name: '上挑', wind: 0.20, acd: 0.65, tag: '挑飛', shape: 'fan', r: 110, fan: 90, mult: 1.8, launch: 1.4 },
          { art: 5, name: '大迴旋', wind: 0.30, acd: 0.95, tag: '範圍', shape: 'circle', off: 0, r: 240, mult: 3.0, kb: 200, hold: 0.5, holdEnh: 0.8 }
        ],

        derive: [
          { art: 1, name: '虎躍', wind: 0.15, acd: 0.35,   tag: '衝刺',     shape: 'dash', dist: 180, w: 70, mult: 1.2, kb: 21 },
          { art: 3, name: '連環斬', wind: 0.15, acd: 0.65, every: 0.15, tag: '連打收尾', shape: 'fan', r: 120, fan: 120, mult: 0.42, hits: 4, kb: 35 },
          { art: 2, name: '踏雷', wind: 0.15, acd: 0.35,   tag: '震地',     shape: 'circle', off: 0, r: 150, mult: 1.32, stun: 1.08 },
          { art: 0, name: '挑燕', wind: 0.15, acd: 0.35,   tag: '挑飛',     shape: 'fan', r: 110, fan: 90, mult: 1.08, launch: 0.84 },
          { art: 4, name: '旋風斬', wind: 0.15, acd: 0.35, tag: '範圍',     shape: 'circle', off: 0, r: 240, mult: 1.8, kb: 140, hold: 0.5 },
          { art: 5, name: '斷流', wind: 0.15, acd: 0.35, every: 0.15,   tag: '雙斬',     shape: 'fan', r: 120, fan: 160, mult: 0.48, hits: 2 }
        ],
        keep: { name: '突進', wind: 0.15, type: 'dash', dist: 260, r: 90, dmg: 50, per: 8, cd: 10 },
        musou: { name: '無雙亂舞', r: 240, mult: 2.2, kb: 80 } },
      gong: { name: '弓將', desc: '遠程穿透，血薄', aiKite: 1, hp: 1150, speed: 145, atk: { dmg: 32, radius: 230, fan: 40, cd: 0.4 },
        swings: [
          { name: '點射',   wind: 0.10, gap: 0.32, style: '點射', shape: 'fan', r: 260, fan: 25,   color: '#ff5a4a', snd: 820 },
          { name: '雙矢',   wind: 0.10, gap: 0.32, style: '雙矢', shape: 'fan', r: 230, fan: 40,   color: '#ffa23a', snd: 900 },
          { name: '散射',   wind: 0.15, gap: 0.50, style: '散射', shape: 'fan', r: 230, fan: 200,   color: '#ffe14a', snd: 700 },
          { name: '拉滿',   wind: 0.10, gap: 0.36, style: '拉滿', shape: 'fan', r: 230, fan: 40,   color: '#6cff7a', snd: 600 },
          { name: '回身射', wind: 0.10, gap: 0.38, style: '回身射', shape: 'circle', r: 150, color: '#4ac8ff', snd: 980 },
          { name: '穿雲',   wind: 0.15, gap: 0.55, style: '貫射', shape: 'line', len: 300, w: 40,   color: '#c07aff', snd: 1100 }
        ],
        heavy: [
          { art: 0, name: '踢擊', wind: 0.15, acd: 0.55, tag: '擊退', shape: 'fan', r: 90, fan: 120, mult: 1.5, kb: 220 },
          { art: 2, name: '扇射', wind: 0.20, acd: 0.60, tag: '範圍', shape: 'fan', r: 390, fan: 100, mult: 1.9 },
          { art: 3, name: '連矢', wind: 0.15, acd: 0.85, every: 0.15, tag: '連打收尾', shape: 'line', len: 340, w: 50, mult: 0.85, hits: 3, kb: 40 },
          { art: 4, name: '翻身射', wind: 0.15, acd: 0.45, tag: '衝刺', shape: 'dash', dist: 150, w: 60, len: 200, mult: 2.4 },
          { art: 1, name: '破甲箭', wind: 0.20, acd: 0.65, tag: '挑飛', shape: 'line', len: 320, w: 40, mult: 1.8, launch: 0.7 },
          { art: 5, name: '箭雨', wind: 0.30, acd: 0.95, tag: '震地', shape: 'circle', off: 220, r: 170, mult: 3.0, stun: 0.9 }
        ],
        derive: [
          { art: 1, name: '流星矢', wind: 0.15, acd: 0.35, tag: '範圍',     shape: 'fan', r: 390, fan: 100, mult: 1.14 },
          { art: 2, name: '追風矢', wind: 0.15, acd: 0.50, every: 0.15, tag: '連打收尾', shape: 'line', len: 340, w: 50, mult: 0.51, hits: 3, kb: 28 },
          { art: 3, name: '燕返', wind: 0.15, acd: 0.35,   tag: '衝刺',     shape: 'dash', dist: 150, w: 60, len: 200, mult: 1.44 },
          { art: 0, name: '穿楊', wind: 0.15, acd: 0.35,   tag: '挑飛',     shape: 'line', len: 320, w: 40, mult: 1.08, launch: 0.4 },
          { art: 4, name: '落星', wind: 0.15, acd: 0.35,   tag: '震地',     shape: 'circle', off: 220, r: 170, mult: 1.8, stun: 0.5 },
          { art: 5, name: '蹬踏', wind: 0.15, acd: 0.35,   tag: '擊退',     shape: 'fan', r: 90, fan: 120, mult: 0.9, kb: 154 }
        ],
        keep: { name: '後撤步', wind: 0.15, type: 'back', dist: 220, r: 100, dmg: 40, per: 6, cd: 10 },
        musou: { name: '萬箭', r: 260, mult: 2.0, kb: 70 } },
      jun: { name: '軍師', desc: '中距離，會帶兵', hp: 1800, speed: 140, atk: { dmg: 45, radius: 180, fan: 100, cd: 0.45 },
        swings: [
          { name: '羽扇左', wind: 0.10, gap: 0.40, style: '左揮扇', shape: 'fan', r: 180, fan: 100, color: '#ff5a4a', snd: 480 },
          { name: '羽扇右', wind: 0.10, gap: 0.40, style: '右揮扇', shape: 'fan', r: 180, fan: 100, color: '#ffa23a', snd: 540 },
          { name: '橫江',   wind: 0.15, gap: 0.58, style: '橫揮', shape: 'fan', r: 180, fan: 200,   color: '#ffe14a', snd: 400 },
          { name: '點符',   wind: 0.10, gap: 0.38, style: '點符', shape: 'fan', r: 220, fan: 50,   color: '#6cff7a', snd: 720 },
          { name: '旋扇',   wind: 0.10, gap: 0.42, style: '旋身', shape: 'circle', r: 120,   color: '#4ac8ff', snd: 640 },
          { name: '氣勁',   wind: 0.15, gap: 0.60, style: '氣勁', shape: 'line', len: 260, w: 60,   color: '#c07aff', snd: 340 }
        ],
        heavy: [
          { art: 0, name: '火扇', wind: 0.20, acd: 0.60, tag: '範圍', shape: 'fan', r: 260, fan: 140, mult: 1.5 },
          { art: 1, name: '風刃', wind: 0.15, acd: 0.55, tag: '擊退', shape: 'line', len: 260, w: 80, mult: 1.8, kb: 230 },
          { art: 2, name: '落雷', wind: 0.25, acd: 0.80, tag: '震地', shape: 'circle', off: 150, r: 120, mult: 2.1, stun: 1.8 },
          { art: 3, name: '旋風', wind: 0.20, acd: 0.65, tag: '挑飛', shape: 'circle', off: 120, r: 110, mult: 2.3, launch: 1.4 },
          { art: 4, name: '奔襲', wind: 0.15, acd: 0.45, tag: '衝刺', shape: 'dash', dist: 170, w: 70, mult: 2.4, kb: 40 },
          { art: 5, name: '火龍', wind: 0.30, acd: 0.95, every: 0.15, tag: '連打收尾', shape: 'line', len: 420, w: 90, mult: 0.85, hits: 4, kb: 70 }
        ],
        derive: [
          { art: 0, name: '疾風', wind: 0.15, acd: 0.35,   tag: '擊退',     shape: 'line', len: 260, w: 80, mult: 1.08, kb: 161 },
          { art: 1, name: '引雷', wind: 0.15, acd: 0.35,   tag: '震地',     shape: 'circle', off: 150, r: 120, mult: 1.26, stun: 1.08 },
          { art: 2, name: '捲雲', wind: 0.15, acd: 0.35,   tag: '挑飛',     shape: 'circle', off: 120, r: 110, mult: 1.38, launch: 0.84 },
          { art: 3, name: '八陣步', wind: 0.15, acd: 0.35, tag: '衝刺',     shape: 'dash', dist: 170, w: 70, mult: 1.44, kb: 28 },
          { art: 4, name: '連珠火', wind: 0.15, acd: 0.65, every: 0.15, tag: '連打收尾', shape: 'line', len: 420, w: 90, mult: 0.51, hits: 4, kb: 49 },
          { art: 5, name: '燎原', wind: 0.15, acd: 0.35,   tag: '範圍',     shape: 'fan', r: 260, fan: 140, mult: 0.9 }
        ],
        keep: { name: '號令', type: 'rally', r: 450, mult: 1.3, per: 0.02, maxMult: 1.64, dur: 8, cd: 18 },
        musou: { name: '赤壁', r: 250, mult: 2.2, kb: 80 } }
    },

    // 輕擊連段：等級 ≥ lv 時最多 n 段；breakT 秒沒出輕擊／重擊就斷連（連擊數也用同一個秒數歸零）

    deriveColor: {
      meng: ['#ff3fff', '#ff66ff', '#f247f2', '#ff2bff', '#de40ff', '#8a70ff', '#b0a0ff'],
      gong: ['#ff3fff', '#ff66ff', '#f247f2', '#ff2bff', '#ff80ff', '#9a40ff', '#80d0ff'],
      jun:  ['#ff3fff', '#ff66ff', '#f247b6', '#ff2bff', '#ff80ff', '#9830e0', '#b0a0ff']
    },
    combo: { chain: [[1, 6]], breakT: 0.8, deriveCd: 3, enhMult: 1.3, enhMultE: 2.0, guardT: 1.5, lightStun: 0.25, heroKb: 1.0, airH: 110,

      kbTime: [[50, 0.15], [140, 0.30], [161, 0.30], [200, 0.40]] },

    // 第 0～5 式特效顏色；第 6 個＝第 5 式強化版（同色加亮）

    // art＝招式固定編號，動作、特效、聲音、顏色的表只認它；第幾式＝在 heavy／derive 裡的位置。換順序只搬整行，art 跟著走
    // hold＝打到武將改成原地定住幾秒、不推開（holdEnh＝極）；打到小兵照 kb 推開
    formColor: ['#ffffff', '#7fd0ff', '#8dff8d', '#ffd860', '#ff9a2e', '#ff4fd8', '#ffc0f4'],
    // 無雙氣：打中 +hit、擊倒 +kill、上限 max；放時 dur 秒無敵、每 every 秒打一波
    musou: { hit: 1, kill: 3, max: 100, dur: 2, every: 0.4, wind: 0.15 },
    musouTint: 'rgba(255,120,40,0.28)',   // 無雙期間整個畫面蓋的顏色（偏金紅）


    // atk 攻擊、hp 血、armor 減傷（相加，最多 0.6）、aspd 攻速、spd 移速、regen 每秒回血比例、rad 普攻半徑、fan 普攻角度
    // 帶兵：tDmg 我方兵攻擊、tSpd 我方兵移速攻速、gMult 親衛攻擊與血、wave 每路每波多出步兵

    itemSlots: 6,
    items: {
      sword:    { line: 'atk', name: '鐵劍',     cost: 300,  atk: 12 },
      halberd:  { line: 'atk', name: '青銅戟',   cost: 650,  atk: 22, rad: 10 },
      crossbow: { line: 'atk', name: '連弩機',   cost: 600,  aspd: 0.25 },
      leather:  { line: 'def', name: '皮甲',     cost: 300,  hp: 250 },
      shield:   { line: 'def', name: '鐵盾',     cost: 550,  armor: 0.15 },
      pill:     { line: 'def', name: '回春丹',   cost: 400,  regen: 0.01 },
      sandal:   { line: 'def', name: '草鞋',     cost: 300,  spd: 25 },
      flag:     { line: 'troop', name: '軍旗',   cost: 450,  tDmg: 0.2 },
      drum:     { line: 'troop', name: '戰鼓',   cost: 500,  tSpd: 0.15 },
      guardTok: { line: 'troop', name: '親衛令', cost: 500,  gMult: 0.4 },
      // 大裝（順序＝零件重疊時先合哪件：鐵劍先合方天畫戟、軍旗先合虎符；暫定）
      fangtian: { line: 'atk', name: '方天畫戟', parts: ['sword', 'halberd'], fee: 450, atk: 40, fan: 30,
        fx: { kind: 'spin', every: 3 }, fxText: '普攻每第 3 下打一整圈 360°' },
      zhuge:    { line: 'atk', name: '諸葛連弩', parts: ['sword', 'crossbow'], fee: 400, atk: 15, aspd: 0.3,
        fx: { kind: 'focus', per: 0.06, max: 0.3 }, fxText: '連打同一目標每下攻速 +6%，最多 +30%，換目標歸零' },
      mingguang:{ line: 'def', name: '明光鎧', parts: ['leather', 'shield'], fee: 450, hp: 600, armor: 0.15,
        fx: { kind: 'guard', below: 0.3, dur: 3, mult: 0.5, cd: 45 }, fxText: '血 < 30% 時 3 秒受傷減半，冷卻 45 秒' },
      chitu:    { line: 'def', name: '赤兔馬', parts: ['sandal', 'pill'], fee: 400, spd: 35, regen: 0.01,
        fx: { kind: 'gallop', idle: 3, spdMult: 0.4 }, fxText: '3 秒沒打到人也沒被打，移速再 +40%' },
      hufu:     { line: 'troop', name: '虎符', parts: ['flag', 'drum'], fee: 250, wave: 2,
        fx: { kind: 'xbow', n: 1 }, fxText: '每路每波再多 1 弩兵' },
      shuai:    { line: 'troop', name: '帥旗', parts: ['guardTok', 'flag'], fee: 350, tDmg: 0.2, gMult: 0.5,
        fx: { kind: 'banner', still: 2, r: 300, mult: 0.25 }, fxText: '站著不動 2 秒插旗，旗旁 300 內我方兵和親衛攻擊 +25%（英雄離開 300 外旗子收起）' }
    },


    guards: { count: 10, ring: 55, followFight: 260 },


    diff: {


      //   musouMin＝無雙範圍內至少幾個敵人才放、skillChance＝保留技能每 0.5 秒評估時用的機率
      easy:   { name: '簡單', buy: false, recall: false, summon: false, retreatAt: 0.15, backHp: 0.5, retarget: 0.75, skillChance: 0.2, deriveChance: 0.2, hunt: 500, chainTo: 1, heavyChance: 0.3, musouMin: 8 },
      normal: { name: '普通', buy: true, buyAfter: 180,  recall: false, summon: false, retreatAt: 0.5,  backHp: 0.65, retarget: 0.6,  skillChance: 0.4, deriveChance: 0.5, hunt: 800, chainTo: 3, heavyChance: 0.6, kite: 0.7, kiteBack: 0.65, musouMin: 5 },
      hard:   { name: '困難', buy: true, buyAfter: 120,  recall: true,  summon: true,  retreatAt: 0.35, backHp: 0.5, retarget: 0.25, skillChance: 1.0, deriveChance: 1.0, hunt: 900, chainTo: 6, heavyChance: 1.0, kite: 0.9, kiteBack: 0.75, musouMin: 3 }
    },
    ai: { backAt: 0.9, skillMinHits: 3, summonReserve: 300 }, // 回滿 90% 再出門；保留技能（攻擊型）至少打 3 個才放；叫兵前留 300 金

    build: { // 電腦買裝備的順序
      meng: ['sword', 'halberd', 'fangtian', 'leather', 'shield', 'mingguang', 'sandal', 'pill', 'chitu', 'sword', 'crossbow', 'zhuge', 'leather', 'shield', 'mingguang', 'guardTok', 'flag', 'shuai'],
      gong: ['sword', 'crossbow', 'zhuge', 'sandal', 'pill', 'chitu', 'sword', 'halberd', 'fangtian', 'leather', 'shield', 'mingguang', 'sword', 'crossbow', 'zhuge', 'flag', 'drum', 'hufu'],
      jun:  ['leather', 'shield', 'mingguang', 'flag', 'drum', 'hufu', 'guardTok', 'flag', 'shuai', 'sword', 'halberd', 'fangtian', 'sandal', 'pill', 'chitu', 'leather', 'shield', 'mingguang']
    }
  };
  // 大裝價格＝零件總價＋合成費（不另寫一份數字）
  Object.keys(CFG.items).forEach(function (k) { var it = CFG.items[k]; if (it.parts) it.cost = it.parts.reduce(function (a, p) { return a + CFG.items[p].cost; }, 0) + it.fee; });
  if (typeof module !== 'undefined' && module.exports) module.exports = CFG; else root.CFG = CFG;
})(this);
