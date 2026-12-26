import * as THREE from 'three';
import { GameAudio } from './audio.js';

// === DOM ===
const stageEl = document.getElementById('stage');
const canvasEl = document.getElementById('three-canvas');
const livePill = document.getElementById('live-pill');
const livePillText = document.getElementById('live-pill-text');
const hudFruitIcon = document.getElementById('hud-fruit-icon');
const hudTitleIcon = document.getElementById('hud-title-icon');
const hudTitleText = document.getElementById('hud-title-text');
const hudRound = document.getElementById('hud-round');
const hudExploded = document.getElementById('hud-exploded');
const hudBands = document.getElementById('hud-bands');
const hudTarget = document.getElementById('hud-target');
const hudDanger = document.getElementById('hud-danger');
const hudTensionFill = document.getElementById('hud-tension-fill');
const giftAlert = document.getElementById('gift-alert');
const giftAlertTitle = document.getElementById('gift-alert-title');
const giftAlertSub = document.getElementById('gift-alert-sub');
const burstBanner = document.getElementById('burst-banner');
const burstSub = document.getElementById('burst-sub');
// Removed status chip from DOM per streamer request; safe stub prevents null refs
const charStatusChip = { textContent: '', classList: { toggle() {}, add() {}, remove() {} } };
const recentPill = document.getElementById('recent-pill');
const popupsLayer = document.getElementById('popups-layer');
const juiceFlash = document.getElementById('juice-flash');
const curtainOverlay = document.getElementById('curtain-overlay');
const curtainIcon = document.getElementById('curtain-icon');
const curtainCountdown = document.getElementById('curtain-countdown');

const audio = new GameAudio();
audio.onVoiceStatus = (busy) => sendWS({ type: 'voice_status', busy });

const fruitLineupEl = document.getElementById('fruit-lineup');

// === DANH SACH 10 LOAI TRAI CAY (TY LE THAT + THU TU TU DONG DOI SAU KHI NO) ===
const FRUIT_ORDER = [
  'watermelon', 'coconut', 'pumpkin', 'pineapple', 'melon',
  'orange', 'apple', 'mango', 'peach', 'lemon'
];

const FRUIT_CONFIG = {
  watermelon: {
    name: 'Dưa Hấu', title: 'THỬ THÁCH QUẤN DÂY THUN DƯA HẤU', icon: '🍉',
    rx: 0.27, ry: 0.33, ribAmp: 0,
    rindColor: '#1f6f2c', fleshColor: '#ef4444', juiceColor: '#dc2626', seedColor: '#111827',
    hasCrown: false, hasStem: true, stemColor: '#4d7c0f', roughness: 0.34
  },
  coconut: {
    name: 'Trái Dừa', title: 'THỬ THÁCH QUẤN DÂY THUN TRÁI DỪA', icon: '🥥',
    rx: 0.23, ry: 0.28, ribAmp: 0.03,
    rindColor: '#3f6212', fleshColor: '#f8fafc', juiceColor: '#e0f2fe', seedColor: '#78350f',
    hasCrown: false, hasStem: true, stemColor: '#65a30d', roughness: 0.52
  },
  pumpkin: {
    name: 'Bí Ngô', title: 'THỬ THÁCH QUẤN DÂY THUN BÍ NGÔ', icon: '🎃',
    rx: 0.30, ry: 0.24, ribAmp: 0.075,
    rindColor: '#ea580c', fleshColor: '#fb923c', juiceColor: '#f97316', seedColor: '#fef3c7',
    hasCrown: false, hasStem: true, stemColor: '#3f6212', roughness: 0.42
  },
  pineapple: {
    name: 'Trái Dứa', title: 'THỬ THÁCH QUẤN DÂY THUN TRÁI DỨA', icon: '🍍',
    rx: 0.22, ry: 0.31, ribAmp: 0.015,
    rindColor: '#ca8a04', fleshColor: '#fde047', juiceColor: '#facc15', seedColor: '#854d0e',
    hasCrown: true, hasStem: false, stemColor: '#15803d', roughness: 0.58
  },
  melon: {
    name: 'Dưa Lưới', title: 'THỬ THÁCH QUẤN DÂY THUN DƯA LƯỚI', icon: '🍈',
    rx: 0.26, ry: 0.28, ribAmp: 0.02,
    rindColor: '#84a98c', fleshColor: '#fdba74', juiceColor: '#fb923c', seedColor: '#fef9c3',
    hasCrown: false, hasStem: true, stemColor: '#4d7c0f', roughness: 0.65
  },
  orange: {
    name: 'Trái Cam', title: 'THỬ THÁCH QUẤN DÂY THUN TRÁI CAM', icon: '🍊',
    rx: 0.24, ry: 0.24, ribAmp: 0.01,
    rindColor: '#f97316', fleshColor: '#fdba74', juiceColor: '#fb923c', seedColor: '#fef9c3',
    hasCrown: false, hasStem: true, stemColor: '#15803d', roughness: 0.56
  },
  apple: {
    name: 'Táo Đỏ', title: 'THỬ THÁCH QUẤN DÂY THUN TÁO ĐỎ', icon: '🍎',
    rx: 0.24, ry: 0.23, ribAmp: 0.015,
    rindColor: '#dc2626', fleshColor: '#fef3c7', juiceColor: '#ef4444', seedColor: '#451a03',
    hasCrown: false, hasStem: true, stemColor: '#713f12', roughness: 0.28
  },
  mango: {
    name: 'Trái Xoài', title: 'THỬ THÁCH QUẤN DÂY THUN TRÁI XOÀI', icon: '🥭',
    rx: 0.21, ry: 0.30, ribAmp: 0,
    rindColor: '#f59e0b', fleshColor: '#fde047', juiceColor: '#facc15', seedColor: '#d97706',
    hasCrown: false, hasStem: true, stemColor: '#4d7c0f', roughness: 0.36
  },
  peach: {
    name: 'Trái Đào', title: 'THỬ THÁCH QUẤN DÂY THUN TRÁI ĐÀO', icon: '🍑',
    rx: 0.24, ry: 0.23, ribAmp: 0.025,
    rindColor: '#fb7185', fleshColor: '#fecdd3', juiceColor: '#f43f5e', seedColor: '#78350f',
    hasCrown: false, hasStem: true, stemColor: '#3f6212', roughness: 0.72
  },
  lemon: {
    name: 'Chanh Vàng', title: 'THỬ THÁCH QUẤN DÂY THUN CHANH VÀNG', icon: '🍋',
    rx: 0.21, ry: 0.27, ribAmp: 0,
    rindColor: '#facc15', fleshColor: '#fef9c3', juiceColor: '#fde047', seedColor: '#fffbeb',
    hasCrown: false, hasStem: true, stemColor: '#4d7c0f', roughness: 0.52
  }
};

function getNextFruitTypeLocal(cur) {
  const idx = FRUIT_ORDER.indexOf(cur);
  return FRUIT_ORDER[(idx === -1 ? 0 : idx + 1) % FRUIT_ORDER.length];
}

function renderFruitLineup(activeType) {
  if (!fruitLineupEl) return;
  if (fruitLineupEl.children.length !== FRUIT_ORDER.length) {
    fruitLineupEl.innerHTML = FRUIT_ORDER.map((fk) =>
      `<span class="fruit-dot" data-fruit-dot="${fk}" title="${FRUIT_CONFIG[fk].name}">${FRUIT_CONFIG[fk].icon}</span>`
    ).join('');
  }
  fruitLineupEl.querySelectorAll('.fruit-dot').forEach((el) => {
    el.classList.toggle('active', el.getAttribute('data-fruit-dot') === activeType);
  });
}

let settings = {
  targetBurstBands: 1000,
  fruitBurstTargets: {
    watermelon: 1000,
    coconut: 1200,
    pumpkin: 900,
    pineapple: 800,
    melon: 700,
    orange: 550,
    apple: 600,
    mango: 650,
    peach: 500,
    lemon: 450
  },
  curtainResetSec: 2,
  charSpeed: 1.0,
  autoWrapEnabled: true,
  autoWrapIntervalSec: 1.0,
  autoWrapBandsPerTrip: 1,
  currentFruit: 'watermelon',
  bgmTrack: 'funny',
  bgmEnabled: true,
  bgmVolume: 0.42,
  sfxEnabled: true,
  sfxVolume: 0.72,
  voiceEnabled: true,
  voiceVolume: 0.95
};

// === TRANG THAI GAME ===
let currentFruitType = 'watermelon';
let targetBandCount = 0;
let displayBandCount = 0;
let roundNumber = 1;
let explodedCount = 0;
let lastWinner = 'Nhân vật liều mạng';
let lastSyncTime = 0;

let melonWobble = 0;
let melonWobbleVel = 0;
let screenShake = 0;
let creakTimer = 0;
let dripTimer = 0;
let stepSoundTimer = 0;
let giftAlertTimer = null;
let burstTriggered = false;
let wrapDoneInTrip = false;
let pendingExplosionVoice = null;
let explosionVoiceTimer = null;

// === RENDERER, SCENE, CAMERA (GAN HON & GOC 3/4 RÕ CẢ NHÂN VẬT LẪN BÀN) ===
const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#27476e');
scene.fog = new THREE.Fog('#213c5c', 11, 25);

// Balanced 3/4 side angle: shows fruit table, band table, low bunker wall, backstage curtain, and ALL 3 gift-sender slots with zero right-edge clipping!
const baseCamPos = new THREE.Vector3(1.22, 2.54, 5.75);
const baseCamTarget = new THREE.Vector3(-0.05, 1.12, 0.02);
const camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.1, 60);
camera.position.copy(baseCamPos);
camera.lookAt(baseCamTarget);

function resizeRenderer() {
  const w = stageEl.clientWidth || 540;
  const h = stageEl.clientHeight || 960;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resizeRenderer);
resizeRenderer();

// === ANH SANG ===
const hemiLight = new THREE.HemisphereLight('#f0f9ff', '#8b6e52', 1.05);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#fff8eb', 1.55);
keyLight.position.set(4.2, 7.6, 5.4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 20;
keyLight.shadow.camera.left = -4.2;
keyLight.shadow.camera.right = 4.2;
keyLight.shadow.camera.top = 5.0;
keyLight.shadow.camera.bottom = -4.2;
keyLight.shadow.bias = -0.0008;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.72);
rimLight.position.set(-4.0, 3.6, -3.2);
scene.add(rimLight);

const warnGlowLight = new THREE.PointLight('#ef4444', 0, 4.5);
warnGlowLight.position.set(0, 1.65, 2.05);
scene.add(warnGlowLight);

// === PROCEDURAL TEXTURES ===
function createTiledFloorTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8bfb2'; ctx.fillRect(0, 0, 512, 512);
  const sz = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#dbd2c4' : '#cdc2b0';
      ctx.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);
      ctx.strokeStyle = 'rgba(92, 74, 58, 0.2)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x * sz + 64, y * sz + 14);
      ctx.lineTo(x * sz + 114, y * sz + 64);
      ctx.lineTo(x * sz + 64, y * sz + 114);
      ctx.lineTo(x * sz + 14, y * sz + 64);
      ctx.closePath(); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlueTarpTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d6fa3'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 6) {
    ctx.fillStyle = i % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(i, 0, 3, 512);
  }
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  for (let k = 0; k <= 8; k++) grad.addColorStop(k / 8, k % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.11)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2.5, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodTexture(base = '#9a6b3e', dark = '#704926') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.strokeStyle = dark; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(0, i * 42);
    ctx.bezierCurveTo(80, i * 42 + 12, 160, i * 42 - 10, 256, i * 42 + 4); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1f2937';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 4, 64); ctx.lineTo(x - 20, 64); ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(3, 1); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 14; ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = '#18181b'; ctx.font = 'bold 46px Segoe UI, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('⚠️ NGUY HIỂM!', 256, 86);
  ctx.fillStyle = '#dc2626'; ctx.font = 'bold 40px Segoe UI, sans-serif';
  ctx.fillText('KHU VỰC NỔ TRÁI', 256, 146);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFruitTexture(type) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');

  if (type === 'watermelon') {
    ctx.fillStyle = '#3b7f36'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(130,195,95,0.22)' : 'rgba(20,65,22,0.2)';
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 6, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 12; i++) {
      const cx = (i / 12) * 512 + 21; ctx.fillStyle = '#153f1a'; ctx.beginPath();
      for (let y = 0; y <= 512; y += 16) {
        const wave = Math.sin((y / 512) * Math.PI * 6 + i) * 7;
        const w = 11 + Math.sin((y / 512) * Math.PI * 10 + i * 2) * 3.5;
        y === 0 ? ctx.moveTo(cx + wave - w, y) : ctx.lineTo(cx + wave - w, y);
      }
      for (let y = 512; y >= 0; y -= 16) {
        const wave = Math.sin((y / 512) * Math.PI * 6 + i) * 7;
        const w = 11 + Math.sin((y / 512) * Math.PI * 10 + i * 2) * 3.5;
        ctx.lineTo(cx + wave + w, y);
      }
      ctx.closePath(); ctx.fill();
    }
  } else if (type === 'coconut') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#4d7c0f'); g.addColorStop(0.5, '#65a30d'); g.addColorStop(1, '#3f6212');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() > 0.4 ? 'rgba(132, 204, 22, 0.16)' : 'rgba(54, 83, 20, 0.22)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 28 + Math.random() * 20);
    }
  } else if (type === 'pumpkin') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#c2410c'); g.addColorStop(0.5, '#f97316'); g.addColorStop(1, '#9a3412');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(124, 45, 18, 0.36)';
      ctx.fillRect(i * 51.2, 0, 10, 512);
      ctx.fillStyle = 'rgba(253, 186, 116, 0.22)';
      ctx.fillRect(i * 51.2 + 20, 0, 12, 512);
    }
  } else if (type === 'pineapple') {
    ctx.fillStyle = '#d97706'; ctx.fillRect(0, 0, 512, 512);
    const sz = 44;
    for (let y = 0; y < 512 + sz; y += sz / 2) {
      for (let x = 0; x < 512 + sz; x += sz) {
        const ox = (Math.floor(y / (sz / 2)) % 2) * (sz / 2);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + ox, y - sz / 2);
        ctx.lineTo(x + ox + sz / 2, y);
        ctx.lineTo(x + ox, y + sz / 2);
        ctx.lineTo(x + ox - sz / 2, y);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.beginPath(); ctx.arc(x + ox, y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (type === 'melon') {
    ctx.fillStyle = '#b7c99f'; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#e7e5d0'; ctx.lineWidth = 5;
    for (let i = 0; i < 65; i++) {
      ctx.beginPath();
      let px = Math.random() * 512, py = Math.random() * 512;
      ctx.moveTo(px, py);
      for (let s = 0; s < 5; s++) {
        px += (Math.random() - 0.5) * 90; py += (Math.random() - 0.5) * 90;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (type === 'orange') {
    ctx.fillStyle = '#f97316'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(253, 186, 116, 0.28)' : 'rgba(194, 65, 12, 0.22)';
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'apple') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#991b1b'); g.addColorStop(0.45, '#dc2626'); g.addColorStop(1, '#b91c1c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(254, 202, 202, 0.2)' : 'rgba(127, 29, 29, 0.22)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 18 + Math.random() * 28);
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'mango') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#dc2626'); g.addColorStop(0.32, '#f97316'); g.addColorStop(0.68, '#facc15'); g.addColorStop(1, '#eab308');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'peach') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#e11d48'); g.addColorStop(0.5, '#fb7185'); g.addColorStop(1, '#fdba74');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 241, 242, 0.18)' : 'rgba(190, 18, 60, 0.14)';
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, 2.5 + Math.random() * 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'lemon') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#eab308'); g.addColorStop(0.5, '#facc15'); g.addColorStop(1, '#ca8a04');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(254, 249, 195, 0.35)' : 'rgba(161, 98, 7, 0.18)';
      ctx.beginPath(); ctx.arc(Math.random() * 512, Math.random() * 512, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const fruitTextures = {
  watermelon: createFruitTexture('watermelon'),
  coconut: createFruitTexture('coconut'),
  pumpkin: createFruitTexture('pumpkin'),
  pineapple: createFruitTexture('pineapple'),
  melon: createFruitTexture('melon'),
  orange: createFruitTexture('orange'),
  apple: createFruitTexture('apple'),
  mango: createFruitTexture('mango'),
  peach: createFruitTexture('peach'),
  lemon: createFruitTexture('lemon')
};

function createBandBeltTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const shades = ['#2da866', '#46c781', '#1f8a52', '#5fd694', '#269c5d', '#6ee7a4'];
  for (let y = 0; y < 512; y += 5) {
    ctx.fillStyle = shades[Math.floor(Math.random() * shades.length)];
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(0, 40, 18, 0.45)';
    ctx.fillRect(0, y + 4, 256, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Crisp cute anime/chibi vinyl-toy facial expression textures!
function createFaceTexture(mood = 'normal', splatColor = '#dc2626', seedColor = '#111827') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Soft rosy cheeks
  ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
  ctx.beginPath(); ctx.ellipse(54, 156, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(202, 156, 22, 13, 0, 0, Math.PI * 2); ctx.fill();

  // Tiny cute nose
  ctx.fillStyle = '#e09f7d';
  ctx.beginPath(); ctx.arc(128, 146, 7, 0, Math.PI * 2); ctx.fill();

  if (mood === 'normal') {
    // Expressive cheerful eyebrows
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(58, 86); ctx.quadraticCurveTo(84, 72, 108, 82); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(148, 82); ctx.quadraticCurveTo(172, 72, 198, 86); ctx.stroke();
    // Big sparkling vinyl-toy eyes
    [84, 172].forEach((ex) => {
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath(); ctx.ellipse(ex, 120, 20, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath(); ctx.arc(ex, 126, 12, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex - 7, 110, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 6, 130, 3.8, 0, Math.PI * 2); ctx.fill();
    });
    // Confident cute grin
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(128, 174, 24, 0.14 * Math.PI, 0.86 * Math.PI); ctx.stroke();
  } else if (mood === 'nervous') {
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(56, 98); ctx.lineTo(106, 78); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(150, 78); ctx.lineTo(200, 98); ctx.stroke();
    [84, 172].forEach((ex) => {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(ex, 122, 22, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath(); ctx.arc(ex, 124, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 3, 120, 3.2, 0, Math.PI * 2); ctx.fill();
    });
    // Wavy nervous lips
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(92, 184); ctx.quadraticCurveTo(110, 172, 128, 184); ctx.quadraticCurveTo(146, 196, 164, 184);
    ctx.stroke();
    // Big blue sweat drop
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(214, 62); ctx.quadraticCurveTo(232, 92, 214, 102); ctx.quadraticCurveTo(196, 92, 214, 62); ctx.fill();
  } else if (mood === 'terrified') {
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(48, 86); ctx.lineTo(104, 62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(152, 62); ctx.lineTo(208, 86); ctx.stroke();
    [82, 174].forEach((ex) => {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(ex, 118, 25, 29, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath(); ctx.arc(ex, 122, 6, 0, Math.PI * 2); ctx.fill();
    });
    // Screaming open mouth with teeth!
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(128, 188, 28, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(108, 162, 40, 10);
    // Sweat drops
    ctx.fillStyle = '#38bdf8';
    [[34, 62], [220, 56], [234, 104]].forEach(([sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 12, sy + 22, sx, sy + 28); ctx.quadraticCurveTo(sx - 12, sy + 22, sx, sy); ctx.fill();
    });
  } else if (mood === 'splatted') {
    ctx.fillStyle = splatColor;
    ctx.globalAlpha = 0.88;
    [[128, 128, 66], [62, 86, 36], [198, 96, 40], [78, 192, 38], [182, 186, 34]].forEach(([px, py, pr]) => {
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillRect(58, 96, 13, 96); ctx.fillRect(118, 120, 15, 114); ctx.fillRect(184, 102, 12, 88);
    ctx.globalAlpha = 1;
    // Dizzy X eyes
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    [[82, 118], [174, 118]].forEach(([ex, ey]) => {
      ctx.beginPath(); ctx.moveTo(ex - 18, ey - 18); ctx.lineTo(ex + 18, ey + 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + 18, ey - 18); ctx.lineTo(ex - 18, ey + 18); ctx.stroke();
    });
    // Stuck seeds
    ctx.fillStyle = seedColor;
    [[64, 78, 0.4], [196, 86, -0.5], [148, 156, 0.9], [72, 174, -0.2], [116, 60, 0.2]].forEach(([sx, sy, rot]) => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.ellipse(128, 196, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBandTableSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const ctx = c.getContext('2d');
  // Vibrant emerald-green signboard with yellow border
  const g = ctx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, '#16a34a'); g.addColorStop(1, '#14532d');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(6, 6, 500, 180, 22); ctx.fill();
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 10; ctx.stroke();
  // Cute double rubber-band rings icon with generous padding away from text
  ctx.strokeStyle = '#86efac'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(54, 96, 20, 13, -0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(458, 96, 20, 13, 0.3, 0, Math.PI * 2); ctx.stroke();
  // Bold text "DÂY THUN"
  ctx.fillStyle = '#052e16';
  ctx.font = '900 60px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DÂY THUN', 258, 100);
  ctx.fillStyle = '#fef08a';
  ctx.fillText('DÂY THUN', 254, 95);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFearBubbleTexture(mode = 'fear') {
  const c = document.createElement('canvas'); c.width = 340; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.strokeStyle = mode === 'yeah' ? '#f59e0b' : mode === 'haha' ? '#06b6d4' : '#ef4444'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect(12, 12, 316, 86, 30); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(156, 98); ctx.lineTo(170, 122); ctx.lineTo(184, 98); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = mode === 'yeah' ? '#b45309' : mode === 'haha' ? '#0e7490' : '#dc2626';
  ctx.font = '900 34px Segoe UI, sans-serif'; ctx.textAlign = 'center';
  const label = mode === 'yeah' ? '🎉 YEAH! YEAH!' : mode === 'haha' ? '😂 HA HA HA!' : '😰 RUN RUN!';
  ctx.fillText(label, 170, 68);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// === MOI TRUONG 3D & TOA DO KHONG XUYEN VAT THE ===
// Obstacle AABBs used strictly by waypoint pathing:
// - Fruit Table: center (0, 2.05), w=1.48, d=0.92 => x[-0.74..0.74], z[1.59..2.51]
// - Band Table:  center (0, -0.15), w=1.54, d=0.82 => x[-0.77..0.77], z[-0.56..0.26]
// - Bunker Wall: center (0, -2.05), w=1.62, d=0.22 => x[-0.81..0.81], z[-2.16..-1.94]
const FRUIT_TABLE_Z = 2.05;
const FRUIT_TABLE_Y = 0.88;
const BAND_TABLE_Z = -0.15;
const BAND_TABLE_Y = 0.84;
const WALL_Z = -2.05;
const SIDE_LEFT_X = -1.26;
const SIDE_RIGHT_X = 1.26;

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 24),
  new THREE.MeshStandardMaterial({ map: createTiledFloorTexture(), roughness: 0.72, metalness: 0.04 })
);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(floor);

const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(18, 10),
  new THREE.MeshStandardMaterial({ map: createBlueTarpTexture(), roughness: 0.82 })
);
backdrop.position.set(0, 4.3, -4.9); scene.add(backdrop);

const woodMain = new THREE.MeshStandardMaterial({ map: createWoodTexture('#a67042', '#6b4222'), roughness: 0.62 });
const woodDark = new THREE.MeshStandardMaterial({ map: createWoodTexture('#7c5230', '#4f321a'), roughness: 0.68 });
const metalMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.42, metalness: 0.55 });

function buildTable(width, height, depth, x, z, topMat = woodMain) {
  const grp = new THREE.Group(); grp.position.set(x, 0, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, depth), topMat);
  top.position.y = height; top.castShadow = true; top.receiveShadow = true; grp.add(top);
  const legGeo = new THREE.BoxGeometry(0.09, height - 0.04, 0.09);
  const dx = width / 2 - 0.11, dz = depth / 2 - 0.11;
  [[-dx, -dz], [dx, -dz], [-dx, dz], [dx, dz]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodDark);
    leg.position.set(lx, (height - 0.04) / 2, lz); leg.castShadow = true; leg.receiveShadow = true; grp.add(leg);
  });
  scene.add(grp);
}

// 1. Front Table (fruit)
buildTable(1.48, FRUIT_TABLE_Y, 0.92, 0, FRUIT_TABLE_Z);
const stand = new THREE.Mesh(
  new THREE.CylinderGeometry(0.21, 0.16, 0.24, 24),
  new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 })
);
stand.position.set(0, FRUIT_TABLE_Y + 0.16, FRUIT_TABLE_Z);
stand.castShadow = true; stand.receiveShadow = true;
scene.add(stand);

// Cute blue plastic stool off to the side
const stoolGrp = new THREE.Group(); stoolGrp.position.set(-1.72, 0, 1.35);
const sTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.38 }));
sTop.position.y = 0.38; sTop.castShadow = true; stoolGrp.add(sTop);
[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([lx, lz]) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.38, 0.065), new THREE.MeshStandardMaterial({ color: '#2563eb' }));
  leg.position.set(lx, 0.19, lz); leg.castShadow = true; stoolGrp.add(leg);
});
scene.add(stoolGrp);

// 2. Back Table (rubber bands)
buildTable(1.54, BAND_TABLE_Y, 0.82, 0, BAND_TABLE_Z, woodDark);
const trayGrp = new THREE.Group(); trayGrp.position.set(0, BAND_TABLE_Y + 0.05, BAND_TABLE_Z);
const trayBase = new THREE.Mesh(
  new THREE.CylinderGeometry(0.44, 0.36, 0.06, 20),
  new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.82 })
);
trayBase.receiveShadow = true; trayBase.castShadow = true; trayGrp.add(trayBase);
const bandShades = ['#22c55e', '#16a34a', '#4ade80', '#10b981', '#34d399'];
for (let i = 0; i < 36; i++) {
  const a = Math.random() * Math.PI * 2, d = Math.random() * 0.28;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.07 + Math.random() * 0.03, 0.013, 6, 16),
    new THREE.MeshStandardMaterial({ color: bandShades[i % bandShades.length], roughness: 0.55 })
  );
  ring.position.set(Math.cos(a) * d, 0.045 + (i / 36) * 0.1, Math.sin(a) * d);
  ring.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  ring.castShadow = true; trayGrp.add(ring);
}
scene.add(trayGrp);

