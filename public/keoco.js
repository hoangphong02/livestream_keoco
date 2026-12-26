// === KEO CO DAI CHIEN - MAN HINH GAME 2D (CANVAS 9:16) ===
import { GameAudio } from './audio.js';

const W = 1080;
const H = 1920;
const HORIZON = 1075;
const FEET_Y = 1480;
const ROPE_Y = 1385;
const RANGE = 260; // Do dich chuyen toi da cua day (px logic) khi 1 doi thang
const PIT = { x: 540, y: 1500, rx: 150, ry: 44 };
const PULLERS_PER_TEAM = 3;

const TEAM_COLORS = [
  { shirt: '#ef4444', dark: '#991b1b', band: '#fde047', light: '#fecaca' },
  { shirt: '#3b82f6', dark: '#1e3a8a', band: '#fde047', light: '#bfdbfe' }
];
const SKINS = ['#fcd9b6', '#f5c99b', '#eab38a'];

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const canvas = $('scene');
const ctx = canvas.getContext('2d');

const audio = new GameAudio();
let ws = null;
const sendWS = (obj) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); };
audio.onVoiceStatus = (busy) => sendWS({ type: 'voice_status', busy });

// === TRANG THAI CLIENT ===
let tug = {
  phase: 'PLAYING', round: 1, pos: 0, winPoints: 500, totals: [0, 0], wins: [0, 0], endsAt: 0,
  teamNames: ['ĐỎ', 'XANH'], teamIcons: ['🔥', '🌊'], keywords: ['1', '2'], teamGifts: ['', ''],
  members: [0, 0], top: [[], []], multiplier: 1, finalRush: false, finalRushMultiplier: 2, nextRoundAt: 0
};
let serverOffset = 0; // server_now - client_now
let dispPos = 0;
const heave = [0, 0];
let crowdHype = 0;
let winAnim = null; // { winner, t0, splashed }
let particles = [];
let floaters = [];
let time = 0;
let shake = 0;

// === KICH THUOC KHUNG 9:16 ===
let scale = 1;
function resize() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(vw, vh * 9 / 16);
  const h = w * 16 / 9;
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  stage.style.setProperty('--u', `${w / 100}px`);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = (w * dpr) / W;
}
window.addEventListener('resize', resize);
resize();

// === TIEN ICH ===
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const serverNow = () => Date.now() + serverOffset;

function avatarHtml(url, team, fallback) {
  const cls = `avatar t${team + 1}`;
  if (!url) return `<span class="${cls}">${escapeHtml(fallback || tug.teamIcons[team] || '👤')}</span>`;
  const src = `/api/avatar-proxy?url=${encodeURIComponent(url)}`;
  return `<img class="${cls}" src="${src}" alt="" onerror="this.outerHTML='<span class=&quot;${cls}&quot;>👤</span>'" />`;
}

