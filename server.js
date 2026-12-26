require('dotenv').config();

const http = require('http');
const path = require('path');
const fs = require('fs');
const express = require('express');
const { WebSocketServer } = require('ws');
const {
  TikTokLiveConnection,
  WebcastEvent,
  ControlEvent,
  SignConfig,
  RoomIdRouteConfig
} = require('tiktok-live-connector');

const { createTugGame, DEFAULT_TUG_SETTINGS } = require('./tug');

RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;

const PORT = Number(process.env.PORT) || 3001;
const SETTINGS_FILE = path.join(__dirname, 'settings.json');

const FRUIT_ORDER = [
  'watermelon', 'coconut', 'pumpkin', 'pineapple', 'melon',
  'orange', 'apple', 'mango', 'peach', 'lemon'
];

const FRUIT_INFO = {
  watermelon: { name: 'Dưa Hấu', icon: '🍉' },
  coconut: { name: 'Trái Dừa', icon: '🥥' },
  pumpkin: { name: 'Bí Ngô', icon: '🎃' },
  pineapple: { name: 'Trái Dứa', icon: '🍍' },
  melon: { name: 'Dưa Lưới', icon: '🍈' },
  orange: { name: 'Trái Cam', icon: '🍊' },
  apple: { name: 'Táo Đỏ', icon: '🍎' },
  mango: { name: 'Trái Xoài', icon: '🥭' },
  peach: { name: 'Trái Đào', icon: '🍑' },
  lemon: { name: 'Chanh Vàng', icon: '🍋' }
};

function getNextFruitType(current) {
  const idx = FRUIT_ORDER.indexOf(current);
  return FRUIT_ORDER[(idx === -1 ? 0 : idx + 1) % FRUIT_ORDER.length];
}

const DEFAULT_GIFT_RULES = [
  { id: 'rose', label: 'Hoa hồng', icon: '🌹', minCoins: 1, maxCoins: 4, action: 'add_bands', bands: 5, fruit: '' },
  { id: 'save5', label: 'Cứu trái (-5)', icon: '🛡️', minCoins: 5, maxCoins: 9, action: 'add_bands', bands: -5, fruit: '' },
  { id: 'heart', label: 'Nhấp tay', icon: '🫰', minCoins: 10, maxCoins: 19, action: 'add_bands', bands: 20, fruit: '' },
  { id: 'save20', label: 'Cứu trái (-20)', icon: '🧊', minCoins: 20, maxCoins: 29, action: 'add_bands', bands: -20, fruit: '' },
  { id: 'coconut', label: 'Đổi Trái Dừa', icon: '🥥', minCoins: 30, maxCoins: 49, action: 'switch_fruit', bands: 0, fruit: 'coconut' },
  { id: 'nextfruit', label: 'Đổi trái tiếp theo', icon: '⏭️', minCoins: 50, maxCoins: 99, action: 'next_fruit', bands: 0, fruit: '' },
  { id: 'vip', label: 'Đại Gia VIP (+100)', icon: '👑', minCoins: 100, maxCoins: 999999, action: 'add_bands', bands: 100, fruit: '' }
];

const DEFAULT_FRUIT_BURST_TARGETS = {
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
};

const DEFAULT_SETTINGS = {
  username: process.env.TIKTOK_USERNAME || '',
  apiKey: process.env.EULER_API_KEY || '',
  allowComment: true,
  allowGift: true,
  allowFollow: true,
  allowLike: true,
  commentBands: 1,
  followBands: 2,
  likesPerTrigger: 50,
  likeBands: 5,
  minGiftCoins: 1,
  targetBurstBands: 1000,
  fruitBurstTargets: { ...DEFAULT_FRUIT_BURST_TARGETS },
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
  voiceVolume: 0.95,
  voiceStyle: 'google',
  giftRules: DEFAULT_GIFT_RULES,
  gameMode: 'fruit', // 'fruit' = Quan day thun trai cay | 'tug' = Keo co 2 phe
  tug: { ...DEFAULT_TUG_SETTINGS }
};

let settings = loadSettings();

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const saved = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
      const merged = { ...DEFAULT_SETTINGS, ...saved };
      if (!merged.apiKey && process.env.EULER_API_KEY) {
        merged.apiKey = process.env.EULER_API_KEY;
      }
      if (!merged.username && process.env.TIKTOK_USERNAME) {
        merged.username = process.env.TIKTOK_USERNAME;
      }
      if (!Array.isArray(merged.giftRules) || merged.giftRules.length === 0) {
        merged.giftRules = DEFAULT_GIFT_RULES.map((r) => ({ ...r }));
      }
      if (!FRUIT_INFO[merged.currentFruit]) merged.currentFruit = 'watermelon';
      merged.fruitBurstTargets = {
        ...DEFAULT_FRUIT_BURST_TARGETS,
        ...(saved.fruitBurstTargets && typeof saved.fruitBurstTargets === 'object' ? saved.fruitBurstTargets : {})
      };
      merged.tug = { ...DEFAULT_TUG_SETTINGS, ...(saved.tug && typeof saved.tug === 'object' ? saved.tug : {}) };
      if (merged.gameMode !== 'tug') merged.gameMode = 'fruit';
      return merged;
    }
  } catch (err) {
    console.warn('Khong doc duoc settings.json, dung mac dinh:', err.message);
  }
  return {
    ...DEFAULT_SETTINGS,
    fruitBurstTargets: { ...DEFAULT_FRUIT_BURST_TARGETS },
    giftRules: DEFAULT_GIFT_RULES.map((r) => ({ ...r })),
    tug: { ...DEFAULT_TUG_SETTINGS }
  };
}

function isTugMode() {
  return settings.gameMode === 'tug';
}

function getFruitBurstTarget(fruitType) {
  const ft = fruitType && FRUIT_INFO[fruitType] ? fruitType : (settings.currentFruit || 'watermelon');
  const map = settings.fruitBurstTargets || DEFAULT_FRUIT_BURST_TARGETS;
  const val = Number(map[ft]);
  if (Number.isFinite(val) && val >= 10) return Math.round(val);
  return Math.max(10, Number(settings.targetBurstBands) || 1000);
}

function saveSettings() {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.warn('Khong luu duoc settings.json:', err.message);
  }
}

// === TRANG THAI HE THONG & GAME ===
let tiktokConnection = null;
let liveStatus = {
  connected: false,
  connecting: false,
  username: settings.username || '',
  roomId: '',
  viewerCount: 0,
  error: '',
  apiKeySet: Boolean(settings.apiKey)
};

let gameState = {
  bandCount: 0,
  targetBurstBands: getFruitBurstTarget(settings.currentFruit || 'watermelon'),
  roundNumber: 1,
  explodedCount: 0,
  phase: 'HIDE',
  fruitType: settings.currentFruit || 'watermelon',
  lastContributor: 'Tự động',
  lastBurstWinner: ''
};

let donorMap = new Map();
let recentEvents = [];
let logs = [];
let simSeq = 1;
let likeAccumulator = 0;

