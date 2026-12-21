// Local WebGL renderer. Coordinates share the simulation's XY plane, Z is height.
window.createChessArena = function createChessArena() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: true });
  if (!gl) return null;

  function compile(prog, type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
    gl.deleteShader(sh);
  }
  function link(vs, fs) {
    const p = gl.createProgram();
    compile(p, gl.VERTEX_SHADER, vs);
    compile(p, gl.FRAGMENT_SHADER, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return p;
  }

  // Main colored geometry shader (walls, props, pieces, bullets, blood chunks, particles)
  const program = link(`
    attribute vec3 position, tint;
    uniform vec3 eye;
    uniform vec4 lens;
    uniform vec3 fogColor;
    uniform float fogNear, fogFar, fogStrength;
    varying lowp vec3 rgb;
    void main() {
      vec3 v = position - eye;
      float z = dot(v.xy, lens.xy);
      float x = dot(v.xy, vec2(-lens.y, lens.x));
      gl_Position = vec4(x * lens.z, v.z * lens.w + 0.04 * z, 1.001 * z - 0.8, z);
      rgb = mix(tint, fogColor, smoothstep(fogNear, fogFar, z) * fogStrength);
    }`, `
    precision mediump float;
    varying lowp vec3 rgb;
    void main() { gl_FragColor = vec4(rgb, 1.); }
  `);

  // Textured floor & decal shader (1:1 pixel-art match with 2D mapCanvas + decalCanvas!)
  const texProgram = link(`
    attribute vec3 position;
    attribute vec2 uv;
    uniform vec3 eye;
    uniform vec4 lens;
    varying vec2 vUv;
    varying float vZ;
    void main() {
      vec3 v = position - eye;
      float z = dot(v.xy, lens.xy);
      float x = dot(v.xy, vec2(-lens.y, lens.x));
      gl_Position = vec4(x * lens.z, v.z * lens.w + 0.04 * z, 1.001 * z - 0.8, z);
      vUv = uv;
      vZ = z;
    }`, `
    precision mediump float;
    uniform sampler2D tex;
    uniform vec3 fogColor;
    uniform float fogNear, fogFar, fogStrength;
    uniform float alphaMul;
    varying vec2 vUv;
    varying float vZ;
    void main() {
      vec4 c = texture2D(tex, vUv);
      if (c.a < 0.05) discard;
      float f = smoothstep(fogNear, fogFar, vZ) * fogStrength;
      gl_FragColor = vec4(mix(c.rgb, fogColor, f), c.a * alphaMul);
    }
  `);

  gl.enable(gl.DEPTH_TEST);
  const eye = gl.getUniformLocation(program, 'eye');
  const lens = gl.getUniformLocation(program, 'lens');
  const fogColorLoc = gl.getUniformLocation(program, 'fogColor');
  const fogNearLoc = gl.getUniformLocation(program, 'fogNear');
  const fogFarLoc = gl.getUniformLocation(program, 'fogFar');
  const fogStrLoc = gl.getUniformLocation(program, 'fogStrength');
  const pos = gl.getAttribLocation(program, 'position');
  const tint = gl.getAttribLocation(program, 'tint');

  const tEye = gl.getUniformLocation(texProgram, 'eye');
  const tLens = gl.getUniformLocation(texProgram, 'lens');
  const tFogColor = gl.getUniformLocation(texProgram, 'fogColor');
  const tFogNear = gl.getUniformLocation(texProgram, 'fogNear');
  const tFogFar = gl.getUniformLocation(texProgram, 'fogFar');
  const tFogStr = gl.getUniformLocation(texProgram, 'fogStrength');
  const tAlpha = gl.getUniformLocation(texProgram, 'alphaMul');
  const tSampler = gl.getUniformLocation(texProgram, 'tex');
  const tPos = gl.getAttribLocation(texProgram, 'position');
  const tUv = gl.getAttribLocation(texProgram, 'uv');

  function makeTexture() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  const floorTex = makeTexture();
  const decalTex = makeTexture();
  const floorQuad = gl.createBuffer();
  const decalQuad = gl.createBuffer();
  let lastTexW = 0, lastTexH = 0, lastMapRev = -1, lastDecalRev = -1;

  function uploadFloorQuads(mw, mh) {
    // 2 triangles covering [0..mw] x [0..mh] at z=0 and decal layer at z=0.14
    const makeVerts = (z) => new Float32Array([
      0, 0, z, 0, 0,
      mw, 0, z, 1, 0,
      mw, mh, z, 1, 1,
      0, 0, z, 0, 0,
      mw, mh, z, 1, 1,
      0, mh, z, 0, 1,
    ]);
    gl.bindBuffer(gl.ARRAY_BUFFER, floorQuad);
    gl.bufferData(gl.ARRAY_BUFFER, makeVerts(0), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, decalQuad);
    gl.bufferData(gl.ARRAY_BUFFER, makeVerts(0.14), gl.STATIC_DRAW);
  }

  const scene = gl.createBuffer(), moving = gl.createBuffer();
  let data = new Float32Array(262144), n = 0, revision = -1, sceneCount = 0;
  let ox = 0, oy = 0, oz = 0, c = 1, s = 0;
  function origin(x, y, z, a = 0) { ox = x; oy = y; oz = z; c = Math.cos(a); s = Math.sin(a); }
  function vertex(x, y, z, col, k) {
    if (n + 6 > data.length) { const larger = new Float32Array(data.length * 2); larger.set(data); data = larger; }
    data[n++] = ox + x * c - y * s; data[n++] = oy + x * s + y * c; data[n++] = oz + z;
    data[n++] = Math.min(1, (col >> 16) * k / 255);
    data[n++] = Math.min(1, ((col >> 8) & 255) * k / 255);
    data[n++] = Math.min(1, (col & 255) * k / 255);
  }
  function quad(a, b, d, e, col, k = 1) {
    vertex(...a, col, k); vertex(...b, col, k); vertex(...d, col, k);
    vertex(...a, col, k); vertex(...d, col, k); vertex(...e, col, k);
  }
  function box(x, y, z, w, h, l, col, k = 1) {
    const a = [x, y, z], b = [x + w, y, z], d = [x + w, y + h, z], e = [x, y + h, z];
    const A = [x, y, z + l], B = [x + w, y, z + l], D = [x + w, y + h, z + l], E = [x, y + h, z + l];
    quad(a, b, d, e, col, 0.45 * k); quad(A, B, D, E, col, 1.18 * k);
    quad(a, b, B, A, col, 0.83 * k); quad(b, d, D, B, col, 0.58 * k);
    quad(d, e, E, D, col, 0.71 * k); quad(e, a, A, E, col, 0.98 * k);
  }
  function turn(profile, col, segments = 12, axis = false) {
    for (let i = 0; i < segments; i++) {
      const a = i * 2 * Math.PI / segments, b = (i + 1) * 2 * Math.PI / segments;
      const u = Math.cos(a), v = Math.sin(a), U = Math.cos(b), V = Math.sin(b);
      const pt = (r, h, x, y) => axis ? [h, r * x, r * y] : [r * x, r * y, h];
      for (let j = 2; j < profile.length; j += 2) {
        const r = profile[j - 2], z = profile[j - 1], R = profile[j], Z = profile[j + 1];
        const light = 0.67 + 0.33 * Math.cos(a + 1.7) + 0.4 * (r - R) / Math.max(0.1, Math.hypot(R - r, Z - z));
        quad(pt(r, z, u, v), pt(r, z, U, V), pt(R, Z, U, V), pt(R, Z, u, v), col, Math.max(0.28, light));
      }
    }
  }
  function draw(buffer, upload) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (upload) gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), buffer === scene ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(tint, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, buffer === scene ? sceneCount : n / 6);
    n = 0;
  }
  const hex = (x, fallback = 0xffffff) => {
    if (typeof x === 'number') return x;
    if (typeof x !== 'string' || x[0] !== '#') return fallback;
    if (x.length === 4) {
      return parseInt(x[1] + x[1] + x[2] + x[2] + x[3] + x[3], 16) || fallback;
    }
    return parseInt(x.slice(1, 7), 16) || fallback;
  };

  // Location-matched room ceiling & furniture/props matching 2D drawObstacle!
  function room(map, wall, palette, location, floorNum, hasFloorTex) {
    const loc = location || 'house';
    const neon = loc === 'hotel' ? 0xf1c883 : hex(palette.wallTop, 0x19f0e8);
    const wallBase = loc === 'house' ? 0x7a4132 : loc === 'hotel' ? 0x5a4351 : 0x39235b;
    const wallInner = hex(palette.wall, 0x39235b);
    const ceilColor = loc === 'house' ? 0x241214 : loc === 'hotel' ? 0x261a2e : 0x160e2c;
    const lightCol = loc === 'house' ? 0xffd28a : loc === 'hotel' ? 0xffe4a8 : 0xff47c0;
    const roof = loc === 'hotel' && ((floorNum - 1) % 3 === 2);

    for (let y = 0; y < map.length; y++) for (let x = 0; x < map[y].length; x++) {
      origin(x * 24, y * 24, 0);
      if (!wall(x, y)) {
        // Only draw fallback color floor if mapCanvas texture isn't available
        if (!hasFloorTex) {
          quad([0, 0, 0], [24, 0, 0], [24, 24, 0], [0, 24, 0], hex(palette.t1), (x + y) % 2 ? 0.92 : 1.28);
        }
        // Skip solid ceiling on hotel roof level for an open night sky feel!
        if (!roof) {
          quad([0, 0, 30], [24, 0, 30], [24, 24, 30], [0, 24, 30], ceilColor, (x + y) % 2 ? 0.72 : 0.96);
          if ((x + 2 * y) % 5 === 0) {
            const stripCol = loc === 'club' && (x + y) % 2 ? 0x19f0e8 : lightCol;
            box(4, 11, 29.55, 16, 1.5, 0.35, stripCol, 1.15);
          }
        }
        continue;
      }

      const tile = map[y][x];
      if (tile === '#') {
        const high = 30;
        box(0, 0, 0, 24, 24, high, wallBase);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2, dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a));
          if (wall(x + dx, y + dy)) continue;
          origin(x * 24 + 12 + 12 * dx, y * 24 + 12 + 12 * dy, 0, a);
          box(0, -11.5, 1.5, 0.25, 23, high - 3, loc === 'house' ? 0x3b1f1c : loc === 'hotel' ? 0x2b1d28 : 0x1b122f);
          box(0.25, -10, 3.5, 0.14, 20, high - 7, wallInner);
          // Top trim & baseboard matching 2D wall accents
          box(0.4, -12, high - 3.2, 0.16, 24, 1.1, neon, 1.05);
          box(0.35, -12, 0.8, 0.14, 24, 1.0, loc === 'club' ? 0x167897 : 0x140d1f);
          if (loc === 'house' && (x + y) % 2 === 0) {
            // Subtle warm wainscoting slats
            for (let k = -9; k <= 9; k += 6) box(0.42, k - 0.3, 3.5, 0.1, 0.6, 8, 0x562b22);
          } else if (loc === 'hotel' && (x + y) % 3 === 0) {
            // Framed gold wall sconce accent
            box(0.44, -2.5, 13, 0.15, 5, 5, 0xf1c883);
            box(0.55, -1.5, 14, 0.1, 3, 3, 0xfff1a8);
          } else if (loc === 'club' && (x + y) % 2 === 0) {
            box(0.44, -8, 12, 0.14, 16, 0.9, (x + y) % 4 === 0 ? 0xff2e93 : 0x19f0e8, 1.15);
          }
        }
        continue;
      }

      // 3D Props & furniture matching 2D drawObstacle tiles (B, S, D, F, C, V, A, M)
      switch (tile) {
        case 'B': { // Bookshelf / reception counter
          box(1, 2, 0, 22, 20, 15, 0x885237);
          box(0.5, 1.5, 15, 23, 21, 2, 0xc78c57);
          if (loc === 'house') {
            const books = [0xbb5156, 0xd9a752, 0x46988d, 0x7d5283, 0xc48349];
            for (let i = 0; i < 4; i++) {
              const bx = 2.5 + i * 4.8;
              box(bx, 1.2, 4, 3.6, 1.2, 9, books[i % books.length]);
              box(bx, 21.6, 4, 3.6, 1.2, 9, books[(i + 2) % books.length]);
            }
          } else {
            box(4, 5, 17, 9, 10, 0.8, 0xefe2bb);
            box(16, 9, 17, 4, 4, 3, 0xe4b149);
          }
          break;
        }
        case 'S': { // Upholstered sofa / seat
          const fabric = loc === 'club' ? 0x87358f : 0xa43d4d;
          box(2, 3, 0, 20, 18, 6, 0x43172f);
          box(3, 4, 6, 18, 16, 2.6, fabric);
          box(2, 3, 6, 20, 4, 8, fabric);
          box(2, 17, 6, 20, 4, 5, fabric);
          box(2, 3, 13.5, 20, 4, 1.2, 0xffb2b9, 0.85);
          break;
        }
        case 'D': { // Bed
          box(1, 1, 0, 22, 22, 6, 0x8b553b);
          box(2, 2, 6, 20, 20, 3.5, 0x326078);
          box(2, 2, 9.5, 20, 3, 0.6, 0x6696a1);
          box(4, 3, 9.5, 16, 6, 2.6, 0xf5dec1);
          box(1, 1, 6, 22, 2, 8, 0x693a29);
          break;
        }
        case 'F': { // Potted plant
          box(6, 6, 0, 12, 12, 8, 0xa35638);
          box(5, 5, 8, 14, 14, 2, 0xcc8354);
          box(4, 4, 10, 16, 16, 6, 0x287258);
          box(6, 6, 14, 12, 12, 7, 0x45a563);
          box(3, 9, 12, 6, 6, 5, 0x6ab970);
          box(15, 7, 13, 6, 6, 5, 0x70c984);
          break;
        }
        case 'C': { // Crate / low table
          box(1, 1, 0, 22, 22, 11, 0x705266);
          box(0.5, 0.5, 11, 23, 23, 2.2, 0xac8256);
          box(2.5, 2.5, 13.2, 19, 19, 0.9, 0xe0bf89);
          break;
        }
        case 'V': { // Vent / fridge / metal unit
          box(1, 1, 0, 22, 22, 22, 0x63728b);
          box(2.5, 0.5, 3, 19, 1, 16, 0x20283d);
          box(2.5, 22.5, 3, 19, 1, 16, 0x20283d);
          for (let i = 0; i < 4; i++) {
            box(4, 0.2, 5 + i * 3.5, 16, 0.6, 1.4, 0x718799);
            box(4, 23.2, 5 + i * 3.5, 16, 0.6, 1.4, 0x718799);
          }
          box(17, 0.2, 16, 3, 0.6, 2, 0xf59650);
          break;
        }
        case 'A': { // Club speaker stack
          box(1, 1, 0, 22, 22, 20, 0x453653);
          box(2, 0.4, 2, 20, 1, 16, 0x17112d);
          box(5, 0.2, 4.5, 14, 0.6, 11, 0xdb4692);
          box(7, 0.0, 6.5, 10, 0.6, 7, 0x261735);
          box(10, -0.2, 8.5, 4, 0.6, 3, 0xad79c3);
          box(18, 0.2, 16.5, 2, 0.6, 2, 0x66ffe6);
          // Opposite face
          box(5, 23.2, 4.5, 14, 0.6, 11, 0xdb4692);
          box(7, 23.4, 6.5, 10, 0.6, 7, 0x261735);
          break;
        }
        case 'M': { // Arcade / equalizer cabinet
          box(1, 1, 0, 22, 22, 20, 0x443062);
          box(2, 0.4, 18.5, 20, 23.2, 1.2, 0xba64ff);
          for (let i = 0; i < 4; i++) {
            const col = i % 2 ? 0x15d7df : 0xff478d;
            box(3 + i * 5, 0.2, 5 + ((i * 3 + x) % 6), 4, 0.6, 3.5, col, 1.2);
            box(3 + i * 5, 23.2, 5 + ((i * 3 + x) % 6), 4, 0.6, 3.5, col, 1.2);
          }
          break;
        }
        default: {
          box(0, 0, 0, 24, 24, 16, 0x465070);
          box(0.5, 0.5, 15.2, 23, 23, 1.2, neon);
        }
      }
    }
  }

  function piece(e, ally, lite) {
    const type = e.type || e.pieceId;
    const isBoss = !!e.isBoss;
    const body = e.flash > 0 ? 0xffffff : ally ? 0xffefd9 : isBoss ? 0x4b2458 : 0x71618d;
    const trim = ally ? 0x39ffeb : e.telegraph > 0 ? 0xffef50 : isBoss ? hex(e.gmColor, 0xffcc42) : 0xff2062;
    const sides = lite ? 8 : 14;
    turn([0, 0.12, 7, 0.12, 7, 0.18, 0, 0.18], 0x120b21, sides);
    turn([6, 0.2, 6, 1.5, 5, 2.5, 4, 3, 2.5, 6, 2.3, 9, 4, 10, 4, 11, 0, 11], body, sides);
    turn([6.1, 1, 6.1, 1.7], trim, sides);
    turn([3, 8.6, 4, 9.2, 4, 9.8], trim, sides);
    if (['knight', 'superknight', 'unicorn', 'archbishop'].includes(type)) {
      box(-3, -2.3, 10, 5, 4.6, 6, body); box(-2, -2, 13, 7.5, 4, 3.3, body);
      for (const sign of [-1, 1]) {
        box(-2, sign * 1.4 - 0.45, 16, 0.95, 0.9, 2, body);
        box(1, sign * 2.05 - 0.2, 14.6, 1.35, 0.4, 0.8, trim);
      }
      if (type === 'unicorn') box(2, -0.45, 16, 1, 0.9, 4, 0xffcd58);
      if (type !== 'knight') box(-4, -1, 10.5, 1.3, 2, 6, trim);
    } else if (['rook', 'chancellor', 'wfa'].includes(type)) {
      turn([3.4, 10, 4.6, 14, 0, 14], body, sides);
      for (let i = 0; i < 6; i++) box(3.6 * Math.cos(i * 1.047) - 1, 3.6 * Math.sin(i * 1.047) - 1, 14, 2, 2, 2, body);
      if (type !== 'rook') box(-0.7, -0.7, 14, 1.4, 1.4, 4, trim);
    } else {
      const tall = type === 'bishop' || type === 'king';
      turn([2, 10, 3.8, 12, 3.7, 14, 2.6, 15.6, 0, tall ? 19 : 16.6], body, sides);
      if (type === 'king') { box(-0.6, -0.6, 17, 1.2, 1.2, 4, 0xffcc42); box(-0.6, -2, 19, 1.2, 4, 1, 0xffcc42); }
      if (type === 'queen' || type === 'rose') for (let i = 0; i < 8; i++) box(3 * Math.cos(i * 0.785) - 0.6, 3 * Math.sin(i * 0.785) - 0.6, 15, 1.2, 1.2, i % 2 ? 2 : 4, type === 'rose' ? trim : 0xffcf52);
      turn([3.88, 12.7, 3.88, 13.5], trim, sides);
    }
    // Floating golden crown for bosses or hunt targets
    if (isBoss || e.isHuntTarget) {
      box(-2.5, -2.5, 21.5, 5, 5, 1.6, 0xffe24a);
      box(-2.5, -2.5, 23.1, 1.2, 1.2, 1.6, 0xfff59d);
      box(1.3, -2.5, 23.1, 1.2, 1.2, 1.6, 0xfff59d);
      box(-2.5, 1.3, 23.1, 1.2, 1.2, 1.6, 0xfff59d);
      box(1.3, 1.3, 23.1, 1.2, 1.2, 1.6, 0xfff59d);
    }
    // Enemy weapon
    box(1, -1, 7, 6, 2, 1.9, 0x282136);
    box(6, -1.1, 7, 1, 2.2, 2, trim);
    box(7, -0.64, 7.4, 0.3, 1.28, 1.2, 0x120d23);
  }

  function weapon(p, accent, bob) {
    const heavy = ['rook', 'chancellor', 'knight', 'superknight'].includes(p.weaponId);
    const twin = ['wfa', 'bishop', 'archbishop', 'rose'].includes(p.weaponId);
    const kick = p.recoil || 0;
    origin(-kick * 1.3, 1.8 + bob, -2.55 + kick * 0.25 - Math.sin(Math.PI * (p.reloading || 0) / (p.reloadDur || 1)) * 2);
    box(2, -0.82, -1.3, 5, 1.64, 2, 0x373349);
    box(2.5, -0.9, -0.7, 4.2, 1.8, 0.7, 0x887f9e);
    box(3, -0.93, -0.53, 3.4, 1.86, 0.14, accent);
    for (let i = 0; i < 5; i++) box(3 + i * 0.6, -0.7, 0.6, 0.32, 1.4, 0.14, 0x1c192c);
    box(4, -0.36, 0.72, 0.45, 0.72, 0.24, accent);
    for (const dy of twin ? [-0.48, 0.48] : [0]) {
      oy += dy;
      const r = heavy ? 0.83 : twin ? 0.44 : 0.54;
      turn([r, 6, r, 9, r * 0.8, 9.3, 0, 9.3], 0x7f7898, 10, true);
      turn([r + 0.05, 8, r + 0.05, 8.4], accent, 10, true);
      if (p.muzzleFlash > 0) turn([0.3, 9, 1.5, 10.2, 0, 14.5], 0xffdf71, 7, true);
      oy -= dy;
    }
  }

  return function render(frame) {
    if (gl.isContextLost()) return null;
    const { w, h, focal, angle, p, map, wall, palette, lite, location, floorNum } = frame;
    const scale = lite ? 1 : 2;
    if (canvas.width !== w * scale || canvas.height !== h * scale) { canvas.width = w * scale; canvas.height = h * scale; }
    gl.viewport(0, 0, canvas.width, canvas.height);

    // Location-matched atmosphere & fog
    const loc = location || 'house';
    const fogRGB = loc === 'house' ? [0.065, 0.025, 0.032] : loc === 'hotel' ? [0.055, 0.030, 0.068] : [0.042, 0.020, 0.095];
    const fogNear = 40, fogFar = 480, fogStr = frame.slowMo ? 0.92 : 0.78;
    gl.clearColor(fogRGB[0], fogRGB[1], fogRGB[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Subtle camera shake matching 2D juice!
    const sh = frame.shake || 0;
    const shX = sh > 0.2 ? (Math.random() * 2 - 1) * sh * 0.22 : 0;
    const shY = sh > 0.2 ? (Math.random() * 2 - 1) * sh * 0.22 : 0;
    const shZ = sh > 0.2 ? (Math.random() * 2 - 1) * sh * 0.14 : 0;
    const ex = p.x + shX, ey = p.y + shY, ez = 10 + frame.bob + shZ;
    const lx = Math.cos(angle), ly = Math.sin(angle), lz = 2 * focal / w, lw = 2 * focal / h;

    // 1. Upload & render 1:1 textured 2D floor (mapCanvas) + persistent blood/shell decals (decalCanvas)
    const mapCanvas = frame.mapCanvas;
    const decalCanvas = frame.decalCanvas;
    if (mapCanvas) {
      if (lastTexW !== mapCanvas.width || lastTexH !== mapCanvas.height) {
        lastTexW = mapCanvas.width; lastTexH = mapCanvas.height;
        uploadFloorQuads(lastTexW, lastTexH);
      }
      if (lastMapRev !== frame.revision) {
        gl.bindTexture(gl.TEXTURE_2D, floorTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mapCanvas);
        lastMapRev = frame.revision;
      }
      if (decalCanvas && lastDecalRev !== frame.decalRev) {
        gl.bindTexture(gl.TEXTURE_2D, decalTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, decalCanvas);
        lastDecalRev = frame.decalRev;
      }
      gl.useProgram(texProgram);
      gl.uniform3f(tEye, ex, ey, ez);
      gl.uniform4f(tLens, lx, ly, lz, lw);
      gl.uniform3f(tFogColor, fogRGB[0], fogRGB[1], fogRGB[2]);
      gl.uniform1f(tFogNear, fogNear);
      gl.uniform1f(tFogFar, fogFar);
      gl.uniform1f(tFogStr, fogStr);
      gl.uniform1i(tSampler, 0);
      gl.enableVertexAttribArray(tPos);
      gl.enableVertexAttribArray(tUv);

      // Floor base texture
      gl.disable(gl.BLEND);
      gl.uniform1f(tAlpha, 1.0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, floorTex);
      gl.bindBuffer(gl.ARRAY_BUFFER, floorQuad);
      gl.vertexAttribPointer(tPos, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(tUv, 2, gl.FLOAT, false, 20, 12);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // Blood, splatters, pools, casings, mags, rubble decal overlay!
      if (decalCanvas) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(tAlpha, 1.0);
        gl.bindTexture(gl.TEXTURE_2D, decalTex);
        gl.bindBuffer(gl.ARRAY_BUFFER, decalQuad);
        gl.vertexAttribPointer(tPos, 3, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(tUv, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.disableVertexAttribArray(tPos);
      gl.disableVertexAttribArray(tUv);
    }

    // 2. Main colored 3D geometry pass
    gl.useProgram(program);
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(tint);
    gl.uniform3f(eye, ex, ey, ez);
    gl.uniform4f(lens, lx, ly, lz, lw);
    gl.uniform3f(fogColorLoc, fogRGB[0], fogRGB[1], fogRGB[2]);
    gl.uniform1f(fogNearLoc, fogNear);
    gl.uniform1f(fogFarLoc, fogFar);
    gl.uniform1f(fogStrLoc, fogStr);

    const changed = revision !== frame.revision;
    if (changed) {
      room(map, wall, palette, loc, floorNum || 1, !!mapCanvas);
      sceneCount = n / 6;
      revision = frame.revision;
    }
    draw(scene, changed);

    // Wall blood splatters & drips on exposed vertical faces!
    if (frame.wallBlood && frame.wallBlood.length > 0) {
      for (const wb of frame.wallBlood) {
        origin(wb.x, wb.y, wb.z, wb.a);
        const col = hex(wb.color, 0xd61c4e);
        box(0.08, -wb.w / 2, 0, 0.22, wb.w, wb.h, col);
        box(0.14, -wb.w * 0.2, -wb.drip, 0.16, wb.w * 0.4, wb.drip, 0x700c26);
      }
    }

    // Enemies
    const shieldTarget = frame.shieldTarget;
    for (const e of frame.enemies) {
      if (e.hp <= 0) continue;
      origin(e.x, e.y, 0, Math.atan2(p.y - e.y, p.x - e.x));
      if (e.isBoss || e.isHuntTarget) e.isHuntTarget = !!e.isHuntTarget;
      piece(e, false, lite);
      if (e === shieldTarget) {
        turn([9, 1, 9.6, 1, 9.6, 16, 9, 16], 0x36e6ff, 12);
      }
    }
    if (frame.peer) {
      const e = frame.peer;
      origin(e.x, e.y, 0, e.angle);
      piece(e, true, lite);
    }

    // Projectiles with crisp glowing cores
    for (const b of frame.bullets) {
      const hostile = b.team === 'enemy', r = Math.min(1.5, 0.34 + b.r * 0.22);
      origin(b.x, b.y, hostile ? 9 : 9.25, Math.atan2(b.vy, b.vx));
      const bTint = hostile ? 0xff2143 : hex(b.color, 0xffe24a);
      turn([0, -5.8, r * 0.7, -1.2, r, 0, 0, 1.7], bTint, 6, true);
      turn([0, -0.5, r * 0.85, 0.65, 0, 2.0], 0xfff4b8, 6, true);
      if (hostile) turn([0, -1.4, r, -1, 0, -0.7], 0xff635b, 6, true);
    }

    // 3D particles (blood sprays, queen magenta splatters, sparks, debris!)
    if (frame.particles && frame.particles.length > 0) {
      const maxP = lite ? 30 : 120;
      const step = frame.particles.length > maxP ? Math.ceil(frame.particles.length / maxP) : 1;
      for (let i = 0; i < frame.particles.length; i += step) {
        const pt = frame.particles[i];
        const col = hex(pt.color, 0xd61c4e);
        const s0 = Math.max(0.45, (pt.sz || 2) * 0.42);
        const pz = Math.max(0.6, Math.min(17, (pt.life || 0.2) * 28 + ((i * 7) % 7)));
        origin(pt.x, pt.y, pz, (i * 1.1) + frame.time * 4);
        box(-s0 / 2, -s0 / 2, -s0 / 2, s0, s0, s0, col, 1.15);
      }
    }

    // 3D airborne spinning shell casings & dropped magazines!
    if (frame.shells && frame.shells.length > 0) {
      for (const shl of frame.shells) {
        origin(shl.x, shl.y, Math.max(0.4, shl.z * 0.9), shl.rot);
        const col = hex(shl.color, 0xffd147);
        const sw = shl.w * 0.42, sd = shl.h * 0.42;
        box(-sw / 2, -sd / 2, 0, sw, sd, shl.isMag ? 0.9 : 0.45, col, 1.1);
      }
    }

    // Impact spark bursts
    for (const hit of frame.sparkBursts) {
      const age = frame.time - hit.t;
      for (let k = 0; k < 5; k++) {
        const a = k * 2.4 + hit.x;
        origin(hit.x + Math.cos(a) * age * 34, hit.y + Math.sin(a) * age * 34,
          9 + age * (k * 12 - 12) - 170 * age * age, a);
        box(0, 0, 0, 1.4, 0.24, 0.3, k % 2 ? 0xff9933 : 0xfff6b3, 1.2);
      }
    }

    // Ambient floating dust/neon motes
    if (!lite && frame.ambientMotes) {
      for (let i = 0; i < frame.ambientMotes.length; i += 2) {
        const m = frame.ambientMotes[i];
        origin(m.x, m.y, 4 + ((i * 5) % 18) + Math.sin(frame.time * 1.5 + i) * 2);
        box(0, 0, 0, 0.45, 0.45, 0.45, hex(m.color, 0x19f0e8), 1.2);
      }
    }

    // Pickups & loot drops
    for (const item of frame.pickups) {
      const itemCol = item.kind === 'hp' ? 0x4eff8b : item.kind === 'shield' ? 0x19f0e8 : item.kind === 'cash' ? 0xffe24a : 0xff2e93;
      origin(item.x, item.y, Math.sin(frame.time * 4 + item.x) * 1.2, frame.time * 2.4);
      turn([0, 3, 3.2, 6, 0, 9.5], itemCol, 5);
    }
    if (frame.chest && !frame.chest.opened) {
      origin(frame.chest.x, frame.chest.y, 0);
      box(-4, -4, 0, 8, 8, 6, 0xf79832);
      box(-4, -4, 6, 8, 8, 1.2, 0xffde66);
    }

    // Laser / skill beams
    for (const b of frame.beams) {
      origin(b.x, b.y, 7, b.angle);
      box(0, -0.35, 0, b.len, 0.7, 0.7, hex(b.color, 0xffe24a), 1.25);
    }

    // Expanding shockwave rings (kills, explosions, skills!)
    if (frame.shockwaves) {
      for (const sw of frame.shockwaves) {
        const prog = 1 - Math.max(0, sw.life / (sw.maxLife || 0.36));
        const rad = sw.r + (sw.maxR - sw.r) * prog;
        origin(sw.x, sw.y, 0);
        turn([Math.max(1, rad - 1.6), 0.32, rad, 0.32], hex(sw.color, 0xff2e93), 24);
      }
    }

    // Event/danger/mission rings
    for (const ring of frame.rings) {
      if (!ring) continue;
      origin(ring.x, ring.y, 0);
      turn([ring.radius - 1, 0.28, ring.radius, 0.28], ring.color, 32);
    }
    draw(moving, true);

    // 3. First-person weapon overlay
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(eye, 0, 0, 0);
    gl.uniform4f(lens, 1, 0, 1.32 * h / w, 1.32);
    weapon(p, hex(frame.accent, 0x19f0e8), frame.bob);
    draw(moving, true);

    return canvas;
  };
};