// === HUD ===
const topCache = ['', ''];
function renderHud() {
  const [n1, n2] = tug.teamNames;
  const [i1, i2] = tug.teamIcons;
  $('t1-icon').textContent = i1; $('t2-icon').textContent = i2;
  $('t1-name').textContent = n1; $('t2-name').textContent = n2;
  $('t1-wins').textContent = tug.wins[0]; $('t2-wins').textContent = tug.wins[1];
  $('round').textContent = tug.round;
  $('t1-power').textContent = `${i1} ${tug.totals[0]}`;
  $('t2-power').textContent = `${tug.totals[1]} ${i2}`;
  $('t1-side-name').textContent = `${i1} ${n1}`;
  $('t2-side-name').textContent = `${i2} ${n2}`;
  $('t1-members').textContent = tug.members[0];
  $('t2-members').textContent = tug.members[1];

  const multLabel = $('mult-label');
  if (tug.finalRush) {
    multLabel.textContent = `⚡ x${tug.multiplier} ⚡`;
    multLabel.classList.add('rush');
  } else {
    multLabel.textContent = 'LỰC KÉO';
    multLabel.classList.remove('rush');
  }
  $('rush-banner').textContent = `⚡ GIÂY CUỐI · LỰC KÉO x${tug.finalRushMultiplier} ⚡`;
  $('rush-banner').classList.toggle('on', Boolean(tug.finalRush));
  $('rush-frame').classList.toggle('on', Boolean(tug.finalRush));

  const g1 = tug.teamGifts[0];
  const g2 = tug.teamGifts[1];
  const giftLine = g1 || g2
    ? `🎁 ${g1 ? `Tặng <b style="font-size:inherit">${escapeHtml(g1)}</b> = <span class="c1">${escapeHtml(n1)}</span>` : ''}${g1 && g2 ? ' · ' : ''}${g2 ? `Tặng <b style="font-size:inherit">${escapeHtml(g2)}</b> = <span class="c2">${escapeHtml(n2)}</span>` : ''}`
    : '🎁 Tặng quà · ❤️ Thả tim · 💬 Bình luận = kéo mạnh hơn';
  $('join-card').innerHTML =
    `💬 Bình luận <b>${escapeHtml(tug.keywords[0])}</b> → <span class="c1">${escapeHtml(i1)} ${escapeHtml(n1)}</span>` +
    ` &nbsp;|&nbsp; <b>${escapeHtml(tug.keywords[1])}</b> → <span class="c2">${escapeHtml(i2)} ${escapeHtml(n2)}</span>` +
    `<div class="gift-line">${giftLine}</div>`;

  [0, 1].forEach((t) => {
    const list = $(`t${t + 1}-top`);
    const top = tug.top[t] || [];
    const key = JSON.stringify(top) + tug.teamIcons[t];
    if (topCache[t] === key) return; // Tranh ve lai lien tuc lam nhap nhay avatar
    topCache[t] = key;
    if (!top.length) {
      list.innerHTML = `<div class="top-empty">Chưa có ai kéo… vào đội ngay!</div>`;
      return;
    }
    const medals = ['🥇', '🥈', '🥉'];
    list.innerHTML = top.map((m, idx) => `
      <div class="top-item">
        ${avatarHtml(m.avatarUrl, t)}
        <span class="medal">${medals[idx] || ''}</span>
        <span class="name">${escapeHtml(m.nickname)}</span>
        <span class="pts">${m.points}</span>
      </div>`).join('');
  });
}

function renderBar() {
  const win = Math.max(1, tug.winPoints);
  const pct = 50 + (dispPos / win) * 50;
  $('bar-t1').style.width = `${pct}%`;
  $('bar-t2').style.width = `${100 - pct}%`;
  $('bar-marker').style.left = `${pct}%`;
}

let lastTimerText = '';
function renderTimer() {
  const el = $('timer');
  let txt = '∞';
  let hot = false;
  if (tug.phase === 'WIN') {
    txt = '🏁';
    const left = Math.max(0, Math.ceil((tug.nextRoundAt - serverNow()) / 1000));
    $('win-next').textContent = `Hiệp mới bắt đầu sau ${left}s…`;
  } else if (tug.endsAt) {
    const left = Math.max(0, Math.ceil((tug.endsAt - serverNow()) / 1000));
    txt = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (tug.suddenDeath) txt = `⚖️ ${txt}`;
    hot = left <= 10;
  }
  if (txt !== lastTimerText) { el.textContent = txt; lastTimerText = txt; }
  el.classList.toggle('hot', hot);
}

// === FEED SU KIEN ===
function pushFeed(team, html, pts, avatarUrl) {
  const feed = $('feed');
  const item = document.createElement('div');
  item.className = `feed-item t${team + 1}`;
  item.innerHTML = `${avatarHtml(avatarUrl, team)}<span class="txt">${html}</span>${pts ? `<span class="pts">${pts}</span>` : ''}`;
  feed.prepend(item);
  while (feed.children.length > 3) feed.removeChild(feed.lastChild);
  setTimeout(() => {
    item.classList.add('out');
    setTimeout(() => item.remove(), 420);
  }, 3600);
}