// === BO LOC TEN NHAY CAM / TUC TIU TRANH HAN CHE TIKTOK LIVE ===
// Dung word boundary + phan biet dau voi nhung tu ngan de KHONG chan nham ten dep (Phuc, Duc, Binh, Dung, Anh...)
const EXACT_BAD_WORDS_RAW = [
  // Tieng Viet co dau (so sanh chinh xac ca dau)
  'địt', 'đụ', 'đéo', 'đĩ', 'đm', 'đmm', 'đcm', 'đcmm', 'đkm', 'đkmm',
  'lồn', 'cặc', 'buồi', 'cứt', 'phò', 'chịch', 'nứng', 'địt mẹ', 'đụ mẹ',
  'con đĩ', 'đồ đĩ', 'thằng chó', 'con chó', 'óc chó', 'súc vật', 'chết đi',
  'tự tử', 'giết người', 'chém giết', 'khủng bố', 'ma túy', 'cần sa', 'đập đá',
  'tài xỉu', 'cá độ', 'lô đề', 'xóc đĩa', 'nổ hũ', 'mại dâm', 'kích dục',
  'đi khách', 'lừa đảo', 'mất dạy', 'vãi lồn', 'vãi cặc', 'như lồn', 'như cặc',
  'bú cu', 'bú lồn', 'chó đẻ', 'đĩ mẹ', 'mẹ kiếp', 'con mẹ mày', 'đéo mẹ'
];

const EXACT_BAD_TOKENS_NORM = new Set([
  // Viet tat / khong dau pho bien
  'dm', 'dmm', 'dcm', 'dcmm', 'dkm', 'dkmm', 'vcl', 'vkl', 'vl', 'cl', 'clm', 'cmm', 'cc',
  'dit', 'ditme', 'dume', 'ducc', 'lon', 'loz', 'lonz', 'cac', 'cak', 'buoi', 'chich',
  'occho', 'thangcho', 'concho', 'sucvat', 'matday', 'conmemay', 'chode', 'dime',
  'vailon', 'vaicac', 'buclon', 'bucu', 'djt', 'd1t', 'l0n', 'c4c', 'vklz', 'vcll',
  // Tieng Anh & tu nhay cam 18+
  'fuck', 'fucking', 'fucker', 'fck', 'fuk', 'shit', 'bullshit', 'bitch', 'asshole',
  'dick', 'cock', 'pussy', 'cunt', 'whore', 'slut', 'nigger', 'nigga', 'faggot',
  'retard', 'porn', 'pornhub', 'sex', 'sexy18', 'xxx', 'nsfw', 'hentai', 'nude',
  'onlyfans', 'jav', 'xnxx', 'xvideos',
  // Co bac / lua dao / cam TikTok
  'taixiu', 'kubet', 'sunwin', 'go88', 'hitclub', 'rikvip', 'casino', 'xocdia',
  'nohu', 'matuy', 'heroin', 'cocaine', 'maidam', 'kichduc', 'luadao', 'scam',
  'khungbo', 'telegram', 'chuyenkhoan', '18+', '69'
]);

const EXACT_BAD_PHRASES_NORM = [
  'tai xiu', 'ca do', 'lo de', 'xoc dia', 'no hu', 'ban ca', 'ma tuy', 'can sa',
  'dap da', 'tu tu', 'giet nguoi', 'chem giet', 'khung bo', 'mai dam', 'kich duc',
  'di khach', 'lua dao', 'sugar baby', 'sugar daddy', 'gai goi', 'show hang',
  'dit me', 'du me', 'con me may', 'oc cho', 'thang cho', 'con cho', 'suc vat',
  'mat day', 'vai lon', 'vai cac', 'cho de', 'di me', 'me kiep', 'bu cu', 'bu lon',
  'nhu lon', 'nhu cac', 'chet di', 'chuyen khoan', 'cho so', 'soi cau'
];

function stripDiacritics(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normalizeToken(tok) {
  return stripDiacritics(String(tok || '').toLowerCase())
    .replace(/[@]/g, 'a')
    .replace(/[$]/g, 's')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/[^a-z0-9+]/g, '');
}

