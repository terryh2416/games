# 即時對戰：大地圖 v5.12

你是一名武將，帶三隊親衛搶九個據點，用後備兵和精鐵加派、叫援將，打倒象王讓牠去撞敵塔，拆掉敵方主堡就贏。對手是電腦。用電腦的滑鼠和鍵盤玩。

**English:** Single-player three-lane battle: lead one hero and three guard squads, capture nine strongholds, spend reserves and iron, destroy the enemy base. Opponent is a built-in AI. Desktop mouse and keyboard. To play from a terminal (no browser needed): download `play.cjs`, `core.js`, `config.js`, `example-full-game.cjs` and `sim.js` (only needed for computer-vs-computer games and replays) into one folder, then run `node play.cjs new --seed 1 --hero meng --diff normal`. You command the left side; the built-in AI plays the right. Every command prints JSON with only what your side can see. Send orders with `node play.cjs act <save> '<json>'`. The commands are listed under "給 Agent" below.

## 怎麼玩

用電腦的瀏覽器開 `index.html`。選武將、帶哪一隊親衛、難度、操作方式，按「開戰」。拆掉敵方主堡就贏，自己的主堡被拆就輸。30 分鐘還沒分勝負，雙方主堡開始持續掉血，據點比對方少的掉得更快；40 分鐘強制結束，主堡血多的贏。

| 要做什麼 | 乙（預設，武將背後視角） | 甲（固定視角） |
|---|---|---|
| 滑鼠 | 點一下地圖鎖住游標，左右轉視角；右鍵或 Esc 放開 | 游標一直都在 |
| 走路 | W A S D，照畫面的前後左右 | 右鍵點地面，S 停下 |
| 普攻 | 按住左鍵，朝正前方 | 右鍵點敵人，追過去打 |
| 放招 Q／W／E／R | 1／2／3／4 | Q／W／E／R，朝滑鼠 |
| 學技能 | Shift＋1～4，或點技能格 | 1～4、Shift＋1～4，或點技能格 |

共用按鍵：F 親衛放招、Z 換隊、G 留守、5 喝水、T 援將、B 回城、P 科技、Tab 記分板。補親衛、加派、喝水在右側面板。

兩種資源：
- 後備兵：開局 40 名，每分鐘 +6，最多 60。補親衛 1 名扣 1，加派一次扣 8（重步兵 4 名、弩兵 4 名），援將扣 8。掉一座塔 +8；是 0 的時間累計滿 60 秒，給 8 名。
- 精鐵：主堡每分鐘 40，鐵礦另外加。拿來研究科技（各級 300、350、500）、喝水（60，回 40% 血）、叫援將（200）。

據點共 9 個。打掉守軍，站在半徑 130 的圈裡 4 秒就佔下。敵人也能搶走，搶走效果馬上停。

開局時兩座鐵礦的守軍比較弱（血是表上那種守軍的四成、攻擊一半），帶一隊親衛就打得下。被佔下之後長出來的守軍是一般強度。

| 代號 | 據點 | 數量 | 每個的守軍 | 效果 |
|---|---|---|---|---|
| `mine` | 鐵礦 | 2 | 9 | 精鐵每分鐘 +120，可以疊加 |
| `barr` | 兵營 | 2 | 9 | 後備兵每分鐘 +2，可以疊加；圈內能補親衛、慢慢回血、當回城點 |
| `siege` | 投石場 | 1 | 9 | 每 20 秒三路各出 1 台投石車，射程比塔遠 |
| `stable` | 馬場 | 1 | 9 | 全軍移速 +35% |
| `pass` | 關隘 | 2 | 6 | 那一路每波多 2 名步兵，並照亮附近 |
| `fort` | 中央要塞 | 1 | 9 | 全軍攻擊 +15%，守軍最硬 |

投石場和馬場中立時多一名守將，武將打他只算 30%，要帶親衛。佔下 5 分鐘後到期、變回中立，空 60 秒後守軍和守將回來。誰搶下都重新算滿 5 分鐘。

象王：8 分鐘起出現在中央要塞上方或下方的坑。帶親衛打倒牠，武將站進圈 4 秒拿號角，按 H 選一路，牠就去撞那一路的敵塔。用指令玩時不能選路，拿到號角 90 秒後自動走中路。

親衛最多 3 隊，每隊 8 名，在主堡或己方兵營補。留守會留 4 名守住目前據點，他們之後不再跟著你。

| 代號 | 兵種 | 招式 | 冷卻 |
|---|---|---|---|
| `shield` | 盾衛 | 舉盾：附近的武將和兵中的塔箭改由盾衛承受，8 秒 | 24 秒 |
| `spear` | 槍衛 | 衝陣：往前衝，撞開敵人 | 14 秒 |
| `xbow` | 弩衛 | 齊射：射指定的一塊地面 | 12 秒 |
| `sapper` | 工兵 | 拆牆：6 秒內去拆附近的塔或建築，傷害 2 倍 | 20 秒 |

