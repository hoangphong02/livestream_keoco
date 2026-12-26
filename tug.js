// === GAME KEO CO 2 PHE (TUG OF WAR) - LOGIC PHIA SERVER ===
// pos > 0  => doi 1 (ben TRAI) dang keo ve phia minh
// pos < 0  => doi 2 (ben PHAI) dang keo ve phia minh
// |pos| >= winPoints => doi do THANG hiep

const DEFAULT_TUG_SETTINGS = {
  team1Name: 'ĐỎ',
  team2Name: 'XANH',
  team1Icon: '🔥',
  team2Icon: '🌊',
  team1Keywords: '1, đỏ, do, red',
  team2Keywords: '2, xanh, blue',
  team1Gift: '', // Ten qua (VD: Rose) => luon tinh cho doi 1. De trong = tinh theo doi cua nguoi tang
  team2Gift: '',
  winPoints: 500, // Luc keo can de keo doi kia xuong bun
  roundSeconds: 180, // 0 = khong gioi han thoi gian
  finalRushSeconds: 30, // X giay cuoi luc keo duoc nhan he so
  finalRushMultiplier: 2,
  pointsPerCoin: 5,
  commentPoints: 1,
  commentCooldownSec: 3,
  followPoints: 3,
  likesPerTrigger: 30,
  likePoints: 3,
  celebrateSec: 8,
  autoAssignToLosing: true // Nguoi chua chon doi ma tang qua => tu xep vao doi dang thua
};

