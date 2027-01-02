# 停步倖存者 v44

你走一步，怪才走一步。招自己會打。跟著左上角的懷錶走，一格一格點亮目標。在大地圖上八個方向走，找寶箱、撿神器和裝備變強，打不過就時光回溯再來。共 2 章、2 隻頭目。電腦用鍵盤玩。

**English:** Turn-based survivor roguelike: enemies move only when you do, and your skills fire on their own. A pocket watch tracks your goals. Explore large maps in 8 directions, collect artifacts and gear, rewind time to restart stronger, beat 2 bosses. Desktop keyboard only. In Chinese. To play from a terminal (no browser needed): download `play.cjs`, `core.js` and `example-full-game.cjs` into one folder, then run `node play.cjs new --seed 1`. Output is JSON.

還在製作中，接下來會繼續改。手機還沒做。

## 怎麼玩

用電腦瀏覽器開 `index.html`。一開始先從 3 招裡選 1 招學。

| 按鍵 | 做什麼 |
|---|---|
| 方向鍵，或 W A S D | 往上下左右走，按住會一直走 |
| 同時按兩個方向鍵 | 斜著走 |
| Q、E、Z、C | 往左上、右上、左下、右下走 |
| Enter 或 `.` | 原地等 1 步 |
| 空白，再按方向 | 翻滾，一次跳 2 格，用完要隔幾步才能再用 |
| 按住 Shift 再按方向 | 也是翻滾 |
| B | 看包包、換裝備 |
| G | 看神器 |
| R | 時光回溯，點畫面右下角的懷錶也可以。一開始還不能用，遇到打不贏的怪或倒下一次後才會打開 |
| M | 第 2 章看整張地圖，再按一次關掉。第 1 章沒有這張圖 |
| 1～9、方向鍵＋Enter | 在跳出來的視窗裡選 |
| Esc | 關掉視窗 |

- 你走 1 步或等 1 步，怪才動 1 步。不走就不會動，可以慢慢想。
- 招會自己打，圖示上的數字是「再幾步」。走到藍色石碑可以學新招，一趟最多帶 3 招。
- 打死怪、開寶箱、打掉怪巢會拿到神器，撿到馬上變強。神器有普通、稀有、傳說三級。
- 強怪會掉暗金裝，共 30 件，會改變招的打法。頭目一定會掉。同一件撿到多次會升星。
- 紅色的格子，下一步會被打到。
- 祭壇可以把血回滿一次。
- 打不過就時光回溯：回到一章的開頭，神器、裝備、學會的招都留著，這趟的等級從 1 開始。死掉的話，這趟撿的神器只留一半。
- 共 2 章，打倒第 2 章的頭目就通關。第 2 章有枯樹林、狼洞、弩堡地下三個場景，走進洞口或樓梯就會換場景。先去狼洞毀掉號角，頭目就叫不來弓手。

## 目標懷錶

畫面左上角的懷錶記著你要做的事。

- 錶面有 12 格，每 4 格是一章。做完一件就亮一格，時光回溯或死掉之後還是亮著。第 3 章的 4 格還沒開放。
- 懷錶旁邊寫著下一件事、要去哪裡、大約幾步。懷錶的藍色箭頭指著該走的方向。
- 打不贏頭目時，它會叫你先去變強。
- 滑鼠移到懷錶上，或點一下，可以看 12 格的清單。點開的視窗按 Esc 關掉。
- 第一次打倒第 2 章的頭目，會先看到暫時的結局，按「接著玩」可以繼續。第 3 章製作中。

進度存在你的瀏覽器裡，清掉瀏覽器資料就沒了。上一個公開版（從這一版往前一版）的進度會接過來；更早的不會，要從頭開始。

| 招 | 幾步打一次 | 一開始打哪裡 |
|---|---|---|
| 魔彈 | 3 | 不看方向，5 步內最近 1 隻，石頭和樹會擋住 |
| 匕首 | 6 | 前方扇形 1.5 步（90 度） |
| 劍 | 6 | 前方半圈 1.5 步 |
| 火 | 6 | 身後 1 步處，半徑 0.5 步留在地上 |
| 槍 | 6 | 前方 4 步，寬 0.6 步 |
| 冰 | 12 | 身邊 2.5 步內，凍 8 步 |
| 雷 | 12 | 前半邊 6 步內最近 2 隻，石頭和樹會擋住 |
| 弩 | 12 | 往兩側射 2 支箭，長 6 步 |
| 地 | 12 | 前方 3 步處，半徑 1.2 步 |
| 錘 | 12 | 身邊 2 步內 |
| 風 | 12 | 前方扇形 4 步（90 度） |

| 怪 | 特色 |
|---|---|
| 泥怪 | 每步靠近 1 步，貼到就打 |
| 蝙蝠 | 每 2 步飛 2 步，貼到就咬 |
| 狼 | 每步跑 2 步，2 步內就咬得到 |
| 骷髏弓手 | 7 步內看得到就瞄準，1～4 步後射一條直線 |
| 炸彈怪 | 靠近後 2～4 步爆炸（半徑 1.5 步）；先打死牠只炸別的怪 |
| 雙頭泥怪 | 打死裂成 2 隻泥怪 |
| 巫醫 | 每 3 步幫附近的怪補血 |
| 跳蛙 | 每 3 步跳一次，先標落點，最遠 2 步；你躲開，牠就發呆 1 步 |
| 盾兵 | 正面擋住，幾乎打不動；繞到側面或背後打。走路時才轉向 |
| 怪巢 | 每 4 步生 2 隻怪，打掉會掉神器 |
| 泥王 | 拍地打身邊 2.5 步；召喚泥怪 |
| 骨弩將軍 | 朝你射一條直線；召喚弓手 |

