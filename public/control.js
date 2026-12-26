// === BANG DIEU KHIEN STREAMER - GAME 3D QUAN DAY THUN TRAI CAY ===

const safeHost = location.hostname === 'localhost'
  ? `127.0.0.1${location.port ? `:${location.port}` : ''}`
  : location.host;
const gameUrl = `${location.protocol}//${safeHost}/index.html`;
document.getElementById('game-url-text').textContent = gameUrl;

const statusBanner = document.getElementById('status-banner');
const inputUsername = document.getElementById('input-username');
const inputApiKey = document.getElementById('input-apikey');
const chkShowKey = document.getElementById('chk-show-key');
const giftRulesContainer = document.getElementById('gift-rules-container');
const donorList = document.getElementById('donor-list');
const logBox = document.getElementById('log-box');
const toastEl = document.getElementById('toast');

let ws = null;
let toastTimer = null;
let currentGiftRules = [];

const FRUIT_ICONS = {
  watermelon: '🍉',
  coconut: '🥥',
  pumpkin: '🎃',
  pineapple: '🍍',
  melon: '🍈',
  orange: '🍊',
  apple: '🍎',
  mango: '🥭',
  peach: '🍑',
  lemon: '🍋'
};

const PHASE_LABELS = {
  HIDE: 'NÚP TƯỜNG',
  WALK_TO_BANDS: 'RA BÀN THUN',
  PICK_BAND: 'LẤY DÂY THUN',
  WALK_TO_MELON: 'LÊN BÀN TRÁI',
  WRAP_BAND: 'ĐANG QUẤN',
  RETREAT_TO_WALL: 'CHẠY VỀ NÚP',
  PEEK_AT_MELON: 'RUN SỢ NHÌN',
  SWITCH_SWAT: 'HẤT TRÁI CŨ',
  SWITCH_CHEER: 'YEAH! YEAH!',
  SWITCH_PLACE_NEW: 'ĐẶT TRÁI MỚI',
  PANIC_RUN: 'CHẠY TRỐN!',
  EXPLODED: 'NỔ TUNG 💥',
  CURTAIN: 'KHÉP MÀN 2S'
};

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sendWS(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}

chkShowKey.addEventListener('change', () => {
  inputApiKey.type = chkShowKey.checked ? 'text' : 'password';
});

document.getElementById('btn-copy-url').addEventListener('click', () => {
  navigator.clipboard.writeText(gameUrl)
    .then(() => showToast('📋 Đã copy link nhúng OBS / LIVE Studio!'))
    .catch(() => showToast('Copy link: ' + gameUrl));
});

['bgmVolume', 'sfxVolume', 'voiceVolume'].forEach((key) => {
  const input = document.getElementById(`set-${key}`);
  const lblId = key === 'bgmVolume' ? 'bgm-vol-label' : key === 'sfxVolume' ? 'sfx-vol-label' : 'voice-vol-label';
  input.addEventListener('input', (e) => {
    document.getElementById(lblId).textContent = `${Math.round(Number(e.target.value) * 100)}%`;
  });
});

// Live preview switch BGM track
document.getElementById('set-bgmTrack').addEventListener('change', (e) => {
  sendWS({ type: 'update_settings', settings: { bgmTrack: e.target.value } });
  showToast('🎵 Đã đổi nhạc nền!');
});

// Live preview voice style
document.getElementById('set-voiceStyle').addEventListener('change', (e) => {
  sendWS({ type: 'update_settings', settings: { voiceStyle: e.target.value } });
  showToast('🗣️ Đã đổi giọng đọc!');
});
document.getElementById('btn-preview-voice').addEventListener('click', () => {
  sendWS({ type: 'update_settings', settings: { voiceStyle: document.getElementById('set-voiceStyle').value } });
  setTimeout(() => sendWS({ type: 'simulate_event', mode: 'test_voice' }), 120);
});

document.getElementById('btn-connect').addEventListener('click', () => {
  sendWS({ type: 'connect_tiktok', username: inputUsername.value.trim(), apiKey: inputApiKey.value.trim() });
});
document.getElementById('btn-disconnect').addEventListener('click', () => sendWS({ type: 'disconnect_tiktok' }));