let bigAlertTimer = null;
function showBigAlert(team, title, sub) {
  const el = $('big-alert');
  el.className = `big-alert t${team + 1}`;
  $('big-alert-title').textContent = title;
  $('big-alert-sub').textContent = sub;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(bigAlertTimer);
  bigAlertTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

function frontPullerPos(team) {
  const off = -(dispPos / Math.max(1, tug.winPoints)) * RANGE;
  const cx = 540 + off;
  const facing = team === 0 ? 1 : -1;
  return { x: cx - facing * 190, y: FEET_Y - 260 };
}

function addFloater(team, text, big = false) {
  const p = frontPullerPos(team);
  floaters.push({
    x: p.x + (Math.random() - 0.5) * 120, y: p.y, vy: big ? -90 : -120, life: big ? 2.2 : 1.4, max: big ? 2.2 : 1.4,
    text, color: TEAM_COLORS[team].light, size: big ? 92 : 60
  });
}

function spawnDust(team, count = 8) {
  const off = -(dispPos / Math.max(1, tug.winPoints)) * RANGE;
  const cx = 540 + off;
  const facing = team === 0 ? 1 : -1;
  for (let i = 0; i < PULLERS_PER_TEAM; i++) {
    const x = cx - facing * (190 + i * 120);
    for (let k = 0; k < count / PULLERS_PER_TEAM + 1; k++) {
      particles.push({
        x: x + facing * 50, y: FEET_Y - 4, vx: -facing * (40 + Math.random() * 120), vy: -40 - Math.random() * 90,
        g: 160, life: 0.7, max: 0.7, size: 10 + Math.random() * 14, color: 'rgba(161,120,72,0.75)', kind: 'dust'
      });
    }
  }
}

function spawnConfetti(team) {
  const colors = [TEAM_COLORS[team].shirt, TEAM_COLORS[team].light, '#fde047', '#ffffff'];
  for (let i = 0; i < 180; i++) {
    particles.push({
      x: Math.random() * W, y: 560 + Math.random() * 120, vx: (Math.random() - 0.5) * 220, vy: 80 + Math.random() * 240,
      g: 120, life: 3.5 + Math.random() * 1.5, max: 5, size: 10 + Math.random() * 12,
      color: colors[i % colors.length], kind: 'confetti', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12
    });
  }
}

function spawnMudSplash() {
  for (let i = 0; i < 70; i++) {
    const a = -Math.PI * Math.random();
    const s = 200 + Math.random() * 420;
    particles.push({
      x: PIT.x + (Math.random() - 0.5) * PIT.rx * 1.6, y: PIT.y - 10, vx: Math.cos(a) * s * 0.8, vy: Math.sin(a) * s,
      g: 900, life: 1.4, max: 1.4, size: 12 + Math.random() * 20, color: i % 3 ? '#5b3a1e' : '#7c4a24', kind: 'mud'
    });
  }
}

// === XU LY SU KIEN TU SERVER ===
function handleEvent(ev) {
  const t = ev.team === 1 ? 1 : 0;
  const name = escapeHtml(ev.nickname || 'Khán giả');
  const tn = escapeHtml(tug.teamNames[t]);
  const pts = ev.points ? `+${ev.points}${ev.queued ? ' ⏭' : ''}` : '';
  switch (ev.kind) {
    case 'join':
      pushFeed(t, `<b>${name}</b> ${ev.switched ? 'đổi sang' : 'vào'} đội ${tn}`, tug.teamIcons[t], ev.avatarUrl);
      crowdHype = Math.min(1, crowdHype + 0.1);
      audio.playBandPick();
      break;
    case 'comment':
      if (ev.points) addFloater(t, `+${ev.points}`);
      heave[t] = Math.min(1, heave[t] + 0.15);
      break;
    case 'like':
      if (ev.points) addFloater(t, `❤️+${ev.points}`);
      heave[t] = Math.min(1, heave[t] + 0.25);
      break;
    case 'follow':
      pushFeed(t, `<b>${name}</b> đã follow ❤️`, pts, ev.avatarUrl);
      addFloater(t, pts);
      heave[t] = Math.min(1, heave[t] + 0.3);
      break;
    case 'manual':
      pushFeed(t, `🎛️ Chủ kênh tiếp sức đội ${tn}`, pts, '');
      addFloater(t, pts, Math.abs(ev.points) >= 100);
      heave[t] = Math.min(1, heave[t] + 0.6);
      spawnDust(t, 12);
      break;
    case 'gift': {
      const qty = ev.repeatCount > 1 ? `${ev.repeatCount}x ` : '';
      pushFeed(t, `<b>${name}</b> tặng ${qty}${escapeHtml(ev.giftName)}${ev.autoAssigned ? ` → đội ${tn}` : ''}`, pts, ev.avatarUrl);
      addFloater(t, pts, ev.isBig);
      heave[t] = Math.min(1, heave[t] + (ev.isBig ? 1 : 0.55));
      crowdHype = Math.min(1, crowdHype + (ev.isBig ? 0.8 : 0.3));
      spawnDust(t, ev.isBig ? 24 : 10);
      audio.playGiftChime(ev.isBig);
      if (ev.isBig) {
        shake = 0.5;
        showBigAlert(t, `👑 ${ev.nickname} ${tug.teamIcons[t]}`, `Tặng ${qty}${ev.giftName} → ${tug.teamNames[t]} ${pts}!`);
      }
      break;
    }
    default: break;
  }
}

function applyState(s) {
  if (!s) return;
  if (s.now) serverOffset = s.now - Date.now();
  const wasRush = tug.finalRush;
  tug = { ...tug, ...s };
  if (tug.finalRush && !wasRush) audio.playSwatWhoosh();
  audio.setTension(Math.abs(tug.pos) / Math.max(1, tug.winPoints));
  if (tug.phase === 'WIN' && !winAnim && tug.winner >= 0) {
    // Mo trang giua luc an mung -> hien lai banner thang
    showWin({ winner: tug.winner, teamName: tug.teamNames[tug.winner], mvp: tug.mvp, nextRoundAt: tug.nextRoundAt }, true);
  }
  if (tug.phase === 'PLAYING' && winAnim) hideWin();
  renderHud();
}

function showWin(msg, silent = false) {
  const t = msg.winner === 1 ? 1 : 0;
  winAnim = { winner: t, t0: time, splashed: silent };
  const banner = $('win-banner');
  banner.className = `win-banner t${t + 1}`;
  $('win-title').textContent = `ĐỘI ${tug.teamIcons[t]} ${msg.teamName || tug.teamNames[t]} THẮNG!`;
  const mvp = msg.mvp;
  $('win-mvp').innerHTML = mvp
    ? `${avatarHtml(mvp.avatarUrl, t)}<span>⭐ MVP: ${escapeHtml(mvp.nickname)} (${mvp.points})</span>`
    : '<span>Cả đội đồng lòng kéo quá đỉnh!</span>';
  void banner.offsetWidth;
  banner.classList.add('show');
  if (!silent) {
    spawnConfetti(t);
    audio.playYeahCheer();
    crowdHype = 1;
  }
}

function hideWin() {
  winAnim = null;
  $('win-banner').classList.remove('show');
}

function setModeWarn(mode) {
  $('mode-warn').classList.toggle('show', mode !== 'tug');
}

function connectWS() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}?role=tug`);
  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case 'init':
          if (msg.settings) audio.updateSettings(msg.settings);
          setModeWarn(msg.gameMode || msg.settings?.gameMode);
          if (msg.tugState) {
            applyState(msg.tugState);
            dispPos = tug.pos;
          }
          break;
        case 'settings':
          if (msg.settings) {
            audio.updateSettings(msg.settings);
            setModeWarn(msg.settings.gameMode);
          }
          break;
        case 'game_mode': setModeWarn(msg.mode); break;
        case 'tug_state': applyState(msg.state); break;
        case 'tug_event': if (msg.event) handleEvent(msg.event); break;
        case 'tug_win':
          if (msg.now) serverOffset = msg.now - Date.now();
          tug.phase = 'WIN';
          tug.winner = msg.winner;
          tug.nextRoundAt = msg.nextRoundAt;
          tug.wins = msg.wins || tug.wins;
          showWin(msg);
          renderHud();
          break;
        case 'tug_round_start':
          hideWin();
          audio.playCurtainWhoosh();
          break;
        case 'tug_final_rush':
          shake = 0.4;
          break;
        case 'tug_voice':
          audio.enqueueVoice(msg.text, msg.priority || 'normal');
          break;
        default: break;
      }
    } catch (err) { console.error(err); }
  };
  ws.onclose = () => setTimeout(connectWS, 2000);
}

// === VE CANH ===
const clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 260 + Math.random() * 120, y: 610 + Math.random() * 200, s: 0.7 + Math.random() * 0.6, v: 8 + Math.random() * 14 }));
const crowd = Array.from({ length: 34 }, (_, i) => ({
  x: 20 + i * 31.5 + (Math.random() - 0.5) * 8,
  row: i % 2,
  team: i < 17 ? 0 : 1,
  ph: Math.random() * 6,
  skin: SKINS[i % SKINS.length]
}));
const tufts = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: HORIZON + 60 + Math.random() * (H - HORIZON - 80) }));

function drawBackground() {
  // Bau troi
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#0ea5e9');
  sky.addColorStop(0.55, '#7dd3fc');
  sky.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON);

  // Mat troi
  const sg = ctx.createRadialGradient(930, 690, 10, 930, 690, 140);
  sg.addColorStop(0, 'rgba(254,240,138,1)');
  sg.addColorStop(0.4, 'rgba(253,224,71,0.9)');
  sg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(930, 690, 140, 0, Math.PI * 2); ctx.fill();

  // May
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  clouds.forEach((c) => {
    c.x += c.v * dtGlobal;
    if (c.x > W + 160) c.x = -200;
    const s = c.s;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 40 * s, 0, Math.PI * 2);
    ctx.arc(c.x + 45 * s, c.y - 18 * s, 50 * s, 0, Math.PI * 2);
    ctx.arc(c.x + 95 * s, c.y, 38 * s, 0, Math.PI * 2);
    ctx.fill();
  });

  // Doi xa
  ctx.fillStyle = '#86efac';
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HORIZON - 110 - Math.sin(x * 0.006) * 50 - Math.sin(x * 0.017) * 18);
  ctx.lineTo(W, HORIZON); ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath(); ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HORIZON - 60 - Math.sin(x * 0.009 + 2) * 30);
  ctx.lineTo(W, HORIZON); ctx.fill();

  // Khan dai co dong vien
  ctx.fillStyle = '#92400e';
  ctx.fillRect(0, HORIZON - 70, W, 14);
  ctx.fillRect(0, HORIZON - 30, W, 14);
  crowd.forEach((p) => {
    const hype = 6 + crowdHype * 26;
    const jump = Math.abs(Math.sin(time * (4 + crowdHype * 6) + p.ph)) * hype;
    const by = (p.row ? HORIZON - 30 : HORIZON - 70) - jump;
    const col = TEAM_COLORS[p.team];
    ctx.fillStyle = col.shirt;
    ctx.beginPath(); ctx.roundRect(p.x - 11, by - 30, 22, 30, 8); ctx.fill();
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.arc(p.x, by - 40, 11, 0, Math.PI * 2); ctx.fill();
    if (crowdHype > 0.25) {
      ctx.strokeStyle = p.skin; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - 9, by - 26); ctx.lineTo(p.x - 16, by - 52);
      ctx.moveTo(p.x + 9, by - 26); ctx.lineTo(p.x + 16, by - 52);
      ctx.stroke();
    }
  });

  // Co duoi nheo
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, HORIZON - 150);
  ctx.quadraticCurveTo(W / 2, HORIZON - 100, W, HORIZON - 150); ctx.stroke();
  for (let i = 0; i < 18; i++) {
    const x = 30 + i * 60;
    const tt = x / W;
    const y = (1 - tt) * (1 - tt) * (HORIZON - 150) + 2 * (1 - tt) * tt * (HORIZON - 100) + tt * tt * (HORIZON - 150);
    const sway = Math.sin(time * 3 + i) * 4;
    ctx.fillStyle = i % 2 ? TEAM_COLORS[1].shirt : TEAM_COLORS[0].shirt;
    if (i % 3 === 2) ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x + 16, y); ctx.lineTo(x + sway, y + 36); ctx.fill();
  }

  // San co
  const grass = ctx.createLinearGradient(0, HORIZON, 0, H);
  grass.addColorStop(0, '#4ade80');
  grass.addColorStop(1, '#15803d');
  ctx.fillStyle = grass;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // Soc co mau
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 8; i += 2) ctx.fillRect(i * (W / 8), HORIZON, W / 8, H - HORIZON);
  ctx.strokeStyle = '#166534'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  tufts.forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(t.x - 8, t.y); ctx.lineTo(t.x - 12, t.y - 16);
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x, t.y - 20);
    ctx.moveTo(t.x + 8, t.y); ctx.lineTo(t.x + 12, t.y - 16);
    ctx.stroke();
  });

  // Vach giua va 2 vach thang
  ctx.setLineDash([22, 18]);
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(540, HORIZON + 20); ctx.lineTo(540, H); ctx.stroke();
  ctx.strokeStyle = TEAM_COLORS[0].light;
  ctx.beginPath(); ctx.moveTo(540 - RANGE, FEET_Y - 110); ctx.lineTo(540 - RANGE, FEET_Y + 90); ctx.stroke();
  ctx.strokeStyle = TEAM_COLORS[1].light;
  ctx.beginPath(); ctx.moveTo(540 + RANGE, FEET_Y - 110); ctx.lineTo(540 + RANGE, FEET_Y + 90); ctx.stroke();
  ctx.setLineDash([]);

  // Ho bun
  ctx.fillStyle = '#3f2a14';
  ctx.beginPath(); ctx.ellipse(PIT.x, PIT.y + 6, PIT.rx + 14, PIT.ry + 10, 0, 0, Math.PI * 2); ctx.fill();
  const mud = ctx.createRadialGradient(PIT.x, PIT.y - 10, 10, PIT.x, PIT.y, PIT.rx);
  mud.addColorStop(0, '#8b5a2b');
  mud.addColorStop(1, '#5b3a1e');
  ctx.fillStyle = mud;
  ctx.beginPath(); ctx.ellipse(PIT.x, PIT.y, PIT.rx, PIT.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 5; i++) {
    const bx = PIT.x + Math.sin(i * 2.1 + time * 0.7) * PIT.rx * 0.6;
    const by = PIT.y + Math.cos(i * 1.7 + time * 0.5) * PIT.ry * 0.5;
    const r = 5 + ((time * 0.8 + i * 0.37) % 1) * 9;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = '900 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('HỐ BÙN', PIT.x, PIT.y + PIT.ry + 52);
}

function drawRope(cx, slack) {
  const y0 = slack ? FEET_Y - 8 : ROPE_Y;
  const wob = slack ? 0 : (heave[0] + heave[1]) * 4;
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = -40; x <= W + 40; x += 20) {
    const y = y0 + Math.sin(x * 0.03 + time * 30) * wob + (slack ? Math.sin(x * 0.012) * 10 : 0);
    if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Van day
  ctx.strokeStyle = 'rgba(254,243,199,0.6)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 12]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Co danh dau giua day
  const lead = dispPos > 0 ? 0 : dispPos < 0 ? 1 : -1;
  const flagCol = lead === -1 ? '#ffffff' : TEAM_COLORS[lead].shirt;
  const fy = y0;
  const flap = Math.sin(time * 8) * 6;
  ctx.fillStyle = flagCol;
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 22, fy); ctx.lineTo(cx + 22, fy); ctx.lineTo(cx + flap, fy + 74); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(cx, fy, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function line(ax, ay, bx, by) {
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
}

function drawPuller(o) {
  const S = 1.2;
  const f = o.facing;
  const col = TEAM_COLORS[o.team];
  const fy = o.feetY + o.bob;
  let ang = -f * o.lean;
  if (o.fall > 0) ang = lerp(ang, f * 1.45, easeOut(o.fall));
  const hip = { x: o.x, y: fy - 72 * S + (o.fall > 0 ? easeOut(o.fall) * 40 * S : 0) };
  const dir = { x: Math.sin(ang), y: -Math.cos(ang) };
  const sh = { x: hip.x + dir.x * 66 * S, y: hip.y + dir.y * 66 * S };
  const hd = { x: hip.x + dir.x * 106 * S, y: hip.y + dir.y * 106 * S };

  // Bong
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(o.x, o.feetY + 4, 52 * S, 12 * S, 0, 0, Math.PI * 2); ctx.fill();

  // Chan
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 18 * S;
  const step = o.cheer > 0 ? 0 : Math.sin(time * 10 + o.idx) * 4 * o.effort;
  const footF = { x: o.x + f * (46 * S + step), y: fy };
  const footB = { x: o.x - f * (16 * S - step), y: fy };
  ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(o.x + f * 30 * S, fy - 38 * S); ctx.lineTo(footF.x, footF.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(o.x - f * 4 * S, fy - 36 * S); ctx.lineTo(footB.x, footB.y); ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  [footF, footB].forEach((p) => { ctx.beginPath(); ctx.ellipse(p.x + f * 6 * S, p.y, 14 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fill(); });

  // Than ao
  ctx.strokeStyle = col.shirt;
  ctx.lineWidth = 46 * S;
  line(hip.x, hip.y, sh.x, sh.y);
  ctx.strokeStyle = col.dark;
  ctx.lineWidth = 10 * S;
  const mid = { x: (hip.x + sh.x) / 2, y: (hip.y + sh.y) / 2 };
  ctx.beginPath(); ctx.arc(mid.x, mid.y, 9 * S, 0, Math.PI * 2); ctx.stroke();

  // Dau
  ctx.save();
  ctx.translate(hd.x, hd.y);
  ctx.rotate(ang);
  ctx.fillStyle = o.skin;
  ctx.beginPath(); ctx.arc(0, 0, 29 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath(); ctx.arc(0, -6 * S, 29 * S, Math.PI, Math.PI * 2); ctx.fill(); // toc
  ctx.fillStyle = col.band;
  ctx.fillRect(-29 * S, -12 * S, 58 * S, 9 * S); // bang do
  ctx.beginPath(); ctx.moveTo(-f * 27 * S, -9 * S); ctx.lineTo(-f * 48 * S, -18 * S + Math.sin(time * 14 + o.idx) * 5); ctx.lineTo(-f * 46 * S, -2 * S); ctx.fill();
  // Mat
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4 * S;
  if (o.fall > 0.5) {
    // Mat X_X khi te bun
    [8, 20].forEach((ex) => {
      line(f * ex * S - 4 * S, -1 * S, f * ex * S + 4 * S, 7 * S);
      line(f * ex * S + 4 * S, -1 * S, f * ex * S - 4 * S, 7 * S);
    });
  } else {
    line(f * 5 * S, 0, f * 13 * S, 3 * S);
    line(f * 17 * S, 3 * S, f * 25 * S, 0);
  }
  if (o.cheer > 0) {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath(); ctx.arc(f * 15 * S, 14 * S, 8 * S, 0, Math.PI); ctx.fill();
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(f * 15 * S - 8 * S, 11 * S, 16 * S, 7 * S);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2 * S;
    ctx.strokeRect(f * 15 * S - 8 * S, 11 * S, 16 * S, 7 * S);
    line(f * 15 * S - 8 * S, 14.5 * S, f * 15 * S + 8 * S, 14.5 * S);
    // Mo hoi khi gang suc
    if (o.effort > 0.45) {
      ctx.fillStyle = 'rgba(125,211,252,0.9)';
      ctx.beginPath(); ctx.arc(-f * 22 * S, 4 * S + ((time * 40) % 14), 4 * S, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // Tay
  ctx.strokeStyle = o.skin;
  ctx.lineWidth = 13 * S;
  let h1;
  let h2;
  if (o.cheer > 0) {
    const wave = Math.sin(time * 12 + o.idx) * 10;
    h1 = { x: sh.x - 22 * S, y: sh.y - 62 * S + wave };
    h2 = { x: sh.x + 22 * S, y: sh.y - 62 * S - wave };
  } else if (o.fall > 0) {
    h1 = { x: sh.x + f * 50 * S, y: sh.y + 30 * S };
    h2 = { x: sh.x + f * 40 * S, y: sh.y + 44 * S };
  } else {
    h1 = { x: o.x + f * 58 * S, y: o.ropeY };
    h2 = { x: o.x + f * 84 * S, y: o.ropeY };
  }
  line(sh.x, sh.y, h1.x, h1.y);
  line(sh.x, sh.y, h2.x, h2.y);
  ctx.fillStyle = o.skin;
  [h1, h2].forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 9 * S, 0, Math.PI * 2); ctx.fill(); });

  // Dinh bun
  if (o.mud > 0) {
    ctx.fillStyle = `rgba(91,58,30,${0.85 * o.mud})`;
    for (let i = 0; i < 9; i++) {
      const px = lerp(hip.x, hd.x, (i % 3) / 2) + Math.sin(i * 3.7) * 22 * S;
      const py = lerp(hip.y, hd.y, Math.floor(i / 3) / 2) + Math.cos(i * 2.3) * 16 * S;
      ctx.beginPath(); ctx.arc(px, py, (10 + (i % 4) * 4) * S, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawTeams(cx) {
  const win = Math.max(1, tug.winPoints);
  const adv = [dispPos / win, -dispPos / win];
  const order = [];
  [0, 1].forEach((t) => {
    const facing = t === 0 ? 1 : -1;
    for (let i = PULLERS_PER_TEAM - 1; i >= 0; i--) {
      let x = cx - facing * (190 + i * 120);
      let fall = 0;
      let cheer = 0;
      let bob = 0;
      let mud = 0;
      if (winAnim) {
        const el = time - winAnim.t0;
        if (t === winAnim.winner) {
          cheer = 1;
          bob = -Math.abs(Math.sin(time * 9 + i)) * 38;
        } else {
          fall = clamp01((el - 0.25 - i * 0.12) / 0.8);
          x = lerp(x, PIT.x + facing * (i - 1) * 70, easeOut(fall));
          mud = clamp01((el - 0.8) / 0.6);
        }
      }
      const effort = clamp01(0.35 + heave[t] * 0.8 + Math.max(0, -adv[t]) * 0.5);
      const lean = 0.26 + adv[t] * 0.1 + heave[t] * 0.32 + Math.sin(time * 6 + i * 1.3) * 0.025;
      order.push({
        team: t, idx: i + t * 10, facing, x, feetY: FEET_Y, ropeY: ROPE_Y + Math.sin(x * 0.03 + time * 30) * (heave[0] + heave[1]) * 4,
        lean, effort, fall, cheer, bob, mud, skin: SKINS[(i + t) % SKINS.length]
      });
    }
  });
  order.forEach(drawPuller);
}

function drawParticles(dt) {
  particles = particles.filter((p) => (p.life -= dt) > 0);
  particles.forEach((p) => {
    p.vy += (p.g || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const a = clamp01(p.life / p.max);
    ctx.globalAlpha = p.kind === 'confetti' ? Math.min(1, a * 2) : a;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      p.rot += p.vr * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 1.6 - a * 0.6 : 1), 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.globalAlpha = 1;

  floaters = floaters.filter((f) => (f.life -= dt) > 0);
  ctx.textAlign = 'center';
  floaters.forEach((f) => {
    f.y += f.vy * dt;
    const a = clamp01(f.life / f.max * 1.6);
    ctx.globalAlpha = a;
    ctx.font = `900 ${f.size}px "Segoe UI", sans-serif`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(15,23,42,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  });
  ctx.globalAlpha = 1;
}

// === VONG LAP CHINH ===
let dtGlobal = 0.016;
let lastTs = performance.now();
let hudTick = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  dtGlobal = dt;
  time += dt;

  dispPos = lerp(dispPos, tug.pos, 1 - Math.exp(-dt * 5));
  heave[0] *= Math.exp(-dt * 2.6);
  heave[1] *= Math.exp(-dt * 2.6);
  crowdHype *= Math.exp(-dt * 0.8);
  shake = Math.max(0, shake - dt);

  if (winAnim && !winAnim.splashed && time - winAnim.t0 > 0.75) {
    winAnim.splashed = true;
    spawnMudSplash();
    audio.playFruitDropPlop();
    shake = 0.45;
  }

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 22 * shake, (Math.random() - 0.5) * 22 * shake);
  ctx.clearRect(-40, -40, W + 80, H + 80);

  const off = -(dispPos / Math.max(1, tug.winPoints)) * RANGE;
  const cx = 540 + off;
  drawBackground();
  drawRope(cx, Boolean(winAnim));
  drawTeams(cx);
  drawParticles(dt);

  hudTick += dt;
  if (hudTick > 0.1) {
    hudTick = 0;
    renderBar();
    renderTimer();
  }
}

// Am thanh: tu mo khoa (OBS/LIVE Studio cho phep autoplay), fallback khi bam chuot
audio.unlock();
const tryUnlock = () => { if (!audio.isRunning()) audio.unlock(); };
window.addEventListener('pointerdown', tryUnlock, { passive: true });
window.addEventListener('keydown', tryUnlock, { passive: true });

renderHud();
connectWS();
requestAnimationFrame(frame);
