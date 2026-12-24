# 即時對戰：大地圖 v3

你是一名武將，帶親衛隊推塔、搶精鐵、研究科技，拆掉敵方主堡就贏。對手是電腦。用電腦的滑鼠和鍵盤玩。

**English:** Single-player three-lane battle: lead one hero, take towers and iron mines, destroy the enemy base. Opponent is a built-in AI. Desktop mouse and keyboard. To play from a terminal (no browser needed): download `play.cjs`, `core.js`, `config.js`, `example-full-game.cjs` and `sim.js` (only needed for computer-vs-computer games and replays) into one folder, then run `node play.cjs new --seed 1 --hero meng --diff normal`. You command the left side; the built-in AI plays the right. Every command prints JSON with only what your side can see. Send orders with `node play.cjs act <save> '<json>'`. The commands are listed under "給 Agent" below.

## 怎麼玩

用電腦的瀏覽器開 `index.html`。選武將、難度、操作方式，按「開戰」。拆掉敵方主堡就贏，自己的主堡被拆就輸。滿 40 分鐘沒分出來，主堡血多的贏。

| 要做什麼 | 乙（預設） | 甲 |
|---|---|---|
| 走路 | W A S D | 右鍵點地面，S 停下 |
| 普攻 | 按住左鍵，朝滑鼠方向 | 右鍵點敵人，追過去打 |
| 放招 Q／W／E／R | 1／2／3／4 | Q／W／E／R |
| 學技能 | 點技能格 | 1～4，或點技能格 |

共用按鍵：B 回城（站著 8 秒）、P 開科技和叫兵、Tab 記分板。

重點：
- 每路先拆外塔，才打得到內塔。任何一路的內塔倒了，就能打主堡。
- 地圖有迷霧。看得到的範圍：武將 480、小兵和親衛 300、塔 420、主堡 600、佔下的據點和精鐵點 350。電腦也受同樣限制。
- 精鐵只從野外的 6 個精鐵點來。先打掉守軍，再站進圈裡佔下來。普通點每秒 1，中央的點每秒 2。
- 科技有武將、部隊、親衛三條線，每條 3 級，各級要 300、550、1000 精鐵。在哪裡都能研究。
- 人在主堡旁的金圈裡，花 150 金可以叫一隊 6 名兵，派去一路，或派給自己。
- 升級會拿到技能點。R 要 6／11／16 級才能學第 1／2／3 級。

親衛隊：
- 開局有 10 名親衛跟著你。上限 22 名，親衛研究提高後最多 28 名。
- 武將活著時，每 15 秒在己方主堡旁免費補 1 名（親衛研究第 1 級起每次 2 名，親衛研究第 3 級起每次 3 名）。免費補只補到原本的 10 名親衛。
- 復活時一次把原本的親衛補滿。
- 叫兵「派給自己」的兵編進親衛隊（算在上限裡），死了不免費補。

據點：
- 三路中段各有 1 個，共 3 個。佔領圈半徑 130，圈裡只有一方的人時才會推進，中立據點 4 秒佔下。
- 每佔一個，每秒多 2 金（本來每秒 2 金）。
- 那一路你方每波多 2 名步兵。

難度只改電腦怎麼下，兵和武將的數值三種都一樣：

| 電腦的行為 | 簡單 `easy` | 普通 `normal` | 困難 `hard` |
|---|---|---|---|
| 血量低於這個比例就撤退 | 15% | 30% | 35% |
| 多久重新挑一次目標 | 0.75 秒 | 0.4 秒 | 0.25 秒 |
| 冷卻好的技能，每次判斷時考慮施放的機率 | 30% | 70% | 100% |
| 看到敵將在這個距離內會追上去打（正在打精鐵點時範圍更小） | 500 | 800 | 900 |
| 打完（或放棄）一個精鐵點後，隔多久找下一個 | 120 秒 | 40 秒 | 15 秒 |
| 人在主堡時會花金叫兵 | 不會 | 會 | 會 |
| 撤退時用回城；存到 600 金會回城叫兵 | 不會 | 不會 | 會 |

武將：

| 代號 | 名字 | 特色 |
|---|---|---|
| `meng` | 猛將 | 近戰大範圍，血厚 |
| `gong` | 弓將 | 遠程穿透，血薄 |
| `jun` | 軍師 | 中距離，會補血、帶兵 |

## 回報問題

按右側面板或結束畫面的「複製回報」，貼給作者，再補一句哪裡不對。內容有遊戲、版本、種子、時間點、瀏覽器。能的話一起附上重播檔（「對局設定」裡的「下載重播檔」）。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent

### 會開瀏覽器
開 `index.html?hero=meng&diff=normal`，會跳過選將直接開局。`hero` 用上表代號，`diff` 是 `easy`、`normal`、`hard`。加 `?spectate` 看電腦對電腦。

### 只用指令
要 node。把 `play.cjs`、`core.js`、`config.js`、`example-full-game.cjs`、`sim.js` 下載到同一個資料夾，不用裝任何套件。`sim.js` 只有電腦對電腦和重播要用。