援將一次一名，120 秒能叫一次：守將守塔 60 秒、先鋒帶兵線推 30 秒、斥候看敵情 45 秒。

重點：
- 每路先拆外塔，才打得到內塔。任何一路的內塔倒了，就能打主堡和主堡前的兩座塔。
- 300 內沒有己方兵線、加派兵或工兵時，你打塔只有 30% 傷害。
- 野外不會自己回血。回主堡、站己方兵營，或喝水。
- 地圖有迷霧。看得到的範圍：武將 480、小兵和親衛 300、塔 420、主堡 600、佔下的據點 350（關隘 600）。電腦也受同樣限制。
- 升級會拿到技能點。R 要 6／11／16 級才能學第 1／2／3 級。
- 回城要站著 8 秒，成功後冷卻 90 秒。

難度只改電腦怎麼下，兵和武將的數值三種都一樣。

武將：

| 代號 | 名字 | 特色 |
|---|---|---|
| `meng` | 猛將 | 近戰大範圍，血厚 |
| `gong` | 弓將 | 遠程穿透，血薄 |
| `jun` | 軍師 | 中距離，會補血、帶兵 |

## 回報問題

按「複製回報」（對局中在右側面板最下面的「對局設定」裡，打完在結束畫面），貼給作者，再補一句哪裡不對。內容有遊戲、版本、種子、時間點、瀏覽器。能的話一起附上重播檔（「對局設定」裡的「下載重播檔」）。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent

### 會開瀏覽器
開 `index.html?hero=meng&diff=normal`，會跳過選將直接開局。`hero` 用上表代號，`diff` 是 `easy`、`normal`、`hard`。加 `?spectate` 看電腦對電腦。

### 只用指令
要 node。把 `play.cjs`、`core.js`、`config.js`、`example-full-game.cjs`、`sim.js` 下載到同一個資料夾，不用裝任何套件。`sim.js` 只有電腦對電腦和重播要用。

```
node play.cjs new --seed 1 --hero meng --diff normal --squad shield
node play.cjs act save-meng-normal-1.json '[{"op":"learn","k":"q"},{"op":"goto","x":900,"y":1800},{"op":"wait","sec":5}]'
node play.cjs state save-meng-normal-1.json
```

- 你是左方（`me`），對手是電腦（`enemy`），守軍是 `neutral`。
- 時間只在 `wait` 時往前走，其他操作最多花一格（1／20 秒）。慢慢想沒關係。
- `goto` 和 `attack` 會一直有效，直到做完或換新的。攻擊範圍內有敵人會自動普攻。
- 輸出是 JSON，只有己方看得到的東西。看不到的塔、據點寫 `"visible": false`，數值是最後看到的。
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
| `{"op":"goto","x":900,"y":1800}` | 走到這裡 |
| `{"op":"attack","id":12}` | 追打這個目標。id 看 `enemyUnits`、`enemyHero`、`towers`、`bases`，塔和主堡要 `"attackable": true` |
| `{"op":"stop"}` | 停下 |
| `{"op":"cast","k":"q","x":900,"y":1800}` | 朝這裡放招，k 是 q、w、e、r。不寫 x、y 就朝最近的敵人 |
| `{"op":"learn","k":"q"}` | 用技能點學招 |
| `{"op":"research","k":"hero"}` | 研究，k 是 hero、troop、guard |
| `{"op":"muster","k":"shield","squad":1}` | 補第 1～3 隊親衛，k 是 shield、spear、xbow、sapper。要在主堡或己方兵營（`canMuster`）。換兵種時舊的那隊解散 |
| `{"op":"squad","n":1}` | 選第幾隊，`squadSkill` 和 `garrison` 用選到的這隊 |
| `{"op":"squadSkill","x":900,"y":1800}` | 這隊放招。不寫 x、y 就朝最近的敵人 |
| `{"op":"garrison"}` | 站在己方據點圈內，留 4 名守點 |
| `{"op":"reinforce","lane":"mid"}` | 加派，lane 是 top、mid、bot。在哪裡都能用，陣亡也行 |
| `{"op":"ally","kind":"van","lane":"mid"}` | 叫援將，kind 是 guard 守將、van 先鋒、scout 斥候 |
| `{"op":"potion"}` | 喝水：花精鐵補血 |
| `{"op":"recall","to":"base"}` | 回城，to 是 base 或 barracks（最近的己方兵營），要接著 `wait` 8 秒以上，受傷或移動會中斷 |