// Signboard "DÂY THUN" mounted underneath the front edge of the rubber band table
const bandSignBoard = new THREE.Mesh(
  new THREE.BoxGeometry(1.12, 0.42, 0.045),
  [
    woodDark, woodDark, woodDark, woodDark,
    new THREE.MeshStandardMaterial({ map: createBandTableSignTexture(), roughness: 0.4 }),
    woodDark
  ]
);
bandSignBoard.position.set(0, BAND_TABLE_Y - 0.30, BAND_TABLE_Z + 0.37);
bandSignBoard.castShadow = true;
scene.add(bandSignBoard);

// 3. Protective Bunker Wall (height 1.24m so terrified eyes, helmet & trembling hands gripping top edge show clearly!)
const bunkerGrp = new THREE.Group(); bunkerGrp.position.set(0, 0, WALL_Z);
const wallMain = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.22, 0.22), new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 }));
wallMain.position.y = 0.61; wallMain.castShadow = true; wallMain.receiveShadow = true; bunkerGrp.add(wallMain);
const wallCap = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.11, 0.28), new THREE.MeshStandardMaterial({ map: createHazardStripeTexture(), roughness: 0.6 }));
wallCap.position.y = 1.24; wallCap.castShadow = true; bunkerGrp.add(wallCap);
const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.44), new THREE.MeshStandardMaterial({ map: createHazardSignTexture(), roughness: 0.5 }));
signMesh.position.set(0, 0.78, 0.115); bunkerGrp.add(signMesh);
[-0.81, 0.81].forEach((sx) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.32, 10), metalMat);
  post.position.set(sx, 0.66, 0); post.castShadow = true; bunkerGrp.add(post);
});
scene.add(bunkerGrp);

// 4. Backstage Curtain Doorway behind Bunker Wall (gift senders emerge from here & return after 10s!)
const BACK_CURTAIN_X = -0.18;
const BACK_CURTAIN_Z = -3.88;
function createBackCurtainTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#7f1d1d');
  g.addColorStop(0.18, '#b91c1c');
  g.addColorStop(0.32, '#691212');
  g.addColorStop(0.5, '#dc2626');
  g.addColorStop(0.68, '#7f1d1d');
  g.addColorStop(0.84, '#b91c1c');
  g.addColorStop(1.0, '#450a0a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  // Subtle woven velvet sheen + gold hem
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 488, 256, 18);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function createCurtainHeaderTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#450a0a';
  ctx.beginPath(); ctx.roundRect(6, 6, 500, 100, 18); ctx.fill();
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8; ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 44px Segoe UI, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('👑 CỬA ĐẠI GIA', 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const backCurtainGrp = new THREE.Group();
backCurtainGrp.position.set(BACK_CURTAIN_X, 0, BACK_CURTAIN_Z);
const backDoorVoid = new THREE.Mesh(
  new THREE.PlaneGeometry(1.48, 2.08),
  new THREE.MeshBasicMaterial({ color: '#0f172a' })
);
backDoorVoid.position.set(0, 1.04, -0.06);
backCurtainGrp.add(backDoorVoid);
const bcTex = createBackCurtainTexture();
const bcMat = new THREE.MeshStandardMaterial({ map: bcTex, roughness: 0.72 });
const backCurtainLeft = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.06, 0.08), bcMat);
backCurtainLeft.position.set(-0.39, 1.03, 0.04); backCurtainLeft.castShadow = true;
const backCurtainRight = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.06, 0.08), bcMat);
backCurtainRight.position.set(0.39, 1.03, 0.04); backCurtainRight.castShadow = true;
backCurtainGrp.add(backCurtainLeft, backCurtainRight);
const bcGoldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.6 });
const bcRod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.88, 12), bcGoldMat);
bcRod.rotation.z = Math.PI / 2; bcRod.position.set(0, 2.08, 0.08);
backCurtainGrp.add(bcRod);
[-0.82, 0.82].forEach((px) => {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.14, 0.14), bcGoldMat);
  pillar.position.set(px, 1.07, 0.02); pillar.castShadow = true;
  backCurtainGrp.add(pillar);
});
const bcSign = new THREE.Mesh(
  new THREE.PlaneGeometry(1.38, 0.30),
  new THREE.MeshBasicMaterial({ map: createCurtainHeaderTexture(), transparent: true })
);
bcSign.position.set(0, 2.30, 0.10);
backCurtainGrp.add(bcSign);
scene.add(backCurtainGrp);
let backCurtainOpenAmt = 0; // 0 = closed, 1 = parted open

// 5. Dedicated VIP TOP 1 Wall + Seat on the LEFT side (exact spot requested by streamer!)
// Top 1 sits permanently leaning against this wall until replaced by a new #1 donor!
const TOP1_SEAT_X = -1.86;
const TOP1_SEAT_Z = -2.62;
const TOP1_WALL_Z = -2.88;
const top1AreaGrp = new THREE.Group();
top1AreaGrp.position.set(TOP1_SEAT_X, 0, TOP1_WALL_Z);
// Concrete VIP wall panel matching studio bunker style with golden frame (height matches CỬA ĐẠI GIA!)
const top1WallBody = new THREE.Mesh(
  new THREE.BoxGeometry(1.06, 2.38, 0.18),
  new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 })
);
top1WallBody.position.set(0, 1.19, 0); top1WallBody.castShadow = true; top1WallBody.receiveShadow = true;
top1AreaGrp.add(top1WallBody);
const top1WallCap = new THREE.Mesh(
  new THREE.BoxGeometry(1.14, 0.10, 0.24),
  new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.55 })
);
top1WallCap.position.set(0, 2.41, 0); top1WallCap.castShadow = true;
top1AreaGrp.add(top1WallCap);

function createTop1WallSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 176;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#451a03';
  ctx.beginPath(); ctx.roundRect(8, 8, 496, 160, 24); ctx.fill();
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 12; ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 92px Segoe UI, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TOP 1', 256, 94);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const top1WallPlaque = new THREE.Mesh(
  new THREE.PlaneGeometry(0.92, 0.32),
  new THREE.MeshBasicMaterial({ map: createTop1WallSignTexture(), transparent: true })
);
top1WallPlaque.position.set(0, 2.12, 0.098);
top1AreaGrp.add(top1WallPlaque);
scene.add(top1AreaGrp);

const top1Cushion = new THREE.Group();
top1Cushion.position.set(TOP1_SEAT_X, 0, TOP1_SEAT_Z);
const cushionBase = new THREE.Mesh(
  new THREE.BoxGeometry(0.54, 0.08, 0.46),
  new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.45, metalness: 0.25 })
);
cushionBase.position.y = 0.04; cushionBase.receiveShadow = true; cushionBase.castShadow = true;
const cushionPad = new THREE.Mesh(
  new THREE.BoxGeometry(0.46, 0.05, 0.40),
  new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 })
);
cushionPad.position.y = 0.095; cushionPad.receiveShadow = true;
top1Cushion.add(cushionBase, cushionPad);
scene.add(top1Cushion);

// === MULTI-FRUIT DEFORMABLE PHYSICS MESH ===
const FRUIT_CENTER_Y = FRUIT_TABLE_Y + 0.28 + 0.28;
const fruitGroup = new THREE.Group();
fruitGroup.position.set(0, FRUIT_CENTER_Y, FRUIT_TABLE_Z);
scene.add(fruitGroup);

const fruitGeo = new THREE.SphereGeometry(1.0, 48, 36);
const fruitPosAttr = fruitGeo.attributes.position;
const fruitRest = new Float32Array(fruitPosAttr.count * 3);
for (let i = 0; i < fruitPosAttr.count; i++) {
  fruitRest[i * 3] = fruitPosAttr.getX(i);
  fruitRest[i * 3 + 1] = fruitPosAttr.getY(i);
  fruitRest[i * 3 + 2] = fruitPosAttr.getZ(i);
}

const fruitMat = new THREE.MeshStandardMaterial({
  map: fruitTextures.watermelon, roughness: 0.34, metalness: 0.03, emissive: '#000000', emissiveIntensity: 0
});
const fruitMesh = new THREE.Mesh(fruitGeo, fruitMat);
fruitMesh.castShadow = true; fruitMesh.receiveShadow = true;
fruitGroup.add(fruitMesh);

const stemMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.016, 0.028, 0.11, 8),
  new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.8 })
);
stemMesh.rotation.z = 0.32;
fruitGroup.add(stemMesh);

// Pineapple spiky leafy crown
const crownGrp = new THREE.Group();
const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.55 });
for (let i = 0; i < 12; i++) {
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26 + (i % 2) * 0.06, 5), leafMat);
  const a = (i / 12) * Math.PI * 2;
  leaf.position.set(Math.cos(a) * 0.05, 0.09, Math.sin(a) * 0.05);
  leaf.rotation.set(Math.sin(a) * 0.52, 0, -Math.cos(a) * 0.52);
  crownGrp.add(leaf);
}
crownGrp.visible = false;
fruitGroup.add(crownGrp);

// Zero floating 3D crack bars — high-tension stress uses smooth internal emissive glow, shake & dripping juice!

// Dynamic rubber band belt hugging the pinched fruit waist (openEnded=true so no cap-center vertex spikes out top!)
const beltGeo = new THREE.CylinderGeometry(1, 1, 1, 44, 18, true);
const beltPosAttr = beltGeo.attributes.position;
const beltRest = new Float32Array(beltPosAttr.count * 3);
for (let i = 0; i < beltPosAttr.count; i++) {
  beltRest[i * 3] = beltPosAttr.getX(i);
  beltRest[i * 3 + 1] = beltPosAttr.getY(i);
  beltRest[i * 3 + 2] = beltPosAttr.getZ(i);
}
const beltMesh = new THREE.Mesh(
  beltGeo,
  new THREE.MeshStandardMaterial({ map: createBandBeltTexture(), color: '#4ade80', roughness: 0.5 })
);
beltMesh.castShadow = true; beltMesh.receiveShadow = true; beltMesh.visible = false;
fruitGroup.add(beltMesh);

function applyFruitAppearance(type) {
  const cfg = FRUIT_CONFIG[type] || FRUIT_CONFIG.watermelon;
  currentFruitType = type in FRUIT_CONFIG ? type : 'watermelon';
  fruitMat.map = fruitTextures[currentFruitType];
  fruitMat.roughness = cfg.roughness;
  fruitMat.needsUpdate = true;
  stemMesh.visible = cfg.hasStem;
  stemMesh.material.color.set(cfg.stemColor);
  crownGrp.visible = cfg.hasCrown;

  hudFruitIcon.textContent = cfg.icon;
  hudTitleIcon.textContent = cfg.icon;
  hudTitleText.textContent = cfg.title;
  curtainIcon.textContent = `🧹${cfg.icon}`;
  renderFruitLineup(currentFruitType);

  // Reposition fruit neatly in stand
  fruitGroup.position.y = FRUIT_TABLE_Y + 0.24 + cfg.ry * 0.85;
  updateFruitPhysics(getTension(), melonWobble);
}

// Individual crisp 3D rounded rubber band rings (visible from VERY FIRST band #1 hugging flush into the groove!)
const MAX_INDIV_BANDS = 26;
const indivBandsGrp = new THREE.Group();
fruitGroup.add(indivBandsGrp);
const indivBandRings = [];
const ringColors = ['#22c55e', '#4ade80', '#16a34a', '#34d399', '#10b981', '#86efac'];
for (let i = 0; i < MAX_INDIV_BANDS; i++) {
  const mat = new THREE.MeshStandardMaterial({
    color: ringColors[i % ringColors.length],
    roughness: 0.38,
    metalness: 0.04
  });
  // Unit torus rotated flat horizontally; scaled dynamically to hug exact fruit profile!
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.048, 12, 48), mat);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = true;
  ring.visible = false;
  indivBandsGrp.add(ring);
  indivBandRings.push(ring);
}

// Animated snap-down ring when adding a rubber band
const snapRings = [];
function triggerBandSnapAnim(colorHex = '#4ade80') {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.055, 10, 40),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: '#16a34a', emissiveIntensity: 0.35, roughness: 0.35 })
  );
  mesh.rotation.x = Math.PI / 2;
  fruitGroup.add(mesh);
  snapRings.push({ mesh, progress: 0 });
}

function getFruitProfile(normY, theta, t, wobble) {
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  const baseSin = Math.sqrt(Math.max(0.0001, 1 - normY * normY));
  const hasAnyBand = displayBandCount >= 0.4;
  // Minimum visible indentation right from BAND #1 so every single rubber band visibly squeezes the fruit!
  const bandVisualT = hasAnyBand ? Math.max(0.11, t) : 0;
  const beltHalfNorm = hasAnyBand ? (0.042 + 0.21 * Math.pow(t, 0.78)) : 0.03;
  const g = Math.exp(-Math.pow(normY / (beltHalfNorm + 0.11), 2));
  // Real physics: tight rubber bands flatten/compress raised ribs inside the waist groove while top/bottom stay puffy!
  const ribFlatten = hasAnyBand ? (1 - 0.88 * Math.min(1, g * (0.75 + 0.4 * bandVisualT))) : 1;
  const rib = cfg.ribAmp ? 1 + Math.abs(Math.sin(theta * 5)) * cfg.ribAmp * ribFlatten : 1;
  const pinchStrength = hasAnyBand ? (0.09 + 0.39 * Math.pow(t, 0.92)) : 0;
  const pinch = 1 - pinchStrength * g;
  const bulge = 1 + 0.22 * Math.pow(bandVisualT, 1.02) * (1 - g);
  const pulse = 1 + wobble * (g * 0.08 - (1 - g) * 0.048);
  const r = cfg.rx * rib * baseSin * pinch * bulge * pulse;
  const yScale = 1 + 0.14 * Math.pow(bandVisualT, 1.02) + wobble * -0.04;
  const y = normY * cfg.ry * yScale;
  return { r, y, beltHalfNorm, g, bandVisualT };
}

