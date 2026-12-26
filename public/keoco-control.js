// === BANG DIEU KHIEN KEO CO DAI CHIEN ===
(() => {
  const $ = (id) => document.getElementById(id);
  const safeHost = location.hostname === 'localhost' ? `127.0.0.1${location.port ? `:${location.port}` : ''}` : location.host;
  const gameUrl = `${location.protocol}//${safeHost}/keoco.html`;
  $('game-url-text').textContent = gameUrl;

  let ws = null;
  let tug = null;
  let serverOffset = 0;
  let toastTimer = null;

  const TUG_TEXT = ['team1Name', 'team2Name', 'team1Icon', 'team2Icon', 'team1Keywords', 'team2Keywords', 'team1Gift', 'team2Gift'];
  const TUG_NUM = ['winPoints', 'roundSeconds', 'celebrateSec', 'finalRushSeconds', 'finalRushMultiplier', 'pointsPerCoin',
    'commentPoints', 'commentCooldownSec', 'followPoints', 'likesPerTrigger', 'likePoints'];
  const GLOBAL_CHECKS = ['allowComment', 'allowGift', 'allowLike', 'allowFollow', 'voiceEnabled', 'bgmEnabled'];

  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const send = (obj) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); };

  // --- Nut bam ---
  $('btn-copy-url').onclick = () => navigator.clipboard.writeText(gameUrl).then(() => toast('📋 Đã copy link màn hình Kéo co!')).catch(() => toast(gameUrl));
  $('btn-mode-tug').onclick = () => send({ type: 'set_game_mode', mode: 'tug' });
  $('btn-mode-fruit').onclick = () => send({ type: 'set_game_mode', mode: 'fruit' });
  $('btn-connect').onclick = () => send({ type: 'connect_tiktok', username: $('input-username').value.trim(), apiKey: $('input-apikey').value.trim() });
  $('btn-disconnect').onclick = () => send({ type: 'disconnect_tiktok' });
  $('btn-new-round').onclick = () => send({ type: 'tug_reset_round' });
  $('btn-reset-all').onclick = () => { if (confirm('Xóa toàn bộ thành viên các đội và tỷ số?')) send({ type: 'tug_reset_all' }); };
  document.querySelectorAll('[data-win]').forEach((b) => { b.onclick = () => send({ type: 'tug_force_win', team: Number(b.dataset.win) }); });
  document.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => send({ type: 'tug_add', team: Number(b.dataset.addTeam), points: Number(b.dataset.add) }); });
  document.querySelectorAll('[data-sim]').forEach((b) => { b.onclick = () => send({ type: 'tug_sim', mode: b.dataset.sim }); });

  GLOBAL_CHECKS.forEach((k) => {
    $(`set-${k}`).addEventListener('change', (e) => send({ type: 'update_settings', settings: { [k]: e.target.checked } }));
  });
  $('set-bgmTrack').addEventListener('change', (e) => send({ type: 'update_settings', settings: { bgmTrack: e.target.value } }));

  $('btn-save').onclick = () => {
    const s = {};
    TUG_TEXT.forEach((k) => { s[k] = $(`tug-${k}`).value; });
    TUG_NUM.forEach((k) => { s[k] = Number($(`tug-${k}`).value); });
    s.autoAssignToLosing = $('tug-autoAssignToLosing').checked;
    send({ type: 'tug_update_settings', settings: s });
    toast('💾 Đã lưu luật chơi Kéo co!');
  };

  // --- Hien thi ---
  function fillSettings(st) {
    if (!st) return;
    if (st.username && !$('input-username').value) $('input-username').value = st.username;
    if (st.apiKey && !$('input-apikey').value) $('input-apikey').value = st.apiKey;
    const t = st.tug || {};
    [...TUG_TEXT, ...TUG_NUM].forEach((k) => {
      const el = $(`tug-${k}`);
      if (el && document.activeElement !== el && t[k] !== undefined) el.value = t[k];
    });
    $('tug-autoAssignToLosing').checked = t.autoAssignToLosing !== false;
    GLOBAL_CHECKS.forEach((k) => { $(`set-${k}`).checked = st[k] !== false; });
    if (st.bgmTrack) $('set-bgmTrack').value = st.bgmTrack;
    renderMode(st.gameMode);
  }

  function renderMode(mode) {
    const banner = $('mode-banner');
    if (mode === 'tug') {
      banner.className = 'mode-banner tug';
      $('mode-text').textContent = '✅ ĐANG CHẠY CHẾ ĐỘ KÉO CO — mọi comment / quà / tim từ TikTok sẽ được tính cho 2 đội.';
    } else {
      banner.className = 'mode-banner fruit';
      $('mode-text').textContent = '⚠️ Server đang ở chế độ TRÁI CÂY. Bấm “Bật chế độ KÉO CO” để quà/comment được tính cho game Kéo co.';
    }
  }

  function renderStatus(st) {
    if (!st) return;
    const b = $('status-banner');
    b.className = 'status-banner';
    if (st.connected) { b.classList.add('online'); b.textContent = `🟢 ĐANG LIVE: @${st.username} | Room ${st.roomId} | 👁️ ${st.viewerCount || 0} người xem`; }
    else if (st.connecting) b.textContent = `🟡 Đang kết nối tới @${st.username}...`;
    else if (st.error) { b.classList.add('error'); b.textContent = `🔴 ${st.error}`; }
    else b.textContent = `⚪ Chưa kết nối TikTok Live (API Key: ${st.apiKeySet ? 'Đã có ✅' : 'Chưa nhập'})`;
  }

  function renderTug(s) {
    if (!s) return;
    tug = s;
    if (s.now) serverOffset = s.now - Date.now();
    const [n1, n2] = s.teamNames;
    const [i1, i2] = s.teamIcons;
    $('st-round').textContent = s.round;
    $('st-score').textContent = `${s.wins[0]} - ${s.wins[1]}`;
    $('st-members').textContent = `${s.members[0]} / ${s.members[1]}`;
    $('st-t1').textContent = `${i1} ${n1}: ${s.totals[0]}`;
    $('st-t2').textContent = `${n2} ${i2}: ${s.totals[1]}`;
    const pct = 50 + (s.pos / Math.max(1, s.winPoints)) * 50;
    $('bar1').style.width = `${pct}%`;
    $('bar2').style.width = `${100 - pct}%`;
    let phase = s.phase === 'WIN' ? `🏆 ${s.teamNames[s.winner]} thắng — đang ăn mừng` : `Lệch ${Math.abs(s.pos)} / ${s.winPoints}`;
    if (s.finalRush) phase += ` · ⚡ x${s.multiplier}`;
    if (s.pending && (s.pending[0] || s.pending[1])) phase += ` · chờ cộng ${s.pending[0]}/${s.pending[1]}`;
    $('st-phase').textContent = phase;
    const renderTop = (arr) => (arr && arr.length ? arr.map((m) => `<li>${esc(m.nickname)} — <b>${m.points}</b></li>`).join('') : '<li class="hint">Chưa có</li>');
    $('top1').innerHTML = renderTop(s.top[0]);
    $('top2').innerHTML = renderTop(s.top[1]);
  }

  setInterval(() => {
    if (!tug) return;
    let txt = '∞';
    if (tug.phase === 'WIN') txt = '🏁';
    else if (tug.endsAt) {
      const left = Math.max(0, Math.ceil((tug.endsAt - (Date.now() + serverOffset)) / 1000));
      txt = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    }
    $('st-timer').textContent = txt;
  }, 250);

  function appendLog(entry, prepend = true) {
    const box = $('log-box');
    const div = document.createElement('div');
    div.className = `log-entry ${entry.level || 'info'}`;
    div.textContent = `[${entry.time}] ${entry.text}`;
    if (prepend) box.prepend(div); else box.appendChild(div);
    while (box.children.length > 120) box.removeChild(box.lastChild);
  }

  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${location.host}?role=tug_control`);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        switch (msg.type) {
          case 'init':
            fillSettings(msg.settings);
            renderMode(msg.gameMode || msg.settings?.gameMode);
            renderStatus(msg.status);
            renderTug(msg.tugState);
            $('log-box').innerHTML = '';
            (msg.logs || []).forEach((l) => appendLog(l, false));
            break;
          case 'settings': fillSettings(msg.settings); break;
          case 'game_mode': renderMode(msg.mode); break;
          case 'status': renderStatus(msg.status); break;
          case 'tug_state': renderTug(msg.state); break;
          case 'log': appendLog(msg.entry); break;
          default: break;
        }
      } catch (err) { console.error(err); }
    };
    ws.onclose = () => {
      const b = $('status-banner');
      b.className = 'status-banner error';
      b.textContent = '🔴 Mất kết nối Server! Kiểm tra cửa sổ CHAY_KEO_CO.bat / CHAY_GAME.bat.';
      setTimeout(connect, 2000);
    };
  }
  connect();
})();
