# 即時對戰：三路演武 v5.0.1

三路對戰的英雄模式：你操作一名武將，和電腦的武將各守一邊。小兵每 25 秒一波，沿上、中、下三路出發。每一路要先拆外塔，內塔才打得到；任一座內塔倒了，主堡和主堡前左右兩座塔就打得到。先拆掉對方主堡的贏，滿 40 分鐘還沒分出勝負就比主堡剩下的血。用電腦的滑鼠和鍵盤玩，開 `index.html` 就能玩，不用登入。

## 怎麼玩（網頁）
- 選武將（猛將近戰大範圍、弓將遠程）和難度（簡單、普通、困難），按「開戰」。對手是你沒選的那一位。
- 背後視角：點畫面鎖定滑鼠，滑鼠轉向，W／S／A／D 走，C 鏡頭高低回正，右鍵放開滑鼠。
- 左鍵按住＝輕擊連段，最多 6 下；停 0.8 秒沒接，連段重新算。
- Q 派生：輕擊 n 下後按，出第 n 式，控制敵人（擊退、暈、挑飛等）、傷害低，打完連段不斷，冷卻 3 秒。E 重擊：只有傷害，輕擊 n 下後按，出第 n 式，打完連段重新算。打滿 6 下再按是強化版。
- F 武將專屬技（猛將突進、弓將後撤步，有冷卻）。R 無雙（氣滿 100 才能放）。
- B 回城：站著 8 秒，受傷、移動、攻擊會中斷。P 商店（主堡溫泉內或陣亡時）：買裝備（6 格）、升軍營（兩級，不佔裝備格，小兵的血和攻擊變高）、叫重步兵隊或弩兵隊（同時只能有一隊）。Tab 記分板。
- Esc 開選單並暫停：繼續、重選武將、音量、操作說明；「進階」裡有音樂、音效、震動、閃光的開關、種子、電腦對電腦觀戰、重播檔下載和載入。
- 「演武場」（`index.html?stage=1&hero=meng`，弓將用 `hero=gong`）可以一招一招看兩位武將的招式。

## Agent 怎麼用（play.cjs）
需要 Node.js 18 以上，只用內建模組，和 `core.js`、`config.js` 放在同一個資料夾。

```
node play.cjs new --seed 1 --hero meng --diff normal --out game.json
node play.cjs act game.json '[{"op":"goto","x":900,"y":780},{"op":"wait","sec":5}]'
node play.cjs state game.json
```

- 輸出都是 JSON：時間、己方武將（血、等級、金、裝備、冷卻（`attack` 輕擊、`derive` 派生、`q` 專屬技）、無雙氣、連段數、在不在溫泉）、敵方武將、雙方主堡和塔（`canHit` 表示現在打不打得到）、據點、三路兵數、武將附近 700 以內的兵。
- 存檔只記種子和操作，每次從頭重跑，同樣的操作結果完全相同。
- 操作：
  - `{"op":"wait","sec":5}`：讓時間走，期間照目前的命令行動。
  - `{"op":"goto","x":900,"y":780}`：走到這一點，到了自己停。
  - `{"op":"fight","id":12}`：追著這個敵人（兵、武將、塔、主堡）一直輕擊。
  - `{"op":"stop"}`：停下。
  - `{"op":"cast","k":"h","x":1000,"y":780}`：往這一點放招。`d` 派生（網頁的 Q）、`h` 重擊（網頁的 E）、`q` 武將專屬技（網頁的 F）、`r` 無雙（網頁的 R）。`d` 和 `h` 出第幾式看當時的 `chain`（輕擊接了幾下）。
  - `{"op":"buy","k":"sword"}`：買裝備（溫泉內或陣亡時）。`k` 寫 `camp` 是升軍營，最多兩級，目前等級看 `camp`。
  - `{"op":"summon","k":"heavy","lane":"mid"}`：叫一隊兵（溫泉內或陣亡時）。同時只能有一隊，場上還剩幾個看 `squad`；打塔和主堡打夠就會走回來。`heavy` 重步兵、`xbow` 弩兵；路是 `top`／`mid`／`bot`。
  - `{"op":"recall"}`：回城（站著 8 秒，受傷或移動會中斷）。
- 武將 `--hero` 是 `meng`（猛將）或 `gong`（弓將），對手是另一位；難度 `--diff` 是 `easy`、`normal`、`hard`。easy 的電腦不買裝備、不回城，normal 會買裝備，hard 會買裝備、回城、叫兵。
- 塔的 `lane` 是 `base` 的，是主堡前左右那兩座（血是一般塔的一半）。
- 地圖 3120x1560，我方主堡在左（195, 780），敵方在右（2925, 780）。每秒 20 格。
- 也可以 `require('./play.cjs')` 拿 `Session` 在同一個行程裡連續玩，`example-full-game.cjs` 就是這樣從頭玩到結束：`node example-full-game.cjs --seed 1 --hero meng --diff easy`。

## English summary
即時對戰：三路演武 (v5.0.1) is a single-player three-lane hero battle. You control one hero against an AI hero; waves of soldiers march down three lanes, and whoever destroys the other base first wins. In each lane the outer tower must fall before the inner one; once any inner tower is down, the base and the two towers in front of it can be hit. Open `index.html` in a desktop browser (mouse and keyboard, no login). The "practice hall" (`index.html?stage=1&hero=meng`) shows every move of each hero.

For agents: `play.cjs` (Node.js 18+, built-in modules only) plays the same deterministic core without graphics. `new` starts a game, `act` runs a JSON list of operations (`wait`, `goto`, `fight`, `stop`, `cast`, `buy`, `summon`, `recall`; `cast` keys are `d` derive, `h` heavy, `q` hero skill, `r` musou), `state` prints the current view as JSON. The save file holds only the seed and the operations, so replays are exact. `example-full-game.cjs` plays one full game with a simple strategy.

## 素材來源 / Credits
three.js is used under the MIT license (`three.LICENSE.txt`).

武將動作取自 KayKit Character Animations 1.1（Kay Lousberg）和 Mesh2Motion 人形動作庫，都是 CC0 1.0。
Hero animations are adapted from KayKit Character Animations 1.1 (Kay Lousberg) and the Mesh2Motion human animation library, both CC0 1.0.

音效剪自真實錄音，逐檔的作者、原始頁面和授權寫在 `音效授權.json`（都標 CC0）。
Sound effects are cut from real recordings; author, source page and license of every file are listed in `音效授權.json` (all marked CC0).

配樂 / Music:

Audio by Tera Mangala (Didier Poglio) — https://store.teramangala.com
10 Shamanic & Tribal Ritual Drum Hits (100% Acoustic One-Shots WAV) · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/
鼓聲已裁剪、調音、等化、重取樣、加入空間效果並重新編排。另使用 Joseph SARDIN 錄製的 BigSoundBank Bass Tom #1、#3（CC0）。

古箏（Pufermufin 錄音、sparklecatta-lang 切音）、二胡（sfzinstruments）、弦樂（VSCO 2 Community Edition，Versilian Studios）都是 CC0。