function getFruitMaxRadiusAtY(normY, t, wobble) {
  // Peak outer envelope across all ribs (|sin(theta*5)| = 1 at theta = PI/10) so bands NEVER clip into ANY rib!
  return getFruitProfile(normY, Math.PI / 10, t, wobble);
}

function updateFruitPhysics(t, wobble) {
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  for (let i = 0; i < fruitPosAttr.count; i++) {
    const ox = fruitRest[i * 3], oy = fruitRest[i * 3 + 1], oz = fruitRest[i * 3 + 2];
    const radialRest = Math.sqrt(ox * ox + oz * oz);
    const theta = Math.atan2(oz, ox);
    const prof = getFruitProfile(oy, theta, t, wobble);
    const s = radialRest > 0.0001 ? prof.r / radialRest : 0;
    fruitPosAttr.setXYZ(i, ox * s, prof.y, oz * s);
  }
  fruitPosAttr.needsUpdate = true;
  fruitGeo.computeVertexNormals();

  const bandVisualT = displayBandCount >= 0.4 ? Math.max(0.11, t) : 0;
  const topY = cfg.ry * (1 + 0.14 * Math.pow(bandVisualT, 1.02) + wobble * -0.04);
  stemMesh.position.y = topY + 0.02;
  crownGrp.position.y = topY - 0.02;

  const bandCountInt = Math.floor(displayBandCount + 0.1);
  const beltHalfNorm = 0.042 + 0.21 * Math.pow(t, 0.78);

  // 1. Thick sculpted collar for piled-up bands (>= 16), hugging PEAK outer rib envelope flush (ZERO clipping into ribs, ZERO flapping wings!)
  if (bandCountInt < 16) {
    beltMesh.visible = false;
  } else {
    beltMesh.visible = true;
    const grow = Math.min(1, (bandCountInt - 16) / 60);
    const thickness = (0.010 + 0.044 * Math.pow(t, 0.85)) * grow;
    for (let i = 0; i < beltPosAttr.count; i++) {
      const ox = beltRest[i * 3], oy = beltRest[i * 3 + 1], oz = beltRest[i * 3 + 2];
      const theta = Math.atan2(oz, ox);
      const normY = oy * 2 * beltHalfNorm;
      const prof = getFruitProfile(normY, theta, t, wobble);
      const peakProf = getFruitMaxRadiusAtY(normY, t, wobble);
      const radialLen = Math.sqrt(ox * ox + oz * oz);
      // Smooth sine dome closes cleanly at edges while outer body stays cleanly ABOVE peak ribs!
      const vNorm = oy + 0.5;
      const smoothDome = Math.sin(vNorm * Math.PI);
      const ridge = 1 + Math.sin(vNorm * Math.PI * 16) * 0.045;
      // Blend from inner groove edge (flush inside skin) to outer peak rib + thickness
      const baseR = prof.r * (1 - smoothDome) + peakProf.r * smoothDome;
      const targetR = baseR + (0.008 + thickness) * Math.pow(smoothDome, 0.42) * ridge - 0.002 * (1 - smoothDome);
      if (radialLen > 0.001) {
        beltPosAttr.setXYZ(i, (ox / radialLen) * targetR, prof.y, (oz / radialLen) * targetR);
      }
    }
    beltPosAttr.needsUpdate = true;
    beltGeo.computeVertexNormals();
  }

  // 2. Real crisp rounded 3D individual torus bands hugging OUTER peak rib envelope cleanly on ALL 5 fruits!
  const visibleRings = bandCountInt < 1 ? 0 : Math.min(MAX_INDIV_BANDS, bandCountInt < 24 ? bandCountInt : MAX_INDIV_BANDS);
  const spreadSpan = bandCountInt < 24
    ? Math.min(0.11, Math.max(0.0, (bandCountInt - 1) * 0.0085))
    : beltHalfNorm * 1.88;
  for (let i = 0; i < MAX_INDIV_BANDS; i++) {
    const ring = indivBandRings[i];
    if (i >= visibleRings) {
      ring.visible = false;
      continue;
    }
    ring.visible = true;
    const frac = visibleRings === 1 ? 0 : (i / (visibleRings - 1)) - 0.5;
    const normY = frac * spreadSpan;
    const peakProf = getFruitMaxRadiusAtY(normY, t, wobble);
    // Keep ring center cleanly OUTSIDE peak rib surface (+0.005) — NEVER buried inside pumpkin/coconut/melon!
    const outerBoost = bandCountInt < 16 ? 0.005 : 0.011 + 0.036 * Math.pow(t, 0.85) * Math.cos(frac * Math.PI);
    const ringR = peakProf.r + outerBoost;
    ring.position.set(0, peakProf.y, 0);
    // Keep horizontal tilt subtle so rings never dip diagonally through pumpkin ridges
    ring.rotation.x = Math.PI / 2 + Math.sin(i * 2.3) * 0.018;
    ring.rotation.y = Math.cos(i * 1.7) * 0.018;
    ring.scale.set(ringR, ringR, Math.max(0.65, 0.95 - bandCountInt * 0.00018));
  }

  if (t > 0.68) {
    const danger = (t - 0.68) / 0.32;
    const pulse = (Math.sin(performance.now() * (0.012 + danger * 0.025)) + 1) * 0.5;
    fruitMat.emissive.set(cfg.juiceColor);
    fruitMat.emissiveIntensity = danger * 0.26 * (0.55 + pulse * 0.6);
    warnGlowLight.color.set(cfg.juiceColor);
    warnGlowLight.intensity = danger * (1.2 + pulse * 1.6);
    if (t > 0.82) {
      const vib = (t - 0.82) * 0.085;
      fruitMesh.position.set((Math.random() - 0.5) * vib, (Math.random() - 0.5) * vib * 0.5, (Math.random() - 0.5) * vib);
      beltMesh.position.copy(fruitMesh.position);
      indivBandsGrp.position.copy(fruitMesh.position);
    } else {
      fruitMesh.position.set(0, 0, 0); beltMesh.position.set(0, 0, 0); indivBandsGrp.position.set(0, 0, 0);
    }
  } else {
    fruitMat.emissiveIntensity = 0; warnGlowLight.intensity = 0;
    fruitMesh.position.set(0, 0, 0); beltMesh.position.set(0, 0, 0); indivBandsGrp.position.set(0, 0, 0);
  }
}

// === LIVE ANIMATED 512x512 FACE (BLINKING, PUPIL TRACKING, HAPPY CHEER, TREMBLING MOUTH!) ===
let currentFaceMood = 'normal';
const bubbleTexFear = createFearBubbleTexture('fear');
const bubbleTexYeah = createFearBubbleTexture('yeah');
const bubbleTexHaha = createFearBubbleTexture('haha');
const liveFaceCanvas = document.createElement('canvas');
liveFaceCanvas.width = 512; liveFaceCanvas.height = 512;
const liveFaceCtx = liveFaceCanvas.getContext('2d');
const liveFaceTex = new THREE.CanvasTexture(liveFaceCanvas);
liveFaceTex.colorSpace = THREE.SRGBColorSpace;
let blinkTimer = 2.4;
let blinkAmt = 0; // 0 = open, 1 = closed
let lastFaceRedraw = 0;

function redrawLiveFace(nowMs) {
  const ctx = liveFaceCtx;
  const mood = currentFaceMood;
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  ctx.clearRect(0, 0, 512, 512);

  // Rosy soft cheeks
  const cheekAlpha = mood === 'happy' ? 0.62 : 0.44;
  ctx.fillStyle = `rgba(251, 113, 133, ${cheekAlpha})`;
  ctx.beginPath(); ctx.ellipse(104, 308, 48, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(408, 308, 48, 28, 0, 0, Math.PI * 2); ctx.fill();

  // Soft cute button nose with highlight
  ctx.fillStyle = '#e09f7d';
  ctx.beginPath(); ctx.ellipse(256, 286, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.ellipse(252, 281, 6, 4, 0, 0, Math.PI * 2); ctx.fill();

  const eyeOpen = Math.max(0.08, 1 - blinkAmt);
  const gazeX = mood === 'terrified' ? Math.sin(nowMs * 0.024) * 14 : Math.sin(nowMs * 0.0018) * 6;
  const gazeY = (phase === 'WALK_TO_MELON' || phase === 'WRAP_BAND' || phase === 'PEEK_AT_MELON') ? 10 : 0;

  const drawGlossyEye = (ex, ey, rx, ry, irisColor = '#2563eb', pupilScale = 1.0) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(1, eyeOpen);
    // Crisp sclera
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Clip iris + pupil inside eye socket
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, rx - 5, ry - 5, 0, 0, Math.PI * 2); ctx.clip();
    const ig = ctx.createRadialGradient(gazeX, gazeY + 8, 4, gazeX, gazeY, rx * 0.72);
    ig.addColorStop(0, '#1e3a8a'); ig.addColorStop(0.55, irisColor); ig.addColorStop(1, '#60a5fa');
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.ellipse(gazeX, gazeY + 4, rx * 0.62 * pupilScale, ry * 0.66 * pupilScale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.ellipse(gazeX, gazeY + 4, rx * 0.34 * pupilScale, ry * 0.36 * pupilScale, 0, 0, Math.PI * 2); ctx.fill();
    // Dual anime catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(gazeX - 14, gazeY - 16, 13, 15, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gazeX + 13, gazeY + 18, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Thick cute upper eyelash arc
    ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, -4, rx + 2, ry - 2, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    ctx.restore();
  };

  if (mood === 'normal') {
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(114, 168); ctx.quadraticCurveTo(164, 140, 214, 160); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(298, 160); ctx.quadraticCurveTo(348, 140, 398, 168); ctx.stroke();
    drawGlossyEye(164, 232, 46, 52, '#2563eb', 1.0);
    drawGlossyEye(348, 232, 46, 52, '#2563eb', 1.0);
    // Warm cheerful smile with slight breathing bob
    const sm = 46 + Math.sin(nowMs * 0.004) * 4;
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(256, 336, sm, 0.14 * Math.PI, 0.86 * Math.PI); ctx.stroke();
  } else if (mood === 'happy') {
    // JOYFUL "YEAH! YEAH!" cheering starry eyes & giant laughing mouth!
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(110, 152); ctx.quadraticCurveTo(164, 118, 218, 144); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(294, 144); ctx.quadraticCurveTo(348, 118, 402, 152); ctx.stroke();
    // Sparkling happy ^ ^ eyes!
    ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 18; ctx.lineCap = 'round';
    [164, 348].forEach((ex) => {
      ctx.beginPath(); ctx.arc(ex, 242, 38, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    });
    // Little golden stars near cheeks
    ctx.fillStyle = '#fde047';
    [[64, 214], [448, 214]].forEach(([sx, sy]) => {
      const sc = 0.8 + Math.sin(nowMs * 0.015) * 0.25;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(sc, sc);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? 22 : 9;
        const aa = (i / 8) * Math.PI * 2;
        i === 0 ? ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    });
    // Giant open shouting mouth cheering!
    const mouthOpen = 48 + Math.sin(nowMs * 0.024) * 14;
    ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(256, 336, 72, 0.04 * Math.PI, 0.96 * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Tongue
    ctx.fillStyle = '#fb7185';
    ctx.beginPath(); ctx.ellipse(256, 358 + mouthOpen * 0.32, 36, 20, 0, 0, Math.PI * 2); ctx.fill();
    // Bright top teeth
    ctx.fillStyle = '#ffffff'; ctx.fillRect(204, 344, 104, 18);
  } else if (mood === 'nervous') {
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(106, 186); ctx.lineTo(212, 148); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(300, 148); ctx.lineTo(406, 186); ctx.stroke();
    drawGlossyEye(164, 236, 48, 54, '#0284c7', 0.65);
    drawGlossyEye(348, 236, 48, 54, '#0284c7', 0.65);
    const wv = Math.sin(nowMs * 0.028) * 10;
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(186, 366);
    ctx.quadraticCurveTo(222, 346 + wv, 256, 366);
    ctx.quadraticCurveTo(290, 386 - wv, 326, 366);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(432, 128 + Math.sin(nowMs * 0.01) * 10);
    ctx.quadraticCurveTo(464, 182, 432, 198); ctx.quadraticCurveTo(400, 182, 432, 128 + Math.sin(nowMs * 0.01) * 10); ctx.fill();
  } else if (mood === 'terrified') {
    ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(96, 168); ctx.lineTo(208, 120); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(304, 120); ctx.lineTo(416, 168); ctx.stroke();
    drawGlossyEye(160, 228, 52, 60, '#38bdf8', 0.42);
    drawGlossyEye(352, 228, 52, 60, '#38bdf8', 0.42);
    // Shivering screaming O-mouth with teeth!
    const jx = Math.sin(nowMs * 0.055) * 6;
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(256 + jx, 372, 54, 60 + Math.sin(nowMs * 0.03) * 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(216 + jx, 318, 80, 18);
    // Multiple animated blue sweat drops
    ctx.fillStyle = '#38bdf8';
    [[64, 118], [446, 108], [468, 206]].forEach(([sx, sy], idx) => {
      const dy = ((nowMs * 0.06 + idx * 40) % 28);
      ctx.beginPath(); ctx.moveTo(sx, sy + dy); ctx.quadraticCurveTo(sx + 20, sy + dy + 36, sx, sy + dy + 46); ctx.quadraticCurveTo(sx - 20, sy + dy + 36, sx, sy + dy); ctx.fill();
    });
  } else if (mood === 'splatted') {
    ctx.fillStyle = cfg.juiceColor; ctx.globalAlpha = 0.88;
    [[256, 256, 134], [124, 174, 72], [396, 192, 82], [156, 384, 78], [364, 374, 70]].forEach(([px, py, pr]) => {
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillRect(116, 192, 26, 190); ctx.fillRect(236, 240, 30, 224); ctx.fillRect(368, 204, 24, 176);
    ctx.globalAlpha = 1;
    // Spinning dizzy spiral X eyes
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 18; ctx.lineCap = 'round';
    [[164, 232], [348, 232]].forEach(([ex, ey]) => {
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(nowMs * 0.008);
      ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke();
      ctx.restore();
    });
    // Stuck seeds
    ctx.fillStyle = cfg.seedColor;
    [[128, 156, 0.4], [392, 172, -0.5], [296, 312, 0.9], [144, 348, -0.2], [232, 120, 0.2]].forEach(([sx, sy, rot]) => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.ellipse(256, 392, 46, 28, 0, 0, Math.PI * 2); ctx.fill();
  }
  liveFaceTex.needsUpdate = true;
}

function createPlaidShirtTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // Base warm charcoal-grey flannel matching EVISU reference!
  ctx.fillStyle = '#323438';
  ctx.fillRect(0, 0, 512, 512);

  // Soft brushed flannel plaid repeat (4 cells across 512px)
  const step = 128;
  for (let i = 0; i < 512; i += step) {
    // Deep black-charcoal outer squares
    ctx.fillStyle = 'rgba(20, 21, 24, 0.72)';
    ctx.fillRect(i, 0, 50, 512);
    ctx.fillRect(0, i, 512, 50);
    // Medium slate-grey crossbands
    ctx.fillStyle = 'rgba(116, 118, 118, 0.42)';
    ctx.fillRect(i + 56, 0, 26, 512);
    ctx.fillRect(0, i + 56, 512, 26);
    // Warm honey-gold/ochre signature stripes
    ctx.fillStyle = 'rgba(222, 162, 72, 0.56)';
    ctx.fillRect(i + 88, 0, 18, 512);
    ctx.fillRect(0, i + 88, 512, 18);
    // Soft cream center pinstripe highlight
    ctx.fillStyle = 'rgba(242, 224, 185, 0.48)';
    ctx.fillRect(i + 94, 0, 6, 512);
    ctx.fillRect(0, i + 94, 512, 6);
    // Subtle dark thin center line
    ctx.fillStyle = 'rgba(25, 25, 28, 0.55)';
    ctx.fillRect(i + 24, 0, 4, 512);
    ctx.fillRect(0, i + 24, 512, 4);
  }
  // Brushed flannel grain texture
  for (let y = 0; y < 512; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, 512, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEvisuRedSeagullTexture() {
  const c = document.createElement('canvas'); c.width = 160; c.height = 100;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 160, 100);
  // Iconic EVISU hand-painted red seagull wave logo on right chest
  ctx.strokeStyle = '#ef2b24';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 68);
  ctx.quadraticCurveTo(50, 16, 80, 56);
  ctx.quadraticCurveTo(110, 18, 138, 66);
  ctx.stroke();
  // Subtle highlight stroke
  ctx.strokeStyle = '#ff6b61';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(30, 56);
  ctx.quadraticCurveTo(52, 22, 78, 48);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEvisuBackDarumaTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Swirling white cloud halo behind Daruma
  ctx.fillStyle = '#e7e5e0';
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 8;
  [[130, 210, 58], [382, 200, 62], [110, 310, 52], [400, 300, 56], [190, 145, 56], [330, 145, 56]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  // Top gold coin emblem
  ctx.fillStyle = '#eab308'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(286, 108, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeRect(272, 94, 28, 28);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath(); ctx.arc(198, 118, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Main red Daruma / samurai body shell
  ctx.fillStyle = '#d93829'; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(256, 268, 134, 142, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Bright gold upper headband & rim
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.ellipse(256, 152, 86, 22, -0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Fierce sky-blue inner Daruma face
  ctx.fillStyle = '#60b6e5'; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(256, 258, 96, 86, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Bold angled samurai eyebrows
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 18; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(176, 206); ctx.lineTo(242, 232); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(336, 206); ctx.lineTo(270, 232); ctx.stroke();

  // Fierce wide staring eyes
  [[208, 254], [304, 254]].forEach(([ex, ey]) => {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(ex, ey, 26, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(ex, ey + 2, 10, 0, Math.PI * 2); ctx.fill();
  });

  // Dramatic gold beard / jaw accent
  ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(256, 336, 76, 0.1 * Math.PI, 0.9 * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Crossed katana swords framing bottom
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 18; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(112, 368); ctx.quadraticCurveTo(256, 326, 396, 378); ctx.stroke();
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(118, 362); ctx.quadraticCurveTo(256, 320, 390, 372); ctx.stroke();

  // Bold "EVISU" wordmark underneath
  ctx.font = '900 72px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 14;
  ctx.strokeText('EVISU', 256, 448);
  ctx.fillStyle = '#dc2626';
  ctx.fillText('EVISU', 256, 448);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPocSideLogoTexture() {
  const c = document.createElement('canvas'); c.width = 160; c.height = 80;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 160, 80);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 54px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('poc', 80, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEvisuJeansPatchTexture(variant) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  if (variant === 'skull') {
    ctx.fillStyle = '#18181b'; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(64, 60, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(64, 52, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(54, 50, 7, 0, Math.PI * 2); ctx.arc(74, 50, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = '900 22px Segoe UI, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('EVISU', 64, 102);
  } else if (variant === 'kabuki') {
    ctx.fillStyle = '#1d4ed8'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(64, 64, 42, 52, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(46, 52, 16, 0, Math.PI * 2); ctx.arc(82, 52, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(46, 56, 7, 0, Math.PI * 2); ctx.arc(82, 56, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(42, 82, 44, 10);
  } else {
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(64, 64, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(64, 64, 24, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlackJeansTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Washed charcoal-black distressed denim
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#222429');
  g.addColorStop(0.5, '#3d4047');
  g.addColorStop(1, '#222429');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 1.5);
  }
  // White ripped distressed thread slashes on knees/thighs
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 4;
  [[92, 138, 152, 142], [96, 148, 146, 149], [100, 198, 140, 196]].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Shared EVISU & POC textures/materials (reused cleanly across Hero + Gift-Sender NPCs!)
const SHARED_SKIN_MAT = new THREE.MeshStandardMaterial({ color: '#f8d2b8', roughness: 0.55 });
const SHARED_PLAID_TEX = createPlaidShirtTexture();
const SHARED_POCKET_TEX = SHARED_PLAID_TEX.clone();
SHARED_POCKET_TEX.needsUpdate = true;
SHARED_POCKET_TEX.rotation = Math.PI / 4;
SHARED_POCKET_TEX.center.set(0.5, 0.5);
const SHARED_SHIRT_MAT = new THREE.MeshStandardMaterial({ map: SHARED_PLAID_TEX, roughness: 0.74 });
const SHARED_POCKET_MAT = new THREE.MeshStandardMaterial({ map: SHARED_POCKET_TEX, roughness: 0.74 });
const SHARED_JEANS_MAT = new THREE.MeshStandardMaterial({ map: createBlackJeansTexture(), roughness: 0.76 });
const SHARED_SNEAKER_MAT = new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.34, metalness: 0.14 });
const SHARED_SOLE_MAT = new THREE.MeshStandardMaterial({ color: '#24262b', roughness: 0.55 });
const SHARED_PATCH_SKULL_TEX = createEvisuJeansPatchTexture('skull');
const SHARED_PATCH_KABUKI_TEX = createEvisuJeansPatchTexture('kabuki');
const SHARED_PATCH_MINI_TEX = createEvisuJeansPatchTexture('mini');
const SHARED_SEAGULL_TEX = createEvisuRedSeagullTexture();
const SHARED_BACK_DARUMA_TEX = createEvisuBackDarumaTexture();
const SHARED_POC_TEX = createPocSideLogoTexture();
const SHARED_HELMET_MAT = new THREE.MeshStandardMaterial({ color: '#1c1d21', roughness: 0.24, metalness: 0.26 });
const SHARED_HAIR_MAT = new THREE.MeshStandardMaterial({ color: '#1b191d', roughness: 0.78 });

function buildEvisuOutfitFigure({ faceTex, scale = 1.0, includeExtras = false }) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);
  const body = new THREE.Group();
  root.add(body);

  const skinMat = SHARED_SKIN_MAT;
  const shirtMat = SHARED_SHIRT_MAT;
  const pocketMat = SHARED_POCKET_MAT;
  const jeansMat = SHARED_JEANS_MAT;
  const sneakerMat = SHARED_SNEAKER_MAT;
  const soleMat = SHARED_SOLE_MAT;

  const makeLeg = (sx) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.14, 0.58, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.34, 6, 12), jeansMat);
    thigh.position.y = -0.24; thigh.castShadow = true; pivot.add(thigh);

    if (sx === -1) {
      const pSkull = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.095), new THREE.MeshBasicMaterial({ map: SHARED_PATCH_SKULL_TEX, transparent: true }));
      pSkull.position.set(0, -0.14, 0.092);
      pivot.add(pSkull);
    } else {
      const pMini = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068), new THREE.MeshBasicMaterial({ map: SHARED_PATCH_MINI_TEX, transparent: true }));
      pMini.position.set(-0.02, -0.05, 0.092);
      pivot.add(pMini);
      const pKabuki = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.095), new THREE.MeshBasicMaterial({ map: SHARED_PATCH_KABUKI_TEX, transparent: true }));
      pKabuki.position.set(0.015, -0.155, 0.092);
      pivot.add(pKabuki);
    }

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.105, 0.255), sneakerMat);
    shoe.position.set(0, -0.515, 0.048); shoe.castShadow = true; pivot.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.042, 0.268), soleMat);
    sole.position.set(0, -0.562, 0.05); pivot.add(sole);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.245, 0.34, 10, 20), shirtMat);
  torso.position.y = 0.89; torso.castShadow = true; body.add(torso);

  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.48, 0.016),
    new THREE.MeshStandardMaterial({ color: '#1e2024', roughness: 0.72 })
  );
  placket.position.set(0, 0.89, 0.244); body.add(placket);
  [-0.088, 0.088].forEach((cx) => {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.062, 0.05), shirtMat);
    collar.position.set(cx, 1.15, 0.17); collar.rotation.z = cx < 0 ? 0.34 : -0.34; body.add(collar);
  });
  [1.06, 0.96, 0.86, 0.76, 0.67].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), new THREE.MeshBasicMaterial({ color: '#0f1012' }));
    btn.position.set(0, by, 0.256); body.add(btn);
  });

  const seagull = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.07),
    new THREE.MeshBasicMaterial({ map: SHARED_SEAGULL_TEX, transparent: true })
  );
  seagull.position.set(-0.125, 1.03, 0.248);
  body.add(seagull);

  const chestPocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.018), pocketMat);
  chestPocket.position.set(0.125, 0.97, 0.242);
  body.add(chestPocket);

  const backGraphic = new THREE.Mesh(
    new THREE.PlaneGeometry(0.37, 0.37),
    new THREE.MeshBasicMaterial({ map: SHARED_BACK_DARUMA_TEX, transparent: true })
  );
  backGraphic.position.set(0, 0.90, -0.252);
  backGraphic.rotation.y = Math.PI;
  body.add(backGraphic);

  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  body.add(head);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.305, 30, 22), skinMat);
  headSphere.castShadow = true; head.add(headSphere);

  [-0.30, 0.30].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), skinMat);
    ear.position.set(ex, -0.02, 0); head.add(ear);
  });

  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true });
  const faceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(includeExtras ? 0.49 : 0.47, includeExtras ? 0.47 : 0.47),
    faceMat
  );
  faceMesh.position.set(0, -0.015, 0.309);
  head.add(faceMesh);

  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.307, 18, 14, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.35, Math.PI * 0.42), SHARED_HAIR_MAT);
  backHair.rotation.y = Math.PI; head.add(backHair);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.338, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.50), SHARED_HELMET_MAT);
  helmet.position.y = 0.11; helmet.castShadow = true; head.add(helmet);

  const ventMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
  [-0.10, 0, 0.10].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.02, 0.18), ventMat);
    vent.position.set(vx, 0.425, 0.0); vent.rotation.x = 0.15;
    head.add(vent);
  });

  [-1, 1].forEach((side) => {
    const logo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.07),
      new THREE.MeshBasicMaterial({ map: SHARED_POC_TEX, transparent: true })
    );
    logo.position.set(side * 0.328, 0.205, -0.02);
    logo.rotation.y = side * (Math.PI / 2 - 0.12);
    head.add(logo);
  });

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.352, 22, 12, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.34, Math.PI * 0.16),
    new THREE.MeshStandardMaterial({ color: '#14171c', roughness: 0.12, metalness: 0.6, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  visor.position.set(0, 0.125, 0.02);
  visor.rotation.y = Math.PI / 2;
  head.add(visor);

  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.014, 8, 22, Math.PI), new THREE.MeshStandardMaterial({ color: '#111827' }));
  strap.rotation.z = Math.PI; strap.position.set(0, -0.03, 0.06); head.add(strap);
  const rearDial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), new THREE.MeshStandardMaterial({ color: '#27272a' }));
  rearDial.rotation.x = Math.PI / 2; rearDial.position.set(0, 0.08, -0.325); head.add(rearDial);

  const makeArm = (sx) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.295, 1.07, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.073, 0.28, 6, 12), shirtMat);
    upper.position.y = -0.17; upper.castShadow = true; shoulder.add(upper);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.048, 12), new THREE.MeshStandardMaterial({ color: '#2b2d32', roughness: 0.72 }));
    cuff.position.y = -0.32; shoulder.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 12), skinMat);
    hand.position.y = -0.39; hand.castShadow = true; shoulder.add(hand);
    return { shoulder, hand };
  };
  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);
  body.add(leftArmRig.shoulder, rightArmRig.shoulder);

  let helmetRind = null, helmetFlesh = null, fearBubble = null, shirtSplat = null;
  if (includeExtras) {
    helmetRind = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.07, 0.15),
      new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.4 })
    );
    helmetRind.position.set(0.15, 0.39, 0.11); helmetRind.rotation.set(0.2, 0.4, -0.35);
    helmetFlesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.13), new THREE.MeshStandardMaterial({ color: '#ef4444' }));
    helmetFlesh.position.y = -0.04; helmetRind.add(helmetFlesh);
    helmetRind.visible = false; head.add(helmetRind);

    fearBubble = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.37),
      new THREE.MeshBasicMaterial({ map: bubbleTexFear, transparent: true, side: THREE.DoubleSide })
    );
    fearBubble.position.set(0, 0.68, 0.12);
    fearBubble.visible = false;
    head.add(fearBubble);

    shirtSplat = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 16),
      new THREE.MeshBasicMaterial({ color: '#dc2626' })
    );
    shirtSplat.position.set(0.03, 0.9, 0.258); shirtSplat.visible = false;
    body.add(shirtSplat);
  }

  scene.add(root);
  return {
    root, body, head,
    leftArm: leftArmRig.shoulder, rightArm: rightArmRig.shoulder,
    leftHand: leftArmRig.hand, rightHand: rightArmRig.hand,
    leftLeg, rightLeg, faceMat, helmetRind, helmetFlesh, shirtSplat, fearBubble
  };
}