function normalizeRawLower(str) {
  return String(str || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const SUBSTRING_BAD_TERMS = [
  'kubet', 'sunwin', 'go88', 'hitclub', 'rikvip', 'taixiu', 'xocdia', 'nohu',
  'pornhub', 'onlyfans', 'xnxx', 'xvideos', 'hentai', 'telegram', 'chuyenkhoan',
  'matuy', 'heroin', 'cocaine', 'maidam', 'kichduc', 'luadao', 'khungbo',
  'ditme', 'vailon', 'vaicac', 'occho', 'thangcho', 'conmemay', 'sucvat'
];

function isTokenBad(rawToken) {
  const lowerClean = String(rawToken || '').toLowerCase().replace(/^[^a-zA-ZÀ-ỹ0-9+]+|[^a-zA-ZÀ-ỹ0-9+]+$/g, '');
  if (!lowerClean) return false;
  if (EXACT_BAD_WORDS_RAW.includes(lowerClean)) return true;
  const norm = normalizeToken(lowerClean);
  if (!norm) return false;
  if (EXACT_BAD_TOKENS_NORM.has(norm)) return true;
  // Bat bien the lap ky tu kieu "vllll", "dmmmm", "looonn"
  const collapsed = norm.replace(/(.)\1+/g, '$1');
  if (collapsed.length >= 2 && EXACT_BAD_TOKENS_NORM.has(collapsed)) return true;
  // Bat tu cam ro rang gan them so/ky tu kieu "kubet68", "sunwin99", "user_vcl"
  if (SUBSTRING_BAD_TERMS.some((term) => norm.includes(term))) return true;
  const alphaOnly = norm.replace(/[0-9+]/g, '');
  if (alphaOnly.length >= 2 && EXACT_BAD_TOKENS_NORM.has(alphaOnly) && !['di', 'du', 'cu', 'cc'].includes(alphaOnly)) return true;
  return false;
}

function maskRestrictedPhrases(text) {
  let out = String(text || '');
  // Xoa cum tu co dau truoc
  EXACT_BAD_WORDS_RAW.filter((p) => p.includes(' ')).forEach((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(^|[\\s_.,!?;:-])${escaped}(?=$|[\\s_.,!?;:-])`, 'gi'), '$1 ');
  });
  // Xoa cum tu khong dau / leetspeak theo ranh gioi tu
  const words = out.split(/\s+/).filter(Boolean);
  const keep = new Array(words.length).fill(true);
  const normWords = words.map((w) => normalizeToken(w));

  for (const phrase of EXACT_BAD_PHRASES_NORM) {
    const pParts = phrase.split(' ');
    for (let i = 0; i <= normWords.length - pParts.length; i++) {
      let match = true;
      for (let j = 0; j < pParts.length; j++) {
        if (normWords[i + j] !== pParts[j]) { match = false; break; }
      }
      if (match) {
        for (let j = 0; j < pParts.length; j++) keep[i + j] = false;
      }
    }
  }
  for (let i = 0; i < words.length; i++) {
    if (keep[i] && isTokenBad(words[i])) keep[i] = false;
  }
  return words.filter((_, i) => keep[i]).join(' ').replace(/\s+/g, ' ').trim();
}

function isRestrictedName(rawName) {
  const s = String(rawName || '').trim();
  if (!s) return false;
  const cleaned = maskRestrictedPhrases(s);
  const origNorm = s.replace(/\s+/g, ' ').trim();
  if (cleaned !== origNorm) return true;
  const lower = normalizeRawLower(s);
  return EXACT_BAD_WORDS_RAW.some((p) => p.includes(' ') && lower.includes(p));
}

function sanitizeGiftSenderName(rawName) {
  const cleaned = maskRestrictedPhrases(rawName);
  return cleaned || 'khách quý';
}

// === LOI CHAO NGUOI XEM & THOAI MC TU DONG CACH 10S (BU KHOANG LANG) ===
let lastWelcomeAt = 0;
let lastVoiceBroadcastAt = 0;
let idleChatterIdx = 0;
let clientVoiceBusy = false;
let clientVoiceBusySince = 0;
let lastExplodedRoundKey = '';

function isVoiceBusyNow() {
  if (clientVoiceBusy && Date.now() - clientVoiceBusySince < 14000) return true;
  clientVoiceBusy = false;
  return false;
}

// Strictly NO gift-begging / donate words in any automated voice line!
const IDLE_CHATTER_LINES = [
  () => 'Cả nhà hãy cùng em cột quả này cho đến khi nó vỡ nhé!',
  () => 'Quả này nổ lớn lắm nhớ bịt tai lại nhé!',
  (f, nextF) => `Thử thách ${f} xong em sẽ đổi ${nextF} thử độ cứng như nào!`,
  (f) => `Ôi ${f} căng lắm rồi cả nhà ơi, cùng nhau nhấp tay thả tim mạnh lên nào!`,
  (f, nextF) => `Hồi hộp quá cả nhà ơi, không biết bao nhiêu sợi dây thun nữa thì ${f} nổ tung để chuyển sang ${nextF} đây!`,
  () => 'Quả này nổ lớn lắm nhớ bịt tai lại nhé!',
  () => 'Cả nhà đang xem live nhớ thả tim cho em nhé, đủ mốc là cộng thêm dây thun liền luôn!'
];

function startIdleChatterTimer() {
  setInterval(() => {
    if (!settings.voiceEnabled) return;
    // NEVER queue idle chatter while another line is actively speaking OR right after another line!
    if (isVoiceBusyNow()) return;
    if (Date.now() - lastVoiceBroadcastAt < 9000) return;
    if (isTugMode()) {
      speakVoice(tugGame.idleLine(), 'normal');
      return;
    }
    const curType = gameState.fruitType || 'watermelon';
    const nextType = getNextFruitType(curType);
    const fruitName = (FRUIT_INFO[curType] || FRUIT_INFO.watermelon).name;
    const nextFruitName = (FRUIT_INFO[nextType] || FRUIT_INFO.coconut).name;
    const lineFn = IDLE_CHATTER_LINES[idleChatterIdx % IDLE_CHATTER_LINES.length];
    idleChatterIdx += 1;
    const text = lineFn(fruitName, nextFruitName);
    lastVoiceBroadcastAt = Date.now();
    clientVoiceBusy = true;
    clientVoiceBusySince = Date.now();
    broadcast({ type: 'voice_announce', priority: 'normal', text });
  }, 10000);
}
startIdleChatterTimer();

function broadcastLikeProgress(triggered = false, addedBands = 0) {
  const target = Math.max(1, Number(settings.likesPerTrigger) || 50);
  const reward = Math.max(1, Number(settings.likeBands) || 5);
  broadcast({
    type: 'like_progress',
    likeAccumulator,
    likesPerTrigger: target,
    likeBands: reward,
    triggered,
    addedBands
  });
}

function handleLikeBurst(count, user) {
  const target = Math.max(1, Number(settings.likesPerTrigger) || 50);
  const reward = Math.max(1, Number(settings.likeBands) || 5);
  likeAccumulator += Math.max(1, Number(count) || 1);
  let triggers = 0;
  while (likeAccumulator >= target) {
    likeAccumulator -= target;
    triggers += 1;
  }
  const addedBands = triggers * reward;
  if (triggers > 0) {
    addLog('gift', `🫰 Đủ ${triggers * target} nhấp tay (tym) → +${addedBands} sợi dây thun!`);
    applyBandEvent({
      ...(user || { uniqueId: 'like_team', nickname: 'Hội Nhấp Tay' }),
      triggerType: 'like',
      deltaBands: addedBands,
      icon: '🫰',
      label: `Đủ ${target} tym`
    });
    if (settings.voiceEnabled) {
      lastVoiceBroadcastAt = Date.now();
      clientVoiceBusy = true;
      clientVoiceBusySince = Date.now();
      broadcast({
        type: 'voice_announce',
        priority: 'normal',
        text: `Cảm ơn anh chị đã nhấp tay, cộng thêm ${addedBands} thun!`
      });
    }
  }
  broadcastLikeProgress(triggers > 0, addedBands);
}

// === EXPRESS SERVER ===
const app = express();
app.use(express.json({ limit: '5mb' }));
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three/build')));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/avatar-proxy', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl || typeof targetUrl !== 'string' || !/^https?:\/\//i.test(targetUrl)) {
    return res.status(400).send('Invalid URL');
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://www.tiktok.com/'
      }
    });
    clearTimeout(timeout);
    if (!response.ok) return res.status(502).send('Failed to fetch avatar');
    res.setHeader('Content-Type', response.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch (_) {
    res.status(502).send('Avatar proxy error');
  }
});

app.get('/api/tts', async (req, res) => {
  const text = String(req.query.text || '').trim().slice(0, 220);
  if (!text) return res.status(400).send('Missing text');
  try {
    const ttsUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(text)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const response = await fetch(ttsUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/'
      }
    });
    clearTimeout(timeout);
    if (!response.ok) return res.status(502).send('TTS upstream error');
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch (_) {
    res.status(502).send('TTS proxy error');
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

function broadcast(payload) {
  const raw = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(raw);
  });
}

function addLog(level, text) {
  const time = new Date().toTimeString().slice(0, 8);
  const entry = { time, level, text };
  logs.unshift(entry);
  if (logs.length > 100) logs.pop();
  console.log(`[${time}] [${level.toUpperCase()}] ${text}`);
  broadcast({ type: 'log', entry });
}

// Gui giong doc toi dung man hinh game dang chay (trai cay: voice_announce | keo co: tug_voice)
function speakVoice(text, priority = 'normal') {
  if (!settings.voiceEnabled || !text) return;
  lastVoiceBroadcastAt = Date.now();
  clientVoiceBusy = true;
  clientVoiceBusySince = Date.now();
  broadcast({ type: isTugMode() ? 'tug_voice' : 'voice_announce', priority, text });
}

// === GAME KEO CO 2 PHE ===
const tugGame = createTugGame({
  broadcast,
  addLog,
  sanitizeName: sanitizeGiftSenderName,
  getSettings: () => settings,
  saveSettings,
  speak: speakVoice
});

function setGameMode(mode) {
  const next = mode === 'tug' ? 'tug' : 'fruit';
  if (settings.gameMode === next) {
    broadcast({ type: 'game_mode', mode: next });
    return;
  }
  settings.gameMode = next;
  saveSettings();
  addLog('success', next === 'tug' ? '🪢 Đã chuyển sang chế độ KÉO CO 2 PHE.' : '🍉 Đã chuyển về chế độ QUẤN DÂY THUN TRÁI CÂY.');
  broadcast({ type: 'settings', settings });
  broadcast({ type: 'game_mode', mode: next });
}

function getTopDonors() {
  return Array.from(donorMap.values())
    .sort((a, b) => b.totalBands - a.totalBands)
    .slice(0, 8);
}

function recordDonor({ uniqueId, nickname, avatarUrl, deltaBands, coins }) {
  if (!uniqueId || deltaBands <= 0) return;
  const cur = donorMap.get(uniqueId) || {
    uniqueId,
    nickname: nickname || uniqueId,
    avatarUrl: avatarUrl || '',
    totalBands: 0,
    totalCoins: 0
  };
  cur.nickname = nickname || cur.nickname;
  if (avatarUrl) cur.avatarUrl = avatarUrl;
  cur.totalBands += deltaBands;
  cur.totalCoins += coins || 0;
  donorMap.set(uniqueId, cur);
}

function pushRecentEvent(ev) {
  recentEvents.unshift({ ...ev, time: new Date().toTimeString().slice(0, 8) });
  if (recentEvents.length > 12) recentEvents.pop();
  broadcast({ type: 'feed_update', recentEvents, topDonors: getTopDonors() });
}

function matchGiftRule(totalCoins, giftName = '') {
  const rules = Array.isArray(settings.giftRules) ? settings.giftRules : DEFAULT_GIFT_RULES;
  const sorted = [...rules].sort((a, b) => (Number(b.minCoins) || 0) - (Number(a.minCoins) || 0));
  for (const r of sorted) {
    const min = Number(r.minCoins) || 0;
    const max = Number(r.maxCoins) || 999999;
    if (totalCoins >= min && totalCoins <= max) return r;
  }
  return {
    id: 'fallback',
    label: giftName || 'Quà tặng',
    icon: '🎁',
    action: 'add_bands',
    minCoins: 1,
    maxCoins: 999999,
    bands: Math.max(1, Math.round(totalCoins)),
    fruit: ''
  };
}

function triggerFruitSwitch({ fruitType, nickname, avatarUrl = '', giftName, isGift = false, icon = '' }) {
  if (!FRUIT_INFO[fruitType]) return;
  const info = FRUIT_INFO[fruitType];
  settings.currentFruit = fruitType;
  gameState.fruitType = fruitType;
  gameState.targetBurstBands = getFruitBurstTarget(fruitType);
  saveSettings();

  addLog(isGift ? 'vip' : 'info', `${info.icon} ${nickname || 'Chủ kênh'} đã đổi sang ${info.name}!`);
  broadcast({ type: 'settings', settings });
  broadcast({ type: 'game_state', gameState });
  broadcast({
    type: 'switch_fruit',
    fruitType,
    nickname: isGift ? sanitizeGiftSenderName(nickname) : (nickname || 'Chủ kênh'),
    avatarUrl: avatarUrl || '',
    giftName: giftName || '',
    icon: icon || info.icon,
    fruitName: info.name,
    isGift
  });

  if (isGift) {
    const safeSpokenName = sanitizeGiftSenderName(nickname);
    if (safeSpokenName !== String(nickname || '').trim()) {
      addLog('warn', `🛡️ [LỌC TÊN QUÀ] "${nickname}" → đọc thành "${safeSpokenName}"`);
    }
    broadcast({
      type: 'voice_announce',
      priority: 'high',
      text: `Yeah yeah! Cảm ơn vị đại gia ${safeSpokenName} đã tặng ${giftName || 'quà'}! Hất trái cũ qua một bên, đổi sang ${info.name} làm lại từ đầu luôn!`
    });
  }
}

function applyBandEvent({ uniqueId, nickname, avatarUrl, triggerType, giftName, giftCoins, repeatCount, deltaBands, icon, label }) {
  const isVip = (giftCoins || 0) >= 100 || Math.abs(deltaBands) >= 100;
  const isGift = triggerType === 'gift' || triggerType === 'sim_gift';
  const rawNick = nickname || 'Khán giả';
  const displayNick = isGift
    ? sanitizeGiftSenderName(rawNick)
    : (isRestrictedName(rawNick) ? 'Khán giả' : rawNick);

  if (!isGift && displayNick !== rawNick) {
    addLog('warn', `🛡️ [LỌC TÊN CMT] Đã ẩn tên nhạy cảm "${rawNick}" → "${displayNick}"`);
  }

  if (deltaBands > 0) {
    recordDonor({ uniqueId, nickname: rawNick, avatarUrl, deltaBands, coins: giftCoins || 0 });
  }
  gameState.lastContributor = displayNick;

  const eventPayload = {
    id: `ev_${Date.now()}_${simSeq++}`,
    uniqueId,
    nickname: displayNick,
    rawNickname: rawNick,
    avatarUrl: avatarUrl || '',
    triggerType,
    giftName: giftName || '',
    giftCoins: Number(giftCoins) || 0,
    repeatCount: Number(repeatCount) || 1,
    deltaBands: Number(deltaBands) || 0,
    icon: icon || (deltaBands < 0 ? '🛡️' : isVip ? '👑' : isGift ? '🌹' : '💬'),
    label: label || '',
    isVip,
    isGift
  };

  pushRecentEvent(eventPayload);
  broadcast({ type: 'band_event', event: eventPayload });

  if (isGift && deltaBands !== 0) {
    const qtyStr = eventPayload.repeatCount > 1 ? `${eventPayload.repeatCount} ` : '';
    // Strip trailing "(+20)" / "(-5)" from rule label so TTS reads naturally with the live updated number!
    const rawName = (eventPayload.giftName || 'quà').replace(/\s*\([+-]?\d+[^)]*\)\s*/g, '').trim() || 'quà';
    const curFruitName = (FRUIT_INFO[gameState.fruitType] || FRUIT_INFO.watermelon).name;
    const spokenName = sanitizeGiftSenderName(rawNick);
    if (spokenName !== rawNick.trim()) {
      addLog('warn', `🛡️ [LỌC TÊN QUÀ] "${rawNick}" → đọc thành "${spokenName}"`);
    }
    let voiceText = '';
    if (deltaBands > 0) {
      voiceText = isVip
        ? `Woa! Cảm ơn vị đại gia ${spokenName} đã tặng ${qtyStr}${rawName}! Cộng thẳng ${deltaBands} sợi dây thun vô ${curFruitName} luôn!`
        : `Cảm ơn vị đại gia ${spokenName} đã tặng ${qtyStr}${rawName}! Cộng thêm ${deltaBands} sợi dây thun!`;
    } else {
      voiceText = `Cảm ơn ${spokenName} đã tặng ${qtyStr}${rawName}! Cứu ${curFruitName}, gỡ bớt ${Math.abs(deltaBands)} sợi dây thun!`;
    }
    broadcast({ type: 'voice_announce', priority: isVip ? 'high' : 'normal', text: voiceText });
    lastVoiceBroadcastAt = Date.now();
  }
}

// === TRICH XUAT TIKTOK LIVE CONNECTOR v2.x ===
function pickAvatarUrl(imgModel) {
  if (!imgModel) return '';
  if (Array.isArray(imgModel.urlList) && imgModel.urlList.length > 0) return imgModel.urlList[0];
  if (Array.isArray(imgModel.url) && imgModel.url.length > 0) return imgModel.url[0];
  return '';
}

function extractUserInfo(data) {
  const u = (data && data.user) || data || {};
  const uniqueId = u.displayId || u.uniqueId || data.uniqueId || u.id || data.userId || 'tiktok_user';
  const nickname = u.nickname || data.nickname || uniqueId;
  const avatarUrl =
    pickAvatarUrl(u.avatarThumb) ||
    pickAvatarUrl(u.avatarMedium) ||
    pickAvatarUrl(u.avatarJpg) ||
    pickAvatarUrl(u.profilePicture) ||
    (typeof data.profilePictureUrl === 'string' ? data.profilePictureUrl : '');
  return { uniqueId: String(uniqueId), nickname: String(nickname), avatarUrl };
}

function extractGiftInfo(data) {
  const g = data.gift || data.giftDetails || {};
  const ext = data.extendedGiftInfo || {};
  const giftName = g.name || g.giftName || ext.name || data.giftName || `Quà #${data.giftId || ''}`;
  const diamondPerUnit =
    Number(g.diamondCount ?? g.diamond_count ?? ext.diamond_count ?? ext.diamondCount ?? data.diamondCount ?? 1) || 1;
  const repeatCount = Number(data.repeatCount || 1) || 1;
  const totalCoins = diamondPerUnit * repeatCount;
  const giftType = Number(g.type ?? ext.type ?? data.giftType ?? 0);
  const repeatEnd = Boolean(Number(data.repeatEnd || 0));
  return { giftName, diamondPerUnit, repeatCount, totalCoins, giftType, repeatEnd };
}

async function disconnectTikTok() {
  if (tiktokConnection) {
    try { await tiktokConnection.disconnect(); } catch (_) {}
    tiktokConnection = null;
  }
  liveStatus.connected = false;
  liveStatus.connecting = false;
  liveStatus.roomId = '';
  liveStatus.viewerCount = 0;
  broadcast({ type: 'status', status: liveStatus });
}

async function resolveRoomIdDirect(cleanUser) {
  try {
    const url = `https://www.tiktok.com/api-live/user/room/?aid=1988&uniqueId=${encodeURIComponent(cleanUser)}&sourceType=54`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36' }
    });
    clearTimeout(timeout);
    if (!res.ok) return '';
    const json = await res.json();
    const rid = json?.data?.user?.roomId || json?.data?.liveRoom?.roomId || '';
    return rid && /^\d+$/.test(String(rid)) ? String(rid) : '';
  } catch (_) {
    return '';
  }
}

async function connectTikTok(rawUsername, rawApiKey) {
  const cleanUser = (rawUsername || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '')
    .split(/[/?]/)[0];

  if (!cleanUser) {
    liveStatus.error = 'Vui lòng nhập ID kênh TikTok (không gồm @)';
    broadcast({ type: 'status', status: liveStatus });
    addLog('error', liveStatus.error);
    return;
  }

  const apiKey = rawApiKey !== undefined ? rawApiKey.trim() : (settings.apiKey || '').trim();
  settings.username = cleanUser;
  if (apiKey) settings.apiKey = apiKey;
  saveSettings();

  await disconnectTikTok();

  liveStatus.username = cleanUser;
  liveStatus.connecting = true;
  liveStatus.error = '';
  liveStatus.apiKeySet = Boolean(settings.apiKey);
  broadcast({ type: 'status', status: liveStatus });
  addLog('info', `Đang kết nối tới TikTok Live @${cleanUser}...`);

  try {
    if (settings.apiKey) {
      SignConfig.apiKey = settings.apiKey;
      SignConfig.cachedInstances = undefined;
    }

    const directRoomId = await resolveRoomIdDirect(cleanUser);
    if (directRoomId) addLog('info', `Đã tìm thấy Room ID: ${directRoomId}`);

    const connOptions = {
      processInitialData: false,
      enableExtendedGiftInfo: true,
      fetchRoomInfoOnConnect: !directRoomId
    };
    if (settings.apiKey) connOptions.apiKey = settings.apiKey;

    const seenMsgIds = new Set();
    const markSeen = (key) => {
      if (!key) return false;
      if (seenMsgIds.has(key)) return true;
      seenMsgIds.add(key);
      if (seenMsgIds.size > 400) seenMsgIds.delete(seenMsgIds.values().next().value);
      return false;
    };

    const conn = new TikTokLiveConnection(cleanUser, connOptions);
    tiktokConnection = conn;

    conn.on(ControlEvent.CONNECTED, (state) => {
      liveStatus.connected = true;
      liveStatus.connecting = false;
      liveStatus.roomId = state?.roomId || conn.roomId || '';
      liveStatus.error = '';
      broadcast({ type: 'status', status: liveStatus });
      addLog('success', `✅ Đã kết nối Live @${cleanUser} (Room: ${liveStatus.roomId})`);
    });

    conn.on(ControlEvent.DISCONNECTED, () => {
      if (tiktokConnection !== conn) return;
      liveStatus.connected = false;
      liveStatus.connecting = false;
      broadcast({ type: 'status', status: liveStatus });
      addLog('warn', `⚠️ Đã ngắt kết nối khỏi @${cleanUser}`);
    });

    conn.on(ControlEvent.ERROR, (err) => {
      addLog('error', `Lỗi TikTok: ${err?.info || err?.message || String(err)}`);
    });

    conn.on(WebcastEvent.ROOM_USER, (data) => {
      liveStatus.viewerCount = Number(data.total ?? data.viewerCount ?? data.totalUser ?? 0);
      broadcast({ type: 'status', status: liveStatus });
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      if (liveStatus.connecting) return;
      addLog('warn', `Phiên Live @${cleanUser} đã kết thúc.`);
      disconnectTikTok();
    });

    conn.on(WebcastEvent.CHAT, (data) => {
      if (!settings.allowComment) return;
      const msgKey = data.common?.msgId ? `chat_${data.common.msgId}` : '';
      if (markSeen(msgKey)) return;
      const comment = String(data.content ?? data.comment ?? '').trim();
      if (!comment) return;
      const user = extractUserInfo(data);
      if (isTugMode()) {
        addLog('chat', `💬 ${user.nickname}: ${comment}`);
        tugGame.handleComment(user, comment);
        return;
      }
      const delta = Number(settings.commentBands) || 1;
      addLog('chat', `💬 ${user.nickname}: ${comment} (+${delta} thun)`);
      applyBandEvent({ ...user, triggerType: 'comment', deltaBands: delta, icon: '💬', label: `"${comment.slice(0, 32)}"` });
    });

    conn.on(WebcastEvent.GIFT, (data) => {
      if (!settings.allowGift) return;
      const gift = extractGiftInfo(data);
      if (gift.giftType === 1 && !gift.repeatEnd) return;
      const msgKey = data.common?.msgId ? `gift_${data.common.msgId}` : '';
      if (markSeen(msgKey)) return;
      if (gift.totalCoins < (Number(settings.minGiftCoins) || 1)) return;

      const user = extractUserInfo(data);
      if (isTugMode()) {
        tugGame.handleGift(user, gift);
        return;
      }
      const rule = matchGiftRule(gift.totalCoins, gift.giftName);

      // Kiem tra rule doi trai tiep theo (hoac doi trai cu the)
      if (rule.action === 'next_fruit') {
        const nextType = getNextFruitType(gameState.fruitType);
        triggerFruitSwitch({
          fruitType: nextType,
          nickname: user.nickname,
          avatarUrl: user.avatarUrl,
          giftName: `${gift.repeatCount}x ${gift.giftName}`,
          isGift: true,
          icon: FRUIT_INFO[nextType].icon
        });
        return;
      }
      if (rule.action === 'switch_fruit' && rule.fruit && FRUIT_INFO[rule.fruit]) {
        triggerFruitSwitch({
          fruitType: rule.fruit,
          nickname: user.nickname,
          avatarUrl: user.avatarUrl,
          giftName: `${gift.repeatCount}x ${gift.giftName}`,
          isGift: true,
          icon: rule.icon || FRUIT_INFO[rule.fruit].icon
        });
        return;
      }

      const unitRule = matchGiftRule(gift.diamondPerUnit, gift.giftName);
      let deltaBands = Number(rule.bands) || 0;
      if (gift.repeatCount > 1 && gift.diamondPerUnit < 5 && unitRule.action !== 'switch_fruit' && unitRule.action !== 'next_fruit' && (Number(unitRule.bands) || 0) !== 0) {
        deltaBands = unitRule.bands * gift.repeatCount;
      }

      const isVip = gift.totalCoins >= 100 || Math.abs(deltaBands) >= 100;
      addLog(
        deltaBands < 0 ? 'warn' : isVip ? 'vip' : 'gift',
        `${rule.icon || '🎁'} ${user.nickname} tặng ${gift.repeatCount}x ${gift.giftName} (${gift.totalCoins} xu) → ${deltaBands >= 0 ? '+' : ''}${deltaBands} thun`
      );

      applyBandEvent({
        ...user,
        triggerType: 'gift',
        giftName: gift.giftName,
        giftCoins: gift.totalCoins,
        repeatCount: gift.repeatCount,
        deltaBands,
        icon: rule.icon || (deltaBands < 0 ? '🛡️' : isVip ? '👑' : '🎁'),
        label: `${gift.repeatCount}x ${gift.giftName}`
      });
    });

    conn.on(WebcastEvent.FOLLOW, (data) => {
      if (!settings.allowFollow) return;
      const user = extractUserInfo(data);
      if (isTugMode()) {
        tugGame.handleFollow(user);
        return;
      }
      const delta = Number(settings.followBands) || 2;
      addLog('info', `➕ ${user.nickname} đã Follow (+${delta} thun)`);
      applyBandEvent({ ...user, triggerType: 'follow', deltaBands: delta, icon: '❤️', label: 'Follow kênh' });
    });

    conn.on(WebcastEvent.LIKE, (data) => {
      if (!settings.allowLike) return;
      const user = extractUserInfo(data);
      const count = Math.max(1, Number(data.likeCount) || 1);
      if (isTugMode()) {
        tugGame.handleLike(user, count);
        return;
      }
      handleLikeBurst(count, user);
    });

    // Welcome viewers joining the livestream by name (cooldown + strict no-overlap + profanity filter!)
    conn.on(WebcastEvent.MEMBER, (data) => {
      if (!settings.voiceEnabled) return;
      const user = extractUserInfo(data);
      const rawGuestName = String(user.nickname || 'anh chị').trim().slice(0, 40) || 'anh chị';
      if (isRestrictedName(rawGuestName)) {
        addLog('warn', `🛡️ [LỌC TÊN CHÀO] Bỏ qua không đọc tên nhạy cảm: "${rawGuestName}"`);
        return;
      }
      if (isVoiceBusyNow()) return;
      const now = Date.now();
      if (now - lastWelcomeAt < 18000) return;
      lastWelcomeAt = now;
      lastVoiceBroadcastAt = now;
      clientVoiceBusy = true;
      clientVoiceBusySince = now;
      addLog('info', `👋 ${rawGuestName} đã tham gia Live`);
      speakVoice(
        isTugMode()
          ? `Chào ${rawGuestName}! Chọn phe bằng cách bình luận ${tugGame.publicState().keywords[0]} hoặc ${tugGame.publicState().keywords[1]} nhé!`
          : `Chào ${rawGuestName} đã xem live, chúc anh chị xem live vui vẻ!`,
        'normal'
      );
    });

    const state = directRoomId ? await conn.connect(directRoomId) : await conn.connect();
    liveStatus.connected = true;
    liveStatus.connecting = false;
    liveStatus.roomId = state?.roomId || conn.roomId || directRoomId || '';
    broadcast({ type: 'status', status: liveStatus });
  } catch (err) {
    liveStatus.connected = false;
    liveStatus.connecting = false;
    const rawMsg = err?.message || String(err);
    let friendlyMsg = rawMsg;
    if (/DEVICE_BLOCKED/i.test(rawMsg)) {
      friendlyMsg = `TikTok tạm giới hạn kết nối nhanh (DEVICE_BLOCKED). Đợi 1–2 phút rồi kết nối lại nhé!`;
    } else if (/offline|not live|UserOffline|user_not_found|19881007|Failed to retrieve Room ID/i.test(rawMsg)) {
      friendlyMsg = `Kênh @${cleanUser} hiện CHƯA BẬT LIVESTREAM. Hãy Phát LIVE trước rồi bấm Kết nối!`;
    } else if (/401|403|api key|unauthorized/i.test(rawMsg)) {
      friendlyMsg = `EulerStream API Key không hợp lệ hoặc hết lượt (${rawMsg})`;
    }
    liveStatus.error = friendlyMsg;
    broadcast({ type: 'status', status: liveStatus });
    addLog('error', `Kết nối thất bại: ${friendlyMsg}`);
  }
}

// === WEBSOCKET ===
wss.on('connection', (socket) => {
  socket.send(
    JSON.stringify({
      type: 'init',
      status: liveStatus,
      settings,
      gameState,
      recentEvents,
      topDonors: getTopDonors(),
      likeProgress: {
        likeAccumulator,
        likesPerTrigger: Math.max(1, Number(settings.likesPerTrigger) || 50),
        likeBands: Math.max(1, Number(settings.likeBands) || 5)
      },
      gameMode: settings.gameMode,
      tugState: tugGame.publicState(),
      logs
    })
  );

  socket.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (tugGame.handleWs(msg)) return;
      switch (msg.type) {
        case 'set_game_mode':
          setGameMode(msg.mode);
          break;
        case 'connect_tiktok':
          await connectTikTok(msg.username, msg.apiKey);
          break;
        case 'disconnect_tiktok':
          await disconnectTikTok();
          addLog('info', 'Đã ngắt kết nối TikTok Live.');
          break;
        case 'update_settings': {
          const incoming = msg.settings || {};
          settings = { ...settings, ...incoming };
          if (Array.isArray(incoming.giftRules)) settings.giftRules = incoming.giftRules;
          if (incoming.fruitBurstTargets && typeof incoming.fruitBurstTargets === 'object') {
            const cleanMap = { ...(settings.fruitBurstTargets || DEFAULT_FRUIT_BURST_TARGETS) };
            Object.keys(DEFAULT_FRUIT_BURST_TARGETS).forEach((fk) => {
              if (incoming.fruitBurstTargets[fk] !== undefined) {
                cleanMap[fk] = Math.max(10, Math.min(20000, Math.round(Number(incoming.fruitBurstTargets[fk]) || DEFAULT_FRUIT_BURST_TARGETS[fk])));
              }
            });
            settings.fruitBurstTargets = cleanMap;
          }
          if (incoming.currentFruit && FRUIT_INFO[incoming.currentFruit]) {
            gameState.fruitType = incoming.currentFruit;
          }
          gameState.targetBurstBands = getFruitBurstTarget(gameState.fruitType);
          settings.targetBurstBands = gameState.targetBurstBands;
          liveStatus.apiKeySet = Boolean(settings.apiKey);
          saveSettings();
          broadcast({ type: 'settings', settings });
          broadcast({ type: 'game_state', gameState });
          broadcastLikeProgress(false, 0);
          break;
        }
        case 'switch_fruit':
          if (msg.fruitType && FRUIT_INFO[msg.fruitType]) {
            triggerFruitSwitch({
              fruitType: msg.fruitType,
              nickname: msg.nickname || 'Chủ Kênh',
              giftName: msg.giftName || '',
              isGift: Boolean(msg.isGift)
            });
          }
          break;
        case 'next_fruit': {
          const nextType = getNextFruitType(gameState.fruitType);
          triggerFruitSwitch({
            fruitType: nextType,
            nickname: msg.nickname || 'Chủ Kênh',
            giftName: msg.giftName || 'Quà Đổi Trái',
            isGift: Boolean(msg.isGift)
          });
          break;
        }
        case 'fruit_auto_advanced':
          if (msg.fruitType && FRUIT_INFO[msg.fruitType]) {
            settings.currentFruit = msg.fruitType;
            gameState.fruitType = msg.fruitType;
            gameState.targetBurstBands = getFruitBurstTarget(msg.fruitType);
            settings.targetBurstBands = gameState.targetBurstBands;
            saveSettings();
            addLog('info', `${FRUIT_INFO[msg.fruitType].icon} Đã nổ xong → tự chuyển sang ${FRUIT_INFO[msg.fruitType].name}!`);
            broadcast({ type: 'settings', settings });
            broadcast({ type: 'game_state', gameState });
          }
          break;
        case 'voice_status':
          clientVoiceBusy = Boolean(msg.busy);
          if (clientVoiceBusy) clientVoiceBusySince = Date.now();
          else lastVoiceBroadcastAt = Date.now();
          break;
        case 'game_state_sync':
          if (msg.state) {
            gameState = {
              ...gameState,
              bandCount: Number(msg.state.bandCount ?? gameState.bandCount),
              targetBurstBands: getFruitBurstTarget(msg.state.fruitType || gameState.fruitType),
              roundNumber: Number(msg.state.roundNumber ?? gameState.roundNumber),
              phase: msg.state.phase || gameState.phase,
              fruitType: msg.state.fruitType || gameState.fruitType
            };
            broadcast({ type: 'game_state', gameState });
          }
          break;
        case 'watermelon_exploded': {
          const rNum = Number(msg.roundNumber ?? gameState.roundNumber ?? 1);
          const fKey = msg.fruitType || gameState.fruitType || 'watermelon';
          const roundKey = `${rNum}_${fKey}`;
          if (lastExplodedRoundKey === roundKey) {
            break; // Deduplicate across multiple open browser tabs!
          }
          lastExplodedRoundKey = roundKey;
          gameState.explodedCount += 1;
          const rawWinner = msg.winner || gameState.lastContributor || 'Nhân vật liều mạng';
          const winner = sanitizeGiftSenderName(rawWinner);
          const fruitName = (FRUIT_INFO[fKey] || FRUIT_INFO.watermelon).name;
          gameState.lastBurstWinner = winner;
          addLog('vip', `💥 BÙM! ${fruitName} #${gameState.explodedCount} đã NỔ TUNG! Chốt hạ: ${winner}`);
          broadcast({ type: 'game_state', gameState });
          // Send dedicated explosion cue so clients ONLY speak AFTER the fruit visually bursts!
          broadcast({
            type: 'voice_announce',
            priority: 'high',
            requireBurstState: true,
            text: `Bùm! ${fruitName} đã nổ tung rồi! Chạy không kịp bị văng dơ hết mặt luôn! Chúc mừng ${winner} đã chốt hạ!`
          });
          break;
        }
        case 'add_bands': {
          const delta = Number(msg.delta) || 0;
          if (delta !== 0) {
            addLog(delta > 0 ? 'info' : 'warn', `🎛️ Chỉnh tay: ${delta > 0 ? '+' : ''}${delta} sợi dây thun`);
            broadcast({
              type: 'band_event',
              event: {
                id: `manual_${Date.now()}_${simSeq++}`,
                uniqueId: 'streamer_manual',
                nickname: 'Chủ Kênh',
                triggerType: 'manual',
                deltaBands: delta,
                icon: delta > 0 ? '➕' : '🛡️',
                label: delta > 0 ? 'Thêm tay' : 'Gỡ dây',
                isVip: Math.abs(delta) >= 100,
                isGift: false
              }
            });
          }
          break;
        }
        case 'trigger_burst':
          addLog('vip', '💥 Streamer kích hoạt NỔ ngay để test!');
          broadcast({ type: 'force_burst', winner: 'Test Nổ' });
          break;
        case 'reset_round':
          addLog('info', '🔄 Streamer kéo màn thay trái mới!');
          broadcast({ type: 'force_reset' });
          break;
        case 'clear_donors':
          donorMap.clear();
          recentEvents = [];
          broadcast({ type: 'feed_update', recentEvents, topDonors: [] });
          addLog('info', '🗑️ Đã xóa bảng xếp hạng đại gia.');
          break;
        case 'simulate_event': {
          const mode = msg.mode || 'comment';
          const n = simSeq++;
          const findRule = (id) => (settings.giftRules || []).find((r) => r.id === id);
          const triggerRuleSim = (rule, fallbackName) => {
            if (!rule) return;
            if (rule.action === 'next_fruit') {
              const nextType = getNextFruitType(gameState.fruitType);
              triggerFruitSwitch({
                fruitType: nextType,
                nickname: `Đại Gia ${n}`,
                giftName: (rule.label || 'Đổi trái tiếp theo').replace(/\s*\([+-]?\d+[^)]*\)\s*/g, '').trim(),
                isGift: true,
                icon: FRUIT_INFO[nextType].icon
              });
              return;
            }
            if (rule.action === 'switch_fruit' && rule.fruit && FRUIT_INFO[rule.fruit]) {
              triggerFruitSwitch({
                fruitType: rule.fruit,
                nickname: `Đại Gia ${n}`,
                giftName: (rule.label || FRUIT_INFO[rule.fruit].name).replace(/\s*\([+-]?\d+[^)]*\)\s*/g, '').trim(),
                isGift: true,
                icon: rule.icon || FRUIT_INFO[rule.fruit].icon
              });
              return;
            }
            const d = Number(rule.bands) || 0;
            const cleanLabel = (rule.label || fallbackName).replace(/\s*\([+-]?\d+[^)]*\)\s*/g, '').trim() || fallbackName;
            addLog(d < 0 ? 'warn' : Math.abs(d) >= 100 ? 'vip' : 'gift',
              `🧪 Test ${rule.icon || '🎁'} ${cleanLabel} → ${d >= 0 ? '+' : ''}${d} sợi dây thun`);
            applyBandEvent({
              uniqueId: `sim_${rule.id}_${n}`,
              nickname: d < 0 ? `Hội Cứu Trái ${n}` : Math.abs(d) >= 100 ? `Đại Gia ${n}` : `Fan Cứng ${n}`,
              triggerType: 'sim_gift',
              giftName: cleanLabel,
              giftCoins: Math.max(1, Number(rule.minCoins) || 1),
              repeatCount: 1,
              deltaBands: d,
              icon: rule.icon || (d < 0 ? '🛡️' : '🎁'),
              label: cleanLabel
            });
          };

          if (mode === 'comment') {
            applyBandEvent({
              uniqueId: `sim_cmt_${n}`, nickname: `Khán Giả ${n}`, triggerType: 'comment',
              deltaBands: Number(settings.commentBands) || 1, icon: '💬', label: '"Quấn mạnh lên shop ơi!"'
            });
          } else if (mode === 'spam_comments') {
            const sampleNames = ['Minh Anh', 'Tuấn Kiệt', 'Bảo Trâm', 'Hoàng Long'];
            sampleNames.forEach((nm, idx) => {
              applyBandEvent({
                uniqueId: `sim_cmt_${n}_${idx}`, nickname: nm, triggerType: 'comment',
                deltaBands: Number(settings.commentBands) || 1, icon: '💬', label: '"Cố lên shop ơi!"'
              });
            });
            addLog('info', '🧪 Đã thả 4 comment liên tục (sẽ xếp hàng cách nhau 2s/người).');
          } else if (mode === 'rush_gifts') {
            const names = [
              'Đại Gia A', 'Fan B', 'Shop C', 'Anh D', 'Chị E', 'Vip F',
              'Bác G', 'Bé H', 'Em I', 'Út K', 'Sếp L', 'Boss M'
            ];
            names.forEach((nm, idx) => {
              applyBandEvent({
                uniqueId: `sim_rush_${n}_${idx}`,
                nickname: nm,
                triggerType: 'sim_gift',
                giftName: 'Hoa hồng',
                giftCoins: 1,
                repeatCount: 1,
                deltaBands: 1,
                icon: '🌹',
                label: 'Hoa hồng'
              });
            });
            addLog('vip', '🌊 Test Rush: đã thả 12 quà liên tục → kích hoạt Trường hợp 2 (đông người)!');
          } else if (mode === 'test_name_filter') {
            const badGuest = 'Thằng Óc Chó vcl';
            if (isRestrictedName(badGuest)) {
              addLog('warn', `🛡️ [LỌC TÊN CHÀO] Bỏ qua không đọc tên nhạy cảm: "${badGuest}"`);
            }
            const badDonor = 'Nguyễn vcl Minh';
            const cleanDonor = sanitizeGiftSenderName(badDonor);
            addLog('vip', `🧪 [TEST LỌC TÊN QUÀ] "${badDonor}" → đọc thành "${cleanDonor}"`);
            applyBandEvent({
              uniqueId: `sim_filter_gift_${n}`,
              nickname: badDonor,
              triggerType: 'sim_gift',
              giftName: 'Hoa hồng',
              giftCoins: 1,
              repeatCount: 1,
              deltaBands: 5,
              icon: '🌹',
              label: 'Hoa hồng'
            });
          } else if (mode === 'like_tap') {
            const addLikes = Math.max(1, Number(msg.count) || 10);
            handleLikeBurst(addLikes, { uniqueId: `sim_like_${n}`, nickname: 'Hội Nhấp Tay' });
          } else if (mode === 'rule' && msg.ruleId) {
            triggerRuleSim(findRule(msg.ruleId), 'Quà tặng');
          } else if (mode === 'rose') {
            triggerRuleSim(findRule('rose') || { id: 'rose', label: 'Hoa hồng', icon: '🌹', minCoins: 1, action: 'add_bands', bands: 5 }, 'Hoa hồng');
          } else if (mode === 'plus_20') {
            triggerRuleSim(findRule('heart') || { id: 'heart', label: 'Nhấp tay', icon: '🫰', minCoins: 10, action: 'add_bands', bands: 20 }, 'Nhấp tay');
          } else if (mode === 'vip_gift') {
            triggerRuleSim(findRule('vip') || { id: 'vip', label: 'Quà VIP', icon: '👑', minCoins: 100, action: 'add_bands', bands: 100 }, 'Quà VIP');
          } else if (mode === 'minus_5') {
            triggerRuleSim(findRule('save5') || { id: 'save5', label: 'Cứu trái', icon: '🛡️', minCoins: 5, action: 'add_bands', bands: -5 }, 'Cứu trái');
          } else if (mode === 'minus_20') {
            triggerRuleSim(findRule('save20') || { id: 'save20', label: 'Cứu trái', icon: '🧊', minCoins: 20, action: 'add_bands', bands: -20 }, 'Cứu trái');
          } else if (mode === 'next_fruit_gift') {
            const nextType = getNextFruitType(gameState.fruitType);
            triggerFruitSwitch({
              fruitType: nextType,
              nickname: `Đại Gia ${n}`,
              giftName: 'Đổi trái tiếp theo',
              isGift: true,
              icon: FRUIT_INFO[nextType].icon
            });
          } else if (mode.startsWith('switch_')) {
            const ft = mode.replace('switch_', '');
            if (FRUIT_INFO[ft]) {
              triggerFruitSwitch({
                fruitType: ft,
                nickname: `Đại Gia ${n}`,
                giftName: `Quà Đổi ${FRUIT_INFO[ft].name}`,
                isGift: true
              });
            }
          } else if (mode === 'test_voice') {
            const curType = gameState.fruitType || 'watermelon';
            const nextType = getNextFruitType(curType);
            const curName = (FRUIT_INFO[curType] || FRUIT_INFO.watermelon).name;
            const nextName = (FRUIT_INFO[nextType] || FRUIT_INFO.coconut).name;
            broadcast({
              type: 'voice_announce', priority: 'high',
              text: `Cả nhà hãy cùng em cột quả này cho đến khi nó vỡ nhé! Thử thách ${curName} xong em sẽ đổi ${nextName} thử độ cứng như nào!`
            });
          }
          break;
        }
      }
    } catch (err) {
      console.error('WS error:', err);
    }
  });
});

