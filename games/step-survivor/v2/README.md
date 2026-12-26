# 停步倖存者 v2

你走一步，怪才走一步。武器照步數自動開火，算好走位活過 5 關，打倒鐘魔就贏。用電腦的鍵盤玩。

**English:** Turn-based survivor roguelike: enemies move only when you do, weapons fire on a step count. Clear 5 stages and beat the Bell Demon. Desktop keyboard. To play from a terminal (no browser needed): download `play.cjs`, `core.js` and `example-full-game.cjs` into one folder, then run `node play.cjs new --seed 1`. Output is JSON.

## 怎麼玩

用電腦的瀏覽器開 `index.html`。方向鍵走、空白鍵原地等、選卡按 1～3 或用滑鼠點。按住方向鍵會連走，有危險自動停。

- 你走 1 格或等 1 步，全場的怪才動 1 步。不走就不會動，可以慢慢想。
- 武器照步數自己開火，圖示上的數字是「再幾步」。
- 紅色整框是下一步會被打的格子，橘色四個角是 2 步後會被打的格子。
- 同一步有 2 把以上一起開火叫「齊射」，每一把的傷害都會增加。
- 共 5 關。殺怪撿經驗，升級時三選一；過關後選下一關的路。

武器最多 4 把：
- 滿了以後不會再出現新武器，也不能換或丟。
- 兩把都 3 級可以合體成一把，這時會空出一格。

| 合體武器 | 材料 |
|---|---|
| 旋刃 | 匕首＋短劍 |
| 貫城砲 | 長槍＋大砲 |
| 冰崩 | 戰鎚＋冰環 |
| 火藥路 | 火腳印＋地雷 |
| 雷弩陣 | 側弩＋雷杖 |
| 瘟疫砲 | 毒瓶＋投石器 |
| 收割輪 | 鐮刀＋戰鎚 |

怪：

| 名字 | 特色 |
|---|---|
| 泥怪 | 每步走 1 格，貼到就打 |
| 蝙蝠 | 每 2 步斜飛 1 格，斜角也咬得到 |
| 狼 | 每步跑 2 格，2 格內就咬得到 |
| 骷髏弓手 | 同一排就瞄準，下一步射整條線 |
| 炸彈怪 | 靠近後 2 步爆炸 3×3；先打死牠只炸別的怪 |
| 雙頭泥怪 | 打死裂成 2 隻泥怪 |
| 石像兵 | 每 2 步走 1 格，很硬，會擋路 |
| 野豬 | 同一排就蓄力，下一步衝過整條線 |
| 火法師 | 在你腳下畫圈，2 步後燒 3×3 |
| 巫醫 | 每 3 步幫附近的怪補血 |
| 跳蛙 | 每 3 步跳一次，先標落點，最遠 2 格；你躲開，牠就發呆 1 步 |
| 盾兵 | 正面擋住，最多只受 1；繞到側面或背後打。走路時才轉向 |
| 偷寶鼠 | 不打人，偷吃寶石就往外逃；殺掉吐出兩倍，逃掉就沒了 |
| 泥王 | 拍地打兩圈；召喚泥怪 |
| 骨弩將軍 | 十字射整排整列；召喚弓手 |
| 獠牙巨豬 | 衝撞 3 格寬的整條路 |
| 焚火巫后 | 同時燒你腳下和你前方兩塊 3×3 |
| 午夜鐘魔 | 敲鐘震一半的格子（棋盤狀）；放震波；召喚狼 |

## 回報問題

按選單或結束畫面的「複製回報」，貼給作者，再補一句哪裡不對。內容有遊戲、版本、種子、瀏覽器和這局的操作紀錄。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent（只用指令）

要 node，不用裝任何套件。把 `play.cjs`、`core.js`、`example-full-game.cjs` 下載到同一個資料夾。

```
node play.cjs new --seed 1
node play.cjs act save-1.json '[{"op":"pick","n":1},{"op":"move","d":"up"},{"op":"wait"}]'
node play.cjs state save-1.json
```

- 棋盤寬 11、高 13，左上角是 x 0、y 0，`up` 是 y 變小。
- `phase` 是 `level`（選卡）或 `route`（選路）時用 `pick`；是 `play` 時用 `move` 或 `wait`；是 `over` 時這局結束，看 `result.win`。
- `options` 列出現在能做的事。走路的選項會寫這一步會扣多少血（`hurt`）、殺幾隻（`kills`）、會不會死（`dead`）。
- 某一筆做不到時會停在那筆，寫 `"ok": false` 和原因，後面的不做，筆數寫在 `skipped`。最外層仍然是 `"ok": true`，要看 `results`。
- 格式寫錯時整批不做，結束碼 2。
- 存檔只記種子和操作，每次從頭重算，結果相同。
- Windows 的 PowerShell 和 cmd 直接貼 JSON 可能會失敗。把操作存成檔，再用 `node play.cjs act save-1.json "@ops.json"`。

`node example-full-game.cjs --seed 1` 會自動玩完一局，可以拿來改成自己的打法。