function buildCharacter() {
  return buildEvisuOutfitFigure({ faceTex: liveFaceTex, scale: 1.0, includeExtras: true });
}

const char = buildCharacter();

// === FLOATING NAMEPLATE & AVATAR FACE HELPERS FOR NPCS ===
function createNameplateSprite(rawText, borderColor = '#22d3ee', badgePrefix = '') {
  const label = `${badgePrefix}${String(rawText || 'Khán giả').trim().slice(0, 18)}`;
  const c = document.createElement('canvas'); c.width = 360; c.height = 88;
  const ctx = c.getContext('2d');
  ctx.font = '900 32px Segoe UI, sans-serif';
  const tw = Math.min(300, Math.max(90, ctx.measureText(label).width));
  const pw = tw + 48;
  const px = (360 - pw) / 2;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(px, 14, pw, 60, 30); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 180, 45, tw + 12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 14;
  sprite.scale.set(1.08, 0.265, 1);
  return { sprite, tex };
}

function createGiftNameplateBundle(nickname, avatarUrl, borderColor = '#fbbf24') {
  const label = String(nickname || 'Đại Gia').trim().slice(0, 14);
  const c = document.createElement('canvas'); c.width = 430; c.height = 186;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let disposed = false;

  const palette = ['#f43f5e', '#f97316', '#eab308', '#10b981', '#0ea5e9', '#8b5cf6', '#ec4899'];
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) | 0;
  const bg = palette[Math.abs(hash) % palette.length];
  const initial = (label.charAt(0) || 'K').toUpperCase();

  const drawBadge = (imgEl = null) => {
    if (disposed) return;
    ctx.clearRect(0, 0, c.width, c.height);
    // HUGE DOUBLE-SIZE circular avatar on TOP centered (r=62 => 124px diameter!)
    const ax = c.width / 2, ay = 68, ar = 60;
    ctx.save();
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
    if (imgEl) {
      const asp = imgEl.width / Math.max(1, imgEl.height);
      let sw = imgEl.width, sh = imgEl.height, sx = 0, sy = 0;
      if (asp > 1) { sw = imgEl.height; sx = (imgEl.width - sw) / 2; }
      else { sh = imgEl.width; sy = (imgEl.height - sh) / 2; }
      ctx.drawImage(imgEl, sx, sy, sw, sh, ax - ar, ay - ar, ar * 2, ar * 2);
    } else {
      const g = ctx.createRadialGradient(ax - 14, ay - 16, 8, ax, ay, ar);
      g.addColorStop(0, '#fef08a'); g.addColorStop(0.42, bg); g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g; ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 66px Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(initial, ax, ay + 4);
    }
    ctx.restore();
    ctx.strokeStyle = borderColor; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();

    // Compact rounded name pill tucked directly beneath the giant avatar!
    ctx.font = '900 32px Segoe UI, sans-serif';
    const textW = Math.min(340, Math.max(110, ctx.measureText(label).width));
    const pillW = textW + 44;
    const px = (c.width - pillW) / 2;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect(px, 122, pillW, 56, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, c.width / 2, 151, textW + 12);
    tex.needsUpdate = true;
  };
  drawBadge(null);

  if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => drawBadge(img);
    img.src = `/api/avatar-proxy?url=${encodeURIComponent(avatarUrl)}`;
  }

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 15;
  sprite.scale.set(1.16, 0.48, 1);
  return {
    sprite, tex,
    dispose() { disposed = true; tex.dispose(); mat.dispose(); }
  };
}

