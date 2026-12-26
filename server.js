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

const { createTugGame, DEFAULT_TUG_SETTINGS, sanitizeTugSettings } = require('./tug');

RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;

const PORT = Number(process.env.PORT) || 3001;
const SETTINGS_FILE = path.join(__dirname, 'settings.json');

const DEFAULT_SETTINGS = {
  username: process.env.TIKTOK_USERNAME || '',
  apiKey: process.env.EULER_API_KEY || '',
  allowComment: true,
  allowGift: true,
  allowFollow: true,
  allowLike: true,
  minGiftCoins: 1,
  bgmTrack: 'funny',
  bgmEnabled: true,
  bgmVolume: 0.42,
  sfxEnabled: true,
  sfxVolume: 0.72,
  voiceEnabled: true,
  voiceVolume: 0.95,
  voiceStyle: 'google',
  tug: { ...DEFAULT_TUG_SETTINGS }
};

const GLOBAL_SETTING_KEYS = Object.keys(DEFAULT_SETTINGS).filter((k) => k !== 'tug');

function loadSettings() {
  const merged = { ...DEFAULT_SETTINGS, tug: { ...DEFAULT_TUG_SETTINGS } };
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const saved = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
      if (saved && typeof saved === 'object') {
        GLOBAL_SETTING_KEYS.forEach((k) => {
          if (saved[k] !== undefined) merged[k] = saved[k];
        });
        merged.tug = sanitizeTugSettings(saved.tug, DEFAULT_TUG_SETTINGS);
      }
      if (!merged.apiKey && process.env.EULER_API_KEY) {
        merged.apiKey = process.env.EULER_API_KEY;
      }
      if (!merged.username && process.env.TIKTOK_USERNAME) {
        merged.username = process.env.TIKTOK_USERNAME;
      }
    }
  } catch (err) {
    console.warn('Khong doc duoc settings.json, dung mac dinh:', err.message);
  }
  return merged;
}

let settings = loadSettings();

function saveSettings() {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.warn('Khong luu duoc settings.json:', err.message);
  }
}

// === TRANG THAI HE THONG ===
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

let logs = [];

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

// === LOI CHAO NGUOI XEM & THOAI MC TU DONG CACH 10S (KHONG CHONG TIENG) ===
let lastWelcomeAt = 0;
let lastVoiceBroadcastAt = 0;
let clientVoiceBusy = false;
let clientVoiceBusySince = 0;

function isVoiceBusyNow() {
  if (clientVoiceBusy && Date.now() - clientVoiceBusySince < 14000) return true;
  clientVoiceBusy = false;
  return false;
}

// === EXPRESS SERVER ===
const app = express();
app.use(express.json({ limit: '5mb' }));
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

function speakVoice(text, priority = 'normal') {
  if (!settings.voiceEnabled || !text) return;
  lastVoiceBroadcastAt = Date.now();
  clientVoiceBusy = true;
  clientVoiceBusySince = Date.now();
  broadcast({ type: 'tug_voice', priority, text });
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

function startIdleChatterTimer() {
  setInterval(() => {
    if (!settings.voiceEnabled) return;
    if (isVoiceBusyNow()) return;
    if (Date.now() - lastVoiceBroadcastAt < 9000) return;
    speakVoice(tugGame.idleLine(), 'normal');
  }, 10000);
}
startIdleChatterTimer();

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
      addLog('chat', `💬 ${user.nickname}: ${comment}`);
      tugGame.handleComment(user, comment);
    });

    conn.on(WebcastEvent.GIFT, (data) => {
      if (!settings.allowGift) return;
      const gift = extractGiftInfo(data);
      if (gift.giftType === 1 && !gift.repeatEnd) return;
      const msgKey = data.common?.msgId ? `gift_${data.common.msgId}` : '';
      if (markSeen(msgKey)) return;
      if (gift.totalCoins < (Number(settings.minGiftCoins) || 1)) return;
      const user = extractUserInfo(data);
      tugGame.handleGift(user, gift);
    });

    conn.on(WebcastEvent.FOLLOW, (data) => {
      if (!settings.allowFollow) return;
      const user = extractUserInfo(data);
      tugGame.handleFollow(user);
    });

    conn.on(WebcastEvent.LIKE, (data) => {
      if (!settings.allowLike) return;
      const user = extractUserInfo(data);
      const count = Math.max(1, Number(data.likeCount) || 1);
      tugGame.handleLike(user, count);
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
      addLog('info', `👋 ${rawGuestName} đã tham gia Live`);
      speakVoice(
        `Chào ${rawGuestName}! Chọn phe bằng cách bình luận ${tugGame.publicState().keywords[0]} hoặc ${tugGame.publicState().keywords[1]} nhé!`,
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
      tugState: tugGame.publicState(),
      logs
    })
  );

  socket.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (tugGame.handleWs(msg)) return;
      switch (msg.type) {
        case 'connect_tiktok':
          await connectTikTok(msg.username, msg.apiKey);
          break;
        case 'disconnect_tiktok':
          await disconnectTikTok();
          addLog('info', 'Đã ngắt kết nối TikTok Live.');
          break;
        case 'update_settings': {
          const incoming = msg.settings || {};
          GLOBAL_SETTING_KEYS.forEach((k) => {
            if (incoming[k] !== undefined) settings[k] = incoming[k];
          });
          if (incoming.tug && typeof incoming.tug === 'object') {
            settings.tug = sanitizeTugSettings(incoming.tug, settings.tug);
          }
          liveStatus.apiKeySet = Boolean(settings.apiKey);
          saveSettings();
          broadcast({ type: 'settings', settings });
          break;
        }
        case 'voice_status':
          clientVoiceBusy = Boolean(msg.busy);
          if (clientVoiceBusy) clientVoiceBusySince = Date.now();
          else lastVoiceBroadcastAt = Date.now();
          break;
        default:
          break;
      }
    } catch (err) {
      console.error('WS error:', err);
    }
  });
});

server.listen(PORT, () => {
  console.log('===============================================================');
  console.log('   GAME KEO CO DAI CHIEN 2 PHE - TIKTOK LIVE');
  console.log('===============================================================');
  console.log(`-> Man hinh Game Keo Co (9:16 OBS/LIVE Studio): http://localhost:${PORT}`);
  console.log(`-> Bang Dieu Khien Streamer:                    http://localhost:${PORT}/control.html`);
  console.log('===============================================================');
  addLog('success', `Server đã khởi chạy tại cổng ${PORT}. EulerStream API Key: ${settings.apiKey ? 'ĐÃ NẠP' : 'CHƯA CÓ'}`);
});

process.on('unhandledRejection', (reason) => addLog('warn', `Cảnh báo mạng: ${reason?.message || String(reason)}`));
process.on('uncaughtException', (err) => addLog('error', `Lỗi hệ thống: ${err?.message || String(err)}`));
