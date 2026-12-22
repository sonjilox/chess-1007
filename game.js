(() => {
  'use strict';

  // ==================== CONSTANTS & DOM ====================
  const TILE = 24;
  const COLS = 28;
  const ROWS = 17;
  const MAP_W = COLS * TILE; // 672
  const MAP_H = ROWS * TILE; // 408
  const LOW_W = 480;
  const LOW_H = 270;

  const $ = id => document.getElementById(id);
  const screenCanvas = $('gameCanvas');
  const sctx = screenCanvas.getContext('2d');
  sctx.imageSmoothingEnabled = false;

  const lowCanvas = document.createElement('canvas');
  lowCanvas.width = LOW_W;
  lowCanvas.height = LOW_H;
  const ctx = lowCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = MAP_W;
  mapCanvas.height = MAP_H;
  const mctx = mapCanvas.getContext('2d');
  mctx.imageSmoothingEnabled = false;

  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = MAP_W;
  decalCanvas.height = MAP_H;
  const dctx = decalCanvas.getContext('2d');
  dctx.imageSmoothingEnabled = false;

  const hudTop = $('hudTop');
  const hudBottom = $('hudBottom');
  const hpPips = $('hpPips');
  const dashFill = $('dashFill');
  const slowFill = $('slowFill');
  const roomTag = $('roomTag');
  const scoreTag = $('scoreTag');
  const squadTag = $('squadTag');
  const comboBadge = $('comboBadge');
  const ammoBtn = $('ammoBtn');
  const enemiesTag = $('enemiesTag');
  const bossBarWrap = $('bossBarWrap');
  const bossNameTag = $('bossNameTag');
  const bossHpFill = $('bossHpFill');
  const banner = $('banner');
  const bannerTitle = $('bannerTitle');
  const bannerSub = $('bannerSub');
  const relicBar = $('relicBar');
  const pieceBar = $('pieceBar');
  const touchLayer = $('touchLayer');
  const menuOverlay = $('menuOverlay');
  const fighterOverlay = $('fighterOverlay');
  const survivalOverlay = $('survivalOverlay');
  const coopOverlay = $('coopOverlay');
  const chestPrompt = $('chestPrompt');
  const chestOverlay = $('chestOverlay');
  const settingsOverlay = $('settingsOverlay');
  const pauseOverlay = $('pauseOverlay');
  const defeatOverlay = $('defeatOverlay');

  const BEST_KEY = 'chess1007.v3.best';
  const SURV_KEY = 'chess1007.v3.survBest';
  const SET_KEY = 'chess1007.v3.settings';
  const META_KEY = 'chess1007.v3.meta';

  const ACHIEVEMENTS = [
    { id: 'first_blood', name: 'ПЕРВАЯ КРОВЬ', desc: 'Убей первую чёрную фигуру' },
    { id: 'butcher', name: 'МЯСНИК', desc: 'Убей 50 фигур за всё время' },
    { id: 'combo10', name: 'КРОВАВАЯ СЕРИЯ', desc: 'Набери комбо x10' },
    { id: 'pyro', name: 'ПИРОМАН', desc: 'Взорви 10 красных бочек' },
    { id: 'boss_slayer', name: 'МАТ ГРОССМЕЙСТЕРУ', desc: 'Победи босса на 5-й комнате' },
    { id: 'untouched', name: 'НЕПРИКАСАЕМЫЙ', desc: 'Зачисти комнату без урона' },
    { id: 'survivor5', name: 'ВЫЖИВШИЙ', desc: 'Дойди до 5-й волны в Выживании' },
    { id: 'collector', name: 'КОЛЛЕКЦИОНЕР', desc: 'Собери 4 реликвии за один забег' },
  ];
  const meta = { totalKills: 0, barrels: 0, bosses: 0, maxCombo: 0, unlocked: {} };
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || 'null');
    if (m) Object.assign(meta, m, { unlocked: m.unlocked || {} });
  } catch {}
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {} }
  let achTimer = 0;
  function unlockAch(id) {
    if (meta.unlocked[id]) return;
    const def = ACHIEVEMENTS.find(a => a.id === id);
    if (!def) return;
    meta.unlocked[id] = true;
    saveMeta();
    $('achToastName').textContent = def.name;
    $('achToast').classList.remove('hidden');
    achTimer = 3.0;
    sfx.chest();
  }

  const DAILY_MUTATORS = [
    { id: 'glass', name: 'СТЕКЛЯННАЯ ПУШКА', desc: 'x1.6 урон, но меньше HP' },
    { id: 'turbo', name: 'ТУРБО-БОЙ', desc: '+25% скорость всем' },
    { id: 'barrels', name: 'ПОРОХОВОЙ СКЛАД', desc: 'Больше взрывных бочек' },
    { id: 'crit', name: 'ЛАТУННЫЙ ШТОРМ', desc: '+35% шанс крита' },
  ];
  function getDailyMutator() {
    const day = Math.floor(Date.now() / 86400000);
    return DAILY_MUTATORS[day % DAILY_MUTATORS.length];
  }
  let dailyMutator = null;
  let roomDamaged = false;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let viewW = window.innerWidth, viewH = window.innerHeight;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    const dpr = settings.lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    screenCanvas.width = Math.max(1, Math.floor(viewW * dpr));
    screenCanvas.height = Math.max(1, Math.floor(viewH * dpr));
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.imageSmoothingEnabled = false;
  }

  // ==================== SETTINGS ====================
  const settings = {
    music: true,
    sfx: true,
    gore: true,
    autoAim: isTouch,
    lite: false,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(SET_KEY) || 'null');
    if (saved) Object.assign(settings, saved);
  } catch {}
  function saveSettings() {
    try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch {}
  }

  // ==================== FIGHTERS & RELICS ====================
  const FIGHTERS = [
    {
      id: 'pawn', key: '1', name: 'ПЕШКА', role: 'ПП · Быстрый рывок',
      hp: 5, speed: 122, mag: 28, reload: 0.85, fireRate: 0.11, dmg: 13, pellets: 1, spread: 0.08,
      bulletSpd: 330, bounces: 0, splash: 0, color: '#ffd166', shell: '#d4af65',
      dashCd: 1.15, dashSpd: 310, dashDur: 0.18,
    },
    {
      id: 'knight', key: '2', name: 'КОНЬ', role: 'Обрез · Прыжок через стены',
      hp: 6, speed: 118, mag: 6, reload: 1.05, fireRate: 0.46, dmg: 11, pellets: 6, spread: 0.34,
      bulletSpd: 295, bounces: 0, splash: 0, color: '#ffb74d', shell: '#b82532',
      dashCd: 1.45, dashSpd: 280, dashDur: 0.24, leap: true,
    },
    {
      id: 'bishop', key: '3', name: 'СЛОН', role: 'Рикошет · Пробивные пули',
      hp: 5, speed: 120, mag: 12, reload: 0.95, fireRate: 0.24, dmg: 22, pellets: 1, spread: 0.02,
      bulletSpd: 390, bounces: 2, splash: 0, color: '#f0e9dc', shell: '#c49a52',
      dashCd: 1.3, dashSpd: 300, dashDur: 0.18,
    },
    {
      id: 'rook', key: '4', name: 'ЛАДЬЯ', role: 'Гранатомёт · Таран стен',
      hp: 7, speed: 106, mag: 5, reload: 1.2, fireRate: 0.52, dmg: 38, pellets: 1, spread: 0.04,
      bulletSpd: 255, bounces: 0, splash: 42, color: '#ff6b4a', shell: '#d4823b',
      dashCd: 1.5, dashSpd: 295, dashDur: 0.22, ram: true,
    },
    {
      id: 'queen', key: '5', name: 'ФЕРЗЬ', role: 'Двойной ПП · Шторм',
      hp: 5, speed: 126, mag: 30, reload: 0.95, fireRate: 0.13, dmg: 11, pellets: 2, spread: 0.14,
      bulletSpd: 340, bounces: 0, splash: 0, color: '#ff5c7c', shell: '#e0c07a',
      dashCd: 1.25, dashSpd: 325, dashDur: 0.19,
    },
    {
      id: 'king', key: '6', name: 'КОРОЛЬ', role: 'Магнум · Высокий крит',
      hp: 6, speed: 114, mag: 8, reload: 1.0, fireRate: 0.30, dmg: 32, pellets: 1, spread: 0.02,
      bulletSpd: 410, bounces: 0, splash: 0, color: '#ffe28a', shell: '#c49a52',
      dashCd: 1.35, dashSpd: 290, dashDur: 0.18, critBonus: 0.28,
    },
  ];
  const FIGHTER_MAP = Object.fromEntries(FIGHTERS.map(f => [f.id, f]));

  const RELICS = [
    { id: 'armor', name: 'БРОНЕЖИЛЕТ', rarity: 'common', desc: '+2 макс. HP и полное лечение', apply: (r) => { r.hpBonus += 2; if (player) { player.maxHp += 2; player.hp = player.maxHp; } } },
    { id: 'dmg', name: 'КАЛИБР 12', rarity: 'common', desc: '+25% урона всех выстрелов', apply: (r) => { r.dmgMul *= 1.25; } },
    { id: 'reload', name: 'БЫСТРЫЙ ЗАТВОР', rarity: 'common', desc: '-30% время перезарядки и +15% скорострельность', apply: (r) => { r.reloadMul *= 0.7; r.fireMul *= 0.85; } },
    { id: 'mag', name: 'БАРАБАН', rarity: 'common', desc: '+50% размер магазина', apply: (r) => { r.magMul *= 1.5; if (player) { player.maxAmmo = getMaxAmmo(player.fighterId); player.ammo = player.maxAmmo; } } },
    { id: 'speed', name: 'АДРЕНАЛИН', rarity: 'common', desc: '+15% скорость бега и быстрее рывок', apply: (r) => { r.speedMul *= 1.15; r.dashCdMul *= 0.78; } },
    { id: 'bounce', name: 'РИКОШЕТ', rarity: 'rare', desc: '+2 отскока пуль от стен', apply: (r) => { r.extraBounces += 2; } },
    { id: 'vamp', name: 'КРОВАВАЯ ЖАТВА', rarity: 'rare', desc: 'Каждые 6 убийств восстанавливают +1 HP', apply: (r) => { r.vamp = true; } },
    { id: 'dashWave', name: 'УДАРНЫЙ РЫВОК', rarity: 'rare', desc: 'Рывок выпускает взрывную волну вокруг тебя', apply: (r) => { r.dashWave = true; } },
    { id: 'crit', name: 'ЛАТУННЫЙ КРИТ', rarity: 'rare', desc: '+25% шанс крита (x2 урон и взрыв плоти)', apply: (r) => { r.critChance += 0.25; } },
    { id: 'double', name: 'ДУПЛЕТ', rarity: 'legendary', desc: '+1 дополнительная пуля в каждом выстреле', apply: (r) => { r.extraPellets += 1; } },
    { id: 'explosive', name: 'РАЗРЫВНЫЕ ПУЛИ', rarity: 'legendary', desc: 'Все пули взрываются при попадании', apply: (r) => { r.explosive = true; } },
    { id: 'berserk', name: 'БЕРСЕРК', rarity: 'rare', desc: '+40% скорострельность при HP <= 2', apply: (r) => { r.berserk = true; } },
    { id: 'medkit', name: 'ПОЛЕВАЯ АПТЕЧКА', rarity: 'common', desc: '+1 макс. HP и +2 HP при входе в комнату', apply: (r) => { r.hpBonus += 1; r.regenRoom = true; if (player) { player.maxHp += 1; player.hp = player.maxHp; } } },
    { id: 'pierce', name: 'ТЯЖЁЛЫЙ КАЛИБР', rarity: 'legendary', desc: '+45% урона и +1 отскок пуль', apply: (r) => { r.dmgMul *= 1.45; r.extraBounces += 1; } },
  ];

  // ==================== PROCEDURAL PIXEL SPRITES ====================
  const PIECE_SHAPES = {
    pawn: [
      '......oooo......',
      '.....oHHHHo.....',
      '.....oHBBBo.....',
      '.....oBBBSo.....',
      '......oBSo......',
      '.....oHBBSo.....',
      '......oBSo......',
      '.....oHBBSo.....',
      '.....oBBBSo.....',
      '....oHBBBBSo....',
      '....oBBBBSSo....',
      '...oHBBBBBBSo...',
      '...oAAAAAAAAo...',
      '..oHBBBBBBBBSo..',
      '..oSSSSSSSSSSo..',
      '..oooooooooooo..',
    ],
    knight: [
      '.....oooooo.....',
      '....oHHBBBBo....',
      '...oHBBooBBSo...',
      '..oHBBBBBBBBSo..',
      '..oBBBooBBBBSo..',
      '..oBBSooBBBBSo..',
      '...ooo..oBBBSo..',
      '.......oHBBBSo..',
      '......oHBBBBSo..',
      '.....oHBBBBBSo..',
      '....oHBBBBBBSo..',
      '...oHBBBBBBBSo..',
      '...oAAAAAAAAAo..',
      '..oHBBBBBBBBSSo.',
      '..oSSSSSSSSSSSo.',
      '..ooooooooooooo.',
    ],
    bishop: [
      '.......oo.......',
      '......oAAo......',
      '.....oHBBSo.....',
      '....oHBBooSo....',
      '....oBBooBSo....',
      '....oHBBBBSo....',
      '.....oHBBSo.....',
      '......oBSo......',
      '.....oHBBSo.....',
      '.....oBBBSo.....',
      '....oHBBBBSo....',
      '...oHBBBBBBSo...',
      '...oAAAAAAAAo...',
      '..oHBBBBBBBBSo..',
      '..oSSSSSSSSSSo..',
      '..oooooooooooo..',
    ],
    rook: [
      '..ooo..oo..ooo..',
      '..oHo..oHo.oHo..',
      '..oHBo.oHo.oBSo.',
      '..oHBBBBBBBBSo..',
      '..oHBBBBBBBBSo..',
      '...oAAAAAAAAo...',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '...oHBBBBBBSo...',
      '...oAAAAAAAAo...',
      '..oHBBBBBBBBSo..',
      '..oSSSSSSSSSSo..',
      '..oooooooooooo..',
    ],
    queen: [
      '.oo..oo..oo..oo.',
      '.oAo.oAo.oAo.oAo',
      '..oHoHoHoHoHoSo.',
      '..oHBBBBBBBBSo..',
      '...oAAAAAAAAo...',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '.....oHBBSo.....',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '...oHBBBBBBSo...',
      '...oHBBBBBBSo...',
      '...oAAAAAAAAo...',
      '..oHBBBBBBBBSo..',
      '..oSSSSSSSSSSo..',
      '..oooooooooooo..',
    ],
    king: [
      '.......oo.......',
      '.....ooAAoo.....',
      '.......AA.......',
      '...oooooooooo...',
      '..oHBBBBBBBBSo..',
      '..oHBBAAAABBSo..',
      '...oHBBBBBBSo...',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '....oHBBBBSo....',
      '...oHBBBBBBSo...',
      '...oHBBBBBBSo...',
      '...oAAAAAAAAo...',
      '..oHBBBBBBBBSo..',
      '..oSSSSSSSSSSo..',
      '..oooooooooooo..',
    ],
  };

  function bakeSprite(rows, pal) {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    const g = c.getContext('2d');
    for (let y = 0; y < 16; y++) {
      const row = rows[y];
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (ch === '.' || !pal[ch]) continue;
        g.fillStyle = pal[ch];
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  const SPR_WHITE = {}, SPR_BLACK = {}, SPR_BOSS = {}, SPR_FLASH = {};
  for (const [id, rows] of Object.entries(PIECE_SHAPES)) {
    SPR_WHITE[id] = bakeSprite(rows, { o: '#050405', H: '#ffffff', B: '#e8e0d0', S: '#9c9284', A: '#c49a52' });
    SPR_BLACK[id] = bakeSprite(rows, { o: '#050405', H: '#544a52', B: '#2a2429', S: '#151114', A: '#c91f2e' });
    SPR_BOSS[id] = bakeSprite(rows, { o: '#050405', H: '#8c2230', B: '#3b1219', S: '#1a070a', A: '#ffd166' });
    SPR_FLASH[id] = bakeSprite(rows, { o: '#ffffff', H: '#ffffff', B: '#ffffff', S: '#ffffff', A: '#ffd166' });
  }

  // ==================== AUDIO ENGINE (MP3 + WEBAUDIO SFX) ====================
  const MUSIC_TRACKS = ['audio/track1.mp3', 'audio/track2.mp3', 'audio/track3.mp3', 'audio/tempo.mp3'];
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.bgm = null;
      this.trackIdx = 0;
    }
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.syncMusic();
    }
    syncMusic() {
      if (!settings.music) {
        if (this.bgm) this.bgm.pause();
        return;
      }
      if (!this.bgm) {
        this.bgm = new Audio(MUSIC_TRACKS[this.trackIdx]);
        this.bgm.loop = true;
        this.bgm.volume = 0.28;
      }
      if (this.bgm.paused) this.bgm.play().catch(() => {});
    }
    tone(freq, endFreq, dur, type = 'square', vol = 0.12) {
      if (!settings.sfx || !this.ctx) return;
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(now); o.stop(now + dur);
    }
    noise(dur, vol = 0.14, hp = 400) {
      if (!settings.sfx || !this.ctx) return;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass'; filt.frequency.value = hp;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      src.connect(filt); filt.connect(g); g.connect(this.ctx.destination);
      src.start();
    }
    shoot(heavy = false) {
      this.noise(heavy ? 0.14 : 0.07, heavy ? 0.2 : 0.11, heavy ? 160 : 750);
      this.tone(heavy ? 140 : 320, 48, heavy ? 0.14 : 0.06, 'sawtooth', heavy ? 0.16 : 0.08);
    }
    kill(combo = 1) {
      this.noise(0.12, 0.16, 260);
      this.tone(180 + Math.min(combo, 12) * 28, 70, 0.11, 'square', 0.12);
    }
    explode() {
      this.noise(0.32, 0.26, 90);
      this.tone(95, 26, 0.3, 'sawtooth', 0.22);
    }
    dash() { this.noise(0.11, 0.09, 1200); this.tone(240, 520, 0.1, 'triangle', 0.08); }
    hurt() { this.noise(0.18, 0.22, 180); this.tone(160, 45, 0.18, 'sawtooth', 0.18); }
    reload() { this.tone(420, 660, 0.06, 'square', 0.08); }
    chest() { this.tone(330, 660, 0.14, 'triangle', 0.12); setTimeout(() => this.tone(520, 880, 0.18, 'triangle', 0.12), 90); }
  }
  const sfx = new AudioEngine();

  // ==================== 10 GRITTY TACTICAL ROOMS ====================
  // '#' solid wall, 'B' destructible crate, 'C' destructible pillar, 'X' explosive barrel, 'P' player spawn, '.' floor
  const THEMES = [
    { name: 'БОЙНЯ', f1: '#171416', f2: '#131012', grout: '#0c0a0b', wall: '#282226', wallTop: '#5e524b', accent: '#8c1a24' },
    { name: 'ОТЕЛЬ', f1: '#1d1519', f2: '#171014', grout: '#0d080a', wall: '#302328', wallTop: '#8f7245', accent: '#c49a52' },
    { name: 'КЛУБ',  f1: '#14131c', f2: '#100f17', grout: '#09080d', wall: '#241f30', wallTop: '#5c4b6e', accent: '#a8223e' },
  ];

  const ROOM_LAYOUTS = [
    {
      name: 'ПРИХОЖАЯ',
      map: [
        '############################',
        '#........#........#........#',
        '#..BB....#...X....#....BB..#',
        '#........#........#........#',
        '#........#..CCCC..#........#',
        '#.................#........#',
        '#..X..............#...X....#',
        '####..####........####..####',
        '#............P.............#',
        '####..####........####..####',
        '#....BB...........#........#',
        '#.................#..BB....#',
        '#........#..CCCC..#........#',
        '#..X.....#........#.....X..#',
        '#........#...BB...#........#',
        '#........#........#........#',
        '############################',
      ],
    },
    {
      name: 'КАМЕРЫ',
      map: [
        '############################',
        '#......#..........#........#',
        '#.BB...#..X....X..#...BB...#',
        '#......#..........#........#',
        '#......#..........#........#',
        '###..#####......#####..#####',
        '#..........................#',
        '#....C......P.......C......#',
        '#..........................#',
        '#....C..............C......#',
        '#####..#####..#####..#######',
        '#........#......#..........#',
        '#..X.....#..BB..#.....X....#',
        '#........#......#..........#',
        '#...BB...#......#...BB.....#',
        '#..........................#',
        '############################',
      ],
    },
    {
      name: 'ЗАЛ КОЛОНН',
      map: [
        '############################',
        '#..........................#',
        '#..CC...X....BB....X...CC..#',
        '#..CC..................CC..#',
        '#..........................#',
        '#......BB..........BB......#',
        '#............##............#',
        '#...X.......#..#.......X...#',
        '#..P........#..#...........#',
        '#...........#..#...........#',
        '#...X.......####.......X...#',
        '#......BB..........BB......#',
        '#..........................#',
        '#..CC..................CC..#',
        '#..CC...X....BB....X...CC..#',
        '#..........................#',
        '############################',
      ],
    },
    {
      name: 'СКЛАД',
      map: [
        '############################',
        '#..BBBB......X......BBBB...#',
        '#..........................#',
        '#..BBBB..##......##..BBBB..#',
        '#........#........#........#',
        '#...X....#...CC...#....X...#',
        '#........#........#........#',
        '#..........................#',
        '#..P.........X.............#',
        '#..........................#',
        '#........#........#........#',
        '#...X....#...CC...#....X...#',
        '#........#........#........#',
        '#..BBBB..##......##..BBBB..#',
        '#..........................#',
        '#..BBBB......X......BBBB...#',
        '############################',
      ],
    },
    {
      name: 'АРЕНА',
      map: [
        '############################',
        '#..........................#',
        '#.....####........####.....#',
        '#.....#..X........X..#.....#',
        '#.....#..............#.....#',
        '#............BB............#',
        '#...CC................CC...#',
        '#..........................#',
        '#............P.............#',
        '#..........................#',
        '#...CC................CC...#',
        '#............BB............#',
        '#.....#..............#.....#',
        '#.....#..X........X..#.....#',
        '#.....####........####.....#',
        '#..........................#',
        '############################',
      ],
    },
    {
      name: 'КОРИДОРЫ',
      map: [
        '############################',
        '#............#.............#',
        '#..BB....X...#...X....BB...#',
        '#............#.............#',
        '#####..#######..############',
        '#..........................#',
        '#.....C......X......C......#',
        '#..........................#',
        '#..P.......................#',
        '#..........................#',
        '#.....C......X......C......#',
        '#..........................#',
        '############..#######..#####',
        '#.............#............#',
        '#..BB....X....#...X...BB...#',
        '#.............#............#',
        '############################',
      ],
    },
    {
      name: 'КРЕСТ',
      map: [
        '############################',
        '#..........#....#..........#',
        '#...X......#....#......X...#',
        '#.......BB.#....#.BB.......#',
        '#..........#....#..........#',
        '#####..#####....#####..#####',
        '#..........................#',
        '#......C............C......#',
        '#............P.............#',
        '#......C............C......#',
        '#..........................#',
        '#####..#####....#####..#####',
        '#..........#....#..........#',
        '#.......BB.#....#.BB.......#',
        '#...X......#....#......X...#',
        '#..........#....#..........#',
        '############################',
      ],
    },
    {
      name: 'ЦИТАДЕЛЬ',
      map: [
        '############################',
        '#..........................#',
        '#..........................#',
        '#.....#######..#######.....#',
        '#.....#..............#.....#',
        '#..X..#..BB......BB..#..X..#',
        '#.....#..............#.....#',
        '#.....#.....CCCC.....#.....#',
        '#..P........CCCC...........#',
        '#.....#.....CCCC.....#.....#',
        '#.....#..............#.....#',
        '#..X..#..BB......BB..#..X..#',
        '#.....#..............#.....#',
        '#.....#######..#######.....#',
        '#..........................#',
        '#..........................#',
        '############################',
      ],
    },
    {
      name: 'ЛАБИРИНТ',
      map: [
        '############################',
        '#....#.........#...........#',
        '#..X.#...BB....#....X..BB..#',
        '#....#.........#...........#',
        '#....####..#####..####.....#',
        '#....................#.....#',
        '#..BB.......C........#..X..#',
        '#....................#.....#',
        '#..P.................#.....#',
        '#.....#....................#',
        '#..X..#........C.......BB..#',
        '#.....#....................#',
        '#.....####..#####..####....#',
        '#...........#.........#....#',
        '#..BB..X....#....BB...#.X..#',
        '#...........#.........#....#',
        '############################',
      ],
    },
    {
      name: 'VIP-ЗАЛ',
      map: [
        '############################',
        '#...BB.....X....X.....BB...#',
        '#..........................#',
        '#..CC...##........##...CC..#',
        '#.......#....BB....#.......#',
        '#...X...#..........#...X...#',
        '#.......#...CCCC...#.......#',
        '#..........................#',
        '#............P.............#',
        '#..........................#',
        '#.......#...CCCC...#.......#',
        '#...X...#..........#...X...#',
        '#.......#....BB....#.......#',
        '#..CC...##........##...CC..#',
        '#..........................#',
        '#...BB.....X....X.....BB...#',
        '############################',
      ],
    },
  ];

  // ==================== WORLD & ENTITY STATE ====================
  let state = 'menu'; // menu | playing | paused | chest | defeat
  let mode = 'roguelike'; // roguelike | survival | local2p | coop
  let selectedFighter = 'pawn';
  let time = 0;
  let roomNum = 1;
  let score = 0;
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  let survBest = Number(localStorage.getItem(SURV_KEY) || 0) || 0;
  let kills = 0;
  let combo = 0;
  let comboTimer = 0;
  let hitstop = 0;
  let shake = 0;
  let flashRed = 0;
  let flashKill = 0;
  let bannerTimer = 0;
  let roomClearDelay = 0;
  let chestOpenPending = false;
  let chestObj = null;
  let survivalSquadSize = 1;

  let currentTheme = THEMES[0];
  let grid = [];
  let tileHp = [];
  let barrels = [];
  let player = null;
  let allies = [];
  let enemies = [];
  let pendingSpawns = [];
  let bullets = [];
  let particles = [];
  let shells = [];
  let goreChunks = [];
  let shockwaves = [];
  let ghosts = [];
  let popups = [];
  let camX = MAP_W / 2, camY = MAP_H / 2;

  let runStats = {};
  let ownedRelics = [];
  function resetRunStats() {
    runStats = {
      hpBonus: 0, dmgMul: 1, reloadMul: 1, fireMul: 1, magMul: 1,
      speedMul: 1, dashCdMul: 1, extraBounces: 0, vamp: false, vampKills: 0,
      dashWave: false, critChance: 0.08, extraPellets: 0, explosive: false,
    };
    ownedRelics = [];
    renderRelicBar();
  }

  function getMaxAmmo(fid) {
    return Math.max(3, Math.round(FIGHTER_MAP[fid].mag * runStats.magMul));
  }

  // ==================== MAP & TILE RENDERING ====================
  function isSolidTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    const ch = grid[ty][tx];
    return ch === '#' || ch === 'B' || ch === 'C';
  }

  function drawTile(tx, ty) {
    const x = tx * TILE, y = ty * TILE;
    const ch = grid[ty][tx];
    // Gritty floor base (chessboard subtle checker + grout)
    mctx.fillStyle = currentTheme.grout;
    mctx.fillRect(x, y, TILE, TILE);
    mctx.fillStyle = (tx + ty) % 2 ? currentTheme.f1 : currentTheme.f2;
    mctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
    // Subtle worn grit specs
    if (((tx * 17 + ty * 31) % 7) === 0) {
      mctx.fillStyle = 'rgba(0,0,0,0.22)';
      mctx.fillRect(x + 4 + (tx % 10), y + 5 + (ty % 9), 3, 2);
    }
    if (ch === '#') {
      mctx.fillStyle = '#070507';
      mctx.fillRect(x, y, TILE, TILE);
      mctx.fillStyle = currentTheme.wall;
      mctx.fillRect(x + 1, y + 2, TILE - 2, TILE - 4);
      mctx.fillStyle = currentTheme.wallTop;
      mctx.fillRect(x + 1, y + 1, TILE - 2, 3);
      mctx.fillStyle = 'rgba(0,0,0,0.35)';
      mctx.fillRect(x + 2, y + 16, TILE - 4, 5);
    } else if (ch === 'B') {
      // Wooden destructible crate
      mctx.fillStyle = '#090607';
      mctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      mctx.fillStyle = '#5c3c24';
      mctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      mctx.fillStyle = '#7d5434';
      mctx.fillRect(x + 3, y + 3, TILE - 6, 3);
      mctx.fillStyle = '#382214';
      mctx.fillRect(x + 2, y + 11, TILE - 4, 2);
      mctx.fillRect(x + 11, y + 2, 2, TILE - 4);
    } else if (ch === 'C') {
      // Concrete destructible pillar
      mctx.fillStyle = '#090708';
      mctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      mctx.fillStyle = '#474247';
      mctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      mctx.fillStyle = '#696269';
      mctx.fillRect(x + 4, y + 4, TILE - 8, 3);
      mctx.fillStyle = currentTheme.accent;
      mctx.fillRect(x + 6, y + 10, TILE - 12, 2);
    }
  }

  function buildRoom(num) {
    currentTheme = THEMES[(Math.floor((num - 1) / 3)) % THEMES.length];
    const layout = ROOM_LAYOUTS[(num - 1) % ROOM_LAYOUTS.length];
    grid = layout.map.map(row => row.split(''));
    tileHp = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    barrels = [];
    let px = MAP_W / 2, py = MAP_H / 2;
    const floors = [];

    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const ch = grid[ty][tx];
        if (ch === 'P') {
          px = tx * TILE + TILE / 2;
          py = ty * TILE + TILE / 2;
          grid[ty][tx] = '.';
        } else if (ch === 'X') {
          barrels.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, r: 8, hp: 20, flash: 0 });
          grid[ty][tx] = '.';
        } else if (ch === 'B') {
          tileHp[ty][tx] = 35;
        } else if (ch === 'C') {
          tileHp[ty][tx] = 60;
        } else if (ch === '.') {
          floors.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
        }
        drawTile(tx, ty);
      }
    }
    dctx.clearRect(0, 0, MAP_W, MAP_H);
    return { px, py, floors, name: layout.name };
  }

  function damageCover(tx, ty, dmg) {
    if (tx <= 0 || ty <= 0 || tx >= COLS - 1 || ty >= ROWS - 1) return;
    const ch = grid[ty][tx];
    if (ch !== 'B' && ch !== 'C') return;
    if (tileHp[ty][tx] > dmg) {
      tileHp[ty][tx] -= dmg;
      spawnParticles(tx * TILE + 12, ty * TILE + 12, ch === 'B' ? '#7d5434' : '#696269', 4, 65);
    } else {
      grid[ty][tx] = '.';
      tileHp[ty][tx] = 0;
      drawTile(tx, ty);
      const cx = tx * TILE + 12, cy = ty * TILE + 12;
      spawnParticles(cx, cy, ch === 'B' ? '#7d5434' : '#7a727a', 14, 110);
      for (let i = 0; i < 8; i++) {
        dctx.fillStyle = ch === 'B' ? '#3d2514' : '#302b30';
        dctx.fillRect(Math.round(cx + rand(-9, 9)), Math.round(cy + rand(-9, 9)), randInt(2, 4), randInt(2, 3));
      }
      sfx.kill(2);
      shake = Math.max(shake, 4);
    }
  }

  function explodeBarrel(b) {
    const idx = barrels.indexOf(b);
    if (idx < 0) return;
    barrels.splice(idx, 1);
    meta.barrels++;
    if (meta.barrels >= 10) unlockAch('pyro');
    saveMeta();
    const radius = 74;
    sfx.explode();
    shake = Math.max(shake, 12);
    hitstop = 0.04;
    shockwaves.push({ x: b.x, y: b.y, r: 6, maxR: radius, color: '#ff6b4a', life: 0.32, maxLife: 0.32 });
    spawnParticles(b.x, b.y, '#ffd166', 18, 170);
    spawnParticles(b.x, b.y, '#ff4d2e', 16, 140);
    spawnParticles(b.x, b.y, '#241e20', 10, 95);
    // Scorch crater on decal layer
    dctx.fillStyle = 'rgba(8, 5, 6, 0.78)';
    dctx.beginPath();
    dctx.arc(Math.round(b.x), Math.round(b.y), 18, 0, Math.PI * 2);
    dctx.fill();
    // Damage nearby walls, barrels & enemies
    const t0x = Math.floor(b.x / TILE), t0y = Math.floor(b.y / TILE);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) damageCover(t0x + dx, t0y + dy, 99);
    for (let i = barrels.length - 1; i >= 0; i--) {
      if (dist(b.x, b.y, barrels[i].x, barrels[i].y) < radius) explodeBarrel(barrels[i]);
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (dist(b.x, b.y, e.x, e.y) < radius) {
        damageEnemy(e, 75, Math.atan2(e.y - b.y, e.x - b.x), true);
      }
    }
    if (player && dist(b.x, b.y, player.x, player.y) < radius * 0.65) {
      damagePlayer(1);
    }
  }

  // ==================== BLOOD, GORE CHUNKS & FX ====================
  function stampBlood(x, y, ang, count = 18, queen = false) {
    if (!settings.gore) return;
    const n = settings.lite ? Math.ceil(count * 0.4) : count;
    const cols = queen
      ? ['#c91f52', '#ff2e7a', '#700c2b', '#47061a']
      : ['#b81828', '#8c0f1e', '#d92334', '#4d060f'];
    for (let i = 0; i < n; i++) {
      const a = ang + rand(-1.0, 1.0);
      const d = i < n * 0.4 ? rand(2, 14) : rand(10, 38);
      const sx = Math.round(x + Math.cos(a) * d);
      const sy = Math.round(y + Math.sin(a) * d);
      const tx = Math.floor(sx / TILE), ty = Math.floor(sy / TILE);
      const sz = Math.random() < 0.3 ? 3 : 2;
      const col = cols[i % cols.length];
      if (isSolidTile(tx, ty)) {
        mctx.fillStyle = col;
        mctx.fillRect(clamp(sx, tx * TILE + 1, tx * TILE + TILE - 3), clamp(sy, ty * TILE + 1, ty * TILE + TILE - 3), sz, sz);
      } else {
        dctx.fillStyle = col;
        dctx.fillRect(sx, sy, sz, sz);
      }
    }
    // Crimson puddle under kill
    dctx.fillStyle = '#4f0710';
    dctx.fillRect(Math.round(x - 6), Math.round(y - 4), 12, 8);
    dctx.fillStyle = '#8c101f';
    dctx.fillRect(Math.round(x - 4), Math.round(y - 3), 8, 5);
  }

  function spawnGore(x, y, ang, type, isBoss = false) {
    if (!settings.gore) return;
    const isQueen = type === 'queen';
    const base = isBoss ? 20 : isQueen ? 13 : type === 'king' ? 11 : 8;
    const count = settings.lite ? Math.max(3, Math.ceil(base * 0.45)) : base;
    const maxPool = settings.lite ? 32 : 110;
    const pals = isQueen
      ? [
          { m: '#c91f52', h: '#ff699e', d: '#4f0820' },
          { m: '#8c1038', h: '#d93268', d: '#360414' },
          { m: '#e8dfd0', h: '#ffffff', d: '#7d7263' },
        ]
      : [
          { m: '#b81728', h: '#ff4d5e', d: '#45060d' },
          { m: '#870d1b', h: '#c92032', d: '#300409' },
          { m: '#5e0812', h: '#9e1525', d: '#210206' },
          { m: '#e0d6c6', h: '#ffffff', d: '#73685a' },
          { m: '#292328', h: '#544a52', d: '#0d0a0c' },
        ];
    for (let i = 0; i < count; i++) {
      if (goreChunks.length >= maxPool) goreChunks.shift();
      const spread = i < count * 0.65 ? rand(-1.05, 1.05) : rand(-Math.PI, Math.PI);
      const a = ang + spread;
      const spd = isBoss ? rand(55, 175) : rand(40, 135);
      const p = pals[i % pals.length];
      goreChunks.push({
        x: x + rand(-3, 3), y: y + rand(-3, 3), z: rand(4, 11),
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: rand(60, isBoss ? 145 : 115),
        rot: rand(0, 6.28), vrot: rand(-18, 18),
        w: isBoss ? randInt(4, 6) : randInt(3, 5),
        h: isBoss ? randInt(3, 5) : randInt(2, 4),
        m: p.m, hCol: p.h, d: p.d, bounces: 0, life: 1.9,
      });
    }
  }

  function spawnShell(x, y, ang, color) {
    if (shells.length > (settings.lite ? 18 : 55)) shells.shift();
    const side = ang + (Math.PI / 2) * (Math.random() < 0.5 ? 1 : -1) + rand(-0.3, 0.3);
    const spd = rand(38, 72);
    shells.push({
      x, y, z: 6, vx: Math.cos(side) * spd, vy: Math.sin(side) * spd, vz: rand(52, 84),
      rot: rand(0, 6.28), vrot: rand(-16, 16), color, life: 0.7,
    });
  }

  function spawnParticles(x, y, color, count = 8, speed = 85) {
    const cap = settings.lite ? 40 : 160;
    const n = settings.lite ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < n && particles.length < cap; i++) {
      const a = rand(0, 6.28), s = speed * rand(0.35, 1.2);
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color, sz: Math.random() < 0.4 ? 3 : 2, life: rand(0.16, 0.4),
      });
    }
  }

  function addPopup(x, y, text, color = '#ffd166') {
    if (popups.length >= 10) popups.shift();
    popups.push({ x, y, text, color, life: 0.65 });
  }

  function showBanner(title, sub = '') {
    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    banner.classList.remove('hidden');
    bannerTimer = 1.65;
  }

  // ==================== COLLISION & LOS ====================
  function moveWithWalls(ent, dx, dy, ignoreInner = false) {
    const r = ent.r || 6;
    const blocked = (nx, ny) => {
      const pts = [[nx - r, ny - r], [nx + r, ny - r], [nx - r, ny + r], [nx + r, ny + r]];
      for (const [px, py] of pts) {
        const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
        if (tx <= 0 || ty <= 0 || tx >= COLS - 1 || ty >= ROWS - 1) return true;
        if (!ignoreInner && isSolidTile(tx, ty)) return true;
      }
      return false;
    };
    if (!blocked(ent.x + dx, ent.y)) ent.x += dx;
    if (!blocked(ent.x, ent.y + dy)) ent.y += dy;
    ent.x = clamp(ent.x, TILE + r, MAP_W - TILE - r);
    ent.y = clamp(ent.y, TILE + r, MAP_H - TILE - r);
  }

  function hasLOS(x1, y1, x2, y2) {
    const d = dist(x1, y1, x2, y2);
    const steps = Math.max(1, Math.ceil(d / 10));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (isSolidTile(Math.floor((x1 + (x2 - x1) * t) / TILE), Math.floor((y1 + (y2 - y1) * t) / TILE))) return false;
    }
    return true;
  }

  // ==================== COMBAT & ENTITIES ====================
  function makePlayer(x, y, fid = selectedFighter) {
    const f = FIGHTER_MAP[fid] || FIGHTERS[0];
    const maxHp = f.hp + runStats.hpBonus;
    const maxAmmo = getMaxAmmo(fid);
    return {
      x, y, r: 6.5, angle: 0, fighterId: fid,
      hp: maxHp, maxHp, invuln: 1.8, flash: 0,
      ammo: maxAmmo, maxAmmo, reload: 0, reloadDur: f.reload * runStats.reloadMul,
      fireCd: 0, recoil: 0, muzzle: 0, walk: 0, moving: false,
      dash: null, dashCd: 0, dashMaxCd: f.dashCd * runStats.dashCdMul,
      slowMo: 0, slowCd: 0, slowMaxCd: 6.5,
    };
  }

  function switchFighter(fid) {
    if (!FIGHTER_MAP[fid]) return;
    selectedFighter = fid;
    $('menuFighterName').textContent = FIGHTER_MAP[fid].name;
    if (player && state === 'playing') {
      const ratio = player.hp / player.maxHp;
      const f = FIGHTER_MAP[fid];
      player.fighterId = fid;
      player.maxHp = f.hp + runStats.hpBonus;
      player.hp = Math.max(1, Math.round(player.maxHp * ratio));
      player.maxAmmo = getMaxAmmo(fid);
      player.ammo = player.maxAmmo;
      player.reload = 0;
      player.reloadDur = f.reload * runStats.reloadMul;
      player.dashMaxCd = f.dashCd * runStats.dashCdMul;
      addPopup(player.x, player.y - 14, f.name, '#ffd166');
    }
    renderPieceBar();
    renderFighterGrid();
  }

  function spawnEnemy(type, x, y, isBoss = false) {
    const scale = 1 + (roomNum - 1) * 0.14;
    const baseHp = { pawn: 26, knight: 46, bishop: 38, rook: 62, queen: 90, king: 110 }[type] || 36;
    const hp = Math.round(baseHp * scale * (isBoss ? 4.2 : 1));
    const spd = { pawn: 58, knight: 72, bishop: 52, rook: 44, queen: 68, king: 60 }[type] || 56;
    const bossNames = ['КАРЛСЕН', 'КАСПАРОВ', 'ФИШЕР', 'ТАЛЬ', 'НАКАМУРА'];
    enemies.push({
      type, x, y, r: isBoss ? 10 : 6.5, hp, maxHp: hp,
      speed: spd * (1 + Math.min(0.45, (roomNum - 1) * 0.03)),
      fireCd: rand(0.85, 1.55), telegraph: 0, aimAng: 0,
      jump: null, flash: 0, stun: 0, isBoss, enraged: false,
      bossName: isBoss ? bossNames[(Math.floor(roomNum / 5) - 1) % bossNames.length] : '',
      score: isBoss ? 1500 : type === 'queen' ? 400 : 120,
    });
  }

  function fireWeapon(actor, fid, isAlly = false) {
    const f = FIGHTER_MAP[fid] || FIGHTERS[0];
    const pellets = f.pellets + (isAlly ? 0 : runStats.extraPellets);
    const dmgBase = f.dmg * (isAlly ? 0.75 : runStats.dmgMul);
    const bounces = f.bounces + (isAlly ? 0 : runStats.extraBounces);
    const splash = (f.splash || 0) + (!isAlly && runStats.explosive ? 28 : 0);
    for (let i = 0; i < pellets; i++) {
      const a = actor.angle + rand(-f.spread, f.spread);
      bullets.push({
        team: 'player',
        x: actor.x + Math.cos(a) * 8,
        y: actor.y + Math.sin(a) * 8,
        vx: Math.cos(a) * f.bulletSpd,
        vy: Math.sin(a) * f.bulletSpd,
        r: splash > 0 ? 3.2 : 2.3,
        dmg: dmgBase,
        bounces,
        splash,
        color: f.color,
        life: 1.4,
      });
    }
    actor.recoil = 1;
    actor.muzzle = 0.06;
    if (!isAlly) {
      shake = Math.max(shake, f.pellets > 1 || f.splash > 0 ? 4.5 : 2);
      sfx.shoot(f.pellets > 1 || f.splash > 0);
      spawnShell(actor.x, actor.y, actor.angle, f.shell);
    }
  }

  function triggerDash() {
    if (!player || player.dash || player.dashCd > 0) return;
    const f = FIGHTER_MAP[player.fighterId];
    let dx = 0, dy = 0;
    if (keys.has('KeyW') || (mode !== 'local2p' && keys.has('ArrowUp'))) dy -= 1;
    if (keys.has('KeyS') || (mode !== 'local2p' && keys.has('ArrowDown'))) dy += 1;
    if (keys.has('KeyA') || (mode !== 'local2p' && keys.has('ArrowLeft'))) dx -= 1;
    if (keys.has('KeyD') || (mode !== 'local2p' && keys.has('ArrowRight'))) dx += 1;
    if (Math.hypot(joy.x, joy.y) > 0.15) { dx = joy.x; dy = joy.y; }
    const ang = (dx || dy) ? Math.atan2(dy, dx) : player.angle;
    player.dash = {
      vx: Math.cos(ang) * f.dashSpd, vy: Math.sin(ang) * f.dashSpd,
      t: f.dashDur, dur: f.dashDur, leap: !!f.leap, ram: !!f.ram, hits: new Set(),
    };
    player.dashCd = f.dashCd * runStats.dashCdMul;
    player.invuln = Math.max(player.invuln, f.dashDur + 0.08);
    sfx.dash();
    if (runStats.dashWave) {
      shockwaves.push({ x: player.x, y: player.y, r: 6, maxR: 54, color: '#ffd166', life: 0.25, maxLife: 0.25 });
      for (let i = enemies.length - 1; i >= 0; i--) {
        if (dist(player.x, player.y, enemies[i].x, enemies[i].y) < 54) {
          damageEnemy(enemies[i], 28 * runStats.dmgMul, Math.atan2(enemies[i].y - player.y, enemies[i].x - player.x));
        }
      }
    }
  }

  function triggerSlowMo() {
    if (!player || player.slowCd > 0) return;
    player.slowMo = 3.2;
    player.slowCd = player.slowMaxCd;
    sfx.dash();
    addPopup(player.x, player.y - 16, 'СЛОУ-МО', '#f0e9dc');
  }

  function startReload() {
    if (!player || player.reload > 0 || player.ammo >= player.maxAmmo) return;
    const f = FIGHTER_MAP[player.fighterId];
    player.reloadDur = f.reload * runStats.reloadMul;
    player.reload = player.reloadDur;
    sfx.reload();
  }

  function damageEnemy(e, dmg, hitAng, isBlast = false) {
    if (e.hp <= 0) return;
    const f = FIGHTER_MAP[player?.fighterId || 'pawn'];
    const crit = !isBlast && Math.random() < (runStats.critChance + (f.critBonus || 0));
    const finalDmg = Math.round(dmg * (crit ? 2 : 1));
    e.hp -= finalDmg;
    e.flash = 0.09;
    // Knockback
    moveWithWalls(e, Math.cos(hitAng) * 5, Math.sin(hitAng) * 5);
    stampBlood(e.x, e.y, hitAng, settings.lite ? 3 : 7, e.type === 'queen');
    spawnParticles(e.x, e.y, e.type === 'queen' ? '#ff2e7a' : '#c91f2e', 5, 90);
    if (crit) addPopup(e.x, e.y - 14, `КРИТ ${finalDmg}`, '#ffd166');

    if (e.isBoss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enraged = true;
      e.speed *= 1.25;
      shockwaves.push({ x: e.x, y: e.y, r: 8, maxR: 78, color: '#c91f2e', life: 0.35, maxLife: 0.35 });
      showBanner(`${e.bossName} В ЯРОСТИ!`, 'ФАЗА 2');
      sfx.explode();
    }

    if (e.hp <= 0) {
      const idx = enemies.indexOf(e);
      if (idx >= 0) enemies.splice(idx, 1);
      kills++;
      meta.totalKills++;
      unlockAch('first_blood');
      if (meta.totalKills >= 50) unlockAch('butcher');
      if (e.isBoss) { meta.bosses++; unlockAch('boss_slayer'); }
      combo++;
      if (combo > meta.maxCombo) meta.maxCombo = combo;
      if (combo >= 10) unlockAch('combo10');
      saveMeta();
      comboTimer = 3.0;
      const mult = Math.min(20, combo);
      const pts = e.score * mult;
      score += pts;
      if (mode === 'roguelike' && score > bestScore) {
        bestScore = score;
        try { localStorage.setItem(BEST_KEY, String(bestScore)); } catch {}
      }
      hitstop = e.isBoss ? 0.065 : 0.03;
      shake = Math.max(shake, e.isBoss ? 12 : 5.5);
      flashKill = 0.14;
      sfx.kill(mult);
      stampBlood(e.x, e.y, hitAng, e.isBoss ? 52 : 26, e.type === 'queen');
      spawnGore(e.x, e.y, hitAng, e.type, e.isBoss);
      spawnParticles(e.x, e.y, '#c91f2e', 16, 140);
      addPopup(e.x, e.y - 10, mult > 1 ? `+${pts} x${mult}` : `+${pts}`, mult >= 5 ? '#ff5c6c' : '#ffd166');
      if (runStats.vamp && player) {
        runStats.vampKills++;
        if (runStats.vampKills >= 6) {
          runStats.vampKills = 0;
          if (player.hp < player.maxHp) {
            player.hp++;
            addPopup(player.x, player.y - 16, '+1 HP', '#5eead4');
          }
        }
      }
    }
  }

  function damagePlayer(amount = 1) {
    if (!player || player.invuln > 0 || state !== 'playing') return;
    player.hp = Math.max(0, player.hp - amount);
    roomDamaged = true;
    player.invuln = 0.9;
    player.flash = 0.2;
    flashRed = 0.38;
    shake = Math.max(shake, 9);
    combo = 0;
    sfx.hurt();
    stampBlood(player.x, player.y, rand(0, 6.28), 12, false);
    if (player.hp <= 0) triggerDefeat();
  }

  // ==================== ROOM / WAVE LIFECYCLE ====================
  function startRun(runMode = 'roguelike', squad = 1) {
    sfx.unlock();
    mode = runMode;
    dailyMutator = runMode === 'daily' ? getDailyMutator() : null;
    survivalSquadSize = squad;
    roomNum = 1;
    score = 0;
    kills = 0;
    combo = 0;
    comboTimer = 0;
    resetRunStats();
    if (dailyMutator) {
      if (dailyMutator.id === 'glass') { runStats.dmgMul *= 1.6; runStats.hpBonus -= 2; }
      if (dailyMutator.id === 'turbo') { runStats.speedMul *= 1.25; }
      if (dailyMutator.id === 'crit') { runStats.critChance += 0.35; }
    }
    closeAllModals();
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    document.body.classList.toggle('aim-cursor', !isTouch);
    touchLayer.classList.toggle('hidden', !isTouch);
    loadRoom(1, true);
    state = 'playing';
    renderPieceBar();
    updateHUD();
  }

  function loadRoom(num, fresh = false) {
    roomNum = num;
    roomDamaged = false;
    roomClearDelay = 0;
    chestOpenPending = false;
    chestObj = null;
    chestPrompt.classList.add('hidden');
    chestOverlay.classList.add('hidden');
    bullets = []; particles = []; shells = []; goreChunks = []; shockwaves = []; ghosts = []; popups = [];
    enemies = []; pendingSpawns = [];

    const { px, py, floors, name } = buildRoom(num);
    if (fresh || !player) {
      player = makePlayer(px, py, selectedFighter);
    } else {
      player.x = px; player.y = py;
      player.invuln = 1.8;
      player.ammo = player.maxAmmo;
      player.reload = 0;
      player.dash = null;
      if (player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 1);
    }
    camX = player.x; camY = player.y;

    // Spawn allies for Survival (Duo/Trio/Team) or Local 2P
    allies = [];
    const allyCount = mode === 'local2p' ? 1 : mode === 'survival' ? Math.max(0, survivalSquadSize - 1) : 0;
    const allySpecs = [
      { fid: 'knight', name: mode === 'local2p' ? 'ИГРОК 2' : 'КОНЬ' },
      { fid: 'rook', name: 'ЛАДЬЯ' },
      { fid: 'bishop', name: 'СЛОН' },
    ];
    for (let i = 0; i < allyCount; i++) {
      const sp = allySpecs[i % allySpecs.length];
      const ang = (i + 1) * (Math.PI * 2 / (allyCount + 1));
      const a = {
        x: px + Math.cos(ang) * 20, y: py + Math.sin(ang) * 20, r: 6.5, angle: 0,
        fighterId: sp.fid, name: sp.name, isP2: mode === 'local2p' && i === 0,
        hp: 6, maxHp: 6, invuln: 2.0, flash: 0, fireCd: 0.4, recoil: 0, muzzle: 0,
      };
      moveWithWalls(a, 0, 0);
      allies.push(a);
    }

    // Safe enemy spawn spots (> 165px from player)
    let valid = floors.filter(p => dist(p.x, p.y, px, py) > 165);
    if (valid.length < 6) valid = floors.filter(p => dist(p.x, p.y, px, py) > 105);
    for (let i = valid.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [valid[i], valid[j]] = [valid[j], valid[i]];
    }

    const isBossRoom = num % 5 === 0;
    if (isBossRoom) {
      const bossSpot = valid[0] || { x: MAP_W - 80, y: MAP_H / 2 };
      spawnEnemy('king', bossSpot.x, bossSpot.y, true);
    }
    const total = Math.min(36, (isBossRoom ? 4 : 7) + num * 2 + allyCount * 2);
    const maxActive = settings.lite ? 8 : 13;
    const pool = ['pawn', 'pawn', 'knight', 'bishop'];
    if (num >= 2) pool.push('rook');
    if (num >= 3) pool.push('queen');
    for (let i = 0; i < total; i++) {
      const spot = valid[(i + 1) % Math.max(1, valid.length)] || { x: MAP_W - 60, y: 60 };
      const t = pool[randInt(0, pool.length - 1)];
      if (i < maxActive) spawnEnemy(t, spot.x, spot.y, false);
      else pendingSpawns.push({ type: t, x: spot.x, y: spot.y });
    }

    if (mode === 'survival' && num > survBest) {
      survBest = num;
      try { localStorage.setItem(SURV_KEY, String(survBest)); } catch {}
    }
    if (mode === 'survival' && num >= 5) unlockAch('survivor5');

    const label = mode === 'daily' ? `ДЕНЬ · КОМН. ${num}` : mode === 'survival' ? `ВОЛНА ${num}` : isBossRoom ? `БОСС · КОМН. ${num}` : `${currentTheme.name} · ${name}`;
    showBanner(label, dailyMutator && num === 1 ? `${dailyMutator.name}: ${dailyMutator.desc}` : isBossRoom ? 'УНИЧТОЖЬ ГРОССМЕЙСТЕРА' : `${total + (isBossRoom ? 1 : 0)} ВРАГОВ`);
  }

  // ==================== REWARD CHEST ====================
  function spawnChest() {
    chestOpenPending = true;
    chestObj = { x: MAP_W / 2, y: MAP_H / 2 };
    chestPrompt.classList.remove('hidden');
    sfx.chest();
    showBanner('СУНДУК НАГРАДЫ', 'ОТКРОЙ [E] И ВЫБЕРИ РЕЛИКВИЮ');
  }

  function openChestModal() {
    if (!chestOpenPending) return;
    chestPrompt.classList.add('hidden');
    state = 'chest';
    const gridEl = $('chestGrid');
    gridEl.innerHTML = '';
    const pool = RELICS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    const rarityLabel = { common: 'ОБЫЧНЫЙ', rare: 'РЕДКИЙ', legendary: 'ЛЕГЕНДАРНЫЙ' };
    for (const rel of pool) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `relic-card ${rel.rarity}`;
      btn.innerHTML =
        `<div class="relic-rarity">${rarityLabel[rel.rarity]}</div>` +
        `<div class="relic-name">${rel.name}</div>` +
        `<div class="relic-desc">${rel.desc}</div>`;
      btn.onclick = () => {
        rel.apply(runStats);
        ownedRelics.push(rel.name);
        if (ownedRelics.length >= 4) unlockAch('collector');
        renderRelicBar();
        sfx.chest();
        chestOpenPending = false;
        chestObj = null;
        chestOverlay.classList.add('hidden');
        state = 'playing';
        loadRoom(roomNum + 1, false);
      };
      gridEl.appendChild(btn);
    }
    chestOverlay.classList.remove('hidden');
  }

  // ==================== DEFEAT SCREEN (МАТ) ====================
  let defeatAnim = 0;
  function triggerDefeat() {
    state = 'defeat';
    defeatAnim = 0;
    chestPrompt.classList.add('hidden');
    chestOverlay.classList.add('hidden');
    bossBarWrap.classList.add('hidden');
    $('defScore').textContent = String(score);
    $('defBest').textContent = String(Math.max(bestScore, score));
    $('defRoom').textContent = String(roomNum);
    $('defKills').textContent = String(kills);
    defeatOverlay.classList.remove('hidden');
    touchLayer.classList.add('hidden');
    document.body.classList.remove('aim-cursor');
  }

  // ==================== INPUT ====================
  const keys = new Set();
  const mouse = { x: LOW_W / 2, y: LOW_H / 2, down: false };
  const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
  let touchFire = false;

  window.addEventListener('keydown', e => {
    if (e.code === 'Slash' || e.code === 'Space') {
      if (state === 'playing') e.preventDefault();
    }
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state === 'playing') openPause();
      else if (state === 'paused') closePause();
      else if (state === 'menu') closeAllModals();
      return;
    }
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyR') {
      if (state === 'defeat' || state === 'paused') startRun(mode, survivalSquadSize);
      else if (state === 'playing') startReload();
      return;
    }
    if (state !== 'playing') return;
    if (e.code === 'KeyC') startReload();
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDash();
    if (e.code === 'KeyQ') triggerSlowMo();
    if (e.code === 'KeyE' && chestOpenPending) openChestModal();
    const f = FIGHTERS.find(x => 'Digit' + x.key === e.code);
    if (f) switchFighter(f.id);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));

  screenCanvas.addEventListener('mousemove', e => {
    const r = screenCanvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * LOW_W;
    mouse.y = ((e.clientY - r.top) / r.height) * LOW_H;
  });
  screenCanvas.addEventListener('mousedown', e => {
    sfx.unlock();
    if (e.button === 0) mouse.down = true;
    if (e.button === 2 && state === 'playing') triggerDash();
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  screenCanvas.addEventListener('contextmenu', e => e.preventDefault());

  // Virtual Joystick
  const joyZone = $('joyZone'), joyKnob = $('joyKnob');
  joyZone.addEventListener('pointerdown', e => {
    sfx.unlock();
    joyZone.setPointerCapture(e.pointerId);
    const r = joyZone.getBoundingClientRect();
    joy.id = e.pointerId; joy.ox = r.left + r.width / 2; joy.oy = r.top + r.height / 2;
    updateJoy(e.clientX, e.clientY);
  });
  joyZone.addEventListener('pointermove', e => { if (joy.id === e.pointerId) updateJoy(e.clientX, e.clientY); });
  const endJoy = e => { if (joy.id === e.pointerId) { joy.id = null; joy.x = 0; joy.y = 0; joyKnob.style.transform = 'translate(0,0)'; } };
  joyZone.addEventListener('pointerup', endJoy);
  joyZone.addEventListener('pointercancel', endJoy);
  function updateJoy(cx, cy) {
    const dx = cx - joy.ox, dy = cy - joy.oy, max = 38;
    const d = Math.hypot(dx, dy);
    const nx = d > max ? (dx / d) * max : dx;
    const ny = d > max ? (dy / d) * max : dy;
    joy.x = nx / max; joy.y = ny / max;
    joyKnob.style.transform = `translate(${nx}px, ${ny}px)`;
  }

  $('tFireBtn').addEventListener('pointerdown', e => { e.preventDefault(); sfx.unlock(); touchFire = true; });
  const stopFire = () => { touchFire = false; };
  $('tFireBtn').addEventListener('pointerup', stopFire);
  $('tFireBtn').addEventListener('pointercancel', stopFire);
  $('tDashBtn').addEventListener('pointerdown', e => { e.preventDefault(); triggerDash(); });
  $('tSlowBtn').addEventListener('pointerdown', e => { e.preventDefault(); triggerSlowMo(); });
  $('tReloadBtn').addEventListener('pointerdown', e => { e.preventDefault(); startReload(); });

  // ==================== UPDATE LOOP ====================
  function getAutoAim(from) {
    let best = null, bestD = Infinity;
    for (const e of enemies) {
      const d = dist(from.x, from.y, e.x, e.y);
      if (d < bestD && hasLOS(from.x, from.y, e.x, e.y)) { bestD = d; best = e; }
    }
    if (!best && enemies.length) {
      for (const e of enemies) {
        const d = dist(from.x, from.y, e.x, e.y);
        if (d < bestD) { bestD = d; best = e; }
      }
    }
    return best ? Math.atan2(best.y - from.y, best.x - from.x) : from.angle;
  }

  function update(dt) {
    time += dt;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) banner.classList.add('hidden');
    }
    if (achTimer > 0) {
      achTimer -= dt;
      if (achTimer <= 0) $('achToast').classList.add('hidden');
    }
    if (state === 'defeat') { defeatAnim += dt; return; }
    if (state !== 'playing' || !player) return;

    if (hitstop > 0) { hitstop -= dt; return; }
    const worldDt = player.slowMo > 0 ? dt * 0.36 : dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (flashRed > 0) flashRed = Math.max(0, flashRed - dt);
    if (flashKill > 0) flashKill = Math.max(0, flashKill - dt);
    if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }

    // Player update
    const p = player;
    const f = FIGHTER_MAP[p.fighterId];
    if (p.invuln > 0) p.invuln -= dt;
    if (p.flash > 0) p.flash -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 8);
    if (p.muzzle > 0) p.muzzle -= dt;
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.slowMo > 0) p.slowMo = Math.max(0, p.slowMo - dt);
    if (p.slowCd > 0) p.slowCd = Math.max(0, p.slowCd - dt);
    if (p.reload > 0) {
      p.reload -= dt;
      if (p.reload <= 0) { p.reload = 0; p.ammo = p.maxAmmo; sfx.reload(); }
    }

    if (p.dash) {
      p.dash.t -= dt;
      if (Math.random() < 0.7) ghosts.push({ x: p.x, y: p.y, fid: p.fighterId, life: 0.18 });
      moveWithWalls(p, p.dash.vx * dt, p.dash.vy * dt, p.dash.leap);
      if (p.dash.ram) {
        const tx = Math.floor((p.x + Math.cos(Math.atan2(p.dash.vy, p.dash.vx)) * 12) / TILE);
        const ty = Math.floor((p.y + Math.sin(Math.atan2(p.dash.vy, p.dash.vx)) * 12) / TILE);
        damageCover(tx, ty, 80);
        for (const e of enemies) {
          if (!p.dash.hits.has(e) && dist(p.x, p.y, e.x, e.y) < 18) {
            p.dash.hits.add(e);
            damageEnemy(e, 34 * runStats.dmgMul, Math.atan2(p.dash.vy, p.dash.vx));
          }
        }
      }
      if (p.dash.t <= 0) p.dash = null;
    } else {
      let mx = joy.x, my = joy.y;
      if (keys.has('KeyW') || (mode !== 'local2p' && keys.has('ArrowUp'))) my -= 1;
      if (keys.has('KeyS') || (mode !== 'local2p' && keys.has('ArrowDown'))) my += 1;
      if (keys.has('KeyA') || (mode !== 'local2p' && keys.has('ArrowLeft'))) mx -= 1;
      if (keys.has('KeyD') || (mode !== 'local2p' && keys.has('ArrowRight'))) mx += 1;
      const m = Math.hypot(mx, my);
      p.moving = m > 0.1;
      if (p.moving) {
        const spd = f.speed * runStats.speedMul;
        moveWithWalls(p, (mx / Math.max(1, m)) * spd * dt, (my / Math.max(1, m)) * spd * dt);
        p.walk += dt * 14;
      }
    }

    // Aiming
    if (settings.autoAim || isTouch) {
      p.angle = getAutoAim(p);
    } else {
      const wx = camX - LOW_W / 2 + mouse.x;
      const wy = camY - LOW_H / 2 + mouse.y;
      p.angle = Math.atan2(wy - p.y, wx - p.x);
    }

    // Firing
    const wantFire = mouse.down || touchFire || keys.has('KeyJ') || (keys.has('KeyE') && !chestOpenPending);
    if (wantFire && p.fireCd <= 0 && p.reload <= 0 && !p.dash) {
      if (p.ammo > 0) {
        p.ammo--;
        p.fireCd = f.fireRate * runStats.fireMul;
        fireWeapon(p, p.fighterId, false);
        if (p.ammo === 0) startReload();
      } else {
        startReload();
      }
    }

    // Allies (Survival AI + Local 2P)
    for (const a of allies) {
      if (a.hp <= 0) continue;
      if (a.invuln > 0) a.invuln -= dt;
      if (a.flash > 0) a.flash -= dt;
      if (a.fireCd > 0) a.fireCd -= dt;
      if (a.recoil > 0) a.recoil = Math.max(0, a.recoil - dt * 8);
      if (a.muzzle > 0) a.muzzle -= dt;
      if (a.isP2) {
        let ax = 0, ay = 0;
        if (keys.has('ArrowUp')) ay -= 1;
        if (keys.has('ArrowDown')) ay += 1;
        if (keys.has('ArrowLeft')) ax -= 1;
        if (keys.has('ArrowRight')) ax += 1;
        if (ax || ay) {
          const am = Math.hypot(ax, ay);
          moveWithWalls(a, (ax / am) * 124 * dt, (ay / am) * 124 * dt);
        }
        a.angle = getAutoAim(a);
        if ((keys.has('Slash') || keys.has('Enter') || keys.has('NumpadEnter')) && a.fireCd <= 0 && enemies.length) {
          a.fireCd = 0.24;
          fireWeapon(a, a.fighterId, true);
        }
      } else {
        const dp = dist(a.x, a.y, p.x, p.y);
        let nearest = null, nd = Infinity;
        for (const e of enemies) {
          const d = dist(a.x, a.y, e.x, e.y);
          if (d < nd) { nd = d; nearest = e; }
        }
        let vx = 0, vy = 0;
        if (dp > 135) {
          const ang = Math.atan2(p.y - a.y, p.x - a.x);
          vx = Math.cos(ang) * 98; vy = Math.sin(ang) * 98;
        } else if (nearest) {
          const ang = Math.atan2(nearest.y - a.y, nearest.x - a.x);
          a.angle = ang;
          if (nd > 105) { vx = Math.cos(ang) * 85; vy = Math.sin(ang) * 85; }
          else if (nd < 55) { vx = -Math.cos(ang) * 70; vy = -Math.sin(ang) * 70; }
          else { vx = -Math.sin(ang) * 55; vy = Math.cos(ang) * 55; }
        }
        if (vx || vy) moveWithWalls(a, vx * dt, vy * dt);
        if (nearest && a.fireCd <= 0 && nd < 220 && hasLOS(a.x, a.y, nearest.x, nearest.y)) {
          a.fireCd = 0.44;
          fireWeapon(a, a.fighterId, true);
        }
      }
    }

    // Enemies update
    for (const e of enemies) {
      if (e.flash > 0) e.flash -= dt;
      if (e.stun > 0) { e.stun -= worldDt; continue; }
      const d = dist(e.x, e.y, p.x, p.y);
      const ang = Math.atan2(p.y - e.y, p.x - e.x);

      if (e.jump) {
        e.jump.t += worldDt * 2.2;
        e.x = e.jump.sx + (e.jump.tx - e.jump.sx) * clamp(e.jump.t, 0, 1);
        e.y = e.jump.sy + (e.jump.ty - e.jump.sy) * clamp(e.jump.t, 0, 1);
        if (e.jump.t >= 1) {
          shockwaves.push({ x: e.x, y: e.y, r: 4, maxR: 28, color: '#c91f2e', life: 0.22, maxLife: 0.22 });
          if (dist(e.x, e.y, p.x, p.y) < 24) damagePlayer(1);
          e.jump = null;
        }
        continue;
      }

      // Movement
      if (d > (e.type === 'bishop' ? 140 : 62)) {
        moveWithWalls(e, Math.cos(ang) * e.speed * worldDt, Math.sin(ang) * e.speed * worldDt);
      } else if (d < 44) {
        moveWithWalls(e, -Math.cos(ang) * e.speed * 0.5 * worldDt, -Math.sin(ang) * e.speed * 0.5 * worldDt);
      }
      if (d < e.r + p.r + 1) damagePlayer(1);

      // Telegraphing & Shooting
      if (e.telegraph > 0) {
        e.telegraph -= worldDt;
        if (e.telegraph <= 0) {
          if (e.type === 'knight' && !e.isBoss) {
            e.jump = { sx: e.x, sy: e.y, tx: clamp(p.x, TILE + 12, MAP_W - TILE - 12), ty: clamp(p.y, TILE + 12, MAP_H - TILE - 12), t: 0 };
          } else {
            const count = e.isBoss ? (e.enraged ? 9 : 6) : e.type === 'queen' ? 5 : e.type === 'rook' ? 3 : 1;
            const spread = e.isBoss ? Math.PI * 2 : e.type === 'queen' ? 0.9 : 0.28;
            const spd = e.type === 'bishop' ? 240 : 155;
            for (let k = 0; k < count; k++) {
              const ba = e.isBoss ? (e.aimAng + (k / count) * Math.PI * 2) : (e.aimAng + (count === 1 ? 0 : (k / (count - 1) - 0.5) * spread));
              bullets.push({
                team: 'enemy', x: e.x + Math.cos(ba) * 8, y: e.y + Math.sin(ba) * 8,
                vx: Math.cos(ba) * spd, vy: Math.sin(ba) * spd, r: e.isBoss ? 3.5 : 2.8,
                dmg: 1, bounces: 0, splash: 0, color: '#e11d48', life: 2.4,
              });
            }
          }
          e.fireCd = e.isBoss ? (e.enraged ? 0.95 : 1.3) : rand(1.15, 2.0);
        }
      } else {
        e.fireCd -= worldDt;
        if (e.fireCd <= 0 && d < 270 && hasLOS(e.x, e.y, p.x, p.y)) {
          e.aimAng = ang;
          e.telegraph = e.type === 'bishop' ? 0.55 : 0.3;
        }
      }
    }

    // Reinforcements
    const maxActive = settings.lite ? 8 : 13;
    if (pendingSpawns.length && enemies.length < maxActive) {
      const nxt = pendingSpawns.shift();
      spawnEnemy(nxt.type, nxt.x, nxt.y, false);
      spawnParticles(nxt.x, nxt.y, '#c91f2e', 8, 70);
    }

    // Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      const bdt = b.team === 'enemy' ? worldDt : dt;
      b.life -= bdt;
      const nx = b.x + b.vx * bdt;
      const ny = b.y + b.vy * bdt;
      const tx = Math.floor(nx / TILE), ty = Math.floor(ny / TILE);

      if (isSolidTile(tx, ty)) {
        if (b.team === 'player') damageCover(tx, ty, b.dmg * 0.7);
        if (b.splash > 0) doBulletSplash(b);
        if (b.bounces > 0) {
          b.bounces--;
          const hitX = isSolidTile(Math.floor(nx / TILE), Math.floor(b.y / TILE));
          if (hitX) b.vx = -b.vx; else b.vy = -b.vy;
          spawnParticles(b.x, b.y, '#ffd166', 4, 60);
        } else {
          spawnParticles(b.x, b.y, '#c49a52', 4, 55);
          bullets.splice(i, 1);
          continue;
        }
      } else {
        b.x = nx; b.y = ny;
      }

      // Barrel hit
      let hit = false;
      for (let k = barrels.length - 1; k >= 0; k--) {
        const br = barrels[k];
        if (dist(b.x, b.y, br.x, br.y) < br.r + b.r) {
          br.hp -= b.dmg; br.flash = 0.08;
          if (br.hp <= 0) explodeBarrel(br);
          hit = true; break;
        }
      }
      if (hit) { bullets.splice(i, 1); continue; }

      if (b.team === 'player') {
        for (let k = enemies.length - 1; k >= 0; k--) {
          const e = enemies[k];
          if (dist(b.x, b.y, e.x, e.y) < e.r + b.r + 1) {
            if (b.splash > 0) doBulletSplash(b);
            else damageEnemy(e, b.dmg, Math.atan2(b.vy, b.vx));
            hit = true; break;
          }
        }
      } else {
        if (dist(b.x, b.y, p.x, p.y) < p.r + b.r) {
          damagePlayer(b.dmg);
          hit = true;
        } else {
          for (const a of allies) {
            if (a.hp > 0 && a.invuln <= 0 && dist(b.x, b.y, a.x, a.y) < a.r + b.r) {
              a.hp--; a.invuln = 0.7; a.flash = 0.15;
              spawnParticles(a.x, a.y, '#c91f2e', 5, 70);
              hit = true; break;
            }
          }
        }
      }
      if (hit || b.life <= 0) bullets.splice(i, 1);
    }

    // FX update (particles, shells, ballistic gore chunks, shockwaves)
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.08, dt); pt.vy *= Math.pow(0.08, dt);
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vz -= 260 * dt; s.z += s.vz * dt; s.rot += s.vrot * dt;
      if (s.z <= 0) {
        s.z = 0;
        if (Math.abs(s.vz) > 22) { s.vz = -s.vz * 0.4; s.vx *= 0.6; s.vy *= 0.6; }
        else {
          if (!settings.lite && !isSolidTile(Math.floor(s.x / TILE), Math.floor(s.y / TILE))) {
            dctx.save(); dctx.translate(Math.round(s.x), Math.round(s.y)); dctx.rotate(s.rot);
            dctx.fillStyle = '#050405'; dctx.fillRect(-2, -1, 4, 2);
            dctx.fillStyle = s.color; dctx.fillRect(-1.5, -0.5, 3, 1);
            dctx.restore();
          }
          shells.splice(i, 1); continue;
        }
      }
      if (s.life <= 0) shells.splice(i, 1);
    }
    for (let i = goreChunks.length - 1; i >= 0; i--) {
      const g = goreChunks[i];
      g.life -= dt;
      const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
      if (isSolidTile(Math.floor(nx / TILE), Math.floor(ny / TILE))) {
        const tx = Math.floor(nx / TILE), ty = Math.floor(ny / TILE);
        mctx.fillStyle = g.m;
        mctx.fillRect(clamp(Math.round(nx), tx * TILE + 1, tx * TILE + TILE - 3), clamp(Math.round(ny), ty * TILE + 1, ty * TILE + TILE - 3), 3, 3);
        g.vx = -g.vx * 0.45; g.vy = -g.vy * 0.45;
      } else {
        g.x = nx; g.y = ny;
      }
      g.vz -= 290 * dt; g.z += g.vz * dt; g.rot += g.vrot * dt;
      if (g.z <= 0) {
        g.z = 0;
        const ok = !isSolidTile(Math.floor(g.x / TILE), Math.floor(g.y / TILE));
        if (Math.abs(g.vz) > 25 && g.bounces < 2) {
          g.bounces++; g.vz = -g.vz * 0.42; g.vx *= 0.55; g.vy *= 0.55; g.vrot *= 0.55;
          if (ok) { dctx.fillStyle = g.d; dctx.fillRect(Math.round(g.x - 1), Math.round(g.y - 1), randInt(2, 4), randInt(2, 3)); }
        } else {
          if (ok) {
            dctx.save(); dctx.translate(Math.round(g.x), Math.round(g.y)); dctx.rotate(g.rot);
            dctx.fillStyle = '#47060e'; dctx.fillRect(-g.w / 2 - 1, -g.h / 2 - 1, g.w + 2, g.h + 2);
            dctx.fillStyle = g.m; dctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
            dctx.fillStyle = g.hCol; dctx.fillRect(-g.w / 2, -g.h / 2, Math.max(1, Math.floor(g.w * 0.5)), 1);
            dctx.restore();
          }
          goreChunks.splice(i, 1); continue;
        }
      }
      if (g.life <= 0) goreChunks.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt; s.r = s.maxR * (1 - Math.max(0, s.life / s.maxLife));
      if (s.life <= 0) shockwaves.splice(i, 1);
    }
    for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].life -= dt; if (ghosts[i].life <= 0) ghosts.splice(i, 1); }
    for (let i = popups.length - 1; i >= 0; i--) { popups[i].life -= dt; popups[i].y -= dt * 20; if (popups[i].life <= 0) popups.splice(i, 1); }

    // Camera follow
    const txCam = p.x + Math.cos(p.angle) * 18;
    const tyCam = p.y + Math.sin(p.angle) * 18;
    camX += (txCam - camX) * Math.min(1, dt * 8);
    camY += (tyCam - camY) * Math.min(1, dt * 8);

    // Room Clear & Chest check
    if (enemies.length === 0 && pendingSpawns.length === 0 && !chestOpenPending) {
      if (roomClearDelay === 0 && !roomDamaged) unlockAch('untouched');
      roomClearDelay += dt;
      if (roomClearDelay > 1.1) {
        const giveChest = (roomNum % 2 === 0) || (roomNum % 5 === 0);
        if (giveChest) spawnChest();
        else loadRoom(roomNum + 1, false);
      }
    }
    if (chestOpenPending && chestObj && dist(p.x, p.y, chestObj.x, chestObj.y) < 22) {
      openChestModal();
    }

    updateHUD();
  }

  function doBulletSplash(b) {
    shockwaves.push({ x: b.x, y: b.y, r: 4, maxR: b.splash, color: '#ff7a45', life: 0.22, maxLife: 0.22 });
    spawnParticles(b.x, b.y, '#ffd166', 10, 120);
    sfx.explode();
    for (let k = enemies.length - 1; k >= 0; k--) {
      const e = enemies[k];
      if (dist(b.x, b.y, e.x, e.y) < b.splash) {
        damageEnemy(e, b.dmg, Math.atan2(e.y - b.y, e.x - b.x), true);
      }
    }
  }

  // ==================== BUCKSHOT ROULETTE MENU BACKDROP ====================
  const MENU_PROPS = Array.from({ length: 26 }, (_, i) => {
    const s = (i + 1) * 1.6180339;
    const side = i % 4;
    const bx = side === 0 ? 0.04 + (s % 0.23) : side === 1 ? 0.73 + ((s * 3.1) % 0.23) : 0.08 + ((s * 2.3) % 0.84);
    const by = side === 2 ? 0.05 + ((s * 1.9) % 0.2) : side === 3 ? 0.76 + ((s * 1.7) % 0.2) : 0.08 + ((s * 2.7) % 0.84);
    const types = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
    return {
      isShell: i % 2 === 0,
      live: i % 3 !== 0,
      type: types[i % types.length],
      white: i % 4 === 1,
      x: bx, y: by,
      scale: 0.8 + ((s * 1.3) % 1.35),
      angle: s * 6.28,
      spin: (i % 2 ? 1 : -1) * (0.3 + ((s * 0.7) % 0.65)),
      dx: (i % 3 - 1) * (3 + (i % 4) * 1.6),
      dy: 4 + (i % 5) * 2.2,
      alpha: 0.35 + ((s * 0.5) % 0.55),
    };
  });

  function drawShellProp(x, y, scale, rot, live, alpha) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = live ? '#3b0910' : '#101318';
    ctx.fillRect(-5, -13, 10, 26);
    ctx.fillStyle = live ? '#8c1a25' : '#262d36';
    ctx.fillRect(-4, -12, 8, 17);
    ctx.fillStyle = live ? '#ba2b38' : '#3d4754';
    ctx.fillRect(-3, -12, 2, 16);
    ctx.fillStyle = '#5e4926'; ctx.fillRect(-4, 5, 8, 7);
    ctx.fillStyle = '#b59252'; ctx.fillRect(-3, 5, 5, 7);
    ctx.fillStyle = '#e0c07a'; ctx.fillRect(-2, 6, 2, 5);
    ctx.fillStyle = '#d4af65'; ctx.fillRect(-5, 11, 10, 2);
    ctx.restore();
  }

  function renderMenuBackdrop() {
    ctx.fillStyle = '#040405';
    ctx.fillRect(0, 0, LOW_W, LOW_H);
    const vig = ctx.createRadialGradient(LOW_W / 2, LOW_H * 0.48, 40, LOW_W / 2, LOW_H * 0.5, LOW_W * 0.68);
    vig.addColorStop(0, 'rgba(20, 14, 15, 0.14)');
    vig.addColorStop(0.65, 'rgba(32, 8, 12, 0.24)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.94)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOW_W, LOW_H);

    const t = settings.lite ? 0 : time;
    for (const p of MENU_PROPS) {
      const x = ((p.x * LOW_W + t * p.dx) % (LOW_W + 44) + (LOW_W + 44)) % (LOW_W + 44) - 22;
      const y = ((p.y * LOW_H + t * p.dy) % (LOW_H + 44) + (LOW_H + 44)) % (LOW_H + 44) - 22;
      const rot = p.angle + t * p.spin;
      if (p.isShell) drawShellProp(x, y, p.scale, rot, p.live, p.alpha);
      else {
        const spr = p.white ? SPR_WHITE[p.type] : SPR_BLACK[p.type];
        const sz = Math.round(16 * p.scale);
        ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(rot);
        ctx.globalAlpha = p.alpha * 0.9;
        ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    }
    // Center scrim so CHESS 1007 title & links pop cleanly
    const sc = ctx.createRadialGradient(LOW_W / 2, LOW_H * 0.48, 22, LOW_W / 2, LOW_H * 0.48, LOW_H * 0.62);
    sc.addColorStop(0, 'rgba(4, 3, 4, 0.88)');
    sc.addColorStop(0.65, 'rgba(4, 3, 4, 0.45)');
    sc.addColorStop(1, 'rgba(4, 3, 4, 0)');
    ctx.fillStyle = sc;
    ctx.fillRect(0, 0, LOW_W, LOW_H);
  }

  function renderDefeatCanvas() {
    sctx.fillStyle = '#050406';
    sctx.fillRect(0, 0, viewW, viewH);
    const horizon = viewH * 0.5;
    const g = sctx.createRadialGradient(viewW / 2, horizon * 0.85, 10, viewW / 2, horizon, Math.max(viewW, viewH) * 0.7);
    g.addColorStop(0, 'rgba(140, 18, 32, 0.36)');
    g.addColorStop(0.5, 'rgba(30, 8, 12, 0.14)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, viewW, viewH);

    // Perspective monochrome chessboard
    sctx.save();
    sctx.strokeStyle = 'rgba(196, 154, 82, 0.16)';
    sctx.lineWidth = 1;
    for (let i = -10; i <= 10; i++) {
      sctx.beginPath();
      sctx.moveTo(viewW / 2 + i * 28, horizon);
      sctx.lineTo(viewW / 2 + i * 160, viewH);
      sctx.stroke();
    }
    for (let r = 1; r <= 7; r++) {
      const y = horizon + Math.pow(r / 7, 1.8) * (viewH - horizon);
      sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(viewW, y); sctx.stroke();
    }
    sctx.fillStyle = 'rgba(201, 31, 46, 0.6)';
    sctx.fillRect(0, horizon, viewW, 2);

    // Stark МАТ title
    const fs = Math.round(Math.min(viewW * 0.22, viewH * 0.24));
    sctx.font = `900 ${fs}px Georgia, serif`;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    const ty = viewH * 0.36;
    sctx.fillStyle = '#030203'; sctx.fillText('МАТ', viewW / 2 + 6, ty + 6);
    sctx.fillStyle = '#8c1522'; sctx.fillText('МАТ', viewW / 2 + 3, ty + 3);
    sctx.fillStyle = '#f4eee4'; sctx.fillText('МАТ', viewW / 2, ty);
    sctx.restore();
  }

  // ==================== MAIN RENDER ====================
  function render() {
    if (state === 'defeat') { renderDefeatCanvas(); return; }
    if (state === 'menu') {
      renderMenuBackdrop();
      sctx.drawImage(lowCanvas, 0, 0, LOW_W, LOW_H, 0, 0, viewW, viewH);
      return;
    }

    ctx.fillStyle = '#050405';
    ctx.fillRect(0, 0, LOW_W, LOW_H);

    const shX = shake > 0.2 ? Math.round(rand(-shake, shake)) : 0;
    const shY = shake > 0.2 ? Math.round(rand(-shake, shake)) : 0;
    ctx.save();
    ctx.translate(Math.round(LOW_W / 2 - camX + shX), Math.round(LOW_H / 2 - camY + shY));

    // Static map & persistent blood/gore/shell decals
    ctx.drawImage(mapCanvas, 0, 0);
    ctx.drawImage(decalCanvas, 0, 0);

    // Shockwaves
    for (const s of shockwaves) {
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(Math.round(s.x), Math.round(s.y), Math.round(s.r), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Explosive red fuel barrels
    for (const b of barrels) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(Math.round(b.x - 6), Math.round(b.y + 4), 12, 4);
      ctx.fillStyle = b.flash > 0 ? '#ffffff' : '#050405';
      ctx.fillRect(Math.round(b.x - 6), Math.round(b.y - 7), 12, 14);
      ctx.fillStyle = b.flash > 0 ? '#ffffff' : '#b81d2a';
      ctx.fillRect(Math.round(b.x - 5), Math.round(b.y - 6), 10, 12);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(b.x - 5), Math.round(b.y - 1), 10, 2);
      if (b.flash > 0) b.flash -= 0.016;
    }

    // Reward Chest in room
    if (chestObj) {
      const cx = Math.round(chestObj.x), cy = Math.round(chestObj.y + Math.sin(time * 5) * 1.5);
      ctx.fillStyle = '#050405'; ctx.fillRect(cx - 9, cy - 7, 18, 14);
      ctx.fillStyle = '#9e5a24'; ctx.fillRect(cx - 8, cy - 6, 16, 12);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(cx - 2, cy - 2, 4, 5);
    }

    // Dash ghosts
    for (const g of ghosts) {
      ctx.globalAlpha = clamp(g.life / 0.18, 0, 1) * 0.45;
      ctx.drawImage(SPR_WHITE[g.fid], Math.round(g.x - 8), Math.round(g.y - 8), 16, 16);
    }
    ctx.globalAlpha = 1;

    // Enemies
    for (const e of enemies) {
      const sz = e.isBoss ? 22 : 16;
      // Bishop sniper laser telegraph
      if (e.telegraph > 0 && e.type === 'bishop') {
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.72)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.aimAng) * 240, e.y + Math.sin(e.aimAng) * 240);
        ctx.stroke();
      }
      // Knight leap landing circle
      if (e.jump) {
        ctx.strokeStyle = '#c91f2e';
        ctx.beginPath(); ctx.arc(Math.round(e.jump.tx), Math.round(e.jump.ty), 14, 0, Math.PI * 2); ctx.stroke();
      }
      const lift = e.jump ? Math.sin(clamp(e.jump.t, 0, 1) * Math.PI) * 18 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(Math.round(e.x - sz * 0.35), Math.round(e.y + sz * 0.25), Math.round(sz * 0.7), 3);
      const spr = e.flash > 0 ? SPR_FLASH[e.type] : e.isBoss ? SPR_BOSS[e.type] : SPR_BLACK[e.type];
      ctx.drawImage(spr, Math.round(e.x - sz / 2), Math.round(e.y - sz / 2 - lift), sz, sz);
      if (!e.isBoss && e.hp < e.maxHp) {
        ctx.fillStyle = '#050405'; ctx.fillRect(Math.round(e.x - 7), Math.round(e.y - 12), 14, 3);
        ctx.fillStyle = '#c91f2e'; ctx.fillRect(Math.round(e.x - 6), Math.round(e.y - 11), Math.round(12 * e.hp / e.maxHp), 1);
      }
    }

    // Allies
    for (const a of allies) {
      if (a.hp <= 0) continue;
      ctx.strokeStyle = a.isP2 ? '#ffd166' : '#c49a52';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(Math.round(a.x), Math.round(a.y), 10, 0, Math.PI * 2); ctx.stroke();
      const spr = a.flash > 0 ? SPR_FLASH[a.fighterId] : SPR_WHITE[a.fighterId];
      ctx.drawImage(spr, Math.round(a.x - 8), Math.round(a.y - 8), 16, 16);
      ctx.fillStyle = '#050405'; ctx.fillRect(Math.round(a.x - 7), Math.round(a.y - 13), 14, 2);
      ctx.fillStyle = '#5eead4'; ctx.fillRect(Math.round(a.x - 7), Math.round(a.y - 13), Math.round(14 * a.hp / a.maxHp), 2);
    }

    // Player
    if (player) {
      const hop = player.moving && !player.dash ? Math.abs(Math.sin(player.walk)) * 2.5 : 0;
      const blink = player.invuln > 0 && Math.floor(time * 18) % 2 === 0;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(Math.round(player.x - 6), Math.round(player.y + 4), 12, 3);
      if (!blink || player.dash) {
        const spr = player.flash > 0 ? SPR_FLASH[player.fighterId] : SPR_WHITE[player.fighterId];
        ctx.drawImage(spr, Math.round(player.x - 8), Math.round(player.y - 8 - hop), 16, 16);
        // Gun barrel
        ctx.save();
        ctx.translate(Math.round(player.x), Math.round(player.y - 1 - hop));
        ctx.rotate(player.angle);
        const kick = player.recoil * 2.5;
        ctx.fillStyle = '#050405'; ctx.fillRect(3 - kick, -2, 9, 4);
        ctx.fillStyle = '#8a8279'; ctx.fillRect(4 - kick, -1, 7, 2);
        if (player.muzzle > 0) {
          ctx.fillStyle = '#ffd166'; ctx.fillRect(11 - kick, -3, 5, 6);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(11 - kick, -1, 3, 2);
        }
        ctx.restore();
      }
      if (player.reload > 0) {
        const pct = clamp(1 - player.reload / player.reloadDur, 0, 1);
        ctx.fillStyle = '#050405'; ctx.fillRect(Math.round(player.x - 9), Math.round(player.y - 15), 18, 3);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(Math.round(player.x - 8), Math.round(player.y - 14), Math.round(16 * pct), 1);
      }
    }

    // Airborne shells & gore chunks
    for (const s of shells) {
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x - 1), Math.round(s.y - s.z), 3, 1);
    }
    for (const g of goreChunks) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(Math.round(g.x - g.w / 2), Math.round(g.y), g.w, Math.max(1, g.h - 1));
      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y - g.z));
      ctx.rotate(g.rot);
      ctx.fillStyle = g.d; ctx.fillRect(-g.w / 2 - 1, -g.h / 2 - 1, g.w + 2, g.h + 2);
      ctx.fillStyle = g.m; ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
      ctx.fillStyle = g.hCol; ctx.fillRect(-g.w / 2, -g.h / 2, Math.max(1, Math.floor(g.w * 0.55)), 1);
      ctx.restore();
    }

    // Bullets
    for (const b of bullets) {
      ctx.fillStyle = '#050405';
      ctx.fillRect(Math.round(b.x - b.r), Math.round(b.y - b.r), Math.round(b.r * 2), Math.round(b.r * 2));
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(b.x - b.r + 0.5), Math.round(b.y - b.r + 0.5), Math.max(2, Math.round(b.r * 2 - 1)), Math.max(2, Math.round(b.r * 2 - 1)));
    }

    // Particles
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.sz, pt.sz);
    }

    // Popups
    ctx.font = 'bold 8px Courier New, monospace';
    ctx.textAlign = 'center';
    for (const pop of popups) {
      ctx.globalAlpha = clamp(pop.life / 0.65, 0, 1);
      ctx.fillStyle = '#050405'; ctx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Scale crisp pixel buffer to full screen
    sctx.drawImage(lowCanvas, 0, 0, LOW_W, LOW_H, 0, 0, viewW, viewH);

    // Screen-space flashes & slow-mo tint
    if (player && player.slowMo > 0) {
      sctx.fillStyle = 'rgba(20, 30, 42, 0.24)';
      sctx.fillRect(0, 0, viewW, viewH);
    }
    if (flashKill > 0) {
      sctx.fillStyle = `rgba(201, 31, 46, ${flashKill * 0.45})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }
    if (flashRed > 0) {
      sctx.fillStyle = `rgba(220, 20, 35, ${flashRed * 0.55})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }
  }

  // ==================== HUD & UI ====================
  let lastHpKey = '';
  function updateHUD() {
    if (!player) return;
    const hpKey = `${player.hp}/${player.maxHp}`;
    if (hpKey !== lastHpKey) {
      lastHpKey = hpKey;
      hpPips.innerHTML = '';
      for (let i = 0; i < player.maxHp; i++) {
        const d = document.createElement('div');
        d.className = 'hp-pip' + (i >= player.hp ? ' empty' : '');
        hpPips.appendChild(d);
      }
    }
    dashFill.style.width = `${Math.round((1 - player.dashCd / Math.max(0.01, player.dashMaxCd)) * 100)}%`;
    slowFill.style.width = `${Math.round((1 - player.slowCd / Math.max(0.01, player.slowMaxCd)) * 100)}%`;
    roomTag.textContent = mode === 'survival' ? `ВОЛНА ${roomNum}` : `КОМН. ${roomNum}`;
    scoreTag.textContent = String(score).padStart(5, '0');
    ammoBtn.textContent = player.reload > 0 ? 'ПЕРЕЗ...' : `${player.ammo}/${player.maxAmmo}`;
    enemiesTag.textContent = String(enemies.length + pendingSpawns.length);
    if (combo >= 2) {
      comboBadge.textContent = `x${Math.min(20, combo)}`;
      comboBadge.classList.remove('hidden');
    } else {
      comboBadge.classList.add('hidden');
    }
    if (allies.length > 0) {
      const alive = 1 + allies.filter(a => a.hp > 0).length;
      squadTag.textContent = `ОТРЯД ${alive}/${allies.length + 1}`;
      squadTag.classList.remove('hidden');
    } else {
      squadTag.classList.add('hidden');
    }
    const boss = enemies.find(e => e.isBoss);
    if (boss) {
      bossBarWrap.classList.remove('hidden');
      bossNameTag.textContent = `БОСС: ${boss.bossName}${boss.enraged ? ' [ЯРОСТЬ]' : ''}`;
      bossHpFill.style.width = `${Math.round(clamp(boss.hp / boss.maxHp, 0, 1) * 100)}%`;
    } else {
      bossBarWrap.classList.add('hidden');
    }
  }

  function renderPieceBar() {
    pieceBar.innerHTML = '';
    for (const f of FIGHTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'piece-slot' + (selectedFighter === f.id ? ' active' : '');
      btn.title = `${f.name} [${f.key}]`;
      const k = document.createElement('span');
      k.className = 'slot-key'; k.textContent = f.key;
      const c = document.createElement('canvas');
      c.width = 16; c.height = 16;
      c.getContext('2d').drawImage(SPR_WHITE[f.id], 0, 0);
      btn.appendChild(k); btn.appendChild(c);
      btn.onclick = () => switchFighter(f.id);
      pieceBar.appendChild(btn);
    }
  }

  function renderFighterGrid() {
    const g = $('fighterGrid');
    g.innerHTML = '';
    for (const f of FIGHTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fighter-card' + (selectedFighter === f.id ? ' active' : '');
      const c = document.createElement('canvas');
      c.width = 16; c.height = 16;
      c.getContext('2d').drawImage(SPR_WHITE[f.id], 0, 0);
      btn.appendChild(c);
      const n = document.createElement('div'); n.className = 'fighter-name'; n.textContent = f.name;
      const r = document.createElement('div'); r.className = 'fighter-role'; r.textContent = f.role;
      btn.appendChild(n); btn.appendChild(r);
      btn.onclick = () => { switchFighter(f.id); fighterOverlay.classList.add('hidden'); };
      g.appendChild(btn);
    }
  }

  function renderRelicBar() {
    relicBar.innerHTML = '';
    for (const name of ownedRelics.slice(-5)) {
      const s = document.createElement('span');
      s.className = 'relic-chip'; s.textContent = name;
      relicBar.appendChild(s);
    }
  }

  function refreshSettingsUI() {
    $('setMusicBtn').textContent = `МУЗЫКА: ${settings.music ? 'ВКЛ' : 'ВЫКЛ'}`;
    $('setSfxBtn').textContent = `ЗВУКИ: ${settings.sfx ? 'ВКЛ' : 'ВЫКЛ'}`;
    $('setGoreBtn').textContent = `КРОВЬ И ПЛОТЬ: ${settings.gore ? 'МАКС' : 'ВЫКЛ'}`;
    $('setAutoAimBtn').textContent = `АВТОПРИЦЕЛ: ${settings.autoAim ? 'ВКЛ' : 'ВЫКЛ'}`;
    $('setLiteBtn').textContent = `СЛАБЫЙ ТЕЛЕФОН: ${settings.lite ? 'ВКЛ' : 'ВЫКЛ'}`;
    $('muteBtn').textContent = (settings.music || settings.sfx) ? '🔊' : '🔇';
  }

  function toggleMute() {
    const on = !(settings.music || settings.sfx);
    settings.music = on; settings.sfx = on;
    saveSettings(); sfx.syncMusic(); refreshSettingsUI();
  }

  function closeAllModals() {
    for (const el of [menuOverlay, fighterOverlay, survivalOverlay, coopOverlay, chestOverlay, settingsOverlay, pauseOverlay, defeatOverlay, $('codexOverlay')]) {
      el.classList.add('hidden');
    }
    chestPrompt.classList.add('hidden');
  }

  function renderCodex() {
    $('codexStats').innerHTML =
      `<div><span>УБИТО</span><strong>${meta.totalKills}</strong></div>` +
      `<div><span>БОССОВ</span><strong>${meta.bosses}</strong></div>` +
      `<div><span>БОЧЕК</span><strong>${meta.barrels}</strong></div>` +
      `<div><span>МАКС.КОМБО</span><strong>x${meta.maxCombo}</strong></div>`;
    const g = $('achGrid');
    g.innerHTML = '';
    for (const a of ACHIEVEMENTS) {
      const done = !!meta.unlocked[a.id];
      const div = document.createElement('div');
      div.className = 'ach-item' + (done ? ' done' : '');
      div.innerHTML = `<div class="ach-item-title">${done ? '✓ ' : '· '}${a.name}</div><div class="ach-item-desc">${a.desc}</div>`;
      g.appendChild(div);
    }
  }

  function goToMenu() {
    state = 'menu';
    player = null;
    closeAllModals();
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    bossBarWrap.classList.add('hidden');
    touchLayer.classList.add('hidden');
    document.body.classList.remove('aim-cursor');
    $('bestTag').textContent = `РЕКОРД ${String(bestScore).padStart(5, '0')}`;
    menuOverlay.classList.remove('hidden');
    applyLiveUpdateIfReady();
  }

  function openPause() { state = 'paused'; pauseOverlay.classList.remove('hidden'); }
  function closePause() { state = 'playing'; pauseOverlay.classList.add('hidden'); }

  // ==================== WEBRTC & LAN CO-OP ====================
  let rtcPc = null, rtcStep = '';
  const encodeCode = obj => btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
  const decodeCode = str => JSON.parse(decodeURIComponent(escape(atob(str))));
  const waitIce = pc => new Promise(res => {
    if (pc.iceGatheringState === 'complete') return res();
    const tm = setTimeout(res, 2200);
    pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(tm); res(); } };
  });

  function setupRtc(isHost) {
    if (rtcPc) { try { rtcPc.close(); } catch {} }
    rtcPc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    const hook = ch => {
      ch.onopen = () => { $('coopStatus').textContent = 'Соединено! Запускаю матч...'; startRun('local2p', 2); };
      ch.onerror = () => { $('coopStatus').textContent = 'Ошибка канала WebRTC.'; };
    };
    if (isHost) hook(rtcPc.createDataChannel('chess1007'));
    else rtcPc.ondatachannel = ev => hook(ev.channel);
    return rtcPc;
  }

  $('rtcHostBtn').onclick = async () => {
    try {
      const pc = setupRtc(true);
      await pc.setLocalDescription(await pc.createOffer());
      await waitIce(pc);
      const box = $('rtcCodeBox');
      box.classList.remove('hidden'); $('rtcApplyBtn').classList.remove('hidden');
      box.value = encodeCode(pc.localDescription); box.select();
      rtcStep = 'host';
      $('coopStatus').textContent = 'Отправь код другу, затем вставь его ответный код ниже.';
    } catch { $('coopStatus').textContent = 'WebRTC недоступен.'; }
  };
  $('rtcJoinBtn').onclick = () => {
    $('rtcCodeBox').classList.remove('hidden'); $('rtcApplyBtn').classList.remove('hidden');
    $('rtcCodeBox').value = ''; rtcStep = 'guest';
    $('coopStatus').textContent = 'Вставь код ведущего и нажми «ПРИМЕНИТЬ КОД».';
  };
  $('rtcApplyBtn').onclick = async () => {
    const raw = $('rtcCodeBox').value.trim();
    if (!raw) return;
    try {
      const desc = decodeCode(raw);
      if (rtcStep === 'guest') {
        const pc = setupRtc(false);
        await pc.setRemoteDescription(desc);
        await pc.setLocalDescription(await pc.createAnswer());
        await waitIce(pc);
        $('rtcCodeBox').value = encodeCode(pc.localDescription);
        $('rtcCodeBox').select();
        $('coopStatus').textContent = 'Отправь этот ответный код ведущему!';
      } else if (rtcStep === 'host' && rtcPc) {
        await rtcPc.setRemoteDescription(desc);
        $('coopStatus').textContent = 'Подключаюсь...';
      }
    } catch { $('coopStatus').textContent = 'Неверный код приглашения.'; }
  };

  // Android Wi-Fi LAN integration
  const lan = window.ChessLan;
  if (!lan) $('lanBox').classList.add('hidden');
  $('lanHostBtn').onclick = () => {
    if (!lan) return;
    const code = lan.host();
    $('coopStatus').textContent = `Комната создана · Код: ${code} · IP: ${lan.addresses() || 'подключите Wi-Fi'}`;
  };
  $('lanJoinForm').onsubmit = e => {
    e.preventDefault();
    if (!lan) return;
    lan.join($('lanIpInput').value.trim(), $('lanCodeInput').value.trim());
    $('coopStatus').textContent = 'Подключаюсь к ведущему по Wi-Fi...';
  };

  // ==================== BUTTON WIRING ====================
  $('playBtn').onclick = () => startRun('roguelike', 1);
  $('dailyBtn').onclick = () => startRun('daily', 1);
  $('codexBtn').onclick = () => { renderCodex(); $('codexOverlay').classList.remove('hidden'); };
  $('closeCodexBtn').onclick = () => $('codexOverlay').classList.add('hidden');
  $('survivalBtn').onclick = () => { $('survivalBestTag').textContent = `РЕКОРД: ВОЛНА ${survBest}`; survivalOverlay.classList.remove('hidden'); };
  $('closeSurvivalBtn').onclick = () => survivalOverlay.classList.add('hidden');
  for (const card of document.querySelectorAll('.squad-card')) {
    card.onclick = () => startRun('survival', Number(card.dataset.squad) || 1);
  }
  $('survivalLocal2pBtn').onclick = () => startRun('local2p', 2);
  $('fighterBtn').onclick = () => { renderFighterGrid(); fighterOverlay.classList.remove('hidden'); };
  $('closeFighterBtn').onclick = () => fighterOverlay.classList.add('hidden');
  $('coopBtn').onclick = () => coopOverlay.classList.remove('hidden');
  $('closeCoopBtn').onclick = () => coopOverlay.classList.add('hidden');
  $('local2pBtn').onclick = () => startRun('local2p', 2);
  $('openChestBtn').onclick = openChestModal;
  $('settingsBtn').onclick = () => { refreshSettingsUI(); settingsOverlay.classList.remove('hidden'); };
  $('closeSettingsBtn').onclick = () => settingsOverlay.classList.add('hidden');
  $('setMusicBtn').onclick = () => { settings.music = !settings.music; saveSettings(); sfx.syncMusic(); refreshSettingsUI(); };
  $('setSfxBtn').onclick = () => { settings.sfx = !settings.sfx; saveSettings(); refreshSettingsUI(); };
  $('setGoreBtn').onclick = () => { settings.gore = !settings.gore; saveSettings(); refreshSettingsUI(); };
  $('setAutoAimBtn').onclick = () => { settings.autoAim = !settings.autoAim; saveSettings(); refreshSettingsUI(); };
  $('setLiteBtn').onclick = () => { settings.lite = !settings.lite; saveSettings(); resize(); refreshSettingsUI(); };
  $('ammoBtn').onclick = startReload;
  $('muteBtn').onclick = toggleMute;
  $('pauseBtn').onclick = openPause;
  $('resumeBtn').onclick = closePause;
  $('pauseRestartBtn').onclick = () => startRun(mode, survivalSquadSize);
  $('pauseSettingsBtn').onclick = () => { refreshSettingsUI(); settingsOverlay.classList.remove('hidden'); };
  $('pauseMenuBtn').onclick = goToMenu;
  $('retryBtn').onclick = () => startRun(mode, survivalSquadSize);
  $('defMenuBtn').onclick = goToMenu;

  // Android back button & safe live-update hook
  let liveUpdatePending = false;
  function applyLiveUpdateIfReady() {
    if (liveUpdatePending && state === 'menu') { liveUpdatePending = false; location.reload(); }
  }
  window.addEventListener('liveupdate', () => { liveUpdatePending = true; applyLiveUpdateIfReady(); });
  window.addEventListener('androidback', e => {
    if (state === 'playing') { e.preventDefault(); openPause(); }
    else if (state === 'paused') { e.preventDefault(); closePause(); }
  });
  window.addEventListener('gamebackground', () => { if (state === 'playing') openPause(); });
  window.addEventListener('resize', resize);

  // ==================== BOOT & MAIN LOOP ====================
  $('bestTag').textContent = `РЕКОРД ${String(bestScore).padStart(5, '0')}`;
  refreshSettingsUI();
  renderPieceBar();
  resize();

  if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol)) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