function createNpcMoodFaceBundle() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let lastMood = '';
  let lastSplat = '';

  const redraw = (mood = 'peek', splatColor = '') => {
    if (mood === lastMood && splatColor === lastSplat) return;
    lastMood = mood; lastSplat = splatColor;
    ctx.clearRect(0, 0, 256, 256);

    // Rosy cheeks
    ctx.fillStyle = mood === 'laugh' || mood === 'yeah' ? 'rgba(251, 113, 133, 0.62)' : 'rgba(251, 113, 133, 0.42)';
    ctx.beginPath(); ctx.ellipse(54, 154, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(202, 154, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
    // Cute nose
    ctx.fillStyle = '#e09f7d';
    ctx.beginPath(); ctx.arc(128, 144, 7, 0, Math.PI * 2); ctx.fill();

    if (mood === 'peek') {
      // ALWAYS terrified gaping-mouth expression ("há hốc mồm và mắt mở to")!
      ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(46, 92); ctx.lineTo(106, 60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(150, 60); ctx.lineTo(210, 92); ctx.stroke();
      [84, 172].forEach((ex) => {
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(ex, 114, 28, 33, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Tiny shocked terrified pupils!
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(ex, 116, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex - 2, 112, 2.2, 0, Math.PI * 2); ctx.fill();
      });
      // Wide open gaping O-mouth screaming/gasping ("há hốc mồm")!
      ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(128, 188, 32, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(106, 152, 44, 10);
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.ellipse(128, 212, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
      // Scared blue sweat drops
      ctx.fillStyle = '#38bdf8';
      [[220, 56], [38, 66]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 13, sy + 24, sx, sy + 32); ctx.quadraticCurveTo(sx - 13, sy + 24, sx, sy); ctx.fill();
      });
    } else if (mood === 'yeah') {
      // Joyful celebrating ^ ^ eyes + giant open cheer mouth!
      ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      [84, 172].forEach((ex) => {
        ctx.beginPath(); ctx.arc(ex, 122, 20, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      });
      ctx.fillStyle = '#fde047';
      [[34, 108], [222, 108]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(128, 168, 36, 0.04 * Math.PI, 0.96 * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(102, 172, 52, 9);
    } else if (mood === 'laugh') {
      // Hilarious belly-laugh > < squeezing eyes + tears of joy + roaring open mouth!
      ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      // > eye
      ctx.beginPath(); ctx.moveTo(62, 102); ctx.lineTo(100, 120); ctx.lineTo(62, 136); ctx.stroke();
      // < eye
      ctx.beginPath(); ctx.moveTo(194, 102); ctx.lineTo(156, 120); ctx.lineTo(194, 136); ctx.stroke();
      // Tears of joy
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(48, 136, 11, 7, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(208, 136, 11, 7, 0.4, 0, Math.PI * 2); ctx.fill();
      // Big laughing mouth
      ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(128, 166, 40, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.ellipse(128, 192, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(96, 168, 64, 9);
    }

    // Light juice droplets splashed onto face if explosion happened while behind wall!
    if (splatColor) {
      ctx.fillStyle = splatColor;
      ctx.globalAlpha = 0.72;
      [[64, 86, 13], [190, 92, 11], [156, 194, 10], [74, 184, 9], [122, 74, 10]].forEach(([sx, sy, sr]) => {
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    tex.needsUpdate = true;
  };
  redraw('peek', '');
  return {
    tex,
    redraw,
    dispose() { tex.dispose(); }
  };
}

// === GIFT-SENDER NPCS ===
// Case 1 (Normal): max 3 standing behind wall, stay 20s, hero-style peeking ("thập thò") sideways/up-down!
// Case 2 (Rush, when queue >= 10): max 6 behind wall, spawn 2-3 per batch, tremble hard 1s gaping mouth, then return!
const GIFT_NORMAL_SLOTS = [
  { x: -0.68, z: -2.68, peekX: -0.34, peekZ: 0.24, seatX: -1.16, seatZ: -2.02 }, // Left peeks out left edge
  { x:  0.42, z: -2.72, peekX:  0.32, peekZ: 0.22, seatX:  0.98, seatZ: -1.96 }, // Right peeks out right edge
  { x: -0.14, z: -3.08, peekX:  0.0,  peekZ: 0.14, seatX: -0.14, seatZ: -2.88 }  // Center pops high over wall
];
const GIFT_RUSH_SLOTS = [
  { x: -0.72, z: -2.56, peekX: -0.06, peekZ: 0.04, seatX: -1.16, seatZ: -2.02 },
  { x: -0.14, z: -2.56, peekX:  0.0,  peekZ: 0.04, seatX: -0.14, seatZ: -2.88 },
  { x:  0.44, z: -2.56, peekX:  0.06, peekZ: 0.04, seatX:  0.98, seatZ: -1.96 },
  { x: -0.98, z: -3.08, peekX: -0.05, peekZ: 0.04, seatX: -1.32, seatZ: -2.68 },
  { x: -0.40, z: -3.08, peekX:  0.0,  peekZ: 0.04, seatX: -0.40, seatZ: -3.22 },
  { x:  0.22, z: -3.08, peekX:  0.05, peekZ: 0.04, seatX:  0.98, seatZ: -2.68 }
];
const giftActors = [];
const giftActorQueue = [];
let giftRushMode = false;
let lastGiftBatchSpawnAt = 0;
let lastGiftSenderKey = '';

function getActiveGiftSlots() {
  return giftRushMode ? GIFT_RUSH_SLOTS : GIFT_NORMAL_SLOTS;
}

function enqueueOrSpawnGiftActor(ev) {
  if (!ev) return;
  const senderKey = ev.uniqueId || ev.nickname || `gift_${Date.now()}`;
  lastGiftSenderKey = senderKey;
  const existing = giftActors.find((a) => a.key === senderKey && a.state !== 'EXITING');
  if (existing) {
    existing.hideTimer = 0; // Reset stay timer!
    existing.cheerPulse = 0.6;
    return;
  }
  if (giftActorQueue.length < 30 && !giftActorQueue.some((q) => (q.uniqueId || q.nickname) === senderKey)) {
    giftActorQueue.push(ev);
  }
  // Auto-switch into Rush Mode (Case 2) when queue reaches >= 10!
  if (!giftRushMode && giftActorQueue.length >= 10) {
    giftRushMode = true;
  }
  drainGiftActorQueue();
}

function spawnOrRefreshGiftActor(ev) {
  enqueueOrSpawnGiftActor(ev);
}

function createGiftActorInstance(ev, slotIdx, slot, isRush) {
  const senderKey = ev.uniqueId || ev.nickname || `gift_${Date.now()}`;
  const isBackRow = isRush ? slotIdx >= 3 : slotIdx === 2;
  const faceBundle = createNpcMoodFaceBundle();
  const rig = buildEvisuOutfitFigure({ faceTex: faceBundle.tex, scale: isBackRow ? 0.94 : 0.90, includeExtras: false });
  const plate = createGiftNameplateBundle(ev.nickname || 'Đại Gia', ev.avatarUrl, isRush ? '#f43f5e' : '#fbbf24');
  plate.sprite.position.set(0, isBackRow ? 0.98 : 0.72, 0);
  rig.head.add(plate.sprite);

  const bubbleMat = new THREE.MeshBasicMaterial({ map: bubbleTexYeah, transparent: true, side: THREE.DoubleSide });
  const reactBubble = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.32), bubbleMat);
  reactBubble.position.set(0, isBackRow ? 0.64 : 0.74, 0.14);
  reactBubble.visible = false;
  rig.head.add(reactBubble);

  const lightSplat = new THREE.Mesh(
    new THREE.CircleGeometry(0.085, 12),
    new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.78 })
  );
  lightSplat.position.set(0.06, 0.94, 0.258);
  lightSplat.visible = false;
  rig.body.add(lightSplat);

  rig.root.position.set(BACK_CURTAIN_X + (Math.random() - 0.5) * 0.28, 0, BACK_CURTAIN_Z - 0.16);
  rig.root.rotation.y = 0;

  const entryWaypoints = isBackRow
    ? [{ x: BACK_CURTAIN_X, z: -3.48 }, { x: slot.x, z: slot.z }]
    : [{ x: BACK_CURTAIN_X, z: -3.48 }, { x: slot.x, z: -3.48 }, { x: slot.x, z: slot.z }];

  giftActors.push({
    key: senderKey,
    slotIdx,
    slot,
    isRush,
    stayDuration: isRush ? 1.0 : 20.0,
    rig,
    faceBundle,
    plate,
    reactBubble,
    lightSplat,
    splatColor: '',
    reaction: 'NONE',
    reactTimer: 0,
    pos: new THREE.Vector3(rig.root.position.x, 0, BACK_CURTAIN_Z - 0.16),
    yaw: 0,
    walkCycle: Math.random() * 6,
    state: 'ENTERING',
    hideTimer: 0,
    cheerPulse: 0,
    waypoints: entryWaypoints
  });
}

function drainGiftActorQueue() {
  // Auto return from Rush Mode (Case 2) back to Normal Mode (Case 1) when queue quiets down!
  if (giftRushMode && giftActorQueue.length <= 2) {
    giftRushMode = false;
  } else if (!giftRushMode && giftActorQueue.length >= 10) {
    giftRushMode = true;
  }
  const slots = getActiveGiftSlots();
  if (giftActorQueue.length === 0) return;
  const usedSlots = new Set(giftActors.map((a) => a.slotIdx));
  const freeSlotIndices = [];
  for (let i = 0; i < slots.length; i++) {
    if (!usedSlots.has(i)) freeSlotIndices.push(i);
  }
  if (freeSlotIndices.length === 0) return;

  const now = performance.now();
  // In Rush Mode (Case 2), release 2-3 gift senders together in one lively batch!
  if (giftRushMode) {
    if (now - lastGiftBatchSpawnAt < 550) return;
    lastGiftBatchSpawnAt = now;
    const batchSize = Math.min(3, freeSlotIndices.length, giftActorQueue.length);
    for (let k = 0; k < batchSize; k++) {
      const ev = giftActorQueue.shift();
      const sIdx = freeSlotIndices[k];
      createGiftActorInstance(ev, sIdx, slots[sIdx], true);
    }
  } else {
    const ev = giftActorQueue.shift();
    const sIdx = freeSlotIndices[0];
    createGiftActorInstance(ev, sIdx, slots[sIdx], false);
  }
}

function triggerGiftActorsExplosionReaction() {
  const active = giftActors.filter((a) => a.state !== 'EXITING');
  if (active.length === 0) return;
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  // Pick the final-hit gift sender if still behind the wall (fallback to newest active gift sender!)
  let winner = active.find((a) => a.key === lastGiftSenderKey);
  if (!winner) winner = active[active.length - 1];

  active.forEach((a) => {
    a.splatColor = cfg.juiceColor;
    a.lightSplat.material.color.set(cfg.juiceColor);
    a.lightSplat.visible = true;
    a.reactTimer = 0;
    a.state = 'REACTING';
    if (a === winner) {
      a.reaction = 'YEAH';
      a.faceBundle.redraw('yeah', cfg.juiceColor);
      a.reactBubble.material.map = bubbleTexYeah;
      a.reactBubble.material.needsUpdate = true;
      a.reactBubble.visible = true;
    } else {
      a.reaction = 'LAUGH';
      a.faceBundle.redraw('laugh', cfg.juiceColor);
      a.reactBubble.material.map = bubbleTexHaha;
      a.reactBubble.material.needsUpdate = true;
      a.reactBubble.visible = true;
    }
  });
}

function updateGiftActors(dt) {
  let curtainNeeded = false;
  for (let i = giftActors.length - 1; i >= 0; i--) {
    const a = giftActors[i];
    const r = a.rig;
    let bob = 0, legL = 0, legR = 0, armLx = 0, armRx = 0, armLz = 0, armRz = 0;
    let headRy = 0, headRz = 0, bodyRx = 0;
    let peekX = 0, tremZ = 0;

    if (a.state === 'ENTERING' || a.state === 'EXITING') {
      a.reactBubble.visible = false;
      if (Math.abs(a.pos.z - BACK_CURTAIN_Z) < 0.72) curtainNeeded = true;
      const wp = a.waypoints[0];
      if (wp) {
        const dx = wp.x - a.pos.x, dz = wp.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.06) {
          a.pos.x = wp.x; a.pos.z = wp.z;
          a.waypoints.shift();
        } else {
          const sp = 2.05;
          a.pos.x += (dx / dist) * Math.min(dist, sp * dt);
          a.pos.z += (dz / dist) * Math.min(dist, sp * dt);
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - a.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.yaw += diff * Math.min(1, dt * 11);
          a.walkCycle += dt * 10.5;
          legL = Math.sin(a.walkCycle) * 0.55; legR = -legL;
          armLx = -legL * 0.5; armRx = -legR * 0.5;
          bob = Math.abs(Math.sin(a.walkCycle)) * 0.05;
        }
      }
      if (a.waypoints.length === 0) {
        if (a.state === 'ENTERING') {
          a.state = 'HIDING';
          a.hideTimer = 0;
        } else {
          scene.remove(r.root);
          a.faceBundle.dispose();
          a.plate.dispose();
          a.reactBubble.geometry.dispose();
          a.reactBubble.material.dispose();
          a.lightSplat.geometry.dispose();
          a.lightSplat.material.dispose();
          giftActors.splice(i, 1);
          continue;
        }
      }
    } else if (a.state === 'HIDING') {
      a.hideTimer += dt;
      a.cheerPulse = Math.max(0, a.cheerPulse - dt);
      // Face toward fruit & camera cleanly — FULL face always above hazard stripe!
      const targetYaw = 0.16;
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 9);
      if (a.isRush) {
        // Case 2 Rush Mode: stand 1s trembling hard with gaping gasping mouth, then duck back inside curtain!
        peekX = (Math.random() - 0.5) * 0.055;
        tremZ = (Math.random() - 0.5) * 0.03;
        headRz = Math.sin(a.hideTimer * 28 + a.slotIdx) * 0.12;
        headRy = Math.sin(a.hideTimer * 24 + a.slotIdx) * 0.16;
        armLx = -1.52 + Math.sin(a.hideTimer * 24) * 0.14;
        armRx = -1.52 - Math.sin(a.hideTimer * 24) * 0.14;
        bob = (a.slotIdx >= 3 ? 0.28 : 0.16) + Math.abs(Math.sin(a.hideTimer * 18)) * 0.04;
      } else {
        // Case 1 Normal Mode: hero-style peeking ("thập thò như nhân vật cột dây") for 20s!
        const peekWave = Math.sin(a.hideTimer * 2.2 + a.slotIdx * 2.1); // -1..+1
        const peekOut = Math.max(0, peekWave); // smoothly leans out around wall & ducks back!
        peekX = (a.slot.peekX || 0) * peekOut + (Math.random() - 0.5) * 0.015;
        tremZ = (a.slot.peekZ || 0) * peekOut;
        bodyRx = 0.06 * peekOut;
        headRz = Math.sin(a.hideTimer * 3.0 + a.slotIdx) * 0.16;
        headRy = Math.sin(a.hideTimer * 2.4 + a.slotIdx * 1.9) * 0.24;
        armLx = -1.44 + Math.sin(a.hideTimer * 10 + a.slotIdx) * 0.10;
        armRx = -1.44 - Math.sin(a.hideTimer * 10 + a.slotIdx) * 0.10;
        bob = (a.slotIdx === 2 ? 0.20 : 0.12) + peekOut * 0.14 +
          (a.cheerPulse > 0 ? Math.abs(Math.sin(a.cheerPulse * 14)) * 0.16 : 0);
      }

      if (a.hideTimer >= (a.stayDuration || 20.0)) {
        a.state = 'EXITING';
        a.waypoints = (a.isRush ? a.slotIdx >= 3 : a.slotIdx === 2)
          ? [{ x: BACK_CURTAIN_X, z: -3.48 }, { x: BACK_CURTAIN_X, z: BACK_CURTAIN_Z - 0.16 }]
          : [{ x: a.slot.x, z: -3.48 }, { x: BACK_CURTAIN_X, z: -3.48 }, { x: BACK_CURTAIN_X, z: BACK_CURTAIN_Z - 0.16 }];
      }
    } else if (a.state === 'REACTING') {
      a.reactTimer += dt;
      let diff = 0.22 - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 10);

      if (a.reaction === 'YEAH') {
        // Jump up and down excitedly yelling "YEAH! YEAH!" throwing both fists skyward (stays clear beneath BÙM banner!)
        bob = 0.14 + Math.abs(Math.sin(a.reactTimer * 12.5)) * 0.20;
        armLx = -2.62 + Math.sin(a.reactTimer * 16) * 0.26;
        armRx = -2.62 - Math.sin(a.reactTimer * 16) * 0.26;
        armLz = -0.32; armRz = 0.32;
        headRz = Math.sin(a.reactTimer * 10) * 0.10;
        a.reactBubble.position.set(0, 0.32, 0.42);
      } else {
        // Slide out slightly beside wall so sitting belly-laugh pose is 100% visible!
        a.pos.x += (a.slot.seatX - a.pos.x) * Math.min(1, dt * 6);
        a.pos.z += (a.slot.seatZ - a.pos.z) * Math.min(1, dt * 6);
        bob = -0.26 + Math.abs(Math.sin(a.reactTimer * 15)) * 0.06; // sitting low bouncing with laughter!
        legL = -1.32; legR = -1.32; // legs stretched straight forward on the floor!
        bodyRx = -0.22 + Math.sin(a.reactTimer * 15) * 0.10; // lean back roaring laughing!
        // Right hand pointing forward at splatted hero!
        armRx = -1.42 + Math.sin(a.reactTimer * 12) * 0.06; armRz = -0.06;
        // Left hand clutching belly!
        armLx = -0.82; armLz = 0.56;
        headRz = Math.sin(a.reactTimer * 11) * 0.14;
      }

      a.reactBubble.lookAt(camera.position);
      a.reactBubble.scale.setScalar(0.95 + Math.sin(a.reactTimer * 16) * 0.08);
      a.plate.sprite.visible = false;

      if (a.reactTimer >= 2.85) {
        a.reactBubble.visible = false;
        a.reactBubble.position.set(0, a.slotIdx === 2 ? 0.64 : 0.74, 0.14);
        a.plate.sprite.visible = true;
        a.state = 'EXITING';
        a.waypoints = a.slotIdx === 2
          ? [{ x: BACK_CURTAIN_X, z: -3.46 }, { x: BACK_CURTAIN_X, z: BACK_CURTAIN_Z - 0.16 }]
          : [{ x: a.slot.x, z: -3.46 }, { x: BACK_CURTAIN_X, z: -3.46 }, { x: BACK_CURTAIN_X, z: BACK_CURTAIN_Z - 0.16 }];
      }
    }

    r.root.position.set(a.pos.x + peekX, bob, a.pos.z + tremZ);
    r.root.rotation.y = a.yaw;
    r.body.rotation.x = bodyRx;
    r.leftLeg.rotation.x = legL;
    r.rightLeg.rotation.x = legR;
    r.leftArm.rotation.set(armLx, 0, armLz);
    r.rightArm.rotation.set(armRx, 0, armRz);
    r.head.rotation.y = headRy;
    r.head.rotation.z = headRz;
  }

  // Drain waiting gift senders (supports Rush Mode 2-3 batch & auto return to Normal Mode!)
  drainGiftActorQueue();

  // Smoothly part backstage curtain drapes when someone exits/enters!
  const targetOpen = curtainNeeded ? 1 : 0;
  backCurtainOpenAmt += (targetOpen - backCurtainOpenAmt) * Math.min(1, dt * 7);
  backCurtainLeft.position.x = -0.39 - backCurtainOpenAmt * 0.34;
  backCurtainRight.position.x = 0.39 + backCurtainOpenAmt * 0.34;
}

// === DEDICATED TOP 1 GIFT-SENDER NPC (SITS PERMANENTLY ON LEFT WALL UNTIL REPLACED!) ===
let top1DonorData = null; // { uniqueId, nickname, avatarUrl, totalBands }
let top1Actor = null;

function getTop1ExitWaypoints() {
  return [
    { x: TOP1_SEAT_X, z: -2.28 },
    { x: -1.16, z: -3.48 },
    { x: BACK_CURTAIN_X, z: -3.48 },
    { x: BACK_CURTAIN_X, z: BACK_CURTAIN_Z - 0.16 }
  ];
}

function setTop1DonorFromList(topDonors) {
  const best = Array.isArray(topDonors) && topDonors.length > 0 ? topDonors[0] : null;
  top1DonorData = best;
  if (!best) {
    if (top1Actor && top1Actor.state !== 'EXITING') {
      top1Actor.state = 'EXITING';
      top1Actor.waypoints = getTop1ExitWaypoints();
    }
    return;
  }
  const bestKey = best.uniqueId || best.nickname || 'top1';
  // If a DIFFERENT viewer overtakes #1, old #1 stands up and walks out so new #1 replaces them!
  if (top1Actor && top1Actor.key !== bestKey && top1Actor.state !== 'EXITING') {
    top1Actor.state = 'EXITING';
    top1Actor.waypoints = getTop1ExitWaypoints();
  }
}

function spawnTop1Actor(donor) {
  const faceBundle = createNpcMoodFaceBundle();
  const rig = buildEvisuOutfitFigure({ faceTex: faceBundle.tex, scale: 0.92, includeExtras: false });
  const plate = createGiftNameplateBundle(`👑 ${donor.nickname || 'TOP 1'}`, donor.avatarUrl, '#fde047');
  plate.sprite.position.set(0, 0.78, 0);
  rig.head.add(plate.sprite);

  rig.root.position.set(BACK_CURTAIN_X, 0, BACK_CURTAIN_Z - 0.16);
  top1Actor = {
    key: donor.uniqueId || donor.nickname || 'top1',
    rig,
    faceBundle,
    plate,
    pos: new THREE.Vector3(BACK_CURTAIN_X, 0, BACK_CURTAIN_Z - 0.16),
    yaw: 0,
    walkCycle: 0,
    state: 'ENTERING', // ENTERING -> SITTING (stays until replaced!) -> EXITING
    sitTimer: 0,
    waypoints: [
      { x: BACK_CURTAIN_X, z: -3.48 },
      { x: -1.16, z: -3.48 },
      { x: TOP1_SEAT_X, z: -2.28 },
      { x: TOP1_SEAT_X, z: TOP1_SEAT_Z }
    ]
  };
}

function updateTop1Actor(dt) {
  if (!top1Actor) {
    if (top1DonorData) spawnTop1Actor(top1DonorData);
    return;
  }
  const a = top1Actor;
  const r = a.rig;
  let bob = 0, legL = 0, legR = 0, armLx = 0, armRx = 0, bodyRx = 0, headRy = 0, headRz = 0;
  let tremX = 0;

  if (a.state === 'ENTERING' || a.state === 'EXITING') {
    if (Math.abs(a.pos.z - BACK_CURTAIN_Z) < 0.72) {
      backCurtainOpenAmt = Math.min(1, backCurtainOpenAmt + dt * 5);
    }
    const wp = a.waypoints[0];
    if (wp) {
      const dx = wp.x - a.pos.x, dz = wp.z - a.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) {
        a.pos.x = wp.x; a.pos.z = wp.z;
        a.waypoints.shift();
      } else {
        const sp = 2.0;
        a.pos.x += (dx / dist) * Math.min(dist, sp * dt);
        a.pos.z += (dz / dist) * Math.min(dist, sp * dt);
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, dt * 11);
        a.walkCycle += dt * 10;
        legL = Math.sin(a.walkCycle) * 0.55; legR = -legL;
        armLx = -legL * 0.5; armRx = -legR * 0.5;
        bob = Math.abs(Math.sin(a.walkCycle)) * 0.05;
      }
    }
    if (a.waypoints.length === 0) {
      if (a.state === 'ENTERING') {
        a.state = 'SITTING';
        a.sitTimer = 0;
      } else {
        scene.remove(r.root);
        a.faceBundle.dispose();
        a.plate.dispose();
        top1Actor = null;
        return; // Next frame immediately spawns the new Top 1 if one exists!
      }
    }
  } else if (a.state === 'SITTING') {
    a.sitTimer += dt;
    let diff = 0.34 - a.yaw; // Turn gently facing fruit & camera!
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.yaw += diff * Math.min(1, dt * 10);
    // Seated PERMANENTLY leaning against the LEFT "TOP 1" wall, scared & gaping until replaced!
    bob = -0.26;
    legL = -1.32; legR = -1.32;
    bodyRx = -0.18;
    tremX = (Math.random() - 0.5) * 0.018;
    headRz = Math.sin(a.sitTimer * 6.0) * 0.09;
    headRy = Math.sin(a.sitTimer * 2.1) * 0.16;
    armLx = -1.1 + Math.sin(a.sitTimer * 12) * 0.07;
    armRx = -1.1 - Math.sin(a.sitTimer * 12) * 0.07;
  }

  r.root.position.set(a.pos.x + tremX, bob, a.pos.z);
  r.root.rotation.y = a.yaw;
  r.body.rotation.x = bodyRx;
  r.leftLeg.rotation.x = legL;
  r.rightLeg.rotation.x = legR;
  r.leftArm.rotation.x = armLx;
  r.rightArm.rotation.x = armRx;
  r.head.rotation.y = headRy;
  r.head.rotation.z = headRz;
}

// === COMMENTER NPCS (RIGHT -> LEFT ACROSS BAND ZONE, >=2S INTERVAL, NAMEPLATE, WAIT WHEN BURST!) ===
const COMMENT_LANE_Z = 0.68;
const COMMENT_START_X = 2.45;
const COMMENT_EXIT_X = -2.65;
const COMMENT_COOLDOWN_MS = 2000;
const commenterQueue = [];
const commenters = [];
let lastCommentSpawnAt = 0;
let lastCommenterObj = null;

const COMMENTER_SHIRT_COLORS = ['#0ea5e9', '#ec4899', '#8b5cf6', '#f97316', '#14b8a6', '#eab308'];

function createCommenterFaceBundle() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawNormal = () => {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
    ctx.beginPath(); ctx.ellipse(26, 78, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(102, 78, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath(); ctx.arc(42, 60, 10, 0, Math.PI * 2); ctx.arc(86, 60, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(39, 56, 3.5, 0, Math.PI * 2); ctx.arc(83, 56, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(64, 80, 14, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    tex.needsUpdate = true;
  };

  const drawSplatted = (juiceColor = '#dc2626', seedColor = '#111827') => {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = juiceColor;
    ctx.globalAlpha = 0.88;
    [[64, 64, 34], [30, 44, 18], [98, 48, 20], [38, 94, 18], [90, 92, 16]].forEach(([px, py, pr]) => {
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillRect(28, 48, 7, 46); ctx.fillRect(60, 62, 8, 52); ctx.fillRect(92, 50, 6, 42);
    ctx.globalAlpha = 1;
    // Dizzy X eyes
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    [[42, 58], [86, 58]].forEach(([ex, ey]) => {
      ctx.beginPath(); ctx.moveTo(ex - 10, ey - 10); ctx.lineTo(ex + 10, ey + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + 10, ey - 10); ctx.lineTo(ex - 10, ey + 10); ctx.stroke();
    });
    // Seeds
    ctx.fillStyle = seedColor;
    [[34, 40], [94, 44], [74, 78], [38, 86], [58, 30]].forEach(([sx, sy]) => {
      ctx.beginPath(); ctx.ellipse(sx, sy, 3.2, 6, 0.3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.ellipse(64, 96, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    tex.needsUpdate = true;
  };

  drawNormal();
  return { tex, drawSplatted, dispose() { tex.dispose(); } };
}

function buildCommenterRig(nickname, colorHex) {
  const root = new THREE.Group();
  root.scale.setScalar(0.84);
  const body = new THREE.Group();
  root.add(body);

  const shirtMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });

  const makeLeg = (sx) => {
    const p = new THREE.Group(); p.position.set(sx * 0.13, 0.56, 0);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.32, 6, 10), pantsMat);
    l.position.y = -0.23; l.castShadow = true; p.add(l);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.095, 0.23), shoeMat);
    s.position.set(0, -0.50, 0.04); s.castShadow = true; p.add(s);
    return p;
  };
  const leftLeg = makeLeg(-1), rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 8, 16), shirtMat);
  torso.position.y = 0.87; torso.castShadow = true; body.add(torso);

  const head = new THREE.Group(); head.position.set(0, 1.38, 0); body.add(head);
  const hs = new THREE.Mesh(new THREE.SphereGeometry(0.275, 22, 16), SHARED_SKIN_MAT);
  hs.castShadow = true; head.add(hs);
  const faceBundle = createCommenterFaceBundle();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.43), new THREE.MeshBasicMaterial({ map: faceBundle.tex, transparent: true }));
  face.position.set(0, -0.01, 0.28); head.add(face);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.292, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55 }));
  cap.position.y = 0.12; head.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.16), new THREE.MeshStandardMaterial({ color: '#0f172a' }));
  brim.position.set(0, 0.17, 0.28); brim.rotation.x = 0.12; head.add(brim);

  const makeArm = (sx) => {
    const sh = new THREE.Group(); sh.position.set(sx * 0.27, 1.04, 0);
    const u = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.26, 6, 10), shirtMat);
    u.position.y = -0.16; u.castShadow = true; sh.add(u);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), SHARED_SKIN_MAT);
    h.position.y = -0.37; sh.add(h);
    return { sh, h };
  };
  const la = makeArm(-1), ra = makeArm(1);
  body.add(la.sh, ra.sh);

  const heldBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.022, 8, 20),
    new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#16a34a', emissiveIntensity: 0.2 })
  );
  heldBand.rotation.x = Math.PI / 2;
  heldBand.position.set(0, 1.02, 0.39);
  body.add(heldBand);

  const plate = createNameplateSprite(nickname || 'Khán giả', '#22d3ee', '💬 ');
  plate.sprite.scale.set(0.88, 0.215, 1);
  plate.sprite.position.set(0, 0.56, 0);
  head.add(plate.sprite);

  // Chest juice splat stain shown consistently when fruit explodes onto commenter
  const shirtSplat = new THREE.Mesh(
    new THREE.CircleGeometry(0.14, 14),
    new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.9 })
  );
  shirtSplat.position.set(0.02, 0.88, 0.232);
  shirtSplat.visible = false;
  body.add(shirtSplat);

  scene.add(root);
  return { root, body, head, leftArm: la.sh, rightArm: ra.sh, leftLeg, rightLeg, heldBand, plate, faceBundle, shirtSplat };
}

