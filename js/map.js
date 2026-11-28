/* ============================================================
   Joint Pickle Office — 픽셀 오피스 맵 렌더러
   외부 이미지 없이 캔버스 사각형만으로 그리는 도트 아트.
   window.OfficeMap 으로 내보낸다.
   ============================================================ */
(function () {
  'use strict';

  const TILE = 16, COLS = 44, ROWS = 30;
  const W = COLS * TILE, H = ROWS * TILE;
  const TOP_WALL = 3;                    // 위쪽 벽 두께(타일)

  /* ---------------- 팔레트 ---------------- */
  const P = {
    wallDark: '#1b1630',
    wall: '#2e2748',
    wallHi: '#3b3260',
    wallLine: '#271f3f',
    base: '#453a72',
    baseHi: '#57498c',
    floor1: '#4b3628',
    floor2: '#543d2c',
    floor3: '#43301f',
    floorLine: '#3a2a1c',
    wood: '#8a5f3c',
    woodHi: '#a5744a',
    woodDark: '#5a3b23',
    metal: '#8d95a8',
    metalDark: '#5c6376',
    metalHi: '#b4bccd',
    screen: '#0d1a2e',
    glow: '#67e8f9',
    leaf: '#3f8b52',
    leafHi: '#5cb86b',
    leafDark: '#2a6440',
    pot: '#b5714f',
    potHi: '#cf8a63',
    potDark: '#8a5238',
    paper: '#e9e3d5',
    ink: '#2a2a3a',
    sofa: '#6d5590',
    sofaHi: '#856aa8',
    sofaDark: '#54406f',
    card: '#b08a5c',
    cardHi: '#c9a473',
    cardDark: '#8a6a44'
  };

  /* ---------------- 구역 ---------------- */
  const ZONES = [
    {
      id: 'work', name: '개인 워크스테이션', en: 'WORKSTATIONS',
      x: 2, y: 4, w: 19, h: 10,
      rug: '#25384e', rugHi: '#33506e', pat: 'stripe',
      status: '업무 중', emoji: '💻', tint: '#7fb2e6'
    },
    {
      id: 'meet', name: '작전 회의실', en: 'MEETING ROOM',
      x: 25, y: 4, w: 17, h: 10,
      rug: '#20443c', rugHi: '#2f6156', pat: 'grid',
      status: '회의 중', emoji: '🗣️', tint: '#7fd6c2'
    },
    {
      id: 'archive', name: '자료실 아카이브', en: 'ARCHIVE',
      x: 2, y: 17, w: 19, h: 11,
      rug: '#453b2b', rugHi: '#5d5137', pat: 'dots',
      status: '자료 정리 중', emoji: '📚', tint: '#e0c98a'
    },
    {
      id: 'lounge', name: '카페 라운지', en: 'LOUNGE',
      x: 25, y: 17, w: 17, h: 11,
      rug: '#43283a', rugHi: '#5c3a50', pat: 'checker',
      status: '휴식 중', emoji: '☕', tint: '#e69ab0'
    }
  ];

  /* ---------------- 캐릭터 프리셋 ---------------- */
  const PRESETS = [
    {
      id: 'sure', name: '슈어', acc: 'antenna', top: 8,
      skin: '#ffd9b8', skinShade: '#e8b994', hair: '#3b2a68', hairShade: '#251a48',
      shirt: '#8b5cf6', shirtShade: '#6938d8', pants: '#2f2a4d', shoes: '#1b1630',
      accent: '#d8c9ff', eye: '#241a45', blush: 'rgba(255,140,170,0.6)'
    },
    {
      id: 'coco', name: '코코', acc: 'cat', top: 4,
      skin: '#ffd3ae', skinShade: '#e5b58e', hair: '#6b4429', hairShade: '#4a2d19',
      shirt: '#e0876a', shirtShade: '#c26a4f', pants: '#46332a', shoes: '#231a14',
      accent: '#ffd2a8', eye: '#3b2416', blush: 'rgba(255,140,120,0.55)'
    },
    {
      id: 'luna', name: '루나', acc: 'glasses', top: 2,
      skin: '#ffd9c0', skinShade: '#e7bda3', hair: '#232a4d', hairShade: '#141a35',
      shirt: '#5b7cfa', shirtShade: '#3f5bd6', pants: '#2b3157', shoes: '#161a2e',
      accent: '#c3d4ff', eye: '#1a1f38', blush: 'rgba(255,150,180,0.5)'
    },
    {
      id: 'momo', name: '모모', acc: 'bow', top: 4,
      skin: '#ffdcc4', skinShade: '#e9bfa4', hair: '#7a3055', hairShade: '#571f3b',
      shirt: '#f9a8d4', shirtShade: '#e07aa8', pants: '#4a2f45', shoes: '#241021',
      accent: '#ffd9ec', eye: '#3d1d31', blush: 'rgba(255,120,170,0.6)'
    },
    {
      id: 'toto', name: '토토', acc: 'headset', top: 3,
      skin: '#ffd6b0', skinShade: '#e5b990', hair: '#1f4d3f', hairShade: '#123329',
      shirt: '#4ade80', shirtShade: '#2fb864', pants: '#24443a', shoes: '#11221c',
      accent: '#d6fbe8', eye: '#143027', blush: 'rgba(255,160,150,0.45)'
    },
    {
      id: 'haru', name: '하루', acc: 'cap', top: 4,
      skin: '#ffdcc0', skinShade: '#e8bfa2', hair: '#1e3a5f', hairShade: '#12253d',
      shirt: '#7dd3fc', shirtShade: '#4facd8', pants: '#22384f', shoes: '#0f1d2a',
      accent: '#eaf9ff', eye: '#123047', blush: 'rgba(255,150,160,0.45)'
    },
    {
      id: 'sol', name: '솔', acc: 'crown', top: 6,
      skin: '#f7cfa4', skinShade: '#dcb082', hair: '#4a3410', hairShade: '#2f2108',
      shirt: '#fcd34d', shirtShade: '#deb02f', pants: '#4a3a1a', shoes: '#2a2008',
      accent: '#fff3c4', eye: '#2e2308', blush: 'rgba(255,140,120,0.5)'
    },
    {
      id: 'mocha', name: '모카', acc: 'beanie', top: 5,
      skin: '#e9c19d', skinShade: '#cf9f78', hair: '#3c2b20', hairShade: '#241a12',
      shirt: '#c9a27e', shirtShade: '#a87f5c', pants: '#3a2f28', shoes: '#241c17',
      accent: '#f0dcc8', eye: '#2a1e16', blush: 'rgba(230,140,120,0.45)'
    }
  ];
  const PRESET_MAP = {};
  PRESETS.forEach(function (p) { PRESET_MAP[p.id] = p; });

  /* ---------------- 충돌 그리드 ---------------- */
  const SOLID = new Uint8Array(COLS * ROWS);

  function mark(tx, ty, tw, th) {
    for (var y = ty; y < ty + th; y++) {
      for (var x = tx; x < tx + tw; x++) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        SOLID[y * COLS + x] = 1;
      }
    }
  }

  function isSolid(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    return SOLID[ty * COLS + tx] === 1;
  }

  function walkable(tx, ty) {
    if (tx < 1 || ty < TOP_WALL || tx > COLS - 2 || ty > ROWS - 2) return false;
    return !isSolid(tx, ty);
  }

  function zoneAtTile(tx, ty) {
    for (var i = 0; i < ZONES.length; i++) {
      var z = ZONES[i];
      if (tx >= z.x && tx < z.x + z.w && ty >= z.y && ty < z.y + z.h) return z;
    }
    return null;
  }

  /* ---------------- 기본 그리기 헬퍼 ---------------- */
  function r(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function shadow(c, x, y, w, h, a) {
    r(c, x, y, w, h, 'rgba(0,0,0,' + (a == null ? 0.22 : a) + ')');
  }

  /* ---------------- 벽 / 창 ---------------- */
  function drawWalls(c) {
    const botY = (ROWS - 1) * TILE;      // 464
    const sideW = TILE;
    const rightX = (COLS - 1) * TILE;    // 688

    r(c, 0, 0, W, H, P.wallDark);

    /* 위 벽 */
    r(c, 0, 0, W, TOP_WALL * TILE, P.wall);
    r(c, 0, 0, W, 10, P.wallDark);
    r(c, 0, 10, W, 2, P.wallHi);
    for (var x = 0; x < W; x += 32) {
      r(c, x, 12, 1, TOP_WALL * TILE - 20, 'rgba(0,0,0,0.14)');
    }
    r(c, 0, TOP_WALL * TILE - 9, W, 9, P.base);
    r(c, 0, TOP_WALL * TILE - 9, W, 2, P.baseHi);
    r(c, 0, TOP_WALL * TILE - 2, W, 2, 'rgba(0,0,0,0.32)');

    /* 왼쪽 벽 */
    r(c, 0, TOP_WALL * TILE, sideW, botY - TOP_WALL * TILE, P.wall);
    for (var y = TOP_WALL * TILE; y < botY; y += 32) {
      r(c, sideW - 1, y, 1, 32, 'rgba(0,0,0,0.14)');
    }
    r(c, sideW - 4, TOP_WALL * TILE, 4, botY - TOP_WALL * TILE, P.base);
    r(c, sideW - 4, TOP_WALL * TILE, 2, botY - TOP_WALL * TILE, P.baseHi);

    /* 오른쪽 벽 */
    r(c, rightX, TOP_WALL * TILE, sideW, botY - TOP_WALL * TILE, P.wall);
    for (var y2 = TOP_WALL * TILE; y2 < botY; y2 += 32) {
      r(c, rightX, y2, 1, 32, 'rgba(0,0,0,0.14)');
    }
    r(c, rightX, TOP_WALL * TILE, 4, botY - TOP_WALL * TILE, P.base);
    r(c, rightX, TOP_WALL * TILE, 2, botY - TOP_WALL * TILE, P.baseHi);

    /* 아래 벽 */
    r(c, 0, botY, W, H - botY, P.wall);
    r(c, 0, botY, W, 5, P.base);
    r(c, 0, botY, W, 2, P.baseHi);
    r(c, 0, botY + 5, W, 1, 'rgba(0,0,0,0.28)');
  }

  function drawWindow(c, tx, tw) {
    var x = tx * TILE, y = 12, w = tw * TILE, h = 28;
    r(c, x - 3, y - 3, w + 6, h + 6, '#171228');
    r(c, x, y, w, h, '#1e3450');
    r(c, x, y, w, 9, '#28445f');
    r(c, x, y + 9, w, 9, '#213a54');
    r(c, x, y + 18, w, h - 18, '#1b3048');
    var stars = [[5, 4], [13, 10], [24, 6], [35, 12], [46, 5], [56, 11], [63, 3]];
    for (var i = 0; i < stars.length; i++) {
      if (stars[i][0] < w - 2) r(c, x + stars[i][0], y + stars[i][1], 1, 1, '#cfe9ff');
    }
    if (w >= 56) {
      r(c, x + w - 20, y + 4, 8, 8, '#f6f2da');
      r(c, x + w - 17, y + 2, 6, 3, '#233c58');
      r(c, x + w - 19, y + 6, 2, 2, '#e6e0c4');
    }
    /* 창틀 */
    r(c, x + (w >> 1) - 1, y, 2, h, '#2b2447');
    for (var m = 1; m < tw; m++) {
      if (m * TILE === (w >> 1)) continue;
      r(c, x + m * TILE - 1, y, 2, h, '#312a52');
    }
    r(c, x, y + (h >> 1) - 1, w, 2, '#312a52');
    /* 유리 반사 */
    r(c, x + 2, y + 2, 3, h - 6, 'rgba(255,255,255,0.06)');
    /* 창턱 */
    r(c, x - 4, y + h + 1, w + 8, 4, '#544a86');
    r(c, x - 4, y + h + 1, w + 8, 1, '#6b5fa3');
  }

  function drawWallArt(c, tx) {
    var x = tx * TILE, y = 12;
    r(c, x, y, 28, 22, '#c9a86a');
    r(c, x + 2, y + 2, 24, 18, '#243a5c');
    r(c, x + 3, y + 11, 22, 8, '#3d5a86');
    r(c, x + 11, y + 5, 6, 6, '#ffd88a');
    r(c, x + 3, y + 15, 22, 2, '#8a6a9a');
    r(c, x, y, 28, 1, '#e3c48a');
  }

  function drawClock(c, tx) {
    var x = tx * TILE, y = 14;
    r(c, x, y, 14, 14, '#3a3160');
    r(c, x + 1, y + 1, 12, 12, '#e8e3f5');
    r(c, x + 2, y + 2, 10, 10, '#fbf9ff');
    r(c, x + 6, y + 4, 2, 4, '#3a3160');   /* 시침 */
    r(c, x + 7, y + 7, 4, 2, '#6b5fa3');   /* 분침 */
  }

  function drawHangingPlant(c, tx) {
    var x = tx * TILE, y = 10;
    r(c, x + 7, y, 1, 8, '#8a7a5a');
    r(c, x + 3, y + 8, 10, 6, P.potDark);
    r(c, x + 3, y + 8, 10, 2, P.pot);
    r(c, x + 1, y + 12, 4, 4, P.leaf);
    r(c, x + 11, y + 12, 4, 4, P.leafDark);
    r(c, x + 4, y + 14, 8, 4, P.leafHi);
  }

  /* ---------------- 바닥 ---------------- */
  function drawFloor(c) {
    var top = TOP_WALL * TILE, bot = (ROWS - 1) * TILE;
    for (var y = top; y < bot; y += TILE) {
      for (var x = TILE; x < (COLS - 1) * TILE; x += TILE) {
        var n = ((x / TILE) * 7 + (y / TILE) * 13) % 3;
        r(c, x, y, TILE, TILE, n === 0 ? P.floor1 : (n === 1 ? P.floor2 : P.floor3));
      }
    }
    /* 마루 이음선 */
    for (var yy = top; yy < bot; yy += TILE) {
      r(c, TILE, yy + TILE - 1, (COLS - 2) * TILE, 1, P.floorLine);
      var off = (((yy / TILE) % 2) * 32) | 0;
      for (var xx = TILE + off; xx < (COLS - 1) * TILE; xx += 64) {
        r(c, xx, yy, 1, TILE - 1, 'rgba(0,0,0,0.10)');
      }
    }
    /* 벽 그늘 */
    var g = c.createLinearGradient(0, top, 0, top + 26);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(TILE, top, (COLS - 2) * TILE, 26);

    var g2 = c.createLinearGradient(TILE, 0, TILE + 22, 0);
    g2.addColorStop(0, 'rgba(0,0,0,0.28)');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2;
    c.fillRect(TILE, top, 22, bot - top);

    var g3 = c.createLinearGradient((COLS - 1) * TILE, 0, (COLS - 1) * TILE - 22, 0);
    g3.addColorStop(0, 'rgba(0,0,0,0.24)');
    g3.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g3;
    c.fillRect((COLS - 1) * TILE - 22, top, 22, bot - top);
  }

  function drawRug(c, z) {
    var x = z.x * TILE, y = z.y * TILE, w = z.w * TILE, h = z.h * TILE;
    shadow(c, x + 4, y + 6, w - 8, h - 8, 0.20);
    r(c, x, y, w - 6, h - 6, z.rug);
    /* 테두리 */
    r(c, x + 4, y + 4, w - 14, 2, z.rugHi);
    r(c, x + 4, y + h - 10, w - 14, 2, z.rugHi);
    r(c, x + 4, y + 4, 2, h - 14, z.rugHi);
    r(c, x + w - 12, y + 4, 2, h - 14, z.rugHi);

    var i;
    if (z.pat === 'stripe') {
      for (i = 12; i < w - 20; i += 14) {
        r(c, x + i, y + 10, 5, h - 26, 'rgba(255,255,255,0.035)');
      }
    } else if (z.pat === 'grid') {
      for (i = 10; i < w - 14; i += 16) r(c, x + i, y + 10, 1, h - 26, 'rgba(255,255,255,0.05)');
      for (i = 10; i < h - 14; i += 16) r(c, x + 10, y + i, w - 26, 1, 'rgba(255,255,255,0.05)');
    } else if (z.pat === 'dots') {
      for (var dy = 12; dy < h - 16; dy += 14) {
        for (var dx = 12; dx < w - 16; dx += 14) {
          r(c, x + dx, y + dy, 2, 2, 'rgba(255,255,255,0.055)');
        }
      }
    } else if (z.pat === 'checker') {
      for (var cy = 8; cy < h - 14; cy += 16) {
        for (var cx = 8; cx < w - 14; cx += 16) {
          if (((cx / 16) + (cy / 16)) % 2 === 0) {
            r(c, x + cx, y + cy, 8, 8, 'rgba(255,255,255,0.035)');
          }
        }
      }
    }
    /* 러그 술 */
    for (var f = 8; f < w - 16; f += 6) {
      r(c, x + f, y + h - 4, 3, 3, z.rugHi);
    }
  }

  /* ---------------- 가구 ---------------- */
  function drawDesk(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 11, 44, 5, 0.22);
    r(c, x, y + 2, 48, 9, P.woodDark);
    r(c, x, y, 48, 8, P.wood);
    r(c, x, y, 48, 2, P.woodHi);
    r(c, x + 1, y + 9, 3, 5, P.woodDark);
    r(c, x + 44, y + 9, 3, 5, P.woodDark);
    /* 모니터 받침 */
    r(c, x + 22, y + 1, 5, 3, '#2b3247');
    r(c, x + 17, y + 3, 15, 2, '#3a4260');
    /* 모니터 */
    r(c, x + 14, y - 12, 20, 14, '#232a3d');
    r(c, x + 15, y - 11, 18, 11, P.screen);
    r(c, x + 17, y - 9, 9, 1, '#67e8f9');
    r(c, x + 17, y - 7, 12, 1, '#4f7fd6');
    r(c, x + 17, y - 5, 7, 1, '#94a3c8');
    r(c, x + 17, y - 3, 10, 1, '#67e8f9');
    r(c, x + 15, y - 11, 3, 11, 'rgba(255,255,255,0.06)');
    /* 키보드 */
    r(c, x + 16, y + 3, 15, 4, '#d7dcea');
    r(c, x + 16, y + 3, 15, 1, '#f2f5fb');
    r(c, x + 17, y + 5, 13, 1, '#a9b2c8');
    /* 머그컵 */
    r(c, x + 34, y + 2, 4, 4, '#e0e6f2');
    r(c, x + 38, y + 3, 2, 2, '#e0e6f2');
    r(c, x + 35, y + 3, 2, 2, '#6b4a2f');
    /* 서류 */
    r(c, x + 6, y + 3, 8, 5, P.paper);
    r(c, x + 7, y + 4, 6, 1, '#b9b2a0');
    r(c, x + 7, y + 6, 4, 1, '#b9b2a0');
  }

  function drawDeskSmall(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 11, 28, 5, 0.2);
    r(c, x, y + 2, 32, 9, P.woodDark);
    r(c, x, y, 32, 8, P.wood);
    r(c, x, y, 32, 2, P.woodHi);
    r(c, x + 1, y + 9, 3, 5, P.woodDark);
    r(c, x + 28, y + 9, 3, 5, P.woodDark);
    r(c, x + 6, y - 8, 18, 11, '#232a3d');
    r(c, x + 7, y - 7, 16, 8, P.screen);
    r(c, x + 9, y - 5, 7, 1, '#67e8f9');
    r(c, x + 9, y - 3, 10, 1, '#4f7fd6');
    r(c, x + 12, y + 1, 6, 2, '#2b3247');
    r(c, x + 2, y + 3, 6, 4, P.paper);
  }

  function drawChair(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 12, 12, 3, 0.2);
    r(c, x + 3, y + 1, 10, 9, '#39456b');
    r(c, x + 3, y + 1, 10, 2, '#4d5c8a');
    r(c, x + 2, y + 9, 12, 4, '#2c3654');
    r(c, x + 2, y + 9, 12, 1, '#3d4a70');
    r(c, x + 3, y + 13, 2, 2, '#1c2338');
    r(c, x + 11, y + 13, 2, 2, '#1c2338');
  }

  function drawPlant(c, tx, ty) {
    var x = (tx * TILE) | 0, y = (ty * TILE) | 0;
    shadow(c, x + 8, y + 14, 12, 4, 0.22);
    r(c, x + 3, y + 9, 10, 6, P.potDark);
    r(c, x + 3, y + 9, 10, 4, P.pot);
    r(c, x + 3, y + 9, 10, 1, P.potHi);
    r(c, x + 2, y + 3, 6, 7, P.leafDark);
    r(c, x + 9, y + 2, 6, 8, P.leafDark);
    r(c, x + 5, y, 7, 6, P.leafDark);
    r(c, x + 3, y + 4, 4, 5, P.leaf);
    r(c, x + 10, y + 3, 4, 6, P.leaf);
    r(c, x + 6, y + 1, 5, 4, P.leaf);
    r(c, x + 4, y + 5, 2, 2, P.leafHi);
    r(c, x + 11, y + 4, 2, 2, P.leafHi);
    r(c, x + 7, y + 2, 2, 2, P.leafHi);
  }

  function drawBigPlant(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 8, y + 15, 14, 4, 0.24);
    r(c, x + 2, y + 9, 12, 7, P.potDark);
    r(c, x + 2, y + 9, 12, 4, P.pot);
    r(c, x + 2, y + 9, 12, 1, P.potHi);
    r(c, x + 1, y + 1, 6, 9, P.leafDark);
    r(c, x + 9, y, 6, 10, P.leafDark);
    r(c, x + 5, y - 2, 6, 8, P.leafDark);
    r(c, x + 2, y + 2, 4, 7, P.leaf);
    r(c, x + 10, y + 1, 4, 8, P.leaf);
    r(c, x + 6, y - 1, 4, 6, P.leaf);
    r(c, x + 3, y + 3, 2, 3, P.leafHi);
    r(c, x + 11, y + 2, 2, 3, P.leafHi);
    r(c, x + 7, y, 2, 3, P.leafHi);
  }

  function drawShelf(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE, w = 32, h = 48;
    shadow(c, x + 2, y + h - 2, w - 4, 5, 0.24);
    r(c, x, y, w, h, P.woodDark);
    r(c, x + 2, y + 2, w - 4, h - 4, '#3a2919');
    var cols = ['#c65f5f', '#5f8ec6', '#c6a55f', '#5fc6a0', '#a05fc6', '#c67a5f', '#8fb0e0'];
    for (var row = 0; row < 3; row++) {
      var by = y + 5 + row * 15;
      var bx = x + 4, i = row * 3;
      while (bx < x + w - 6) {
        var bw = 3 + ((i * 7) % 2);
        var bh = 9 + ((i * 5) % 4);
        r(c, bx, by + (11 - bh), bw, bh, cols[(i + row) % cols.length]);
        r(c, bx, by + (11 - bh), 1, bh, 'rgba(255,255,255,0.16)');
        bx += bw + 1;
        i++;
      }
      r(c, x + 2, by + 11, w - 4, 2, P.wood);
      r(c, x + 2, by + 11, w - 4, 1, P.woodHi);
    }
    r(c, x, y, w, 2, P.wood);
  }

  function drawShelfSmall(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE, w = 32, h = 32;
    shadow(c, x + 2, y + h - 2, w - 4, 4, 0.22);
    r(c, x, y, w, h, P.woodDark);
    r(c, x + 2, y + 2, w - 4, h - 4, '#3a2919');
    var cols = ['#c65f5f', '#5f8ec6', '#5fc6a0', '#c6a55f'];
    for (var row = 0; row < 2; row++) {
      var by = y + 5 + row * 15;
      var bx = x + 4, i = row * 2;
      while (bx < x + w - 6) {
        var bw = 3 + ((i * 5) % 2);
        r(c, bx, by + 2, bw, 9, cols[(i + row) % cols.length]);
        bx += bw + 1;
        i++;
      }
      r(c, x + 2, by + 11, w - 4, 2, P.wood);
    }
    r(c, x, y, w, 2, P.wood);
  }

  function drawCabinet(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 28, 13, 4, 0.22);
    r(c, x + 1, y, 14, 30, '#6f7890');
    r(c, x + 1, y, 14, 2, '#8d95a8');
    r(c, x + 2, y + 3, 12, 11, '#8790a8');
    r(c, x + 2, y + 16, 12, 11, '#8790a8');
    r(c, x + 6, y + 8, 4, 2, '#59617a');
    r(c, x + 6, y + 21, 4, 2, '#59617a');
    r(c, x + 1, y, 1, 30, 'rgba(0,0,0,0.18)');
  }

  function drawBoxes(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 14, 13, 3, 0.22);
    r(c, x + 1, y + 2, 14, 13, P.cardDark);
    r(c, x + 1, y + 2, 14, 11, P.card);
    r(c, x + 1, y + 2, 14, 2, P.cardHi);
    r(c, x + 6, y + 2, 4, 11, '#e8d8b8');
    r(c, x + 1, y + 7, 14, 1, 'rgba(0,0,0,0.15)');
  }

  function drawBoxStack(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 14, 26, 3, 0.22);
    r(c, x + 1, y + 6, 13, 9, P.card);
    r(c, x + 1, y + 6, 13, 1, P.cardHi);
    r(c, x + 5, y + 6, 3, 9, '#e8d8b8');
    r(c, x + 14, y + 7, 12, 8, P.cardDark);
    r(c, x + 14, y + 7, 12, 1, P.card);
    r(c, x + 4, y - 2, 13, 8, P.card);
    r(c, x + 4, y - 2, 13, 1, P.cardHi);
    r(c, x + 8, y - 2, 3, 8, '#e8d8b8');
  }

  function drawCart(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 14, 26, 3, 0.22);
    r(c, x + 1, y + 8, 30, 6, P.metalDark);
    r(c, x + 1, y + 8, 30, 2, P.metal);
    r(c, x + 3, y + 2, 10, 7, P.card);
    r(c, x + 14, y + 3, 9, 6, P.cardDark);
    r(c, x + 4, y + 14, 3, 3, '#2c3448');
    r(c, x + 25, y + 14, 3, 3, '#2c3448');
    r(c, x + 30, y + 3, 2, 6, P.metal);
  }

  function drawWhiteboard(c, tx, tw) {
    var x = tx * TILE, y = 10, w = tw * TILE, h = 30;
    shadow(c, x + 2, y + 3, w, h, 0.3);
    r(c, x, y, w, h, '#cfc9bd');
    r(c, x + 2, y + 2, w - 4, h - 4, '#f4f2e8');
    r(c, x + 6, y + 7, 28, 2, '#7f8cff');
    r(c, x + 6, y + 13, 20, 2, '#7f8cff');
    r(c, x + 6, y + 19, 24, 2, '#e0867b');
    r(c, x + 6, y + 23, 14, 1, '#9aa1ae');
    r(c, x + w - 46, y + 6, 12, 12, '#ffe27a');
    r(c, x + w - 31, y + 7, 12, 12, '#ffb3c8');
    r(c, x + w - 44, y + 20, 12, 9, '#a8e6a1');
    r(c, x + 6, y + h - 1, w - 12, 3, '#9aa1ae');
    r(c, x + 8, y + h - 3, 12, 2, '#6d7684');
  }

  function drawTable(c, tx, ty, tw, th) {
    var x = tx * TILE, y = ty * TILE, w = tw * TILE, h = th * TILE;
    shadow(c, x + 4, y + h - 3, w - 8, 5, 0.24);
    r(c, x, y + 3, w, h - 6, P.woodDark);
    r(c, x, y, w, h - 8, P.wood);
    r(c, x, y, w, 3, P.woodHi);
    r(c, x + 4, y + h - 6, 5, 6, P.woodDark);
    r(c, x + w - 9, y + h - 6, 5, 6, P.woodDark);
    /* 노트북 4대 */
    for (var i = 0; i < 4; i++) {
      var lx = x + 12 + i * 28;
      r(c, lx, y + 4, 14, 10, '#2b3247');
      r(c, lx + 1, y + 5, 12, 7, '#132138');
      r(c, lx + 2, y + 6, 7, 1, '#67e8f9');
      r(c, lx + 2, y + 8, 5, 1, '#4f7fd6');
      r(c, lx, y + 13, 14, 2, '#8d95a8');
      r(c, lx, y + 13, 14, 1, '#b4bccd');
    }
    /* 서류와 컵 */
    r(c, x + w - 26, y + 18, 12, 9, P.paper);
    r(c, x + w - 24, y + 20, 8, 1, '#b9b2a0');
    r(c, x + w - 24, y + 22, 6, 1, '#b9b2a0');
    r(c, x + 8, y + 19, 5, 5, '#e0e6f2');
    r(c, x + 13, y + 20, 2, 2, '#e0e6f2');
    r(c, x + 9, y + 20, 3, 3, '#6b4a2f');
    /* 화분 */
    r(c, x + w / 2 - 3, y + 21, 6, 6, P.pot);
    r(c, x + w / 2 - 3, y + 21, 6, 1, P.potHi);
    r(c, x + w / 2 - 2, y + 17, 4, 4, P.leaf);
  }

  function drawCounter(c, tx, ty, tw) {
    var x = tx * TILE, y = ty * TILE, w = tw * TILE;
    shadow(c, x + 2, y + 12, w - 4, 5, 0.24);
    r(c, x, y + 4, w, 10, '#463a6b');
    r(c, x, y + 4, w, 2, '#5f4f92');
    r(c, x + 2, y + 7, 12, 5, '#3a2f5a');
    r(c, x + 16, y + 7, 12, 5, '#3a2f5a');
    r(c, x + 30, y + 7, 12, 5, '#3a2f5a');
    r(c, x - 2, y + 1, w + 4, 5, '#d8d2c4');
    r(c, x - 2, y + 1, w + 4, 1, '#f2eee2');
    /* 에스프레소 머신 */
    r(c, x + 8, y - 9, 20, 12, P.metalDark);
    r(c, x + 9, y - 8, 18, 8, P.metal);
    r(c, x + 11, y - 6, 10, 4, '#e8edf6');
    r(c, x + 14, y + 2, 5, 4, P.metalDark);
    r(c, x + 12, y + 5, 9, 2, P.metalDark);
    r(c, x + 17, y - 13, 2, 4, 'rgba(255,255,255,0.22)');
    r(c, x + 15, y - 16, 2, 3, 'rgba(255,255,255,0.14)');
    /* 컵 */
    for (var i = 0; i < 4; i++) {
      r(c, x + w - 26 + i * 6, y - 2, 4, 4, '#eef2f8');
      r(c, x + w - 26 + i * 6, y - 2, 4, 1, '#ffffff');
    }
    /* 싱크 */
    r(c, x + w - 12, y + 2, 9, 3, '#7d8896');
    r(c, x + w - 11, y + 3, 7, 1, '#5c6376');
  }

  function drawSofa(c, tx, ty, tw) {
    var x = tx * TILE, y = ty * TILE, w = tw * TILE, h = 32;
    shadow(c, x + 2, y + h - 3, w - 4, 5, 0.26);
    r(c, x, y, w, 19, P.sofa);
    r(c, x, y, w, 3, P.sofaHi);
    r(c, x + 2, y + 17, w - 4, 11, '#7d63a3');
    r(c, x + 2, y + 17, w - 4, 2, '#957bc0');
    for (var i = 1; i < tw; i++) r(c, x + i * TILE, y + 17, 1, 11, 'rgba(0,0,0,0.16)');
    r(c, x - 1, y + 5, 5, 23, P.sofaDark);
    r(c, x + w - 4, y + 5, 5, 23, P.sofaDark);
    r(c, x - 1, y + 5, 5, 2, P.sofa);
    r(c, x + w - 4, y + 5, 5, 2, P.sofa);
    r(c, x + 3, y + h - 3, 3, 3, '#3a2b4a');
    r(c, x + w - 6, y + h - 3, 3, 3, '#3a2b4a');
    /* 쿠션 */
    r(c, x + 8, y + 8, 10, 8, '#f4a6c0');
    r(c, x + 8, y + 8, 10, 2, '#ffc2d6');
    r(c, x + w - 20, y + 9, 9, 7, '#a6d6f4');
    r(c, x + w - 20, y + 9, 9, 2, '#c6e8ff');
  }

  function drawArmchair(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 13, 13, 3, 0.22);
    r(c, x + 2, y, 12, 12, '#6d5590');
    r(c, x + 3, y + 6, 10, 7, '#7d63a3');
    r(c, x + 3, y + 6, 10, 1, '#957bc0');
    r(c, x + 1, y + 4, 3, 9, '#54406f');
    r(c, x + 12, y + 4, 3, 9, '#54406f');
    r(c, x + 3, y + 13, 2, 2, '#3a2b4a');
    r(c, x + 11, y + 13, 2, 2, '#3a2b4a');
  }

  function drawCoffeeTable(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 12, 28, 4, 0.22);
    r(c, x, y + 2, 32, 7, P.woodDark);
    r(c, x, y, 32, 6, P.wood);
    r(c, x, y, 32, 2, P.woodHi);
    r(c, x + 2, y + 8, 3, 5, P.woodDark);
    r(c, x + 27, y + 8, 3, 5, P.woodDark);
    r(c, x + 4, y + 2, 10, 4, '#d9d3c4');
    r(c, x + 5, y + 3, 8, 1, '#a89e8a');
    r(c, x + 17, y + 1, 5, 4, '#e8eef8');
    r(c, x + 18, y + 2, 3, 2, '#6b4a2f');
  }

  function drawLamp(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    r(c, x + 7, y + 4, 2, 11, '#8d95a8');
    r(c, x + 3, y + 14, 10, 2, '#5c6376');
    r(c, x + 2, y, 12, 5, '#f4e2a8');
    r(c, x + 3, y + 1, 10, 3, '#fff3c4');
    r(c, x + 1, y + 5, 14, 1, '#c9a86a');
  }

  function drawBeanbag(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 2, y + 13, 13, 3, 0.2);
    r(c, x + 1, y + 4, 14, 10, '#b4544f');
    r(c, x + 2, y + 3, 12, 3, '#c96a63');
    r(c, x + 3, y + 6, 10, 6, '#a14642');
    r(c, x + 1, y + 13, 14, 1, '#7d332f');
  }

  function drawPrinter(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 1, y + 13, 14, 3, 0.22);
    r(c, x + 1, y + 3, 14, 12, '#59617a');
    r(c, x + 1, y + 3, 14, 2, '#7b849c');
    r(c, x + 3, y + 1, 10, 3, '#c9cfdb');
    r(c, x + 3, y + 7, 10, 2, '#2c3448');
    r(c, x + 4, y + 11, 8, 3, P.paper);
  }

  function drawCooler(c, tx, ty) {
    var x = tx * TILE, y = ty * TILE;
    shadow(c, x + 3, y + 14, 11, 3, 0.22);
    r(c, x + 4, y - 4, 8, 10, '#9fd8ea');
    r(c, x + 5, y - 3, 6, 7, '#c6ecf7');
    r(c, x + 3, y + 6, 10, 9, '#cfd6e6');
    r(c, x + 3, y + 6, 10, 2, '#e8edf6');
    r(c, x + 6, y + 10, 4, 2, '#6b7a92');
    r(c, x + 6, y + 10, 2, 2, '#2b3247');
  }

  /* ---------------- 캐릭터 ---------------- */
  function drawCharacter(c, cx, feetY, ps, frame, opts) {
    opts = opts || {};
    var walking = !!opts.walking;
    var f = frame || 0;
    var step = walking ? (f % 4 < 2 ? 1 : -1) : 0;
    var bob = walking ? (f % 4 < 2 ? 0 : -1) : (opts.bob ? -1 : 0);
    var u = Math.round(cx);
    var v = Math.round(feetY) + bob;

    /* 그림자 */
    c.fillStyle = 'rgba(0,0,0,0.30)';
    c.beginPath();
    c.ellipse(u, Math.round(feetY) - 1, 7, 3, 0, 0, Math.PI * 2);
    c.fill();

    /* 다리 */
    r(c, u - 5 + step, v - 5, 4, 4, ps.pants);
    r(c, u + 1 - step, v - 5, 4, 4, ps.pants);
    r(c, u - 5 + step, v - 2, 4, 2, ps.shoes);
    r(c, u + 1 - step, v - 2, 4, 2, ps.shoes);

    /* 팔 */
    var arm = walking ? (f % 4 < 2 ? 1 : 0) : 0;
    r(c, u - 7, v - 10 + arm, 2, 5, ps.shirtShade);
    r(c, u + 5, v - 10 - arm, 2, 5, ps.shirtShade);
    r(c, u - 7, v - 5 + arm, 2, 2, ps.skin);
    r(c, u + 5, v - 5 - arm, 2, 2, ps.skin);

    /* 몸통 */
    r(c, u - 5, v - 11, 10, 7, ps.shirt);
    r(c, u - 5, v - 11, 10, 1, ps.accent);
    r(c, u + 3, v - 10, 2, 6, ps.shirtShade);
    r(c, u - 2, v - 12, 4, 2, ps.skinShade);

    /* 머리 */
    r(c, u - 6, v - 20, 12, 8, ps.skin);
    r(c, u - 6, v - 20, 12, 4, ps.hair);
    r(c, u - 7, v - 18, 2, 5, ps.hair);
    r(c, u + 5, v - 18, 2, 5, ps.hair);
    r(c, u - 6, v - 20, 12, 1, ps.hairShade);
    r(c, u - 5, v - 19, 3, 1, 'rgba(255,255,255,0.16)');

    /* 얼굴 */
    r(c, u - 4, v - 16, 2, 2, ps.eye);
    r(c, u + 2, v - 16, 2, 2, ps.eye);
    r(c, u - 6, v - 14, 2, 1, ps.blush);
    r(c, u + 4, v - 14, 2, 1, ps.blush);
    r(c, u - 1, v - 14, 2, 1, '#8a5560');

    /* 액세서리 */
    var a = ps.acc;
    if (a === 'antenna') {
      r(c, u - 1, v - 24, 2, 4, ps.accent);
      r(c, u - 2, v - 27, 4, 4, ps.accent);
      r(c, u - 1, v - 26, 2, 2, '#ffffff');
    } else if (a === 'cat') {
      r(c, u - 7, v - 22, 3, 3, ps.hair);
      r(c, u - 6, v - 23, 1, 1, ps.hair);
      r(c, u + 4, v - 22, 3, 3, ps.hair);
      r(c, u + 5, v - 23, 1, 1, ps.hair);
      r(c, u - 6, v - 21, 1, 1, ps.accent);
      r(c, u + 5, v - 21, 1, 1, ps.accent);
    } else if (a === 'glasses') {
      r(c, u - 6, v - 17, 5, 1, ps.accent);
      r(c, u - 6, v - 17, 1, 3, ps.accent);
      r(c, u - 6, v - 15, 5, 1, ps.accent);
      r(c, u + 1, v - 17, 5, 1, ps.accent);
      r(c, u + 5, v - 17, 1, 3, ps.accent);
      r(c, u + 1, v - 15, 5, 1, ps.accent);
      r(c, u - 1, v - 16, 2, 1, ps.accent);
    } else if (a === 'bow') {
      r(c, u + 2, v - 23, 3, 3, ps.accent);
      r(c, u + 5, v - 23, 3, 3, ps.accent);
      r(c, u + 4, v - 22, 2, 1, '#ffffff');
    } else if (a === 'headset') {
      r(c, u - 7, v - 21, 14, 1, ps.accent);
      r(c, u - 8, v - 20, 1, 4, ps.accent);
      r(c, u + 7, v - 20, 1, 4, ps.accent);
      r(c, u + 5, v - 18, 4, 4, ps.hairShade);
      r(c, u + 4, v - 14, 3, 1, ps.accent);
    } else if (a === 'cap') {
      r(c, u - 7, v - 21, 14, 3, ps.shirt);
      r(c, u - 7, v - 18, 14, 1, ps.shirtShade);
      r(c, u + 2, v - 18, 9, 2, ps.shirt);
      r(c, u + 2, v - 18, 9, 1, ps.accent);
      r(c, u - 2, v - 20, 3, 1, ps.accent);
    } else if (a === 'crown') {
      r(c, u - 6, v - 21, 12, 2, '#fbbf24');
      r(c, u - 6, v - 23, 2, 2, '#fbbf24');
      r(c, u - 1, v - 24, 2, 3, '#fbbf24');
      r(c, u + 4, v - 23, 2, 2, '#fbbf24');
      r(c, u - 1, v - 25, 2, 1, '#fff7c2');
      r(c, u - 4, v - 20, 1, 1, '#e05b7b');
      r(c, u, v - 20, 1, 1, '#5b9be0');
      r(c, u + 3, v - 20, 1, 1, '#6fd8a0');
    } else if (a === 'beanie') {
      r(c, u - 7, v - 22, 14, 3, ps.accent);
      r(c, u - 7, v - 19, 14, 1, ps.shirtShade);
      r(c, u - 2, v - 24, 4, 2, ps.accent);
      r(c, u - 5, v - 21, 10, 1, 'rgba(0,0,0,0.10)');
    }
  }

  function spriteDataURL(ps) {
    var cv = document.createElement('canvas');
    cv.width = 26; cv.height = 34;
    var c = cv.getContext('2d');
    drawCharacter(c, 13, 31, ps, 0, {});
    return cv.toDataURL();
  }

  /* ---------------- 정적 맵 조립 ---------------- */
  var staticCanvas = null;

  function buildStatic() {
    if (staticCanvas) return staticCanvas;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;

    drawWalls(c);
    drawFloor(c);
    for (var i = 0; i < ZONES.length; i++) drawRug(c, ZONES[i]);

    /* --- 위쪽 벽 장식 --- */
    drawWindow(c, 4, 4);
    drawWindow(c, 12, 4);
    drawWallArt(c, 19);
    drawClock(c, 22);
    drawWindow(c, 28, 4);
    drawHangingPlant(c, 24);
    drawWallArt(c, 37);
    drawWindow(c, 39, 3);
    drawWhiteboard(c, 29, 7);

    /* --- 1) 개인 워크스테이션 --- */
    var deskXs = [5, 11, 17];
    for (i = 0; i < deskXs.length; i++) {
      drawDesk(c, deskXs[i], 5);
      mark(deskXs[i], 5, 3, 1);
      drawChair(c, deskXs[i] + 1, 6);
      mark(deskXs[i] + 1, 6, 1, 1);
    }
    for (i = 0; i < deskXs.length; i++) {
      drawDesk(c, deskXs[i], 9);
      mark(deskXs[i], 9, 3, 1);
      drawChair(c, deskXs[i] + 1, 10);
      mark(deskXs[i] + 1, 10, 1, 1);
    }
    drawBigPlant(c, 2, 4); mark(2, 4, 1, 1);
    drawPlant(c, 20, 4); mark(20, 4, 1, 1);
    drawPrinter(c, 2, 12); mark(2, 12, 1, 1);
    drawCooler(c, 3, 12); mark(3, 12, 1, 1);
    drawShelfSmall(c, 18, 12); mark(18, 12, 2, 2);

    /* --- 2) 작전 회의실 --- */
    drawTable(c, 29, 7, 8, 2);
    mark(29, 7, 8, 2);
    var seatXs = [30, 32, 34, 36];
    for (i = 0; i < seatXs.length; i++) {
      drawChair(c, seatXs[i], 6); mark(seatXs[i], 6, 1, 1);
      drawChair(c, seatXs[i], 9); mark(seatXs[i], 9, 1, 1);
    }
    drawBigPlant(c, 39, 4); mark(39, 4, 1, 1);
    drawPlant(c, 40, 12); mark(40, 12, 1, 1);
    drawCart(c, 25, 12); mark(25, 12, 2, 1);

    /* --- 3) 자료실 아카이브 --- */
    var shelfXs = [3, 7, 11, 15];
    for (i = 0; i < shelfXs.length; i++) {
      drawShelf(c, shelfXs[i], 18);
      mark(shelfXs[i], 18, 2, 3);
    }
    drawCabinet(c, 3, 24); mark(3, 24, 1, 2);
    drawCabinet(c, 5, 24); mark(5, 24, 1, 2);
    drawBoxStack(c, 8, 24); mark(8, 24, 2, 1);
    drawBoxes(c, 11, 25); mark(11, 25, 1, 1);
    drawDeskSmall(c, 13, 23); mark(13, 23, 2, 1);
    drawChair(c, 14, 24); mark(14, 24, 1, 1);
    drawBigPlant(c, 19, 17); mark(19, 17, 1, 1);
    drawCart(c, 16, 26); mark(16, 26, 2, 1);
    drawBoxes(c, 2, 27); mark(2, 27, 1, 1);

    /* --- 4) 카페 라운지 --- */
    drawCounter(c, 26, 18, 5); mark(26, 18, 5, 1);
    drawPlant(c, 40, 18); mark(40, 18, 1, 1);
    drawSofa(c, 33, 20, 4); mark(33, 20, 4, 2);
    drawCoffeeTable(c, 34, 23); mark(34, 23, 2, 1);
    drawArmchair(c, 30, 23); mark(30, 23, 1, 1);
    drawArmchair(c, 38, 23); mark(38, 23, 1, 1);
    drawLamp(c, 39, 20); mark(39, 20, 1, 1);
    drawBeanbag(c, 28, 25); mark(28, 25, 1, 1);
    drawShelfSmall(c, 39, 25); mark(39, 25, 2, 2);
    drawBigPlant(c, 25, 26); mark(25, 26, 1, 1);

    /* --- 복도 소품 --- */
    drawPlant(c, 21, 14); mark(21, 14, 1, 1);
    drawPlant(c, 42, 22); mark(42, 22, 1, 1);
    drawBeanbag(c, 22, 27); mark(22, 27, 1, 1);

    /* --- 전체 비네트 --- */
    var g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(5,3,12,0.42)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    staticCanvas = cv;
    return cv;
  }

  window.OfficeMap = {
    TILE: TILE, COLS: COLS, ROWS: ROWS, W: W, H: H,
    ZONES: ZONES, PRESETS: PRESETS, PRESET_MAP: PRESET_MAP,
    TOP_WALL: TOP_WALL,
    isSolid: isSolid,
    walkable: walkable,
    zoneAtTile: zoneAtTile,
    buildStatic: buildStatic,
    drawCharacter: drawCharacter,
    spriteDataURL: spriteDataURL
  };
})();
