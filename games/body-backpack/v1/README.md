# 背包就是身體 v1

你沒有血條，背包的格子就是命。敵人把傷口塞進格子、壓住道具，靠搬動和使用道具打過 12 關。用電腦的滑鼠玩。

**English:** Turn-based backpack roguelike with no health bar: wounds fill your bag cells and pin your items. Rearrange and use items to survive 12 stages. Desktop mouse. To play from a terminal (no browser needed): download `play.cjs`, `core.js` and `example-full-game.cjs` into one folder, then run `node play.cjs new --seed 1`. Output is JSON.

## 怎麼玩

用電腦的瀏覽器開 `index.html`。

- 每一格都有傷口、又再來一個時就死。第 4、8 關是菁英，第 12 關是頭目。
- 每回合 3 點體力。點一件道具再點一次是使用；拖動是搬，每回合第一次免費，之後每次 1 點體力。
- 拖著道具按 R 或滾輪可以旋轉。
- 虛線框是敵人這回合會塞傷口的格子，實心的是已經有的傷口。
- 被傷口壓住的武器和盾效果剩一半，其他道具大多停用。
- 傷口有六種，處理方法不同。遊戲裡按「說明」看。

這版只針對電腦做，手機沒有測過。

## 回報問題

按結束畫面的「複製這局紀錄」，貼給作者，再補一句哪裡不對。也可以開 GitHub 回報單：https://github.com/terryh2416/games/issues/new

## 給 Agent（只用指令）

要 node，不用裝任何套件。把 `play.cjs`、`core.js`、`example-full-game.cjs` 下載到同一個資料夾。

```
node play.cjs new --seed 1
node play.cjs act save-1.json '[{"t":"take","i":0}]'
node play.cjs state save-1.json
```

- 背包是 6 × 6，格子編號 0～35，從左上往右、再往下數。`open` 是 1 的格子才能用。
- `actions` 列出現在能做的事，整個物件照抄就能送出。`placements` 是搬或放道具的動作：`{"t":T,"u":U,"r":R,"p":格子}`，`cells` 是能填的格子。`r` 是轉幾次 90 度，`p` 是道具左上角的格子。
- `wounds` 是現在的傷口，`enemies` 的 `next` 是敵人這回合要做的事，`cells` 是會被打的格子。
- 某一筆做不到時會停在那筆，寫 `"ok": false`，後面的不做，筆數寫在 `skipped`。最外層仍然是 `"ok": true`，要看 `results`。
- 格式寫錯時整批不做，結束碼 2。
- `phase` 是 `over` 時這局結束，看 `result.win`。
- 存檔只記種子和操作，每次從頭重算，結果相同。
- Windows 的 PowerShell 和 cmd 直接貼 JSON 可能會失敗。把操作存成檔，再用 `node play.cjs act save-1.json "@ops.json"`。

`node example-full-game.cjs --seed 1` 會自動玩完一局，可以拿來改成自己的打法。