地圖 5400x4400，x 往右、y 往下。我方主堡在 (340, 2200)，敵方主堡在 (5060, 2200)。

### state 欄位

`new` 和 `state` 的 `state`、`act` 回傳的 `state` 都是這些欄位。距離和座標是地圖單位，時間是秒。

| 欄位 | 意思 |
|---|---|
| `game`、`version`、`seed`、`diff` | 遊戲代號、版本、種子、難度 |
| `time`、`tick` | 開局到現在的時間（分:秒）和格數 |
| `over`、`result` | 是否結束；`win`、`lose`、`draw`，沒結束是 null |
| `nextWaveSec` | 下一波小兵幾秒後出 |
| `me` | 你的武將：位置、血量、是否陣亡和復活秒數、等級、技能點、普攻傷害 `attack` 和距離 `range`、後備兵 `reserve` 和每分鐘 `reservePerMin`、精鐵 `iron` 和每分鐘 `ironPerMin`、是否在主堡 `atBase`、能不能補親衛 `canMuster`、附近有沒有兵（打塔用）`hasTroops`、回城剩幾秒和冷卻、目前命令 `order` |
| `me.squads` | 各隊親衛：第幾隊 `n`、兵種、人數、是否選到、招式名和冷卻 |
| `me.ally`、`me.allyCooldownSec` | 場上（或快到）的援將，冷卻秒數 |
| `me.skills` | q、w、e、r 各招的名字、類型、等級、冷卻秒數、能不能學、`reach`（大約打得到多遠，加自己或隊伍的招是 0） |
| `me.tech` | 三條研究線的等級和下一級要多少精鐵（0＝滿級） |
| `lanes` | top、mid、bot 各一筆，只算己方小兵：`units` 是那一路的數量，`front` 是最前面（x 最大）那一個的位置，沒有兵是 null |
| `score` | 你方擊殺數、擊敗敵將數、陣亡次數 |
| `enemyHero` | 看得到時是敵將的資料，看不到是 null |
| `enemyUnitsSeen`、`enemyUnits` | 看得到的敵兵和守軍總數；清單只給最近的 20 個 |
| `bases`、`towers` | 位置一直都有；`attackable` 現在能不能打、`visible` 現在看不看得到（看不到時血量是最後看到的）。塔另有 `lane` 和 `tier`（outer 外塔、inner 內塔、base 主堡前的塔，後者的 `lane` 也是 base） |
| `points` | 據點：種類 `kind`、管哪一路 `lane`（只有關隘有）、`owner`、佔領進度 `progress`（-100～100，正的是你方）、`visible`、剩幾名守軍 `guardsLeft` |

### 範例：打完一整局
```
node example-full-game.cjs --seed 1 --hero meng --diff easy --out example-save.json
```
這支會自己打到分出勝負，不保證贏。想寫自己的打法，改裡面的 `decide`。

### 電腦對電腦
`node sim.js --seed 3 --ai-vs-ai --out rep.json` 跑一局並存重播檔，網頁的「載入重播」可以看。

## 授權
three.js 是 MIT 授權，全文在 `three.LICENSE.txt`。

選將畫面主視覺、天空圖和招式特效圖是用 AI 生成的。

配樂和音效是用現成的素材剪接、混合、調整大小做的。下面的作品照姓名標示授權（CC BY）使用，其他素材是 CC0：

- 弓隊齊射／copyc4t（CC-BY 3.0） https://opengameart.org/content/archers-shooting
- 岩石崩裂聲／Blender Foundation（CC-BY 3.0） https://opengameart.org/content/rockbreaking
- 落石聲／spookymodem（CC-BY 3.0） https://opengameart.org/content/falling-rock
- 馬匹奔馳循環／AntumDeluge（CC-BY 3.0） https://opengameart.org/content/horse-gallop-loop
- 鑼聲／dklon（CC-BY 3.0） https://opengameart.org/content/gonk-gong
- 男聲受傷與倒地／Michel Baradari（CC-BY 3.0） https://opengameart.org/content/11-male-human-paindeath-sounds
- All The Tea In China／Shane Ivers（CC BY 4.0） https://www.silvermansound.com/free-music/all-the-tea-in-china
- Imperial China Cinematic／Shane Ivers（CC BY 4.0） https://www.silvermansound.com/free-music/imperial-china-cinematic
- 太鼓循環／jobro（CC-BY 3.0） https://opengameart.org/content/taiko-drums-seamless-loop
- Shenyang／Kevin MacLeod（CC BY 4.0） https://incompetech.com/music/royalty-free/music.html
- 皮鼓單擊十聲／TeraMangala（CC-BY 4.0） https://opengameart.org/content/10-shamanic-tribal-ritual-drum-hits-100-acoustic-one-shots-wav
