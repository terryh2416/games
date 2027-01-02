# 送兵對戰 v10

蓋牆排迷宮、升塔擋兵，同時花錢送兵打對手，先把對方的命打到 0 就贏。一對一有新塔新兵，另有佈陣六關、編隊和遠征，對手是電腦；也可以開房和朋友真人連線對戰，2～8 人。電腦用滑鼠鍵盤，手機直拿用手指點。

**English:** Tower defense duel: build a wall maze, upgrade towers, and send units at your opponent. Drop their lives to 0 to win. Play against the built-in AI (one-on-one with 13 unit types, six maze levels and two campaign modes), or open a room for live online multiplayer with 2 to 8 players. Mouse and keyboard on desktop, touch on a phone held upright. To play from a terminal (no browser needed): download `play.cjs`, `engine.js` and `example-full-game.cjs` into one folder, then run `node play.cjs new --seed 1`. Output is JSON.

## 怎麼玩

用電腦的瀏覽器開 `index.html`。打電腦時左右兩人各有一塊盤面，兵從上面走到下面的城門，走到就扣命，命先歸零的輸。

- 蓋牆：把路排長。不能把路封死。
- 升塔：牆可以升成不同的塔，例如連射（剋快的兵）、重弩（剋硬的兵）、對空（打飛的兵）。
- 送兵：花錢派兵去走對手的路，大多數的兵還會加你的收入。
- 手機直拿：手指上下拖看盤面，點一下格子才蓋牆，點塔開升級面板；「全圖」鈕看整張盤面。
- 看對手：一對一四個難度都一直看得到對手的盤面，點它看大圖；佈陣要按「敵情」看幾秒。
- 鍵盤：數字鍵送兵，Q W E 等字母鍵升塔（按鈕上有標），X 賣，空白鍵暫停，F 換速度。

主選單上方切換三種玩法（一對一、佈陣、真人對戰）：
- **一對一**：6 種塔、13 種兵，一場定勝負，四種難度。
- **佈陣（礦脈）**：6 關（山谷口、礦坑、五旗谷、鷹巢、窄橋、王城）。兵要先照順序碰到旗才去城門，路經過脈點有加成：礦脈入帳多、血脈派出的兵血多、風脈派出的兵快、商脈派兵便宜。塔的座數有上限，進場前要分點數。同一邊還有「編隊」和「遠征」兩種玩法。後面的關還在調整，可能偏難或偏簡單。

### 真人對戰（連線，2～8 人）

1. 主選單切到「真人對戰」，在「你的名字」取名（1～12 個字）。
2. 按「開房」，把房號（5 碼）或「複製連結」的網址傳給朋友；朋友填名字和房號按「加入」，用連結進來的房號會先填好。
3. 至少 2 人、最多 8 人，Host（開房的人）按「開始」。
4. 每人送兵給下一個還活著的人（照名單順序，最後一個送回第 1 個）。命歸零就出局，剩最後一人贏。

要連得上連線伺服器才能玩。`play.cjs` 不支援真人對戰。

## 回報問題

打完按「複製戰報」或「下載戰報」，貼給作者，再補一句哪裡不對。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent（只用指令）

`play.cjs` 只能打電腦：一對一和佈陣第 1～6 關；不支援真人對戰，也不支援佈陣的編隊和遠征。

要 node，不用裝任何套件。把 `play.cjs`、`engine.js`、`example-full-game.cjs` 下載到同一個資料夾。

```
node play.cjs new --seed 1 --level easy
node play.cjs act save-1.json '[{"op":"build","x":3,"y":5},{"op":"upgrade","x":3,"y":5,"branch":"rapid"},{"op":"send","unit":"sheep","n":2},{"op":"wait","sec":5}]'
node play.cjs state save-1.json
```

- `--mode` 是 `duel`（一對一）或 `1`～`6`（佈陣第幾關，難度固定）。編隊和遠征只能在網頁玩。`--level` 是 `easy`、`normal`、`hard`、`hell`，只有一對一用得到。
- 佈陣可以加 `--points works:1,tower:2` 分點數，沒寫就用預設。總點數和可以分的項目看輸出的 `points`。座數上限看 `towerCap`。
- 時間只有在 `wait` 時前進，一次最多 120 秒。電腦每秒想一次。
- 盤面寬 11、高 25，左上角是 x 0、y 0，兵往 y 大的方向走。
- `board` 的符號：`#` 牆、塔是代號的第一個字母（`rapid` 連射、`heavy` 重弩、`aa` 對空、`chain` 雷鏈、`drum` 戰鼓、`frost` 緩速）、`X` 岩石、`^` 高地、`=` 不能蓋、`S` 入口、數字是旗、`G` 礦脈、`H` 血脈、`W` 風脈、`T` 商脈。
- `units` 列出每種兵的價錢、會加多少收入、現在還能送幾隻（`canSend`）、第幾秒開放（`opensAt`）。
- 對手的錢和收入數字看不到，只看得到收入是領先、持平還是落後。
- 某一筆做不到時會停在那筆，寫 `"ok": false` 和原因，後面的不做，筆數寫在 `skipped`。最外層仍然是 `"ok": true`，要看 `results`。
- 格式寫錯時整批不做，結束碼 2。
- 存檔只記種子和操作，每次從頭重算，結果相同。
- Windows 的 PowerShell 和 cmd 直接貼 JSON 可能會失敗。把操作存成檔，再用 `node play.cjs act save-1.json "@ops.json"`。

`node example-full-game.cjs --seed 1` 會自動玩完一局，可以拿來改成自己的打法。