document.getElementById('btn-sim-cmt').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'comment' }));
document.getElementById('btn-sim-spam-cmt').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'spam_comments' }));
document.getElementById('btn-sim-like10').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'like_tap', count: 10 }));
document.getElementById('btn-sim-rose').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'rose' }));
document.getElementById('btn-sim-20').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'plus_20' }));
document.getElementById('btn-sim-vip').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'vip_gift' }));
document.getElementById('btn-sim-rush').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'rush_gifts' }));
document.getElementById('btn-sim-minus5').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'minus_5' }));
document.getElementById('btn-sim-minus20').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'minus_20' }));
document.getElementById('btn-sim-voice').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'test_voice' }));
document.getElementById('btn-sim-filter').addEventListener('click', () => sendWS({ type: 'simulate_event', mode: 'test_name_filter' }));

document.getElementById('btn-sim-next-fruit').addEventListener('click', () => {
  sendWS({ type: 'simulate_event', mode: 'next_fruit_gift' });
});

document.querySelectorAll('.fruit-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const fruit = btn.getAttribute('data-fruit');
    sendWS({ type: 'simulate_event', mode: `switch_${fruit}` });
  });
});

document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => sendWS({ type: 'add_bands', delta: Number(btn.getAttribute('data-add')) || 0 }));
});

document.getElementById('btn-force-burst').addEventListener('click', () => sendWS({ type: 'trigger_burst' }));
document.getElementById('btn-force-reset').addEventListener('click', () => sendWS({ type: 'reset_round' }));
document.getElementById('btn-clear-donors').addEventListener('click', () => sendWS({ type: 'clear_donors' }));

function buildValueControl(rule, idx) {
  if (rule.action === 'next_fruit') {
    return `<span style="font-size:11px; color:#fbbf24; font-weight:700; display:block; text-align:center;">Kế tiếp</span>`;
  }
  if (rule.action === 'switch_fruit') {
    const cur = rule.fruit || 'coconut';
    return `<select data-idx="${idx}" data-field="fruit">
      <option value="watermelon" ${cur === 'watermelon' ? 'selected' : ''}>🍉 Dưa Hấu</option>
      <option value="coconut" ${cur === 'coconut' ? 'selected' : ''}>🥥 Dừa</option>
      <option value="pumpkin" ${cur === 'pumpkin' ? 'selected' : ''}>🎃 Bí Ngô</option>
      <option value="pineapple" ${cur === 'pineapple' ? 'selected' : ''}>🍍 Dứa</option>
      <option value="melon" ${cur === 'melon' ? 'selected' : ''}>🍈 Dưa Lưới</option>
      <option value="orange" ${cur === 'orange' ? 'selected' : ''}>🍊 Cam</option>
      <option value="apple" ${cur === 'apple' ? 'selected' : ''}>🍎 Táo Đỏ</option>
      <option value="mango" ${cur === 'mango' ? 'selected' : ''}>🥭 Xoài</option>
      <option value="peach" ${cur === 'peach' ? 'selected' : ''}>🍑 Đào</option>
      <option value="lemon" ${cur === 'lemon' ? 'selected' : ''}>🍋 Chanh</option>
    </select>`;
  }
  return `<input type="number" data-idx="${idx}" data-field="bands" value="${Number(rule.bands) || 0}" placeholder="+/-" />`;
}

// Auto-sync checkbox toggles immediately (e.g. autoWrapEnabled, allowLike)
['allowComment', 'allowGift', 'allowFollow', 'allowLike', 'autoWrapEnabled', 'bgmEnabled', 'sfxEnabled', 'voiceEnabled'].forEach((k) => {
  const el = document.getElementById(`set-${k}`);
  if (el) el.addEventListener('change', () => {
    sendWS({ type: 'update_settings', settings: { [k]: el.checked } });
  });
});

