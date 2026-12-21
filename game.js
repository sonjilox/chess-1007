(() => {
  'use strict';

  // ==================== LOW-RES PIXEL BUFFER CONFIG ====================
  const LOW_W = 480;
  const LOW_H = 270;
  const TILE = 24;
  const MAP_COLS = 28; // 672 px wide (2.4x bigger arena!)
  const MAP_ROWS = 17; // 408 px tall
  const MAP_W = MAP_COLS * TILE;
  const MAP_H = MAP_ROWS * TILE;
  const BEST_KEY = 'gambit_miami_best_v1';
  const SET_KEY = 'gambit_miami_settings_v1';
  const SAVE_KEY = 'chess_1007_save_v1';
  // Preserve the first pre-1.1 checkpoint separately from the live slot.
  const LEGACY_KEY = 'chess_1007_before_1_1';
  try {
    const original = localStorage.getItem(SAVE_KEY);
    const old = JSON.parse(original);
    if (old?.floorNum >= 1 && !('pendingTape' in old) && !localStorage.getItem(LEGACY_KEY)) {
      localStorage.setItem(LEGACY_KEY, original);
    }
  } catch {}
  const PUZZLES_KEY = 'chess_1007_puzzles_v1';
  let settings = { music: true, sfx: true, fx: true, crt: true, lite: false, diff: 'normal', track: 0, sensitivity: 100, fov: 84, aimAssist: true, bob: true, radar: true, fingers: 2 }; // track: 0,1,2=MP3, 3=synth
  const TRACK_LABELS = ['БОЙ · GAME-0', 'БОЙ · GAME-1'];
  try {
    const saved = JSON.parse(localStorage.getItem(SET_KEY) || 'null');
    if (saved) settings = { ...settings, ...saved };
  } catch {}
  const saveSettings = () => {
    try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch {}
  };
  const DIFF_ORDER = ['normal', 'hard', 'ultra', 'sadist', 'mazahist'];
  const DIFF_LABELS = {
    normal: 'НОРМА',
    hard: 'HARD',
    ultra: 'ULTRA x1.3',
    sadist: 'SADIST x2',
    mazahist: 'MAZAHIST x5',
  };

  const applySettings = () => {
    document.body.classList.toggle('no-crt', !settings.crt || settings.lite);
    document.body.classList.toggle('lite-mode', !!settings.lite);
    if (setMusicBtn) { setMusicBtn.textContent = settings.music ? 'ВКЛ' : 'ВЫКЛ'; setMusicBtn.classList.toggle('on', settings.music); }
    if (typeof setTrackBtn !== 'undefined' && setTrackBtn) { setTrackBtn.textContent = TRACK_LABELS[settings.track % TRACK_LABELS.length] || 'ТРЕК 1'; }
    if (setSfxBtn) { setSfxBtn.textContent = settings.sfx ? 'ВКЛ' : 'ВЫКЛ'; setSfxBtn.classList.toggle('on', settings.sfx); }
    if (setFxBtn) { setFxBtn.textContent = settings.fx ? 'ВКЛ' : 'ВЫКЛ'; setFxBtn.classList.toggle('on', settings.fx); }
    if (setCrtBtn) { setCrtBtn.textContent = settings.crt ? 'ВКЛ' : 'ВЫКЛ'; setCrtBtn.classList.toggle('on', settings.crt); }
    if (setLiteBtn) { setLiteBtn.textContent = settings.lite ? 'ВКЛ' : 'ВЫКЛ'; setLiteBtn.classList.toggle('on', settings.lite); }
    if (setDiffBtn) {
      setDiffBtn.textContent = DIFF_LABELS[settings.diff] || 'НОРМА';
    }
    if (muteBtn) muteBtn.textContent = (!settings.music && !settings.sfx) ? '🔇' : '🔊';
    if (typeof sfx !== 'undefined' && sfx) sfx.syncMusic();
  };

  // ==================== CHESS MASKS / PIECES ====================
  const CLASSIC_PIECES = [
    {
      id: 'pawn', key: '1', name: 'ПЕШКА', role: 'УЗИ · РЫВОК', world: 1,
      abilityName: 'ПРОРЫВ', abilityHint: 'РЫВОК+ЩИТ',
      baseHp: 3, speed: 118, fireRate: 0.13, cooldown: 1.8, energyCost: 0, abilityEnergy: 0, accent: '#ffe24a',
    },
    {
      id: 'knight', key: '2', name: 'КОНЬ', role: 'ДРОБОВИК · ПРЫЖОК', world: 1,
      abilityName: 'ХОД КОНЁМ', abilityHint: 'УДАР СВЕРХУ',
      baseHp: 4, speed: 112, fireRate: 0.48, cooldown: 2.6, energyCost: 0, abilityEnergy: 0, accent: '#19f0e8',
    },
    {
      id: 'bishop', key: '3', name: 'СЛОН', role: 'РИКОШЕТ · X-ЛУЧ', world: 1,
      abilityName: 'X-ЛУЧ', abilityHint: '4 ЛУЧА',
      baseHp: 4, speed: 120, fireRate: 0.30, cooldown: 3.3, energyCost: 0, abilityEnergy: 10, accent: '#7cb5ff',
    },
    {
      id: 'rook', key: '4', name: 'ЛАДЬЯ', role: 'ПУШКА · ТАРАН', world: 1,
      abilityName: 'РОКИРОВКА', abilityHint: 'ТАРАН',
      baseHp: 6, speed: 96, fireRate: 0.54, cooldown: 3.4, energyCost: 0, abilityEnergy: 10, accent: '#ff8a47',
    },
    {
      id: 'queen', key: '5', name: 'ФЕРЗЬ', role: 'ШТОРМ · КОЛЬЦО', world: 1,
      abilityName: 'МАТ-КОЛЬЦО', abilityHint: '12 КЛИНКОВ',
      baseHp: 5, speed: 116, fireRate: 0.16, cooldown: 4.0, energyCost: 3.5, abilityEnergy: 20, accent: '#ff2e93',
    },
    {
      id: 'king', key: '6', name: 'КОРОЛЬ', role: 'СФЕРА · ЩИТ', world: 1,
      abilityName: 'ИМПУЛЬС', abilityHint: 'СТЕРЕТЬ ПУЛИ',
      baseHp: 7, speed: 100, fireRate: 0.38, cooldown: 4.6, energyCost: 0, abilityEnergy: 15, accent: '#ffe24a',
    },
  ];
  // World 2: "Большие шахматы" (Fairy Chess pieces unlocked after Floor 100 Magnus duel!)
  const FAIRY_PIECES = [
    {
      id: 'archbishop', key: '7', name: 'АРХИЕПИСКОП', role: 'NB · ПРИНЦЕССА (1)', world: 2,
      abilityName: 'КРЕСТ АРХИЕПИСКОПА', abilityHint: '4 ЛУЧА ПРИ ПОСАДКЕ',
      baseHp: 5, speed: 120, fireRate: 0.28, cooldown: 2.5, energyCost: 0, abilityEnergy: 8, accent: '#5cc8ff',
    },
    {
      id: 'chancellor', key: '8', name: 'КАНЦЛЕР', role: 'RN · ИМПЕРАТРИЦА (1)', world: 2,
      abilityName: 'ТАРАН КАНЦЛЕРА', abilityHint: 'ПРОБИВАЕТ ЩИТЫ',
      baseHp: 6, speed: 106, fireRate: 0.42, cooldown: 2.7, energyCost: 0, abilityEnergy: 10, accent: '#ff8a47',
    },
    {
      id: 'superknight', key: '9', name: 'СУПЕРКОНЬ', role: 'NLJ · БУЙВОЛ (1)', world: 2,
      abilityName: 'МЕГА-ПРЫЖОК', abilityHint: 'ЧЕРЕЗ ДВЕ СТЕНЫ',
      baseHp: 5, speed: 118, fireRate: 0.36, cooldown: 2.2, energyCost: 0, abilityEnergy: 0, accent: '#19f0e8',
    },
    {
      id: 'rose', key: '0', name: 'РОЗА', role: 'qN · ЦЕПЬ ПРЫЖКОВ (1)', world: 2,
      abilityName: 'КОЛЬЦО КЛИНКОВ', abilityHint: 'ОСТАЁТСЯ НА МЕСТЕ',
      baseHp: 4, speed: 126, fireRate: 0.22, cooldown: 3.1, energyCost: 0, abilityEnergy: 12, accent: '#ff2e93',
    },
    {
      id: 'unicorn', key: '-', name: 'ЕДИНОРОГ', role: 'FD · ПРЫГУН (2)', world: 2,
      abilityName: 'ЛУННЫЙ ПРЫЖОК', abilityHint: 'ДАЛЬНИЙ ПРЫЖОК И ОГЛУШЕНИЕ',
      baseHp: 4, speed: 124, fireRate: 0.26, cooldown: 2.4, energyCost: 0, abilityEnergy: 8, accent: '#d46bff',
    },
    {
      id: 'wfa', key: '=', name: 'WFA', role: 'СЛОН / СОЛДАТ (2)', world: 2,
      abilityName: 'ДВОЙНОЙ СКАЧОК', abilityHint: 'ДВА УДАРА ПОДРЯД',
      baseHp: 5, speed: 112, fireRate: 0.30, cooldown: 2.5, energyCost: 0, abilityEnergy: 6, accent: '#4eff8b',
    },
  ];
  const PIECES = [...CLASSIC_PIECES, ...FAIRY_PIECES];
  const PIECE_MAP = Object.fromEntries(PIECES.map((p) => [p.id, p]));

  // ==================== HANDCRAFTED 14x14 PIXEL SPRITES ====================
  // '.' empty, 'O' outline, 'B' body, 'H' highlight, 'S' shade, 'A' accent
  const SPRITES = {
    pawn: [
      '..............',
      '.....OOOO.....',
      '....OHHBBO....',
      '....OBBSSO....',
      '.....OBBO.....',
      '....OHBBBO....',
      '.....OBSO.....',
      '....OHBBSO....',
      '...OOHBBSSO...',
      '...OBBSSSSO...',
      '..OOHBBBBSSO..',
      '..OAAAAAAAAO..',
      '..OOOOOOOOOO..',
      '..............',
    ],
    knight: [
      '....OOOOO.....',
      '...OHHBBBO....',
      '..OHABBBBBO...',
      '.OHHBBBBBSO...',
      '.OOBBBOOBSO...',
      '..OOOBBBBSO...',
      '....OHBBBSO...',
      '...OHHBBSSO...',
      '...OHBBSSOO...',
      '..OHHBBBSSO...',
      '..OAAAAAAAAO..',
      '.OOBBBBBSSOO..',
      '.OOOOOOOOOOO..',
      '..............',
    ],
    bishop: [
      '......OO......',
      '.....OAAO.....',
      '....OHBBBO....',
      '...OHBSABBO...',
      '...OBBABSBO...',
      '....OHBBBO....',
      '.....OBSO.....',
      '....OHBBSO....',
      '...OHBBSSSO...',
      '...OBBSSSSO...',
      '..OOHBBBBSSO..',
      '..OAAAAAAAAO..',
      '..OOOOOOOOOO..',
      '..............',
    ],
    rook: [
      '..OO..OO..OO..',
      '..OHOOHHOOHHO.',
      '..OBBBBBBBBBO.',
      '..OAAAAAAAAAO.',
      '...OHBBBBSSO..',
      '...OHBBBSSSO..',
      '...OHBBBBSSO..',
      '...OHBBBSSSO..',
      '..OOHBBBBSSOO.',
      '..OHBBBBBBSSO.',
      '..OAAAAAAAAAO.',
      '.OOBBBBBBBSSO.',
      '.OOOOOOOOOOOO.',
      '..............',
    ],
    queen: [
      '.O...O..O...O.',
      'OAO.OHOOHA.OAO',
      'OBO.OHBBO..OBO',
      '.OBOOHBBSOOBO.',
      '..OHBBBBBBBO..',
      '..OAAAAAAAAO..',
      '...OHBBBSSO...',
      '...OHBBSSSO...',
      '..OHBBBBSSSO..',
      '..OAAAAAAAAO..',
      '.OOHBBBBBBSSO.',
      '.OBBBBBBBBSSO.',
      '.OOOOOOOOOOOO.',
      '..............',
    ],
    king: [
      '......OO......',
      '....OOAAOO....',
      '......OO......',
      '..OO.OAAO.OO..',
      '.OHHOOHHOOHHO.',
      '.OHBBHBBHBBBO.',
      '.OOBBBBBBBSOO.',
      '..OAAAAAAAAO..',
      '...OHBBBSSO...',
      '..OHBBBBSSSO..',
      '..OAAAAAAAAO..',
      '.OOHBBBBBBSSO.',
      '.OOOOOOOOOOOO.',
      '..............',
    ],
    joker: [
      '.OO........OO.',
      'OAAO.OOOO.OAAO',
      '.OOBOHHHHOBOO.',
      '...OHBBBBBHO..',
      '...OOBOOBOSO..',
      '...OHBBBBBSO..',
      '..OOOBAAABOOO.',
      '...OHBBBBBHO..',
      '..OHABBBBBAHO.',
      '..OHBBSSSSBHO.',
      '..OAAAAAAAAAO.',
      '.OOHBBBBBBSSOO',
      '.OOOOOOOOOOOOO',
      '..............',
    ],
    palach: [
      '....OOOOOO....',
      '...OHBBBBHO...',
      '..OHBBBBBBHO..',
      '..OOBOOBOOSO..',
      '..OHBBBBBBHO..',
      '..OAAAAAAAAO..',
      '.OOHBBBBBBSSO.',
      'OAAOHBBBBHOAAO',
      'OAAOHBBBBHOAAO',
      '..OOHBBBBSSOO.',
      '..OAAAAAAAAAO.',
      '.OOBBBBBBBBSSO',
      '.OOOOOOOOOOOOO',
      '..............',
    ],
    cyber: [
      '...OOOOOOOO...',
      '..OHBBBBBBHO..',
      '.OHBAAAAAAABHO',
      '.OBOAAAAAAOBO.',
      '.OHBBBBBBBBHO.',
      '..OOHBBBBSSOO.',
      '.OAAOBBBBBOAAO',
      '..OOHBBBBSSOO.',
      '..OHBBSSSSBHO.',
      '..OAAAAAAAAAO.',
      '.OOHBBBBBBSSOO',
      '.OBBBBBBBBBSSO',
      '.OOOOOOOOOOOOO',
      '..............',
    ],
    archbishop: [
      '......OO......',
      '.....OAAO.....',
      '....OOAAOO....',
      '...OHHBOBSO...',
      '..OHBBOBSSSO..',
      '..OHBOBBSSSO..',
      '...OHBBBSSO...',
      '....OAAAOO....',
      '...OHHBBOOO...',
      '..OHOHBBSSO...',
      '..OOOHBBSSO...',
      '...OHBBBBSSO..',
      '..OAAAAAAAAO..',
      '..OOOOOOOOOO..',
    ],
    chancellor: [
      '.OOO.OOO.OOO..',
      '.OHO.OHO.OBO..',
      '.OHOOOBOOOSO..',
      '.OHBBBBBSSSO..',
      '..OAAAAAAAO...',
      '...OHHBSSO....',
      '..OHOBBBSSO...',
      '.OHBBBBBSSO...',
      '.OHBSOOBSSO...',
      '..OOO.HBSSO...',
      '....OHBBBSSO..',
      '..OHHBBBBSSO..',
      '.OAAAAAAAAAAO.',
      '.OOOOOOOOOOOO.',
    ],
    superknight: [
      '....OO..OO....',
      '...OHBOOHBO...',
      '...OHHBBBSSOO.',
      '..OHOBBBAASSO.',
      '.OHHBBBOBSSO..',
      'OHBBBBOHBSSSO.',
      'OAAOOOHBBSSO..',
      '.OO.OHHBSSSSO.',
      '...OHHBSSSSO..',
      '...OHBAABSSO..',
      '...OHAABBBSSO.',
      '..OHHBBBBBSSO.',
      '.OAAAAAAAAAAO.',
      '.OOOOOOOOOOOO.',
    ],
    rose: [
      '.....OOOO.....',
      '..OOOHAASOOO..',
      '.OHABOHHOBASO.',
      '.OABOAAAAOBSO.',
      '..OBOAHHAOSO..',
      '.OHAOAHBAOASO.',
      '.OHABOAAOBASO.',
      '..OOHBBBBSOO..',
      '...OOSSSSOO...',
      '.OOO.OHSO.OOO.',
      '.OHBOOHBOOBSO.',
      '..OHHBBBBSSO..',
      '..OAAAAAAAAO..',
      '..OOOOOOOOOO..',
    ],
    unicorn: [
      '.O......OO....',
      '.OAO...OHO....',
      '..OAO.OHHBOO..',
      '...OAOHBBBSSO.',
      '...OHHOBBSSO..',
      '..OHBBBBBSSSO.',
      '.OHBBBBOBSSO..',
      '.OBAAOOBBSSSO.',
      '..OOO.OHBSSO..',
      '.....OHBSSSO..',
      '....OHHBBSSO..',
      '...OHBBBBBSSO.',
      '..OAAAAAAAAAO.',
      '..OOOOOOOOOOO.',
    ],
    wfa: [
      '....OO..OO....',
      '...OHHOOHBO...',
      '..OHBBBBSSSO..',
      '.OHHBAAAABSSO.',
      '.OHBOHBBHOBSO.',
      '.OHBOBBBBOSSO.',
      '.OHBOOBBOOSSO.',
      '.OBOAOBBOAOSO.',
      '.OOOAOHBOAOOO.',
      '...OOOHBOOO...',
      '.....OHBSOO...',
      '...OHHBBSBSO..',
      '..OAAAAAAAAO..',
      '..OOOOOOOOOO..',
    ],
  };

  function createSpriteCanvas(pieceId, palette) {
    const rows = SPRITES[pieceId];
    const c = document.createElement('canvas');
    c.width = 14;
    c.height = 14;
    const g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        g.fillStyle = palette[ch] || '#fff';
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  const PIECE_COLORS = [
    { id: 'classic', name: 'КЛАССИКА', cost: 0,   B: '#f2e8d5', H: '#ffffff', S: '#baa8c9', A: null },
    { id: 'gold',    name: 'ЗОЛОТО',   cost: 85000, B: '#ffd452', H: '#fff6b0', S: '#b87414', A: '#ff2e93' },
    { id: 'neon',    name: 'НЕОН',     cost: 175000, B: '#19f0e8', H: '#b8fffb', S: '#0f7f8c', A: '#ffe24a' },
    { id: 'crimson', name: 'ОГОНЬ',    cost: 325000, B: '#ff5268', H: '#ffb8c2', S: '#8f1b32', A: '#ffe24a' },
    { id: 'emerald', name: 'ИЗУМРУД',  cost: 550000, B: '#4eff8b', H: '#c9ffdc', S: '#1a8244', A: '#19f0e8' },
    { id: 'violet',  name: 'ФИОЛЕТ',   cost: 980000, B: '#b97aff', H: '#ebd4ff', S: '#55298a', A: '#ff2e93' },
    { id: 'frost', name: 'ЛЕДНИК', cost: 1250000, B: '#75d8ff', H: '#f6ffff', S: '#3150df', A: '#ff65d2' },
    { id: 'obsidian', name: 'ОБСИДИАН', cost: 2200000, B: '#7042ae', H: '#e5caff', S: '#301f53', A: '#ffb73a' },
  ];
  const PIECE_HATS = [
    { id: 'none',   name: 'НЕТ',    cost: 0 },
    { id: 'cap',    name: 'КЕПКА',  cost: 50000 },
    { id: 'shades', name: 'ОЧКИ',   cost: 120000 },
    { id: 'crown',  name: 'КОРОНА', cost: 450000 },
    { id: 'halo',   name: 'НИМБ',   cost: 800000 },
  ];
  const CUSTOM_KEY = 'chess_1007_custom_v1';
  let customColorIdx = 0;
  let customHatIdx = 0;
  let equippedColorIdx = 0;
  let equippedHatIdx = 0;
  let unlockedColors = new Set(['classic']);
  let unlockedHats = new Set(['none']);
  let bankCoins = 0;
  try {
    const sc = JSON.parse(localStorage.getItem(CUSTOM_KEY) || 'null');
    if (sc) {
      if (Array.isArray(sc.unlockedColors)) sc.unlockedColors.forEach(id => unlockedColors.add(id));
      if (Array.isArray(sc.unlockedHats)) sc.unlockedHats.forEach(id => unlockedHats.add(id));
      if (typeof sc.coins === 'number' && sc.coins >= 0) bankCoins = Math.floor(sc.coins);
      if (typeof sc.colorIdx === 'number') {
        customColorIdx = equippedColorIdx = unlockedColors.has(PIECE_COLORS[sc.colorIdx % PIECE_COLORS.length].id)
          ? sc.colorIdx % PIECE_COLORS.length : 0;
      }
      if (typeof sc.hatIdx === 'number') {
        customHatIdx = equippedHatIdx = unlockedHats.has(PIECE_HATS[sc.hatIdx % PIECE_HATS.length].id)
          ? sc.hatIdx % PIECE_HATS.length : 0;
      }
    }
  } catch {}
  function saveCustom() {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify({
        colorIdx: equippedColorIdx,
        hatIdx: equippedHatIdx,
        unlockedColors: [...unlockedColors],
        unlockedHats: [...unlockedHats],
        coins: bankCoins,
        mask: selectedMask,
        weapon: selectedWeapon,
        ability: selectedAbility,
        startLocation,
      }));
    } catch {}
  }
  function addCoins(n) {
    if (!n || n <= 0 || coop) return;
    bankCoins += Math.round(n);
    saveCustom();
  }

  function rebuildWhiteSprites() {
    const skin = PIECE_COLORS[customColorIdx] || PIECE_COLORS[0];
    for (const p of PIECES) {
      WHITE_SPRITES[p.id] = createSpriteCanvas(p.id, {
        O: '#09030f',
        B: skin.B,
        H: skin.H,
        S: skin.S,
        A: skin.A || p.accent,
      });
    }
  }

  function drawPieceHat(g, x, y, size) {
    const hat = PIECE_HATS[customHatIdx]?.id || 'none';
    if (hat === 'none') return;
    const s = size / 14;
    g.save();
    if (hat === 'crown') {
      g.fillStyle = '#09030f';
      g.fillRect(Math.round(x + 2 * s), Math.round(y - 2 * s), Math.round(10 * s), Math.round(4 * s));
      g.fillStyle = '#ffe24a';
      g.fillRect(Math.round(x + 3 * s), Math.round(y - 1 * s), Math.round(8 * s), Math.round(2 * s));
      g.fillRect(Math.round(x + 3 * s), Math.round(y - 3 * s), Math.round(2 * s), Math.round(2 * s));
      g.fillRect(Math.round(x + 6 * s), Math.round(y - 3 * s), Math.round(2 * s), Math.round(2 * s));
      g.fillRect(Math.round(x + 9 * s), Math.round(y - 3 * s), Math.round(2 * s), Math.round(2 * s));
    } else if (hat === 'cap') {
      g.fillStyle = '#09030f';
      g.fillRect(Math.round(x + 2 * s), Math.round(y - 1 * s), Math.round(11 * s), Math.round(3 * s));
      g.fillStyle = '#ff2e93';
      g.fillRect(Math.round(x + 3 * s), Math.round(y - 2 * s), Math.round(7 * s), Math.round(3 * s));
      g.fillRect(Math.round(x + 8 * s), Math.round(y), Math.round(5 * s), Math.round(2 * s));
    } else if (hat === 'shades') {
      g.fillStyle = '#09030f';
      g.fillRect(Math.round(x + 3 * s), Math.round(y + 4 * s), Math.round(8 * s), Math.round(3 * s));
      g.fillStyle = '#19f0e8';
      g.fillRect(Math.round(x + 4 * s), Math.round(y + 5 * s), Math.round(2 * s), Math.round(1 * s));
      g.fillRect(Math.round(x + 8 * s), Math.round(y + 5 * s), Math.round(2 * s), Math.round(1 * s));
    } else if (hat === 'halo') {
      g.strokeStyle = '#ffe24a';
      g.lineWidth = Math.max(1, s * 0.9);
      g.beginPath();
      g.ellipse(x + 7 * s, y - 1 * s, 5 * s, 1.8 * s, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }

  const WHITE_SPRITES = {};
  const BLACK_SPRITES = {};
  const FLASH_SPRITES = {};
  rebuildWhiteSprites();
  for (const p of PIECES) {
    BLACK_SPRITES[p.id] = createSpriteCanvas(p.id, {
      O: '#07020c',
      B: '#2d1c3d',
      H: '#5d3e75',
      S: '#180c24',
      A: p.id === 'queen' ? '#ff2e93' : p.id === 'king' ? '#ffe24a' : '#ff3b4e',
    });
    FLASH_SPRITES[p.id] = createSpriteCanvas(p.id, {
      O: '#ffffff',
      B: '#ffffff',
      H: '#fff9b0',
      S: '#ffd1dc',
      A: '#ffffff',
    });
  }

  // Detailed handcrafted pixel-art weapon sprites (Gungeon / Hotline Miami style!)
  // '.' empty, 'O' outline, 'M' dark metal, 'L' light metal, 'W' wood/grip, 'A' accent, 'H' bright highlight
  const WEAPON_ART = {
    pawn: [
      '....OOOOOOOOOO....',
      '..OOMLLLLLLMMMO...',
      '..OMMAAAAAAAMOO...',
      '..OOMMLLMMMO.OO...',
      '...OOWOMMOO.......',
      '...OWO.OMMO.......',
      '...OWO.OMMO.......',
      '...OOO.OOOO.......',
    ],
    knight: [
      '......OOOOOOOOOOOOOO..',
      '.OOOOOMMLLLLLLLMMLLMO.',
      'OWWWWMMAAMMMLLLLLLLO..',
      'OWWWWOOMWWWWMMOOOOOO..',
      '.OOOO..OWO.OOO........',
      '.......OOO............',
    ],
    bishop: [
      '.............OOOOO..',
      '.OOOOOOOOOO.OHAAHHO.',
      'OMMMLLLLLLMOHAAAAHHO',
      'OMMAAAAAAMMOHAWHHAAO',
      '.OOOOOOOOOO.OHAAHHO.',
      '..OWWO.......OOOOO..',
      '..OOOO..............',
    ],
    rook: [
      '.OOOOOOOOOOOOOOOOOOO..',
      'OMMMLLAAALLLLLMMMLLMO.',
      'OMMAAAALLMMLLLLLLAMMO.',
      'OMMLLLAAALLLLLMMMLLMO.',
      '.OOOMMMOOOOOOMMOOOOO..',
      '..OWWO...OWWO.........',
      '..OOOO...OOOO.........',
    ],
    queen: [
      '...OO..OOOOOOOOOOOOOO.',
      '.OOMMOOMMLLLLLLLMMAAO.',
      'OWWWWMMAAMMMMAAALLLHO.',
      'OWWWWOOMMLLLLLLLMMAAO.',
      '..OOO.OOMMO..OOOOOOOO.',
      '......OWWO............',
      '......OOOO............',
    ],
    king: [
      '.............OOOOOO...',
      '............OHHHHHHO..',
      '.OOOOOOOOOOOHAAWWAAHO.',
      'OWWAAAAWWWWOHAWHHWAHO.',
      '.OOOOOOOOOOOHAAWWAAHO.',
      '............OHHHHHHO..',
      '.............OOOOOO...',
    ],
    joker: [
      '..OOOOOOOOOOOOOO...',
      '.OMMAAAAAAAAAMHHO..',
      'OWWMMLLHHLLMMAWWO..',
      '.OOWOMMLLLLMMOHO...',
      '..OWO..OOOO..OOO...',
      '..OOO..............',
    ],
    palach: [
      '...........OOOOOO..',
      '..........OHAAAAHO.',
      '..........OHAWHAAO.',
      '.OOOOOOOOOOHAAHAAO.',
      'OWWMMMMMMMOHAWHAAO.',
      '.OOOOOOOOOOHAAHAAO.',
      '..........OHAWHAAO.',
      '..........OHAAAAHO.',
      '...........OOOOOO..',
    ],
    cyber: [
      '..OOOOOOOOOOOOOOOOO..',
      '.OMMAAAAALLLMMLLAAHO.',
      'OWWMMLLHHHHLLLLLLHOO.',
      '.OOMMAAAAALLLMMLLAAHO',
      '..OOOWWO..OOOOOOOOO..',
      '....OWWO.............',
      '....OOOO.............',
    ],
  };

  Object.assign(WEAPON_ART, {
    archbishop:['....OOOOOOOO','..OOMAAAAAAO','OOHHOOOOOO..','OMMMMMMMMO..','OOHHOAAAAAAO','.OMO.OOOOOOO','.OOO........'],
    chancellor:['...OOOOOOO....','OOOLLLLLLOOOOO','OMMAAAAAAMHHHO','OOMMMMMMMOOOOO','.OWOOLOOOO....','.OO..OO.......'],
    superknight:['...OO..OOOOO','OOOHAOOMLAAO','OLLLMMMMOOOO','OMMMAAAMLAAO','.OWOOOOOOOOO','OWO.........','OO..........'],
    rose:['......OAO...','...OOOAHAAO.','OOOMMAHOOHAO','OHHLLAAHHAAO','.OMOOOAHAAO.','.OO...OAO...'],
    unicorn:['...OHO........','OOOAAOOOOOOOOO','OLLLAHHHHHHHHA','OMMMAAOOOOOOOO','.OWOOO........','.OO...........'],
    wfa:['...OOOOOOOOOO','OOOMLAAAAAAAO','OHHOMOOOOOOOO','OMMMLLLLLLO..','.OWOMMAAAAO..','.OO.OOOOOOO..']
  });
  function buildWeaponSprite(id, accent) {
    const key = id;
    const rows = WEAPON_ART[key] || WEAPON_ART.pawn;
    const h = rows.length;
    const w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const pal = {
      O: '#09030f',
      M: '#453854',
      L: '#9f94b2',
      W: '#8a5233',
      A: accent,
      H: '#fff6ea',
    };
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (!ch || ch === '.') continue;
        g.fillStyle = pal[ch] || '#fff';
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  const WEAPON_SPRITES = {};
  for (const p of PIECES) {
    WEAPON_SPRITES[p.id] = buildWeaponSprite(p.id, p.accent);
  }

  // ==================== HOTLINE MIAMI FLOOR PALETTES & MAPS ====================
  const PALETTES = [
    { name: 'ЛОББИ', t1: '#351c48', t2: '#251236', wall: '#0c0514', wallTop: '#ff2e93', bg: '#150822' },
    { name: 'ГАЛЕРЕЯ', t1: '#183c47', t2: '#102933', wall: '#071217', wallTop: '#19f0e8', bg: '#0b181f' },
    { name: 'ЗАЛ', t1: '#421933', t2: '#2d1024', wall: '#12040d', wallTop: '#ffe24a', bg: '#1a0714' },
    { name: 'ЛАБИРИНТ', t1: '#1f2d4f', t2: '#141f3a', wall: '#070c18', wallTop: '#ff2e93', bg: '#0d1324' },
    { name: 'КРЫША', t1: '#3c1f2e', t2: '#29131f', wall: '#0d0409', wallTop: '#ff5247', bg: '#170810' },
  ];

  // '#' = wall, '.' = floor, 'P' = player spawn (28x17)
  // Destructible cover: B shelf/desk, S sofa, D bed, F plant, C column,
  // V vent, A speaker, M mixing console. Only . and P are walkable at spawn.
  const LOCATIONS = [
    {
      id: 'house',
      name: 'ДОМ',
      floors: [
        {
          name: 'ГОСТИНАЯ',
          palette: { name: 'ГОСТИНАЯ', t1: '#3b242c', t2: '#2a1820', wall: '#12080d', wallTop: '#ff9a3c', bg: '#180a10' },
          map: [
            '############################',
            '#BBBB..#........F#.........#',
            '#.....F#.........#..BBBB...#',
            '#......#.........#.........#',
            '#......#..SSSS...#...BB....#',
            '#................#.......F.#',
            '#..SS............#.........#',
            '#......#....BB....####..####',
            '#......#...................#',
            '#......#F.P......#.........#',
            '#####..####...####...SSSS..#',
            '#................#.........#',
            '#..........................#',
            '#...................BB.....#',
            '#.SSS.....BBBBB.F#.........#',
            '#................#........F#',
            '############################',
          ],
        },
        {
          name: 'СПАЛЬНИ',
          palette: { name: 'СПАЛЬНИ', t1: '#33223d', t2: '#24162c', wall: '#0e0712', wallTop: '#ff2e93', bg: '#14091b' },
          map: [
            '############################',
            '#........#.DD.....#......F.#',
            '#.DD.....#........#.DD.....#',
            '#........#.....BB.#........#',
            '#........#........#........#',
            '#.......F#........#........#',
            '#####..######..######..#####',
            '#............P.............#',
            '#....BB.............BB.....#',
            '#..........................#',
            '###..######..######..#######',
            '#.....F#........#..........#',
            '#......#........#.......BB.#',
            '#.DD...#.DD.....#..........#',
            '#......#........#..SSSS....#',
            '#......#.......F#..........#',
            '############################',
          ],
        },
        {
          name: 'ПЕНТХАУС',
          palette: { name: 'ПЕНТХАУС', t1: '#42202b', t2: '#2f151e', wall: '#12060a', wallTop: '#ffe24a', bg: '#1a080e' },
          map: [
            '############################',
            '#.....#....#..............F#',
            '#.BB..#....#...BBBB........#',
            '#..........#...............#',
            '#.........F#...............#',
            '#######..###..#######..SSS.#',
            '#...................#......#',
            '#..........SSSSS....#......#',
            '#.BB..#.............#......#',
            '#.....#.............#..BB..#',
            '#.....#######..######......#',
            '#...........#..............#',
            '#....P......#..............#',
            '#.......BB..#..SSS..#......#',
            '#...................#F.....#',
            '#F..................#......#',
            '############################',
          ],
        },
      ],
    },
    {
      id: 'hotel',
      name: 'ОТЕЛЬ',
      floors: [
        {
          name: 'ЛОББИ',
          palette: PALETTES[0],
          map: [
            '############################',
            '#........#........#........#',
            '#..BBB...#........#...BBB..#',
            '#..........................#',
            '#.........FBBBBBBF.........#',
            '#####..###........###..#####',
            '#..........................#',
            '#.....CC............CC.....#',
            '#.....CC............CC.....#',
            '#.........C......C.........#',
            '#.SS....................SS.#',
            '#..........................#',
            '#.....CC.....P......CC.....#',
            '#.....CC............CC.....#',
            '#..........................#',
            '#F........................F#',
            '############################',
          ],
        },
        {
          name: 'ГАЛЕРЕЯ',
          palette: PALETTES[1],
          map: [
            '############################',
            '#.DD..#...DD.##.DD...#.DD..#',
            '#.....#......##......#.....#',
            '#.....#......##......#.....#',
            '#.....#......##......#.....#',
            '####..#..####..####..#..####',
            '#..........................#',
            '#..........................#',
            '#F..P...C...C..C...C......F#',
            '#..........................#',
            '#..........................#',
            '####..#..####..####..#..####',
            '#.....#......##......#.....#',
            '#.....#......##......#.....#',
            '#.DD..#...DD.##.DD...#.DD..#',
            '#.....#......##......#.....#',
            '############################',
          ],
        },
        {
          name: 'КРЫША',
          palette: PALETTES[4],
          map: [
            '############################',
            '#..........................#',
            '#.......#..........#.......#',
            '#..VVV..#..........#..VVV..#',
            '#..VVV..#..######..#..VVV..#',
            '#.......#..........#.......#',
            '#.......#..........#.......#',
            '#..........................#',
            '#....VV....C.P..C....VV....#',
            '#..........................#',
            '#.......#..........#.......#',
            '#.......#..........#.......#',
            '#..VVV..#..######..#..VVV..#',
            '#..VVV..#..........#..VVV..#',
            '#.......#..........#.......#',
            '#..........................#',
            '############################',
          ],
        },
      ],
    },
    {
      id: 'club',
      name: 'КЛУБ',
      floors: [
        {
          name: 'ТАНЦПОЛ',
          palette: PALETTES[3],
          map: [
            '############################',
            '#....#................#....#',
            '#....#................#....#',
            '#....#..AA.MMMMMM.AA..#....#',
            '#....#..AA........AA..#....#',
            '#.SS....................SS.#',
            '#..........................#',
            '#....#................#....#',
            '#....#..A..........A..#....#',
            '#....#................#....#',
            '#............P.............#',
            '#.SS....................SS.#',
            '#....#..AA........AA..#....#',
            '#....#..AA........AA..#....#',
            '#....#................#....#',
            '#....#................#....#',
            '############################',
          ],
        },
        {
          name: 'VIP-ЗОНА',
          palette: PALETTES[2],
          map: [
            '############################',
            '#F.......#........#.......F#',
            '#..SSSS..#........#..SSSS..#',
            '#........#...AA...#........#',
            '#..........................#',
            '#.......A..........A.......#',
            '####..####........####..####',
            '#...........MMMM...........#',
            '#.....P.....MMMM...........#',
            '#..........................#',
            '####..####........####..####',
            '#.......A..........A.......#',
            '#............AA............#',
            '#........#........#........#',
            '#..SSSS..#........#..SSSS..#',
            '#F.......#........#.......F#',
            '############################',
          ],
        },
        {
          name: 'СЦЕНА',
          palette: { name: 'СЦЕНА', t1: '#1a2d4f', t2: '#121f38', wall: '#060c18', wallTop: '#19f0e8', bg: '#0b1426' },
          map: [
            '############################',
            '#..........................#',
            '#..........................#',
            '#..........................#',
            '#######.AA.MMMMMM.AA.#######',
            '#.....#.AA........AA.#.....#',
            '#.....#..............#.....#',
            '#..A..#..............#..A..#',
            '#..A..#..............#..A..#',
            '#.........AA....AA.........#',
            '#..........................#',
            '#..#####............#####..#',
            '#............AA............#',
            '#...........P..............#',
            '#..SSSS..............SSSS..#',
            '#..........................#',
            '############################',
          ],
        },
        {
          name: 'VIP-ЗАЛ',
          palette: { name: 'VIP-ЗАЛ', t1: '#2e1648', t2: '#1b0d2c', wall: '#0c0517', wallTop: '#ffe24a', bg: '#12071f' },
          map: [
            '############################',
            '#F..BBBB...MMMMMM...BBBB..F#',
            '#..........................#',
            '#..SSS..##........##..SSS..#',
            '#.......#...AAAA...#.......#',
            '#..C....#..........#....C..#',
            '#...#...#..SSSSSS..#...#...#',
            '#...#..................#...#',
            '#...#...#...P..#...#...#...#',
            '#...#...#......#...#...#...#',
            '#...#..................#...#',
            '#..C....#..SSSSSS..#....C..#',
            '#..A....#..........#....A..#',
            '#..SSS..##..####..##..SSS..#',
            '#..........................#',
            '#F..MMMM...BB..BB...MMMM..F#',
            '############################',
          ],
        },
      ],
    },
  ];
  const LOCATION_MAP = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

  // ==================== AUDIO + REAL MP3 TRACKS + SYNTHWAVE FALLBACK ====================
  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.beatStep = 0;
      this.beatTimer = 0;
      this.tracks = ['audio/track1.mp3', 'audio/track2.mp3', 'audio/track3.mp3', 'audio/tempo.mp3'];
      this.mp3Failed = false;
      this.bgm = null;
      this.currentTrack = -1;
      this.fullScreamAudio = null;
      this.initBgm();
    }

    preloadScreams() {
      if (this.fullScreamAudio) return;
      try {
        this.fullScreamAudio = new Audio('audio/scream_full.mp3');
        this.fullScreamAudio.preload = 'auto';
        this.fullScreamAudio.volume = 0.30; // Quiet background layer — never ducks the music!
      } catch {
        this.fullScreamAudio = null;
      }
    }

    playFullScream() {
      if (this.muted || !settings.sfx) return;
      if (!this.fullScreamAudio) this.preloadScreams();
      if (!this.fullScreamAudio) return;
      try {
        this.fullScreamAudio.currentTime = 0;
        this.fullScreamAudio.volume = 0.30;
        this.fullScreamAudio.play().catch(() => {});
      } catch {}
    }

    initBgm() {
      try {
        this.bgm = new Audio();
        this.bgm.preload = 'none';
        this.bgm.volume = 0.55;
        this.bgm.addEventListener('ended', () => {
          if (settings.music && !this.muted && this.musicScene() !== 'silent') {
            const next = this.musicScene() === 'menu' ? 0 : this.currentTrack === 1 ? 2 : 1;
            this.playTrack(next);
          }
        });
        this.bgm.addEventListener('error', () => {
          this.mp3Failed = true;
        });
      } catch {
        this.bgm = null;
        this.mp3Failed = true;
      }
    }

    playTrack(idx) {
      if (!this.bgm || this.mp3Failed) return;
      const target = idx % this.tracks.length;
      if (this.currentTrack !== target || !this.bgm.src) {
        this.currentTrack = target;
        this.bgm.src = this.tracks[target];
      }
      if (settings.music && !this.muted) {
        this.bgm.play().catch(() => {});
      }
    }

    musicScene() {
      if (state === 'cutscene' || document.hidden) return 'silent';
      if (['menu', 'archive', 'loadout'].includes(state) ||
          (state === 'upgrade' && upgradeSource !== 'battle')) return 'menu';
      return 'game';
    }

    syncMusic() {
      if (!this.bgm) return;
      const scene = this.musicScene();
      this.lastMusicScene = scene;
      if (this.muted || !settings.music || scene === 'silent') {
        this.bgm.pause();
        return;
      }
      const target = scene === 'menu' ? 0 : 1 + (settings.track % 2);
      this.playTrack(target);
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.preloadScreams();
      this.syncMusic();
    }

    toggleMute() {
      this.muted = !this.muted;
      this.syncMusic();
      return this.muted;
    }

    tone(type, f1, f2, dur, peak = 0.08, delay = 0) {
      if (this.muted || !settings.sfx || !this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(25, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.01);
    }

    noise(dur, peak = 0.08, freq = 1100) {
      if (this.muted || !settings.sfx || !this.ctx) return;
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f);
      f.connect(g);
      g.connect(this.ctx.destination);
      s.start(t);
    }

    // Use real MP3 playlist when track 0-2 is active; fallback to synthwave on track 3 or error
    tickBeat(dt, active, trackIdx = 0) {
      if (this.muted || !settings.music || !active) return;
      const useMp3 = this.bgm && !this.mp3Failed;
      if (useMp3) {
        if (this.bgm.paused) this.syncMusic();
        return;
      }
      if (!this.ctx) return;

      const track = trackIdx % 3;
      const stepDur = track === 0 ? 0.118 : track === 1 ? 0.113 : 0.108; // ~127-139 BPM 16th notes
      this.beatTimer -= dt;
      if (this.beatTimer > 0) return;
      this.beatTimer = stepDur;

      const step = this.beatStep % 32;
      const bar = Math.floor(step / 16);
      this.beatStep++;

      // Track basslines (MIDI-like Hz)
      const bassTracks = [
        // Track 0: NEON PULSE (A minor / F / G / E)
        [55, 55, 110, 55, 55, 55, 110, 55, 43.65, 43.65, 87.3, 43.65, 49, 49, 98, 49,
         55, 55, 110, 55, 55, 55, 110, 55, 65.4, 65.4, 130.8, 65.4, 61.7, 61.7, 123.5, 61.7],
        // Track 1: NIGHT DRIVE (E minor pulsing octave bass)
        [41.2, 82.4, 41.2, 82.4, 41.2, 82.4, 41.2, 82.4, 49, 98, 49, 98, 49, 98, 49, 98,
         36.7, 73.4, 36.7, 73.4, 36.7, 73.4, 36.7, 73.4, 43.65, 87.3, 43.65, 87.3, 46.25, 92.5, 46.25, 92.5],
        // Track 2: CHECKMATE 1989 (D minor aggressive)
        [36.7, 36.7, 73.4, 36.7, 73.4, 36.7, 82.4, 36.7, 43.65, 43.65, 87.3, 43.65, 46.25, 46.25, 92.5, 46.25,
         36.7, 36.7, 73.4, 36.7, 73.4, 36.7, 87.3, 36.7, 41.2, 41.2, 82.4, 41.2, 49, 49, 98, 49],
      ];

      // Neon arpeggio lead patterns
      const leadTracks = [
        [220, 0, 261.6, 329.6, 220, 0, 392, 329.6, 174.6, 0, 220, 261.6, 196, 0, 246.9, 293.7,
         220, 0, 261.6, 329.6, 440, 0, 392, 329.6, 261.6, 0, 329.6, 392, 246.9, 0, 293.7, 329.6],
        [329.6, 0, 392, 0, 493.9, 0, 392, 329.6, 293.7, 0, 392, 0, 440, 0, 392, 293.7,
         261.6, 0, 329.6, 0, 392, 0, 329.6, 261.6, 293.7, 0, 349.2, 0, 392, 349.2, 329.6, 0],
        [293.7, 349.2, 440, 0, 587.3, 0, 440, 349.2, 349.2, 440, 523.3, 0, 466.2, 440, 349.2, 0,
         293.7, 349.2, 440, 0, 587.3, 659.3, 587.3, 440, 329.6, 392, 493.9, 0, 440, 392, 329.6, 0],
      ];

      // Driving sawtooth bass (louder Hotline Miami punch!)
      const bFreq = bassTracks[track][step];
      this.tone('sawtooth', bFreq, bFreq * 0.99, stepDur * 0.88, 0.082);

      // Punchy 4-on-the-floor kick
      if (step % 4 === 0) {
        this.tone('sine', 150, 38, 0.12, 0.16);
      }

      // Gated retro snare on 4 & 12
      if (step % 8 === 4) {
        this.noise(0.11, 0.115, 2200);
        this.tone('triangle', 210, 95, 0.07, 0.075);
      }

      // Crisp off-beat hi-hat
      if (step % 2 === 1) {
        this.noise(0.028, step % 4 === 2 ? 0.055 : 0.036, 6200);
      }

      // Arpeggiated synthwave lead
      const lFreq = leadTracks[track][step];
      if (lFreq > 0) {
        this.tone(track === 1 ? 'square' : 'triangle', lFreq, lFreq, stepDur * 0.95, 0.062);
      }

      // Warm sustained pad chord at the start of each bar
      if (step % 16 === 0) {
        const root = bar === 0 ? (track === 0 ? 110 : track === 1 ? 82.4 : 73.4) : (track === 0 ? 87.3 : track === 1 ? 98 : 87.3);
        this.tone('sawtooth', root * 2, root * 2, stepDur * 14, 0.022);
        this.tone('sawtooth', root * 2.4, root * 2.4, stepDur * 14, 0.018);
      }
    }

    shoot(id) {
      if (id === 'pawn') { this.tone('square', 460, 140, 0.055, 0.045); }
      else if (id === 'knight') { this.noise(0.11, 0.11, 1400); this.tone('sawtooth', 190, 55, 0.09, 0.06); }
      else if (id === 'bishop') { this.tone('triangle', 880, 320, 0.11, 0.055); }
      else if (id === 'rook') { this.noise(0.15, 0.13, 620); this.tone('square', 130, 40, 0.15, 0.075); }
      else if (id === 'queen') { this.tone('sawtooth', 620, 260, 0.07, 0.042); }
      else { this.tone('triangle', 320, 540, 0.12, 0.06); }
    }

    kill(combo) {
      const b = Math.min(combo, 10) * 32;
      this.noise(0.12, 0.1, 1800);
      this.tone('square', 220 + b, 90, 0.09, 0.065);
    }

    hit() { this.tone('triangle', 260, 110, 0.04, 0.04); }
    switch() { this.tone('square', 520, 680, 0.04, 0.045); }
    restart() { this.tone('sawtooth', 180, 620, 0.12, 0.06); }
    hurt() { this.noise(0.2, 0.14, 520); this.tone('sawtooth', 160, 45, 0.22, 0.09); }
    defeat() {
      // Dramatic tape power-down + shattering defeat chord
      this.noise(0.35, 0.16, 900);
      this.tone('sawtooth', 260, 48, 0.55, 0.12, 0);
      this.tone('square', 195, 36, 0.72, 0.09, 0.18);
      this.tone('triangle', 130, 28, 0.9, 0.11, 0.36);
    }
    heartbeat() {
      this.tone('sine', 68, 34, 0.11, 0.09, 0);
      this.tone('sine', 60, 30, 0.12, 0.075, 0.17);
    }
    clear() {
      this.tone('square', 330, 330, 0.1, 0.06, 0);
      this.tone('square', 440, 440, 0.1, 0.06, 0.09);
      this.tone('square', 659, 659, 0.24, 0.07, 0.18);
    }
    ability() { this.tone('sawtooth', 260, 880, 0.16, 0.07); }
    slam() { this.noise(0.18, 0.14, 480); this.tone('sine', 120, 34, 0.2, 0.12); }
    reloadStart() { this.noise(0.06, 0.08, 2600); this.tone('triangle', 420, 180, 0.07, 0.07); }
    reloadDone() { this.noise(0.05, 0.09, 3400); this.tone('square', 280, 520, 0.06, 0.06, 0); this.tone('square', 520, 740, 0.07, 0.07, 0.07); }
    scream(pieceType = 'pawn', isBoss = false) {
      if (this.muted || !settings.sfx || !this.ctx) return;
      // Full 13-second scream is handled separately on 1 piece during floors 25-100!
      const t = this.ctx.currentTime;
      let fStart = 680;
      let fEnd = 210;
      let dur = 0.30;
      if (isBoss) { fStart = 720; fEnd = 105; dur = 0.68; }
      else if (pieceType === 'queen' || pieceType === 'rose') { fStart = 940; fEnd = 290; dur = 0.45; }
      else if (pieceType === 'rook' || pieceType === 'king' || pieceType === 'chancellor') { fStart = 360; fEnd = 92; dur = 0.42; }
      else if (pieceType === 'knight' || pieceType === 'bishop' || pieceType === 'superknight' || pieceType === 'archbishop') { fStart = 590; fEnd = 155; dur = 0.36; }
      fStart *= (0.9 + Math.random() * 0.22);

      // Vocal cord sawtooth + harmonic + breathy bandpass noise scream
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(fStart, t);
      o1.frequency.exponentialRampToValueAtTime(Math.max(45, fEnd), t + dur);
      o2.frequency.setValueAtTime(fStart * 1.48, t);
      o2.frequency.exponentialRampToValueAtTime(Math.max(55, fEnd * 1.32), t + dur);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(14 + Math.random() * 6, t);
      lfoG.gain.setValueAtTime(isBoss ? 36 : 24, t);
      lfo.connect(lfoG);
      lfoG.connect(o1.frequency);

      filt.type = 'bandpass';
      filt.Q.setValueAtTime(2.6, t);
      filt.frequency.setValueAtTime(fStart * 1.6, t);
      filt.frequency.exponentialRampToValueAtTime(Math.max(240, fEnd * 1.9), t + dur);

      const peak = isBoss ? 0.13 : 0.082;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.02);
      g.gain.setValueAtTime(peak * 0.85, t + dur * 0.38);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      o1.connect(filt);
      o2.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);

      o1.start(t); o2.start(t); lfo.start(t);
      o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
      // Breathy throat rasp layer
      this.noise(dur * 0.72, isBoss ? 0.095 : 0.055, isBoss ? 1400 : 1950);
    }
    breath(intensity = 0.7) {
      if (this.muted || !settings.sfx || !this.ctx) return;
      const lvl = clamp(intensity, 0.25, 1.0);
      const t = this.ctx.currentTime;
      const makePhase = (offset, dur, f1, f2, peak) => {
        const len = Math.max(64, Math.floor(this.ctx.sampleRate * dur));
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.Q.setValueAtTime(1.8, t + offset);
        filt.frequency.setValueAtTime(f1, t + offset);
        filt.frequency.exponentialRampToValueAtTime(f2, t + offset + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.linearRampToValueAtTime(peak, t + offset + dur * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);
        src.connect(filt);
        filt.connect(g);
        g.connect(this.ctx.destination);
        src.start(t + offset);
      };
      // Inhale (rising airy hiss) + exhale (deeper heavy sigh)
      const inDur = 0.24 + (1 - lvl) * 0.14;
      const exDur = 0.30 + (1 - lvl) * 0.16;
      makePhase(0, inDur, 460, 960, 0.045 + lvl * 0.055);
      makePhase(inDur + 0.05, exDur, 860, 320, 0.05 + lvl * 0.065);
    }
  }

  // ==================== DOM & CANVASES ====================
  const screenCanvas = document.getElementById('gameCanvas');
  const sctx = screenCanvas.getContext('2d');

  // Offscreen crisp pixel canvas
  const lowCanvas = document.createElement('canvas');
  lowCanvas.width = LOW_W;
  lowCanvas.height = LOW_H;
  const ctx = lowCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Static floor tile cache (1 drawImage instead of 1428 fillRects per frame!)
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = MAP_W;
  mapCanvas.height = MAP_H;
  const mctx = mapCanvas.getContext('2d');
  mctx.imageSmoothingEnabled = false;

  // Smart BFS flow-field distance map for enemy wall-avoidance pathfinding
  let flowDist = new Int16Array(MAP_COLS * MAP_ROWS);
  let lastFlowTx = -1;
  let lastFlowTy = -1;
  const bfsQueue = new Int16Array(MAP_COLS * MAP_ROWS);
  const wallHp = new Uint8Array(MAP_COLS * MAP_ROWS);
  const destroyedWalls = new Uint8Array(MAP_COLS * MAP_ROWS);
  const WALL_MAX_HP = 10;

  // Draw scenery once per floor, including the surface under destructible props.
  function drawFloorTile(tx, ty) {
    const x = tx * TILE, y = ty * TILE;
    const variant = (floorNum - 1) % 3;
    function rect(color, dx, dy, w, h) {
      mctx.fillStyle = color;
      mctx.fillRect(x + dx, y + dy, w, h);
    }
    if (selectedLocation === 'house') {
      const wood = ['#4a2925','#432427','#52302a','#452626'];
      for (let i = 0; i < 3; i++) {
        rect(wood[(tx + ty * 3 + i) % 4], 0, i * 8, 24, 8);
        rect('#30191e', 0, i * 8, 24, 1);
        rect('#321920', ((i + ty) % 2) * 12, i * 8, 1, 8);
        rect('#64392d', (tx * 7 + i * 3) % 16, i * 8 + 3, 7, 1);
      }
      const [left,top,right,bottom] = [[9,5,15,9],[8,7,19,9],[8,6,18,9]][variant];
      if (tx >= left && tx <= right && ty >= top && ty <= bottom) {
        rect('#581d37',0,0,24,24);
        for (let i = 0; i < 5; i++) {
          const w = 1 + 2 * Math.min(i,4-i);
          rect('#80374a',12-w,5+i*3,w*2,3);
        }
        for (const pad of [1,4]) {
          if (tx === left) rect('#b8704d',pad,0,1,24);
          if (tx === right) rect('#b8704d',23-pad,0,1,24);
          if (ty === top) rect('#b8704d',0,pad,24,1);
          if (ty === bottom) rect('#b8704d',0,23-pad,24,1);
        }
      }
    } else if (selectedLocation === 'hotel') {
      const roof = variant === 2;
      rect(roof ? '#192839' : '#282034',0,0,24,24);
      rect(roof ? '#28384c' : (tx+ty)%2 ? '#504355' : '#43384b',1,1,23,23);
      rect(roof ? '#415166' : '#655468',2,1,21,1);
      rect('#9d835a',0,0,3,3);
      const lane = variant === 0 ? tx : ty;
      const start = variant === 0 ? 12 : 7;
      if (!roof && lane >= start && lane < start + 3 + (variant === 0 ? 1 : 0)) {
        rect('#641c37',0,0,24,24);
        rect('#833047',9,9,6,6);
        rect('#b36c4c',11,11,2,2);
        for (const pad of [1,5]) {
          if (variant === 0 && (tx === 12 || tx === 15)) rect('#ce995d',tx === 12 ? pad : 23-pad,0,2,24);
          if (variant === 1 && (ty === 7 || ty === 9)) rect('#ce995d',0,ty === 7 ? pad : 23-pad,24,2);
        }
      }
      if (roof && (tx === 1 || tx === 26 || ty === 1 || ty === 15)) {
        for (let k = 0; k < 4; k++) rect('#af7836',k*6,3,3,4);
      }
    } else {
      const colors = ['#42205f','#163f60','#631b55','#262664','#163953'];
      const lit = tx >= 7 && tx <= 20 && ty >= 4 && ty <= 12;
      const tone = colors[(tx * 3 + ty * 7 + tx * ty + variant) % colors.length];
      rect('#0c0c25',0,0,24,24);
      rect(lit ? tone : palette.t2,1,1,22,22);
      rect(lit ? '#ffffff21' : '#ffffff0d',2,2,20,1);
      if (tx === 6 || tx === 21) rect('#15849c',10,0,2,24);
      if (ty === 3 || ty === 13) rect('#af257b',0,11,24,2);
    }
  }

  function drawObstacle(tx, ty, tile) {
    const x = tx * TILE, y = ty * TILE;
    const box = (color, dx, dy, w, h) => {
      mctx.fillStyle = color;
      mctx.fillRect(x + dx, y + dy, w, h);
    };
    const ink = '#100b1c';
    const accent = selectedLocation === 'hotel' ? '#f1c883' : palette.wallTop;
    box(ink,0,0,24,24);
    switch (tile) {
      case '#': {
        const wall = selectedLocation === 'house' ? '#7a4132' : selectedLocation === 'hotel' ? '#5a4351' : '#39235b';
        box(wall,0,1,24,18);
        box(palette.wall,1,4,22,12);
        box(accent,0,1,24,2);
        box('#ffffff19',2,5,20,9);
        if (selectedLocation === 'club') box('#167897',2,17,20,1);
        break;
      }
      case 'B': // shelves and reception counters
        box('#885237',0,1,24,19);
        box('#c78c57',0,2,24,2);
        box('#48242a',1,6,22,11);
        if (selectedLocation === 'house') {
          ['#bb5156','#d9a752','#46988d','#7d5283','#c48349'].forEach((c,i) => box(c,2+i*4,7+i%3,3,9-i%3));
        } else {
          box('#efe2bb',4,7,10,8);
          box('#857561',5,9,6,1);
          box('#e4b149',17,10,4,4);
        }
        break;
      case 'S': { // upholstered seats
        const fabric = selectedLocation === 'club' ? '#87358f' : '#a43d4d';
        box(fabric,1,2,22,17);
        box('#ffb2b955',2,3,20,2);
        box('#43172f',4,8,16,12);
        box(fabric,5,9,14,9);
        box('#ffffff22',5,9,14,2);
        break;
      }
      case 'D':
        box('#8b553b',0,1,24,22);
        box('#b79a91',1,3,22,17);
        box('#f5dec1',4,3,16,6);
        box('#326078',1,10,22,11);
        box('#6696a1',1,11,22,2);
        break;
      case 'F':
        box('#a35638',6,12,12,10);
        box('#cc8354',5,13,14,3);
        box('#287258',2,6,20,7);
        box('#45a563',8,1,7,15);
        box('#6ab970',4,4,5,5);
        box('#70c984',15,9,6,5);
        break;
      case 'C':
        box('#ac8256',1,1,22,20);
        box('#e0bf89',3,2,18,16);
        box('#705266',5,4,14,12);
        box('#987279',6,5,12,9);
        break;
      case 'V':
        box('#63728b',1,1,22,21);
        box('#20283d',3,3,18,17);
        for (let i=0;i<4;i++) box('#718799',4,4+i*4,16,2);
        box('#f59650',18,18,3,2);
        break;
      case 'A': // speaker
        box('#453653',1,1,22,21);
        box('#17112d',2,2,20,19);
        box('#db4692',6,5,12,13);
        box('#db4692',4,7,16,9);
        box('#261735',6,7,12,9);
        box('#ad79c3',10,9,4,5);
        box('#66ffe6',18,3,2,2);
        break;
      case 'M':
        box('#443062',1,1,22,20);
        for (let i=0;i<4;i++) {
          box(ink,4+i*5,4,2,13);
          box(i%2 ? '#15d7df' : '#ff478d',3+i*5,6+(i*5+tx)%9,4,3);
        }
        box('#ba64ff',0,20,24,2);
        break;
    }
  }

  let meshRevision = 0;
  function rebuildMapCache() {
    meshRevision++;
    if (!currentMap || !palette) return;
    destroyedWalls.fill(0);
    wallHp.fill(0);
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        if (isWallTile(tx, ty)) {
          wallHp[ty * MAP_COLS + tx] = WALL_MAX_HP;
          drawObstacle(tx, ty, currentMap[ty][tx]);
        } else {
          drawFloorTile(tx, ty);
        }
      }
    }
    lastFlowTx = -1;
    lastFlowTy = -1;
  }

  const pathParent = new Int32Array(MAP_COLS * MAP_ROWS);
  function computeFlowField(ptx, pty) {
    if (ptx === lastFlowTx && pty === lastFlowTy) return;
    lastFlowTx = ptx;
    lastFlowTy = pty;
    flowDist.fill(32000);
    if (ptx < 0 || pty < 0 || ptx >= MAP_COLS || pty >= MAP_ROWS) return;
    if (isWallTile(ptx, pty)) return;
    let head = 0;
    let tail = 0;
    const startIdx = pty * MAP_COLS + ptx;
    flowDist[startIdx] = 0;
    bfsQueue[tail++] = startIdx;
    const dirs = [-1, 0, 1, 0, 0, -1, 0, 1];
    while (head < tail) {
      const idx = bfsQueue[head++];
      const cx = idx % MAP_COLS;
      const cy = (idx - cx) / MAP_COLS;
      const nd = flowDist[idx] + 1;
      for (let d = 0; d < 8; d += 2) {
        const nx = cx + dirs[d];
        const ny = cy + dirs[d + 1];
        if (nx < 0 || ny < 0 || nx >= MAP_COLS || ny >= MAP_ROWS) continue;
        if (isWallTile(nx, ny)) continue;
        const nIdx = ny * MAP_COLS + nx;
        if (nd < flowDist[nIdx]) {
          flowDist[nIdx] = nd;
          pathParent[nIdx] = idx;
          bfsQueue[tail++] = nIdx;
        }
      }
    }
  }

  function getFlowDir(x, y) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return null;
    let bestD = flowDist[ty * MAP_COLS + tx];
    let bx = 0;
    let by = 0;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (ox === 0 && oy === 0) continue;
        const nx = tx + ox;
        const ny = ty + oy;
        if (nx < 0 || ny < 0 || nx >= MAP_COLS || ny >= MAP_ROWS) continue;
        if (isWallTile(nx, ny)) continue;
        if (ox !== 0 && oy !== 0 && (isWallTile(tx + ox, ty) || isWallTile(tx, ty + oy))) continue;
        const d = flowDist[ny * MAP_COLS + nx];
        if (d < bestD) {
          bestD = d;
          bx = nx * TILE + TILE / 2 - x;
          by = ny * TILE + TILE / 2 - y;
        }
      }
    }
    const len = Math.hypot(bx, by);
    if (len < 0.001) return null;
    return { x: bx / len, y: by / len };
  }

  // Persistent floor decal canvas (blood/paint/shards stay all floor!)
  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = MAP_W;
  decalCanvas.height = MAP_H;
  const dctx = decalCanvas.getContext('2d');
  dctx.imageSmoothingEnabled = false;
  let decalRev = 0;
  let wallBlood = [];

  const hudTop = document.getElementById('hudTop');
  const hudBottom = document.getElementById('hudBottom');
  const hpPips = document.getElementById('hpPips');
  const energyFill = document.getElementById('energyFill');
  const staminaFill = document.getElementById('staminaFill');
  const floorText = document.getElementById('floorText');
  const scoreText = document.getElementById('scoreText');
  const comboText = document.getElementById('comboText');
  const enemiesLeftText = document.getElementById('enemiesLeftText');
  const cashText = document.getElementById('cashText');
  const ammoBtn = document.getElementById('ammoBtn');
  const coopHud = document.getElementById('coopHud');
  const upgradeBtn = document.getElementById('upgradeBtn');
  const upgradeOverlay = document.getElementById('upgradeOverlay');
  const upgradeGrid = document.getElementById('upgradeGrid');
  const shopCashText = document.getElementById('shopCashText');
  const closeUpgradeBtn = document.getElementById('closeUpgradeBtn');
  const closeUpgradeX = document.getElementById('closeUpgradeX');
  const chestPrompt = document.getElementById('chestPrompt');
  const chestOpenBtn = document.getElementById('chestOpenBtn');
  const chestRewardOverlay = document.getElementById('chestRewardOverlay');
  const chestChoices = document.getElementById('chestChoices');
  let chestWaiting = false;
  const settingsOverlay = document.getElementById('settingsOverlay');
  const settingsMenuBtn = document.getElementById('settingsMenuBtn');
  const settingsPauseBtn = document.getElementById('settingsPauseBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const closeSettingsX = document.getElementById('closeSettingsX');
  const setMusicBtn = document.getElementById('setMusicBtn');
  const setTrackBtn = document.getElementById('setTrackBtn');
  const setSfxBtn = document.getElementById('setSfxBtn');
  const continueBtn = document.getElementById('continueBtn');
  const worldBtn = document.getElementById('worldBtn');
  const puzzlesBtn = document.getElementById('puzzlesBtn');
  const puzzlesOverlay = document.getElementById('puzzlesOverlay');
  const puzzlesGrid = document.getElementById('puzzlesGrid');
  const closePuzzlesX = document.getElementById('closePuzzlesX');
  const closePuzzlesBtn = document.getElementById('closePuzzlesBtn');
  const eloOverlay = document.getElementById('eloOverlay');
  const eloGrid = document.getElementById('eloGrid');
  const cdBadge = document.getElementById('cdBadge');
  const cdNote = document.getElementById('cdNote');
  const cdNextBtn = document.getElementById('cdNextBtn');
  const cdCloseBtn = document.getElementById('cdCloseBtn');
  const cdHintText = document.getElementById('cdHintText');
  const setFxBtn = document.getElementById('setFxBtn');
  const setCrtBtn = document.getElementById('setCrtBtn');
  const setLiteBtn = document.getElementById('setLiteBtn');
  const setDiffBtn = document.getElementById('setDiffBtn');
  const resetBestBtn = document.getElementById('resetBestBtn');
  const abilityFill = document.getElementById('abilityFill');
  const abilityName = document.getElementById('abilityName');
  const abilityHint = document.getElementById('abilityHint');
  const pieceBar = document.getElementById('pieceBar');

  const menuOverlay = document.getElementById('menuOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const WEAPONS = [
    { id: 'pawn', name: 'УЗИ', accent: '#ffe24a' },
    { id: 'knight', name: 'ДРОБОВИК', accent: '#19f0e8' },
    { id: 'bishop', name: 'РИКОШЕТ', accent: '#7cb5ff' },
    { id: 'rook', name: 'ПУШКА', accent: '#ff8a47' },
    { id: 'queen', name: 'ШТОРМ', accent: '#ff2e93' },
    { id: 'king', name: 'СФЕРА', accent: '#ffe24a' },
  ];
  const ABILITIES = [
    { id: 'pawn', name: 'ПРОРЫВ', hint: 'РЫВОК+ЩИТ' },
    { id: 'knight', name: 'ХОД КОНЁМ', hint: 'УДАР СВЕРХУ' },
    { id: 'bishop', name: 'X-ЛУЧ', hint: '4 ЛУЧА' },
    { id: 'rook', name: 'РОКИРОВКА', hint: 'ТАРАН' },
    { id: 'queen', name: 'МАТ-КОЛЬЦО', hint: '12 КЛИНКОВ' },
    { id: 'king', name: 'ИМПУЛЬС', hint: 'СТЕРЕТЬ ПУЛИ' },
  ];
  const signatures = {
    archbishop: {name:'ПРИЗМА', angles:[-.12,.12], speed:275, dmg:14, bounces:2},
    chancellor: {name:'БАСТИОН', angles:[0], speed:210, dmg:42, splash:30},
    superknight: {name:'ТРИЗУБЕЦ', angles:[-.22,0,.22], speed:255, dmg:13, pierce:1},
    rose: {name:'БУТОН', angles:[-.24,.24], speed:205, dmg:11, homing:6},
    unicorn: {name:'ИГЛА', angles:[0], speed:375, dmg:27, pierce:4},
    wfa: {name:'ДУПЛЕТ', angles:[-.046,.046], speed:295, dmg:15, splash:12}
  };
  for (const p of FAIRY_PIECES) {
    WEAPONS.push({id:p.id,name:signatures[p.id].name,accent:p.accent});
    ABILITIES.push({id:p.id,name:p.abilityName,hint:p.abilityHint});
  }
  const availableGear = items => world >= 2 || training ? items : items.slice(0,6);
  function affinity(piece, weapon, ability) {
    return (piece === weapon ? 20 : 0) + (piece === ability ? 0 : -15);
  }
  const WEAPON_MAP = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
  const ABILITY_MAP = Object.fromEntries(PIECES.map((piece) => [
    piece.id, { name: piece.abilityName, hint: piece.abilityHint },
  ]));
  for (const ability of ABILITIES) ABILITY_MAP[ability.id] = ability;

  const menuPiecesGrid = document.getElementById('menuPiecesGrid');
  const previewPieceCanvas = document.getElementById('previewPieceCanvas');
  const previewPieceName = document.getElementById('previewPieceName');
  const selPieceVal = document.getElementById('selPieceVal');
  const selWeaponVal = document.getElementById('selWeaponVal');
  const selAbilityVal = document.getElementById('selAbilityVal');
  const selMapVal = document.getElementById('selMapVal');
  const loadoutOverlay = document.getElementById('loadoutOverlay');
  const pieceChips = document.getElementById('pieceChips');
  const weaponChips = document.getElementById('weaponChips');
  const abilityChips = document.getElementById('abilityChips');
  const closeLoadoutBtn = document.getElementById('closeLoadoutBtn');
  const bestScoreMenu = document.getElementById('bestScoreMenu');
  const finalScore = document.getElementById('finalScore');
  const finalBest = document.getElementById('finalBest');
  const finalWave = document.getElementById('finalWave');
  const finalKills = document.getElementById('finalKills');
  const stageBanner = document.getElementById('stageBanner');
  const stageBannerTitle = document.getElementById('stageBannerTitle');
  const stageBannerSub = document.getElementById('stageBannerSub');
  const cutsceneOverlay = document.getElementById('cutsceneOverlay');
  const dialogText = document.getElementById('dialogText');
  const nextDialogBtn = document.getElementById('nextDialogBtn');
  const skipCutsceneBtn = document.getElementById('skipCutsceneBtn');
  const storyBtn = document.getElementById('storyBtn');
  const magnusToast = document.getElementById('magnusToast');
  const magnusHint = document.getElementById('magnusHint');
  const magnusToastText = document.getElementById('magnusToastText');
  const chessDuelOverlay = document.getElementById('chessDuelOverlay');
  const chessBoardEl = document.getElementById('chessBoardEl');
  const cdTitle = document.getElementById('cdTitle');
  const cdStatus = document.getElementById('cdStatus');
  const cdRestartBtn = document.getElementById('cdRestartBtn');
  const muteBtn = document.getElementById('muteBtn');
  const touchControls = document.getElementById('touchControls');
  const touchJoystick = document.getElementById('touchJoystick');
  const joyKnob = document.getElementById('joyKnob');
  const btnFire = document.getElementById('btnFire');
  const btnAbility = document.getElementById('btnAbility');
  const btnSprint = document.getElementById('btnSprint');
  const btnSlowMo = document.getElementById('btnSlowMo');

  const isTouchDevice =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  const touchState = { x: 0, y: 0, fire: false, sprint: false, joyId: null };

  function syncTouchVisibility() {
    if (state !== 'playing') {
      releaseControls();
    }
    magnusToast.classList.toggle('hidden', state !== 'playing' || magnusToastTimer <= 0);
    if (!touchControls) return;
    const show = isTouchDevice && state === 'playing';
    touchControls.classList.toggle('hidden', !show);
  }

  // ==================== STATE ====================
  const sfx = new RetroAudio();
  let state = 'menu'; // menu | cutscene | playing | dying | paused | gameover | upgrade | loadout
  // Each number is a cleared floor. Zero is the prologue of that side.
  const STORY_KEY = 'chess_1007_tapes_v1';
  // world, completed floor, chapter, shot, speaker, caption, seconds
  const film = [
    [1, 0, "Последняя пешка", "city", "ПЕШКА", "В ту ночь я стоял на часах. В десять ноль семь погасли огни дворца.", 6.0],
    [1, 0, "Последняя пешка", "siege", "ПЕШКА", "Магнус ударил с двух сторон. К утру от белой армии остался я один.", 5.8],
    [1, 0, "Последняя пешка", "throne", "МАГНУС", "Трон мой. Закройте ворота. Пусть в городе знают, кто теперь делает первый ход.", 5.5],
    [1, 0, "Последняя пешка", "home", "ПЕШКА", "За воротами стояли семьи с детьми. Я поклялся открыть им дорогу домой.", 6.1],
    [1, 1, "Тайный ход", "tunnel", "ПЕШКА", "Под половицей я нашёл старую карту. Из дома шёл тоннель прямо в отель.", 5.9],
    [1, 10, "Штаб", "hotel", "ПЕШКА", "В отеле поселились генералы Магнуса. Один из них обронил ключ от номера тысяча семь.", 6.6],
    [1, 30, "Номер 1007", "key", "ПЕШКА", "За дверью я нашёл приглашение в подпольный клуб. Победитель турнира мог вызвать короля.", 6.7],
    [1, 50, "Ставка", "club", "МАГНУС", "Хочешь сыграть со мной за трон? Сначала обыграй моих генералов.", 4.5],
    [1, 70, "Турнир", "arena", "ПЕШКА", "Я выбил их одного за другим. До последнего ряда оставался всего один шаг.", 6.6],
    [1, 90, "Последний ряд", "edge", "МАГНУС", "Посмотри на себя. Ты всего лишь пешка. Куда тебе до короля?", 4.7],
    [1, 99, "Превращение", "promote", "ПЕШКА", "Он забыл одно правило. На последнем ряду я могу стать ферзём.", 5.6],
    [1, 99, "Превращение", "face", "ФЕРЗЬ", "Я вызываю тебя на поединок, Магнус. Если выиграю, ты отдашь мне трон.", 5.8],
    [1, 100, "Мат", "mate", "ФЕРЗЬ", "Он загнал меня в угол. Но по диагонали остался один ход. Мат!", 6.5],
    [1, 100, "Мат", "gate", "ФЕРЗЬ", "Первым делом я поднял ворота. Впервые за эту долгую ночь я услышал смех.", 6.4],
    [2, 0, "За стеной", "road", "ФЕРЗЬ", "На рассвете пришла весть. За рекой ещё стояли заставы Магнуса. Там ждали своей очереди домой.", 8.1],
    [2, 50, "Мост", "bridge", "ФЕРЗЬ", "Мы отвоевали мост. Теперь я шёл впереди, а за мной шёл целый город.", 5.9],
    [2, 200, "Первый ход", "dawn", "ФЕРЗЬ", "Когда вернулась последняя семья, я велел поставить на площади шахматный стол.", 5.7],
    [2, 200, "Первый ход", "end", "ФЕРЗЬ", "Девочка спросила, какой фигурой лучше начать. Я протянул ей белую пешку.", 6.4],
    [3, 0, "Лишняя клетка", "end", "ДЕВОЧКА", "Я двинула пешку на два поля. А она провалилась под доску. Слышите? Там кто-то стучит.", 6.8],
    [3, 0, "Лишняя клетка", "gate", "ФЕРЗЬ", "Под столом открылась лестница. На первой ступени белела надпись «Архив снятых фигур».", 6.5],
    [3, 0, "Лишняя клетка", "bridge", "ГОЛОС СНИЗУ", "Сестра, это я! До рассвета осталось сто ударов. Потом архив сотрёт наши имена.", 6.2],
    [3, 0, "Лишняя клетка", "road", "ФЕРЗЬ", "Держи пешку на клетке, пока я внизу. Если доска захлопнется, мы все останемся здесь.", 6.8],
    [3, 30, "Опись", "gate", "ФЕРЗЬ", "Я нашёл журнал. На каждой странице стояли два имени. Белые и чёрные числились пропавшими парами.", 7.2],
    [3, 60, "Почерк", "bridge", "БРАТ", "Смотри, вот твоя подпись. Каждый раз, когда ты брал фигуру, архив забирал ещё одну из города.", 7.4],
    [3, 90, "Обратный ход", "promote", "ФЕРЗЬ", "Последняя страница пуста. Я вписал туда своё имя и велел девочке вернуть пешку назад.", 6.8],
    [3, 100, "Второй стук", "dawn", "ДЕВОЧКА", "Из-под площади вышел брат. За ним весь город. Я уже хотела убрать доску, но снизу снова постучали.", 7.5],
    [3, 100, "Второй стук", "end", "ДЕВОЧКА", "Я сняла с доски обоих королей. Архиву стало нечего считать. На пустой клетке стоял наш ферзь.", 7.5],
  ];
  const tapes = {1:{}, 2:{}, 3:{}};
  let scoreOffset = 0;
  film.forEach(([side, floor, title, art, who, text, seconds], id) => {
    if (side === 3 && floor === 0 && !tapes[3][0]) scoreOffset = 0;
    const chapter = tapes[side][floor] ||= [title];
    chapter.push({id, title, art, who, text, seconds, start:scoreOffset});
    scoreOffset += seconds;
  });
  const movie = Object.values(tapes).flatMap(side => Object.values(side).flatMap(chapter => chapter.slice(1)));
  const archive = document.getElementById('tapeArchive');
  const tapeList = document.getElementById('tapeList');
  const storyCanvas = document.getElementById('storyCanvas');
  const speaker = document.getElementById('dialogSpeaker');
  const dreamTag = document.getElementById('dreamTag');
  const unlocked = new Set(['1-0']);
  try {
    const stored = JSON.parse(localStorage.getItem(STORY_KEY) || '[]');
    if (Array.isArray(stored)) stored.forEach(id => unlocked.add(id));
  } catch {}
  let sceneLines = [], sceneDone = null;
  let pendingTape = false;
  let storyComplete = false;
  let cutsceneIdx = 0, cutsceneTimer = 0, filmPaused = false;
  let filmFullText = '', filmTypeIdx = 0, filmTypeTimer = 0;
  const FILM_CHAR_STEP = 0.038;
  const filmCaptionEl = document.querySelector('.filmCaption');
  const scoreTrack = new Audio();
  scoreTrack.preload = 'none';
  scoreTrack.src = 'audio/film/score.mp3';
  scoreTrack.volume = .65;

  function playTypeBlip(ch, who) {
    if (ch === ' ' || ch === '\n') return;
    const code = ch.charCodeAt(0);
    let base = 210, step = 14;
    if (who === 'МАГНУС') { base = 175; step = 12; }
    else if (who === 'ПЕШКА') { base = 265; step = 16; }
    else if (who === 'ФЕРЗЬ') { base = 235; step = 14; }
    const pitch = base + (code % 5) * step;
    sfx.tone('square', pitch, pitch - 18, 0.035, 0.038);
  }
  const pauseFilm = document.getElementById('pauseFilm');
  const filmBar = document.getElementById('filmBar');
  const stage = storyCanvas.getContext('2d');
  document.getElementById('fullFilm').onclick = () => startFilm(movie, openArchive);
  pauseFilm.onclick = () => setFilmPause(!filmPaused);

  function openArchive() {
    state = 'archive';
    menuOverlay.classList.add('hidden');
    archive.classList.remove('hidden');
    tapeList.replaceChildren();
    for (const side of [1, 2, 3]) {
      for (const [floor, [title]] of Object.entries(tapes[side])) {
        if (!unlocked.has(side + '-' + floor)) continue;
        const button = document.createElement('button');
        button.className = 'px-btn-ghost';
        button.textContent = 'АБВ'[side - 1] + ' · ' + floor.padStart(3, '0') + '  ' + title;
        button.onclick = () => playTape(side, Number(floor), openArchive);
        tapeList.appendChild(button);
      }
    }
  }

  function closeArchive() {
    archive.classList.add('hidden');
    goToMenu();
  }

  // Theatre stage. All motion is derived from the shot clock, including the
  // camera, so replaying a chapter does not depend on combat state or RNG.
  function drawFilm(g, art, phase, reduced = false) {
    const t = reduced ? .88 : Math.min(1,phase);
    const ink='#100c24', gold='#ffce73', red='#ff4868', ice='#75ffef', lilac='#806592';
    const light=['gate','road','bridge','dawn','end'].includes(art);
    const siege=art==='siege', club=art==='club'||art==='arena';
    const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    function box(c,x,y,w,h) {g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
    function poly(c,...a) {
      g.fillStyle=c;g.beginPath();
      for(let i=0;i<a.length;i+=2)g.lineTo(Math.round(a[i]),Math.round(a[i+1]));
      g.closePath();g.fill();
    }
    function glow(x,y,r,c) {
      const fill=g.createRadialGradient(x,y,0,x,y,r);
      fill.addColorStop(0,c);fill.addColorStop(1,c.slice(0,7)+'00');
      box(fill,x-r,y-r,r*2,r*2);
    }
    function disc(c,x,y,r) {
      for(let j=-r;j<=r;j+=2){const w=Math.round(Math.sqrt(r*r-j*j));box(c,x-w,y+j,w*2,2)}
    }
    function letters(s,x,y,size,c) {
      g.font='bold '+size+'px monospace';g.textAlign='center';g.fillStyle=c;g.fillText(s,x,y);
    }
    function piece(type,x,y,h,black=false,angle=0){
      box('#10092066',x-h*.38,y-3,h*.76,5);
      g.save();g.translate(Math.round(x),Math.round(y));g.rotate(angle);
      g.drawImage((black?BLACK_SPRITES:WHITE_SPRITES)[type],-h/2,-h,h,h);
      g.restore();
    }
    function pawn(x,y,h) {
      piece('pawn',x,y,h);
      const hx=x-h*.19,hy=y-h*.41;
      for(let i=0;i<h*.66;i+=2)box(i<h*.25?'#149cae':ice,hx-i,hy+Math.sin(i*.17+t*20)*i*.13,2,Math.ceil(h*.083));
      box(ice,hx,hy,h*.39,h*.075);
    }
    function tower(x,y,w,c,roof=false) {
      box(c,x,y,w,135-y);box('#10072044',x+w*.65,y,w*.35,135-y);
      for(let k=0;k<5;k++)box(c,x+k*w/5,y-5,w*.13,6);
      if(roof)poly(ink,x-3,y,x+w*.5,y-w,x+w+3,y);
      for(let j=y+8;j<123;j+=16)for(let k=5;k<w-3;k+=9)
        if((j+k)%4 && !(art==='city' && j/150<t))box(light?'#eeb285':gold,x+k,j,2,6);
    }
    function flag(x,y,c) {
      box(ink,x,y,2,33);
      for(let j=0;j<32;j+=2)box(c,x+2+j,y+Math.sin(t*12+j*.22)*2,2,15-(j>23?j-23:0));
    }
    g.save();g.imageSmoothingEnabled=false;
    const sky=g.createLinearGradient(0,0,0,147);
    sky.addColorStop(0,light?'#4d6095':siege?'#391439':'#161339');
    sky.addColorStop(.64,light?'#f99484':siege?'#ee4447':'#9b467f');
    sky.addColorStop(1,light?'#ffe5a0':siege?'#ffb145':'#ff956e');
    box(sky,0,0,384,176);
    for(let i=0;i<70;i++)box('#fff7d699',(i*113)%384,(i*i*13)%82,1,1);
    const sun=light?255:287;
    glow(sun,56,90,'#ff9d6788');disc(light?'#fff8be':'#ffe1b1',sun,56,30);
    for(let i=0;i<14;i++)box('#f3a2a455',(i*115+t*28)%480-80,15+i*7,34+i*2,2);
    for(let layer=0;layer<2;layer++)for(let j=-1;j<24;j++){
      const x=j*21-t*(layer+1)*9,y=79+layer*24+Math.round(Math.sin(j*37)*13);
      const c=layer?'#392448':'#723963';
      box(c,x,y,22,140-y);poly(c,x-2,y,x+12,y-12,x+23,y);
      for(let i=0;i<3;i++)box(gold,x+i*5+4,y+4,2,3);
    }
    box(ink,0,132,384,44);
    function palace(){
      for(let k=-2;k<=2;k++)tower(171+k*38,44+Math.abs(k)*21,42,'#392244',k===0);
      for(const x of [113,245]){tower(x,55,26,'#211831',true);flag(x+12,4,light?ice:red)}
      box('#21142e',0,112,384,24);
      disc(ink,192,110,23);box(ink,169,110,46,23);
    }
    function board(){
      const yy=[104,112,125,146,176];
      for(let j=0;j<4;j++)for(let k=-10;k<10;k++){
        const a=[21,28,38,57,87][j],b=[28,38,57,87][j];
        poly((k+j)%2?'#372342':'#925078',192+k*a,yy[j],192+(k+1)*a,yy[j],192+(k+1)*b,yy[j+1],192+k*b,yy[j+1]);
      }
    }
    if(['city','siege','gate','dawn'].includes(art)){
      palace();
      if(art==='city'){
        box(ink,164,67,56,19);box(gold,164,66,56,1);letters('10:07',192,82,15,gold);
        pawn(64,153,62);
        box('#08071c',0,150,384,26);
        for(let i=0;i<12;i++)box('#08071c',i*34,143,23,9);
      } else if(siege){
        for(let i=0;i<8;i++){
          const p=(t*1.35+i*.17)%1;
          for(let j=8;j>=0;j--)box(j?red:gold,405-p*385+j*3,22+p*89+i*3-j,5,3);
        }
        for(let j=0;j<23;j++){
          const x=(j*79)%380,y=132-(j%5)*5;
          glow(x,y,42,'#ff5f1c99');
          poly('#f34325',x-10,136,x+4,y-18-13*Math.sin(j+t*24),x+12,136);
          poly(gold,x-6,136,x+2,y-7,x+6,136);
        }
        for(let j=0;j<4;j++)piece(j%2?'rook':'bishop',132+j*37,151,37,false,smooth(t*3-j*.32)*1.56);
        for(let j=0;j<3;j++)for(const side of [-1,1])piece('knight',192+side*(216-85*t-j*26),161,48,true);
        pawn(178-110*t,169,51);
      } else if(art==='dawn'){
        piece('queen',82,157,98);
        for(let j=0;j<6;j++)piece('pawn',230+24*j,133,24+(j%2)*6);
        for(const x of [155,257])box('#4c2438',x,148,11,28);
        box('#a85140',136,146,149,9);
        for(let j=0;j<4;j++)for(let k=0;k<8;k++)box((j+k)%2?gold:'#753344',136+18*k,126+j*5,18,5);
        for(let j=0;j<8;j++)if(t*10>j)piece('pawn',145+18*j,143,14);
      } else {
        let open=art==='gate'?smooth(t*1.9):1;
        box('#ffe4a0',170,107,44,26);
        for(let k=0;k<8;k++)box(ink,169+6*k,89,4,45-open*44);
        glow(192,119,65,'#ffb45d88');
        for(let i=0;i<9;i++)piece('pawn',192+((i%2)*2-1)*(14+i*14)*open,134+i*3,20+i*2);
        piece('queen',68,163,79);
      }
    } else if(art==='home'||art==='hotel'||art==='tunnel'||art==='key'){
      if(art==='home'){
        box('#08052188',0,0,384,176);
        for(let j=0;j<12;j++)piece('pawn',87+j*19,128,20+j%3*4);
        for(let x=0;x<384;x+=74)box(ink,x,0,8,140);
        box(ink,0,38,384,6);box(ink,0,0,67,176);box(ink,306,0,78,176);
        for(let i=0;i<4;i++){box('#502641',0,35*i,62,32);box('#66354c',320,35*i,64,32)}
        box('#955569',0,132,384,6);pawn(132+40*t,164,94);
      }else if(art==='tunnel'){
        for(let i=0;i<6;i++){
          const h=150-i*22-t*17;
          disc(i%2?'#281934':'#593457',223,140,h);
        }
        box(ink,0,140,384,36);glow(225,129,76,'#ff995599');
        pawn(84+t*109,158-t*18,74-Math.floor(44*t));
      }else{
        box('#24162d',0,0,384,176);
        for(let x=0;x<384;x+=24){box('#59304a',x,0,20,132);box('#a25557',x,0,1,132)}
        box('#af7248',0,123,384,4);
        const key=art==='key';
        for(const x of [23,143,263]){
          box(gold,x-3,23,104,107);box('#261429',x,26,98,104);
          box('#532339',x+6,32,86,98);box('#341529',x+11,38,76,85);
          letters(key?String(1006+(x-23)/120):'◆',x+49,65,15,gold);box(gold,x+75,92,6,4);
          glow(x+49,18,45,'#ff9d4566');
        }
        box('#a52f4b',0,140,384,28);box(gold,0,144,384,1);box(gold,0,163,384,1);
        if(key){
          const u=smooth(t*2);
          box(ink,149,32,86*u,99); glow(194,98,70,'#ef4bcb99');
          g.save();g.translate(193,104-u*35);g.rotate(-.11);g.scale(u,u);
          box(gold,-50,-27,100,54);box(ink,-48,-25,96,50);letters('♛',0,1,28,gold);letters('К Л У Б',0,17,11,ice);g.restore();
          pawn(103,156,56);
        }else{
          box(ink,125,0,134,35);letters('ОТЕЛЬ',192,25,24,gold);
          piece('knight',264+t*116,146,58,true);
          disc(gold,253,139,6);disc(ink,253,139,3);box(gold,257,138,17,3);box(gold,270,140,3,6);
          pawn(59+t*131,164,65);
        }
      }
    }else if(art==='road'||art==='bridge'){
      for(let x=0;x<390;x+=8)box('#f1a481',x,135+Math.sin(x+t*22)*4,6,2);
      for(let x=-16;x<430;x+=70){disc(ink,x,121,35);disc('#a36b86',x,134,25);box(ink,x-36,87,72,12)}
      box(gold,0,86,384,3);
      if(art==='road'){
        for(const x of [30,300,346])tower(x,59,27,'#362443',true);
        for(let i=0;i<3;i++)piece('rook',268+33*i,96,42,true);
        piece('queen',72,153,73);
        piece('pawn',242-110*t,153,39);
      }else{
      const x=75+210*t;
      for(let i=1;i<10;i++)piece('pawn',x-27*i,89,24+i%2*4);
      piece('queen',x,89,48);flag(328,54,ice);
      }
    }else{
      if(art==='end')palace();
      else {
        box('#190f2d',0,0,384,110);
        for(let i=0;i<9;i++){
          const x=i*48;
          box('#392041',x-10,0,20,110);box('#7e415f',x-7,0,2,110);
          box(gold,x-12,93,24,4);
          const c=club&&i%2?ice:red;
          const dx=x+Math.sin(t*5+i)*78;
          poly(c+'28',x-2,0,x+2,0,dx+43,122,dx-43,122);glow(x,5,35,c+'77');
        }
        if(club)letters('♜   К Л У Б   ♜',192,28,20,ice);
        else {box('#862440',161,0,62,94);poly('#862440',161,94,223,94,192,111);letters('♛',192,53,44,gold)}
      }
      board();
      if(art==='throne'||art==='club'){
        box(gold,146,42,92,74);box('#691c39',150,45,84,71);
        for(let i=0;i<3;i++)box(i%2?ink:'#8a4c5b',132-i*14,111+9*i,120+i*28,9);
        piece('king',192,115,club?77:96,true);
        for(const x of [65,319])piece('rook',x,144,72,true);
        if(club)pawn(131,170,61);
      }else if(art==='arena'){
        const x=60+244*t;
        for(let i=0;i<5;i++){
          const u=smooth((x-88-i*46)/42);
          piece(['rook','bishop','knight','bishop','rook'][i],108+i*46+u*31,139-43*Math.sin(u*Math.PI),50,true,u*1.54);
        }
        pawn(x,158,61);glow(x+17,119,40,'#71ffff77');
      }else if(art==='edge'||art==='promote'){
        box(ice,0,126,384,2);const u=art==='edge'?0:smooth((t-.18)*2.4);
        const x=art==='edge'?85+107*smooth(t):192;
        glow(x,108,90,'#68fffaaa');
        if(u<.5)pawn(x,151-u*53,70);else piece('queen',192,126,94);
        if(art==='promote'){
          for(let k=0;k<36;k++){
            const a=k*2.4,r=10+u*(58+k%6*18);
            box(k%2?gold:ice,192+Math.cos(a)*r,87+Math.sin(a)*r,3,3);
          }
          if(!reduced)box('rgba(255,249,209,'+Math.pow(Math.sin(Math.PI*u),6)+')',0,0,384,176);
        }
      }else if(art==='end'){
        piece('queen',88,151,92);
        piece('pawn',303,155,48);pawn(137+100*smooth(t*1.5),147,40);
        box('#120a22',0,0,384,47);letters('ПОСЛЕДНЯЯ ПЕШКА',192,31,23,gold);
      }else{
        const u=art==='mate'?smooth((t-.43)*4):0;
        const v=art==='mate'?smooth((t-.64)*3):0;
        glow(102+120*u,87,90,'#81fff688');
        piece('king',274-24*Math.sin(t*3.14),135,100,true,v*1.57);
        piece('queen',90+101*u,160-30*u-Math.sin(u*Math.PI)*35,96);
        if(v>.7)letters('МАТ',94,65,30,gold);
      }
    }
    for(let i=1;i<=50;i++){
      const x=(i*113+t*37)%384,y=(i*i*27+176-t*(siege?142:40))%176;
      box(light?'#fffaca99':siege?gold:'#ffcf9688',x,y,i%3?1:2,1);
    }
    if(!reduced)box('rgba(10,5,23,'+Math.max(0,1-Math.min(phase,1-phase)*15)+')',0,0,384,176);
    g.restore();
  }

  function setFilmPause(value) {
    filmPaused = value;
    pauseFilm.textContent = value ? 'ПРОДОЛЖИТЬ' : 'ПАУЗА';
    if (value || sfx.muted) {
      scoreTrack.pause();
      return;
    }
    const shot = sceneLines[cutsceneIdx];
    if (settings.music) {
      scoreTrack.currentTime = shot.start + cutsceneTimer;
      scoreTrack.play().catch(() => {});
    }
  }

  function showLine() {
    const shot = sceneLines[cutsceneIdx];
    cutsceneTimer = 0;
    filmFullText = '* ' + shot.text;
    filmTypeIdx = 0;
    filmTypeTimer = 0;
    dialogText.textContent = '';
    filmCaptionEl?.classList.add('typing');
    speaker.textContent = shot.who;
    speaker.style.color = shot.who === 'МАГНУС' ? '#ff7796' : '#77f8e7';
    dreamTag.textContent = shot.title + '  ·  ' + (cutsceneIdx + 1) + '/' + sceneLines.length;
    nextDialogBtn.textContent = cutsceneIdx === sceneLines.length - 1 ? 'ЗАВЕРШИТЬ' : 'ДАЛЕЕ';
    setFilmPause(false);
    drawFilm(stage, shot.art, 0, settings.lite || defeatMotion.matches);
    filmBar.style.transform = 'scaleX(0)';
  }

  function playTape(side, floor, done) {
    unlocked.add(side + '-' + floor);
    try { localStorage.setItem(STORY_KEY, JSON.stringify([...unlocked])); } catch {}
    startFilm(tapes[side][floor].slice(1), done);
  }

  function startFilm(lines, done) {
    magnusToast.classList.add('hidden');
    sfx.bgm?.pause();
    sceneLines = lines;
    sceneDone = done;
    state = 'cutscene';
    cutsceneIdx = 0;
    keys.clear();
    mouse.down = false;
    Object.assign(touchState, { x:0, y:0, fire:false, sprint:false, joyId:null });
    document.body.classList.remove('no-cursor', 'low-hp');
    for (const el of [archive, menuOverlay, hudTop, hudBottom, stageBanner]) el.classList.add('hidden');
    syncTouchVisibility();
    cutsceneOverlay.classList.remove('hidden');
    showLine();
  }

  function finishCutscene() {
    if (state !== 'cutscene') return;
    cutsceneOverlay.classList.add('hidden');
    filmCaptionEl?.classList.remove('typing');
    scoreTrack.pause();
    sfx.syncMusic();
    const done = sceneDone;
    sceneDone = null;
    done();
  }

  function advanceCutscene() {
    if (state !== 'cutscene') return;
    if (++cutsceneIdx === sceneLines.length) finishCutscene();
    else showLine();
  }

  function resumeFloor(num) {
    state = 'playing';
    document.body.classList.add('no-cursor');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchVisibility();
    loadFloor(num);
  }

  function advanceCampaign() {
    bossRushMode = false;
    bossFromFloor = false;
    activeBossDef = null;
    isDuelFloor = false;
    if (!tapes[world][floorNum]) {
      pendingTape = false;
      resumeFloor(floorNum + 1);
      return;
    }
    pendingTape = true;
    saveGame();
    playTape(world, floorNum, () => {
      pendingTape = false;
      const maxFloor = worldFloors[world];
      if (floorNum < maxFloor) {
        resumeFloor(floorNum + 1);
      } else if (world < 3) {
        world2Unlocked = true;
        world++;
        if (world === 3) world3Unlocked = true;
        floorNum = 1;
        buildUI();
        saveGame();
        playTape(world, 0, () => resumeFloor(1));
      } else {
        storyComplete = true;
        saveGame();
        goToMenu();
      }
    });
  }

  // Handcrafted 24x24 pixel-art portrait of Magnus Carlsen
  // O=outline, H=hair, h=hair highlight, S=skin, s=skin shade, E=eye, W=shirt, J=jacket, T=tie, M=smirk, G=glow
  const MAGNUS_SPRITE = [
    '........................',
    '......OOOOOOOOOOOO......',
    '.....OOHHHHHhhhhHOO.....',
    '....OHHHHHhhhhhhhHHO....',
    '....OHHhhHHHHHHHhhHO....',
    '...OHHHSSSSSSSSSSSHHO...',
    '...OHHSSSSSSSSSSSSSHO...',
    '...OHSSOOOSSSOOOSSSHO...',
    '...OHSSEWSSSSEWSSSSHO...',
    '...OHSSSSSSSSSSSSSSHO...',
    '...OHSSSSSSsSSSSSSSHO...',
    '...OHSSSSSSSSSSSSSSHO...',
    '....OSSSSsMMMsSSSSSO....',
    '....OSSSSSSSSSSSSSSO....',
    '.....OOSSssssssSSOO.....',
    '......OOSSSSSSSSOO......',
    '....OOOOWWOTTOWWOOOO....',
    '..OOJJJOWWWTTWWWJJJJOO..',
    '.OJJJJJJOWWTTWWJJJJJJJO.',
    '.OJJJJJJJOWTTWJJJJJJJJO.',
    'OJJJJJJJJJOWWOJJJJJJJJJO',
    'OJJJJJJJJJOOOOJJJJJJJJJO',
    'OJJJJJJJJJJJJJJJJJJJJJJO',
    '........................',
  ];

  function drawMagnusPortrait(blink = false, targetCanvas = null) {
    if (!targetCanvas) return;
    const g = targetCanvas.getContext('2d');
    g.clearRect(0, 0, 24, 24);
    const pal = {
      O: '#07020d',
      H: '#3a2216',
      h: '#6e452b',
      S: '#f2c8a8',
      s: '#c99372',
      E: blink ? '#f2c8a8' : '#14263b',
      W: '#f4f0ff',
      J: '#1c233a',
      T: '#ff2e93',
      M: '#5c262c',
    };
    for (let y = 0; y < MAGNUS_SPRITE.length; y++) {
      const row = MAGNUS_SPRITE[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        g.fillStyle = pal[ch] || '#fff';
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  // The final combat frame stays in lowCanvas until the player restarts.
  const defeatMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const deathDuration = 1.68;
  let deathTimer = 0;
  let defeatScene = null;
  const mateGlyphs = [
    ['1100011','1110111','1111111','1101011','1100011','1100011','1100011'],
    ['0111110','1100011','1100011','1111111','1100011','1100011','1100011'],
    ['1111111','1111111','0011100','0011100','0011100','0011100','0011100']
  ];

  function beginDefeat() {
    state = 'dying';
    resetCommentator();
    syncTouchVisibility();
    for (const el of [hudTop, hudBottom, stageBanner]) el.classList.add('hidden');
    document.body.classList.remove('low-hp');
    const short = defeatMotion.matches || settings.lite || !settings.fx;
    deathTimer = short ? 0.24 : deathDuration;
    const shards = [];
    const sprite = WHITE_SPRITES[player.pieceId];
    // Each fragment starts where its pixel lands when the piece falls right.
    if (!short) SPRITES[player.pieceId].forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        if (pixel === '.' || pixel === 'O') return;
        shards.push({
          x: (12 - y) * 6 - 30, y: (x - 12) * 6,
          vx: (7 - y) * 25 + rand(-96, 96), vy: rand(55, 215),
          color: pixel === 'A' ? '#ff4388' : pixel === 'S' ? '#39efe5' : '#ffeabf',
          size: randInt(2, 5)
        });
      });
    });
    defeatScene = { sprite, shards, short, landed: false, stamped: false };
    hitstop = shake = chromaticFlash = hurtFlash = 0;
    sfx.defeat();
  }

  function updateDefeat(dt) {
    deathTimer = Math.max(0, deathTimer - dt);
    const elapsed = deathDuration - deathTimer;
    if (!defeatScene.short && elapsed >= 0.78 && !defeatScene.landed) {
      defeatScene.landed = true;
      sfx.noise(0.14, 0.15, 2200);
      sfx.tone('sine', 130, 32, 0.23, 0.24);
    }
    if (!defeatScene.short && elapsed >= 1.20 && !defeatScene.stamped) {
      defeatScene.stamped = true;
      sfx.tone('triangle', 330, 165, 0.28, 0.14);
      sfx.tone('sine', 82, 41, 0.38, 0.18);
    }
    if (deathTimer > 0) return;
    state = 'gameover';
    document.body.classList.remove('no-cursor');
    finalScore.textContent = String(score);
    finalBest.textContent = String(bestScore);
    finalWave.textContent = String(floorNum);
    finalKills.textContent = String(kills);
    gameOverOverlay.classList.toggle('still', defeatScene.short);
    gameOverOverlay.classList.remove('hidden');
  }

  function drawDefeat() {
    if (state === 'gameover' && defeatScene.painted) return;
    defeatScene.painted = state === 'gameover';
    const { sprite, shards, short } = defeatScene;
    const t = short ? deathDuration : deathDuration - deathTimer;
    const phase = (start, end) => clamp((t - start) / (end - start), 0, 1);
    const g = sctx;
    const cx = viewW / 2;
    const unit = Math.min(viewH / 300, viewW / 302);
    const horizon = viewH * 0.49;
    const fade = phase(0.045, 0.39);
    const impact = t - 0.78;
    g.save();
    // Pitch-black Buckshot Roulette / dark tactical chess void
    g.fillStyle = '#050406';
    g.fillRect(0, 0, viewW, viewH);
    if (fade < 1) {
      const scale = renderScale * (1 + 0.22 * fade);
      g.drawImage(lowCanvas, cx - LOW_W * scale / 2, viewH / 2 - LOW_H * scale / 2, LOW_W * scale, LOW_H * scale);
    }
    const bgGlow = g.createRadialGradient(cx, horizon * 0.88, 12, cx, horizon, Math.max(viewW, viewH) * 0.72);
    bgGlow.addColorStop(0, 'rgba(130, 18, 32, 0.34)');
    bgGlow.addColorStop(0.45, 'rgba(35, 10, 16, 0.16)');
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
    g.globalAlpha = fade;
    g.fillStyle = bgGlow;
    g.fillRect(0, 0, viewW, viewH);
    g.translate(cx, horizon);
    g.scale(unit, unit);
    const half = cx / unit + 1;
    // Gritty drifting ash / brass dust instead of retro synthwave sun
    for (let i = 1; i <= 42; i++) {
      const x = (((i * 73) % 109) / 109 * 2 - 1) * half;
      g.fillStyle = i % 3 ? 'rgba(180, 160, 145, 0.28)' : 'rgba(205, 42, 58, 0.48)';
      g.fillRect(x, -8 - (i * 47 % 145), 1.4, 1.4);
    }
    // Stark monochrome obsidian chessboard floor receding into darkness
    const depth = (viewH - horizon) / unit;
    for (let row = 0, y = 0; y < depth; row++) {
      const next = (y + 7) * 1.55;
      const a = 18 + y * 0.85, b = 18 + next * 0.85;
      const count = Math.ceil(half / a);
      for (let x = -count; x < count; x++) {
        g.beginPath();
        g.moveTo(x * a, y);
        g.lineTo((x + 1) * a, y);
        g.lineTo((x + 1) * b, next);
        g.lineTo(x * b, next);
        g.closePath();
        g.fillStyle = (row + x) % 2 ? '#151318' : '#09080b';
        g.fill();
        g.lineWidth = 0.6;
        g.strokeStyle = 'rgba(190, 165, 130, 0.14)';
        g.stroke();
      }
      y = next;
    }
    g.fillStyle = 'rgba(205, 42, 58, 0.52)';
    g.fillRect(-half, 0, half * 2, 1.2);
    const shade = g.createLinearGradient(0, 0, 0, depth);
    shade.addColorStop(0, 'rgba(5, 4, 6, 0)');
    shade.addColorStop(1, 'rgba(5, 4, 6, 0.96)');
    g.fillStyle = shade;
    g.fillRect(-half, 0, half * 2, depth);

    if (impact < 0) {
      const focus = 1 - (1 - phase(0, 0.36)) ** 3;
      const fall = phase(0.37, 0.78);
      const size = 20 + focus * 64;
      g.globalAlpha = 1;
      g.save();
      g.translate(-30 * fall, 30);
      g.rotate(fall * fall * Math.PI / 2 - 0.14 * Math.sin(fall * Math.PI));
      g.drawImage(sprite, -size / 2, -size * 12 / 14, size, size);
      g.restore();
    } else if (impact < 1.28 && !short) {
      g.globalAlpha = 1 - phase(1.16, 1.68);
      if (impact < 0.35) {
        g.strokeStyle = '#ffca6b';
        g.lineWidth = 3 * (1 - impact / 0.35);
        g.beginPath();
        g.ellipse(0, 30, 24 + 520 * impact, 4 + 105 * impact, 0, 0, Math.PI * 2);
        g.stroke();
      }
      for (const q of shards) {
        const x = q.x + q.vx * impact;
        // Ballistic flight, then one damped bounce off the tiles.
        const hit = (q.vy + Math.sqrt(q.vy ** 2 - 1200 * q.y)) / 600;
        const after = impact - hit;
        const y = after < 0 ? q.y - q.vy * impact + 300 * impact ** 2
          : Math.min(0, after * (300 * after - 0.42 * (600 * hit - q.vy)));
        g.fillStyle = q.color;
        g.fillRect(x, 30 + y, q.size, q.size);
      }
    }
    // Hand-lettered pixel type. The letters land separately and settle together.
    mateGlyphs.forEach((rows, index) => {
      const start = 0.83 + index * 0.075;
      const drop = phase(start, start + 0.22);
      if (!drop) return;
      g.save();
      g.globalAlpha = Math.min(1, drop * 3);
      const settle = phase(start + 0.22, start + 0.42);
      g.translate((index - 1) * 68, -49 - (1 - drop * drop) * 130 - 6 * Math.sin(settle * Math.PI));
      g.transform(1, 0, -0.13, 1, 0, 0);
      const paint = (color, dx, dy, pad) => {
        g.fillStyle = color;
        rows.forEach((row, y) => {
          for (let x = 0; x < 7; x++) if (row[x] === '1') {
            g.fillRect((x - 3.5) * 8 + dx - pad, (y - 3.5) * 10 + dy - pad, 8 + pad * 2, 10 + pad * 2);
          }
        });
      };
      paint('#040305', -2, 5, 3);
      paint('#8c1522', -2, 5, 0.4);
      paint('#1d191a', 0, 1.5, 0.4);
      const metal = g.createLinearGradient(0, -35, 0, 35);
      metal.addColorStop(0, '#f7f3eb');
      metal.addColorStop(0.52, '#d8d0c4');
      metal.addColorStop(0.53, '#9e9589');
      metal.addColorStop(1, '#5e564e');
      paint(metal, 0, 0, 0.18);
      g.restore();
    });
    g.restore();
  }

  let fireHoldTime = 0;
  let fireLatched = false;
  let magnusCooldown = 0;
  let magnusToastTimer = 0;
  let selectedMask = 'pawn';
  let selectedWeapon = 'pawn';
  let selectedAbility = 'pawn';
  let selectedLocation = 'house';
  let startLocation = 'house';
  let campaignStartLocation = 'house';

  function restoreLoadout(mask, weapon, ability) {
    const pool = getActivePieces();
    const valid = id => pool.some(piece => piece.id === id);
    selectedMask = valid(mask) ? mask : 'pawn';
    selectedWeapon = valid(weapon) ? weapon : selectedMask;
    selectedAbility = valid(ability) ? ability : selectedMask;
  }
  let bestScore = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  bestScoreMenu.textContent = String(bestScore).padStart(5, '0');

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let renderScale = 1;
  let renderOffX = 0;
  let renderOffY = 0;

  const keys = new Set();
  const mouse = { sx: 0, sy: 0, lx: LOW_W / 2, ly: LOW_H / 2, wx: MAP_W / 2, wy: MAP_H / 2, down: false };

  let time = 0;
  let hitstop = 0;
  let shake = 0;
  let chromaticFlash = 0;
  let hurtFlash = 0;
  let lowHpPulse = 0;
  let heartbeatTimer = 0;
  let breathTimer = 0;
  let breathStress = 0;
  let screamTargetFloor = 25 + Math.floor(Math.random() * 76); // 1 random floor between 25 and 100
  let screamTargetEnemyIdx = 1;
  let floorKillCount = 0;
  let screamAlreadyPlayed = false;
  let lowHpEmbers = [];
  let floorNum = 1;
  let palette = LOCATIONS[0].floors[0].palette;
  let currentMap = LOCATIONS[0].floors[0].map;
  let score = 0;
  let cash = 0;
  let kills = 0;
  let combo = 0;
  let comboTimer = 0;
  let stageClearTimer = 0;
  let upgrades = {
    dmg: 0, spd: 0, multi: 0, pierce: 0, armor: 0,
    moveSpd: 0, stamina: 0, bounce: 0, vamp: 0, crit: 0, cooldown: 0,
    greed: 0, bonusCash: 0, shield: 0, fastBullet: 0, splash: 0, regen: 0, execute: 0,
    weaponDmg: 0, weaponMag: 0, skillPow: 0, skillCd: 0,
  };

  const UPGRADE_DEFS = [
    { id: 'weaponDmg', name: 'УСИЛЕНИЕ ОРУЖИЯ', desc: '+25% к урону за уровень', max: 5, baseCost: 130, step: 95 },
    { id: 'weaponMag', name: 'УВЕЛИЧЕННЫЙ МАГАЗИН', desc: '+4 патрона и −12% времени перезарядки за уровень', max: 5, baseCost: 120, step: 90 },
    { id: 'skillPow', name: 'НАВЫК: МОЩЬ +', desc: '+25% сила и урон навыка', max: 5, baseCost: 160, step: 120 },
    { id: 'skillCd', name: 'НАВЫК: ОТКАТ -', desc: '-16% перезарядка навыка', max: 4, baseCost: 170, step: 130 },
    { id: 'dmg', name: 'КАЛИБР +', desc: '+28% урона, крупнее пули', max: 5, baseCost: 120, step: 90 },
    { id: 'spd', name: 'ТЕМП ОГНЯ', desc: '−16% к интервалу между выстрелами за уровень', max: 5, baseCost: 140, step: 100 },
    { id: 'multi', name: 'МУЛЬТИ-СТВОЛ', desc: '+1 доп. пуля в залпе', max: 4, baseCost: 220, step: 180 },
    { id: 'pierce', name: 'ПРОБИТИЕ', desc: 'Пули пробивают насквозь', max: 3, baseCost: 200, step: 160 },
    { id: 'armor', name: 'БРОНЕЖИЛЕТ', desc: '+1 HP и полный ремонт', max: 6, baseCost: 180, step: 140 },
    { id: 'moveSpd', name: 'ТУРБО-ШАГ', desc: '+12% скорость ходьбы', max: 5, baseCost: 160, step: 120 },
    { id: 'stamina', name: 'АДРЕНАЛИН', desc: '+35% запас выносливости', max: 4, baseCost: 150, step: 120 },
    { id: 'bounce', name: 'РИКОШЕТ +', desc: '+1 отскок пуль от стен', max: 3, baseCost: 260, step: 200 },
    { id: 'vamp', name: 'ВАМПИРИЗМ', desc: '+8% шанс +1 HP за килл', max: 5, baseCost: 340, step: 260 },
    { id: 'crit', name: 'КРИТ-УДАР', desc: '+12% шанс на x2 урон', max: 5, baseCost: 320, step: 240 },
    { id: 'cooldown', name: 'РЕАКТОР', desc: '-15% откат навыка и Q', max: 4, baseCost: 300, step: 220 },
    { id: 'greed', name: 'ЗОЛОТОЙ ДРОП', desc: '+25% кэша ($) за убийства', max: 4, baseCost: 350, step: 280 },
    { id: 'bonusCash', name: 'ПРИЗОВЫЕ +', desc: '+$8 кэша за каждого врага', max: 5, baseCost: 220, step: 160 },
    { id: 'shield', name: 'ЩИТ-СФЕРА', desc: 'Дольше неуязвимость после удара', max: 4, baseCost: 240, step: 180 },
    { id: 'fastBullet', name: 'ГИПЕР-ПУЛЯ', desc: '+20% скорость полёта пуль', max: 4, baseCost: 190, step: 150 },
    { id: 'splash', name: 'ВЗРЫВ-ПАТРОН', desc: 'Взрывная волна при попадании', max: 4, baseCost: 420, step: 320 },
    { id: 'regen', name: 'РЕГЕНЕРАЦИЯ', desc: '+1 HP за каждый новый этаж', max: 4, baseCost: 360, step: 280 },
    { id: 'execute', name: 'ДОБИВАНИЕ', desc: '+40% урон по врагам <50% HP', max: 3, baseCost: 380, step: 300 },
  ];

  const GRANDMASTERS = [
    { id: 'tal', name: 'МИХАИЛ ТАЛЬ', title: 'ТАКТИКА: ЖЕРТВА И ШТУРМ', quote: 'Пожертвуем всё!', color: '#ff3b4e', hpMul: 4.2, style: 'tal' },
    { id: 'kasparov', name: 'ГАРРИ КАСПАРОВ', title: 'ТАКТИКА: ПОЗИЦИОННЫЙ ПРЕСС', quote: 'Позиция безнадёжна.', color: '#19f0e8', hpMul: 5.0, style: 'kasparov' },
    { id: 'magnus', name: 'МАГНУС КАРЛСЕН', title: 'ТАКТИКА: ЭНДШПИЛЬ -1000', quote: 'chess-1007. Погнали.', color: '#ffe24a', hpMul: 6.2, style: 'magnus' },
  ];

  // Undertale-style duel box bounds (in map coords) on every 10th floor!
  const DUEL_BOX = {
    x: 112,
    y: 120,
    w: MAP_W - 224,
    h: 224,
  };
  let isDuelFloor = false;
  let bossRushMode = false;
  let training = null;
  let coop = null;
  const trainingHud = document.getElementById('trainingHud');
  const trainingModes = {
    static: { title: 'МИШЕНИ', hint: 'ЧЕТЫРЕ ЦЕЛИ · ОДНА СО ЩИТОМ', targets: [[6, 6], [13, 8], [8, 10], [15, 10]] },
    moving: { title: 'ДВИЖЕНИЕ', hint: 'ПОПАДАЙ ПО ДВИЖУЩИМСЯ ЦЕЛЯМ', targets: [[7, 5], [15, 6], [7, 11], [15, 10]], moving: true },
    defense: { title: 'УКЛОНЕНИЕ', hint: 'УКЛОНЯЙСЯ ОТ ВЫСТРЕЛОВ', targets: [[6, 6], [13, 8], [8, 10], [15, 10]], shoots: true },
    timed: { title: '30 СЕКУНД', hint: 'ПОБЕЙ СВОЙ РЕКОРД ПО УРОНУ', targets: [[7, 5], [15, 6], [7, 11], [15, 10]], moving: true, duration: 30 },
  };
  const trainingModeSelect = document.getElementById('trainingModeSelect');
  const trainingWeaponSelect = document.getElementById('trainingWeaponSelect');
  const trainingBuildBtn = document.getElementById('trainingBuildBtn');
  const trainingMap = Array.from({ length: MAP_ROWS }, (_, y) =>
    Array.from({ length: MAP_COLS }, (_, x) => {
      if (!x || !y || x === MAP_COLS - 1 || y === MAP_ROWS - 1) return '#';
      if (x === 8 && y === 8) return 'P';
      if ((x === 9 || x === 11) && y >= 7 && y <= 9) return '#';
      return '.';
    }).join(''));
  let bossFromFloor = false;
  let activeBossDef = null;
  let bossClock = 60;
  let playerClock = 60;
  let defeatedBosses = new Set();
  const BOSS_LIST = [
    { id: 'tal', name: 'МИХАИЛ ТАЛЬ', elo: 2705, style: 'tal', color: '#ff3b4e', hp: 750, quote: 'Жертвую всё!' },
    { id: 'hikaru', name: 'ХИКАРУ НАКАМУРА', elo: 2802, style: 'kasparov', color: '#19f0e8', hp: 860, quote: 'Слишком медленно.' },
    { id: 'sindarov', name: 'ЖАВОХИР СИНДАРОВ', elo: 2682, style: 'tal', color: '#5cc8ff', hp: 800, quote: 'Поехали!' },
    { id: 'kasparov', name: 'ГАРРИ КАСПАРОВ', elo: 2851, style: 'kasparov', color: '#ff8a47', hp: 980, quote: 'Позиция безнадёжна.' },
    { id: 'karpov', name: 'АНАТОЛИЙ КАРПОВ', elo: 2780, style: 'kasparov', color: '#4eff8b', hp: 920, quote: 'Ты в цугцванге.' },
    { id: 'gukesh', name: 'ГУКЕШ (GUKESH D)', elo: 2794, style: 'tal', color: '#ffe24a', hp: 940, quote: 'Чемпионский темп!' },
    { id: 'fischer', name: 'БОББИ ФИШЕР', elo: 2785, style: 'apex', color: '#d46bff', hp: 1050, quote: 'Я верю в истину.' },
    { id: 'capablanca', name: 'Х. Р. КАПАБЛАНКА', elo: 2725, style: 'kasparov', color: '#ffe24a', hp: 880, quote: 'Простота — сила.' },
    { id: 'alekhine', name: 'АЛЕКСАНДР АЛЕХИН', elo: 2740, style: 'tal', color: '#ff2e93', hp: 1000, quote: 'Комбинация неизбежна!' },
    { id: 'lasker', name: 'ЭМАНУИЛ ЛАСКЕР', elo: 2720, style: 'kasparov', color: '#7cb5ff', hp: 840, quote: 'Заставь ошибиться.' },
    { id: 'kramnik', name: 'ВЛАДИМИР КРАМНИК', elo: 2817, style: 'apex', color: '#19f0e8', hp: 1040, quote: 'Железная защита.' },
    { id: 'anand', name: 'ВИШВАНАТАН АНАНД', elo: 2817, style: 'tal', color: '#ff9f1c', hp: 960, quote: 'Молниеносный расчёт!' },
    { id: 'caruana', name: 'ФАБИАНО КАРУАНА', elo: 2844, style: 'apex', color: '#ff3b4e', hp: 1150, quote: 'Точность до конца.' },
    { id: 'ding', name: 'ДИН ЛИЖЭНЬ', elo: 2816, style: 'kasparov', color: '#4eff8b', hp: 1100, quote: 'Спокойный мат.' },
    { id: 'nepo', name: 'ЯН НЕПОМНЯЩИЙ', elo: 2795, style: 'apex', color: '#ff69b4', hp: 1220, quote: 'Пора играть остро.' },
  ];
  const AVAILABLE_GM_PORTRAITS = new Set([
    'tal', 'hikaru', 'sindarov', 'kasparov', 'karpov', 'gukesh', 'fischer', 'magnus',
  ]);
  const _gmImgFailed = new Set();
  let _bossCamCanvas = null;
  const GM_IMAGES = {};
  for (const b of BOSS_LIST) {
    if (!AVAILABLE_GM_PORTRAITS.has(b.id)) {
      _gmImgFailed.add(b.id);
      continue;
    }
    const img = new Image();
    img.onerror = () => _gmImgFailed.add(b.id);
    img.src = `img/gm/${b.id}.jpg`;
    GM_IMAGES[b.id] = img;
  }
  function getBossCamCanvas() {
    if (!_bossCamCanvas) {
      _bossCamCanvas = document.createElement('canvas');
      _bossCamCanvas.width = 24;
      _bossCamCanvas.height = 24;
      drawMagnusPortrait(false, _bossCamCanvas);
    }
    return _bossCamCanvas;
  }
  let pendingSpawns = [];
  let world = 1;
  const worldFloors = [0, 100, 200, 100];
  let world2Unlocked = false;
  let world3Unlocked = false;
  let magnusElo = 2500;
  let pieceBuffs = { dmgMul: 1, jumpMul: 1, extraBounce: 0, bonusHp: 0, fireMul: 1 };
  let solvedPuzzles = new Set();
  try {
    const sp = JSON.parse(localStorage.getItem(PUZZLES_KEY) || '[]');
    if (Array.isArray(sp)) solvedPuzzles = new Set(sp);
  } catch {}
  try {
    const meta = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    world3Unlocked = !!meta?.world3Unlocked || meta?.world === 3 || (meta?.world === 2 && !!meta.storyComplete);
    world2Unlocked = world3Unlocked || !!meta?.world2Unlocked || meta?.world === 2;
    if (meta?.world === 2 || meta?.world === 3) world = meta.world;
    // Existing saves predate the archive. Include chapters already passed.
    if (meta && tapes[meta.world || 1]) {
      for (const side of [1, 2, 3]) {
        for (const floor of Object.keys(tapes[side])) {
          if ((side === 1 && world2Unlocked) || (side === 2 && world3Unlocked) || (side === (meta.world || 1) && Number(floor) < meta.floorNum)) {
            unlocked.add(side + '-' + floor);
          }
        }
      }
    }
  } catch {}

  function saveGame() {
    if (training || coop || survival) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        floorNum,
        score,
        cash,
        kills,
        selectedMask,
        selectedWeapon,
        selectedAbility,
        selectedLocation,
        campaignStartLocation,
        upgrades,
        world,
        world2Unlocked, world3Unlocked,
        pendingTape, storyComplete,
        magnusElo,
        pieceBuffs,
        screamAlreadyPlayed,
        screamTargetFloor,
        ts: Date.now(),
      }));
    } catch {}
    syncContinueBtn();
  }

  function loadSaveData(key = SAVE_KEY) {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      return null;
    }
  }

  function syncContinueBtn() {
    const data = loadSaveData();
    if (continueBtn) {
      if (data && data.floorNum >= 1 && !data.storyComplete) {
        const tag = 'АБВ'[(data.world || 1) - 1];
        continueBtn.textContent = `↻ ПРОДОЛЖИТЬ (${tag} · ЭТ.${data.floorNum})`;
        continueBtn.classList.remove('hidden');
      } else {
        continueBtn.classList.add('hidden');
      }
    }
    if (worldBtn) {
      if (world2Unlocked) {
        worldBtn.classList.remove('hidden');
        worldBtn.textContent = `МИР ${world} · ${worldFloors[world]} ЭТ. ▶`;
      } else {
        worldBtn.classList.add('hidden');
      }
    }
  }

  function continueGame(source = SAVE_KEY) {
    const data = loadSaveData(source === LEGACY_KEY ? LEGACY_KEY : SAVE_KEY);
    if (!data) { startGame(); return; }
    sfx.unlock();
    floorNum = Math.max(1, data.floorNum || 1);
    score = data.score || 0;
    cash = data.cash || 0;
    kills = data.kills || 0;
    campaignStartLocation = LOCATIONS.some(loc => loc.id === data.campaignStartLocation) ? data.campaignStartLocation : 'house';
    for (const id of Object.keys(upgrades)) upgrades[id] = data.upgrades?.[id] ?? 0;
    world = [2, 3].includes(data.world) ? data.world : 1;
    world3Unlocked ||= !!data.world3Unlocked || world === 3;
    world2Unlocked = world2Unlocked || !!data.world2Unlocked || world >= 2;
    restoreLoadout(data.selectedMask, data.selectedWeapon, data.selectedAbility);
    pendingTape = !!data.pendingTape;
    storyComplete = false;
    magnusElo = data.magnusElo || 2500;
    if (data.pieceBuffs) pieceBuffs = { ...pieceBuffs, ...data.pieceBuffs };
    if (typeof data.screamAlreadyPlayed === 'boolean') screamAlreadyPlayed = data.screamAlreadyPlayed;
    if (typeof data.screamTargetFloor === 'number' && data.screamTargetFloor >= 25 && data.screamTargetFloor <= 100) {
      screamTargetFloor = data.screamTargetFloor;
    }
    menuOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    state = 'playing';
    document.body.classList.add('no-cursor');
    syncTouchVisibility();
    if (world === 1 || !world2Unlocked) {
      if (PIECE_MAP[selectedMask]?.world === 2) {
        selectedMask = 'pawn';
        selectedWeapon = 'pawn';
        selectedAbility = 'pawn';
      }
    }
    buildUI();
    if (pendingTape) advanceCampaign();
    else loadFloor(floorNum, false);
  }

  // Strikes enabled, capped strictly at x20!
  function getMaxComboMult() { return 20; }
  function getComboMultiplier(c) { return c < 2 ? 1 : Math.min(20, c); }

  const getUpgradeCost = (u, levels = upgrades) => u.baseCost + (levels[u.id] ?? 0) * u.step;
  const canAffordAnyUpgrade = () =>
    UPGRADE_DEFS.some((u) => upgrades[u.id] < u.max && cash >= getUpgradeCost(u));

  let player = null;
  let enemies = [];
  let bullets = [];
  let beams = [];
  let particles = [];
  let popups = [];
  let screenBlood = [];
  let strikeBanner = null; // { text, life, maxLife }
  let ambientPieces = [];
  let camX = MAP_W / 2;
  let camY = MAP_H / 2;

  function addScreenBlood(intensity = 1) {
    if (!settings.fx || settings.lite) return;
    const count = Math.round(6 * intensity);
    for (let i = 0; i < count; i++) {
      // Edge-only blood (stays strictly on the sides so center view stays clean!)
      const edge = randInt(0, 3);
      let x, y;
      if (edge === 0) { x = rand(0, viewW * 0.13); y = rand(0, viewH); }
      else if (edge === 1) { x = rand(viewW * 0.87, viewW); y = rand(0, viewH); }
      else if (edge === 2) { x = rand(0, viewW); y = rand(0, viewH * 0.12); }
      else { x = rand(0, viewW); y = rand(viewH * 0.88, viewH); }
      const life = rand(1.1, 2.0);
      screenBlood.push({
        x,
        y,
        sz: Math.round(rand(8, 20) * Math.min(1.4, 0.85 + intensity * 0.2)),
        drip: rand(12, 38) * (edge === 2 ? 1.1 : 0.35),
        color: Math.random() < 0.2 ? '#ff2e93' : '#d61c4e',
        life,
        maxLife: life,
      });
    }
    if (screenBlood.length > 85) screenBlood.splice(0, screenBlood.length - 85);
  }

  // Heavy splatter when a brain-bomb piece explodes — keep center readable!
  function addScreenBloodBlast() {
    if (!settings.fx || settings.lite) return;
    const count = 14;
    for (let i = 0; i < count; i++) {
      // Bias splatters toward the outer edges so enemies stay visible.
      const left = Math.random() < 0.5;
      const x = left ? rand(0, viewW * 0.24) : rand(viewW * 0.76, viewW);
      const y = rand(viewH * 0.08, viewH * 0.88);
      const life = rand(1.1, 1.9);
      screenBlood.push({
        x,
        y,
        sz: Math.round(rand(12, 26)),
        drip: rand(18, 46),
        color: i % 4 === 0 ? '#ff6b9d' : i % 3 === 0 ? '#9c092a' : '#d61c4e',
        life,
        maxLife: life,
      });
    }
    if (screenBlood.length > 85) screenBlood.splice(0, screenBlood.length - 85);
  }

  // ==================== HELPERS ====================
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));

  function isWallTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return true;
    if (destroyedWalls[ty * MAP_COLS + tx]) return false;
    const tile = currentMap[ty][tx];
    return tile !== '.' && tile !== 'P';
  }

  function hasLineOfSight(ax, ay, bx, by) {
    const steps = Math.max(4, Math.ceil(dist(ax, ay, bx, by) / 8));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      if (isWallTile(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    return true;
  }

  function getAutoAimAngle(p) {
    let bestVisible = null;
    let bestVisD = Infinity;
    let bestAny = null;
    let bestAnyD = Infinity;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < bestAnyD) { bestAnyD = d; bestAny = e; }
      if (d < bestVisD && hasLineOfSight(p.x, p.y, e.x, e.y)) {
        bestVisD = d;
        bestVisible = e;
      }
    }
    const target = bestVisible || bestAny;
    if (target) return Math.atan2(target.y - p.y, target.x - p.x);
    return p.angle;
  }

  function moveWithWallCheck(ent, dx, dy) {
    // Sub-step movement so high speed / dashes / sprints can never tunnel through walls!
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      ent.x += sx;
      ent.y += sy;
      if (isDuelFloor) {
        ent.x = clamp(ent.x, DUEL_BOX.x + ent.r + 3, DUEL_BOX.x + DUEL_BOX.w - ent.r - 3);
        ent.y = clamp(ent.y, DUEL_BOX.y + ent.r + 3, DUEL_BOX.y + DUEL_BOX.h - ent.r - 3);
      } else {
        resolveCircleWalls(ent, ent.r);
        ent.x = clamp(ent.x, ent.r + 2, MAP_W - ent.r - 2);
        ent.y = clamp(ent.y, ent.r + 2, MAP_H - ent.r - 2);
      }
    }
  }

  function findLandingOverWall(p, tx, ty) {
    // Allow Knight jump & Joker teleport to pass OVER walls, never landing inside one!
    if (isDuelFloor) {
      return {
        x: clamp(tx, DUEL_BOX.x + p.r + 3, DUEL_BOX.x + DUEL_BOX.w - p.r - 3),
        y: clamp(ty, DUEL_BOX.y + p.r + 3, DUEL_BOX.y + DUEL_BOX.h - p.r - 3),
      };
    }
    const cx = clamp(tx, p.r + 24, MAP_W - p.r - 24);
    const cy = clamp(ty, p.r + 24, MAP_H - p.r - 24);
    const isClear = (x, y) => {
      const checks = [[0, 0], [p.r, 0], [-p.r, 0], [0, p.r], [0, -p.r],
        [p.r, p.r], [-p.r, p.r], [p.r, -p.r], [-p.r, -p.r]];
      for (const [ox, oy] of checks) {
        if (isWallTile(Math.floor((x + ox) / TILE), Math.floor((y + oy) / TILE))) return false;
      }
      return true;
    };
    if (isClear(cx, cy)) return { x: cx, y: cy };
    // Spiral search outward for nearest free floor tile on the other side!
    const direction = Math.atan2(ty - p.y, tx - p.x);
    for (let rad = 6; rad <= 60; rad += 6) {
      for (let i = 0; i < 12; i++) {
        const a = direction + (i / 12) * Math.PI * 2;
        const nx = clamp(cx + Math.cos(a) * rad, p.r + 24, MAP_W - p.r - 24);
        const ny = clamp(cy + Math.sin(a) * rad, p.r + 24, MAP_H - p.r - 24);
        if (isClear(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x: p.x, y: p.y };
  }

  function resolveCircleWalls(ent, r) {
    const minTx = Math.floor((ent.x - r) / TILE);
    const maxTx = Math.floor((ent.x + r) / TILE);
    const minTy = Math.floor((ent.y - r) / TILE);
    const maxTy = Math.floor((ent.y + r) / TILE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isWallTile(tx, ty)) continue;
        const rx = tx * TILE;
        const ry = ty * TILE;
        const cx = clamp(ent.x, rx, rx + TILE);
        const cy = clamp(ent.y, ry, ry + TILE);
        const dx = ent.x - cx;
        const dy = ent.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          const d = Math.sqrt(d2) || 0.001;
          const overlap = r - d;
          ent.x += (dx / d) * overlap;
          ent.y += (dy / d) * overlap;
        }
      }
    }
  }

  // ==================== UI BUILD ====================
  function syncPlayerMaxHp() {
    if (!player) return;
    const nextMax = PIECE_MAP[player.pieceId].baseHp + upgrades.armor;
    const ratio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
    player.maxHp = nextMax;
    player.hp = clamp(Math.round(ratio * nextMax), 1, nextMax);
  }

  function renderMenuPreview() {
    if (!previewPieceCanvas) return;
    const g = previewPieceCanvas.getContext('2d');
    g.clearRect(0, 0, 14, 14);
    g.drawImage(WHITE_SPRITES[selectedMask], 0, 0);
    drawPieceHat(g, 0, 0, 14);
    const pw = document.getElementById('previewWeaponCanvas');
    if (pw) {
      const wg = pw.getContext('2d');
      wg.imageSmoothingEnabled = false;
      wg.clearRect(0, 0, pw.width, pw.height);
      const wSpr = WEAPON_SPRITES[selectedWeapon] || WEAPON_SPRITES.pawn;
      if (wSpr) {
        const dx = Math.round((pw.width - wSpr.width) / 2);
        const dy = Math.round((pw.height - wSpr.height) / 2);
        wg.drawImage(wSpr, dx, dy);
      }
    }
    const pSpec = PIECE_MAP[selectedMask];
    previewPieceName.textContent = `${pSpec.baseHp} HP`;
    selPieceVal.textContent = pSpec.name;
    selWeaponVal.textContent = (WEAPON_MAP[selectedWeapon] || WEAPON_MAP.pawn).name;
    selAbilityVal.textContent = (ABILITY_MAP[selectedAbility] || ABILITY_MAP.pawn).name;
    const wLvlEl = document.getElementById('previewWeaponLvl');
    if (wLvlEl) {
      const levels = loadSaveData()?.upgrades || {};
      const wl = (levels.weaponDmg || 0) + (levels.weaponMag || 0);
      const bonus = affinity(selectedMask,selectedWeapon,selectedAbility);
      wLvlEl.textContent = `УР. ${wl} · БОНУС ${bonus>0?'+':''}${bonus}%`;
      wLvlEl.style.color = bonus < 0 ? '#ff8999' : '#65fff0';
    }
    const curCol = PIECE_COLORS[customColorIdx] || PIECE_COLORS[0];
    const colOwned = unlockedColors.has(curCol.id);
    const scEl = document.getElementById('selColorVal');
    if (scEl) scEl.textContent = colOwned ? curCol.name : `🔒 ${curCol.name}`;
    const buyColBtn = document.getElementById('buyColorBtn');
    if (buyColBtn) {
      buyColBtn.classList.toggle('hidden', colOwned);
      if (!colOwned) {
        buyColBtn.textContent = `КУПИТЬ · 🪙 ${curCol.cost.toLocaleString('ru-RU')}`;
        buyColBtn.classList.toggle('locked', bankCoins < curCol.cost);
      }
    }
    const curHat = PIECE_HATS[customHatIdx] || PIECE_HATS[0];
    const hatOwned = unlockedHats.has(curHat.id);
    const shEl = document.getElementById('selHatVal');
    if (shEl) shEl.textContent = hatOwned ? curHat.name : `🔒 ${curHat.name}`;
    const buyHatBtn = document.getElementById('buyHatBtn');
    if (buyHatBtn) {
      buyHatBtn.classList.toggle('hidden', hatOwned);
      if (!hatOwned) {
        buyHatBtn.textContent = `КУПИТЬ · 🪙 ${curHat.cost.toLocaleString('ru-RU')}`;
        buyHatBtn.classList.toggle('locked', bankCoins < curHat.cost);
      }
    }
    const coinsEl = document.getElementById('armoryCoinsVal');
    if (coinsEl) coinsEl.textContent = `🪙 ${bankCoins}`;
    if (selMapVal) {
      selMapVal.textContent = LOCATION_MAP[startLocation].name;
      document.getElementById('mapCaption').textContent = world>=2 ? 'КАРТА WI-FI' : 'СТАРТОВАЯ КАРТА';
    }
    const miniC = document.getElementById('menuMiniPieceCanvas');
    if (miniC) {
      const mg = miniC.getContext('2d');
      mg.clearRect(0, 0, 14, 14);
      mg.drawImage(WHITE_SPRITES[selectedMask], 0, 0);
      drawPieceHat(mg, 0, 0, 14);
    }
    const miniS = document.getElementById('menuMiniSummary');
    if (miniS) {
      miniS.textContent = `${pSpec.name} · ${(WEAPON_MAP[selectedWeapon] || WEAPON_MAP.pawn).name} · ${(ABILITY_MAP[selectedAbility] || ABILITY_MAP.pawn).name}`;
    }
  }

  function renderLoadoutChips() {
    if (!pieceChips) return;
    pieceChips.innerHTML = '';
    weaponChips.innerHTML = '';
    abilityChips.innerHTML = '';

    for (const p of PIECES) {
      const b = document.createElement('button');
      b.className = 'loadout-chip' + (selectedMask === p.id ? ' active' : '');
      b.textContent = `${p.name} (${p.baseHp}HP)`;
      b.addEventListener('click', () => {
        sfx.switch();
        selectedMask = p.id;
        if (player) {
          player.pieceId = p.id;
          syncPlayerMaxHp();
        }
        renderLoadoutChips();
        renderMenuPreview();
        updatePieceBarUI();
        updateHUD();
      });
      pieceChips.appendChild(b);
    }
    for (const w of WEAPONS) {
      const b = document.createElement('button');
      b.className = 'loadout-chip' + (selectedWeapon === w.id ? ' active' : '');
      b.textContent = w.name;
      b.addEventListener('click', () => {
        sfx.switch();
        selectedWeapon = w.id;
        if (player) player.weaponId = w.id;
        renderLoadoutChips();
        renderMenuPreview();
        updatePieceBarUI();
      });
      weaponChips.appendChild(b);
    }
    for (const a of ABILITIES) {
      const b = document.createElement('button');
      b.className = 'loadout-chip' + (selectedAbility === a.id ? ' active' : '');
      b.textContent = a.name;
      b.addEventListener('click', () => {
        sfx.switch();
        selectedAbility = a.id;
        if (player) player.abilityId = a.id;
        renderLoadoutChips();
        renderMenuPreview();
        updatePieceBarUI();
      });
      abilityChips.appendChild(b);
    }
  }

  function openLoadoutModal() {
    if (state !== 'playing') return;
    state = 'loadout';
    mouse.down = false;
    document.body.classList.remove('no-cursor');
    renderLoadoutChips();
    loadoutOverlay.classList.remove('hidden');
  }

  function closeLoadoutModal() {
    if (state !== 'loadout') return;
    state = 'playing';
    document.body.classList.add('no-cursor');
    loadoutOverlay.classList.add('hidden');
    updatePieceBarUI();
  }

  const getActivePieces = () => (training || (world >= 2 && world2Unlocked)) ? PIECES : CLASSIC_PIECES;

  function buildUI() {
    pieceBar.innerHTML = '';
    if (menuPiecesGrid) menuPiecesGrid.innerHTML = '';

    for (const p of getActivePieces()) {
      // Bottom HUD slot
      const slot = document.createElement('button');
      slot.className = 'piece-slot';
      slot.dataset.piece = p.id;
      const iconCanvas = document.createElement('canvas');
      iconCanvas.width = 14;
      iconCanvas.height = 14;
      iconCanvas.getContext('2d').drawImage(WHITE_SPRITES[p.id], 0, 0);
      slot.innerHTML = `<span class="slot-key">${p.key}</span>`;
      slot.appendChild(iconCanvas);
      const nameEl = document.createElement('span');
      nameEl.className = 'slot-name';
      nameEl.textContent = p.name;
      slot.appendChild(nameEl);
      slot.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state === 'playing') selectPiece(p.id);
      });
      pieceBar.appendChild(slot);
    }

    renderMenuPreview();
    renderLoadoutChips();
  }

  function updatePieceBarUI() {
    const id = player ? player.pieceId : selectedMask;
    const abId = player ? player.abilityId : selectedAbility;
    const abSpec = ABILITY_MAP[abId] || ABILITY_MAP.pawn;
    for (const el of pieceBar.children) {
      el.classList.toggle('active', el.dataset.piece === id);
    }
    abilityName.textContent = abSpec.name;
    abilityHint.textContent = abSpec.hint;
    if (training) {
      document.getElementById('trainingAbility').textContent = abSpec.name + ' · ' + abSpec.hint;
    }
  }

  // ==================== RESIZE ====================
  function resize() {
    const vv = window.visualViewport;
    const width = Math.round(vv ? vv.width : window.innerWidth);
    const height = Math.round(vv ? vv.height : window.innerHeight);
    // Android can report an empty viewport while rotating the WebView.
    if (!(width > 0 && height > 0)) return;
    if (defeatScene) defeatScene.painted = false;
    viewW = width;
    viewH = height;
    if (screenCanvas.width !== viewW) screenCanvas.width = viewW;
    if (screenCanvas.height !== viewH) screenCanvas.height = viewH;
    sctx.imageSmoothingEnabled = false;

    const sx = viewW / LOW_W;
    const sy = viewH / LOW_H;
    // Portrait follows the player more closely. Duels need the whole broadcast frame.
    const portrait = isTouchDevice && viewH > viewW && !isDuelFloor;
    renderScale = portrait ? Math.min(viewW / 288, sy * 0.52) : Math.min(sx, sy);
    renderOffX = Math.round((viewW - LOW_W * renderScale) / 2);
    renderOffY = Math.round((viewH - LOW_H * renderScale) / 2);
  }

  function updateMouseWorld() {
    mouse.lx = (mouse.sx - renderOffX) / renderScale;
    mouse.ly = (mouse.sy - renderOffY) / renderScale;
    mouse.wx = mouse.lx - LOW_W / 2 + camX;
    mouse.wy = mouse.ly - LOW_H / 2 + camY;
  }

  // ==================== FLOOR & SPAWNING ====================
  function showBanner(title, sub) {
    stageBannerTitle.textContent = title;
    stageBannerSub.textContent = sub;
    stageBanner.classList.remove('hidden');
    stageBanner.style.animation = 'none';
    void stageBanner.offsetWidth;
    stageBanner.style.animation = '';
    setTimeout(() => stageBanner.classList.add('hidden'), 1650);
  }

  // Optional objectives run on combat time. Only ordinary floors create them.
  const missionHud = document.getElementById('missionHud');
  let mission = null;
  let trap = null;
  let floorMutator = null;
  let lootDrops = [];
  let secretChest = null;
  let pawnPromo = null;
  let shockwaves = [];
  let ghostTrails = [];
  let ambientMotes = [];

  function addShockwave(x, y, color = '#ffe24a', maxR = 44) {
    shockwaves.push({ x, y, r: 4, maxR, color, life: 0.36, maxLife: 0.36 });
  }

  function initAmbientMotes(color) {
    ambientMotes = [];
    if (settings.lite) return;
    const count = isTouchDevice ? 12 : 28;
    for (let i = 0; i < count; i++) {
      ambientMotes.push({
        x: rand(0, MAP_W),
        y: rand(0, MAP_H),
        vx: rand(-14, 14),
        vy: rand(12, 34),
        sz: Math.random() < 0.35 ? 2 : 1,
        color,
      });
    }
  }

  // The commentator has one move at a time. Use combat time for
  // hazards, real playing time for Undertale-style pixel typewriter subtitles.
  let interference = null;
  let nextMove = 0;
  let reactionDue = false;
  let reply = null;
  const recentLines = new Map();
  let magnusFullText = '';
  let magnusTypeIdx = 0;
  let magnusTypeTimer = 0;
  const MAGNUS_CHAR_STEP = 0.036;

  function magnusSays(lines, hint = '') {
    const group = lines[0][0];
    const choices = lines.filter(([id]) => id !== recentLines.get(group));
    const [id, line] = choices.length ? choices[randInt(0, choices.length - 1)] : lines[0];
    recentLines.set(group, id);
    magnusFullText = '* ' + line;
    magnusTypeIdx = 0;
    magnusTypeTimer = 0;
    magnusToastText.textContent = '';
    magnusHint.textContent = hint;
    magnusToast.classList.add('typing');
    magnusToast.classList.remove('hidden');
    magnusToastTimer = Math.max(3.2, magnusFullText.length * MAGNUS_CHAR_STEP + 1.8);
  }

  function resetCommentator() {
    interference = null;
    fireHoldTime = magnusToastTimer = 0;
    magnusFullText = '';
    magnusTypeIdx = 0;
    magnusTypeTimer = 0;
    magnusToastText.textContent = '';
    magnusCooldown = 5.5;
    nextMove = (floorNum - 1) % 3;
    reactionDue = false;
    reply = null;
    magnusToast.classList.remove('typing');
    magnusToast.classList.add('hidden');
  }

  function inMagnusZone() {
    const m = interference;
    return m && m.kind === 'slow' && dist(m.x, m.y, player.x, player.y) <= m.radius;
  }

  function updateCommentator(dt, worldDt) {
    if (magnusToastTimer > 0) {
      if (magnusTypeIdx < magnusFullText.length) {
        magnusTypeTimer -= dt;
        while (magnusTypeTimer <= 0 && magnusTypeIdx < magnusFullText.length) {
          const ch = magnusFullText[magnusTypeIdx++];
          magnusToastText.textContent = magnusFullText.slice(0, magnusTypeIdx);
          playTypeBlip(ch, 'МАГНУС');
          magnusTypeTimer += (ch === '.' || ch === '!' || ch === '?') ? 0.14 : (ch === ',' ? 0.08 : MAGNUS_CHAR_STEP);
        }
        if (magnusTypeIdx >= magnusFullText.length) {
          magnusToast.classList.remove('typing');
        }
      }
      magnusToastTimer = Math.max(0, magnusToastTimer - dt);
      if (!magnusToastTimer) {
        magnusToast.classList.remove('typing');
        magnusToast.classList.add('hidden');
      }
    }
    if (stageClearTimer || !enemies.some(e => e.hp > 0)) {
      if (interference || magnusToastTimer) resetCommentator();
      return;
    }
    magnusCooldown -= dt;
    const m = interference;
    if (m) {
      if (m.kind === 'slow' && m.left > 1.8 && !inMagnusZone()) reply = 'escaped';
      m.left -= worldDt;
      if (m.left <= 0 || (m.kind === 'shield' && (m.target.hp <= 0 || !m.hits))) {
        magnusHint.textContent = '';
        interference = null;
        if (m.kind === 'knight') {
          spawnPixels(m.x, m.y, '#ff5783', 18, 110);
          sfx.slam();
          if (dist(m.x, m.y, player.x, player.y) <= m.radius) damagePlayer(1);
          else {
            reply = 'missed';
            addPopup(m.x, m.y - 5, 'МИМО!', '#4eff8b');
          }
        }
      }
      return;
    }
    if (magnusToastTimer > 0) return;
    if (reactionDue && (reply || magnusCooldown <= 2.8)) {
      reactionDue = false;
      if (combo >= 4) magnusSays([[1, 'Хорошая серия. Я даже сел ровнее.'], [2, 'Ja. Ещё ход, и я начну думать.'], [3, 'А ты точно играешь первый раз?']]);
      else if (player.hp === 1) magnusSays([[4, 'Одна жизнь. Очень смелый дебют.'], [5, 'Береги последнюю. Запасных нет.']]);
      else if (player.slowMo > 0) magnusSays([[6, 'Ты замедлил даже мои часы.']]);
      else if (mission && mission.progress === mission.goal) magnusSays([[7, 'И приз забрал. Скромно.'], [8, 'Ладно. Этот ход я запишу.']]);
      else if (reply === 'missed') magnusSays([[24, 'Промах? Я просто проверял.'], [25, 'На этот раз ты быстрее.']]);
      else if (reply === 'broken') magnusSays([[26, 'Щит был почти новый.'], [27, 'Два попадания. Ты считал?']]);
      else if (reply === 'escaped') magnusSays([[28, 'Уже вышел? А я только привык.']]);
      reply = null;
      if (magnusToastTimer) magnusCooldown = Math.max(magnusCooldown, 4.2);
    }
    if (magnusCooldown > 0) return;
    // Keep the bullet arena readable during boss duels.
    if (isDuelFloor) {
      if (activeBossDef?.id === 'magnus') magnusSays([[9, 'Я бы ушёл влево. Но я за чёрных.'], [10, 'Шах тебе. Подсказать?'], [11, 'Ты так и собирался сыграть?']]);
      else magnusSays([[12, 'Тик-так. Я могу и подождать.'], [13, 'Мало места? А доска стандартная.'], [14, 'Часы идут. А ты?']]);
      magnusCooldown = 10;
      reactionDue = true;
      return;
    }
    if (!mission || player.jump || player.dash) return;
    // Avoid stacking a new strike on top of the rook warning.
    if (trap && (trap.warning > 0 || trap.flash > 0 || trap.wait < 1.9)) return;
    if (nextMove === 1) {
      let target = null, nearest = Infinity;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const d = dist(e.x, e.y, player.x, player.y);
        if (d < nearest) { target = e; nearest = d; }
      }
      interference = { kind: 'shield', target, hits: 2, left: 3.5 };
      magnusSays(fireHoldTime >= 2
        ? [[15, 'Вот щит. Продолжай стрелять.'], [16, 'Зажал кнопку? Я тоже.']]
        : [[17, 'Два удара, и щита нет.'], [18, 'Эту фигуру я пока оставлю.']], 'ЩИТ · Разбей двумя попаданиями');
    } else if (nextMove === 2) {
      interference = { kind: 'slow', x: player.x, y: player.y, radius: 46, left: 3.8 };
      magnusSays([[19, 'Медленнее. Мы же играем в классику.'], [20, 'Nei. Теперь в моём темпе.']], 'ЗАМЕДЛЕНИЕ · Выйди из синего круга');
    } else {
      interference = { kind: 'knight', x: player.x, y: player.y, radius: 32, left: 1.65 };
      magnusSays([[21, 'Конь летит. Ты ещё здесь?'], [22, 'Шах конём. Сюрприз.'], [23, 'Конь идёт. Шаг в сторону.']], 'УДАР · Выйди из красного круга');
    }
    nextMove = (nextMove + 1) % 3;
    magnusCooldown = 8;
    reactionDue = true;
  }

  function drawCommentatorMove() {
    const m = interference;
    if (!m || m.kind === 'shield') return;
    const strike = m.kind === 'knight';
    ctx.save();
    ctx.translate(Math.round(m.x), Math.round(m.y));
    ctx.fillStyle = strike ? '#ff204237' : '#4687ff44';
    ctx.strokeStyle = strike ? '#ff4567' : '#69baff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = strike ? '#ffe19b' : '#c1edff';
    ctx.beginPath();
    ctx.arc(0, 0, m.radius - 3, -Math.PI / 2, Math.PI * (2 * m.left / (strike ? 1.65 : 3.8) - 0.5));
    ctx.stroke();
    if (strike) {
      ctx.drawImage(BLACK_SPRITES.knight, -9, -Math.round(9 + 22 * m.left), 18, 18);
    } else {
      ctx.fillStyle = '#9ac9ff';
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(19 * i - 4, -4, 3, 9);
        ctx.fillRect(19 * i + 1, -4, 3, 9);
      }
    }
    ctx.restore();
  }

  function resetEvents() {
    resetCommentator();
    if (pawnPromo && pawnPromo.timer > 0 && player) {
      player.pieceId = pawnPromo.prevPieceId;
      player.weaponId = pawnPromo.prevWeaponId;
      player.abilityId = pawnPromo.prevAbilityId;
    }
    mission = trap = floorMutator = secretChest = pawnPromo = null;
    lootDrops = [];
    shockwaves = [];
    ghostTrails = [];
    ambientMotes = [];
    missionHud.hidden = true;
  }

  function startEvents(num, tiles) {
    const steps = p => flowDist[Math.floor(p.y / TILE) * MAP_COLS + Math.floor(p.x / TILE)];
    const nearby = tiles.filter(p => steps(p) >= 4 && steps(p) <= 8);
    const pick = list => list[randInt(0, list.length - 1)];
    const kind = ['hunt', 'hold', 'combo', 'route'][(num - 1) % 4];
    const m = mission = { kind, progress: 0, goal: 1, left: 12, points: [], result: '' };
    if (kind === 'hunt') {
      m.target = enemies.slice().sort((a, b) => steps(a) - steps(b))[0];
      m.points = [m.target];
    } else if (kind === 'hold' && nearby.length) {
      m.points = [pick(nearby)];
      m.goal = 1.5;
      m.left = 15;
    } else if (kind === 'route' && nearby.length) {
      const first = pick(nearby);
      const next = tiles.filter(p => steps(p) <= 10 && steps(p) >= 3 && dist(first.x, first.y, p.x, p.y) >= 96);
      if (next.length) {
        m.points = [first, pick(next)];
        m.goal = 2;
        m.left = 18;
      }
    }
    if (!m.points.length) {
      m.kind = 'combo';
      m.goal = 4;
    }
    if (num >= 3) trap = { wait: 4.4, cells: [], warning: 0, flash: 0 };

    // Chess mode (time control / mutator) rotates on EVERY ordinary floor!
    const muts = [
      { id: 'classic', name: 'КЛАССИКА', desc: 'Спокойный темп · +1 HP на старте', color: '#e8edf7', timer: 0, penaltyCd: 0, rewarded: false },
      { id: 'rapid', name: 'РАПИД', desc: 'x1.18 скорость · x1.4$', color: '#7cb5ff', timer: 0, penaltyCd: 0, rewarded: false },
      { id: 'blitz', name: 'БЛИЦ', desc: 'x1.35 скорость · x2$', color: '#19f0e8', timer: 0, penaltyCd: 0, rewarded: false },
      { id: 'bullet', name: 'ПУЛЯ', desc: 'x1.55 скорость · x1.4 темп · x2.5$', color: '#4eff8b', timer: 0, penaltyCd: 0, rewarded: false },
      { id: 'zeitnot', name: 'ЦЕЙТНОТ', desc: '28с · +$120', color: '#ffe24a', timer: 28, penaltyCd: 0, rewarded: false },
      { id: 'gambit', name: 'ГАМБИТ', desc: 'x2.5 урон / x2 входящий · x2$', color: '#ff2e93', timer: 0, penaltyCd: 0, rewarded: false },
      { id: 'armageddon', name: 'АРМАГЕДДОН', desc: 'x2 урон · x3$ · без аптечек', color: '#ff3b4e', timer: 0, penaltyCd: 0, rewarded: false },
    ];
    floorMutator = muts[(num - 1) % muts.length];
    if (floorMutator.id === 'classic' && player && num > 1) {
      player.hp = Math.min(player.maxHp, player.hp + 1);
    } else if (floorMutator.id === 'rapid') {
      for (const e of enemies) e.speed = Math.round(e.speed * 1.18);
    } else if (floorMutator.id === 'blitz') {
      for (const e of enemies) e.speed = Math.round(e.speed * 1.35);
    } else if (floorMutator.id === 'bullet') {
      for (const e of enemies) e.speed = Math.round(e.speed * 1.55);
    } else if (floorMutator.id === 'armageddon') {
      for (const e of enemies) e.speed = Math.round(e.speed * 1.4);
    }
    initAmbientMotes(floorMutator.color);

    // Secret chest "№ 1007" every 4th floor!
    if (num >= 4 && num % 4 === 0 && tiles.length) {
      const far = tiles.filter(p => dist(p.x, p.y, player.x, player.y) >= 120);
      const spot = far.length ? pick(far) : pick(tiles);
      secretChest = { x: spot.x, y: spot.y, opened: false, pulse: 0 };
    }

    // In-combat Pawn Promotion zone ("8-Й РЯД") when playing as pawn!
    if (player && player.pieceId === 'pawn' && tiles.length) {
      const topRow = tiles.slice().sort((a, b) => a.y - b.y).slice(0, 12);
      const farTop = topRow.filter(p => dist(p.x, p.y, player.x, player.y) >= 80);
      const spot = farTop.length ? pick(farTop) : pick(topRow);
      pawnPromo = { x: spot.x, y: spot.y, used: false, timer: 0, prevPieceId: 'pawn', prevWeaponId: player.weaponId, prevAbilityId: player.abilityId };
    }

    missionHud.hidden = false;
    renderMissionHud();
  }

  function spawnLootDrop(x, y) {
    const kinds = (floorMutator && floorMutator.id === 'armageddon')
      ? ['shield', 'cash', 'skill']
      : ['hp', 'shield', 'cash', 'skill'];
    const kind = kinds[randInt(0, kinds.length - 1)];
    lootDrops.push({ x, y, kind, life: 14, bob: rand(0, 6.28) });
  }

  function updateFloorFeatures(dt) {
    // Mutator: Zeitnot countdown
    if (floorMutator && floorMutator.id === 'zeitnot') {
      const alive = pendingSpawns.length > 0 || enemies.some(e => e.hp > 0);
      if (alive) {
        floorMutator.timer = Math.max(0, floorMutator.timer - dt);
        if (floorMutator.timer <= 0) {
          floorMutator.penaltyCd -= dt;
          if (floorMutator.penaltyCd <= 0) {
            floorMutator.penaltyCd = 3;
            addPopup(player.x, player.y - 18, 'ЦЕЙТНОТ! -1 HP', '#ff3b4e');
            damagePlayer(1);
          }
        }
      } else if (!floorMutator.rewarded && floorMutator.timer > 0) {
        floorMutator.rewarded = true;
        cash += 120;
        addPopup(player.x, player.y - 20, 'ЦЕЙТНОТ +$120!', '#ffe24a');
        sfx.tone('triangle', 520, 1040, 0.22, 0.11);
      }
      renderMissionHud();
    }

    // Loot drops from upgraded enemies
    for (let i = lootDrops.length - 1; i >= 0; i--) {
      const d = lootDrops[i];
      d.life -= dt;
      d.bob += dt * 5;
      if (d.life <= 0) { lootDrops.splice(i, 1); continue; }
      if (player && dist(d.x, d.y, player.x, player.y) < 16) {
        if (d.kind === 'hp') {
          player.hp = Math.min(player.maxHp, player.hp + 1);
          addPopup(player.x, player.y - 16, '+1 HP', '#4eff8b');
        } else if (d.kind === 'shield') {
          player.invuln = Math.max(player.invuln, 4);
          addPopup(player.x, player.y - 16, 'ЩИТ 4с!', '#19f0e8');
        } else if (d.kind === 'cash') {
          cash += 60;
          addPopup(player.x, player.y - 16, '+$60!', '#ffe24a');
        } else {
          player.energy = player.maxEnergy;
          player.ammo = player.maxAmmo;
          player.reloading = 0;
          for (const k of Object.keys(player.cooldowns || {})) player.cooldowns[k] = 0;
          addPopup(player.x, player.y - 16, 'СКИЛЛ ГОТОВ!', '#ff2e93');
        }
        spawnPixels(d.x, d.y, '#ffe24a', 12, 85);
        sfx.tone('triangle', 480, 960, 0.14, 0.08);
        lootDrops.splice(i, 1);
      }
    }

    // Visual FX updates (shockwaves, dash/jump ghosts, ambient motes)
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt;
      s.r = s.maxR * (1 - Math.max(0, s.life / s.maxLife));
      if (s.life <= 0) shockwaves.splice(i, 1);
    }
    if (player && (player.dash || player.jump) && Math.random() < 0.75) {
      ghostTrails.push({ x: player.x, y: player.y, pieceId: player.pieceId, life: 0.22, maxLife: 0.22 });
    }
    for (let i = ghostTrails.length - 1; i >= 0; i--) {
      const g = ghostTrails[i];
      g.life -= dt;
      if (g.life <= 0) ghostTrails.splice(i, 1);
    }
    for (const m of ambientMotes) {
      m.x = (m.x + m.vx * dt + MAP_W) % MAP_W;
      m.y = (m.y + m.vy * dt + MAP_H) % MAP_H;
    }

    // Secret chest № 1007
    if (secretChest && !secretChest.opened) {
      secretChest.pulse += dt * 4;
      if (player && dist(secretChest.x, secretChest.y, player.x, player.y) < 18) {
        secretChest.opened = true;
        addShockwave(secretChest.x, secretChest.y, '#ffe24a', 52);
        spawnPixels(secretChest.x, secretChest.y, '#ffe24a', 26, 120);
        sfx.tone('triangle', 440, 880, 0.18, 0.11);
        sfx.tone('square', 880, 1320, 0.16, 0.07, 0.12);
        const r = randInt(0, 2);
        if (r === 0) {
          cash += 180;
          addPopup(secretChest.x, secretChest.y - 14, 'СУНДУК 1007: +$180!', '#ffe24a');
        } else if (r === 1) {
          const avail = UPGRADE_DEFS.filter(u => (upgrades[u.id] || 0) < u.max);
          if (avail.length) {
            const pickU = avail[randInt(0, avail.length - 1)];
            upgrades[pickU.id] = (upgrades[pickU.id] || 0) + 1;
            if (pickU.id === 'armor') { player.maxHp++; player.hp++; }
            addPopup(secretChest.x, secretChest.y - 14, `1007: ${pickU.name}!`, '#19f0e8');
          } else {
            cash += 250;
            addPopup(secretChest.x, secretChest.y - 14, 'СУНДУК 1007: +$250!', '#ffe24a');
          }
        } else {
          player.hp = Math.min(player.maxHp, player.hp + 2);
          player.invuln = Math.max(player.invuln, 4);
          addPopup(secretChest.x, secretChest.y - 14, '1007: +2 HP · ЩИТ!', '#4eff8b');
        }
      }
    }

    // In-combat Pawn Promotion to Queen for 10s
    if (pawnPromo) {
      if (!pawnPromo.used && player && dist(pawnPromo.x, pawnPromo.y, player.x, player.y) < 19) {
        pawnPromo.used = true;
        pawnPromo.timer = 10;
        pawnPromo.prevPieceId = player.pieceId;
        pawnPromo.prevWeaponId = player.weaponId;
        pawnPromo.prevAbilityId = player.abilityId;
        player.pieceId = 'queen';
        player.weaponId = 'queen';
        player.abilityId = 'queen';
        player.energy = player.maxEnergy;
        player.invuln = Math.max(player.invuln, 1.5);
        addShockwave(player.x, player.y, '#ffe24a', 56);
        spawnPixels(player.x, player.y, '#ffe24a', 28, 130);
        addPopup(player.x, player.y - 18, 'ПРЕВРАЩЕНИЕ В ФЕРЗЯ! 10с', '#ffe24a');
        sfx.tone('triangle', 392, 784, 0.22, 0.12);
        sfx.tone('square', 784, 1175, 0.18, 0.08, 0.14);
      } else if (pawnPromo.timer > 0) {
        pawnPromo.timer -= dt;
        if (pawnPromo.timer <= 0 && player) {
          player.pieceId = pawnPromo.prevPieceId;
          player.weaponId = pawnPromo.prevWeaponId;
          player.abilityId = pawnPromo.prevAbilityId;
          addPopup(player.x, player.y - 16, 'СНОВА ПЕШКА', '#e8edf7');
        }
      }
    }
  }

  function renderMissionHud() {
    const m = mission;
    const task = m.kind === 'hunt' ? 'Убей цель с короной'
      : m.kind === 'hold' ? 'Стой в круге ' + (m.goal - m.progress).toFixed(1) + ' с'
      : m.kind === 'route' ? 'Собери кристаллы ' + m.progress + '/2'
      : 'Серия убийств ' + m.progress + '/4';
    const mutTag = floorMutator
      ? ` [${floorMutator.name}${floorMutator.id === 'zeitnot' ? ' ' + Math.ceil(floorMutator.timer) + 'с' : ''}]`
      : '';
    const label = (m.result || task + ' · ' + Math.ceil(m.left) + ' с · +$75') + mutTag;
    if (missionHud.textContent !== label) missionHud.textContent = label;
    missionHud.style.setProperty('--progress', (100 * m.progress / m.goal) + '%');
    missionHud.classList.toggle('urgent', !m.result && (m.left <= 3 || (floorMutator?.id === 'zeitnot' && floorMutator.timer <= 8)));
  }

  function updateMission(dt) {
    const m = mission;
    if (m.result) {
      m.hideIn -= dt;
      if (m.hideIn <= 0) missionHud.hidden = true;
      return;
    }
    if (m.kind === 'hunt') {
      if (m.target.hp <= 0) m.progress = 1;
    } else if (m.kind === 'combo') {
      m.progress = Math.min(combo, floorKillCount, m.goal);
    } else {
      const p = m.points[0];
      if (dist(player.x, player.y, p.x, p.y) <= (m.kind === 'hold' ? 29 : 17)
          && hasLineOfSight(player.x, player.y, p.x, p.y)) {
        if (m.kind === 'hold') m.progress = Math.min(m.goal, m.progress + dt);
        else {
          m.points.shift();
          m.progress++;
          spawnPixels(p.x, p.y, '#19f0e8', 12, 75);
          sfx.tone('triangle', 550, 950, 0.15, 0.1);
        }
      }
    }
    m.left -= dt;
    if (m.progress >= m.goal) {
      m.result = 'Выполнено! +$75 · Щит 2 с';
      cash += 75;
      player.invuln = Math.max(player.invuln, 2);
      player.ammo = player.maxAmmo;
      player.reloading = 0;
      player.energy = player.maxEnergy;
      spawnPixels(player.x, player.y, '#19f0e8', 20, 95);
      sfx.tone('triangle', 440, 880, 0.2, 0.13);
      sfx.tone('square', 880, 1320, 0.12, 0.05, 0.14);
    } else if (m.left <= 0) {
      m.result = 'Время вышло';
    }
    if (m.result) m.hideIn = 2;
    renderMissionHud();
  }

  // Lock the rook's attack to the original tile so the player can dodge or lure enemies.
  function updateTrap(dt) {
    const t = trap;
    if (t.flash > 0) {
      t.flash -= dt;
      if (t.flash <= 0) t.cells = [];
    }
    if (t.warning > 0) {
      t.warning -= dt;
      if (t.warning > 0) return;
      t.flash = 0.18;
      t.wait = 6;
      const struck = p => t.cells.includes(Math.floor(p.y / TILE) * MAP_COLS + Math.floor(p.x / TILE));
      for (const e of enemies) {
        if (e.hp <= 0 || !struck(e)) continue;
        e.stun = Math.max(e.stun, 1.6);
        addPopup(e.x, e.y - 10, 'СТАН', '#19f0e8');
        damageEnemy(e, 35, Math.atan2(e.y - t.y, e.x - t.x));
      }
      if (struck(player)) damagePlayer(1);
      sfx.tone('sawtooth', 320, 65, 0.18, 0.08);
      return;
    }
    t.wait -= dt;
    if (t.wait > 0) return;
    const x = Math.floor(player.x / TILE), y = Math.floor(player.y / TILE);
    if (isWallTile(x, y)) return;
    t.x = (x + 0.5) * TILE;
    t.y = (y + 0.5) * TILE;
    t.cells = [y * MAP_COLS + x];
    for (const [dx, dy] of [[1,0], [-1,0], [0,1], [0,-1]]) {
      for (let i = x + dx, j = y + dy; !isWallTile(i, j); i += dx, j += dy) {
        t.cells.push(j * MAP_COLS + i);
      }
    }
    t.warning = 1.6;
    sfx.tone('square', 330, 660, 0.18, 0.06);
    addPopup(t.x, t.y - 16, 'УЙДИ С КРЕСТА!', '#ff9550');
  }

  function drawEvents() {
    ctx.save();
    drawCommentatorMove();
    // Secret chest "№ 1007"
    if (secretChest && !secretChest.opened) {
      const cx = Math.round(secretChest.x), cy = Math.round(secretChest.y);
      const glow = 0.25 + 0.15 * Math.sin(secretChest.pulse);
      ctx.fillStyle = `rgba(255,226,74,${glow})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#07020d';
      ctx.fillRect(cx - 8, cy - 6, 16, 12);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(cx - 7, cy - 5, 14, 10);
      ctx.fillStyle = '#ffe24a';
      ctx.fillRect(cx - 7, cy - 2, 14, 2);
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe24a';
      ctx.fillText('1007', cx, cy - 9);
    }
    // Pawn promotion tile ("8-Й РЯД")
    if (pawnPromo && !pawnPromo.used) {
      const px = Math.round(pawnPromo.x), py = Math.round(pawnPromo.y);
      ctx.strokeStyle = '#ffe24a';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = 'rgba(255,226,74,0.16)';
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe24a';
      ctx.fillText('ФЕРЗЬ!', px, py + 2);
    }
    // Loot drops from upgraded enemies
    for (const d of lootDrops) {
      const dx = Math.round(d.x), dy = Math.round(d.y + Math.sin(d.bob) * 2);
      const col = d.kind === 'hp' ? '#4eff8b' : d.kind === 'shield' ? '#19f0e8' : d.kind === 'cash' ? '#ffe24a' : '#ff2e93';
      ctx.fillStyle = '#07020d';
      ctx.fillRect(dx - 5, dy - 5, 10, 10);
      ctx.fillStyle = col;
      if (d.kind === 'hp') {
        ctx.fillRect(dx - 1, dy - 4, 2, 8);
        ctx.fillRect(dx - 4, dy - 1, 8, 2);
      } else if (d.kind === 'shield') {
        ctx.fillRect(dx - 3, dy - 3, 6, 6);
        ctx.fillStyle = '#fff';
        ctx.fillRect(dx - 1, dy - 1, 2, 2);
      } else if (d.kind === 'cash') {
        ctx.fillRect(dx - 3, dy - 3, 6, 6);
        ctx.fillStyle = '#07020d';
        ctx.fillRect(dx - 1, dy - 1, 2, 2);
      } else {
        ctx.fillRect(dx - 1, dy - 4, 3, 4);
        ctx.fillRect(dx - 3, dy, 5, 2);
        ctx.fillRect(dx, dy + 1, 2, 3);
      }
    }
    if (trap && trap.cells.length) {
      for (const cell of trap.cells) {
        const x = (cell % MAP_COLS) * TILE, y = Math.floor(cell / MAP_COLS) * TILE;
        ctx.fillStyle = trap.flash > 0 ? '#fff1ae' : 'rgba(255,55,20,' + (0.23 + 0.12 * Math.sin(18 * trap.warning)) + ')';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = '#ff7436';
        ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
        ctx.fillStyle = '#ffb341';
        ctx.fillRect(x + 4, y + 19, Math.ceil(16 * trap.warning / 1.6), 2);
      }
    }
    const m = mission;
    if (!m.result && m.points.length) {
      const p = m.points[0];
      const x = Math.round(p.x), y = Math.round(p.y);
      const color = m.kind === 'hunt' ? '#ffe24a' : '#19f0e8';
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, m.kind === 'hold' ? 29 : 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(25,240,232,0.13)';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      const bob = Math.round(2 * Math.sin(time * 5));
      if (m.kind === 'hunt') {
        ctx.fillRect(x - 6, y - 20 + bob, 13, 4);
        for (const k of [-6,-1,4]) ctx.fillRect(x + k, y - 24 + bob, 3, 5);
      } else if (m.kind === 'route') {
        for (let i = -3; i <= 3; i++) {
          const w = 7 - 2 * Math.abs(i);
          ctx.fillRect(x - w, y + i * 2 + bob, w * 2, 2);
        }
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 3, y - 3 + bob, 3, 4);
      }
      // Follow the same walkable corridors used by enemy pathfinding.
      let dx = x - player.x, dy = y - player.y;
      const blocked = !hasLineOfSight(player.x, player.y, x, y);
      if (blocked) {
        let cell = Math.floor(p.y / TILE) * MAP_COLS + Math.floor(p.x / TILE);
        while (flowDist[cell] > 1 && flowDist[cell] < 32000) {
          const parent = pathParent[cell];
          if (flowDist[parent] !== flowDist[cell] - 1) break;
          cell = parent;
        }
        if (flowDist[cell] === 1) {
          dx = (cell % MAP_COLS + 0.5) * TILE - player.x;
          dy = (Math.floor(cell / MAP_COLS) + 0.5) * TILE - player.y;
        }
      }
      if (blocked || Math.hypot(dx, dy) > 65) {
        ctx.translate(player.x, player.y);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.beginPath();
        ctx.moveTo(20, -5);
        ctx.lineTo(26, 0);
        ctx.lineTo(20, 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Each rectangle is x, y, width, height and an optional cover tile.
  const secondWorld = [
    ['ДЕПО','#ff983f','#402736',[[4,3,8,2,'B'],[16,3,8,2,'B'],[7,7,14,2,'S'],[4,11,8,2,'B'],[16,11,8,2,'B']]],
    ['РЕАКТОР','#21ffbf','#143848',[[11,5,6,6,'C'],[6,3,1,4],[6,10,1,4],[21,3,1,4],[21,10,1,4],[12,2,4,1],[12,14,4,1]]],
    ['КАНАЛЫ','#47caff','#183662',[[5,1,2,11],[10,5,2,11],[16,1,2,11],[21,5,2,11]]],
    ['ОРАНЖЕРЕЯ','#a2ff46','#173c35',Array.from({length:15},(_,i)=>[4+i%5*5,3+Math.floor(i/5)*4,2,2,'F'])],
    ['СЦЕНА','#ff4281','#471834',[[9,1,10,4,'D'],[4,6,3,2,'C'],[21,6,3,2,'C'],[7,10,6,1,'S'],[15,10,6,1,'S'],[5,13,7,1,'S'],[16,13,7,1,'S']]],
    ['ЦИТАДЕЛЬ','#ffc83f','#493229',[[6,3,7,1],[15,3,7,1],[6,13,7,1],[15,13,7,1],[6,4,1,9],[21,4,1,9],[11,7,6,3,'C']]],
    ['КАСКАД','#c98aff','#352351',Array.from({length:7},(_,i)=>[3+i*3,2+i*2%11,3,2,'B'])],
    ['ПЕРЕКРЁСТОК','#ff5544','#462134',[[12,1,4,5],[12,11,4,5],[4,7,6,3],[18,7,6,3],[5,3,2,1,'C'],[21,13,2,1,'C']]],
    ['ПОРТ','#4bfff5','#153a49',[[3,3,2,4,'B'],[8,4,5,2,'D'],[16,2,2,7,'B'],[21,5,4,2,'D'],[5,10,6,3,'D'],[14,12,6,2,'B'],[23,10,2,5,'B']]],
    ['ОРБИТА','#ff73ee','#39203c',[[5,3,17,1],[5,4,1,10],[6,13,17,1],[22,6,1,7],[10,7,9,1],[10,8,1,3],[11,10,5,1]]],
  ].map(buildArena);

  function buildArena([name,wallTop,t1,blocks]) {
    const grid=Array.from({length:MAP_ROWS},(_,y)=>Array.from({length:MAP_COLS},(_,x)=>
      !x || !y || x===MAP_COLS-1 || y===MAP_ROWS-1 ? '#' : '.'));
    for(const [x,y,w,h,tile='#'] of blocks)
      for(let i=y;i<y+h;i++) grid[i].fill(tile,x,x+w);
    grid[8][2]='P';
    return {name,map:grid.map(row=>row.join('')),palette:{name,wallTop,t1,t2:'#151729',bg:'#090b18',wall:'#080812'}};
  }

  // Each plan describes three bands of cover. Leave a route around every block.
  const arenaPlans = [
    ['ПАССАЖ','ТУРБИНЫ','ПЕРЕПЛЁТ', 'LHHHJ .V.V. 7HHHF'],
    ['КИНОЗАЛ','АМФИТЕАТР','СУД', '.HHH. H...H .L-J.'],
    ['ДОКИ','ШЛЮЗЫ','ПРИЧАЛ ТЕНЕЙ', 'V.V.V .V.V. V.V.V'],
    ['РЫНОК','АНГАР','МЕНЯЛЫ', 'B..LB .B.B. BJ..B'],
    ['МУЗЕЙ','КОНТУР','ХРАНИЛИЩЕ', 'LHHHJ V.B.V 7HHHF'],
    ['АТРИУМ','ПЛАТФОРМА','КУПОЛ', '.L.J. H.B.H .7.F.'],
    ['ПАРКИНГ','СОРТИРОВКА','РЯДЫ ИМЁН', 'HH.HH .HHH. HH.HH'],
    ['ПЕРРОН','ВИАДУК','ПЕРЕПРАВА', 'L.V.J .H.H. 7.V.F'],
    ['СКВЕР','КРИСТАЛЛ','ЗЕРКАЛА', 'B.B.B .L.J. B.H.B'],
    ['КРЫШИ','АНТЕННЫ','КОЛОКОЛЬНЯ', 'L..BV .H.V. BJ..H'],
    ['МАСТЕРСКАЯ','ПРЕСС','ПЕЧАТЬ', 'H.B.H V.L.V .B.J.'],
    ['АПТЕКА','ЛАБОРАТОРИЯ','ЧЕРНИЛА', '.V.HB LJ.7F BH.V.'],
    ['БАНК','СЕЙФ','ЗАЛОГ', 'LH.HJ .VBV. 7H.HF'],
    ['ТУННЕЛЬ','РАЗЛОМ','ГРАНИЦА', 'HV.HH ..V.. HH.VH'],
    ['ФОНТАН','ОХЛАДИТЕЛЬ','ЧАША', 'B.L.B .HBH. B.F.B'],
    ['ЛИФТЫ','ШАХТЫ','СПУСК', 'V.B.V VL.JV .7.F.'],
    ['БУЛЬВАР','ТРАССА','ШЕСТВИЕ', 'J.J.J H...H 7.7.7'],
    ['ВОКЗАЛ','ПЕРЕГОН','ОБРАТНЫЙ ПУТЬ', 'HHL.V B...B V.FHH'],
    ['РАТУША','БАСТИОН','ПАЛАТА', 'L.B.J V.H.V 7.B.F'],
    ['ПЛОЩАДЬ','ЯДРО','ПОСЛЕДНИЙ ЛИСТ', 'LB.BJ ..H.. 7B.BF'],
  ];
  function campaignArena(side, index) {
    const plan = arenaPlans[index];
    const blocks = [];
    const tile = ['#', 'S', 'B', 'C'][side];
    const rows = plan[3].split(' ');
    if (side === 2) rows.reverse();
    if (side === 3) rows.push(rows.shift());
    rows.forEach((row, band) => {
      [...row].forEach((shape, column) => {
        if (shape === '.') return;
        const x = 3 + 5 * column - (side === 3 && band === 1 && column > 0 ? 1 : 0);
        const y = 2 + 5 * band + (side === 2 && column % 2 ? 1 : 0);
        const width = side === 2 ? 4 : 3;
        const height = side === 1 ? 2 : 3;
        if (shape === 'B') blocks.push([x, y, width - 1, height, tile]);
        else if (shape === 'H') blocks.push([x, y + 1, width, side === 3 ? 2 : 1, tile]);
        else if (shape === 'V') blocks.push([x + 1, y, side === 2 ? 2 : 1, height]);
        else {
          const right = shape === 'J' || shape === 'F';
          const bottom = shape === '7' || shape === 'F';
          blocks.push([x, y + (bottom ? height - 1 : 0), width, 1]);
          blocks.push([x + (right ? width - 1 : 0), y, 1, height]);
        }
      });
    });
    const colors = [null, ['#ff945c','#412039'], ['#54f6d9','#143b4d'], ['#edbaff','#3c204e']][side];
    const accent = index % 2 ? colors[0] : ['','#ffd45b','#70caff','#ff6094'][side];
    return buildArena([plan[side - 1], accent, colors[1], blocks]);
  }
  const newArenas = [null, ...[1,2,3].map(side => arenaPlans.map((_, i) => campaignArena(side, i)))];

  function loadFloor(num, isRetry = false) {
    floorNum = num;
    resetEvents();
    // Rotate map across ALL World 1 maps (10 maps total, matching World 2!)
    const allFloors = [];
    const maxLocFloors = Math.max(...LOCATIONS.map(l => l.floors.length));
    for (let f = 0; f < maxLocFloors; f++) {
      for (const l of LOCATIONS) {
        if (l.floors[f]) allFloors.push({ loc: l, floorDef: l.floors[f] });
      }
    }
    const offset = LOCATIONS.findIndex(loc => loc.id === campaignStartLocation);
    // Exclude every tenth floor (duel) from the arena rotation.
    const battleIndex = num - 1 - Math.floor((num - 1) / 10);
    const legacy = world === 1 ? allFloors : secondWorld;
    const added = newArenas[world];
    const slot = battleIndex % (world === 3 ? added.length : legacy.length + added.length);
    const oldMap = world < 3 && slot % 3 === 0 && slot / 3 < legacy.length;
    const index = world === 3 ? slot : slot - Math.min(legacy.length, Math.ceil(slot / 3));
    const picked = allFloors[(Math.floor(slot / 3) + Math.max(0, offset)) % allFloors.length];
    const loc = training ? LOCATION_MAP.club : picked.loc;
    let floorDef = added[index];
    if (oldMap) floorDef = world === 1 ? picked.floorDef : secondWorld[slot / 3];
    if (training) floorDef = loc.floors[0];
    selectedLocation = loc.id;
    palette = floorDef.palette;
    currentMap = training ? trainingMap : floorDef.map;
    rebuildMapCache();
    dctx.clearRect(0, 0, MAP_W, MAP_H);
    decalRev++;
    wallBlood = [];

    bullets = [];
    beams = [];
    particles = [];
    popups = [];
    screenBlood = [];
    shells = [];
    goreChunks = [];
    strikeBanner = null;
    pendingSpawns = [];
    floorKillCount = 0;
    enemies = [];
    stageClearTimer = 0;
    chestWaiting = false;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    if (chestRewardOverlay) chestRewardOverlay.classList.add('hidden');
    if (isRetry || num === 1) {
      combo = 0;
      comboTimer = 0;
    } else if (combo > 0) {
      comboTimer = 5.0; // Keep streak alive between floors!
    }
    hitstop = 0;
    shake = 0;

    // Locate player spawn
    let px = MAP_W / 2;
    let py = MAP_H / 2;
    const floorTiles = [];
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const ch = currentMap[ty][tx];
        if (ch === 'P') {
          px = tx * TILE + TILE / 2;
          py = ty * TILE + TILE / 2;
        } else if (ch === '.') {
          floorTiles.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
        }
      }
    }

    const mask = training?.pieceId || selectedMask;
    const weapon = training?.weaponId || selectedWeapon;
    const magazine = magazineSize(weapon);
    player = {
      rush: { charge: 0, left: 0, grazes: 0, hurt: false },
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      r: 7,
      angle: 0,
      pieceId: mask,
      weaponId: weapon,
      abilityId: training ? mask : selectedAbility,
      hp: PIECE_MAP[mask].baseHp + upgrades.armor,
      maxHp: PIECE_MAP[mask].baseHp + upgrades.armor,
      energy: 100,
      maxEnergy: 100,
      stamina: 100,
      maxStamina: 100,
      exhausted: false,
      isMoving: false,
      isSprinting: false,
      walkCycle: 0,
      recoil: 0,
      fireCd: 0,
      shotCount: 0,
      invuln: 1.8,
      flash: 0,
      dash: null,
      jump: null,
      slowMo: 0,
      slowMoCd: 0,
      ammo: magazine,
      maxAmmo: magazine,
      reloading: 0,
      reloadDur: (AMMO_CFG[weapon] || AMMO_CFG.pawn).time,
      cooldowns: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0, king: 0, archbishop: 0, chancellor: 0, superknight: 0, rose: 0, unicorn: 0, wfa: 0 },
    };

    camX = px;
    camY = py;

    if (training) {
      isDuelFloor = false;
      const mode = trainingModes[training.mode];
      Object.assign(training, { damage: 0, shots: 0, hits: 0, knockedOut: 0, received: 0, remaining: mode.duration ?? null, finished: false });
      mode.targets.forEach(([x, y], i) => {
        spawnEnemy('rook', (x + .5) * TILE, (y + .5) * TILE);
        const target = enemies[enemies.length - 1];
        target.trainingTarget = true;
        target.hp = target.maxHp = 180;
        target.hasTrainingShield = i === 2;
        target.trainingShield = i === 2 ? 2 : 0;
        target.trainingOrigin = target.x;
        target.trainingPhase = i * Math.PI / 2;
        target.fireCd = 1.4 + i * .68;
      });
      resize();
      updatePieceBarUI();
      updateHUD(true);
      refreshTrainingStats();
      showBanner(mode.title, mode.hint);
      return;
    }

    // Performance-friendly wave queue (keep safe zone around player spawn!)
    let valid = floorTiles.filter((t) => dist(t.x, t.y, px, py) > 165);
    if (valid.length < 6) valid = floorTiles.filter((t) => dist(t.x, t.y, px, py) > 105);
    if (!valid.length) valid = floorTiles.slice();
    if (!valid.length) valid = [{ x: MAP_W - 60, y: 60 }, { x: 60, y: MAP_H - 60 }, { x: MAP_W - 60, y: MAP_H - 60 }];
    const desiredTotal = Math.min(48, Math.round(10 + Math.min(num, 20) * 1.4 + Math.max(0, num - 20) * 0.45));
    const total = Math.min(Math.max(valid.length, 6), desiredTotal);
    const maxActive = settings.lite ? 8 : (isTouchDevice ? 11 : 14);
    const types = ['pawn', 'pawn', 'rook', 'bishop', 'knight'];
    if (num >= 2) types.push('rook', 'bishop', 'knight');
    if (num >= 3) types.push('king');
    if (world >= 2) {
      types.push('archbishop', 'chancellor', 'superknight', 'rose', 'unicorn', 'wfa');
    }

    // Shuffle spawn spots
    for (let i = valid.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [valid[i], valid[j]] = [valid[j], valid[i]];
    }

    // Each campaign ends with a chess duel.
    const maxFloor = worldFloors[world];
    isDuelFloor = (num % 10 === 0);
    resize();
    if (num === maxFloor && !isRetry) {
      saveGame();
      openEloSelector();
      return;
    }
    if (isDuelFloor) {
      if (!isRetry) saveGame();
      if (num === maxFloor) {
        startRealChessDuel({ name: `МАГНУС КАРЛСЕН (${magnusElo} ELO)`, style: 'magnus', elo: magnusElo });
      } else {
        const bossDef = BOSS_LIST[(Math.floor(num / 10) - 1) % BOSS_LIST.length];
        startBossBoxBattle(bossDef, true);
      }
      return;
    }

    if (num > 1 && !isRetry && upgrades.regen > 0) {
      player.hp = Math.min(player.maxHp, player.hp + upgrades.regen);
      addPopup(player.x, player.y - 16, `+${upgrades.regen} HP`, '#4eff8b');
    }
    for (let i = 0; i < total; i++) {
      const spot = valid[i % valid.length];
      let type = types[randInt(0, types.length - 1)];
      if (num % 3 === 0 && i === 0) type = 'queen';
      if (i < maxActive) spawnEnemy(type, spot.x, spot.y);
      else pendingSpawns.push({ type, x: spot.x, y: spot.y });
    }
    // Tag 2-3 enemies on each floor as "brain-bomb" pieces that splatter across the center view!
    const bombCount = Math.min(enemies.length, Math.max(1, Math.min(3, Math.floor(enemies.length / 4))));
    for (let b = 0; b < bombCount; b++) {
      const idx = randInt(0, enemies.length - 1);
      if (enemies[idx]) enemies[idx].brainBomb = true;
    }
    if (num === screamTargetFloor && !screamAlreadyPlayed) {
      screamTargetEnemyIdx = randInt(1, Math.max(1, total));
    }
    computeFlowField(Math.floor(px / TILE), Math.floor(py / TILE));
    startEvents(num, floorTiles);
    if (!isRetry) saveGame();

    updatePieceBarUI();
    updateHUD(true);
    const subBanner = floorMutator ? `${floorMutator.name}: ${floorMutator.desc}` : `${floorDef.name} · ${total} ВРАГОВ`;
    const worldTag = `${floorDef.name || loc.name} · ${num}/${maxFloor}`;
    const intro = num === 1 && !floorMutator && !training && !coop && !survival;
    const hint = intro ? 'БЛИЦ · УБИЙСТВО +1 · УВОРОТ +2' : subBanner;
    showBanner(worldTag, isRetry ? 'ДУБЛЬ ДВА' : hint);
  }

  // ==================== REAL CHESS ENDGAME DUEL (every 10th floor!) ====================
  let cdBoard = null;
  let cdTurn = 'w';
  let cdSelected = null;
  let cdLegal = [];
  let cdGm = null;
  let cdOver = false;
  const PIECE_VAL = { k: 1000, q: 9, r: 5, b: 3, n: 3, p: 1 };
  const CD_SPRITE_KEY = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

  function makeEmptyBoard() {
    return Array.from({ length: 8 }, () => Array(8).fill(null));
  }

  function cloneBoard(b) {
    return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  function findKing(b, color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.c === color && p.t === 'k') return { r, c };
      }
    }
    return null;
  }

  function pseudoMoves(b, r, c) {
    const p = b[r][c];
    if (!p) return [];
    const out = [];
    const inB = (nr, nc) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8;
    const slide = (dirs) => {
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (inB(nr, nc)) {
          const t = b[nr][nc];
          if (!t) out.push({ r: nr, c: nc });
          else { if (t.c !== p.c) out.push({ r: nr, c: nc }); break; }
          nr += dr; nc += dc;
        }
      }
    };
    if (p.t === 'p') {
      const dir = p.c === 'w' ? -1 : 1;
      const startRow = p.c === 'w' ? 6 : 1;
      if (inB(r + dir, c) && !b[r + dir][c]) {
        out.push({ r: r + dir, c });
        if (r === startRow && !b[r + dir * 2][c]) out.push({ r: r + dir * 2, c });
      }
      for (const dc of [-1, 1]) {
        if (inB(r + dir, c + dc) && b[r + dir][c + dc] && b[r + dir][c + dc].c !== p.c) {
          out.push({ r: r + dir, c: c + dc });
        }
      }
    } else if (p.t === 'n') {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const nr = r + dr, nc = c + dc;
        if (inB(nr, nc) && (!b[nr][nc] || b[nr][nc].c !== p.c)) out.push({ r: nr, c: nc });
      }
    } else if (p.t === 'b') slide([[-1,-1],[-1,1],[1,-1],[1,1]]);
    else if (p.t === 'r') slide([[-1,0],[1,0],[0,-1],[0,1]]);
    else if (p.t === 'q') slide([[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);
    else if (p.t === 'k') {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (inB(nr, nc) && (!b[nr][nc] || b[nr][nc].c !== p.c)) out.push({ r: nr, c: nc });
      }
    }
    return out;
  }

  function isSquareAttacked(b, tr, tc, byColor) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p || p.c !== byColor) continue;
        const ms = pseudoMoves(b, r, c);
        if (ms.some((m) => m.r === tr && m.c === tc)) return true;
      }
    }
    return false;
  }

  function isInCheck(b, color) {
    const k = findKing(b, color);
    if (!k) return true;
    return isSquareAttacked(b, k.r, k.c, color === 'w' ? 'b' : 'w');
  }

  function applyMoveOn(b, fr, fc, tr, tc) {
    const nb = cloneBoard(b);
    const p = nb[fr][fc];
    nb[fr][fc] = null;
    if (p.t === 'p' && (tr === 0 || tr === 7)) p.t = 'q';
    nb[tr][tc] = p;
    return nb;
  }

  function legalMovesFor(b, r, c) {
    const p = b[r][c];
    if (!p) return [];
    return pseudoMoves(b, r, c).filter(m => b[m.r][m.c]?.t !== 'k' && !isInCheck(applyMoveOn(b, r, c, m.r, m.c), p.c));
  }

  function allLegalMoves(b, color) {
    const res = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p || p.c !== color) continue;
        for (const m of legalMovesFor(b, r, c)) res.push({ fr: r, fc: c, tr: m.r, tc: m.c });
      }
    }
    return res;
  }

  function startRealChessDuel(gm) {
    cdPuzzleMode = false;
    activePuzzle = null;
    cdCloseBtn.classList.remove('hidden');
    cdNextBtn.classList.add('hidden');
    cdNote.classList.add('hidden');
    cdBadge.classList.add('hidden');
    cdLastMove = null;
    cdAnimating = false;
    cdHintText.textContent = 'МАТ = ПОБЕДА (+$650)';
    state = 'chessduel';
    mouse.down = false;
    document.body.classList.remove('no-cursor');
    syncTouchVisibility();
    cdGm = gm;
    cdTurn = 'w';
    cdSelected = null;
    cdLegal = [];
    cdOver = false;

    // Minimal fast-checkmate endgame positions!
    cdBoard = makeEmptyBoard();
    if (gm.style === 'tal') {
      cdBoard[0][4] = { c: 'b', t: 'k' };
      cdBoard[1][6] = { c: 'b', t: 'n' };
      cdBoard[2][4] = { c: 'w', t: 'k' };
      cdBoard[3][2] = { c: 'w', t: 'q' };
      cdBoard[7][4] = { c: 'w', t: 'r' };
    } else if (gm.style === 'kasparov') {
      cdBoard[0][6] = { c: 'b', t: 'k' };
      cdBoard[1][7] = { c: 'b', t: 'p' };
      cdBoard[2][2] = { c: 'b', t: 'r' };
      cdBoard[3][5] = { c: 'w', t: 'k' };
      cdBoard[4][3] = { c: 'w', t: 'q' };
      cdBoard[6][6] = { c: 'w', t: 'r' };
    } else {
      cdBoard[0][7] = { c: 'b', t: 'k' };
      cdBoard[1][6] = { c: 'b', t: 'p' };
      cdBoard[2][5] = { c: 'b', t: 'b' };
      cdBoard[3][4] = { c: 'b', t: 'r' };
      cdBoard[2][7] = { c: 'w', t: 'k' };
      cdBoard[4][4] = { c: 'w', t: 'q' };
      cdBoard[6][0] = { c: 'w', t: 'r' };
      cdBoard[6][5] = { c: 'w', t: 'p' };
    }

    cdTitle.textContent = `ЭТ.${floorNum} · ${gm.name}`;
    cdStatus.textContent = 'ТВОЙ ХОД (БЕЛЫЕ)';
    cdStatus.classList.remove('check');
    chessDuelOverlay.classList.remove('hidden');
    renderChessBoard();
  }

  let cdLastMove = null;
  let cdAnimating = false;

  function animateChessMove(piece, fr, fc, tr, tc, isCapture, onDone) {
    if (!chessBoardEl || !piece) { if (onDone) onDone(); return; }
    cdAnimating = true;
    const arriving = chessBoardEl.children[tr * 8 + tc]?.querySelector('canvas');
    if (arriving) arriving.style.visibility = 'hidden';
    const ghost = document.createElement('div');
    ghost.className = 'cb-moving-piece';
    ghost.style.left = `${fc * 12.5}%`;
    ghost.style.top = `${fr * 12.5}%`;
    const cv = document.createElement('canvas');
    cv.width = 14;
    cv.height = 14;
    const spr = piece.c === 'w' ? WHITE_SPRITES[CD_SPRITE_KEY[piece.t]] : BLACK_SPRITES[CD_SPRITE_KEY[piece.t]];
    if (spr) cv.getContext('2d').drawImage(spr, 0, 0);
    ghost.appendChild(cv);
    chessBoardEl.appendChild(ghost);
    // Force layout then slide smoothly to destination square
    void ghost.offsetWidth;
    ghost.style.transform = `translate(${(tc - fc) * 100}%, ${(tr - fr) * 100}%)`;
    if (isCapture) {
      chessBoardEl.classList.remove('board-shake');
      void chessBoardEl.offsetWidth;
      chessBoardEl.classList.add('board-shake');
      sfx.slam();
    }
    setTimeout(() => {
      if (!ghost.isConnected) return;
      if (arriving) arriving.style.visibility = '';
      ghost.remove();
      cdAnimating = false;
      if (onDone) onDone();
    }, 240);
  }

  function renderChessBoard() {
    if (!chessBoardEl || !cdBoard) return;
    chessBoardEl.classList.remove('checkmated','quiet-mate');
    chessBoardEl.innerHTML = '';
    const wCheck = isInCheck(cdBoard, 'w');
    const bCheck = isInCheck(cdBoard, 'b');
    const wK = findKing(cdBoard, 'w');
    const bK = findKing(cdBoard, 'b');

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement('button');
        const isLight = (r + c) % 2 === 0;
        let cls = 'cb-sq ' + (isLight ? 'light' : 'dark');
        if (cdLastMove && cdLastMove.fr === r && cdLastMove.fc === c) cls += ' last-from';
        if (cdLastMove && cdLastMove.tr === r && cdLastMove.tc === c) {
          cls += ' last-to' + (cdLastMove.cap ? ' just-captured' : '');
        }
        if (cdSelected && cdSelected.r === r && cdSelected.c === c) cls += ' sel';
        if ((wCheck && wK && wK.r === r && wK.c === c) || (bCheck && bK && bK.r === r && bK.c === c)) cls += ' check';
        const isLeg = cdLegal.some((m) => m.r === r && m.c === c);
        if (isLeg) cls += ' legal' + (cdBoard[r][c] ? ' cap' : '');
        sq.className = cls;

        const p = cdBoard[r][c];
        if (p) {
          const cv = document.createElement('canvas');
          cv.width = 14; cv.height = 14;
          const spr = p.c === 'w' ? WHITE_SPRITES[CD_SPRITE_KEY[p.t]] : BLACK_SPRITES[CD_SPRITE_KEY[p.t]];
          cv.getContext('2d').drawImage(spr, 0, 0);
          sq.appendChild(cv);
        }

        sq.addEventListener('click', () => onChessSquareClick(r, c));
        chessBoardEl.appendChild(sq);
      }
    }
  }

  function showCheckmate() {
    const king = findKing(cdBoard, 'w');
    if (!king) return;
    const board = chessBoardEl;
    const squares = board.children;
    squares[king.r * 8 + king.c].classList.add('fallen-king');
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (cdBoard[r][c]?.c !== 'b') continue;
        if (!pseudoMoves(cdBoard, r, c).some(m => m.r === king.r && m.c === king.c)) continue;
        squares[r * 8 + c].classList.add('mate-attacker');
        const ray = document.createElement('div');
        ray.className = 'mate-ray';
        ray.style.left = (c + 0.5) * 12.5 + '%';
        ray.style.top = (r + 0.5) * 12.5 + '%';
        ray.style.width = Math.hypot(king.r - r, king.c - c) * 12.5 + '%';
        ray.style.setProperty('--angle', Math.atan2(king.r - r, king.c - c) + 'rad');
        board.appendChild(ray);
      }
    }
    board.classList.toggle('quiet-mate', defeatMotion.matches || settings.lite || !settings.fx);
    board.classList.add('checkmated');
  }

  function finishChessDuel(won) {
    cdOver = true;
    if (won === null) {
      cdStatus.textContent = 'ПАТ · НИЧЬЯ';
      cdStatus.classList.remove('check');
      cdHintText.textContent = 'НАЧНИ ПАРТИЮ ЗАНОВО';
      return;
    }
    if (cdPuzzleMode && activePuzzle) {
      if (won) {
        sfx.clear();
        const first = !solvedPuzzles.has(activePuzzle.id);
        if (first) {
          solvedPuzzles.add(activePuzzle.id);
          try { localStorage.setItem(PUZZLES_KEY, JSON.stringify([...solvedPuzzles])); } catch {}
          cash += 150;
          score += 500;
        }
        cdStatus.textContent = first ? 'РЕШЕНО! (+$150)' : 'РЕШЕНО!';
        cdStatus.classList.remove('check');
        showCdBadge(activePuzzle.badgeType, activePuzzle.badgeText);
        if (cdNote) {
          cdNote.textContent = activePuzzle.explanation;
          cdNote.classList.remove('hidden');
        }
        if (cdNextBtn) cdNextBtn.classList.remove('hidden');
        if (cdCloseBtn) cdCloseBtn.classList.remove('hidden');
        renderPuzzlesMenu();
      } else {
        sfx.defeat();
        cdStatus.textContent = 'НЕВЕРНО! ПОПРОБУЙ ЕЩЁ';
        cdStatus.classList.add('check');
        showCdBadge('blunder', '?? ЗЕВОК');
      }
      return;
    }
    if (won) {
      sfx.clear();
      cash += 650;
      score += 2000;
      cdStatus.textContent = 'МАТ! ПОБЕДА (+$650)';
      cdStatus.classList.remove('check');
      pendingTape = true;
      saveGame();
      setTimeout(() => {
        if (state !== 'chessduel' || !pendingTape) return;
        chessDuelOverlay.classList.add('hidden');
        advanceCampaign();
      }, 1450);
    } else {
      sfx.defeat();
      showCheckmate();
      cdStatus.textContent = 'МАТ';
      cdHintText.textContent = 'КОРОЛЬ ПОВЕРЖЕН';
      cdStatus.classList.add('check');
    }
  }

  function onChessSquareClick(r, c) {
    if (cdOver || cdAnimating || cdTurn !== 'w') return;
    const p = cdBoard[r][c];

    if (cdSelected && cdLegal.some((m) => m.r === r && m.c === c)) {

      const fr = cdSelected.r;
      const fc = cdSelected.c;
      const movingPiece = cdBoard[fr][fc];
      const isCap = !!cdBoard[r][c];
      if (cdPuzzleMode && activePuzzle) {
        const isSol = activePuzzle.solutions.some(([sr, sc, tr, tc]) => sr === fr && sc === fc && tr === r && tc === c);
        cdBoard = applyMoveOn(cdBoard, fr, fc, r, c);
        cdLastMove = { fr, fc, tr: r, tc: c, cap: isCap };
        cdSelected = null;
        cdLegal = [];
        sfx.switch();
        renderChessBoard();
        animateChessMove(movingPiece, fr, fc, r, c, isCap, () => {
          const bMoves = allLegalMoves(cdBoard, 'b');
          const bCheck = isInCheck(cdBoard, 'b');
          if (isSol || (bCheck && bMoves.length === 0)) {
            finishChessDuel(true);
          } else {
            finishChessDuel(false);
          }
        });
        return;
      }
      cdBoard = applyMoveOn(cdBoard, fr, fc, r, c);
      cdLastMove = { fr, fc, tr: r, tc: c, cap: isCap };
      cdSelected = null;
      cdLegal = [];
      sfx.switch();
      renderChessBoard();
      animateChessMove(movingPiece, fr, fc, r, c, isCap, () => {
        const bMoves = allLegalMoves(cdBoard, 'b');
        const bCheck = isInCheck(cdBoard, 'b');
        if (bMoves.length === 0) {
          finishChessDuel(bCheck ? true : null);
          return;
        }
        cdTurn = 'b';
        cdStatus.textContent = bCheck ? 'ШАХ! ХОД БОССА...' : `ХОД ${cdGm.name}...`;
        cdStatus.classList.toggle('check', bCheck);
        setTimeout(runBossChessMove, 380);
      });
      return;
    }

    if (p && p.c === 'w') {
      cdSelected = { r, c };
      cdLegal = legalMovesFor(cdBoard, r, c);
      sfx.hit();
    } else {
      cdSelected = null;
      cdLegal = [];
    }
    renderChessBoard();
  }

  function runBossChessMove() {
    if (cdOver || cdTurn !== 'b' || state !== 'chessduel') return;
    const moves = allLegalMoves(cdBoard, 'b');
    if (moves.length === 0) {
      finishChessDuel(isInCheck(cdBoard, 'b') ? true : null);
      return;
    }
    let best = moves[0];
    let bestScore = -99999;
    for (const m of moves) {
      const cap = cdBoard[m.tr][m.tc];
      const nb = applyMoveOn(cdBoard, m.fr, m.fc, m.tr, m.tc);
      let sc = (cap ? PIECE_VAL[cap.t] * 12 : 0) + Math.random() * 1.8;
      if (isInCheck(nb, 'w')) sc += (cdGm.style === 'tal' ? 8 : 4);
      if (allLegalMoves(nb, 'w').length === 0 && isInCheck(nb, 'w')) sc += 5000;
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    const movingBossPiece = cdBoard[best.fr][best.fc];
    const bossCap = !!cdBoard[best.tr][best.tc];
    cdBoard = applyMoveOn(cdBoard, best.fr, best.fc, best.tr, best.tc);
    cdLastMove = { fr: best.fr, fc: best.fc, tr: best.tr, tc: best.tc, cap: bossCap };
    sfx.switch();
    renderChessBoard();
    animateChessMove(movingBossPiece, best.fr, best.fc, best.tr, best.tc, bossCap, () => {
      const wMoves = allLegalMoves(cdBoard, 'w');
      const wCheck = isInCheck(cdBoard, 'w');
      cdTurn = 'w';
      renderChessBoard();
      if (wMoves.length === 0) {
        finishChessDuel(wCheck ? false : null);
        return;
      }
      cdStatus.textContent = wCheck ? 'ШАХ ТЕБЕ! СПАСАЙ КОРОЛЯ' : 'ТВОЙ ХОД (БЕЛЫЕ)';
      cdStatus.classList.toggle('check', wCheck);
    });
  }

  function spawnGrandmaster(gm, x, y) {
    const diffMult = settings.diff === 'ultra' ? 1.3 : settings.diff === 'sadist' ? 2 : settings.diff === 'mazahist' ? 5 : 1;
    const enemySynMul = 1 + getUpgradeSynergyBonus() * 0.6;
    const baseBossHp = settings.diff === 'hard'
      ? Math.max(36, player ? player.maxHp * 7 : 36)
      : Math.round(360 * (1 + (floorNum - 1) * 0.08) * gm.hpMul * diffMult * enemySynMul);
    const bossDmg = settings.diff === 'hard' ? 1 : Math.min(8, Math.max(1, Math.round((1 + Math.floor(floorNum / 8)) * diffMult)));
    const bossSpd = Math.round(92 * (1 + getUpgradeSynergyBonus() * 0.08));

    enemies.push({
      type: gm.style === 'magnus' ? 'king' : gm.style === 'kasparov' ? 'rook' : 'queen',
      gm,
      gmName: gm.name,
      gmColor: gm.color,
      gmStyle: gm.style,
      isBoss: true,
      enraged: false,
      x, y, vx: 0, vy: 0,
      r: 12,
      hp: baseBossHp,
      maxHp: baseBossHp,
      dmg: bossDmg,
      speed: bossSpd,
      fireCd: 0.68,
      telegraph: 0,
      telegraphAngle: 0,
      flash: 0,
      stun: 0,
      jump: null,
      phase: 0,
      score: 6000,
    });
  }

  function secondCampaign() {
    return world >= 2 && !training && !coop && !survival && !isDuelFloor && !bossRushMode;
  }
  function spawnEnemy(type, x, y) {
    const baseHp = {
      pawn: 22,
      rook: 48,
      bishop: 36,
      knight: 42,
      king: 95,
      queen: 155,
      archbishop: 68,
      chancellor: 88,
      superknight: 62,
      rose: 58,
      unicorn: 54,
      wfa: 64,
    }[type] || 36;
    let eHp;
    let eDmg;
    let eSpd;
    const baseSpd = type === 'bishop' ? 76 : type === 'rook' ? 54 : type === 'queen' ? 78 : type === 'knight' ? 68 : 60;
    const floorDmg = 1 + Math.floor((floorNum - 1) / 5);
    const heavyBonus = (type === 'queen' || type === 'king') && floorNum >= 3 ? 1 : 0;

    if (settings.diff === 'hard') {
      // HARD: Equal HP and Damage with player!
      eHp = player ? player.maxHp : PIECE_MAP[selectedMask].baseHp;
      eDmg = 1;
      eSpd = Math.round(baseSpd * 1.15);
    } else if (settings.diff === 'ultra') {
      eHp = Math.round(baseHp * (1 + (floorNum - 1) * 0.08) * 1.3);
      eDmg = Math.max(1, Math.round((floorDmg + heavyBonus) * 1.3));
      eSpd = Math.round(baseSpd * 1.3);
    } else if (settings.diff === 'sadist') {
      eHp = Math.round(baseHp * (1 + (floorNum - 1) * 0.08) * 2);
      eDmg = Math.min(8, (floorDmg + heavyBonus) * 2);
      eSpd = Math.round(baseSpd * 1.35);
    } else if (settings.diff === 'mazahist') {
      eHp = Math.round(baseHp * (1 + (floorNum - 1) * 0.08) * 5);
      eDmg = Math.min(16, (floorDmg + heavyBonus) * 5);
      eSpd = Math.round(baseSpd * 1.5);
    } else {
      eHp = Math.round(baseHp * (1 + (floorNum - 1) * 0.08));
      eDmg = Math.min(4, floorDmg + heavyBonus);
      eSpd = baseSpd;
    }

    // Enemies scale gently by +15% / +30% / +45% / +60% and are slightly softer overall!
    const enemySynMul = 1 + getUpgradeSynergyBonus() * 0.6;
    eHp = Math.max(1, Math.round(eHp * 0.82 * enemySynMul));
    eDmg = Math.max(1, Math.round(eDmg * enemySynMul));
    eSpd = Math.round(eSpd * 0.92 * (1 + getUpgradeSynergyBonus() * 0.12));

    const advanced = secondCampaign();
    if (advanced) {
      const power = (upgrades.dmg + upgrades.weaponDmg + upgrades.multi + upgrades.splash) / 18;
      eHp = Math.round(Math.max(eHp, baseHp * (1.5 + floorNum*.065)) * (1.2 + power*.45));
      eSpd = Math.min(135, Math.round(eSpd * 1.12));
      if (settings.diff === 'normal') eDmg = Math.min(3, eDmg);
    }
    enemies.push({
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      r: type === 'queen' || type === 'king' ? 9 : 7,
      hp: eHp,
      maxHp: eHp,
      dmg: eDmg,
      speed: eSpd,
      fireCd: advanced ? rand(.95, 1.55) : rand(.75, 1.45),
      telegraph: 0,
      telegraphAngle: 0,
      flash: 0,
      stun: 0,
      jump: null,
      phase: rand(0, 6.28),
      score: type === 'queen' ? 600 : type === 'king' ? 400 : 150,
      upgradeLvl: 0,
      upgradeCd: rand(6.5, 13.5),
      multiShot: 0,
      fireMul: 1,
      upgradeColor: null,
    });
  }

  function startTraining() {
    if (state !== 'menu') return;
    sfx.unlock();
    training = {
      restore: { floorNum, selectedLocation, upgrades, cash, score, kills, combo, comboTimer },
      pieceId: selectedMask, weaponId: selectedWeapon, mode: 'static', bestDamage: 0, campaignBuild: false,
    };
    const checkpoint = loadSaveData();
    const savedLevels = checkpoint && !checkpoint.storyComplete ? checkpoint.upgrades || {} : null;
    training.campaignLevels = savedLevels ? Object.fromEntries(UPGRADE_DEFS.map(u =>
      [u.id, clamp(Number(savedLevels[u.id]) || 0, 0, u.max)])) : null;
    useTrainingBuild(false);
    trainingModeSelect.value = 'static';
    trainingBuildBtn.disabled = !training.campaignLevels;
    trainingBuildBtn.title = training.campaignLevels ? 'Сравнить оружие с улучшениями кампании' : 'Начни кампанию, чтобы сравнить улучшения';
    trainingWeaponSelect.replaceChildren(...PIECES.map(piece =>
      new Option(WEAPON_MAP[piece.id]?.name || piece.name, piece.id)));
    cash = score = kills = 0;
    state = 'playing';
    releaseControls();
    document.body.classList.add('training-mode', 'no-cursor');
    menuOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    buildUI();
    loadFloor(1, true);
    syncTouchVisibility();
  }

  function useTrainingBuild(useCampaign) {
    training.campaignBuild = useCampaign;
    upgrades = useCampaign
      ? { ...training.campaignLevels }
      : Object.fromEntries(UPGRADE_DEFS.map(u => [u.id, 0]));
    trainingBuildBtn.textContent = useCampaign ? 'Сборка кампании' : 'Без улучшений';
    trainingBuildBtn.setAttribute('aria-pressed', String(useCampaign));
  }

  function resetTraining() {
    if (!training || state !== 'playing') return;
    releaseControls();
    loadFloor(1, true);
  }

  function refreshTrainingStats() {
    const { damage, shots, hits, knockedOut, received, remaining, mode, bestDamage } = training;
    const parts = ['Урон ' + Math.round(damage), shots ? 'Точность ' + Math.round(hits * 100 / shots) + '%' : 'Точность —', 'Сбито ' + knockedOut];
    if (mode === 'defense') parts.push('По тебе ' + received);
    if (remaining !== null) parts.push(Math.ceil(remaining) + ' с', 'Лучший ' + Math.round(bestDamage));
    const text = parts.join(' · ');
    if (trainingHud.textContent !== text) trainingHud.textContent = text;
  }

  function equipTrainingWeapon(id) {
    training.weaponId = player.weaponId = id;
    player.ammo = player.maxAmmo = magazineSize(id);
    player.reloading = player.fireCd = 0;
    fireLatched = false;
    updateHUD(true);
  }

  function startGame() {
    sfx.unlock();
    campaignStartLocation = startLocation;
    pendingTape = storyComplete = false;
    playTape(world, 0, beginPlayingNow);
  }

  function beginPlayingNow() {
    sfx.unlock();
    state = 'playing';
    document.body.classList.add('no-cursor');
    score = 0;
    cash = 0;
    kills = 0;
    upgrades = {
      dmg: 0, spd: 0, multi: 0, pierce: 0, armor: 0,
      moveSpd: 0, stamina: 0, bounce: 0, vamp: 0, crit: 0, cooldown: 0,
      greed: 0, bonusCash: 0, shield: 0, fastBullet: 0, splash: 0, regen: 0, execute: 0,
      weaponDmg: 0, weaponMag: 0, skillPow: 0, skillCd: 0,
    };
    menuOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    upgradeOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    cutsceneOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchVisibility();
    loadFloor(1, false);
  }

  const weaponUpgradeIds = new Set(['weaponDmg', 'weaponMag', 'dmg', 'spd', 'multi', 'pierce', 'bounce', 'crit', 'fastBullet', 'splash', 'execute']);
  let upgradeSource = 'battle';
  let upgradeOpener = null;

  function openUpgradeShop() {
    // Manual upgrade shop removed — upgrades now come from the 5-floor reward chest.
    return;
  }

  function showRewardChest() {
    chestWaiting = true;
    releaseControls();
    document.body.classList.remove('no-cursor');
    if (chestPrompt) chestPrompt.classList.remove('hidden');
    showBanner('СУНДУК НАГРАДЫ!', 'НАЖМИ НА СУНДУК · ВЫБЕРИ 1 ИЗ 3 НАВЫКОВ');
  }

  function openChestChoices() {
    if (!chestWaiting || state !== 'playing') return;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    const available = UPGRADE_DEFS.filter(u => (upgrades[u.id] || 0) < u.max);
    if (available.length === 0) {
      cash += 500;
      score += 1500;
      sfx.clear();
      showBanner('ВСЁ ПРОКАЧАНО!', '+$500 · +1500 ОЧКОВ');
      chestWaiting = false;
      saveGame();
      if (survival) document.body.classList.add('no-cursor');
      else advanceCampaign();
      return;
    }
    // Shuffle and take up to 3 distinct upgrades
    const pool = available.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picks = pool.slice(0, Math.min(3, pool.length));
    chestChoices.innerHTML = '';
    for (const u of picks) {
      const cur = upgrades[u.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chest-choice-card';
      btn.innerHTML =
        `<div class="chest-choice-name">${u.name}</div>` +
        `<div class="chest-choice-desc">${u.desc}</div>` +
        `<div class="chest-choice-lvl">УРОВЕНЬ ${cur} → ${cur + 1} / ${u.max}</div>`;
      btn.addEventListener('click', () => pickChestUpgrade(u));
      chestChoices.appendChild(btn);
    }
    state = 'upgrade';
    releaseControls();
    document.body.classList.remove('no-cursor');
    chestRewardOverlay.classList.remove('hidden');
    syncTouchVisibility();
    const first = chestChoices.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function pickChestUpgrade(u) {
    upgrades[u.id] = Math.min(u.max, (upgrades[u.id] || 0) + 1);
    if (player) {
      if (u.id === 'armor') {
        player.maxHp = PIECE_MAP[player.pieceId].baseHp + upgrades.armor;
        player.hp = Math.min(player.maxHp, player.hp + 1);
      } else if (u.id === 'weaponMag') {
        player.maxAmmo = magazineSize(player.weaponId);
        player.ammo = player.maxAmmo;
      }
    }
    sfx.clear();
    chestWaiting = false;
    chestRewardOverlay.classList.add('hidden');
    state = 'playing';
    document.body.classList.add('no-cursor');
    syncTouchVisibility();
    saveGame();
    showBanner(`${u.name} +1`, `УРОВЕНЬ ${upgrades[u.id]}/${u.max}`);
    if (!survival) advanceCampaign();
  }

  function closeUpgradeShop() {
    if (state !== 'upgrade') return;
    if (chestRewardOverlay && !chestRewardOverlay.classList.contains('hidden')) {
      chestRewardOverlay.classList.add('hidden');
      chestWaiting = true;
      if (chestPrompt) chestPrompt.classList.remove('hidden');
      state = 'playing';
      document.body.classList.remove('no-cursor');
      syncTouchVisibility();
      return;
    }
    state = upgradeSource === 'battle' ? 'playing' : 'menu';
    if (state === 'playing') document.body.classList.add('no-cursor');
    upgradeOverlay.classList.add('hidden');
    if (state === 'menu') renderMenuPreview();
    syncTouchVisibility();
    upgradeOpener?.focus({ preventScroll: true });
    upgradeOpener = null;
  }

  function getUpgradeCompletionPct(levels = upgrades) {
    let bought = 0;
    let total = 0;
    for (const u of UPGRADE_DEFS) {
      bought += levels[u.id] || 0;
      total += u.max;
    }
    return total > 0 ? Math.floor((bought / total) * 100) : 0;
  }

  function getUpgradeSynergyBonus(levels = upgrades) {
    const pct = getUpgradeCompletionPct(levels);
    if (pct >= 100) return 1.00;
    if (pct >= 75) return 0.75;
    if (pct >= 50) return 0.50;
    if (pct >= 25) return 0.25;
    return 0;
  }

  function renderUpgradeShop(focusUpgradeId) {
    const fromMenu = upgradeSource !== 'battle';
    const weaponsOnly = upgradeSource === 'weapons';
    const checkpoint = fromMenu ? loadSaveData() : null;
    const saved = checkpoint?.floorNum >= 1 && !checkpoint.storyComplete ? checkpoint : null;
    const levels = fromMenu ? (saved?.upgrades || {}) : upgrades;
    const note = document.getElementById('upgradeShopNote');
    note.classList.toggle('hidden', !fromMenu || (saved && !weaponsOnly));
    if (fromMenu) {
      note.textContent = saved
        ? 'Улучшения действуют на всё оружие в текущем прохождении.'
        : 'Начни кампанию и заработай кэш, чтобы покупать улучшения.';
    }
    const funds = fromMenu ? (saved?.cash || 0) : cash;
    const pct = getUpgradeCompletionPct(levels);
    const synBonus = Math.round(getUpgradeSynergyBonus(levels) * 60);
    shopCashText.textContent = synBonus > 0
      ? `$${funds}  ·  АПГР: ${pct}%  (ВРАГИ +${synBonus}%)`
      : `$${funds}  ·  АПГР: ${pct}%`;
    const scroll = upgradeGrid.scrollTop;
    upgradeGrid.replaceChildren();
    let nextFocus;
    for (const u of UPGRADE_DEFS) {
      if (weaponsOnly && !weaponUpgradeIds.has(u.id)) continue;
      const lvl = levels[u.id] ?? 0;
      const cost = getUpgradeCost(u, levels);
      const isMax = lvl >= u.max;
      const row = document.createElement('div');
      row.className = 'upg-row' + (u.legendary ? ' legendary' : '');
      let pips = '';
      for (let i = 0; i < u.max; i++) pips += `<span class="upg-pip${i < lvl ? ' on' : ''}"></span>`;
      row.innerHTML = `
        <div class="upg-info">
          <div class="upg-name">${u.name} (${lvl}/${u.max})</div>
          <div class="upg-desc">${u.desc}</div>
          <div class="upg-pips">${pips}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.className = 'upg-buy';
      btn.textContent = isMax ? 'МАКС' : `$${cost}`;
      btn.disabled = isMax || funds < cost;
      btn.setAttribute('aria-label', u.name + ', ' + (isMax ? 'максимальный уровень' : '$' + cost));
      if (u.id === focusUpgradeId && !btn.disabled) nextFocus = btn;
      btn.addEventListener('click', () => {
        if (isMax || funds < cost) return;
        if (fromMenu) {
          if (!saved) return;
          if (JSON.stringify(loadSaveData()) !== JSON.stringify(saved)) {
            renderUpgradeShop();
            note.classList.remove('hidden');
            note.textContent = 'Сохранение обновилось. Проверь баланс и выбери улучшение снова.';
            return;
          }
          const updated = { ...saved, cash: funds - cost, upgrades: { ...levels, [u.id]: lvl + 1 } };
          try {
            localStorage.setItem(SAVE_KEY, JSON.stringify(updated));
          } catch {
            shopCashText.textContent = 'НЕ УДАЛОСЬ СОХРАНИТЬ ПОКУПКУ';
            return;
          }
          sfx.switch();
          renderUpgradeShop(u.id);
          return;
        }
        const prevSyn = getUpgradeSynergyBonus();
        cash -= cost;
        upgrades[u.id]++;
        sfx.switch();
        const newSyn = getUpgradeSynergyBonus();
        if (newSyn > prevSyn && player) {
          const bonusPct = Math.round(newSyn * 60);
          const ratio = (1 + newSyn * 0.6) / (1 + prevSyn * 0.6);
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            e.maxHp = Math.max(1, Math.round(e.maxHp * ratio));
            e.hp = Math.max(1, Math.round(e.hp * ratio));
            e.dmg = Math.max(1, Math.round((e.dmg || 1) * ratio));
          }
          sfx.hurt();
          addPopup(player.x, player.y - 22, `ВРАГИ +${bonusPct}%!`, '#ff3b4e');
          showBanner(`ПОРОГ ${Math.round(newSyn * 100)}%!`, `ВРАГИ СТАЛИ СИЛЬНЕЕ НА +${bonusPct}%`);
        }
        if (u.id === 'armor' && player) {
          player.maxHp = PIECE_MAP[player.pieceId].baseHp + upgrades.armor;
          player.hp = player.maxHp;
          if (coop) coop.peer.hp = coop.peer.maxHp = PIECE_MAP[coop.peer.pieceId].baseHp + upgrades.armor;
        }
        if (u.id === 'weaponMag' && player) player.maxAmmo = magazineSize(player.weaponId);
        saveGame();
        renderUpgradeShop(u.id);
        updateHUD(true);
      });
      row.appendChild(btn);
      upgradeGrid.appendChild(row);
    }
    upgradeGrid.scrollTop = scroll;
    if (focusUpgradeId) (nextFocus || closeUpgradeBtn).focus({ preventScroll: true });
  }

  function quickRestart() {
    if (coop) return;
    if (state !== 'playing' && state !== 'dying' && state !== 'gameover' && state !== 'paused') return;
    sfx.unlock();
    sfx.restart();
    chestWaiting = false;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    if (chestRewardOverlay) chestRewardOverlay.classList.add('hidden');
    state = 'playing';
    deathTimer = 0;
    defeatScene = null;
    document.body.classList.add('no-cursor');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    syncTouchVisibility();
    if (bossRushMode && activeBossDef) startBossBoxBattle(activeBossDef, bossFromFloor);
    else if (survival) {
      survival.nextWave = 0;
      survival.pendingNextWave = 0;
      player = null;
      for (const a of survival.allies) {
        a.hp = a.maxHp;
        a.invuln = 2.0;
        a.flash = 0;
        a.fireCd = 0.4;
      }
      loadSurvivalWave(Math.max(1, survival.wave), true);
      updateHUD(true);
    } else loadFloor(floorNum, true);
  }

  function togglePause() {
    if (coop?.finished) return;
    if (state === 'playing') {
      state = 'paused';
      document.body.classList.remove('no-cursor');
      if (chestPrompt) chestPrompt.classList.add('hidden');
      releaseControls();
      pauseOverlay.classList.remove('hidden');
    } else if (state === 'paused') {
      sfx.unlock();
      state = 'playing';
      if (chestWaiting && (!chestRewardOverlay || chestRewardOverlay.classList.contains('hidden'))) {
        if (chestPrompt) chestPrompt.classList.remove('hidden');
        document.body.classList.remove('no-cursor');
      } else {
        document.body.classList.add('no-cursor');
      }
      pauseOverlay.classList.add('hidden');
    }
    syncTouchVisibility();
  }

  let reloadPending = false;
  function applyBrowserUpdate() {
    if (reloadPending && state === 'playing' && !document.getElementById('browserUpdateNotice')) {
      const notice = document.createElement('div');
      notice.id = 'browserUpdateNotice';
      notice.setAttribute('role', 'status');
      notice.textContent = 'Обновление готово · применится в меню';
      document.body.append(notice);
      setTimeout(() => { notice.hidden = true; }, 4000);
    }
    if (!reloadPending || document.hidden || state !== 'menu' || coop ||
        menuOverlay.classList.contains('hidden') ||
        document.querySelector('.overlay:not(#menuOverlay):not(.hidden)')) return;
    reloadPending = false;
    location.reload();
  }

  function goToMenu() {
    if (coop) stopCoop();
    if (survival) {
      if (survival.restore) {
        ({ floorNum, selectedLocation, world, upgrades, cash, score, kills, combo, comboTimer } = survival.restore);
      }
      survival = null;
      player = null;
      resetEvents();
      document.body.classList.remove('survival-mode');
      buildUI();
    }
    if (training) {
      ({ floorNum, selectedLocation, upgrades, cash, score, kills, combo, comboTimer } = training.restore);
      training = null;
      player = null;
      document.body.classList.remove('training-mode');
      buildUI();
    }
    releaseControls();
    defeatScene = null;
    resetCommentator();
    chestWaiting = false;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    if (chestRewardOverlay) chestRewardOverlay.classList.add('hidden');
    if (upgradeOverlay) upgradeOverlay.classList.add('hidden');
    if (survivalOverlay) survivalOverlay.classList.add('hidden');
    bossRushMode = false;
    bossFromFloor = false;
    activeBossDef = null;
    isDuelFloor = false;
    resize();
    state = 'menu';
    document.body.classList.remove('no-cursor');
    document.body.classList.remove('low-hp');
    lowHpEmbers = [];
    lowHpPulse = 0;
    mouse.down = false;
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    syncTouchVisibility();
    applyBrowserUpdate();
  }

  function selectPiece(id) {
    if (coop) {
      if (getActivePieces().some(p => p.id === id)) {
        coop.kit = [id, id, id];
        setTeamKit(player, coop.kit);
        updatePieceBarUI();
      }
      return;
    }
    if (!player || player.hp <= 0 || player.pieceId === id || !PIECE_MAP[id]) return;
    player.pieceId = id;
    player.abilityId = id;
    if (training) {
      training.pieceId = id;
      equipTrainingWeapon(id);
    } else {
      equipCampaignWeapon(id);
      selectedMask = id;
      selectedWeapon = id;
      selectedAbility = id;
    }
    syncPlayerMaxHp();
    sfx.switch();
    spawnPixels(player.x, player.y, PIECE_MAP[id].accent, 7, 52);
    updatePieceBarUI();
    updateHUD();
  }

  function cyclePiece(dir) {
    const pool = getActivePieces();
    const idx = Math.max(0, pool.findIndex((p) => p.id === (player ? player.pieceId : selectedMask)));
    const next = pool[(idx + dir + pool.length) % pool.length];
    selectPiece(next.id);
  }

  // ==================== DECALS & PIXEL FX ====================
  function deformWall(wx, wy, vx, vy, strength = 1) {
    if (!settings.fx) return;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (!isWallTile(tx, ty)) return;
    const x0 = tx * TILE;
    const y0 = ty * TILE;
    // Clamp impact point inside the wall tile face
    const cx = clamp(Math.round(wx), x0 + 1, x0 + TILE - 2);
    const cy = clamp(Math.round(wy), y0 + 1, y0 + TILE - 2);
    const r = Math.round(clamp(2 + strength * 1.6, 2, 5));

    // Outer scorch halo on the wall
    mctx.fillStyle = 'rgba(0,0,0,0.45)';
    mctx.fillRect(clamp(cx - r - 1, x0, x0 + TILE - 1), clamp(cy - r - 1, y0, y0 + TILE - 1), Math.min(r * 2 + 2, x0 + TILE - clamp(cx - r - 1, x0, x0 + TILE - 1)), Math.min(r * 2 + 2, y0 + TILE - clamp(cy - r - 1, y0, y0 + TILE - 1)));

    // Deep chipped crater cavity
    mctx.fillStyle = '#07020a';
    mctx.fillRect(clamp(cx - r + 1, x0, x0 + TILE - 1), clamp(cy - r + 1, y0, y0 + TILE - 1), Math.min(Math.max(2, r * 2 - 2), x0 + TILE - clamp(cx - r + 1, x0, x0 + TILE - 1)), Math.min(Math.max(2, r * 2 - 2), y0 + TILE - clamp(cy - r + 1, y0, y0 + TILE - 1)));

    // Exposed concrete/stone highlight edge along the chip rim
    mctx.fillStyle = '#7e6c8f';
    if (cx + r < x0 + TILE) mctx.fillRect(cx + r - 1, clamp(cy - 1, y0, y0 + TILE - 1), 1, Math.min(3, y0 + TILE - clamp(cy - 1, y0, y0 + TILE - 1)));
    if (cy + r < y0 + TILE) mctx.fillRect(clamp(cx - 1, x0, x0 + TILE - 1), cy + r - 1, Math.min(3, x0 + TILE - clamp(cx - 1, x0, x0 + TILE - 1)), 1);

    if (!settings.lite) {
      // Hairline cracks spreading across the wall tile
      mctx.fillStyle = '#09030f';
      const cracks = strength > 1 ? 3 : 2;
      for (let c = 0; c < cracks; c++) {
        let kx = cx;
        let ky = cy;
        const dx = Math.random() < 0.5 ? -1 : 1;
        const dy = Math.random() < 0.5 ? -1 : 1;
        const len = randInt(3, 7);
        for (let s = 0; s < len; s++) {
          if (Math.random() < 0.65) kx += dx;
          else ky += dy;
          if (kx >= x0 && kx < x0 + TILE && ky >= y0 && ky < y0 + TILE) {
            mctx.fillRect(kx, ky, 1, 1);
          }
        }
      }
      // Small rubble chunks stamped onto the floor right outside the impact
      const ang = Math.atan2(-vy, -vx);
      for (let k = 0; k < 4; k++) {
        const a = ang + rand(-0.9, 0.9);
        const d = rand(3, 12);
        const rx = Math.round(wx + Math.cos(a) * d);
        const ry = Math.round(wy + Math.sin(a) * d);
        if (!isWallTile(Math.floor(rx / TILE), Math.floor(ry / TILE))) {
          dctx.fillStyle = k % 2 === 0 ? '#5c4b6b' : '#2a1d36';
          dctx.fillRect(rx, ry, k === 0 ? 2 : 1, k === 0 ? 2 : 1);
          decalRev++;
        }
      }
    }
    spawnPixels(wx, wy, '#9c8ab0', strength > 1 ? 7 : 4, 72);

    // Damage inner walls until they crumble into walkable floor! (Outer border stays intact)
    const isOuter = tx === 0 || ty === 0 || tx === MAP_COLS - 1 || ty === MAP_ROWS - 1;
    if (!isOuter) {
      const idx = ty * MAP_COLS + tx;
      const wDmg = strength >= 1.6 ? 3 : strength >= 1.2 ? 2 : 1;
      if (wallHp[idx] > wDmg) {
        wallHp[idx] -= wDmg;
      } else {
        wallHp[idx] = 0;
        destroyedWalls[idx] = 1;
        meshRevision++;
        // Turn crumbled wall tile into walkable floor on mapCanvas
        drawFloorTile(tx, ty);
        // Leave broken wall rubble & dust permanently on decalCanvas
        for (let rIdx = 0; rIdx < (settings.lite ? 6 : 14); rIdx++) {
          const rx = x0 + randInt(1, TILE - 4);
          const ry = y0 + randInt(1, TILE - 4);
          dctx.fillStyle = rIdx % 3 === 0 ? '#6f5c80' : rIdx % 3 === 1 ? '#312140' : palette.wallTop;
          dctx.fillRect(rx, ry, randInt(2, 4), randInt(2, 3));
        }
        decalRev++;
        // Big crumble FX + shake + slam + force BFS pathfinding update
        spawnPixels(x0 + TILE / 2, y0 + TILE / 2, palette.wallTop, 12, 115);
        spawnPixels(x0 + TILE / 2, y0 + TILE / 2, '#7e6c8f', 16, 130);
        sfx.slam();
        shake = Math.max(shake, 5);
        lastFlowTx = -1;
        lastFlowTy = -1;
      }
    }
  }

  function stampBloodOnWall(wx, wy, color) {
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (!isWallTile(tx, ty)) return;
    const x0 = tx * TILE;
    const y0 = ty * TILE;
    const bx = clamp(Math.round(wx), x0 + 1, x0 + TILE - 3);
    const by = clamp(Math.round(wy), y0 + 1, y0 + TILE - 3);
    mctx.fillStyle = color;
    mctx.fillRect(bx, by, randInt(2, 4), randInt(2, 3));
    mctx.fillStyle = '#5c0c24';
    mctx.fillRect(bx + 1, by + 1, 1, 2);
    // Also place 3D blood drip decal on nearest exposed wall face!
    const cap = settings.lite ? 45 : 130;
    const dirs = [[-1, 0, Math.PI], [1, 0, 0], [0, -1, -Math.PI / 2], [0, 1, Math.PI / 2]];
    let bestFace = null, bestDist = Infinity;
    for (const [dx, dy, a] of dirs) {
      if (isWallTile(tx + dx, ty + dy)) continue;
      const fx = x0 + 12 + dx * 12;
      const fy = y0 + 12 + dy * 12;
      const d = Math.hypot(wx - fx, wy - fy);
      if (d < bestDist) { bestDist = d; bestFace = { dx, dy, a }; }
    }
    if (bestFace) {
      if (wallBlood.length >= cap) wallBlood.shift();
      const ox = bestFace.dx !== 0 ? x0 + 12 + bestFace.dx * 12.1 : clamp(wx, x0 + 3, x0 + TILE - 3);
      const oy = bestFace.dy !== 0 ? y0 + 12 + bestFace.dy * 12.1 : clamp(wy, y0 + 3, y0 + TILE - 3);
      wallBlood.push({
        x: ox, y: oy, z: rand(6, 17), a: bestFace.a,
        w: rand(2.5, 5.5), h: rand(2.5, 5.5), drip: rand(2, 6.5), color
      });
    }
  }

  function stampSplatter(x, y, dirAngle, color, count = 24) {
    if (!settings.fx) return;
    const shades = color === '#ff2e93'
      ? ['#ff2e93', '#d61c4e', '#a80f33', '#ff59a8', '#5c0c24']
      : ['#d61c4e', '#a80f33', '#ff1f4b', '#870b28', '#5c0c24'];
    const n = settings.lite ? Math.min(10, Math.ceil(count * 0.35)) : count;
    // Directional arterial spray cone stays permanently on the floor & nearby walls!
    for (let i = 0; i < n; i++) {
      const a = dirAngle + rand(-0.95, 0.95);
      const distPx = i < n * 0.4 ? rand(1, 16) : rand(8, 42);
      const sx = Math.round(x + Math.cos(a) * distPx);
      const sy = Math.round(y + Math.sin(a) * distPx);
      const sz = Math.random() < 0.25 ? 4 : Math.random() < 0.55 ? 3 : Math.random() < 0.85 ? 2 : 1;
      const col = shades[i % shades.length];
      if (isWallTile(Math.floor(sx / TILE), Math.floor(sy / TILE))) {
        stampBloodOnWall(sx, sy, col);
      } else {
        dctx.fillStyle = col;
        dctx.fillRect(sx, sy, sz, sz);
      }
    }
    // Irregular multi-layered dark crimson pool under the body
    const poolW = settings.lite ? 8 : randInt(10, 16);
    const poolH = settings.lite ? 6 : randInt(8, 12);
    dctx.fillStyle = '#5c0c24';
    dctx.fillRect(Math.round(x - poolW / 2), Math.round(y - poolH / 2), poolW, poolH);
    dctx.fillStyle = '#8f1030';
    dctx.fillRect(Math.round(x - poolW / 2 + 2), Math.round(y - poolH / 2 + 1), Math.max(4, poolW - 4), Math.max(3, poolH - 3));
    if (!settings.lite) {
      // Secondary splashed satellite puddle forward along bullet trajectory
      const px = Math.round(x + Math.cos(dirAngle) * rand(10, 22));
      const py = Math.round(y + Math.sin(dirAngle) * rand(10, 22));
      if (!isWallTile(Math.floor(px / TILE), Math.floor(py / TILE))) {
        dctx.fillStyle = '#7d0d29';
        dctx.fillRect(px - 3, py - 2, 7, 5);
        dctx.fillStyle = '#d61c4e';
        dctx.fillRect(px - 2, py - 1, 4, 3);
      }
    }
    decalRev++;
  }

  function spawnPixels(x, y, color, count = 8, speed = 75) {
    const cap = settings.lite ? 28 : (isTouchDevice ? 95 : 160);
    const n = settings.lite ? Math.min(3, Math.ceil(count * 0.3)) : (isTouchDevice ? Math.max(2, Math.ceil(count * 0.6)) : count);
    if (particles.length > cap) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * rand(0.35, 1.2);
      particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        color,
        sz: Math.random() < 0.4 ? 3 : 2,
        life: rand(0.18, 0.42),
      });
    }
  }

  function addPopup(x, y, text, color = '#ffe24a') {
    if (popups.length >= 8) popups.shift();
    popups.push({ x, y, text, color, life: 0.55 });
  }

  function addBullet(opts) {
    const cap = settings.lite ? 70 : 140;
    if (bullets.length >= cap) {
      const sameTeam = bullets.findIndex(b => b.team === opts.team);
      const playerShot = bullets.findIndex(b => b.team === 'player');
      if (opts.team === 'player' && playerShot < 0) return;
      bullets.splice(sameTeam < 0 || (opts.team === 'enemy' && bullets.filter(b=>b.team==='enemy').length < cap*.25)
        ? Math.max(0,playerShot) : sameTeam,1);
    }
    bullets.push({
      team: opts.team,
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      r: opts.r || 2.5,
      dmg: opts.dmg || 14,
      color: opts.color || '#ffe24a',
      life: opts.life || 1.6,
      bounces: opts.bounces || 0,
      pierce: opts.pierce || 0,
      splash: opts.splash || 0,
      homing: opts.homing || 0,
      trainingShot: opts.trainingShot,
      hitSet: opts.pierce ? new Set() : null,
    });
  }

  // ==================== COMBAT ====================
  // ==================== MAGAZINE / RELOAD & SHELL CASINGS ====================
  const AMMO_CFG = {
    pawn: { mag: 26, time: 0.9, shell: '#ffd147', magColor: '#3a3047' },
    knight: { mag: 6, time: 1.15, shell: '#e03131', magColor: '#5c1919' },
    bishop: { mag: 10, time: 0.98, shell: '#e8c45a', magColor: '#2d3f66' },
    rook: { mag: 5, time: 1.25, shell: '#ff922b', magColor: '#4f3322' },
    queen: { mag: 20, time: 1.05, shell: '#ffe24a', magColor: '#542147' },
    king: { mag: 8, time: 1.08, shell: '#ffd43b', magColor: '#473d1c' },
    archbishop: { mag: 12, time: 0.95, shell: '#e8c45a', magColor: '#2d3f66' },
    chancellor: { mag: 8, time: 1.1, shell: '#ff922b', magColor: '#4f3322' },
    superknight: { mag: 8, time: 1.0, shell: '#e03131', magColor: '#5c1919' },
    rose: { mag: 16, time: 0.95, shell: '#ffd147', magColor: '#542147' },
    unicorn: { mag: 14, time: 0.9, shell: '#e8c45a', magColor: '#3b2459' },
    wfa: { mag: 10, time: 1.0, shell: '#ffd147', magColor: '#214d31' },
  };
  let shells = [];
  let goreChunks = [];

  // Spawn chunky ballistic pixel flesh, bone & chess-piece fragments on kill!
  function spawnGore(x, y, dirAngle, type, isBoss = false) {
    if (!settings.fx) return;
    const isQueen = type === 'queen';
    const baseCount = isBoss ? 18 : isQueen ? 12 : type === 'king' ? 10 : 7;
    const count = settings.lite ? Math.max(3, Math.ceil(baseCount * 0.45)) : baseCount;
    const maxPool = settings.lite ? 28 : 95;
    const palettes = isQueen
      ? [
          { main: '#d61c4e', hi: '#ff69b4', dk: '#5c0c24' }, // vivid flesh
          { main: '#ff2e93', hi: '#ffadd2', dk: '#7a0f3b' }, // queen meat
          { main: '#8f1030', hi: '#d61c4e', dk: '#3d0716' }, // dark organ
          { main: '#e8dcc8', hi: '#ffffff', dk: '#8a7c6c' }, // bone shard
        ]
      : [
          { main: '#b81732', hi: '#ff4d6d', dk: '#4a0714' }, // arterial meat
          { main: '#8c0f24', hi: '#d61c4e', dk: '#36050e' }, // deep flesh
          { main: '#690b1b', hi: '#a81830', dk: '#26030a' }, // dark viscera
          { main: '#d9cfc1', hi: '#f7f2e8', dk: '#7a6f62' }, // pale bone
          { main: '#2d2336', hi: '#5a4869', dk: '#100a17' }, // shattered piece shell
        ];
    for (let i = 0; i < count; i++) {
      if (goreChunks.length >= maxPool) goreChunks.shift();
      // Bias velocity outward along the killing shot cone + chaotic scatter
      const cone = i < count * 0.65 ? rand(-1.05, 1.05) : rand(-Math.PI, Math.PI);
      const ang = dirAngle + cone;
      const spd = isBoss ? rand(55, 165) : rand(38, 128);
      const pal = palettes[i % palettes.length];
      const w = isBoss ? randInt(4, 6) : randInt(3, 5);
      const h = isBoss ? randInt(3, 5) : randInt(2, 4);
      goreChunks.push({
        x: x + rand(-3, 3),
        y: y + rand(-3, 3),
        z: rand(4, 11),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: rand(55, isBoss ? 140 : 112),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-18, 18),
        w, h,
        color: pal.main,
        hi: pal.hi,
        dk: pal.dk,
        bounces: 0,
        life: 1.8,
        smear: pal.dk,
      });
    }
  }

  function spawnShell(x, y, ang, wId, isMag = false) {
    const cfg = AMMO_CFG[wId] || AMMO_CFG.pawn;
    if (shells.length > (settings.lite ? 16 : 60)) shells.shift();
    const side = ang + (Math.PI / 2) * (Math.random() < 0.5 ? 1 : -1) + rand(-0.35, 0.35);
    const spd = isMag ? rand(26, 44) : rand(42, 78);
    shells.push({
      x, y,
      z: isMag ? 5 : 7,
      vx: Math.cos(side) * spd,
      vy: Math.sin(side) * spd,
      vz: isMag ? rand(28, 45) : rand(58, 92),
      rot: Math.random() * Math.PI * 2,
      vrot: rand(-16, 16),
      color: isMag ? cfg.magColor : cfg.shell,
      w: isMag ? 4 : (wId === 'rook' ? 4 : 3),
      h: isMag ? 2 : (wId === 'knight' || wId === 'rook' ? 2 : 1),
      life: 0.65,
      isMag,
    });
  }

  function magazineSize(id) {
    return bossRushMode ? 18 : AMMO_CFG[id].mag + (upgrades.weaponMag || 0) * 4;
  }

  function equipCampaignWeapon(id) {
    const p = player;
    if (id === p.weaponId || bossRushMode) return;
    p.spareAmmo ||= {};
    p.spareAmmo[p.weaponId] = p.ammo;
    p.weaponId = id;
    p.maxAmmo = magazineSize(id);
    p.ammo = Math.min(p.spareAmmo[id] ?? p.maxAmmo, p.maxAmmo);
    p.reloading = 0;
  }

  function startReload() {
    if (coop?.finished) return;
    if (coop?.role === 'guest') { coop.actions[2]++; return; }
    if (!player || player.hp <= 0 || player.reloading > 0 || training?.finished) return;
    const wId = player.weaponId || player.pieceId;
    const cfg = AMMO_CFG[wId] || AMMO_CFG.pawn;
    const maxMag = magazineSize(wId);
    if (player.ammo >= maxMag || player.rush?.left > 0) return;
    player.maxAmmo = maxMag;
    player.reloadDur = bossRushMode ? .85 : cfg.time * Math.pow(.88, upgrades.spd) * Math.pow(.88, upgrades.weaponMag || 0);
    player.reloading = player.reloadDur;
    sfx.reloadStart();
    // Drop empty magazine!
    spawnShell(player.x, player.y + 2, player.angle, wId, true);
    addPopup(player.x, player.y - 16, 'ПЕРЕЗАРЯДКА', '#ffe24a');
  }

  function fireWeapon() {
    const p = player;
    const wId = p.weaponId || p.pieceId;
    const spec = PIECE_MAP[wId];
    p.maxAmmo = magazineSize(wId);
    p.ammo = Math.min(p.ammo, p.maxAmmo);
    if (p.reloading > 0) return;
    if (p.ammo <= 0 && !(p.rush?.left > 0)) { startReload(); return; }
    const ang = p.angle;
    const mx = p.x + Math.cos(ang) * 9;
    const my = p.y + Math.sin(ang) * 9;
    // Special Boss Rush weapon (NO upgrades allowed — pure 1v1 twin-burst DUEL weapon!)
    if (bossRushMode) {
      for (const off of [-0.08, 0.08]) {
        const a = ang + off;
        addBullet({
          team: 'player', x: mx, y: my,
          vx: Math.cos(a) * 295, vy: Math.sin(a) * 295,
          r: 3.1, dmg: 22, color: '#4eff8b', life: 1.4, bounces: 0, pierce: 0, splash: 0,
        });
      }
      p.ammo = Math.max(0, p.ammo - 1);
      p.fireCd = 0.21;
      p.recoil = 1.0;
      p.muzzleFlash = 0.085;
      p.swingDir = -(p.swingDir || 1);
      sfx.shoot('bishop');
      spawnPixels(mx, my, '#4eff8b', 4, 60);
      spawnShell(p.x + Math.cos(ang) * 3, p.y + Math.sin(ang) * 3, ang, wId, false);
      if (p.ammo <= 0) startReload();
      return;
    }

    const dmgMult = (1 + affinity(p.pieceId,wId,p.abilityId)/100) * (1 + upgrades.dmg * 0.28) * (1 + (upgrades.weaponDmg || 0) * 0.25);
    const spdMult = Math.pow(0.84, upgrades.spd);
    const extraShots = upgrades.multi;
    const extraPierce = upgrades.pierce;
    const bRadiusBoost = upgrades.dmg * 0.35;
    const pawnBerserk = p.pieceId === 'pawn' && (p.berserkTimer || 0) > 0;
    const strikeDmgMul = combo < 10 ? 1 : secondCampaign() ? 1.22 : 2;
    let cd = spec.fireRate * spdMult * (p.slowMo > 0 ? 0.65 : 1) * (pawnBerserk ? 0.72 : 1);

    const trainingShot = training ? { hit: false } : undefined;
    if (trainingShot) training.shots++;
    const shootAngle = (opts) => {
      const isCrit = Math.random() < upgrades.crit * 0.12;
      const spdBoost = 1 + upgrades.fastBullet * 0.2;
      addBullet({
        ...opts,
        trainingShot,
        vx: opts.vx * spdBoost,
        vy: opts.vy * spdBoost,
        dmg: Math.round((opts.dmg || 14) * dmgMult * strikeDmgMul * (isCrit ? 2 : 1)),
        r: (opts.r || 2.5) + bRadiusBoost + (isCrit ? 1 : 0),
        color: isCrit ? '#ffffff' : opts.color,
        pierce: (opts.pierce || 0) + extraPierce,
        bounces: (opts.bounces || 0) + upgrades.bounce,
        splash: (opts.splash || 0) + (upgrades.splash > 0 ? 18 + upgrades.splash * 6 : 0),
      });
    };

    const fanAngles = [0];
    for (let m = 1; m <= extraShots; m++) {
      const spread = (m % 2 === 1 ? 1 : -1) * Math.ceil(m / 2) * 0.14;
      fanAngles.push(spread);
    }

    if (wId === 'pawn') {
      for (const off of fanAngles) {
        const a = ang + off + rand(-0.06, 0.06);
        shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, dmg: 13, color: upgrades.dmg >= 3 ? '#ff2e93' : '#ffe24a' });
      }
    } else if (wId === 'knight') {
      const half = 2 + Math.floor(extraShots / 2);
      for (let i = -half; i <= half; i++) {
        const a = ang + i * 0.12 + rand(-0.03, 0.03);
        shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * rand(215, 248), vy: Math.sin(a) * rand(215, 248), r: 2.3, dmg: 12, color: '#ffb74d', life: 0.55 });
      }
      shake = Math.max(shake, 4.5);
    } else if (wId === 'bishop') {
      for (const baseOff of [-0.1, 0.1]) {
        for (const off of fanAngles) {
          const a = ang + baseOff + off * 0.8;
          shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245, dmg: 17, color: '#7cb5ff', bounces: 2 });
        }
      }
    } else if (wId === 'rook') {
      for (const off of fanAngles) {
        const a = ang + off;
        shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 225, vy: Math.sin(a) * 225, r: 4, dmg: 38, color: '#ff8a47', splash: 26 + upgrades.dmg * 4 });
      }
      // Rook signature: close-range shockwave pushes nearby enemies back!
      for (const e of enemies) {
        const ed = dist(p.x, p.y, e.x, e.y);
        if (ed < 68) {
          const ka = Math.atan2(e.y - p.y, e.x - p.x);
          e.vx += Math.cos(ka) * 110;
          e.vy += Math.sin(ka) * 110;
        }
      }
      shake = Math.max(shake, 6);
    } else if (wId === 'queen') {
      const ok = p.energy >= spec.energyCost;
      if (ok) p.energy -= spec.energyCost;
      else cd *= 1.45;
      for (const off of fanAngles) {
        const a = ang + off;
        shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 285, vy: Math.sin(a) * 285, r: 3, dmg: ok ? 24 : 12, color: ok ? '#ff2e93' : '#ccc', pierce: ok ? 1 : 0 });
      }
      p.shotCount++;
      if (ok && p.shotCount % 3 === 0) {
        for (let k = 0; k < 4; k++) {
          const a = ang + Math.PI / 4 + k * (Math.PI / 2);
          shootAngle({ team: 'player', x: p.x, y: p.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, dmg: 12, color: '#ffe24a' });
        }
      }
    } else if (wId === 'king') {
      for (const off of fanAngles) {
        const a = ang + off;
        shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195, r: 3.5, dmg: 26, color: '#ffe24a', homing: 4.5 });
      }
    } else if (wId === 'joker') {
      // Wild bouncing neon playing cards!
      const colors = ['#ff47d1', '#19f0e8', '#ffe24a'];
      for (let i = -1; i <= 1; i++) {
        for (const off of fanAngles) {
          const a = ang + i * 0.16 + off * 0.7 + rand(-0.04, 0.04);
          shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 255, vy: Math.sin(a) * 255, r: 3, dmg: 14, color: colors[i + 1], bounces: 2 });
        }
      }
    } else if (wId === 'palach') {
      // Wide piercing crimson plasma axe waves!
      for (let i = -1; i <= 1; i++) {
        for (const off of fanAngles) {
          const a = ang + i * 0.11 + off;
          shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 215, vy: Math.sin(a) * 215, r: 4.5, dmg: 24, color: '#ff3b4e', pierce: 2, life: 0.48 });
        }
      }
      shake = Math.max(shake, 4.5);
    } else if (wId === 'cyber') {
      // Rapid twin piercing cyan plasma bolts
      for (const off of [-0.07, 0.07]) {
        for (const f of fanAngles) {
          const a = ang + off + f * 0.8;
          shootAngle({ team: 'player', x: mx, y: my, vx: Math.cos(a) * 310, vy: Math.sin(a) * 310, r: 2.8, dmg: 16, color: '#19f0e8', pierce: 1 });
        }
      }
    } else {
      const gun = signatures[wId];
      for (const offset of gun.angles) for (const fan of fanAngles) {
        const a = ang + offset + fan;
        shootAngle({team:'player',x:mx,y:my,vx:Math.cos(a)*gun.speed,vy:Math.sin(a)*gun.speed,
          dmg:gun.dmg,color:spec.accent,r:gun.splash?3.6:2.4,homing:gun.homing,
          splash:gun.splash,pierce:gun.pierce,bounces:gun.bounces});
      }
    }

    if (!(p.rush?.left > 0)) p.ammo = Math.max(0, p.ammo - 1);
    p.fireCd = (floorMutator && floorMutator.id === 'bullet') ? cd * 0.72 : cd;
    p.recoil = 1.0;
    p.muzzleFlash = 0.085;
    p.swingDir = -(p.swingDir || 1);
    sfx.shoot(wId);
    spawnPixels(mx, my, '#ffd147', 4, 58);
    // Eject spinning brass/shotgun shell casing that lands on the floor!
    spawnShell(p.x + Math.cos(ang) * 3, p.y + Math.sin(ang) * 3, ang, wId, false);
    if (p.ammo <= 0) startReload();
  }

  function triggerSlowMo() {
    if (coop?.finished) return;
    if (coop?.role === 'guest') { coop.actions[1]++; return; }
    if (!player || player.hp <= 0 || state !== 'playing' || player.slowMoCd > 0) return;
    player.slowMo = 3.5;
    player.slowMoCd = 7.5 * Math.pow(0.85, upgrades.cooldown);
    sfx.tone('sine', 640, 140, 0.28, 0.11);
    spawnPixels(player.x, player.y, '#19f0e8', 14, 95);
    addPopup(player.x, player.y - 12, 'СЛОУ-МО!', '#19f0e8');
    shake = Math.max(shake, 4);
  }

  function jumpForward(p, angle, range, kind, remaining = 1) {
    const target = findLandingOverWall(p, p.x + Math.cos(angle) * range, p.y + Math.sin(angle) * range);
    const duration = { unicorn: .46, knight: .39, superknight: .36 }[kind] || .28;
    p.vx = p.vy = 0;
    spawnPixels(p.x, p.y, PIECE_MAP[kind].accent, 7, 55);
    p.jump = { sx: p.x, sy: p.y, tx: target.x, ty: target.y, t: 0, dur: duration, kind, angle, range, remaining };
    p.invuln = Math.max(p.invuln, duration + .06);
  }

  function fireDiagonalBeams(x, y, length, damage, color, stopAtWalls = false) {
    for (let k = 0; k < 4; k++) {
      const angle = Math.PI / 4 + k * Math.PI / 2;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      let reach = length;
      if (stopAtWalls && !isDuelFloor) {
        for (let d = 4; d < length; d += 4) {
          if (isWallTile(Math.floor((x + dx * d) / TILE), Math.floor((y + dy * d) / TILE))) {
            reach = d;
            break;
          }
        }
      }
      beams.push({ x, y, angle, len: reach, color, life: .18 });
      for (const e of enemies) {
        const project = (e.x - x) * dx + (e.y - y) * dy;
        const offset = Math.abs((e.y - y) * dx - (e.x - x) * dy);
        if (project > -8 && project < reach && offset < 12) damageEnemy(e, damage, angle);
      }
    }
  }

  const ROSE_RING_LIFE = 1.25;
  function updateRoseRing(p, dt) {
    const ring = p.roseRing;
    if (!ring) return;
    ring.life -= dt;
    if (ring.life <= 0) { p.roseRing = null; return; }
    for (const e of enemies) {
      const radius = dist(ring.x, ring.y, e.x, e.y);
      if (Math.abs(radius - 32) > 10 || ring.hits.has(e)) continue;
      if (!isDuelFloor && !hasLineOfSight(ring.x, ring.y, e.x, e.y)) continue;
      ring.hits.add(e);
      damageEnemy(e, ring.damage, Math.atan2(e.y - ring.y, e.x - ring.x));
    }
  }

  function triggerAbility() {
    if (coop?.finished) return;
    if (coop?.role === 'guest') { coop.actions[0]++; return; }
    if (!player || player.hp <= 0 || state !== 'playing' || player.jump || player.dash || training?.finished) return;
    const p = player;
    const abId = p.abilityId || p.pieceId;
    const spec = PIECE_MAP[abId];
    if (p.cooldowns[abId] > 0 || p.energy < spec.abilityEnergy) return;
    p.energy -= spec.abilityEnergy;
    p.cooldowns[abId] = spec.cooldown * Math.pow(0.85, upgrades.cooldown) * Math.pow(0.84, upgrades.skillCd || 0);
    sfx.ability();

    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);

    if (abId === 'pawn') {
      p.dash = { vx: dx * 290, vy: dy * 290, t: 0.16, dmg: 0 };
      p.invuln = Math.max(p.invuln, 0.25);
    } else if (abId === 'knight' || abId === 'archbishop') {
      jumpForward(p, p.angle, abId === 'knight' ? 78 * pieceBuffs.jumpMul : 68, abId);
    } else if (abId === 'superknight') {
      jumpForward(p, p.angle, 120, abId);
    } else if (abId === 'wfa') {
      jumpForward(p, p.angle, 48, abId, 2);
    } else if (abId === 'bishop') {
      fireDiagonalBeams(p.x, p.y, 240, 46, '#7cb5ff');
      shake = Math.max(shake, 7);
    } else if (abId === 'rook' || abId === 'chancellor') {
      p.dash = { vx: dx * 300, vy: dy * 300, t: .24, dmg: 52, hits: new Set(), breaksShield: abId === 'chancellor' };
      p.invuln = Math.max(p.invuln, .32);
    } else if (abId === 'rose') {
      p.roseRing = { x: p.x, y: p.y, life: ROSE_RING_LIFE, hits: new Set(), damage: 48 };
      addShockwave(p.x, p.y, spec.accent, 32);
    } else if (abId === 'queen') {
      for (let k = 0; k < 12; k++) {
        const a = p.angle + (k / 12) * Math.PI * 2;
        addBullet({ team: 'player', x: p.x, y: p.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 3, dmg: 28, color: '#ff2e93', pierce: 1 });
      }
      shake = Math.max(shake, 7);
    } else if (abId === 'king') {
      let cleared = 0;
      for (let i = bullets.length - 1; i >= 0; i--) {
        if (bullets[i].team === 'enemy' && dist(p.x, p.y, bullets[i].x, bullets[i].y) < 76) {
          spawnPixels(bullets[i].x, bullets[i].y, '#ffe24a', 3, 40);
          bullets.splice(i, 1);
          cleared++;
        }
      }
      for (const e of enemies) {
        if (dist(p.x, p.y, e.x, e.y) < 76) {
          e.stun = 0.7;
          damageEnemy(e, 20, Math.atan2(e.y - p.y, e.x - p.x));
        }
      }
      if (cleared > 0) addPopup(p.x, p.y - 10, `-${cleared}`, '#19f0e8');
      shake = Math.max(shake, 5.5);
    } else if (abId === 'unicorn') {
      jumpForward(p, p.angle, 106, abId);
    } else if (abId === 'joker') {
      // Blink teleport + leave explosive decoy burst behind!
      const sPow = 1 + (upgrades.skillPow || 0) * 0.25;
      const ox = p.x;
      const oy = p.y;
      spawnPixels(ox, oy, '#ff47d1', 16, 110);
      for (const e of enemies) {
        if (dist(ox, oy, e.x, e.y) < 54 * Math.min(1.8, 1 + (upgrades.skillPow || 0) * 0.12)) damageEnemy(e, Math.round(36 * sPow), Math.atan2(e.y - oy, e.x - ox));
      }
      const safe = findLandingOverWall(p, p.x + dx * 82, p.y + dy * 82);
      p.x = safe.x;
      p.y = safe.y;
      if (!isDuelFloor) resolveCircleWalls(p, p.r);
      p.invuln = Math.max(p.invuln, 0.35);
      spawnPixels(p.x, p.y, '#19f0e8', 12, 90);
      addPopup(p.x, p.y - 10, 'БУМ!', '#ff47d1');
      shake = Math.max(shake, 6);
    } else if (abId === 'palach') {
      // 360° crimson blade whirl shredding nearby foes!
      const sPow = 1 + (upgrades.skillPow || 0) * 0.25;
      const blades = 14 + (upgrades.skillPow || 0) * 2;
      for (let k = 0; k < blades; k++) {
        const a = (k / blades) * Math.PI * 2;
        addBullet({ team: 'player', x: p.x, y: p.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, r: 4, dmg: Math.round(30 * sPow), color: '#ff3b4e', pierce: 2, life: 0.42 });
      }
      stampSplatter(p.x, p.y, 0, '#d61c4e', 20);
      addPopup(p.x, p.y - 10, 'ВИХРЬ!', '#ff3b4e');
      shake = Math.max(shake, 8);
    } else if (abId === 'cyber') {
      // EMP shockwave: wipes enemy bullets + stuns everyone nearby!
      const sPow = 1 + (upgrades.skillPow || 0) * 0.25;
      const empR = 110 + (upgrades.skillPow || 0) * 16;
      let cleared = 0;
      for (let i = bullets.length - 1; i >= 0; i--) {
        if (bullets[i].team === 'enemy' && dist(p.x, p.y, bullets[i].x, bullets[i].y) < empR) {
          spawnPixels(bullets[i].x, bullets[i].y, '#19f0e8', 3, 45);
          bullets.splice(i, 1);
          cleared++;
        }
      }
      for (const e of enemies) {
        if (dist(p.x, p.y, e.x, e.y) < empR) {
          e.stun = 1.6 + (upgrades.skillPow || 0) * 0.25;
          damageEnemy(e, Math.round(28 * sPow), Math.atan2(e.y - p.y, e.x - p.x));
        }
      }
      spawnPixels(p.x, p.y, '#19f0e8', 22, 130);
      addPopup(p.x, p.y - 10, cleared > 0 ? `ЭМП -${cleared}` : 'ЭМП!', '#19f0e8');
      shake = Math.max(shake, 7);
    }
  }

  // Only campaign arena fighters have a rush meter.
  function chargeRush(amount) {
    const rush = player?.rush;
    if (!rush || rush.left > 0 || player.hp <= 0 || coop || training || survival) return;
    rush.charge += amount;
    if (rush.charge < 5) return;
    rush.charge = 0;
    rush.left = 3;
    player.reloading = 0;
    player.ammo = player.maxAmmo;
    addShockwave(player.x, player.y, '#ffe24a', 46);
    addPopup(player.x, player.y - 20, 'БЛИЦ · БЕЗ ЛИМИТА', '#ffe24a');
    sfx.tone('triangle', 420, 960, .18, .09);
  }

  function checkGraze(b) {
    const rush = player?.rush;
    if (!rush || b.grazed || player.invuln > 0 || player.jump || player.hp <= 0 ||
        coop || training || survival || state !== 'playing') return;
    const dx = b.x - player.x, dy = b.y - player.y;
    const radius = player.r + b.r;
    const distance2 = dx * dx + dy * dy;
    if (distance2 > (radius + 7) ** 2 || distance2 < radius ** 2) return;
    // Count only a projectile that passed the player and is moving away.
    if (dx * b.vx + dy * b.vy <= 0 || !hasLineOfSight(player.x, player.y, b.x, b.y)) return;
    b.grazed = true;
    rush.grazes++;
    score += 100;
    if (combo > 0) comboTimer = Math.min(2.8, comboTimer + .6);
    addPopup(b.x, b.y - 9, 'УВОРОТ +100', '#73eaff');
    chargeRush(2);
  }

  function damageEnemy(e, dmg, hitAngle, breaksShield = false) {
    if (e.hp <= 0) return;
    if (e.trainingTarget) {
      if (e.trainingShield > 0) {
        e.trainingShield = breaksShield ? 0 : e.trainingShield - 1;
        spawnPixels(e.x, e.y, '#73eaff', 6, 65);
        if (!e.trainingShield) addPopup(e.x, e.y - 16, 'ЩИТ СБИТ', '#73eaff');
        if (!breaksShield) return;
      }
      const applied = Math.min(e.hp, dmg);
      e.hp -= applied;
      e.flash = .12;
      training.damage += applied;
      if (e.hp <= 0) training.knockedOut++;
      refreshTrainingStats();
      addPopup(e.x, e.y - 16, String(applied), '#8bfff4');
      sfx.hit();
      return;
    }
    if (interference?.target === e && interference.hits > 0) {
      interference.hits = breaksShield ? 0 : interference.hits - 1;
      spawnPixels(e.x, e.y, '#73eaff', 8, 70);
      sfx.tone('triangle', 720, 280, 0.12, 0.11);
      if (!interference.hits) {
        reply = 'broken';
        magnusHint.textContent = '';
        interference = null;
        addPopup(e.x, e.y - 12, 'ЩИТ СБИТ', '#73eaff');
      }
      if (!breaksShield) return;
    }
    const mutDmg = (floorMutator && floorMutator.id === 'gambit') ? dmg * 2.5
      : (floorMutator && floorMutator.id === 'armageddon') ? dmg * 2 : dmg;
    const execDmg = (upgrades.execute > 0 && e.hp < e.maxHp * 0.5)
      ? Math.round(mutDmg * (1 + upgrades.execute * 0.4))
      : Math.round(mutDmg);
    // Diminishing returns on overlapping explosions and pellets in a single volley.
    let dealt = execDmg;
    if (secondCampaign() && !e.isBoss) {
      if (!(e.windowEnd > time)) { e.windowEnd = time + .14; e.burst = 0; }
      const limit = e.maxHp * (e.type === 'pawn' ? .86 : .56);
      const before = e.burst;
      e.burst += execDmg;
      dealt = Math.max(1,Math.round(limit*(Math.exp(-before/limit)-Math.exp(-e.burst/limit))));
    }
    e.hp -= dealt;
    e.flash = 0.09;
    const push = secondCampaign() ? 32 : 75;
    e.vx += Math.cos(hitAngle) * push;
    e.vy += Math.sin(hitAngle) * push;
    if (secondCampaign()) {
      const scale = Math.max(1, Math.hypot(e.vx,e.vy)/85);
      e.vx /= scale;
      e.vy /= scale;
    }
    const showImpact = !e.nextImpact || time >= e.nextImpact;
    if (showImpact) { e.nextImpact=time+.075; sfx.hit(); }

    // Instant blood spray on every non-lethal hit!
    const hitBlood = e.type === 'queen' ? '#ff2e93' : '#d61c4e';
    if (e.hp > 0) {
      if (settings.fx && showImpact) {
        stampSplatter(e.x, e.y, hitAngle, hitBlood, settings.lite ? 4 : 10);
        spawnPixels(e.x, e.y, hitBlood, 8, 95);
      }
    }

    if (e.hp <= 0) {
      kills++;
      combo++;
      comboTimer = 2.8;
      chargeRush(1);
      const mult = getComboMultiplier(combo);
      const upgScoreMul = 1 + (e.upgradeLvl || 0) * 0.5;
      const pts = Math.round(e.score * upgScoreMul) * mult;
      score += pts;
      const baseCash = (e.isBoss ? 650 : e.type === 'queen' ? 70 : e.type === 'king' ? 45 : 18) + (e.upgradeLvl || 0) * 15;
      const mutCashMul = !floorMutator ? 1
        : floorMutator.id === 'armageddon' ? 3
        : floorMutator.id === 'bullet' ? 2.5
        : (floorMutator.id === 'blitz' || floorMutator.id === 'gambit') ? 2
        : floorMutator.id === 'rapid' ? 1.4 : 1;
      const earnedCash = Math.round((baseCash + upgrades.bonusCash * 8) * (1 + upgrades.greed * 0.25) * mutCashMul * Math.min(2.5, 1 + (mult - 1) * 0.06));
      cash += earnedCash;
      addCoins(earnedCash);
      if (!coop && (e.upgradeLvl || 0) >= 1) spawnLootDrop(e.x, e.y);
      if (e.isBoss || e.type === 'queen' || (e.upgradeLvl || 0) >= 2) {
        addShockwave(e.x, e.y, e.isBoss ? '#ffe24a' : '#ff2e93', e.isBoss ? 72 : 42);
      }
      if (upgrades.vamp > 0 && player.hp > 0 && player.hp < player.maxHp && Math.random() < upgrades.vamp * 0.08) {
        player.hp = Math.min(player.maxHp, player.hp + 1);
        addPopup(player.x, player.y - 16, '+1 HP', '#4eff8b');
      }
      player.energy = Math.min(player.maxEnergy, player.energy + 10);
      hitstop = 0.042;
      shake = Math.max(shake, 6.5);
      chromaticFlash = 0.14;
      sfx.kill(mult);
      floorKillCount++;
      if (!coop && !screamAlreadyPlayed && floorNum === screamTargetFloor && floorKillCount >= screamTargetEnemyIdx) {
        screamAlreadyPlayed = true;
        sfx.playFullScream();
        saveGame();
      }
      // Raise player's adrenaline / heavy breathing stress on kill!
      breathStress = Math.min(1.0, breathStress + (e.isBoss ? 0.8 : 0.38));

      // Heavy Hotline Miami blood/paint splatter!
      const bloodColor = e.type === 'queen' ? '#ff2e93' : '#d61c4e';
      const bloodCount = e.isBoss ? 72 : e.type === 'queen' ? 56 : e.type === 'king' ? 46 : 38;
      stampSplatter(e.x, e.y, hitAngle, bloodColor, combo > 3 ? 10 : bloodCount);
      spawnGore(e.x, e.y, hitAngle, e.type, !!e.isBoss);
      spawnPixels(e.x, e.y, bloodColor, 26, 145);
      spawnPixels(e.x, e.y, '#870b28', 12, 95);
      spawnPixels(e.x, e.y, '#ffe24a', 5, 85);
      addPopup(e.x, e.y - 8, mult >= 2 ? `+${pts} x${mult}` : `+${pts}`, mult >= 5 ? '#ff2e93' : '#ffe24a');
      // Dramatic death scream popup
      const screams = e.isBoss
        ? ['НЕЕЕТ!', 'КАК?!', 'ААААА!']
        : ['ААА!', 'НЕТ!', 'ЗА ЧТО?!', 'ПОЩАДИ!', 'АААА!', 'МАТ...'];
      if (combo < 3) addPopup(e.x + rand(-6, 6), e.y - 18, screams[randInt(0, screams.length - 1)], '#ffccd5');

      // Screen blood splatter effects + +1 HP heal on strikes (max x20!)
      if (e.brainBomb) {
        addScreenBloodBlast();
        stampSplatter(e.x, e.y, hitAngle, '#ff6b9d', 42);
        spawnPixels(e.x, e.y, '#ff6b9d', 24, 155);
        shake = Math.max(shake, 11);
        addPopup(e.x, e.y - 24, 'МОЗГ ВЗОРВАЛСЯ!', '#ff6b9d');
      } else {
        addScreenBlood(Math.min(1.8, 0.55 + mult * 0.08));
      }
      // Unique signature passives ("изюминки") on kill for each piece!
      if (player.pieceId === 'pawn' && kills % 4 === 0) {
        player.berserkTimer = 3.0;
        addPopup(player.x, player.y - 20, 'БЕРСЕРК!', '#ffe24a');
      } else if (player.pieceId === 'queen') {
        for (let qk = 0; qk < 6; qk++) {
          const qa = hitAngle + (qk / 6) * Math.PI * 2;
          addBullet({ team: 'player', x: e.x, y: e.y, vx: Math.cos(qa) * 200, vy: Math.sin(qa) * 200, r: 2.2, dmg: Math.round(14 * (getComboMultiplier(combo) >= 10 ? 2 : 1)), color: '#ff2e93', life: 0.4 });
        }
      } else if (player.pieceId === 'king' && kills % 10 === 0 && player.hp > 0 && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + 1);
        addPopup(player.x, player.y - 18, '+1 HP КОРОЛЯ', '#ffe24a');
      }
      if (combo >= 2 || e.isBoss || e.type === 'queen' || e.type === 'king') {
        if (combo % (secondCampaign() ? 6 : 2) === 0) {
          if (player.hp > 0 && player.hp < player.maxHp) {
            player.hp = Math.min(player.maxHp, player.hp + 1);
            sfx.tone('triangle', 523, 784, 0.09, 0.07);
            spawnPixels(player.x, player.y, '#4eff8b', 8, 65);
            addPopup(player.x, player.y - 12, '+1 HP', '#4eff8b');
          }
          if (combo > 20 || strikeBanner) return;
          if (mult >= 15) {
            strikeBanner = { text: `HOLY KILLS x${mult}!`, life: 1.15, maxLife: 1.15 };
          } else if (mult >= 10) {
            strikeBanner = { text: `SSADISTIC x${mult}!`, life: 1.05, maxLife: 1.05 };
          } else if (mult >= 5) {
            strikeBanner = { text: `SADISTIC x${mult}!`, life: 1.0, maxLife: 1.0 };
          } else {
            strikeBanner = { text: `BRUTAL x${mult}!`, life: 0.9, maxLife: 0.9 };
          }
        }
      }
    } else if (showImpact && settings.fx) {
      stampSplatter(e.x, e.y, hitAngle, '#8f1335', 4);
    }
  }

  function damagePlayer(amount = 1) {
    if (!player || player.invuln > 0 || state !== 'playing') return;
    if (coop) { coopHit(player, amount); return; }
    if (training) {
      training.received++;
      player.invuln = .5;
      player.flash = .14;
      sfx.hurt();
      refreshTrainingStats();
      return;
    }
    if (player.rush) player.rush.hurt = true;
    const mutIn = (floorMutator && floorMutator.id === 'gambit') ? 2 : 1;
    const dmg = Math.max(1, Math.round(amount * mutIn));
    player.hp = Math.max(0, player.hp - dmg);
    player.invuln = 0.75 + upgrades.shield * 0.28;
    player.flash = 0.18;
    shake = Math.max(shake, 9);
    chromaticFlash = 0.28;
    hurtFlash = 0.42;
    combo = 0;
    sfx.hurt();
    stampSplatter(player.x, player.y, rand(0, 6.28), '#ff2e93', 10);
    addScreenBlood(1.1);
    if (dmg > 1) addPopup(player.x, player.y - 12, `-${dmg} HP`, '#ff3b4e');

    if (player.hp <= 0) {
      if (survival?.localP2 && survival.allies.some(a => a.isP2 && a.hp > 0)) {
        player.dash = null;
        player.jump = null;
        player.vx = 0;
        player.vy = 0;
        player.isMoving = false;
        player.isSprinting = false;
        addPopup(player.x, player.y - 14, 'ИГРОК 1 ПАЛ!', '#ff5783');
        return;
      }
      beginDefeat();
      if (!survival && !training && score > bestScore) {
        bestScore = score;
        try { localStorage.setItem(BEST_KEY, String(bestScore)); } catch {}
        bestScoreMenu.textContent = String(bestScore).padStart(5, '0');
      }
    }
  }

  function damageSurvivalAlly(ally, dmg) {
    if (!ally || ally.hp <= 0 || ally.invuln > 0) return;
    ally.hp = Math.max(0, ally.hp - Math.max(1, dmg || 1));
    ally.invuln = 0.65;
    ally.flash = 0.16;
    spawnPixels(ally.x, ally.y, '#7dfff0', 6, 70);
    if (ally.hp <= 0) {
      addPopup(ally.x, ally.y - 14, `${ally.name} ПАЛ`, '#ff5783');
      if (survival?.localP2 && ally.isP2 && (!player || player.hp <= 0)) {
        beginDefeat();
      }
    }
  }

  // ==================== UPDATE ====================
  function update(dt) {
    time += dt;
    sfx.tickBeat(dt, state === 'playing', floorNum - 1);
    if (coop && !tickCoop(dt)) return;

    if (state === 'menu') {
      if (ambientPieces.length === 0) {
        for (let i = 0; i < 8; i++) {
          ambientPieces.push({
            type: getActivePieces()[i % getActivePieces().length].id,
            team: i < 4 ? 'white' : 'black',
            x: rand(48, MAP_W - 48),
            y: rand(48, MAP_H - 48),
            vx: rand(-28, 28),
            vy: rand(-28, 28),
          });
        }
      }
      if (settings.lite || defeatMotion.matches) return;
      for (const a of ambientPieces) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (a.x < 36 || a.x > MAP_W - 36) a.vx *= -1;
        if (a.y < 36 || a.y > MAP_H - 36) a.vy *= -1;
      }
      return;
    }

    if (state === 'cutscene') {
      if (filmPaused || document.hidden) return;
      const shot = sceneLines[cutsceneIdx];
      cutsceneTimer += dt;
      if (filmTypeIdx < filmFullText.length) {
        filmTypeTimer -= dt;
        while (filmTypeTimer <= 0 && filmTypeIdx < filmFullText.length) {
          const ch = filmFullText[filmTypeIdx++];
          dialogText.textContent = filmFullText.slice(0, filmTypeIdx);
          playTypeBlip(ch, shot.who);
          filmTypeTimer += (ch === '.' || ch === '!' || ch === '?') ? 0.15 : (ch === ',' ? 0.08 : FILM_CHAR_STEP);
        }
        if (filmTypeIdx >= filmFullText.length) filmCaptionEl?.classList.remove('typing');
      }
      const phase = Math.min(1, cutsceneTimer / shot.seconds);
      filmBar.style.transform = 'scaleX(' + phase + ')';
      if (!settings.lite && !defeatMotion.matches) drawFilm(stage, shot.art, phase);
      if (phase >= 1) advanceCutscene();
      return;
    }

    if (state === 'dying') {
      updateDefeat(dt);
      return;
    }

    if (state !== 'playing') return;

    if (training?.finished) return;
    if (hitstop > 0) { hitstop -= dt; return; }
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (chromaticFlash > 0) chromaticFlash = Math.max(0, chromaticFlash - dt);
    if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt);
    if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }

    // Low-HP heartbeat pulse, embers & sub-bass thump
    const isLowHp = player && player.hp > 0 && (player.hp === 1 || player.hp / player.maxHp <= 0.4);
    const isCritical = player && player.hp === 1;
    document.body.classList.toggle('low-hp', !!isLowHp);

    // Player heavy breathing loop (triggered by kills, sprinting, exhaustion, or low HP!)
    if (player && player.hp > 0) {
      if (player.isSprinting) breathStress = Math.min(1.0, breathStress + dt * 0.45);
      if (player.exhausted) breathStress = Math.min(1.0, breathStress + dt * 0.7);
      if (isCritical) breathStress = Math.max(breathStress, 0.9);
      else if (isLowHp) breathStress = Math.max(breathStress, 0.65);
      else breathStress = Math.max(0.18, breathStress - dt * 0.14);

      if (breathStress >= 0.34 || isLowHp || player.exhausted) {
        breathTimer -= dt;
        if (breathTimer <= 0) {
          sfx.breath(breathStress);
          breathTimer = isCritical ? 0.95 : player.exhausted ? 1.05 : clamp(2.1 - breathStress * 1.05, 0.95, 2.1);
        }
      }
    }
    if (isLowHp) {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) {
        heartbeatTimer = isCritical ? 0.68 : 1.05;
        lowHpPulse = 1.0;
        sfx.heartbeat();
        shake = Math.max(shake, isCritical ? 2.4 : 1.2);
      }
      if (Math.random() < (isCritical ? 0.45 : 0.2)) {
        lowHpEmbers.push({
          x: rand(0, viewW),
          y: viewH + 4,
          vy: rand(45, 110),
          sz: Math.random() < 0.4 ? 6 : 4,
          life: rand(0.7, 1.4),
          color: Math.random() < 0.35 ? '#ff2e93' : '#ff243c',
        });
      }
    }
    if (lowHpPulse > 0) lowHpPulse = Math.max(0, lowHpPulse - dt * 2.2);
    for (let i = lowHpEmbers.length - 1; i >= 0; i--) {
      const em = lowHpEmbers[i];
      em.y -= em.vy * dt;
      em.life -= dt;
      if (em.life <= 0) lowHpEmbers.splice(i, 1);
    }

    updateMouseWorld();
    const worldDt = (player && player.slowMo > 0) || coop?.peer.slowMo > 0 ? dt * .38 : dt;
    updatePlayer(dt);
    updateEnemies(worldDt);
    updateBullets(worldDt);
    if (state === 'playing' && !training && !coop) updateCommentator(dt, worldDt);
    if (state !== 'playing') return;
    if (mission && !stageClearTimer) {
      updateMission(dt);
      if (trap && (pendingSpawns.length || enemies.some(e => e.hp > 0))) updateTrap(worldDt);
    }
    if (state === 'playing') {
      if (!isDuelFloor) updateFloorFeatures(dt);
      else {
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const s = shockwaves[i];
          s.life -= dt;
          s.r = s.maxR * (1 - Math.max(0, s.life / s.maxLife));
          if (s.life <= 0) shockwaves.splice(i, 1);
        }
        if (player && (player.dash || player.jump) && Math.random() < 0.75) {
          ghostTrails.push({ x: player.x, y: player.y, pieceId: player.pieceId, life: 0.22, maxLife: 0.22 });
        }
        for (let i = ghostTrails.length - 1; i >= 0; i--) {
          const g = ghostTrails[i];
          g.life -= dt;
          if (g.life <= 0) ghostTrails.splice(i, 1);
        }
      }
    }
    if (state !== 'playing') return;
    updateFX(dt);

    // Smooth camera follow centered on player (or locked onto Undertale duel box!)
    if (isDuelFloor) {
      camX += (MAP_W / 2 - camX) * Math.min(1, dt * 8);
      camY += ((DUEL_BOX.y + 44) - camY) * Math.min(1, dt * 8);
    } else {
      const p2 = (player.hp <= 0 && survival?.localP2)
        ? survival.allies.find(a => a.isP2 && a.hp > 0)
        : null;
      const camTarget = p2 || player;
      const aimOffset = camTarget === player ? 14 : 0;
      const targetCamX = camTarget.x + Math.cos(camTarget.angle || 0) * aimOffset;
      const targetCamY = camTarget.y + Math.sin(camTarget.angle || 0) * aimOffset;
      camX += (targetCamX - camX) * Math.min(1, dt * 7);
      camY += (targetCamY - camY) * Math.min(1, dt * 7);
    }

    if (coop) { updateHUD(); return; }
    if (training) {
      if (training.remaining !== null) {
        training.remaining = Math.max(0, training.remaining - dt);
        if (training.remaining === 0) {
          training.finished = true;
          training.bestDamage = Math.max(training.damage, training.bestDamage);
          releaseControls();
          showBanner('ВРЕМЯ ВЫШЛО', 'УРОН ' + Math.round(training.damage) + ' · СБРОС ДЛЯ ПОВТОРА');
        }
      }
      refreshTrainingStats();
      updateHUD();
      return;
    }

    // Replenish from reinforcement queue (keeps floor 20-100+ silky smooth on phones!)
    const maxActive = settings.lite ? 9 : 14;
    if (pendingSpawns.length > 0 && enemies.length < maxActive) {
      let spawnIdx = -1;
      if (player) {
        let bestIdx = 0;
        let bestDist = -1;
        for (let k = 0; k < pendingSpawns.length; k++) {
          const d = dist(pendingSpawns[k].x, pendingSpawns[k].y, player.x, player.y);
          if (d >= 110) { spawnIdx = k; break; }
          if (d > bestDist) { bestDist = d; bestIdx = k; }
        }
        if (spawnIdx === -1) spawnIdx = bestIdx;
      } else {
        spawnIdx = 0;
      }
      const nxt = pendingSpawns.splice(spawnIdx, 1)[0];
      spawnEnemy(nxt.type, nxt.x, nxt.y);
      spawnPixels(nxt.x, nxt.y, '#ff2e93', 6, 65);
    }

    // Live Speed Chess clocks during Boss Rush
    if (bossRushMode && !chestWaiting && !stageClearTimer) {
      bossClock = Math.max(0, bossClock - dt * 0.65);
      playerClock = Math.max(0, playerClock - dt);
      if (playerClock <= 0 && player && player.hp > 0) {
        damagePlayer(99);
      }
    }

    // Endless Survival mode check
    if (survival) {
      updateSurvivalAllies(dt);
      const aliveSquad = (player && player.hp > 0 ? 1 : 0) + survival.allies.filter(a => a.hp > 0).length;
      if (enemies.length === 0 && pendingSpawns.length === 0 && !chestWaiting) {
        survival.nextWave -= dt;
        if (survival.nextWave <= 0) {
          const nextW = survival.wave + 1;
          if (nextW > 1 && (nextW - 1) % 3 === 0) {
            showRewardChest();
            survival.pendingNextWave = nextW;
            survival.nextWave = 0;
          } else {
            loadSurvivalWave(nextW);
          }
        }
      }
      if (survival && !chestWaiting && survival.pendingNextWave) {
        const nw = survival.pendingNextWave;
        survival.pendingNextWave = 0;
        loadSurvivalWave(nw);
      }
      const bestTxt = survival.bestWave > 0 ? ` · РЕК ${survival.bestWave}` : '';
      floorText.textContent = `В.${survival.wave}${bestTxt}`;
      enemiesLeftText.textContent = String(enemies.length + pendingSpawns.length);
      if (coopHud) coopHud.textContent = `ОТРЯД ${aliveSquad}/${survival.squadSize}`;
      updateHUD();
      return;
    }

    // Floor clear check
    if (enemies.length === 0 && pendingSpawns.length === 0) {
      if (bossRushMode && activeBossDef) {
        if (stageClearTimer === 0) {
          defeatedBosses.add(activeBossDef.id);
          const reward = bossFromFloor ? 650 : 400;
          cash += reward;
          score += 2500;
          sfx.clear();
          if (bossFromFloor) saveGame();
          showBanner(`${activeBossDef.name} ПОВЕРЖЕН!`, `+$${reward} · SPEED CHESS 1v1`);
        }
        stageClearTimer += dt;
        if (stageClearTimer > 1.75) {
          const wasFloor = bossFromFloor;
          if (wasFloor) {
            if (!coop && !training && floorNum % 5 === 0) {
              if (!chestWaiting) showRewardChest();
            } else {
              advanceCampaign();
            }
          } else {
            bossRushMode = false;
            bossFromFloor = false;
            activeBossDef = null;
            isDuelFloor = false;
            goToMenu();
          }
        }
        updateHUD();
        return;
      }
      if (stageClearTimer === 0) {
        sfx.clear();
        const perfect = player.rush && !player.rush.hurt && floorKillCount > 0;
        if (perfect) score += 1000;
        saveGame();
        if (mission && !mission.result) missionHud.hidden = true;
        if (!coop && !training && floorNum % 5 === 0) {
          showRewardChest();
        } else {
          const title = perfect ? 'БЕЗ УРОНА! +1000' : 'ЭТАЖ ЗАЧИЩЕН!';
          const dodges = player.rush?.grazes || 0;
          showBanner(title, `УВОРОТЫ ${dodges} · ДАЛЕЕ ЭТАЖ ${floorNum + 1}`);
        }
      }
      stageClearTimer += dt;
      if (!chestWaiting && stageClearTimer > 1.55) {
        advanceCampaign();
      }
    }

    updateHUD();
  }

  function updatePlayer(dt, remote = null) {
    const p = player;
    if (!p) return;
    if (p.hp <= 0) {
      p.vx = 0; p.vy = 0; p.isMoving = false; p.isSprinting = false;
      p.dash = null; p.jump = null;
      return;
    }
    const spec = PIECE_MAP[p.pieceId];
    p.energy = Math.min(p.maxEnergy, p.energy + 12 * dt);
    if (p.invuln > 0) p.invuln -= dt;
    if (p.flash > 0) p.flash -= dt;
    if (p.rush?.left > 0) p.rush.left = Math.max(0, p.rush.left - dt);
    if (p.fireCd > 0) p.fireCd -= dt * (p.rush?.left > 0 ? 1.45 : 1);
    if (p.berserkTimer > 0) p.berserkTimer = Math.max(0, p.berserkTimer - dt);
    if (p.reloading > 0) {
      p.reloading -= dt;
      if (p.reloading <= 0) {
        p.reloading = 0;
        const wId = p.weaponId || p.pieceId;
        p.maxAmmo = magazineSize(wId);
        p.ammo = p.maxAmmo;
        sfx.reloadDone();
        addPopup(p.x, p.y - 16, 'ГОТОВО!', '#4eff8b');
      }
    }
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 8);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    if (p.slowMo > 0) p.slowMo = Math.max(0, p.slowMo - dt);
    if (p.slowMoCd > 0) p.slowMoCd = Math.max(0, p.slowMoCd - dt);
    for (const k of Object.keys(p.cooldowns)) {
      if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt);
    }

    if (remote) p.angle = remote[2];
    else if (inFirstPerson()) p.angle = cameraAim();
    else if (training) {
      const aimX = touchState.x + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
      const aimY = touchState.y + Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
      if (training.pointerAim && !isTouchDevice) p.angle = Math.atan2(mouse.wy - p.y, mouse.wx - p.x);
      else if (Math.hypot(aimX, aimY) > .15) p.angle = Math.atan2(aimY, aimX);
    } else {
      p.angle = getAutoAimAngle(p);
    }
    updateRoseRing(p, dt);

    if (p.jump) {
      p.jump.t += dt / p.jump.dur;
      const t = clamp(p.jump.t, 0, 1);
      p.x = p.jump.sx + (p.jump.tx - p.jump.sx) * t;
      p.y = p.jump.sy + (p.jump.ty - p.jump.sy) * t;
      if (t >= 1) {
        const { kind, angle, range, remaining } = p.jump;
        p.jump = null;
        if (!isDuelFloor) resolveCircleWalls(p, p.r);
        sfx.slam();
        shake = Math.max(shake, 8);
        spawnPixels(p.x, p.y, '#19f0e8', 16, 110);
        if (kind === 'archbishop') {
          fireDiagonalBeams(p.x, p.y, 128, 38, '#5cc8ff', true);
        } else {
          const unicorn = kind === 'unicorn';
          const radius = kind === 'superknight' ? 52 : unicorn || kind === 'wfa' ? 34 : 42;
          const damage = unicorn ? 25 : kind === 'wfa' ? 28 : 44;
          addShockwave(p.x, p.y, PIECE_MAP[kind].accent, radius);
          for (const e of enemies) {
            if (unicorn && !isDuelFloor && !hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
            if (dist(p.x, p.y, e.x, e.y) < radius) {
              e.stun = Math.max(e.stun, .85);
              damageEnemy(e, damage, Math.atan2(e.y - p.y, e.x - p.x));
            }
          }
        }
        if (remaining > 1) jumpForward(p, angle, range, kind, remaining - 1);
      }
      return;
    }

    if (p.dash) {
      p.dash.t -= dt;
      moveWithWallCheck(p, p.dash.vx * dt, p.dash.vy * dt);
      if (p.dash.dmg > 0) {
        for (const e of enemies) {
          if (p.dash.hits.has(e)) continue;
          if (dist(p.x, p.y, e.x, e.y) < 16) {
            p.dash.hits.add(e);
            damageEnemy(e, p.dash.dmg, Math.atan2(p.dash.vy, p.dash.vx), p.dash.breaksShield);
          }
        }
      }
      if (p.dash.t <= 0) p.dash = null;
    } else {
    let mx = touchState.x;
    let my = touchState.y;
    if (keys.has('KeyW') || (!survival?.localP2 && keys.has('ArrowUp'))) my -= 1;
    if (keys.has('KeyS') || (!survival?.localP2 && keys.has('ArrowDown'))) my += 1;
    if (keys.has('KeyA') || (!survival?.localP2 && keys.has('ArrowLeft'))) mx -= 1;
    if (keys.has('KeyD') || (!survival?.localP2 && keys.has('ArrowRight'))) mx += 1;
    if (remote) [mx, my] = remote;
    else if (inFirstPerson()) [mx, my] = relativeMove(mx, my);
    if (Math.hypot(mx, my) > 0.1) {
      p.isMoving = true;
      const m = Math.max(1, Math.hypot(mx, my));
      const wantSprint = remote ? remote[4] : keys.has('ShiftLeft') || keys.has('ShiftRight') || touchState.sprint;
        if (wantSprint && !p.exhausted && p.stamina > 0) {
          p.isSprinting = true;
          p.stamina = Math.max(0, p.stamina - (38 / (1 + upgrades.stamina * 0.35)) * dt);
          if (p.stamina <= 0) p.exhausted = true;
        } else {
          p.isSprinting = false;
          p.stamina = Math.min(p.maxStamina, p.stamina + 26 * dt);
          if (p.exhausted && p.stamina >= 28) p.exhausted = false;
        }
        const moveSpd = spec.speed * (inMagnusZone() ? 0.55 : 1) * (1 + upgrades.moveSpd * 0.12) * (p.isSprinting ? 1.58 : 1);
        p.vx = (mx / m) * moveSpd;
        p.vy = (my / m) * moveSpd;
        p.walkCycle += dt * (p.isSprinting ? 16 : 11);
        moveWithWallCheck(p, p.vx * dt, p.vy * dt);
        if (Math.random() < (p.isSprinting ? 0.85 : 0.28)) {
          particles.push({
            x: p.x + rand(-4, 4),
            y: p.y + 5,
            vx: rand(-10, 10),
            vy: rand(-8, 8),
            color: p.isSprinting ? '#19f0e8' : '#8f6ea8',
            sz: p.isSprinting ? 3 : 2,
            life: p.isSprinting ? 0.26 : 0.2,
          });
        }
      } else {
        p.isMoving = false;
        p.isSprinting = false;
        p.vx = 0;
        p.vy = 0;
        p.stamina = Math.min(p.maxStamina, p.stamina + 30 * dt);
        if (p.exhausted && p.stamina >= 28) p.exhausted = false;
      }
    }

    if (remote) {
      if ((remote[3] || coop.shotPending) && p.fireCd <= 0) {
        fireWeapon();
        coop.shotPending = false;
      }
      return;
    }
    if (firingInput()) {
      fireHoldTime += dt;
      if ((!fireLatched || coop || inFirstPerson()) && p.fireCd <= 0) {
        fireWeapon();
        fireLatched = true;
      }
    } else {
      fireLatched = false;
      fireHoldTime = Math.max(0, fireHoldTime - dt * 2.5);
    }
  }

  function updateEnemies(dt) {
    // Refresh BFS flow-field only when active player/P2 changes tile (near-zero CPU cost!)
    const flowTarget = (player && player.hp > 0)
      ? player
      : (survival?.localP2 ? survival.allies.find(a => a.isP2 && a.hp > 0) : null) || player;
    if (flowTarget && !isDuelFloor && !training) {
      computeFlowField(Math.floor(flowTarget.x / TILE), Math.floor(flowTarget.y / TILE));
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.trainingTarget) {
        e.flash = Math.max(0, e.flash - dt);
        if (e.hp <= 0) {
          e.respawn = (e.respawn ?? .8) - dt;
          if (e.respawn <= 0) {
            e.hp = e.maxHp;
            e.trainingShield = e.hasTrainingShield ? 2 : 0;
            e.respawn = null;
          }
          continue;
        }
        if (e.stun > 0) {
          e.stun -= dt;
          continue;
        }
        const mode = trainingModes[training.mode];
        if (mode.moving) {
          e.trainingPhase += dt * 1.7;
          e.x = e.trainingOrigin + Math.sin(e.trainingPhase) * 37;
        }
        if (mode.shoots) {
          if (e.telegraph > 0) {
            e.telegraph -= dt;
            if (e.telegraph <= 0) {
              const a = e.telegraphAngle;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, color: '#ff875c' });
              e.fireCd = 2.35;
            }
          } else {
            e.fireCd -= dt;
            if (e.fireCd <= 0 && hasLineOfSight(e.x, e.y, player.x, player.y)) {
              e.telegraph = .55;
              e.telegraphAngle = Math.atan2(player.y - e.y, player.x - e.x);
            }
          }
        }
        continue;
      }
      if (e.hp <= 0) { enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e.stun > 0) { e.stun -= dt; continue; }

      e.vx *= Math.pow(0.02, dt);
      e.vy *= Math.pow(0.02, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      resolveCircleWalls(e, e.r);

      const partner = coop?.role === 'host' ? coop.peer : null;
      const candidates = [];
      if (player && player.hp > 0) candidates.push(player);
      if (partner) candidates.push(partner);
      if (survival?.allies?.length) {
        for (const a of survival.allies) {
          if (a.hp > 0) candidates.push(a);
        }
      }
      let target = candidates[0] || player;
      if (candidates.length > 1) {
        let bestLos = Infinity;
        let bestAny = Infinity;
        let targetLos = null;
        let targetAny = target;
        for (const c of candidates) {
          const cd = dist(e.x, e.y, c.x, c.y);
          if (cd < bestAny) { bestAny = cd; targetAny = c; }
          if (cd < bestLos && hasLineOfSight(e.x, e.y, c.x, c.y)) { bestLos = cd; targetLos = c; }
        }
        target = targetLos || targetAny;
      }
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);

      e.phase += dt;

      // Enemies can upgrade themselves during combat (up to LVL 3)!
      if (!e.isBoss && !isDuelFloor && (e.upgradeLvl || 0) < 3) {
        e.upgradeCd = (e.upgradeCd ?? rand(7, 13)) - dt;
        if (e.upgradeCd <= 0) {
          e.upgradeLvl = (e.upgradeLvl || 0) + 1;
          const diffScale = settings.diff === 'mazahist' ? 0.65 : settings.diff === 'sadist' ? 0.78 : settings.diff === 'ultra' ? 0.88 : 1;
          e.upgradeCd = rand(9, 15) * diffScale;
          const roll = randInt(0, 3);
          let label = '';
          let color = '#ffe24a';
          if (roll === 0) {
            e.dmg = (e.dmg || 1) + 1;
            label = `АПГР. УРОН LV${e.upgradeLvl}`;
            color = '#ff3b4e';
          } else if (roll === 1) {
            const hpAdd = Math.max(10, Math.round(e.maxHp * 0.35));
            e.maxHp += hpAdd;
            e.hp = Math.min(e.maxHp, e.hp + Math.round(hpAdd * 0.8));
            label = `АПГР. БРОНЯ LV${e.upgradeLvl}`;
            color = '#4eff8b';
          } else if (roll === 2) {
            e.speed = Math.round(e.speed * 1.18);
            e.fireMul = Math.min(1.8, (e.fireMul || 1) * 1.16);
            label = `АПГР. ТЕМП LV${e.upgradeLvl}`;
            color = '#19f0e8';
          } else {
            e.multiShot = Math.min(2, (e.multiShot || 0) + 1);
            label = `АПГР. ЗАЛП LV${e.upgradeLvl}`;
            color = '#ffe24a';
          }
          e.upgradeColor = color;
          e.flash = 0.2;
          spawnPixels(e.x, e.y, color, 12, 85);
          addPopup(e.x, e.y - 16, label, color);
          sfx.tone('triangle', 320, 640, 0.14, 0.055);
        }
      }

      // Knight jump arc!
      if (e.jump) {
        e.jump.t += dt / e.jump.dur;
        const t = clamp(e.jump.t, 0, 1);
        e.x = e.jump.sx + (e.jump.tx - e.jump.sx) * t;
        e.y = e.jump.sy + (e.jump.ty - e.jump.sy) * t;
        if (t >= 1) {
          e.jump = null;
          resolveCircleWalls(e, e.r);
          spawnPixels(e.x, e.y, '#ff3b4e', 10, 90);
          if (player && player.hp > 0 && !player.jump && dist(e.x, e.y, player.x, player.y) < 28) damagePlayer(e.dmg || 1);
          if (partner && !partner.jump && dist(e.x, e.y, partner.x, partner.y) < 28) coopHit(partner, e.dmg || 1);
          if (survival?.allies?.length) {
            for (const a of survival.allies) {
              if (a.hp > 0 && dist(e.x, e.y, a.x, a.y) < 28) damageSurvivalAlly(a, e.dmg || 1);
            }
          }
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * 125, vy: Math.sin(a) * 125, r: 2.8, dmg: e.dmg || 1, color: '#ff3b4e' });
          }
        }
        continue;
      }

      // Active flanking/strafing + anti-stuck wall-sliding AI!
      if (isDuelFloor && e.isBoss) {
        const orbitX = (dx / d) * (d > 68 ? 1 : d < 38 ? -0.6 : 0.15) - (dy / d) * Math.sin(e.phase * 2.6) * 0.85;
        const orbitY = (dy / d) * (d > 68 ? 1 : d < 38 ? -0.6 : 0.15) + (dx / d) * Math.sin(e.phase * 2.6) * 0.85;
        moveWithWallCheck(e, orbitX * e.speed * dt, orbitY * e.speed * dt);
      } else {
        const prevX = e.x;
        const prevY = e.y;
        const hasLos = d < 240 && hasLineOfSight(e.x, e.y, target.x, target.y);
        let nx = 0;
        let ny = 0;
        if (!hasLos) {
          // Smart BFS pathfinding ("ход мысль"): smoothly navigate around walls & through doorways!
          const fd = getFlowDir(e.x, e.y);
          if (fd) {
            nx = fd.x;
            ny = fd.y;
          } else {
            nx = dx / d;
            ny = dy / d;
          }
        } else {
          const strafe = Math.sin(e.phase * 2.2) * (e.type === 'bishop' ? 0.85 : e.type === 'rook' ? 0.3 : 0.45);
          nx = (dx / d) * (d > 58 ? 1 : d < 36 ? -0.5 : 0.2) - (dy / d) * strafe;
          ny = (dy / d) * (d > 58 ? 1 : d < 36 ? -0.5 : 0.2) + (dx / d) * strafe;
        }
        if (e.detourTimer > 0) {
          e.detourTimer -= dt;
          nx = Math.cos(e.detourAngle);
          ny = Math.sin(e.detourAngle);
        }
        const auraSlow = (player && player.pieceId === 'king' && d < 95) ? 0.7 : 1;
        moveWithWallCheck(e, nx * e.speed * auraSlow * dt, ny * e.speed * auraSlow * dt);
        // Safety slide if squeezed on a corner by another enemy
        const moved = Math.hypot(e.x - prevX, e.y - prevY);
        if (moved < e.speed * dt * 0.22 && d > 28) {
          e.stuckTime = (e.stuckTime || 0) + dt;
          if (e.stuckTime > 0.2) {
            const perp = Math.atan2(ny, nx) + (e.detourSign || (Math.random() < 0.5 ? 1 : -1)) * (Math.PI / 2);
            e.detourAngle = perp;
            e.detourTimer = 0.38;
            e.detourSign = -(e.detourSign || 1);
            e.stuckTime = 0;
            resolveCircleWalls(e, e.r);
          }
        } else {
          e.stuckTime = 0;
        }
      }

      if (e.telegraph > 0) {
        e.telegraph -= dt;
        if (e.telegraph <= 0) {
          addBullet({
            team: 'enemy',
            x: e.x, y: e.y,
            vx: Math.cos(e.telegraphAngle) * 205,
            vy: Math.sin(e.telegraphAngle) * 205,
            r: 3.5, dmg: e.dmg || 1, color: '#ff3b4e',
          });
        }
      } else {
        e.fireCd -= dt;
        if (e.isBoss && e.fireCd <= 0) {
          // Phase 2 Rage trigger below 50% HP!
          if (!e.enraged && e.hp < e.maxHp * 0.5) {
            e.enraged = true;
            e.speed = Math.round(e.speed * 1.14);
            shake = Math.max(shake, 8);
            addShockwave(e.x, e.y, '#ff3b4e', 56);
            spawnPixels(e.x, e.y, '#ff3b4e', 22, 125);
            addPopup(e.x, e.y - 22, 'ЯРОСТЬ! ФАЗА 2', '#ff3b4e');
            sfx.tone('sawtooth', 160, 480, 0.28, 0.11);
            for (let k = 0; k < 12; k++) {
              const a = (k / 12) * Math.PI * 2;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * 155, vy: Math.sin(a) * 155, r: 3.5, dmg: e.dmg, color: '#ff3b4e' });
            }
          }
          // Grandmaster signature chess tactics (balanced + Phase 2 rage)
          const rage = e.enraged;
          if (e.gmStyle === 'apex') {
            if (Math.random() < (rage ? 0.45 : 0.3)) {
              addShockwave(e.x, e.y, e.gmColor || '#d46bff', 40);
              const tx = isDuelFloor ? rand(DUEL_BOX.x + 28, DUEL_BOX.x + DUEL_BOX.w - 28) : clamp(player.x + rand(-110, 110), 40, MAP_W - 40);
              const ty = isDuelFloor ? rand(DUEL_BOX.y + 28, DUEL_BOX.y + DUEL_BOX.h - 28) : clamp(player.y + rand(-90, 90), 40, MAP_H - 40);
              e.x = tx; e.y = ty;
              if (!isDuelFloor) resolveCircleWalls(e, e.r);
            }
            const ring = rage ? 16 : 12;
            for (let k = 0; k < ring; k++) {
              const a = e.phase * 1.9 + (k / ring) * Math.PI * 2;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * (rage ? 175 : 155), vy: Math.sin(a) * (rage ? 175 : 155), r: 3.3, dmg: e.dmg, color: e.gmColor || '#d46bff' });
            }
            for (let i = -1; i <= 1; i++) {
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(ang + i * 0.16) * 205, vy: Math.sin(ang + i * 0.16) * 205, r: 3.5, dmg: e.dmg, color: '#fff' });
            }
            e.fireCd = rage ? 0.56 : 0.72;
          } else if (e.gmStyle === 'tal') {
            const count = rage ? 16 : 12;
            for (let k = 0; k < count; k++) {
              const a = e.phase * 2.2 + (k / count) * Math.PI * 2;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * (rage ? 165 : 148), vy: Math.sin(a) * (rage ? 165 : 148), r: 3.3, dmg: e.dmg, color: '#ff3b4e' });
            }
            for (let i = -1; i <= 1; i++) {
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(ang + i * 0.16) * (rage ? 200 : 182), vy: Math.sin(ang + i * 0.16) * (rage ? 200 : 182), r: 3.5, dmg: e.dmg, color: '#ffe24a' });
            }
            e.fireCd = rage ? 0.60 : 0.76;
          } else if (e.gmStyle === 'kasparov') {
            for (let i = -2; i <= 2; i++) {
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(ang + i * 0.19) * (rage ? 180 : 162), vy: Math.sin(ang + i * 0.19) * (rage ? 180 : 162), r: 3.3, dmg: e.dmg, color: '#19f0e8', bounces: 1 });
            }
            const diagCount = rage ? 6 : 4;
            for (let k = 0; k < diagCount; k++) {
              const a = Math.PI / 4 + k * (Math.PI * 2 / diagCount) + e.phase;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * (rage ? 160 : 142), vy: Math.sin(a) * (rage ? 160 : 142), r: 3.4, dmg: e.dmg, color: '#ff2e93', bounces: 1 });
            }
            e.fireCd = rage ? 0.62 : 0.78;
          } else {
            if (Math.random() < (rage ? 0.52 : 0.4)) {
              for (let k = 0; k < 6; k++) {
                const a = (k / 6) * Math.PI * 2;
                addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * 135, vy: Math.sin(a) * 135, r: 3.1, dmg: e.dmg, color: '#ff2e93' });
              }
              spawnPixels(e.x, e.y, '#ffe24a', 12, 90);
              const tx = isDuelFloor ? rand(DUEL_BOX.x + 28, DUEL_BOX.x + DUEL_BOX.w - 28) : clamp(player.x + rand(-110, 110), 40, MAP_W - 40);
              const ty = isDuelFloor ? rand(DUEL_BOX.y + 28, DUEL_BOX.y + DUEL_BOX.h - 28) : clamp(player.y + rand(-90, 90), 40, MAP_H - 40);
              e.x = tx; e.y = ty;
              if (!isDuelFloor) resolveCircleWalls(e, e.r);
            }
            const ring = rage ? 18 : 14;
            for (let k = 0; k < ring; k++) {
              const a = ang + (k / ring) * Math.PI * 2;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * (rage ? 170 : 152), vy: Math.sin(a) * (rage ? 170 : 152), r: 3.3, dmg: e.dmg, color: '#ffe24a' });
            }
            for (let i = -1; i <= 1; i++) {
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(ang + i * 0.16) * 195, vy: Math.sin(ang + i * 0.16) * 195, r: 3.4, dmg: e.dmg, color: '#fff' });
            }
            e.fireCd = rage ? 0.56 : 0.72;
          }
        } else if (e.fireCd <= 0 && d < 280) {
          if (e.type === 'rook') {
            e.telegraph = 0.36;
            e.telegraphAngle = ang;
            e.fireCd = rand(1.0, 1.55);
          } else if (e.type === 'bishop') {
            for (const off of [-0.24, 0, 0.24]) {
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(ang + off) * 140, vy: Math.sin(ang + off) * 140, r: 3, dmg: e.dmg || 1, color: '#d46bff', bounces: 1 });
            }
            e.fireCd = rand(1.1, 1.7);
          } else if (e.type === 'knight' && d < 180) {
            const safe = findLandingOverWall(e, target.x + rand(-18, 18), target.y + rand(-18, 18));
            e.jump = { sx: e.x, sy: e.y, tx: safe.x, ty: safe.y, t: 0, dur: 0.62 };
            e.fireCd = rand(1.8, 2.6);
          } else if (e.type === 'queen') {
            for (let k = 0; k < 10; k++) {
              const a = ang + (k / 10) * Math.PI * 2;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, r: 3, dmg: e.dmg || 1, color: '#ff2e93' });
            }
            e.fireCd = 1.15;
          } else if (e.type === 'king') {
            for (const off of [-0.28, 0, 0.28]) {
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(ang + off) * 135, vy: Math.sin(ang + off) * 135, r: 3.2, dmg: e.dmg || 1, color: '#ffe24a' });
            }
            e.fireCd = 1.3;
          } else {
            const extra = e.multiShot || 0;
            for (let s = -extra; s <= extra; s++) {
              const a = ang + s * 0.2;
              addBullet({ team: 'enemy', x: e.x, y: e.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, r: 2.8, dmg: e.dmg || 1, color: extra > 0 ? '#ffe24a' : '#ff3b4e' });
            }
            e.fireCd = rand(0.85, 1.45) / (e.fireMul || 1);
          }
        }
      }

      if (player && player.hp > 0 && !player.jump && dist(e.x, e.y, player.x, player.y) < e.r + player.r - 1) {
        damagePlayer(e.dmg || 1);
      }
      if (partner && dist(e.x, e.y, partner.x, partner.y) < e.r + partner.r - 1) coopHit(partner, e.dmg || 1);
      if (survival?.allies?.length) {
        for (const a of survival.allies) {
          if (a.hp > 0 && dist(e.x, e.y, a.x, a.y) < e.r + a.r - 1) damageSurvivalAlly(a, e.dmg || 1);
        }
      }
    }
  }

  const sparkBursts=[];
  function sparkAt(x,y) {
    if (!settings.fx || settings.lite || !inFirstPerson()) return;
    if (sparkBursts.length>=12) sparkBursts.shift();
    sparkBursts.push({x,y,t:time});
  }
  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life -= dt;
      if (b.life <= 0) { bullets.splice(i, 1); continue; }

      if (b.homing && b.team === 'player' && enemies.length > 0) {
        let best = null;
        let bd = 120;
        for (const e of enemies) {
          const dd = dist(b.x, b.y, e.x, e.y);
          if (dd < bd) { bd = dd; best = e; }
        }
        if (best) {
          const spd = Math.hypot(b.vx, b.vy);
          let cur = Math.atan2(b.vy, b.vx);
          const want = Math.atan2(best.y - b.y, best.x - b.x);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cur += clamp(diff, -b.homing * dt, b.homing * dt);
          b.vx = Math.cos(cur) * spd;
          b.vy = Math.sin(cur) * spd;
        }
      }

      // A frame can be longer than a projectile crossing a whole target.
      const steps=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)*dt/5));
      const stepDt=dt/steps;
      for(let step=0;step<steps;step++){
        const nx = b.x + b.vx * stepDt;
        const ny = b.y + b.vy * stepDt;
        if (isWallTile(Math.floor(nx / TILE), Math.floor(b.y / TILE))) {
          sparkAt(b.x,b.y);
          if (b.bounces > 0) {
            // Ricochet bullets bounce cleanly without damaging or deforming walls!
            b.vx *= -1;
            b.bounces--;
            if (b.team === 'player' && player && player.pieceId === 'bishop') b.dmg = Math.round(b.dmg * 1.45);
            spawnPixels(b.x, b.y, '#ffe24a', 2, 40);
          } else {
            deformWall(nx, b.y, b.vx, b.vy, b.splash > 0 ? 1.8 : b.dmg >= 30 ? 1.4 : 0.9);
            spawnPixels(b.x, b.y, b.color, 4, 55);
            bullets.splice(i, 1);
            break;
          }
        } else b.x = nx;

        if (isWallTile(Math.floor(b.x / TILE), Math.floor(ny / TILE))) {
          sparkAt(b.x,b.y);
          if (b.bounces > 0) {
            // Ricochet bullets bounce cleanly without damaging or deforming walls!
            b.vy *= -1;
            b.bounces--;
            if (b.team === 'player' && player && player.pieceId === 'bishop') b.dmg = Math.round(b.dmg * 1.45);
            spawnPixels(b.x, b.y, '#ffe24a', 2, 40);
          } else {
            deformWall(b.x, ny, b.vx, b.vy, b.splash > 0 ? 1.8 : b.dmg >= 30 ? 1.4 : 0.9);
            spawnPixels(b.x, b.y, b.color, 4, 55);
            bullets.splice(i, 1);
            break;
          }
        } else b.y = ny;

        if (b.team === 'enemy') checkGraze(b);
        if (b.team === 'player') {
          let remove = false;
          const ang = Math.atan2(b.vy, b.vx);
          for (const e of enemies) {
            if (e.hp <= 0 || b.hitSet?.has(e)) continue;
            if (dist(b.x, b.y, e.x, e.y) < e.r + b.r + 1) {
              lastImpact = time;
              sparkAt(b.x,b.y);
              if (b.trainingShot && !b.trainingShot.hit) {
                b.trainingShot.hit = true;
                training.hits++;
              }
              damageEnemy(e, b.dmg, ang);
              if (b.splash > 0) {
                spawnPixels(b.x, b.y, b.color, 10, 90);
                for (const o of enemies) {
                  if (o !== e && dist(b.x, b.y, o.x, o.y) < b.splash) damageEnemy(o, b.dmg * 0.55, ang);
                }
              }
              if (b.pierce > 0) { b.pierce--; b.hitSet.add(e); }
              else { remove = true; break; }
            }
          }
          if (remove) { bullets.splice(i, 1); break; }
        } else if (coop?.role === 'host' && dist(b.x, b.y, coop.peer.x, coop.peer.y) < coop.peer.r + b.r) {
          coopHit(coop.peer, b.dmg || 1);
          bullets.splice(i, 1);
          break;
        } else if (survival?.allies?.some(a => a.hp > 0 && a.invuln <= 0 && dist(b.x, b.y, a.x, a.y) < a.r + b.r)) {
          const hitAlly = survival.allies.find(a => a.hp > 0 && a.invuln <= 0 && dist(b.x, b.y, a.x, a.y) < a.r + b.r);
          if (hitAlly) damageSurvivalAlly(hitAlly, b.dmg || 1);
          bullets.splice(i, 1);
          break;
        } else if (player && player.hp > 0 && !player.jump && dist(b.x, b.y, player.x, player.y) < player.r + b.r) {
          damagePlayer(b.dmg || 1);
          bullets.splice(i, 1);
          break;
        }
      }
    }
  }

  function updateFX(dt) {
    // Spinning ejected brass shell casings & dropped magazines
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vz -= 260 * dt;
      s.z += s.vz * dt;
      s.rot += s.vrot * dt;
      if (s.z <= 0) {
        s.z = 0;
        if (Math.abs(s.vz) > 22) {
          s.vz = -s.vz * 0.42;
          s.vx *= 0.6;
          s.vy *= 0.6;
          s.vrot *= 0.6;
        } else {
          // Stamp resting shell casing / mag permanently on floor decal layer!
          if (!settings.lite && !isWallTile(Math.floor(s.x / TILE), Math.floor(s.y / TILE))) {
            dctx.save();
            dctx.translate(Math.round(s.x), Math.round(s.y));
            dctx.rotate(s.rot);
            dctx.fillStyle = '#09030f';
            dctx.fillRect(-s.w / 2 - 0.5, -s.h / 2 - 0.5, s.w + 1, s.h + 1);
            dctx.fillStyle = s.color;
            dctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
            dctx.restore();
            decalRev++;
          }
          shells.splice(i, 1);
          continue;
        }
      }
      if (s.life <= 0) shells.splice(i, 1);
    }
    // Ballistic spinning pixel flesh/bone chunks that leave blood smears & settle permanently!
    for (let i = goreChunks.length - 1; i >= 0; i--) {
      const g = goreChunks[i];
      g.life -= dt;
      const nx = g.x + g.vx * dt;
      const ny = g.y + g.vy * dt;
      if (isWallTile(Math.floor(nx / TILE), Math.floor(ny / TILE))) {
        stampBloodOnWall(nx, ny, g.color);
        g.vx = -g.vx * 0.45;
        g.vy = -g.vy * 0.45;
      } else {
        g.x = nx;
        g.y = ny;
      }
      g.vz -= 290 * dt;
      g.z += g.vz * dt;
      g.rot += g.vrot * dt;
      if (g.z <= 0) {
        g.z = 0;
        const onFloor = !isWallTile(Math.floor(g.x / TILE), Math.floor(g.y / TILE));
        if (Math.abs(g.vz) > 26 && g.bounces < 2) {
          g.bounces++;
          g.vz = -g.vz * 0.42;
          g.vx *= 0.56;
          g.vy *= 0.56;
          g.vrot *= 0.55;
          // Smear crimson blood drop on each bounce!
          if (onFloor && settings.fx) {
            dctx.fillStyle = g.smear;
            dctx.fillRect(Math.round(g.x - 1), Math.round(g.y - 1), randInt(2, 4), randInt(2, 3));
            decalRev++;
          }
        } else {
          // Stamp permanent resting chunk of flesh/bone onto the floor decal canvas!
          if (onFloor && settings.fx) {
            dctx.save();
            dctx.translate(Math.round(g.x), Math.round(g.y));
            dctx.rotate(g.rot);
            // Tiny blood puddle beneath the settled chunk
            dctx.fillStyle = '#4f0715';
            dctx.fillRect(-g.w / 2 - 1, -g.h / 2 - 1, g.w + 2, g.h + 2);
            dctx.fillStyle = g.color;
            dctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
            dctx.fillStyle = g.hi;
            dctx.fillRect(-g.w / 2, -g.h / 2, Math.max(1, Math.floor(g.w * 0.5)), 1);
            dctx.restore();
            decalRev++;
          }
          goreChunks.splice(i, 1);
          continue;
        }
      }
      if (g.life <= 0) goreChunks.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].life -= dt;
      popups[i].y -= dt * 20;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }
    for (let i = screenBlood.length - 1; i >= 0; i--) {
      screenBlood[i].life -= dt;
      if (screenBlood[i].life <= 0) screenBlood.splice(i, 1);
    }
    if (strikeBanner) {
      strikeBanner.life -= dt;
      if (strikeBanner.life <= 0) strikeBanner = null;
    }
  }

  let _lastHp = -1, _lastMaxHp = -1, _lastScore = -1, _lastCash = -1, _lastEnemies = -1, _lastCombo = -1, _lastFloor = -1, _hudTick = 0;
  function updateHUD(force = false) {
    if (!player) return;
    if (viewButton && !viewButton.hidden) viewButton.hidden = true;
    _hudTick++;
    if (!force && settings.lite && (_hudTick % 3 !== 0)) return;
    if (force || player.hp !== _lastHp || player.maxHp !== _lastMaxHp) {
      _lastHp = player.hp;
      _lastMaxHp = player.maxHp;
      hpPips.innerHTML = '';
      const critical = player.hp === 1;
      for (let i = 0; i < player.maxHp; i++) {
        const pip = document.createElement('div');
        pip.className = 'hp-pip' + (i >= player.hp ? ' empty' : critical ? ' critical' : '');
        hpPips.appendChild(pip);
      }
    }
    energyFill.style.width = `${clamp((player.energy / player.maxEnergy) * 100, 0, 100)}%`;
    if (staminaFill) {
      staminaFill.style.width = `${clamp((player.stamina / player.maxStamina) * 100, 0, 100)}%`;
      staminaFill.classList.toggle('tired', !!player.exhausted);
    }
    if (force || floorNum !== _lastFloor) {
      _lastFloor = floorNum;
      const loc = LOCATION_MAP[selectedLocation] || LOCATIONS[0];
      const maxF = worldFloors[world];
      floorText.textContent = training
        ? 'ТРЕНИРОВКА'
        : survival
          ? `В.${survival.wave}${survival.bestWave > 0 ? ' · РЕК ' + survival.bestWave : ''}`
          : world >= 2
            ? `М${world}·${floorNum}/${maxF}`
            : `${loc.name}·${floorNum}`;
    }
    if (force || score !== _lastScore) {
      _lastScore = score;
      scoreText.textContent = String(score).padStart(5, '0');
    }
    if (force || cash !== _lastCash) {
      _lastCash = cash;
      cashText.textContent = `$${cash}`;
      if (upgradeBtn && !upgradeBtn.hidden) upgradeBtn.classList.toggle('ready', canAffordAnyUpgrade());
    }
    if (ammoBtn) {
      if (player.reloading > 0) {
        if (ammoBtn.textContent !== 'ПЕРЕЗАР...') ammoBtn.textContent = 'ПЕРЕЗАР...';
        ammoBtn.classList.add('reloading');
      } else {
        const ammoLabel = player.rush?.left > 0 ? `∞ ${Math.ceil(player.rush.left)}с` : `${player.ammo}/${player.maxAmmo}`;
        if (ammoBtn.textContent !== ammoLabel) ammoBtn.textContent = ammoLabel;
        ammoBtn.classList.remove('reloading');
      }
    }
    const leftCount = enemies.length + pendingSpawns.length;
    if (force || leftCount !== _lastEnemies) {
      _lastEnemies = leftCount;
      enemiesLeftText.textContent = String(leftCount);
    }
    if (force || combo !== _lastCombo) {
      _lastCombo = combo;
      if (combo >= 2) {
        comboText.classList.remove('hidden');
        comboText.textContent = `x${getComboMultiplier(combo)}`;
      } else {
        comboText.classList.add('hidden');
      }
    }
    if (force && training) trainingWeaponSelect.value = player.weaponId;
    const abId = player.abilityId || player.pieceId;
    const spec = PIECE_MAP[abId];
    if (spec) {
      const ready = clamp(1 - (player.cooldowns[abId] || 0) / spec.cooldown, 0, 1);
      abilityFill.style.height = `${ready * 100}%`;
    }
  }

  // ==================== PIXEL RENDER ====================
  function drawMap() {
    ctx.drawImage(mapCanvas, 0, 0);
  }

  // Buckshot Roulette-inspired menu backdrop: pitch-black void with
  // infinitely spinning chess pieces & gritty shotgun shells framing the title.
  const MENU_PROPS = Array.from({ length: 24 }, (_, i) => {
    const seed = (i + 1) * 1.6180339;
    const isShell = i % 2 === 0;
    const pieceTypes = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
    // Bias placement toward outer edges so the centered title & menu stay crisp
    const side = i % 4;
    const bx = side === 0 ? 0.04 + (seed % 0.24)
      : side === 1 ? 0.72 + ((seed * 3.1) % 0.24)
      : 0.08 + ((seed * 2.3) % 0.84);
    const by = side === 2 ? 0.05 + ((seed * 1.9) % 0.2)
      : side === 3 ? 0.76 + ((seed * 1.7) % 0.2)
      : 0.08 + ((seed * 2.7) % 0.84);
    return {
      isShell,
      live: i % 3 !== 0, // red live shell vs dark blank shell
      type: pieceTypes[i % pieceTypes.length],
      white: i % 4 === 1,
      x: bx, y: by,
      scale: 0.75 + ((seed * 1.3) % 1.35),
      angle: seed * Math.PI * 2,
      spin: (i % 2 ? 1 : -1) * (0.28 + ((seed * 0.7) % 0.62)),
      dx: (i % 3 - 1) * (3 + (i % 4) * 1.5),
      dy: (4 + (i % 5) * 2.1),
      alpha: 0.32 + ((seed * 0.5) % 0.56),
    };
  });

  function drawShotgunShell(x, y, scale, angle, live, alpha) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    // Gritty hull body (blood-crimson live shell or slate blank shell)
    const hull = live ? '#7d1b24' : '#252b34';
    const hullLight = live ? '#a82936' : '#3a4452';
    const hullDark = live ? '#3b0a10' : '#111419';
    ctx.fillStyle = hullDark;
    ctx.fillRect(-5, -13, 10, 26);
    ctx.fillStyle = hull;
    ctx.fillRect(-4, -12, 8, 17);
    ctx.fillStyle = hullLight;
    ctx.fillRect(-3, -12, 2, 16);
    // Brass base & rim
    ctx.fillStyle = '#5e4926';
    ctx.fillRect(-4, 5, 8, 7);
    ctx.fillStyle = '#b59252';
    ctx.fillRect(-3, 5, 5, 7);
    ctx.fillStyle = '#e0c07a';
    ctx.fillRect(-2, 6, 2, 5);
    // Bottom rim lip
    ctx.fillStyle = '#d4af65';
    ctx.fillRect(-5, 11, 10, 2);
    ctx.fillStyle = '#403118';
    ctx.fillRect(-5, 13, 10, 1);
    ctx.restore();
  }

  function drawMenuBackdrop(width) {
    const motionTime = settings.lite || defeatMotion.matches ? 0 : time;
    // Deep pitch-black void (Buckshot Roulette atmosphere)
    ctx.fillStyle = '#040405';
    ctx.fillRect(0, 0, width, LOW_H);

    // Subtle dark crimson/brass vignette around the frame
    const vig = ctx.createRadialGradient(width / 2, LOW_H * 0.46, width * 0.14, width / 2, LOW_H * 0.5, width * 0.72);
    vig.addColorStop(0, 'rgba(18, 14, 14, 0.12)');
    vig.addColorStop(0.6, 'rgba(28, 8, 10, 0.22)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, LOW_H);

    // Infinitely spinning drifting shotgun shells & chess pieces
    for (const p of MENU_PROPS) {
      const x = ((p.x * width + motionTime * p.dx) % (width + 40) + (width + 40)) % (width + 40) - 20;
      const y = ((p.y * LOW_H + motionTime * p.dy) % (LOW_H + 40) + (LOW_H + 40)) % (LOW_H + 40) - 20;
      const rot = p.angle + motionTime * p.spin;
      if (p.isShell) {
        drawShotgunShell(x, y, p.scale, rot, p.live, p.alpha);
      } else {
        const spr = p.white ? WHITE_SPRITES[p.type] : BLACK_SPRITES[p.type];
        if (!spr) continue;
        const sz = Math.round(16 * p.scale);
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(rot);
        ctx.globalAlpha = p.alpha * 0.88;
        ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    }

    // Soft center dark scrim so the white Buckshot-style typography always pops
    const scrim = ctx.createRadialGradient(width / 2, LOW_H * 0.48, 18, width / 2, LOW_H * 0.48, Math.min(width, LOW_H) * 0.56);
    scrim.addColorStop(0, 'rgba(3, 3, 4, 0.88)');
    scrim.addColorStop(0.62, 'rgba(3, 3, 4, 0.45)');
    scrim.addColorStop(1, 'rgba(3, 3, 4, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, LOW_H);

    // Subtle floating ash / gunpowder specks
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 61 + motionTime * (4 + (i % 3) * 2)) % width);
      const sy = ((i * 43 + motionTime * (7 + (i % 4) * 2)) % LOW_H);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(205, 42, 58, 0.35)' : 'rgba(220, 210, 195, 0.22)';
      ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  // The camera shares the collision grid, including destructible cover.
  let firstPerson = false, heading = 0, drag = null, cameraPlayer = null;
  const inFirstPerson = () => false;
  const viewButton = document.getElementById('viewBtn');
  const viewMenu = document.getElementById('viewMenuBtn');
  function cameraLabels() {
    if (viewMenu) viewMenu.hidden = true;
    if (viewButton) viewButton.hidden = true;
  }
  function switchCamera() {
    firstPerson = false;
    cameraPlayer = null;
    cameraLabels();
    try { localStorage.setItem('chess1007.camera', 'top'); } catch {}
  }
  if (viewButton) viewButton.onclick = switchCamera;
  if (viewMenu) viewMenu.onclick = switchCamera;
  cameraLabels();
  for (const surface of [screenCanvas,btnFire]) {
    surface.addEventListener('pointerdown', e => {
      if (!inFirstPerson() || state !== 'playing' || e.pointerType === 'mouse') return;
      if (surface === btnFire && settings.fingers !== 2) return;
      surface.setPointerCapture(e.pointerId);
      drag = {id:e.pointerId, x:e.clientX};
    });
    surface.addEventListener('pointermove', e => {
      if (!inFirstPerson() || state !== 'playing') return;
      if (e.pointerType === 'mouse') turnCamera(e.movementX * .005 * settings.sensitivity / 100);
      else if (drag?.id === e.pointerId) {
        turnCamera((e.clientX - drag.x) * 4.8 / viewW * settings.sensitivity / 100);
        drag.x = e.clientX;
      }
    });
    surface.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) drag = null; });
  }
  let lockedEnemy = null, manualUntil = 0;
  function turnCamera(delta) {
    if (!delta) return;
    heading += delta;
    manualUntil = time + .5;
    lockedEnemy = null;
  }
  function firingInput() {
    return touchState.fire || mouse.down || keys.has('KeyE') || keys.has('KeyJ') || keys.has('KeyF') || keys.has('KeyZ');
  }
  function angleGap(a,b) {
    return Math.atan2(Math.sin(a-b),Math.cos(a-b));
  }
  // Check every crossed tile, including thin slices of cover near corners.
  function clearShot(e) {
    const dx=e.x-player.x, dy=e.y-player.y;
    let x=Math.floor(player.x/TILE), y=Math.floor(player.y/TILE);
    const sx=Math.sign(dx), sy=Math.sign(dy);
    let tx=dx ? ((x+(dx>0))*TILE-player.x)/dx : Infinity;
    let ty=dy ? ((y+(dy>0))*TILE-player.y)/dy : Infinity;
    while (Math.min(tx,ty)<1) {
      if (tx<ty) { x+=sx; tx+=TILE/Math.abs(dx); }
      else { y+=sy; ty+=TILE/Math.abs(dy); }
      if (isWallTile(x,y)) return false;
    }
    return true;
  }
  function updateCameraLock(dt) {
    const previous=lockedEnemy;
    lockedEnemy=null;
    if (!settings.aimAssist || time<manualUntil || coop?.finished) return;
    const firing=firingInput();
    let best=Infinity, turn=0;
    for(const e of enemies) {
      if(e.hp<=0) continue;
      const dx=e.x-player.x, dy=e.y-player.y;
      const delta=angleGap(Math.atan2(dy,dx),heading);
      // Only turn outside the field of view when the player asks to shoot.
      if(!firing && Math.abs(delta)>settings.fov*Math.PI/360) continue;
      const score=(Math.hypot(dx,dy)+Math.abs(delta)*68)*(e===previous ? .55 : 1);
      if(score<best && clearShot(e)) {
        best=score;
        lockedEnemy=e;
        turn=delta;
      }
    }
    const speed=firing?10:4;
    heading+=clamp(turn*(1-Math.exp(-(firing?18:8)*dt)),-speed*dt,speed*dt);
  }
  function cameraAim() {
    if (lockedEnemy?.hp>0 && clearShot(lockedEnemy))
      return Math.atan2(lockedEnemy.y-player.y,lockedEnemy.x-player.x);
    return heading;
  }
  function relativeMove(x,y) {
    x -= Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    const c = Math.cos(heading), s = Math.sin(heading);
    return [-y*c-x*s, -y*s+x*c];
  }

  let arenaCanvas, arenaRenderer, lastImpact = -1;
  function arenaView(w,h,focal) {
    if (arenaRenderer === undefined) {
      try { arenaRenderer = window.createChessArena?.() || null; }
      catch(error) { console.warn('WebGL',error); arenaRenderer=null; }
    }
    if(!arenaRenderer) return null;
    while(sparkBursts.length && time-sparkBursts[0].t>.16) sparkBursts.shift();
    const rings=[];
    if(interference && interference.kind!=='shield') rings.push({...interference,color:0xff2649});
    if(mission && !mission.result && mission.points[0]) rings.push({...mission.points[0],radius:14,color:0xffdc29});
    if(player.roseRing) rings.push({...player.roseRing,radius:32,color:0xff3989});
    for(const cell of trap?.cells || []) rings.push({x:(cell%MAP_COLS+.5)*TILE,y:(Math.floor(cell/MAP_COLS)+.5)*TILE,radius:11,color:0xff6133});
    return arenaRenderer({
      w,h,focal,angle:heading,p:player,map:currentMap,wall:isWallTile,palette,lite:settings.lite,
      location:selectedLocation, floorNum, mapCanvas, decalCanvas, decalRev, wallBlood,
      revision:meshRevision, enemies,peer:coop?.peer,bullets,beams,rings,time,sparkBursts,
      particles, shells, shockwaves, ambientMotes, shake:settings.fx ? shake : 0,
      slowMo:player.slowMo > 0, shieldTarget:interference?.kind === 'shield' ? interference.target : null,
      pickups:lootDrops,chest:secretChest,
      accent:PIECE_MAP[player.weaponId].accent,
      bob:settings.bob && player.isMoving ? Math.sin(player.walkCycle)*.16 : 0
    });
  }
  const depth = new Float32Array(LOW_W);
  function renderFirstPerson() {
    const w = Math.min(LOW_W, Math.round(LOW_H*viewW/viewH)), h = Math.round(w*viewH/viewW);
    const mid = w/2, horizon = Math.floor(h*.48);
    const focal = Math.max(w,h*.72)/(2*Math.tan(settings.fov*Math.PI/360));
    const c = Math.cos(heading), s = Math.sin(heading), px=player.x, py=player.y;
    function rect(x,y,width,height,color) {
      ctx.fillStyle=color;
      ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(width),Math.ceil(height));
    }
    const arena=arenaView(w,h,focal);
    if (arena) {
      if (!arenaCanvas) {
        arenaCanvas=arena;
        arena.id='arenaCanvas';
        screenCanvas.before(arena);
      }
      if (arena.hidden) arena.hidden=false;
      sctx.clearRect(0,0,viewW,viewH);
      ctx.clearRect(0,0,w,h);
      for(const e of enemies) {
        const dx=e.x-px,dy=e.y-py,z=dx*c+dy*s;
        if(e.hp<=0 || z<8 || z>240 || !hasLineOfSight(px,py,e.x,e.y)) continue;
        const x=mid+(dy*c-dx*s)*focal/z,y=Math.max(8,horizon-12*focal/z);
        const width=clamp(12*focal/z,9,30);
        rect(x-width/2,y,width,2,'#241529');
        rect(x-width/2,y,width*e.hp/e.maxHp,2,e.telegraph>0?'#ffe54a':'#ff3668');
      }
    } else {
      if (arenaCanvas) arenaCanvas.hidden=true;
      rect(0,0,w,h,palette.bg);
      rect(0,horizon,w,h,palette.t2);
      for(let i=1;i<15;i++){
        const y = focal/(2*i);
        rect(0,horizon+y,w,1,palette.t1);
        rect(0,horizon-y,w,1,palette.wall);
      }
      const step = settings.lite ? 3 : 2;
      for(let x=0;x<w;x+=step){
        const k=(x-mid)/focal, dx=c-k*s, dy=s+k*c;
        const sx=dx>0?1:-1, sy=dy>0?1:-1;
        let tx=Math.floor(px/TILE), ty=Math.floor(py/TILE);
        const ax=TILE/Math.abs(dx), ay=TILE/Math.abs(dy);
        let nx=dx ? ((tx+(sx>0))*TILE-px)/dx : Infinity;
        let ny=dy ? ((ty+(sy>0))*TILE-py)/dy : Infinity;
        let d,side;
        do {
          side=nx<ny;
          if(side){d=nx;nx+=ax;tx+=sx;}
          else {d=ny;ny+=ay;ty+=sy;}
        } while(!isWallTile(tx,ty));
        d=Math.max(d,1);
        depth.fill(d,x,x+step);
        const u=Math.floor((side?py+d*dy:px+d*dx))%TILE;
        const size=focal*TILE/d, top=horizon-size/2;
        const cover=currentMap[ty]?.[tx]!=='#';
        rect(x,top,step,size,side?palette.t1:palette.t2);
        if(u<2 || u>21) rect(x,top,step,size,palette.wall);
        rect(x,top+size*.18,step,size*.62,palette.wall);
        if(u>2 && u<21) rect(x,top+size*.22,step,size*.54,side?palette.t2:palette.bg);
        const trim=cover?'#69e8e6':palette.wallTop;
        rect(x,top+size*.08,step,size*.034,trim);
        rect(x,top+size*.90,step,size*.018,trim);
        if(cover && u>6 && u<17) rect(x,top+size*.46,step,size*.04,trim);
        ctx.globalAlpha=Math.min(.8,d/460);
        rect(x,top,step,size,'#080518');
        ctx.globalAlpha=1;
      }
      const objects=[];
      function project(o,sprite,size,color){
        const a=o.x-px,b=o.y-py,z=a*c+b*s;
        if(z<=2) return;
        const x=mid+(b*c-a*s)*focal/z, width=Math.min(sprite ? h*.63 : o.team ? 10 : 16,size*focal/z);
        if(x+width/2>0 && x-width/2<w) objects.push({o,sprite,z,x,width,color});
      }
      for(const e of enemies) if(e.hp>0) project(e,e.flash>0 ? FLASH_SPRITES[e.type] : BLACK_SPRITES[e.type] || BLACK_SPRITES.king,18,'#ff416e');
      if(coop) project(coop.peer,WHITE_SPRITES[coop.peer.pieceId],20,'#33ffe5');
      for(const b of bullets) project(b,null,b.team==='enemy'?3.6:1.3,b.team==='enemy'?'#ff304d':'#ffe475');
      for(const item of lootDrops) project(item,null,5,'#54fdb2');
      if(secretChest && !secretChest.opened) project(secretChest,null,8,'#ffad22');
      for(const {o,sprite,z,x,width,color} of objects.sort((a,b)=>b.z-a.z)){
        const left=Math.round(x-width/2), top=Math.round(horizon-width/2+(sprite?width*.07:0));
        let start=-1;
        const end=Math.min(w,Math.ceil(left+width));
        for(let i=Math.max(0,left);i<=end;i++){
          if(i<end && depth[i]>z){ if(start<0) start=i; continue; }
          if(start<0) continue;
          if(sprite){
            if(o===coop?.peer && z<35) ctx.globalAlpha=.32;
            ctx.drawImage(sprite,(start-left)*14/width,0,(i-start)*14/width,14,start,top,i-start,width);
            ctx.globalAlpha=1;
            rect(start,top-4,i-start,2,'#130919');
            rect(start,top-4,Math.max(0,Math.min(i,left+width*o.hp/o.maxHp)-start),2,o.telegraph>0?'#ffe84b':color);
          } else {
            rect(start,top,i-start,width,color);
            if(width>4 && i-start>2) rect(start+1,top+1,i-start-2,width-2,'#fff1aa');
          }
          start=-1;
        }
      }
      // Pixel weapon, sight, muzzle flash and reload animation.
      const bob=settings.bob && player.isMoving?Math.sin(player.walkCycle)*3:0;
      const base=h-Math.min(h*.34,90)+(player.reloading>0?28:0)+Math.abs(bob)+(player.recoil||0)*6;
      ctx.save();ctx.translate(Math.round(mid+bob),Math.round(base));ctx.scale(Math.min(1,w/260),1);
      if(player.muzzleFlash>0){rect(-4,-17,8,21,'#ff9020');rect(-9,-9,18,7,'#fff2a8');}
      const accent=PIECE_MAP[player.weaponId].accent;
      const barrel=player.weaponId==='rook'?17:player.weaponId==='knight'?14:10;
      for(let y=0;y<94;y+=3){
        const r=barrel+Math.floor(y/5);
        rect(-r,y,r*2,3,'#080617');rect(3-r,y,r*2-6,3,'#443659');
        rect(3-r,y,4,3,accent);rect(r-8,y,5,3,'#251831');
      }
      rect(-7,8,14,16,'#130d22');rect(-2,-3,4,10,accent);
      rect(-16,37,32,18,'#10091a');rect(-12,41,24,4,accent);
      ctx.restore();
    }
    if(time-lastImpact<.11) {
      for(const a of [-1,1]) for(const b of [-1,1])
        for(let d=4;d<8;d++) rect(mid+a*d,horizon+b*d,2,2,'#ffcd47');
    }
    const sight = lockedEnemy?.hp>0 && Math.abs(angleGap(cameraAim(),heading))<.10 ? '#42ffba' : '#fff';
    for(const offset of [-8,4]){rect(mid+offset,horizon,5,1,sight);rect(mid,horizon+offset,1,5,sight);}
    const point = mission && !mission.result ? mission.points[0] : null;
    const warn = interference && interference.kind!=='shield' ? interference : null;
    function marker(o,col,label) {
      const dx=o.x-px,dy=o.y-py;
      const z=dx*c+dy*s,side=dy*c-dx*s;
      const x=z>0 ? mid+side*focal/z : side>0?w:0;
      const edge=x<9 || x>w-9;
      ctx.save();ctx.textAlign='center';ctx.font='bold 10px monospace';
      const pos=clamp(x,10,w-10), y=horizon-h*.16;
      rect(pos-9,y-10,18,13,'#100920');
      ctx.fillStyle=col;ctx.fillText(edge?(x<9?'◀':'▶'):label,pos,y);
      ctx.restore();
    }
    if(point) marker(point,'#ffe24a',mission.kind==='hunt'?'♛':'◆');
    if(interference?.target) marker(interference.target,'#70ebff','◇');
    const danger = (warn && dist(px,py,warn.x,warn.y)<warn.radius) ||
      trap?.cells.includes(Math.floor(py/TILE)*MAP_COLS+Math.floor(px/TILE));
    if(danger) {
      ctx.save();ctx.font='bold 10px monospace';ctx.textAlign='center';
      rect(mid-38,horizon+17,76,14,'#a30936');
      ctx.fillStyle='#fff';ctx.fillText('УХОДИ!',mid,horizon+28);ctx.restore();
    }
    if(settings.radar){
      const scale=Math.min(w*.18,58)/MAP_W, ox=5, oy=Math.round(h*(settings.fingers===2 ? .225 : .34));
      ctx.globalAlpha=.52;ctx.drawImage(mapCanvas,ox,oy,MAP_W*scale,MAP_H*scale);ctx.globalAlpha=1;
      const dot=(o,col)=>rect(ox+o.x*scale-1,oy+o.y*scale-1,3,3,col);
      enemies.forEach(e=>dot(e,'#ff416e'));
      if(coop) dot(coop.peer,'#4affcc');
      if(point) rect(ox+point.x*scale-2,oy+point.y*scale-2,5,5,'#ffe24a');
      if(warn) {
        ctx.strokeStyle='#ff475f';ctx.beginPath();ctx.arc(ox+warn.x*scale,oy+warn.y*scale,warn.radius*scale,0,Math.PI*2);ctx.stroke();
      }
      for(const cell of trap?.cells || []) rect(ox+cell%MAP_COLS*TILE*scale,oy+Math.floor(cell/MAP_COLS)*TILE*scale,2,2,'#ff8139');
      dot(player,'white');
      dot({x:px+5*c/scale,y:py+5*s/scale},'#ffed65');
    }
    if(player.flash>0){ctx.strokeStyle='#ff335a';ctx.lineWidth=6;ctx.strokeRect(0,0,w,h);ctx.lineWidth=1;}
    // Projected 3D combat popups (+100 x3, ААА!, +1 HP)
    if(popups.length>0){
      ctx.save();ctx.textAlign='center';ctx.font='bold 8px "Courier New", monospace';
      for(const pop of popups){
        const dx=pop.x-px,dy=pop.y-py,z=dx*c+dy*s;
        if(z<8 || z>220) continue;
        const sx=mid+(dy*c-dx*s)*focal/z;
        const sy=clamp(horizon-14*focal/z-(0.55-pop.life)*18,12,h-18);
        if(sx<10 || sx>w-10) continue;
        ctx.globalAlpha=clamp(pop.life/0.55,0,1);
        ctx.fillStyle='#09030f';ctx.fillText(pop.text,Math.round(sx)+1,Math.round(sy)+1);
        ctx.fillStyle=pop.color;ctx.fillText(pop.text,Math.round(sx),Math.round(sy));
      }
      ctx.restore();
    }
    sctx.drawImage(lowCanvas,0,0,w,h,0,0,viewW,viewH);
    // Screen-space 2D juice overlays in 3D mode (kill flash, slow-mo, hurt flash, blood drips, boss bar, STRIKE banner!)
    if (chromaticFlash > 0) {
      sctx.fillStyle = `rgba(255, 46, 147, ${chromaticFlash * 0.55})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }
    if (state === 'playing' && player && player.slowMo > 0) {
      sctx.fillStyle = `rgba(25, 240, 232, ${0.14 + Math.sin(time * 10) * 0.04})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }
    if (hurtFlash > 0) {
      sctx.fillStyle = `rgba(255, 24, 48, ${hurtFlash * 0.62})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }
    if (screenBlood.length > 0) {
      for (const b of screenBlood) {
        const alpha = clamp(b.life / b.maxLife, 0, 1);
        const prog = 1 - alpha;
        sctx.fillStyle = b.color;
        sctx.globalAlpha = alpha * 0.78;
        const dripY = b.y + prog * b.drip;
        sctx.fillRect(Math.round(b.x), Math.round(dripY), b.sz, b.sz);
        sctx.fillRect(Math.round(b.x + b.sz * 0.25), Math.round(dripY + b.sz), Math.max(4, Math.round(b.sz * 0.35)), Math.round(prog * b.drip * 0.9 + 4));
      }
      sctx.globalAlpha = 1;
    }
    if (state === 'playing') {
      const boss = enemies.find((en) => en.isBoss);
      if (boss) {
        const bw = Math.min(360, viewW - 80);
        const bx = Math.round((viewW - bw) / 2);
        const by = Math.round(viewH * 0.12);
        sctx.save();
        sctx.fillStyle = 'rgba(12, 4, 22, 0.9)';
        sctx.fillRect(bx - 4, by - 18, bw + 8, 32);
        sctx.strokeStyle = boss.gmColor;
        sctx.lineWidth = 3;
        sctx.strokeRect(bx - 4, by - 18, bw + 8, 32);
        sctx.font = '900 12px "Courier New", monospace';
        sctx.textAlign = 'center';
        sctx.fillStyle = boss.gmColor;
        sctx.fillText(`БОСС: ${boss.gmName} · ${boss.hp}/${boss.maxHp}`, viewW / 2, by - 5);
        sctx.fillStyle = '#2b1240';
        sctx.fillRect(bx, by, bw, 10);
        sctx.fillStyle = boss.gmColor;
        sctx.fillRect(bx, by, Math.round(bw * clamp(boss.hp / boss.maxHp, 0, 1)), 10);
        sctx.restore();
      }
    }
    if (strikeBanner) {
      const a = clamp(strikeBanner.life / strikeBanner.maxLife, 0, 1);
      sctx.save();
      sctx.globalAlpha = Math.min(1, a * 1.6);
      sctx.font = `900 ${Math.round(Math.min(viewW, viewH) * 0.068)}px "Courier New", monospace`;
      sctx.textAlign = 'center';
      sctx.translate(viewW / 2, viewH * 0.19);
      sctx.rotate(-0.07);
      sctx.fillStyle = '#07020d';
      sctx.fillText(strikeBanner.text, 5, 5);
      sctx.fillStyle = '#ff2e93';
      sctx.fillText(strikeBanner.text, 2, 2);
      sctx.fillStyle = '#ffe24a';
      sctx.fillText(strikeBanner.text, 0, 0);
      sctx.restore();
    }
  }

  function render() {
    if(arenaCanvas && !arenaCanvas.hidden && !(inFirstPerson() && ['playing','paused','upgrade'].includes(state))) arenaCanvas.hidden=true;
    if (state === 'dying' || state === 'gameover') {
      drawDefeat();
      return;
    }
    if (state === 'cutscene') return;
    if (inFirstPerson() && ['playing','paused','upgrade'].includes(state)) return renderFirstPerson();
    if (state === 'menu' || state === 'archive') {
      const width = Math.min(LOW_W, Math.max(1, Math.round(LOW_H * viewW / Math.max(1, viewH))));
      drawMenuBackdrop(width);
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(lowCanvas, 0, 0, width, LOW_H, 0, 0, viewW, viewH);
      return;
    }

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, LOW_W, LOW_H);

    // Subtle pulsing neon outer border
    ctx.save();
    if (isDuelFloor) {
      if (bossRushMode && activeBossDef) {
        // Speed Chess Championship 1v1 broadcast frame (Boss cam LEFT | Battle Box CENTER | Player cam RIGHT | Clocks BOTTOM)
        const grad = ctx.createLinearGradient(0, 0, LOW_W, LOW_H);
        grad.addColorStop(0, '#0f3f4a');
        grad.addColorStop(0.5, '#196452');
        grad.addColorStop(1, '#13314f');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, LOW_W, LOW_H);

        // Diagonal yellow broadcast accent stripe
        ctx.fillStyle = 'rgba(255, 226, 74, 0.16)';
        ctx.fillRect(0, 0, LOW_W, 24);
        ctx.fillStyle = '#09030f';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SPEED CHESS CHAMPIONSHIP · 1v1', LOW_W / 2, 15);
        ctx.fillStyle = '#ffe24a';
        ctx.fillText('SPEED CHESS CHAMPIONSHIP · 1v1', LOW_W / 2, 14);

        // Left Boss Webcam Panel
        const camW = 74;
        const camH = 86;
        const camY = 58;
        ctx.fillStyle = '#11161d';
        ctx.fillRect(10, camY, camW, camH);
        ctx.strokeStyle = activeBossDef.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(10, camY, camW, camH);
        const gmImg = GM_IMAGES[activeBossDef.id];
        if (gmImg && gmImg.complete && gmImg.naturalWidth > 0) {
          ctx.drawImage(gmImg, 13, camY + 3, 68, 62);
          // Heavy dramatic shadow over the face so it stays hidden!
          const sg = ctx.createLinearGradient(0, camY + 3, 0, camY + 65);
          sg.addColorStop(0, 'rgba(0,0,0,0.92)');
          sg.addColorStop(0.55, 'rgba(0,0,0,0.82)');
          sg.addColorStop(1, 'rgba(0,0,0,0.52)');
          ctx.fillStyle = sg;
          ctx.fillRect(13, camY + 3, 68, 62);
          // Faint menacing silhouette eye glints
          ctx.fillStyle = activeBossDef.color;
          ctx.fillRect(36, camY + 28, 3, 2);
          ctx.fillRect(51, camY + 28, 3, 2);
        } else {
          ctx.drawImage(getBossCamCanvas(), 18, camY + 8, 58, 58);
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(13, camY + 3, 68, 62);
        }
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(activeBossDef.name.split(' ')[0], 10 + camW / 2, camY + 75);
        ctx.fillStyle = activeBossDef.color;
        ctx.fillText(`ELO ${activeBossDef.elo}`, 10 + camW / 2, camY + 83);

        // Right Player Webcam Panel
        const rCamX = LOW_W - camW - 10;
        ctx.fillStyle = '#11161d';
        ctx.fillRect(rCamX, camY, camW, camH);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(rCamX, camY, camW, camH);
        if (player) {
          ctx.drawImage(WHITE_SPRITES[player.pieceId] || WHITE_SPRITES.pawn, rCamX + 18, camY + 12, 40, 40);
        }
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ТЫ · БЕЗ АПГР.', rCamX + camW / 2, camY + 75);
        ctx.fillStyle = '#4eff8b';
        ctx.fillText('ДУЭЛЬ-БЛАСТЕР', rCamX + camW / 2, camY + 83);

        // Bottom Speed Chess Clock Bar
        const fmtClk = (sec) => {
          const s = Math.max(0, sec);
          const m = Math.floor(s / 60);
          const r = (s % 60).toFixed(1).padStart(4, '0');
          return `${m}:${r}`;
        };
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(142, LOW_H - 22, 92, 16);
        ctx.fillStyle = '#191919';
        ctx.fillRect(246, LOW_H - 22, 92, 16);
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#09030f';
        ctx.fillText(fmtClk(bossClock), 188, LOW_H - 10);
        ctx.fillStyle = '#ffe24a';
        ctx.fillText(fmtClk(playerClock), 292, LOW_H - 10);

        ctx.save();
        const sh = settings.fx ? shake : 0;
        const shx = sh > 0.2 ? Math.round(rand(-sh, sh)) : 0;
        const shy = sh > 0.2 ? Math.round(rand(-sh, sh)) : 0;
        const boxW = 280;
        const boxH = 198;
        const boxX = Math.round((LOW_W - boxW) / 2);
        const boxY = 30;
        // Scale DUEL_BOX coordinates cleanly into the center Speed Chess box!
        const sx = boxW / DUEL_BOX.w;
        const sy = boxH / DUEL_BOX.h;
        ctx.translate(boxX + shx, boxY + shy);
        ctx.scale(sx, sy);
        ctx.translate(-DUEL_BOX.x, -DUEL_BOX.y);

        // Green & white Speed Chess battle box!
        ctx.fillStyle = '#13211a';
        ctx.fillRect(DUEL_BOX.x, DUEL_BOX.y, DUEL_BOX.w, DUEL_BOX.h);
        ctx.strokeStyle = '#9cd16f';
        ctx.lineWidth = 4;
        ctx.strokeRect(DUEL_BOX.x, DUEL_BOX.y, DUEL_BOX.w, DUEL_BOX.h);
      } else {
        // Classic Undertale black void + crisp white battle box!
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, LOW_W, LOW_H);
        ctx.save();
        const sh = settings.fx ? shake : 0;
        const shx = sh > 0.2 ? Math.round(rand(-sh, sh)) : 0;
        const shy = sh > 0.2 ? Math.round(rand(-sh, sh)) : 0;
        ctx.translate(Math.round(LOW_W / 2 - camX + shx), Math.round(LOW_H / 2 - camY + shy));

        // Crisp Undertale white bordered box
        ctx.fillStyle = '#000000';
        ctx.fillRect(DUEL_BOX.x, DUEL_BOX.y, DUEL_BOX.w, DUEL_BOX.h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.strokeRect(DUEL_BOX.x, DUEL_BOX.y, DUEL_BOX.w, DUEL_BOX.h);

        // Subtle speech bubble next to Grandmaster
        const boss = enemies.find((en) => en.isBoss);
        if (boss && boss.gm) {
          const bx = Math.round(boss.x + 22);
          const by = Math.round(boss.y - 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx, by, 108, 18);
          ctx.fillStyle = '#000000';
          ctx.font = 'bold 7px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(boss.gm.quote, bx + 5, by + 11);
        }
      }
    } else if (state === 'playing') {
      const sh = settings.fx ? shake : 0;
      const shx = sh > 0.2 ? Math.round(rand(-sh, sh)) : 0;
      const shy = sh > 0.2 ? Math.round(rand(-sh, sh)) : 0;
      ctx.translate(Math.round(LOW_W / 2 - camX + shx), Math.round(LOW_H / 2 - camY + shy));
    } else {
      ctx.translate(Math.round((LOW_W - MAP_W) / 2), Math.round((LOW_H - MAP_H) / 2));
    }

    if (!isDuelFloor) {
      drawMap();
      ctx.drawImage(decalCanvas, 0, 0);
      if (mission && state === 'playing' && !stageClearTimer) drawEvents();
    }

    if (state === 'menu') {
      for (const a of ambientPieces) {
        const spr = a.team === 'white' ? WHITE_SPRITES[a.type] : BLACK_SPRITES[a.type];
        ctx.drawImage(spr, Math.round(a.x - 8), Math.round(a.y - 9), 16, 16);
      }
    } else {
      // Ambient floor motes
      for (const m of ambientMotes) {
        ctx.fillStyle = m.color + '55';
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.sz, m.sz);
      }

      // Shockwave rings
      for (const s of shockwaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.round(s.x), Math.round(s.y), Math.round(s.r), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dash/jump ghost afterimages
      for (const g of ghostTrails) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (g.life / g.maxLife) * 0.45);
        ctx.drawImage(WHITE_SPRITES[g.pieceId] || WHITE_SPRITES.pawn, Math.round(g.x - 8), Math.round(g.y - 10), 16, 16);
        ctx.restore();
      }

      // Beams
      for (const b of beams) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(b.angle) * b.len, b.y + Math.sin(b.angle) * b.len);
        ctx.stroke();
      }

      // Enemy telegraphs
      for (const e of enemies) {
        if (e.telegraph > 0) {
          ctx.strokeStyle = '#ff3b4e';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 200, e.y + Math.sin(e.telegraphAngle) * 200);
          ctx.stroke();
        }
      }

      // Enemies (animated walk hop, wobble & shadow!)
      for (const e of enemies) {
        if (e.jump) {
          // Ground landing warning ring for jumping knight
          ctx.strokeStyle = '#ff3b4e';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(Math.round(e.jump.tx), Math.round(e.jump.ty), 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (interference?.target === e) {
          ctx.save();
          ctx.strokeStyle = '#73eaff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#73eaff';
          for (let i=0; i<interference.hits; i++) ctx.fillRect(e.x-5+i*6, e.y+14, 4, 3);
          ctx.restore();
        }
        if (e.isBoss && e.enraged) {
          ctx.save();
          ctx.strokeStyle = '#ff3b4e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 17 + Math.sin(e.phase * 14) * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (e.upgradeLvl > 0) {
          ctx.save();
          const upColor = e.upgradeColor || '#ffe24a';
          ctx.strokeStyle = upColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(e.x, e.y, (e.r || 7) + 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = upColor;
          for (let u = 0; u < e.upgradeLvl; u++) {
            ctx.fillRect(Math.round(e.x - 5 + u * 4), Math.round(e.y - 16), 3, 3);
          }
          ctx.restore();
        }
        if (e.trainingTarget) {
          ctx.strokeStyle = e.trainingShield > 0 ? '#73eaff' : '#7da69d77';
          ctx.beginPath();
          ctx.arc(e.x, e.y, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#7dfff0';
          ctx.fillRect(e.x - 9, e.y - 15, 18 * e.hp / e.maxHp, 2);
        }
        const hop = e.jump ? 0 : Math.abs(Math.sin(e.phase * 7.5)) * 2.6;
        const wobble = e.jump ? 0 : Math.sin(e.phase * 7.5) * 0.14;
        const lift = (e.jump ? Math.sin(clamp(e.jump.t, 0, 1) * Math.PI) * 16 : 0) + hop;
        const sx = 1 + Math.sin(e.phase * 15) * 0.05;
        const sy = 1 - Math.sin(e.phase * 15) * 0.05;
        const size = e.isBoss ? 26 : (e.type === 'queen' || e.type === 'king' ? 20 : 16);
        const shadowScale = clamp(1 - lift * 0.025, 0.55, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(
          Math.round(e.x - size * 0.36 * shadowScale),
          Math.round(e.y + 4),
          Math.round(size * 0.72 * shadowScale),
          4
        );
        const spr = e.flash > 0 ? FLASH_SPRITES[e.type] : BLACK_SPRITES[e.type];
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y - 2 - lift));
        ctx.rotate(wobble);
        ctx.scale(sx, sy);
        ctx.drawImage(spr, -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      const ring = player?.roseRing;
      if (ring) {
        ctx.save();
        ctx.strokeStyle = '#ff2e9399';
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff91cb';
        for (let i = 0; i < 8; i++) {
          const a = ring.life * 3 + i * Math.PI / 4;
          ctx.save();
          ctx.translate(ring.x + 32 * Math.cos(a), ring.y + 32 * Math.sin(a));
          ctx.rotate(a);
          ctx.fillRect(-1, -5, 3, 10);
          ctx.restore();
        }
        ctx.restore();
      }

      if (survival?.allies?.length) {
        for (const a of survival.allies) {
          if (a.hp <= 0) continue;
          ctx.fillStyle = a.isP2 ? 'rgba(255, 226, 74, 0.28)' : 'rgba(25, 240, 232, 0.24)';
          ctx.beginPath();
          ctx.arc(a.x, a.y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = a.isP2 ? '#ffe24a' : '#19f0e8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          const spr = a.flash > 0 ? FLASH_SPRITES[a.pieceId] : WHITE_SPRITES[a.pieceId];
          ctx.drawImage(spr, Math.round(a.x - 8), Math.round(a.y - 9), 16, 16);
          ctx.fillStyle = '#120820';
          ctx.fillRect(Math.round(a.x - 7), Math.round(a.y - 13), 14, 2);
          ctx.fillStyle = a.isP2 ? '#ffe24a' : '#4eff8b';
          ctx.fillRect(Math.round(a.x - 7), Math.round(a.y - 13), Math.round(14 * a.hp / a.maxHp), 2);
          ctx.font = 'bold 6px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = a.isP2 ? '#ffe24a' : '#7dfff0';
          ctx.fillText(a.name, Math.round(a.x), Math.round(a.y - 16));
          ctx.textAlign = 'start';
        }
      }

      if (coop) {
        const peer = coop.peer;
        ctx.fillStyle = '#142839';
        ctx.beginPath();
        ctx.arc(peer.x, peer.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(WHITE_SPRITES[peer.pieceId], Math.round(peer.x - 8), Math.round(peer.y - 9), 16, 16);
        ctx.fillStyle = '#7dfff0';
        ctx.fillRect(peer.x - 7, peer.y - 13, 14 * peer.hp / peer.maxHp, 2);
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('СОЮЗНИК', peer.x, peer.y - 17);
        ctx.textAlign = 'start';
      }

      if (player?.rush && !coop && !training && !survival) {
        const rush = player.rush;
        ctx.save();
        ctx.translate(Math.round(player.x), Math.round(player.y));
        const active = rush.left > 0;
        ctx.fillStyle = '#100b1e';
        ctx.fillRect(-13, 10, 26, 5);
        ctx.fillStyle = active ? '#ffe24a' : '#73eaff';
        if (active) {
          ctx.fillRect(-12, 11, Math.ceil(24 * rush.left / 3), 3);
          ctx.strokeStyle = '#ffe24a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rush.left / 3);
          ctx.stroke();
        } else {
          for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i < rush.charge ? '#73eaff' : '#493858';
            ctx.fillRect(-12 + i * 5, 11, 4, 3);
          }
        }
        if (enemies.length === 1 && !pendingSpawns.length) {
          const enemy = enemies[0];
          const dx = enemy.x - player.x, dy = enemy.y - player.y;
          if (dx * dx + dy * dy > 90 * 90) {
            ctx.rotate(Math.atan2(dy, dx));
            ctx.fillStyle = '#ffe24a';
            ctx.beginPath();
            ctx.moveTo(32, 0);
            ctx.lineTo(23, -5);
            ctx.lineTo(25, 0);
            ctx.lineTo(23, 5);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Player (hidden once shattered during death animation)
      if (player) {
        const downedP1 = player.hp <= 0;
        const walkHop = !downedP1 && player.isMoving && !player.jump ? Math.abs(Math.sin(player.walkCycle)) * (player.isSprinting ? 4.2 : 2.6) : 0;
        const walkTilt = !downedP1 && player.isMoving && !player.jump ? Math.sin(player.walkCycle) * (player.isSprinting ? 0.22 : 0.13) : Math.sin(time * 3.5) * 0.03;
        const breath = downedP1 || player.isMoving ? 0 : Math.sin(time * 5.2) * 0.05;
        const jump = player.jump;
        const height = jump?.kind === 'unicorn' ? 36 : jump?.kind === 'knight' ? 29 : 14;
        const lift = jump ? 4 * height * jump.t * (1 - jump.t) : walkHop;
        if (jump) {
          ctx.save();
          ctx.strokeStyle = PIECE_MAP[jump.kind]?.accent || '#19f0e8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(jump.tx, jump.ty, 9 + 8 * (1 - jump.t), 6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const recX = -Math.cos(player.angle) * player.recoil * 2.2;
        const recY = -Math.sin(player.angle) * player.recoil * 2.2;
        const blink = player.invuln > 0 && Math.floor(time * 20) % 2 === 0;
        const shadowScale = clamp(1 - lift * 0.025, 0.55, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(Math.round(player.x - 6 * shadowScale), Math.round(player.y + 4), Math.round(12 * shadowScale), 4);
        if (!blink || player.dash || player.jump || downedP1) {
          const spr = player.flash > 0 ? FLASH_SPRITES[player.pieceId] : WHITE_SPRITES[player.pieceId];
          ctx.save();
          if (downedP1) ctx.globalAlpha = 0.35;
          ctx.translate(Math.round(player.x + recX), Math.round(player.y - 2 - lift + recY));
          ctx.rotate(walkTilt);
          ctx.scale(1 - breath, 1 + breath);
          ctx.drawImage(spr, -8, -8, 16, 16);
          drawPieceHat(ctx, -8, -8, 16);
          ctx.restore();

          if (!downedP1) {
            // Detailed handcrafted pixel-art weapon sprite rotating toward target!
            const wId = player.weaponId || player.pieceId;
            const wSpr = WEAPON_SPRITES[wId] || WEAPON_SPRITES.pawn;
            ctx.save();
            ctx.translate(Math.round(player.x), Math.round(player.y - 2 - lift));
            if (wId === 'palach') {
              // Sweeping crimson plasma battle-axe swing!
              const swing = player.recoil * 1.25 * (player.swingDir || 1);
              ctx.rotate(player.angle + swing);
              ctx.drawImage(wSpr, 1, Math.round(-wSpr.height / 2));
            } else {
              ctx.rotate(player.angle);
              const kick = -player.recoil * 3.0;
              const flip = Math.cos(player.angle) < 0 ? -1 : 1;
              ctx.scale(1, flip);
              ctx.translate(Math.round(kick), 0);
              ctx.drawImage(wSpr, 2, Math.round(-wSpr.height / 2));

              // Crisp multi-pixel muzzle flash!
              if (player.muzzleFlash > 0) {
                const fx = wSpr.width + 1;
                ctx.fillStyle = '#fff6ea';
                ctx.fillRect(fx, -3, 5, 6);
                ctx.fillStyle = '#ffe24a';
                ctx.fillRect(fx + 2, -5, 4, 10);
                ctx.fillStyle = '#ff2e93';
                ctx.fillRect(fx + 5, -2, 3, 4);
              }
            }
            ctx.restore();
          }
        }
      }

      // Airborne spinning shell casings & dropped magazines
      for (const s of shells) {
        const sy = Math.round(s.y - s.z);
        ctx.save();
        ctx.translate(Math.round(s.x), sy);
        ctx.rotate(s.rot);
        ctx.fillStyle = '#09030f';
        ctx.fillRect(-s.w / 2 - 1, -s.h / 2 - 1, s.w + 2, s.h + 2);
        ctx.fillStyle = s.color;
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.restore();
      }

      // Airborne spinning pixel flesh/bone chunks with floor shadows!
      for (const g of goreChunks) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(Math.round(g.x - g.w / 2), Math.round(g.y), g.w, Math.max(1, g.h - 1));
        ctx.save();
        ctx.translate(Math.round(g.x), Math.round(g.y - g.z));
        ctx.rotate(g.rot);
        ctx.fillStyle = g.dk;
        ctx.fillRect(-g.w / 2 - 1, -g.h / 2 - 1, g.w + 2, g.h + 2);
        ctx.fillStyle = g.color;
        ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
        ctx.fillStyle = g.hi;
        ctx.fillRect(-g.w / 2, -g.h / 2, Math.max(1, Math.floor(g.w * 0.55)), 1);
        ctx.restore();
      }

      // Reload progress bar above player when reloading
      if (player && player.reloading > 0 && player.reloadDur > 0) {
        const pct = clamp(1 - player.reloading / player.reloadDur, 0, 1);
        const bw = 18;
        const bx = Math.round(player.x - bw / 2);
        const by = Math.round(player.y - 16);
        ctx.fillStyle = '#09030f';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
        ctx.fillStyle = '#331d47';
        ctx.fillRect(bx, by, bw, 2);
        ctx.fillStyle = '#ffe24a';
        ctx.fillRect(bx, by, Math.round(bw * pct), 2);
      }

      // Real oriented pixel bullets (brass/copper/tracer slugs instead of flat squares!)
      for (const b of bullets) {
        const ang = Math.atan2(b.vy, b.vx);
        const isEnemy = b.team === 'enemy';
        const len = Math.max(5, Math.min(9, Math.round(b.r * 2.4)));
        const wid = Math.max(2, Math.min(4, Math.round(b.r * 1.15)));
        ctx.save();
        ctx.translate(Math.round(b.x), Math.round(b.y));
        ctx.rotate(ang);
        // Subtle tracer streak behind bullet
        if (!settings.lite) {
          ctx.fillStyle = isEnemy ? 'rgba(255,59,78,0.45)' : 'rgba(255,215,90,0.45)';
          ctx.fillRect(-len - 4, -Math.floor(wid / 2), 5, Math.max(1, wid - 1));
        }
        // Crisp dark outline
        ctx.fillStyle = '#09030f';
        ctx.fillRect(-Math.round(len / 2) - 1, -Math.round(wid / 2) - 1, len + 2, wid + 2);
        // Main metallic body (copper/brass for player, glowing crimson/orange for enemy)
        ctx.fillStyle = isEnemy ? (b.color || '#ff3b4e') : (b.color === '#ff2e93' || b.color === '#7cb5ff' || b.color === '#ff8a47' ? b.color : '#e0a938');
        ctx.fillRect(-Math.round(len / 2), -Math.round(wid / 2), len, wid);
        // Bright white-hot bullet tip
        ctx.fillStyle = isEnemy ? '#ffd6dc' : '#fff8dc';
        ctx.fillRect(Math.round(len / 2) - 2, -Math.floor(wid / 2), 2, wid);
        ctx.restore();
      }

      // Particles
      for (const p of particles) {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
      }

      // Floating pixel score popups
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      for (const pop of popups) {
        ctx.fillStyle = '#000';
        ctx.fillText(pop.text, Math.round(pop.x + 1), Math.round(pop.y + 1));
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
      }
    }

    ctx.restore();

    // Blit crisp low-res buffer to viewport with subtle Hotline Miami sway tilt!
    sctx.fillStyle = '#0b0412';
    sctx.fillRect(0, 0, viewW, viewH);
    sctx.save();
    sctx.imageSmoothingEnabled = false;
    sctx.translate(viewW / 2, viewH / 2);
    if (state === 'playing' && !settings.lite) {
      const sway = Math.sin(time * 0.85) * 0.011;
      const hbZoom = 1 + lowHpPulse * 0.022;
      sctx.rotate(sway);
      sctx.scale(hbZoom, hbZoom);
    }
    sctx.drawImage(
      lowCanvas,
      -LOW_W * renderScale / 2,
      -LOW_H * renderScale / 2,
      LOW_W * renderScale,
      LOW_H * renderScale
    );
    sctx.restore();

    // Impact chromatic tint flash
    if (chromaticFlash > 0) {
      sctx.fillStyle = `rgba(255, 46, 147, ${chromaticFlash * 0.55})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }

    // Q Slow-Mo cyan bullet-time overlay
    if (state === 'playing' && player && player.slowMo > 0) {
      sctx.fillStyle = `rgba(25, 240, 232, ${0.14 + Math.sin(time * 10) * 0.04})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }

    // Hurt sharp red hit flash
    if (hurtFlash > 0) {
      sctx.fillStyle = `rgba(255, 24, 48, ${hurtFlash * 0.62})`;
      sctx.fillRect(0, 0, viewW, viewH);
    }

    // Low-HP pulsing crimson vignette + rising embers + critical glitch bars
    if (state === 'playing' && player && player.hp > 0 && (player.hp === 1 || player.hp / player.maxHp <= 0.4)) {
      const isCrit = player.hp === 1;
      const baseRed = isCrit ? 0.34 : 0.19;
      const redAlpha = baseRed + lowHpPulse * (isCrit ? 0.28 : 0.16);
      const grad = sctx.createRadialGradient(
        viewW / 2, viewH / 2, Math.min(viewW, viewH) * (isCrit ? 0.22 : 0.3),
        viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.68
      );
      grad.addColorStop(0, 'rgba(200, 0, 32, 0)');
      grad.addColorStop(1, `rgba(220, 12, 42, ${redAlpha})`);
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, viewW, viewH);

      // Rising red pixel embers
      for (const em of lowHpEmbers) {
        sctx.fillStyle = em.color;
        sctx.globalAlpha = clamp(em.life, 0, 0.85);
        sctx.fillRect(Math.round(em.x), Math.round(em.y), em.sz, em.sz);
      }
      sctx.globalAlpha = 1;

      // Occasional horizontal glitch bar at 1 HP
      if (isCrit && Math.random() < 0.18) {
        const gy = Math.round(rand(0, viewH));
        sctx.fillStyle = 'rgba(255, 46, 147, 0.28)';
        sctx.fillRect(0, gy, viewW, randInt(3, 9));
      }
    }

    // Screen blood splatter effects when pulling off strikes!
    if (screenBlood.length > 0) {
      for (const b of screenBlood) {
        const alpha = clamp(b.life / b.maxLife, 0, 1);
        const prog = 1 - alpha;
        sctx.fillStyle = b.color;
        sctx.globalAlpha = alpha * 0.78;
        const dripY = b.y + prog * b.drip;
        sctx.fillRect(Math.round(b.x), Math.round(dripY), b.sz, b.sz);
        sctx.fillRect(Math.round(b.x + b.sz * 0.25), Math.round(dripY + b.sz), Math.max(4, Math.round(b.sz * 0.35)), Math.round(prog * b.drip * 0.9 + 4));
      }
      sctx.globalAlpha = 1;
    }

    // Grandmaster Boss HP bar (every 10th floor!)
    if (state === 'playing') {
      const boss = enemies.find((en) => en.isBoss);
      if (boss) {
        const bw = Math.min(360, viewW - 80);
        const bx = Math.round((viewW - bw) / 2);
        const by = Math.round(viewH * 0.12);
        sctx.save();
        sctx.fillStyle = 'rgba(12, 4, 22, 0.9)';
        sctx.fillRect(bx - 4, by - 18, bw + 8, 32);
        sctx.strokeStyle = boss.gmColor;
        sctx.lineWidth = 3;
        sctx.strokeRect(bx - 4, by - 18, bw + 8, 32);
        sctx.font = '900 12px "Courier New", monospace';
        sctx.textAlign = 'center';
        sctx.fillStyle = boss.gmColor;
        sctx.fillText(`БОСС: ${boss.gmName} · ${boss.hp}/${boss.maxHp}`, viewW / 2, by - 5);
        sctx.fillStyle = '#2b1240';
        sctx.fillRect(bx, by, bw, 10);
        sctx.fillStyle = boss.gmColor;
        sctx.fillRect(bx, by, Math.round(bw * clamp(boss.hp / boss.maxHp, 0, 1)), 10);
        sctx.restore();
      }
    }

    // Punchy STRIKE banner
    if (strikeBanner) {
      const a = clamp(strikeBanner.life / strikeBanner.maxLife, 0, 1);
      sctx.save();
      sctx.globalAlpha = Math.min(1, a * 1.6);
      sctx.font = `900 ${Math.round(Math.min(viewW, viewH) * 0.068)}px "Courier New", monospace`;
      sctx.textAlign = 'center';
      sctx.translate(viewW / 2, viewH * 0.19);
      sctx.rotate(-0.07);
      sctx.fillStyle = '#07020d';
      sctx.fillText(strikeBanner.text, 5, 5);
      sctx.fillStyle = '#ff2e93';
      sctx.fillText(strikeBanner.text, 2, 2);
      sctx.fillStyle = '#ffe24a';
      sctx.fillText(strikeBanner.text, 0, 0);
      sctx.restore();
    }
  }

  let last = performance.now();
  function loop(now) {
    if (sfx.lastMusicScene !== sfx.musicScene()) sfx.syncMusic();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const activeView=!!inFirstPerson() && state==='playing';
    document.body.classList.toggle('fps-view',activeView);
    if (activeView) {
      if (cameraPlayer !== player) {
        cameraPlayer = player;
        lockedEnemy=null;
        manualUntil=0;
        heading = getAutoAimAngle(player);
        // Start facing a passage when a target is behind a wall.
        if(!hasLineOfSight(player.x,player.y,player.x+40*Math.cos(heading),player.y+40*Math.sin(heading))){
          let longest=0;
          for(let i=0;i<16;i++){
            const a=i*Math.PI/8;
            let d=0;
            while(d<144 && !isWallTile(Math.floor((player.x+d*Math.cos(a))/TILE),Math.floor((player.y+d*Math.sin(a))/TILE))) d+=6;
            if(d>longest){longest=d;heading=a;}
          }
        }
      }
      turnCamera((Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))) * dt * 2.65 * settings.sensitivity / 100);
      updateCameraLock(dt);
    }
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ==================== INPUT ====================
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (coop?.finished) { if (e.code === 'Escape') goToMenu(); return; }
    if (e.code === 'KeyV' && !e.repeat && state === 'playing') switchCamera();
    if (e.code === 'Escape' && !lanOverlay.classList.contains('hidden')) { closeLanLobby(); return; }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement ||
        e.target === trainingModeSelect || e.target === trainingWeaponSelect) return;
    if (coop?.role === 'guest' && state === 'playing' && !e.repeat &&
        ['KeyE', 'KeyJ', 'KeyF', 'KeyZ'].includes(e.code)) coop.fireSeq++;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code)) e.preventDefault();
    keys.add(e.code);

    if (e.code === 'KeyM') {
      const m = sfx.toggleMute();
      if (state === 'cutscene') { sfx.bgm?.pause(); setFilmPause(filmPaused); }
      muteBtn.textContent = m ? '🔇' : '🔊';
      return;
    }
    if (e.code === 'KeyC' && state === 'playing') {
      startReload();
    }
    if (e.code === 'KeyR' && (state === 'playing' || state === 'dying' || state === 'gameover' || state === 'paused')) {
      if (chestWaiting && state === 'playing') return;
      quickRestart();
      return;
    }
    if (state === 'chessduel' && cdOver && !cdPuzzleMode && !pendingTape && e.code === 'KeyR') {
      cdRestartBtn.click();
      return;
    }
    if (state === 'archive' && e.code === 'Escape') { closeArchive(); return; }
    if (e.code === 'Escape') {
      if (state === 'chessduel' || cdPuzzleMode) { cdCloseBtn.click(); return; }
      if (!eloOverlay.classList.contains('hidden')) { closeEloSelector(); return; }
    }
    if (state === 'cutscene') {
      if (['Space', 'Enter', 'Escape'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Space') { setFilmPause(!filmPaused); return; }
      if (e.code === 'Enter') { advanceCutscene(); return; }
      if (e.code === 'Escape') { finishCutscene(); return; }
      return;
    }
    if ((e.code === 'KeyU' || e.code === 'Tab') && state === 'playing') {
      e.preventDefault();
      return;
    }
    if (e.code === 'Escape' && state === 'menu' && !armoryOverlay.classList.contains('hidden')) {
      closeArmory();
      return;
    }
    if (['KeyP', 'Escape', 'KeyU'].includes(e.code)) {
      if (state === 'upgrade') {
        if (chestRewardOverlay && !chestRewardOverlay.classList.contains('hidden')) {
          if (e.code === 'Escape') closeUpgradeShop();
        } else {
          closeUpgradeShop();
        }
      }
      else if (state === 'playing' || state === 'paused') togglePause();
      return;
    }
    if (state !== 'playing') return;

    if (e.code === 'Space') triggerAbility();
    else if (e.code === 'KeyQ') triggerSlowMo();
    else if (e.code === 'Digit1') selectPiece('pawn');
    else if (e.code === 'Digit2') selectPiece('knight');
    else if (e.code === 'Digit3') selectPiece('bishop');
    else if (e.code === 'Digit4') selectPiece('rook');
    else if (e.code === 'Digit5') selectPiece('queen');
    else if (e.code === 'Digit6') selectPiece('king');
    else if ((training || (world >= 2 && world2Unlocked)) && e.code === 'Digit7') selectPiece('archbishop');
    else if ((training || (world >= 2 && world2Unlocked)) && e.code === 'Digit8') selectPiece('chancellor');
    else if ((training || (world >= 2 && world2Unlocked)) && e.code === 'Digit9') selectPiece('superknight');
    else if ((training || (world >= 2 && world2Unlocked)) && e.code === 'Digit0') selectPiece('rose');
    else if ((training || (world >= 2 && world2Unlocked)) && e.code === 'Minus') selectPiece('unicorn');
    else if ((training || (world >= 2 && world2Unlocked)) && e.code === 'Equal') selectPiece('wfa');
  });

  window.addEventListener('keyup', (e) => keys.delete(e.code));

  screenCanvas.addEventListener('mousemove', (e) => {
    if (training && !isTouchDevice) training.pointerAim = true;
    mouse.sx = e.clientX;
    mouse.sy = e.clientY;
  });
  screenCanvas.addEventListener('mousedown', (e) => {
    sfx.unlock();
    if (e.button === 0 && state === 'playing') {
      mouse.down = true;
      if (coop?.role === 'guest') coop.fireSeq++;
    }
    else if (e.button === 2 && state === 'playing') triggerAbility();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  screenCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => {
    if (state === 'playing') cyclePiece(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });

  document.getElementById('startBtn').addEventListener('click', startGame);
  document.getElementById('trainingBtn').addEventListener('click', () => startTraining());
  trainingWeaponSelect.addEventListener('change', () => {
    if (!training || state !== 'playing' || !PIECES.some(p => p.id === trainingWeaponSelect.value)) return;
    equipTrainingWeapon(trainingWeaponSelect.value);
    trainingWeaponSelect.blur();
  });
  trainingModeSelect.addEventListener('change', () => {
    if (!training || state !== 'playing' || !Object.prototype.hasOwnProperty.call(trainingModes, trainingModeSelect.value)) return;
    training.mode = trainingModeSelect.value;
    trainingModeSelect.blur();
    resetTraining();
  });
  trainingBuildBtn.addEventListener('click', () => {
    if (!training?.campaignLevels || state !== 'playing') return;
    useTrainingBuild(!training.campaignBuild);
    resetTraining();
  });
  document.getElementById('trainingResetBtn').addEventListener('click', resetTraining);
  if (storyBtn) storyBtn.addEventListener('click', () => { sfx.unlock(); openArchive(); });
  document.getElementById('closeArchive').addEventListener('click', closeArchive);
  if (nextDialogBtn) nextDialogBtn.addEventListener('click', advanceCutscene);
  if (skipCutsceneBtn) skipCutsceneBtn.addEventListener('click', finishCutscene);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  document.getElementById('restartPauseBtn').addEventListener('click', quickRestart);
  document.getElementById('menuPauseBtn').addEventListener('click', goToMenu);
  screenCanvas.addEventListener('pointerdown', () => {
    if (state === 'dying' && !defeatScene.short && (deathDuration - deathTimer) >= 0.6) {
      defeatScene.short = true;
      updateDefeat(deathTimer);
    }
  });
  document.getElementById('retryBtn').addEventListener('click', quickRestart);
  document.getElementById('menuOverBtn').addEventListener('click', goToMenu);
  document.getElementById('pauseBtn').addEventListener('click', togglePause);
  upgradeBtn.addEventListener('click', () => openUpgradeShop());
  if (chestOpenBtn) chestOpenBtn.addEventListener('click', openChestChoices);
  closeUpgradeBtn.addEventListener('click', closeUpgradeShop);
  if (closeUpgradeX) closeUpgradeX.addEventListener('click', closeUpgradeShop);
  if (cdRestartBtn) cdRestartBtn.addEventListener('click', () => {
    if (pendingTape) return;
    if (cdPuzzleMode && activePuzzle) startPuzzle(activePuzzle);
    else if (cdGm) startRealChessDuel(cdGm);
  });

  const restoreBtn = document.getElementById('restoreSaveBtn');
  let restoreArmed = false;
  restoreBtn.onclick = () => {
    if (state !== 'menu' || !loadSaveData(LEGACY_KEY)) return;
    if (!restoreArmed) {
      restoreArmed = true;
      restoreBtn.textContent = 'ЗАМЕНИТЬ ТЕКУЩУЮ ИГРУ?';
      return;
    }
    closeSettings();
    continueGame(LEGACY_KEY);
    saveGame();
  };
  const layoutSelect = document.getElementById('fingerLayout');
  function applyLayout() {
    if (![2,3,4].includes(settings.fingers)) settings.fingers = 2;
    layoutSelect.value=String(settings.fingers);
    document.body.dataset.fingers=layoutSelect.value;
    document.getElementById('layoutHelp').textContent = ({
      2:'Левый большой палец — движение. Правый — огонь и поворот.',
      3:'Левый указательный — огонь. Большие пальцы — движение и обзор.',
      4:'Указательные пальцы — огонь слева и навык справа. Большие — движение и обзор.'
    })[settings.fingers];
  }
  layoutSelect.onchange=()=>{
    settings.fingers=Number(layoutSelect.value);
    releaseControls();
    applyLayout();
    saveSettings();
  };
  applyLayout();
  const openSettings = () => {
    const backup = loadSaveData(LEGACY_KEY);
    restoreArmed = false;
    restoreBtn.parentElement.classList.toggle('hidden', state !== 'menu' || !backup);
    if (backup) restoreBtn.textContent = 'ВЕРНУТЬ ЭТ. ' + backup.floorNum;
    sfx.unlock();
    applySettings();
    if (settingsOverlay) settingsOverlay.classList.remove('hidden');
  };
  const closeSettings = () => {
    if (settingsOverlay) settingsOverlay.classList.add('hidden');
  };
  if (settingsMenuBtn) settingsMenuBtn.addEventListener('click', openSettings);
  if (settingsPauseBtn) settingsPauseBtn.addEventListener('click', openSettings);
  if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', closeSettings);
  if (closeSettingsX) closeSettingsX.addEventListener('click', closeSettings);
  if (setMusicBtn) setMusicBtn.addEventListener('click', () => { settings.music = !settings.music; saveSettings(); applySettings(); });
  if (setSfxBtn) setSfxBtn.addEventListener('click', () => { settings.sfx = !settings.sfx; saveSettings(); applySettings(); });
  if (setFxBtn) setFxBtn.addEventListener('click', () => { settings.fx = !settings.fx; saveSettings(); applySettings(); });
  if (setCrtBtn) setCrtBtn.addEventListener('click', () => { settings.crt = !settings.crt; saveSettings(); applySettings(); });
  if (setLiteBtn) setLiteBtn.addEventListener('click', () => { settings.lite = !settings.lite; saveSettings(); applySettings(); });
  if (setDiffBtn) setDiffBtn.addEventListener('click', () => {
    const idx = DIFF_ORDER.indexOf(settings.diff);
    settings.diff = DIFF_ORDER[(idx + 1) % DIFF_ORDER.length];
    saveSettings();
    applySettings();
  });
  if (resetBestBtn) resetBestBtn.addEventListener('click', () => {
    bestScore = 0;
    localStorage.removeItem(BEST_KEY);
    bestScoreMenu.textContent = '00000';
    resetBestBtn.textContent = 'ГОТОВО';
    setTimeout(() => { resetBestBtn.textContent = 'СБРОСИТЬ'; }, 1100);
  });
  applySettings();

  function saveArmoryKit() {
    saveCustom();
    const data=loadSaveData();
    if (!data || data.storyComplete || (data.world || 1)!==world) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({...data, selectedMask,selectedWeapon,selectedAbility}));
    } catch {}
  }
  const cycleSel = (arr, cur, dir) => arr[(arr.findIndex((x) => x.id === cur) + dir + arr.length) % arr.length].id;
  document.getElementById('prevPieceBtn').addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    selectedMask = cycleSel(getActivePieces(), selectedMask, -1);
    saveArmoryKit();
    renderMenuPreview();
  });
  document.getElementById('nextPieceBtn').addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    selectedMask = cycleSel(getActivePieces(), selectedMask, 1);
    saveArmoryKit();
    renderMenuPreview();
  });
  document.getElementById('prevWeaponBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    selectedWeapon = cycleSel(availableGear(WEAPONS), selectedWeapon, -1);
    saveArmoryKit();
    renderMenuPreview();
  });
  document.getElementById('nextWeaponBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    selectedWeapon = cycleSel(availableGear(WEAPONS), selectedWeapon, 1);
    saveArmoryKit();
    renderMenuPreview();
  });
  document.getElementById('prevAbilityBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    selectedAbility = cycleSel(availableGear(ABILITIES), selectedAbility, -1);
    saveArmoryKit();
    renderMenuPreview();
  });
  document.getElementById('nextAbilityBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    selectedAbility = cycleSel(availableGear(ABILITIES), selectedAbility, 1);
    saveArmoryKit();
    renderMenuPreview();
  });
  document.getElementById('prevColorBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    customColorIdx = (customColorIdx - 1 + PIECE_COLORS.length) % PIECE_COLORS.length;
    if (unlockedColors.has(PIECE_COLORS[customColorIdx].id)) { equippedColorIdx = customColorIdx; saveCustom(); }
    rebuildWhiteSprites();
    renderMenuPreview();
  });
  document.getElementById('nextColorBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    customColorIdx = (customColorIdx + 1) % PIECE_COLORS.length;
    if (unlockedColors.has(PIECE_COLORS[customColorIdx].id)) { equippedColorIdx = customColorIdx; saveCustom(); }
    rebuildWhiteSprites();
    renderMenuPreview();
  });
  document.getElementById('buyColorBtn')?.addEventListener('click', () => {
    sfx.unlock();
    const cur = PIECE_COLORS[customColorIdx];
    if (!cur || unlockedColors.has(cur.id)) return;
    if (bankCoins < cur.cost) { sfx.tone('sawtooth', 160, 90, 0.14, 0.08); return; }
    bankCoins -= cur.cost;
    unlockedColors.add(cur.id);
    equippedColorIdx = customColorIdx;
    saveCustom();
    rebuildWhiteSprites();
    sfx.tone('triangle', 520, 1040, 0.18, 0.1);
    renderMenuPreview();
  });
  document.getElementById('prevHatBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    customHatIdx = (customHatIdx - 1 + PIECE_HATS.length) % PIECE_HATS.length;
    if (unlockedHats.has(PIECE_HATS[customHatIdx].id)) { equippedHatIdx = customHatIdx; saveCustom(); }
    renderMenuPreview();
  });
  document.getElementById('nextHatBtn')?.addEventListener('click', () => {
    sfx.unlock(); sfx.switch();
    customHatIdx = (customHatIdx + 1) % PIECE_HATS.length;
    if (unlockedHats.has(PIECE_HATS[customHatIdx].id)) { equippedHatIdx = customHatIdx; saveCustom(); }
    renderMenuPreview();
  });
  document.getElementById('buyHatBtn')?.addEventListener('click', () => {
    sfx.unlock();
    const cur = PIECE_HATS[customHatIdx];
    if (!cur || unlockedHats.has(cur.id)) return;
    if (bankCoins < cur.cost) { sfx.tone('sawtooth', 160, 90, 0.14, 0.08); return; }
    bankCoins -= cur.cost;
    unlockedHats.add(cur.id);
    equippedHatIdx = customHatIdx;
    saveCustom();
    sfx.tone('triangle', 520, 1040, 0.18, 0.1);
    renderMenuPreview();
  });
  const armoryOverlay = document.getElementById('armoryOverlay');
  const openArmory = () => {
    sfx.unlock();
    sfx.switch();
    renderMenuPreview();
    if (armoryOverlay) armoryOverlay.classList.remove('hidden');
  };
  const closeArmory = () => {
    sfx.switch();
    customColorIdx = equippedColorIdx;
    customHatIdx = equippedHatIdx;
    rebuildWhiteSprites();
    renderMenuPreview();
    if (armoryOverlay) armoryOverlay.classList.add('hidden');
  };
  document.getElementById('openArmoryBtn')?.addEventListener('click', openArmory);
  document.getElementById('closeArmoryBtn')?.addEventListener('click', closeArmory);
  document.getElementById('closeArmoryX')?.addEventListener('click', closeArmory);
  document.getElementById('menuUpgradeBtn')?.addEventListener('click', () => {
    sfx.unlock();
    openUpgradeShop('armory');
  });
  document.getElementById('weaponShopBtn').addEventListener('click', () => {
    sfx.unlock();
    openUpgradeShop('weapons');
  });
  let mapLabelAnimation;
  function changeStartLocation(direction) {
    sfx.unlock();
    sfx.switch();
    startLocation = cycleSel(LOCATIONS, startLocation, direction);
    saveCustom();
    renderMenuPreview();
    mapLabelAnimation?.cancel();
    if (!settings.lite && !defeatMotion.matches && selMapVal?.animate) {
      mapLabelAnimation = selMapVal.animate(
        [{ opacity: .45, transform: `translateX(${direction * 5}px)` }, { opacity: 1, transform: 'translateX(0)' }],
        { duration: 180, easing: 'ease-out' }
      );
    }
  }
  document.getElementById('prevMapBtn').addEventListener('click', () => changeStartLocation(-1));
  document.getElementById('nextMapBtn').addEventListener('click', () => changeStartLocation(1));
  muteBtn.addEventListener('click', () => {
    const m = sfx.toggleMute();
    muteBtn.textContent = m ? '🔇' : '🔊';
  });

  function releaseControls() {
    drag=null;
    mouse.down = false;
    fireLatched = false;
    keys.clear();
    Object.assign(touchState, { x: 0, y: 0, fire: false, sprint: false, joyId: null });
    if (joyKnob) joyKnob.style.transform = '';
    for (const btn of [btnFire, btnSprint]) btn?.classList.remove('pressed');
  }

  function backgroundGame() {
    if (state === 'cutscene') setFilmPause(true);
    releaseControls();
    if (state === 'playing') togglePause();
    sfx.bgm?.pause();
    sfx.fullScreamAudio?.pause();
    if (sfx.ctx?.state === 'running') sfx.ctx.suspend().catch(() => {});
  }
  function foregroundGame() {
    if (document.hidden) return;
    resize();
    last = performance.now();
    if (state !== 'cutscene') sfx.syncMusic();
    if (sfx.ctx?.state === 'suspended') sfx.ctx.resume().catch(() => {});
  }
  window.visualViewport?.addEventListener('resize', resize);
  window.addEventListener('pagehide', backgroundGame);
  window.addEventListener('pageshow', foregroundGame);
  window.addEventListener('gamebackground', backgroundGame);
  window.addEventListener('gameforeground', foregroundGame);
  document.addEventListener('visibilitychange', () => document.hidden ? backgroundGame() : foregroundGame());
  window.addEventListener('androidback', event => {
    if (!lanOverlay.classList.contains('hidden')) { event.preventDefault(); closeLanLobby(); return; }
    if (state === 'menu' && armoryOverlay.classList.contains('hidden') && settingsOverlay.classList.contains('hidden') && puzzlesOverlay.classList.contains('hidden')) return;
    event.preventDefault();
    if (!settingsOverlay.classList.contains('hidden')) closeSettings();
    else if (state === 'menu' && !armoryOverlay.classList.contains('hidden')) closeArmory();
    else if (state === 'archive') closeArchive();
    else if (state === 'upgrade') closeUpgradeShop();
    else if (state === 'playing' || state === 'paused') togglePause();
    else if (!puzzlesOverlay.classList.contains('hidden')) closePuzzlesMenu();
    else if (state === 'cutscene') finishCutscene();
    else if (state === 'gameover') goToMenu();
    else if (state === 'chessduel' || cdPuzzleMode) cdCloseBtn.click();
    else if (!eloOverlay.classList.contains('hidden')) closeEloSelector();
  });
  const fullscreenBtn = document.getElementById('menuFullscreenBtn');
  const app = document.getElementById('app');
  if (isTouchDevice && document.fullscreenEnabled && app.requestFullscreen &&
      !window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches &&
      !navigator.standalone && location.protocol !== 'file:') {
    fullscreenBtn.classList.remove('hidden');
    fullscreenBtn.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await app.requestFullscreen();
      } catch {
        fullscreenBtn.textContent = 'Полный экран недоступен';
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const full = document.fullscreenElement === app;
      fullscreenBtn.setAttribute('aria-pressed', String(full));
      fullscreenBtn.textContent = full ? 'Выйти из полного экрана' : 'На весь экран';
      resize();
    });
  }

  if (isTouchDevice) {
    upgradeBtn.textContent = '↑ АПГРЕЙД';
    document.body.classList.add('touch-mode');
  }

  // Mobile multi-touch virtual joystick & action buttons
  if (touchJoystick) {

    const handleJoyMove = (clientX, clientY) => {
      const rect = touchJoystick.getBoundingClientRect();
      const joyMax = Math.max(12, (rect.width - joyKnob.offsetWidth) / 2);
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > joyMax) { dx = (dx / d) * joyMax; dy = (dy / d) * joyMax; }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      touchState.x = dx / joyMax;
      touchState.y = dy / joyMax;
    };
    const resetJoy = () => {
      touchState.joyId = null;
      touchState.x = 0;
      touchState.y = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
    };
    touchJoystick.addEventListener('touchstart', (e) => {
      e.preventDefault();
      sfx.unlock();
      if (touchState.joyId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        touchState.joyId = t.identifier;
        handleJoyMove(t.clientX, t.clientY);
      }
    }, { passive: false });
    touchJoystick.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === touchState.joyId) handleJoyMove(t.clientX, t.clientY);
      }
    }, { passive: false });
    touchJoystick.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === touchState.joyId) resetJoy();
      }
    });
    touchJoystick.addEventListener('touchcancel', resetJoy);
  }

  const bindHold = (el, onChange) => {
    if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); sfx.unlock(); el.classList.add('pressed'); onChange(true); }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); el.classList.remove('pressed'); onChange(false); }, { passive: false });
    el.addEventListener('touchcancel', () => { el.classList.remove('pressed'); onChange(false); });
  };
  bindHold(btnFire, (v) => {
    if (v && !touchState.fire && coop?.role === 'guest') coop.fireSeq++;
    touchState.fire = v;
  });
  bindHold(btnSprint, (v) => { touchState.sprint = v; });
  if (btnAbility) {
    btnAbility.addEventListener('touchstart', (e) => { e.preventDefault(); sfx.unlock(); triggerAbility(); }, { passive: false });
  }
  if (btnSlowMo) {
    btnSlowMo.addEventListener('touchstart', (e) => { e.preventDefault(); sfx.unlock(); triggerSlowMo(); }, { passive: false });
  }

  // ==================== 10 GRANDMASTER CHESS PUZZLES ====================
  let cdPuzzleMode = false;
  let activePuzzle = null;
  const CHESS_PUZZLES = [
    {
      id: 'tal', title: '1. Михаил Таль', badgeType: 'brilliant', badgeText: '!! БРИЛЛИАНТОВЫЙ ХОД',
      oppLast: '?? ЗЕВОК соперника — король открыт на h8',
      hint: 'Мат в 1 ход ферзём!',
      explanation: 'Таль жертвует всё ради атаки: Qg7# или Qh7# — классический матовый финал!',
      pieces: [['b', 'k', 0, 7], ['w', 'k', 2, 5], ['w', 'q', 1, 5], ['w', 'r', 7, 6]],
      solutions: [[1, 5, 0, 6], [1, 5, 1, 7]],
    },
    {
      id: 'hikaru', title: '2. Хикару Накамура', badgeType: 'brilliant', badgeText: '!! БРИЛЛИАНТОВЫЙ ХОД',
      oppLast: '□ ВЫНУЖДЕНО: чёрные не защитили 8-ю горизонталь',
      hint: 'Линейный мат ладьёй!',
      explanation: 'Молниеносный удар Хикару: ладья пробивает 8-ю линию — некуда бежать!',
      pieces: [['b', 'k', 0, 6], ['b', 'p', 1, 5], ['b', 'p', 1, 6], ['b', 'p', 1, 7], ['w', 'k', 7, 6], ['w', 'r', 4, 4]],
      solutions: [[4, 4, 0, 4]],
    },
    {
      id: 'sindarov', title: '3. Жавохир Синдаров', badgeType: 'great', badgeText: '! ОТЛИЧНЫЙ ХОД',
      oppLast: '?! НЕТОЧНОСТЬ: король зажат в углу',
      hint: 'Поставь мат ферзём рядом с королём!',
      explanation: 'Синдаров точно находит матовую клетку при поддержке своего короля!',
      pieces: [['b', 'k', 0, 0], ['w', 'k', 2, 1], ['w', 'q', 3, 2]],
      solutions: [[3, 2, 1, 1], [3, 2, 0, 2], [3, 2, 1, 2]],
    },
    {
      id: 'kasparov', title: '4. Гарри Каспаров', badgeType: 'brilliant', badgeText: '!! БРИЛЛИАНТОВЫЙ ХОД',
      oppLast: '?? ЗЕВОК: защита последней линии рухнула',
      hint: 'Ладья и слон работают вместе — мат в 1!',
      explanation: 'Фирменный расчёт Каспарова: точный удар с контролем поля отступления!',
      pieces: [['b', 'k', 0, 4], ['b', 'p', 1, 3], ['b', 'p', 1, 5], ['w', 'k', 7, 4], ['w', 'r', 3, 0], ['w', 'b', 3, 7]],
      solutions: [[3, 0, 0, 0]],
    },
    {
      id: 'karpov', title: '5. Анатолий Карпов', badgeType: 'best', badgeText: '★ ЛУЧШИЙ ХОД',
      oppLast: '□ ВЫНУЖДЕНО: цугцванг в углу доски',
      hint: 'Удушение двумя ладьями!',
      explanation: 'Железная логика Карпова: две ладьи полностью отрезают короля и ставят мат!',
      pieces: [['b', 'k', 0, 7], ['w', 'k', 7, 0], ['w', 'r', 1, 2], ['w', 'r', 2, 1]],
      solutions: [[2, 1, 0, 1]],
    },
    {
      id: 'gukesh', title: '6. Гукеш (Gukesh D)', badgeType: 'great', badgeText: '! ОТЛИЧНЫЙ ХОД',
      oppLast: '? ОШИБКА: слабая диагональ a1-h8',
      hint: 'Удар ферзём по диагонали!',
      explanation: 'Хладнокровный расчёт чемпиона мира Гукеша: диагональный мат в один ход!',
      pieces: [['b', 'k', 0, 7], ['b', 'p', 1, 6], ['w', 'k', 7, 6], ['w', 'q', 2, 5], ['w', 'b', 3, 4]],
      solutions: [[2, 5, 1, 6]],
    },
    {
      id: 'fischer', title: '7. Бобби Фишер', badgeType: 'brilliant', badgeText: '!! БРИЛЛИАНТОВЫЙ ХОД',
      oppLast: '?? ЗЕВОК в «Игре века» — король без прикрытия',
      hint: 'Коронный мат Фишера конём и ферзём!',
      explanation: 'Знаменитая геометрия Фишера: конь закрывает все пути к бегству, ферзь ставит мат!',
      pieces: [['b', 'k', 0, 6], ['b', 'p', 1, 7], ['w', 'k', 7, 4], ['w', 'n', 2, 5], ['w', 'q', 3, 6]],
      solutions: [[3, 6, 1, 6]],
    },
    {
      id: 'morphy', title: '8. Пол Морфи', badgeType: 'forced', badgeText: '□ ВЫНУЖДЕНО',
      oppLast: '?? ЗЕВОК: пешка заблокировала отступление',
      hint: 'Классический мат на e8!',
      explanation: 'Урок развития Пола Морфи: открытая вертикаль решает партию мгновенно!',
      pieces: [['b', 'k', 0, 4], ['b', 'p', 1, 4], ['b', 'b', 0, 3], ['b', 'n', 0, 5], ['w', 'k', 7, 4], ['w', 'r', 5, 4]],
      solutions: [[5, 4, 0, 4]],
    },
    {
      id: 'capablanca', title: '9. Х. Р. Капабланка', badgeType: 'best', badgeText: '★ ЛУЧШИЙ ХОД',
      oppLast: '?! НЕТОЧНОСТЬ: король попал на край',
      hint: 'Простое и неотразимое решение!',
      explanation: 'Кристальная чистота Капабланки: король и ладья дают учебный мат!',
      pieces: [['b', 'k', 0, 3], ['w', 'k', 2, 3], ['w', 'r', 4, 0]],
      solutions: [[4, 0, 0, 0]],
    },
    {
      id: 'botvinnik', title: '10. Михаил Ботвинник', badgeType: 'brilliant', badgeText: '!! БРИЛЛИАНТОВЫЙ ХОД',
      oppLast: '?? ЗЕВОК: двойной удар по королю',
      hint: 'Спёртый / зажатый мат в 1 ход!',
      explanation: 'Школа Ботвинника: точная фиксация цели перед решающим ударом!',
      pieces: [['b', 'k', 0, 7], ['b', 'r', 0, 6], ['b', 'p', 1, 6], ['b', 'p', 1, 7], ['w', 'k', 7, 0], ['w', 'n', 2, 6]],
      solutions: [[2, 6, 1, 5]],
    },
  ];

  function showCdBadge(type, text) {
    if (!cdBadge) return;
    cdBadge.className = 'cd-badge ' + (type || 'brilliant');
    cdBadge.textContent = text;
    cdBadge.classList.remove('hidden');
  }

  function renderPuzzlesMenu() {
    if (!puzzlesGrid) return;
    puzzlesGrid.innerHTML = '';
    for (const b of BOSS_LIST) {
      const done = defeatedBosses.has(b.id);
      const card = document.createElement('button');
      card.className = 'puzzle-card' + (done ? ' solved' : '');
      const initials = b.name.split(' ').filter(w => w.length > 1).slice(0, 2).map(w => w[0]).join('');
      const hasPhoto = !_gmImgFailed.has(b.id);
      const avatar = hasPhoto
        ? `<img src="img/gm/${b.id}.jpg" alt="${b.name}" style="width:100%;height:100%;object-fit:cover;filter:brightness(0.22) contrast(1.6);" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><span style="display:none;position:absolute;inset:0;align-items:center;justify-content:center;font:bold 11px monospace;color:${b.color};">${initials}</span>`
        : `<span style="display:flex;position:absolute;inset:0;align-items:center;justify-content:center;font:bold 11px monospace;color:${b.color};">${initials}</span>`;
      card.innerHTML = `
        <div class="puzzle-top" style="align-items:center;gap:8px;">
          <div style="position:relative;width:36px;height:36px;flex-shrink:0;border:2px solid ${b.color};overflow:hidden;background:#07020c;">
            ${avatar}
            <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.45) 0%,rgba(0,0,0,0.25) 100%);pointer-events:none;"></div>
          </div>
          <span style="flex:1;min-width:0;">${done ? '✓ ' : ''}${b.name}</span>
          <span class="puzzle-badge">${b.elo}</span>
        </div>
        <div class="puzzle-sub">1v1 КОРОБКА · ${b.hp} HP · БЕЗ АПГРЕЙДОВ · «${b.quote}»</div>
      `;
      card.addEventListener('click', () => startBossBoxBattle(b));
      puzzlesGrid.appendChild(card);
    }
  }

  function startBossBoxBattle(bossDef, fromFloor = false) {
    resetEvents();
    sfx.unlock();
    bossRushMode = true;
    bossFromFloor = fromFloor;
    activeBossDef = bossDef;
    isDuelFloor = true;
    resize();
    bossClock = 60;
    playerClock = 60;
    pendingSpawns = [];
    bullets = [];
    beams = [];
    particles = [];
    popups = [];
    screenBlood = [];
    shells = [];
    goreChunks = [];
    enemies = [];
    combo = 0;
    comboTimer = 0;
    stageClearTimer = 0;
    chestWaiting = false;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    if (chestRewardOverlay) chestRewardOverlay.classList.add('hidden');

    if (puzzlesOverlay) puzzlesOverlay.classList.add('hidden');
    menuOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    state = 'playing';
    document.body.classList.add('no-cursor');
    syncTouchVisibility();

    const cx = DUEL_BOX.x + DUEL_BOX.w / 2;
    const cy = DUEL_BOX.y + DUEL_BOX.h / 2;
    player = {
      x: cx,
      y: DUEL_BOX.y + DUEL_BOX.h - 36,
      vx: 0, vy: 0, r: 7, angle: -Math.PI / 2,
      pieceId: selectedMask,
      weaponId: selectedWeapon,
      abilityId: selectedAbility,
      hp: 8,
      maxHp: 8,
      energy: 100, maxEnergy: 100,
      stamina: 100, maxStamina: 100,
      exhausted: false, isMoving: false, isSprinting: false,
      walkCycle: 0, recoil: 0, fireCd: 0, shotCount: 0,
      invuln: 0.6, flash: 0, dash: null, jump: null,
      slowMo: 0, slowMoCd: 0,
      ammo: 18, maxAmmo: 18, reloading: 0, reloadDur: 0.85,
      cooldowns: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0, king: 0, archbishop: 0, chancellor: 0, superknight: 0, rose: 0, unicorn: 0, wfa: 0 },
    };
    camX = cx;
    camY = cy;
    enemies.push({
      type: bossDef.style === 'magnus' ? 'king' : bossDef.style === 'kasparov' ? 'rook' : 'queen',
      gm: bossDef,
      gmName: bossDef.name,
      gmColor: bossDef.color,
      gmStyle: bossDef.style,
      isBoss: true,
      x: cx,
      y: DUEL_BOX.y + 40,
      vx: 0, vy: 0, r: 12,
      hp: bossDef.hp,
      maxHp: bossDef.hp,
      dmg: 1,
      speed: 84,
      fireCd: 0.72,
      enraged: false,
      telegraph: 0, telegraphAngle: 0, flash: 0, stun: 0, jump: null,
      phase: 0,
      score: 2500,
    });
    updatePieceBarUI();
    updateHUD(true);
    showBanner(`${bossDef.name}`, '1v1 · ДУЭЛЬ-БЛАСТЕР · БЕЗ АПГРЕЙДОВ');
  }

  function openPuzzlesMenu() {
    sfx.unlock();
    renderPuzzlesMenu();
    if (puzzlesOverlay) puzzlesOverlay.classList.remove('hidden');
  }

  function closePuzzlesMenu() {
    if (puzzlesOverlay) puzzlesOverlay.classList.add('hidden');
  }

  function startPuzzle(pz) {
    cdLastMove = null;
    cdAnimating = false;
    cdPuzzleMode = true;
    activePuzzle = pz;
    cdOver = false;
    cdTurn = 'w';
    cdSelected = null;
    cdLegal = [];
    cdBoard = makeEmptyBoard();
    for (const [c, t, r, col] of pz.pieces) {
      cdBoard[r][col] = { c, t };
    }
    if (puzzlesOverlay) puzzlesOverlay.classList.add('hidden');
    menuOverlay.classList.add('hidden');
    chessDuelOverlay.classList.remove('hidden');
    cdTitle.textContent = pz.title;
    cdStatus.textContent = pz.hint;
    cdStatus.classList.remove('check');
    showCdBadge(pz.badgeType === 'forced' ? 'forced' : 'mistake', pz.oppLast);
    if (cdNote) cdNote.classList.add('hidden');
    if (cdNextBtn) cdNextBtn.classList.add('hidden');
    if (cdCloseBtn) cdCloseBtn.classList.remove('hidden');
    if (cdHintText) cdHintText.textContent = 'ПАЗЛ (+$150)';
    state = 'duel';
    document.body.classList.remove('no-cursor');
    syncTouchVisibility();
    renderChessBoard();
  }

  // ==================== FLOOR 100 MAGNUS ELO SELECTOR ====================
  const ELO_TIERS = [
    { elo: 1500, name: 'ЛЮБИТЕЛЬ', desc: '+10% урон · +20% прыжок коня', buffs: { dmgMul: 1.1, jumpMul: 1.2, extraBounce: 0, bonusHp: 0, fireMul: 1.0 } },
    { elo: 2000, name: 'КМС', desc: '+25% урон · +40% прыжок коня', buffs: { dmgMul: 1.25, jumpMul: 1.4, extraBounce: 0, bonusHp: 0, fireMul: 1.08 } },
    { elo: 2500, name: 'ГРОССМЕЙСТЕР', desc: '+45% урон · +65% прыжок · +1 рикошет', buffs: { dmgMul: 1.45, jumpMul: 1.65, extraBounce: 1, bonusHp: 0, fireMul: 1.15 } },
    { elo: 2882, name: 'ПИК МАГНУСА', desc: '+75% урон · +95% прыжок · +2 рикошета · +1 HP', buffs: { dmgMul: 1.75, jumpMul: 1.95, extraBounce: 2, bonusHp: 1, fireMul: 1.25 } },
    { elo: 3500, name: 'STOCKFISH-БОГ', desc: '+120% урон · x2.2 прыжок · +3 рикошета · +2 HP', buffs: { dmgMul: 2.2, jumpMul: 2.2, extraBounce: 3, bonusHp: 2, fireMul: 1.35 } },
  ];

  function closeEloSelector() {
    eloOverlay.classList.add('hidden');
    goToMenu();
  }

  document.getElementById('eloBackBtn').addEventListener('click', closeEloSelector);
  function openEloSelector() {
    if (!eloOverlay || !eloGrid) return;
    state = 'duel';
    document.getElementById('eloFloor').textContent = 'ЭТАЖ ' + floorNum;
    document.body.classList.remove('no-cursor');
    syncTouchVisibility();
    eloGrid.innerHTML = '';
    for (const t of ELO_TIERS) {
      const btn = document.createElement('button');
      btn.className = 'elo-card';
      btn.innerHTML = `<div class="elo-num">${t.elo} ELO</div><div class="elo-name">${t.name}</div><div class="elo-buff">${t.desc}</div>`;
      btn.addEventListener('click', () => {
        magnusElo = t.elo;
        pieceBuffs = { ...t.buffs };
        eloOverlay.classList.add('hidden');
        saveGame();
        startRealChessDuel({ name: `МАГНУС КАРЛСЕН (${t.elo} ELO)`, style: 'magnus', elo: t.elo });
      });
      eloGrid.appendChild(btn);
    }
    eloOverlay.classList.remove('hidden');
  }

  // Bind new buttons safely
  if (ammoBtn) ammoBtn.addEventListener('click', () => { sfx.unlock(); startReload(); });
  if (continueBtn) continueBtn.addEventListener('click', continueGame);
  if (worldBtn) worldBtn.addEventListener('click', () => {
    world = world % (world3Unlocked ? 3 : 2) + 1;
    if (world === 1 && [selectedMask,selectedWeapon,selectedAbility].some(id=>PIECE_MAP[id]?.world === 2)) {
      selectedMask = 'pawn';
      selectedWeapon = 'pawn';
      selectedAbility = 'pawn';
    }
    syncContinueBtn();
    buildUI();
  });
  if (puzzlesBtn) puzzlesBtn.addEventListener('click', openPuzzlesMenu);
  if (closePuzzlesX) closePuzzlesX.addEventListener('click', closePuzzlesMenu);
  if (closePuzzlesBtn) closePuzzlesBtn.addEventListener('click', closePuzzlesMenu);
  if (setTrackBtn) setTrackBtn.addEventListener('click', () => {
    settings.track = (settings.track + 1) % TRACK_LABELS.length;
    saveSettings();
    applySettings();
    sfx.unlock();
  });
  if (cdCloseBtn) cdCloseBtn.addEventListener('click', () => {
    cdPuzzleMode = false;
    activePuzzle = null;
    chessDuelOverlay.classList.add('hidden');
    if (cdBadge) cdBadge.classList.add('hidden');
    if (cdNote) cdNote.classList.add('hidden');
    if (cdNextBtn) cdNextBtn.classList.add('hidden');
    cdCloseBtn.classList.add('hidden');
    chessBoardEl.replaceChildren();
    goToMenu();
  });
  if (cdNextBtn) cdNextBtn.addEventListener('click', () => {
    if (!activePuzzle) return;
    const idx = CHESS_PUZZLES.findIndex((p) => p.id === activePuzzle.id);
    const next = CHESS_PUZZLES[(idx + 1) % CHESS_PUZZLES.length];
    startPuzzle(next);
  });
  const lanOverlay = document.getElementById('lanOverlay');
  const lanStatus = document.getElementById('lanStatus');
  let survival = null;
  const SURVIVAL_BEST_KEY = 'chess1007.survivalBest';
  function getSurvivalBest() {
    try { return Math.max(0, parseInt(localStorage.getItem(SURVIVAL_BEST_KEY) || '0', 10) || 0); } catch { return 0; }
  }
  function setSurvivalBest(w) {
    try { localStorage.setItem(SURVIVAL_BEST_KEY, String(w)); } catch {}
  }
  function startSurvival(squadSize = 1, localP2 = false) {
    const restore = survival?.restore || {
      floorNum, selectedLocation, world,
      upgrades: { ...upgrades }, cash, score, kills, combo, comboTimer,
    };
    resetEvents();
    world = 1;
    score = 0;
    cash = 0;
    kills = 0;
    combo = 0;
    comboTimer = 0;
    upgrades = Object.fromEntries(UPGRADE_DEFS.map(u => [u.id, 0]));
    const allyDefs = [
      { pieceId: 'knight', name: localP2 ? 'ИГРОК 2' : 'КОНЬ', color: '#19f0e8', spd: 98, rate: 0.42, dmg: 18 },
      { pieceId: 'rook', name: 'ЛАДЬЯ', color: '#4eff8b', spd: 88, rate: 0.52, dmg: 22 },
      { pieceId: 'bishop', name: 'СЛОН', color: '#ffe24a', spd: 102, rate: 0.38, dmg: 16 },
    ];
    const allies = [];
    for (let i = 0; i < squadSize - 1; i++) {
      const def = allyDefs[i % allyDefs.length];
      allies.push({
        ...def,
        isP2: localP2 && i === 0,
        x: MAP_W / 2, y: MAP_H / 2, r: 7, angle: 0,
        hp: 6, maxHp: 6, invuln: 2.0, flash: 0, fireCd: 0.4 + i * 0.15,
      });
    }
    survival = {
      squadSize, localP2, wave: 0, allies, nextWave: 0, pendingNextWave: 0,
      bestWave: getSurvivalBest(), restore,
    };
    bossRushMode = isDuelFloor = false;
    stageClearTimer = 0;
    chestWaiting = false;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    if (chestRewardOverlay) chestRewardOverlay.classList.add('hidden');
    if (survivalOverlay) survivalOverlay.classList.add('hidden');
    menuOverlay.classList.add('hidden');
    lanOverlay.classList.add('hidden');
    document.body.classList.add('survival-mode', 'no-cursor');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    buildUI();
    player = null;
    loadSurvivalWave(1);
    state = 'playing';
    releaseControls();
    resize();
    syncTouchVisibility();
    updateHUD(true);
  }
  function loadSurvivalWave(wave, isRetry = false) {
    if (!survival) return;
    survival.wave = wave;
    if (wave > survival.bestWave) {
      survival.bestWave = wave;
      setSurvivalBest(wave);
    }
    if (isRetry) {
      hitstop = 0;
      shake = 0;
      chromaticFlash = 0;
      hurtFlash = 0;
      lowHpEmbers = [];
      lowHpPulse = 0;
      combo = 0;
      comboTimer = 0;
      shockwaves = [];
      ghostTrails = [];
      screenBlood = [];
      shells = [];
    goreChunks = [];
      particles = [];
      popups = [];
      strikeBanner = null;
      document.body.classList.remove('low-hp');
    }
    // Rotate maps across all locations every 2 waves
    if (wave === 1 || wave % 2 === 1) {
      const pool = [];
      for (const l of LOCATIONS) for (const f of l.floors) pool.push({ loc: l, floorDef: f });
      const pick = pool[(Math.floor((wave - 1) / 2)) % pool.length];
      selectedLocation = pick.loc.id;
      palette = pick.floorDef.palette;
      currentMap = pick.floorDef.map;
      rebuildMapCache();
      dctx.clearRect(0, 0, MAP_W, MAP_H);
      decalRev++;
      wallBlood = [];
    }
    // Find player spawn P
    let px = MAP_W / 2, py = MAP_H / 2;
    const floorTiles = [];
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const ch = currentMap[ty][tx];
        if (ch === 'P') { px = tx * TILE + TILE / 2; py = ty * TILE + TILE / 2; }
        else if (ch === '.') floorTiles.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
      }
    }
    if (wave === 1 || !player) {
      const mask = selectedMask, weapon = selectedWeapon;
      const mag = magazineSize(weapon);
      player = {
        x: px, y: py, vx: 0, vy: 0, r: 7, angle: 0,
        pieceId: mask, weaponId: weapon, abilityId: selectedAbility,
        hp: PIECE_MAP[mask].baseHp + upgrades.armor,
        maxHp: PIECE_MAP[mask].baseHp + upgrades.armor,
        energy: 100, maxEnergy: 100, stamina: 100, maxStamina: 100,
        exhausted: false, isMoving: false, isSprinting: false, walkCycle: 0,
        recoil: 0, fireCd: 0, shotCount: 0, invuln: 2.0, flash: 0,
        dash: null, jump: null, slowMo: 0, slowMoCd: 0,
        ammo: mag, maxAmmo: mag, reloading: 0, reloadDur: (AMMO_CFG[weapon] || AMMO_CFG.pawn).time,
        cooldowns: Object.fromEntries(PIECES.map(pc => [pc.id, 0])),
      };
    } else {
      player.invuln = Math.max(player.invuln, 1.5);
      if (player.hp <= 0) {
        player.hp = Math.ceil(player.maxHp * 0.5);
        addPopup(player.x, player.y - 12, 'ОЖИЛ!', '#4eff8b');
      } else {
        player.hp = Math.min(player.maxHp, player.hp + 1);
      }
      player.ammo = player.maxAmmo;
      if (wave % 2 === 1) { player.x = px; player.y = py; }
    }
    // Position/revive allies near player
    survival.allies.forEach((a, i) => {
      if (a.hp <= 0) { a.hp = Math.ceil(a.maxHp * 0.5); addPopup(a.x, a.y - 12, 'ОЖИЛ!', '#4eff8b'); }
      else { a.hp = Math.min(a.maxHp, a.hp + 1); }
      a.invuln = 2.0;
      if (wave === 1 || wave % 2 === 1 || isRetry) {
        const ang = (i + 1) * (Math.PI * 2 / survival.squadSize);
        a.x = player.x + Math.cos(ang) * 20;
        a.y = player.y + Math.sin(ang) * 20;
        moveWithWallCheck(a, 0, 0);
      }
    });
    bullets = []; beams = []; pendingSpawns = []; enemies = [];
    let valid = floorTiles.filter(t => dist(t.x, t.y, player.x, player.y) > 150);
    if (valid.length < 6) valid = floorTiles.filter(t => dist(t.x, t.y, player.x, player.y) > 95);
    if (!valid.length) valid = floorTiles.slice();
    for (let i = valid.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [valid[i], valid[j]] = [valid[j], valid[i]];
    }
    const types = ['pawn', 'pawn', 'knight', 'bishop', 'rook'];
    if (wave >= 3) types.push('king', 'queen');
    const total = Math.min(44, 7 + wave * 3 + (survival.squadSize - 1) * 2);
    const maxActive = settings.lite ? 9 : 14;
    for (let i = 0; i < total; i++) {
      const spot = valid[i % valid.length];
      const t = (wave % 5 === 0 && i === 0) ? 'queen' : types[randInt(0, types.length - 1)];
      if (i < maxActive) spawnEnemy(t, spot.x, spot.y);
      else pendingSpawns.push({ type: t, x: spot.x, y: spot.y });
    }
    floorNum = wave;
    computeFlowField(Math.floor(player.x / TILE), Math.floor(player.y / TILE));
    survival.nextWave = 1.6;
    const modeLabel = survival.localP2 ? 'КО-ОП (2 ИГРОКА)' : ['ОДИН', 'ДУО', 'ТРИО', 'TEAM'][survival.squadSize - 1] || 'TEAM';
    const bannerSub = survival.localP2 ? 'P1: WASD+ПКМ · P2: СТРЕЛКИ + /' : `${modeLabel} · ${total} ВРАГОВ`;
    showBanner(`ВОЛНА ${wave}`, bannerSub);
  }
  function updateSurvivalAllies(dt) {
    if (!survival?.allies?.length) return;
    for (const a of survival.allies) {
      if (a.hp <= 0) continue;
      if (a.invuln > 0) a.invuln -= dt;
      if (a.flash > 0) a.flash -= dt;
      if (a.fireCd > 0) a.fireCd -= dt;
      // Pick nearest living enemy
      let target = null, best = Infinity;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const d = dist(a.x, a.y, e.x, e.y);
        if (d < best) { best = d; target = e; }
      }
      if (a.isP2) {
        let mx = 0, my = 0;
        if (keys.has('ArrowUp')) my -= 1;
        if (keys.has('ArrowDown')) my += 1;
        if (keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('ArrowRight')) mx += 1;
        if (mx || my) {
          const m = Math.hypot(mx, my);
          moveWithWallCheck(a, (mx / m) * a.spd * 1.15 * dt, (my / m) * a.spd * 1.15 * dt);
          a.angle = Math.atan2(my, mx);
        }
        const p2Fire = keys.has('Slash') || keys.has('Enter') || keys.has('NumpadEnter');
        if (target) a.angle = Math.atan2(target.y - a.y, target.x - a.x);
        if (p2Fire && target && a.fireCd <= 0) {
          a.fireCd = 0.24;
          addBullet({
            team: 'player', x: a.x + Math.cos(a.angle) * 8, y: a.y + Math.sin(a.angle) * 8,
            vx: Math.cos(a.angle) * 290, vy: Math.sin(a.angle) * 290, r: 2.5, dmg: 18, color: '#ffe24a', life: 1.2,
          });
        }
        continue;
      }
      // AI ally movement: stay near player if far, otherwise strafe around enemy
      const dp = (player && player.hp > 0) ? dist(a.x, a.y, player.x, player.y) : 0;
      let vx = 0, vy = 0;
      if (player && player.hp > 0 && dp > 140) {
        const ang = Math.atan2(player.y - a.y, player.x - a.x);
        vx = Math.cos(ang) * a.spd;
        vy = Math.sin(ang) * a.spd;
      } else if (target) {
        const ang = Math.atan2(target.y - a.y, target.x - a.x);
        a.angle = ang;
        if (best > 110) { vx = Math.cos(ang) * a.spd * 0.85; vy = Math.sin(ang) * a.spd * 0.85; }
        else if (best < 58) { vx = -Math.cos(ang) * a.spd * 0.7; vy = -Math.sin(ang) * a.spd * 0.7; }
        else { vx = -Math.sin(ang) * a.spd * 0.55; vy = Math.cos(ang) * a.spd * 0.55; }
      }
      if (vx || vy) moveWithWallCheck(a, vx * dt, vy * dt);
      if (target && a.fireCd <= 0 && best < 220 && hasLineOfSight(a.x, a.y, target.x, target.y)) {
        a.fireCd = a.rate;
        const ang = Math.atan2(target.y - a.y, target.x - a.x) + rand(-0.08, 0.08);
        addBullet({
          team: 'player', x: a.x + Math.cos(ang) * 8, y: a.y + Math.sin(ang) * 8,
          vx: Math.cos(ang) * 265, vy: Math.sin(ang) * 265, r: 2.3, dmg: a.dmg, color: a.color, life: 1.15,
        });
      }
    }
  }

  // Browser WebRTC P2P bridge (zero server needed — invite code copy/paste)
  let rtcPc = null, rtcChannel = null, rtcQueue = [], rtcState = 'idle', rtcRole = null, rtcWatchdog = null;
  function encodeRtcCode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function decodeRtcCode(raw) {
    const bin = atob(raw);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  const rtcBridge = {
    host: () => '',
    addresses: () => 'WebRTC',
    state: () => rtcState,
    poll: () => rtcQueue.shift() || '',
    send: msg => { if (rtcChannel?.readyState === 'open') { try { rtcChannel.send(msg); } catch {} } },
    stop: () => {
      if (rtcWatchdog) { clearTimeout(rtcWatchdog); rtcWatchdog = null; }
      try { rtcChannel?.close(); } catch {}
      try { rtcPc?.close(); } catch {}
      rtcChannel = null; rtcPc = null; rtcQueue = []; rtcState = 'idle'; rtcRole = null;
    },
  };
  function makeRtcPeer(isHost) {
    rtcBridge.stop();
    rtcRole = isHost ? 'host' : 'guest';
    rtcState = 'waiting';
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });
    rtcPc = pc;
    const handleDrop = () => {
      if (rtcPc !== pc) return;
      if (rtcState === 'waiting') {
        rtcState = 'error';
        if (lanStatus) lanStatus.textContent = 'Ошибка WebRTC-соединения. Попробуй создать новый код.';
      } else if (coop) {
        rtcState = 'disconnected';
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (rtcPc !== pc) return;
      const st = pc.iceConnectionState;
      if (st === 'failed' || st === 'closed' || (st === 'disconnected' && rtcState !== 'connected')) {
        handleDrop();
      }
    };
    pc.onconnectionstatechange = () => {
      if (rtcPc !== pc) return;
      const st = pc.connectionState;
      if (st === 'failed' || st === 'closed' || (st === 'disconnected' && rtcState !== 'connected')) {
        handleDrop();
      }
    };
    const hookChannel = ch => {
      rtcChannel = ch;
      ch.onopen = () => {
        if (rtcWatchdog) { clearTimeout(rtcWatchdog); rtcWatchdog = null; }
        rtcState = 'connected';
        lanOverlay.classList.add('hidden');
        startCoop(rtcRole);
      };
      ch.onmessage = ev => { if (typeof ev.data === 'string') rtcQueue.push(ev.data); };
      ch.onerror = () => handleDrop();
      ch.onclose = () => {
        if (rtcPc !== pc) return;
        rtcState = 'closed';
      };
    };
    if (isHost) hookChannel(pc.createDataChannel('chess1007'));
    else pc.ondatachannel = ev => hookChannel(ev.channel);
    return pc;
  }
  const waitIce = pc => new Promise(resolve => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const timer = setTimeout(resolve, 2500);
    pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); } };
  });

  const survivalOverlay = document.getElementById('survivalOverlay');
  const survivalBtn = document.getElementById('survivalBtn');
  if (survivalBtn) survivalBtn.onclick = () => {
    document.getElementById('survivalBestText').textContent = 'РЕКОРД: ВОЛНА ' + getSurvivalBest();
    survivalOverlay.classList.remove('hidden');
  };
  const closeSurvivalBtn = document.getElementById('closeSurvivalBtn');
  if (closeSurvivalBtn) closeSurvivalBtn.onclick = () => survivalOverlay.classList.add('hidden');
  for (const card of document.querySelectorAll('.survival-card')) {
    card.onclick = () => {
      const n = Number(card.dataset.squad) || 1;
      survivalOverlay.classList.add('hidden');
      startSurvival(n, false);
    };
  }
  const localCoopBtn = document.getElementById('localCoopBtn');
  if (localCoopBtn) {
    if (isTouchDevice) localCoopBtn.textContent = 'Локально (2 игрока · клавиатура)';
    localCoopBtn.onclick = () => startSurvival(2, true);
  }
  const rtcHostBtn = document.getElementById('rtcHostBtn');
  const rtcJoinBtn = document.getElementById('rtcJoinBtn');
  const rtcCodeBox = document.getElementById('rtcCodeBox');
  const rtcApplyBtn = document.getElementById('rtcApplyBtn');
  let rtcStep = '';
  function resetRtcLobbyUi() {
    rtcStep = '';
    if (rtcWatchdog) { clearTimeout(rtcWatchdog); rtcWatchdog = null; }
    if (rtcCodeBox) {
      rtcCodeBox.value = '';
      rtcCodeBox.classList.add('hidden');
    }
    if (rtcApplyBtn) rtcApplyBtn.classList.add('hidden');
  }
  if (rtcHostBtn) rtcHostBtn.onclick = async () => {
    try {
      const pc = makeRtcPeer(true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitIce(pc);
      rtcCodeBox.classList.remove('hidden');
      rtcApplyBtn.classList.remove('hidden');
      rtcCodeBox.value = encodeRtcCode(pc.localDescription);
      rtcCodeBox.select();
      rtcStep = 'host-wait-answer';
      lanStatus.textContent = 'Скопируй код и отправь другу. Затем вставь его ответный код ниже и нажми «Применить код».';
    } catch { lanStatus.textContent = 'WebRTC недоступен в этом браузере.'; }
  };
  if (rtcJoinBtn) rtcJoinBtn.onclick = () => {
    rtcCodeBox.classList.remove('hidden');
    rtcApplyBtn.classList.remove('hidden');
    rtcCodeBox.value = '';
    rtcStep = 'guest-wait-offer';
    lanStatus.textContent = 'Вставь код ведущего и нажми «Применить код».';
  };
  if (rtcApplyBtn) rtcApplyBtn.onclick = async () => {
    const raw = rtcCodeBox.value.trim();
    if (!raw) return;
    try {
      const desc = decodeRtcCode(raw);
      if (rtcStep === 'guest-wait-offer') {
        const pc = makeRtcPeer(false);
        await pc.setRemoteDescription(desc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await waitIce(pc);
        rtcCodeBox.value = encodeRtcCode(pc.localDescription);
        rtcCodeBox.select();
        rtcStep = 'guest-done';
        lanStatus.textContent = 'Отправь этот ответный код ведущему — игра начнётся автоматически!';
      } else if (rtcStep === 'host-wait-answer' && rtcPc) {
        const pc = rtcPc;
        await pc.setRemoteDescription(desc);
        lanStatus.textContent = 'Соединяю…';
        if (rtcWatchdog) clearTimeout(rtcWatchdog);
        rtcWatchdog = setTimeout(() => {
          rtcWatchdog = null;
          if (rtcPc === pc && rtcState === 'waiting') {
            lanStatus.textContent = 'Таймаут WebRTC-соединения. Попробуй создать новый код.';
          }
        }, 12000);
      }
    } catch { lanStatus.textContent = 'Неверный код приглашения.'; }
  };

  const lanBridge = window.ChessLan || rtcBridge;
  let lanLobby = null;
  function closeLanLobby() {
    lanLobby = null;
    resetRtcLobbyUi();
    lanBridge?.stop();
    lanOverlay.classList.add('hidden');
  }

  function pollLanLobby() {
    if (!lanLobby) return;
    const status = lanBridge.state();
    if (status === 'waiting') return;
    const { role } = lanLobby;
    lanLobby = null;
    if (status === 'connected') {
      lanOverlay.classList.add('hidden');
      startCoop(role);
      return;
    }
    const failures = {
      'host-error': 'Не удалось открыть комнату. Попробуй ещё раз.',
      'connection-error': 'Телефон ведущего не отвечает. Проверь адрес и подключение к Wi-Fi.',
      'address-error': 'Нужен локальный IP-адрес ведущего.',
      'code-error': 'Комната отклонила код.',
      'pairing-error': 'Слишком много неудачных подключений. Создай комнату снова.',
    };
    lanStatus.textContent = failures[status] || 'Связь прервалась. Подключись снова.';
    lanBridge.stop();
  }

  const winPanel = document.getElementById('teamWin');
  document.getElementById('teamExit').onclick = goToMenu;
  document.getElementById('teamReplay').onclick = () => {
    if (coop?.role === 'host' && coop.finished) resetMatch();
  };
  document.getElementById('teamEdit').onclick = () => {
    closeLanLobby();
    document.getElementById('openArmoryBtn').click();
  };

  function setTeamKit(p, kit) {
    if (!Array.isArray(kit) || kit.length !== 3 || !kit.every(id => PIECES.some(v => v.id === id))) return;
    const [piece, weapon, ability] = kit;
    if (p.pieceId !== piece) {
      const max = PIECE_MAP[piece].baseHp + upgrades.armor;
      p.hp = Math.max(1, max - (p.maxHp - p.hp));
      p.maxHp = max;
      p.pieceId = piece;
    }
    p.abilityId = ability;
    if (weapon !== p.weaponId) equipCampaignWeapon(weapon);
  }

  function teamMap(id) {
    selectedLocation = id;
    const def = LOCATION_MAP[id].floors[0];
    palette = def.palette;
    currentMap = def.map;
    rebuildMapCache();
    dctx.clearRect(0, 0, MAP_W, MAP_H);
    decalRev++;
    wallBlood = [];
    // Only spawn on floor tiles reachable from the entrance.
    const row = currentMap.findIndex(line => line.includes('P'));
    const tiles = [[currentMap[row].indexOf('P'), row]];
    const seen = new Set();
    for (const [x,y] of tiles) {
      for (const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
        const key = b * MAP_COLS + a;
        if (!seen.has(key) && currentMap[b]?.[a] === '.') {
          seen.add(key);
          tiles.push([a,b]);
        }
      }
    }
    coop.tiles = tiles.map(([x,y]) => ({x:(x+.5)*TILE,y:(y+.5)*TILE}));
  }

  function resetMatch() {
    winPanel.classList.add('hidden');
    coop.round = 0;
    coop.finished = false;
    coop.nextWave = 0;
    floorNum = 1;
    cash = 0;
    floorKillCount = 0;
    resetEvents();
    enemies = []; bullets = []; particles = []; beams = []; shells = []; popups = [];
    score = combo = comboTimer = kills = hitstop = shake = 0;
    teamMap(startLocation);
    for (const p of [player, coop.peer]) {
      Object.assign(p, coop.tiles[p === player ? 0 : 1], {
        hp:p.maxHp, ammo:p.maxAmmo, energy:100, stamina:100, invuln:1,
        jump:null, dash:null, reloading:0, slowMo:0, slowMoCd:0, cooldowns:{}, spareAmmo:{}, fireCd:0
      });
    }
    camX = player.x; camY = player.y;
    releaseControls();
  }

  function startCoop(role) {
    const pawn = (x, y) => ({
      x, y, r: 7, angle: 0, hp: 5, maxHp: 5, invuln: 1, pieceId: 'pawn', weaponId: 'pawn', abilityId: 'pawn',
      ammo: 26, maxAmmo: 26, fireCd: 0, shotCount: 0, reloading: 0, recoil: 0, muzzleFlash: 0,
      energy: 100, maxEnergy: 100, stamina: 100, maxStamina: 100, slowMo: 0, slowMoCd: 0,
      walkCycle: 0, cooldowns: { pawn: 0 },
    });
    const host = pawn(204, 156);
    const guest = pawn(204, 252);
    coop = {
      role, kit:[selectedMask, selectedWeapon, selectedAbility], actions:[0,0,0], pending:new Set(), round: 0, nextWave: 0, pulse: 0, inputAge: 1, fireSeq: 0,
      move: [0, 0, 0, false, false, 0], lastShot: 0, shotPending: false,
      peer: role === 'host' ? guest : host,
      restore: { upgrades, cash, score, kills, combo, comboTimer, selectedLocation, floorNum },
    };
    resetEvents();
    player = role === 'host' ? host : guest;
    const levels = loadSaveData()?.upgrades || {};
    upgrades = Object.fromEntries(UPGRADE_DEFS.map(u => [u.id, clamp(Math.floor(+levels[u.id]) || 0, 0, u.max)]));
    bossRushMode = isDuelFloor = false;
    stageClearTimer = 0;
    chestWaiting = false;
    if (chestPrompt) chestPrompt.classList.add('hidden');
    if (chestRewardOverlay) chestRewardOverlay.classList.add('hidden');
    pendingSpawns = []; screenBlood = [];
    for (const p of [player, coop.peer]) {
      p.maxHp = PIECE_MAP.pawn.baseHp + upgrades.armor;
      p.maxAmmo = magazineSize('pawn');
    }
    setTeamKit(player, coop.kit);
    resetMatch();
    state = 'playing';
    releaseControls();
    updatePieceBarUI();
    document.body.classList.toggle('team-host', role === 'host');
    document.body.classList.add('coop-mode', 'no-cursor');
    menuOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    resize();
    syncTouchVisibility();
    updateHUD(true);
    refreshCoopHud();
  }

  function stopCoop(message) {
    winPanel.classList.add('hidden');
    floorNum = coop.restore.floorNum;
    const { upgrades: levels, cash: funds, score: points, kills: previousKills, combo: comboCount, comboTimer: timer, selectedLocation: location } = coop.restore;
    upgrades = levels;
    cash = funds;
    score = points;
    kills = previousKills;
    combo = comboCount;
    comboTimer = timer;
    selectedLocation = location;
    coop = null;
    player = null;
    document.body.classList.remove('coop-mode','team-host');
    upgradeOverlay.classList.add('hidden');
    lanBridge.stop();
    if (message) {
      lanOverlay.classList.remove('hidden');
      lanStatus.textContent = message;
    }
  }

  function refreshCoopHud() {
    if (Boolean(coop.finished) === winPanel.classList.contains('hidden')) {
      winPanel.classList.toggle('hidden', !coop.finished);
      if (coop.finished) {
        releaseControls();
        document.getElementById('teamReplay').classList.toggle('hidden', coop.role !== 'host');
        document.getElementById('teamResult').textContent = coop.role === 'host'
          ? 'Все пять волн отбиты. Начать заново вместе?' : 'Все пять волн отбиты. Ведущий может начать новый матч.';
      }
    }
    const message = coop.finished ? 'КОМАНДА ПОБЕДИЛА' : coop.hostPaused ? 'ВЕДУЩИЙ НА ПАУЗЕ' :
      'ВОЛНА ' + coop.round + '/5 · СОЮЗНИК ' + coop.peer.hp + ' HP';
    if (coopHud && coopHud.textContent !== message) coopHud.textContent = message;
  }

  function nextCoopWave() {
    if (++coop.round > 5) {
      coop.round = 5;
      coop.finished = true;
      showBanner('ПОБЕДА', 'КОМАНДА ОТБИЛА 5 ВОЛН');
      return;
    }
    floorNum = coop.round;
    player.invuln = Math.max(player.invuln, 1.5);
    coop.peer.invuln = Math.max(coop.peer.invuln, 1.5);
    const types = ['pawn', 'bishop', 'knight', 'rook', 'queen'];
    const far = coop.tiles.slice().sort((a,b) => distance(b) - distance(a));
    function distance(t) {
      return Math.min(dist(t.x,t.y,player.x,player.y),dist(t.x,t.y,coop.peer.x,coop.peer.y));
    }
    for (let i = 0; i < coop.round + 3; i++) {
      const {x,y} = far[i*3 % far.length];
      spawnEnemy(types[(i + coop.round - 1) % types.length], x, y);
    }
    showBanner('ВОЛНА ' + coop.round, 'УНИЧТОЖЬТЕ ЧЁРНЫЕ ФИГУРЫ ВМЕСТЕ');
  }

  function coopHit(target, damage) {
    if (target.invuln > 0) return;
    target.hp = Math.max(0, target.hp - Math.max(1, damage));
    target.invuln = .6;
    if (target.hp === 0) {
      Object.assign(target, coop.tiles[target === (coop.simulatingPeer ? coop.peer : player) ? 0 : 1]);
      target.hp = target.maxHp;
      target.invuln = 2;
      addPopup(target.x, target.y, 'ВОЗВРАЩЕНИЕ', '#80fff2');
    }
  }

  function updateCoopPeer(dt) {
    // Route both players through the same movement, weapon and skill simulation.
    const local = player;
    player = coop.peer;
    coop.simulatingPeer = true;
    try {
      const active = coop.inputAge < .4;
      const input = active ? coop.move : [0,0,player.angle,false,false];
      if (!active) coop.shotPending = false;
      setTeamKit(player, coop.remoteKit);
      player.angle = input[2];
      if (active) for (const i of coop.pending) [triggerAbility, triggerSlowMo, startReload][i]();
      coop.pending.clear();
      updatePlayer(dt, input);
    } finally {
      player = local;
      coop.simulatingPeer = false;
    }
  }

  function coopGuestInput() {
    if (state !== 'playing') return [0, 0, 0, false, false, coop.fireSeq];
    const x = touchState.x + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const y = touchState.y + Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
    const firing = firingInput();
    const move = inFirstPerson() ? relativeMove(x,y) : [x,y];
    return [...move, inFirstPerson() ? cameraAim() : getAutoAimAngle(player), firing,
      touchState.sprint || keys.has('ShiftLeft') || keys.has('ShiftRight'), coop.fireSeq];
  }

  const teamStats = ['maxHp','ammo','maxAmmo','energy','stamina','slowMo','slowMoCd','reloading','reloadDur','muzzleFlash'];
  function packCoop() {
    const point = p => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
    const pawn = p => [...point(p), p.hp, p.angle, p.pieceId, p.weaponId, p.abilityId,
      ...teamStats.map(key => p[key] || 0), p.cooldowns[p.abilityId] || 0];
    const foes = enemies.filter(e => e.hp > 0).map(e => [...point(e), e.type, e.hp, e.maxHp, e.telegraphAngle || 0, e.telegraph]);
    const shots = bullets.slice(-300).map(b => [...point(b), b.team === 'player' ? 1 : 0, b.r, Math.round(b.vx), Math.round(b.vy)]);
    return { snapshot: [coop.round, state !== 'playing', !!coop.finished, pawn(player), pawn(coop.peer), foes, shots, selectedLocation, Array.from(destroyedWalls).flatMap((v,i)=>v?[i]:[])] };
  }

  function applyCoopSnapshot(data) {
    if (!Array.isArray(data) || data.length !== 9) return;
    const [round, paused, finished, host, guest, foes, shots, location, walls] = data;
    const point = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
      && p[0] >= 0 && p[0] <= MAP_W && p[1] >= 0 && p[1] <= MAP_H;
    const pawn = p => point(p) && p.length === 8 + teamStats.length &&
      Number.isFinite(p[2]) && Number.isFinite(p[3]) && p.slice(4,7).every(id => PIECES.some(v => v.id === id));
    if (!pawn(host) || !pawn(guest) || !Array.isArray(foes) || !Array.isArray(shots)) return;
    if (!Number.isInteger(round) || round < 0 || round > 5) return;
    if (!LOCATIONS.some(l => l.id === location) || !Array.isArray(walls)) return;
    if (selectedLocation !== location || (coop.finished && !finished)) teamMap(location);
    for (const i of walls) if (Number.isInteger(i) && i>=0 && i<destroyedWalls.length && !destroyedWalls[i]) {
      destroyedWalls[i]=1;
      meshRevision++;
      drawFloorTile(i % MAP_COLS, Math.floor(i/MAP_COLS));
    }
    if (finished && !coop.finished) {
      showBanner('ПОБЕДА', 'КОМАНДА ОТБИЛА 5 ВОЛН');
    }
    coop.round = round;
    coop.finished = finished === true;
    coop.hostPaused = paused === true;
    for (const [p, values] of [[player, guest], [coop.peer, host]]) {
      p.networkX = values[0];
      p.networkY = values[1];
      [p.pieceId,p.weaponId,p.abilityId] = values.slice(4,7);
      teamStats.forEach((key,i) => { p[key] = clamp(Number(values[i+7]) || 0,0,500); });
      p.cooldowns[p.abilityId] = clamp(+values[7+teamStats.length] || 0,0,100);
      p.hp = clamp(values[2], 0, p.maxHp);
      p.angle = values[3];
    }
    enemies = foes.slice(0, 12).filter(e => point(e) && Object.prototype.hasOwnProperty.call(BLACK_SPRITES, e[2]) &&
      Number.isFinite(e[3]) && Number.isFinite(e[4]) && e[4] > 0).map(e => ({
      x: e[0], y: e[1], type: e[2], hp: e[3], maxHp: e[4], r: 7, phase: 0,
      telegraphAngle: Number.isFinite(e[5]) ? e[5] : 0, telegraph: Number.isFinite(e[6]) ? e[6] : 0,
    }));
    bullets = shots.slice(0, 300).filter(b => point(b) && Number.isFinite(b[3])).map(b => ({
      x: b[0], y: b[1], team: b[2] ? 'player' : 'enemy', r: clamp(b[3], 1, 6),
      vx: Number.isFinite(b[4])?b[4]:0, vy: Number.isFinite(b[5])?b[5]:0, color: b[2] ? '#ffeab0' : '#ff575e',
    }));
  }

  function tickCoop(dt) {
    coop.silent = (coop.silent || 0) + dt;
    if (coop.silent > 10 || lanBridge.state() !== 'connected') {
      stopCoop('Связь с напарником прервалась. Создайте комнату снова.');
      goToMenu();
      return false;
    }
    coop.inputAge += dt;
    let polled = 0;
    let wire;
    while (polled++ < 32 && (wire = lanBridge.poll())) {
      coop.silent = 0;
      try {
        const data = JSON.parse(wire);
        if (coop.role === 'guest') applyCoopSnapshot(data?.snapshot);
        else if (Array.isArray(data?.move) && data.move.length === 6 &&
                 data.move.slice(0, 3).every(Number.isFinite) && Number.isSafeInteger(data.move[5])) {
          const [x, y, angle, fire, sprint, seq] = data.move;
          coop.move = [clamp(x, -1, 1), clamp(y, -1, 1), angle % (2 * Math.PI), fire === true, sprint === true, seq];
          if (seq > coop.lastShot) coop.shotPending = true;
          coop.lastShot = seq;
          coop.remoteKit = data.kit;
          for (let i=0;i<3;i++) {
            const n = data.actions?.[i];
            if (Number.isSafeInteger(n) && n > coop.actions[i]) {
              coop.actions[i] = n;
              coop.pending.add(i);
            }
          }
          coop.inputAge = 0;
        }
      } catch {
        // Ignore incomplete or unrecognized packets.
      }
    }
    coop.pulse += dt;
    if (coop.pulse >= .055) {
      coop.pulse %= .055;
      lanBridge.send(JSON.stringify(coop.role === 'host' ? packCoop() : { move: coopGuestInput(), kit:coop.kit, actions:coop.actions }));
    }
    if (coop.role === 'guest') {
      for (const pawn of [player, coop.peer]) {
        if (Number.isFinite(pawn.networkX)) {
          pawn.x += (pawn.networkX - pawn.x) * Math.min(1, dt * 22);
          pawn.y += (pawn.networkY - pawn.y) * Math.min(1, dt * 22);
        }
      }
      camX = player.x;
      camY = player.y;
      updateHUD();
      refreshCoopHud();
      return false;
    }
    refreshCoopHud();
    if (state !== 'playing' || coop.finished) return false;
    if (!enemies.length) {
      coop.nextWave -= dt;
      if (coop.nextWave <= 0) { nextCoopWave(); coop.nextWave = 1.5; }
    }
    if (!coop.finished) updateCoopPeer(dt);
    return !coop.finished;
  }

  function openLanLobby() {
    if (survivalOverlay) survivalOverlay.classList.add('hidden');
    resetRtcLobbyUi();
    document.getElementById('teamKit').textContent = 'Режим 2 игроков: ' +
      [PIECE_MAP[selectedMask].name, (WEAPON_MAP[selectedWeapon] || PIECE_MAP[selectedWeapon]).name, ABILITY_MAP[selectedAbility].name].join(' · ') +
      '. Карта и улучшения команды — у ведущего. Карта: ' + LOCATION_MAP[startLocation].name;
    lanOverlay.classList.remove('hidden');
    lanStatus.textContent = window.ChessLan
      ? 'Выбери локальный режим, WebRTC-код или Wi-Fi.'
      : 'В браузере доступны «Локально (2 игрока)» и WebRTC по коду приглашения.';
    document.getElementById('hostLanBtn').disabled = !window.ChessLan;
    for (const el of document.getElementById('lanJoinForm').elements) el.disabled = !window.ChessLan;
  }
  const survivalCoopBtn = document.getElementById('survivalCoopBtn');
  if (survivalCoopBtn) survivalCoopBtn.onclick = openLanLobby;
  document.getElementById('lanMenuBtn').onclick = openLanLobby;
  document.getElementById('closeLanBtn').onclick = closeLanLobby;
  document.getElementById('hostLanBtn').onclick = () => {
    if (!lanBridge) return;
    const code = lanBridge.host();
    lanLobby = { role: 'host' };
    const addresses = lanBridge.addresses();
    lanStatus.textContent = 'Код ' + code + (addresses ? ' · IP ' + addresses : ' · Подключи Wi-Fi или включи точку доступа');
  };
  document.getElementById('lanJoinForm').onsubmit = event => {
    event.preventDefault();
    if (!lanBridge) return;
    lanBridge.join(document.getElementById('lanAddress').value.trim(), document.getElementById('lanCode').value.trim());
    lanLobby = { role: 'guest' };
    lanStatus.textContent = 'Подключаюсь к ведущему…';
  };
  if (lanBridge && window.ChessLan) setInterval(pollLanLobby, 200);

  const savedLoadout = loadSaveData(CUSTOM_KEY);
  if (savedLoadout) {
    restoreLoadout(savedLoadout.mask, savedLoadout.weapon, savedLoadout.ability);
    if (LOCATIONS.some(loc => loc.id === savedLoadout.startLocation)) startLocation = savedLoadout.startLocation;
  }
  const savedCampaign=loadSaveData();
  if (savedCampaign?.selectedMask && !savedCampaign.storyComplete) {
    restoreLoadout(savedCampaign.selectedMask,savedCampaign.selectedWeapon,savedCampaign.selectedAbility);
  }
  syncContinueBtn();
  buildUI();
  resize();
  requestAnimationFrame(loop);
  window.addEventListener('liveupdate', () => {
    reloadPending = true;
    applyBrowserUpdate();
  });
  window.setInterval(applyBrowserUpdate, 1000);
  if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol)) {
    const workers = navigator.serviceWorker;
    let controller = workers.controller;

    workers.addEventListener('controllerchange', () => {
      if (controller && workers.controller && controller !== workers.controller) reloadPending = true;
      controller = workers.controller;
      applyBrowserUpdate();
    });
    workers.register('./sw.js', {updateViaCache: 'none'}).then(registration => {
      const check = () => {
        if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
      };
      window.setInterval(check, 5 * 60 * 1000);
      window.addEventListener('online', check);
      document.addEventListener('visibilitychange', check);
    }).catch(() => {});
  }
})();
