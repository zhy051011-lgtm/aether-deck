(function (AD) {
  'use strict';

  const ACCOUNTS_KEY = 'aether_deck_accounts_v2';
  const LB_KEY = 'aether_deck_lb_v2';
  const CLOUD_CFG_KEY = 'aether_deck_cloud_cfg_v1';
  const SAVE_PREFIX = 'aether_deck_save_v2_';
  const LEGACY_STATS_KEY = 'aether_deck_stats_v1';
  const LEGACY_SAVE_KEY = 'aether_deck_save_v1';

  const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  const CALLSIGN_PREFIX = [
    '星尘', '天穹', '脉冲', '超新星', '银翼', '黑洞', '折跃', '黎明',
    '光子', '星渊', '深空', '量子', '曲速', '炽焰', '极光', '苍穹',
    '虚空', '铁幕', '猎户', '天狼', '陨星', '银河', '烈日', '幽影'
  ];
  const CALLSIGN_SUFFIX = [
    '零号', '猎手', '旅人', '游侠', '行者', '舰长', '剑客', '守望者',
    '领航员', '突击官', '先驱', '炽天使', '幻影', '破晓', '统帅', '雷霆'
  ];

  const RANKS = [
    { level: 1, title: '见习领航员', xp: 0,    color: '#94a3b8', icon: '✦' },
    { level: 2, title: '深空侦察官', xp: 120,  color: '#38bdf8', icon: '◈' },
    { level: 3, title: '星域突击长', xp: 320,  color: '#34d399', icon: '⚔' },
    { level: 4, title: '巡洋舰舰长', xp: 650,  color: '#a855f7', icon: '★' },
    { level: 5, title: '舰队大司令', xp: 1200, color: '#fb923c', icon: '✪' },
    { level: 6, title: '星渊征服者', xp: 2000, color: '#f43f5e', icon: '❖' },
    { level: 7, title: '创世主宰',   xp: 3500, color: '#facc15', icon: '👑' }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_launch', name: '首次启航',     icon: '🚀', color: '#38bdf8', desc: '完成首场星渊深空航行' },
    { id: 'act1_clear',   name: '破晓突围',     icon: '⚔',  color: '#60a5fa', desc: '击破第一大关 Boss「虚空利维坦」' },
    { id: 'act2_clear',   name: '烈焰航道',     icon: '🔥', color: '#fb923c', desc: '击破第二大关 Boss「恒星吞噬者」' },
    { id: 'act3_clear',   name: '虚空行者',     icon: '🌌', color: '#c084fc', desc: '击破第三大关 Boss「星界裁决者」' },
    { id: 'omega_slayer', name: '创世终结者',   icon: '👑', color: '#facc15', desc: '击败终极 Boss「创世欧米茄」通关全战役' },
    { id: 'speedrunner',  name: '极速奇袭',     icon: '⚡', color: '#34d399', desc: '45 回合以内击败终极 Boss 通关' },
    { id: 'combo_master', name: '谐振大师',     icon: '✦',  color: '#fde047', desc: '单回合打出 6 连击以上超频连携' },
    { id: 'relic_hoarder',name: '星渊收藏家',   icon: '◈',  color: '#f472b6', desc: '单局收集 8 件以上星际遗物' }
  ];

  // Built-in benchmark AI commanders (clearly labeled NPC, toggleable in leaderboard)
  const NPC_BENCHMARKS = [
    {
      id: 'npc_omega',
      uid: 'npc00000000000000000000000000001',
      code: 'NPC-OMEG-01',
      username: '欧米茄克星·AI标杆',
      avatarShip: 'aegis',
      shipId: 'aegis',
      rankTitle: '创世主宰',
      cleared: true,
      actReached: 4,
      floorReached: 33,
      turns: 44,
      maxCombo: 7,
      kills: 28,
      deckSize: 22,
      relicCount: 9,
      score: 16280,
      source: 'npc',
      createdAt: 1735000000000
    },
    {
      id: 'npc_void',
      uid: 'npc00000000000000000000000000002',
      code: 'NPC-VOID-02',
      username: '虚空猎手·AI标杆',
      avatarShip: 'helios',
      shipId: 'helios',
      rankTitle: '舰队大司令',
      cleared: false,
      actReached: 3,
      floorReached: 28,
      turns: 36,
      maxCombo: 6,
      kills: 21,
      deckSize: 24,
      relicCount: 7,
      score: 8405,
      source: 'npc',
      createdAt: 1735000000000
    },
    {
      id: 'npc_solar',
      uid: 'npc00000000000000000000000000003',
      code: 'NPC-SOLR-03',
      username: '炼狱先驱·AI标杆',
      avatarShip: 'bastion',
      shipId: 'bastion',
      rankTitle: '巡洋舰舰长',
      cleared: false,
      actReached: 2,
      floorReached: 19,
      turns: 25,
      maxCombo: 5,
      kills: 14,
      deckSize: 20,
      relicCount: 5,
      score: 5730,
      source: 'npc',
      createdAt: 1735000000000
    },
    {
      id: 'npc_scout',
      uid: 'npc00000000000000000000000000004',
      code: 'NPC-SCOT-04',
      username: '碎星教官·AI标杆',
      avatarShip: 'aegis',
      shipId: 'aegis',
      rankTitle: '星域突击长',
      cleared: false,
      actReached: 1,
      floorReached: 10,
      turns: 14,
      maxCombo: 4,
      kills: 8,
      deckSize: 16,
      relicCount: 3,
      score: 3080,
      source: 'npc',
      createdAt: 1735000000000
    }
  ];

  // === PURE JS SHA-256 (Works on HTTPS, HTTP, file://, WeChat & Node.js) ===
  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(new Uint8Array(bytes));
    }
    let out = '';
    for (let i = 0; i < bytes.length;) {
      const b = bytes[i++];
      if (b < 0x80) out += String.fromCharCode(b);
      else if (b < 0xe0) out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f));
      else if (b < 0xf0) out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
      else {
        const cp = (((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)) - 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return out;
  }

  const SHA_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256Hex(str) {
    const bytes = utf8ToBytes(String(str));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Int32Array(64);
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let i = 0; i < bytes.length; i += 64) {
      for (let j = 0; j < 16; j++) {
        w[j] = (bytes[i + j * 4] << 24) | (bytes[i + j * 4 + 1] << 16) | (bytes[i + j * 4 + 2] << 8) | bytes[i + j * 4 + 3];
      }
      for (let j = 16; j < 64; j++) {
        const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
        const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let j = 0; j < 64; j++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA_K[j] + w[j]) | 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  function toBase64Url(str) {
    const bytes = utf8ToBytes(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = (typeof btoa === 'function')
      ? btoa(bin)
      : Buffer.from(bytes).toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(b64u) {
    let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    if (typeof atob === 'function') {
      const bin = atob(b64);
      const bytes = new Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytesToUtf8(bytes);
    }
    return Buffer.from(b64, 'base64').toString('utf8');
  }

  function randomHex(byteCount = 16) {
    const arr = new Uint8Array(byteCount);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < byteCount; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
  }

  function uidToCode(uid) {
    const h = sha256Hex('AD_CMD_CODE|' + uid);
    let chars = '';
    for (let i = 0; i < 6; i++) {
      const val = parseInt(h.slice(i * 4, i * 4 + 4), 16);
      chars += CODE_ALPHABET[val % CODE_ALPHABET.length];
    }
    return `CMD-${chars.slice(0, 4)}-${chars.slice(4, 6)}`;
  }

  function hashPassword(password, salt) {
    if (!password) return '';
    return sha256Hex(`AD_AUTH_V2|${salt}|${password}`);
  }

  function signPayload(prefix, b64u) {
    return sha256Hex(`AETHER_DECK_TOKEN_SIG_V2|${prefix}|${b64u}`).slice(0, 12);
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function defaultStats() {
    return { runs: 0, wins: 0, bestFloor: 0, bestAct: 1, bestCombo: 0, bestWinTurns: 0, totalKills: 0 };
  }

  // === DETERMINISTIC UNIQUE STAR-CREST EMBLEM SVG ===
  // Every UID maps to a distinct symmetric twin-tone cosmic insignia!
  function crestSvg(uid, size = 44) {
    const seed = sha256Hex('AD_CREST_V2|' + (uid || 'default'));
    const b = (idx) => parseInt(seed.slice(idx * 2, idx * 2 + 2), 16);

    const h1 = Math.round((b(0) / 255) * 360);
    const h2 = (h1 + 38 + (b(1) % 58)) % 360;
    const c1 = `hsl(${h1}, 92%, 64%)`;
    const c2 = `hsl(${h2}, 94%, 72%)`;
    const bg1 = `hsl(${h1}, 55%, 14%)`;
    const bg2 = `hsl(${h2}, 52%, 8%)`;

    const frameType = b(2) % 4;
    let framePath = 'M32 3 L57 17 L57 47 L32 61 L7 47 L7 17 Z'; // Hex
    if (frameType === 1) framePath = 'M21 4 L43 4 L60 21 L60 43 L43 60 L21 60 L4 43 L4 21 Z'; // Octagon
    else if (frameType === 2) framePath = 'M32 3 L56 12 L53 41 L32 61 L11 41 L8 12 Z'; // Shield
    else if (frameType === 3) framePath = 'M32 3 L59 25 L50 56 L14 56 L5 25 Z'; // Pentagon Crest

    // 5x5 symmetric geometric pixel-sigil in the center (3 columns x 5 rows mirrored)
    let cells = '';
    let bitIdx = 0;
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 3; col++) {
        const byteVal = b(4 + Math.floor(bitIdx / 8));
        const on = ((byteVal >> (bitIdx % 8)) & 1) === 1;
        bitIdx++;
        if (!on && !(r === 2 && col === 2)) continue;
        const x1 = 16 + col * 6.4;
        const y = 16 + r * 6.4;
        const fill = ((r + col) % 2 === 0) ? c1 : c2;
        const isCenter = (r === 2 && col === 2);
        if (isCenter) {
          cells += `<polygon points="32,24 39,32 32,40 25,32" fill="#ffffff" opacity="0.95"/>`;
        } else {
          const rx = (b(3) % 2 === 0) ? 1.5 : 0.4;
          cells += `<rect x="${x1.toFixed(1)}" y="${y.toFixed(1)}" width="5.4" height="5.4" rx="${rx}" fill="${fill}" opacity="0.92"/>`;
          if (col < 2) {
            const mx = 16 + (4 - col) * 6.4;
            cells += `<rect x="${mx.toFixed(1)}" y="${y.toFixed(1)}" width="5.4" height="5.4" rx="${rx}" fill="${fill}" opacity="0.92"/>`;
          }
        }
      }
    }

    const gid = 'cr_' + seed.slice(0, 10);
    const orbitRing = (b(10) % 2 === 0)
      ? `<circle cx="32" cy="32" r="21" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="3 4" opacity="0.5"/>`
      : `<path d="M13 32 A19 19 0 0 1 51 32" fill="none" stroke="${c1}" stroke-width="1.2" opacity="0.45"/>`;

    return `<svg class="crest-svg" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gid}_bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
        <linearGradient id="${gid}_st" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <path d="${framePath}" fill="url(#${gid}_bg)" stroke="url(#${gid}_st)" stroke-width="2.6"/>
      ${orbitRing}
      ${cells}
    </svg>`;
  }

  function getRankInfo(xp = 0) {
    let cur = RANKS[0];
    let next = RANKS[1] || null;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].xp) {
        cur = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    const pct = next
      ? Math.max(0, Math.min(100, Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100)))
      : 100;
    return { current: cur, next, xp, pct };
  }

  function computeRunScore(r) {
    const cleared = !!r.cleared;
    const act = Math.max(1, r.actReached || 1);
    const floor = Math.max(1, r.floorReached || 1);
    const kills = Math.max(0, r.kills || 0);
    const combo = Math.max(0, r.maxCombo || 0);
    const relics = Math.max(0, r.relicCount || 0);
    const turns = Math.max(1, r.turns || 1);
    const diff = Math.max(0, Math.min(2, r.difficulty || 0));
    const diffMult = diff === 2 ? 1.55 : (diff === 1 ? 1.25 : 1.0);
    const base = (cleared ? 10000 : 0) + act * 1200 + floor * 120 + kills * 25 + combo * 60 + relics * 80;
    const speedBonus = cleared ? Math.max(0, 2200 - turns * 32) : 0;
    return Math.max(100, Math.round((base + speedBonus) * diffMult));
  }

  // === ACCOUNT MANAGER ===
  class AccountManager {
    constructor() {
      this.store = this._loadStore();
      this.leaderboard = this._loadLeaderboard();
      this.cloudConfig = this._loadCloudConfig();
      this.cloudStatus = this.isCloudEnabled() ? 'ready' : 'local'; // 'local' | 'ready' | 'syncing' | 'synced' | 'error'
      this.lastCloudError = '';
      this.onAccountChange = () => {};
      this._cloudSaveTimer = null;
      this._deletedUids = new Set();
    }

    _loadStore() {
      const empty = { version: 2, activeUid: null, accounts: {}, legacyMigrated: false };
      try {
        const raw = localStorage.getItem(ACCOUNTS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.accounts === 'object') {
            return Object.assign(empty, parsed);
          }
        }
      } catch (e) {}
      return empty;
    }

    _saveStore() {
      try {
        // Multi-tab merge safety: preserve accounts added in another browser tab
        const raw = localStorage.getItem(ACCOUNTS_KEY);
        if (raw) {
          const latest = JSON.parse(raw);
          if (latest && latest.accounts && typeof latest.accounts === 'object') {
            Object.keys(latest.accounts).forEach(uid => {
              if (!this.store.accounts[uid] && !this._deletedUids.has(uid)) {
                this.store.accounts[uid] = latest.accounts[uid];
              }
            });
          }
        }
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(this.store));
      } catch (e) {}
    }

    _loadLeaderboard() {
      try {
        const raw = localStorage.getItem(LB_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) return arr;
        }
      } catch (e) {}
      return [];
    }

    _saveLeaderboard() {
      try { localStorage.setItem(LB_KEY, JSON.stringify(this.leaderboard)); } catch (e) {}
    }

    _loadCloudConfig() {
      if (typeof window !== 'undefined' && window.AD_CLOUD_CONFIG && window.AD_CLOUD_CONFIG.url && window.AD_CLOUD_CONFIG.anonKey) {
        return {
          url: String(window.AD_CLOUD_CONFIG.url).replace(/\/+$/, ''),
          anonKey: String(window.AD_CLOUD_CONFIG.anonKey).trim(),
          fromRepo: true
        };
      }
      try {
        const raw = localStorage.getItem(CLOUD_CFG_KEY);
        if (raw) {
          const c = JSON.parse(raw);
          if (c && c.url && c.anonKey) {
            return { url: String(c.url).replace(/\/+$/, ''), anonKey: String(c.anonKey).trim(), fromRepo: false };
          }
        }
      } catch (e) {}
      return null;
    }

    // === IDENTITY & LOOKUPS ===
    generateIdentityPreview() {
      const uid = randomHex(16);
      return { uid, code: uidToCode(uid) };
    }

    randomCallsign() {
      const taken = new Set(this.listAccounts().map(a => a.username.toLowerCase()));
      for (let attempt = 0; attempt < 25; attempt++) {
        const p = CALLSIGN_PREFIX[Math.floor(Math.random() * CALLSIGN_PREFIX.length)];
        const s = CALLSIGN_SUFFIX[Math.floor(Math.random() * CALLSIGN_SUFFIX.length)];
        const candidate = attempt < 12 ? `${p}${s}` : `${p}${s}${Math.floor(10 + Math.random() * 89)}`;
        if (!taken.has(candidate.toLowerCase())) return candidate;
      }
      return '指挥官' + Math.floor(1000 + Math.random() * 8999);
    }

    listAccounts() {
      return Object.values(this.store.accounts)
        .sort((a, b) => (b.lastActiveAt || 0) - (a.lastActiveAt || 0));
    }

    getActiveAccount() {
      const uid = this.store.activeUid;
      if (uid && this.store.accounts[uid]) return this.store.accounts[uid];
      const all = this.listAccounts();
      if (all.length > 0) {
        this.store.activeUid = all[0].uid;
        this._saveStore();
        return all[0];
      }
      return null;
    }

    needsOnboarding() {
      return this.listAccounts().length === 0;
    }

    hasLegacyData() {
      if (this.store.legacyMigrated) return false;
      try {
        return !!(localStorage.getItem(LEGACY_SAVE_KEY) || localStorage.getItem(LEGACY_STATS_KEY));
      } catch (e) {
        return false;
      }
    }

    _migrateLegacyInto(account) {
      if (this.store.legacyMigrated) return false;
      let migrated = false;
      try {
        const legacyStatsRaw = localStorage.getItem(LEGACY_STATS_KEY);
        if (legacyStatsRaw) {
          const st = JSON.parse(legacyStatsRaw);
          if (st && typeof st === 'object') {
            account.stats = Object.assign(defaultStats(), st);
            // Retroactively grant XP & achievements for legacy progress
            const retroXp = (st.runs || 0) * 35 + (st.wins || 0) * 260 + ((st.bestAct || 1) - 1) * 90 + (st.bestFloor || 0) * 5;
            account.xp = Math.max(account.xp || 0, retroXp);
            if ((st.runs || 0) > 0 && !account.achievements.includes('first_launch')) account.achievements.push('first_launch');
            if ((st.bestAct || 1) >= 2 && !account.achievements.includes('act1_clear')) account.achievements.push('act1_clear');
            if ((st.bestAct || 1) >= 3 && !account.achievements.includes('act2_clear')) account.achievements.push('act2_clear');
            if ((st.bestAct || 1) >= 4 && !account.achievements.includes('act3_clear')) account.achievements.push('act3_clear');
            if ((st.wins || 0) > 0 && !account.achievements.includes('omega_slayer')) account.achievements.push('omega_slayer');
            if ((st.bestCombo || 0) >= 6 && !account.achievements.includes('combo_master')) account.achievements.push('combo_master');
            migrated = true;
          }
          localStorage.removeItem(LEGACY_STATS_KEY);
        }
        const legacySaveRaw = localStorage.getItem(LEGACY_SAVE_KEY);
        if (legacySaveRaw) {
          localStorage.setItem(SAVE_PREFIX + account.uid, legacySaveRaw);
          localStorage.removeItem(LEGACY_SAVE_KEY);
          migrated = true;
        }
      } catch (e) {}
      this.store.legacyMigrated = true;
      return migrated;
    }

    validateUsername(name, excludeUid = null) {
      const clean = String(name || '').trim().replace(/\s+/g, ' ');
      if (clean.length < 2 || clean.length > 14) {
        return { ok: false, error: '指挥官昵称需为 2～14 个字符' };
      }
      if (/[<>'"`\\]/.test(clean)) {
        return { ok: false, error: '昵称不能包含特殊引号或尖括号' };
      }
      const lower = clean.toLowerCase();
      for (const acc of Object.values(this.store.accounts)) {
        if (excludeUid && acc.uid === excludeUid) continue;
        if (acc.username.toLowerCase() === lower) {
          return { ok: false, error: `昵称「${clean}」已被本机其他账号使用，请换一个独特代号` };
        }
      }
      return { ok: true, clean };
    }

    registerAccount({ username, password = '', avatarShip = 'aegis', motto = '', presetUid = null, isGuest = false }) {
      let cleanName = username;
      if (isGuest && !cleanName) {
        cleanName = '见习舰长' + Math.floor(100 + Math.random() * 899);
      }
      const check = this.validateUsername(cleanName);
      if (!check.ok) return { ok: false, error: check.error };

      const pass = String(password || '');
      if (pass && pass.length < 4) {
        return { ok: false, error: '若设置登录密码，长度至少为 4 位' };
      }

      const uid = (presetUid && /^[0-9a-f]{32}$/i.test(presetUid) && !this.store.accounts[presetUid])
        ? presetUid.toLowerCase()
        : randomHex(16);
      const code = uidToCode(uid);
      const salt = randomHex(8);
      const now = Date.now();

      const account = {
        uid,
        code,
        cloudSecret: randomHex(16),
        username: check.clean,
        avatarShip: ['aegis', 'helios', 'bastion', 'spectre', 'nexus'].includes(avatarShip) ? avatarShip : 'aegis',
        motto: String(motto || '').trim().slice(0, 32) || '星辰大海，牌阵为锋',
        passSalt: pass ? salt : '',
        passHash: pass ? hashPassword(pass, salt) : '',
        isGuest: !!isGuest,
        createdAt: now,
        lastActiveAt: now,
        xp: 0,
        achievements: [],
        stats: defaultStats(),
        history: []
      };

      const migratedLegacy = this._migrateLegacyInto(account);
      this.store.accounts[uid] = account;
      this.store.activeUid = uid;
      this._saveStore();
      this.onAccountChange(account);
      if (this.isCloudEnabled()) this.syncProfileToCloud(account);
      return { ok: true, account, migratedLegacy };
    }

    upgradeGuestAccount({ username, password = '', avatarShip, motto }) {
      const acc = this.getActiveAccount();
      if (!acc) return this.registerAccount({ username, password, avatarShip, motto, isGuest: false });
      const check = this.validateUsername(username, acc.uid);
      if (!check.ok) return { ok: false, error: check.error };
      const pass = String(password || '');
      if (pass && pass.length < 4) return { ok: false, error: '密码至少需要 4 位字符' };

      acc.username = check.clean;
      acc.isGuest = false;
      if (avatarShip && ['aegis', 'helios', 'bastion', 'spectre', 'nexus'].includes(avatarShip)) acc.avatarShip = avatarShip;
      if (typeof motto === 'string' && motto.trim()) acc.motto = motto.trim().slice(0, 32);
      if (pass) {
        acc.passSalt = randomHex(8);
        acc.passHash = hashPassword(pass, acc.passSalt);
      }
      acc.lastActiveAt = Date.now();
      this._saveStore();
      this.onAccountChange(acc);
      if (this.isCloudEnabled()) this.syncProfileToCloud(acc);
      return { ok: true, account: acc };
    }

    updateProfile({ username, avatarShip, motto, newPassword = '' }) {
      const acc = this.getActiveAccount();
      if (!acc) return { ok: false, error: '当前未登录账号' };
      if (typeof username === 'string' && username.trim() && username.trim() !== acc.username) {
        const check = this.validateUsername(username, acc.uid);
        if (!check.ok) return { ok: false, error: check.error };
        acc.username = check.clean;
        // Also update username on this player's existing local leaderboard rows
        this.leaderboard.forEach(row => {
          if (row.uid === acc.uid) row.username = acc.username;
        });
        this._saveLeaderboard();
      }
      if (avatarShip && ['aegis', 'helios', 'bastion', 'spectre', 'nexus'].includes(avatarShip)) {
        acc.avatarShip = avatarShip;
      }
      if (typeof motto === 'string') {
        acc.motto = motto.trim().slice(0, 32) || '星辰大海，牌阵为锋';
      }
      if (newPassword) {
        if (newPassword.length < 4) return { ok: false, error: '新密码至少需要 4 位字符' };
        acc.passSalt = randomHex(8);
        acc.passHash = hashPassword(newPassword, acc.passSalt);
      }
      acc.isGuest = false;
      acc.lastActiveAt = Date.now();
      this._saveStore();
      this.onAccountChange(acc);
      if (this.isCloudEnabled()) this.syncProfileToCloud(acc);
      return { ok: true, account: acc };
    }

    loginAccount(uidOrIdentifier, password = '') {
      const key = String(uidOrIdentifier || '').trim();
      let target = this.store.accounts[key];
      if (!target) {
        const lower = key.toLowerCase();
        target = Object.values(this.store.accounts).find(
          a => a.username.toLowerCase() === lower || a.code.toLowerCase() === lower
        );
      }
      if (!target) return { ok: false, error: '未找到该指挥官账号（若是其他设备注册的账号，请使用「同步口令」导入）' };
      if (target.passHash) {
        const computed = hashPassword(String(password || ''), target.passSalt || '');
        if (computed !== target.passHash) {
          return { ok: false, error: '登录密码不正确，请重试' };
        }
      }
      target.lastActiveAt = Date.now();
      this.store.activeUid = target.uid;
      this._saveStore();
      this.onAccountChange(target);
      return { ok: true, account: target };
    }

    deleteAccount(uid) {
      if (!this.store.accounts[uid]) return false;
      this._deletedUids.add(uid);
      delete this.store.accounts[uid];
      try { localStorage.removeItem(SAVE_PREFIX + uid); } catch (e) {}
      if (this.store.activeUid === uid) {
        const rest = this.listAccounts();
        this.store.activeUid = rest.length ? rest[0].uid : null;
      }
      this._saveStore();
      this.onAccountChange(this.getActiveAccount());
      return true;
    }

    // === PER-ACCOUNT ISOLATED SAVE & STATS ===
    getSaveKey(uid = null) {
      const targetUid = uid || (this.getActiveAccount() ? this.getActiveAccount().uid : null);
      return targetUid ? (SAVE_PREFIX + targetUid) : LEGACY_SAVE_KEY;
    }

    getActiveStats() {
      const acc = this.getActiveAccount();
      if (!acc) return defaultStats();
      acc.stats = Object.assign(defaultStats(), acc.stats || {});
      return acc.stats;
    }

    saveActiveStats(stats) {
      const acc = this.getActiveAccount();
      if (!acc) return;
      acc.stats = Object.assign(defaultStats(), stats);
      acc.lastActiveAt = Date.now();
      this._saveStore();
      if (this.isCloudEnabled()) this.syncProfileToCloud(acc);
    }

    loadSavedRunRaw(uid = null) {
      try {
        return localStorage.getItem(this.getSaveKey(uid));
      } catch (e) {
        return null;
      }
    }

    saveRunPayload(payload) {
      try {
        const ownerUid = (payload && payload.ownerUid) ? payload.ownerUid : null;
        localStorage.setItem(this.getSaveKey(ownerUid), JSON.stringify(payload));
      } catch (e) {}
      if (this.isCloudEnabled()) {
        clearTimeout(this._cloudSaveTimer);
        this._cloudSaveTimer = setTimeout(() => this.syncSaveToCloud(payload), 1800);
      }
    }

    clearSavedRun() {
      try { localStorage.removeItem(this.getSaveKey()); } catch (e) {}
      if (this.isCloudEnabled()) {
        clearTimeout(this._cloudSaveTimer);
        this.syncSaveToCloud(null);
      }
    }

    // === RECORD FINISHED RUN (XP, ACHIEVEMENTS, LEADERBOARD, BATTLE CODE) ===
    recordRunResult(run, victory) {
      const acc = this.getActiveAccount();
      if (!acc || !run) return null;

      acc.stats = Object.assign(defaultStats(), acc.stats || {});
      const actReached = Math.max(1, run.act || 1);
      const floorReached = Math.max(1, run.floor || 1);
      const turns = Math.max(1, run.turns || 1);
      const maxCombo = Math.max(0, run.maxCombo || 0);
      const kills = Math.max(0, run.kills || 0);
      const deckSize = (run.deck || []).length;
      const relicCount = (run.relics || []).length;
      const difficulty = Math.max(0, Math.min(2, run.difficulty || 0));

      if (victory) {
        acc.stats.wins = (acc.stats.wins || 0);
        if (!acc.stats.bestWinTurns || turns < acc.stats.bestWinTurns) {
          acc.stats.bestWinTurns = turns;
        }
      }
      acc.stats.totalKills = (acc.stats.totalKills || 0) + kills;
      if (actReached > (acc.stats.bestAct || 1)) acc.stats.bestAct = actReached;
      if (floorReached > (acc.stats.bestFloor || 0)) acc.stats.bestFloor = floorReached;
      if (maxCombo > (acc.stats.bestCombo || 0)) acc.stats.bestCombo = maxCombo;

      // Grant Commander XP
      const prevRank = getRankInfo(acc.xp || 0).current;
      const xpEarned = 25 + floorReached * 6 + kills * 4 + (actReached - 1) * 45 + (victory ? 260 : 0) + (maxCombo >= 5 ? 35 : 0);
      acc.xp = (acc.xp || 0) + xpEarned;
      const newRank = getRankInfo(acc.xp).current;
      const rankedUp = newRank.level > prevRank.level;

      // Unlock Achievements
      const newlyUnlocked = [];
      const unlock = (id) => {
        if (!acc.achievements.includes(id)) {
          acc.achievements.push(id);
          const def = ACHIEVEMENTS.find(a => a.id === id);
          if (def) newlyUnlocked.push(def);
        }
      };
      unlock('first_launch');
      if (actReached >= 2) unlock('act1_clear');
      if (actReached >= 3) unlock('act2_clear');
      if (actReached >= 4) unlock('act3_clear');
      if (victory) unlock('omega_slayer');
      if (victory && turns <= 45) unlock('speedrunner');
      if (maxCombo >= 6) unlock('combo_master');
      if (relicCount >= 8) unlock('relic_hoarder');

      const score = computeRunScore({ cleared: victory, actReached, floorReached, kills, maxCombo, relicCount, turns, difficulty });
      const entry = {
        id: 'run_' + randomHex(6),
        uid: acc.uid,
        code: acc.code,
        username: acc.username,
        avatarShip: acc.avatarShip,
        shipId: run.ship ? run.ship.id : acc.avatarShip,
        rankTitle: newRank.title,
        cleared: !!victory,
        difficulty,
        actReached,
        floorReached,
        turns,
        maxCombo,
        kills,
        deckSize,
        relicCount,
        score,
        source: 'self',
        createdAt: Date.now()
      };

      acc.history = [entry, ...(acc.history || [])].slice(0, 12);
      acc.lastActiveAt = Date.now();
      this._saveStore();

      this.leaderboard.unshift(entry);
      if (this.leaderboard.length > 250) this.leaderboard = this.leaderboard.slice(0, 250);
      this._saveLeaderboard();

      if (this.isCloudEnabled()) {
        this.syncProfileToCloud(acc);
        this.submitRunToCloud(entry);
      }

      return {
        entry,
        xpEarned,
        rankedUp,
        newRank,
        newlyUnlocked,
        challengeText: this.formatChallengeMessage(entry)
      };
    }

    // === ENCRYPTED CROSS-DEVICE ACCOUNT SYNC CODE ===
    exportSyncCode() {
      const acc = this.getActiveAccount();
      if (!acc) return null;
      let savedRun = null;
      try {
        const raw = this.loadSavedRunRaw(acc.uid);
        if (raw) savedRun = JSON.parse(raw);
      } catch (e) {}
      const payload = {
        v: 2,
        ts: Date.now(),
        acc: {
          uid: acc.uid,
          code: acc.code,
          cloudSecret: acc.cloudSecret || randomHex(16),
          username: acc.username,
          avatarShip: acc.avatarShip,
          motto: acc.motto,
          passSalt: acc.passSalt,
          passHash: acc.passHash,
          isGuest: false,
          createdAt: acc.createdAt,
          xp: acc.xp || 0,
          achievements: acc.achievements || [],
          stats: acc.stats || defaultStats(),
          history: (acc.history || []).slice(0, 6)
        },
        save: savedRun
      };
      const b64 = toBase64Url(JSON.stringify(payload));
      const sig = signPayload('ACC1', b64);
      return `AETHER-ACC1-${b64}.${sig}`;
    }

    importSyncCode(rawText) {
      const text = String(rawText || '').trim();
      const match = text.match(/AETHER-ACC1-([A-Za-z0-9\-_]+)\.([0-9a-f]{12})/i);
      if (!match) {
        return { ok: false, error: '未识别到有效的「星渊同步口令」（应以 AETHER-ACC1- 开头）' };
      }
      const [, b64, sig] = match;
      if (signPayload('ACC1', b64).toLowerCase() !== sig.toLowerCase()) {
        return { ok: false, error: '同步口令校验失败：口令不完整或已被修改，请重新完整复制' };
      }
      try {
        const data = JSON.parse(fromBase64Url(b64));
        if (!data || !data.acc || !data.acc.uid || !data.acc.username) {
          return { ok: false, error: '同步口令数据损坏' };
        }
        const inc = data.acc;
        const uid = String(inc.uid).toLowerCase();
        const code = uidToCode(uid);
        const existing = this.store.accounts[uid];

        const restored = {
          uid,
          code,
          cloudSecret: inc.cloudSecret || (existing && existing.cloudSecret) || randomHex(16),
          username: String(inc.username).slice(0, 14),
          avatarShip: ['aegis', 'helios', 'bastion', 'spectre', 'nexus'].includes(inc.avatarShip) ? inc.avatarShip : 'aegis',
          motto: String(inc.motto || '星辰大海，牌阵为锋').slice(0, 32),
          passSalt: inc.passSalt || '',
          passHash: inc.passHash || '',
          isGuest: false,
          createdAt: inc.createdAt || Date.now(),
          lastActiveAt: Date.now(),
          xp: Math.max(inc.xp || 0, existing ? (existing.xp || 0) : 0),
          achievements: Array.from(new Set([...(existing ? existing.achievements || [] : []), ...(inc.achievements || [])])),
          stats: Object.assign(defaultStats(), inc.stats || {}),
          history: Array.isArray(inc.history) ? inc.history.slice(0, 12) : []
        };

        // Ensure no nickname clash with a DIFFERENT uid on this device
        const clash = Object.values(this.store.accounts).find(
          a => a.uid !== uid && a.username.toLowerCase() === restored.username.toLowerCase()
        );
        if (clash) {
          restored.username = (restored.username.slice(0, 9) + '#' + code.slice(-2));
        }

        this.store.accounts[uid] = restored;
        this.store.activeUid = uid;
        this.store.legacyMigrated = true;
        this._saveStore();

        let hasRunSave = false;
        if (data.save && data.save.run) {
          const stampedSave = Object.assign({}, data.save, { ownerUid: uid });
          localStorage.setItem(SAVE_PREFIX + uid, JSON.stringify(stampedSave));
          hasRunSave = true;
        }
        // Import their best history entries into leaderboard
        restored.history.forEach(h => {
          if (!this.leaderboard.some(r => r.id === h.id)) {
            this.leaderboard.push(Object.assign({}, h, { source: 'self' }));
          }
        });
        this._saveLeaderboard();

        this.onAccountChange(restored);
        return { ok: true, account: restored, hasRunSave, updated: !!existing };
      } catch (e) {
        return { ok: false, error: '解析同步口令失败，请确保完整粘贴口令文本' };
      }
    }

    // === WECHAT FRIEND BATTLE CHALLENGE CODE ===
    exportRunToken(entry) {
      if (!entry) return null;
      const compact = {
        v: 1,
        id: entry.id,
        u: entry.uid,
        n: entry.username,
        s: entry.shipId || entry.avatarShip || 'aegis',
        rt: entry.rankTitle || '见习领航员',
        c: entry.cleared ? 1 : 0,
        a: entry.actReached || 1,
        f: entry.floorReached || 1,
        t: entry.turns || 1,
        cb: entry.maxCombo || 0,
        k: entry.kills || 0,
        d: entry.deckSize || 12,
        r: entry.relicCount || 1,
        df: entry.difficulty || 0,
        ts: entry.createdAt || Date.now()
      };
      const b64 = toBase64Url(JSON.stringify(compact));
      const sig = signPayload('RUN1', b64);
      return `AETHER-RUN1-${b64}.${sig}`;
    }

    formatChallengeMessage(entry) {
      const token = this.exportRunToken(entry);
      const actInfo = (AD.Data && AD.Data.ACTS && AD.Data.ACTS[entry.actReached]) || { shortName: `第${entry.actReached}幕` };
      const statusText = entry.cleared
        ? `👑 击破终极 Boss 创世欧米茄！（${entry.turns}回合通关 · 最高${entry.maxCombo}连击 · 评分 ${entry.score}）`
        : `🚀 抵达【${actInfo.shortName}】第${entry.floorReached}层（击毁${entry.kills}舰 · 最高${entry.maxCombo}连击 · 评分 ${entry.score}）`;
      const url = (typeof window !== 'undefined' && window.location && window.location.href && !window.location.href.startsWith('file:'))
        ? `\n🎮 游戏入口：${window.location.href}`
        : '';
      return `🚀【星渊牌阵 · 指挥官战报】\n👤 ${entry.username} (#${entry.code})｜${entry.rankTitle}\n🏆 ${statusText}${url}\n👇 复制整段消息，进游戏点「🏆 排行榜 → 导入好友战绩」同台PK：\n${token}`;
    }

    importFriendChallenge(rawText) {
      const text = String(rawText || '').trim();
      const match = text.match(/AETHER-RUN1-([A-Za-z0-9\-_]+)\.([0-9a-f]{12})/i);
      if (!match) {
        return { ok: false, error: '未在文本中找到有效的「战绩挑战码」（应包含 AETHER-RUN1-...）' };
      }
      const [, b64, sig] = match;
      if (signPayload('RUN1', b64).toLowerCase() !== sig.toLowerCase()) {
        return { ok: false, error: '战绩防伪校验失败：挑战码不完整或被篡改' };
      }
      try {
        const p = JSON.parse(fromBase64Url(b64));
        if (!p || !p.u || !p.n) return { ok: false, error: '战绩数据不完整' };
        const uid = String(p.u).toLowerCase();
        const entry = {
          id: String(p.id || ('fr_' + randomHex(5))),
          uid,
          code: uidToCode(uid),
          username: String(p.n).slice(0, 14),
          avatarShip: ['aegis', 'helios', 'bastion', 'spectre', 'nexus'].includes(p.s) ? p.s : 'aegis',
          shipId: ['aegis', 'helios', 'bastion', 'spectre', 'nexus'].includes(p.s) ? p.s : 'aegis',
          rankTitle: String(p.rt || '星际指挥官').slice(0, 12),
          cleared: !!p.c,
          actReached: Math.max(1, Math.min(4, parseInt(p.a, 10) || 1)),
          floorReached: Math.max(1, Math.min(33, parseInt(p.f, 10) || 1)),
          turns: Math.max(1, parseInt(p.t, 10) || 1),
          maxCombo: Math.max(0, parseInt(p.cb, 10) || 0),
          kills: Math.max(0, parseInt(p.k, 10) || 0),
          deckSize: Math.max(1, parseInt(p.d, 10) || 12),
          relicCount: Math.max(0, parseInt(p.r, 10) || 1),
          difficulty: Math.max(0, Math.min(2, parseInt(p.df, 10) || 0)),
          source: (this.getActiveAccount() && this.getActiveAccount().uid === uid) ? 'self' : 'friend',
          createdAt: p.ts || Date.now()
        };
        entry.score = computeRunScore(entry);

        const idx = this.leaderboard.findIndex(r => r.id === entry.id);
        if (idx >= 0) this.leaderboard[idx] = entry;
        else this.leaderboard.unshift(entry);
        this._saveLeaderboard();
        return { ok: true, entry };
      } catch (e) {
        return { ok: false, error: '解析好友战绩码失败' };
      }
    }

    getBestEntryForAccount(uid = null) {
      const targetUid = uid || (this.getActiveAccount() ? this.getActiveAccount().uid : null);
      if (!targetUid) return null;
      const mine = this.leaderboard.filter(r => r.uid === targetUid);
      if (!mine.length) return null;
      mine.sort((a, b) => (b.score - a.score) || (a.turns - b.turns));
      return mine[0];
    }

    getLeaderboard({ tab = 'score', includeNpc = true, query = '' } = {}) {
      const active = this.getActiveAccount();
      const activeUid = active ? active.uid : null;
      const q = String(query || '').trim().toLowerCase();

      const rawPool = includeNpc
        ? [...this.leaderboard, ...NPC_BENCHMARKS]
        : [...this.leaderboard];

      const filtered = rawPool.filter(r => {
        if (tab === 'speed' && !r.cleared) return false;
        if (q) {
          const hitName = (r.username || '').toLowerCase().includes(q);
          const hitCode = (r.code || '').toLowerCase().includes(q);
          if (!hitName && !hitCode) return false;
        }
        return true;
      });

      // Keep best qualifying entry per commander UID for clean Hall of Fame
      const bestByUid = new Map();
      const isBetter = (cand, cur) => {
        if (tab === 'speed') {
          if (cand.turns !== cur.turns) return cand.turns < cur.turns;
          return cand.score > cur.score;
        }
        if (tab === 'combo') {
          if (cand.maxCombo !== cur.maxCombo) return cand.maxCombo > cur.maxCombo;
          return cand.score > cur.score;
        }
        if (cand.score !== cur.score) return cand.score > cur.score;
        return cand.turns < cur.turns;
      };

      filtered.forEach(entry => {
        const prev = bestByUid.get(entry.uid);
        if (!prev || isBetter(entry, prev)) bestByUid.set(entry.uid, entry);
      });

      const list = Array.from(bestByUid.values());
      list.sort((a, b) => {
        if (tab === 'speed') return (a.turns - b.turns) || (b.score - a.score);
        if (tab === 'combo') return (b.maxCombo - a.maxCombo) || (b.score - a.score);
        return (b.score - a.score) || (b.actReached - a.actReached) || (a.turns - b.turns);
      });

      let myBestRank = null;
      const rows = list.map((entry, idx) => {
        const isSelf = !!(activeUid && entry.uid === activeUid);
        if (isSelf) myBestRank = idx + 1;
        return {
          rank: idx + 1,
          isSelf,
          isNpc: entry.source === 'npc',
          entry
        };
      });

      return { rows, myBestRank, total: rows.length };
    }

    // === OPTIONAL ZERO-CDN SUPABASE CLOUD ENGINE (Ready to plug in anytime!) ===
    isCloudEnabled() {
      return !!(this.cloudConfig && this.cloudConfig.url && this.cloudConfig.anonKey);
    }

    getCloudConfig() {
      return this.cloudConfig ? Object.assign({}, this.cloudConfig) : null;
    }

    setCloudConfig(url, anonKey) {
      const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
      const cleanKey = String(anonKey || '').trim();
      if (!/^https:\/\/[a-z0-9\-]+\.supabase\.co$/i.test(cleanUrl) && !/^https?:\/\//i.test(cleanUrl)) {
        return { ok: false, error: '请输入有效的 Supabase Project URL（例如 https://xxxx.supabase.co）' };
      }
      if (cleanKey.length < 20) {
        return { ok: false, error: '请输入完整的 Supabase anon public key' };
      }
      this.cloudConfig = { url: cleanUrl, anonKey: cleanKey, fromRepo: false };
      this.cloudStatus = 'ready';
      try { localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(this.cloudConfig)); } catch (e) {}
      return { ok: true };
    }

    clearCloudConfig() {
      this.cloudConfig = null;
      this.cloudStatus = 'local';
      this.lastCloudError = '';
      try { localStorage.removeItem(CLOUD_CFG_KEY); } catch (e) {}
    }

    async _sbFetch(path, { method = 'GET', body = null, prefer = '' } = {}) {
      if (!this.isCloudEnabled()) throw new Error('Cloud not configured');
      const headers = {
        apikey: this.cloudConfig.anonKey,
        Authorization: `Bearer ${this.cloudConfig.anonKey}`,
        'Content-Type': 'application/json'
      };
      if (prefer) headers.Prefer = prefer;
      const res = await fetch(`${this.cloudConfig.url}/rest/v1/${path}`, {
        method,
        headers,
        body: body != null ? JSON.stringify(body) : undefined
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 120)}`);
      }
      if (res.status === 204) return null;
      const ct = res.headers.get('content-type') || '';
      return ct.includes('application/json') ? res.json() : null;
    }

    _ensureCloudSecret(acc) {
      if (!acc) return '';
      if (!acc.cloudSecret) {
        acc.cloudSecret = randomHex(16);
        this._saveStore();
      }
      return acc.cloudSecret;
    }

    async testCloudConnection() {
      try {
        this.cloudStatus = 'syncing';
        await this._sbFetch('public_leaderboard?select=id&limit=1');
        this.cloudStatus = 'synced';
        this.lastCloudError = '';
        return { ok: true };
      } catch (e) {
        this.cloudStatus = 'error';
        this.lastCloudError = e.message || String(e);
        return { ok: false, error: this.lastCloudError };
      }
    }

    async syncProfileToCloud(account = null) {
      const acc = account || this.getActiveAccount();
      if (!this.isCloudEnabled() || !acc || acc.isGuest) return false;
      try {
        this.cloudStatus = 'syncing';
        const res = await this._sbFetch('rpc/rpc_upsert_profile', {
          method: 'POST',
          body: {
            p_uid: acc.uid,
            p_secret: this._ensureCloudSecret(acc),
            p_commander_code: acc.code,
            p_username: acc.username,
            p_avatar_ship: acc.avatarShip,
            p_motto: acc.motto,
            p_xp: acc.xp || 0,
            p_achievements: acc.achievements || [],
            p_stats: acc.stats || defaultStats()
          }
        });
        if (res && res.ok === false) {
          this.cloudStatus = 'error';
          this.lastCloudError = res.error || 'SYNC_REJECTED';
          return false;
        }
        this.cloudStatus = 'synced';
        return true;
      } catch (e) {
        this.cloudStatus = 'error';
        this.lastCloudError = e.message || '';
        return false;
      }
    }

    async syncSaveToCloud(payload) {
      const acc = this.getActiveAccount();
      if (!this.isCloudEnabled() || !acc || acc.isGuest) return false;
      if (payload && payload.ownerUid && payload.ownerUid !== acc.uid) return false;
      try {
        await this._sbFetch('rpc/rpc_save_run', {
          method: 'POST',
          body: {
            p_uid: acc.uid,
            p_secret: this._ensureCloudSecret(acc),
            p_save_data: payload,
            p_client_saved_at: (payload && payload.savedAt) ? payload.savedAt : Date.now()
          }
        });
        this.cloudStatus = 'synced';
        return true;
      } catch (e) {
        this.cloudStatus = 'error';
        return false;
      }
    }

    async submitRunToCloud(entry) {
      const acc = this.getActiveAccount();
      if (!this.isCloudEnabled() || !entry || !acc || acc.isGuest || entry.uid !== acc.uid) return false;
      try {
        await this._sbFetch('rpc/rpc_submit_leaderboard', {
          method: 'POST',
          body: {
            p_id: entry.id,
            p_uid: acc.uid,
            p_secret: this._ensureCloudSecret(acc),
            p_ship_id: entry.shipId,
            p_rank_title: entry.rankTitle,
            p_cleared: !!entry.cleared,
            p_act_reached: entry.actReached,
            p_floor_reached: entry.floorReached,
            p_turns: entry.turns,
            p_max_combo: entry.maxCombo,
            p_kills: entry.kills,
            p_deck_size: entry.deckSize,
            p_relic_count: entry.relicCount
          }
        });
        this.cloudStatus = 'synced';
        return true;
      } catch (e) {
        this.cloudStatus = 'error';
        return false;
      }
    }

    async pullCloudLeaderboard() {
      if (!this.isCloudEnabled()) return { ok: false, error: '未连接云端数据库' };
      try {
        this.cloudStatus = 'syncing';
        const rows = await this._sbFetch('public_leaderboard?select=*&order=score.desc&limit=100');
        if (Array.isArray(rows)) {
          const active = this.getActiveAccount();
          const map = new Map(this.leaderboard.map(r => [r.id, r]));
          rows.forEach(r => {
            const isMine = !!(active && r.commander_code === active.code);
            map.set(r.id, {
              id: r.id,
              uid: isMine ? active.uid : ('pub_' + (r.crest_seed || r.commander_code)),
              code: r.commander_code,
              username: r.username,
              avatarShip: r.ship_id || 'aegis',
              shipId: r.ship_id || 'aegis',
              rankTitle: r.rank_title || '星际指挥官',
              cleared: !!r.cleared,
              actReached: r.act_reached || 1,
              floorReached: r.floor_reached || 1,
              turns: r.turns || 1,
              maxCombo: r.max_combo || 0,
              kills: r.kills || 0,
              deckSize: r.deck_size || 12,
              relicCount: r.relic_count || 1,
              score: r.score || 0,
              source: isMine ? 'self' : 'cloud',
              createdAt: r.created_at ? Date.parse(r.created_at) : Date.now()
            });
          });
          this.leaderboard = Array.from(map.values()).slice(0, 250);
          this._saveLeaderboard();
        }
        this.cloudStatus = 'synced';
        return { ok: true, count: (rows || []).length };
      } catch (e) {
        this.cloudStatus = 'error';
        this.lastCloudError = e.message || '';
        return { ok: false, error: this.lastCloudError };
      }
    }
  }

  AD.Account = new AccountManager();
  AD.Account.RANKS = RANKS;
  AD.Account.ACHIEVEMENTS = ACHIEVEMENTS;
  AD.Account.crestSvg = crestSvg;
  AD.Account.getRankInfo = getRankInfo;
  AD.Account.computeRunScore = computeRunScore;
  AD.Account.uidToCode = uidToCode;
  AD.Account.escapeHtml = escapeHtml;
})(window.AD = window.AD || {});