// Live sync likesPerTrigger & likeBands immediately
['likesPerTrigger', 'likeBands'].forEach((k) => {
  const el = document.getElementById(`set-${k}`);
  if (el) {
    const sync = () => {
      const val = Math.max(1, Number(el.value) || (k === 'likesPerTrigger' ? 50 : 5));
      sendWS({ type: 'update_settings', settings: { [k]: val } });
    };
    el.addEventListener('change', sync);
  }
});

function renderLikeProgress(lp) {
  const el = document.getElementById('like-progress-badge');
  if (!el || !lp) return;
  el.textContent = `🫰 ${lp.likeAccumulator || 0} / ${lp.likesPerTrigger || 50} → +${lp.likeBands || 5} thun`;
}

function collectFruitBurstTargets() {
  const out = {};
  document.querySelectorAll('.fruit-burst-input').forEach((inp) => {
    const f = inp.getAttribute('data-fruit');
    if (f) out[f] = Math.max(10, Math.min(20000, Math.round(Number(inp.value) || 1000)));
  });
  return out;
}

let burstSaveTimer = null;
document.querySelectorAll('.fruit-burst-input').forEach((inp) => {
  const onChange = () => {
    clearTimeout(burstSaveTimer);
    burstSaveTimer = setTimeout(() => {
      sendWS({ type: 'update_settings', settings: { fruitBurstTargets: collectFruitBurstTargets() } });
      showToast('✅ Đã lưu mốc nổ riêng từng trái!');
    }, 240);
  };
  inp.addEventListener('change', onChange);
  inp.addEventListener('input', onChange);
});

// Sync commentBands immediately so button updates right away!
document.getElementById('set-commentBands').addEventListener('change', (e) => {
  const v = Math.max(0, Number(e.target.value) || 0);
  sendWS({ type: 'update_settings', settings: { commentBands: v } });
  updateQuickTestButtonLabels(currentGiftRules, v);
});

let giftSaveTimer = null;
function scheduleSaveGiftRules() {
  clearTimeout(giftSaveTimer);
  giftSaveTimer = setTimeout(() => {
    const rules = collectGiftRules();
    currentGiftRules = rules;
    updateQuickTestButtonLabels(rules, Number(document.getElementById('set-commentBands').value) || 1);
    sendWS({ type: 'update_settings', settings: { giftRules: rules } });
    showToast('✅ Đã cập nhật bảng quà & giọng đọc!');
  }, 220);
}

function updateQuickTestButtonLabels(rules, commentBands = 1) {
  const find = (id) => (rules || []).find((r) => r.id === id);
  const cmtBtn = document.getElementById('btn-sim-cmt');
  if (cmtBtn) cmtBtn.textContent = `💬 Comment (+${commentBands})`;

  const fmtBtn = (btnId, rule, fallback) => {
    const btn = document.getElementById(btnId);
    if (!btn || !rule) return;
    const clean = (rule.label || fallback).replace(/\s*\([+-]?\d+[^)]*\)\s*/g, '').trim() || fallback;
    if (rule.action === 'switch_fruit') {
      btn.textContent = `${rule.icon || '🎁'} ${clean} (${FRUIT_ICONS[rule.fruit] || '🥥'})`;
    } else {
      const b = Number(rule.bands) || 0;
      btn.textContent = `${rule.icon || '🎁'} ${clean} (${b >= 0 ? '+' : ''}${b})`;
    }
  };
  fmtBtn('btn-sim-rose', find('rose'), 'Hoa hồng');
  fmtBtn('btn-sim-minus5', find('save5'), 'Cứu trái');
  fmtBtn('btn-sim-20', find('heart'), 'Nhấp tay');
  fmtBtn('btn-sim-minus20', find('save20'), 'Cứu trái');
  fmtBtn('btn-sim-vip', find('vip'), 'Quà VIP');
}