function triggerCommenterExplosionSplat() {
  if (commenters.length === 0) return;
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  // Consistently splat: active tying/approaching/returning commenter -> lastCommenterObj -> nearest visible commenter on screen!
  let target = commenters.find((c) => c.state === 'TIE_BAND' || c.state === 'APPROACH_FRUIT' || c.state === 'RETURN_LANE');
  if (!target && lastCommenterObj && commenters.includes(lastCommenterObj)) target = lastCommenterObj;
  if (!target) {
    const visible = commenters.filter((c) => c.pos.x > -2.1 && c.pos.x < 2.25);
    if (visible.length > 0) {
      visible.sort((a, b) => Math.abs(a.pos.x) - Math.abs(b.pos.x));
      target = visible[0];
    }
  }
  if (!target) return;
  target.rig.faceBundle.drawSplatted(cfg.juiceColor, cfg.seedColor);
  target.rig.shirtSplat.material.color.set(cfg.juiceColor);
  target.rig.shirtSplat.visible = true;
  target.splatted = true;
  target.state = 'STUNNED_SIT';
  target.stateTimer = 0;
}

function isFruitUnavailableForCommenter() {
  return burstTriggered || ['PANIC_RUN', 'EXPLODED', 'CURTAIN', 'SWITCH_SWAT', 'SWITCH_CHEER', 'SWITCH_PLACE_NEW'].includes(phase);
}

const MAX_COMMENTER_QUEUE = 10;
function enqueueCommenter(ev) {
  if (!ev) return;
  // When queue hits >10 waiting commenters, trim old backlog to jump near the latest comments!
  if (commenterQueue.length >= MAX_COMMENTER_QUEUE) {
    commenterQueue.splice(0, commenterQueue.length - 4);
  }
  commenterQueue.push({
    nickname: ev.nickname || 'Khán giả',
    deltaBands: Number(ev.deltaBands) || 1
  });
}

function spawnNextCommenterIfReady() {
  if (commenterQueue.length === 0) return;
  if (commenters.length >= 3) return;
  const now = performance.now();
  // STRICT 2-second interval per commenter AND keep entry zone clear!
  if (now - lastCommentSpawnAt < COMMENT_COOLDOWN_MS) return;
  if (commenters.some((c) => c.pos.x > COMMENT_START_X - 1.25)) return;
  lastCommentSpawnAt = now;
  const item = commenterQueue.shift();
  const colorHex = COMMENTER_SHIRT_COLORS[Math.floor(Math.random() * COMMENTER_SHIRT_COLORS.length)];
  const rig = buildCommenterRig(item.nickname, colorHex);
  rig.root.position.set(COMMENT_START_X, 0, COMMENT_LANE_Z);
  rig.root.rotation.y = -Math.PI / 2;
  commenters.push({
    nickname: item.nickname,
    deltaBands: item.deltaBands,
    rig,
    pos: new THREE.Vector3(COMMENT_START_X, 0, COMMENT_LANE_Z),
    yaw: -Math.PI / 2,
    walkCycle: 0,
    state: 'WALK_IN', // WALK_IN -> WAIT_TURN -> APPROACH_FRUIT -> TIE_BAND -> RETURN_LANE -> WALK_OUT
    stateTimer: 0,
    tied: false
  });
}

function isAnyCommenterTying() {
  return commenters.some((c) => c.state === 'APPROACH_FRUIT' || c.state === 'TIE_BAND' || c.state === 'RETURN_LANE');
}

function updateCommenters(dt) {
  spawnNextCommenterIfReady();

  for (let i = commenters.length - 1; i >= 0; i--) {
    const c = commenters[i];
    const r = c.rig;
    c.stateTimer += dt;
    let bob = 0, legL = 0, legR = 0, armLx = -1.35, armRx = -1.35;
    let showBand = !c.tied;
    let moving = false;

    const steerTo = (tx, tz, sp) => {
      const dx = tx - c.pos.x, dz = tz - c.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) { c.pos.x = tx; c.pos.z = tz; return true; }
      c.pos.x += (dx / dist) * Math.min(dist, sp * dt);
      c.pos.z += (dz / dist) * Math.min(dist, sp * dt);
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - c.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      c.yaw += diff * Math.min(1, dt * 11);
      moving = true;
      return false;
    };

    const faceToward = (targetYaw) => {
      let diff = targetYaw - c.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      c.yaw += diff * Math.min(1, dt * 10);
    };

    // Generous anti-overlap spacing against another commenter ahead OR the hero walking past!
    const blockedByAhead = (c.state === 'WALK_IN' || c.state === 'WALK_OUT') && (
      commenters.some((other) => {
        if (other === c) return false;
        const dx = c.pos.x - other.pos.x;
        return dx > 0 && dx < 1.18 && Math.abs(c.pos.z - other.pos.z) < 0.62;
      }) ||
      (c.pos.x > charPos.x && Math.hypot(charPos.x - c.pos.x, charPos.z - c.pos.z) < 0.68)
    );

    if (c.state === 'WALK_IN') {
      if (!blockedByAhead) {
        const arrived = steerTo(0.84, COMMENT_LANE_Z, 2.05);
        if (arrived) { c.state = 'WAIT_TURN'; c.stateTimer = 0; }
      } else {
        faceToward(-Math.PI / 2);
      }
    } else if (c.state === 'WAIT_TURN') {
      faceToward(isFruitUnavailableForCommenter() ? 0 : -0.45);
      // Wait strictly until: (1) valid fruit is on the table, (2) hero is NOT tying, (3) no other commenter is tying!
      const heroNearFruit = (phase === 'WRAP_BAND' || phase === 'SWITCH_SWAT' || phase === 'SWITCH_CHEER') ||
        (charPos.z > 0.32 && Math.abs(charPos.x) < 0.68);
      if (!isFruitUnavailableForCommenter() && !heroNearFruit && !isAnyCommenterTying()) {
        c.state = 'APPROACH_FRUIT';
        c.stateTimer = 0;
      }
    } else if (c.state === 'APPROACH_FRUIT') {
      if (isFruitUnavailableForCommenter()) {
        // Fruit broke or switched mid-approach -> step back and wait for the new fruit!
        steerTo(0.86, COMMENT_LANE_Z, 2.2);
        c.state = 'WAIT_TURN';
      } else if (steerTo(0.0, 1.04, 2.25)) {
        c.state = 'TIE_BAND';
        c.stateTimer = 0;
      }
    } else if (c.state === 'TIE_BAND') {
      faceToward(0);
      const p = Math.min(1, c.stateTimer / 0.44);
      if (p < 0.5) {
        const k = p / 0.5;
        armLx = -1.45 - k * 0.72; armRx = -1.45 - k * 0.72;
      } else {
        if (!c.tied) {
          c.tied = true;
          lastCommenterObj = c;
          showBand = false;
          if (!isFruitUnavailableForCommenter()) {
            addBandsInternal(c.deltaBands, c.nickname, true);
            showPopup(`💬 +${c.deltaBands} DÂY!`, '');
          }
        }
        const k = (p - 0.5) / 0.5;
        armLx = -2.17 + k * 1.1; armRx = -2.17 + k * 1.1;
      }
      if (c.stateTimer >= 0.46) {
        c.state = 'RETURN_LANE';
        c.stateTimer = 0;
      }
    } else if (c.state === 'RETURN_LANE') {
      showBand = false;
      if (steerTo(-0.48, COMMENT_LANE_Z, 2.3)) {
        c.state = 'WALK_OUT';
        c.stateTimer = 0;
      }
    } else if (c.state === 'STUNNED_SIT') {
      // Splatted commenter sits stunned ("đơ ra") on the floor briefly after explosion!
      showBand = false;
      faceToward(0.24);
      bob = -0.26;
      legL = -1.35; legR = -1.35;
      armLx = -0.35; armRx = -0.35;
      if (c.stateTimer >= 2.55) {
        c.state = 'WALK_OUT';
        c.stateTimer = 0;
      }
    } else if (c.state === 'WALK_OUT') {
      showBand = false;
      if (!blockedByAhead) {
        const done = steerTo(COMMENT_EXIT_X, COMMENT_LANE_Z, 2.15);
        if (done) {
          scene.remove(r.root);
          r.faceBundle.dispose();
          r.plate.tex.dispose();
          r.plate.sprite.material.dispose();
          r.shirtSplat.geometry.dispose();
          r.shirtSplat.material.dispose();
          if (lastCommenterObj === c) lastCommenterObj = null;
          commenters.splice(i, 1);
          continue;
        }
      } else {
        faceToward(-Math.PI / 2);
      }
    }

    if (moving) {
      c.walkCycle += dt * 10.5;
      legL = Math.sin(c.walkCycle) * 0.58; legR = -legL;
      if (!showBand) { armLx = -legL * 0.55; armRx = -legR * 0.55; }
      bob = Math.abs(Math.sin(c.walkCycle)) * 0.055;
    } else if (!showBand && c.state !== 'TIE_BAND') {
      armLx = 0.05; armRx = 0.05;
    }

    r.root.position.set(c.pos.x, bob, c.pos.z);
    r.root.rotation.y = c.yaw;
    r.leftLeg.rotation.x = legL;
    r.rightLeg.rotation.x = legR;
    r.leftArm.rotation.x = armLx;
    r.rightArm.rotation.x = armRx;
    r.heldBand.visible = showBand;
  }
}

// LIVE stretched green rubber band drawn right between the character's two actual hands!
const heldBandMesh = new THREE.Mesh(
  new THREE.TorusGeometry(0.5, 0.038, 10, 28),
  new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#16a34a', emissiveIntensity: 0.22, roughness: 0.4 })
);
heldBandMesh.visible = false;
scene.add(heldBandMesh);

const _lhPos = new THREE.Vector3();
const _rhPos = new THREE.Vector3();
function updateHeldBandVisibility(show) {
  heldBandMesh.visible = show;
  if (!show) return;
  char.leftHand.getWorldPosition(_lhPos);
  char.rightHand.getWorldPosition(_rhPos);
  const mid = _lhPos.clone().add(_rhPos).multiplyScalar(0.5);
  const dist = Math.max(0.18, _lhPos.distanceTo(_rhPos));
  heldBandMesh.position.copy(mid);
  heldBandMesh.lookAt(mid.x, mid.y + 1, mid.z); // horizontal loop
  heldBandMesh.rotation.set(Math.PI / 2, 0, Math.atan2(_rhPos.z - _lhPos.z, _rhPos.x - _lhPos.x));
  heldBandMesh.scale.set(dist * 0.98, 0.26, 0.9);
}

function setCharMood(mood) {
  currentFaceMood = mood;
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  char.helmetRind.visible = mood === 'splatted';
  char.helmetRind.material.color.set(cfg.rindColor);
  char.helmetFlesh.material.color.set(cfg.fleshColor);
  char.shirtSplat.visible = mood === 'splatted';
  char.shirtSplat.material.color.set(cfg.juiceColor);
  redrawLiveFace(performance.now());
}

// === DEBRIS, PERSISTENT FLOOR STAINS & PARTICLES ===
const debrisList = [], juicePool = [], sparkList = [], floorStainPool = [];
function disposeObj(obj) {
  if (!obj) return;
  if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
  if (obj.material) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.map && m.userData && m.userData.disposeMap) m.map.dispose();
      if (typeof m.dispose === 'function') m.dispose();
    });
  }
}

function createFloorSplatTexture(juiceColor = '#dc2626', seedColor = '#111827') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  // Irregular organic juice puddle blob
  ctx.fillStyle = juiceColor;
  ctx.globalAlpha = 0.86;
  ctx.beginPath(); ctx.arc(128, 128, 66, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 42 + Math.random() * 34;
    const r = 16 + Math.random() * 24;
    ctx.beginPath(); ctx.arc(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist, r, 0, Math.PI * 2); ctx.fill();
  }
  // Tiny outer splash droplets
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = 76 + Math.random() * 44;
    ctx.beginPath(); ctx.arc(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist, 3 + Math.random() * 8, 0, Math.PI * 2); ctx.fill();
  }
  // Glossy specular sheen
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.ellipse(108, 106, 24, 10, -0.4, 0, Math.PI * 2); ctx.fill();
  // Stuck seeds
  ctx.globalAlpha = 1;
  ctx.fillStyle = seedColor;
  for (let i = 0; i < 4; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 14 + Math.random() * 42;
    ctx.save(); ctx.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, 0, 4, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function clearDebris() {
  debrisList.forEach((d) => { scene.remove(d.mesh); disposeObj(d.mesh); }); debrisList.length = 0;
  juicePool.forEach((j) => { scene.remove(j.mesh); disposeObj(j.mesh); }); juicePool.length = 0;
  floorStainPool.forEach((s) => { scene.remove(s); disposeObj(s); }); floorStainPool.length = 0;
  snapRings.forEach((sr) => { fruitGroup.remove(sr.mesh); disposeObj(sr.mesh); }); snapRings.length = 0;
}

function spawnFloorStains(cfg) {
  // Scatter 14 persistent dirty fruit puddles all around tables, walkway & bunker wall!
  const stainCoords = [
    [-0.2, 1.35], [0.55, 1.25], [-0.95, 1.45], [1.05, 1.05],
    [0.05, 0.72], [-0.68, 0.66], [0.85, 0.35], [-1.18, 0.25],
    [-0.35, -0.78], [0.72, -0.88], [1.22, -0.52], [-1.25, -1.35],
    [-0.45, -1.68], [0.62, -1.72]
  ];
  stainCoords.forEach(([sx, sz], idx) => {
    const tex = createFloorSplatTexture(cfg.juiceColor, cfg.seedColor);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, transparent: true, roughness: 0.22, metalness: 0.05, depthWrite: false
    });
    mat.userData = { disposeMap: true };
    const size = 0.52 + Math.random() * 0.58;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(sx + (Math.random() - 0.5) * 0.26, 0.012 + idx * 0.0005, sz + (Math.random() - 0.5) * 0.24);
    scene.add(mesh);
    floorStainPool.push(mesh);
  });
}

function spawnExplosionDebris() {
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  const origin = fruitGroup.position.clone();
  const rindM = new THREE.MeshStandardMaterial({ color: cfg.rindColor, roughness: 0.45 });
  const fleshM = new THREE.MeshStandardMaterial({ color: cfg.fleshColor, roughness: 0.35 });
  const seedM = new THREE.MeshStandardMaterial({ color: cfg.seedColor, roughness: 0.25 });
  const juiceM = new THREE.MeshStandardMaterial({ color: cfg.juiceColor, roughness: 0.15, transparent: true, opacity: 0.92 });
  const bandM = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.5 });

  for (let i = 0; i < 42; i++) {
    const isRind = i < 18;
    const mesh = new THREE.Mesh(
      isRind ? new THREE.BoxGeometry(0.11 + Math.random() * 0.09, 0.06, 0.11 + Math.random() * 0.08)
             : new THREE.DodecahedronGeometry(0.055 + Math.random() * 0.055, 0),
      isRind ? rindM : fleshM
    );
    mesh.position.copy(origin); mesh.castShadow = true; scene.add(mesh);
    const a = Math.random() * Math.PI * 2, sp = 2.6 + Math.random() * 5.2;
    const backShot = i < 10 ? -3.4 - Math.random() * 2.2 : Math.sin(a) * sp - 0.6;
    debrisList.push({ mesh, vel: new THREE.Vector3(Math.cos(a) * sp, 2.4 + Math.random() * 4.5, backShot), rot: new THREE.Vector3(8, 11, 9) });
  }
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), seedM);
    mesh.position.copy(origin); scene.add(mesh);
    const a = Math.random() * Math.PI * 2, sp = 3.0 + Math.random() * 5.0;
    debrisList.push({ mesh, vel: new THREE.Vector3(Math.cos(a) * sp, 2.8 + Math.random() * 4.8, Math.sin(a) * sp - 0.5), rot: new THREE.Vector3(10, 7, 12) });
  }
  for (let i = 0; i < 22; i++) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.11 + Math.random() * 0.09, 0.013, 6, 14), bandM);
    mesh.position.copy(origin); scene.add(mesh);
    const a = Math.random() * Math.PI * 2, sp = 2.8 + Math.random() * 5.2;
    debrisList.push({ mesh, vel: new THREE.Vector3(Math.cos(a) * sp, 2.2 + Math.random() * 4.4, Math.sin(a) * sp), rot: new THREE.Vector3(12, -9, 14) });
  }
  for (let i = 0; i < 66; i++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.028 + Math.random() * 0.036, 6, 6), juiceM);
    mesh.position.copy(origin); scene.add(mesh);
    const towardWallAndDonors = i < 24;
    const vel = towardWallAndDonors
      ? new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.8 + Math.random() * 2.6, -4.4 - Math.random() * 2.6)
      : new THREE.Vector3((Math.random() - 0.5) * 8.4, 2.0 + Math.random() * 4.8, (Math.random() - 0.5) * 8.4);
    juicePool.push({ mesh, vel, life: 2.3 + Math.random() });
  }
  spawnFloorStains(cfg);
}

