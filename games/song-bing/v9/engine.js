// 規則、關卡和電腦對手，和網頁用的是同一份程式。play.cjs 會讀這個檔。
'use strict';
exports.duel = (function () {
const __m = [];
;(function (__e) {
const F = new Float64Array(1), U = new Uint32Array(F.buffer)

const keyId = k => { let h = 0x811c9dc5 | 0; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 0x01000193); return h }
const shapes = new Map()
function shapeOf(raw) {
  const tag = raw[0], old = shapes.get(tag)
  if (old && old.raw.length === raw.length) { let i = 0; while (i < raw.length && raw[i] === old.raw[i]) i++; if (i === raw.length) return old }
  const keys = raw.slice().sort(), sh = { raw, order: keys.map(k => raw.indexOf(k)), ids: keys.map(keyId) }
  shapes.set(tag, sh); return sh
}

let buf = new Int32Array(4096), len = 0
function room(n) { if (len + n > buf.length) { const b = new Int32Array(Math.max(buf.length * 2, len + n)); b.set(buf); buf = b } }
function put(x, skip) {
  room(4)
  if (typeof x === 'number') {
    const i = x | 0
    if (i === x) { buf[len++] = 1; buf[len++] = i; return }
    if (x !== x) throw Error('hash：資料裡有 NaN')
    F[0] = x; buf[len++] = 2; buf[len++] = U[0]; buf[len++] = U[1]; return
  }
  if (typeof x === 'string') { room(x.length + 2); buf[len++] = 3; buf[len++] = x.length; for (let i = 0; i < x.length; i++) buf[len++] = x.charCodeAt(i); return }
  if (x === null) { buf[len++] = 4; return }
  if (x === true) { buf[len++] = 5; return }
  if (x === false) { buf[len++] = 6; return }
  if (ArrayBuffer.isView(x)) { // 盤面（Uint8）、距離場（Int16）：4 格或 2 格併成一個 32 位元字
    const n = x.length; room(n + 2); buf[len++] = 9; buf[len++] = n
    if (x.BYTES_PER_ELEMENT === 1) for (let i = 0; i < n; i += 4) buf[len++] = (x[i] & 255) | (x[i + 1] & 255) << 8 | (x[i + 2] & 255) << 16 | (x[i + 3] & 255) << 24
    else if (x.BYTES_PER_ELEMENT === 2) for (let i = 0; i < n; i += 2) buf[len++] = (x[i] & 65535) | x[i + 1] << 16
    else throw Error('hash：不支援的陣列')
    return
  }
  if (Array.isArray(x)) { const n = x.length; buf[len++] = 7; buf[len++] = n; for (let i = 0; i < n; i++) put(x[i]); return }
  if (typeof x !== 'object') throw Error('hash：不支援的資料 ' + typeof x)
  if (skip) x = Object.fromEntries(Object.entries(x).filter(([k]) => !skip.includes(k)))
  const { raw, order, ids } = shapeOf(Object.keys(x)), vals = Object.values(x), n = raw.length
  buf[len++] = 8; buf[len++] = n
  for (let i = 0; i < n; i++) {
    const v = vals[order[i]]; room(3); buf[len++] = ids[i]
    if (typeof v === 'number' && (v | 0) === v) { buf[len++] = 1; buf[len++] = v } else put(v) // 整數最多，直接寫比較快
  }
}
const fin = x => { x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0).toString(16).padStart(8, '0') }
function hashData(v, skip) {
  len = 0; put(v, skip)
  let a = 0x811c9dc5 | 0, b = 0x9e3779b9 | 0; const d = buf, n = len
  for (let i = 0; i < n; i++) { const x = d[i]; a = Math.imul(a ^ x, 0x01000193); a ^= a >>> 15; b = Math.imul(b ^ x, 0x85ebca6b); b = (b << 13) | (b >>> 19) }
  return fin(a) + fin(b ^ a)
}

function rand01(seed, n, salt) {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca77) ^ Math.imul(salt + 1, 0xc2b2ae3d)
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function makeRng(seed) {
  let a = seed | 0
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

__e.hashData = hashData
__e.rand01 = rand01
__e.makeRng = makeRng
})(__m[11] = {});
;(function (__e) {
const { hashData } = __m[11];

const V1 = {
  tickRate: 20,                                   // 每秒 tick 數（TIM-03：0.05 秒）
  map: { w: 11, h: 25, spawnRows: 2, leakRows: 2 }, // MAP-01、ACT-01a
  start: { gold: 150, income: 15, lives: 25 },    // 困難值（ECO-01）
  wave: { every: 15, growFrom: 135, grow: 1.0150374377332099 }, // TIM-02、UNT-02：每波 ×1.01^1.5，實測第一次在 135 秒
  pay: { lag: 10, mul: 1.5 },                     // ECO-02：波次後 10 秒入帳，收入×1.5
  send: { gap: 0.25, refund: 0, firstOut: 15 }, // 出兵間隔（ACT-06c）、送兵退幾成（ECO-04；0＝不退，卡 2027-01-01-10）；firstOut＝雙方的兵最早第幾秒出隊伍（開局準備時間）
  quota: { window: 20, perMinute: 0.1, incomeFrom: 120, incomeMul: 2 }, // ACT-06b
  sell: { rate: 0.8, undo: 3, lock: 0, ghost: 0 }, // ACT-04、ACT-04a。防開關門候選 A：lock＝蓋好幾秒內不能賣；B：ghost＝賣掉的格子再擋幾秒。0＝關
  stray: { mul: 0, add: 10, siege: 2.45 },         // 防開關門候選 C：地面兵走超過「出生時路長×mul＋add」格後直走拆牆，每秒拆 siege（同劍士）。mul 0＝關
  spawnJitter: 0.6,                               // UNT-03：x＝5.5±0.3
  towers: {                                       // TWR-01、PAR-TWR、PAR-BR-gen（1 階是牆，傷害 0）
    1: { cost: 10, dps: 0, cd: 0.66, range: 3.5 },
    2: { cost: 30, dps: 4.8, cd: 0.9, range: 4.5 },
    3: { cost: 150, dps: 22, cd: 1, range: 5.5 },
    4: { cost: 1000, dps: 125, cd: 1, range: 6 },
  },
  branches: {                                     // TWR-02：mul＝對各兵類傷害倍率，0＝打不到
    rapid: { name: '連射', cd: 0.3, range: 0, slow: 0, mul: { normal: 1, fast: 2.5, hard: 0.5, air: 0.5 } },
    heavy: { name: '重弩', cd: 2, range: 0, slow: 0, mul: { normal: 1, fast: 0.5, hard: 2.5, air: 0.5 } },
    aa: { name: '對空', cd: 0.8, range: 1, slow: 0.2, mul: { normal: 0, fast: 0, hard: 0, air: 2 } },
  },
  slowTime: 1,                                    // TWR-06
  siege: { towerHp: 1, healWall: 0, healTower: 0, healBase: 7680, reach: 0.03 }, // UNT-05、TWR-04；heal 0＝拆塔的兵不回血（卡 2027-01-01-10）
  gap: { radius: 2.5, time: 30, max: 0 },         // UNT-06：被拆缺口的通量上限，max 0＝不設（卡 2027-01-01-10 關掉）
  units: {                                        // UNT-01、ECO-03、ECO-05、TIM-01、ACT-06b
    sheep: { name: '羊', cls: 'normal', cost: 10, inc: 1.5, hp: 3, spd: 1.6, bounty: 4, open: 0, quota: 30, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    wolf: { name: '狼', cls: 'fast', cost: 30, inc: 3, hp: 16, spd: 2.8, bounty: 8, open: 27, quota: 20, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    spider: { name: '蝙蝠', cls: 'air', cost: 70, inc: 6, hp: 45, spd: 1.8, bounty: 15, open: 63, quota: 12, leak: 1, fly: true, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    sword: { name: '劍士', cls: 'hard', cost: 150, inc: 10, hp: 155, spd: 1.7, bounty: 25, open: 75, quota: 8, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 2.45, smash: false },
    shade: { name: '影子', cls: 'fast', cost: 220, inc: 19, hp: 300, spd: 2.8, bounty: 48, open: 117, quota: 6, leak: 1, fly: false, steal: true, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    fast: { name: '疾行者', cls: 'fast', cost: 1150, inc: 0, hp: 2430, spd: 3.6, bounty: 114, open: 288, quota: 3, leak: 2, fly: false, steal: false, accel: 0.2, accelMax: 3, lanes: false, siege: 0, smash: false },
    eagle: { name: '雷鷹', cls: 'air', cost: 675, inc: 0, hp: 1418, spd: 1.8, bounty: 88, open: 270, quota: 2, leak: 1, fly: true, steal: false, accel: 0, accelMax: 3, lanes: true, siege: 0, smash: false },
    wyvern: { name: '飛龍', cls: 'air', cost: 300, inc: 20, hp: 400, spd: 1.8, bounty: 50, open: 240, quota: 6, leak: 1, fly: true, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    tank: { name: '犀牛', cls: 'hard', cost: 720, inc: 36, hp: 1109, spd: 1.7, bounty: 90, open: 240, quota: 4, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 12.25, smash: false },
    siegeU: { name: '狂戰士', cls: 'hard', cost: 2400, inc: 0, hp: 7680, spd: 1.08, bounty: 360, open: 360, quota: 1, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 49, smash: true },
  },
  eagleLanes: [2, 5, 8],                          // UNT-11
  lockedUnits: ['boss'],                          // UNT-09：有這個代號但不開放
  view: { evenBand: 0.1 },                        // 收入差 <10%（分母取較大者）＝持平
}

const NEW = {
  branches: {
    poison: { name: '毒箭', cd: 1, range: 0, slow: 0, mul: { normal: 1, fast: 1, hard: 1, air: 1 }, hit: 0, dot: 0.6, dotTime: 4 },
    chain: { name: '雷鏈', cd: 1.2, range: 0, slow: 0, mul: { normal: 0.8, fast: 0.8, hard: 0.5, air: 0.9 }, hops: 2, keep: 0.7, hopR: 1.8 },
    drum: { name: '戰鼓', cd: 1, range: 0, slow: 0, mul: { normal: 0, fast: 0, hard: 0, air: 0 }, aura: 8, boost: { 2: 0.15, 3: 0.25, 4: 0.4 } },
    frost: { name: '緩速', cd: 1, range: 0, slow: 0.3, mul: { normal: 1, fast: 1, hard: 1, air: 0 }, hit: 0, slowTime: 3 }, // 沒傷害；slow 慢幾成、slowTime 慢幾秒（和對空塔用的全域 slowTime 分開）
  },
  units: {
    shielder: { name: '盾衛', cls: 'normal', cost: 180, inc: 11, hp: 110, spd: 1.7, bounty: 28, open: 90, quota: 6, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false, shield: 3 },
    mole: { name: '遁地鼠', cls: 'fast', cost: 260, inc: 17, hp: 260, spd: 2.4, bounty: 42, open: 120, quota: 5, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false, digUp: 3, digDown: 1.5 },
    horn: { name: '號手', cls: 'normal', cost: 200, inc: 12, hp: 190, spd: 1.8, bounty: 30, open: 105, quota: 2, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false, haste: 0.2, hasteR: 2.5 },
  },
}
const EXTRA = {}
for (const b of [...Object.keys(V1.branches), ...Object.keys(NEW.branches)]) EXTRA['branches.' + b + '.limit'] = 0
const NEW_TOWERS = Object.keys(NEW.branches), NEW_UNITS = Object.keys(NEW.units)
const canUse = (rules, id, side) => !rules.add || !Object.hasOwn(rules.add, id) || (rules.add[id] >> side & 1) === 1
const countOf = (branch, towers) => { let n = 0; for (const t of towers) if (t.tier > 1 && t.branch === branch) n++; return n }
const limitOf = (rules, branch) => (rules.branches[branch] && rules.branches[branch].limit) || 0 // 0＝不限
const isFull = (rules, branch, towers) => { const m = limitOf(rules, branch); return m > 0 && countOf(branch, towers) >= m }

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o) } return o }
const copy = v => Array.isArray(v) ? v.map(copy) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v

function flatten(o, pre, out) {
  if (!isObj(o)) throw Error('規則覆寫要是物件')
  for (const k of Object.keys(o).sort()) { const p = pre ? pre + '.' + k : k; if (isObj(o[k])) flatten(o[k], p, out); else out[p] = copy(o[k]) }
  return out
}

const ON = flatten({"add.poison":0,"add.frost":3,"add.chain":3,"add.drum":3,"add.shielder":3,"add.mole":3,"add.horn":3,"branches.poison.dot":0.465,"branches.chain.hops":6,"branches.chain.keep":1,"branches.chain.limit":4,"branches.chain.mul.normal":0.32,"branches.chain.mul.fast":0.32,"branches.chain.mul.hard":0.19,"branches.chain.mul.air":0.615,"branches.drum.limit":1,"branches.frost.limit":2,"branches.frost.slow":0.5,"branches.frost.slowTime":5,"branches.frost.cd":0.3,"branches.drum.aura":5,"branches.drum.boost.2":0.14,"branches.drum.boost.3":0.17,"branches.drum.boost.4":0.08,"units.shielder.inc":15.5,"units.shielder.hp":125,"units.mole.inc":21,"units.mole.hp":260,"units.mole.digUp":1.5,"units.mole.digDown":2.5,"units.horn.inc":14,"units.horn.hp":130,"units.horn.haste":0.35}, '', {})
function withOn(flat) {
  const out = {}
  for (const p in ON) { const a = 'add.' + p.split('.')[1]; if (p.startsWith('add.') || (flat[a] === undefined ? ON[a] : flat[a]) !== 0) out[p] = ON[p] }
  return Object.assign(out, flat)
}
function makeRules(overrides = {}) {
  const r = copy(V1), flat = withOn(flatten(overrides, '', {})), used = {}
  for (const path of Object.keys(flat).sort()) {
    if (!path.startsWith('add.')) continue
    const id = path.slice(4), kind = Object.hasOwn(NEW.branches, id) ? 'branches' : Object.hasOwn(NEW.units, id) ? 'units' : null, v = flat[path]
    if (!kind || ![0, 1, 2, 3].includes(v)) throw Error('add 不合：' + path + '＝' + v)
    used[path] = v; delete flat[path]; if (!v) continue
    r[kind][id] = copy(NEW[kind][id]); (r.add ||= {})[id] = v
  }
  for (const path of Object.keys(flat).sort()) {
    const ks = path.split('.'), last = ks.pop(); let o = r
    for (const k of ks) { if (o === null || typeof o !== 'object' || !Object.hasOwn(o, k)) throw Error('不認得的規則路徑：' + path); o = o[k] }
    if (Object.hasOwn(EXTRA, path) && isObj(o) && !Object.hasOwn(o, last)) o[last] = EXTRA[path]
    if (o === null || typeof o !== 'object' || !Object.hasOwn(o, last) || (Array.isArray(o) && !/^\d+$/.test(last)) || isObj(o[last])) throw Error('不認得的規則路徑：' + path)
    const old = o[last], v = flat[path]
    const bad = Array.isArray(old) ? !Array.isArray(v) || !v.length || v.some(x => typeof x !== typeof old[0] || (typeof x === 'number' && !Number.isFinite(x))) : typeof v !== typeof old || (typeof v === 'number' && !(Number.isFinite(v) && v >= 0))
    if (bad) throw Error('規則值不合：' + path + '＝' + JSON.stringify(v))
    o[last] = v; used[path] = v
  }
  const hash = hashData(r)
  return freeze({ ...r, hash, overrides: used })
}

const V0 = Object.freeze({ 'units.fast.open': 240, 'units.eagle.open': 240, 'units.wyvern.open': 270, 'units.tank.open': 288, 'units.wyvern.hp': 233, 'send.refund': 0.073, 'siege.healWall': 50, 'siege.healTower': 253, 'gap.max': 7, 'send.firstOut': 0, 'sell.lock': 0, 'sell.ghost': 0, 'stray.mul': 0 })
const DEFAULT_RULES = makeRules()
const rulesHash = rules => hashData(rules, ['hash', 'overrides'])

__e.NEW_TOWERS = NEW_TOWERS
__e.canUse = canUse
__e.countOf = countOf
__e.limitOf = limitOf
__e.isFull = isFull
__e.makeRules = makeRules
__e.V0 = V0
__e.DEFAULT_RULES = DEFAULT_RULES
__e.rulesHash = rulesHash
})(__m[12] = {});
;(function (__e) {
const nbr = new Map()
function neighbors(w, h) {
  const key = w * 1000 + h; let n = nbr.get(key); if (n) return n
  n = new Int16Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    n[i] = y + 1 < h ? (y + 1) * w + x : -1; n[i + 1] = x + 1 < w ? y * w + x + 1 : -1
    n[i + 2] = x > 0 ? y * w + x - 1 : -1; n[i + 3] = y > 0 ? (y - 1) * w + x : -1
  }
  nbr.set(key, n); return n
}

function makeGrid(map, towers = []) {
  const g = new Uint8Array(map.w * map.h)
  for (const t of towers) g[t.y * map.w + t.x] = 1
  return g
}

function flow(map, grid) {
  const { w, h } = map, n = neighbors(w, h), d = new Int16Array(w * h).fill(-1), q = new Int16Array(w * h)
  let a = 0, b = 0
  for (let x = 0; x < w; x++) { const i = (h - 1) * w + x; d[i] = 0; q[b++] = i }
  while (a < b) {
    const i = q[a++], v = d[i] + 1
    for (let k = i * 4, e = k + 4; k < e; k++) { const j = n[k]; if (j < 0 || d[j] >= 0 || grid[j]) continue; d[j] = v; q[b++] = j }
  }
  return d
}

const spawnIndex = map => Math.floor(map.w / 2)
const pathLen = (map, dist) => dist[spawnIndex(map)]

function nextIndex(map, dist, i) {
  const n = neighbors(map.w, map.h)
  let bd = dist[i], best = -1; if (bd < 0) bd = 1e9
  for (let k = i * 4, e = k + 4; k < e; k++) { const j = n[k]; if (j < 0) continue; const d = dist[j]; if (d >= 0 && d < bd) { bd = d; best = j } }
  return best
}

function laneCells(map, dist) {
  const out = []; let i = spawnIndex(map)
  while (i >= 0) { out.push([i % map.w, Math.floor(i / map.w)]); if (dist[i] <= 0) break; i = nextIndex(map, dist, i) }
  return out
}

const cellOf = (map, c) => Math.min(map.h - 1, Math.max(0, Math.floor(c.y))) * map.w + Math.min(map.w - 1, Math.max(0, Math.floor(c.x)))

function checkCell(map, grid, grounds, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= map.w || y < map.spawnRows || y >= map.h - map.leakRows) return 'cell'
  const at = y * map.w + x
  if (grid[at]) return 'cell'
  for (const c of grounds) if (Math.floor(c.x) === x && Math.floor(c.y) === y) return 'creep'
  const g = grid.slice(); g[at] = 1
  const d = flow(map, g)
  if (d[spawnIndex(map)] < 0) return 'block'
  for (const c of grounds) if (d[cellOf(map, c)] < 0) return 'block'
  return null
}

__e.makeGrid = makeGrid
__e.flow = flow
__e.spawnIndex = spawnIndex
__e.pathLen = pathLen
__e.nextIndex = nextIndex
__e.laneCells = laneCells
__e.cellOf = cellOf
__e.checkCell = checkCell
})(__m[13] = {});
;(function (__e) {
const { DEFAULT_RULES, canUse, isFull } = __m[12];
const { hashData, rand01 } = __m[11];
const { makeGrid, flow, nextIndex, cellOf, checkCell, spawnIndex, pathLen } = __m[13];

const FAR = 1e9 // 還沒走過的兵沒有「離出口距離」，塔不會選它
const SALT_X = 1, SALT_LANE = 2, SALT_COL = 3
const LEDGER = ['income', 'refund', 'bounty', 'build', 'upgrade', 'sell', 'send']

const compiled = new WeakMap()
function compile(rules) {
  let c = compiled.get(rules); if (c) return c
  const whole = (v, mul, what) => { const n = Math.round(v * mul); if (Math.abs(v * mul - n) > 1e-6) throw Error('規則值換不成整數單位：' + what + '＝' + v); return n }
  const ticks = (sec, what) => whole(sec, rules.tickRate, what), money = (g, what) => whole(g, 1000, what)
  const R = rules, dt = 1 / R.tickRate
  c = {
    dt, start: { gold: money(R.start.gold, 'start.gold'), income: money(R.start.income, 'start.income'), lives: whole(R.start.lives, 1, 'start.lives') },
    wave: ticks(R.wave.every, 'wave.every'), growFrom: ticks(R.wave.growFrom, 'wave.growFrom'), lag: ticks(R.pay.lag, 'pay.lag'),
    payPm: whole(R.pay.mul, 1000, 'pay.mul'), refundPpm: whole(R.send.refund, 1e6, 'send.refund'), sellPpm: whole(R.sell.rate, 1e6, 'sell.rate'),
    gap: ticks(R.send.gap, 'send.gap'), firstOut: ticks(R.send.firstOut, 'send.firstOut'), window: ticks(R.quota.window, 'quota.window'), quotaFrom: money(R.quota.incomeFrom, 'quota.incomeFrom'),
    undo: ticks(R.sell.undo, 'sell.undo'), lock: ticks(R.sell.lock, 'sell.lock'), ghost: ticks(R.sell.ghost, 'sell.ghost'), slow: ticks(R.slowTime, 'slowTime'), gapTime: ticks(R.gap.time, 'gap.time'), gapR2: R.gap.radius * R.gap.radius,
    maxTier: Math.max(...Object.keys(R.towers).map(Number)), towerCost: {}, units: {}, stat: {},
  }
  if (c.wave < 1 || c.gap < 1 || c.window < 1) throw Error('波次、出兵間隔、名額窗至少要 1 tick')
  if (c.lag >= c.wave) throw Error('入帳延後要小於一波')
  for (const id in R.units) { const u = R.units[id]; c.units[id] = { ...u, id, costM: money(u.cost, id + '.cost'), incM: money(u.inc, id + '.inc'), bountyM: money(u.bounty, id + '.bounty'), openT: ticks(u.open, id + '.open'), leak: whole(u.leak, 1, id + '.leak'), shield: u.shield || 0, upT: ticks(u.digUp || 0, id + '.digUp'), downT: ticks(u.digDown || 0, id + '.digDown'), haste: u.haste || 0, hasteR2: sq(u.hasteR || 0) } }
  for (const t in R.towers) {
    const T = R.towers[t]; c.towerCost[t] = money(T.cost, 'towers.' + t)
    const mk = B => ({ dmg: T.dps * (T.cd * B.cd) * (B.hit === undefined ? 1 : B.hit), dot: T.dps * (B.dot || 0), dotT: ticks(B.dotTime || 0, 'dotTime'), chillT: ticks(B.slowTime || 0, 'branches.slowTime'), hops: B.hops || 0, keep: B.keep || 0, hopR2: sq(B.hopR || 0), aura2: sq(B.aura || 0), boost: B.boost ? upTo(B.boost, +t) : null, cdT: Math.round(T.cd * B.cd * R.tickRate * 1e6) / 1e6, range: T.range + B.range, r2: (T.range + B.range) * (T.range + B.range), slow: B.slow, mul: B.mul })
    if (+t === 1) c.stat['1'] = mk({ cd: 1, range: 0, slow: 0, mul: { normal: 1, fast: 1, hard: 1, air: 1 } })
    else for (const b in R.branches) c.stat[t + b] = mk(R.branches[b])
  }
  for (const k in c.stat) if (!(c.stat[k].cdT > 0)) throw Error('塔的攻擊間隔要大於 0')
  compiled.set(rules, c); return c
}
const towerStat = (rules, tier, branch) => compile(rules).stat[tier === 1 ? '1' : tier + branch]

function newGame(rules = DEFAULT_RULES, seed = 1) {
  if (!rules || !rules.hash) throw Error('rules 要用 makeRules() 產生')
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('seed 要是 0～4294967295 的整數')
  const c = compile(rules)
  const side = () => {
    const grid = makeGrid(rules.map)
    return {
      goldM: c.start.gold, incomeM: c.start.income, lives: c.start.lives,
      ledger: { start: c.start.gold, income: 0, refund: 0, bounty: 0, build: 0, upgrade: 0, sell: 0, send: 0 },
      towers: [], grid, dist: flow(rules.map, grid),
      creeps: [],                        // 走在這一方路上的敵兵
      nextCreep: 1, gaps: [],            // 被拆掉的缺口 {x,y,tick}
      queue: [], nextOut: c.firstOut,    // 自己的出兵隊伍、下一隻最早的出發 tick（開局準備時間內只排隊）
      quotaWin: 0, quotaUsed: {},
      seen: [],                          // 來過這條路的兵：[秒, 兵種, 隻數]
      ...(c.ghost > 0 ? { ghosts: [] } : {}), // 候選 B：賣掉了但還擋著的格子 {i,tick}
      stats: { sent: 0, sentM: 0, built: 0, razed: 0, kills: 0, leaks: 0, steals: 0 },
    }
  }
  return { rules, rulesHash: rules.hash, seed, tick: 0, esc: 1, nextUid: 1, over: false, winner: null, p: [side(), side()] }
}

const add = (p, kind, m) => { p.goldM += m; p.ledger[kind] += m }

function apply(s, cmd) {
  if (!cmd || !Number.isInteger(cmd.side) || !s.p[cmd.side]) return 'side'
  if (s.over) return 'over'
  if (cmd.tick !== undefined && cmd.tick !== s.tick) return 'tick'
  const a = Array.isArray(cmd.args) ? cmd.args : [], p = s.p[cmd.side], c = compile(s.rules)
  if (cmd.type === 'build') return build(s, p, c, a[0], a[1])
  if (cmd.type === 'upgrade') return upgrade(s, p, c, a[0], a[1])
  if (cmd.type === 'sell') return sell(s, p, c, a[0])
  if (cmd.type === 'send') return send(s, p, c, a[0], a.length < 2 ? 1 : a[1])
  return 'type'
}

const relane = (s, p) => { p.dist = flow(s.rules.map, p.grid) }

function build(s, p, c, x, y) {
  if (p.goldM < c.towerCost[1]) return 'gold'
  const bad = checkCell(s.rules.map, p.grid, p.creeps.filter(k => !c.units[k.unit].fly), x, y)
  if (bad) return bad
  add(p, 'build', -c.towerCost[1])
  p.grid[y * s.rules.map.w + x] = 1
  p.towers.push({ uid: s.nextUid++, x, y, tier: 1, branch: null, valueM: c.towerCost[1], cd: 0, dmg: 0, tick: s.tick })
  p.stats.built++
  relane(s, p); return null
}

function upgrade(s, p, c, uid, branch) {
  const t = p.towers.find(k => k.uid === uid)
  if (!t) return 'none'
  if (t.tier >= c.maxTier) return 'max'
  if (t.tier === 1 && (branch === undefined || branch === null)) return 'nobr'
  const cost = c.towerCost[t.tier + 1]
  if (p.goldM < cost) return 'gold'
  if (t.tier === 1) { if (typeof branch !== 'string' || !Object.hasOwn(s.rules.branches, branch) || !canUse(s.rules, branch, s.p.indexOf(p))) return 'br'; if (isFull(s.rules, branch, p.towers)) return 'limit'; t.branch = branch } // limit＝這種塔已到每人上限
  add(p, 'upgrade', -cost); t.valueM += cost; t.tier++
  return null
}

function sell(s, p, c, uid) {
  const i = p.towers.findIndex(k => k.uid === uid)
  if (i < 0) return 'none'
  const t = p.towers[i], age = s.tick - t.tick
  if (age < c.lock && !(t.tier === 1 && age <= c.undo && p.creeps.every(k => c.units[k.unit].fly))) return 'new'
  add(p, 'sell', t.tier === 1 && age <= c.undo ? t.valueM : Math.floor(t.valueM * c.sellPpm / 1e9) * 1000)
  if (c.ghost > 0) { p.ghosts.push({ i: t.y * s.rules.map.w + t.x, tick: s.tick }); p.towers.splice(i, 1); return null } // 格子先不空出來，路不變
  removeTower(s, p, i); return null
}
function removeTower(s, p, i) { const t = p.towers[i]; p.grid[t.y * s.rules.map.w + t.x] = 0; p.towers.splice(i, 1); relane(s, p) }

function quotaAt(rules, tick, incomeM, unit) {
  const c = compile(rules), u = c.units[unit], Q = rules.quota
  return Math.floor(u.quota * (1 + Q.perMinute * tick * c.dt / 60 + (u.costM >= c.quotaFrom ? Q.incomeMul * incomeM / 1e6 : 0)) + 1e-9)
}

function send(s, p, c, unit, n) {
  if (typeof unit !== 'string') return 'none'
  if (s.rules.lockedUnits.includes(unit)) return 'locked'
  if (!Object.hasOwn(c.units, unit) || !canUse(s.rules, unit, s.p.indexOf(p))) return 'none'
  if (!Number.isInteger(n) || n < 1) return 'n'
  const u = c.units[unit]
  if (s.tick < u.openT) return 'locked'
  const win = Math.floor(s.tick / c.window), had = p.quotaWin === win ? p.quotaUsed[unit] || 0 : 0
  const back = Math.floor(u.costM * c.refundPpm / 1e6)
  let gold = p.goldM
  for (let k = 0; k < n; k++) {
    if (gold < u.costM) return 'gold'
    if (had + k >= quotaAt(s.rules, s.tick, p.incomeM + k * u.incM, unit)) return 'cap'
    gold += back - u.costM
  }
  if (p.quotaWin !== win) { p.quotaWin = win; p.quotaUsed = {} }
  p.quotaUsed[unit] = had + n
  add(p, 'send', -u.costM * n); add(p, 'refund', back * n)
  p.incomeM += u.incM * n; p.stats.sent += n; p.stats.sentM += u.costM * n
  for (let k = 0; k < n; k++) p.queue.push(unit)
  return null
}

function step(s) {
  if (s.over) return s
  const c = compile(s.rules), R = s.rules
  s.tick++
  if (s.tick >= c.wave + c.lag && (s.tick - c.lag) % c.wave === 0) for (const p of s.p) add(p, 'income', Math.floor(p.incomeM * c.payPm / 1000))
  if (s.tick % c.wave === 0 && s.tick >= c.growFrom) s.esc *= R.wave.grow
  for (let i = 0; i < 2; i++) release(s, c, s.p[i], s.p[1 - i])
  const lost = [0, 0], stolen = [0, 0]
  for (let i = 0; i < 2; i++) lane(s, c, s.p[i], s.p[1 - i], i, lost, stolen)
  for (let i = 0; i < 2; i++) s.p[i].lives = Math.max(0, s.p[i].lives - lost[i] + stolen[i])
  const dead = s.p.map(p => p.lives <= 0)
  if (dead[0] || dead[1]) { s.over = true; s.winner = dead[0] && dead[1] ? -1 : dead.indexOf(false) }
  return s
}

function spawnSpot(rules, seed, tick, unit) {
  const u = rules.units[unit], w = rules.map.w
  if (u.lanes) return rules.eagleLanes[Math.floor(rand01(seed, tick, SALT_LANE) * rules.eagleLanes.length)] + 0.5
  if (u.siege > 0) return Math.floor(rand01(seed, tick, SALT_COL) * w) + 0.5
  return spawnIndex(rules.map) + 0.5 + (rand01(seed, tick, SALT_X) - 0.5) * rules.spawnJitter
}

function release(s, c, from, to) {
  if (!from.queue.length || s.tick < from.nextOut) return
  const unit = from.queue.shift(), hp = c.units[unit].hp * s.esc
  from.nextOut = s.tick + c.gap
  const k = { id: to.nextCreep++, unit, x: spawnSpot(s.rules, s.seed, s.tick, unit), y: 0.5, hp, maxHp: hp, slow: 0, slowBy: 0, walked: 0, dist: FAR, dead: false }
  if (c.units[unit].shield > 0) k.shield = c.units[unit].shield
  if (c.units[unit].downT > 0) k.age = 0 // 遁地鼠：出生後第幾 tick，算在地上還是地下
  if (s.rules.stray.mul > 0) { k.went = 0; k.limit = pathLen(s.rules.map, to.dist) * s.rules.stray.mul + s.rules.stray.add } // 候選 C
  to.creeps.push(k)
  const sec = Math.floor(s.tick / s.rules.tickRate), last = to.seen[to.seen.length - 1]
  if (last && last[0] === sec && last[1] === unit) last[2]++; else to.seen.push([sec, unit, 1])
}

function lane(s, c, p, o, side, lost, stolen) {
  const R = s.rules, { w, h } = R.map, dt = c.dt
  if (p.gaps.length) p.gaps = p.gaps.filter(g => s.tick - 1 - g.tick <= c.gapTime)
  if (c.ghost > 0 && p.ghosts.length && s.tick - p.ghosts[0].tick >= c.ghost) {
    while (p.ghosts.length && s.tick - p.ghosts[0].tick >= c.ghost) p.grid[p.ghosts.shift().i] = 0
    relane(s, p)
  }
  const held = p.gaps.length && R.gap.max > 0 ? gapBefore(c, p) : null
  const rams = [], horns = s.rules.add && s.rules.add.horn ? p.creeps.filter(k => c.units[k.unit].haste > 0).map(k => ({ x: k.x, y: k.y, u: c.units[k.unit] })) : NONE
  if (horns.length) for (const k of p.creeps) k.fast = hasteOf(c, horns, k) // 用這個 tick 開始時的位置，和先後無關；不疊、號手不受影響
  for (const k of p.creeps) {
    const u = c.units[k.unit]
    if ((u.siege > 0 || k.went > k.limit) && Math.floor(k.y) < h - 1) { rams.push(k); continue } // 拆塔兵在塔打完之後才走（UNT-05）
    let sp = u.spd * (k.slow > 0 ? 1 - k.slowBy : 1)
    if (horns.length) sp *= 1 + k.fast
    if (k.age !== undefined) k.age++
    if (u.accel > 0) sp *= Math.min(u.accelMax, 1 + u.accel * k.walked / 10)
    if (k.slow > 0) k.slow--
    if (u.fly) { k.y += sp * dt; k.dist = h - k.y }
    else {
      const i = cellOf(R.map, k), j = nextIndex(R.map, p.dist, i), cx = i % w, cy = Math.floor(i / w)
      let tx = k.x, ty = k.y + 1
      if (j >= 0) { // 先回到本格中心線再轉彎
        const nx = j % w, ny = Math.floor(j / w), off = nx !== cx ? Math.abs(k.y - (cy + 0.5)) : Math.abs(k.x - (cx + 0.5))
        if (off > 0.08) { tx = cx + 0.5; ty = cy + 0.5 } else { tx = nx + 0.5; ty = ny + 0.5 }
      }
      go(k, tx, ty, sp * dt)
      k.dist = p.dist[i] >= 0 ? p.dist[i] : 99
    }
    if (u.accel > 0) k.walked += sp * dt
    if (k.limit !== undefined) k.went += sp * dt
    if (k.y >= h - 0.5) {
      k.dead = true; p.stats.leaks++; lost[side] += u.leak
      if (u.steal) { stolen[1 - side] += u.leak; o.stats.steals += u.leak }
    }
  }
  shoot(c, p, R)
  if (horns.length) for (const k of p.creeps) if (!(c.units[k.unit].siege > 0)) delete k.fast
  p.creeps = p.creeps.filter(k => !k.dead)
  for (const k of rams) { if (!k.dead) ram(s, c, p, k); delete k.fast }
  if (held) gapAfter(c, R.gap.max, held)
}

const sq = v => v * v
const NONE = Object.freeze([])
function hasteOf(c, horns, k) {
  if (c.units[k.unit].haste > 0) return 0
  let best = 0
  for (const h of horns) if (h.u.haste > best && sq(h.x - k.x) + sq(h.y - k.y) <= h.u.hasteR2) best = h.u.haste
  return best
}
const dugIn = (u, k) => u.downT > 0 && k.age % (u.upT + u.downT) >= u.upT
function upTo(boost, d) { const out = Array(d + 1).fill(0); for (let t = d, m = 0; t >= 0; t--) { m = Math.max(m, boost[t] || 0); out[t] = m } return out }
function boostAt(c, towers, x, y, tier = 1) { // 鼓只加成階數不高於自己的塔
  let b = 0
  for (const d of towers) { if (d.tier < 2 || d.branch !== 'drum') continue; if (d.tier < tier) continue; const S = c.stat[d.tier + 'drum'], up = S.boost[tier]; if (up > b && sq(d.x - x) + sq(d.y - y) <= S.aura2) b = up }
  return b
}
function poisonTick(c, p) {
  for (const k of p.creeps) {
    if (!k.psn || k.dead) continue
    for (const q of k.psn) { k.hp -= q.dps * c.dt; q.t-- }
    k.psn = k.psn.filter(q => q.t > 0); if (!k.psn.length) delete k.psn
    if (k.hp <= 0) { k.dead = true; add(p, 'bounty', c.units[k.unit].bountyM); p.stats.kills++ }
  }
}

function go(k, tx, ty, m) {
  const dx = tx - k.x, dy = ty - k.y, l = Math.sqrt(dx * dx + dy * dy) || 1, d = Math.min(l, m)
  k.x += dx / l * d; k.y += dy / l * d
}

const contacts = new WeakMap()
function observeVolley(p, buffer) {
  if (buffer) contacts.set(p,buffer)
  else contacts.delete(p)
}
function contact(p,t,k,jump) {
  const a=contacts.get(p)
  if(a) a.push({x:k.x,y:k.y,id:k.id,unit:k.unit,blocked:k.shield>0,left:(k.shield||0)-1,t,jump})
}
function shoot(c, p, R) {
  const plus = R.add !== undefined; if (plus) poisonTick(c, p)
  const drums = plus && R.add.drum ? p.towers.some(t => t.tier > 1 && t.branch === 'drum') : false
  if (!p.creeps.length) { for (const t of p.towers) t.cd = t.cd > 1 ? t.cd - 1 : 0; return }
  const ks = p.creeps, n = ks.length, us = ks.map(k => c.units[k.unit])
  for (const t of p.towers) {
    if (t.tier === 1) continue // 牆不出手
    t.cd -= 1; if (t.cd > 0) continue
    const S = c.stat[t.tier + t.branch], tx = t.x + 0.5, ty = t.y + 0.5
    if (plus && S.dot > 0) { venom(c, p, t, S, us, drums); continue }
    if (plus && S.chillT > 0) { chill(c, p, t, S, us); continue }
    let hit = -1, best = FAR
    for (let i = 0; i < n; i++) {
      const k = ks[i]; if (k.dist >= best || k.dead || !S.mul[us[i].cls] || (plus && dugIn(us[i], k))) continue
      const dx = k.x - tx, dy = k.y - ty; if (dx * dx + dy * dy > S.r2) continue
      best = k.dist; hit = i
    }
    if (hit < 0) { t.cd = 0; continue }
    t.cd += S.cdT
    if (plus) { zap(c, p, t, S, us, hit, drums ? 1 + boostAt(c, p.towers, t.x, t.y, t.tier) : 1); continue }
    const k = ks[hit]
    contact(p,t,k,0)
    k.hp -= S.dmg * S.mul[us[hit].cls]
    if (S.slow > 0) { k.slow = c.slow; k.slowBy = S.slow }
    if (k.hp <= 0) { k.dead = true; add(p, 'bounty', us[hit].bountyM); p.stats.kills++ }
  }
}

function zap(c, p, t, S, us, first, mul) {
  const ks = p.creeps, done = []; let i = first, amt = S.dmg * mul
  for (let h = 0; ; h++) {
    const k = ks[i]; done.push(i)
    contact(p,t,k,h)
    if (k.shield > 0) k.shield--
    else {
      k.hp -= amt * S.mul[us[i].cls]
      if (S.slow > 0) { k.slow = c.slow; k.slowBy = S.slow }
      if (k.hp <= 0) { k.dead = true; add(p, 'bounty', us[i].bountyM); p.stats.kills++ }
    }
    if (h >= S.hops) return
    let next = -1, near = S.hopR2 + 1e-9
    for (let j = 0; j < ks.length; j++) { // 最近的、還沒被這一發打過的
      const q = ks[j]; if (q.dead || q.dist >= FAR || done.includes(j) || !S.mul[us[j].cls] || dugIn(us[j], q)) continue
      const d = sq(q.x - k.x) + sq(q.y - k.y); if (d < near) { near = d; next = j }
    }
    if (next < 0) return
    i = next; amt *= S.keep
  }
}
function venom(c, p, t, S, us, drums) {
  const ks = p.creeps, tx = t.x + 0.5, ty = t.y + 0.5; let hit = -1, best = FAR, rank = 3
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i]; if (k.dead || k.dist >= FAR || !S.mul[us[i].cls] || dugIn(us[i], k)) continue
    if (sq(k.x - tx) + sq(k.y - ty) > S.r2) continue
    const r = !k.psn ? 0 : k.psn.some(q => q.uid === t.uid) ? 2 : 1
    if (r < rank || (r === rank && k.dist < best)) { rank = r; best = k.dist; hit = i }
  }
  if (hit < 0) { t.cd = 0; return }
  t.cd += S.cdT
  const k = ks[hit], mul = (drums ? 1 + boostAt(c, p.towers, t.x, t.y, t.tier) : 1) * S.mul[us[hit].cls]
  contact(p,t,k,0)
  if (k.shield > 0) { k.shield--; return }
  const old = k.psn && k.psn.find(q => q.uid === t.uid)
  if (old) { old.t = S.dotT; old.dps = S.dot * mul } else (k.psn ||= []).push({ uid: t.uid, dps: S.dot * mul, t: S.dotT })
  if (S.dmg > 0) { k.hp -= S.dmg * mul; if (k.hp <= 0) { k.dead = true; add(p, 'bounty', us[hit].bountyM); p.stats.kills++ } }
}
function chill(c, p, t, S, us) {
  const ks = p.creeps, tx = t.x + 0.5, ty = t.y + 0.5; let hit = -1, best = FAR, rank = 2
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i]; if (k.dead || k.dist >= FAR || !S.mul[us[i].cls] || dugIn(us[i], k)) continue
    if (sq(k.x - tx) + sq(k.y - ty) > S.r2) continue
    const r = k.slow > 0 ? 1 : 0
    if (r < rank || (r === rank && k.dist < best)) { rank = r; best = k.dist; hit = i }
  }
  if (hit < 0) { t.cd = 0; return }
  t.cd += S.cdT
  const k = ks[hit]; contact(p,t,k,0)
  if (k.shield > 0) { k.shield--; return }
  k.slow = S.chillT; k.slowBy = S.slow
}

function ram(s, c, p, k) {
  const R = s.rules, { w, h } = R.map, u = c.units[k.unit], sp = u.spd * (k.slow > 0 ? 1 - k.slowBy : 1) * (1 + (k.fast || 0))
  const i = cellOf(R.map, k), cx = i % w, cy = Math.floor(i / w)
  k.dist = h - 1 - cy
  if (k.slow > 0) k.slow--
  if (!p.grid[i + w]) return go(k, cx + 0.5, Math.abs(k.x - (cx + 0.5)) > 0.08 ? cy + 0.5 : cy + 1.5, sp * c.dt)
  const dx = cx + 0.5 - k.x, dy = cy + 0.5 - k.y, rate = u.siege || R.stray.siege
  if (Math.sqrt(dx * dx + dy * dy) >= R.siege.reach) return go(k, cx + 0.5, cy + 0.5, sp * c.dt)
  const ti = p.towers.findIndex(t => t.x === cx && t.y === cy + 1)
  if (ti < 0) return // 候選 B：賣掉還沒空出來的格子，等它空
  const t = p.towers[ti], max = t.valueM / 1000 * R.siege.towerHp
  t.dmg = u.smash && t.tier === 1 ? max : t.dmg + rate * c.dt
  if (t.dmg < max - 1e-9) return
  p.gaps.push({ x: t.x + 0.5, y: t.y + 0.5, tick: s.tick }); p.stats.razed++
  removeTower(s, p, ti) // 被拆不退錢（ECO-06）
  k.hp = Math.min(k.maxHp, k.hp + (t.tier >= 2 ? R.siege.healTower : R.siege.healWall) * (u.smash ? 1 : k.maxHp / R.siege.healBase))
}

const inGap = (c, gaps, k) => gaps.some(g => (k.x - g.x) * (k.x - g.x) + (k.y - g.y) * (k.y - g.y) <= c.gapR2)
function gapBefore(c, p) {
  const gaps = p.gaps.slice()
  return { gaps, list: p.creeps.filter(k => !c.units[k.unit].fly && !(c.units[k.unit].siege > 0) && !(k.went > k.limit)).map(k => [k, k.x, k.y, k.dist, inGap(c, gaps, k)]) }
}
function gapAfter(c, max, { gaps, list }) {
  let n = 0
  for (const [k, , , , was] of list) if (was && !k.dead && inGap(c, gaps, k)) n++
  for (const [k, x, y, d, was] of list) {
    if (k.dead || was || !inGap(c, gaps, k)) continue
    if (n >= max) { k.x = x; k.y = y; k.dist = d } else n++
  }
}

function clone(s) {
  const cp = v => v === null || typeof v !== 'object' ? v : ArrayBuffer.isView(v) ? v.slice() : Array.isArray(v) ? v.map(cp) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cp(x)]))
  const { rules, ...rest } = s
  return { rules, ...cp(rest) } // 規則表是凍結的，共用同一份
}
const hash = s => hashData(s, ['rules'])

__e.LEDGER = LEDGER
__e.compile = compile
__e.towerStat = towerStat
__e.newGame = newGame
__e.apply = apply
__e.quotaAt = quotaAt
__e.step = step
__e.spawnSpot = spawnSpot
__e.dugIn = dugIn
__e.boostAt = boostAt
__e.observeVolley = observeVolley
__e.clone = clone
__e.hash = hash
})(__m[14] = {});
;(function (__e) {
const memo = new WeakMap()
function kit(R) {
  let k = memo.get(R); if (k) return k
  const U = R.units, B = R.branches, ids = Object.keys(U), brs = Object.keys(B), byOpen = ids.slice().sort((a, b) => U[a].open - U[b].open)
  const classes = [...new Set(byOpen.map(u => U[u].cls))]
  const sample = Object.fromEntries(classes.map(c => [c, byOpen.find(u => U[u].cls === c)]))            // 每類最早開放的那隻，當代表
  const aids = new Set(brs.filter(b => B[b].aura > 0 || B[b].slowTime > 0))                              // 輔助塔：自己沒傷害（戰鼓、緩速），只幫別座塔
  const guns = brs.filter(b => !aids.has(b))
  const ground = new Set(guns.filter(b => ids.some(u => !U[u].fly && B[b].mul[U[u].cls] > 0)))            // 打得到地面兵的塔種
  const counter = Object.fromEntries(classes.map(c => [c, guns.reduce((a, b) => (B[b].mul[c] || 0) > (B[a].mul[c] || 0) ? b : a)]))
  const fillers = ids.filter(u => U[u].inc > 0).sort((a, b) => U[a].cost - U[b].cost).slice(0, 2)        // 最便宜的兩種增收兵：陪襯、吸火力
  const opening = ids.filter(u => U[u].open <= 0)                                                        // 開局就能送的兵
  k = { ids, brs, classes, sample, aids, ground, counter, fillers, opening, isFiller: u => fillers.includes(u) }
  memo.set(R, k); return k
}
function mainOf(R, pack) { const U = R.units, K = kit(R); return pack.slice().sort((a, b) => K.isFiller(a[0]) - K.isFiller(b[0]) || b[1] * U[b[0]].cost - a[1] * U[a[0]].cost)[0][0] }

__e.kit = kit
__e.mainOf = mainOf
})(__m[21] = {});
;(function (__e) {
const { towerStat: coreStat, compile, boostAt } = __m[14];
const { makeGrid, flow, laneCells, pathLen } = __m[13];
const { kit } = __m[21];

const stats = new WeakMap()
function towerStat(rules, tier, branch) {
  let m = stats.get(rules); if (!m) stats.set(rules, m = {})
  const b = m[branch] || (m[branch] = []); return b[tier] || (b[tier] = coreStat(rules, tier, branch))
}
const tables = { air: new Map(), eagle: new Map(), siege: new Map() } // 直線（飛兵、拆塔兵）的罩格數和牆無關，算一次就好
function straightCover(rules, kind, x, y, r2) {
  const key = (y * 64 + x) * 1000 + r2; let v = tables[kind].get(key)
  if (v === undefined) {
    const xs = kind === 'eagle' ? rules.eagleLanes : kind === 'siege' ? Array.from({ length: Math.floor(rules.map.w / 2) }, (_, i) => 2 * i + 1) : [Math.floor(rules.map.w / 2)]; let n = 0
    for (const c of xs) for (let k = 0; k < rules.map.h; k++) if ((c - x) ** 2 + (k - y) ** 2 <= r2) n++
    v = n / xs.length; tables[kind].set(key, v)
  }
  return v
}
const kindOf = u => u.lanes ? 'eagle' : u.fly ? 'air' : u.siege > 0 ? 'siege' : 'ground'

function laneOf(rules, cells) { const d = flow(rules.map, makeGrid(rules.map, cells)); return d[Math.floor(rules.map.w / 2)] < 0 ? null : { cells: laneCells(rules.map, d), len: pathLen(rules.map, d), cov: new Map() } }
function cover(rules, lane, kind, x, y, r2) {
  if (kind !== 'ground') return straightCover(rules, kind, x, y, r2)
  const key = (y * rules.map.w + x) * 100 + r2, had = lane.cov.get(key); if (had !== undefined) return had
  let n = 0; for (const c of lane.cells) { const dx = c[0] - x, dy = c[1] - y; if (dx * dx + dy * dy <= r2) n++ }
  lane.cov.set(key, n); return n
}
function uncovered(rules, lane, towers) {
  const g = towers.filter(t => t.tier > 1 && kit(rules).ground.has(t.branch)).map(t => [t.x, t.y, towerStat(rules, t.tier, t.branch).r2])
  return lane.cells.filter(c => !g.some(t => { const dx = c[0] - t[0], dy = c[1] - t[1]; return dx * dx + dy * dy <= t[2] }))
}
function reach(rules, cells, x, y, tier, branch) { const r2 = towerStat(rules, tier, branch).r2; let n = 0; for (const c of cells) if ((c[0] - x) ** 2 + (c[1] - y) ** 2 <= r2) n++; return n }
let table = { hash: '', growth: 0, m: {} }
function eff(rules, tier, branch, unit, growth) {
  if (tier < 2) return 0
  if (table.growth !== growth || table.hash !== rules.hash) table = { hash: rules.hash, growth, m: {} }
  const m = table.m[unit] || (table.m[unit] = {}), b = m[branch] || (m[branch] = [])
  if (b[tier] === undefined) {
    const S = towerStat(rules, tier, branch), u = rules.units[unit], hit = (S.dot > 0 ? .64 * S.dot * S.dotT / rules.tickRate : S.dmg) * S.mul[u.cls], hp = u.hp * growth
    b[tier] = hit > 0 ? hp / Math.ceil(hp / hit - 1e-9) / (S.cdT / rules.tickRate) : 0
  }
  return b[tier]
}
const speedOf = (rules, unit, len) => { const u = rules.units[unit]; return u.spd * (u.accel > 0 ? Math.min(u.accelMax, 1 + u.accel * len / 20) : 1) }
function absorbNew(rules, lane, x, y, tier, branch, unit, n, growth, plain) {
  const S = towerStat(rules, tier, branch), u = rules.units[unit], m = S.mul[u.cls]; if (tier < 2 || !m) return 0
  const c = cover(rules, lane, kindOf(u), x, y, S.r2); if (!c) return 0
  const hp = u.hp * growth, pass = c / speedOf(rules, unit, lane.len), shield = plain ? 0 : u.shield || 0, up = !plain && u.digDown ? Math.min(1, (u.digUp + 0.35 + 0.2 * S.cdT / rules.tickRate) / (u.digUp + u.digDown)) : 1
  const shots = (pass + n * rules.send.gap) * up / (S.cdT / rules.tickRate), per = d => hp / (Math.ceil(hp / d - 1e-9) + shield)
  if (S.dot > 0) { const T = S.dotT / rules.tickRate; return 0.64 * Math.min(shots * per((S.dmg + S.dot * T) * m), n * Math.min(hp, (S.dot * (pass + T) + S.dmg * shots / n) * m)) }
  let sum = per(S.dmg * m); const nb = Math.min(n - 1, 2 * Math.floor(Math.sqrt(S.hopR2) / (u.spd * rules.send.gap)))
  for (let h = 1, k = S.keep; h <= S.hops; h++, k *= S.keep) sum += per(S.dmg * m * k) * Math.max(0, Math.min(1, nb - h + 1)) * 0.85
  return shots * sum * (S.hops && u.cls === 'hard' ? 0.7 : 1) // 0.64、0.7：照 校正.mjs 的實測打折
}
const drumBoost = (rules, towers, x, y, tier) => rules.add && rules.add.drum && towers.some(t => t.tier > 1 && t.branch === 'drum') ? boostAt(compile(rules), towers, x, y, tier) : 0
function slowMul(rules, lane, towers, unit, n) {
  const u = rules.units[unit]; if (!rules.add || !rules.add.frost || u.fly || !(n > 0)) return 1
  const fr = towers.filter(t => t.tier > 1 && t.branch === 'frost'); if (!fr.length) return 1
  const rate = rules.tickRate, kind = kindOf(u), sp = speedOf(rules, unit, lane.len), way = (kind === 'siege' ? rules.map.h : lane.len) / sp
  let shots = 0, reach = 0, by = 0, T = 0
  for (const t of fr) { const S = towerStat(rules, t.tier, 'frost'), c = S.mul[u.cls] ? cover(rules, lane, kind, t.x, t.y, S.r2) / sp : 0; if (!c) continue; by = S.slow; T = S.chillT / rate; shots += (c + n * rules.send.gap) / (S.cdT / rate); reach += c / (1 - by) + T }
  return shots ? 1 + (kind === 'siege' ? 0.15 : 1) * by * Math.min(shots * T / n, reach, way / (1 - by)) / way : 1
}
function slowLine(rules, lane, towers, unit, q) {
  const lo = slowMul(rules, lane, towers, unit, 8), hi = slowMul(rules, lane, towers, unit, 32); if (lo === 1 && hi === 1) return q
  const f = (q[0] + 8 * q[1]) * lo, g = (q[0] + 32 * q[1]) * hi, b = Math.max(0, (g - f) / 24); return [Math.max(0, f - 8 * b), b]
}
const power = (rules, lane, towers, unit, growth, plain) => slowLine(rules, lane, towers, unit, powerRaw(rules, lane, towers, unit, growth, plain))
function powerRaw(rules, lane, towers, unit, growth, plain) {
  let a = 0, b = 0; const c = compile(rules), drums = rules.add && rules.add.drum ? towers.filter(t => t.tier > 1 && t.branch === 'drum') : [] // 先挑出戰鼓，不用每座塔都掃整個塔陣
  for (const t of towers) if (t.tier > 1) { const p = one(rules, lane, t.x, t.y, t.tier, t.branch, unit, growth, plain), k = 1 + (drums.length ? boostAt(c, drums, t.x, t.y, t.tier) : 0); a += p[0] * k; b += p[1] * k }
  return [a, b]
}
const NONE = [0, 0]
function one(rules, lane, x, y, tier, branch, unit, growth, plain) {
  if (rules.add) { // 毒、跳鏈對隻數不是直線：用 4 隻和 12 隻兩點拉一條
    const lo = absorbNew(rules, lane, x, y, tier, branch, unit, 4, growth, plain), hi = absorbNew(rules, lane, x, y, tier, branch, unit, 12, growth, plain), b = Math.max(0, (hi - lo) / 8); return hi > 0 ? [Math.max(0, hi - 12 * b), b] : NONE
  }
  const e = eff(rules, tier, branch, unit, growth); if (!e) return NONE
  const c = cover(rules, lane, kindOf(rules.units[unit]), x, y, towerStat(rules, tier, branch).r2); if (!c) return NONE
  return [e * c / speedOf(rules, unit, lane.len), e * rules.send.gap]
}
const capacity = (rules, lane, towers, unit, n, growth, plain) => { const [a, b] = powerRaw(rules, lane, towers, unit, growth, plain); return (a + b * n) * slowMul(rules, lane, towers, unit, n) }

const leakShare = x => 0.2 * Math.log(1 + Math.exp((1 - x) / 0.2))
function sharesOf(rules, loads) {
  const over = z => z > 0 ? z * leakShare(1 / z) : 0, out = {}; let sum = 0
  for (const [u, use] of loads.slice().sort((a, b) => rules.units[b[0]].spd - rules.units[a[0]].spd)) { out[u] = Math.min(1, (over(sum + use) - over(sum)) / Math.max(1e-9, use)); sum += use }
  return out
}

__e.towerStat = towerStat
__e.straightCover = straightCover
__e.kindOf = kindOf
__e.laneOf = laneOf
__e.cover = cover
__e.uncovered = uncovered
__e.reach = reach
__e.eff = eff
__e.speedOf = speedOf
__e.drumBoost = drumBoost
__e.slowMul = slowMul
__e.slowLine = slowLine
__e.power = power
__e.powerRaw = powerRaw
__e.one = one
__e.capacity = capacity
__e.leakShare = leakShare
__e.sharesOf = sharesOf
})(__m[22] = {});
;(function (__e) {
const { checkCell, makeGrid, flow, pathLen } = __m[13];
const { laneOf, cover } = __m[22];

const plans = new Map()
function planOf(rules) {
  const m = rules.map, key = m.w + 'x' + m.h; let p = plans.get(key); if (p) return p
  const rows = []
  for (let y = m.spawnRows, i = 0; y < m.h - m.leakRows; y += 2, i++) { const gap = i % 2 ? 0 : m.w - 1, cells = []; for (let x = 0; x < m.w; x++) if (x !== gap) cells.push([x, y]); rows.push({ i, y, gap, cells }) }
  const full = laneOf(rules, rows.flatMap(r => r.cells.map(([x, y]) => ({ x, y })))), mid = Math.floor(m.w / 2), r2 = rules.towers[3].range ** 2
  for (const r of rows) r.reach = cover(rules, full, 'ground', mid, r.y, r2)
  const best = rows.slice().sort((a, b) => b.reach - a.reach || Math.abs(a.y - m.h / 2) - Math.abs(b.y - m.h / 2))[0]
  p = { rows, first: best.i, cells: new Set(rows.flatMap(r => r.cells.map(c => c[1] * m.w + c[0]))) }
  plans.set(key, p); return p
}

function openRows(rules, towers) {
  const plan = planOf(rules), w = rules.map.w, has = new Set(towers.map(t => t.y * w + t.x)), miss = plan.rows.map(r => r.cells.filter(([x, y]) => !has.has(y * w + x)))
  const full = i => miss[i] && miss[i].length <= 2, any = i => miss[i] && miss[i].length < plan.rows[i].cells.length, busy = plan.rows.some((_, i) => any(i) && !full(i)), out = []
  plan.rows.forEach((row, i) => {
    if (!miss[i].length || !(i === plan.first || any(i) || !busy && (full(i - 1) || full(i + 1)))) return
    const next = [i + 1, i - 1].find(k => miss[k] && !any(k)) // 單獨一排只多 5 格，兩排交錯多 15 格，所以也試算「連下一排」
    out.push({ row, missing: miss[i], started: any(i), next: next === undefined ? [] : miss[next] })
  })
  return out
}

function nextCell(rules, grid, walkers, missing) {
  const m = rules.map, mid = Math.floor(m.w / 2); let best = null
  for (const [x, y] of missing) {
    if (checkCell(m, grid, walkers, x, y)) continue
    grid[y * m.w + x] = 1; const len = pathLen(m, flow(m, grid)); grid[y * m.w + x] = 0
    const s = len * 100 - Math.abs(x - mid); if (!best || s > best.s) best = { s, x, y }
  }
  return best && [best.x, best.y]
}
const gridOf = (rules, towers) => makeGrid(rules.map, towers)

__e.planOf = planOf
__e.openRows = openRows
__e.nextCell = nextCell
__e.gridOf = gridOf
})(__m[23] = {});
;(function (__e) {
const { compile, spawnSpot, boostAt, dugIn } = __m[14];
const { flow, nextIndex, cellOf, pathLen } = __m[13];
const FAR = 1e9, sq = v => v * v
const add = (p, kind, m) => { p.goldM += m; p.ledger[kind] += m }
const relane = (s, p) => { p.dist = flow(s.rules.map, p.grid) }
function removeTower(s, p, i) { const t = p.towers[i]; p.grid[t.y * s.rules.map.w + t.x] = 0; p.towers.splice(i, 1); relane(s, p) }
const nexts = new WeakMap() // 距離場 → 每格的下一格
function nextOf(map, dist) {
  let n = nexts.get(dist); if (n) return n
  n = new Int16Array(dist.length); for (let i = 0; i < n.length; i++) n[i] = nextIndex(map, dist, i)
  nexts.set(dist, n); return n
}
const drumsOf = new WeakMap() // 一方 → 每座塔的倍率；塔只會變少，所以看座數就知道要不要重算
function boosts(c, p) {
  let b = drumsOf.get(p); if (b && b.length === p.towers.length) return b
  const any = p.towers.some(t => t.tier > 1 && t.branch === 'drum')
  b = p.towers.map(t => any ? 1 + boostAt(c, p.towers, t.x, t.y, t.tier) : 1); drumsOf.set(p, b); return b
}
let X = new Float64Array(256), Y = new Float64Array(256), D = new Float64Array(256), I = new Int32Array(256), at = new Int32Array(256)

function step(s) {
  if (s.over) return s
  const c = compile(s.rules), R = s.rules
  s.tick++
  if (s.tick >= c.wave + c.lag && (s.tick - c.lag) % c.wave === 0) for (const p of s.p) add(p, 'income', Math.floor(p.incomeM * c.payPm / 1000))
  if (s.tick % c.wave === 0 && s.tick >= c.growFrom) s.esc *= R.wave.grow
  for (let i = 0; i < 2; i++) release(s, c, s.p[i], s.p[1 - i])
  const lost = [0, 0], stolen = [0, 0]
  for (let i = 0; i < 2; i++) lane(s, c, s.p[i], s.p[1 - i], i, lost, stolen)
  for (let i = 0; i < 2; i++) s.p[i].lives = Math.max(0, s.p[i].lives - lost[i] + stolen[i])
  const dead = s.p.map(p => p.lives <= 0)
  if (dead[0] || dead[1]) { s.over = true; s.winner = dead[0] && dead[1] ? -1 : dead.indexOf(false) }
  return s
}

function release(s, c, from, to) {
  if (!from.queue.length || s.tick < from.nextOut) return
  const unit = from.queue.shift(), hp = c.units[unit].hp * s.esc
  from.nextOut = s.tick + c.gap
  const k = { id: to.nextCreep++, unit, x: spawnSpot(s.rules, s.seed, s.tick, unit), y: 0.5, hp, maxHp: hp, slow: 0, slowBy: 0, walked: 0, dist: FAR, dead: false, shield: undefined, age: undefined, psn: undefined, fast: undefined, went: undefined, limit: undefined }
  if (c.units[unit].shield > 0) k.shield = c.units[unit].shield
  if (c.units[unit].downT > 0) k.age = 0 // 遁地鼠：出生後第幾 tick，算在地上還是地下
  if (s.rules.stray.mul > 0) { k.went = 0; k.limit = pathLen(s.rules.map, to.dist) * s.rules.stray.mul + s.rules.stray.add } // 候選 C
  to.creeps.push(k)
  const sec = Math.floor(s.tick / s.rules.tickRate), last = to.seen[to.seen.length - 1]
  if (last && last[0] === sec && last[1] === unit) last[2]++; else to.seen.push([sec, unit, 1])
}

function lane(s, c, p, o, side, lost, stolen) {
  const R = s.rules, { w, h } = R.map, dt = c.dt
  if (p.gaps.length) p.gaps = p.gaps.filter(g => s.tick - 1 - g.tick <= c.gapTime)
  if (c.ghost > 0 && p.ghosts.length && s.tick - p.ghosts[0].tick >= c.ghost) {
    while (p.ghosts.length && s.tick - p.ghosts[0].tick >= c.ghost) p.grid[p.ghosts.shift().i] = 0
    relane(s, p)
  }
  const held = p.gaps.length && R.gap.max > 0 ? gapBefore(c, p) : null
  const rams = [], horns = s.rules.add && s.rules.add.horn ? p.creeps.filter(k => c.units[k.unit].haste > 0).map(k => ({ x: k.x, y: k.y, u: c.units[k.unit] })) : NONE
  if (horns.length) for (const k of p.creeps) k.fast = hasteOf(c, horns, k) // 用這個 tick 開始時的位置，和先後無關；不疊、號手不受影響
  const next = nextOf(R.map, p.dist)
  for (const k of p.creeps) {
    const u = c.units[k.unit]
    if ((u.siege > 0 || k.went > k.limit) && Math.floor(k.y) < h - 1) { rams.push(k); continue } // 拆塔兵在塔打完之後才走（UNT-05）
    let sp = u.spd * (k.slow > 0 ? 1 - k.slowBy : 1)
    if (horns.length) sp *= 1 + k.fast
    if (k.age !== undefined) k.age++
    if (u.accel > 0) sp *= Math.min(u.accelMax, 1 + u.accel * k.walked / 10)
    if (k.slow > 0) k.slow--
    if (u.fly) { k.y += sp * dt; k.dist = h - k.y }
    else {
      const i = cellOf(R.map, k), j = next[i], cx = i % w, cy = Math.floor(i / w)
      let tx = k.x, ty = k.y + 1
      if (j >= 0) { // 先回到本格中心線再轉彎
        const nx = j % w, ny = Math.floor(j / w), off = nx !== cx ? Math.abs(k.y - (cy + 0.5)) : Math.abs(k.x - (cx + 0.5))
        if (off > 0.08) { tx = cx + 0.5; ty = cy + 0.5 } else { tx = nx + 0.5; ty = ny + 0.5 }
      }
      go(k, tx, ty, sp * dt)
      k.dist = p.dist[i] >= 0 ? p.dist[i] : 99
    }
    if (u.accel > 0) k.walked += sp * dt
    if (k.limit !== undefined) k.went += sp * dt
    if (k.y >= h - 0.5) {
      k.dead = true; p.stats.leaks++; lost[side] += u.leak
      if (u.steal) { stolen[1 - side] += u.leak; o.stats.steals += u.leak }
    }
  }
  shoot(c, p, R)
  if (horns.length) for (const k of p.creeps) if (!(c.units[k.unit].siege > 0)) k.fast = undefined
  p.creeps = p.creeps.filter(k => !k.dead)
  for (const k of rams) { if (!k.dead) ram(s, c, p, k); k.fast = undefined }
  if (held) gapAfter(c, R.gap.max, held)
}

const NONE = Object.freeze([])
function hasteOf(c, horns, k) {
  if (c.units[k.unit].haste > 0) return 0
  let best = 0
  for (const h of horns) if (h.u.haste > best && sq(h.x - k.x) + sq(h.y - k.y) <= h.u.hasteR2) best = h.u.haste
  return best
}
function poisonTick(c, p) {
  for (const k of p.creeps) {
    if (!k.psn || k.dead) continue
    for (const q of k.psn) { k.hp -= q.dps * c.dt; q.t-- }
    k.psn = k.psn.filter(q => q.t > 0); if (!k.psn.length) k.psn = undefined
    if (k.hp <= 0) { k.dead = true; add(p, 'bounty', c.units[k.unit].bountyM); p.stats.kills++ }
  }
}

function go(k, tx, ty, m) {
  const dx = tx - k.x, dy = ty - k.y, l = Math.sqrt(dx * dx + dy * dy) || 1, d = Math.min(l, m)
  k.x += dx / l * d; k.y += dy / l * d
}

function shoot(c, p, R) {
  const plus = R.add !== undefined; if (plus) poisonTick(c, p)
  const ts = p.towers, ks = p.creeps, n = ks.length
  if (!n) { for (const t of ts) t.cd = t.cd > 1 ? t.cd - 1 : 0; return }
  const mul = plus && R.add.drum ? boosts(c, p) : null, us = new Array(n)
  if (n > X.length) { const z = n * 2; X = new Float64Array(z); Y = new Float64Array(z); D = new Float64Array(z); I = new Int32Array(z); at = new Int32Array(z) }
  let m = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < n; i++) {
    const k = ks[i], u = us[i] = c.units[k.unit]; if (k.dead || k.dist >= FAR || (plus && dugIn(u, k))) continue
    const x = k.x, y = k.y; X[m] = x; Y[m] = y; D[m] = k.dist; I[m] = i; at[i] = m++
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
  }
  for (let j = 0; j < ts.length; j++) {
    const t = ts[j]; if (t.tier === 1) continue // 牆不出手
    t.cd -= 1; if (t.cd > 0) continue
    const S = c.stat[t.tier + t.branch], tx = t.x + 0.5, ty = t.y + 0.5, r2 = S.r2
    const gx = tx < x0 ? x0 - tx : tx > x1 ? tx - x1 : 0, gy = ty < y0 ? y0 - ty : ty > y1 ? ty - y1 : 0
    if (!m || gx * gx + gy * gy > r2) { t.cd = 0; continue } // 最近的兵都搆不到
    if (plus && S.dot > 0) { venom(c, p, t, S, us, mul ? mul[j] : 1, m); continue }
    if (plus && S.chillT > 0) { chill(p, t, S, us, m); continue }
    const M = S.mul; let hit = -1, best = FAR
    for (let a = 0; a < m; a++) {
      const d = D[a]; if (d >= best) continue
      const dx = X[a] - tx, dy = Y[a] - ty; if (dx * dx + dy * dy > r2) continue
      const i = I[a]; if (!M[us[i].cls]) continue
      best = d; hit = i
    }
    if (hit < 0) { t.cd = 0; continue }
    t.cd += S.cdT
    if (plus) { zap(c, p, t, S, us, hit, mul ? mul[j] : 1); continue }
    const k = ks[hit]
    k.hp -= S.dmg * M[us[hit].cls]
    if (S.slow > 0) { k.slow = c.slow; k.slowBy = S.slow }
    if (k.hp <= 0) { k.dead = true; D[at[hit]] = FAR; add(p, 'bounty', us[hit].bountyM); p.stats.kills++ }
  }
}

function zap(c, p, t, S, us, first, mul) {
  const ks = p.creeps, done = []; let i = first, amt = S.dmg * mul
  for (let h = 0; ; h++) {
    const k = ks[i]; done.push(i)
    if (k.shield > 0) k.shield--
    else {
      k.hp -= amt * S.mul[us[i].cls]
      if (S.slow > 0) { k.slow = c.slow; k.slowBy = S.slow }
      if (k.hp <= 0) { k.dead = true; D[at[i]] = FAR; add(p, 'bounty', us[i].bountyM); p.stats.kills++ }
    }
    if (h >= S.hops) return
    let next = -1, near = S.hopR2 + 1e-9
    for (let j = 0; j < ks.length; j++) { // 最近的、還沒被這一發打過的
      const q = ks[j]; if (q.dead || q.dist >= FAR || done.includes(j) || !S.mul[us[j].cls] || dugIn(us[j], q)) continue
      const d = sq(q.x - k.x) + sq(q.y - k.y); if (d < near) { near = d; next = j }
    }
    if (next < 0) return
    i = next; amt *= S.keep
  }
}
function chill(p, t, S, us, m) {
  const ks = p.creeps, tx = t.x + 0.5, ty = t.y + 0.5, M = S.mul; let hit = -1, best = FAR, rank = 2
  for (let a = 0; a < m; a++) {
    const d = D[a]; if (d >= FAR) continue
    const dx = X[a] - tx, dy = Y[a] - ty; if (dx * dx + dy * dy > S.r2) continue
    const i = I[a]; if (!M[us[i].cls]) continue
    const r = ks[i].slow > 0 ? 1 : 0
    if (r < rank || (r === rank && d < best)) { rank = r; best = d; hit = i }
  }
  if (hit < 0) { t.cd = 0; return }
  t.cd += S.cdT
  const k = ks[hit]
  if (k.shield > 0) { k.shield--; return }
  k.slow = S.chillT; k.slowBy = S.slow
}
function venom(c, p, t, S, us, boost, m) {
  const ks = p.creeps, tx = t.x + 0.5, ty = t.y + 0.5; let hit = -1, best = FAR, rank = 3
  const M = S.mul
  for (let a = 0; a < m; a++) {
    const d = D[a]; if (d >= FAR) continue
    const dx = X[a] - tx, dy = Y[a] - ty; if (dx * dx + dy * dy > S.r2) continue
    const i = I[a], k = ks[i]; if (!M[us[i].cls]) continue
    const r = !k.psn ? 0 : k.psn.some(q => q.uid === t.uid) ? 2 : 1
    if (r < rank || (r === rank && d < best)) { rank = r; best = d; hit = i }
  }
  if (hit < 0) { t.cd = 0; return }
  t.cd += S.cdT
  const k = ks[hit], mul = boost * S.mul[us[hit].cls]
  if (k.shield > 0) { k.shield--; return }
  const old = k.psn && k.psn.find(q => q.uid === t.uid)
  if (old) { old.t = S.dotT; old.dps = S.dot * mul } else (k.psn ||= []).push({ uid: t.uid, dps: S.dot * mul, t: S.dotT })
  if (S.dmg > 0) { k.hp -= S.dmg * mul; if (k.hp <= 0) { k.dead = true; D[at[hit]] = FAR; add(p, 'bounty', us[hit].bountyM); p.stats.kills++ } }
}

function ram(s, c, p, k) {
  const R = s.rules, { w, h } = R.map, u = c.units[k.unit], sp = u.spd * (k.slow > 0 ? 1 - k.slowBy : 1) * (1 + (k.fast || 0))
  const i = cellOf(R.map, k), cx = i % w, cy = Math.floor(i / w)
  k.dist = h - 1 - cy
  if (k.slow > 0) k.slow--
  if (!p.grid[i + w]) return go(k, cx + 0.5, Math.abs(k.x - (cx + 0.5)) > 0.08 ? cy + 0.5 : cy + 1.5, sp * c.dt)
  const dx = cx + 0.5 - k.x, dy = cy + 0.5 - k.y, rate = u.siege || R.stray.siege
  if (Math.sqrt(dx * dx + dy * dy) >= R.siege.reach) return go(k, cx + 0.5, cy + 0.5, sp * c.dt)
  const ti = p.towers.findIndex(t => t.x === cx && t.y === cy + 1)
  if (ti < 0) return // 候選 B：賣掉還沒空出來的格子，等它空
  const t = p.towers[ti], max = t.valueM / 1000 * R.siege.towerHp
  t.dmg = u.smash && t.tier === 1 ? max : t.dmg + rate * c.dt
  if (t.dmg < max - 1e-9) return
  p.gaps.push({ x: t.x + 0.5, y: t.y + 0.5, tick: s.tick }); p.stats.razed++
  removeTower(s, p, ti) // 被拆不退錢（ECO-06）
  k.hp = Math.min(k.maxHp, k.hp + (t.tier >= 2 ? R.siege.healTower : R.siege.healWall) * (u.smash ? 1 : k.maxHp / R.siege.healBase))
}

const inGap = (c, gaps, k) => gaps.some(g => (k.x - g.x) * (k.x - g.x) + (k.y - g.y) * (k.y - g.y) <= c.gapR2)
function gapBefore(c, p) {
  const gaps = p.gaps.slice()
  return { gaps, list: p.creeps.filter(k => !c.units[k.unit].fly && !(c.units[k.unit].siege > 0) && !(k.went > k.limit)).map(k => [k, k.x, k.y, k.dist, inGap(c, gaps, k)]) }
}
function gapAfter(c, max, { gaps, list }) {
  let n = 0
  for (const [k, , , , was] of list) if (was && !k.dead && inGap(c, gaps, k)) n++
  for (const [k, x, y, d, was] of list) {
    if (k.dead || was || !inGap(c, gaps, k)) continue
    if (n >= max) { k.x = x; k.y = y; k.dist = d } else n++
  }
}


__e.step = step
})(__m[24] = {});
;(function (__e) {
const { makeRules } = __m[12];
const { newGame } = __m[14];
const { step } = __m[24];
const { makeGrid, flow } = __m[13];

const cache = new Map()
function sandboxRules(rules, rate) {
  const key = rules.hash + ':' + rate; let r = cache.get(key)
  if (!r) { r = makeRules({ ...rules.overrides, tickRate: rate }); cache.set(key, r) }
  return r
}
const blankSide = { goldM: 0, lives: 1e6 }

function simulate(rules, rate, lanes, growth, maxSec) {
  const R = sandboxRules(rules, rate), s = newGame(R, 7); s.esc = growth
  let id = 1
  lanes.forEach((L, i) => {
    const p = s.p[i], o = s.p[1 - i]; Object.assign(p, blankSide)
    p.towers = (L.towers || []).map((t, k) => { const value = t.maxHp / R.siege.towerHp * 1000; return { uid: k + 1, x: t.x, y: t.y, tier: t.tier, branch: t.branch, valueM: value, cd: 0, dmg: t.maxHp - t.hp, tick: 0 } })
    p.grid = makeGrid(R.map, p.towers); p.dist = flow(R.map, p.grid)
    p.creeps = (L.creeps || []).map(c => ({ id: id++, unit: c.unit, x: c.x, y: c.y, hp: c.hp, maxHp: c.maxHp, slow: 0, slowBy: 0, walked: 0, dist: 1e9, dead: false, shield: c.shield, age: c.age !== undefined ? Math.round(c.age * rate / rules.tickRate) : undefined, psn: c.psn ? c.psn.map(q => ({ ...q, uid: -q.uid - 1, t: Math.max(1, Math.round(q.t * rate / rules.tickRate)) })) : undefined, fast: undefined, went: undefined, limit: undefined }))
    o.queue = (L.wave || []).slice(); if (L.now) o.nextOut = 0 // now＝馬上開始放，不套開局的準備時間
  })
  const end = maxSec * rate, need = () => s.p[0].creeps.length || s.p[1].creeps.length || s.p[0].queue.length || s.p[1].queue.length
  const all = s.p.map(p => p.creeps.slice()), last = s.p.map(p => p.nextCreep)
  while (s.tick < end && need()) { step(s); s.p.forEach((p, i) => { if (p.nextCreep > last[i]) { last[i] = p.nextCreep; const k = p.creeps[p.creeps.length - 1]; if (k) all[i].push(k) } }) }
  return s.p.map((p, i) => ({ lost: (lanes[i].towers || []).reduce((n, t) => n + t.maxHp / R.siege.towerHp, 0) - p.towers.reduce((n, t) => n + t.valueM / 1000, 0), absorbed: all[i].reduce((n, k) => n + k.maxHp - Math.max(0, k.hp), 0), leaks: 1e6 - p.lives, out: p.stats.leaks, kills: p.stats.kills, razed: p.stats.razed, left: p.creeps.length }))
}

__e.sandboxRules = sandboxRules
__e.simulate = simulate
})(__m[25] = {});
;(function (__e) {
const { capacity, laneOf } = __m[22];
const { simulate } = __m[25];
const { kit } = __m[21];

const WAVE = 10 // 10 秒內來的算一波

function watch(mem, v) {
  const U = v.rules.units, m = mem.watch || (mem.watch = { i: 0, list: [], max: {}, gold: 0, top: [], leaked: {}, on: new Map(), lives: v.me.lives })
  if (m.i > 0) m.i-- // 最後一筆的隻數可能還在加
  m.list.length = Math.min(m.list.length, m.i)
  for (; m.i < v.seen.length; m.i++) {
    m.list.push(v.seen[m.i]); const now = v.seen[m.i], n = {}; let gold = 0
    for (let k = m.list.length - 1; k >= 0 && now.sec - m.list[k].sec < WAVE; k--) { const e = m.list[k]; n[e.unit] = (n[e.unit] || 0) + e.n; gold += e.n * U[e.unit].cost }
    for (const u in n) m.max[u] = Math.max(m.max[u] || 0, n[u])
    if (gold >= m.gold) { m.gold = gold; m.top = Object.entries(n) }
  }
  const now = new Map(v.incoming.map(c => [c.id, c])); let lost = m.lives - v.me.lives
  if (lost > 0) for (const c of [...m.on.values()].filter(c => !now.has(c.id)).sort((a, b) => b.y - a.y)) { if (lost <= 0) break; lost -= U[c.unit].leak; m.leaked[c.unit] = v.t }
  m.on = now; m.lives = v.me.lives
  return m
}

function scenarios(mem, v, cfg, fears) {
  const R = v.rules, U = R.units, m = mem.watch, out = [], K = kit(R)
  for (const u of K.opening) out.push({ pack: [[u, Math.floor(R.start.gold / U[u].cost)]], w: 1, from: '開局' }) // 公開的開局金能買的
  for (const u in m.max) { // 對手派什麼補什麼：量＝看過最大一波（低分的只算剛漏過的）
    if (!(cfg.cover > 0) || (!cfg.bySeen && !(m.leaked[u] !== undefined && v.t - m.leaked[u] < cfg.sore))) continue
    out.push({ pack: [[u, Math.max(1, m.max[u] * cfg.cover)]], w: 1, from: cfg.bySeen ? '看過' : '漏過' })
  }
  if (cfg.bySeen && m.top.length > 1 && cfg.cover > 0) out.push({ pack: m.top.map(([u, n]) => [u, Math.max(1, n * cfg.cover)]), w: 1, from: '最大一波' })
  for (const f of fears || []) out.push({ pack: f.pack, w: 1, from: '推估' })
  for (const f of out) f.total = f.pack.reduce((s, p) => s + p[1], 0)
  return out
}

function calibrate(mem, v, cfg, unitA, unitB, real) {
  const R = v.rules, K = mem.calib || (mem.calib = { me: {}, opp: {} }), jobs = [['me', v.me.towers, real ? null : unitA], ['opp', v.opp.towers, unitB]]
  const lanes = jobs.map(([, towers, unit]) => {
    if (!unit) return { towers: [], n: 0 }
    const lane = laneOf(R, towers), hp = R.units[unit].hp * v.growth; let n = 8
    for (let k = 0; k < 3; k++) n = Math.min(cfg.simMax, Math.max(3, Math.ceil(1.6 * capacity(R, lane, towers, unit, n, v.growth) / hp)))
    return { towers, wave: Array(n).fill(unit), n, full: n * hp, guess: capacity(R, lane, towers, unit, n, v.growth), unit }
  })
  if (real) lanes[0] = { towers: v.me.towers, creeps: v.incoming }
  const r = simulate(R, cfg.simRate, lanes, v.growth, cfg.simSec)
  jobs.forEach(([side, , unit], i) => {
    const L = lanes[i]; if (!unit || !(L.guess > 0)) return
    ;((mem.raze || (mem.raze = { me: {}, opp: {} }))[side])[unit] = { n: L.n, lost: Math.max(0, r[i].lost) }
    const got = r[i].absorbed, all = r[i].out === 0 // 全殺光＝只知道下限
    const k = all ? Math.max(K[side][unit] || 1, L.full / L.guess) : got / L.guess
    K[side][unit] = Math.min(4, Math.max(0.1, K[side][unit] === undefined ? k : K[side][unit] * 0.4 + k * 0.6))
  })
  return real ? r[0].leaks : 0
}
const razeOf = (mem, side, pack) => { const m = mem.raze && mem.raze[side]; return m ? pack.reduce((s, [u, n]) => s + (m[u] ? m[u].lost * Math.min(1, (n / m[u].n) ** 1.5) : 0), 0) : 0 }
const calibOf = (mem, side, unit) => (mem.calib && mem.calib[side][unit]) || 1

__e.watch = watch
__e.scenarios = scenarios
__e.calibrate = calibrate
__e.razeOf = razeOf
__e.calibOf = calibOf
})(__m[26] = {});
;(function (__e) {
const { canUse } = __m[12];
const { quotaAt } = __m[14];
const { laneOf, power, sharesOf } = __m[22];
const { calibOf } = __m[26];
const { kit, mainOf } = __m[21];
const { simulate } = __m[25];

function packs(R, gold, quota, parts, { special = true, second = true } = {}) {
  const U = R.units, K = kit(R), ids = K.ids.filter(u => quota(u) > 0 && (special || U[u].inc > 0)), fill = K.fillers.slice().reverse(), out = []
  for (const a of ids) {
    if (K.isFiller(a)) continue
    for (const part of parts) {
      const n = Math.min(quota(a), Math.floor(gold * part / U[a].cost)); if (n < 1) continue
      const rest = gold - n * U[a].cost
      for (const b of second ? [null, ...ids] : [null]) {
        if (b === a) continue; const m = b ? Math.min(quota(b), Math.floor(rest / U[b].cost)) : 0; if (b && m < 1) continue
        const p = b ? [[a, n], [b, m]] : [[a, n]]; let left = rest - (b ? m * U[b].cost : 0)
        for (const f of fill) if (f !== b && quota(f) > 0) { const q = Math.min(quota(f), Math.floor(left / U[f].cost)); if (q > 0) { p.push([f, q]); left -= q * U[f].cost } }
        out.push(p)
      }
    }
  }
  return out
}
function hurt(mem, v, board, pack) {
  const U = v.rules.units, N = pack.reduce((s, p) => s + p[1], 0); const loads = []
  for (const [u, n] of pack) { const [a, b] = board[u] || (board[u] = power(v.rules, board.lane, v.me.towers, u, v.growth)); loads.push([u, n * U[u].hp * v.growth / Math.max(1e-6, (a + b * N) * calibOf(mem, 'me', u))]) }
  const share = sharesOf(v.rules, loads); return pack.reduce((s, [u, n]) => s + n * U[u].leak * (U[u].steal ? 2 : 1) * share[u], 0)
}
const marchOrder = (rules, pack) => pack.slice().sort((a, b) => (rules.units[b[0]].siege > 0) - (rules.units[a[0]].siege > 0) || rules.units[a[0]].spd - rules.units[b[0]].spd)
const wave = (rules, pack) => marchOrder(rules, pack).flatMap(([u, n]) => Array(Math.round(n)).fill(u))

function rankFears(mem, v, gold, income, look, cfg) {
  const R = v.rules, board = { lane: laneOf(R, v.me.towers) }, best = new Map()
  for (const k of look > 0 ? [0, look] : [0]) {
    const soon = k * R.wave.every, g = gold + k * income * R.pay.mul, quota = u => R.units[u].open > v.t + soon || !canUse(R, u, 1 - v.side) ? 0 : quotaAt(R, v.tick, Math.round(income * 1000), u)
    for (const pack of packs(R, g, quota, [0.5, 1], { second: false })) { const leaks = hurt(mem, v, board, pack), main = mainOf(R, pack), had = best.get(main); if (!had || leaks > had.leaks) best.set(main, { main, pack, leaks }) }
  }
  const list = [...best.values()].sort((a, b) => b.leaks - a.leaks), test = list.slice(0, cfg.fears * 3)
  for (let i = 0; i < test.length; i += 2) {
    const two = test.slice(i, i + 2), r = simulate(R, cfg.simRate, [0, 1].map(j => two[j] ? { towers: v.me.towers, wave: wave(R, two[j].pack) } : {}), v.growth, cfg.strikeSec)
    two.forEach((f, j) => { f.leaks = r[j].leaks + (cfg.press ? r[j].lost * (mem.mine || 0) : 0) })
  }
  return test.sort((a, b) => b.leaks - a.leaks)
}

__e.packs = packs
__e.hurt = hurt
__e.marchOrder = marchOrder
__e.wave = wave
__e.rankFears = rankFears
})(__m[27] = {});
;(function (__e) {
const { isFull } = __m[12];
const { quotaAt } = __m[14];
const { canUse } = __m[12];
const { capacity, laneOf, one, sharesOf } = __m[22];
const { simulate } = __m[25];
const { calibOf, razeOf } = __m[26];
const { kit, mainOf } = __m[21];
const { packs, wave } = __m[27];

function oppBoard(v, towers = v.opp.towers) { return { lane: laneOf(v.rules, towers), towers } }
function capOf(mem, v, B, u, n, cfg) {
  const key = u + n; if (B[key] !== undefined) return B[key]
  const k = 'avg' + n; if (cfg.aim < 1 && B[k] === undefined) { const us = Object.values(kit(v.rules).sample); B[k] = us.reduce((s, x) => s + capacity(v.rules, B.lane, B.towers, x, n, v.growth), 0) / us.length }
  const real = cfg.aim > 0 ? capacity(v.rules, B.lane, B.towers, u, n, v.growth) * calibOf(mem, 'opp', u) * ((mem.misread && mem.misread[u]) || 1) : 0
  let avg = B[k]
  if (cfg.aim < 1 && (v.rules.units[u].shield || v.rules.units[u].digDown)) { // 能力寫在說明上，誰都知道：平均值再乘「有能力÷沒能力」
    const plain = capacity(v.rules, B.lane, B.towers, u, n, v.growth, true); if (plain > 0) avg *= capacity(v.rules, B.lane, B.towers, u, n, v.growth) / plain
  }
  return B[key] = cfg.aim * real + (cfg.aim < 1 ? (1 - cfg.aim) * avg : 0)
}
function worth(mem, v, B, pack, cfg, V, measured, razed) {
  const U = v.rules.units; const loads = []; let cost = 0, eco = 0; const total = pack.reduce((s, p) => s + p[1], 0), horn = pack.find(p => U[p[0]].haste), hurry = u => horn && !U[u].haste ? 1 + U[horn[0]].haste * (U[u].spd <= 2.2 ? 0.8 : 0.3) : 1 // 號手讓同隊少挨打
  const dig = pack.some(p => U[p[0]].digDown), body = dig ? pack.reduce((q, p) => q + p[1] * U[p[0]].hp, 0) : 0
  const mixed = (u, n) => { if (!U[u].digDown) return 1; const k = 'dig' + u + total; if (B[k] === undefined) { const p = capacity(v.rules, B.lane, B.towers, u, total, v.growth, true); B[k] = p > 0 ? Math.max(1, capacity(v.rules, B.lane, B.towers, u, total, v.growth) / p) : 1 } return (1 + (B[k] - 1) * n * U[u].hp / body) / B[k] } // 鑽地時塔會改打同隊的別人，只有自己占隊伍血量的那幾成真的省到
  for (const [u, n] of pack) { loads.push([u, n * U[u].hp * v.growth / Math.max(1e-6, capOf(mem, v, B, u, total, cfg) * mixed(u, n) / hurry(u))]); cost += n * U[u].cost; eco += n * U[u].inc }
  const share = sharesOf(v.rules, loads), deep = sharesOf(v.rules, loads.map(([u, use]) => [u, use / cfg.near])); let leaks = 0, bounty = 0, scare = 0
  for (const [u, n] of pack) { leaks += n * U[u].leak * share[u] * (U[u].steal ? 1 + cfg.steal : 1); bounty += n * U[u].bounty * (1 - share[u]); scare += n * U[u].leak * deep[u] }
  if (measured !== undefined) leaks = measured
  const broke = V.raze ? (razed !== undefined ? razed : razeOf(mem, 'opp', pack)) : 0 // 拆掉對方多少金的塔；逼他補防的錢已經算在 scare，不再加
  const net = cost * (1 - v.rules.send.refund), lives = Math.min(leaks, v.opp.lives), kill = leaks >= v.opp.lives ? cfg.finish : 0
  const fright = Math.min(scare, v.opp.lives) * V.opp * cfg.scare, forced = V.force ? Math.min(fright, net * V.force) : fright
  const value = eco * V.inc + lives * V.opp + kill * V.opp + forced - bounty * cfg.bounty + broke * (V.raze || 0)
  return { pack, cost, leaks, broke, value, ratio: value / net }
}
function bestStrike(mem, v, B, cfg, V, gold, idle, { dodge = null, waves = cfg.waves + cfg.mass, dry = false } = {}) {
  const share = cfg.mass ? Math.min(cfg.saveShare, 1 - cfg.dues) : cfg.saveShare // 每次入帳先留一份給增收兵，存得下的就少那一份
  const R = v.rules, U = R.units, K = kit(R), pay = v.me.income * R.pay.mul, min = pay * cfg.burst, all = []
  const ahead = V.raze ? v.me.queue : [], delay = ahead.length * R.send.gap // 已在排的隊伍會走在這一波前面，要等它放完（存錢時增收兵會一直補上，所以每種等法都算一樣長）
  for (let k = 0; k <= waves; k++) {
    const g = gold + k * pay * share; if (g < min) continue
    const quota = k ? u => U[u].open > v.t || !canUse(R, u, v.side) ? 0 : quotaAt(R, v.tick, Math.round(v.me.income * 1000), u) : u => v.me.quota[u]
    for (const p of packs(R, g, quota, cfg.parts, { special: cfg.special })) {
      const main = mainOf(R, p); if (dodge && U[main].cls === dodge) continue
      const w = worth(mem, v, B, p, cfg, V); if (w.cost < min) continue
      const big = p.reduce((s, [u, n]) => s + (K.isFiller(u) ? 0 : n * U[u].cost), 0); if (big < w.cost / 2) continue
      w.wait = k; w.main = main; w.late = Math.exp(-(k * R.wave.every + delay) * idle * cfg.impatience); w.score = w.ratio * w.late; all.push(w)
    }
  }
  all.sort((a, b) => b.score - a.score)
  if (!dry) mem.tried = { t: v.t, n: all.length, top: [] } // 給 check/mirror.mjs 看為什麼沒出擊，不影響決策
  if (!cfg.real || dry || !all.length) return all[0] || null
  const top = [], seen = new Set()
  for (const w of all) { const k = w.main + (cfg.mass ? w.wait : w.wait ? 1 : 0); if (seen.has(k)) continue; seen.add(k); top.push(w); if (top.length >= cfg.real) break }
  if (V.raze && !top.some(w => U[w.main].siege > 0)) { const w = all.find(w => U[w.main].siege > 0); if (w) top.push(w) } // 拆塔的至少實打一組
  const none = { pack: [] }, runs = V.raze && (ahead.length || v.outgoing.length) ? [none, ...top] : top; let had = { leaks: 0, lost: 0 }
  const sims = B.sims || (B.sims = new Map()), keyOf = w => w.pack.join(';') // 同一次決策裡盤面不變，同一組兵只實打一次
  for (let i = 0; i < runs.length; i += 2) {
    const two = runs.slice(i, i + 2), old = two.map(w => V.raze && sims.get(keyOf(w))), r = old.every(Boolean) ? old : simulate(R, cfg.simRate, [0, 1].map(j => two[j] ? { towers: v.opp.towers, creeps: v.outgoing, wave: ahead.concat(wave(R, two[j].pack)), now: V.raze > 0 } : {}), v.growth, cfg.strikeSec + delay)
    two.forEach((w, j) => { if (V.raze) sims.set(keyOf(w), r[j]); if (w === none) { had = r[j]; return } const leaks = r[j].leaks >= v.opp.lives ? r[j].leaks : Math.max(0, r[j].leaks - had.leaks); Object.assign(w, worth(mem, v, B, w.pack, cfg, V, leaks, Math.max(0, r[j].lost - had.lost)), { tested: leaks }); w.score = w.ratio * w.late })
  }
  if (!dry) mem.tried.top = top
  return top.filter(w => w.tested > 0 || w.broke > 0).sort((a, b) => b.score - a.score)[0] || null
}

function answered(v, unit, gold) {
  const R = v.rules, br = kit(R).counter[R.units[unit].cls], lane = laneOf(R, v.opp.towers), ts = v.opp.towers.map(t => ({ ...t }))
  for (let k = 0; k < 12; k++) {
    let best = null
    for (const t of ts) { const T = R.towers[t.tier + 1]; if (!T || T.cost > gold || (t.tier > 1 ? t.branch !== br : isFull(R, br, ts))) continue; const d = one(R, lane, t.x, t.y, t.tier + 1, br, unit, v.growth)[0] - (t.tier > 1 ? one(R, lane, t.x, t.y, t.tier, br, unit, v.growth)[0] : 0), s = d / T.cost; if (d > 0 && (!best || s > best.s)) best = { s, t, cost: T.cost } }
    if (!best) break
    gold -= best.cost; best.t.tier++; best.t.branch = br
  }
  return ts
}
const fire = (v, br) => v.opp.towers.reduce((s, t) => s + (t.tier > 1 && t.branch === br ? v.rules.towers[t.tier].dps : 0), 0)

__e.oppBoard = oppBoard
__e.worth = worth
__e.bestStrike = bestStrike
__e.answered = answered
__e.fire = fire
})(__m[28] = {});
;(function (__e) {
function keepBook(mem, v, rng, cfg) {
  if (!cfg.book) return null
  const R = v.rules, U = R.units
  const b = mem.book || (mem.book = { income: R.start.income, gold: R.start.gold, pays: 0, i: 0, n: 0, cells: new Map(), mine: new Map(), foe: new Map(), lives: v.opp.lives, my: v.me.lives, mul: 1 + cfg.bookErr * (2 * rng() - 1) })
  const buy = (u, n) => { b.income += n * U[u].inc; b.gold -= n * U[u].cost * (1 - R.send.refund) }
  while (b.i < v.seen.length) { const e = v.seen[b.i]; if (e.n > b.n) { buy(e.unit, e.n - b.n); b.n = e.n } if (b.i === v.seen.length - 1) break; b.i++; b.n = 0 }
  const now = new Map(); for (const t of v.opp.towers) { const k = t.y * R.map.w + t.x, val = t.maxHp / R.siege.towerHp, was = b.cells.get(k) || 0; now.set(k, val); b.gold -= val >= was ? val - was : val }
  b.cells = now
  const gone = (old, cur) => { const ids = new Set(cur.map(c => c.id)), g = []; for (const [id, c] of old) if (!ids.has(id)) g.push(c); return g.sort((x, y) => y.y - x.y) }
  const stolen = (() => { let left = b.my - v.me.lives, n = 0; for (const c of gone(b.foe, v.incoming)) { if (left <= 0) break; left -= U[c.unit].leak; if (U[c.unit].steal) n += U[c.unit].leak } return n })() // 對手偷到的命會蓋掉一部分扣命
  let out = b.lives - v.opp.lives + stolen
  for (const c of gone(b.mine, v.outgoing)) if (out > 0) out -= U[c.unit].leak; else b.gold += U[c.unit].bounty
  b.lives = v.opp.lives; b.my = v.me.lives; b.mine = new Map(v.outgoing.map(c => [c.id, c])); b.foe = new Map(v.incoming.map(c => [c.id, c]))
  const pays = Math.max(0, Math.floor((v.t - R.pay.lag) / R.wave.every))
  for (; b.pays < pays; b.pays++) { b.gold = Math.max(0, b.gold) + b.income * R.pay.mul; b.mul = 1 + cfg.bookErr * (2 * rng() - 1) }
  return purse(mem)
}
const purse = mem => mem.book ? { income: mem.book.income * mem.book.mul, gold: Math.max(0, mem.book.gold) * mem.book.mul } : null

__e.keepBook = keepBook
__e.purse = purse
})(__m[29] = {});
;(function (__e) {
const { canUse, isFull } = __m[12];
const { quotaAt } = __m[14];
const { drumBoost, eff, laneOf, leakShare, one, power, powerRaw, reach, slowLine, slowMul, uncovered } = __m[22];
const { openRows, nextCell, gridOf } = __m[23];
const { scenarios, calibrate, calibOf, razeOf } = __m[26];
const { answered, bestStrike, fire, oppBoard, worth } = __m[28];
const { marchOrder, rankFears } = __m[27];
const { purse } = __m[29];
const { kit, mainOf } = __m[21];

function decide(mem, v, rng, cfg, moves) {
  const R = v.rules, U = R.units, W = R.map.w, wallCost = R.towers[1].cost, out = [], me = v.me
  let gold = Math.max(0, me.gold - cfg.idle * me.income * R.pay.mul) // 低難度不會把錢用滿：隨手留著幾成入帳
  const perPoint = R.pay.mul / R.wave.every, stream = me.income * perPoint * cfg.horizon
  const V = { inc: perPoint * cfg.horizon * cfg.compound, me: Math.max(cfg.lifeFloor, stream / Math.max(1, me.lives) * cfg.fear), opp: stream / Math.max(1, v.opp.lives) * cfg.greed }
  if (cfg.press) pressure(mem, v, cfg, V); else if (cfg.siege) V.raze = cfg.siege * ecoPer(v, V)
  const jitter = () => 1 + cfg.noise * (2 * rng() - 1)

  const p = purse(mem), K = kit(R), rate = R.tickRate
  if (cfg.fears && p && !(mem.fearAt > v.tick - cfg.per * rate)) { mem.fears = rankFears(mem, v, p.gold, p.income, cfg.look, cfg).slice(0, cfg.fears); mem.fearAt = v.tick } // 每 5 秒重想一次
  const fears = mem.fears || []
  const saving = p ? p.gold / Math.max(1, p.income * R.pay.mul) : 0, known = new Set(Object.keys(mem.watch.max).filter(u => !kit(R).isFiller(u)).map(u => U[u].cls))
  const stored = f => p ? Math.min(cfg.hoard, (known.has(U[mainOf(R, f.pack)].cls) ? 0 : cfg.hoard / (1 + shown(mem, R) / cfg.repeat)) + saving) : 0
  const foes = scenarios(mem, v, cfg, fears), mine = Object.keys(U).filter(u => me.quota[u] > 0 && u !== K.fillers[0]), turn = mem.turn = (mem.turn || 0) + 1
  const units = [...new Set(foes.flatMap(f => f.pack.map(p => p[0])))]
  if (cfg.aim > 0 && turn % 8 === 1) mem.misread = Object.fromEntries(K.ids.map(u => [u, 1 + cfg.aimNoise * (2 * rng() - 1)])) // 看弱點的誤差：一陣子換一次，不是每次決策抖動
  if (cfg.simRate) {
    const real = v.incoming.length >= 3 && turn % 2 === 0
    const leaks = calibrate(mem, v, cfg, units.length ? units[(turn >> 1) % units.length] : null, cfg.aim > 0 && mine.length ? mine[turn % mine.length] : null, real)
    if (real) mem.dying = leaks >= me.lives
    if (real) mem.alarm = leaks > 0 // 沒跑到的那次沿用上一次的結論
    if (mem.alarm && cfg.bySeen) { const cnt = {}; for (const c of v.incoming) cnt[c.unit] = (cnt[c.unit] || 0) + 1; for (const f of foes) if (f.from === '看過' && cnt[f.pack[0][0]]) f.w *= cfg.alarm }
  }

  const towers = me.towers.map(t => ({ uid: t.uid, x: t.x, y: t.y, tier: t.tier, branch: t.branch }))
  const walkers = v.incoming.filter(c => !U[c.unit].fly), grid = gridOf(R, towers), opp = oppBoard(v), quota = { ...me.quota }
  const has = (x, y) => grid[y * W + x]
  const idle = () => cfg.mass ? Math.max(cfg.restless, spareRate(v, perPoint)) : Math.max(cfg.restless, ...Object.keys(U).filter(u => quota[u] > 0).map(u => U[u].inc * perPoint / (U[u].cost * (1 - R.send.refund))))
  const door = 1 / R.send.gap, room = () => cfg.press ? Math.max(0, Math.floor(cfg.line * door) - me.queue.length - lined) : Infinity
  let lined = 0, capEco = Infinity, lane = laneOf(R, towers), strike, saved = 0, rush = 1

  const base = mem.base
  if (base) {
    if (isFull(R, base.br, towers)) mem.base = null // 這種塔已到每人上限：底座留著當牆，之後重新比價，不送會被退的指令
  }
  if (mem.base) {
    const t = towers.find(t => t.uid && t.x === base.x && t.y === base.y), cost = R.towers[2].cost
    if (t && t.tier === 1 && me.gold >= cost) { out.push({ type: 'upgrade', args: [t.uid, base.br] }); gold = Math.max(0, gold - cost); t.tier = 2; t.branch = base.br; mem.log.push({ t: v.t, kind: '升塔', what: `${t.x},${t.y} 2階${R.branches[base.br].name}`, cost, score: 0, second: '', result: '做' }) }
    if (!t || t.tier > 1 || v.t > base.until) mem.base = null
    else gold = Math.max(0, gold - cost)
  }

  for (let step = 0; out.length < moves && step < 24; step++) {
    const hand = cfg.handful * Math.max(0, gold - Math.max(R.start.gold, cfg.slack * me.income * R.pay.mul)) / (moves - out.length)
    const list = [], push = (kind, cost, value, act, info, n = 1) => { if (value > 0 && cost > 0) { const j = jitter(); list.push({ kind, cost, pure: value / cost * j, ratio: value / (cost + n * hand) * j, act, info }) } }
    const now = {}, mul = {}; for (const u of units) { mul[u] = calibOf(mem, 'me', u); const q = power(R, lane, towers, u, v.growth); now[u] = [q[0] * mul[u], q[1] * mul[u]] }
    const shareOf = (f, cap) => { let use = 0; for (const [u, n] of f.pack) use += n * U[u].hp * v.growth / Math.max(1e-6, cap[u][0] + cap[u][1] * f.total); return Math.min(1, leakShare(1 / Math.max(1e-6, use))) }
    for (const f of foes) { f.share = shareOf(f, now); const all = f.pack.reduce((s, [u, n]) => s + n * U[u].leak, 0); f.lose = f.pack.reduce((s, [u, n]) => s + n * U[u].leak * (V.me + (U[u].steal ? cfg.steal * V.opp : 0) + U[u].bounty), 0) * (1 + cfg.doom * Math.min(1, f.share * all / me.lives)) } // 這一波越可能直接打死我，越值得補
    for (const guess of [false, true]) {
      const g = foes.filter(f => (f.from === '推估') === guess), sum = g.reduce((s, f) => s + f.w * f.share ** cfg.weakest, 0) || 1
      for (const f of g) f.p = f.w * f.share ** cfg.weakest / sum * (guess ? cfg.guess * stored(f) : cfg.repeat)
    }
    const raws = {}, rawOf = u => raws[u] || (raws[u] = powerRaw(R, lane, towers, u, v.growth)), slowK = {}; for (const u of units) slowK[u] = slowMul(R, lane, towers, u, 16)
    const big = Math.max(0, ...foes.filter(f => f.from !== '開局' && f.from !== '推估').map(f => f.pack.reduce((s, [u, n]) => s + n * U[u].cost, 0)))
    rush = (1 + (cfg.impatience - 1) * Math.min(1, big / Math.max(1, me.income * R.pay.mul))) / cfg.impatience
    const hurt = (f, share) => { const all = f.pack.reduce((s, [u, n]) => s + n * U[u].leak, 0), n = share * f.p; return n * all <= 0 ? 0 : me.lives * (1 - Math.exp(-n * all / me.lives)) / all * f.lose }
    const useOf = (f, cap) => Math.min(1, f.pack.reduce((s, [u, n]) => s + n * U[u].hp * v.growth / Math.max(1e-6, cap[u][0] + cap[u][1] * f.total), 0))
    if (cfg.press) { const g = foes.filter(f => f.from !== '開局' && (f.raze = razeOf(mem, 'me', f.pack)) > 0); for (const f of g) { f.used = useOf(f, now); f.razeW = f.raze * V.mine * (f.from === '推估' ? cfg.guess * stored(f) : cfg.repeat) / g.length } }
    const gainOf = cap => foes.reduce((s, f) => s + (f.p > 0 ? hurt(f, f.share) - hurt(f, shareOf(f, cap)) : 0) + (f.razeW ? f.razeW * Math.max(0, f.used - useOf(f, cap)) : 0), 0)
    const walk = units.filter(u => !U[u].fly), fit = br => { let a = 0; for (const u of walk) { const m = Math.max(...K.brs.map(b => eff(R, 2, b, u, v.growth))); a += m ? eff(R, 2, br, u, v.growth) / m : 0 } return a }
    const top = Math.max(...K.brs.map(fit)), fits = Object.fromEntries(K.brs.map(b => [b, K.ground.has(b) && fit(b) >= top - 1e-9 ? 1 : 0]))

    const bare = uncovered(R, lane, towers), open = R.map.h - 1, space = n => n * open / lane.len ** 2 * stream * cfg.space // 路越長，再加長越不值
    const rows = openRows(R, towers)
    const site = (t, extra, act) => {
      const next = t.tier + 1, T = R.towers[next]; if (!T || next > cfg.maxTier) return
      for (const br of t.tier === 1 ? Object.keys(R.branches).filter(b => canUse(R, b, v.side) && !isFull(R, b, towers)) : [t.branch]) {
        let val = fits[br] ? space(reach(R, bare, t.x, t.y, next, br)) * fits[br] : 0
        const cap = {}, aura = R.branches[br].aura || 0
        if (K.aids.has(br)) { // 輔助塔（戰鼓、緩速）自己沒傷害：值多少＝放上去之後整個塔陣多吃多少。戰鼓旁邊、緩速全場至少要有一座會打的塔
          if (!towers.some(q => q.tier > 1 && !K.aids.has(q.branch) && (!aura || (q.x - t.x) ** 2 + (q.y - t.y) ** 2 <= aura * aura))) continue
          const after = towers.filter(q => q !== t).concat({ ...t, tier: next, branch: br }); for (const u of units) { const q = aura ? power(R, lane, after, u, v.growth) : slowLine(R, lane, after, u, rawOf(u)); cap[u] = [q[0] * mul[u], q[1] * mul[u]] }
        } else { const drum = 1 + drumBoost(R, towers, t.x, t.y, next); for (const u of units) { const bst = drum * slowK[u], x = one(R, lane, t.x, t.y, next, br, u, v.growth), y = t.tier > 1 ? one(R, lane, t.x, t.y, t.tier, br, u, v.growth) : [0, 0]; cap[u] = [now[u][0] + (x[0] - y[0]) * bst * mul[u], now[u][1] + (x[1] - y[1]) * bst * mul[u]] } }
        val = (val + gainOf(cap)) * (1 + cfg.siteNoise * (2 * rng() - 1))
        push('升塔', T.cost + extra, val, act(br), `${t.x},${t.y} ${next}階${R.branches[br].name}`, extra ? 2 : 1)
      }
    }
    for (const t of towers) if (t.uid) site(t, 0, br => () => { out.push({ type: 'upgrade', args: t.tier === 1 ? [t.uid, br] : [t.uid] }); gold -= R.towers[t.tier + 1].cost; t.tier++; t.branch = br })
    const seenNow = lane.cells.length - bare.length
    for (const r of rows) {
      const value = cells => {
        const nl = laneOf(R, towers.concat(cells.map(([x, y]) => ({ x, y, tier: 1 })))); if (!nl) return 0
        const cap = {}; for (const u of units) { const q = power(R, nl, towers, u, v.growth); cap[u] = [q[0] * mul[u], q[1] * mul[u]] }
        return gainOf(cap) + space(Math.max(0, nl.cells.length - uncovered(R, nl, towers).length - seenNow))
      }
      const act = () => {
        let made = 0
        while (out.length < moves && gold >= wallCost) { const c = nextCell(R, grid, walkers, r.missing.filter(([x, y]) => !has(x, y))); if (!c) break; grid[c[1] * W + c[0]] = 1; towers.push({ uid: 0, x: c[0], y: c[1], tier: 1, branch: null }); gold -= wallCost; made++; out.push({ type: 'build', args: c }) }
        if (made) lane = laneOf(R, towers)
      }
      const full = value(r.missing), c1 = r.missing.length * wallCost, two = r.next.length ? value(r.missing.concat(r.next)) : 0, c2 = c1 + r.next.length * wallCost
      push(r.started ? '補牆' : '新牆排', c1, Math.max(full, two / c2 * c1) * (1 + cfg.siteNoise * (2 * rng() - 1)), act, `第 ${r.row.y} 列`, r.missing.length)
      for (const [x, y] of r.missing) if (!r.started || has(x - 1, y) || has(x + 1, y)) site({ x, y, tier: 1, branch: null }, wallCost, br => () => {
        const c = nextCell(R, grid, walkers, [[x, y]]); if (!c) return
        grid[y * W + x] = 1; towers.push({ uid: 0, x, y, tier: 2, branch: br }); gold -= wallCost + R.towers[2].cost; lane = laneOf(R, towers); out.push({ type: 'build', args: c }); mem.base = { x, y, br, until: v.t + R.wave.every }
      })
    }
    const free = room(), seat = cfg.press ? cfg.seat * seatPrice(v, gold + me.income * R.pay.mul) : 0
    for (const u in U) {
      if (!(quota[u] > 0) || !U[u].inc || !free) continue
      const had = list.length, n = Math.max(1, Math.min(quota[u], Math.floor(gold / U[u].cost), free)), w = worth(mem, v, opp, [[u, n]], cfg, V)
      push('送兵', U[u].cost * n, w.ratio * U[u].cost * n, () => { strike = undefined; const m = Math.min(quota[u], Math.floor(gold / U[u].cost), capEco, free); lined += m; if (cfg.press) mem.dues.spent += m * U[u].cost; out.push({ type: 'send', args: [u, m] }); quota[u] -= m; gold -= m * U[u].cost * (1 - R.send.refund) }, `${U[u].name}`)
      if (list.length > had) Object.assign(list[had], { unit: u, seated: list[had].pure * U[u].cost / (U[u].cost + seat) })
    }
    if (seat > 0) { const eco = list.filter(c => c.unit), r = eco.map(c => c.ratio).sort((a, b) => b - a); eco.sort((a, b) => b.seated - a.seated).forEach((c, i) => { c.ratio = r[i] }) }
    if (cfg.strikes && !saved) {
      if (strike === undefined) { const turnTo = swapTo(mem, v); strike = bestStrike(mem, { ...v, me: { ...me, quota } }, opp, cfg, V, gold, idle() * rush, turnTo ? { dodge: turnTo.dodge, waves: Math.min(cfg.waves, Math.round(cfg.secondWait)) } : {}); if (turnTo && strike) strike.score *= cfg.chase; if (cfg.press && strike) strike.score *= 1 + cfg.press * mem.lull }
      const s = strike
      if (s) { const nm = nameOf(U, s.pack); push(s.wait ? '存錢' : '出擊', s.cost, s.score * s.cost, () => {
        if (s.wait) return 'keep'
        let at = cfg.press ? out.findIndex(c => c.type === 'send') : -1; if (at < 0) at = out.length
        for (const [u, n] of marchOrder(R, s.pack)) { if (out.length >= moves) break; out.splice(at++, 0, { type: 'send', args: [u, n] }); lined += n; quota[u] -= n; gold -= n * U[u].cost * (1 - R.send.refund) }
        if (cfg.second) planNext(mem, v, cfg, V, s, gold, idle())
        strike = undefined
      }, nm + (s.wait ? `，再等 ${s.wait} 次入帳` : `，估扣 ${s.leaks.toFixed(1)} 命`), s.pack.length) }
    }
    list.sort((a, b) => b.ratio - a.ratio)
    capEco = Infinity
    if (cfg.press && !mem.dying) { const due = cfg.dues * me.income * R.pay.mul - mem.dues.spent, i = due > 0 ? list.findIndex(c => c.unit && c.pure >= cfg.floor && gold >= c.cost) : -1; if (i > 0) { const [c] = list.splice(i, 1); list.unshift(c); capEco = Math.ceil(due / U[c.unit].cost) } }
    let did = false
    for (let i = 0; i < list.length && !did; i++) {
      const c = list[i], second = list.find(x => x !== c && (x.kind !== c.kind || x.info !== c.info)), log = r => mem.log.push({ t: v.t, kind: c.kind, what: c.info, cost: Math.round(c.cost), score: +c.ratio.toFixed(2), second: second ? `${second.kind} ${second.info} ${second.ratio.toFixed(2)}` : '', result: r })
      if (c.pure < cfg.floor) continue
      const partial = c.kind === '補牆' || c.kind === '新牆排'
      if (c.kind !== '存錢' && gold < (partial ? wallCost : c.cost)) {
        const wait = (c.cost - gold) / Math.max(0.1, me.income * perPoint); if (c.ratio * Math.exp(-wait / cfg.patience) > (list[i + 1] ? list[i + 1].ratio : 0)) { log('留錢'); did = 'hold' }
        continue
      }
      const before = out.length, r = c.act()
      if (r === 'keep') { // 只留這一波還差的，其餘的錢繼續比下一名；同一次決策只留一份
        const need = Math.max(0, c.cost - strike.wait * me.income * R.pay.mul * (cfg.mass ? Math.min(cfg.saveShare, 1 - cfg.dues) : cfg.saveShare)); log('留錢'); if (gold <= need) did = 'hold'; else { gold -= need; saved = need; did = true }
      } else if (r === 'hold') { log('留錢'); did = 'hold' } else if (out.length > before) { log('做'); did = true }
    }
    if (did !== true) break
  }
  return out
}

function ecoPer(v, V) {
  const R = v.rules, U = R.units; let a = 0, b = 0
  for (const u in U) if (U[u].inc > 0 && U[u].open <= v.t) { a += U[u].quota * U[u].inc; b += U[u].quota * U[u].cost * (1 - R.send.refund) }
  return b ? a / b * V.inc : 0
}
function pressure(mem, v, cfg, V) {
  const R = v.rules, U = R.units, pay = Math.floor((v.t - R.pay.lag) / R.wave.every); let a = 0, b = 0
  for (const u in U) if (U[u].inc > 0 && U[u].open <= v.t) { a += U[u].quota * U[u].inc; b += U[u].quota * U[u].cost * (1 - R.send.refund) }
  const per = b ? a / b * V.inc : 0, p = purse(mem), pile = p ? p.gold / Math.max(1, p.income * R.pay.mul) : 0
  let came = 0; for (let i = v.seen.length - 1; i >= 0 && v.t - v.seen[i].sec < 2 * R.wave.every; i--) came += v.seen[i].n * U[v.seen[i].unit].cost
  mem.lull = Math.max(0, Math.min(1, pile - 1)) * Math.max(0, 1 - came / Math.max(1, 2 * (p ? p.income : v.me.income) * R.pay.mul))
  V.mine = cfg.press * per; V.raze = V.mine * (1 + mem.lull); V.force = cfg.force * V.raze; mem.mine = V.mine / V.me
  if (v.incoming.length < 3) mem.dying = false
  if (!mem.dues || mem.dues.pay !== pay) mem.dues = { pay, spent: 0 }
}
function spareRate(v, perPoint) {
  const R = v.rules, U = R.units; let left = v.me.income * R.pay.mul
  const { ids, many } = ecoOf(v)
  let seats = R.wave.every / R.send.gap, most = 0; for (const u of ids.slice().sort((a, b) => U[b].inc - U[a].inc)) { const n = Math.min(seats, many(u)); seats -= n; most += n * U[u].cost }
  if (most < left) return 0
  for (const u of ids.sort((a, b) => U[b].inc / U[b].cost - U[a].inc / U[a].cost)) { left -= many(u) * U[u].cost; if (left <= 0) return U[u].inc * perPoint / (U[u].cost * (1 - R.send.refund)) }
  return 0
}
function ecoOf(v) { const R = v.rules, U = R.units, inc = Math.round(v.me.income * 1000); return { ids: Object.keys(U).filter(u => U[u].inc > 0 && U[u].open <= v.t && canUse(R, u, v.side)), many: u => quotaAt(R, v.tick, inc, u) * R.wave.every / R.quota.window } }
function seatPrice(v, gold) {
  const R = v.rules, U = R.units, { ids, many } = ecoOf(v), all = R.wave.every / R.send.gap, n = Object.fromEntries(ids.map(u => [u, many(u)]))
  const used = s => { let left = gold, seats = 0; for (const u of ids.slice().sort((a, b) => U[b].inc / (U[b].cost + s) - U[a].inc / (U[a].cost + s))) { const k = Math.min(n[u], left / U[u].cost); seats += k; left -= k * U[u].cost; if (left <= 0) break } return seats }
  if (used(0) <= all) return 0
  let lo = 0, hi = gold / all; if (used(hi) > all) return hi
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (used(m) > all) lo = m; else hi = m }
  return hi
}
const nameOf = (U, pack) => pack.map(([u, n]) => U[u].name + n).join('＋')
function planNext(mem, v, cfg, V, s, gold, idle) {
  const R = v.rules, cls = R.units[s.main].cls, p = purse(mem), rich = p ? p.gold + p.income * R.pay.mul : v.me.income * R.pay.mul
  const B = oppBoard(v, answered(v, s.main, rich)), next = bestStrike(mem, v, B, cfg, V, gold + v.me.income * R.pay.mul, idle, { dodge: cls, dry: true }); if (!next) { mem.second = null; return }
  const br = kit(R).counter[cls]; mem.second = { cls, br, fire: fire(v, br), main: next.main, until: v.t + cfg.secondWait * R.wave.every }
  mem.log.push({ t: v.t, kind: '第二波', what: `他補${R.branches[br].name}就改打 ${nameOf(R.units, next.pack)}`, main: next.main, cls: R.units[next.main].cls, score: +next.score.toFixed(2), result: '計畫' })
}
function swapTo(mem, v) { const s = mem.second; return s && v.t <= s.until && fire(v, s.br) > s.fire ? { dodge: s.cls } : null }
function shown(mem, R) { const K = kit(R); return new Set(mem.watch.list.filter(e => !K.isFiller(e.unit)).map(e => Math.floor(e.sec / R.wave.every))).size }

__e.decide = decide
})(__m[30] = {});
;(function (__e) {
const LEVELS = ['簡單', '普通', '困難', '地獄']
const SKILLS = ['思考頻率', '操作量', '判斷準度', '迷宮配塔', '來兵補防', '錢的運用', '記帳估錢', '推估進攻', '看弱點', '出擊', '第二波', '施壓', '拆塔']
const table = {
  思考頻率: [2, 4, 6, 9],
  操作量: [2, 4, 7, 9],
  判斷準度: [2, 4, 6, 8],
  迷宮配塔: [3, 5, 6, 8],
  來兵補防: [2, 6, 7, 8],
  錢的運用: [1, 4, 5, 8],
  記帳估錢: [0, 0, 6, 8],
  推估進攻: [0, 0, 6, 8],
  看弱點: [0, 0, 7, 9],
  出擊: [0, 5, 6, 8],
  第二波: [0, 0, 0, 7],
  施壓: [0, 0, 0, 8],
  拆塔: [0, 0, 6, 8], // 有施壓時照施壓算，這項只在施壓 0 分時作用
}
const SCORES = Object.fromEntries(LEVELS.map((lv, i) => [lv, Object.fromEntries(SKILLS.map(k => [k, table[k][i]]))]))

const curve = (x, pts) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + (q - p) * (x - a) / (b - a) } return pts[pts.length - 1][1] }
function paramsOf(s) {
  return {
    think: curve(s.思考頻率, [[0, 8], [2, 5], [4, 3], [6, 2], [9, 1], [10, 0.8]]),                         // 幾秒想一次
    acts: Math.round(curve(s.操作量, [[0, 0], [3, 3], [5, 6], [7, 8], [9, 10], [10, 11]])),                // 每 5 秒最多幾個動作
    noise: curve(s.判斷準度, [[0, 1], [2, 0.6], [4, 0.25], [6, 0.08], [8, 0.02], [10, 0]]),               // 每個選項的隨機誤差（正負對稱）
    simRate: 4 * Math.round(Math.min(10, s.判斷準度) / 2),                                              // 沙盒每秒幾步
    siteNoise: curve(s.迷宮配塔, [[0, 1], [3, 0.4], [5, 0.2], [6, 0.12], [8, 0.03], [10, 0]]),            // 選哪一格的隨機誤差
    maxTier: s.迷宮配塔 >= 8 ? 4 : s.迷宮配塔 >= 2 ? 3 : 2,                                              // 塔階上限
    bySeen: s.來兵補防 >= 4,                                                                           // false＝漏過命才補；true＝看過就補
    cover: curve(s.來兵補防, [[0, 0], [2, 0.7], [5, 1], [7, 1.25], [8, 1.4], [10, 1.6]]),                 // 補到看過最大一波的幾成
    idle: curve(s.錢的運用, [[0, 2], [2, 1], [4, 0.5], [6, 0.1], [8, 0.02], [10, 0]]),                    // 隨手留著沒用的錢＝幾成入帳
    book: s.記帳估錢 > 0, bookErr: curve(s.記帳估錢, [[0, 1], [6, 0.25], [8, 0.1], [10, 0]]),              // 記不記帳、浮動
    fears: Math.ceil(s.推估進攻 / 3), look: s.推估進攻 / 6,                                             // 假想幾組來襲、往後看幾次入帳
    aim: Math.min(1, s.看弱點 / 7), aimNoise: s.看弱點 > 0 ? curve(s.看弱點, [[1, 0.6], [7, 0.06], [9, 0.01], [10, 0]]) : 0, // 看對方弱點看得多準
    strikes: s.出擊 > 0, waves: Math.round(curve(s.出擊, [[0, 0], [2, 1], [8, 1], [10, 2]])), real: s.出擊 >= 5 ? Math.round(s.出擊) : 0, special: s.出擊 >= 6, scare: curve(s.出擊, [[0, 0], [4, 0.5], [7, 0.8], [8, 1.2], [10, 1.6]]), // 會不會存錢打一波、往後比幾次入帳、出擊前實打幾組、用不用純攻擊兵、多看重「逼對手補防」
    press: s.施壓 / 10, dues: curve(s.施壓, [[0, 0], [10, 0.45]]), force: s.施壓 > 0 ? 1 : 0, mass: Math.round(curve(s.施壓, [[0, 0], [10, 5]])), // mass＝存錢時最多多存幾次入帳，湊成打得穿的一波； 拆塔的錢算幾成進出兵價值（自己的塔同一把尺）、每次入帳至少留幾成給增收兵
    line: curve(s.施壓, [[0, 0], [10, 12.5]]), seat: s.施壓 > 0 ? 1 : 0,                                // 出口位子：隊伍超過幾秒放不完就不再買增收兵、錢多到位子不夠時一個位子算幾成價
    siege: curve(s.拆塔, [[0, 0], [6, 8], [10, 12]]), // 拆掉對方 1 金的塔，當成他賠幾金（塔值＋破洞後補塔的錢和時間）：大於 0 才會主動派劍士、犀牛、狂戰士
    second: s.第二波 > 0, secondWait: curve(s.第二波, [[0, 0], [10, 3]]), chase: curve(s.第二波, [[0, 1], [10, 3]]),                               // 會不會先想好第二波、為它最多存幾次入帳、多看重「趁他錢花在補那一邊」
  }
}

__e.LEVELS = LEVELS
__e.SKILLS = SKILLS
__e.SCORES = SCORES
__e.paramsOf = paramsOf
})(__m[31] = {});
;(function (__e) {
const { decide } = __m[30];
const { keepBook, purse } = __m[29];
const { watch, calibOf } = __m[26];
const { rankFears } = __m[27];
const { capacity, laneOf } = __m[22];
const { LEVELS, SCORES, SKILLS, paramsOf } = __m[31];

const BASE = {
  horizon: 150,      // 1 點收入算它再領幾秒
  compound: 2.3,     // 收入會再生收入，前期的收入多值幾倍
  lifeFloor: 30,     // 自己 1 條命至少值幾金
  fear: 1,           // 自己的命：未來收入 ÷ 剩幾條命 × fear
  greed: 1.3,        // 對方的命：同上 × greed
  space: 0.25,      // 塔罩得到的路變長，值未來收入的幾成
  bounty: 0.5,       // 送過去被殺，對方賺的賞金算幾成損失
  steal: 1,          // 影子偷到的命另外算 1 條
  near: 0.7,         // 走過幾成路就算逼近
  finish: 25,        // 這一波能結束比賽，多算幾條命
  weakest: 2,        // 對方會挑我最弱的打：越大越補弱點
  alarm: 2,          // 沙盒說「正在來的會漏」時，比重加倍
  repeat: 8,         // 之後大概還會來幾波（比重全部加起來）
  guess: 0.3,        // 對手每存一次入帳的錢，推估的來襲算會多來幾波
  doom: 2,           // 來襲會把我打死時，防守的價值最多再加幾倍
  hoard: 5,          // 最多算到存了幾次入帳
  sore: 40,          // 漏過的兵記多久（秒）
  burst: 1,          // 一波至少幾次入帳的錢
  restless: 0.004,   // 沒有增收兵可買時，錢放著每秒至少虧這麼多（免得永遠在存）
  handful: 0.5,      // 一個動作的代價：堆著沒花的錢平均分給剩下的動作，再乘這個
  slack: 2,          // 手上超過幾次入帳才算堆著
  saveShare: 0.8,    // 之後每次入帳存得下幾成
  impatience: 3,     // 錢放著不用的代價
  parts: [0.35, 0.5, 1], // 主力佔一波的幾成
  per: 5, floor: 0.6, patience: 30, simMax: 40, simSec: 60, strikeSec: 75,
}
function makeAI({ level = '困難', scores = {}, tune = {} } = {}) {
  const name = typeof level === 'number' ? LEVELS[level] : level
  if (!SCORES[name]) throw Error('沒有這個難度：' + level)
  for (const k in scores) if (!SKILLS.includes(k)) throw Error('沒有這項能力：' + k)
  const own = paramsOf({ ...SCORES[name], ...scores }), cfg = { ...BASE, ...own, ...tune }, mem = { log: [], next: 0, did: [] }
  const agent = (v, rng) => {
    if (v.over) return []
    watch(mem, v); keepBook(mem, v, rng, cfg) // 眼睛每秒都看，記帳不佔思考
    if (v.tick < mem.next) return []
    const rate = v.rules.tickRate; mem.next = Math.max(mem.next, v.tick - rate) + cfg.think * rate // 間隔可以不是整秒：平均起來剛好
    const since = v.tick - cfg.per * rate; mem.did = mem.did.filter(x => x > since) // 最近 5 秒做過幾件
    const list = decide(mem, v, rng, cfg, cfg.acts - mem.did.length)
    for (const _ of list) mem.did.push(v.tick)
    return list
  }
  agent.level = name; agent.log = mem.log; agent.mem = mem; agent.cfg = own
  agent.purse = () => purse(mem)                                                                     // 推估的對手收入和現金（含浮動）
  agent.fear = (v, gold, income) => rankFears(mem, v, gold, income, 0, cfg)                                // 對手有這些錢時，最怕哪幾組兵
  agent.guard = (v, unit, n) => capacity(v.rules, laneOf(v.rules, v.me.towers), v.me.towers, unit, n, v.growth) * calibOf(mem, 'me', unit) // 估自己吃得掉多少血
  return agent
}

__e["LEVELS"] = LEVELS
__e["SCORES"] = SCORES
__e["SKILLS"] = SKILLS
__e["paramsOf"] = paramsOf
__e.BASE = BASE
__e.makeAI = makeAI
})(__m[32] = {});
;(function (__e) {
const { makeRules } = __m[12];
const { newGame, apply, step, hash } = __m[14];
const { hashData } = __m[11];

const FORMAT = 1

const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
function fields(s) {
  const out = []
  for (const k of Object.keys(s).sort()) if (k !== 'rules' && k !== 'p') out.push([k, s[k]])
  s.p.forEach((p, i) => { for (const k of Object.keys(p).sort()) out.push(['p' + i + '.' + k, p[k]]) })
  return out
}
const short = v => { const n = parseInt(hashData(v).slice(0, 3), 16); return B[n >> 6] + B[n & 63] }
const secondRow = s => hash(s) + fields(s).map(([, v]) => short(v)).join('')
const rowHash = row => row.slice(0, 16)

const resultOf = s => ({ over: s.over, winner: s.winner, tick: s.tick, lives: s.p.map(p => p.lives), goldM: s.p.map(p => p.goldM), incomeM: s.p.map(p => p.incomeM), hash: hash(s) })

function recorder(rules, seed) {
  const s = newGame(rules, seed), cmds = [], rows = [secondRow(s)], rate = rules.tickRate
  return {
    state: s,
    apply(side, type, args) {
      const a = JSON.parse(JSON.stringify(args === undefined ? [] : args)) // 先變成存檔後的樣子再執行，重播才會拿到同樣的參數
      const code = apply(s, { side, type, args: a, tick: s.tick })
      cmds.push(code === null ? [s.tick, side, type, a] : [s.tick, side, type, a, code]); return code
    },
    step() { if (s.over) return; step(s); if (s.tick % rate === 0) rows.push(secondRow(s)) },
    finish: () => ({ format: FORMAT, rulesHash: rules.hash, overrides: { ...rules.overrides }, seed, cmds: cmds.slice(), rows: rows.slice(), result: resultOf(s) }),
  }
}

function replay(rec, onTick) {
  const bad = (s, field, want, got) => ({ ok: false, sec: s ? Math.ceil(s.tick / s.rules.tickRate) : 0, tick: s ? s.tick : 0, field, want, got, state: s })
  if (!rec || rec.format !== FORMAT) return bad(null, 'format', FORMAT, rec && rec.format)
  const rules = makeRules(rec.overrides)
  if (rules.hash !== rec.rulesHash) return bad(null, 'rulesHash', rec.rulesHash, rules.hash)
  const s = newGame(rules, rec.seed), rows = [], rate = rules.tickRate, end = rec.result.tick
  let i = 0
  const row = () => {
    const got = secondRow(s), want = rec.rows[rows.length]; rows.push(got)
    if (got === want) return null
    if (want === undefined) return bad(s, 'rows', undefined, rowHash(got))
    const at = fields(s).findIndex((f, k) => got.slice(16 + k * 2, 18 + k * 2) !== want.slice(16 + k * 2, 18 + k * 2))
    return bad(s, at < 0 ? 'hash' : fields(s)[at][0], rowHash(want), rowHash(got))
  }
  let e = row(); if (e) return e
  for (;;) {
    for (; i < rec.cmds.length && rec.cmds[i][0] === s.tick; i++) {
      const [tick, side, type, args, want = null] = rec.cmds[i], got = apply(s, { side, type, args, tick })
      if (got !== want) return bad(s, 'cmds[' + i + '] ' + type + ' 的回傳', want, got)
    }
    if (i < rec.cmds.length && rec.cmds[i][0] < s.tick) return bad(s, 'cmds[' + i + '].tick', '不小於前一個指令', rec.cmds[i][0])
    if (s.over || s.tick >= end) break
    step(s); if (onTick) onTick(s)
    if (s.tick % rate === 0 && (e = row())) return e
  }
  if (i !== rec.cmds.length) return bad(s, 'cmds[' + i + '].tick', '不晚於結束', rec.cmds[i][0])
  if (rows.length !== rec.rows.length) return bad(s, 'rows', rec.rows.length, rows.length)
  const got = resultOf(s)
  for (const k in got) if (JSON.stringify(got[k]) !== JSON.stringify(rec.result[k])) return bad(s, 'result.' + k, rec.result[k], got[k])
  return { ok: true, state: s, rows }
}

__e.FORMAT = FORMAT
__e.secondRow = secondRow
__e.rowHash = rowHash
__e.resultOf = resultOf
__e.recorder = recorder
__e.replay = replay
})(__m[40] = {});
;(function (__e) {
const { compile, quotaAt } = __m[14];
const { pathLen } = __m[13];
const { canUse } = __m[12];

function incomeBand(mineM, theirsM, band) {
  const d = mineM - theirsM, top = Math.max(mineM, theirsM)
  if (d === 0 || Math.abs(d) < top * band) return '持平'
  return d > 0 ? '領先' : '落後'
}

function view(s, side) {
  if (!Number.isInteger(side) || !s.p[side]) throw Error('side 要是 0 或 1')
  const me = s.p[side], op = s.p[1 - side], R = s.rules, c = compile(R)
  const creep = k => ({ id: k.id, unit: k.unit, x: k.x, y: k.y, hp: k.hp, maxHp: k.maxHp, slowed: k.slow > 0, ...(k.shield !== undefined ? { shield: k.shield } : {}), ...(k.age !== undefined ? { age: k.age } : {}), ...(k.psn ? { psn: k.psn.map(q => ({ ...q })) } : {}) })
  const hpOf = t => { const max = t.valueM / 1000 * R.siege.towerHp; return { hp: max - t.dmg, maxHp: max } }
  const win = Math.floor(s.tick / c.window), used = me.quotaWin === win ? me.quotaUsed : {}
  const quota = {}
  for (const id in c.units) quota[id] = s.tick < c.units[id].openT || !canUse(R, id, side) ? 0 : Math.max(0, quotaAt(R, s.tick, me.incomeM, id) - (used[id] || 0))
  const book = {}; for (const k in me.ledger) book[k] = me.ledger[k] / 1000
  return {
    side, tick: s.tick, t: s.tick / R.tickRate, over: s.over, winner: s.winner, growth: s.esc,
    me: {
      gold: me.goldM / 1000, income: me.incomeM / 1000, lives: me.lives, ledger: book,
      towers: me.towers.map(t => ({ uid: t.uid, x: t.x, y: t.y, tier: t.tier, branch: t.branch, value: t.valueM / 1000, ...hpOf(t), undo: t.tier === 1 && s.tick - t.tick <= c.undo })),
      pathLen: pathLen(R.map, me.dist),
      queue: me.queue.slice(), quota,                 // quota＝這個名額窗還能送幾隻
      stats: { sent: me.stats.sent, sentGold: me.stats.sentM / 1000, built: me.stats.built, razed: me.stats.razed, kills: me.stats.kills, leaks: me.stats.leaks, steals: me.stats.steals },
    },
    opp: {
      lives: op.lives, pathLen: pathLen(R.map, op.dist),
      towers: op.towers.map(t => ({ x: t.x, y: t.y, tier: t.tier, branch: t.branch, ...hpOf(t) })),
    },
    incomeVs: incomeBand(me.incomeM, op.incomeM, R.view.evenBand), // 我方收入比對手：領先／持平／落後
    incoming: me.creeps.map(creep),                   // 走在我方路上的敵兵
    outgoing: op.creeps.map(creep),                   // 走在對手路上的我方兵
    seen: me.seen.map(([sec, unit, n]) => ({ sec, unit, n })), // 已經出現過的來兵
    rules: R,                                         // 公開的規則表（凍結，改不動）
  }
}

__e.incomeBand = incomeBand
__e.view = view
})(__m[41] = {});
return { rules: __m[12], core: __m[14], hash: __m[11], replay: __m[40], view: __m[41], path: __m[13], ai: __m[32] };
})();
exports.terrain = (function () {
const __m = [];
;(function (__e) {
const F = new Float64Array(1), U = new Uint32Array(F.buffer)

const keyId = k => { let h = 0x811c9dc5 | 0; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 0x01000193); return h }
const shapes = new Map()
function shapeOf(raw) {
  const tag = raw[0], old = shapes.get(tag)
  if (old && old.raw.length === raw.length) { let i = 0; while (i < raw.length && raw[i] === old.raw[i]) i++; if (i === raw.length) return old }
  const keys = raw.slice().sort(), sh = { raw, order: keys.map(k => raw.indexOf(k)), ids: keys.map(keyId) }
  shapes.set(tag, sh); return sh
}

let buf = new Int32Array(4096), len = 0
function room(n) { if (len + n > buf.length) { const b = new Int32Array(Math.max(buf.length * 2, len + n)); b.set(buf); buf = b } }
function put(x, skip) {
  room(4)
  if (typeof x === 'number') {
    const i = x | 0
    if (i === x) { buf[len++] = 1; buf[len++] = i; return }
    if (x !== x) throw Error('hash：資料裡有 NaN')
    F[0] = x; buf[len++] = 2; buf[len++] = U[0]; buf[len++] = U[1]; return
  }
  if (typeof x === 'string') { room(x.length + 2); buf[len++] = 3; buf[len++] = x.length; for (let i = 0; i < x.length; i++) buf[len++] = x.charCodeAt(i); return }
  if (x === null) { buf[len++] = 4; return }
  if (x === true) { buf[len++] = 5; return }
  if (x === false) { buf[len++] = 6; return }
  if (ArrayBuffer.isView(x)) { // 盤面（Uint8）、距離場（Int16）：4 格或 2 格併成一個 32 位元字
    const n = x.length; room(n + 2); buf[len++] = 9; buf[len++] = n
    if (x.BYTES_PER_ELEMENT === 1) for (let i = 0; i < n; i += 4) buf[len++] = (x[i] & 255) | (x[i + 1] & 255) << 8 | (x[i + 2] & 255) << 16 | (x[i + 3] & 255) << 24
    else if (x.BYTES_PER_ELEMENT === 2) for (let i = 0; i < n; i += 2) buf[len++] = (x[i] & 65535) | x[i + 1] << 16
    else throw Error('hash：不支援的陣列')
    return
  }
  if (Array.isArray(x)) { const n = x.length; buf[len++] = 7; buf[len++] = n; for (let i = 0; i < n; i++) put(x[i]); return }
  if (typeof x !== 'object') throw Error('hash：不支援的資料 ' + typeof x)
  if (skip) x = Object.fromEntries(Object.entries(x).filter(([k]) => !skip.includes(k)))
  const { raw, order, ids } = shapeOf(Object.keys(x)), vals = Object.values(x), n = raw.length
  buf[len++] = 8; buf[len++] = n
  for (let i = 0; i < n; i++) {
    const v = vals[order[i]]; room(3); buf[len++] = ids[i]
    if (typeof v === 'number' && (v | 0) === v) { buf[len++] = 1; buf[len++] = v } else put(v) // 整數最多，直接寫比較快
  }
}
const fin = x => { x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0).toString(16).padStart(8, '0') }
function hashData(v, skip) {
  len = 0; put(v, skip)
  let a = 0x811c9dc5 | 0, b = 0x9e3779b9 | 0; const d = buf, n = len
  for (let i = 0; i < n; i++) { const x = d[i]; a = Math.imul(a ^ x, 0x01000193); a ^= a >>> 15; b = Math.imul(b ^ x, 0x85ebca6b); b = (b << 13) | (b >>> 19) }
  return fin(a) + fin(b ^ a)
}

function rand01(seed, n, salt) {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca77) ^ Math.imul(salt + 1, 0xc2b2ae3d)
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function makeRng(seed) {
  let a = seed | 0
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

__e.hashData = hashData
__e.rand01 = rand01
__e.makeRng = makeRng
})(__m[3] = {});
;(function (__e) {
const { hashData } = __m[3];

const V1 = {
  tickRate: 20,                                   // 每秒 tick 數（TIM-03：0.05 秒）
  map: { w: 11, h: 25, spawnRows: 2, leakRows: 2, rocks: [], high: [], ore: [], flags: [], vein: [], blood: [], wind: [], trade: [], spawn: -1, gates: false }, // gates＝出入口會自己換格（path.js 的 gatesOf）； spawn 地面兵和飛兵出生在第 0 列第幾格，-1＝正中間；rocks 不能蓋、會擋路；high 高地；ore 礦脈（格索引 y*w+x）；flags 旗（走迷宮的兵照順序先碰）；vein 礦脈、blood 血脈、wind 風脈、trade 商脈（四種脈點都不能蓋，看自己盤面的地面路經過幾格）
  high: { range: 1, mul: 1.3 },                   // 高地上的塔：射程加、傷害倍率
  vein: { pct: 0.08 },                            // 礦脈：入帳那一刻，自己的路每經過一格，這次入帳多幾成
  blood: { pct: 0.06 },                           // 血脈：派兵那一刻每經過一格，這批兵血多幾成
  wind: { pct: 0.05 },                            // 風脈：同上，速度多幾成
  trade: { pct: 0.04, max: 0.3 },                 // 商脈：同上，價錢少幾成；max＝合計最多降幾成。加的收入不變
  rank: { max: 0 },                               // 兵階上限 N：高於 N 階的兵不能送，塔最高 N＋1 階；0＝不限
  ore: { income: 3, mul: 0.5 },                   // 礦脈上的塔：每階每次入帳多幾點收入、傷害倍率
  crowd: { from: 0, step: 0 },                    // 第 from 座以後，每多一座牆再貴 step 金；0＝關
  cap: 0,                                         // 塔座數上限（牆也算）；0＝不設
  roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'fast', 'eagle', 'wyvern', 'tank', 'siegeU'] }, // 這一方能用的塔和兵
  start: { gold: 150, income: 15, lives: 25 },    // 困難值（ECO-01）
  wave: { every: 15, growFrom: 135, grow: 1.0150374377332099 }, // TIM-02、UNT-02：每波 ×1.01^1.5，實測第一次在 135 秒
  pay: { lag: 10, mul: 1.5 },                     // ECO-02：波次後 10 秒入帳，收入×1.5
  send: { gap: 0.25, refund: 0.073, firstOut: 15 }, // 出兵間隔（ACT-06c）、返金（ECO-04）；firstOut＝雙方的兵最早第幾秒出隊伍（開局準備時間）
  quota: { window: 20, perMinute: 0.1, incomeFrom: 120, incomeMul: 2 }, // ACT-06b
  sell: { rate: 0.8, undo: 3, lock: 0, ghost: 0 }, // ACT-04、ACT-04a。防開關門候選 A：lock＝蓋好幾秒內不能賣；B：ghost＝賣掉的格子再擋幾秒。0＝關
  stray: { mul: 0, add: 10, siege: 2.45 },         // 防開關門候選 C：地面兵走超過「出生時路長×mul＋add」格後直走拆牆，每秒拆 siege（同劍士）。mul 0＝關
  spawnJitter: 0.6,                               // UNT-03：x＝5.5±0.3
  towers: {                                       // TWR-01、PAR-TWR、PAR-BR-gen（1 階是牆，傷害 0）
    1: { cost: 10, dps: 0, cd: 0.66, range: 3.5 },
    2: { cost: 30, dps: 4.8, cd: 0.9, range: 4.5 },
    3: { cost: 150, dps: 22, cd: 1, range: 5.5 },
    4: { cost: 1000, dps: 125, cd: 1, range: 6 },
  },
  branches: {                                     // TWR-02：mul＝對各兵類傷害倍率，0＝打不到
    rapid: { name: '連射', cd: 0.3, range: 0, slow: 0, mul: { normal: 1, fast: 2.5, hard: 0.5, air: 0.5 } },
    heavy: { name: '重弩', cd: 2, range: 0, slow: 0, mul: { normal: 1, fast: 0.5, hard: 2.5, air: 0.5 } },
    aa: { name: '對空', cd: 0.8, range: 1, slow: 0.2, mul: { normal: 0, fast: 0, hard: 0, air: 2 } },
    frost: { name: '冰凍', cd: 1, range: 0, slow: 0.4, area: 1.5, est: 6, mul: { normal: 0.15, fast: 0.15, hard: 0.15, air: 0.15 } },
    splash: { name: '爆破', cd: 1.8, range: 0, slow: 0, area: 1.4, est: 1.8, mul: { normal: 0.9, fast: 0.7, hard: 0.7, air: 0 } },
    gen: { name: '通用弩', cd: 0.7, range: 0.5, slow: 0, mul: { normal: 1.2, fast: 1.2, hard: 1.2, air: 1.2 } },
  },
  slowTime: 1,                                    // TWR-06
  siege: { towerHp: 1, healWall: 50, healTower: 253, healBase: 7680, reach: 0.03 }, // UNT-05、TWR-04
  gap: { radius: 2.5, time: 30, max: 7 },         // UNT-06：被拆缺口的通量上限，max 0＝不設
  units: {                                        // UNT-01、ECO-03、ECO-05、TIM-01、ACT-06b
    sheep: { name: '羊', cls: 'normal', cost: 10, inc: 1.5, hp: 3, spd: 1.6, bounty: 4, open: 0, quota: 30, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    wolf: { name: '狼', cls: 'fast', cost: 30, inc: 3, hp: 16, spd: 2.8, bounty: 8, open: 27, quota: 20, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    spider: { name: '蝙蝠', cls: 'air', cost: 70, inc: 6, hp: 45, spd: 1.8, bounty: 15, open: 63, quota: 12, leak: 1, fly: true, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    sword: { name: '劍士', cls: 'hard', cost: 150, inc: 10, hp: 155, spd: 1.7, bounty: 25, open: 75, quota: 8, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 2.45, smash: false },
    shade: { name: '影子', cls: 'fast', cost: 220, inc: 19, hp: 300, spd: 2.8, bounty: 48, open: 117, quota: 6, leak: 1, fly: false, steal: true, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    fast: { name: '疾行者', cls: 'fast', cost: 1150, inc: 0, hp: 2430, spd: 3.6, bounty: 114, open: 240, quota: 3, leak: 2, fly: false, steal: false, accel: 0.2, accelMax: 3, lanes: false, siege: 0, smash: false },
    eagle: { name: '雷鷹', cls: 'air', cost: 675, inc: 0, hp: 1418, spd: 1.8, bounty: 88, open: 240, quota: 2, leak: 1, fly: true, steal: false, accel: 0, accelMax: 3, lanes: true, siege: 0, smash: false },
    wyvern: { name: '飛龍', cls: 'air', cost: 300, inc: 20, hp: 400, spd: 1.8, bounty: 50, open: 270, quota: 6, leak: 1, fly: true, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false },
    tank: { name: '犀牛', cls: 'hard', cost: 720, inc: 36, hp: 1109, spd: 1.7, bounty: 90, open: 288, quota: 4, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 12.25, smash: false },
    siegeU: { name: '狂戰士', cls: 'hard', cost: 2400, inc: 0, hp: 7680, spd: 1.08, bounty: 360, open: 360, quota: 1, leak: 1, fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 49, smash: true },
  },
  eagleLanes: [2, 5, 8],                          // UNT-11
  lockedUnits: ['boss'],                          // UNT-09：有這個代號但不開放
  view: { evenBand: 0.1 },                        // 收入差 <10%（分母取較大者）＝持平
}

const unit = o => ({ fly: false, steal: false, accel: 0, accelMax: 3, lanes: false, siege: 0, smash: false, leak: 1, ...o })
Object.assign(V1.units, {
  water: unit({ name: '水靈', cls: 'normal', cost: 120, inc: 9, hp: 85, spd: 1.8, bounty: 14, open: 60, quota: 8, split: 2, splitTo: 'waterling' }),
  waterling: unit({ name: '小水靈', cls: 'normal', cost: 40, inc: 0, hp: 45, spd: 2.3, bounty: 3, open: 0, quota: 0 }),
  earth: unit({ name: '石衛', cls: 'hard', cost: 200, inc: 12, hp: 330, spd: 1.6, bounty: 32, open: 75, quota: 4, guard: 4 }),
  nature: unit({ name: '樹靈', cls: 'normal', cost: 180, inc: 12, hp: 170, spd: 1.8, bounty: 28, open: 75, quota: 3, heal: 0.05, healR: 2.5 }),
  fire: unit({ name: '火靈', cls: 'fast', cost: 160, inc: 11, hp: 140, spd: 2.5, bounty: 24, open: 60, quota: 5, stun: 2, stunR: 2.5 }),
})
for (const u of Object.values(V1.units)) for (const [k, v] of Object.entries({ split: 0, splitTo: '', guard: 0, heal: 0, healR: 0, stun: 0, stunR: 0 })) if (!(k in u)) u[k] = v
const RANK = { sheep: 0, wolf: 1, spider: 1, sword: 1, shade: 2, wyvern: 2, tank: 2, eagle: 3, fast: 3, siegeU: 3 }
for (const [k, u] of Object.entries(V1.units)) u.rank = RANK[k] ?? 9
for (const b of Object.values(V1.branches)) for (const [k, v] of Object.entries({ area: 0, est: 1 })) if (!(k in b)) b[k] = v
const LISTS = { 'map.rocks': 'cell', 'map.high': 'cell', 'map.ore': 'cell', 'map.flags': 'cell', 'map.vein': 'cell', 'map.blood': 'cell', 'map.wind': 'cell', 'map.trade': 'cell', 'roster.branches': 'branches', 'roster.units': 'units' } // 可以是任意長度的陣列
const okList = (kind, v) => Array.isArray(v) && new Set(v).size === v.length && v.every(x => kind === 'cell' ? Number.isInteger(x) && x >= V1.map.spawnRows * V1.map.w && x < (V1.map.h - V1.map.leakRows) * V1.map.w : typeof x === 'string' && Object.hasOwn(V1[kind], x) && !(kind === 'units' && V1.units[x].quota === 0))

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o) } return o }
const copy = v => Array.isArray(v) ? v.map(copy) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v

function flatten(o, pre, out) {
  if (!isObj(o)) throw Error('規則覆寫要是物件')
  for (const k of Object.keys(o).sort()) { const p = pre ? pre + '.' + k : k; if (isObj(o[k])) flatten(o[k], p, out); else out[p] = copy(o[k]) }
  return out
}

function makeRules(overrides = {}) {
  const r = copy(V1), flat = flatten(overrides, '', {}), used = {}
  for (const path of Object.keys(flat).sort()) {
    const ks = path.split('.'), last = ks.pop(); let o = r
    for (const k of ks) { if (o === null || typeof o !== 'object' || !Object.hasOwn(o, k)) throw Error('不認得的規則路徑：' + path); o = o[k] }
    if (o === null || typeof o !== 'object' || !Object.hasOwn(o, last) || (Array.isArray(o) && !/^\d+$/.test(last)) || isObj(o[last])) throw Error('不認得的規則路徑：' + path)
    const old = o[last], v = flat[path]
    const bad = path === 'map.spawn' ? !(Number.isInteger(v) && v >= -1 && v < V1.map.w) : LISTS[path] ? !okList(LISTS[path], v) : Array.isArray(old) ? !Array.isArray(v) || !v.length || v.some(x => typeof x !== typeof old[0] || (typeof x === 'number' && !Number.isFinite(x))) : typeof v !== typeof old || (typeof v === 'number' && !(Number.isFinite(v) && v >= 0))
    if (bad) throw Error('規則值不合：' + path + '＝' + JSON.stringify(v))
    o[last] = v; used[path] = v
  }
  const hash = rulesHash(r)
  return freeze({ ...r, hash, overrides: used })
}

function rulesHash(rules) {
  const skip = ['hash', 'overrides'], { flags, vein, blood, wind, trade, spawn, gates, ...map } = rules.map, same = k => JSON.stringify(rules[k]) === JSON.stringify(V1[k])
  if (!gates) { const { gates: _, ...m } = rules.map; rules = { ...rules, map: m } } // 開關關著時不算進雜湊，舊對局檔照樣能重播
  if (gates || flags.length || vein.length || blood.length || wind.length || trade.length || spawn >= 0 || rules.rank.max > 0 || !['blood', 'wind', 'trade'].every(same) || Object.keys(V1.units).some(u => rules.units[u].rank !== V1.units[u].rank)) return hashData(rules, skip)
  if (same('vein')) skip.push('vein')
  const units = Object.fromEntries(Object.entries(rules.units).map(([k, { rank, ...u }]) => [k, u]))
  return hashData({ ...rules, map, units }, [...skip, 'blood', 'wind', 'trade', 'rank'])
}
const V0 = Object.freeze({ 'units.wyvern.hp': 233, 'send.firstOut': 0, 'sell.lock': 0, 'sell.ghost': 0, 'stray.mul': 0 })
const topTier = rules => { const all = Math.max(...Object.keys(rules.towers).map(Number)); return rules.rank.max > 0 ? Math.min(all, Math.floor(rules.rank.max) + 1) : all }
const DEFAULT_RULES = makeRules()

__e.makeRules = makeRules
__e.rulesHash = rulesHash
__e.V0 = V0
__e.topTier = topTier
__e.DEFAULT_RULES = DEFAULT_RULES
})(__m[4] = {});
;(function (__e) {
const nbr = new Map()
function neighbors(w, h) {
  const key = w * 1000 + h; let n = nbr.get(key); if (n) return n
  n = new Int16Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    n[i] = y + 1 < h ? (y + 1) * w + x : -1; n[i + 1] = x + 1 < w ? y * w + x + 1 : -1
    n[i + 2] = x > 0 ? y * w + x - 1 : -1; n[i + 3] = y > 0 ? (y - 1) * w + x : -1
  }
  nbr.set(key, n); return n
}

function makeGrid(map, towers = []) {
  const g = new Uint8Array(map.w * map.h)
  if (map.rocks) for (const i of map.rocks) g[i] = 1 // 岩石：不能蓋、地面兵要繞
  for (const t of towers) g[t.y * map.w + t.x] = 1
  return g
}

function nearest(map, y, c, ok) {
  for (let d = 0; d < map.w; d++) for (const x of d ? [c - d, c + d] : [c]) if (x >= 0 && x < map.w && ok(y * map.w + x)) return y * map.w + x
  return -1
}
function gatesOf(map, grid) {
  if (!map.gates) return null
  const F = map.flags || [], home = spawnIndex(map), mid = Math.floor(map.w / 2), none = { in: -1, out: -1 }, out = d => nearest(map, map.h - 1, mid, i => d[i] >= 0)
  if (F.length) { // 旗都要在同一塊，所以從第 1 支旗淹一次就夠
    if (grid[F[0]]) return none
    const d = flow(map, grid, F[0]); if (F.some(f => d[f] < 0)) return none
    const g = { in: nearest(map, 0, home, i => d[i] >= 0), out: out(d) }; return g.in < 0 || g.out < 0 ? none : g
  }
  const seen = new Set(); for (;;) {
    const i = nearest(map, 0, home, k => !grid[k] && !seen.has(k)); if (i < 0) return none
    const d = flow(map, grid, i), o = out(d); if (o >= 0) return { in: i, out: o }
    for (let x = 0; x < map.w; x++) if (d[x] >= 0) seen.add(x)
  }
}

function flow(map, grid, goal = -1, base = 0) {
  const { w, h } = map, n = neighbors(w, h), d = new Int16Array(w * h).fill(-1), q = new Int16Array(w * h)
  let a = 0, b = 0
  if (goal < 0 && map.gates) { goal = gatesOf(map, grid).out; if (goal < 0) return d }
  if (goal >= 0) { d[goal] = base; q[b++] = goal } else for (let x = 0; x < w; x++) { const i = (h - 1) * w + x; d[i] = 0; q[b++] = i }
  while (a < b) {
    const i = q[a++], v = d[i] + 1
    for (let k = i * 4, e = k + 4; k < e; k++) { const j = n[k]; if (j < 0 || d[j] >= 0 || grid[j]) continue; d[j] = v; q[b++] = j }
  }
  return d
}

function legs(map, grid) {
  const F = map.flags || [], out = [flow(map, grid)]
  for (let k = F.length - 1; k >= 0; k--) { const rest = out[0][F[k]]; out.unshift(rest < 0 ? new Int16Array(map.w * map.h).fill(-1) : flow(map, grid, F[k], rest)) }
  return out
}

const spawnIndex = map => map.spawn >= 0 ? map.spawn : Math.floor(map.w / 2) // 入口：沒給就正中間。有出入口的圖這只是「優先的位置」，真正的入口用 entryOf
const entryOf = (map, dist) => map.gates ? nearest(map, 0, spawnIndex(map), i => dist[i] >= 0) : spawnIndex(map)
const SPOTS = ['vein', 'blood', 'wind', 'trade']
const hasSpots = map => SPOTS.some(k => map[k]?.length)
function hitsOf(map, cells) { const on = new Set(cells.map(([x, y]) => y * map.w + x)); return Object.fromEntries(SPOTS.map(k => [k, (map[k] || []).filter(i => on.has(i)).length])) }
const pathLen = (map, dist) => { const i = entryOf(map, dist); return i < 0 ? -1 : dist[i] }

function nextIndex(map, dist, i) {
  const n = neighbors(map.w, map.h)
  let bd = dist[i], best = -1; if (bd < 0) bd = 1e9
  for (let k = i * 4, e = k + 4; k < e; k++) { const j = n[k]; if (j < 0) continue; const d = dist[j]; if (d >= 0 && d < bd) { bd = d; best = j } }
  return best
}

function laneCells(map, dist) {
  const out = []; let i = entryOf(map, dist)
  while (i >= 0) { out.push([i % map.w, Math.floor(i / map.w)]); if (dist[i] <= 0) break; i = nextIndex(map, dist, i) }
  return out
}

function routeCells(map, D) {
  const F = map.flags || [], out = []; let i = entryOf(map, D[0]), k = 0
  if (i < 0 || D[0][i] < 0) return laneCells(map, D[0])
  for (;;) {
    out.push([i % map.w, Math.floor(i / map.w)]); while (k < F.length && i === F[k]) k++
    if (k === F.length && D[k][i] <= 0) return out
    i = nextIndex(map, D[k], i)
  }
}

const cellOf = (map, c) => Math.min(map.h - 1, Math.max(0, Math.floor(c.y))) * map.w + Math.min(map.w - 1, Math.max(0, Math.floor(c.x)))

function checkCell(map, grid, grounds, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= map.w || y < map.spawnRows || y >= map.h - map.leakRows) return 'cell'
  const at = y * map.w + x
  if (grid[at] || map.flags?.includes(at) || SPOTS.some(k => map[k]?.includes(at))) return 'cell' // 旗、脈點不能蓋
  for (const c of grounds) if (Math.floor(c.x) === x && Math.floor(c.y) === y) return 'creep'
  const g = grid.slice(); g[at] = 1
  const d = flow(map, g)
  if (d[spawnIndex(map)] < 0 && (!map.gates || entryOf(map, d) < 0)) return 'block'
  if (map.flags) for (const f of map.flags) if (d[f] < 0) return 'block' // 每支旗都通到出口＝每一段都通
  let old = null
  for (const c of grounds) { const i = cellOf(map, c); if (d[i] < 0 && !(map.gates && (old ||= flow(map, grid))[i] < 0)) return 'block' }
  return null
}

__e.makeGrid = makeGrid
__e.gatesOf = gatesOf
__e.flow = flow
__e.legs = legs
__e.spawnIndex = spawnIndex
__e.entryOf = entryOf
__e.SPOTS = SPOTS
__e.hasSpots = hasSpots
__e.hitsOf = hitsOf
__e.pathLen = pathLen
__e.nextIndex = nextIndex
__e.laneCells = laneCells
__e.routeCells = routeCells
__e.cellOf = cellOf
__e.checkCell = checkCell
})(__m[5] = {});
;(function (__e) {
const { DEFAULT_RULES, topTier } = __m[4];
const { hashData, rand01 } = __m[3];
const { makeGrid, flow, legs, nextIndex, cellOf, checkCell, spawnIndex, entryOf, pathLen, routeCells, hitsOf, hasSpots, SPOTS } = __m[5];

const FAR = 1e9 // 還沒走過的兵沒有「離出口距離」，塔不會選它
const SALT_X = 1, SALT_LANE = 2, SALT_COL = 3
const LEDGER = ['income', 'refund', 'bounty', 'build', 'upgrade', 'sell', 'send']

const compiled = new WeakMap()
function compile(rules) {
  let c = compiled.get(rules); if (c) return c
  const whole = (v, mul, what) => { const n = Math.round(v * mul); if (Math.abs(v * mul - n) > 1e-6) throw Error('規則值換不成整數單位：' + what + '＝' + v); return n }
  const ticks = (sec, what) => whole(sec, rules.tickRate, what), money = (g, what) => whole(g, 1000, what)
  const R = rules, dt = 1 / R.tickRate
  c = {
    dt, start: { gold: money(R.start.gold, 'start.gold'), income: money(R.start.income, 'start.income'), lives: whole(R.start.lives, 1, 'start.lives') },
    wave: ticks(R.wave.every, 'wave.every'), growFrom: ticks(R.wave.growFrom, 'wave.growFrom'), lag: ticks(R.pay.lag, 'pay.lag'),
    payPm: whole(R.pay.mul, 1000, 'pay.mul'), refundPpm: whole(R.send.refund, 1e6, 'send.refund'), sellPpm: whole(R.sell.rate, 1e6, 'sell.rate'),
    gap: ticks(R.send.gap, 'send.gap'), firstOut: ticks(R.send.firstOut, 'send.firstOut'), window: ticks(R.quota.window, 'quota.window'), quotaFrom: money(R.quota.incomeFrom, 'quota.incomeFrom'),
    undo: ticks(R.sell.undo, 'sell.undo'), lock: ticks(R.sell.lock, 'sell.lock'), ghost: ticks(R.sell.ghost, 'sell.ghost'), slow: ticks(R.slowTime, 'slowTime'), gapTime: ticks(R.gap.time, 'gap.time'), gapR2: R.gap.radius * R.gap.radius,
    maxTier: Math.max(...Object.keys(R.towers).map(Number)), topTier: topTier(R), towerCost: {}, units: {}, stat: {},
  }
  if (c.wave < 1 || c.gap < 1 || c.window < 1) throw Error('波次、出兵間隔、名額窗至少要 1 tick')
  if (c.lag >= c.wave) throw Error('入帳延後要小於一波')
  for (const id in R.units) { const u = R.units[id]; c.units[id] = { ...u, id, costM: money(u.cost, id + '.cost'), incM: money(u.inc, id + '.inc'), splitN: whole(u.split, 1, id + '.split'), stunT: ticks(u.stun, id + '.stun'), bountyM: money(u.bounty, id + '.bounty'), openT: ticks(u.open, id + '.open'), leak: whole(u.leak, 1, id + '.leak') } }
  for (const t in R.towers) {
    const T = R.towers[t]; c.towerCost[t] = money(T.cost, 'towers.' + t)
    const mk = B => ({ dmg: T.dps * (T.cd * B.cd), cdT: Math.round(T.cd * B.cd * R.tickRate * 1e6) / 1e6, range: T.range + B.range, r2: (T.range + B.range) * (T.range + B.range), slow: B.slow, mul: B.mul, area: B.area || 0 })
    if (+t === 1) c.stat['1'] = mk({ cd: 1, range: 0, slow: 0, mul: { normal: 1, fast: 1, hard: 1, air: 1 } })
    else for (const b in R.branches) c.stat[t + b] = mk(R.branches[b])
  }
  for (const k of Object.keys(c.stat)) {
    const S = c.stat[k], range = S.range + R.high.range
    c.stat[k + '^'] = { ...S, dmg: S.dmg * R.high.mul, range, r2: range * range }; c.stat[k + '$'] = { ...S, dmg: S.dmg * R.ore.mul }
  }
  c.land = {}; for (const i of R.map.high) c.land[i] = '^'; for (const i of R.map.ore) c.land[i] = '$'; c.w = R.map.w
  c.rock = new Set(R.map.rocks); c.oreM = money(R.ore.income, 'ore.income'); c.spots = hasSpots(R.map); c.spotPpm = Object.fromEntries(SPOTS.map(k => [k, whole(R[k].pct, 1e6, k + '.pct')])); c.tradeMax = whole(R.trade.max, 1e6, 'trade.max'); if (c.tradeMax >= 1e6) throw Error('商脈最多降價要小於 100%'); c.crowdFrom = whole(R.crowd.from, 1, 'crowd.from'); c.crowdM = money(R.crowd.step, 'crowd.step'); c.cap = whole(R.cap, 1, 'cap')
  if (R.map.rocks.some(i => c.land[i]) || R.map.high.some(i => c.land[i] !== '^')) throw Error('岩石、高地、礦脈不能同一格')
  const spots = [...R.map.rocks, ...R.map.high, ...R.map.ore, ...R.map.flags, ...SPOTS.flatMap(k => R.map[k])]
  if ((c.spots || R.map.flags.length) && new Set(spots).size !== spots.length) throw Error('岩石、高地、脈點、旗不能同一格')
  if (R.map.flags.length && pathLen(R.map, legs(R.map, makeGrid(R.map))[0]) < 0) throw Error('岩石把旗圍死了')
  if (R.map.rocks.length && pathLen(R.map, flow(R.map, makeGrid(R.map))) < 0) throw Error('岩石把路堵死了')
  for (const k in c.stat) if (!(c.stat[k].cdT > 0)) throw Error('塔的攻擊間隔要大於 0')
  compiled.set(rules, c); return c
}
const towerStat = (rules, tier, branch, x, y) => { const c = compile(rules); return c.stat[(tier === 1 ? '1' : tier + branch) + (x === undefined ? '' : c.land[y * c.w + x] || '')] }
const statOf = (c, t) => c.stat[(t.tier === 1 ? '1' : t.tier + t.branch) + (c.land[t.y * c.w + t.x] || '')]
const wallCostM = (c, p) => c.towerCost[1] + (c.crowdFrom > 0 ? Math.max(0, p.towers.length + 1 - c.crowdFrom) * c.crowdM : 0)
const oreM = (c, p) => { let n = 0; for (const t of p.towers) if (c.land[t.y * c.w + t.x] === '$') n += t.tier * c.oreM; return n }
const hits = (R, p) => hitsOf(R.map, compile(R).spots ? routeCells(R.map, p.legs || [p.dist]) : [])
const boostOf = (c, h) => ({ hp: c.spotPpm.blood * h.blood, spd: c.spotPpm.wind * h.wind, cut: Math.min(c.tradeMax, c.spotPpm.trade * h.trade) })
const priceM = (c, h, unit) => Math.round(c.units[unit].costM * (1e6 - boostOf(c, h).cut) / 1e6)
const payM = (c, p) => Math.floor((p.incomeM + oreM(c, p)) * c.payPm / 1000)
const veinM = (c, p, h) => Math.floor(payM(c, p) * c.spotPpm.vein * h.vein / 1e6)
const rulesOf = (s, side) => s.rs[side]

function newGame(rules = DEFAULT_RULES, seed = 1) {
  const rs = Array.isArray(rules) ? rules : [rules, rules] // 雙方可以各一份：兵的數值看送方，塔、地形看守方
  if (rs.length !== 2 || rs.some(r => !r || !r.hash)) throw Error('rules 要用 makeRules() 產生')
  const clock = r => JSON.stringify([r.tickRate, r.wave, r.pay.lag, r.map.w, r.map.h, r.map.spawnRows, r.map.leakRows])
  if (clock(rs[0]) !== clock(rs[1])) throw Error('雙方的時間、波次、棋盤大小要相同')
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('seed 要是 0～4294967295 的整數')
  const side = i => {
    const rules = rs[i], c = compile(rules)
    const grid = makeGrid(rules.map), L = legs(rules.map, grid)
    return {
      goldM: c.start.gold, incomeM: c.start.income, lives: c.start.lives,
      ledger: { start: c.start.gold, income: 0, refund: 0, bounty: 0, build: 0, upgrade: 0, sell: 0, send: 0 },
      towers: [], grid, dist: L[0],     // dist＝還沒碰旗的兵看的距離場（沒有旗就是到出口）
      ...(rules.map.flags.length ? { legs: L } : {}),          // 有旗才有：碰過 k 支旗的兵看第 k 份
      ...(rules.map.vein.length ? { veinM: 0 } : {}),          // 有礦脈才有：上次入帳多拿的錢
      ...(rules.map.blood.length || rules.map.wind.length ? { boost: [] } : {}), // 有血脈、風脈才有：和 queue 同長，每隻派出時記下的 [血加成, 速加成]（ppm）
      creeps: [],                        // 走在這一方路上的敵兵
      nextCreep: 1, gaps: [],            // 被拆掉的缺口 {x,y,tick}
      queue: [], nextOut: c.firstOut,    // 自己的出兵隊伍、下一隻最早的出發 tick（開局準備時間內只排隊）
      quotaWin: 0, quotaUsed: {},
      seen: [],                          // 來過這條路的兵：[秒, 兵種, 隻數]
      ...(c.ghost > 0 ? { ghosts: [] } : {}), // 候選 B：賣掉了但還擋著的格子 {i,tick}
      stats: { sent: 0, sentM: 0, built: 0, razed: 0, kills: 0, leaks: 0, steals: 0 },
    }
  }
  return { rules: rs[0], rs, rulesHash: rs[0].hash === rs[1].hash ? rs[0].hash : rs[0].hash + '+' + rs[1].hash, seed, tick: 0, esc: 1, nextUid: 1, over: false, winner: null, p: [side(0), side(1)] }
}

const add = (p, kind, m) => { p.goldM += m; p.ledger[kind] += m }

function apply(s, cmd) {
  if (!cmd || !Number.isInteger(cmd.side) || !s.p[cmd.side]) return 'side'
  if (s.over) return 'over'
  if (cmd.tick !== undefined && cmd.tick !== s.tick) return 'tick'
  const a = Array.isArray(cmd.args) ? cmd.args : [], p = s.p[cmd.side], R = s.rs[cmd.side], c = compile(R), foe = compile(s.rs[1 - cmd.side])
  if (cmd.type === 'build') return build(s, R, p, c, foe, a[0], a[1])
  if (cmd.type === 'upgrade') return upgrade(R, p, c, a[0], a[1])
  if (cmd.type === 'sell') return sell(s, R, p, c, foe, a[0])
  if (cmd.type === 'send') return send(s, R, p, c, a[0], a.length < 2 ? 1 : a[1])
  return 'type'
}

const relane = (R, p) => { const L = legs(R.map, p.grid); p.dist = L[0]; if (p.legs) p.legs = L }

function build(s, R, p, c, foe, x, y) {
  if (c.cap > 0 && p.towers.length >= c.cap) return 'cap'
  const cost = wallCostM(c, p)
  if (p.goldM < cost) return 'gold'
  const bad = checkCell(R.map, p.grid, p.creeps.filter(k => !foe.units[k.unit].fly), x, y)
  if (bad) return bad
  add(p, 'build', -cost)
  p.grid[y * R.map.w + x] = 1
  p.towers.push({ uid: s.nextUid++, x, y, tier: 1, branch: null, valueM: cost, cd: 0, dmg: 0, stun: 0, tick: s.tick, scanM: -1, scanTier: 1 })
  p.stats.built++
  relane(R, p); return null
}

function upgrade(R, p, c, uid, branch) {
  const t = p.towers.find(k => k.uid === uid)
  if (!t) return 'none'
  if (t.tier >= c.maxTier) return 'max'
  if (t.tier >= c.topTier) return 'rank' // 這關的塔階上限
  if (t.tier === 1 && (branch === undefined || branch === null)) return 'nobr'
  const cost = c.towerCost[t.tier + 1]
  if (p.goldM < cost) return 'gold'
  if (t.tier === 1) { if (typeof branch !== 'string' || !R.roster.branches.includes(branch)) return 'br'; t.branch = branch }
  add(p, 'upgrade', -cost); t.valueM += cost; t.tier++
  return null
}

function sell(s, R, p, c, foe, uid) {
  const i = p.towers.findIndex(k => k.uid === uid)
  if (i < 0) return 'none'
  const t = p.towers[i], age = s.tick - t.tick
  if (age < c.lock && !(t.tier === 1 && age <= c.undo && p.creeps.every(k => foe.units[k.unit].fly))) return 'new'
  add(p, 'sell', t.tier === 1 && age <= c.undo ? t.valueM : Math.floor(t.valueM * c.sellPpm / 1e9) * 1000)
  if (c.ghost > 0) { p.ghosts.push({ i: t.y * R.map.w + t.x, tick: s.tick }); p.towers.splice(i, 1); return null } // 格子先不空出來，路不變
  removeTower(R, p, i); return null
}
function removeTower(R, p, i) { const t = p.towers[i]; p.grid[t.y * R.map.w + t.x] = 0; p.towers.splice(i, 1); relane(R, p) }

function quotaAt(rules, tick, incomeM, unit) {
  const c = compile(rules), u = c.units[unit], Q = rules.quota
  return Math.floor(u.quota * (1 + Q.perMinute * tick * c.dt / 60 + (u.costM >= c.quotaFrom ? Q.incomeMul * incomeM / 1e6 : 0)) + 1e-9)
}

function send(s, R, p, c, unit, n) {
  if (typeof unit !== 'string') return 'none'
  if (R.lockedUnits.includes(unit)) return 'locked'
  if (!Object.hasOwn(c.units, unit)) return 'none'
  if (!R.roster.units.includes(unit)) return 'locked'
  if (!Number.isInteger(n) || n < 1) return 'n'
  const u = c.units[unit]
  if (R.rank.max > 0 && u.rank > R.rank.max) return 'rank' // 這關的兵階上限
  if (s.tick < u.openT) return 'locked'
  const win = Math.floor(s.tick / c.window), had = p.quotaWin === win ? p.quotaUsed[unit] || 0 : 0
  const h = hits(R, p), costM = priceM(c, h, unit), back = Math.floor(costM * c.refundPpm / 1e6) // 價錢看這一刻的路
  let gold = p.goldM
  for (let k = 0; k < n; k++) {
    if (gold < costM) return 'gold'
    if (had + k >= quotaAt(R, s.tick, p.incomeM + k * u.incM, unit)) return 'cap'
    gold += back - costM
  }
  if (p.quotaWin !== win) { p.quotaWin = win; p.quotaUsed = {} }
  p.quotaUsed[unit] = had + n
  add(p, 'send', -costM * n); add(p, 'refund', back * n)
  p.incomeM += u.incM * n; p.stats.sent += n; p.stats.sentM += costM * n
  const b = p.boost && boostOf(c, h)
  for (let k = 0; k < n; k++) { p.queue.push(unit); if (b) p.boost.push([b.hp, b.spd]) }
  return null
}

function step(s) {
  if (s.over) return s
  const cs = [compile(s.rs[0]), compile(s.rs[1])], c = cs[0], R = s.rules // 時間、波次雙方相同
  s.tick++
  if (s.tick >= c.wave + c.lag && (s.tick - c.lag) % c.wave === 0) s.p.forEach((p, i) => {
    const more = p.veinM === undefined ? 0 : veinM(cs[i], p, hits(s.rs[i], p)); add(p, 'income', payM(cs[i], p) + more)
    if (p.veinM !== undefined) p.veinM = more
  })
  if (s.tick % c.wave === 0 && s.tick >= c.growFrom) s.esc *= R.wave.grow
  for (let i = 0; i < 2; i++) release(s, i, cs[i], s.p[i], s.p[1 - i])
  const lost = [0, 0], stolen = [0, 0]
  for (let i = 0; i < 2; i++) lane(s, cs[i], cs[1 - i], s.p[i], s.p[1 - i], i, lost, stolen)
  for (let i = 0; i < 2; i++) s.p[i].lives = Math.max(0, s.p[i].lives - lost[i] + stolen[i])
  const dead = s.p.map(p => p.lives <= 0)
  if (dead[0] || dead[1]) { s.over = true; s.winner = dead[0] && dead[1] ? -1 : dead.indexOf(false) }
  return s
}

function spawnSpot(rules, seed, tick, unit, entry) {
  const u = rules.units[unit], w = rules.map.w
  if (u.lanes && entry === undefined) return rules.eagleLanes[Math.floor(rand01(seed, tick, SALT_LANE) * rules.eagleLanes.length)] + 0.5
  if (u.siege > 0) return Math.floor(rand01(seed, tick, SALT_COL) * w) + 0.5
  return (entry ?? spawnIndex(rules.map)) + 0.5 + (rand01(seed, tick, SALT_X) - 0.5) * rules.spawnJitter
}

function release(s, side, c, from, to) {
  const R = s.rs[side], T = s.rs[1 - side]
  if (!from.queue.length || s.tick < from.nextOut) return
  const unit = from.queue.shift(), b = from.boost?.shift(), hp = c.units[unit].hp * s.esc * (1 + (b ? b[0] : 0) / 1e6)
  from.nextOut = s.tick + c.gap
  const k = { id: to.nextCreep++, unit, x: spawnSpot(R, s.seed, s.tick, unit, T.map.gates ? entryOf(T.map, to.dist) : undefined), y: 0.5, hp, maxHp: hp, slow: 0, slowBy: 0, walked: 0, dist: FAR, dead: false }
  if (T.stray.mul > 0) { k.went = 0; k.limit = pathLen(T.map, to.dist) * T.stray.mul + T.stray.add } // 候選 C
  if (b && b[1]) k.quick = 1 + b[1] / 1e6 // 風脈：跑快幾倍
  if (to.legs) k.flag = 0 // 碰過幾支旗
  to.creeps.push(k)
  const sec = Math.floor(s.tick / s.rules.tickRate), last = to.seen[to.seen.length - 1]
  if (last && last[0] === sec && last[1] === unit) last[2]++; else to.seen.push([sec, unit, 1])
}

function lane(s, c, co, p, o, side, lost, stolen) {
  const R = s.rs[side], { w, h, gates } = R.map, dt = c.dt
  if (p.gaps.length) p.gaps = p.gaps.filter(g => s.tick - 1 - g.tick <= c.gapTime)
  if (c.ghost > 0 && p.ghosts.length && s.tick - p.ghosts[0].tick >= c.ghost) {
    while (p.ghosts.length && s.tick - p.ghosts[0].tick >= c.ghost) p.grid[p.ghosts.shift().i] = 0
    relane(R, p)
  }
  const held = p.gaps.length && R.gap.max > 0 ? gapBefore(c, co, p) : null
  const rams = [], F = R.map.flags
  for (const k of p.creeps) {
    const u = co.units[k.unit]
    if ((u.siege > 0 || k.went > k.limit) && Math.floor(k.y) < h - 1) { rams.push(k); continue } // 拆塔兵在塔打完之後才走（UNT-05）
    let sp = u.spd * (k.quick || 1) * (k.slow > 0 ? 1 - k.slowBy : 1), out = !gates // out＝碰到最後一列就算漏；有出入口時走迷宮的兵要走到出口格中心
    if (u.accel > 0) sp *= Math.min(u.accelMax, 1 + u.accel * k.walked / 10)
    if (k.slow > 0) k.slow--
    if (u.fly) { out = true; k.y += sp * dt; k.dist = h - k.y }
    else {
      const maze = !(u.siege > 0 || k.went > k.limit) // 拆塔兵走到最後一列才會到這裡：不理旗
      const D = p.legs ? p.legs[maze ? k.flag : F.length] : p.dist, i = cellOf(R.map, k), j = gates && !maze ? -1 : nextIndex(R.map, D, i), cx = i % w, cy = Math.floor(i / w)
      let tx = k.x, ty = k.y + 1; const home = gates && maze && D[i] === 0
      if (home) { tx = cx + 0.5; ty = cy + 0.5 }
      if (j >= 0) { // 先回到本格中心線再轉彎
        const nx = j % w, ny = Math.floor(j / w), off = nx !== cx ? Math.abs(k.y - (cy + 0.5)) : Math.abs(k.x - (cx + 0.5))
        if (off > 0.08) { tx = cx + 0.5; ty = cy + 0.5 } else { tx = nx + 0.5; ty = ny + 0.5 }
      }
      go(k, tx, ty, sp * dt)
      k.dist = gates && !maze ? 0 : D[i] >= 0 ? D[i] : 99
      if (gates) out = !maze || home && Math.abs(k.x - tx) + Math.abs(k.y - ty) < 1e-6
      if (maze && p.legs) { const at = cellOf(R.map, k); while (k.flag < F.length && at === F[k.flag]) k.flag++ } // 踩進旗格，之後改走下一段
    }
    if (u.accel > 0) k.walked += sp * dt
    if (k.limit !== undefined) k.went += sp * dt
    if (out && k.y >= h - 0.5 - (gates ? 1e-6 : 0)) {
      k.dead = true; p.stats.leaks++; lost[side] += u.leak
      if (u.steal) { stolen[1 - side] += u.leak; o.stats.steals += u.leak }
    }
  }
  const born = shoot(s, c, co, p)
  p.creeps = p.creeps.filter(k => !k.dead)
  if (born.length) p.creeps.push(...born)
  heal(c, co, p)
  for (const k of rams) if (!k.dead) ram(s, R, c, co, p, k)
  for (const t of p.towers) { if (t.scanM >= 0 && t.tier > t.scanTier && t.dmg > 0) t.dmg += (t.valueM - t.scanM) / 1000 * R.siege.towerHp; t.scanM = t.valueM; t.scanTier = t.tier }
  if (held) gapAfter(c, R.gap.max, held)
}

function go(k, tx, ty, m) {
  const dx = tx - k.x, dy = ty - k.y, l = Math.sqrt(dx * dx + dy * dy) || 1, d = Math.min(l, m)
  k.x += dx / l * d; k.y += dy / l * d
}

function shoot(s, c, co, p) {
  const born = []
  if (!p.creeps.length) { for (const t of p.towers) if (!(t.stun > s.tick)) t.cd = t.cd > 1 ? t.cd - 1 : 0; return born }
  const ks = p.creeps, n = ks.length, us = ks.map(k => co.units[k.unit])
  for (const t of p.towers) {
    if (t.stun > s.tick) continue
    t.cd -= 1; if (t.cd > 0) continue
    const S = statOf(c, t), tx = t.x + 0.5, ty = t.y + 0.5
    let hit = -1, best = FAR, lured = false
    for (let i = 0; i < n; i++) {
      const k = ks[i], g = us[i].guard; if (k.dead || (g > 0 ? lured && k.dist >= best : lured || k.dist >= best) || !S.mul[us[i].cls]) continue
      const dx = k.x - tx, dy = k.y - ty, d2 = dx * dx + dy * dy; if (d2 > S.r2) continue
      const lure = g > 0 && d2 <= g * g; if (!lure && (lured || k.dist >= best)) continue
      best = k.dist; hit = i; lured = lure
    }
    if (hit < 0) { t.cd = 0; continue }
    t.cd += S.cdT
    const at = ks[hit]
    if (!(S.area > 0)) { strike(s, c, co, p, S, at, us[hit], born); continue }
    const ax = at.x, ay = at.y, a2 = S.area * S.area
    for (let i = 0; i < n; i++) { const k = ks[i]; if (k.dead || !S.mul[us[i].cls] || (k.x - ax) * (k.x - ax) + (k.y - ay) * (k.y - ay) > a2) continue; strike(s, c, co, p, S, k, us[i], born) }
  }
  return born
}
function strike(s, c, co, p, S, k, u, born) {
  k.hp -= S.dmg * S.mul[u.cls]
  if (S.slow > 0) { k.slowBy = k.slow > 0 ? Math.max(k.slowBy, S.slow) : S.slow; k.slow = c.slow }
  if (k.hp > 0) return
  k.dead = true; add(p, 'bounty', u.bountyM); p.stats.kills++
  if (u.stunT > 0) for (const t of p.towers) { const dx = t.x + 0.5 - k.x, dy = t.y + 0.5 - k.y; if (dx * dx + dy * dy <= u.stunR * u.stunR) t.stun = Math.max(t.stun, s.tick + u.stunT) }
  if (u.splitN > 0) for (let i = 0; i < u.splitN; i++) { // 分裂：同一格內左右錯開
    const cx = Math.floor(k.x), hp = co.units[u.splitTo].hp * s.esc, x = Math.min(cx + 0.9, Math.max(cx + 0.1, k.x + (i - (u.splitN - 1) / 2) * 0.4))
    const b = { id: p.nextCreep++, unit: u.splitTo, x, y: k.y, hp, maxHp: hp, slow: 0, slowBy: 0, walked: 0, dist: k.dist, dead: false }
    if (k.limit !== undefined) { b.went = k.went; b.limit = k.limit }
    if (k.flag !== undefined) b.flag = k.flag
    if (k.quick) b.quick = k.quick
    born.push(b)
  }
}
function heal(c, co, p) {
  const hs = p.creeps.filter(k => co.units[k.unit].heal > 0); if (!hs.length) return
  for (const k of p.creeps) {
    if (k.hp >= k.maxHp) continue
    let r = 0
    for (const a of hs) { const u = co.units[a.unit]; if (a !== k && u.heal > r && (a.x - k.x) * (a.x - k.x) + (a.y - k.y) * (a.y - k.y) <= u.healR * u.healR) r = u.heal }
    if (r > 0) k.hp = Math.min(k.maxHp, k.hp + k.maxHp * r * c.dt)
  }
}

function ram(s, R, c, co, p, k) {
  const { w, h } = R.map, u = co.units[k.unit], sp = u.spd * (k.quick || 1) * (k.slow > 0 ? 1 - k.slowBy : 1)
  const i = cellOf(R.map, k), cx = i % w, cy = Math.floor(i / w)
  k.dist = h - 1 - cy
  if (k.slow > 0) k.slow--
  const at = R.map.gates && p.grid[i] && !c.rock.has(i) ? i : i + w // 有出入口的圖第 0 列也能蓋：出生就站在牆上的，先拆腳下這座
  if (!p.grid[at] || c.rock.has(at)) return go( // 岩石直接翻過去
    k, cx + 0.5, Math.abs(k.x - (cx + 0.5)) > 0.08 ? cy + 0.5 : cy + 1.5, sp * c.dt)
  const dx = cx + 0.5 - k.x, dy = cy + 0.5 - k.y, rate = u.siege || R.stray.siege
  if (Math.sqrt(dx * dx + dy * dy) >= R.siege.reach) return go(k, cx + 0.5, cy + 0.5, sp * c.dt)
  const ti = p.towers.findIndex(t => t.y * w + t.x === at)
  if (ti < 0) return // 候選 B：賣掉還沒空出來的格子，等它空
  const t = p.towers[ti], max = t.valueM / 1000 * R.siege.towerHp
  t.dmg = u.smash && t.tier === 1 ? max : t.dmg + rate * c.dt
  if (t.dmg < max - 1e-9) return
  p.gaps.push({ x: t.x + 0.5, y: t.y + 0.5, tick: s.tick }); p.stats.razed++
  removeTower(R, p, ti) // 被拆不退錢（ECO-06）
  k.hp = Math.min(k.maxHp, k.hp + (t.tier >= 2 ? R.siege.healTower : R.siege.healWall) * (u.smash ? 1 : k.maxHp / R.siege.healBase))
}

const inGap = (c, gaps, k) => gaps.some(g => (k.x - g.x) * (k.x - g.x) + (k.y - g.y) * (k.y - g.y) <= c.gapR2)
function gapBefore(c, co, p) {
  const gaps = p.gaps.slice()
  return { gaps, list: p.creeps.filter(k => !co.units[k.unit].fly && !(co.units[k.unit].siege > 0) && !(k.went > k.limit)).map(k => [k, k.x, k.y, k.dist, inGap(c, gaps, k), k.flag]) }
}
function gapAfter(c, max, { gaps, list }) {
  let n = 0
  for (const [k, , , , was] of list) if (was && !k.dead && inGap(c, gaps, k)) n++
  for (const [k, x, y, d, was, flag] of list) {
    if (k.dead || was || !inGap(c, gaps, k)) continue
    if (n >= max) { k.x = x; k.y = y; k.dist = d; if (flag !== undefined) k.flag = flag } else n++
  }
}

function clone(s) {
  const cp = v => v === null || typeof v !== 'object' ? v : ArrayBuffer.isView(v) ? v.slice() : Array.isArray(v) ? v.map(cp) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cp(x)]))
  const { rules, rs, ...rest } = s
  return { rules, rs, ...cp(rest) } // 規則表是凍結的，共用同一份
}
const hash = s => hashData(s, ['rules', 'rs'])

__e.LEDGER = LEDGER
__e.compile = compile
__e.towerStat = towerStat
__e.wallCostM = wallCostM
__e.oreM = oreM
__e.hits = hits
__e.boostOf = boostOf
__e.priceM = priceM
__e.payM = payM
__e.veinM = veinM
__e.rulesOf = rulesOf
__e.newGame = newGame
__e.apply = apply
__e.quotaAt = quotaAt
__e.step = step
__e.spawnSpot = spawnSpot
__e.clone = clone
__e.hash = hash
})(__m[6] = {});
;(function (__e) {
const memo = new WeakMap(), foes = new WeakMap()
function meet(v) { const r = v.foe.roster, key = r.branches + '|' + r.units; const had = foes.get(v.rules); if (!had || had.key !== key) { foes.set(v.rules, { key, ...r }); memo.delete(v.rules) } }
function kit(R) {
  let k = memo.get(R); if (k) return k
  const U = R.units, B = R.branches, foe = foes.get(R) || R.roster, ids = Object.keys(U).filter(u => R.roster.units.includes(u)), brs = Object.keys(B).filter(b => R.roster.branches.includes(b))
  const foeIds = Object.keys(U).filter(u => foe.units.includes(u)), foeBrs = Object.keys(B).filter(b => foe.branches.includes(b)), byOpen = ids.slice().sort((a, b) => U[a].open - U[b].open)
  const classes = [...new Set(byOpen.map(u => U[u].cls))]
  const sample = Object.fromEntries(classes.map(c => [c, byOpen.find(u => U[u].cls === c)]))            // 每類最早開放的那隻，當代表
  const ground = new Set(Object.keys(B).filter(b => Object.keys(U).some(u => !U[u].fly && B[b].mul[U[u].cls] > 0)))            // 打得到地面兵的塔種
  const counter = Object.fromEntries([...new Set(Object.values(U).map(u => u.cls))].map(c => [c, foeBrs.length ? foeBrs.reduce((a, b) => (B[b].mul[c] || 0) * B[b].est > (B[a].mul[c] || 0) * B[a].est ? b : a) : null])) // 對手會拿來剋這一類的塔
  const isFiller = u => U[u].inc > 0 && U[u].cost <= R.towers[2].cost, cheap = l => l.filter(isFiller).sort((a, b) => U[a].cost - U[b].cost), fillers = cheap(ids) // 不比一座塔貴的增收兵：陪襯、吸火力
  const opening = foeIds.filter(u => U[u].open <= 0)                                                        // 開局就能送的兵
  k = { ids, brs, classes, sample, ground, counter, fillers, opening, foeIds, foeFillers: cheap(foeIds), isFiller }
  memo.set(R, k); return k
}
const bulk = (U, u) => U[u].hp + (U[u].split > 0 ? U[u].split * U[U[u].splitTo].hp : 0)
function mainOf(R, pack) { const U = R.units, K = kit(R); return pack.slice().sort((a, b) => K.isFiller(a[0]) - K.isFiller(b[0]) || b[1] * U[b[0]].cost - a[1] * U[a[0]].cost)[0][0] }

__e.meet = meet
__e.kit = kit
__e.bulk = bulk
__e.mainOf = mainOf
})(__m[7] = {});
;(function (__e) {
const { towerStat: coreStat } = __m[6];
const { makeGrid, legs, routeCells, pathLen, spawnIndex, hitsOf } = __m[5];
const { kit } = __m[7];

const stats = new WeakMap()
const lands = new WeakMap() // 高地、礦脈在哪
function landAt(rules, x, y) { let m = lands.get(rules); if (!m) { m = new Map(); for (const i of rules.map.high) m.set(i, '^'); for (const i of rules.map.ore) m.set(i, '$'); lands.set(rules, m) } return m.size && m.get(y * rules.map.w + x) || '' }
function towerStat(rules, tier, branch, x = -1, y = -1) {
  let m = stats.get(rules); if (!m) stats.set(rules, m = {})
  const k = branch + landAt(rules, x, y), b = m[k] || (m[k] = []); return b[tier] || (b[tier] = x < 0 ? coreStat(rules, tier, branch) : coreStat(rules, tier, branch, x, y))
}
const tables = { air: new Map(), eagle: new Map(), siege: new Map() } // 直線（飛兵、拆塔兵）的罩格數和牆無關，算一次就好
function straightCover(rules, kind, x, y, r2, mid = spawnIndex(rules.map)) {
  if (kind === 'eagle' && rules.map.gates) kind = 'air'
  const key = ((y * 64 + x) * 64 + mid) * 1000 + r2; let v = tables[kind].get(key)
  if (v === undefined) {
    const xs = kind === 'eagle' ? rules.eagleLanes : kind === 'siege' ? Array.from({ length: Math.floor(rules.map.w / 2) }, (_, i) => 2 * i + 1) : [mid]; let n = 0
    for (const c of xs) for (let k = 0; k < rules.map.h; k++) if ((c - x) ** 2 + (k - y) ** 2 <= r2) n++
    v = n / xs.length; tables[kind].set(key, v)
  }
  return v
}
const kindOf = u => u.lanes ? 'eagle' : u.fly ? 'air' : u.siege > 0 ? 'siege' : 'ground'

function laneOf(rules, cells) { const D = legs(rules.map, makeGrid(rules.map, cells)), len = pathLen(rules.map, D[0]); return len < 0 ? null : { cells: routeCells(rules.map, D), len, cov: new Map() } } // 有旗時是「出生→旗→出口」整條，來回走過兩次的格算兩次
const seen = (rules, see) => k => typeof see === 'number' ? see : see?.[k] ?? rules[k].pct
const CHEAP = 2.25
function spotGain(rules, h, share, see) {
  const p = seen(rules, see), cut = see === undefined ? Math.min(rules.trade.max, p('trade') * h.trade) : 0
  return p('vein') * h.vein + share * (p('blood') * h.blood + p('wind') * h.wind + (cut ? CHEAP * (1 / (1 - cut) - 1) : p('trade') * h.trade))
}
const hitsOn = (rules, lane) => lane.hits ||= hitsOf(rules.map, lane.cells)
const boosts = (rules, lane) => { const h = hitsOn(rules, lane); return { hp: 1 + rules.blood.pct * h.blood, spd: 1 + rules.wind.pct * h.wind, price: 1 - Math.min(rules.trade.max, rules.trade.pct * h.trade) } }
function cover(rules, lane, kind, x, y, r2) {
  if (kind !== 'ground') return straightCover(rules, kind, x, y, r2, rules.map.gates ? lane.cells[0][0] : undefined)
  const key = (y * rules.map.w + x) * 100 + r2, had = lane.cov.get(key); if (had !== undefined) return had
  let n = 0; for (const c of lane.cells) { const dx = c[0] - x, dy = c[1] - y; if (dx * dx + dy * dy <= r2) n++ }
  lane.cov.set(key, n); return n
}
function uncovered(rules, lane, towers) {
  const g = towers.filter(t => t.tier > 1 && kit(rules).ground.has(t.branch)).map(t => [t.x, t.y, towerStat(rules, t.tier, t.branch, t.x, t.y).r2])
  return lane.cells.filter(c => !g.some(t => { const dx = c[0] - t[0], dy = c[1] - t[1]; return dx * dx + dy * dy <= t[2] }))
}
function reach(rules, cells, x, y, tier, branch) { const r2 = towerStat(rules, tier, branch, x, y).r2; let n = 0; for (const c of cells) if ((c[0] - x) ** 2 + (c[1] - y) ** 2 <= r2) n++; return n }
let table = { hash: '', growth: 0, m: {} }
function eff(rules, tier, branch, unit, growth, x = -1, y = -1) {
  if (tier < 2) return 0
  if (table.growth !== growth || table.hash !== rules.hash) table = { hash: rules.hash, growth, m: {} }
  const m = table.m[unit] || (table.m[unit] = {}), k = branch + landAt(rules, x, y), b = m[k] || (m[k] = [])
  if (b[tier] === undefined) {
    const S = towerStat(rules, tier, branch, x, y), u = rules.units[unit], hit = S.dmg * S.mul[u.cls], hp = u.hp * growth
    b[tier] = hit > 0 ? hp / Math.ceil(hp / hit - 1e-9) / (S.cdT / rules.tickRate) * rules.branches[branch].est : 0
  }
  return b[tier]
}
const speedOf = (rules, unit, len) => { const u = rules.units[unit]; return u.spd * (u.accel > 0 ? Math.min(u.accelMax, 1 + u.accel * len / 20) : 1) }
function power(rules, lane, towers, unit, growth) {
  let a = 0, b = 0
  for (const t of towers) if (t.tier > 1) { const p = one(rules, lane, t.x, t.y, t.tier, t.branch, unit, growth); a += p[0]; b += p[1] }
  return [a, b]
}
const NONE = [0, 0]
function one(rules, lane, x, y, tier, branch, unit, growth) {
  const e = eff(rules, tier, branch, unit, growth, x, y); if (!e) return NONE
  const c = cover(rules, lane, kindOf(rules.units[unit]), x, y, towerStat(rules, tier, branch, x, y).r2); if (!c) return NONE
  return [e * c / speedOf(rules, unit, lane.len), e * rules.send.gap]
}
const capacity = (rules, lane, towers, unit, n, growth) => { const [a, b] = power(rules, lane, towers, unit, growth); return a + b * n }

const leakShare = x => 0.2 * Math.log(1 + Math.exp((1 - x) / 0.2))
function sharesOf(rules, loads) {
  const over = z => z > 0 ? z * leakShare(1 / z) : 0, out = {}; let sum = 0
  for (const [u, use] of loads.slice().sort((a, b) => rules.units[b[0]].spd - rules.units[a[0]].spd)) { out[u] = Math.min(1, (over(sum + use) - over(sum)) / Math.max(1e-9, use)); sum += use }
  return out
}

__e.landAt = landAt
__e.towerStat = towerStat
__e.straightCover = straightCover
__e.kindOf = kindOf
__e.laneOf = laneOf
__e.seen = seen
__e.spotGain = spotGain
__e.hitsOn = hitsOn
__e.boosts = boosts
__e.cover = cover
__e.uncovered = uncovered
__e.reach = reach
__e.eff = eff
__e.speedOf = speedOf
__e.power = power
__e.one = one
__e.capacity = capacity
__e.leakShare = leakShare
__e.sharesOf = sharesOf
})(__m[8] = {});
;(function (__e) {
const { checkCell, makeGrid, legs, pathLen, routeCells, spawnIndex, hitsOf, hasSpots, SPOTS } = __m[5];
const { laneOf, cover, spotGain } = __m[8];

const plans = new Map()
function trim(m, rows) {
  const g = makeGrid(m); for (const r of rows) r.cells = r.cells.filter(([x, y]) => { if (checkCell(m, g, [], x, y)) return false; g[y * m.w + x] = 1; return true })
}
const SEARCH = { most: 60, iters: 20000, hot: 0.02, cold: 0.002, group: 4, starts: 4 }
const mulberry = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
function flagPlan(rules, see) {
  const m = rules.map, w = m.w, n = Math.min(rules.cap || SEARCH.most, SEARCH.most), r2 = rules.towers[3].range ** 2, vein = new Set(SPOTS.flatMap(k => m[k])), bare = makeGrid(m), free = []
  for (let i = m.spawnRows * w; i < (m.h - m.leakRows) * w; i++) if (!bare[i] && !vein.has(i) && !m.flags.includes(i)) free.push(i)
  const score = set => {
    const g = bare.slice(); for (const i of set) g[i] = 1
    const D = legs(m, g); if (pathLen(m, D[0]) < 0) return -1
    const path = routeCells(m, D), h = hitsOf(m, path); let s = path.length
    for (const [x, y] of path) for (const i of set) { const dx = i % w - x, dy = (i / w | 0) - y; if (dx * dx + dy * dy <= r2) s++ }
    return s * (1 + spotGain(rules, h, 0.5, see))
  }
  let best = [], top = score(best)
  for (let q = 0; q < (vein.size ? SEARCH.starts : 1); q++) {
  const R = mulberry(1 + q); let cur = [], now = score(cur)
  for (let k = 0; k < SEARCH.iters; k++) {
    const T = SEARCH.hot * (SEARCH.cold / SEARCH.hot) ** (k / SEARCH.iters), nx = cur.slice()
    if (nx.length >= n || nx.length && R() < 0.1) nx.splice(Math.floor(R() * nx.length), 1)
    let at = -1
    if (nx.length && R() < 0.8) { const b = nx[Math.floor(R() * nx.length)], x = b % w + Math.floor(R() * 3) - 1, y = (b / w | 0) + Math.floor(R() * 3) - 1; if (x >= 0 && x < w) at = y * w + x } else at = free[Math.floor(R() * free.length)]
    if (!free.includes(at) || nx.includes(at)) continue
    nx.push(at); const v = score(nx)
    if (v >= now || v > 0 && R() < Math.exp((v / now - 1) / T)) { cur = nx; now = v; if (v > top) { top = v; best = nx } }
  }
  }
  const order = []; let left = best.slice()
  while (left.length) { let keep = null, kv = -Infinity, out = 0; for (const i of left) { const l = left.filter(k => k !== i), v = score(l); if (v > kv) { kv = v; keep = l; out = i } } order.unshift(out); left = keep }
  const rows = []; for (let i = 0; i < order.length; i += SEARCH.group) rows.push({ i: rows.length, y: order[i] / w | 0, cells: order.slice(i, i + SEARCH.group).map(k => [k % w, k / w | 0]), free: true }) // free＝不成一排，塔位不用挨著已有的牆
  return { rows, first: 0, cells: new Set(best) }
}

function planOf(rules, see) {
  const m = rules.map, key = m.w + 'x' + m.h + ':' + m.rocks + (m.flags.length ? '|' + m.flags + '|' + m.spawn + '|' + SPOTS.map(k => m[k] + '@' + rules[k].pct).join('|') + '|' + JSON.stringify(see) + '|' + rules.cap + '|' + rules.towers[3].range : hasSpots(m) ? '|v' + SPOTS.map(k => m[k]).join('|') : '') + (m.spawn >= 0 ? '|s' + m.spawn : '') + (m.gates ? '|g' + m.spawnRows + ',' + m.leakRows : ''); let p = plans.get(key); if (p) return p
  if (m.flags.length) { p = flagPlan(rules, see); plans.set(key, p); return p }
  const rows = []
  for (let y = m.spawnRows, i = 0; y < m.h - m.leakRows; y += 2, i++) { const gap = i % 2 ? 0 : m.w - 1, cells = []; for (let x = 0; x < m.w; x++) if (x !== gap) cells.push([x, y]); rows.push({ i, y, gap, cells }) }
  if (m.rocks.length || hasSpots(m) || m.gates) trim(m, rows)
  const full = laneOf(rules, rows.flatMap(r => r.cells.map(([x, y]) => ({ x, y })))), mid = spawnIndex(m), r2 = rules.towers[3].range ** 2
  for (const r of rows) r.reach = cover(rules, full, 'ground', mid, r.y, r2)
  const best = rows.slice().sort((a, b) => b.reach - a.reach || Math.abs(a.y - m.h / 2) - Math.abs(b.y - m.h / 2))[0]
  p = { rows, first: best.i, cells: new Set(rows.flatMap(r => r.cells.map(c => c[1] * m.w + c[0]))) }
  plans.set(key, p); return p
}

function openRows(rules, towers, no, see) {
  const plan = planOf(rules, see), w = rules.map.w, has = new Set(towers.map(t => t.y * w + t.x).concat(no ? [...no] : [])), miss = plan.rows.map(r => r.cells.filter(([x, y]) => !has.has(y * w + x)))
  let first = plan.first
  if (no && no.rows) { const bad = plan.rows.map(r => r.cells.some(([x, y]) => no.has(y * w + x))); bad.forEach((b, i) => { if (b) miss[i] = [] }); if (bad[first]) first = plan.rows.map((_, i) => i).filter(i => !bad[i]).sort((a, b) => Math.abs(a - first) - Math.abs(b - first))[0] }
  const full = i => miss[i] && miss[i].length <= 2, any = i => miss[i] && miss[i].length < plan.rows[i].cells.length, busy = plan.rows.some((_, i) => any(i) && !full(i)), out = []
  plan.rows.forEach((row, i) => {
    if (!miss[i].length || !(i === first || any(i) || !busy && (full(i - 1) || full(i + 1)))) return
    const next = [i + 1, i - 1].find(k => miss[k] && !any(k)) // 單獨一排只多 5 格，兩排交錯多 15 格，所以也試算「連下一排」
    out.push({ row, missing: miss[i], started: any(i), next: next === undefined ? [] : miss[next] })
  })
  return out
}

function nextCell(rules, grid, walkers, missing) {
  const m = rules.map, mid = spawnIndex(m); let best = null
  for (const [x, y] of missing) {
    if (checkCell(m, grid, walkers, x, y)) continue
    grid[y * m.w + x] = 1; const len = pathLen(m, legs(m, grid)[0]); grid[y * m.w + x] = 0
    const s = len * 100 - Math.abs(x - mid); if (!best || s > best.s) best = { s, x, y }
  }
  return best && [best.x, best.y]
}
const gridOf = (rules, towers) => makeGrid(rules.map, towers)

__e.planOf = planOf
__e.openRows = openRows
__e.nextCell = nextCell
__e.gridOf = gridOf
})(__m[9] = {});
;(function (__e) {
const { makeRules } = __m[4];
const { newGame, step } = __m[6];
const { makeGrid, legs } = __m[5];

const cache = new Map()
function sandboxRules(rules, rate) {
  const key = rules.hash + ':' + rate; let r = cache.get(key)
  if (!r) { r = makeRules({ ...rules.overrides, tickRate: rate, 'crowd.step': 0, cap: 0 }); cache.set(key, r) }
  return r
}
const blankSide = { goldM: 0, lives: 1e6 }

function simulate(rules, rate, lanes, growth, maxSec) {
  const R = sandboxRules(rules, rate), s = newGame(R, 7); s.esc = growth
  let id = 1
  lanes.forEach((L, i) => {
    const p = s.p[i], o = s.p[1 - i]; Object.assign(p, blankSide)
    p.towers = (L.towers || []).map((t, k) => { const value = t.maxHp / R.siege.towerHp * 1000; return { uid: k + 1, x: t.x, y: t.y, tier: t.tier, branch: t.branch, valueM: value, cd: 0, dmg: t.maxHp - t.hp, tick: 0, scanM: value, scanTier: t.tier, stun: 0 } })
    p.grid = makeGrid(R.map, p.towers); const D = legs(R.map, p.grid); p.dist = D[0]; if (p.legs) p.legs = D
    p.creeps = (L.creeps || []).map(c => ({ id: id++, unit: c.unit, x: c.x, y: c.y, hp: c.hp, maxHp: c.maxHp, slow: 0, slowBy: 0, walked: 0, dist: 1e9, dead: false, ...(p.legs ? { flag: c.flag || 0 } : {}), ...(c.quick ? { quick: c.quick } : {}) }))
    o.queue = (L.wave || []).slice(); if (o.boost) o.boost = o.queue.map(() => L.boost ? [Math.round((L.boost.hp - 1) * 1e6), Math.round((L.boost.spd - 1) * 1e6)] : [0, 0])
  })
  const end = maxSec * rate, need = () => s.p[0].creeps.length || s.p[1].creeps.length || s.p[0].queue.length || s.p[1].queue.length
  const all = s.p.map(p => p.creeps.slice()), last = s.p.map(p => p.nextCreep)
  while (s.tick < end && need()) { step(s); s.p.forEach((p, i) => { if (p.nextCreep > last[i] + 1) { const had = new Set(all[i]); for (const k of p.creeps.slice(last[i] - p.nextCreep)) if (!had.has(k)) all[i].push(k); last[i] = p.nextCreep } else if (p.nextCreep > last[i]) { last[i] = p.nextCreep; const k = p.creeps[p.creeps.length - 1]; if (k) all[i].push(k) } }) }
  return s.p.map((p, i) => ({ absorbed: all[i].reduce((n, k) => n + k.maxHp - Math.max(0, k.hp), 0), leaks: 1e6 - p.lives, out: p.stats.leaks, kills: p.stats.kills, razed: p.stats.razed, left: p.creeps.length }))
}

__e.sandboxRules = sandboxRules
__e.simulate = simulate
})(__m[10] = {});
;(function (__e) {
const { capacity, laneOf } = __m[8];
const { simulate } = __m[10];
const { bulk, kit } = __m[7];

const WAVE = 10 // 10 秒內來的算一波

function watch(mem, v) {
  const U = v.rules.units, m = mem.watch || (mem.watch = { i: 0, list: [], max: {}, gold: 0, top: [], leaked: {}, on: new Map(), lives: v.me.lives })
  if (m.i > 0) m.i-- // 最後一筆的隻數可能還在加
  m.list.length = Math.min(m.list.length, m.i)
  for (; m.i < v.seen.length; m.i++) {
    m.list.push(v.seen[m.i]); const now = v.seen[m.i], n = {}; let gold = 0
    for (let k = m.list.length - 1; k >= 0 && now.sec - m.list[k].sec < WAVE; k--) { const e = m.list[k]; n[e.unit] = (n[e.unit] || 0) + e.n; gold += e.n * U[e.unit].cost }
    for (const u in n) m.max[u] = Math.max(m.max[u] || 0, n[u])
    if (gold >= m.gold) { m.gold = gold; m.top = Object.entries(n) }
  }
  const now = new Map(v.incoming.map(c => [c.id, c])); let lost = m.lives - v.me.lives
  if (lost > 0) for (const c of [...m.on.values()].filter(c => !now.has(c.id)).sort((a, b) => b.y - a.y)) { if (lost <= 0) break; lost -= U[c.unit].leak; m.leaked[c.unit] = v.t }
  m.on = now; m.lives = v.me.lives
  return m
}

function scenarios(mem, v, cfg, fears) {
  const R = v.rules, U = R.units, m = mem.watch, out = [], K = kit(R)
  for (const u of K.opening) out.push({ pack: [[u, Math.floor(R.start.gold / U[u].cost)]], w: 1, from: '開局' }) // 公開的開局金能買的
  for (const u in m.max) { // 對手派什麼補什麼：量＝看過最大一波（低分的只算剛漏過的）
    if (!(cfg.cover > 0) || (!cfg.bySeen && !(m.leaked[u] !== undefined && v.t - m.leaked[u] < cfg.sore))) continue
    out.push({ pack: [[u, Math.max(1, m.max[u] * cfg.cover)]], w: 1, from: cfg.bySeen ? '看過' : '漏過' })
  }
  if (cfg.bySeen && m.top.length > 1 && cfg.cover > 0) out.push({ pack: m.top.map(([u, n]) => [u, Math.max(1, n * cfg.cover)]), w: 1, from: '最大一波' })
  for (const f of fears || []) out.push({ pack: f.pack, w: 1, from: '推估' })
  for (const f of out) f.total = f.pack.reduce((s, p) => s + p[1], 0)
  return out
}

function calibrate(mem, v, cfg, unitA, unitB, real) {
  const R = v.rules, K = mem.calib || (mem.calib = { me: {}, opp: {} }), jobs = [['me', v.me.towers, real ? null : unitA], ['opp', v.opp.towers, unitB]]
  const lanes = jobs.map(([, towers, unit]) => {
    if (!unit) return { towers: [], n: 0 }
    const lane = laneOf(R, towers), hp = bulk(R.units, unit) * v.growth; let n = 8
    for (let k = 0; k < 3; k++) n = Math.min(cfg.simMax, Math.max(3, Math.ceil(1.6 * capacity(R, lane, towers, unit, n, v.growth) / hp)))
    return { towers, wave: Array(n).fill(unit), n, full: n * hp, guess: capacity(R, lane, towers, unit, n, v.growth), unit }
  })
  if (real) lanes[0] = { towers: v.me.towers, creeps: v.incoming }
  const r = simulate(R, cfg.simRate, lanes, v.growth, cfg.simSec)
  jobs.forEach(([side, , unit], i) => {
    const L = lanes[i]; if (!unit || !(L.guess > 0)) return
    const got = r[i].absorbed, all = r[i].out === 0 // 全殺光＝只知道下限
    const k = all ? Math.max(K[side][unit] || 1, L.full / L.guess) : got / L.guess
    K[side][unit] = Math.min(4, Math.max(0.1, K[side][unit] === undefined ? k : K[side][unit] * 0.4 + k * 0.6))
  })
  return real ? r[0].leaks : 0
}
const calibOf = (mem, side, unit) => (mem.calib && mem.calib[side][unit]) || 1

__e.watch = watch
__e.scenarios = scenarios
__e.calibrate = calibrate
__e.calibOf = calibOf
})(__m[11] = {});
;(function (__e) {
const { quotaAt } = __m[6];
const { laneOf, power, sharesOf } = __m[8];
const { calibOf } = __m[11];
const { bulk, kit, mainOf } = __m[7];
const { simulate } = __m[10];

function packs(R, gold, quota, parts, { special = true, second = true, foe = false } = {}) {
  const U = R.units, K = kit(R), ids = (foe ? K.foeIds : K.ids).filter(u => quota(u) > 0 && (special || U[u].inc > 0)), fill = (foe ? K.foeFillers : K.fillers).slice().reverse(), out = []
  for (const a of ids) {
    if (K.isFiller(a)) continue
    for (const part of parts) {
      const n = Math.min(quota(a), Math.floor(gold * part / U[a].cost)); if (n < 1) continue
      const rest = gold - n * U[a].cost
      for (const b of second ? [null, ...ids] : [null]) {
        if (b === a) continue; const m = b ? Math.min(quota(b), Math.floor(rest / U[b].cost)) : 0; if (b && m < 1) continue
        const p = b ? [[a, n], [b, m]] : [[a, n]]; let left = rest - (b ? m * U[b].cost : 0)
        for (const f of fill) if (f !== b && quota(f) > 0) { const q = Math.min(quota(f), Math.floor(left / U[f].cost)); if (q > 0) { p.push([f, q]); left -= q * U[f].cost } }
        out.push(p)
      }
    }
  }
  return out
}
function hurt(mem, v, board, pack) {
  const U = v.rules.units, N = pack.reduce((s, p) => s + p[1], 0); const loads = []
  for (const [u, n] of pack) { const [a, b] = board[u] || (board[u] = power(v.rules, board.lane, v.me.towers, u, v.growth)); loads.push([u, n * bulk(U, u) * v.growth / Math.max(1e-6, (a + b * N) * calibOf(mem, 'me', u))]) }
  const share = sharesOf(v.rules, loads); return pack.reduce((s, [u, n]) => s + n * U[u].leak * (U[u].steal ? 2 : 1) * share[u], 0)
}
const marchOrder = (rules, pack) => pack.slice().sort((a, b) => (rules.units[b[0]].siege > 0) - (rules.units[a[0]].siege > 0) || rules.units[a[0]].spd - rules.units[b[0]].spd)
const wave = (rules, pack) => marchOrder(rules, pack).flatMap(([u, n]) => Array(Math.round(n)).fill(u))

function rankFears(mem, v, gold, income, look, cfg) {
  const R = v.rules, board = { lane: laneOf(R, v.me.towers) }, best = new Map()
  for (const k of look > 0 ? [0, look] : [0]) {
    const soon = k * R.wave.every, g = gold + k * income * R.pay.mul, quota = u => R.units[u].open > v.t + soon ? 0 : quotaAt(R, v.tick, Math.round(income * 1000), u)
    for (const pack of packs(R, g, quota, [0.5, 1], { second: false, foe: true })) { const leaks = hurt(mem, v, board, pack), main = mainOf(R, pack), had = best.get(main); if (!had || leaks > had.leaks) best.set(main, { main, pack, leaks }) }
  }
  const list = [...best.values()].sort((a, b) => b.leaks - a.leaks), test = list.slice(0, cfg.fears * 3)
  for (let i = 0; i < test.length; i += 2) {
    const two = test.slice(i, i + 2), r = simulate(R, cfg.simRate, [0, 1].map(j => two[j] ? { towers: v.me.towers, wave: wave(R, two[j].pack) } : {}), v.growth, cfg.strikeSec)
    two.forEach((f, j) => { f.leaks = r[j].leaks })
  }
  return test.sort((a, b) => b.leaks - a.leaks)
}

__e.packs = packs
__e.hurt = hurt
__e.marchOrder = marchOrder
__e.wave = wave
__e.rankFears = rankFears
})(__m[12] = {});
;(function (__e) {
const { quotaAt } = __m[6];
const { boosts, capacity, laneOf, one, sharesOf } = __m[8];
const { topTier } = __m[4];
const { simulate } = __m[10];
const { calibOf } = __m[11];
const { bulk, kit, mainOf } = __m[7];
const { packs, wave } = __m[12];

function oppBoard(v, towers = v.opp.towers) { return { lane: laneOf(v.rules, towers), towers, mine: boosts(v.rules, laneOf(v.rules, v.me.towers)) } } // mine＝自己的脈點給兵的加成
function capOf(mem, v, B, u, n, cfg) {
  const key = u + n; if (B[key] !== undefined) return B[key]
  const k = 'avg' + n; if (cfg.aim < 1 && B[k] === undefined) { const us = Object.values(kit(v.rules).sample); B[k] = us.reduce((s, x) => s + capacity(v.rules, B.lane, B.towers, x, n, v.growth), 0) / us.length }
  const real = cfg.aim > 0 ? capacity(v.rules, B.lane, B.towers, u, n, v.growth) * calibOf(mem, 'opp', u) * ((mem.misread && mem.misread[u]) || 1) : 0
  return B[key] = cfg.aim * real + (cfg.aim < 1 ? (1 - cfg.aim) * B[k] : 0)
}
function worth(mem, v, B, pack, cfg, V, measured) {
  const U = v.rules.units; const loads = []; let cost = 0, eco = 0; const total = pack.reduce((s, p) => s + p[1], 0)
  for (const [u, n] of pack) { loads.push([u, n * bulk(U, u) * v.growth * B.mine.hp * B.mine.spd / Math.max(1e-6, capOf(mem, v, B, u, total, cfg))]); cost += n * U[u].cost * B.mine.price; eco += n * U[u].inc }
  const share = sharesOf(v.rules, loads), deep = sharesOf(v.rules, loads.map(([u, use]) => [u, use / cfg.near])); let leaks = 0, bounty = 0, scare = 0
  for (const [u, n] of pack) { leaks += n * U[u].leak * share[u] * (U[u].steal ? 1 + cfg.steal : 1); bounty += n * U[u].bounty * (1 - share[u]); scare += n * U[u].leak * deep[u] }
  if (measured !== undefined) leaks = measured
  const net = cost * (1 - v.rules.send.refund), lives = Math.min(leaks, v.opp.lives), kill = leaks >= v.opp.lives ? cfg.finish : 0
  const value = eco * V.inc + lives * V.opp + kill * V.opp + Math.min(scare, v.opp.lives) * V.opp * cfg.scare - bounty * cfg.bounty
  return { pack, cost, leaks, value, ratio: value / net }
}
const pure = (U, p) => p.some(([u]) => !U[u].inc) // 這一組有沒有不加收入的兵
function bestStrike(mem, v, B, cfg, V, gold, idle, { dodge = null, waves = cfg.waves, dry = false } = {}) {
  const R = v.rules, U = R.units, K = kit(R), pay = v.me.income * R.pay.mul, min = pay * cfg.burst, all = []
  for (let k = 0; k <= waves; k++) {
    const g = gold + k * pay * cfg.saveShare; if (g < min) continue
    const quota = k ? u => U[u].open > v.t ? 0 : quotaAt(R, v.tick, Math.round(v.me.income * 1000), u) : u => v.me.quota[u]
    for (const p of packs(R, g / B.mine.price, quota, cfg.parts, { special: cfg.special || R.rank.max > 0 })) {
      const main = mainOf(R, p); if (dodge && U[main].cls === dodge) continue
      const w = worth(mem, v, B, p, cfg, V); if (w.cost < min) continue
      const big = p.reduce((s, [u, n]) => s + (K.isFiller(u) ? 0 : n * U[u].cost * B.mine.price), 0); if (big < w.cost / 2) continue
      w.wait = k; w.main = main; w.late = Math.exp(-k * R.wave.every * idle * cfg.impatience); w.fond = R.rank.max > 0 && pure(U, p) ? cfg.fond : 1; w.score = w.ratio * w.late * w.fond; all.push(w)
    }
  }
  all.sort((a, b) => b.score - a.score)
  if (!cfg.real || dry || !all.length) return all[0] || null
  const top = [], seen = new Set()
  for (const w of all) { const k = w.main + (w.wait ? 1 : 0); if (seen.has(k)) continue; seen.add(k); top.push(w); if (top.length >= cfg.real) break }
  for (let i = 0; i < top.length; i += 2) {
    const two = top.slice(i, i + 2), r = simulate(R, cfg.simRate, [0, 1].map(j => two[j] ? { towers: v.opp.towers, creeps: v.outgoing, wave: wave(R, two[j].pack), boost: B.mine } : {}), v.growth, cfg.strikeSec)
    two.forEach((w, j) => { Object.assign(w, worth(mem, v, B, w.pack, cfg, V, r[j].leaks), { tested: r[j].leaks }); w.score = w.ratio * w.late * w.fond })
  }
  return top.filter(w => w.tested > 0).sort((a, b) => b.score - a.score)[0] || null
}

function answered(v, unit, gold) {
  const R = v.rules, br = kit(R).counter[R.units[unit].cls], lane = laneOf(R, v.opp.towers), ts = v.opp.towers.map(t => ({ ...t }))
  if (br) for (let k = 0; k < 12; k++) {
    let best = null
    for (const t of ts) { const T = R.towers[t.tier + 1]; if (!T || t.tier >= topTier(R) || T.cost > gold || (t.tier > 1 && t.branch !== br)) continue; const d = one(R, lane, t.x, t.y, t.tier + 1, br, unit, v.growth)[0] - (t.tier > 1 ? one(R, lane, t.x, t.y, t.tier, br, unit, v.growth)[0] : 0), s = d / T.cost; if (d > 0 && (!best || s > best.s)) best = { s, t, cost: T.cost } }
    if (!best) break
    gold -= best.cost; best.t.tier++; best.t.branch = br
  }
  return ts
}
const fire = (v, br) => v.opp.towers.reduce((s, t) => s + (t.tier > 1 && t.branch === br ? v.rules.towers[t.tier].dps : 0), 0)

__e.oppBoard = oppBoard
__e.worth = worth
__e.bestStrike = bestStrike
__e.answered = answered
__e.fire = fire
})(__m[13] = {});
;(function (__e) {
function keepBook(mem, v, rng, cfg) {
  if (!cfg.book) return null
  const R = v.rules, U = R.units
  const b = mem.book || (mem.book = { income: R.start.income, gold: R.start.gold, pays: 0, i: 0, n: 0, cells: new Map(), mine: new Map(), foe: new Map(), lives: v.opp.lives, my: v.me.lives, mul: 1 + cfg.bookErr * (2 * rng() - 1) })
  const buy = (u, n) => { b.income += n * U[u].inc; b.gold -= n * U[u].cost * (1 - (v.opp.spots?.cut || 0)) * (1 - R.send.refund) }
  while (b.i < v.seen.length) { const e = v.seen[b.i]; if (e.n > b.n) { buy(e.unit, e.n - b.n); b.n = e.n } if (b.i === v.seen.length - 1) break; b.i++; b.n = 0 }
  const now = new Map(); for (const t of v.opp.towers) { const k = t.y * R.map.w + t.x, val = t.maxHp / R.siege.towerHp, was = b.cells.get(k) || 0; now.set(k, val); b.gold -= val >= was ? val - was : val }
  b.cells = now
  const gone = (old, cur) => { const ids = new Set(cur.map(c => c.id)), g = []; for (const [id, c] of old) if (!ids.has(id)) g.push(c); return g.sort((x, y) => y.y - x.y) }
  const stolen = (() => { let left = b.my - v.me.lives, n = 0; for (const c of gone(b.foe, v.incoming)) { if (left <= 0) break; left -= U[c.unit].leak; if (U[c.unit].steal) n += U[c.unit].leak } return n })() // 對手偷到的命會蓋掉一部分扣命
  let out = b.lives - v.opp.lives + stolen
  for (const c of gone(b.mine, v.outgoing)) if (out > 0) out -= U[c.unit].leak; else b.gold += U[c.unit].bounty
  b.lives = v.opp.lives; b.my = v.me.lives; b.mine = new Map(v.outgoing.map(c => [c.id, c])); b.foe = new Map(v.incoming.map(c => [c.id, c]))
  const pays = Math.max(0, Math.floor((v.t - R.pay.lag) / R.wave.every))
  for (; b.pays < pays; b.pays++) { b.gold = Math.max(0, b.gold) + b.income * R.pay.mul * (1 + (b.vein || 0)); b.mul = 1 + cfg.bookErr * (2 * rng() - 1) }
  if (v.opp.spots) b.vein = v.opp.spots.vein // 對手的路經過幾格礦脈看得到：下次入帳照這個加
  return purse(mem)
}
const purse = mem => mem.book ? { income: mem.book.income * mem.book.mul, gold: Math.max(0, mem.book.gold) * mem.book.mul } : null

__e.keepBook = keepBook
__e.purse = purse
})(__m[14] = {});
;(function (__e) {
const { eff, landAt, laneOf, leakShare, one, power, reach, uncovered, boosts, hitsOn, spotGain } = __m[8];
const { topTier } = __m[4];
const { openRows, nextCell, gridOf } = __m[9];
const { scenarios, calibrate, calibOf } = __m[11];
const { answered, bestStrike, fire, oppBoard, worth } = __m[13];
const { marchOrder, rankFears } = __m[12];
const { purse } = __m[14];
const { bulk, kit, mainOf } = __m[7];

function sendShare(me) { const s = me.stats.sentGold, all = s - me.ledger.build - me.ledger.upgrade; return all > 300 ? s / all : 0.5 }

function decide(mem, v, rng, cfg, moves) {
  const R = v.rules, U = R.units, W = R.map.w, out = [], me = v.me
  let gold = Math.max(0, me.gold - cfg.idle * me.income * R.pay.mul) // 低難度不會把錢用滿：隨手留著幾成入帳
  const walls = (n, had = towers.length) => { let c = 0; for (let k = 1; k <= n; k++) c += R.towers[1].cost + (R.crowd.from > 0 ? Math.max(0, had + k - R.crowd.from) * R.crowd.step : 0); return c }
  const room = () => R.cap > 0 ? Math.max(0, R.cap - towers.length) : Infinity
  const perPoint = R.pay.mul / R.wave.every, stream = me.income * perPoint * cfg.horizon
  const V = { inc: perPoint * cfg.horizon * cfg.compound, me: Math.max(cfg.lifeFloor, stream / Math.max(1, me.lives) * cfg.fear), opp: stream / Math.max(1, v.opp.lives) * cfg.greed }
  const jitter = () => 1 + cfg.noise * (2 * rng() - 1)

  const p = purse(mem), K = kit(R), rate = R.tickRate
  if (cfg.fears && p && !(mem.fearAt > v.tick - cfg.per * rate)) { mem.fears = rankFears(mem, v, p.gold, p.income, cfg.look, cfg).slice(0, cfg.fears); mem.fearAt = v.tick } // 每 5 秒重想一次
  const fears = mem.fears || []
  const saving = p ? p.gold / Math.max(1, p.income * R.pay.mul) : 0, known = new Set(Object.keys(mem.watch.max).filter(u => !kit(R).isFiller(u)).map(u => U[u].cls))
  const stored = f => p ? Math.min(cfg.hoard, (known.has(U[mainOf(R, f.pack)].cls) ? 0 : cfg.hoard / (1 + shown(mem, R) / cfg.repeat)) + saving) : 0
  const foes = scenarios(mem, v, cfg, fears), mine = Object.keys(U).filter(u => me.quota[u] > 0 && u !== K.fillers[0]), turn = mem.turn = (mem.turn || 0) + 1
  const units = [...new Set(foes.flatMap(f => f.pack.map(p => p[0])))]
  if (cfg.aim > 0 && turn % 8 === 1) mem.misread = Object.fromEntries(K.ids.map(u => [u, 1 + cfg.aimNoise * (2 * rng() - 1)])) // 看弱點的誤差：一陣子換一次，不是每次決策抖動
  if (cfg.simRate) {
    const real = v.incoming.length >= 3 && turn % 2 === 0
    const leaks = calibrate(mem, v, cfg, units.length ? units[(turn >> 1) % units.length] : null, cfg.aim > 0 && mine.length ? mine[turn % mine.length] : null, real)
    if (real) mem.alarm = leaks > 0 // 沒跑到的那次沿用上一次的結論
    if (mem.alarm && cfg.bySeen) { const cnt = {}; for (const c of v.incoming) cnt[c.unit] = (cnt[c.unit] || 0) + 1; for (const f of foes) if (f.from === '看過' && cnt[f.pack[0][0]]) f.w *= cfg.alarm }
  }

  const towers = me.towers.map(t => ({ uid: t.uid, x: t.x, y: t.y, tier: t.tier, branch: t.branch }))
  const walkers = v.incoming.filter(c => !U[c.unit].fly), grid = gridOf(R, towers), opp = oppBoard(v), quota = { ...me.quota }
  const has = (x, y) => grid[y * W + x]
  const idle = () => Math.max(cfg.restless, ...Object.keys(U).filter(u => quota[u] > 0).map(u => U[u].inc * perPoint / (pc(u) * (1 - R.send.refund))))
  const pc = u => U[u].cost * boosts(R, lane).price // 派一隻現在多少錢（商脈算進去）
  let lane = laneOf(R, towers), strike, saved = 0, rush = 1

  const base = mem.base
  if (base) {
    const t = towers.find(t => t.uid && t.x === base.x && t.y === base.y), cost = R.towers[2].cost
    if (t && t.tier === 1 && me.gold >= cost) { out.push({ type: 'upgrade', args: [t.uid, base.br] }); gold = Math.max(0, gold - cost); t.tier = 2; t.branch = base.br; mem.log.push({ t: v.t, kind: '升塔', what: `${t.x},${t.y} 2階${R.branches[base.br].name}`, cost, score: 0, second: '', result: '做' }) }
    if (!t || t.tier > 1 || v.t > base.until) mem.base = null
    else gold = Math.max(0, gold - cost)
  }

  for (let step = 0; out.length < moves && step < 24; step++) {
    const hand = cfg.handful * Math.max(0, gold - Math.max(R.start.gold, cfg.slack * me.income * R.pay.mul)) / (moves - out.length)
    const list = [], push = (kind, cost, value, act, info, n = 1) => { if (value > 0 && cost > 0) { const j = jitter(); list.push({ kind, cost, pure: value / cost * j, ratio: value / (cost + n * hand) * j, act, info }) } }
    const now = {}, mul = {}; for (const u of units) { mul[u] = calibOf(mem, 'me', u); const q = power(R, lane, towers, u, v.growth); now[u] = [q[0] * mul[u], q[1] * mul[u]] }
    const shareOf = (f, cap) => { let use = 0; for (const [u, n] of f.pack) use += n * bulk(U, u) * v.growth / Math.max(1e-6, cap[u][0] + cap[u][1] * f.total); return Math.min(1, leakShare(1 / Math.max(1e-6, use))) }
    for (const f of foes) { f.share = shareOf(f, now); const all = f.pack.reduce((s, [u, n]) => s + n * U[u].leak, 0); f.lose = f.pack.reduce((s, [u, n]) => s + n * U[u].leak * (V.me + (U[u].steal ? cfg.steal * V.opp : 0) + U[u].bounty), 0) * (1 + cfg.doom * Math.min(1, f.share * all / me.lives)) } // 這一波越可能直接打死我，越值得補
    for (const guess of [false, true]) {
      const g = foes.filter(f => (f.from === '推估') === guess), sum = g.reduce((s, f) => s + f.w * f.share ** cfg.weakest, 0) || 1
      for (const f of g) f.p = f.w * f.share ** cfg.weakest / sum * (guess ? cfg.guess * stored(f) : cfg.repeat)
    }
    const big = Math.max(0, ...foes.filter(f => f.from !== '開局' && f.from !== '推估').map(f => f.pack.reduce((s, [u, n]) => s + n * U[u].cost, 0)))
    rush = (1 + (cfg.impatience - 1) * Math.min(1, big / Math.max(1, me.income * R.pay.mul))) / cfg.impatience
    const hurt = (f, share) => { const all = f.pack.reduce((s, [u, n]) => s + n * U[u].leak, 0), n = share * f.p; return n * all <= 0 ? 0 : me.lives * (1 - Math.exp(-n * all / me.lives)) / all * f.lose }
    const gainOf = cap => foes.reduce((s, f) => s + (f.p > 0 ? hurt(f, f.share) - hurt(f, shareOf(f, cap)) : 0), 0)
    const walk = units.filter(u => !U[u].fly), fit = br => { let a = 0; for (const u of walk) { const m = Math.max(...K.brs.map(b => eff(R, 2, b, u, v.growth))); a += m ? eff(R, 2, br, u, v.growth) / m : 0 } return a }
    const top = Math.max(...K.brs.map(fit)), fits = Object.fromEntries(K.brs.map(b => [b, K.ground.has(b) && fit(b) >= top - 1e-9 ? 1 : 0]))

    const bare = uncovered(R, lane, towers), open = R.map.h - 1, space = n => n * open / lane.len ** 2 * stream * cfg.space // 路越長，再加長越不值
    const rows = openRows(R, towers, mem.no, cfg.veinSee)
    const oreAt = (x, y) => landAt(R, x, y) === '$' ? R.ore.income * V.inc : 0 // 礦脈上每一階多的收入值多少
    const gain = l => spotGain(R, hitsOn(R, l), sendShare(me), cfg.veinSee), veinVal = nl => (gain(nl) - gain(lane)) * me.income * V.inc
    const wallCost = walls(1), slots = room()
    const site = (t, extra, act) => {
      const next = t.tier + 1, T = R.towers[next]; if (!T || next > cfg.maxTier || next > topTier(R)) return
      for (const br of t.tier === 1 ? K.brs : [t.branch]) {
        let val = fits[br] ? space(reach(R, bare, t.x, t.y, next, br)) * fits[br] : 0
        const cap = {}; for (const u of units) { const x = one(R, lane, t.x, t.y, next, br, u, v.growth), y = t.tier > 1 ? one(R, lane, t.x, t.y, t.tier, br, u, v.growth) : [0, 0]; cap[u] = [now[u][0] + (x[0] - y[0]) * mul[u], now[u][1] + (x[1] - y[1]) * mul[u]] }
        val = (val + gainOf(cap) + oreAt(t.x, t.y) * (t.uid || t.tier > 1 ? 1 : next)) * (1 + cfg.siteNoise * (2 * rng() - 1))
        push('升塔', T.cost + extra, val, act(br), `${t.x},${t.y} ${next}階${R.branches[br].name}`, extra ? 2 : 1)
      }
    }
    for (const t of towers) if (t.uid) site(t, 0, br => () => { out.push({ type: 'upgrade', args: t.tier === 1 ? [t.uid, br] : [t.uid] }); gold -= R.towers[t.tier + 1].cost; t.tier++; t.branch = br })
    const spot = (x, y) => site({ x, y, tier: 1, branch: null }, wallCost, br => () => {
      const c = nextCell(R, grid, walkers, [[x, y]]); if (!c) return
      gold -= walls(1) + R.towers[2].cost; grid[y * W + x] = 1; towers.push({ uid: 0, x, y, tier: 2, branch: br }); lane = laneOf(R, towers); out.push({ type: 'build', args: c }); mem.base = { x, y, br, until: v.t + R.wave.every }
    })
    const seenNow = lane.cells.length - bare.length
    for (const r0 of slots > 0 ? rows : []) {
      const r = slots >= r0.missing.length + r0.next.length ? r0 : { ...r0, missing: r0.missing.slice(0, slots), next: [] } // 座數快滿：只估蓋得下的
      const value = cells => {
        const nl = laneOf(R, towers.concat(cells.map(([x, y]) => ({ x, y, tier: 1 })))); if (!nl) return 0
        const cap = {}; for (const u of units) { const q = power(R, nl, towers, u, v.growth); cap[u] = [q[0] * mul[u], q[1] * mul[u]] }
        return cells.reduce((s, c) => s + oreAt(c[0], c[1]), 0) + veinVal(nl) + gainOf(cap) + space(Math.max(0, nl.cells.length - uncovered(R, nl, towers).length - seenNow))
      }
      const act = () => {
        let made = 0
        while (out.length < moves && room() > 0 && gold >= walls(1)) { const c = nextCell(R, grid, walkers, r.missing.filter(([x, y]) => !has(x, y))); if (!c) break; grid[c[1] * W + c[0]] = 1; gold -= walls(1); towers.push({ uid: 0, x: c[0], y: c[1], tier: 1, branch: null }); made++; out.push({ type: 'build', args: c }) }
        if (made) lane = laneOf(R, towers)
      }
      const full = value(r.missing), c1 = walls(r.missing.length), two = r.next.length ? value(r.missing.concat(r.next)) : 0, c2 = walls(r.missing.length + r.next.length)
      push(r.started ? '補牆' : '新牆排', c1, Math.max(full, two / c2 * c1) * (1 + cfg.siteNoise * (2 * rng() - 1)), act, `第 ${r.row.y} 列`, r.missing.length)
      for (const [x, y] of r0.missing) if (!r.started || r.row.free || has(x - 1, y) || has(x + 1, y)) spot(x, y)
    }
    if (slots > 0) for (const i of R.map.high.concat(R.map.ore)) {
      const x = i % W, y = (i - x) / W; if (grid[i] || rows.some(r => r.missing.some(c => c[0] === x && c[1] === y))) continue
      if (!nextCell(R, grid, walkers, [[x, y]])) continue
      spot(x, y); if (oreAt(x, y)) push('礦脈', wallCost, oreAt(x, y), () => { grid[i] = 1; gold -= walls(1); towers.push({ uid: 0, x, y, tier: 1, branch: null }); lane = laneOf(R, towers); out.push({ type: 'build', args: [x, y] }) }, `${x},${y}`)
    }
    for (const u in U) {
      if (!(quota[u] > 0) || !U[u].inc) continue
      const n = Math.max(1, Math.min(quota[u], Math.floor(gold / pc(u)))), w = worth(mem, v, opp, [[u, n]], cfg, V)
      push('送兵', pc(u) * n, w.ratio * pc(u) * n, () => { strike = undefined; const m = Math.min(quota[u], Math.floor(gold / pc(u))); if (m < 1) return; out.push({ type: 'send', args: [u, m] }); quota[u] -= m; gold -= m * pc(u) * (1 - R.send.refund) }, `${U[u].name}`)
    }
    if (cfg.strikes && !saved) {
      if (strike === undefined) { const turnTo = swapTo(mem, v); strike = bestStrike(mem, { ...v, me: { ...me, quota } }, opp, cfg, V, gold, idle() * rush, turnTo ? { dodge: turnTo.dodge, waves: Math.min(cfg.waves, Math.round(cfg.secondWait)) } : {}); if (turnTo && strike) strike.score *= cfg.chase }
      const s = strike
      if (s) { const nm = nameOf(U, s.pack); push(s.wait ? '存錢' : '出擊', s.cost, s.score * s.cost, () => {
        if (s.wait) return 'keep'
        for (const [u, n] of marchOrder(R, s.pack)) { if (out.length >= moves) break; out.push({ type: 'send', args: [u, n] }); quota[u] -= n; gold -= n * pc(u) * (1 - R.send.refund) }
        if (cfg.second) planNext(mem, v, cfg, V, s, gold, idle())
        strike = undefined
      }, nm + (s.wait ? `，再等 ${s.wait} 次入帳` : `，估扣 ${s.leaks.toFixed(1)} 命`), s.pack.length) }
    }
    list.sort((a, b) => b.ratio - a.ratio)
    let did = false
    for (let i = 0; i < list.length && !did; i++) {
      const c = list[i], second = list.find(x => x !== c && (x.kind !== c.kind || x.info !== c.info)), log = r => mem.log.push({ t: v.t, kind: c.kind, what: c.info, cost: Math.round(c.cost), score: +c.ratio.toFixed(2), second: second ? `${second.kind} ${second.info} ${second.ratio.toFixed(2)}` : '', result: r })
      if (c.pure < cfg.floor) continue
      const partial = c.kind === '補牆' || c.kind === '新牆排'
      if (c.kind !== '存錢' && gold < (partial ? walls(1) : c.cost)) {
        const wait = (c.cost - gold) / Math.max(0.1, me.income * perPoint); if (c.ratio * Math.exp(-wait / cfg.patience) > (list[i + 1] ? list[i + 1].ratio : 0)) { log('留錢'); did = 'hold' }
        continue
      }
      const before = out.length, r = c.act()
      if (r === 'keep') { // 只留這一波還差的，其餘的錢繼續比下一名；同一次決策只留一份
        const need = Math.max(0, c.cost - strike.wait * me.income * R.pay.mul * cfg.saveShare); log('留錢'); if (gold <= need) did = 'hold'; else { gold -= need; saved = need; did = true }
      } else if (r === 'hold') { log('留錢'); did = 'hold' } else if (out.length > before) { log('做'); did = true }
    }
    if (did !== true) break
  }
  return out
}

const nameOf = (U, pack) => pack.map(([u, n]) => U[u].name + n).join('＋')
function planNext(mem, v, cfg, V, s, gold, idle) {
  const R = v.rules, cls = R.units[s.main].cls, p = purse(mem), rich = p ? p.gold + p.income * R.pay.mul : v.me.income * R.pay.mul
  const B = oppBoard(v, answered(v, s.main, rich)), next = bestStrike(mem, v, B, cfg, V, gold + v.me.income * R.pay.mul, idle, { dodge: cls, dry: true }); if (!next) { mem.second = null; return }
  const br = kit(R).counter[cls]; if (!br) { mem.second = null; return }; mem.second = { cls, br, fire: fire(v, br), main: next.main }
  mem.log.push({ t: v.t, kind: '第二波', what: `他補${R.branches[br].name}就改打 ${nameOf(R.units, next.pack)}`, main: next.main, cls: R.units[next.main].cls, score: +next.score.toFixed(2), result: '計畫' })
}
function swapTo(mem, v) { const s = mem.second; return s && fire(v, s.br) > s.fire ? { dodge: s.cls } : null }
function shown(mem, R) { const K = kit(R); return new Set(mem.watch.list.filter(e => !K.isFiller(e.unit)).map(e => Math.floor(e.sec / R.wave.every))).size }

__e.decide = decide
})(__m[15] = {});
;(function (__e) {
const LEVELS = ['簡單', '普通', '困難', '地獄']
const SKILLS = ['思考頻率', '操作量', '判斷準度', '迷宮配塔', '來兵補防', '錢的運用', '記帳估錢', '推估進攻', '看弱點', '出擊', '第二波']
const table = {
  思考頻率: [2, 4, 6, 9],
  操作量: [2, 4, 7, 9],
  判斷準度: [2, 4, 6, 8],
  迷宮配塔: [3, 5, 6, 8],
  來兵補防: [2, 6, 7, 8],
  錢的運用: [1, 4, 5, 8],
  記帳估錢: [0, 0, 6, 8],
  推估進攻: [0, 0, 6, 8],
  看弱點: [0, 0, 7, 9],
  出擊: [0, 5, 6, 8],
  第二波: [0, 0, 0, 7],
}
const SCORES = Object.fromEntries(LEVELS.map((lv, i) => [lv, Object.fromEntries(SKILLS.map(k => [k, table[k][i]]))]))

const curve = (x, pts) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + (q - p) * (x - a) / (b - a) } return pts[pts.length - 1][1] }
function paramsOf(s) {
  return {
    think: curve(s.思考頻率, [[0, 8], [2, 5], [4, 3], [6, 2], [9, 1], [10, 0.8]]),                         // 幾秒想一次
    acts: Math.round(curve(s.操作量, [[0, 0], [3, 3], [5, 6], [7, 8], [9, 10], [10, 11]])),                // 每 5 秒最多幾個動作
    noise: curve(s.判斷準度, [[0, 1], [2, 0.6], [4, 0.25], [6, 0.08], [8, 0.02], [10, 0]]),               // 每個選項的隨機誤差（正負對稱）
    simRate: 4 * Math.round(Math.min(10, s.判斷準度) / 2),                                              // 沙盒每秒幾步
    siteNoise: curve(s.迷宮配塔, [[0, 1], [3, 0.4], [5, 0.2], [6, 0.12], [8, 0.03], [10, 0]]),            // 選哪一格的隨機誤差
    maxTier: s.迷宮配塔 >= 8 ? 4 : s.迷宮配塔 >= 2 ? 3 : 2,                                              // 塔階上限
    bySeen: s.來兵補防 >= 4,                                                                           // false＝漏過命才補；true＝看過就補
    cover: curve(s.來兵補防, [[0, 0], [2, 0.7], [5, 1], [7, 1.25], [8, 1.4], [10, 1.6]]),                 // 補到看過最大一波的幾成
    idle: curve(s.錢的運用, [[0, 2], [2, 1], [4, 0.5], [6, 0.1], [8, 0.02], [10, 0]]),                    // 隨手留著沒用的錢＝幾成入帳
    book: s.記帳估錢 > 0, bookErr: curve(s.記帳估錢, [[0, 1], [6, 0.25], [8, 0.1], [10, 0]]),              // 記不記帳、浮動
    fears: Math.ceil(s.推估進攻 / 3), look: s.推估進攻 / 6,                                             // 假想幾組來襲、往後看幾次入帳
    aim: Math.min(1, s.看弱點 / 7), aimNoise: s.看弱點 > 0 ? curve(s.看弱點, [[1, 0.6], [7, 0.06], [9, 0.01], [10, 0]]) : 0, // 看對方弱點看得多準
    strikes: s.出擊 > 0, waves: Math.round(curve(s.出擊, [[0, 0], [2, 1], [8, 1], [10, 2]])), real: s.出擊 >= 5 ? Math.round(s.出擊) : 0, special: s.出擊 >= 6, scare: curve(s.出擊, [[0, 0], [4, 0.5], [7, 0.8], [8, 1.2], [10, 1.6]]), // 會不會存錢打一波、往後比幾次入帳、出擊前實打幾組、用不用純攻擊兵、多看重「逼對手補防」
    second: s.第二波 > 0, secondWait: curve(s.第二波, [[0, 0], [10, 3]]), chase: curve(s.第二波, [[0, 1], [10, 3]]),                               // 會不會先想好第二波、為它最多存幾次入帳、多看重「趁他錢花在補那一邊」
  }
}

__e.LEVELS = LEVELS
__e.SKILLS = SKILLS
__e.SCORES = SCORES
__e.paramsOf = paramsOf
})(__m[16] = {});
;(function (__e) {
const { decide } = __m[15];
const { keepBook, purse } = __m[14];
const { watch, calibOf } = __m[11];
const { rankFears } = __m[12];
const { capacity, laneOf } = __m[8];
const { makeRules } = __m[4];
const { makeGrid, checkCell } = __m[5];
const { meet } = __m[7];
const { LEVELS, SCORES, SKILLS, paramsOf } = __m[16];

const BASE = {
  horizon: 150,      // 1 點收入算它再領幾秒
  compound: 2.3,     // 收入會再生收入，前期的收入多值幾倍
  lifeFloor: 30,     // 自己 1 條命至少值幾金
  fear: 1,           // 自己的命：未來收入 ÷ 剩幾條命 × fear
  greed: 1.3,        // 對方的命：同上 × greed
  space: 0.25,      // 塔罩得到的路變長，值未來收入的幾成
  bounty: 0.5,       // 送過去被殺，對方賺的賞金算幾成損失
  steal: 1,          // 影子偷到的命另外算 1 條
  near: 0.7,         // 走過幾成路就算逼近
  finish: 25,        // 這一波能結束比賽，多算幾條命
  weakest: 2,        // 對方會挑我最弱的打：越大越補弱點
  alarm: 2,          // 沙盒說「正在來的會漏」時，比重加倍
  repeat: 8,         // 之後大概還會來幾波（比重全部加起來）
  guess: 0.3,        // 對手每存一次入帳的錢，推估的來襲算會多來幾波
  doom: 2,           // 來襲會把我打死時，防守的價值最多再加幾倍
  hoard: 5,          // 最多算到存了幾次入帳
  sore: 40,          // 漏過的兵記多久（秒）
  burst: 1,          // 一波至少幾次入帳的錢
  restless: 0.004,   // 沒有增收兵可買時，錢放著每秒至少虧這麼多（免得永遠在存）
  handful: 0.5,      // 一個動作的代價：堆著沒花的錢平均分給剩下的動作，再乘這個
  slack: 2,          // 手上超過幾次入帳才算堆著
  saveShare: 0.8,    // 之後每次入帳存得下幾成
  impatience: 3,     // 錢放著不用的代價
  parts: [0.35, 0.5, 1], // 主力佔一波的幾成
  fond: 1.5,         // 有兵階上限的關（m1～m3）：帶不加收入兵的出擊，分數乘幾倍
  per: 5, floor: 0.6, patience: 30, simMax: 40, simSec: 60, strikeSec: 75,
}
const plain = new WeakMap()
const blind = R => { let r = plain.get(R); if (!r) { r = makeRules({ ...R.overrides, 'map.flags': [], 'map.vein': [], 'map.blood': [], 'map.wind': [], 'map.trade': [] }); plain.set(R, r) } return r }
function drop(mem, v, list) {
  const R = v.rules, g = makeGrid(R.map, v.me.towers), ground = v.incoming.filter(c => !R.units[c.unit].fly)
  return list.filter(c => {
    if (c.type !== 'build') return true
    const [x, y] = c.args, bad = checkCell(R.map, g, ground, x, y); if (!bad) { g[y * R.map.w + x] = 1; return true }
    if (bad !== 'creep') mem.no.add(y * R.map.w + x) // 記住這格蓋不了，下次不再試
    return false
  })
}
function makeAI({ level = '困難', scores = {}, tune = {}, noFlag = false, veinSee } = {}) {
  const name = typeof level === 'number' ? LEVELS[level] : level
  if (!SCORES[name]) throw Error('沒有這個難度：' + level)
  for (const k in scores) if (!SKILLS.includes(k)) throw Error('沒有這項能力：' + k)
  const own = paramsOf({ ...SCORES[name], ...scores }), cfg = { ...BASE, ...own, ...tune, ...(veinSee === undefined ? {} : { veinSee }) }, mem = { log: [], next: 0, did: [], ...(noFlag ? { no: Object.assign(new Set(), { rows: noFlag === '換排' }) } : {}) }
  const agent = (real, rng) => {
    const v = noFlag ? { ...real, rules: blind(real.rules) } : real
    if (v.over) return []
    meet(v)
    watch(mem, v); keepBook(mem, v, rng, cfg) // 眼睛每秒都看，記帳不佔思考
    if (v.tick < mem.next) return []
    const rate = v.rules.tickRate; mem.next = Math.max(mem.next, v.tick - rate) + cfg.think * rate // 間隔可以不是整秒：平均起來剛好
    const since = v.tick - cfg.per * rate; mem.did = mem.did.filter(x => x > since) // 最近 5 秒做過幾件
    const want = decide(mem, v, rng, cfg, cfg.acts - mem.did.length), list = noFlag ? drop(mem, real, want) : want
    for (const _ of list) mem.did.push(v.tick)
    return list
  }
  agent.level = name; agent.log = mem.log; agent.mem = mem; agent.cfg = own
  agent.purse = () => purse(mem)                                                                     // 推估的對手收入和現金（含浮動）
  agent.fear = (v, gold, income) => rankFears(mem, v, gold, income, 0, cfg)                                // 對手有這些錢時，最怕哪幾組兵
  agent.guard = (v, unit, n) => capacity(v.rules, laneOf(v.rules, v.me.towers), v.me.towers, unit, n, v.growth) * calibOf(mem, 'me', unit) // 估自己吃得掉多少血
  return agent
}

__e["LEVELS"] = LEVELS
__e["SCORES"] = SCORES
__e["SKILLS"] = SKILLS
__e["paramsOf"] = paramsOf
__e.BASE = BASE
__e.makeAI = makeAI
})(__m[17] = {});
;(function (__e) {
const { compile, quotaAt, wallCostM, oreM, veinM, hits, boostOf, priceM } = __m[6];
const { pathLen } = __m[5];

function incomeBand(mineM, theirsM, band) {
  const d = mineM - theirsM, top = Math.max(mineM, theirsM)
  if (d === 0 || Math.abs(d) < top * band) return '持平'
  return d > 0 ? '領先' : '落後'
}

function view(s, side) {
  if (!Number.isInteger(side) || !s.p[side]) throw Error('side 要是 0 或 1')
  const me = s.p[side], op = s.p[1 - side], R = s.rs[side], O = s.rs[1 - side], c = compile(R)
  const creep = k => ({ id: k.id, unit: k.unit, x: k.x, y: k.y, hp: k.hp, maxHp: k.maxHp, slowed: k.slow > 0, ...(k.flag === undefined ? {} : { flag: k.flag }), ...(k.quick ? { quick: k.quick } : {}) }) // flag＝碰過幾支旗，沒有旗的地圖沒有這一欄
  const mh = hits(R, me), oh = hits(O, op), oc = compile(O), spots = (n, q) => { const b = boostOf(q, n); return { n, vein: q.spotPpm.vein * n.vein / 1e6, hp: b.hp / 1e6, spd: b.spd / 1e6, cut: b.cut / 1e6 } }
  const hpOf = (t, Q) => { const max = t.valueM / 1000 * Q.siege.towerHp; return { hp: max - t.dmg, maxHp: max } }
  const win = Math.floor(s.tick / c.window), used = me.quotaWin === win ? me.quotaUsed : {}
  const quota = {}
  for (const id in c.units) quota[id] = !R.roster.units.includes(id) || s.tick < c.units[id].openT || R.rank.max > 0 && R.units[id].rank > R.rank.max ? 0 : Math.max(0, quotaAt(R, s.tick, me.incomeM, id) - (used[id] || 0))
  const book = {}; for (const k in me.ledger) book[k] = me.ledger[k] / 1000
  return {
    side, tick: s.tick, t: s.tick / R.tickRate, over: s.over, winner: s.winner, growth: s.esc,
    me: {
      gold: me.goldM / 1000, income: me.incomeM / 1000, lives: me.lives, ledger: book,
      towers: me.towers.map(t => ({ uid: t.uid, x: t.x, y: t.y, tier: t.tier, branch: t.branch, value: t.valueM / 1000, stun: Math.max(0, t.stun - s.tick) / R.tickRate, ...hpOf(t, R), undo: t.tier === 1 && s.tick - t.tick <= c.undo })),
      wallCost: wallCostM(c, me) / 1000, cap: { used: me.towers.length, max: R.cap }, // 下一座牆多少錢；cap.max 0＝沒有上限
      roster: { branches: R.roster.branches.slice(), units: R.roster.units.slice() }, oreIncome: oreM(c, me) / 1000, // oreIncome＝礦脈每次入帳多算的收入點
      pathLen: pathLen(R.map, me.dist),
      price: Object.fromEntries(R.roster.units.map(u => [u, priceM(c, mh, u) / 1000])), // 現在派一隻多少金（商脈算進去）
      ...(c.spots ? { spots: { ...spots(mh, c), next: veinM(c, me, mh) / 1000, last: (me.veinM || 0) / 1000 } } : {}), // next＝現在入帳會多拿多少金；last＝上次多拿的
      queue: me.queue.slice(), quota,                 // quota＝這個名額窗還能送幾隻
      stats: { sent: me.stats.sent, sentGold: me.stats.sentM / 1000, built: me.stats.built, razed: me.stats.razed, kills: me.stats.kills, leaks: me.stats.leaks, steals: me.stats.steals },
    },
    opp: {
      lives: op.lives, pathLen: pathLen(O.map, op.dist), ...(oc.spots ? { spots: spots(oh, oc) } : {}),
      towers: op.towers.map(t => ({ x: t.x, y: t.y, tier: t.tier, branch: t.branch, stun: Math.max(0, t.stun - s.tick) / R.tickRate, ...hpOf(t, O) })),
    },
    foe: { roster: { branches: O.roster.branches.slice(), units: O.roster.units.slice() } }, // 對手帶了什麼（開打前就公開）
    incomeVs: incomeBand(me.incomeM, op.incomeM, R.view.evenBand), // 我方收入比對手：領先／持平／落後
    incoming: me.creeps.map(creep),                   // 走在我方路上的敵兵
    outgoing: op.creeps.map(creep),                   // 走在對手路上的我方兵
    seen: me.seen.map(([sec, unit, n]) => ({ sec, unit, n })), // 已經出現過的來兵
    rules: R,                                         // 公開的規則表（凍結，改不動）
  }
}

__e.incomeBand = incomeBand
__e.view = view
})(__m[23] = {});
;(function (__e) {
const { makeRules } = __m[4];
const { newGame, apply, step, hash } = __m[6];
const { hashData } = __m[3];

const FORMAT = 2 // 2＝overrides 存兩份 [side0, side1]

const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
function fields(s) {
  const out = []
  for (const k of Object.keys(s).sort()) if (k !== 'rules' && k !== 'rs' && k !== 'p') out.push([k, s[k]])
  s.p.forEach((p, i) => { for (const k of Object.keys(p).sort()) out.push(['p' + i + '.' + k, p[k]]) })
  return out
}
const short = v => { const n = parseInt(hashData(v).slice(0, 3), 16); return B[n >> 6] + B[n & 63] }
const secondRow = s => hash(s) + fields(s).map(([, v]) => short(v)).join('')
const rowHash = row => row.slice(0, 16)

const resultOf = s => ({ over: s.over, winner: s.winner, tick: s.tick, lives: s.p.map(p => p.lives), goldM: s.p.map(p => p.goldM), incomeM: s.p.map(p => p.incomeM), hash: hash(s) })

function recorder(rules, seed) {
  const s = newGame(rules, seed), cmds = [], rows = [secondRow(s)], rate = s.rules.tickRate
  return {
    state: s,
    apply(side, type, args) {
      const a = JSON.parse(JSON.stringify(args === undefined ? [] : args)) // 先變成存檔後的樣子再執行，重播才會拿到同樣的參數
      const code = apply(s, { side, type, args: a, tick: s.tick })
      cmds.push(code === null ? [s.tick, side, type, a] : [s.tick, side, type, a, code]); return code
    },
    step() { if (s.over) return; step(s); if (s.tick % rate === 0) rows.push(secondRow(s)) },
    finish: () => ({ format: FORMAT, rulesHash: s.rulesHash, overrides: s.rs.map(r => ({ ...r.overrides })), seed, cmds: cmds.slice(), rows: rows.slice(), result: resultOf(s) }),
  }
}

function replay(rec, onTick) {
  const bad = (s, field, want, got) => ({ ok: false, sec: s ? Math.ceil(s.tick / s.rules.tickRate) : 0, tick: s ? s.tick : 0, field, want, got, state: s })
  if (!rec || rec.format !== FORMAT) return bad(null, 'format', FORMAT, rec && rec.format)
  if (!Array.isArray(rec.overrides) || rec.overrides.length !== 2) return bad(null, 'overrides', '兩份', rec.overrides)
  const s = newGame(rec.overrides.map(o => makeRules(o)), rec.seed), rows = [], rate = s.rules.tickRate
  if (s.rulesHash !== rec.rulesHash) return bad(null, 'rulesHash', rec.rulesHash, s.rulesHash)
  const end = rec.result.tick
  let i = 0
  const row = () => {
    const got = secondRow(s), want = rec.rows[rows.length]; rows.push(got)
    if (got === want) return null
    if (want === undefined) return bad(s, 'rows', undefined, rowHash(got))
    const at = fields(s).findIndex((f, k) => got.slice(16 + k * 2, 18 + k * 2) !== want.slice(16 + k * 2, 18 + k * 2))
    return bad(s, at < 0 ? 'hash' : fields(s)[at][0], rowHash(want), rowHash(got))
  }
  let e = row(); if (e) return e
  for (;;) {
    for (; i < rec.cmds.length && rec.cmds[i][0] === s.tick; i++) {
      const [tick, side, type, args, want = null] = rec.cmds[i], got = apply(s, { side, type, args, tick })
      if (got !== want) return bad(s, 'cmds[' + i + '] ' + type + ' 的回傳', want, got)
    }
    if (i < rec.cmds.length && rec.cmds[i][0] < s.tick) return bad(s, 'cmds[' + i + '].tick', '不小於前一個指令', rec.cmds[i][0])
    if (s.over || s.tick >= end) break
    step(s); if (onTick) onTick(s)
    if (s.tick % rate === 0 && (e = row())) return e
  }
  if (i !== rec.cmds.length) return bad(s, 'cmds[' + i + '].tick', '不晚於結束', rec.cmds[i][0])
  if (rows.length !== rec.rows.length) return bad(s, 'rows', rec.rows.length, rows.length)
  const got = resultOf(s)
  for (const k in got) if (JSON.stringify(got[k]) !== JSON.stringify(rec.result[k])) return bad(s, 'result.' + k, rec.result[k], got[k])
  return { ok: true, state: s, rows }
}

__e.FORMAT = FORMAT
__e.secondRow = secondRow
__e.rowHash = rowHash
__e.resultOf = resultOf
__e.recorder = recorder
__e.replay = replay
})(__m[25] = {});
;(function (__e) {
const CLASS = { normal: '一般', fast: '快速', hard: '重甲', air: '飛行' }

const COMMON = {
  'start.lives': 20, 'send.firstOut': 40, 'wave.growFrom': 120, 'wave.grow': 1.08, // 第一批兵 40 秒後才出；每波變強比較快，才不會拖到十幾分鐘
  'units.spider.open': 50, 'units.sword.open': 60, 'units.shade.open': 90, 'units.wyvern.open': 120, 'units.tank.open': 150,
  'units.fast.open': 165, 'units.eagle.open': 165, 'units.siegeU.open': 210,
}

const SQUAD = {
  limit: '背包格不夠全帶，帶了這張就少帶那張',
  crowd: { 'crowd.from': 20, 'crowd.step': 2 },
  free: { branches: ['rapid'], units: ['sheep', 'wolf'] }, // 基本款，不佔格
  empty: 30,                                             // 每個空格換多少開局金
  start: ['spider', 'sword'],                            // 一開始背包就放好的（第 1 關對手只有羊、狼和連射塔）
  cards: [
    { id: 'heavy', cost: 1, from: 1 }, { id: 'aa', cost: 1, from: 1 }, { id: 'spider', cost: 1, from: 1 }, { id: 'sword', cost: 1, from: 1 },
    { id: 'splash', cost: 1, from: 2 }, { id: 'water', cost: 1, from: 2 },
    { id: 'frost', cost: 1, from: 3 }, { id: 'shade', cost: 1, from: 3 },
    { id: 'gen', cost: 2, from: 4 }, { id: 'earth', cost: 1, from: 4 },
    { id: 'fire', cost: 1, from: 5 }, { id: 'nature', cost: 1, from: 5 }, { id: 'wyvern', cost: 1, from: 5 },
    { id: 'tank', cost: 2, from: 6 }, { id: 'fast', cost: 2, from: 6 },
    { id: 'eagle', cost: 2, from: 7 }, { id: 'siegeU', cost: 2, from: 7 },
  ],
  levels: [
    { id: 's1', name: '草原試兵', slots: 2, bg: 'forest', brief: '對手只有羊和狼。先學會蓋彎路、送兵賺收入。', foe: { level: '簡單', towers: ['rapid'], units: ['sheep', 'wolf'], mods: [{ at: 'start.gold', set: 260 }, { at: 'start.lives', set: 30 }] } },
    { id: 's2', name: '空襲', slots: 2, bg: 'forest', brief: '蝙蝠和飛龍不走彎路，直接從頭上飛過去。', foe: { level: '普通', towers: ['rapid', 'heavy'], units: ['sheep', 'spider', 'wyvern'], mods: [{ at: 'units.spider.cost', mul: 0.8 }, { at: 'units.wyvern.open', set: 90 }] } },
    { id: 's3', name: '蟲海', slots: 2, bg: 'swamp', brief: '便宜的小兵一大群一起來，水靈打死還會再分裂。', foe: { level: '普通', towers: ['rapid', 'aa'], units: ['sheep', 'water'], mods: [{ at: 'units.water.quota', add: 6 }, { at: 'units.sheep.quota', add: 20 }, { at: 'units.water.cost', mul: 0.8 }] } },
    { id: 's4', name: '鐵甲隊', slots: 3, bg: 'swamp', brief: '劍士會拆塔，石衛走在前面替牠們擋打。', foe: { level: '困難', towers: ['heavy', 'rapid'], units: ['sheep', 'sword', 'earth'], mods: [{ at: 'units.sword.cost', mul: 0.8 }] } },
    { id: 's5', name: '閃電戰', slots: 3, bg: 'lava', brief: '對手一開場就很有錢，全是跑得快的兵。', foe: { level: '困難', towers: ['heavy', 'splash'], units: ['wolf', 'shade', 'fire', 'fast'], mods: [{ at: 'start.gold', set: 300 }, { at: 'start.lives', set: 15 }] } },
    { id: 's6', name: '富商', slots: 3, bg: 'swamp', brief: '對手收入高、開場兵少。拖得越久越難打，要早點打穿。', foe: { level: '困難', towers: ['rapid', 'heavy', 'aa'], units: ['sheep', 'nature', 'wyvern', 'tank'], mods: [{ at: 'start.income', set: 17 }, { at: 'start.gold', set: 120 }, { at: 'start.lives', set: 17 }] } },
    { id: 's7', name: '攻城隊', slots: 4, bg: 'lava', brief: '犀牛和狂戰士會直接把塔撞掉。', foe: { level: '困難', towers: ['heavy', 'gen'], units: ['sheep', 'sword', 'tank', 'siegeU'], mods: [{ at: 'units.tank.open', set: 120 }, { at: 'units.siegeU.open', set: 180 }, { at: 'start.lives', set: 25 }] } },
    { id: 's8', name: '總帥', slots: 4, bg: 'base', brief: '對手什麼都有。你帶得了的只有一部分。', foe: { level: '普通', towers: ['rapid', 'heavy', 'aa', 'frost', 'splash'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'earth', 'nature', 'wyvern', 'tank', 'eagle'], mods: [{ at: 'start.income', set: 13 }, { at: 'start.gold', set: 110 }] } },
  ],
}

const TREK = {
  limit: '命不回滿，一趟只能選幾次強化，每個都有壞處',
  crowd: { 'crowd.from': 20, 'crowd.step': 2 },
  lives: 25, maxLives: 30, rest: 8,
  free: { branches: ['rapid', 'heavy'], units: ['sheep', 'wolf'] },
  join: { 2: ['aa', 'spider'], 3: ['sword'], 4: ['shade'], 5: ['wyvern'], 6: ['tank'] }, // 到第幾站自動加入
  stops: [
    [{ id: 't1a', name: '林間小路', kind: 'battle', bg: 'forest', brief: '羊和狼，走地面。', foe: { level: '簡單', towers: ['rapid'], units: ['sheep', 'wolf'], mods: [{ at: 'start.gold', set: 150 }, { at: 'start.lives', set: 15 }] } },
      { id: 't1b', name: '蝙蝠洞', kind: 'battle', bg: 'swamp', brief: '蝙蝠多，但牠們的塔打不好快速兵。', foe: { level: '簡單', towers: ['heavy'], units: ['sheep', 'spider'], mods: [{ at: 'start.gold', set: 260 }, { at: 'start.lives', set: 41 }] } }],
    [{ id: 't2a', name: '水靈沼澤', kind: 'battle', bg: 'swamp', brief: '水靈打死會分裂。', foe: { level: '簡單', towers: ['rapid', 'aa'], units: ['sheep', 'water'], mods: [{ at: 'units.water.cost', mul: 1.4 }, { at: 'units.water.quota', add: -4 }, { at: 'start.gold', set: 110 }, { at: 'start.lives', set: 18 }] } },
      { id: 't2b', name: '狼王', kind: 'elite', bg: 'forest', brief: '狼比較便宜，數量也多。', foe: { level: '困難', towers: ['rapid', 'heavy'], units: ['sheep', 'wolf', 'fire'], mods: [{ at: 'units.wolf.cost', mul: 0.8 }, { at: 'units.wolf.quota', add: 10 }, { at: 'start.gold', set: 200 }, { at: 'start.lives', set: 15 }] } }],
    [{ id: 't3a', name: '河邊營地', kind: 'camp', brief: '休息，或是練一項強化。' },
      { id: 't3b', name: '石衛關口', kind: 'elite', bg: 'lava', brief: '石衛擋在前面，劍士在後面拆塔。', foe: { level: '困難', towers: ['heavy', 'splash'], units: ['sheep', 'sword', 'earth'], mods: [{ at: 'start.lives', set: 14 }] } }],
    [{ id: 't4a', name: '毒霧林', kind: 'battle', bg: 'swamp', brief: '樹靈一直替同伴回血。', foe: { level: '普通', towers: ['rapid', 'frost'], units: ['sheep', 'sword', 'water', 'nature'], mods: [] } },
      { id: 't4b', name: '飛龍巢', kind: 'elite', bg: 'lava', brief: '整隊都在天上飛。', foe: { level: '困難', towers: ['heavy', 'aa'], units: ['sheep', 'spider', 'wyvern', 'eagle'], mods: [{ at: 'units.wyvern.open', set: 90 }] } }],
    [{ id: 't5a', name: '山腳營地', kind: 'camp', brief: '最後一次休息。' },
      { id: 't5b', name: '烈焰谷', kind: 'battle', bg: 'lava', brief: '火靈死掉會讓塔停火，影子趁機衝過去。', foe: { level: '普通', towers: ['rapid', 'heavy', 'splash'], units: ['wolf', 'shade', 'fire', 'fast'], mods: [{ at: 'start.gold', set: 250 }] } }],
    [{ id: 't6', name: '總帥大營', kind: 'boss', bg: 'base', brief: '最後一站，對手什麼都有。', foe: { level: '困難', towers: ['rapid', 'heavy', 'aa', 'splash'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'earth', 'wyvern', 'tank'], mods: [] } }],
  ],
  boons: [
    { id: 'frost', name: '冰凍塔圖紙', win: [{ give: 'frost' }], pay: [{ at: 'start.gold', add: -30 }] },
    { id: 'splash', name: '爆破塔圖紙', win: [{ give: 'splash' }], pay: [{ at: 'start.gold', add: -30 }] },
    { id: 'gen', name: '通用弩圖紙', win: [{ give: 'gen' }], pay: [{ at: 'branches.rapid.mul.*', mul: 0.9 }] },
    { id: 'water', name: '水靈契約', win: [{ give: 'water' }], pay: [{ at: 'units.sheep.cost', add: 1 }] },
    { id: 'earth', name: '石衛契約', win: [{ give: 'earth' }], pay: [{ at: 'start.income', add: -2 }] },
    { id: 'nature', name: '樹靈契約', win: [{ give: 'nature' }], pay: [{ at: 'start.income', add: -2 }] },
    { id: 'fire', name: '火靈契約', win: [{ give: 'fire' }], pay: [{ at: 'units.wolf.cost', add: 3 }] },
    { id: 'long', name: '長弓', win: [{ at: 'towers.*.range', add: 0.6 }], pay: [{ at: 'towers.*.dps', mul: 0.92 }] },
    { id: 'power', name: '重弦', win: [{ at: 'towers.*.dps', mul: 1.2 }], pay: [{ at: 'towers.*.range', add: -0.4 }] },
    { id: 'march', name: '急行軍', win: [{ at: 'units.*.spd', mul: 1.15 }], pay: [{ at: 'units.*.hp', mul: 0.93 }] },
    { id: 'hide', name: '厚皮', win: [{ at: 'units.*.hp', mul: 1.2 }], pay: [{ at: 'units.*.spd', mul: 0.93 }] },
    { id: 'depot', name: '大倉庫', win: [{ at: 'start.gold', add: 120 }], pay: [{ at: 'start.income', add: -3 }] },
    { id: 'tax', name: '加稅', win: [{ at: 'start.income', add: 5 }], pay: [{ at: 'start.gold', add: -50 }] },
    { id: 'mason', name: '石匠', win: [{ at: 'towers.1.cost', add: -3 }], pay: [{ at: 'crowd.step', add: 1 }] },
    { id: 'plate', name: '鐵皮塔', win: [{ at: 'siege.towerHp', mul: 2 }], pay: [{ at: 'towers.1.cost', add: 2 }] },
    { id: 'pack', name: '狼群', win: [{ at: 'units.wolf.cost', mul: 0.75 }, { at: 'units.wolf.quota', add: 6 }], pay: [{ at: 'units.sheep.quota', add: -8 }] },
    { id: 'quick', name: '連射改裝', win: [{ at: 'branches.rapid.mul.*', mul: 1.25 }], pay: [{ at: 'branches.heavy.mul.*', mul: 0.85 }] },
    { id: 'crush', name: '重弩改裝', win: [{ at: 'branches.heavy.mul.*', mul: 1.25 }], pay: [{ at: 'branches.rapid.mul.*', mul: 0.85 }] },
    { id: 'blood', name: '血誓', win: [{ at: 'units.*.hp', mul: 1.3 }], pay: [{ at: 'run.lives', add: -4 }] },
  ],
}

const TERRAIN = {
  limit: '塔的座數有上限（牆也算），地形也不一樣',
  crowd: {},
  cap: 20, foeCap: 34,
  start: { m1: { works: 1, tower: 1, bank: 1 } }, // 第 1 關先幫忙分好的點數
  camp: { 'units.*.quota': 0.6 },  // 沒點軍營時的送兵名額倍率（只有自己）
  steps: [
    { id: 'works', name: '工事', max: 4, mods: [{ at: 'cap', steps: [3, 5, 7, 9] }] },
    { id: 'tower', name: '強塔', max: 4, mods: [{ at: 'towers.*.dps', grow: [0.02, 0.0335, 0.0465, 0.06] }] },
    { id: 'bank', name: '國庫', max: 4, mods: [{ at: 'start.gold', steps: [7.5, 12.5, 17.5, 22.5] }] },
  ],
  points: [
    { id: 'works', name: '工事', max: 4, mods: [{ at: 'cap', add: 4 }] },
    { id: 'camp', name: '軍營', max: 4, mods: [{ at: 'units.*.quota', add: 0.2, base: true }] }, // base＝加的是原本名額的比例
    { id: 'bank', name: '國庫', max: 4, mods: [{ at: 'start.gold', add: 30 }, { at: 'start.income', add: 2 }] },
  ],
  levels: [
    { id: 'm1', name: '山谷口', points: 3, bg: 'forest', brief: '路可以往礦脈或血脈拉，拉過去要多花牆。', land: { 0: '.....S.....', 9: '.........G.', 12: '........1..', 16: '...H.......' },
      gates: true, steps: true, rank: 2, roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade'] }, tune: [], foe: { level: '簡單', mods: [{ at: 'start.lives', set: 24 }] } },
    { id: 'm2', name: '礦坑', points: 4, bg: 'lava', brief: '三支旗把路拉長，順路的脈點不夠，要自己挑。', land: { 0: '.....S.....', 6: '........1..', 9: 'G.........W', 12: '..2.......H', 15: 'W.........G', 18: '........3..' },
      gates: true, steps: true, rank: 2, cap: 25, roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'wyvern', 'tank'] }, tune: [], foe: { level: '普通', mods: [{ at: 'start.lives', set: 26 }] } },
    { id: 'm3', name: '五旗谷', points: 6, bg: 'swamp', brief: '五支旗、四種脈點，不可能全踩到。', land: { 0: '.....S.....', 5: '.1.........', 7: '.........G.', 9: '.........2.', 11: '..H........', 12: '........W..', 13: '.3.........', 17: '.........4.', 19: '..T........', 21: '.....5.....' },
      gates: true, steps: true, rank: 3, cap: 25, roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'wyvern', 'eagle', 'fast', 'siegeU'] }, tune: [{ at: 'units.siegeU.hp', set: 5040 }, { at: 'units.siegeU.siege', set: 24.5 }], foe: { level: '普通', mods: [{ at: 'start.lives', set: 26 }] } },
    { id: 'm4', name: '鷹巢', points: 5, bg: 'forest', brief: '飛龍和雷鷹不走彎路，直接飛向城門，要留錢蓋對空塔。旗會把地面兵拉遠。', land: { 0: '.....S.....', 6: '........1..', 9: '.G.........', 10: '........H..', 14: '..2........', 15: '........W..' },
      gates: true, steps: true, rank: 3, cap: 20, roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'wyvern', 'eagle'] }, tune: [], foe: { level: '普通', mods: [] } },
    { id: 'm5', name: '窄橋', points: 6, bg: 'lava', brief: '地面兵都要擠過中間三格。礦脈在橋前，血脈和風脈在橋後。拆塔兵會直接翻過岩石。', land: { 0: '.....S.....', 4: '..1........', 7: '........2..', 8: 'G..........', 10: '####...####', 13: '........H..', 15: '.W3........', 19: '........4..' },
      gates: true, steps: true, rank: 3, cap: 25, roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'tank', 'siegeU'] }, tune: [], foe: { level: '普通', mods: [] } },
    { id: 'm6', name: '王城', points: 6, bg: 'base', brief: '六支旗、四種脈點，基礎兵全部都有。岩石擋在中線，路要繞著排。', land: { 0: '.....S.....', 4: '..1........', 5: '.....#.....', 7: '........2..', 8: '..G........', 10: '..3..#.....', 12: '..T.......H', 13: '........4..', 15: '.....#...W.', 16: '..5........', 20: '........6..' },
      gates: true, steps: true, rank: 3, cap: 25, roster: { branches: ['rapid', 'heavy', 'aa'], units: ['sheep', 'wolf', 'spider', 'sword', 'shade', 'wyvern', 'tank', 'eagle', 'fast', 'siegeU'] }, tune: [], foe: { level: '普通', mods: [] } },
  ],
}

const TUNED = {
  m1: {"tune":[{"at":"units.sword.hp","set":155},{"at":"units.sword.inc","set":14}],"foe":{"level":"普通","mods":[{"at":"start.lives","set":14},{"at":"units.*.inc","mul":0.9}]},"both":{"vein.pct":0.15,"blood.pct":0.25,"wind.pct":0.075,"trade.pct":0.06}},
  m2: {"tune":[{"at":"units.sword.hp","set":155},{"at":"units.sword.inc","set":14},{"at":"wave.grow","set":1.075}],"foe":{"level":"普通","mods":[{"at":"start.lives","set":10},{"at":"units.*.inc","mul":0.885}]},"both":{"vein.pct":0.1,"blood.pct":0.18,"wind.pct":0.15,"trade.pct":0.06}},
  m3: {"tune":[{"at":"units.siegeU.hp","set":5040},{"at":"units.siegeU.siege","set":24.5},{"at":"units.sword.hp","set":155},{"at":"units.sword.inc","set":14},{"at":"wave.grow","set":1.06}],"foe":{"level":"普通","mods":[{"at":"start.lives","set":10},{"at":"units.*.inc","mul":0.9}]},"both":{"vein.pct":0.15,"blood.pct":0.25,"wind.pct":0.15,"trade.pct":0.1}},
  m4: {"tune":[{"at":"units.siegeU.hp","set":5040},{"at":"units.siegeU.siege","set":24.5},{"at":"units.sword.hp","set":155},{"at":"units.sword.inc","set":14},{"at":"wave.grow","set":1.06}],"foe":{"level":"普通","mods":[{"at":"start.lives","set":12},{"at":"units.*.inc","mul":0.9}]},"both":{"vein.pct":0.15,"blood.pct":0.25,"wind.pct":0.15,"trade.pct":0.1}},
  m5: {"tune":[{"at":"units.siegeU.hp","set":5040},{"at":"units.siegeU.siege","set":24.5},{"at":"units.sword.hp","set":155},{"at":"units.sword.inc","set":14},{"at":"wave.grow","set":1.06}],"foe":{"level":"普通","mods":[{"at":"start.lives","set":10},{"at":"units.*.inc","mul":0.9}]},"both":{"vein.pct":0.15,"blood.pct":0.25,"wind.pct":0.15,"trade.pct":0.1}},
  m6: {"tune":[{"at":"units.siegeU.hp","set":5040},{"at":"units.siegeU.siege","set":24.5},{"at":"units.sword.hp","set":155},{"at":"units.sword.inc","set":14},{"at":"wave.grow","set":1.045}],"foe":{"level":"普通","mods":[{"at":"start.lives","set":12},{"at":"units.*.inc","mul":1.05}]},"both":{"vein.pct":0.15,"blood.pct":0.25,"wind.pct":0.15,"trade.pct":0.03}},
}
for (const l of TERRAIN.levels) Object.assign(l, TUNED[l.id])

__e.CLASS = CLASS
__e.COMMON = COMMON
__e.SQUAD = SQUAD
__e.TREK = TREK
__e.TERRAIN = TERRAIN
})(__m[39] = {});
;(function (__e) {
const { makeRules, DEFAULT_RULES: D } = __m[4];
const { CLASS } = __m[39];

const at = (o, path) => path.split('.').reduce((v, k) => v?.[k], o)
const round = v => Math.round(v * 1000) / 1000
const isTower = id => Object.hasOwn(D.branches, id)
const nameOf = id => (isTower(id) ? D.branches : D.units)[id].name
const PLAIN = Object.values(D.units).filter(u => u.quota > 0) // 小水靈跟著水靈，不算能送的
function expand(path) { // * 展開成每一個
  const i = path.split('.').indexOf('*'); if (i < 0) return [path]
  const parts = path.split('.'), head = parts.slice(0, i).join('.'), keys = head === 'towers' ? ['2', '3', '4'] : Object.keys(at(D, head))
  return keys.flatMap(k => expand([...parts.slice(0, i), k, ...parts.slice(i + 1)].join('.')))
}
function applyMods(ov, mods, times = 1) {
  const val = p => p in ov ? ov[p] : at(D, p)
  for (const m of mods) {
    if (m.give) { const k = isTower(m.give) ? 'roster.branches' : 'roster.units'; if (!val(k).includes(m.give)) ov[k] = [...val(k), m.give]; continue }
    if (m.at.startsWith('run.')) continue
    for (const p of expand(m.at)) {
      const v = val(p), whole = /quota$|^cap$|lives$/.test(p)
      const sum = a => a.slice(0, times).reduce((x, y) => x + y, 0)
      let n = m.steps ? v + sum(m.steps) : m.grow ? v * (1 + sum(m.grow)) : 'set' in m ? m.set : 'mul' in m ? v * m.mul ** times : v + (m.base ? at(D, p) * m.add : m.add) * times
      n = whole ? Math.max(at(D, p) > 0 && !/^cap/.test(p) ? 1 : 0, Math.round(n)) : round(n)
      if (whole && at(D, p) === 0 && p !== 'cap') n = 0
      ov[p] = n
    }
  }
  return ov
}
const rulesFrom = ov => makeRules(ov)

const LABEL = [
  [/^start\.gold$/, () => ['開局金', '金']], [/^start\.income$/, () => ['開局收入', '']], [/^start\.lives$/, () => ['開局的命', '條']], [/^run\.lives$/, () => ['這一趟的命', '條']],
  [/^cap$/, () => ['座數上限', '座']], [/^vein\.pct$/, () => ['自己每格礦脈的入帳', '%', 100]], [/^wave\.grow$/, () => ['兵每 15 秒的血量倍率', '']], [/^towers\.1\.cost$/, () => ['牆的價錢', '金']], [/^towers\.\*\.dps$/, () => ['所有塔的傷害', '']], [/^towers\.\*\.range$/, () => ['所有塔的射程', '格']],
  [/^towers\.\*\.cost$/, () => ['升級塔的價錢', '金']], [/^siege\.towerHp$/, () => ['塔和牆的耐打', '']], [/^crowd\.step$/, () => ['蓋多以後每座牆再多漲', '金']],
  [/^branches\.(\w+)\.mul\.\*$/, m => [nameOf(m[1]) + '塔的傷害', '']],
  [/^units\.\*\.(\w+)$/, m => FIELD[m[1]] && ['所有兵的' + FIELD[m[1]][0], FIELD[m[1]][1]]], [/^units\.(\w+)\.(\w+)$/, m => FIELD[m[2]] && [nameOf(m[1]) + '的' + FIELD[m[2]][0], FIELD[m[2]][1]]],
  [/^towers\.\*\.cd$/, () => ['所有塔的攻擊間隔', '秒']],
]
const FIELD = { cost: ['價錢', '金'], hp: ['血', ''], spd: ['速度', ''], quota: ['名額', '隻'], open: ['開放時間', '秒'], inc: ['加收入', ''], siege: ['拆塔力', ''], bounty: ['賞金', '金'], leak: ['扣命數', '條'], accel: ['每秒加速', ''], accelMax: ['加速上限', '倍'],
  split: ['分裂數', '隻'], guard: ['掩護範圍', '格'], heal: ['每秒回血比例', ''], healR: ['回血範圍', '格'], stun: ['讓塔停火', '秒'], stunR: ['停火範圍', '格'], rank: ['兵階', ''] }
const labelOf = path => { for (const [re, f] of LABEL) { const m = re.exec(path), l = m && f(m); if (l) return l } throw Error('沒有這個數值的說法：' + path) }
const num = v => String(round(v)), pct = v => num(Math.abs(v) * 100) + '%'
function sayMod(m, times = 1) {
  if (m.give) return isTower(m.give) ? `可以蓋${nameOf(m.give)}塔` : `可以送${nameOf(m.give)}`
  const [name, unit, k = 1] = labelOf(m.at), tail = unit === '%' ? unit : unit && ' ' + unit // k＝顯示時乘多少（比例寫成 %）
  if (m.steps || m.grow) { const s = (m.steps || m.grow).slice(0, times).reduce((x, y) => x + y, 0); return m.steps ? `${name} +${num(s * k)}${tail}` : `${name}多 ${pct(s)}` }
  if ('set' in m) return `${name} ${num(m.set * k)}${tail}`
  if ('mul' in m) { const d = m.mul ** times - 1; return `${name}${d > 0 ? '多' : '少'} ${pct(d)}` }
  if (m.base) return `${name}${m.add > 0 ? '多' : '少'}原本的 ${pct(m.add * times)}`
  return `${name} ${m.add * times > 0 ? '+' : '−'}${num(Math.abs(m.add * times * k))}${tail}`
}
const say = (mods, times) => mods.map(m => sayMod(m, times)).join('，')
function sayFoe(mods, base) {
  const ov = applyMods({ ...base }, mods)
  return mods.flatMap(m => {
    if (m.at.includes('*')) return m.mul === 1 || m.add === 0 ? [] : [`對手${sayMod(m)}${'set' in m ? '' : '（和你比）'}`] // 一次改很多種，沒有單一的數字可以比；×1、+0 等於沒改，不寫
    const [name, unit] = labelOf(m.at), was = m.at in base ? base[m.at] : at(D, m.at); return `對手${name} ${num(ov[m.at])}${unit && ' ' + unit}（你${/start|run/.test(m.at) ? '' : '送的話'}是 ${num(was)}）` })
}

const list = a => a.join('、')
function towerText(id, R) {
  const b = R.branches[id], e = Object.entries(b.mul), strong = e.filter(([, v]) => v > 1).map(([k, v]) => `${CLASS[k]}×${num(v)}`), none = e.filter(([, v]) => v === 0).map(([k]) => CLASS[k]), weak = e.filter(([, v]) => v > 0 && v < 1).map(([k, v]) => `${CLASS[k]}×${num(v)}`)
  const flat = new Set(Object.values(b.mul)).size === 1
  const gain = [], lose = []
  if (b.area) gain.push(`一次打中 ${num(b.area)} 格內的全部兵`)
  if (b.slow) gain.push(`打中的兵慢 ${pct(b.slow)}`)
  if (flat && e[0][1] > 1) gain.push(`四種兵都打得到，傷害×${num(e[0][1])}`); else if (strong.length) gain.push('傷害 ' + list(strong))
  if (b.range) gain.push(`射程多 ${num(b.range)} 格`)
  if (none.length) lose.push('打不到' + list(none))
  if (flat && e[0][1] < 1) lose.push(`傷害只有 ${pct(e[0][1])}`); else if (weak.length) lose.push('傷害 ' + list(weak))
  if (b.cd > 1.5) lose.push(`${num(b.cd)} 秒才打一次`)
  if (flat && e[0][1] > 1) lose.push('沒有特別剋的兵')
  return { gain: gain.join('，'), lose: lose.join('，') }
}
function unitText(id, R) {
  const u = R.units[id], gain = [], lose = []
  gain.push(`${CLASS[u.cls]}兵，血 ${num(u.hp)}`)
  if (u.inc) gain.push(`送一隻收入 +${num(u.inc)}`)
  if (u.leak > 1) gain.push(`走到底扣 ${u.leak} 條命`)
  if (u.fly) gain.push('飛過去不走彎路')
  if (u.steal) gain.push('走到底會偷 1 條命')
  if (u.accel) gain.push('越跑越快')
  if (u.siege) gain.push('會拆擋路的塔')
  if (u.split) gain.push(`死掉分成 ${u.split} 隻${nameOf(u.splitTo)}`)
  if (u.guard) gain.push(`${num(u.guard)} 格內的塔會先打牠`)
  if (u.heal) gain.push(`每秒替 ${num(u.healR)} 格內的兵回 ${pct(u.heal)} 的血`)
  if (u.stun) gain.push(`死掉讓 ${num(u.stunR)} 格內的塔停火 ${num(u.stun)} 秒`)
  lose.push(`一隻 ${num(u.cost)} 金`); if (!u.inc) lose.push('送了不加收入'); if (u.open >= 60) lose.push(`開打 ${u.open} 秒後才能送`)
  const best = Object.entries(R.branches).filter(([, b]) => b.mul[u.cls] >= 2).map(([k]) => nameOf(k)); if (best.length) lose.push('怕' + list(best))
  return { gain: gain.join('，'), lose: lose.join('，') }
}


__e["PLAIN"] = PLAIN
__e.isTower = isTower
__e.nameOf = nameOf
__e.expand = expand
__e.applyMods = applyMods
__e.rulesFrom = rulesFrom
__e.sayMod = sayMod
__e.say = say
__e.sayFoe = sayFoe
__e.towerText = towerText
__e.unitText = unitText
})(__m[40] = {});
;(function (__e) {
const { DEFAULT_RULES: D } = __m[4];
const { hashData, makeRng } = __m[3];
const { COMMON, SQUAD, TREK, TERRAIN } = __m[39];
const { applyMods, rulesFrom, isTower, nameOf, say, sayMod, sayFoe, towerText, unitText } = __m[40];

const W = D.map.w, no = m => { throw Error(m) }, copy = v => JSON.parse(JSON.stringify(v))
const kindsOf = L => L.kinds || (L.steps ? TERRAIN.steps : TERRAIN.points), namesOf = list => list.map(r => r.name).join('、')
const SPOT = [ // 四種脈點：地圖符號、名字、效果
  { id: 'vein', key: 'G', name: '礦脈', what: '入帳多' }, { id: 'blood', key: 'H', name: '血脈', what: '派出的兵血多' }, { id: 'wind', key: 'W', name: '風脈', what: '派出的兵快' }, { id: 'trade', key: 'T', name: '商脈', what: '派兵便宜' }]
const T_ALL = TERRAIN.levels, usesCh = c => T_ALL.some(L => Object.values(L.land || {}).some(r => r.includes(c))), oldAt = T_ALL.findIndex(L => !L.steps)
const landHow = [usesCh('^') && `高地上的塔射程多 ${D.high.range} 格、傷害×${D.high.mul}`, usesCh('$') && '舊礦脈上的塔會多賺收入，但傷害只剩一半', usesCh('#') && '岩石不能蓋、會擋路，拆塔兵會直接翻過'].filter(Boolean).join('；')
const pc = v => Math.round(v * 1000) / 10 + '%'
const num = (...a) => parseInt(hashData(a).slice(0, 8), 16)
const MODES = [
  { id: 'squad', name: '編隊', tag: '背包不夠大，進場前決定帶什麼', limit: SQUAD.limit, how: [
    `一共 ${SQUAD.levels.length} 關，打贏開下一關，也會多幾張卡可以選。`, `塔卡和兵卡搶同一個背包，從 ${SQUAD.levels[0].slots} 格長到 ${SQUAD.levels.at(-1).slots} 格；強的卡佔 2 格。`,
    `${nameOf('rapid')}塔、${SQUAD.free.units.map(nameOf).join('、')}不佔格。空著的格每格換 ${SQUAD.empty} 開局金。`, `先看對手帶什麼再選。輸了可以換卡重打。第 ${SQUAD.crowd['crowd.from']} 座以後牆越蓋越貴。`] },
  { id: 'trek', name: '遠征', tag: '一趟走到底，命不會補滿', limit: TREK.limit, how: [
    `一趟 ${TREK.stops.length} 站，每站選一條路。帶 ${TREK.lives} 條命出發，整趟共用。`, '打贏從三個強化選一個，每個都有得有失。精銳戰比較難，可以選兩次。',
    `營地不用打，可以回 ${TREK.rest} 條命，或練一個強化。`, '命歸零就整趟重來。'] },
  { id: 'terrain', name: '佈陣', tag: '塔的座數有限，位置最重要', limit: TERRAIN.limit, how: [
    `一共 ${TERRAIN.levels.length} 關，每關地形不同。塔和牆加起來有座數上限${T_ALL.every(L => L.rank) ? '；兵階也有上限，塔最高是兵階加 1' : ''}。`, ...(landHow ? [landHow + '。'] : []),
    `旗和脈點都不能蓋。走迷宮的兵先碰旗才去城門。你盤面上的路經過脈點就有效：${SPOT.map(s => s.name + s.what).join('、')}。入帳看那一刻的路，兵看派出那一刻的路，已經派出的不變。`,
    `進場前把點數分給${namesOf(TERRAIN.steps)}，每關可以重分。${oldAt < 0 ? '' : `第 ${oldAt + 1} 關起換成${namesOf(TERRAIN.points)}。`}`] },
]

function landOf(L) {
  const out = { rocks: [], high: [], ore: [], flags: [], vein: [], blood: [], wind: [], trade: [] }, key = { '#': 'rocks', '^': 'high', $: 'ore', ...Object.fromEntries(SPOT.map(s => [s.key, s.id])) }, flags = []
  for (const [y, row] of Object.entries(L.land || {})) { if (row.length !== W) no(L.id + ' 第 ' + y + ' 列要 ' + W + ' 格'); [...row].forEach((c, x) => { if (c === 'S') { if (+y) no(L.id + ' 入口只能在第 0 列'); out.spawn = x } else if (/[1-9]/.test(c)) flags.push([+c, y * W + x]); else if (c !== '.') (out[key[c]] || no(L.id + ' 不認得的格子：' + c)).push(y * W + x) }) } // 數字＝第幾支旗
  out.flags = flags.sort((a, b) => a[0] - b[0]).map(f => f[1])
  return out
}
const landOv = L => { const a = landOf(L); return { 'map.rocks': a.rocks, 'map.high': a.high, 'map.ore': a.ore, ...(a.flags.length ? { 'map.flags': a.flags } : {}), ...Object.fromEntries(SPOT.filter(s => a[s.id].length).map(s => ['map.' + s.id, a[s.id]])), ...(a.spawn === undefined ? {} : { 'map.spawn': a.spawn }), ...(L.gates ? { 'map.gates': true, 'map.spawnRows': 0, 'map.leakRows': 0 } : {}), ...(L.rank ? { 'rank.max': L.rank } : {}), ...(L.both || {}) } }

const STOPS = TREK.stops.flatMap((s, i) => s.map(n => ({ ...n, step: i })))
const levelsOf = run => run.mode === 'squad' ? SQUAD.levels : TERRAIN.levels
const levelOf = run => run.level ? run.level : run.mode === 'trek' ? STOPS.find(n => n.id === run.at) : levelsOf(run).find(l => l.id === run.at)
const indexOf = run => run.mode === 'trek' ? levelOf(run).step : levelsOf(run).indexOf(levelOf(run))
const reached = run => Math.min(levelsOf(run).length, run.done.length + 1) // 打到第幾關（1 起算）
const cardOf = id => SQUAD.cards.find(c => c.id === id), boonOf = id => TREK.boons.find(b => b.id === id)
const usedSlots = run => run.deck.reduce((a, id) => a + cardOf(id).cost, 0)
const spent = p => Object.values(p).reduce((a, b) => a + b, 0)
const pointsOf = run => { const L = levelOf(run), p = run.points[run.at] || {}; let left = L.points; return Object.fromEntries(kindsOf(L).map(r => { const n = Math.min(p[r.id] || 0, r.max, left); left -= n; return [r.id, n] }).filter(x => x[1])) } // 舊進度裡這關沒有的分點、超過總數的點不算

function common(run) { return { ...COMMON, ...(run.mode === 'squad' ? SQUAD : run.mode === 'trek' ? TREK : TERRAIN).crowd, ...(run.mode === 'terrain' ? landOv(levelOf(run)) : {}) } }
const put = (ov, r) => { ov['roster.branches'] = [...r.branches]; ov['roster.units'] = [...r.units]; return ov }
function mine(run) {
  const ov = common(run), L = levelOf(run)
  if (run.mode === 'squad') { put(ov, SQUAD.free); applyMods(ov, run.deck.map(id => ({ give: id }))); applyMods(ov, [{ at: 'start.gold', add: (L.slots - usedSlots(run)) * SQUAD.empty }]) }
  if (run.mode === 'trek') {
    put(ov, TREK.free); for (let i = 1; i <= L.step + 1; i++) applyMods(ov, (TREK.join[i] || []).map(id => ({ give: id })))
    for (const id of run.picks) { const b = boonOf(id); applyMods(ov, b.win); applyMods(ov, b.pay) }
    ov['start.lives'] = run.lives
  }
  if (run.mode === 'terrain') {
    put(ov, L.roster || L.own); ov.cap = L.cap ?? TERRAIN.cap; if (L.roster) applyMods(ov, L.tune || []); else applyMods(ov, Object.entries(TERRAIN.camp).map(([at, mul]) => ({ at, mul })))
    const p = pointsOf(run); for (const r of kindsOf(L)) if (p[r.id]) applyMods(ov, r.mods, p[r.id])
  }
  return ov
}
function theirs(run) { const L = levelOf(run), ov = put(common(run), run.mode === 'terrain' && L.roster || { branches: (L.roster?.branches || L.foe.towers), units: (L.roster?.units || L.foe.units) }); if (run.mode === 'terrain') { ov.cap = L.foeCap ?? TERRAIN.foeCap; if (L.roster) applyMods(ov, L.tune || []) } return applyMods(ov, L.foe.mods) }

function sidesOf(level, points = {}) { const L = level.roster && !level.steps ? { ...level, steps: true } : level, run = { mode: 'terrain', at: L.id, level: L, points: { [L.id]: points } }; return [mine(run), theirs(run)] }
const kinds = L => kindsOf(L)
function newRun(mode, seed = 1) {
  if (!MODES.some(m => m.id === mode)) no('沒有這種玩法：' + mode)
  if (!Number.isInteger(seed)) no('種子要是整數')
  const run = { v: 1, mode, seed, view: 'map', at: null, done: [], tries: 0, note: '' }
  if (mode === 'squad') run.deck = [...SQUAD.start]
  if (mode === 'trek') Object.assign(run, { lives: TREK.lives, picks: [], offers: [], left: 0, lost: false })
  if (mode === 'terrain') run.points = structuredClone(TERRAIN.start)
  return run
}

function nodes(run) {
  if (run.mode !== 'trek') {
    const all = levelsOf(run), n = all.length
    return all.map((L, i) => ({ id: L.id, name: L.name, kind: i === n - 1 ? 'boss' : 'battle', x: round(0.08 + 0.84 * i / (n - 1)), y: i % 2 ? 0.35 : 0.65, links: i < n - 1 ? [all[i + 1].id] : [],
      state: run.done.includes(L.id) ? 'done' : i === run.done.length ? 'open' : 'locked', note: run.done.includes(L.id) ? '打過了，可以再打' : L.brief }))
  }
  const step = run.done.length
  return STOPS.map(L => { const s = TREK.stops[L.step], k = s.findIndex(x => x.id === L.id)
    return { id: L.id, name: L.name, kind: L.kind, x: round(0.08 + 0.84 * L.step / (TREK.stops.length - 1)), y: s.length === 1 ? 0.5 : k ? 0.75 : 0.25, links: (TREK.stops[L.step + 1] || []).map(x => x.id),
      state: run.done.includes(L.id) ? 'done' : L.step < step ? 'skipped' : L.step === step && !run.lost ? 'open' : 'locked',
      note: L.brief + (L.kind === 'elite' ? '（精銳戰，打贏選 2 次）' : '') } })
}
const round = v => Math.round(v * 1000) / 1000

function screen(run) {
  const M = MODES.find(m => m.id === run.mode), again = { type: 'restart', label: '重新開始這一版' }, trek = run.mode === 'trek'
  const life = trek ? [{ label: '這一趟的命', value: Math.max(0, run.lives), max: TREK.maxLives }] : []
  const owned = trek ? run.picks.map(id => { const b = boonOf(id); return { id, name: b.name, gain: say(b.win), lose: say(b.pay) } }) : undefined
  const prog = { label: trek ? '走到第幾站' : '過了幾關', value: run.done.length, max: trek ? TREK.stops.length : levelsOf(run).length }
  if (run.view === 'map') {
    const ns = nodes(run)
    return clean({ kind: 'map', title: M.name, note: run.note || (trek ? '選一條路走。' : '選一關開始。'), bars: [...life, prog], nodes: ns, owned,
      acts: [...ns.filter(n => n.state === 'open' || n.state === 'done' && !trek).map(n => ({ type: 'open', id: n.id, label: n.name })), again] })
  }
  if (run.view === 'end') return clean({ kind: 'end', title: run.lost ? '這一趟到此為止' : M.name + '全部打完', note: run.note, bars: [...life, prog], owned, acts: [...(trek ? [] : [{ type: 'back', label: '回地圖' }]), again] })
  if (run.view === 'reward') {
    const camp = levelOf(run).kind === 'camp'
    return clean({ kind: 'reward', title: camp ? levelOf(run).name : '選一個強化', note: camp ? '只能做一件事。' : run.left > 1 ? `還可以選 ${run.left} 次。` : '選了就跟到這一趟結束。', bars: life, owned,
      offers: camp && !run.offers.length ? CAMP.map(c => ({ ...c, lose: c.lose })) : run.offers.map(id => { const b = boonOf(id), g = b.win.find(m => m.give); return { id, name: b.name, gain: say(b.win), lose: say(b.pay), icon: g ? { type: isTower(g.give) ? 'tower' : 'unit', ref: g.give } : iconOf(b.win[0].at) } }),
      acts: camp && !run.offers.length ? CAMP.map(c => ({ type: 'camp', id: c.id, label: c.name })) : run.offers.map(id => ({ type: 'pick', id, label: '選' + boonOf(id).name })) })
  }
  const L = levelOf(run), my = mine(run), R = rulesFrom(my), base = { ...common(run), 'start.lives': my['start.lives'] ?? COMMON['start.lives'], 'start.gold': my['start.gold'] ?? D.start.gold, 'start.income': my['start.income'] ?? D.start.income }
  const land = run.mode === 'terrain' ? landOf(L) : null, traits = [...sayFoe(L.foe.mods, L.roster ? applyMods({ ...base }, L.tune || []) : base)]
  if (land) { traits.push(`你最多 ${my.cap} 座，對手最多 ${L.foeCap ?? TERRAIN.foeCap} 座（牆也算）`); if (land.rocks.length) traits.push(`岩石 ${land.rocks.length} 格：不能蓋、會擋路`); if (land.high.length) traits.push(`高地 ${land.high.length} 格：射程多 ${D.high.range} 格、傷害×${D.high.mul}`); if (land.ore.length) traits.push(`舊礦脈 ${land.ore.length} 格：每階多 ${D.ore.income} 收入、傷害×${D.ore.mul}`)
    if (land.flags.length) traits.push(`旗 ${land.flags.length} 支：走迷宮的兵先踩旗才去城門，不能蓋`); for (const k of SPOT) if (land[k.id].length) traits.push(`${k.name} ${land[k.id].length} 格：你的路每經過 1 格，${k.what} ${pc(R[k.id].pct)}，同種相加`)
    if (land.trade.length) traits.push(`商脈合計最多便宜 ${pc(R.trade.max)}`)
    if (L.rank) traits.push(`兵最高 ${L.rank} 階，塔最高 ${L.rank + 1} 階`)
    const usual = at => COMMON[at] ?? at.split('.').reduce((v, k) => v[k], D) // 一般關的值：主線共用的優先，沒有才是核心預設
    for (const m of (L.tune || []).filter(m => 'set' in m && m.set !== usual(m.at) && !(/^units\.(\w+)\./.exec(m.at) && L.roster && !L.roster.units.includes(/^units\.(\w+)\./.exec(m.at)[1])))) traits.push('雙方的' + sayMod(m) + `（其他關 ${usual(m.at)}）`) // 和一般關一樣的、這關沒有的兵，都不印
    if (L.both) traits.push(...Object.keys(L.both).filter(k => /^units\.\w+\.hp$/.test(k) && L.both[k] !== D.units[k.split('.')[1]].hp).map(k => { const u = k.split('.')[1]; return `雙方的${D.units[u].name}血量 ${D.units[u].hp} → ${L.both[k]}` })) }
  else traits.push(`第 ${my['crowd.from']} 座以後，每多一座牆再貴 ${my['crowd.step']} 金`)
  const out = { kind: 'prep', title: L.name, note: run.note || L.brief, bars: life, owned, level: clean({ id: L.id, name: L.name, brief: L.brief, traits, bg: L.bg, terrain: land ? { ...copy(land), ...(L.gates ? { gates: true } : {}), ...(SPOT.some(k => land[k.id].length) ? { pct: Object.fromEntries(SPOT.map(k => [k.id, R[k.id].pct])) } : {}) } : undefined,
    foe: { level: L.foe.level, towers: [...(L.roster?.branches || L.foe.towers)], units: [...(L.roster?.units || L.foe.units)], note: '電腦' + L.foe.level } }), acts: [{ type: 'back', label: '回地圖' }] }
  if (run.mode === 'squad') {
    const used = usedSlots(run), far = reached(run)
    out.bars = [{ label: '背包格', value: used, max: L.slots }, { label: '開局金', value: R.start.gold }]
    out.cards = SQUAD.cards.map(c => { const t = isTower(c.id); return clean({ id: c.id, type: t ? 'tower' : 'unit', ref: c.id, name: nameOf(c.id), cost: c.cost, ...(t ? towerText : unitText)(c.id, R), on: run.deck.includes(c.id), lock: c.from > far ? `打到第 ${c.from} 關才有` : undefined }) })
    out.cards.push({ id: 'empty', type: 'empty', ref: '', name: '空格', cost: 1, gain: `每空一格，開局多 ${SQUAD.empty} 金`, lose: '少帶一種塔或兵', on: used < L.slots })
    out.acts.unshift(...SQUAD.cards.map(c => { const on = run.deck.includes(c.id), off = c.from > far ? `打到第 ${c.from} 關才有` : !on && used + c.cost > L.slots ? `背包只剩 ${L.slots - used} 格，這張要 ${c.cost} 格` : undefined; return clean({ type: 'toggle', id: c.id, label: (on ? '拿掉' : '帶') + nameOf(c.id), off }) }))
  }
  if (run.mode === 'terrain') {
    const p = pointsOf(run), left = L.points - spent(p), eff = { works: () => `最多 ${my.cap} 座`, camp: () => (L.roster || L.own).units.map(u => nameOf(u) + ' ' + my[`units.${u}.quota`]).slice(0, 3).join('、') + `（每 ${D.quota.window} 秒幾隻）`, bank: () => `開局 ${R.start.gold} 金、收入 ${R.start.income}`,
      mine: () => `踩一格礦脈，你的入帳多 ${Math.round(R.vein.pct * 1000) / 10}%`, tower: () => `塔的傷害 ×${times(R.towers[2].dps, D.towers[2].dps)}`, troop: () => `你送的兵血量 ×${times(R.units[(L.roster || L.own).units[0]].hp, common(run)[`units.${(L.roster || L.own).units[0]}.hp`] ?? D.units[(L.roster || L.own).units[0]].hp)}` }
    out.bars = [{ label: '點數', value: left, max: L.points }]
    out.points = { total: L.points, left, rows: kindsOf(L).map(r => ({ id: r.id, name: r.name, value: p[r.id] || 0, max: r.max, effect: L.steps ? stepText(run, r, p) : eff[r.id]() + `；每點${say(r.mods)}${r.mods.some(m => 'mul' in m) ? '（疊乘）' : ''}` })) }
    out.acts.unshift(...kindsOf(L).flatMap(r => [1, -1].map(d => clean({ type: 'point', id: r.id, delta: d, label: r.name + (d > 0 ? '加一點' : '減一點'), off: d > 0 ? (left < 1 ? '點數用完了' : (p[r.id] || 0) >= r.max ? '加滿了' : undefined) : (p[r.id] || 0) < 1 ? '已經是 0' : undefined }))))
  }
  return clean(out)
}
const times = (a, b) => Math.round(a / b * 100) / 100
const CAMP = [{ id: 'rest', name: '休息', gain: `命 +${TREK.rest} 條（最多 ${TREK.maxLives}）`, lose: '這一站沒有強化', icon: { type: 'stat', ref: 'lives' } }, { id: 'train', name: '訓練', gain: '從三個強化選一個', lose: '不回命', icon: { type: 'stat', ref: 'boon' } }]
const iconOf = path => { const m = /^(units|branches)\.(\w+)\./.exec(path); return m ? { type: m[1] === 'units' ? 'unit' : 'tower', ref: m[2] } : { type: 'stat', ref: path.replace('.*', '').replace('towers.1.cost', 'wall') } }
const clean = o => { for (const k in o) if (o[k] === undefined) delete o[k]; return o }

function act(run0, a) {
  const run = copy(run0), M = screen(run), ok = M.acts.find(x => x.type === a?.type && (x.id === undefined || x.id === a.id) && (x.delta === undefined || x.delta === a.delta))
  if (!ok) no('現在不能做這件事')
  if (ok.off) no(ok.off)
  run.note = ''
  switch (a.type) {
    case 'restart': return newRun(run.mode, num('again', run.seed) % 1e9)
    case 'open':
      run.at = a.id; run.view = 'prep'
      if (run.mode === 'trek' && levelOf(run).kind === 'camp') { run.view = 'reward'; run.offers = []; run.left = 1 }
      if (run.mode === 'squad') while (usedSlots(run) > levelOf(run).slots) run.deck.pop() // 回頭打格數少的關
      return run
    case 'back': run.view = 'map'; run.at = null; return run
    case 'toggle': run.deck = run.deck.includes(a.id) ? run.deck.filter(x => x !== a.id) : [...run.deck, a.id]; return run
    case 'point': { const p = { ...pointsOf(run) }; p[a.id] = (p[a.id] || 0) + a.delta; run.points[run.at] = p; return run }
    case 'camp':
      if (a.id === 'train') { deal(run); return run }
      { const was = run.lives; run.lives = Math.min(TREK.maxLives, run.lives + TREK.rest); return leave(run, `休息過了，命 ${was} → ${run.lives}。`) }
    case 'pick': {
      const b = boonOf(a.id); run.picks.push(b.id); for (const m of b.pay) if (m.at === 'run.lives') run.lives = Math.max(1, run.lives + m.add)
      run.left--; if (run.left > 0) { deal(run); return run }
      return leave(run, `拿了${b.name}。`)
    }
  }
}
function deal(run) { // 發三個還沒拿過的
  const rng = makeRng(num('deal', run.seed, run.done.length, run.picks.length)), pool = TREK.boons.filter(b => !run.picks.includes(b.id)).map(b => b.id)
  run.offers = []; while (run.offers.length < 3 && pool.length) run.offers.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
}
function leave(run, note) { run.done.push(run.at); run.offers = []; run.left = 0; run.at = null; run.view = 'map'; run.note = note; return run }

function demo(run, id) { const L = run.mode === 'terrain' && TERRAIN.levels.find(l => l.id === id); return L && L.demo && !(run.seen || []).includes(id) ? { id, name: L.name, cells: [...L.demo] } : null }
function sawDemo(run0, id) { const run = copy(run0); if (!(run.seen || []).includes(id)) run.seen = [...(run.seen || []), id]; return run }

function stepText(run, r, p) {
  const f = n => { const o = mine({ ...run, points: { ...run.points, [run.at]: { [r.id]: n } } }); return r.id === 'works' ? '最多 ' + o.cap + ' 座' : r.id === 'tower' ? '塔傷害 ×' + Math.round((o['towers.2.dps'] ?? D.towers[2].dps) / D.towers[2].dps * 1000) / 1000 : '開局 ' + (o['start.gold'] ?? D.start.gold) + ' 金' }, n = p[r.id] || 0
  return '現在' + f(n) + (n < r.max ? ' → 再加 1 點變' + f(n + 1) : '（加滿了）')
}
function battle(run) {
  if (run.view !== 'prep') no('先選一關')
  const L = levelOf(run)
  return { sides: [mine(run), theirs(run)], seed: num('fight', run.seed, L.id, run.tries) % 1e9, level: L.foe.level, title: MODES.find(m => m.id === run.mode).name + '｜' + (run.mode === 'trek' ? `第 ${L.step + 1} 站 ` : `第 ${indexOf(run) + 1} 關 `) + L.name, bg: L.bg }
}
function settle(run0, { win, lives = 0, sec = 0 } = {}) {
  if (run0.view !== 'prep') no('沒有在打')
  if (typeof win !== 'boolean') no('要說贏還是輸')
  const run = copy(run0), L = levelOf(run), took = sec > 0 ? `用了 ${Math.floor(sec / 60)} 分 ${Math.floor(sec % 60)} 秒，` : ''
  run.tries++
  if (run.mode === 'trek') {
    run.lives = win ? Math.max(1, Math.min(TREK.maxLives, Math.round(lives))) : 0
    if (!win) { run.lost = true; run.view = 'end'; run.note = `倒在第 ${L.step + 1} 站${L.name}。這一趟重來。`; return run }
    if (L.kind === 'boss') { run.done.push(L.id); run.view = 'end'; run.note = `打贏總帥，${took}還剩 ${run.lives} 條命。`; return run }
    run.view = 'reward'; run.left = L.kind === 'elite' ? 2 : 1; deal(run); return run
  }
  if (!win) { run.note = `輸了，${took}看看對手帶什麼，換個${run.mode === 'squad' ? '帶法' : '分法'}再打。`; return run }
  const first = !run.done.includes(L.id); if (first) run.done.push(L.id)
  run.at = null; run.view = first && run.done.length === levelsOf(run).length ? 'end' : 'map'; run.note = `贏了${L.name}，${took}還剩 ${lives} 條命。`
  if (first && run.mode === 'squad' && run.view === 'map') { const got = SQUAD.cards.filter(c => c.from === run.done.length + 1).map(c => nameOf(c.id)); if (got.length) run.note += `新的卡：${got.join('、')}。` }
  return run
}

__e.SPOT = SPOT
__e.MODES = MODES
__e.sidesOf = sidesOf
__e.kinds = kinds
__e.newRun = newRun
__e.screen = screen
__e.act = act
__e.demo = demo
__e.sawDemo = sawDemo
__e.battle = battle
__e.settle = settle
})(__m[41] = {});
return { rules: __m[4], core: __m[6], hash: __m[3], replay: __m[25], view: __m[23], path: __m[5], ai: __m[17], campaign: __m[41], levels: __m[39] };
})();
