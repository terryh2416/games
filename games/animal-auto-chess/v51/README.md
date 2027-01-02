# 三國自走棋 v51

選三國武將，再選玩法和地圖。每回合買武將、排位置，兩位一樣的合成升星，開打後他們自己打。

![遊戲畫面](preview.jpg)

**English:** Auto battler against computer players with Three Kingdoms heroes. Pick a mode (four-player, protect the lord, puzzles, two-player alliance, expedition, boss raid) and a map with its own rules. Buy, place and merge two of a kind to level up; units fight on their own. To play from a terminal (no browser needed): download `play.cjs`, `core.js`, `ai.js`, `資料-動物.js`, `資料-三國.js`, `資料-新.js`, `資料-殘局.js` and `example-full-game.cjs` into one folder, then run `node play.cjs new --seed 1` (`node play.cjs list` shows every mode and map). Output is JSON.

## 怎麼玩

用瀏覽器開 `index.html`，選玩法和地圖，再選一位指揮官。第一次玩建議選「標準模式」（四人對戰）和「平地」，下面說的就是這一種。主畫面的「圖鑑」可以看每位武將的數值、範圍和技能演出，「怎麼玩」有圖解。

這一版只有三國。動物那一套留在舊版 v41.1。

- 每回合固定拿 5 金，買一位 2 金，換一批 1 金。沒用完的錢留著會生利息，沒買的牌也會留到下回合。
- 兩位同名、同星的自動合成高一星的，多拿 2 金。最高三星。
- 把角色放到場上。第 1 回合最多 2 位，每回合多 1 位，最多 6 位。
- 同陣營、同兵種湊到 2、4、6 位有加成。
- 指揮官有自己的招式，有的要每回合自己按，有的會自動觸發。
- 第 3、第 6 回合送寶箱，三選一，開完才能開打。
- 對打時打人和挨打都會集氣，血條下面的氣條滿了就放自己的大招。每位一場最多放一次，一隊一場最多 4 次。每位的大招寫在圖鑑和角色資料裡。
- 按「開打」後他們自己打。輸的扣 1 滴血，再加上對方場上還活著的位數。平手各扣 1 滴。
- 4 個人共用同一池角色，別人買走的你就買不到。
- 每人 12 滴血。先和同組的電腦打到有人扣完，再和另一組的贏家打冠軍賽，血不會補。

## 玩法和地圖

- 四人對戰：四個人輪流對打，留到最後的贏。
- 護主：兩邊各有一位主公在場上，主公倒下就輸。
- 殘局：對手和角色都固定，擺對位置才會贏。9 題。
- 雙人同盟：你和電腦隊友，對另外兩位電腦，可以送角色給隊友。
- 遠征：三條命，同一隊人連過六張地圖。
- 討伐董卓：四個人打同一個董卓，打掉最多血的贏。
- 地圖：平地、虎牢關、赤壁、南蠻密林、官渡、長坂坡、五丈原。每張地圖有自己的規則、角色和一位指揮官，選地圖時看得到說明。

網站上的教學影片錄的是 v40.1，畫面和現在不同，也有動物那一套，沒有集氣大招；大招、新玩法、新地圖和新畫面看遊戲裡的說明。

手機：用電腦模擬手機畫面測過，還沒用真的手機試過。

有音樂和音效，可以在遊戲裡的設定調大小或關掉。

## 回報問題

告訴作者第幾回合、看到什麼，能附截圖更好。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent（只用指令）

要 node，不用裝任何套件。把 `play.cjs`、`core.js`、`ai.js`、`資料-動物.js`、`資料-三國.js`、`資料-新.js`、`資料-殘局.js`、`example-full-game.cjs` 下載到同一個資料夾。

```
node play.cjs new --seed 1
node play.cjs act save-1.json '[{"t":"cap","i":0},{"t":"buy","i":0}]'
node play.cjs state save-1.json
```

- 選玩法和地圖：`node play.cjs new --mode 護主 --map 虎牢關`、`node play.cjs new --mode 殘局 --puzzle 2`。沒寫就是四人對戰、平地。有哪些可以選：`node play.cjs list`。
- 新玩法多的動作：`lord` 換主公的格子、`gift` 送隊友一位、`go` 遠征選路，都會列在 `actions`。地圖和玩法的狀況看 `terrain`、`lord`、`ally`、`teamHp`、`boss`、`expedition`。
- 商店每張牌的 `text` 是一般攻擊，`ult` 是集滿氣放的大招；集氣的規則在 `node play.cjs list` 的 `ultRules`。大招會自己放，沒有對應的動作。
- 你是座位 0，另外三個是電腦。你每做一個動作，還沒按開打的電腦各做一個。
- `phase` 是 `captain` 時先選指揮官：`{"t":"cap","i":第幾位}`，選完整局不換。
- 之後的動作：`{"t":"buy","i":商店第幾張}`、`{"t":"sell","id":角色}`、`{"t":"move","id":角色,"to":格子}`、`{"t":"roll"}` 換一批、`{"t":"skill",…}` 指揮官招式、`{"t":"chest",…}` 開寶箱、`{"t":"ready"}` 開打。
- 招式和寶箱要帶什麼，照 `actions` 列出來的抄。`actions` 是現在能做的全部動作（移動除外），`moves` 的 `cells` 是每位能去的格子。
- `to` 是 0～19 為場上，每排 5 格，0～4 是最前排；20～24 是備戰區。移到有人的格子會互換。
- `opponent` 的 `lastLineup` 是對手上回合開打時的陣形，`pool` 是池子裡每種還剩幾位。
- 某一筆做不到時會停在那筆，寫 `"ok": false` 和原因 `why`，後面的不做，筆數寫在 `skipped`。最外層仍然是 `"ok": true`，要看 `results`。
- 格式寫錯時整批不做，結束碼 2。
- 你出局後，剩下的電腦會自己打完。`phase` 是 `over` 時這局結束，看 `result`。
- 存檔只記種子和你的操作，每次從頭重算，結果相同。
- Windows 的 PowerShell 和 cmd 直接貼 JSON 可能會失敗。把操作存成檔，再用 `node play.cjs act save-1.json "@ops.json"`。

`node example-full-game.cjs --seed 1` 會自動玩完一局，可以拿來改成自己的打法。

## 紀錄什麼

網頁版會匿名記錄：遊戲版本、開始時間、玩了多久、玩法、地圖、指揮官、到第幾回合、輸贏、是電腦還是手機、網頁有沒有出錯和第一則錯誤訊息，另外有一個存在瀏覽器裡的隨機編號，用來分辨是不是同一個瀏覽器。用來改進遊戲。不記名字、信箱和打的字。不想被記錄，到遊戲列表頁按「不要記錄我」。

## 聲音來源

音樂和音效的作者、出處、授權列在 `CREDITS.md`，遊戲裡的聲音設定也看得到。