function spawnJuiceDrip() {
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  const a = Math.random() * Math.PI * 2;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 6, 6),
    new THREE.MeshStandardMaterial({ color: cfg.juiceColor, transparent: true, opacity: 0.9 })
  );
  mesh.position.set(Math.cos(a) * cfg.rx * 0.78, fruitGroup.position.y + 0.04, FRUIT_TABLE_Z + Math.sin(a) * cfg.rx * 0.78);
  scene.add(mesh);
  juicePool.push({ mesh, vel: new THREE.Vector3(Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4), life: 1.2 });
}

function spawnSparkles(colorHex = '#4ade80', count = 16) {
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), new THREE.MeshBasicMaterial({ color: colorHex }));
    mesh.position.copy(fruitGroup.position); scene.add(mesh);
    const a = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 2.6;
    sparkList.push({ mesh, vel: new THREE.Vector3(Math.cos(a) * sp, 1.4 + Math.random() * 2.8, Math.sin(a) * sp), life: 0.85 });
  }
}

// === ZERO-CLIPPING WAYPOINT NAVIGATION STATE MACHINE ===
let phase = 'HIDE';
let phaseTimer = 0;
let peekSide = 1;
let charPos = new THREE.Vector3(0, 0, WALL_Z - 0.50);
let charYaw = 0;
let walkCycle = 0;
let pathQueue = [];

function followPath(speed, dt) {
  if (pathQueue.length === 0) return true;
  const wp = pathQueue[0];
  const dx = wp.x - charPos.x;
  const dz = wp.z - charPos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.06) {
    charPos.x = wp.x; charPos.z = wp.z;
    pathQueue.shift();
    return pathQueue.length === 0;
  }
  const step = Math.min(dist, speed * dt);
  charPos.x += (dx / dist) * step;
  charPos.z += (dz / dist) * step;
  const targetYaw = Math.atan2(dx, dz);
  let diff = targetYaw - charYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  charYaw += diff * Math.min(1, dt * 13);
  return false;
}

function faceYaw(targetYaw, dt) {
  let diff = targetYaw - charYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  charYaw += diff * Math.min(1, dt * 12);
}

// Pending fruit-switch swat sequence & failsafe curtain timers (NEVER freeze even if tab throttles!)
let pendingSwitchFruit = null;
let swatFruitVel = new THREE.Vector3();
let swatActive = false;
let curtainStartedAt = 0;
let curtainResetDone = false;
let curtainResetTimer = null;
let curtainOpenTimer = null;

function clearCurtainTimers() {
  if (curtainResetTimer) { clearTimeout(curtainResetTimer); curtainResetTimer = null; }
  if (curtainOpenTimer) { clearTimeout(curtainOpenTimer); curtainOpenTimer = null; }
}

function enterPhase(newPhase) {
  phase = newPhase;
  phaseTimer = 0;
  wrapDoneInTrip = false;
  const t = getTension();
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;

  if (newPhase === 'HIDE') {
    charPos.set(0, 0, WALL_Z - 0.42);
    charYaw = 0; pathQueue = [];
    charStatusChip.textContent = t > 0.65 ? '😱 Đang núp sau tường run lập cập!!' : '😰 Đang núp sau bức tường...';
    charStatusChip.classList.toggle('panic', t > 0.72);
    char.fearBubble.material.map = bubbleTexFear;
    char.fearBubble.material.needsUpdate = true;
    setCharMood(t > 0.6 ? 'terrified' : 'nervous');
  } else if (newPhase === 'WALK_TO_BANDS') {
    pathQueue = [{ x: SIDE_LEFT_X, z: WALL_Z - 0.36 }, { x: SIDE_LEFT_X, z: -1.04 }, { x: 0, z: -1.04 }];
    charStatusChip.textContent = '🚶 Đi vòng qua lấy dây thun...';
  } else if (newPhase === 'PICK_BAND') {
    pathQueue = [];
    charStatusChip.textContent = '👌 Đang bốc dây thun xanh...';
    audio.playBandPick();
  } else if (newPhase === 'WALK_TO_MELON') {
    pathQueue = [{ x: SIDE_LEFT_X, z: -1.04 }, { x: SIDE_LEFT_X, z: 1.02 }, { x: 0, z: 1.02 }];
    charStatusChip.textContent = t > 0.65 ? `😨 Hai tay cầm dây rón rén lại gần ${cfg.name}...` : `🏃 Hai tay căng dây tiến lên ${cfg.name}!`;
    setCharMood(t > 0.65 ? 'terrified' : 'nervous');
  } else if (newPhase === 'WRAP_BAND') {
    pathQueue = [];
    charStatusChip.textContent = `🧵 Đang kéo dây tròng vô ${cfg.name}!`;
  } else if (newPhase === 'RETREAT_TO_WALL') {
    pathQueue = [{ x: SIDE_RIGHT_X, z: 1.02 }, { x: SIDE_RIGHT_X, z: WALL_Z - 0.36 }, { x: 0, z: WALL_Z - 0.42 }];
    charStatusChip.textContent = t > 0.65 ? '🏃💨 Chạy thục mạng về bức tường!' : '🔙 Chạy về bức tường núp!';
  } else if (newPhase === 'PEEK_AT_MELON') {
    peekSide = -1;
    pathQueue = [{ x: peekSide * 1.04, z: WALL_Z - 0.24 }];
    charStatusChip.textContent = t > 0.65 ? '😱 Sợ xanh mặt, ló đầu run bần bật!' : '👀 Ló đầu run run nhìn trái...';
    char.fearBubble.material.map = bubbleTexFear;
    char.fearBubble.material.needsUpdate = true;
    setCharMood(t > 0.55 ? 'terrified' : 'nervous');
  } else if (newPhase === 'SWITCH_SWAT') {
    // Dash straight to front fruit table via clear corridor to SWAT the old fruit away!
    pathQueue = charPos.z < 0.2
      ? [{ x: SIDE_LEFT_X, z: charPos.z }, { x: SIDE_LEFT_X, z: 1.02 }, { x: 0, z: 1.02 }]
      : [{ x: 0, z: 1.02 }];
    swatActive = false;
    charStatusChip.textContent = `💥 Hất ${cfg.name} qua một bên để đổi trái mới!`;
    charStatusChip.classList.remove('panic');
    setCharMood('happy');
  } else if (newPhase === 'SWITCH_CHEER') {
    pathQueue = [];
    charStatusChip.textContent = `🎉 YEAH! YEAH! Đổi sang ${pendingSwitchFruit ? pendingSwitchFruit.fruitName : 'trái mới'}!`;
    char.fearBubble.material.map = bubbleTexYeah;
    char.fearBubble.material.needsUpdate = true;
    setCharMood('happy');
    audio.playYeahCheer();
    spawnSparkles('#fde047', 28);
  } else if (newPhase === 'SWITCH_PLACE_NEW') {
    pathQueue = [];
    clearDebris();
    targetBandCount = 0; displayBandCount = 0;
    melonWobble = 0; melonWobbleVel = 0; burstTriggered = false;
    fruitGroup.visible = true;
    fruitGroup.rotation.set(0, 0, 0);
    if (pendingSwitchFruit) {
      applyFruitAppearance(pendingSwitchFruit.fruitType);
    }
    // Start outside LEFT edge of camera frame!
    fruitGroup.position.set(-3.3, FRUIT_TABLE_Y + 1.35, FRUIT_TABLE_Z);
    charStatusChip.textContent = `✨ Đang đưa ${pendingSwitchFruit ? pendingSwitchFruit.fruitName : 'trái mới'} vào làm lại từ đầu!`;
    updateHud();
  } else if (newPhase === 'PANIC_RUN') {
    pathQueue = [{ x: SIDE_RIGHT_X, z: 0.92 }, { x: 1.12, z: 0.42 }];
    charStatusChip.textContent = '🚨 CHẠY KHÔNG KỊP RỒI!!';
    charStatusChip.classList.add('panic');
    setCharMood('terrified');
  } else if (newPhase === 'EXPLODED') {
    pathQueue = [];
    charStatusChip.textContent = `💦 Bị ${cfg.name} văng dơ hết mặt rồi!!`;
    charStatusChip.classList.add('panic');
    setCharMood('splatted');
    triggerExplosionVisuals();
  } else if (newPhase === 'CURTAIN') {
    clearCurtainTimers();
    curtainStartedAt = performance.now();
    curtainResetDone = false;
    const resetTotalMs = Math.max(1000, (Number(settings.curtainResetSec) || 2.0) * 1000);
    curtainCountdown.textContent = `Bắt đầu lại sau ${Math.ceil(resetTotalMs / 1000)}s...`;
    charStatusChip.textContent = '🎭 Đang khép màn thay trái mới...';
    charStatusChip.classList.remove('panic');
    curtainOverlay.classList.add('closed');
    audio.playCurtainWhoosh();
    // Wall-clock failsafe timers guarantee reset & open even if browser tab/rAF pauses!
    curtainResetTimer = setTimeout(() => {
      if (phase === 'CURTAIN' && !curtainResetDone) {
        curtainResetDone = true;
        resetRound();
      }
    }, Math.round(resetTotalMs * 0.5));
    curtainOpenTimer = setTimeout(() => {
      if (phase === 'CURTAIN') {
        if (!curtainResetDone) { curtainResetDone = true; resetRound(); }
        curtainOverlay.classList.remove('closed');
        audio.playCurtainWhoosh();
        enterPhase('HIDE');
      }
    }, resetTotalMs + 60);
  }
  if (newPhase !== 'CURTAIN') clearCurtainTimers();
  syncStateToServer(true);
}

function getBurstTarget() {
  const map = settings.fruitBurstTargets;
  if (map && typeof map === 'object') {
    const v = Number(map[currentFruitType]);
    if (Number.isFinite(v) && v >= 10) return Math.round(v);
  }
  return Math.max(10, Number(settings.targetBurstBands) || 1000);
}

function getTension() {
  return Math.max(0, Math.min(1, displayBandCount / getBurstTarget()));
}

function triggerExplosionVisuals() {
  if (burstTriggered) return;
  burstTriggered = true;
  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  fruitGroup.visible = false;
  heldBandMesh.visible = false;
  spawnExplosionDebris();
  triggerGiftActorsExplosionReaction();
  triggerCommenterExplosionSplat();
  audio.playExplosion();
  screenShake = 1.0;
  juiceFlash.classList.add('active');
  setTimeout(() => juiceFlash.classList.remove('active'), 550);
  burstSub.textContent = `Chạy không kịp bị ${cfg.name} văng dơ mặt! Chốt hạ: ${lastWinner}`;
  burstBanner.classList.add('visible');
  explodedCount += 1;
  hudExploded.textContent = String(explodedCount);
  sendWS({
    type: 'watermelon_exploded',
    winner: lastWinner,
    roundNumber,
    fruitType: currentFruitType
  });
  if (pendingExplosionVoice) {
    const txt = pendingExplosionVoice;
    pendingExplosionVoice = null;
    clearTimeout(explosionVoiceTimer);
    explosionVoiceTimer = setTimeout(() => audio.enqueueVoice(txt, 'high'), 220);
  }
}

function resetRound() {
  clearDebris();
  const wasBurst = burstTriggered;
  targetBandCount = 0; displayBandCount = 0;
  melonWobble = 0; melonWobbleVel = 0;
  burstTriggered = false;
  pendingExplosionVoice = null;
  clearTimeout(explosionVoiceTimer);
  swatActive = false;
  pendingSwitchFruit = null;

  // Auto-advance to the NEXT fruit when the current fruit explodes!
  if (wasBurst) {
    const nextType = getNextFruitTypeLocal(currentFruitType);
    applyFruitAppearance(nextType);
    sendWS({ type: 'fruit_auto_advanced', fruitType: nextType });
  }

  const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
  fruitGroup.visible = true;
  fruitGroup.position.set(0, FRUIT_TABLE_Y + 0.24 + cfg.ry * 0.85, FRUIT_TABLE_Z);
  fruitGroup.rotation.set(0, 0, 0);
  fruitMesh.position.set(0, 0, 0);
  beltMesh.position.set(0, 0, 0);
  indivBandsGrp.position.set(0, 0, 0);
  heldBandMesh.visible = false;
  updateFruitPhysics(0, 0);
  burstBanner.classList.remove('visible');
  juiceFlash.classList.remove('active');
  setCharMood('normal');
  charPos.set(0, 0, WALL_Z - 0.42);
  charYaw = 0; pathQueue = [];
  char.body.rotation.set(0, 0, 0);
  char.head.rotation.set(0, 0, 0);
  roundNumber += 1;
  hudRound.textContent = String(roundNumber);
  updateHud();
}