function stripVN(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function parseKeywords(raw) {
  return String(raw || '')
    .split(',')
    .map((k) => stripVN(k))
    .filter(Boolean);
}

function clampNum(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function sanitizeTugSettings(incoming, current) {
  const out = { ...DEFAULT_TUG_SETTINGS, ...(current || {}) };
  const src = incoming || {};
  ['team1Name', 'team2Name', 'team1Icon', 'team2Icon', 'team1Keywords', 'team2Keywords', 'team1Gift', 'team2Gift']
    .forEach((k) => {
      if (src[k] !== undefined) out[k] = String(src[k]).slice(0, 80).trim();
    });
  if (!out.team1Name) out.team1Name = DEFAULT_TUG_SETTINGS.team1Name;
  if (!out.team2Name) out.team2Name = DEFAULT_TUG_SETTINGS.team2Name;
  const nums = {
    winPoints: [20, 100000, 500],
    roundSeconds: [0, 3600, 180],
    finalRushSeconds: [0, 600, 30],
    finalRushMultiplier: [1, 10, 2],
    pointsPerCoin: [0, 1000, 5],
    commentPoints: [0, 1000, 1],
    commentCooldownSec: [0, 60, 3],
    followPoints: [0, 1000, 3],
    likesPerTrigger: [1, 10000, 30],
    likePoints: [0, 1000, 3],
    celebrateSec: [3, 30, 8]
  };
  Object.entries(nums).forEach(([k, [min, max, def]]) => {
    if (src[k] !== undefined) out[k] = clampNum(src[k], min, max, def);
  });
  if (src.autoAssignToLosing !== undefined) out.autoAssignToLosing = Boolean(src.autoAssignToLosing);
  return out;
}

function createTugGame({ broadcast, addLog, sanitizeName, getSettings, saveSettings, speak }) {
  const cfg = () => ({ ...DEFAULT_TUG_SETTINGS, ...(getSettings().tug || {}) });
  const teamName = (t) => (t === 0 ? cfg().team1Name : cfg().team2Name);
  const teamIcon = (t) => (t === 0 ? cfg().team1Icon : cfg().team2Icon);

  const members = new Map(); // uniqueId -> member
  let likeAcc = [0, 0];
  let pending = [0, 0]; // Diem nhan duoc trong luc an mung => cong vao dau hiep sau
  let celebrateTimer = null;
  let dirty = true;
  let lastSecond = -1;
  let seq = 1;

  const state = {
    phase: 'PLAYING', // PLAYING | WIN
    round: 1,
    pos: 0,
    totals: [0, 0],
    wins: [0, 0],
    endsAt: 0,
    winner: -1,
    winReason: '',
    mvp: null,
    multiplier: 1,
    finalRush: false,
    suddenDeath: false,
    nextRoundAt: 0
  };

  function resetTimer() {
    const c = cfg();
    state.endsAt = c.roundSeconds > 0 ? Date.now() + c.roundSeconds * 1000 : 0;
  }
  resetTimer();

  function getMember(user) {
    const id = String(user.uniqueId || user.nickname || `anon_${seq++}`);
    let m = members.get(id);
    if (!m) {
      m = {
        uniqueId: id,
        nickname: user.nickname || id,
        avatarUrl: user.avatarUrl || '',
        team: -1,
        roundPoints: 0,
        totalPoints: 0,
        lastCommentAt: 0
      };
      members.set(id, m);
    }
    if (user.nickname) m.nickname = user.nickname;
    if (user.avatarUrl) m.avatarUrl = user.avatarUrl;
    return m;
  }

  const displayName = (m) => sanitizeName(m ? m.nickname : 'Khán giả');

  function memberCounts() {
    const c = [0, 0];
    members.forEach((m) => { if (m.team === 0 || m.team === 1) c[m.team] += 1; });
    return c;
  }

  function getTop(team, n = 3) {
    return Array.from(members.values())
      .filter((m) => m.team === team && m.roundPoints > 0)
      .sort((a, b) => b.roundPoints - a.roundPoints)
      .slice(0, n)
      .map((m) => ({ nickname: displayName(m), avatarUrl: m.avatarUrl, points: m.roundPoints }));
  }

  function publicState() {
    const c = cfg();
    return {
      ...state,
      now: Date.now(),
      winPoints: c.winPoints,
      teamNames: [c.team1Name, c.team2Name],
      teamIcons: [c.team1Icon, c.team2Icon],
      keywords: [parseKeywords(c.team1Keywords)[0] || '1', parseKeywords(c.team2Keywords)[0] || '2'],
      teamGifts: [c.team1Gift, c.team2Gift],
      finalRushSeconds: c.finalRushSeconds,
      finalRushMultiplier: c.finalRushMultiplier,
      members: memberCounts(),
      top: [getTop(0), getTop(1)],
      pending: [...pending]
    };
  }

  function flush() {
    dirty = false;
    broadcast({ type: 'tug_state', state: publicState() });
  }

  function emitEvent(ev) {
    broadcast({ type: 'tug_event', event: { id: `tug_${Date.now()}_${seq++}`, ...ev } });
  }

  function pickTeamForNewcomer() {
    const c = cfg();
    const counts = memberCounts();
    if (c.autoAssignToLosing && state.pos !== 0) return state.pos > 0 ? 1 : 0;
    if (counts[0] !== counts[1]) return counts[0] < counts[1] ? 0 : 1;
    return Math.random() < 0.5 ? 0 : 1;
  }

  function assignTeam(m, team) {
    if (m.team === team) return false;
    m.team = team;
    m.roundPoints = 0;
    dirty = true;
    return true;
  }

  function addPoints(team, basePoints, member) {
    const base = Math.round(Number(basePoints) || 0);
    if (base === 0 || (team !== 0 && team !== 1)) return { points: 0, queued: false };
    if (state.phase !== 'PLAYING') {
      pending[team] += base;
      dirty = true;
      return { points: base, queued: true };
    }
    const pts = Math.round(base * (state.multiplier || 1));
    const c = cfg();
    state.totals[team] += pts;
    state.pos += team === 0 ? pts : -pts;
    state.pos = Math.max(-c.winPoints, Math.min(c.winPoints, state.pos));
    if (member) {
      member.roundPoints += pts;
      member.totalPoints += pts;
    }
    dirty = true;
    if (Math.abs(state.pos) >= c.winPoints) declareWinner(state.pos > 0 ? 0 : 1, 'ko');
    return { points: pts, queued: false };
  }

  function declareWinner(team, reason) {
    if (state.phase === 'WIN') return;
    const c = cfg();
    state.phase = 'WIN';
    state.winner = team;
    state.winReason = reason;
    state.wins[team] += 1;
    state.finalRush = false;
    state.multiplier = 1;
    const top = getTop(team, 1)[0] || null;
    state.mvp = top;
    state.nextRoundAt = Date.now() + c.celebrateSec * 1000;

    const name = teamName(team);
    const loser = teamName(1 - team);
    addLog('vip', `🏆 HIỆP ${state.round}: ĐỘI ${name} THẮNG${reason === 'time' ? ' (hết giờ)' : ''}! Tỷ số ${state.wins[0]} - ${state.wins[1]}${top ? ` | MVP: ${top.nickname}` : ''}`);
    broadcast({
      type: 'tug_win',
      winner: team,
      reason,
      teamName: name,
      loserName: loser,
      mvp: top,
      wins: [...state.wins],
      nextRoundAt: state.nextRoundAt,
      now: Date.now()
    });
    speak(
      `Chiến thắng thuộc về đội ${name}! Đội ${loser} bị kéo xuống bùn rồi!${top ? ` Người kéo mạnh nhất là ${top.nickname}!` : ''} Tỷ số đang là ${state.wins[0]} - ${state.wins[1]}.`,
      'high'
    );
    flush();
    clearTimeout(celebrateTimer);
    celebrateTimer = setTimeout(() => startRound(false), c.celebrateSec * 1000);
  }

  function startRound(isManual) {
    clearTimeout(celebrateTimer);
    celebrateTimer = null;
    if (state.phase === 'WIN' || isManual) state.round += 1;
    state.phase = 'PLAYING';
    state.pos = 0;
    state.totals = [0, 0];
    state.winner = -1;
    state.winReason = '';
    state.mvp = null;
    state.finalRush = false;
    state.suddenDeath = false;
    state.multiplier = 1;
    state.nextRoundAt = 0;
    likeAcc = [0, 0];
    members.forEach((m) => { m.roundPoints = 0; });
    resetTimer();

    const carry = [...pending];
    pending = [0, 0];
    broadcast({ type: 'tug_round_start', round: state.round });
    if (carry[0]) addPoints(0, carry[0], null);
    if (carry[1]) addPoints(1, carry[1], null);
    addLog('info', `🪢 Bắt đầu HIỆP ${state.round}!${carry[0] || carry[1] ? ` (Cộng dồn từ lúc ăn mừng: ${teamName(0)} +${carry[0]}, ${teamName(1)} +${carry[1]})` : ''}`);
    speak(`Hiệp ${state.round} bắt đầu! Bình luận ${publicState().keywords[0]} để vào đội ${teamName(0)}, bình luận ${publicState().keywords[1]} để vào đội ${teamName(1)}!`, 'normal');
    flush();
  }

  function detectJoinTeam(text) {
    const c = cfg();
    const norm = stripVN(text).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!norm) return -1;
    const tokens = norm.split(' ');
    const k1 = parseKeywords(c.team1Keywords);
    const k2 = parseKeywords(c.team2Keywords);
    const hit = (keys) => keys.some((k) => (k.includes(' ') ? ` ${norm} `.includes(` ${k} `) : tokens.includes(k)));
    // Uu tien comment ngan gon ("1", "do", "team xanh") de tranh bat nham cau dai
    if (tokens.length > 4) return -1;
    const h1 = hit(k1);
    const h2 = hit(k2);
    if (h1 && !h2) return 0;
    if (h2 && !h1) return 1;
    return -1;
  }

  function detectGiftTeam(giftName) {
    const c = cfg();
    const g = stripVN(giftName);
    if (!g) return -1;
    const g1 = stripVN(c.team1Gift);
    const g2 = stripVN(c.team2Gift);
    if (g1 && g === g1) return 0;
    if (g2 && g === g2) return 1;
    if (g1 && g.includes(g1)) return 0;
    if (g2 && g.includes(g2)) return 1;
    return -1;
  }

  // === SU KIEN TIKTOK ===
  function handleComment(user, text) {
    const c = cfg();
    const m = getMember(user);
    const now = Date.now();
    const joinTeam = detectJoinTeam(text);
    if (joinTeam !== -1 && m.team !== joinTeam) {
      const switched = m.team !== -1;
      assignTeam(m, joinTeam);
      addLog('info', `${teamIcon(joinTeam)} ${m.nickname} ${switched ? 'đổi sang' : 'vào'} đội ${teamName(joinTeam)}`);
      emitEvent({ kind: 'join', team: joinTeam, nickname: displayName(m), avatarUrl: m.avatarUrl, switched });
    }
    if (m.team === -1) return;
    if (c.commentPoints > 0 && now - m.lastCommentAt >= c.commentCooldownSec * 1000) {
      m.lastCommentAt = now;
      const r = addPoints(m.team, c.commentPoints, m);
      emitEvent({ kind: 'comment', team: m.team, nickname: displayName(m), avatarUrl: m.avatarUrl, points: r.points, queued: r.queued });
    }
  }

  function handleGift(user, gift) {
    const c = cfg();
    const m = getMember(user);
    let team = detectGiftTeam(gift.giftName);
    let autoAssigned = false;
    if (team !== -1) {
      if (m.team === -1) assignTeam(m, team);
    } else if (m.team === -1) {
      team = pickTeamForNewcomer();
      assignTeam(m, team);
      autoAssigned = true;
    } else {
      team = m.team;
    }

    const coins = Math.max(1, Number(gift.totalCoins) || 1);
    const r = addPoints(team, coins * c.pointsPerCoin, m);
    const isBig = coins >= 100;
    const qty = Number(gift.repeatCount) > 1 ? `${gift.repeatCount}x ` : '';
    const name = displayName(m);

    addLog(isBig ? 'vip' : 'gift', `${teamIcon(team)} ${m.nickname} tặng ${qty}${gift.giftName} (${coins} xu) → đội ${teamName(team)} +${r.points}${r.queued ? ' (cộng vào hiệp sau)' : ''}`);
    emitEvent({
      kind: 'gift', team, nickname: name, avatarUrl: m.avatarUrl, points: r.points, queued: r.queued,
      giftName: gift.giftName, repeatCount: Number(gift.repeatCount) || 1, coins, isBig, autoAssigned
    });

    const spokenGift = String(gift.giftName || 'quà').replace(/\s*\([+-]?\d+[^)]*\)\s*/g, '').trim() || 'quà';
    let text = isBig
      ? `Woa! Cảm ơn ${name} đã tặng ${qty}${spokenGift}! Đội ${teamName(team)} kéo một phát cực mạnh, cộng ${r.points} lực kéo!`
      : `Cảm ơn ${name} đã tặng ${qty}${spokenGift}! Đội ${teamName(team)} kéo thêm ${r.points}!`;
    if (autoAssigned) text += ` ${name} được xếp vào đội ${teamName(team)}.`;
    if (r.queued) text += ' Lực kéo sẽ được cộng vào hiệp sau.';
    speak(text, isBig ? 'high' : 'normal');
  }

  function handleLike(user, count) {
    const c = cfg();
    const m = getMember(user);
    if (m.team === -1) assignTeam(m, pickTeamForNewcomer());
    likeAcc[m.team] += Math.max(1, Number(count) || 1);
    let triggers = 0;
    while (likeAcc[m.team] >= c.likesPerTrigger) {
      likeAcc[m.team] -= c.likesPerTrigger;
      triggers += 1;
    }
    if (triggers > 0 && c.likePoints > 0) {
      const r = addPoints(m.team, triggers * c.likePoints, m);
      emitEvent({ kind: 'like', team: m.team, nickname: displayName(m), avatarUrl: m.avatarUrl, points: r.points, queued: r.queued });
    }
  }

  function handleFollow(user) {
    const c = cfg();
    const m = getMember(user);
    if (m.team === -1) assignTeam(m, pickTeamForNewcomer());
    if (c.followPoints <= 0) return;
    const r = addPoints(m.team, c.followPoints, m);
    addLog('info', `➕ ${m.nickname} follow → đội ${teamName(m.team)} +${r.points}`);
    emitEvent({ kind: 'follow', team: m.team, nickname: displayName(m), avatarUrl: m.avatarUrl, points: r.points, queued: r.queued });
  }

  // === VONG LAP THOI GIAN ===
  function tick() {
    const c = cfg();
    const now = Date.now();
    if (state.phase === 'PLAYING' && state.endsAt) {
      const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));
      const rushOn = c.finalRushMultiplier > 1 && c.finalRushSeconds > 0 && left <= c.finalRushSeconds && left > 0;
      if (rushOn && !state.finalRush) {
        state.finalRush = true;
        state.multiplier = c.finalRushMultiplier;
        dirty = true;
        addLog('vip', `⚡ ${c.finalRushSeconds} GIÂY CUỐI: lực kéo x${c.finalRushMultiplier}!`);
        broadcast({ type: 'tug_final_rush', multiplier: c.finalRushMultiplier, seconds: c.finalRushSeconds });
        speak(`${c.finalRushSeconds} giây cuối cùng! Mọi lực kéo được nhân ${c.finalRushMultiplier}!`, 'high');
      }
      if (now >= state.endsAt) {
        if (state.pos !== 0) {
          declareWinner(state.pos > 0 ? 0 : 1, 'time');
        } else {
          state.endsAt = now + 15000;
          state.suddenDeath = true;
          dirty = true;
          addLog('warn', '⚖️ Hòa! Hiệp phụ 15 giây!');
          speak('Hai đội đang hòa! Thêm 15 giây hiệp phụ!', 'high');
        }
      }
      if (left !== lastSecond) {
        lastSecond = left;
        dirty = true;
      }
    }
    if (dirty) flush();
  }
  setInterval(tick, 250);

  // === LOI THOAI MC TU DONG (KHONG XIN QUA) ===
  let idleIdx = 0;
  function idleLine() {
    const k = publicState().keywords;
    const t1 = teamName(0);
    const t2 = teamName(1);
    const lines = [
      () => `Bình luận ${k[0]} để vào đội ${t1}, bình luận ${k[1]} để vào đội ${t2} nhé cả nhà!`,
      () => {
        if (state.pos === 0) return `Hai đội đang ngang tài ngang sức, căng quá cả nhà ơi!`;
        const lead = state.pos > 0 ? t1 : t2;
        const lag = state.pos > 0 ? t2 : t1;
        return `Đội ${lead} đang dẫn trước, đội ${lag} cố lên, sắp bị kéo xuống bùn rồi!`;
      },
      () => 'Mỗi bình luận và mỗi lượt thả tim đều giúp đội mình kéo mạnh hơn đó!',
      () => `Hiệp ${state.round}, tỷ số đang là ${state.wins[0]} - ${state.wins[1]}!`
    ];
    const fn = lines[idleIdx % lines.length];
    idleIdx += 1;
    return fn();
  }

  // === LENH TU BANG DIEU KHIEN ===
  function handleWs(msg) {
    if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('tug_')) return false;
    const settings = getSettings();
    switch (msg.type) {
      case 'tug_update_settings': {
        settings.tug = sanitizeTugSettings(msg.settings, settings.tug);
        const c = cfg();
        if (state.phase === 'PLAYING') {
          if (c.roundSeconds === 0) {
            state.endsAt = 0;
            state.finalRush = false;
            state.multiplier = 1;
          } else if (!state.endsAt) {
            resetTimer();
          }
          state.pos = Math.max(-c.winPoints, Math.min(c.winPoints, state.pos));
        }
        saveSettings();
        broadcast({ type: 'settings', settings });
        addLog('info', '💾 Đã lưu cấu hình Kéo co.');
        dirty = true;
        break;
      }
      case 'tug_reset_round':
        addLog('info', '🔄 Streamer bắt đầu hiệp mới.');
        startRound(true);
        break;
      case 'tug_reset_all':
        members.clear();
        pending = [0, 0];
        state.wins = [0, 0];
        state.round = 0;
        addLog('info', '🧹 Đã xóa toàn bộ đội, tỷ số và bắt đầu lại từ hiệp 1.');
        startRound(true);
        break;
      case 'tug_add': {
        const team = Number(msg.team) === 1 ? 1 : 0;
        const pts = Math.round(Number(msg.points) || 0);
        if (!pts) break;
        const r = addPoints(team, pts, null);
        addLog('info', `🎛️ Chỉnh tay: đội ${teamName(team)} +${r.points}`);
        emitEvent({ kind: 'manual', team, nickname: 'Chủ kênh', points: r.points, queued: r.queued });
        break;
      }
      case 'tug_force_win': {
        const team = Number(msg.team) === 1 ? 1 : 0;
        if (state.phase === 'PLAYING') declareWinner(team, 'manual');
        break;
      }
      case 'tug_sim':
        simulate(msg.mode);
        break;
      default:
        return false;
    }
    return true;
  }

  // === TEST NHANH ===
  const SIM_NAMES = ['Minh Anh', 'Tuấn Kiệt', 'Bảo Trâm', 'Hoàng Long', 'Thu Hà', 'Gia Huy', 'Ngọc Lan', 'Quốc Bảo', 'Khánh Vy', 'Đức Thịnh'];
  function simUser(team) {
    const n = seq++;
    const user = { uniqueId: `sim_${n}`, nickname: `${SIM_NAMES[n % SIM_NAMES.length]} ${n}`, avatarUrl: '' };
    if (team === 0 || team === 1) assignTeam(getMember(user), team);
    return user;
  }
  function simulate(mode) {
    const k = publicState().keywords;
    switch (mode) {
      case 'join1': handleComment(simUser(-1), k[0]); break;
      case 'join2': handleComment(simUser(-1), k[1]); break;
      case 'comment1': handleComment(simUser(0), 'Kéo mạnh lên!'); break;
      case 'comment2': handleComment(simUser(1), 'Cố lên team ơi!'); break;
      case 'gift_small1': handleGift(simUser(0), { giftName: 'Rose', repeatCount: 5, totalCoins: 5 }); break;
      case 'gift_small2': handleGift(simUser(1), { giftName: 'Rose', repeatCount: 5, totalCoins: 5 }); break;
      case 'gift_big1': handleGift(simUser(0), { giftName: 'Galaxy', repeatCount: 1, totalCoins: 1000 }); break;
      case 'gift_big2': handleGift(simUser(1), { giftName: 'Galaxy', repeatCount: 1, totalCoins: 1000 }); break;
      case 'gift_newbie': handleGift(simUser(-1), { giftName: 'Rose', repeatCount: 10, totalCoins: 10 }); break;
      case 'like1': handleLike(simUser(0), cfg().likesPerTrigger); break;
      case 'like2': handleLike(simUser(1), cfg().likesPerTrigger); break;
      case 'follow': handleFollow(simUser(-1)); break;
      case 'rush': {
        for (let i = 0; i < 10; i++) {
          const t = Math.random() < 0.5 ? 0 : 1;
          setTimeout(() => handleGift(simUser(t), { giftName: 'Rose', repeatCount: 1, totalCoins: 1 + Math.floor(Math.random() * 5) }), i * 180);
        }
        addLog('vip', '🌊 Test: 10 quà ngẫu nhiên cho cả 2 đội!');
        break;
      }
      case 'test_voice':
        speak(
          `Hiệp ${state.round} Kéo Co Đại Chiến! Bình luận ${k[0]} để vào đội ${teamName(0)}, bình luận ${k[1]} để vào đội ${teamName(1)} nhé cả nhà!`,
          'high'
        );
        addLog('info', '🔊 Đang phát thử giọng đọc Kéo co.');
        break;
      default: break;
    }
  }

  return {
    publicState,
    handleComment,
    handleGift,
    handleLike,
    handleFollow,
    handleWs,
    idleLine
  };
}

module.exports = { createTugGame, DEFAULT_TUG_SETTINGS, sanitizeTugSettings };
