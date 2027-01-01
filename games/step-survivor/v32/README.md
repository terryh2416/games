# 停步倖存者 v32

你走一步，怪才走一步。招自己會打，撿神器和裝備變強，打不過就轉生再來。共 2 章、2 隻頭目。電腦用鍵盤玩。

**English:** Turn-based survivor roguelike: enemies move only when you do, and your skills fire on their own. Collect artifacts and gear, restart stronger, beat 2 bosses. Desktop keyboard only. In Chinese. To play from a terminal (no browser needed): download `play.cjs`, `core.js` and `example-full-game.cjs` into one folder, then run `node play.cjs new --seed 1`. Output is JSON.

還在製作中，接下來會繼續改。手機還沒做。

## 怎麼玩

用電腦瀏覽器開 `index.html`。方向鍵走（按住可以一直走）、Enter 原地等、空白再按方向是翻滾。B 看裝備、G 看神器、R 轉生。

- 你走 1 格或等 1 步，怪才動 1 步。不走就不會動，可以慢慢想。
- 招會自己打，圖示上的數字是「再幾步」。走到藍色的書可以學新招，一趟最多帶 5 招。
- 打死怪會掉神器，撿到馬上變強。
- 強怪會掉暗金裝，共 30 件，會改變招的打法。頭目一定會掉。
- 紅色的格子，下一步會被打到。
- 同一排停太久會天黑，開始一直扣血；往前走到新的一排就重新算。
- 打不過就轉生：回到一章的開頭，神器、裝備、學會的招都留著，這趟的等級從 1 開始。死掉的話，這趟撿的神器只留一半。
- 共 2 章，打倒第 2 章的頭目就通關。

進度存在你的瀏覽器裡，清掉瀏覽器資料就沒了。

| 招 | 幾步打一次 | 一開始打哪裡 |
|---|---|---|
| 魔彈 | 3 | 不看方向，5 格內最近 1 隻，牆和石頭會擋住 |
| 匕首 | 6 | 正前方 1 格 |
| 劍 | 6 | 前方一排 3 格 |
| 火 | 6 | 身後留 1 格火 |
| 槍 | 6 | 前方直線 3 格 |
| 冰 | 12 | 外圈 16 格，凍 6 步 |
| 雷 | 12 | 前半場最近 2 隻，牆和石頭會擋住 |
| 弩 | 12 | 自己這排整條線 |
| 地 | 12 | 前方第 3 格為中心十字 |
| 錘 | 12 | 身邊兩圈去四角 20 格 |
| 風 | 12 | 前方 3 格寬打到底 |

| 怪 | 特色 |
|---|---|
| 泥怪 | 每步走 1 格，貼到就打 |
| 蝙蝠 | 每 2 步斜飛 1 格，斜角也咬得到 |
| 狼 | 每步跑 2 格，2 格內就咬得到 |
| 骷髏弓手 | 同一排就瞄準，1～4 步後射整條線 |
| 炸彈怪 | 靠近後 2～4 步爆炸 3×3；先打死牠只炸別的怪 |
| 雙頭泥怪 | 打死裂成 2 隻泥怪 |
| 巫醫 | 每 3 步幫附近的怪補血 |
| 跳蛙 | 每 3 步跳一次，先標落點，最遠 2 格；你躲開，牠就發呆 1 步 |
| 盾兵 | 正面擋住，幾乎打不動；繞到側面或背後打。走路時才轉向 |
| 怪巢 | 每 4 步生 2 隻怪，打掉門才開 |
| 泥王 | 拍地打兩圈；召喚泥怪 |
| 骨弩將軍 | 你和牠同排或同列時，射牠那整排整列；召喚弓手 |

## 回報問題

按選單的「複製回報」，貼給作者，再補一句哪裡不對。內容有遊戲、版本、種子、瀏覽器和這局的操作紀錄。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent（只用指令）

要 node，不用裝任何套件。把 `play.cjs`、`core.js`、`example-full-game.cjs` 下載到同一個資料夾。

```
node play.cjs new --seed 1
node play.cjs act save-1.json "@ops.json"
node play.cjs state save-1.json
```

- `ops.json` 是操作的陣列，例如 `[{"t":"m","d":0},{"t":"w"}]`。
- 每次輸出的 `state.options` 列出現在能做的每一件事，照抄其中一筆的 `act` 就能送出。走路的選項會寫這一步扣多少血（`hurt`）、殺幾隻（`kills`）、會不會死（`dead`）。
- `t`：`m` 走、`d` 翻滾、`w` 等、`key` 學招、`re` 轉生、`go` 死掉後重新開始、`next` 進下一章、`wear` 穿裝備、`off` 脫裝備。`d`：0 上、1 右、2 下、3 左。
- `phase`：`play` 走路、`learn` 學招、`dead` 死了、`clear` 打倒頭目。`won` 大於 0 就是通關了。
- 還能換帶的招：這一章還沒走之前送 `{"t":"kit","ids":["bolt","frost"]}`，只能放 `learned` 裡有的。
- 做不到的那筆會停下來，後面的不做。格式寫錯時整批不做，結束碼 2。
- 存檔只記種子和操作，每次從頭重算，結果相同。

`node example-full-game.cjs --seed 1` 會自動玩一段，可以拿來改成自己的打法。

## 素材

配樂全部是 Kevin MacLeod（incompetech.com）的作品，授權 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，都剪短並調整過音量：

- [〈Heavy Heart〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600002)，Kevin MacLeod
- [〈Ossuary 4 - Animate〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500046)，Kevin MacLeod
- [〈Oppressive Gloom〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100885)，Kevin MacLeod
- [〈Crusade - Heavy Industry〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1800022)，Kevin MacLeod
- [〈Burnt Spirit〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700053)，Kevin MacLeod
- [〈Nightmare Machine〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700048)，Kevin MacLeod
- [〈Black Vortex〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300037)，Kevin MacLeod
- [〈Discovery Hit〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300023)，Kevin MacLeod
- [〈Greta Sting〉](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100530)，Kevin MacLeod

3D 畫面用 three.js（MIT），授權全文在 `THREE-LICENSE.txt`。音效、場景模型和貼圖是 CC0 素材，或自己做的。