function updateCharacter(dt) {
  const speedMul = Math.max(0.5, Number(settings.charSpeed) || 1.0);
  const t = getTension();
  const hideSec = Math.max(0.3, Number(settings.autoWrapIntervalSec) || 1.0);
  phaseTimer += dt;

  let bob = 0;
  let legL = 0, legR = 0;
  let armLx = 0, armRx = 0, armLz = 0, armRz = 0;
  let bodyRx = 0, bodyRz = 0, headRy = 0;
  let trembleX = 0, trembleZ = 0;
  let showBand = false;
  let showFear = false;

  if (phase === 'HIDE') {
    // Positioned behind lower bunker wall so terrified eyes, helmet & trembling hands gripping top edge clearly show!
    bob = -0.02;
    showFear = t > 0.25;
    const shake = 0.013 + t * 0.010; // Gentle shake even near explosion!
    trembleX = (Math.random() - 0.5) * shake * 2;
    trembleZ = (Math.random() - 0.5) * shake;
    headRy = Math.sin(phaseTimer * 16) * (0.05 + t * 0.04);
    // Both hands raised gripping top wall edge & shivering!
    armLx = -1.55 + Math.sin(phaseTimer * 28) * 0.09;
    armRx = -1.55 - Math.sin(phaseTimer * 28) * 0.09;
    if (settings.autoWrapEnabled !== false && phaseTimer >= hideSec) {
      enterPhase('WALK_TO_BANDS');
    } else if (settings.autoWrapEnabled === false) {
      charStatusChip.textContent = '⏸ Đang tạm dừng tự quấn (bật ở Bảng Điều Khiển)';
    }
  } else if (phase === 'WALK_TO_BANDS') {
    const done = followPath(2.9 * speedMul, dt);
    walkCycle += dt * 11.5 * speedMul;
    legL = Math.sin(walkCycle) * 0.65; legR = -legL;
    armLx = -legL * 0.65; armRx = -legR * 0.65;
    bob = Math.abs(Math.sin(walkCycle)) * 0.07;
    stepSoundTimer -= dt; if (stepSoundTimer <= 0) { audio.playStep(); stepSoundTimer = 0.23 / speedMul; }
    if (done) enterPhase('PICK_BAND');
  } else if (phase === 'PICK_BAND') {
    faceYaw(0, dt);
    const p = Math.min(1, phaseTimer / 0.55);
    const bend = Math.sin(p * Math.PI);
    bodyRx = bend * 0.34;
    armLx = -1.25 - bend * 0.3; armRx = -1.25 - bend * 0.3;
    armLz = -0.22; armRz = 0.22;
    showBand = p > 0.32;
    if (phaseTimer >= 0.58) enterPhase('WALK_TO_MELON');
  } else if (phase === 'WALK_TO_MELON') {
    const done = followPath((t > 0.65 ? 2.1 : 2.8) * speedMul, dt);
    walkCycle += dt * (t > 0.65 ? 9 : 11) * speedMul;
    legL = Math.sin(walkCycle) * 0.56; legR = -legL;
    bob = Math.abs(Math.sin(walkCycle)) * 0.06;
    // BOTH ARMS CLEARLY REACHED STRAIGHT FORWARD holding the taut rubber band!
    armLx = -1.48; armRx = -1.48;
    armLz = -0.22; armRz = 0.22;
    bodyRx = t > 0.65 ? -0.14 : 0.04;
    showBand = true;
    showFear = t > 0.55;
    if (t > 0.55) trembleX = (Math.random() - 0.5) * 0.014;
    stepSoundTimer -= dt; if (stepSoundTimer <= 0) { audio.playStep(); stepSoundTimer = 0.25 / speedMul; }
    if (done) {
      // Wait politely if a commenter NPC is currently tying a band on the fruit!
      if (!isAnyCommenterTying()) enterPhase('WRAP_BAND');
      else faceYaw(0, dt);
    }
  } else if (phase === 'WRAP_BAND') {
    faceYaw(0, dt);
    const dur = 0.58 / Math.max(0.8, speedMul);
    const p = Math.min(1, phaseTimer / dur);
    if (p < 0.5) {
      // Lift both stretched arms high over the fruit!
      const k = p / 0.5;
      armLx = -1.48 - k * 0.72; armRx = -1.48 - k * 0.72;
      armLz = -0.28; armRz = 0.28;
      showBand = true;
    } else {
      if (!wrapDoneInTrip) {
        wrapDoneInTrip = true;
        addBandsInternal(Math.max(1, Number(settings.autoWrapBandsPerTrip) || 1), 'Nhân vật tự quấn', false);
        audio.playBandSnap(getTension());
        triggerBandSnapAnim('#4ade80');
        melonWobbleVel += 9.5;
      }
      const k = (p - 0.5) / 0.5;
      armLx = -2.2 + k * 1.1; armRx = -2.2 + k * 1.1;
      armLz = -0.12; armRz = 0.12;
      showBand = false;
    }
    if (phaseTimer >= dur) {
      if (targetBandCount >= getBurstTarget()) enterPhase('PANIC_RUN');
      else enterPhase('RETREAT_TO_WALL');
    }
  } else if (phase === 'RETREAT_TO_WALL') {
    const done = followPath((t > 0.65 ? 4.8 : 3.6) * speedMul, dt);
    walkCycle += dt * (t > 0.65 ? 20 : 14) * speedMul;
    legL = Math.sin(walkCycle) * 0.85; legR = -legL;
    if (t > 0.65) {
      armLx = -2.2 + Math.sin(walkCycle * 1.5) * 0.5;
      armRx = -2.2 - Math.sin(walkCycle * 1.5) * 0.5;
      showFear = true;
    } else {
      armLx = -legL * 0.8; armRx = -legR * 0.8;
    }
    bob = Math.abs(Math.sin(walkCycle)) * 0.10;
    if (done) enterPhase('PEEK_AT_MELON');
  } else if (phase === 'PEEK_AT_MELON') {
    followPath(3.2 * speedMul, dt);
    faceYaw(0.28, dt); // Face straight toward fruit & camera!
    // Lean playfully out past left wall edge, trembling visibly!
    bodyRz = -peekSide * 0.2;
    const shake = 0.014 + t * 0.010; // Gentle shake even near explosion!
    trembleX = (Math.random() - 0.5) * shake * 2;
    trembleZ = (Math.random() - 0.5) * shake * 1.1;
    headRy = Math.sin(phaseTimer * 18) * (0.06 + t * 0.04);
    armLx = -1.25; armRx = -1.25;
    showFear = true;
    if (phaseTimer >= Math.max(0.85, hideSec)) enterPhase('HIDE');
  } else if (phase === 'SWITCH_SWAT') {
    const arrived = followPath(5.0 * speedMul, dt);
    if (!arrived) {
      walkCycle += dt * 18;
      legL = Math.sin(walkCycle) * 0.8; legR = -legL;
      bob = Math.abs(Math.sin(walkCycle)) * 0.09;
    } else {
      faceYaw(0, dt);
      // Comic windup & big sideways RIGHT ARM SWAT knocking the old fruit off the table!
      if (!swatActive) {
        if (phaseTimer > 0.14) {
          swatActive = true;
          swatFruitVel.set(7.2, 2.8, 0.3);
          audio.playSwatWhoosh();
          spawnSparkles('#ffffff', 12);
          screenShake = 0.28;
        }
        armRx = -1.3; armRz = -0.95;
      } else {
        // Swing arm across body cleanly!
        armRx = -1.4; armRz = 1.15;
        bodyRz = 0.18;
        // Fly old fruit sideways off-screen right with tumble spin!
        swatFruitVel.y -= 9.5 * dt;
        fruitGroup.position.addScaledVector(swatFruitVel, dt);
        fruitGroup.rotation.z -= 10.5 * dt;
        fruitGroup.rotation.x += 4.2 * dt;
        if (fruitGroup.position.x > 3.8 || phaseTimer > 1.35) {
          enterPhase('SWITCH_CHEER');
        }
      }
    }
  } else if (phase === 'SWITCH_CHEER') {
    faceYaw(0.2, dt);
    // Double joyful jump throwing BOTH fists high into the air!
    bob = Math.abs(Math.sin(phaseTimer * 10.5)) * 0.26;
    armLx = -2.6 + Math.sin(phaseTimer * 16) * 0.28;
    armRx = -2.6 - Math.sin(phaseTimer * 16) * 0.28;
    armLz = -0.35; armRz = 0.35;
    showFear = true;
    if (phaseTimer >= 1.25) {
      enterPhase('SWITCH_PLACE_NEW');
    }
  } else if (phase === 'SWITCH_PLACE_NEW') {
    faceYaw(0, dt);
    const p = Math.min(1, phaseTimer / 0.78);
    const easeOut = 1 - Math.pow(1 - p, 3);
    const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
    const targetY = FRUIT_TABLE_Y + 0.24 + cfg.ry * 0.85;
    const arcY = Math.sin(p * Math.PI) * 0.95;
    fruitGroup.position.set(-3.3 * (1 - easeOut), targetY + arcY * (1 - easeOut * 0.2), FRUIT_TABLE_Z);
    fruitGroup.rotation.z = (1 - easeOut) * Math.PI * 1.4;
    if (p >= 1 && !wrapDoneInTrip) {
      wrapDoneInTrip = true;
      fruitGroup.position.set(0, targetY, FRUIT_TABLE_Z);
      fruitGroup.rotation.set(0, 0, 0);
      melonWobbleVel += 10.5;
      audio.playFruitDropPlop();
      spawnSparkles('#4ade80', 18);
    }
    if (phaseTimer >= 1.08) {
      pendingSwitchFruit = null;
      enterPhase('RETREAT_TO_WALL');
    }
  } else if (phase === 'PANIC_RUN') {
    followPath(4.8 * speedMul, dt);
    walkCycle += dt * 24;
    legL = Math.sin(walkCycle) * 0.95; legR = -legL;
    armLx = -2.4 + Math.sin(walkCycle) * 0.5;
    armRx = -2.4 - Math.sin(walkCycle) * 0.5;
    bob = Math.abs(Math.sin(walkCycle)) * 0.14;
    showFear = true;
    if (phaseTimer >= 0.44) enterPhase('EXPLODED');
  } else if (phase === 'EXPLODED') {
    faceYaw(0.28, dt); // Turn straight toward camera so splatted face shows crystal clear!
    const knock = Math.exp(-phaseTimer * 2.2);
    bodyRx = -0.22 * knock;
    armLx = -1.85 + Math.sin(phaseTimer * 15) * 0.35;
    armRx = -1.85 - Math.sin(phaseTimer * 15) * 0.35;
    trembleX = (Math.random() - 0.5) * 0.04 * knock;
    if (phaseTimer >= 2.7) enterPhase('CURTAIN');
  } else if (phase === 'CURTAIN') {
    const resetTotal = Math.max(1.0, Number(settings.curtainResetSec) || 2.0);
    const elapsed = (performance.now() - curtainStartedAt) / 1000;
    const remain = Math.max(0, Math.ceil(resetTotal - elapsed));
    curtainCountdown.textContent = remain > 0 ? `Bắt đầu lại sau ${remain}s...` : 'Sẵn sàng!!';
    if (elapsed >= resetTotal * 0.5 && !curtainResetDone) {
      curtainResetDone = true;
      resetRound();
    }
    if (elapsed >= resetTotal) {
      clearCurtainTimers();
      curtainOverlay.classList.remove('closed');
      audio.playCurtainWhoosh();
      enterPhase('HIDE');
    }
  }

  // Apply transforms cleanly (NO overwriting arms!)
  char.root.position.set(charPos.x + trembleX, bob, charPos.z + trembleZ);
  char.root.rotation.y = charYaw;
  char.body.rotation.x = bodyRx;
  char.body.rotation.z = bodyRz;
  char.head.rotation.y = headRy;
  char.leftLeg.rotation.x = legL;
  char.rightLeg.rotation.x = legR;
  char.leftArm.rotation.set(armLx, 0, armLz);
  char.rightArm.rotation.set(armRx, 0, armRz);

  char.fearBubble.visible = showFear && phase !== 'CURTAIN';
  if (char.fearBubble.visible) {
    char.fearBubble.lookAt(camera.position);
    const pop = 0.94 + Math.sin(phaseTimer * 18) * 0.08;
    char.fearBubble.scale.setScalar(pop);
  }

  // Smooth blinking & live face animation redraw (~24 fps)
  blinkTimer -= dt;
  if (blinkTimer <= 0) {
    if (blinkTimer > -0.14) blinkAmt = Math.sin(((0 - blinkTimer) / 0.14) * Math.PI);
    else { blinkAmt = 0; blinkTimer = 2.6 + Math.random() * 2.2; }
  }
  const nowFace = performance.now();
  if (nowFace - lastFaceRedraw > 42) {
    lastFaceRedraw = nowFace;
    redrawLiveFace(nowFace);
  }

  updateHeldBandVisibility(showBand);
}

// === BANDS, HUD, POPUPS ===
function addBandsInternal(delta, contributorName, isGift = false) {
  if (phase === 'EXPLODED' || phase === 'CURTAIN' || phase === 'PANIC_RUN') return;
  const maxB = getBurstTarget();
  targetBandCount = Math.max(0, targetBandCount + delta);
  if (delta > 0 && contributorName) lastWinner = contributorName;

  if (isGift) {
    if (delta > 0) {
      melonWobbleVel += Math.min(15, 7 + delta * 0.09);
      triggerBandSnapAnim(delta >= 100 ? '#fde047' : '#4ade80');
      audio.playBandSnap(getTension());
    } else {
      melonWobbleVel -= 4.5;
      audio.playBandRemove();
    }
  }
  if (targetBandCount >= maxB) {
    targetBandCount = maxB;
    enterPhase('PANIC_RUN');
  }
  updateHud();
}

function showPopup(text, style = '') {
  const el = document.createElement('div');
  el.className = `band-popup ${style}`;
  el.textContent = text;
  el.style.left = `${50 + (Math.random() - 0.5) * 26}%`;
  popupsLayer.appendChild(el);
  setTimeout(() => el.remove(), 1450);
}

function showGiftBanner(title, sub, variant = '') {
  giftAlertTitle.textContent = title;
  giftAlertSub.textContent = sub;
  giftAlert.className = `gift-alert visible ${variant}`;
  clearTimeout(giftAlertTimer);
  giftAlertTimer = setTimeout(() => giftAlert.classList.remove('visible'), 3000);
}

function updateHud() {
  const maxB = getBurstTarget();
  const pct = Math.min(100, (displayBandCount / maxB) * 100);
  hudBands.textContent = String(Math.round(displayBandCount));
  if (hudTarget) hudTarget.textContent = String(maxB);
  if (hudTensionFill) hudTensionFill.style.width = `${pct.toFixed(1)}%`;
  if (hudDanger) {
    hudDanger.className = 'danger-badge';
    if (pct >= 80) { hudDanger.classList.add('critical'); hudDanger.textContent = 'SẮP NỔ!!'; }
    else if (pct >= 50) { hudDanger.classList.add('warn'); hudDanger.textContent = 'CĂNG QUÁ!'; }
    else { hudDanger.textContent = 'AN TOÀN'; }
  }
}

// === WEBSOCKET ===
let ws = null;
function sendWS(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}
function syncStateToServer(force = false) {
  const now = performance.now();
  if (!force && now - lastSyncTime < 450) return;
  lastSyncTime = now;
  sendWS({
    type: 'game_state_sync',
    state: {
      bandCount: targetBandCount,
      targetBurstBands: getBurstTarget(),
      roundNumber, phase, fruitType: currentFruitType
    }
  });
}

function connectWS() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}?role=game`);
  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case 'init':
          if (msg.settings) {
            settings = { ...settings, ...msg.settings };
            audio.updateSettings(settings);
            applyFruitAppearance(settings.currentFruit || 'watermelon');
          }
          if (msg.status) updateLiveBadge(msg.status);
          if (msg.gameState) {
            explodedCount = Number(msg.gameState.explodedCount) || 0;
            hudExploded.textContent = String(explodedCount);
          }
          if (msg.topDonors) setTop1DonorFromList(msg.topDonors);
          if (msg.likeProgress) {
            recentPill.textContent = `🫰 Nhấp tay ${msg.likeProgress.likeAccumulator}/${msg.likeProgress.likesPerTrigger} (+${msg.likeProgress.likeBands} thun)`;
          }
          updateHud();
          break;
        case 'feed_update':
          if (msg.topDonors) setTop1DonorFromList(msg.topDonors);
          break;
        case 'like_progress': {
          const acc = Number(msg.likeAccumulator) || 0;
          const tgt = Math.max(1, Number(msg.likesPerTrigger) || 50);
          const rew = Math.max(1, Number(msg.likeBands) || 5);
          if (msg.triggered) {
            recentPill.textContent = `🫰 Đủ ${tgt} tym (+${msg.addedBands || rew} thun)!`;
          } else {
            recentPill.textContent = `🫰 Nhấp tay ${acc}/${tgt} (+${rew} thun)`;
          }
          break;
        }
        case 'settings':
          if (msg.settings) {
            settings = { ...settings, ...msg.settings };
            audio.updateSettings(settings);
            // Do NOT instantly swap fruit mesh on settings push — let the swat/cheer/place-new animation handle it!
            updateHud();
          }
          break;
        case 'status': updateLiveBadge(msg.status); break;
        case 'switch_fruit':
          pendingSwitchFruit = {
            fruitType: msg.fruitType,
            nickname: msg.nickname || 'Đại Gia',
            icon: msg.icon || '🥥',
            fruitName: msg.fruitName || 'trái mới'
          };
          if (msg.isGift) {
            spawnOrRefreshGiftActor({
              uniqueId: `gift_sw_${msg.nickname || 'vip'}`,
              nickname: msg.nickname || 'Đại Gia',
              avatarUrl: msg.avatarUrl || '',
              icon: msg.icon || '🥥'
            });
          }
          showPopup(`${pendingSwitchFruit.icon} ĐỔI ${pendingSwitchFruit.fruitName.toUpperCase()}!`, 'vip');
          showGiftBanner(
            `${pendingSwitchFruit.icon} ${pendingSwitchFruit.nickname}`,
            `Hất trái cũ → Đổi sang ${pendingSwitchFruit.fruitName}!`,
            'switch-fruit'
          );
          enterPhase('SWITCH_SWAT');
          break;
        case 'band_event': {
          const ev = msg.event;
          if (!ev) break;
          // Commenters walk right->left across the band zone, wait during burst, and tie their band on arrival!
          if (ev.triggerType === 'comment') {
            enqueueCommenter(ev);
            break;
          }
          const d = Number(ev.deltaBands) || 0;
          addBandsInternal(d, ev.nickname, true);
          const sign = d > 0 ? `+${d}` : String(d);
          showPopup(`${ev.icon || ''} ${sign} DÂY!`, d < 0 ? 'minus' : ev.isVip ? 'vip' : '');
          if (ev.isGift) {
            spawnOrRefreshGiftActor(ev);
            audio.playGiftChime(ev.isVip);
            spawnSparkles(d < 0 ? '#38bdf8' : ev.isVip ? '#fde047' : '#4ade80', ev.isVip ? 26 : 14);
            showGiftBanner(
              d < 0 ? `🛡️ ${ev.nickname} CỨU TRÁI!` : `${ev.isVip ? '👑 ĐẠI GIA' : '🎉'} ${ev.nickname}`,
              d < 0 ? `Gỡ bớt ${Math.abs(d)} sợi dây thun!` : `Tặng ${ev.label || ev.giftName} → ${sign} sợi dây thun!`,
              d < 0 ? 'rescue' : ''
            );
          }
          break;
        }
        case 'voice_announce':
          if (msg.requireBurstState) {
            if (burstTriggered && (phase === 'EXPLODED' || phase === 'CURTAIN')) {
              clearTimeout(explosionVoiceTimer);
              explosionVoiceTimer = setTimeout(() => audio.enqueueVoice(msg.text, 'high'), 220);
            } else {
              // Strictly hold explosion announcement until fruit VISUALLY bursts on screen!
              pendingExplosionVoice = msg.text;
            }
          } else {
            audio.enqueueVoice(msg.text, msg.priority || 'normal');
          }
          break;
        case 'force_burst':
          lastWinner = msg.winner || 'Test Nổ';
          targetBandCount = getBurstTarget();
          displayBandCount = targetBandCount;
          updateFruitPhysics(1, 0);
          enterPhase('PANIC_RUN');
          break;
        case 'force_reset': enterPhase('CURTAIN'); break;
      }
    } catch (err) { console.error(err); }
  };
  ws.onclose = () => setTimeout(connectWS, 2000);
}

function updateLiveBadge(st) {
  if (!st || !livePill || !livePillText) return;
  if (st.connected) { livePill.className = 'demo-pill live'; livePillText.textContent = `LIVE @${st.username}`; }
  else { livePill.className = 'demo-pill'; livePillText.textContent = 'CHẾ ĐỘ DEMO'; }
}

// Auto-start audio immediately (silent fallback listener if normal browser blocks autoplay until first gesture)
audio.unlock();
const tryUnlockAudio = () => {
  if (!audio.isRunning()) audio.unlock();
};
window.addEventListener('pointerdown', tryUnlockAudio, { passive: true });
window.addEventListener('keydown', tryUnlockAudio, { passive: true });

// === MAIN LOOP ===
const clock = new THREE.Clock();
let lastHudTick = 0;

function animate() {
  requestAnimationFrame(animate);
  try {
    const dt = Math.min(0.05, clock.getDelta());

    const diff = targetBandCount - displayBandCount;
    if (Math.abs(diff) > 0.05) displayBandCount += diff * Math.min(1, dt * 6.5);
    else displayBandCount = targetBandCount;

    const tension = getTension();
    audio.setTension(tension);

    melonWobbleVel += (-110 * melonWobble - 7.5 * melonWobbleVel) * dt;
    melonWobble += melonWobbleVel * dt;

    if (!burstTriggered) updateFruitPhysics(tension, melonWobble);

    // Update snap-down rubber band ring animations (with proper GPU disposal!)
    for (let i = snapRings.length - 1; i >= 0; i--) {
      const sr = snapRings[i];
      sr.progress += dt * 4.8;
      const p = Math.min(1, sr.progress);
      const cfg = FRUIT_CONFIG[currentFruitType] || FRUIT_CONFIG.watermelon;
      const startY = cfg.ry + 0.34;
      const y = startY * (1 - Math.pow(p, 1.5));
      const prof = getFruitMaxRadiusAtY(0, tension, melonWobble);
      const stretch = 1.45 - 0.45 * Math.pow(p, 1.8);
      sr.mesh.position.set(0, y, 0);
      sr.mesh.scale.set(prof.r * stretch, prof.r * stretch, 1);
      if (p >= 1) {
        fruitGroup.remove(sr.mesh);
        disposeObj(sr.mesh);
        snapRings.splice(i, 1);
      }
    }

    if (tension > 0.72 && !burstTriggered && phase !== 'CURTAIN') {
      creakTimer -= dt; if (creakTimer <= 0) { audio.playCreak(); creakTimer = 0.65 + (1 - tension) * 1.4; }
      dripTimer -= dt; if (dripTimer <= 0 && tension > 0.78) { spawnJuiceDrip(); dripTimer = 0.25 + (1 - tension) * 0.7; }
    }

    updateCharacter(dt);
    updateGiftActors(dt);
    updateTop1Actor(dt);
    updateCommenters(dt);

    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i];
      d.vel.y -= 13.5 * dt; d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rot.x * dt; d.mesh.rotation.y += d.rot.y * dt; d.mesh.rotation.z += d.rot.z * dt;
      if (d.mesh.position.y < 0.05) {
        d.mesh.position.y = 0.05; d.vel.y *= -0.4; d.vel.x *= 0.76; d.vel.z *= 0.76; d.rot.multiplyScalar(0.7);
      }
    }
    for (let i = juicePool.length - 1; i >= 0; i--) {
      const j = juicePool[i];
      j.vel.y -= 12 * dt; j.mesh.position.addScaledVector(j.vel, dt); j.life -= dt;
      if (j.mesh.position.y < 0.025) { j.mesh.position.y = 0.025; j.vel.set(0, 0, 0); j.mesh.scale.set(1.8, 0.25, 1.8); }
      if (j.life <= 0) { scene.remove(j.mesh); disposeObj(j.mesh); juicePool.splice(i, 1); }
    }
    for (let i = sparkList.length - 1; i >= 0; i--) {
      const sp = sparkList[i];
      sp.vel.y -= 6 * dt; sp.mesh.position.addScaledVector(sp.vel, dt); sp.mesh.rotation.y += dt * 8; sp.life -= dt;
      sp.mesh.scale.setScalar(Math.max(0.01, sp.life));
      if (sp.life <= 0) { scene.remove(sp.mesh); disposeObj(sp.mesh); sparkList.splice(i, 1); }
    }

    const now = performance.now();
    const swayX = Math.sin(now * 0.0005) * 0.12;
    const zoomIn = tension > 0.65 && !burstTriggered ? (tension - 0.65) * 0.65 : 0;
    screenShake = Math.max(0, screenShake - dt * 2.1);
    const shX = (Math.random() - 0.5) * 0.32 * screenShake;
    const shY = (Math.random() - 0.5) * 0.32 * screenShake;
    camera.position.set(baseCamPos.x + swayX + shX, baseCamPos.y + shY, baseCamPos.z - zoomIn);
    camera.lookAt(baseCamTarget.x, baseCamTarget.y, baseCamTarget.z + zoomIn * 0.25);

    renderer.render(scene, camera);

    if (now - lastHudTick > 100) {
      lastHudTick = now; updateHud(); syncStateToServer(false);
    }
  } catch (err) {
    console.error('Frame error recovered:', err);
  }
}

applyFruitAppearance('watermelon');
enterPhase('HIDE');
connectWS();
animate();