function renderGiftRules(rules) {
  // Never blow away an input the streamer is currently editing!
  if (giftRulesContainer.contains(document.activeElement)) return;
  currentGiftRules = (rules || []).map((r) => ({ action: 'add_bands', fruit: '', ...r }));
  giftRulesContainer.innerHTML = '';
  currentGiftRules.forEach((rule, idx) => {
    const row = document.createElement('div');
    row.className = 'rule-row';
    row.innerHTML = `
      <input type="text" data-idx="${idx}" data-field="icon" value="${escapeHtml(rule.icon || '🎁')}" style="text-align:center;" />
      <input type="text" data-idx="${idx}" data-field="label" value="${escapeHtml(rule.label || '')}" />
      <input type="number" data-idx="${idx}" data-field="minCoins" value="${Number(rule.minCoins) || 0}" />
      <input type="number" data-idx="${idx}" data-field="maxCoins" value="${Number(rule.maxCoins) || 0}" />
      <select data-idx="${idx}" data-field="action">
        <option value="add_bands" ${rule.action !== 'switch_fruit' && rule.action !== 'next_fruit' ? 'selected' : ''}>+/- Dây thun</option>
        <option value="switch_fruit" ${rule.action === 'switch_fruit' ? 'selected' : ''}>Đổi trái cây</option>
        <option value="next_fruit" ${rule.action === 'next_fruit' ? 'selected' : ''}>Đổi trái tiếp theo</option>
      </select>
      <div data-val-wrap="${idx}">${buildValueControl(rule, idx)}</div>
    `;
    const actionSel = row.querySelector('select[data-field="action"]');
    actionSel.addEventListener('change', (e) => {
      currentGiftRules[idx].action = e.target.value;
      const wrap = row.querySelector(`[data-val-wrap="${idx}"]`);
      wrap.innerHTML = buildValueControl(currentGiftRules[idx], idx);
      wrap.querySelectorAll('input, select').forEach((child) => {
        child.addEventListener('change', scheduleSaveGiftRules);
        child.addEventListener('input', scheduleSaveGiftRules);
      });
      scheduleSaveGiftRules();
    });
    row.querySelectorAll('input, select').forEach((el) => {
      if (el !== actionSel) {
        el.addEventListener('change', scheduleSaveGiftRules);
        if (el.tagName === 'INPUT') el.addEventListener('input', scheduleSaveGiftRules);
      }
    });
    giftRulesContainer.appendChild(row);
  });
  updateQuickTestButtonLabels(currentGiftRules, Number(document.getElementById('set-commentBands').value) || 1);
}

function collectGiftRules() {
  const result = currentGiftRules.map((r) => ({ ...r }));
  giftRulesContainer.querySelectorAll('input, select').forEach((inp) => {
    const idx = Number(inp.getAttribute('data-idx'));
    const field = inp.getAttribute('data-field');
    if (!result[idx] || !field) return;
    if (field === 'minCoins' || field === 'maxCoins' || field === 'bands') {
      result[idx][field] = Number(inp.value) || 0;
    } else {
      result[idx][field] = inp.value.trim();
    }
  });
  return result;
}

document.getElementById('btn-save-settings').addEventListener('click', () => {
  const newSettings = {
    allowComment: document.getElementById('set-allowComment').checked,
    allowGift: document.getElementById('set-allowGift').checked,
    allowFollow: document.getElementById('set-allowFollow').checked,
    allowLike: document.getElementById('set-allowLike').checked,
    likesPerTrigger: Math.max(1, Number(document.getElementById('set-likesPerTrigger').value) || 50),
    likeBands: Math.max(1, Number(document.getElementById('set-likeBands').value) || 5),
    autoWrapEnabled: document.getElementById('set-autoWrapEnabled').checked,
    fruitBurstTargets: collectFruitBurstTargets(),
    commentBands: Math.max(0, Number(document.getElementById('set-commentBands').value) || 1),
    followBands: Math.max(0, Number(document.getElementById('set-followBands').value) || 2),
    charSpeed: Math.max(0.5, Math.min(3.0, Number(document.getElementById('set-charSpeed').value) || 1.0)),
    autoWrapIntervalSec: Math.max(0.3, Math.min(5, Number(document.getElementById('set-autoWrapIntervalSec').value) || 1.0)),
    curtainResetSec: Math.max(1, Math.min(8, Number(document.getElementById('set-curtainResetSec').value) || 2)),
    bgmTrack: document.getElementById('set-bgmTrack').value,
    bgmEnabled: document.getElementById('set-bgmEnabled').checked,
    bgmVolume: Number(document.getElementById('set-bgmVolume').value),
    sfxEnabled: document.getElementById('set-sfxEnabled').checked,
    sfxVolume: Number(document.getElementById('set-sfxVolume').value),
    voiceEnabled: document.getElementById('set-voiceEnabled').checked,
    voiceVolume: Number(document.getElementById('set-voiceVolume').value),
    voiceStyle: document.getElementById('set-voiceStyle').value,
    giftRules: collectGiftRules()
  };
  sendWS({ type: 'update_settings', settings: newSettings });
  const btn = document.getElementById('btn-save-settings');
  const old = btn.textContent;
  btn.textContent = '✅ Đã lưu & áp dụng!';
  showToast('💾 Đã lưu cấu hình thành công!');
  setTimeout(() => { btn.textContent = old; }, 1400);
});

