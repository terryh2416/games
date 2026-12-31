# 焰星旅法師・碎星遠征 | Ember Mage: Shattered Star Expedition

開啟 index.html。第一章從暮橋推進到日蝕壇，打倒蝕星王與護衛。第二章可直接選翠枝渡、霜弩堡、熔脊關或星墜天穹。戰鬥中 WASD 或方向鍵移動，Q 切換瞄準，手動時可右鍵鎖定。輕點上印、蓄滿破甲、下滑引爆、上滑擋箭。F 切換全螢幕，Esc 暫停。離開分頁後按繼續，僅失焦則依畫面提示接手。

兩章共八關。對付織命使要打斷綠線，霰弩手四連射前立牆，熔槍衛橫移閃過或下滑截擊，碎星女皇半血後離開兩個紫圈。戰報只在本機匯出。

Open index.html. Move with WASD or the arrow keys, tap to mark, hold and release to pierce armor, swipe down for a meteor or up for a shield. Press Q for manual aim and F for fullscreen. In chapter two interrupt healing, block volleys, sidestep lunges and avoid both impact zones.

## 命令列 | Command line

在這個資料夾使用 Node.js。每行從選定起點開新局，輸出 JSON。採用相同的 core.js，只模擬戰鬥和自動選敵，沒有畫面、音效或滑鼠瞄準。

    node play.cjs new --seed 1
    node play.cjs run w:15 tap:7 down:22
    node play.cjs run --stage 5 tap:7 wait:30
    node play.cjs script example.json
    node play.cjs run --stage 7 wait:48 d:30
    node play.cjs run --stage 8 a:36 hold:45

--stage 接 1 或 5 到 8，對應遊戲選關。預設 1。規則固定，--seed 保留相容。腳本以 stage 和 actions 指定起點與動作，或直接提供動作陣列。w a s d 依次為前左後右，wait 等待，tap 輕點，hold 蓄力，down 下滑，up 上滑。冒號後是總格數，每秒 30 格。hold 至少 10 格，第 26 格起能打出滿蓄力。每條指令只出一招，動作尚未結束時下一招可能無效。範例從霜弩堡擋箭反擊。blocked 為擋箭數，interrupts 為斷療或截槍次數，evades 為閃避突刺，dodged 為躲過落星。

Each command starts a fresh run with automatic targeting. Stage 1 starts chapter one. Stages 5–8 open chapter two. Durations are ticks at 30 Hz. The example blocks a volley and counters with a charged shot.
