
// 只收別人算好的狀態摘要，不讀也不寫規則狀態，不碰遊戲的亂數。先載 sound.js 再載這支。
(function (root, make) { var api = make(root); if (typeof module === 'object' && module.exports) module.exports = api; else root.配樂 = api; })(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  var 規則 = { 決勝血: 0.5, 開打秒: 10 };

  /* 判斷(記憶, 摘要) → 新的記憶，記憶.狀態＝準備／開打／決勝。第一次記憶給 null。同樣輸入一定同樣輸出，不改傳進來的東西。
   * 摘要：{ 秒, 對局中, 主堡: [我方比例, 敵方比例], 交戰, 陣亡 }
   *   秒＝遊戲時間（暫停就不走）；交戰＝這一格玩家的武將打到敵人或被打；陣亡＝玩家的武將正在等復活；演武場沒有主堡血可給 [1, 1] */
  function 判斷(記憶, 摘要) {
    if (!摘要.對局中) return { 狀態: '準備', 最後交戰: null, 秒: 摘要.秒 };                  // 選將、對局外：重新來過
    var m = 記憶 && 摘要.秒 >= 記憶.秒 ? 記憶 : { 狀態: '準備', 最後交戰: null };            // 時間倒退＝開新局或重播往回拉
    var 最後 = 摘要.交戰 && !摘要.陣亡 ? 摘要.秒 : m.最後交戰, 堡 = 摘要.主堡 || [1, 1], 狀態;
    if (m.狀態 === '決勝' || 堡[0] < 規則.決勝血 || 堡[1] < 規則.決勝血) 狀態 = '決勝';       // 進去就不退
    else 狀態 = 最後 !== null && 摘要.秒 - 最後 < 規則.開打秒 ? '開打' : '準備';              // 打到就立刻往上；最後一下滿 10 秒才往下
    return { 狀態: 狀態, 最後交戰: 最後, 秒: 摘要.秒 };
  }


  var 這支 = root.document && root.document.currentScript, 底址 = 這支 ? 這支.src.replace(/[^\/]*$/, '') : '', 載中 = {};
  function 載(名) {
    return 載中[名] = 載中[名] || new Promise(function (好, 壞) {
      var s = root.document.createElement('script'); s.src = 底址 + '音樂/配樂-' + 名 + '.js';
      s.onload = function () { s.remove(); var o = root.配樂檔 && root.配樂檔[名]; if (o) 好(o); else 壞(new Error('檔案裡沒有 ' + 名)); };
      s.onerror = function () { s.remove(); delete 載中[名]; 壞(new Error('讀不到 配樂-' + 名 + '.js')); };
      root.document.head.appendChild(s);
    });
  }
  function 取(名, 哪段) { return { get: function () { return 載(名).then(function (o) { var b = o[哪段]; delete o[哪段]; if (!Object.keys(o).length) { delete root.配樂檔[名]; delete 載中[名]; } return b; }); } }; }

  var 音量 = { 甲: 0.585, 乙: 0.645, 勝: 1, 敗: 1 }, 開關 = { 準備: { 底: 1 }, 開打: { 底: 1, 鼓: 1 }, 決勝: { 底: 1, 鼓: 1, 緊張: 1 } };
  function 曲(名) { return { 懶: true, 取樣率: 48000, 起: 0.24, loop: [0.24, 105.24], vol: 音量[名], states: 開關, layers: { 底: 取(名, '底'), 鼓: 取(名, '鼓'), 緊張: 取(名, '緊張') } }; }
  var 曲名 = { 甲: '破陣長驅（古箏）', 乙: '夜渡危江（二胡）' };

  // 給 Sound.create 的整包設定。遊戲的音效表從 其他 帶進來，音樂和音效在同一個播放器，總輸出才會只限幅一次
  function 選項(其他) {
    var o = Object.assign({ key: 'rts-sound' }, 其他), n = new Uint32Array(1);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(n);
    if (o.seed === undefined) o.seed = n[0] || 1;              // 播放器自己的亂數，每次開頁不同，第一首才不會永遠同一首
    o.music = { 甲: 曲('甲'), 乙: 曲('乙') };
    o.stings = { 勝: Object.assign(取('勝敗', '勝'), { vol: 音量.勝 }), 敗: Object.assign(取('勝敗', '敗'), { vol: 音量.敗 }) };
    o.cfg = Object.assign({}, o.cfg, { 重播: 3, 靜音: 0, 淡變: 1.5, 打鬥狀態: ['開打', '決勝'] });
    return o;
  }

  // 接上播放器。開局() 每局叫一次；餵(摘要) 每格叫；勝()、敗() 各叫一次
  function 接(S) {
    var 記憶 = null, 結束 = false;
    return {
      開局: function () { 記憶 = null; 結束 = false; S.state('準備'); S.music(['甲', '乙'], { 隨機: true }); },
      餵: function (摘要) { if (結束) return null; 記憶 = 判斷(記憶, 摘要); S.state(記憶.狀態); return 記憶.狀態; },
      勝: function () { if (結束) return; 結束 = true; S.sting('勝'); }, 敗: function () { if (結束) return; 結束 = true; S.sting('敗'); },
      換曲: function () { return S.next(); }
    };
  }

  // ---------- 音量面板：音樂、音效各一個開關一條音量 ----------
  function 面板(el, S, 改了) {
    el.innerHTML = [['music', '音樂'], ['sfx', '音效']].map(function (x) { return '<div class="bgm-row"><button type="button" data-bgm="' + x[0] + '">' + x[1] + '</button><input type="range" min="0" max="100" data-bgmv="' + x[0] + '" aria-label="' + x[1] + '音量"><output></output></div>'; }).join('');
    function 畫() { var s = S.settings(); ['music', 'sfx'].forEach(function (k) { var b = el.querySelector('[data-bgm=' + k + ']'), r = el.querySelector('[data-bgmv=' + k + ']'); b.setAttribute('aria-pressed', s[k + 'On']); b.textContent = (k === 'music' ? '音樂' : '音效') + (s[k + 'On'] ? '：開' : '：關'); r.value = Math.round(s[k] * 100); r.nextElementSibling.textContent = r.value; }); }
    function 設(o) { S.set(o); 畫(); if (改了) 改了(S.settings()); }
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-bgm]'); if (!b) return; var o = {}, k = b.dataset.bgm + 'On'; o[k] = !S.settings()[k]; 設(o); b.blur(); });
    el.addEventListener('input', function (e) { var k = e.target.dataset.bgmv, o = {}; if (!k) return; o[k] = e.target.value / 100; 設(o); });
    畫(); return 畫;
  }


  function 連(u, t) { return '<a href="' + u + '" target="_blank" rel="noopener">' + (t || u) + '</a>'; }
  var 聲音來源 = '<p>Audio by Tera Mangala (Didier Poglio) — ' + 連('https://store.teramangala.com') + '</p>' +
    '<p>10 Shamanic &amp; Tribal Ritual Drum Hits (100% Acoustic One-Shots WAV) · CC BY 4.0 · ' + 連('https://creativecommons.org/licenses/by/4.0/') + '</p>' +
    '<p>鼓聲已裁剪、調音、等化、重取樣、加入空間效果並重新編排。另使用 Joseph SARDIN 錄製的 BigSoundBank Bass Tom #1、#3（CC0）。</p>' +
    '<p>古箏（Pufermufin 錄音、sparklecatta-lang 切音）、二胡（sfzinstruments）、弦樂（VSCO 2 Community Edition，Versilian Studios）都是 CC0。</p>' +
    '<p>來源頁：' + 連('https://opengameart.org/content/10-shamanic-tribal-ritual-drum-hits-100-acoustic-one-shots-wav', 'Tera Mangala 鼓包') + '、' + 連('https://bigsoundbank.com/bass-tom-1-s2338.html', 'Bass Tom #1') + '、' + 連('https://bigsoundbank.com/bass-tom-3-s2340.html', 'Bass Tom #3') + '、' + 連('https://creativecommons.org/publicdomain/zero/1.0/', 'CC0 1.0') + '</p>';
  return { 判斷: 判斷, 規則: 規則, 選項: 選項, 接: 接, 面板: 面板, 聲音來源: 聲音來源, 曲名: 曲名, 音量: 音量 };
});