function fillSettings(s) {
  if (!s) return;
  if (s.username !== undefined && !inputUsername.value) inputUsername.value = s.username;
  if (s.apiKey !== undefined && !inputApiKey.value) inputApiKey.value = s.apiKey;

  document.getElementById('set-allowComment').checked = Boolean(s.allowComment);
  document.getElementById('set-allowGift').checked = Boolean(s.allowGift);
  document.getElementById('set-allowFollow').checked = Boolean(s.allowFollow);
  document.getElementById('set-allowLike').checked = s.allowLike !== false;
  document.getElementById('set-likesPerTrigger').value = s.likesPerTrigger ?? 50;
  document.getElementById('set-likeBands').value = s.likeBands ?? 5;
  document.getElementById('set-autoWrapEnabled').checked = s.autoWrapEnabled !== false;
  const fbt = s.fruitBurstTargets || {};
  const defaults = {
    watermelon: 1000, coconut: 1200, pumpkin: 900, pineapple: 800, melon: 700,
    orange: 550, apple: 600, mango: 650, peach: 500, lemon: 450
  };
  Object.keys(defaults).forEach((fk) => {
    const inp = document.getElementById(`burst-${fk}`);
    if (inp && document.activeElement !== inp) {
      inp.value = fbt[fk] ?? s.targetBurstBands ?? defaults[fk];
    }
  });
  document.getElementById('set-commentBands').value = s.commentBands ?? 1;
  document.getElementById('set-followBands').value = s.followBands ?? 2;
  document.getElementById('set-charSpeed').value = s.charSpeed ?? 1.0;
  document.getElementById('set-autoWrapIntervalSec').value = s.autoWrapIntervalSec ?? 1.0;
  document.getElementById('set-curtainResetSec').value = s.curtainResetSec ?? 2;
  document.getElementById('set-bgmTrack').value = s.bgmTrack || 'funny';

  document.getElementById('set-bgmEnabled').checked = s.bgmEnabled !== false;
  document.getElementById('set-bgmVolume').value = s.bgmVolume ?? 0.42;
  document.getElementById('bgm-vol-label').textContent = `${Math.round((s.bgmVolume ?? 0.42) * 100)}%`;

  document.getElementById('set-sfxEnabled').checked = s.sfxEnabled !== false;
  document.getElementById('set-sfxVolume').value = s.sfxVolume ?? 0.72;
  document.getElementById('sfx-vol-label').textContent = `${Math.round((s.sfxVolume ?? 0.72) * 100)}%`;

  document.getElementById('set-voiceEnabled').checked = s.voiceEnabled !== false;
  document.getElementById('set-voiceVolume').value = s.voiceVolume ?? 0.95;
  document.getElementById('voice-vol-label').textContent = `${Math.round((s.voiceVolume ?? 0.95) * 100)}%`;
  document.getElementById('set-voiceStyle').value = s.voiceStyle === 'male' ? 'sweet' : (s.voiceStyle || 'google');

  renderGiftRules(s.giftRules || []);
}