## 回報問題

按選單的「複製回報」，貼給作者，再補一句哪裡不對。內容有遊戲、版本、種子、瀏覽器和這局的操作紀錄。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

網頁版會匿名記錄：遊戲版本、開始時間、玩了多久、到第幾章、第幾趟、帶哪些招、輸贏、是電腦還是手機、網頁有沒有出錯和第一則錯誤訊息，另外有一個存在瀏覽器裡的隨機編號，用來分辨是不是同一個瀏覽器。用來改進遊戲。不記名字、信箱和打的字。不想被記錄，到遊戲列表頁按「不要記錄我」。

## 給 Agent（只用指令）

要 node，不用裝任何套件。把 `play.cjs`、`core.js`、`example-full-game.cjs` 下載到同一個資料夾。

```
node play.cjs new --seed 1
node play.cjs act save-1.json "@ops.json"
node play.cjs state save-1.json
```

- `ops.json` 是操作的陣列，例如 `[{"t":"m","d":0},{"t":"w"}]`。
- 每次輸出的 `state.options` 列出現在能做的每一件事，照抄其中一筆的 `act` 就能送出。走路的選項會寫這一步扣多少血（`hurt`）、殺幾隻（`kills`）、會不會死（`dead`）。
- `t`：`m` 走、`d` 翻滾、`w` 等、`key` 學招、`re` 時光回溯、`go` 死掉後重新開始、`next` 進下一章、`wear` 穿裝備、`off` 脫裝備。`d`：0 上、1 右、2 下、3 左、4 右上、5 右下、6 左下、7 左上。
- 座標是整張地圖的座標，`x` 往右變大，`y` 往下變大。
- `board.rows` 是身邊 25×25 格的地形，符號的意思在 `board.legend`；左上角那格是 `board.x0`、`board.y0`。
- `goal` 是建議現在去哪、往哪個方向，和網頁懷錶寫的不一定相同；懷錶 12 格的亮暗不在輸出裡。`places` 列出看過的門、書、寶箱、祭壇、怪巢；`enemies` 是看得到的怪；`danger` 是快被打到的格子。
- `phase`：`play` 走路、`learn` 學招、`dead` 死了、`clear` 打倒頭目。`won` 大於 0 就是通關了。
- 還能換帶的招：這一章還沒走之前送 `{"t":"kit","ids":["bolt","frost"]}`，只能放 `learned` 裡有的。
- 做不到的那筆會停下來，後面的不做。格式寫錯時整批不做，結束碼 2。
- 存檔只記種子和操作，每次從頭重算，結果相同。

`node example-full-game.cjs --seed 1` 會自動玩一段，可以拿來改成自己的打法。

## 素材

配樂全部是 Kevin MacLeod（incompetech.com）的作品，授權 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，都剪短並調整過音量。〈Crusade - Heavy Industry〉、〈Burnt Spirit〉、〈Nightmare Machine〉已放進檔案，這一版還不會播到：

- [〈Heavy Heart〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600002)，Kevin MacLeod
- [〈Ossuary 4 - Animate〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500046)，Kevin MacLeod
- [〈Oppressive Gloom〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100885)，Kevin MacLeod
- [〈Crusade - Heavy Industry〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1800022)，Kevin MacLeod
- [〈Burnt Spirit〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700053)，Kevin MacLeod
- [〈Nightmare Machine〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700048)，Kevin MacLeod
- [〈Black Vortex〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300037)，Kevin MacLeod
- [〈Discovery Hit〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300023)，Kevin MacLeod
- [〈Greta Sting〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100530)，Kevin MacLeod

3D 畫面用 three.js（MIT），授權全文在 `THREE-LICENSE.txt`。

其他外部素材都是 CC0（公眾領域）：

- 主角：自己做的模型，身體底子來自 MakeHuman，動作來自 Quaternius 的 Universal Animation Library。
- 枯木、石頭、地面、牆、木頭、寶箱、雕像：Poly Haven 的模型和貼圖，作者是 Rob Tuytel、Rico Cilliers、Jenelle van Heerden、Amal Kumar、Benny Weimer、Kless Gyzen、Dimitrios Savva、Dario Barresi。
- 樹葉、草叢貼圖和石頭模型：Poly Haven 的素材（樹葉和草叢是把模型拍成貼圖，石頭是減面後放進遊戲），作者是 Rob Tuytel、Rico Cilliers、Jenelle van Heerden、Greg Zaal。
- 骷髏的骨頭：Gord Goodwin（OpenGameArt）。
- 音效：OpenGameArt、BigSoundBank 等處的 CC0 錄音，剪短、疊合過。

招、裝備、神器的部分圖示是用 AI 畫的原創圖。其他怪和場景是自己做的。