server.listen(PORT, () => {
  console.log('===============================================================');
  console.log('   GAME 3D QUAN DAY THUN DUA HAU & TRAI CAY - TIKTOK LIVE');
  console.log('===============================================================');
  console.log(`-> Man hinh Game 3D (9:16 OBS/LIVE Studio): http://localhost:${PORT}`);
  console.log(`-> Bang Dieu Khien Streamer:                http://localhost:${PORT}/control.html`);
  console.log(`-> Man hinh KEO CO 2 PHE (9:16):            http://localhost:${PORT}/keoco.html`);
  console.log(`-> Bang Dieu Khien KEO CO:                  http://localhost:${PORT}/keoco-control.html`);
  console.log(`-> Che do hien tai: ${settings.gameMode === 'tug' ? 'KEO CO' : 'TRAI CAY'}`);
  console.log('===============================================================');
  addLog('success', `Server đã khởi chạy tại cổng ${PORT}. EulerStream API Key: ${settings.apiKey ? 'ĐÃ NẠP' : 'CHƯA CÓ'}`);
});

process.on('unhandledRejection', (reason) => addLog('warn', `Cảnh báo mạng: ${reason?.message || String(reason)}`));
process.on('uncaughtException', (err) => addLog('error', `Lỗi hệ thống: ${err?.message || String(err)}`));