function renderStatus(st) {
  if (!st) return;
  statusBanner.className = 'status-banner';
  if (st.connected) {
    statusBanner.classList.add('online');
    statusBanner.textContent = `🟢 ĐANG KẾT NỐI LIVE: @${st.username} | Room: ${st.roomId} | 👁️ ${st.viewerCount || 0} người xem`;
  } else if (st.connecting) {
    statusBanner.textContent = `🟡 Đang kết nối tới @${st.username}...`;
  } else if (st.error) {
    statusBanner.classList.add('error');
    statusBanner.textContent = `🔴 ${st.error}`;
  } else {
    statusBanner.textContent = `⚪ Chưa kết nối TikTok Live (EulerStream API Key: ${st.apiKeySet ? 'Đã sẵn sàng ✅' : 'Chưa nhập'})`;
  }
}

function renderGameState(gs) {
  if (!gs) return;
  const target = Math.max(1, Number(gs.targetBurstBands) || 1000);
  const count = Math.max(0, Math.round(Number(gs.bandCount) || 0));
  const pct = Math.min(100, Math.round((count / target) * 100));
  const fIcon = FRUIT_ICONS[gs.fruitType] || '🍉';

  document.getElementById('stat-fruit').textContent = fIcon;
  document.getElementById('stat-round').textContent = `#${gs.roundNumber || 1}`;
  document.getElementById('stat-exploded').textContent = String(gs.explodedCount || 0);
  document.getElementById('stat-phase').textContent = PHASE_LABELS[gs.phase] || gs.phase || 'NÚP TƯỜNG';
  document.getElementById('meter-bands').textContent = `${count} / ${target} sợi dây thun`;
  document.getElementById('meter-pct').textContent = `${pct}%`;
  document.getElementById('meter-fill').style.width = `${pct}%`;
  document.getElementById('meter-winner').textContent = gs.lastBurstWinner
    ? `💥 Người chốt hạ gần nhất: ${gs.lastBurstWinner}`
    : 'Chưa có trái nào nổ trong phiên này.';

  document.querySelectorAll('.fruit-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-fruit') === gs.fruitType);
  });
}

function renderDonors(donors) {
  donorList.innerHTML = '';
  if (!donors || donors.length === 0) {
    donorList.innerHTML = '<div class="hint">Chưa có dữ liệu tặng quà.</div>';
    return;
  }
  donors.forEach((d, idx) => {
    const row = document.createElement('div');
    row.className = `donor-item ${idx === 0 ? 'top1' : ''}`;
    const medal = idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
    row.innerHTML = `
      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>${medal}</strong> ${escapeHtml(d.nickname)}</span>
      <span style="color:#34d399; font-weight:800; white-space:nowrap;">+${d.totalBands} thun</span>
    `;
    donorList.appendChild(row);
  });
}

function appendLog(entry, prepend = true) {
  const div = document.createElement('div');
  div.className = `log-entry ${entry.level || 'info'}`;
  div.textContent = `[${entry.time}] ${entry.text}`;
  if (prepend) logBox.prepend(div);
  else logBox.appendChild(div);
  while (logBox.children.length > 100) logBox.removeChild(logBox.lastChild);
}

function connectWS() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}?role=control`);
  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case 'init':
          fillSettings(msg.settings);
          renderStatus(msg.status);
          renderGameState(msg.gameState);
          renderDonors(msg.topDonors);
          if (msg.likeProgress) renderLikeProgress(msg.likeProgress);
          logBox.innerHTML = '';
          (msg.logs || []).forEach((l) => appendLog(l, false));
          break;
        case 'status': renderStatus(msg.status); break;
        case 'settings': fillSettings(msg.settings); break;
        case 'game_state': renderGameState(msg.gameState); break;
        case 'feed_update': renderDonors(msg.topDonors); break;
        case 'like_progress': renderLikeProgress(msg); break;
        case 'log': appendLog(msg.entry, true); break;
      }
    } catch (err) { console.error(err); }
  };
  ws.onclose = () => {
    statusBanner.className = 'status-banner error';
    statusBanner.textContent = '🔴 Mất kết nối tới Server Local! Hãy kiểm tra CHAY_GAME.bat.';
    setTimeout(connectWS, 2000);
  };
}

connectWS();