```
node play.cjs new --seed 1 --hero meng --diff normal
node play.cjs act save-meng-normal-1.json '[{"op":"learn","k":"q"},{"op":"goto","x":900,"y":900},{"op":"wait","sec":5}]'
node play.cjs state save-meng-normal-1.json
```

- 你是左方（`me`），對手是電腦（`enemy`），守軍是 `neutral`。
- 時間只在 `wait` 時往前走，其他操作最多花一格（1／20 秒）。慢慢想沒關係。
- `goto` 和 `attack` 會一直有效，直到做完或換新的。攻擊範圍內有敵人會自動普攻。
- 輸出是 JSON，只有己方看得到的東西。看不到的塔、據點、精鐵點寫 `"visible": false`，數值是最後看到的。
- 某個操作做不到時，該筆是 `"ok": false` 加原因，其他照做。格式寫錯時整批不算，結束碼 2。
- 單筆做不到時，最外層仍然是 `"ok": true`。每一筆成不成功要看 `results`。
- 存檔只記種子和操作，每次從頭重算，結果相同。後期一次要等幾秒。
- Windows 的 PowerShell 和 cmd 直接貼 JSON 會失敗（引號會被改掉），請把操作存成檔再用 `"@檔名"`。其他終端機引號不好打時也可以這樣做。PowerShell 寫法：

  ```powershell
  '[{"op":"wait","sec":5}]' | Out-File -Encoding utf8 ops.json
  node play.cjs act <存檔> "@ops.json"
  ```

| 操作 | 說明 |
|---|---|
| `{"op":"wait","sec":5}` | 過 5 秒，一次最多 120 |
| `{"op":"goto","x":900,"y":900}` | 走到這裡 |
| `{"op":"attack","id":12}` | 追打這個目標。id 看 `enemyUnits`、`enemyHero`、`towers`、`bases`，塔和主堡要 `"attackable": true` |
| `{"op":"stop"}` | 停下 |
| `{"op":"cast","k":"q","x":900,"y":900}` | 朝這裡放招，k 是 q、w、e、r。不寫 x、y 就朝最近的敵人 |
| `{"op":"learn","k":"q"}` | 用技能點學招 |
| `{"op":"research","k":"hero"}` | 研究，k 是 hero、troop、guard |
| `{"op":"summon","k":"heavy","lane":"mid"}` | 叫兵，k 是 heavy、xbow，lane 是 top、mid、bot、self。人要在主堡 300 內 |
| `{"op":"recall"}` | 回城，要接著 `wait` 8 秒以上，受傷或移動會中斷 |

地圖 3600x1800，x 往右、y 往下。我方主堡在 (225, 900)，敵方主堡在 (3375, 900)。

### state 欄位

`new` 和 `state` 的 `state`、`act` 回傳的 `state` 都是這些欄位。距離和座標是地圖單位，時間是秒。

| 欄位 | 意思 |
|---|---|
| `game`、`version`、`seed`、`diff` | 遊戲代號、版本、種子、難度 |
| `time`、`tick` | 開局到現在的時間（分:秒）和格數 |
| `over`、`result` | 是否結束；`win`、`lose`、`draw`，沒結束是 null |
| `nextWaveSec` | 下一波小兵幾秒後出 |
| `me` | 你的武將：位置、血量、是否陣亡和復活秒數、等級、技能點、普攻傷害 `attack` 和距離 `range`、金、精鐵和每秒精鐵、是否在主堡 `atBase`、回城剩幾秒、親衛數 `guards` 和上限 `guardCap`、目前命令 `order` |
| `me.skills` | q、w、e、r 各招的名字、類型、等級、冷卻秒數、能不能學、`reach`（大約打得到多遠，加自己或隊伍的招是 0） |
| `me.tech` | 三條研究線的等級和下一級要多少精鐵（0＝滿級） |
| `lanes` | top、mid、bot 各一筆，只算己方小兵：`units` 是那一路的數量，`front` 是最前面（x 最大）那一個的位置，沒有兵是 null |
| `score` | 你方擊殺數、擊敗敵將數、陣亡次數 |
| `enemyHero` | 看得到時是敵將的資料，看不到是 null |
| `enemyUnitsSeen`、`enemyUnits` | 看得到的敵兵和守軍總數；清單只給最近的 20 個 |
| `bases`、`towers` | 位置一直都有；`attackable` 現在能不能打、`visible` 現在看不看得到（看不到時血量是最後看到的）。塔另有 `lane` 和 `tier`（outer 外塔、inner 內塔） |
| `points`、`mines` | 據點、精鐵點：`owner`、佔領進度 `progress`（-100～100，正的是你方）、`visible`。精鐵點另有 `rich`（中央）和剩幾名守軍 `guardsLeft` |

### 範例：打完一整局
```
node example-full-game.cjs --seed 1 --hero meng --diff easy --out example-save.json
```
這支會自己打到分出勝負，不保證贏。想寫自己的打法，改裡面的 `decide`。

### 電腦對電腦
`node sim.js --seed 3 --ai-vs-ai --out rep.json` 跑一局並存重播檔，網頁的「載入重播」可以看。

## 授權
three.js 是 MIT 授權，全文在 `three.LICENSE.txt`。
