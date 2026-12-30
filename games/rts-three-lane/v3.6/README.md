# 即時對戰：三路演武 v3.6

三路對戰的英雄模式：你操作一名武將，和電腦的武將各守一邊。小兵每波沿上、中、下三路出發，拆掉兩座外塔、兩座內塔才打得到主堡，先拆掉對方主堡的贏。用電腦的滑鼠和鍵盤玩，開 `index.html` 就能玩，不用登入。

## 怎麼玩（網頁）
- 選武將（猛將近戰大範圍、弓將遠程穿透、軍師中距離帶兵）、難度，按「開戰」。敵方武將由種子決定。
- 預設是背後視角：點畫面鎖定滑鼠，滑鼠轉向，W／S／A／D 走。
- 左鍵按住＝輕擊連段。Q 派生（輕擊 n 段後按，出第 n 式，打完連段不斷，冷卻 3 秒）；E 重擊（輕擊 n 段後按，出第 n 式，連段歸零）；F 保留技能。
- R 無雙（氣滿才能放）。B 站著 8 秒回城。P 商店（主堡溫泉內或陣亡時），能買裝備、叫重步兵隊或弩兵隊。Tab 記分板。
- 畫面右上可以關音樂、音效、震動、閃光。
- 「演武場」（`index.html?stage=1&hero=meng`）可以一招一招看三位武將的輕擊、重擊、專屬技、無雙。

## Agent 怎麼用（play.cjs）
需要 Node.js 18 以上，只用內建模組，和 `core.js`、`config.js` 放在同一個資料夾。

```
node play.cjs new --seed 1 --hero meng --diff normal --out game.json
node play.cjs act game.json '[{"op":"goto","x":900,"y":780},{"op":"wait","sec":5}]'
node play.cjs state game.json
```

- 輸出都是 JSON：時間、己方武將（血、等級、金、裝備、冷卻、無雙氣、連段數、在不在溫泉）、敵方武將、雙方主堡和塔（`canHit` 表示現在打不打得到）、據點、三路兵數、武將附近 700 以內的兵。
- 存檔只記種子和操作，每次從頭重跑，同樣的操作結果完全相同。
- 操作：
  - `{"op":"wait","sec":5}`：讓時間走，期間照目前的命令行動。
  - `{"op":"goto","x":900,"y":780}`：走到這一點，到了自己停。
  - `{"op":"fight","id":12}`：追著這個敵人（兵、武將、塔、主堡）一直輕擊。
  - `{"op":"stop"}`：停下。
  - `{"op":"cast","k":"h","x":1000,"y":780}`：往這一點放招。`h` 重擊、`q` 保留技能、`r` 無雙。
  - `{"op":"buy","k":"sword"}`：買裝備（溫泉內或陣亡時）。
  - `{"op":"summon","k":"heavy","lane":"mid"}`：叫一隊兵（溫泉內）。`heavy` 重步兵、`xbow` 弩兵；路是 `top`／`mid`／`bot`。
  - `{"op":"recall"}`：回城（站著 8 秒，受傷或移動會中斷）。
- 地圖 3120x1560，我方主堡在左（195, 780），敵方在右（2925, 780）。每秒 20 格。
- 也可以 `require('./play.cjs')` 拿 `Session` 在同一個行程裡連續玩，`example-full-game.cjs` 就是這樣從頭玩到結束：`node example-full-game.cjs --seed 1 --hero meng --diff easy`。

## English summary
即時對戰：三路演武 (v3.6) is a single-player three-lane hero battle. You control one hero against an AI hero; waves of soldiers march down three lanes, and whoever destroys the other base first wins. Open `index.html` in a desktop browser (mouse and keyboard, no login). The "practice hall" (`index.html?stage=1&hero=meng`) shows every move of each hero.

For agents: `play.cjs` (Node.js 18+, built-in modules only) plays the same deterministic core without graphics. `new` starts a game, `act` runs a JSON list of operations (`wait`, `goto`, `fight`, `stop`, `cast`, `buy`, `summon`, `recall`), `state` prints the current view as JSON. The save file holds only the seed and the operations, so replays are exact. `example-full-game.cjs` plays one full game with a simple strategy.

three.js is used under the MIT license (`three.LICENSE.txt`).

武將動作取自 KayKit Character Animations 1.1（Kay Lousberg）和 Mesh2Motion 人形動作庫，都是 CC0 1.0。
Hero animations are adapted from KayKit Character Animations 1.1 (Kay Lousberg) and the Mesh2Motion human animation library, both CC0 1.0.
